const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");
const connectDB = require("../dbConfig");
const createApp = require("../app");

process.env.JWT_SECRET = require("node:crypto").randomBytes(32).toString("hex");
process.env.NODE_ENV = "test";
process.env.EMPLOYEE_STORAGE = "mongo";
process.env.CLIENT_ORIGIN ||= "http://127.0.0.1:5173";
let database;
let server;
let io;
let logger;
let closing = false;

async function stop() {
  if (closing) return;
  closing = true;
  if (io) await new Promise(resolve => io.close(resolve));
  else if (server) await new Promise(resolve => server.close(resolve));
  if (logger) await logger.shutdown();
  await mongoose.disconnect();
  if (database) await database.stop();
}
async function start() {
  database = await MongoMemoryServer.create({ binary: { version: require("../package.json").config.mongodbMemoryServer.version } });
  await connectDB(database.getUri());
  await require("../model/employee").create({
    name: "Aarav Mehta",
    email: "aarav.browser-test@example.com",
  });
  await require("../model/user").create({
    fullName: "Browser Assignee", role: "Admin", email: "assignee@example.test", password: "BrowserPass123",
  });
  logger = require("../config/logger").createLogger({ transports: [] });
  const app = createApp({ logger });
  server = require("node:http").createServer(app);
  io = require("../realtime/server").attachRealtime(server, app);
  server.listen(3011, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  console.log("Temporary browser-test API: http://127.0.0.1:3011/api");
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stop()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });
}
start().catch(async (error) => {
  console.error(error);
  await stop();
  process.exitCode = 1;
});
