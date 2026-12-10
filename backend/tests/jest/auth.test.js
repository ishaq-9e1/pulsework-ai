const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { databaseHooks, account, session, api, password, expectPublic, User, cloud } = require("./helpers.cjs");
databaseHooks();
const signup = { fullName: "Task 17 Employee", email: "intern@example.test", password };

describe("Registration", () => {
  test("persists an Employee with a bcrypt hash and returns no secrets", async () => {
    const response = await api().post("/api/auth/register").send({ ...signup, email: " INTERN@EXAMPLE.TEST " }).expect(201);
    expect(response.body).toMatchObject({ email: signup.email, role: "Employee", isActive: true });
    expectPublic(response.body);
    const saved = await User.findById(response.body._id).select("+password");
    expect(saved.password).not.toBe(password);
    expect(bcrypt.getRounds(saved.password)).toBe(12);
    expect(await bcrypt.compare(password, saved.password)).toBe(true);
    expect(cloud.upload).not.toHaveBeenCalled();
  });
  test.each([
    ["missing name", { fullName: undefined }],
    ["invalid email", { email: "not-an-email" }],
    ["short password", { password: "short" }],
    ["oversized password", { password: "a".repeat(73) }],
    ["HTML name", { fullName: "<script>alert(1)</script>" }],
    ["MongoDB operator", { email: { $ne: null } }],
    ["extra field", { isActive: true }],
    ["Manager escalation", { role: "Manager" }],
    ["Admin escalation", { role: "Admin" }],
  ])("rejects %s without creating an account", async (label, fields) => {
    await api().post("/api/auth/register").send({ ...signup, ...fields }).expect(400);
    expect(await User.countDocuments()).toBe(0);
  });
  test("rejects duplicate emails case-insensitively", async () => {
    await api().post("/api/auth/register").send(signup).expect(201);
    await api().post("/api/auth/register").send({ ...signup, email: "INTERN@EXAMPLE.TEST" }).expect(409);
    expect(await User.countDocuments()).toBe(1);
  });
});

describe("Login and authentication", () => {
  test("issues an HttpOnly JWT cookie, supports cookie and Bearer authentication, and omits secrets", async () => {
    const user = await account();
    const response = await api().post("/api/auth/login").send({ email: user.email, password }).expect(200);
    const header = response.headers["set-cookie"][0];
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Lax/);
    expect(header).toMatch(/Max-Age=3600/);
    expect(header).not.toMatch(/; Secure/);
    expect(response.body).not.toHaveProperty("token");
    expectPublic(response.body.user);
    const token = header.split(";")[0].split("=").slice(1).join("=");
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: "pulseworks", algorithms: ["HS256"] });
    expect(payload.sub).toBe(user.id);
    expect(payload.exp - payload.iat).toBe(3600);
    for (const headers of [{ Cookie: header.split(";")[0] }, { Authorization: "Bearer " + token }]) {
      const me = await api().get("/api/auth/me").set(headers).expect(200);
      expect(me.body._id).toBe(user.id);
      expectPublic(me.body);
    }
  });
  test.each(["wrong password", "unknown email"])("rejects %s with the same generic error", async label => {
    const user = await account();
    const response = await api().post("/api/auth/login").send({
      email: label === "unknown email" ? "unknown@example.test" : user.email,
      password: label === "wrong password" ? "WrongPassword123!" : password,
    }).expect(401);
    expect(response.body.error).toBe("Invalid email or password");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });
  test.each([{ email: "bad", password }, { email: "test@example.test" }, { email: { $gt: "" }, password }])("rejects invalid login input %#", async body => {
    await api().post("/api/auth/login").send(body).expect(400);
  });
  test.each(["absent", "malformed", "expired", "forged", "missing expiry", "wrong issuer", "invalid subject"])("rejects %s authentication", async kind => {
    const user = await account();
    let token;
    if (kind === "malformed") token = "invalid.jwt.token";
    if (kind === "expired") token = jwt.sign({ version: 0 }, process.env.JWT_SECRET, { subject: user.id, issuer: "pulseworks", expiresIn: -1 });
    if (kind === "forged") token = jwt.sign({}, "untrusted-secret", { subject: user.id, issuer: "pulseworks", expiresIn: "1h" });
    if (kind === "missing expiry") token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, issuer: "pulseworks" });
    if (kind === "wrong issuer") token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, issuer: "other", expiresIn: "1h" });
    if (kind === "invalid subject") token = jwt.sign({}, process.env.JWT_SECRET, { subject: "not-an-id", issuer: "pulseworks", expiresIn: "1h" });
    const req = api().get("/api/auth/me");
    if (token) req.set("Authorization", "Bearer " + token);
    await req.expect(401);
  });
  test("rejects a malformed Bearer header even when a valid cookie exists", async () => {
    const user = await account();
    await api().get("/api/auth/me").set("Cookie", session(user)).set("Authorization", "Basic abc").expect(401);
  });
  test("inactive accounts cannot log in or reuse an old JWT", async () => {
    const user = await account();
    await User.updateOne({ _id: user.id }, { isActive: false });
    await api().post("/api/auth/login").send({ email: user.email, password }).expect(403);
    await api().get("/api/auth/me").set("Cookie", session(user)).expect(401);
  });
  test("a deleted account cannot reuse a signed JWT", async () => {
    const user = await account();
    const header = session(user);
    await User.deleteOne({ _id: user.id });
    await api().get("/api/auth/me").set("Cookie", header).expect(401);
  });
});

describe("Logout", () => {
  test("clears the cookie and revokes the previous cookie and Bearer token on the server", async () => {
    const user = await account();
    const login = await api().post("/api/auth/login").send({ email: user.email, password }).expect(200);
    const header = login.headers["set-cookie"][0].split(";")[0];
    const response = await api().post("/api/auth/logout").set("Cookie", header).expect(204);
    expect(response.headers["set-cookie"][0]).toMatch(/pulseworks_session=;/);
    expect(response.headers["set-cookie"][0]).toMatch(/Expires=Thu, 01 Jan 1970/);
    await api().get("/api/auth/me").set("Cookie", header).expect(401);
    await api().get("/api/auth/me").set("Authorization", "Bearer " + header.split("=")[1]).expect(401);
    expect((await User.findById(user.id).select("+authVersion")).authVersion).toBe(1);
    await api().post("/api/auth/login").send({ email: user.email, password }).expect(200);
  });
  test("requires authentication", async () => {
    await api().post("/api/auth/logout").expect(401);
  });
});
