import { test, expect } from "@playwright/test";
const api = "http://127.0.0.1:3011/api";
test("Admin Logs tab shows Winston requests and failures while Employee access is denied", async ({ page, context, request, browser }, info) => {
  test.skip(info.project.name !== "desktop", "Log viewer behavior is tested once; layout is checked at all viewports.");
  const login = await context.request.post(api + "/auth/login", { data: { email: "assignee@example.test", password: "BrowserPass123" } });
  expect(login.status()).toBe(200);
  await page.goto("/logs");
  await expect(page.getByRole("heading", { name: "Logs", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Logs", exact: true })).toBeVisible();
  await page.getByLabel("Search logs").fill("auth.login_succeeded");
  await expect(page.getByRole("cell", { name: "auth.login_succeeded", exact: true }).first()).toBeVisible();
  const failed = await request.post(api + "/auth/login", { data: { email: "assignee@example.test", password: "HiddenWrongPassword123!" } });
  expect(failed.status()).toBe(401);
  await page.getByLabel("Filter log level").selectOption("warn");
  await page.getByLabel("Search logs").fill(failed.headers()["x-request-id"]);
  await expect(page.getByRole("cell", { name: "auth.login_failed", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "401", exact: true })).toBeVisible();
  const row = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "auth.login_failed", exact: true }) });
  await row.getByText("View details").click();
  await expect(row.locator("pre")).toContainText(failed.headers()["x-request-id"]);
  await expect(page.getByText("HiddenWrongPassword123!", { exact: false })).toHaveCount(0);
  let person;
  const employee = await browser.newContext();
  try {
    const created = await context.request.post(api + "/users", { data: { fullName: "Log Viewer Employee", email: "log-viewer-" + Date.now() + "@example.test", password: "LogViewer123!", role: "Employee" } });
    expect(created.status()).toBe(201); person = await created.json();
    expect((await employee.request.post(api + "/auth/login", { data: { email: person.email, password: "LogViewer123!" } })).status()).toBe(200);
    expect((await employee.request.get(api + "/logs")).status()).toBe(403);
    const denied = await employee.newPage();
    await denied.goto(info.project.use.baseURL + "/logs");
    await expect(denied.getByRole("heading", { name: "Access restricted" })).toBeVisible();
    await expect(denied.getByRole("link", { name: "Logs", exact: true })).toHaveCount(0);
  } finally {
    await employee.close();
    if (person) await context.request.delete(api + "/users/" + person._id);
  }
});
