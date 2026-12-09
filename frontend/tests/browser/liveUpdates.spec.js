import { test, expect } from "@playwright/test";

test("another session updates employee records without reloading or clearing the draft", async ({ browser, request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Live updates are verified once against two independent browser sessions.");
  const base = "http://127.0.0.1:3011/api";
  await request.post(base + "/auth/login", {
    data: { email: "assignee@example.test", password: "BrowserPass123" },
  });
  const cookie = (await request.storageState()).cookies.find(value => value.name === "pulseworks_session");
  const headers = { Cookie: cookie.name + "=" + cookie.value };
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  const pages = [];
  let id;
  try {
    for (const context of contexts) {
      await context.addCookies([cookie]);
      pages.push(await context.newPage());
    }
    const [observer, writer] = pages;
    await observer.goto(testInfo.project.use.baseURL + "/employees");
    await observer.getByRole("cell", { name: "Aarav Mehta", exact: true }).waitFor();
    await observer.getByLabel("Name", { exact: true }).fill("Unsaved draft");
    await observer.evaluate(() => { window.liveUpdateMarker = "same-document"; });
    await writer.goto(testInfo.project.use.baseURL + "/employees");
    const name = "Live employee " + testInfo.project.name + Date.now();
    const email = "live-" + testInfo.project.name + Date.now() + "@example.test";
    await writer.getByLabel("Name", { exact: true }).fill(name);
    await writer.getByLabel("Email", { exact: true }).fill(email);
    await writer.getByRole("button", { name: "Add Employee", exact: true }).click();
    await expect(writer.getByRole("cell", { name, exact: true })).toBeVisible();
    const records = await (await request.get(base + "/employees", { headers })).json();
    id = records.find(row => row.email === email)._id;
    await observer.bringToFront();
    await expect(observer.getByRole("cell", { name, exact: true })).toBeVisible({ timeout: 10000 });
    await expect(observer.getByLabel("Name", { exact: true })).toHaveValue("Unsaved draft");
    await request.put(base + "/employees/" + id, { headers, data: { name: name + " edited" } });
    await expect(observer.getByRole("cell", { name: name + " edited", exact: true })).toBeVisible({ timeout: 10000 });
    await request.delete(base + "/employees/" + id, { headers });
    await expect(observer.getByRole("cell", { name: name + " edited", exact: true })).toHaveCount(0, { timeout: 10000 });
    expect(await observer.evaluate(() => window.liveUpdateMarker)).toBe("same-document");
    await expect(observer.getByLabel("Name", { exact: true })).toHaveValue("Unsaved draft");
  } finally {
    if (id) await request.delete(base + "/employees/" + id, { headers });
    await Promise.all(contexts.map(context => context.close()));
  }
});

test("task list and dashboard refresh after changes from another session", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Live updates are verified once.");
  const base = "http://127.0.0.1:3011/api";
  const session = await (await request.post(base + "/auth/login", {
    data: { email: "assignee@example.test", password: "BrowserPass123" },
  })).json();
  const cookie = (await request.storageState()).cookies.find(value => value.name === "pulseworks_session");
  const headers = { Cookie: cookie.name + "=" + cookie.value };
  await page.context().addCookies([cookie]);
  const title = "Live task " + Date.now();
  let id;
  try {
    await page.goto("/tasks?q=" + encodeURIComponent(title));
    await page.evaluate(() => { window.liveUpdateMarker = "same-document"; });
    const created = await request.post(base + "/tasks", {
      headers, data: { title, description: "Verify live task updates", assignedTo: session.user._id, dueDate: "2026-12-20" },
    });
    expect(created.status()).toBe(201);
    id = (await created.json())._id;
    await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByLabel("Search tasks")).toHaveValue(title);
    expect(await page.evaluate(() => window.liveUpdateMarker)).toBe("same-document");
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible({ timeout: 10000 });
    await page.evaluate(() => { window.liveUpdateMarker = "same-dashboard"; });
    await request.put(base + "/tasks/" + id, { headers, data: { title: title + " updated" } });
    await expect(page.getByRole("link", { name: title + " updated", exact: true })).toBeVisible({ timeout: 10000 });
    expect(await page.evaluate(() => window.liveUpdateMarker)).toBe("same-dashboard");
  } finally {
    if (id) await request.delete(base + "/tasks/" + id, { headers });
  }
});
