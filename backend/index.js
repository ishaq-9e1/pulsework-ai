require("dotenv").config({
  path: require("node:path").join(__dirname, ".env"),
});
const mongoose = require("mongoose");
const connectDB = require("./dbConfig");
const createApp = require("./app");
async function start() {
  await connectDB();
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  const server = require("node:http").createServer(app);
  const io = require("./realtime/server").attachRealtime(server, app);
  server.listen(port, () =>
    console.log("PulseWorks backend: http://localhost:" + port),
  );
  function stop() {
    io.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
start().catch((error) => {
  console.error("Startup failed:", error.message);
  process.exitCode = 1;
});
