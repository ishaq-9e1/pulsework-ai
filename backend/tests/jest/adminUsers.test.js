const bcrypt = require("bcryptjs");
const { databaseHooks, account, session, api, password, expectPublic, User } = require("./helpers.cjs");
databaseHooks();
let admin, headers;
const input = { fullName: "Managed User", email: "managed@example.test", password, role: "Employee" };
beforeEach(async () => { admin = await account("Admin"); headers = { Cookie: session(admin) }; });
const create = body => api().post("/api/users").set(headers).send(body);

describe("Admin User CRUD", () => {
  test.each(["Employee", "Manager", "Admin"])("creates a %s account with a hashed password", async role => {
    const response = await create({ ...input, role }).expect(201);
    expect(response.body.role).toBe(role);
    expectPublic(response.body);
    const saved = await User.findById(response.body._id).select("+password");
    expect(await bcrypt.compare(password, saved.password)).toBe(true);
  });
  test("lists users and reads one user without exposing internal fields", async () => {
    const user = await account();
    const response = await api().get("/api/users").set(headers).expect(200);
    expect(response.body.map(row => row._id)).toEqual(expect.arrayContaining([admin.id, user.id]));
    response.body.forEach(expectPublic);
    const single = await api().get("/api/users/" + user.id).set(headers).expect(200);
    expect(single.body._id).toBe(user.id);
    expectPublic(single.body);
  });
  test("updates profile fields and password, preserving the hash when unrelated fields change", async () => {
    const user = await account();
    const before = (await User.findById(user.id).select("+password")).password;
    const updated = await api().put("/api/users/" + user.id).set(headers)
      .send({ fullName: "Updated Name", email: "updated@example.test" }).expect(200);
    expect(updated.body).toMatchObject({ fullName: "Updated Name", email: "updated@example.test" });
    expectPublic(updated.body);
    expect((await User.findById(user.id).select("+password")).password).toBe(before);
    const changed = await api().put("/api/users/" + user.id).set(headers).send({ password: "UpdatedPassword456!" }).expect(200);
    expectPublic(changed.body);
    const saved = await User.findById(user.id).select("+password");
    expect(await bcrypt.compare("UpdatedPassword456!", saved.password)).toBe(true);
    expect(await bcrypt.compare(password, saved.password)).toBe(false);
  });
  test("deletes an unreferenced user and prevents further reads and authentication", async () => {
    const user = await account();
    const oldCookie = session(user);
    await api().delete("/api/users/" + user.id).set(headers).expect(200);
    expect(await User.findById(user.id)).toBeNull();
    await api().get("/api/users/" + user.id).set(headers).expect(404);
    await api().get("/api/auth/me").set("Cookie", oldCookie).expect(401);
  });
  test("rejects duplicate emails during creation and updates without overwriting users", async () => {
    const existing = await account();
    await create({ ...input, email: existing.email.toUpperCase() }).expect(409);
    const another = await account("Employee", "another");
    await api().put("/api/users/" + another.id).set(headers).send({ email: existing.email }).expect(409);
    expect((await User.findById(another.id)).email).toBe(another.email);
  });
  test.each([
    ["missing name", { fullName: undefined }], ["bad email", { email: "bad" }],
    ["short password", { password: "123" }], ["unknown role", { role: "Owner" }],
    ["operator injection", { email: { $ne: null } }], ["XSS", { fullName: "<img src=x>" }],
    ["unknown field", { authVersion: 99 }],
  ])("rejects %s on creation", async (label, fields) => {
    await create({ ...input, ...fields }).expect(400);
    expect(await User.countDocuments()).toBe(1);
  });
  test.each([{}, { role: "Owner" }, { email: "bad" }, { password: "short" }, { $set: { role: "Admin" } }])("rejects invalid updates %# without changing the account", async body => {
    const user = await account();
    await api().put("/api/users/" + user.id).set(headers).send(body).expect(400);
    expect((await User.findById(user.id)).fullName).toBe(user.fullName);
  });
  test.each(["get", "put", "delete"])("%s validates IDs and missing records", async method => {
    for (const [id, status] of [["not-an-id", 400], ["abcdef1234567890abcdef12", 404]]) {
      const req = api()[method]("/api/users/" + id).set(headers);
      if (method === "put") req.send({ fullName: "Valid Name" });
      await req.expect(status);
    }
  });
});

describe("Authentication and role authorization", () => {
  test.each(["anonymous", "Manager", "Employee"])("blocks %s from managing other users", async role => {
    const user = await account("Employee", "target");
    const actorHeaders = role === "anonymous" ? {} : { Cookie: session(await account(role, "actor")) };
    const status = role === "anonymous" ? 401 : 403;
    for (const [method, path, body] of [
      ["get", "/api/users"], ["post", "/api/users", input],
      ["get", "/api/users/" + user.id], ["put", "/api/users/" + user.id, { fullName: "Hijack" }],
      ["delete", "/api/users/" + user.id], ["put", "/api/users/" + user.id + "/role", { role: "Admin" }],
      ["put", "/api/users/" + user.id + "/status", { isActive: false }],
    ]) {
      const req = api()[method](path).set(actorHeaders);
      if (body) req.send(body);
      await req.expect(status);
    }
    expect(await User.findById(user.id)).not.toBeNull();
  });
  test("role changes apply immediately to existing JWTs", async () => {
    const employee = await account();
    const oldCookie = session(employee);
    await api().get("/api/users").set("Cookie", oldCookie).expect(403);
    await api().put("/api/users/" + employee.id + "/role").set(headers).send({ role: "Admin" }).expect(200);
    await api().get("/api/users").set("Cookie", oldCookie).expect(200);
    await api().put("/api/users/" + employee.id + "/role").set(headers).send({ role: "Employee" }).expect(200);
    await api().get("/api/users").set("Cookie", oldCookie).expect(403);
  });
  test("deactivation blocks existing JWTs and inactive users are absent from the assignee directory", async () => {
    const user = await account();
    await api().put("/api/users/" + user.id + "/status").set(headers).send({ isActive: false }).expect(200);
    await api().get("/api/auth/me").set("Cookie", session(user)).expect(401);
    const directory = await api().get("/api/users/assignees").set(headers).expect(200);
    expect(directory.body.some(row => row._id === user.id)).toBe(false);
  });
  test("Admin cannot delete, deactivate or demote their own account", async () => {
    await api().delete("/api/users/" + admin.id).set(headers).expect(403);
    await api().put("/api/users/" + admin.id + "/status").set(headers).send({ isActive: false }).expect(403);
    await api().put("/api/users/" + admin.id + "/role").set(headers).send({ role: "Employee" }).expect(403);
  });
});
