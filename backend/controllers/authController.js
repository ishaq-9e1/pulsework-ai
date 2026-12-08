const bcrypt = require("bcryptjs");
const User = require("../model/user");
const cookie = require("../config/authCookie");
const { sign } = require("../config/jwt");

async function register(req, res) {
  const user = await User.create(req.validatedBody);
  await require("../services/activityService").recordActivity(req, { type: "user.created",
    message: `${user.fullName} registered an Employee account.`, performedBy: user, targetUser: user._id });
  res.status(201).json(user);
}

async function login(req, res) {
  const { email, password } = req.validatedBody;
  const user = await User.findOne({ email }).select("+password +authVersion");
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ error: "Invalid email or password" });
  if (user.isActive === false) return res.status(403).json({ error: "This account is inactive" });
  res.cookie(cookie.name, sign(user), cookie.options());
  res.json({ user });
}

function me(req, res) {
  res.json(req.user);
}

async function logout(req, res) {
  await User.updateOne({ _id: req.user.id }, { $inc: { authVersion: 1 } });
  require("../realtime/server").disconnectUser(req.app, req.user.id);
  const { maxAge, ...options } = cookie.options();
  void maxAge;
  res.clearCookie(cookie.name, options);
  res.sendStatus(204);
}
module.exports = { register, login, me, logout };
