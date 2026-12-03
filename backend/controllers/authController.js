const bcrypt = require("bcryptjs");
const User = require("../model/user");
const { sign } = require("../config/jwt");

async function register(req, res) {
  res.status(201).json(await User.create(req.validatedBody));
}

async function login(req, res) {
  const { email, password } = req.validatedBody;
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ error: "Invalid email or password" });
  res.json({ token: sign(user), user });
}

function me(req, res) {
  res.json(req.user);
}

module.exports = { register, login, me };
