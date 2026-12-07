const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../model/user");
const Task = require("../model/task");
const gemini = require("../services/geminiService");
const { sign } = require("../config/jwt");
const app = require("../app")();
let db, admin, manager, employee, outsider, adminAuth, managerAuth, employeeAuth;
const password = "ManagementTest123!";
const token = response => decodeURIComponent(response.headers["set-cookie"][0].split(";")[0].slice("pulseworks_session=".length));
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  db = await MongoMemoryServer.create();
  await require("../dbConfig")(db.getUri());
  [admin, manager, employee, outsider] = await User.create([
    { fullName: "Admin", email: "admin@example.test", role: "Admin", password },
    { fullName: "Manager", email: "manager@example.test", role: "Manager", password },
    { fullName: "Employee", email: "employee@example.test", password },
    { fullName: "Outsider", email: "outsider@example.test", password },
  ]);
  adminAuth = "Bearer " + sign(admin); managerAuth = "Bearer " + sign(manager); employeeAuth = "Bearer " + sign(employee);
});
after(async () => { await mongoose.disconnect(); await db?.stop(); });

test("HttpOnly cookies authenticate requests, expire and are cleared on logout", async () => {
  const user = await User.create({ fullName: "Cookie Demo", email: "cookie@example.test", password });
  const agent = request.agent(app);
  await agent.get("/api/auth/me").expect(401);
  await agent.post("/api/auth/login").send({ email: user.email, password: "WrongPassword123" }).expect(401);
  const login = await agent.post("/api/auth/login").send({ email: user.email, password }).expect(200);
  const cookie = login.headers["set-cookie"][0];
  assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Max-Age=3600/); assert.equal(login.body.token, undefined);
  assert.equal(login.body.user.password, undefined);
  await agent.get("/api/auth/me").expect(200);
  await request(app).get("/api/auth/me").set("Cookie", "pulseworks_session=invalid").expect(401);
  const expired = require("jsonwebtoken").sign({ sub: user.id, iss: "pulseworks" }, process.env.JWT_SECRET, { expiresIn: -1 });
  await request(app).get("/api/auth/me").set("Cookie", "pulseworks_session=" + expired).expect(401);
  const logout = await agent.post("/api/auth/logout").expect(204);
  assert.match(logout.headers["set-cookie"][0], /Expires=Thu, 01 Jan 1970/);
  await agent.get("/api/auth/me").expect(401);
  await request(app).get("/api/auth/me").set("Authorization", "Bearer " + token(login)).expect(401);
  process.env.NODE_ENV = "production";
  assert.equal(require("../config/authCookie").options().secure, true);
  process.env.NODE_ENV = "test";
});
test("users support role filters, literal search, pagination and safe combined edits", async () => {
  const created = await request(app).post("/api/users").set("Authorization", adminAuth)
    .send({ fullName: "Literal [Person]", email: "literal@example.test", password, role: "Employee" }).expect(201);
  const found = await request(app).get("/api/users?search=%5BPerson%5D&page=1&limit=1&role=Employee")
    .set("Authorization", adminAuth).expect(200);
  assert.equal(found.body.total, 1); assert.equal(found.body.data[0]._id, created.body._id);
  assert.equal(found.body.data[0].password, undefined);
  await request(app).get("/api/users?page=0").set("Authorization", adminAuth).expect(400);
  await request(app).get("/api/users?limit=101").set("Authorization", adminAuth).expect(400);
  const duplicate = await request(app).put("/api/users/" + created.body._id).set("Authorization", adminAuth)
    .send({ email: admin.email, role: "Manager" }).expect(409);
  assert.ok(duplicate.body.error);
  assert.equal((await User.findById(created.body._id)).role, "Employee");
  await request(app).delete("/api/users/" + created.body._id).set("Authorization", adminAuth).expect(200);
});
test("team/project/task relationships, membership revocation and progress are enforced", async () => {
  const teamData = { name: "Delivery team", leader: manager.id, members: [employee.id], description: "Team demo" };
  await request(app).post("/api/teams").set("Authorization", managerAuth).send(teamData).expect(403);
  await request(app).post("/api/teams").set("Authorization", adminAuth).send({ ...teamData, members: [employee.id, employee.id] }).expect(400);
  const team = (await request(app).post("/api/teams").set("Authorization", adminAuth).send(teamData).expect(201)).body;
  const projectData = { name: "Workspace release", description: "Build and verify", startDate: "2026-12-01", endDate: "2026-12-30", manager: manager.id, teams: [team._id], status: "Active" };
  await request(app).post("/api/projects").set("Authorization", managerAuth).send({ ...projectData, endDate: "2026-11-01" }).expect(400);
  const project = (await request(app).post("/api/projects").set("Authorization", managerAuth).send(projectData).expect(201)).body;
  await request(app).get("/api/projects/" + project._id).set("Authorization", employeeAuth).expect(200);
  await request(app).get("/api/projects/" + project._id).set("Authorization", "Bearer " + sign(outsider)).expect(403);
  await request(app).put("/api/projects/" + project._id).set("Authorization", employeeAuth).send({ status: "Completed" }).expect(403);
  const taskData = { title: "Verify delivery", description: "Run checks and report outcomes", assignedTo: employee.id, project: project._id, dueDate: "2026-12-20" };
  await request(app).post("/api/tasks").set("Authorization", managerAuth).send({ ...taskData, assignedTo: outsider.id }).expect(400);
  const task = (await request(app).post("/api/tasks").set("Authorization", managerAuth).send(taskData).expect(201)).body;
  await request(app).delete("/api/projects/" + project._id).set("Authorization", managerAuth).expect(409);
  await request(app).delete("/api/teams/" + team._id).set("Authorization", adminAuth).expect(409);
  await request(app).put("/api/users/" + employee.id + "/role").set("Authorization", adminAuth).send({ role: "Manager" }).expect(409);
  const listed = await request(app).get("/api/tasks?page=1&limit=1&status=Pending&project=" + project._id).set("Authorization", employeeAuth).expect(200);
  assert.equal(listed.body.total, 1);
  await request(app).put("/api/tasks/" + task._id).set("Authorization", employeeAuth).send({ status: "In Review" }).expect(200);
  await request(app).put("/api/tasks/" + task._id).set("Authorization", employeeAuth).send({ status: "Completed" }).expect(200);
  const progress = await request(app).get("/api/projects/" + project._id).set("Authorization", employeeAuth).expect(200);
  assert.equal(progress.body.progress, 100);
  const dashboard = await request(app).get("/api/dashboard").set("Authorization", employeeAuth).expect(200);
  assert.equal(dashboard.body.totalTeams, 1); assert.equal(dashboard.body.taskStatus.Completed, 1);
  await request(app).put("/api/teams/" + team._id).set("Authorization", adminAuth).send({ members: [] }).expect(200);
  await request(app).get("/api/tasks/" + task._id).set("Authorization", employeeAuth).expect(403);
  assert.equal((await request(app).get("/api/tasks").set("Authorization", employeeAuth)).body.length, 0);
  await request(app).delete("/api/tasks/" + task._id).set("Authorization", adminAuth).expect(200);
  await request(app).delete("/api/projects/" + project._id).set("Authorization", managerAuth).expect(204);
  await request(app).delete("/api/teams/" + team._id).set("Authorization", adminAuth).expect(204);
});
test("summary proxy sanitises input, handles failures and shares the AI rate limit", async (t) => {
  const summary = "Validate the release and report the results.";
  const mock = t.mock.method(gemini, "generate", async () => ({ text: summary }));
  const body = { description: "<b>Validate release</b><script>bad()</script>" };
  await request(app).post("/api/ai/summarize").send(body).expect(401);
  const own = "Bearer " + sign(outsider);
  await request(app).post("/api/ai/summarize").set("Authorization", own).send({ description: "" }).expect(400);
  await request(app).post("/api/ai/summarize").set("Authorization", own).send({ description: "x".repeat(12001) }).expect(400);
  const response = await request(app).post("/api/ai/summarize").set("Authorization", own).send(body).expect(200);
  assert.equal(response.body.summary, summary);
  assert.equal(mock.mock.calls[0].arguments[0], JSON.stringify({ description: "Validate release" }));
  assert.equal(JSON.stringify(response.body).includes("GEMINI_API_KEY"), false);
  mock.mock.mockImplementation(async () => { throw Object.assign(new Error("AI upstream failed"), { status: 502, expose: true }); });
  await request(app).post("/api/ai/summarize").set("Authorization", own).send(body).expect(502);
  mock.mock.mockImplementation(async () => ({ text: summary }));
  for (let i = 0; i < 6; i++) await request(app).post("/api/ai/summarize").set("Authorization", own).send(body).expect(200);
  const blocked = await request(app).post("/api/ai/generate").set("Authorization", own).send({ prompt: "Hello" }).expect(429);
  assert.ok(Number(blocked.headers["retry-after"]) >= 1);
});
test("Gemini service handles upstream errors without leaking credentials", async (t) => {
  process.env.GEMINI_API_KEY = "test-private-key"; process.env.GEMINI_MODEL = "test-model";
  const mock = t.mock.method(global, "fetch", async () => ({ ok: false, status: 401 }));
  await assert.rejects(gemini.generate("test"), error => error.status === 502 && !error.message.includes(process.env.GEMINI_API_KEY));
  mock.mock.mockImplementation(async () => ({ ok: false, status: 429 }));
  await assert.rejects(gemini.generate("test"), error => error.status === 429);
  mock.mock.mockImplementation(async () => ({ ok: true, json: async () => ({ candidates: [] }) }));
  await assert.rejects(gemini.generate("test"), error => error.status === 422);
  mock.mock.mockImplementation(async () => { throw new Error("Network"); });
  await assert.rejects(gemini.generate("test"), error => error.status === 503);
});

test("account endpoints rate-limit attempts while authenticated reads still work", async () => {
  let blocked;
  for (let i = 0; i < 31; i++) {
    const response = await request(app).post(i % 2 ? "/api/auth/register" : "/api/auth/login").send({});
    if (response.status === 429) { blocked = response; break; }
    assert.equal(response.status, 400);
  }
  assert.equal(blocked?.status, 429);
  assert.ok(Number(blocked.headers["retry-after"]) >= 1);
  await request(app).get("/api/auth/me").set("Authorization", adminAuth).expect(200);
});
