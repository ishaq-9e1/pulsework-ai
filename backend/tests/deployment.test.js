const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createServer } = require("node:http");
const { once } = require("node:events");
const { io: client } = require("socket.io-client");
const { frontendOrigin } = require("../config/deployment");
const cookie = require("../config/authCookie");
const createApp = require("../app");
const origin = "https://pulsework-ai-pied.vercel.app";
const original = { NODE_ENV: process.env.NODE_ENV, CLIENT_ORIGIN: process.env.CLIENT_ORIGIN, TRUST_PROXY: process.env.TRUST_PROXY, LOG_ENABLED: process.env.LOG_ENABLED, RENDER: process.env.RENDER };
before(() => { delete process.env.RENDER; Object.assign(process.env, { NODE_ENV: "production", CLIENT_ORIGIN: origin, TRUST_PROXY: "1", LOG_ENABLED: "false" }); });
after(() => { for (const [key, value] of Object.entries(original)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });

test("production cookies are HttpOnly, Secure, SameSite=None and expire after one hour", () => {
  assert.deepEqual(cookie.options(), { httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: 3600000 });
});
test("local development retains non-Secure SameSite=Lax cookies", () => {
  process.env.NODE_ENV = "test";
  try { assert.equal(cookie.options().secure, false); assert.equal(cookie.options().sameSite, "lax"); }
  finally { process.env.NODE_ENV = "production"; }
});
test("production requires one exact HTTPS frontend origin and normalizes a trailing slash", () => {
  for (const value of ["*", "http://frontend.test", "https://frontend.test/path", "https://user:secret@frontend.test", "https://frontend.test?query=1"]) {
    process.env.CLIENT_ORIGIN = value;
    assert.throws(frontendOrigin, /CLIENT_ORIGIN/);
  }
  process.env.CLIENT_ORIGIN = origin + "/";
  assert.equal(frontendOrigin(), origin);
  process.env.CLIENT_ORIGIN = origin;
});
test("Render proxy HTTPS is accepted, direct insecure application requests are rejected", async () => {
  const app = createApp();
  assert.equal(app.get("trust proxy"), 1);
  await request(app).get("/").expect(400);
  await request(app).post("/api/auth/login").send({}).expect(400, { error: "HTTPS is required" });
  const response = await request(app).get("/").set("X-Forwarded-Proto", "https").expect(200);
  assert.match(response.headers["strict-transport-security"], /max-age=/);
});
test("production CORS allows only the exact Vercel origin and credentials, including preflight", async () => {
  const app = createApp();
  const response = await request(app).get("/").set("X-Forwarded-Proto", "https").set("Origin", origin).expect(200);
  assert.equal(response.headers["access-control-allow-origin"], origin);
  assert.equal(response.headers["access-control-allow-credentials"], "true");
  for (const other of ["https://attacker.test", origin + ".attacker.test", "http://localhost:5173"])
    await request(app).get("/").set("X-Forwarded-Proto", "https").set("Origin", other).expect(403);
  const preflight = await request(app).options("/api/users").set("X-Forwarded-Proto", "https").set("Origin", origin)
    .set("Access-Control-Request-Method", "POST").set("Access-Control-Request-Headers", "content-type").expect(204);
  assert.equal(preflight.headers["access-control-allow-origin"], origin);
  assert.equal(preflight.headers["access-control-allow-credentials"], "true");
});
test("health checks remain probeable over internal HTTP and return 503 while the database is disconnected", async () => {
  const response = await request(createApp()).get("/api/health").expect(503);
  assert.equal(response.body.database, "not connected");
  assert.equal(response.body.status, "unavailable");
});
test("proxy headers remain untrusted locally unless explicitly enabled", async () => {
  Object.assign(process.env, { NODE_ENV: "test", CLIENT_ORIGIN: "http://localhost:5173", TRUST_PROXY: "0" });
  try { assert.equal(createApp().get("trust proxy"), false); }
  finally { Object.assign(process.env, { NODE_ENV: "production", CLIENT_ORIGIN: origin, TRUST_PROXY: "1" }); }
});
test("Socket.IO permits the same exact production origin and rejects unrelated origins before authentication", async () => {
  const app = createApp();
  const server = createServer(app);
  const io = require("../realtime/server").attachRealtime(server, app);
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  try {
    const options = io.engine.opts;
    assert.equal(options.cors.origin, origin);
    assert.equal(options.cors.credentials, true);
    await new Promise(resolve => options.allowRequest({ headers: { origin: "https://attacker.test" } }, (error, allowed) => { assert.equal(allowed, false); resolve(); }));
    await new Promise(resolve => options.allowRequest({ headers: { origin } }, (error, allowed) => { assert.equal(allowed, true); resolve(); }));
    const socket = client(url, { transports: ["websocket"], reconnection: false, timeout: 2000, extraHeaders: { Origin: origin } });
    try { const [error] = await once(socket, "connect_error"); assert.equal(error.data.code, "UNAUTHENTICATED"); }
    finally { socket.disconnect(); }
  } finally { await new Promise(resolve => io.close(resolve)); }
});

test("Render automatically trusts its TLS proxy when TRUST_PROXY is absent or copied as zero", async () => {
  process.env.RENDER = "true";
  try {
    for (const value of [undefined, "0"]) {
      if (value === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = value;
      const app = createApp();
      assert.equal(app.get("trust proxy"), 1);
      await request(app).get("/").set("X-Forwarded-Proto", "https").expect(200);
      await request(app).get("/").expect(400);
    }
  } finally { delete process.env.RENDER; process.env.TRUST_PROXY = "1"; }
});
