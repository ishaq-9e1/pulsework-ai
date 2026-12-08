const { rateLimit } = require("express-rate-limit");
module.exports = rateLimit({
  windowMs: 60000, limit: 30, keyGenerator: req => req.user.id,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many comments. Try again in a minute." },
});
