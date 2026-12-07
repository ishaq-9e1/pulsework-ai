const { rateLimit } = require("express-rate-limit");
module.exports = rateLimit({
  windowMs: 60000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many account requests. Try again in a minute." },
});
