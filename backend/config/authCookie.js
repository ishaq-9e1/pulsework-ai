const name = "pulseworks_session";
function options() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", path: "/", maxAge: 3600000 };
}
module.exports = { name, options };
