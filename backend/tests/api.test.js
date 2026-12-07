const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { MongoMemoryServer } = require("mongodb-memory-server");
const supertest = require("supertest");
let managerToken;
function request(application) {
  const client = supertest(application);
  for (const method of ["get", "post", "put", "delete"]) {
    const send = client[method].bind(client);
    client[method] = (...args) => send(...args).set("Authorization", managerToken);
  }
  return client;
}
process.env.NODE_ENV = "test";
process.env.EMPLOYEE_STORAGE = "memory";
const app = require("../app")();
const User = require("../model/user");
const Task = require("../model/task");
let mongo;
let userId;
let authorization;
process.env.JWT_SECRET = require("node:crypto").randomBytes(32).toString("hex");
let taskId;
const user = {
  fullName: "  Intern Student  ",
  email: "INTERN@EXAMPLE.COM",
  password: "PracticePass123",
  role: "Employee",
};
const notFoundId = "abcdef1234567890abcdef12";
before(
  async () => {
    mongo = await MongoMemoryServer.create();
    await require("../dbConfig")(mongo.getUri());
    const manager = await User.create({ fullName: "Test Manager", email: "manager@example.test",
      password: "ManagerPassword123", role: "Admin" });
    managerToken = "Bearer " + require("../config/jwt").sign(manager);
  },
  { timeout: 180000 },
);
after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("security headers, CORS origins and preflight", async () => {
  const allowed = await request(app)
    .get("/health")
    .set("Origin", "http://localhost:5173")
    .expect(200);
  assert.equal(
    allowed.headers["access-control-allow-origin"],
    "http://localhost:5173",
  );
  assert.equal(allowed.headers["x-content-type-options"], "nosniff");
  assert.ok(allowed.headers["content-security-policy"]);
  assert.equal(allowed.headers["x-powered-by"], undefined);
  assert.equal(allowed.body.database, "connected");
  await request(app)
    .get("/health")
    .set("Origin", "https://unapproved.example")
    .expect(403);
  await request(app).get("/health").expect(200);
  const preflight = await request(app)
    .options("/tasks")
    .set("Origin", "http://localhost:5173")
    .set("Access-Control-Request-Method", "PUT")
    .expect(204);
  assert.equal(
    preflight.headers["access-control-allow-methods"],
    "GET,POST,PUT,DELETE",
  );
  const patch = await request(app)
    .options("/tasks")
    .set("Origin", "http://localhost:5173")
    .set("Access-Control-Request-Method", "PATCH")
    .expect(204);
  assert.ok(!patch.headers["access-control-allow-methods"].includes("PATCH"));
});

test("employee CRUD works with the Task 8 in-memory array", async () => {
  const created = await request(app)
    .post("/employees")
    .send({ name: "  Employee One  ", email: "EMPLOYEE@EXAMPLE.COM" })
    .expect(201);
  const id = created.body.id;
  assert.equal(created.body.name, "Employee One");
  assert.equal(created.body.email, "employee@example.com");
  await request(app)
    .post("/employees")
    .send({ name: "Another Person", email: "employee@example.com" })
    .expect(409);
  const list = await request(app).get("/employees").expect(200);
  assert.ok(list.body.some((employee) => employee.id === id));
  await request(app)
    .get("/employees/" + id)
    .expect(200);
  await request(app)
    .put("/employees/" + id)
    .send({ name: "Updated Employee" })
    .expect(200);
  await request(app).get("/employees/invalid").expect(400);
  await request(app)
    .post("/employees")
    .send({ name: "Missing Email" })
    .expect(400);
  await request(app)
    .delete("/employees/" + id)
    .expect(200);
  await request(app)
    .get("/employees/" + id)
    .expect(404);
});

test("user creation hashes passwords, sanitizes strings and excludes password responses", async () => {
  const created = await request(app).post("/users").send(user).expect(201);
  userId = created.body._id;
  authorization = "Bearer " + require("../config/jwt").sign({ id: userId });
  assert.equal(created.body.fullName, "Intern Student");
  assert.equal(created.body.email, "intern@example.com");
  assert.equal(created.body.password, undefined);
  const saved = await User.findById(userId).select("+password");
  assert.notEqual(saved.password, user.password);
  assert.equal(await bcrypt.compare(user.password, saved.password), true);
  const listed = await request(app).get("/users").expect(200);
  assert.equal(listed.body[0].password, undefined);
  const fetched = await request(app)
    .get("/users/" + userId)
    .expect(200);
  assert.equal(fetched.body.password, undefined);
  await request(app).post("/users").send(user).expect(409);
});

test("user input validation rejects missing fields, injection, XSS and privilege updates", async () => {
  for (const body of [
    {},
    { ...user, email: "bad" },
    { ...user, password: "short" },
    { ...user, password: "é".repeat(40) },
    { ...user, fullName: "<script>alert(1)</script>" },
    { ...user, email: { $ne: null } },
    { ...user, admin: true },
    { ...user, role: "Owner" },
  ])
    await request(app).post("/users").send(body).expect(400);
  await request(app)
    .put("/users/" + userId)
    .set("Authorization", authorization)
    .send({ role: "Manager" })
    .expect(400);
  await request(app)
    .put("/users/" + userId)
    .set("Authorization", authorization)
    .send({ $set: { fullName: "Injected" } })
    .expect(400);
  await request(app).get("/users/invalid").expect(400);
  await request(app)
    .get("/users/" + notFoundId)
    .expect(404);
  await request(app)
    .put("/users/" + notFoundId)
    .set("Authorization", authorization)
    .send({ fullName: "Nobody Here" })
    .expect(403);
  await request(app)
    .delete("/users/" + notFoundId)
    .set("Authorization", authorization)
    .expect(403);
  await request(app)
    .put("/users/" + userId)
    .set("Authorization", authorization)
    .send({})
    .expect(400);
  await request(app)
    .post("/users")
    .set("Content-Type", "application/json")
    .send("{broken")
    .expect(400);
});

test("updating a password hashes it again without exposing it", async () => {
  const updated = await request(app)
    .put("/users/" + userId)
    .set("Authorization", authorization)
    .send({ fullName: "Updated Student", password: "ReplacementPass123" })
    .expect(200);
  assert.equal(updated.body.password, undefined);
  const saved = await User.findById(userId).select("+password");
  assert.equal(
    await bcrypt.compare("ReplacementPass123", saved.password),
    true,
  );
  assert.equal(await bcrypt.compare(user.password, saved.password), false);
  assert.equal(saved.fullName, "Updated Student");
});

test("task CRUD validates assignee and returns populated data without passwords", async () => {
  const data = {
    title: "  Build task APIs  ",
    description: "Create the daily task endpoints.",
    assignedTo: userId,
    priority: "High",
    dueDate: "2026-12-20",
    status: "Pending",
  };
  const created = await request(app).post("/tasks").send(data).expect(201);
  taskId = created.body._id;
  assert.equal(created.body.title, "Build task APIs");
  assert.equal(created.body.assignedTo.fullName, "Updated Student");
  assert.equal(created.body.assignedTo.password, undefined);
  assert.ok(await Task.findById(taskId));
  assert.equal((await request(app).get("/tasks").expect(200)).body.length, 1);
  await request(app)
    .get("/tasks/" + taskId)
    .expect(200);
  const updated = await request(app)
    .put("/tasks/" + taskId)
    .send({ status: "Completed" })
    .expect(200);
  assert.equal(updated.body.status, "Completed");
  assert.equal(updated.body.priority, "High");
  await request(app)
    .delete("/users/" + userId)
    .set("Authorization", authorization)
    .expect(409);
});

test("task validation covers malformed and nonexistent ObjectIds, enums and dates", async () => {
  const data = {
    title: "A valid task",
    description: "A valid description",
    assignedTo: userId,
    dueDate: "2026-12-20",
  };
  for (const body of [
    {},
    { ...data, title: "x" },
    { ...data, assignedTo: "bad" },
    { ...data, assignedTo: notFoundId },
    { ...data, priority: "Urgent" },
    { ...data, status: "Done" },
    { ...data, dueDate: "2026-02-30" },
    { ...data, $where: "bad" },
    { ...data, description: "<img src=x onerror=alert(1)>" },
    { ...data, "profile.role": "Admin" },
  ])
    await request(app).post("/tasks").send(body).expect(400);
  await request(app).get("/tasks/invalid").expect(400);
  await request(app)
    .get("/tasks/" + notFoundId)
    .expect(404);
  await request(app)
    .put("/tasks/" + taskId)
    .send({ assignedTo: notFoundId })
    .expect(400);
  await request(app)
    .put("/tasks/" + taskId)
    .send({ unknown: true })
    .expect(400);
  await request(app)
    .put("/tasks/" + taskId)
    .send({})
    .expect(400);
  await request(app)
    .put("/tasks/" + notFoundId)
    .send({ status: "Completed" })
    .expect(404);
  await request(app)
    .delete("/tasks/" + notFoundId)
    .expect(404);
  const defaults = await request(app).post("/tasks").send(data).expect(201);
  assert.equal(defaults.body.priority, "Medium");
  assert.equal(defaults.body.status, "Pending");
  await request(app)
    .delete("/tasks/" + defaults.body._id)
    .expect(200);
});

test("task and user deletion remove records from MongoDB", async () => {
  await request(app)
    .delete("/tasks/" + taskId)
    .expect(200);
  assert.equal(await Task.findById(taskId), null);
  await request(app)
    .get("/tasks/" + taskId)
    .expect(404);
  await request(app)
    .delete("/users/" + userId)
    .set("Authorization", authorization)
    .expect(200);
  assert.equal(await User.findById(userId), null);
  await request(app).get("/does-not-exist").expect(404);
});

test("MongoDB employee mode also supports the CRUD.txt lesson", async () => {
  process.env.EMPLOYEE_STORAGE = "mongo";
  try {
    const created = await request(app)
      .post("/employees")
      .send({ name: "Mongo Employee", email: "mongo@example.com" })
      .expect(201);
    const id = created.body._id;
    assert.ok(id);
    await request(app)
      .get("/employees/" + id)
      .expect(200);
    await request(app).get("/employees").expect(200);
    await request(app)
      .post("/employees")
      .send({ name: "Duplicate Person", email: "mongo@example.com" })
      .expect(409);
    await request(app)
      .put("/employees/" + id)
      .send({ name: "Updated Mongo Employee" })
      .expect(200);
    await request(app).get("/employees/invalid").expect(400);
    await request(app)
      .delete("/employees/" + id)
      .expect(200);
    await request(app)
      .get("/employees/" + id)
      .expect(404);
  } finally {
    process.env.EMPLOYEE_STORAGE = "memory";
  }
});

test("api-prefixed routes match the shared Axios base URL", async () => {
  const health = await request(app)
    .get("/api/health")
    .set("Origin", "http://localhost:5173")
    .expect(200);
  assert.equal(health.body.database, "connected");
  assert.equal(
    health.headers["access-control-allow-origin"],
    "http://localhost:5173",
  );
  for (const endpoint of ["employees", "users", "tasks"]) {
    const prefixed = await request(app)
      .get("/api/" + endpoint)
      .expect(200);
    const original = await request(app)
      .get("/" + endpoint)
      .expect(200);
    assert.deepEqual(prefixed.body, original.body);
  }
  const preflight = await request(app)
    .options("/api/employees")
    .set("Origin", "http://localhost:5173")
    .set("Access-Control-Request-Method", "PUT")
    .set("Access-Control-Request-Headers", "content-type")
    .expect(204);
  assert.ok(preflight.headers["access-control-allow-methods"].includes("PUT"));
});

test("default employee storage uses MongoDB ObjectIds and persists across app instances", async () => {
  delete process.env.EMPLOYEE_STORAGE;
  try {
    const created = await request(app)
      .post("/api/employees")
      .send({ name: "Connected Employee", email: "connected@example.com" })
      .expect(201);
    const id = created.body._id;
    assert.match(id, /^[a-f0-9]{24}$/);
    assert.equal(
      (await require("../model/employee").findById(id)).name,
      "Connected Employee",
    );
    const freshApp = require("../app")();
    await request(freshApp)
      .get("/api/employees/" + id)
      .expect(200);
    const updated = await request(freshApp)
      .put("/api/employees/" + id)
      .send({
        name: "Updated Connected Employee",
        email: "connected@example.com",
      })
      .expect(200);
    assert.equal(updated.body.name, "Updated Connected Employee");
    assert.equal(
      (await require("../model/employee").findById(id)).name,
      "Updated Connected Employee",
    );
    await request(app)
      .post("/api/employees")
      .send({ name: "Duplicate Employee", email: "connected@example.com" })
      .expect(409);
    await request(app).get("/api/employees/invalid").expect(400);
    await request(app)
      .delete("/api/employees/" + id)
      .expect(200);
    assert.equal(await require("../model/employee").findById(id), null);
  } finally {
    process.env.EMPLOYEE_STORAGE = "memory";
  }
});
