import { test, expect } from "@playwright/test";
const api = "http://127.0.0.1:3011/api";
test("real WebSockets update notifications, activity and comments with periodic polling disabled", async ({ browser, context }, info) => {
  test.skip(info.project.name !== "desktop", "Multi-account delivery is verified once; responsive layouts run at every viewport.");
  const login = await context.request.post(api + "/auth/login", { data: { email: "assignee@example.test", password: "BrowserPass123" } });
  expect(login.status()).toBe(200);
  const suffix = Date.now();
  const people = [];
  const sessions = [];
  let team, project, task;
  const create = async (client, path, data) => {
    const response = await client.post(api + path, { data }); expect(response.status(), await response.text()).toBe(201); return response.json();
  };
  try {
    for (const role of ["Manager", "Employee"]) people.push(await create(context.request, "/users", {
      fullName: "Socket " + role, email: role.toLowerCase() + suffix + "@example.test", password: "SocketDemo123!", role,
    }));
    for (const person of people) {
      const session = await browser.newContext(); sessions.push(session);
      await session.addInitScript(() => { window.setInterval = () => 0; });
      const response = await session.request.post(api + "/auth/login", { data: { email: person.email, password: "SocketDemo123!" } });
      expect(response.status()).toBe(200);
    }
    const [manager, employee] = sessions;
    team = await create(context.request, "/teams", { name: "Socket Demo Team", leader: people[0]._id, members: [people[1]._id] });
    project = await create(manager.request, "/projects", { name: "Socket Demo Project", description: "Real WebSocket verification",
      manager: people[0]._id, teams: [team._id], startDate: "2026-12-01", endDate: "2026-12-31", status: "Active" });
    const observer = await employee.newPage(), managerPage = await manager.newPage();
    const connections = [];
    observer.on("websocket", socket => connections.push(socket.url()));
    await observer.goto(info.project.use.baseURL + "/dashboard");
    await expect(observer.getByText("Live updates connected", { exact: true })).toBeVisible();
    expect(connections.some(url => url.includes("/socket.io/") && url.includes("transport=websocket"))).toBe(true);
    await employee.request.put(api + "/notifications/read-all");
    await expect(observer.getByRole("button", { name: "Notifications (0 unread)" })).toBeVisible();
    await observer.getByLabel("Find a task").fill("Keep this draft");
    await observer.evaluate(() => { window.socketDocumentMarker = "same-page"; });
    task = await create(manager.request, "/tasks", { title: "Instant Socket Assignment", description: "Check delivery without polling", project: project._id,
      assignedTo: people[1]._id, dueDate: "2026-12-20" });
    const message = "Socket Manager assigned task “Instant Socket Assignment”.";
    await expect(observer.locator(".activity-feed").getByRole("link", { name: message, exact: true })).toHaveCount(1);
    await expect(observer.getByRole("button", { name: "Notifications (1 unread)" })).toBeVisible();
    expect(await observer.evaluate(() => window.socketDocumentMarker)).toBe("same-page");
    await expect(observer.getByLabel("Find a task")).toHaveValue("Keep this draft");
    await observer.getByRole("button", { name: "Notifications (1 unread)" }).click();
    const panel = observer.getByRole("region", { name: "Notifications", exact: true });
    await expect(panel.getByRole("link", { name: message, exact: true })).toHaveCount(1);
    await panel.getByRole("button", { name: "Mark all as read" }).click();
    await expect(observer.getByRole("button", { name: "Notifications (0 unread)" })).toBeVisible();
    await managerPage.goto(info.project.use.baseURL + "/dashboard");
    await expect(managerPage.getByText("Live updates connected", { exact: true })).toBeVisible();
    await observer.goto(info.project.use.baseURL + "/tasks/" + task._id);
    await observer.getByLabel("Add a comment").fill("<b>Ready for review.</b>");
    await observer.getByRole("button", { name: "Add comment", exact: true }).click();
    await expect(observer.locator(".task-comments").getByText("Ready for review.", { exact: true })).toBeVisible();
    await expect(managerPage.locator(".activity-feed").getByRole("link", { name: "Socket Employee commented on task “Instant Socket Assignment”.", exact: true })).toHaveCount(1);
    const notifications = await (await manager.request.get(api + "/notifications?limit=100")).json();
    expect(notifications.data.filter(item => item.type === "comment.created" && item.task === task._id)).toHaveLength(1);
    await observer.goto(info.project.use.baseURL + "/settings");
    await observer.getByRole("button", { name: "Sign out" }).click();
    await expect(observer).toHaveURL(/login/);
    expect((await employee.request.get(api + "/notifications")).status()).toBe(401);
  } finally {
    await Promise.all(sessions.map(session => session.close()));
    if (task) await context.request.delete(api + "/tasks/" + task._id);
    if (project) await context.request.delete(api + "/projects/" + project._id);
    if (team) await context.request.delete(api + "/teams/" + team._id);
    for (const person of people) await context.request.delete(api + "/users/" + person._id);
  }
});
