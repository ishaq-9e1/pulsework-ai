const path = require("node:path");
const fs = require("node:fs");
const winston = require("winston");
const { Writable } = require("node:stream");
const { randomUUID } = require("node:crypto");
const DailyRotateFile = require("winston-daily-rotate-file");
const projectRoot = path.resolve(__dirname, "../..");
const sensitiveKeys = new Set([
  "password", "passwordhash", "newpassword", "confirmpassword", "secret", "jwtsecret", "token", "accesstoken", "refreshtoken",
  "authorization", "cookie", "cookies", "setcookie", "apikey", "apisecret", "headers", "body", "query", "params",
  "prompt", "history", "description", "text", "file", "buffer", "email", "fullname", "stack",
]);
const errorNames = new Set(["Error", "TypeError", "RangeError", "SyntaxError", "ValidationError", "CastError", "MongoServerError",
  "MongoNetworkError", "MongoServerSelectionError", "MongooseServerSelectionError", "MulterError", "JsonWebTokenError", "TokenExpiredError", "AbortError", "TimeoutError"]);
const errorCodes = new Set(["EADDRINUSE", "EACCES", "ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "ETIMEDOUT", "ABORT_ERR",
  "CLOUDINARY_AUTH_FAILED", "LIMIT_FILE_SIZE", "LIMIT_UNEXPECTED_FILE", "ENOENT", "ENOSPC", "EPIPE"]);
function sensitiveKey(key) {
  const name = key.toLowerCase().replace(/[-_]/g, "");
  return sensitiveKeys.has(name) || /(?:password|secret|token|apikey|apisecret)$/.test(name);
}
function errorDetails(error) {
  const frames = String(error?.stack || "").split("\n").slice(1).flatMap(line => {
    const match = /\(?((?:file:\/\/)?\/[^()]+):(\d+):(\d+)\)?$/.exec(line);
    if (!match) return [];
    const source = match[1].replace(/^file:\/\//, "");
    const relative = path.relative(projectRoot, source);
    if (relative.startsWith("..") || !fs.existsSync(source)) return [];
    return [relative + ":" + match[2] + ":" + match[3]];
  }).slice(0, 8);
  return {
    errorType: errorNames.has(error?.name) ? error.name : "Error",
    ...(Number.isInteger(error?.code) || errorCodes.has(error?.code) ? { errorCode: error.code } : {}),
    ...(frames.length ? { errorFrames: frames } : {}),
  };
}
function scrub(value) {
  let text = String(value);
  for (const [key, secret] of Object.entries(process.env)) {
    if (/SECRET|PASSWORD|TOKEN|API_KEY|API_SECRET/i.test(key) && secret.length >= 8) text = text.split(secret).join("[REDACTED]");
  }
  return text.replace(/\bBearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, "[REDACTED]")
    .replace(/((?:mongodb(?:\+srv)?|https?):\/\/)[^\s/@]+:[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/\b(password|secret|token|api[_-]?key)\s*[=:]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, "$1=[REDACTED]")
    .replace(/[\r\n\u0000-\u001f\u007f]/g, " ").slice(0, 2000);
}
function safeValue(value, seen = new WeakSet(), depth = 0) {
  if (typeof value === "string") return scrub(value);
  if (value instanceof Error) return errorDetails(value);
  if (Buffer.isBuffer(value)) return "[OMITTED]";
  if (value instanceof Date) return value.toISOString();
  if (!value || typeof value !== "object") return value;
  if (seen.has(value) || depth > 5) return "[OMITTED]";
  seen.add(value);
  if (Array.isArray(value)) return value.slice(0, 20).map(item => safeValue(item, seen, depth + 1));
  return Object.fromEntries(Object.entries(value).slice(0, 40).map(([key, item]) => [key,
    sensitiveKey(key) ? "[REDACTED]" : safeValue(item, seen, depth + 1)]));
}
const redact = winston.format(info => {
  for (const key of Object.keys(info)) {
    info[key] = sensitiveKey(key) ? "[REDACTED]" : safeValue(info[key]);
  }
  return info;
});
function createLogger(options = {}) {
  const output = options.transports ? [...options.transports] : options.console === false ? [] : [new winston.transports.Console({ stderrLevels: ["warn", "error"] })];
  const recent = [];
  const fileClosed = [];
  output.push(new winston.transports.Stream({ stream: new Writable({
    write(chunk, encoding, done) {
      try {
        recent.push({ ...JSON.parse(chunk.toString()), id: randomUUID() });
        if (recent.length > 500) recent.shift();
      } catch { /* A logging transport must not interrupt application requests. */ }
      done();
    },
  }) }));
  if (!options.transports) {
    const directory = options.directory || path.join(__dirname, "../logs");
    try {
      fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
      for (const [name, level] of [["application", undefined], ["error", "error"]]) {
        const transport = new DailyRotateFile({
          dirname: directory, filename: name + "-%DATE%.log", datePattern: "YYYY-MM-DD", level,
          maxSize: "5m", maxFiles: 7, auditFile: path.join(directory, "." + name + "-audit.json"),
          options: { flags: "a", mode: 0o600 },
        });
        fileClosed.push(new Promise(resolve => { transport.logStream.once("close", resolve); transport.logStream.once("error", resolve); }));
        transport.on("error", () => process.stderr.write("Log file output is unavailable.\n"));
        output.push(transport);
      }
    } catch { process.stderr.write("Log file output is unavailable; console and recent logs remain available.\n"); }
  }
  const requestedLevel = options.level || process.env.LOG_LEVEL || "info";
  const log = winston.createLogger({
    level: Object.hasOwn(winston.config.npm.levels, requestedLevel) ? requestedLevel : "info",
    defaultMeta: { service: "pulseworks-backend" },
    format: winston.format.combine(redact(), winston.format.timestamp(), winston.format.json()), transports: output,
  });
  log.recent = () => recent.slice().reverse();
  let closing;
  log.shutdown = () => closing ||= (async () => {
    await new Promise(resolve => { log.once("finish", resolve); log.end(); });
    await Promise.all(fileClosed);
  })();
  log.on("error", () => process.stderr.write("Logging output is unavailable.\n"));
  return log;
}
let instance;
const quiet = { info() {}, warn() {}, error() {}, debug() {}, recent: () => [] };
function getLogger() {
  if (process.env.LOG_ENABLED === "false" || (process.env.NODE_ENV === "test" && process.env.LOG_ENABLED !== "true")) return quiet;
  return instance ||= createLogger();
}
const logger = Object.fromEntries(["info", "warn", "error", "debug"].map(level => [level, (...args) => getLogger()[level](...args)]));
logger.recent = () => getLogger().recent();
async function closeLogger() {
  if (!instance) return;
  const active = instance; instance = null;
  await active.shutdown();
}
module.exports = { logger, createLogger, closeLogger, errorDetails };
