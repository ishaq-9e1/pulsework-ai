const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const User = require("../../model/user");
const cloud = require("../../config/cloudinary");
const { sign } = require("../../config/jwt");
const cookie = require("../../config/authCookie");
const password = "Task17TestPassword123!";
function databaseHooks() {
  let mongo;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await require("../../dbConfig")(mongo.getUri());
  }, 180000);
  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.connection.collections).map(collection => collection.deleteMany({})));
    for (const ip of ["127.0.0.1", "::ffff:127.0.0.1", "::1"])
      require("../../middleware/authRateLimit").resetKey(ip);
    cloud.upload.mockReset().mockRejectedValue(new Error("Unexpected Cloudinary upload"));
    cloud.destroy.mockReset().mockRejectedValue(new Error("Unexpected Cloudinary deletion"));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });
}
async function account(role = "Employee", label = role.toLowerCase()) {
  return User.create({ fullName: "Test " + label, email: label + "@example.test", password, role });
}
const session = user => `${cookie.name}=${sign(user)}`;
const api = () => request(require("../../app")());
function expectPublic(user) {
  expect(user).not.toHaveProperty("password");
  expect(user).not.toHaveProperty("authVersion");
  expect(user).not.toHaveProperty("pendingImageDeletes");
}
module.exports = { databaseHooks, account, session, api, password, expectPublic, User, cloud };
