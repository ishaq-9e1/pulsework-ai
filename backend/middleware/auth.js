const { verify } = require("../config/jwt");
const User = require("../model/user");

async function authenticate(req, res, next) {
  const match = /^Bearer ([^\s]+)$/i.exec(req.get("authorization") || "");
  if (!match) return res.status(401).json({ error: "A bearer token is required" });
  let payload;
  try {
    payload = verify(match[1]);
  } catch (error) {
    if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) throw error;
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  if (!/^[a-f0-9]{24}$/.test(payload.sub || "")) return res.sendStatus(401);
  req.user = await User.findById(payload.sub);
  if (!req.user) return res.status(401).json({ error: "Account is unavailable" });
  next();
}

function ownAccount(req, res, next) {
  if (req.user.id !== req.params.id.toLowerCase())
    return res.status(403).json({ error: "You can only change your own account" });
  next();
}

module.exports = { authenticate, ownAccount };
