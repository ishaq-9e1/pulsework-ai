function corsConfig(
  allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173",
) {
  return {
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
    origin(origin, callback) {
      if (!origin || origin === allowedOrigin) return callback(null, true);
      const error = new Error("This origin is not allowed");
      error.status = 403;
      return callback(error);
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  };
}
module.exports = corsConfig;
