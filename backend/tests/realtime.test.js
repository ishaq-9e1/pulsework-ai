const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");
const { createServer } = require("node:http");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { io: connect } = require("socket.io-client");
const User = require("../model/user");
const Activity = require("../model/activity");
const Comment = require("../model/comment");
const { sign } = require("../config/jwt");
const { attachRealtime } = require("../realtime/server");
const { recordActivity } = require("../services/activityService");
const app = require("../app")();
let database, server, io, url, admin, secondAdmin, manager, employee, teammate, outsider;
const sockets = new Set();
const password = "RealtimeTest123!";
const auth = user => "Bearer " + sign(user);
const cookie = user => "pulseworks_session=" + sign(user);
function openSocket(headers = {}, options = {}) {
  const socket = connect(url, { transports: ["websocket"], forceNew: true, reconnection: false,
    timeout: 2000, extraHeaders: headers, ...options });
  sockets.add(socket); return socket;
}
async function online(user) {
  const socket = openSocket({ Cookie: cookie(user), Origin: process.env.CLIENT_ORIGIN });
  await once(socket, "connect");
  assert.equal(socket.io.engine.transport.name, "websocket");
  return socket;
}
async function rejectsSocket(headers, options) {
  const socket = openSocket(headers, options);
  const [error] = await once(socket, "connect_error"); socket.disconnect(); return error;
}
async function waitUntil(check, label) {
  const until = Date.now() + 2000;
  while (!check()) { if (Date.now() > until) assert.fail(label); await new Promise(resolve => setTimeout(resolve, 10)); }
}
before(async () => {
  process.env.NODE_ENV = "test"; process.env.EMPLOYEE_STORAGE = "mongo";
  process.env.JWT_SECRET = randomBytes(32).toString("hex"); process.env.CLIENT_ORIGIN = "http://localhost:5199";
  database = await MongoMemoryServer.create(); await require("../dbConfig")(database.getUri());
  [admin, secondAdmin, manager, employee, teammate, outsider] = await User.create([
    { fullName: "Admin Actor", email: "admin@socket.test", role: "Admin", password },
    { fullName: "Admin Observer", email: "admin2@socket.test", role: "Admin", password },
    { fullName: "Manager", email: "manager@socket.test", role: "Manager", password },
    { fullName: "Employee", email: "employee@socket.test", password },
    { fullName: "Teammate", email: "teammate@socket.test", password },
    { fullName: "Unrelated Employee", email: "outside@socket.test", password },
  ]);
  server = createServer(app); io = attachRealtime(server, app); server.listen(0, "127.0.0.1");
  await once(server, "listening"); url = "http://127.0.0.1:" + server.address().port;
});
after(async () => {
  for (const socket of sockets) socket.disconnect();
  await new Promise(resolve => io.close(resolve)); await mongoose.disconnect(); await database.stop();
});

test("WebSocket authentication uses HttpOnly cookies and rejects absent, forged, expired and cross-origin connections", async () => {
  for (const headers of [{}, { Authorization: auth(employee) }, { Cookie: "pulseworks_session=invalid" }]) {
    assert.equal((await rejectsSocket(headers)).data.code, "UNAUTHENTICATED");
  }
  const jwt = require("jsonwebtoken");
  const expired = jwt.sign({ sub: employee.id, iss: "pulseworks" }, process.env.JWT_SECRET, { expiresIn: -1 });
  assert.equal((await rejectsSocket({ Cookie: "pulseworks_session=" + expired })).data.code, "UNAUTHENTICATED");
  const error = await rejectsSocket({ Cookie: cookie(employee), Origin: "https://untrusted.test" });
  assert.ok(error);
  const socket = await online(employee);
  assert.ok(io.sockets.adapter.rooms.get("user:" + employee.id));
  socket.disconnect();
});

test("Admin, team, project, task and comment events are persisted and delivered only to relevant users", async () => {
  const peers = await Promise.all([admin, secondAdmin, manager, employee, teammate, outsider].map(online));
  const events = peers.map(() => []);
  peers.forEach((socket, index) => socket.on("activity:new", value => events[index].push(value)));
  const created = await request(app).post("/api/users").set("Authorization", auth(admin))
    .send({ fullName: "New User", email: "new@socket.test", password }).expect(201);
  await waitUntil(() => events[1].some(event => event.type === "user.created"), "Other Admin must receive account notification");
  assert.equal(events[3].length, 0); assert.equal(events[5].length, 0);
  const team = (await request(app).post("/api/teams").set("Authorization", auth(admin))
    .send({ name: "Live team", leader: manager.id, members: [employee.id, teammate.id] }).expect(201)).body;
  const project = (await request(app).post("/api/projects").set("Authorization", auth(manager)).send({
    name: "Live project", description: "Socket verification", manager: manager.id, teams: [team._id],
    startDate: "2026-12-01", endDate: "2026-12-31", status: "Active",
  }).expect(201)).body;
  const task = (await request(app).post("/api/tasks").set("Authorization", auth(manager)).send({
    title: "Live assignment", description: "Verify targeted notifications", assignedTo: employee.id,
    project: project._id, dueDate: "2026-12-20",
  }).expect(201)).body;
  await waitUntil(() => events[3].some(event => event.type === "task.created"), "Assigned Employee must receive task");
  assert.equal(events[4].filter(event => event.type === "task.created").length, 0);
  await request(app).put("/api/tasks/" + task._id).set("Authorization", auth(employee))
    .send({ status: "In Review" }).expect(200);
  await waitUntil(() => events[4].some(event => event.type === "task.updated"), "Task status reaches relevant teammate");
  const comment = (await request(app).post("/api/tasks/" + task._id + "/comments").set("Authorization", auth(employee))
    .send({ body: "<b>Ready for review</b><script>bad()</script>" }).expect(201)).body;
  assert.equal(comment.body, "Ready for review");
  await waitUntil(() => events[2].some(event => event.type === "comment.created"), "Manager receives comment notification");
  const dto = events[2].find(event => event.type === "comment.created");
  assert.equal(dto.task, task._id); assert.equal(dto.performedBy._id, employee.id);
  for (const key of ["recipients", "visibleTo", "readBy", "password", "authVersion", "body"]) assert.equal(dto[key], undefined);
  assert.ok(await Activity.findById(dto._id)); assert.ok(await Comment.findById(comment._id));
  await request(app).get("/api/tasks/" + task._id + "/comments").set("Authorization", auth(outsider)).expect(403);
  await request(app).post("/api/tasks/" + task._id + "/comments").set("Authorization", auth(teammate)).send({ body: "Not my task" }).expect(403);
  await request(app).post("/api/tasks/" + task._id + "/comments").set("Authorization", auth(employee)).send({ body: "", author: admin.id }).expect(400);
  await request(app).put("/api/projects/" + project._id).set("Authorization", auth(manager)).send({ status: "On Hold" }).expect(200);
  await waitUntil(() => events[3].some(event => event.type === "project.status_changed"), "Project status reaches assigned team");
  await request(app).put("/api/teams/" + team._id).set("Authorization", auth(admin)).send({ members: [employee.id] }).expect(200);
  await waitUntil(() => events[4].some(event => event.type === "team.members_changed"), "Removed member receives removal notification");
  await request(app).put("/api/teams/" + team._id).set("Authorization", auth(admin)).send({ name: "Live team renamed" }).expect(200);
  const savedTeam = await require("../model/team").findById(team._id);
  assert.deepEqual(savedTeam.members.map(String), [employee.id]);
  const count = events[4].length;
  await request(app).put("/api/projects/" + project._id).set("Authorization", auth(manager)).send({ name: "Live project renamed" }).expect(200);
  assert.equal((await require("../model/project").findById(project._id)).status, "On Hold");
  const last = events[2].length;
  await waitUntil(() => events[2].length > last || events[2].some(event => event.type === "project.updated"), "Project update delivered");
  assert.equal(events[4].length, count); assert.equal(events[5].length, 0);
  // Identical saves and overlapping actor/admin/team membership must not duplicate notifications.
  const before = await Activity.countDocuments();
  await request(app).put("/api/projects/" + project._id).set("Authorization", auth(manager)).send({ name: "Live project renamed" }).expect(200);
  assert.equal(await Activity.countDocuments(), before);
  for (const stream of events) assert.equal(new Set(stream.map(event => event._id)).size, stream.length);
  const feed = await request(app).get("/api/activities").set("Authorization", auth(outsider)).expect(200);
  assert.equal(feed.body.total, 0);
  for (const socket of peers) socket.disconnect();
});

test("notification read state is private, idempotent and synchronised between sessions", async () => {
  const socket = await online(employee);
  const created = await recordActivity({ user: admin, app }, { type: "task.updated", message: "Private Employee notification", recipients: [employee.id] });
  const list = await request(app).get("/api/notifications?page=1&limit=100").set("Authorization", auth(employee)).expect(200);
  assert.ok(list.body.data.some(event => event._id === created.id));
  await request(app).get("/api/notifications?userId=" + employee.id).set("Authorization", auth(outsider)).expect(400);
  await request(app).put("/api/notifications/" + created.id + "/read").set("Authorization", auth(outsider)).expect(404);
  const read = once(socket, "notifications:read");
  await request(app).put("/api/notifications/" + created.id + "/read").set("Authorization", auth(employee)).expect(204);
  assert.equal((await read)[0].id, created.id);
  await request(app).put("/api/notifications/" + created.id + "/read").set("Authorization", auth(employee)).expect(204);
  const stored = await Activity.findById(created.id).select("+readBy");
  assert.equal(stored.readBy.filter(id => String(id) === employee.id).length, 1);
  await request(app).put("/api/notifications/read-all").set("Authorization", auth(employee)).expect(204);
  assert.equal((await request(app).get("/api/notifications").set("Authorization", auth(employee))).body.unreadCount, 0);
  await request(app).get("/api/activities").expect(401);
  await request(app).put("/api/notifications/read-all").expect(401);
  socket.disconnect();
});

test("repeated recording of one event is deduplicated and reconnect retains saved history", async () => {
  const req = { user: manager, app };
  const event = { type: "task.updated", message: "Deduplicated event", recipients: [employee.id, employee.id, manager.id] };
  const socket = await online(employee), received = [];
  socket.on("activity:new", value => received.push(value));
  const first = await recordActivity(req, event); const second = await recordActivity(req, event);
  assert.equal(first.id, second.id);
  await waitUntil(() => received.length === 1, "Exactly one socket event is expected");
  assert.equal(await Activity.countDocuments({ eventKey: req.activityEventKey }), 1);
  socket.disconnect();
  await recordActivity({ user: manager, app }, { ...event, message: "Missed while offline" });
  const reconnected = await online(employee);
  const response = await request(app).get("/api/activities?limit=100").set("Authorization", auth(employee)).expect(200);
  assert.ok(response.body.data.some(entry => entry.message === "Missed while offline"));
  reconnected.disconnect();
});

test("logout, account deactivation and role changes disconnect sockets and revoke access", async () => {
  const user = await User.create({ fullName: "Session Demo", email: "session@socket.test", password });
  const socket = await online(user); const oldCookie = cookie(user);
  const disconnected = once(socket, "disconnect");
  await request(app).post("/api/auth/logout").set("Cookie", oldCookie).expect(204);
  await disconnected; assert.equal(socket.connected, false);
  assert.equal((await rejectsSocket({ Cookie: oldCookie })).data.code, "UNAUTHENTICATED");
  const fresh = await User.findById(user.id).select("+authVersion");
  const active = await online(fresh); const stopped = once(active, "disconnect");
  await request(app).put("/api/users/" + user.id + "/status").set("Authorization", auth(admin)).send({ isActive: false }).expect(200);
  await stopped; assert.equal(active.connected, false);
  assert.equal((await rejectsSocket({ Cookie: cookie(fresh) })).data.code, "UNAUTHENTICATED");
  await request(app).put("/api/users/" + user.id + "/status").set("Authorization", auth(admin)).send({ isActive: true }).expect(200);
  const revived = await online(fresh); const roleChanged = once(revived, "disconnect");
  await request(app).put("/api/users/" + user.id + "/role").set("Authorization", auth(admin)).send({ role: "Manager" }).expect(200);
  await roleChanged; assert.equal(revived.connected, false);
});

test("an already-connected session is disconnected when its JWT expires", async () => {
  const token = require("jsonwebtoken").sign({ sub: outsider.id, iss: "pulseworks" }, process.env.JWT_SECRET, { expiresIn: 2 });
  const socket = openSocket({ Cookie: "pulseworks_session=" + token });
  await once(socket, "connect"); const ended = once(socket, "disconnect");
  await ended; assert.equal(socket.connected, false);
});
