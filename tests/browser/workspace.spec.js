import { test, expect } from "@playwright/test";
test("employee CRUD connects through Express to MongoDB and survives refresh", async ({
  page,
  request,
}, testInfo) => {
  const base = "http://127.0.0.1:3011/api";
  const name = "Mentor review " + testInfo.project.name;
  const email =
    "review-" + testInfo.project.name + "-" + Date.now() + "@example.com";
  let id;
  try {
    const health = await request.get(base + "/health");
    expect((await health.json()).employeeStorage).toBe("mongo");
    await page.goto("/employees");
    await expect(
      page.getByRole("button", { name: "Add Employee", exact: true }),
    ).toBeEnabled();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByRole("button", { name: "Add Employee", exact: true })
      .click();
    await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
    const records = await (await request.get(base + "/employees")).json();
    id = records.find((record) => record.email === email)._id;
    expect(id).toMatch(/^[a-f0-9]{24}$/);
    await page.reload();
    await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
    await page
      .getByRole("row", { name: new RegExp(email) })
      .getByRole("button", { name: "Edit", exact: true })
      .click();
    await page.getByLabel("Name", { exact: true }).fill(name + " updated");
    await page
      .getByRole("button", { name: "Update Employee", exact: true })
      .click();
    await expect(
      page.getByRole("cell", { name: name + " updated", exact: true }),
    ).toBeVisible();
    expect(
      (await (await request.get(base + "/employees/" + id)).json()).name,
    ).toBe(name + " updated");
    await page.getByLabel("Name", { exact: true }).fill("Duplicate Employee");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByRole("button", { name: "Add Employee", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "An entry with this email already exists",
    );
    const row = page.getByRole("row", { name: new RegExp(email) });
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect(
      page.getByRole("cell", { name: name + " updated", exact: true }),
    ).toHaveCount(0);
    expect((await request.get(base + "/employees/" + id)).status()).toBe(404);
  } finally {
    if (id) await request.delete(base + "/employees/" + id);
  }
});
test("landing, login and registration keep the frontend demo flow working", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Know what’s next. Get it done together.",
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Log in", exact: true }).click();
  await page.getByRole("button", { name: "Sign in", exact: false }).click();
  await expect(page.getByText("Email is required.")).toBeVisible();
  await page.getByLabel("WORK EMAIL").fill("assignee@example.test");
  await page.getByLabel("PASSWORD", { exact: true }).fill("BrowserPass123");
  await page.getByRole("button", { name: "Sign in", exact: false }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/register");
  await page.getByLabel("FULL NAME").fill("Intern Student");
  await page.getByLabel("WORK EMAIL").fill("intern-" + Date.now() + "@example.test");
  await page.getByLabel("PASSWORD", { exact: true }).fill("practice123");
  await page.getByLabel("CONFIRM PASSWORD").fill("different123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Passwords must match.")).toBeVisible();
  await page.getByLabel("CONFIRM PASSWORD").fill("practice123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/dashboard/);
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...sessionStorage, ...localStorage }),
    ),
  ).not.toContain("practice123");
});
test("create, persist, inspect, edit, filter and delete a task", async ({
  page,
}) => {
  const consoleMessages = [];
  page.on("console", (msg) => consoleMessages.push(msg.text()));
  await page.goto("/tasks/new");
  await page.getByRole("button", { name: "Create Task", exact: true }).click();
  await expect(
    page.getByText("Task title must have at least 3 characters."),
  ).toBeVisible();
  await page.getByLabel("Task Title *").fill("Prepare mentor review");
  await page
    .getByLabel("Description *")
    .fill("Review all daily tasks before the integration class.");
  await page.getByLabel("Assigned Employee *").selectOption({ label: "Browser Assignee" });
  await page.getByLabel("Priority *").selectOption("High");
  await page.getByLabel("Due Date *").fill("2026-12-12");
  await page.getByRole("button", { name: "Create Task", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Prepare mentor review" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    "Task created successfully.",
  );
  expect(
    consoleMessages.some((message) => message.includes("Submitted task:")),
  ).toBeTruthy();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Prepare mentor review" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit task", exact: true }).click();
  await page.getByLabel("Task Status *").selectOption("Completed");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue(
    "Completed",
  );
  await page.getByRole("link", { name: "Back to tasks" }).click();
  await page.getByLabel("Search tasks").fill("Prepare mentor");
  await page.getByLabel("Filter by status").selectOption("Completed");
  await expect(
    page.getByRole("link", { name: "Prepare mentor review", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete Prepare mentor review", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No tasks here yet" }),
  ).toBeVisible();
});
test("Axios directory handles failure and retry, and does not call the backend", async ({
  page,
}) => {
  let fail = true;
  const backendCalls = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/"))
      backendCalls.push(request.url());
  });
  await page.route("https://jsonplaceholder.typicode.com/users", (route) =>
    fail
      ? route.fulfill({ status: 503, body: "{}" })
      : route.fulfill({
          json: [
            {
              id: 1,
              name: "API Sample Person",
              email: "sample@example.com",
              company: { name: "Sample Co" },
            },
          ],
        }),
  );
  await page.goto("/team");
  await expect(page.getByRole("alert")).toContainText("Unable to load");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("cell", { name: "API Sample Person" }),
  ).toBeVisible();
  expect(backendCalls).toHaveLength(0);
});
test("all pages are usable at this viewport and navigation works", async ({
  page,
}, testInfo) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("https://jsonplaceholder.typicode.com/users", (route) =>
    route.fulfill({ json: [] }),
  );
  for (const url of [
    "/",
    "/login",
    "/register",
    "/dashboard",
    "/tasks",
    "/tasks/new",
    "/tasks/task-1",
    "/tasks/task-1/edit",
    "/projects",
    "/team",
    "/employees",
    "/settings",
    "/missing",
  ]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (["/", "/login", "/tasks/new", "/tasks", "/employees"].includes(url)) {
      await page.screenshot({
        path: testInfo.outputPath(
          (url === "/" ? "landing" : url.slice(1).replaceAll("/", "-")) +
            ".png",
        ),
        fullPage: true,
      });
    }
    const layout = await page.evaluate(() => ({
      width: innerWidth,
      scroll: document.documentElement.scrollWidth,
      overflow: [
        ...document.querySelectorAll(
          "body, #root, .app-container, .main-content, main, .ui-card, .task-filters, .secondary-filters, .confirm-dialog",
        ),
      ].map((element) => ({
        class: element.className,
        width: element.getBoundingClientRect().width,
        right: element.getBoundingClientRect().right,
      })),
    }));
    expect(
      layout.scroll <= layout.width + 1,
      url + " " + JSON.stringify(layout),
    ).toBeTruthy();
  }
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("dashboard.png"),
    fullPage: true,
  });
  if (testInfo.project.name === "mobile")
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page).toHaveURL(/projects/);
  expect(errors).toEqual([]);
});
test("quick status changes, dashboard counts, global search and profile updates work together", async ({
  page,
}) => {
  await page.goto("/tasks");
  await page
    .getByLabel("Status for Design the workspace overview", { exact: true })
    .selectOption("Completed");
  await expect(page.getByRole("status")).toHaveText("Task marked completed.");
  await page.goto("/dashboard");
  const completedCard = page.getByRole("link", {
    name: /Completed.*Finished across all projects/,
  });
  await expect(completedCard.getByText("2", { exact: true })).toHaveText("2");
  await completedCard.click();
  await expect(page.getByLabel("Filter by status")).toHaveValue("Completed");
  await expect(
    page.getByRole("link", {
      name: "Design the workspace overview",
      exact: true,
    }),
  ).toBeVisible();
  if (await page.getByLabel("Find a task").isVisible()) {
    await page.getByLabel("Find a task").fill("Plan the API");
    await page.getByLabel("Find a task").press("Enter");
    await expect(page.getByLabel("Search tasks")).toHaveValue("Plan the API");
  }
  await page.goto("/settings");
  await page.getByLabel("Full name", { exact: true }).fill("Intern Student");
  await page.getByLabel("Email", { exact: true }).fill("intern-" + Date.now() + "@example.test");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile updated.");
  await expect(page.getByRole("link", { name: "Profile settings" })).toHaveText(
    "IS",
  );
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Welcome back, Intern" }),
  ).toBeVisible();
});
test("project task creation and team workload links use the right filters", async ({
  page,
}) => {
  await page.route("https://jsonplaceholder.typicode.com/users", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/projects");
  const project = page.locator(".project-card").filter({
    has: page.getByRole("heading", { name: "Customer experience" }),
  });
  await project.getByRole("link", { name: "Add task" }).click();
  await expect(page.getByLabel("Project", { exact: true })).toHaveValue(
    "experience",
  );
  await page.goto("/team");
  const member = page
    .locator(".team-card")
    .filter({ has: page.getByRole("heading", { name: "Noah Williams" }) });
  await member.getByRole("link", { name: /open task/ }).click();
  await expect(page.getByLabel("Filter by employee")).toHaveValue("noah");
  await expect(page.getByLabel("Filter by status")).toHaveValue("active");
  await expect(
    page.getByRole("link", {
      name: "Build reusable form components",
      exact: true,
    }),
  ).toBeVisible();
});
