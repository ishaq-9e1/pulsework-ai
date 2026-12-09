const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { once } = require("node:events");
const { createServer } = require("node:http");
const { io: client } = require("socket.io-client");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createLogger } = require("../config/logger");
const { errorHandler } = require("../middleware/errorHandler");
const { requestLogger } = require("../middleware/requestLogger");
const User = require("../model/user");
const { sign } = require("../config/jwt");
let db, admin, employee, manager;
let log, app;
const password = "TestLoggingPass123!";
before(async () => {
  process.env.NODE_ENV = "test"; process.env.JWT_SECRET = randomBytes(32).toString("hex");
  db = await MongoMemoryServer.create(); await require("../dbConfig")(db.getUri());
  [admin, manager, employee] = await User.create([
    { fullName: "Log Admin", email: "admin@log.test", role: "Admin", password },
    { fullName: "Log Manager", email: "manager@log.test", role: "Manager", password },
    { fullName: "Log Employee", email: "employee@log.test", password },
  ]);
  log = createLogger({ transports: [], level: "debug" });
  app = require("../app")({ logger: log });
});
after(async () => { await new Promise(resolve => { log.once("finish", resolve); log.end(); }); await mongoose.disconnect(); await db.stop(); });
const authorization = user => "Bearer " + sign(user);

test("request logs correlate IDs, duration and levels without logging query strings, cookies or headers", async () => {
  const secret = "NeverLogThisCredential123";
  const response = await request(app).get("/api/health?token=" + secret)
    .set("Authorization", "Bearer " + secret).set("Cookie", "pulseworks_session=" + secret)
    .set("X-Request-Id", secret).expect(200);
  const record = log.recent().find(entry => entry.requestId === response.headers["x-request-id"]);
  assert.match(record.requestId, /^[a-f0-9-]{36}$/); assert.equal(record.level, "info"); assert.equal(record.status, 200);
  assert.equal(record.route, "/api/health"); assert.equal(record.method, "GET"); assert.ok(record.durationMs >= 0);
  await request(app).get("/not-found/" + secret).expect(404);
  const missing = log.recent().find(entry => entry.status === 404);
  assert.equal(missing.level, "warn"); assert.equal(missing.route, "unmatched");
  assert.equal(JSON.stringify(log.recent()).includes(secret), false);
});
test("authentication events log outcomes and user IDs without passwords or JWTs", async () => {
  const failed = await request(app).post("/api/auth/login").send({ email: admin.email, password: "WrongPrivatePass123!" }).expect(401);
  const success = await request(app).post("/api/auth/login").send({ email: admin.email, password }).expect(200);
  const cookie = success.headers["set-cookie"][0].split(";")[0];
  await request(app).post("/api/auth/logout").set("Cookie", cookie).expect(204);
  const failedRecord = log.recent().find(entry => entry.message === "auth.login_failed" && entry.requestId === failed.headers["x-request-id"]);
  const successRecord = log.recent().find(entry => entry.message === "auth.login_succeeded" && entry.requestId === success.headers["x-request-id"]);
  assert.equal(failedRecord.level, "warn"); assert.equal(successRecord.userId, admin.id);
  const text = JSON.stringify(log.recent());
  for (const secret of [password, "WrongPrivatePass123!", cookie, admin.email]) assert.equal(text.includes(secret), false);
  // Refresh the in-memory test account's session version after logout.
  admin = await User.findById(admin.id).select("+authVersion");
});
test("error logs omit raw error messages and request bodies while preserving the request ID", async () => {
  const express = require("express");
  const errorApp = express(); errorApp.locals.logger = log; errorApp.use(requestLogger); errorApp.use(express.json());
  errorApp.post("/failure", () => { throw new Error("Database reply contained password=VeryPrivate123! and arbitrary-private-text"); });
  errorApp.use(errorHandler);
  const response = await request(errorApp).post("/failure").send({ password: "BodyPrivate123!" }).expect(500);
  assert.equal(response.body.error, "Internal server error");
  const record = log.recent().find(entry => entry.message === "http.error" && entry.requestId === response.headers["x-request-id"]);
  assert.equal(record.errorType, "Error"); assert.equal(record.level, "error");
  for (const secret of ["VeryPrivate123!", "BodyPrivate123!", "arbitrary-private-text"]) assert.equal(JSON.stringify(log.recent()).includes(secret), false);
  await request(app).post("/api/auth/login").set("Content-Type", "application/json").send('{"password":"broken-body"').expect(400);
  assert.equal(JSON.stringify(log.recent()).includes("broken-body"), false);
});
test("Logs API is Admin-only, filtered, bounded and does not record successful log-view requests", async () => {
  await request(app).get("/api/logs").expect(401);
  for (const user of [employee, manager]) await request(app).get("/api/logs").set("Authorization", authorization(user)).expect(403);
  const count = log.recent().length;
  const response = await request(app).get("/api/logs?level=error&search=http.error&limit=1").set("Authorization", authorization(admin)).expect(200);
  assert.equal(response.headers["cache-control"], "no-store"); assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].level, "error"); assert.equal(response.body.data[0].message, "http.error");
  assert.equal(log.recent().length, count);
  await request(app).get("/api/logs?limit=999").set("Authorization", authorization(admin)).expect(400);
  await request(app).get("/api/logs?path=../../.env").set("Authorization", authorization(admin)).expect(400);
  log.info("bounded.marker", { password: "hidden", unexpectedMetadata: "not exposed to the viewer" });
  const filtered = await request(app).get("/api/logs?search=bounded.marker").set("Authorization", authorization(admin)).expect(200);
  assert.equal(filtered.body.data[0].password, undefined); assert.equal(filtered.body.data[0].unexpectedMetadata, undefined);
  for (let index = 0; index < 510; index++) log.debug("bounded.test", { index });
  assert.equal(log.recent().length, 500);
});
test("Winston writes JSON files with separate error output and redacts nested secrets", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-winston-"));
  const fileLogger = createLogger({ directory, console: false });
  const configuredSecret = process.env.JWT_SECRET;
  fileLogger.info("file.info", { nested: { password: "NestedPassword123!", CLOUDINARY_API_SECRET: "NestedCloudSecret123!" }, headers: { authorization: "Bearer something-private" } });
  fileLogger.error("file.error", { error: new Error("Never write this arbitrary error message"), detail: configuredSecret, uri: "mongodb://name:private-db-password@db.test/db" });
  await fileLogger.shutdown();
  try {
    const files = fs.readdirSync(directory);
    const application = fs.readFileSync(path.join(directory, files.find(file => file.startsWith("application-") && file.endsWith(".log"))), "utf8");
    const errors = fs.readFileSync(path.join(directory, files.find(file => file.startsWith("error-") && file.endsWith(".log"))), "utf8");
    assert.ok(application.includes('"message":"file.info"')); assert.ok(application.includes('"message":"file.error"'));
    assert.ok(errors.includes('"message":"file.error"')); assert.equal(errors.includes('"message":"file.info"'), false);
    for (const secret of ["NestedPassword123!", "NestedCloudSecret123!", "something-private", "private-db-password", configuredSecret, "Never write this arbitrary error message"]) assert.equal((application + errors).includes(secret), false);
    for (const line of application.trim().split("\n")) { const row = JSON.parse(line); assert.ok(row.timestamp); assert.equal(row.service, "pulseworks-backend"); }
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
test("Socket.IO connection, rejection and disconnect events never log the authentication cookie", async () => {
  const server = createServer(app); const io = require("../realtime/server").attachRealtime(server, app);
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const token = sign(employee);
  const socket = client(url, { transports: ["websocket"], forceNew: true, reconnection: false, extraHeaders: { Cookie: "pulseworks_session=" + token } });
  try {
    await once(socket, "connect");
    assert.ok(log.recent().some(entry => entry.message === "socket.connected" && entry.userId === employee.id));
    const disconnected = once(io.sockets.sockets.values().next().value, "disconnect");
    socket.disconnect(); await disconnected;
    assert.ok(log.recent().some(entry => entry.message === "socket.disconnected" && entry.userId === employee.id));
    const denied = client(url, { transports: ["websocket"], forceNew: true, reconnection: false, extraHeaders: { Cookie: "pulseworks_session=bad-cookie-secret" } });
    await once(denied, "connect_error"); denied.disconnect();
    assert.ok(log.recent().some(entry => entry.message === "socket.authentication_failed"));
    assert.equal(JSON.stringify(log.recent()).includes(token), false); assert.equal(JSON.stringify(log.recent()).includes("bad-cookie-secret"), false);
  } finally { socket.disconnect(); await new Promise(resolve => io.close(resolve)); }
});

test("unavailable file storage falls back to recent entries without interrupting the app", async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-log-fallback-"));
  const filename = path.join(directory, "not-a-directory"); fs.writeFileSync(filename, "occupied");
  const stderr = t.mock.method(process.stderr, "write", () => true);
  const fallback = createLogger({ directory: filename, console: false });
  fallback.info("fallback.available");
  assert.equal(fallback.recent()[0].message, "fallback.available");
  assert.ok(stderr.mock.calls.length);
  await fallback.shutdown();
  fs.rmSync(directory, { recursive: true, force: true });
});
