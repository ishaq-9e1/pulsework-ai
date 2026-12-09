const router = require("express").Router();
const { z } = require("zod");
const { authenticate, authorize } = require("../middleware/auth");
const schema = z.object({
  level: z.enum(["error", "warn", "info", "debug"]).optional(),
  search: z.string().trim().max(100).default(""),
  limit: z.coerce.number().int().min(1).max(200).default(100),
}).strict();
router.get("/logs", authenticate, authorize("Admin"), (req, res) => {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid log filters" });
  const { level, search, limit } = parsed.data;
  const all = req.app.locals.logger.recent();
  const needle = search.toLowerCase();
  const matching = all.filter(entry => (!level || entry.level === level) &&
    (!needle || [entry.message, entry.method, entry.route, entry.requestId, entry.errorType, entry.reason]
      .some(value => typeof value === "string" && value.toLowerCase().includes(needle))));
  res.set("Cache-Control", "no-store");
  // Only known operational fields are exposed, even if other code adds logger metadata later.
  const fields = ["id", "timestamp", "level", "message", "requestId", "method", "route", "status", "durationMs", "userId", "role",
    "socketId", "reason", "errorType", "errorCode", "errorFrames", "port", "database", "environment", "signal", "aborted"];
  res.json({ data: matching.slice(0, limit).map(entry => Object.fromEntries(fields.filter(key => entry[key] !== undefined).map(key => [key, entry[key]]))),
    total: matching.length, retained: all.length, capacity: 500 });
});
module.exports = router;
