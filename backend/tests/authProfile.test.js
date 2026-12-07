const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../model/user");
const cloud = require("../config/cloudinary");
const app = require("../app")();
const path = "/api/users/me/profile-image";
const credentials = { email: "profile@example.test", password: "SamplePassword12" };
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/t9sAAAAASUVORK5CYII=", "base64");
let mongo, token, userId;
const auth = () => "Bearer " + token;
const upload = (data, filename) => request(app).post(path).set("Authorization", auth()).attach("image", data, filename);

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  mongo = await MongoMemoryServer.create();
  await require("../dbConfig")(mongo.getUri());
});
after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("registration hashes once, login issues expiring owner token, me omits password", async () => {
  const response = await request(app).post("/api/auth/register").send({ ...credentials, fullName: "Profile Demo" }).expect(201);
  userId = response.body._id;
  assert.equal(response.body.password, undefined);
  const stored = await User.findById(userId).select("+password");
  assert.ok(await bcrypt.compare(credentials.password, stored.password));
  await request(app).post("/api/auth/login").send({ ...credentials, password: "WrongPassword" }).expect(401);
  const login = await request(app).post("/api/auth/login").send(credentials).expect(200);
  token = decodeURIComponent(login.headers["set-cookie"][0].split(";")[0].split("=").slice(1).join("="));
  assert.equal(login.body.token, undefined);
  assert.match(login.headers["set-cookie"][0], /HttpOnly/);
  assert.equal(login.body.user.password, undefined);
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(payload.sub, userId);
  assert.equal(payload.exp - payload.iat, 3600);
  const me = await request(app).get("/api/auth/me").set("Authorization", auth()).expect(200);
  assert.equal(me.body._id, userId);
  assert.equal(me.body.password, undefined);
  const expired = jwt.sign({ sub: userId, iss: "pulseworks" }, process.env.JWT_SECRET, { expiresIn: -1 });
  for (const bad of ["", "Bearer invalid", "Bearer " + expired])
    await request(app).get("/api/auth/me").set("Authorization", bad).expect(401);
  await request(app).put("/users/" + userId).send({ password: "UnauthorizedChange" }).expect(401);
});

test("requires login and validates the size, extension, MIME and actual image signature", async () => {
  await request(app).post(path).expect(401);
  await request(app).delete(path).expect(401);
  await request(app).post(path).set("Authorization", auth()).expect(400);
  await upload(Buffer.from("text file"), "demo.txt").expect(415);
  await upload(Buffer.alloc(512), "demo.png").expect(415);
  await upload(png, { filename: "demo.jpg", contentType: "image/png" }).expect(415);
  await upload(Buffer.alloc(2 * 1024 * 1024 + 1), "demo.png").expect(413);
});

test("uploads, replaces and retries remote cleanup using persisted MongoDB IDs", async (t) => {
  const assets = new Set();
  t.mock.method(cloud, "upload", async (buffer, id) => {
    assets.add(id);
    return "https://assets.example.test/" + id;
  });
  let failDelete = false;
  t.mock.method(cloud, "destroy", async (id) => {
    if (failDelete) throw new Error("provider unavailable");
    assets.delete(id);
  });
  const first = await upload(png, "one.png").expect(200);
  const second = await upload(png, "two.png").expect(200);
  assert.ok(!assets.has(first.body.profileImagePublicId));
  assert.ok(assets.has(second.body.profileImagePublicId));
  assert.equal((await User.findById(userId)).profileImageUrl, second.body.profileImageUrl);
  failDelete = true;
  await request(app).delete(path).set("Authorization", auth()).expect(500);
  failDelete = false;
  await request(app).delete(path).set("Authorization", auth()).expect(204);
  assert.equal(assets.size, 0);
  assert.equal((await User.findById(userId)).profileImagePublicId, null);
});

test("storage and database failures do not replace the current image", async (t) => {
  const uploader = t.mock.method(cloud, "upload", async () => { throw new Error("unavailable"); });
  await upload(png, "one.png").expect(500);
  uploader.mock.mockImplementation(async () => "https://assets.example.test/one");
  const destroy = t.mock.method(cloud, "destroy", async () => {});
  t.mock.method(User, "findOneAndUpdate", async () => { throw new Error("database unavailable"); });
  await upload(png, "one.png").expect(500);
  assert.equal(destroy.mock.callCount(), 1);
  assert.equal((await User.findById(userId)).profileImageUrl, null);
});
