const { rateLimit } = require("express-rate-limit");

const aiRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.user.id,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler(req, res) {
    const retryAfter = Math.max(1, Math.ceil((req.rateLimit.resetTime.getTime() - Date.now()) / 1000));
    res.set("Retry-After", String(retryAfter));
    res.status(429).json({
      error: `AI message limit reached. Try again in ${retryAfter} seconds.`,
      retryAfter,
    });
  },
});
module.exports = { aiRateLimit };
