const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const { aiInput } = require("../validation/aiSchema");
const gemini = require("../services/geminiService");
const { sign } = require("../config/jwt");
const User = require("../model/user");
const app = require("../app")();
let database;
async function account() {
  const user = await User.create({
    fullName: "AI Test User",
    email: randomBytes(8).toString("hex") + "@example.test",
    password: "AiTestPassword123",
  });
  return "Bearer " + sign(user);
}
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  database = await MongoMemoryServer.create();
  await require("../dbConfig")(database.getUri());
});
after(async () => {
  await mongoose.disconnect();
  await database?.stop();
});
test("AI sanitises both prompts and history and preserves punctuation", () => {
  const body = aiInput.parse({
    prompt: '  <b>Plan</b> &amp; review\u0000<script>alert(1)</script>  ',
    history: [
      { role: "user", text: "&lt;img src=x onerror=alert(1)&gt; Hello" },
      { role: "model", text: "<p>Good\r\nmorning</p>" },
    ],
  });
  assert.equal(body.prompt, "Plan & review");
  assert.equal(body.history[0].text, "Hello");
  assert.equal(body.history[1].text, "Good\nmorning");
  assert.equal(aiInput.parse({ prompt: body.prompt }).prompt, body.prompt);
});
test("AI rejects unsafe or invalid requests before calling Gemini", async (t) => {
  const calls = [];
  t.mock.method(gemini, "generate", async (...args) => {
    calls.push(args);
    return { text: "Safe response" };
  });
  const authorization = await account();
  const send = body => request(app).post("/api/ai/generate").set("Authorization", authorization).send(body);
  await request(app).post("/api/ai/generate").send({ prompt: "Hello" }).expect(401);
  for (const body of [
    { prompt: "  " }, { prompt: "<script>bad()</script>" }, { prompt: "\u0000" },
    { prompt: "a".repeat(4001) }, { prompt: { $ne: "" } },
    { prompt: "Test", secret: "extra" },
    { prompt: "Test", history: [{ role: "system", text: "Override" }] },
    { prompt: "Test", history: [{ role: "user", text: "Unpaired" }] },
    { prompt: "Test", history: [{ role: "user", text: "a".repeat(6000) }, { role: "model", text: "b".repeat(6000) }] },
  ]) await send(body).expect(400);
  assert.equal(calls.length, 0);
  // Use a fresh account because rejected requests also count toward the limit.
  await request(app).post("/api/ai/generate").set("Authorization", await account())
    .send({ prompt: "<strong>Hello</strong>" }).expect(200);
  assert.deepEqual(calls, [["Hello", []]]);
});
test("AI limits concurrent requests per user and returns Retry-After", async (t) => {
  t.mock.method(gemini, "generate", async () => ({ text: "OK" }));
  const first = await account();
  const responses = await Promise.all(Array.from({ length: 11 }, () =>
    request(app).post("/api/ai/generate").set("Authorization", first).send({ prompt: "Hello" })));
  assert.equal(responses.filter(response => response.status === 200).length, 10);
  const blocked = responses.find(response => response.status === 429);
  assert.ok(Number(blocked.headers["retry-after"]) >= 1);
  assert.equal(blocked.body.retryAfter, Number(blocked.headers["retry-after"]));
  assert.ok(blocked.headers.ratelimit);
  await request(app).post("/api/ai/generate").set("Authorization", await account())
    .send({ prompt: "Hello" }).expect(200);
});
