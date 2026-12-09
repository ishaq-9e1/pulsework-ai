require("dotenv").config({
  path: require("node:path").join(__dirname, ".env"), quiet: true,
});
const mongoose = require("mongoose");
const { logger, errorDetails, closeLogger } = require("./config/logger");
const connectDB = require("./dbConfig");
const createApp = require("./app");
async function start() {
  mongoose.connection.on("error", error => logger.error("database.error", errorDetails(error)));
  mongoose.connection.on("disconnected", () => logger.info("database.disconnected"));
  await connectDB();
  logger.info("database.connected", { database: mongoose.connection.name });
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  const server = require("node:http").createServer(app);
  const io = require("./realtime/server").attachRealtime(server, app);
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, resolve);
    });
  } catch (error) {
    io.close();
    throw error;
  }
  logger.info("server.started", { port, environment: process.env.NODE_ENV || "development" });
  let stopping = false;
  function stop(signal) {
    if (stopping) return;
    stopping = true;
    logger.info("server.stopping", { signal });
    io.close(async () => {
      try {
        await mongoose.disconnect();
        logger.info("server.stopped");
        await closeLogger();
        process.exit(0);
      } catch (error) {
        logger.error("server.shutdown_failed", errorDetails(error));
        await closeLogger();
        process.exit(1);
      }
    });
  }
  process.on("SIGINT", () => stop("SIGINT"));
  process.on("SIGTERM", () => stop("SIGTERM"));
}
start().catch(async error => {
  logger.error("server.start_failed", errorDetails(error));
  await mongoose.disconnect();
  await closeLogger();
  process.exitCode = 1;
});
