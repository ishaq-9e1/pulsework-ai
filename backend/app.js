const express = require("express");
const cors = require("cors");
const helmetConfig = require("./config/helmetConfig");
const corsConfig = require("./corsConfig");
const { rejectOperatorKeys } = require("./middleware/validate");
const { notFound, errorHandler } = require("./middleware/errorHandler");
function createApp(options = {}) {
  const app = express();
  app.locals.logger = options.logger || require("./config/logger").logger;
  app.disable("x-powered-by");
  app.use(require("./middleware/requestLogger").requestLogger);
  app.use(helmetConfig);
  require("./config/deployment").configureDeployment(app);
  app.use(cors(corsConfig()));
  app.use(express.json({ limit: "32kb" }));
  app.use(require("cookie-parser")());
  app.use(rejectOperatorKeys);
  app.get("/", (req, res) =>
    res.json({
      message: "PulseWorks backend is running",
      employeeEndpoint: "/api/employees",
    }),
  );
  app.get(["/api/health", "/health"], (req, res) =>
    res.status(require("mongoose").connection.readyState === 1 ? 200 : 503).json({
      status: require("mongoose").connection.readyState === 1 ? "ok" : "unavailable",
      database:
        require("mongoose").connection.readyState === 1
          ? "connected"
          : "not connected",
      employeeStorage: process.env.EMPLOYEE_STORAGE || "mongo",
    }),
  );
  app.use(["/api/employees", "/employees"], require("./routes/employeeRoutes"));
  app.use(["/api/users", "/users"], require("./routes/userRoutes"));
  app.use("/api/ai", require("./routes/aiRoutes"));
  app.use("/api/auth", require("./routes/authRoutes"));
  app.use(["/api/tasks", "/tasks"], require("./routes/taskRoutes"));
  app.use("/api/teams", require("./routes/teamRoutes"));
  app.use("/api/projects", require("./routes/projectRoutes"));
  app.use("/api/dashboard", require("./routes/dashboardRoutes"));
  app.use("/api", require("./routes/activityRoutes"));
  app.use("/api", require("./routes/logRoutes"));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
module.exports = createApp;
