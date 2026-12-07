const { verify } = require("../config/jwt");
const cookie = require("../config/authCookie");
const User = require("../model/user");

async function authenticate(req, res, next) {
  const header = req.get("authorization");
  const match = /^Bearer ([^\s]+)$/i.exec(header || "");
  if (header && !match) return res.status(401).json({ error: "Invalid bearer token" });
  const token = match?.[1] || req.cookies?.[cookie.name];
  if (!token) return res.status(401).json({ error: "Sign in to continue" });
  let payload;
  try {
    payload = verify(token);
  } catch (error) {
    if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) throw error;
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  if (!/^[a-f0-9]{24}$/.test(payload.sub || "")) return res.sendStatus(401);
  req.user = await User.findById(payload.sub).select("+authVersion");
  if (!req.user || req.user.isActive === false) return res.status(401).json({ error: "Account is unavailable" });
  if ((payload.version || 0) !== (req.user.authVersion || 0))
    return res.status(401).json({ error: "Session ended. Sign in again" });
  next();
}

function ownAccount(req, res, next) {
  if (req.user.id !== req.params.id.toLowerCase() && req.user.role !== "Admin")
    return res.status(403).json({ error: "You can only change your own account" });
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Sign in to continue" });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ error: "Your role does not permit this action" });
    next();
  };
}

module.exports = { authenticate, ownAccount, authorize };
