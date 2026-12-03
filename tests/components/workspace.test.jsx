import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../src/App";
import api from "../../config/api";
import { fetchMockEmployees, mockApi } from "../../src/services/mockApi";
vi.mock("../../src/services/mockApi", () => ({
  fetchMockEmployees: vi.fn(),
  mockApi: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("../../config/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
function open(path) {
  window.history.replaceState({}, "", path);
  return render(<App />);
}
beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: [] });
  api.post.mockImplementation(async (path, data) => ({
    data: path === "/auth/login" ? { token: "test-session", user: { email: data.email, fullName: "Intern Student" } } : {},
  }));
});
describe("frontend interactions and employee API integration", () => {
  test("login validates inputs, opens dashboard, and never stores passwords", async () => {
    const user = userEvent.setup();
    open("/login");
    await user.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Email is required.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("WORK EMAIL"), "student@example.com");
    await user.type(
      screen.getByLabelText("PASSWORD", { exact: true }),
      "practice123",
    );
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByRole("heading", { name: "Welcome back, Intern", exact: true }),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem("pulseworks.profile")).not.toContain(
      "practice123",
    );
  });
  test("registration blocks mismatched passwords and opens dashboard for valid data", async () => {
    const user = userEvent.setup();
    open("/register");
    await user.type(
      await screen.findByLabelText("FULL NAME"),
      "Intern Student",
    );
    await user.type(screen.getByLabelText("WORK EMAIL"), "intern@example.com");
    await user.type(
      screen.getByLabelText("PASSWORD", { exact: true }),
      "practice123",
    );
    await user.type(screen.getByLabelText("CONFIRM PASSWORD"), "different123");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      await screen.findByText("Passwords must match."),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText("CONFIRM PASSWORD"));
    await user.type(screen.getByLabelText("CONFIRM PASSWORD"), "practice123");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      await screen.findByRole("heading", {
        name: "Welcome back, Intern",
        exact: true,
      }),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem("pulseworks.profile")).not.toContain(
      "practice123",
    );
  });
  test("task form validates, logs, creates, edits, searches and deletes tasks through the API", async () => {
    const user = userEvent.setup();
    const assignee = { _id: "62a000000000000000000001", fullName: "Ava" };
    const records = [];
    api.get.mockImplementation(async path => ({ data: path === "/users" ? [assignee] : [...records] }));
    api.post.mockImplementation(async (_, data) => {
      const record = { ...data, _id: "62a000000000000000000002", assignedTo: assignee };
      records.push(record);
      return { data: record };
    });
    api.put.mockImplementation(async (_, data) => {
      Object.assign(records[0], data, { assignedTo: assignee });
      return { data: records[0] };
    });
    api.delete.mockImplementation(async () => { records.pop(); });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    open("/tasks/new");
    await user.click(
      await screen.findByRole("button", { name: "Create Task" }),
    );
    expect(
      await screen.findByText("Task title must have at least 3 characters."),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Task Title *"),
      "Prepare mentor review",
    );
    await user.type(
      screen.getByLabelText("Description *"),
      "Review all daily tasks before the next class.",
    );
    await user.selectOptions(
      screen.getByLabelText("Assigned Employee *"),
      assignee._id,
    );
    await user.selectOptions(screen.getByLabelText("Priority *"), "High");
    await user.type(screen.getByLabelText("Due Date *"), "2026-12-12");
    await user.click(screen.getByRole("button", { name: "Create Task" }));
    expect(
      await screen.findByRole("heading", { name: "Prepare mentor review" }),
    ).toBeInTheDocument();
    expect(log).toHaveBeenCalledWith(
      "Submitted task:",
      expect.objectContaining({
        title: "Prepare mentor review",
        priority: "High",
      }),
    );
    expect(records[0].title).toBe(
      "Prepare mentor review",
    );
    await user.click(
      screen.getByRole("link", { name: "Edit task", exact: true }),
    );
    await user.selectOptions(
      await screen.findByLabelText("Task Status *"),
      "Completed",
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(
      await screen.findByText("Task updated successfully."),
    ).toBeInTheDocument();
    expect(screen.getByText("High", { exact: true })).toBeInTheDocument();
    expect(screen.getByLabelText("Status", { exact: true })).toHaveValue(
      "Completed",
    );
    await user.click(screen.getByRole("link", { name: "Back to tasks" }));
    await user.type(
      await screen.findByLabelText("Search tasks"),
      "Prepare mentor",
    );
    await user.selectOptions(
      screen.getByLabelText("Filter by status"),
      "Completed",
    );
    expect(
      screen.getByRole("link", { name: "Prepare mentor review", exact: true }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "Delete Prepare mentor review",
        exact: true,
      }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(
      screen.getByRole("link", { name: "Prepare mentor review", exact: true }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "Delete Prepare mentor review",
        exact: true,
      }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
        exact: true,
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "No tasks here yet" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem("pulseworks.tasks.v1")).not.toContain(
      "Prepare mentor review",
    );
    log.mockRestore();
  });
  test("mobile navigation opens and closes using workspace links", async () => {
    const user = userEvent.setup();
    open("/dashboard");
    const toggle = await screen.findByRole("button", {
      name: "Toggle navigation",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(
      screen.getByRole("link", { name: "Projects", exact: true }),
    );
    expect(
      await screen.findByRole("heading", { name: "Projects" }),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
  test("Axios directory displays loading, errors and successful retry", async () => {
    const user = userEvent.setup();
    fetchMockEmployees
      .mockRejectedValueOnce(new Error("Network unavailable"))
      .mockResolvedValueOnce([
        {
          id: 1,
          name: "API Sample Person",
          email: "sample@example.com",
          company: { name: "Sample Co" },
        },
      ]);
    open("/team");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("cell", { name: "API Sample Person" }),
    ).toBeInTheDocument();
    expect(fetchMockEmployees).toHaveBeenCalledTimes(2);
  });

  test("employee CRUD uses backend ObjectIds and reloads after every write", async () => {
    const user = userEvent.setup();
    let records = [
      {
        _id: "aaaaaaaaaaaaaaaaaaaaaaaa",
        name: "Original Employee",
        email: "original@example.com",
      },
    ];
    let next = 1;
    api.get.mockImplementation(async () => ({
      data: records.map((record) => ({ ...record })),
    }));
    api.post.mockImplementation(async (url, data) => {
      const record = { ...data, _id: String(next++).padStart(24, "0") };
      records.push(record);
      return { data: record };
    });
    api.put.mockImplementation(async (url, data) => {
      const id = url.split("/").at(-1);
      records = records.map((record) =>
        record._id === id ? { ...record, ...data } : record,
      );
      return { data: records.find((record) => record._id === id) };
    });
    api.delete.mockImplementation(async (url) => {
      records = records.filter(
        (record) => record._id !== url.split("/").at(-1),
      );
      return { data: { message: "Employee deleted successfully" } };
    });
    open("/employees");
    await screen.findByRole("cell", { name: "Original Employee" });
    for (const name of ["First Added", "Second Added"]) {
      await user.type(screen.getByLabelText("Name", { exact: true }), name);
      await user.type(
        screen.getByLabelText("Email", { exact: true }),
        name.startsWith("First") ? "first@example.com" : "second@example.com",
      );
      await user.click(
        screen.getByRole("button", { name: "Add Employee", exact: true }),
      );
      await screen.findByRole("cell", { name });
    }
    await user.click(
      within(screen.getByRole("row", { name: /First Added/ })).getByRole(
        "button",
        { name: "Edit", exact: true },
      ),
    );
    await user.clear(screen.getByLabelText("Name", { exact: true }));
    await user.type(
      screen.getByLabelText("Name", { exact: true }),
      "First Updated",
    );
    await user.click(
      screen.getByRole("button", { name: "Update Employee", exact: true }),
    );
    await screen.findByRole("cell", { name: "First Updated" });
    expect(api.put).toHaveBeenCalledWith(
      "/employees/000000000000000000000001",
      expect.objectContaining({ name: "First Updated" }),
    );
    await user.click(
      within(screen.getByRole("row", { name: /First Updated/ })).getByRole(
        "button",
        { name: "Delete", exact: true },
      ),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(api.delete).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole("row", { name: /First Updated/ })).getByRole(
        "button",
        { name: "Delete", exact: true },
      ),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
        exact: true,
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("cell", { name: "First Updated" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("cell", { name: "Second Added" }),
    ).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith(
      "/employees/000000000000000000000001",
    );
    expect(api.get).toHaveBeenCalledTimes(5);
    expect(mockApi.post).not.toHaveBeenCalled();
  });
  test("employee API errors can be retried and duplicate email errors preserve the form", async () => {
    const user = userEvent.setup();
    api.get
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue({ data: [] });
    api.post.mockRejectedValue({
      response: { data: { error: "An entry with this email already exists" } },
    });
    open("/employees");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load employees",
    );
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("No employees found");
    await user.click(
      screen.getByRole("button", { name: "Add Employee", exact: true }),
    );
    expect(
      await screen.findByText("Employee name is required."),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Name", { exact: true }),
      "Duplicate Employee",
    );
    await user.type(
      screen.getByLabelText("Email", { exact: true }),
      "duplicate@example.com",
    );
    await user.click(
      screen.getByRole("button", { name: "Add Employee", exact: true }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An entry with this email already exists",
    );
    expect(screen.getByLabelText("Name", { exact: true })).toHaveValue(
      "Duplicate Employee",
    );
  });
  test("missing task and unknown page show a useful fallback", async () => {
    const view = open("/tasks/not-found");
    expect(
      await screen.findByRole("heading", {
        name: "Let us get you back on track.",
      }),
    ).toBeInTheDocument();
    view.unmount();
    open("/missing");
    expect(
      await screen.findByRole("link", { name: "Go to dashboard" }),
    ).toBeInTheDocument();
  });
});
