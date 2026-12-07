const jwt = require("jsonwebtoken");

function secret() {
  const key = process.env.JWT_SECRET;
  if (!key || Buffer.byteLength(key) < 32)
    throw new Error("Set a JWT_SECRET of at least 32 bytes in backend/.env");
  return key;
}

function sign(user) {
  return jwt.sign({ version: user.authVersion || 0 }, secret(), {
    algorithm: "HS256", subject: user.id, issuer: "pulseworks", expiresIn: "1h",
  });
}

function verify(token) {
  return jwt.verify(token, secret(), { algorithms: ["HS256"], issuer: "pulseworks" });
}

module.exports = { sign, verify };
