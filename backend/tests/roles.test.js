const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../model/user");
const Task = require("../model/task");
const Employee = require("../model/employee");
const { sign } = require("../config/jwt");
const app = require("../app")();
let database, admin, manager, employee, other, secondManager, adminAuth, managerAuth, employeeAuth;
const password = "TestPassword123";
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.EMPLOYEE_STORAGE = "mongo";
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  database = await MongoMemoryServer.create();
  await require("../dbConfig")(database.getUri());
  [admin, manager, employee, other, secondManager] = await User.create([
    { fullName: "Admin", email: "admin@example.test", password, role: "Admin" },
    { fullName: "Manager", email: "manager@example.test", password, role: "Manager" },
    { fullName: "Employee", email: "employee@example.test", password },
    { fullName: "Other Employee", email: "other@example.test", password },
    { fullName: "Other Manager", email: "manager2@example.test", password, role: "Manager" },
  ]);
  adminAuth = "Bearer " + sign(admin);
  managerAuth = "Bearer " + sign(manager);
  employeeAuth = "Bearer " + sign(employee);
});
after(async () => {
  await mongoose.disconnect();
  await database?.stop();
});
test("workspace endpoints require signed JWTs, including original aliases", async () => {
  for (const prefix of ["/api", ""]) {
    for (const path of ["/tasks", "/employees", "/users"])
      await request(app).get(prefix + path).expect(401);
    for (const path of ["/tasks", "/employees", "/users"])
      for (const method of ["post", "put", "delete"])
        await request(app)[method](prefix + path + (method === "post" ? "" : "/" + other.id)).send({}).expect(401);
  }
  const expired = jwt.sign({ sub: employee.id, iss: "pulseworks" }, process.env.JWT_SECRET, { expiresIn: -1 });
  const forged = jwt.sign({ sub: employee.id, role: "Admin", iss: "pulseworks" }, "wrong-secret");
  for (const token of [expired, forged, "invalid"])
    await request(app).get("/api/tasks").set("Authorization", "Bearer " + token).expect(401);
});
test("only Admin manages users, account roles and employee records", async () => {
  await request(app).get("/api/users").set("Authorization", adminAuth).expect(200);
  for (const auth of [managerAuth, employeeAuth]) {
    await request(app).get("/api/users").set("Authorization", auth).expect(403);
    await request(app).post("/api/users").set("Authorization", auth).send({}).expect(403);
    await request(app).put("/api/users/" + other.id + "/role").set("Authorization", auth).send({ role: "Admin" }).expect(403);
    await request(app).post("/api/employees").set("Authorization", auth).send({}).expect(403);
  }
  await request(app).get("/api/employees").set("Authorization", employeeAuth).expect(403);
  const created = await request(app).post("/api/employees").set("Authorization", adminAuth)
    .send({ name: "Managed Employee", email: "managed@example.test" }).expect(201);
  await request(app).delete("/api/employees/" + created.body._id).set("Authorization", managerAuth).expect(403);
  await request(app).delete("/api/employees/" + created.body._id).set("Authorization", adminAuth).expect(200);
  await request(app).get("/api/users/" + other.id).set("Authorization", employeeAuth).expect(403);
});
test("Manager and Employee task scopes prevent cross-account reads and writes", async () => {
  const make = (user, assignedTo, title) => request(app).post("/api/tasks").set("Authorization", user).send({
    title, description: "Permission check", assignedTo, dueDate: "2026-12-20",
  });
  await make(employeeAuth, employee.id, "Forbidden task").expect(403);
  const task = (await make(managerAuth, employee.id, "Managed task").expect(201)).body;
  assert.equal(task.manager._id, manager.id);
  const foreign = await Task.create({ title: "Other manager task", description: "Private",
    assignedTo: other.id, manager: secondManager.id, dueDate: "2026-12-20" });
  for (const auth of [managerAuth, employeeAuth]) {
    const listed = await request(app).get("/api/tasks").set("Authorization", auth).expect(200);
    assert.ok(listed.body.some(row => row._id === task._id));
    assert.ok(!listed.body.some(row => row._id === foreign.id));
    await request(app).get("/api/tasks/" + foreign.id).set("Authorization", auth).expect(403);
    await request(app).put("/api/tasks/" + foreign.id).set("Authorization", auth).send({ status: "Completed" }).expect(403);
    await request(app).delete("/api/tasks/" + task._id).set("Authorization", auth).expect(403);
  }
  await request(app).put("/api/tasks/" + task._id).set("Authorization", employeeAuth)
    .send({ title: "Hijacked task" }).expect(403);
  await request(app).put("/api/tasks/" + task._id).set("Authorization", employeeAuth)
    .send({ status: "In Progress" }).expect(200);
  await request(app).put("/api/tasks/" + task._id).set("Authorization", managerAuth)
    .send({ manager: secondManager.id }).expect(403);
  await request(app).put("/api/tasks/" + task._id).set("Authorization", adminAuth)
    .send({ manager: secondManager.id }).expect(200);
  await request(app).get("/api/tasks/" + task._id).set("Authorization", managerAuth).expect(403);
  await request(app).delete("/api/tasks/" + task._id).set("Authorization", adminAuth).expect(200);
  await Task.deleteOne({ _id: foreign.id });
});
test("public signup cannot grant privileges; role changes apply to existing tokens", async () => {
  for (const role of ["Admin", "Manager"])
    await request(app).post("/api/auth/register").send({ fullName: "Escalation Attempt",
      email: "bad@example.test", password, role }).expect(400);
  await request(app).put("/api/users/" + employee.id).set("Authorization", employeeAuth)
    .send({ role: "Admin" }).expect(400);
  await request(app).put("/api/users/" + admin.id + "/role").set("Authorization", adminAuth)
    .send({ role: "Employee" }).expect(403);
  await request(app).put("/api/users/" + employee.id + "/role").set("Authorization", adminAuth)
    .send({ role: "Admin" }).expect(200);
  await request(app).get("/api/users").set("Authorization", employeeAuth).expect(200);
  await request(app).put("/api/users/" + employee.id + "/role").set("Authorization", adminAuth)
    .send({ role: "Employee" }).expect(200);
  await request(app).get("/api/users").set("Authorization", employeeAuth).expect(403);
});
test("deactivation blocks login and existing sessions; activation restores access", async () => {
  await request(app).put("/api/users/" + admin.id + "/status").set("Authorization", adminAuth)
    .send({ isActive: false }).expect(403);
  await request(app).put("/api/users/" + employee.id + "/status").set("Authorization", managerAuth)
    .send({ isActive: false }).expect(403);
  await request(app).put("/api/users/" + employee.id + "/status").set("Authorization", adminAuth)
    .send({ isActive: false }).expect(200);
  await request(app).get("/api/auth/me").set("Authorization", employeeAuth).expect(401);
  await request(app).post("/api/auth/login").send({ email: employee.email, password }).expect(403);
  await request(app).put("/api/users/" + employee.id + "/status").set("Authorization", adminAuth)
    .send({ isActive: true }).expect(200);
  await request(app).get("/api/auth/me").set("Authorization", employeeAuth).expect(200);
});
test("assignee directory is role-aware and Manager sees relevant employee details", async () => {
  const own = await request(app).get("/api/users/assignees").set("Authorization", employeeAuth).expect(200);
  assert.deepEqual(own.body.map(user => user._id), [employee.id]);
  const candidates = await request(app).get("/api/users/assignees").set("Authorization", managerAuth).expect(200);
  assert.ok(candidates.body.every(user => user.role === "Employee" || user._id === manager.id));
  const relevant = await Employee.create({ name: "Relevant Employee", email: employee.email });
  const hidden = await Employee.create({ name: "Unrelated Employee", email: other.email });
  const task = await Task.create({ title: "Relevant task", description: "Scope", assignedTo: employee.id,
    manager: manager.id, dueDate: "2026-12-20" });
  const rows = await request(app).get("/api/employees").set("Authorization", managerAuth).expect(200);
  assert.ok(rows.body.some(row => row._id === relevant.id));
  assert.ok(!rows.body.some(row => row._id === hidden.id));
  await request(app).get("/api/employees/" + hidden.id).set("Authorization", managerAuth).expect(403);
  await Task.deleteOne({ _id: task.id });
  const team = await require("../model/team").create({ name: "Relevant team", leader: manager.id, members: [employee.id] });
  // Team membership must grant relevant details before any tasks are assigned.
  await request(app).get("/api/users/" + employee.id).set("Authorization", managerAuth).expect(200);
  await request(app).get("/api/employees/" + relevant.id).set("Authorization", managerAuth).expect(200);
  await request(app).get("/api/users/" + other.id).set("Authorization", managerAuth).expect(403);
  await require("../model/team").deleteOne({ _id: team.id });
});
