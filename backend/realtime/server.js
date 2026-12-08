const { Server } = require("socket.io");
const parseCookies = require("cookie-parser")();
const { sessionUser } = require("../middleware/auth");
const cookie = require("../config/authCookie");
const room = id => "user:" + String(id);

function disconnectUser(app, id, reason = "session-ended") {
  const io = app.get("io");
  if (!io) return;
  io.to(room(id)).emit("session:ended", { reason });
  io.in(room(id)).disconnectSockets(true);
}
function attachRealtime(server, app) {
  const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  const io = new Server(server, {
    cors: { origin, credentials: true },
    allowRequest: (req, done) => done(null, !req.headers.origin || req.headers.origin === origin),
    maxHttpBufferSize: 16384,
  });
  app.set("io", io);
  io.use(async (socket, next) => {
    try {
      await new Promise((resolve, reject) => parseCookies(socket.request, {}, error => error ? reject(error) : resolve()));
      const { user, payload } = await sessionUser(socket.request.cookies?.[cookie.name]);
      socket.data.userId = user.id;
      socket.data.role = user.role;
      socket.data.version = user.authVersion || 0;
      socket.data.expiresAt = payload.exp * 1000;
      next();
    } catch (error) {
      const denied = new Error(error.status === 401 ? "Sign in to receive live updates" : "Live updates are temporarily unavailable");
      denied.data = { code: error.status === 401 ? "UNAUTHENTICATED" : "UNAVAILABLE" };
      next(denied);
    }
  });
  io.on("connection", socket => {
    // Clients cannot choose rooms or broadcast events; membership is server-controlled.
    socket.join(room(socket.data.userId));
    const timer = setTimeout(() => {
      socket.emit("session:ended", { reason: "expired" });
      socket.disconnect(true);
    }, Math.max(0, socket.data.expiresAt - Date.now()));
    timer.unref();
    socket.on("disconnect", () => clearTimeout(timer));
  });
  return io;
}
module.exports = { attachRealtime, disconnectUser, room };
