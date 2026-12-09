const { randomUUID } = require("node:crypto");
const { performance } = require("node:perf_hooks");
function requestRoute(req) {
  if (!req.route) return "unmatched";
  const route = Array.isArray(req.route.path) ? req.route.path.find(value => value === req.path) : req.route.path;
  return (req.baseUrl || "") + (typeof route === "string" ? route : "matched");
}
function requestLogger(req, res, next) {
  req.requestId = randomUUID();
  res.set("X-Request-Id", req.requestId);
  const start = performance.now();
  let recorded = false;
  function complete(aborted) {
    if (recorded) return;
    recorded = true;
    const status = aborted ? 499 : res.statusCode;
    if (status === 200 && req.route?.path === "/logs") return;
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
    req.app.locals.logger[level]("http.request", {
      requestId: req.requestId, method: req.method, route: requestRoute(req), status,
      durationMs: Math.round((performance.now() - start) * 100) / 100,
      ...(req.user ? { userId: req.user.id, role: req.user.role } : {}),
      ...(aborted ? { aborted: true } : {}),
    });
  }
  res.once("finish", () => complete(false));
  res.once("close", () => { if (!res.writableFinished) complete(true); });
  next();
}
module.exports = { requestLogger, requestRoute };
