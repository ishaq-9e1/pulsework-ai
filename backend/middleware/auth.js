const { verify } = require("../config/jwt");
const cookie = require("../config/authCookie");
const User = require("../model/user");

const unauthorized = message => Object.assign(new Error(message), { status: 401 });
async function sessionUser(token) {
  if (!token) throw unauthorized("Sign in to continue");
  let payload;
  try { payload = verify(token); }
  catch (error) {
    if (!["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) throw error;
    throw unauthorized("Invalid or expired token");
  }
  if (!/^[a-f0-9]{24}$/.test(payload.sub || "") || !Number.isFinite(payload.exp)) throw unauthorized("Invalid session");
  const user = await User.findById(payload.sub).select("+authVersion");
  if (!user || user.isActive === false) throw unauthorized("Account is unavailable");
  if ((payload.version || 0) !== (user.authVersion || 0)) throw unauthorized("Session ended. Sign in again");
  return { user, payload };
}
async function authenticate(req, res, next) {
  const header = req.get("authorization");
  const match = /^Bearer ([^\s]+)$/i.exec(header || "");
  if (header && !match) return res.status(401).json({ error: "Invalid bearer token" });
  try { req.user = (await sessionUser(match?.[1] || req.cookies?.[cookie.name])).user; }
  catch (error) {
    if (error.status !== 401) throw error;
    return res.status(401).json({ error: error.message });
  }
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

module.exports = { authenticate, ownAccount, authorize, sessionUser };
