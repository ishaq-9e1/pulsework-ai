const mongoose = require("mongoose");
mongoose.set("sanitizeFilter", true);
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri)
    throw new Error(
      "MONGODB_URI is missing. Copy backend/.env.example to backend/.env and set your connection string.",
    );
  await mongoose.connect(uri, {
    dbName: "pulseworksDB",
    serverSelectionTimeoutMS: 10000,
  });
  await Promise.all([
    require("./model/user").init(),
    require("./model/task").init(),
    require("./model/team").init(),
    require("./model/project").init(),
    require("./model/employee").init(),
    require("./model/activity").init(),
    require("./model/comment").init(),
  ]);
  return mongoose.connection;
}
module.exports = connectDB;
