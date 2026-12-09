import { beforeEach, expect, test, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../src/App";
import TaskSummarizer from "../../src/components/TaskSummarizer";
import api from "../../config/api";
vi.mock("socket.io-client", () => ({ io: vi.fn(() => ({ on: vi.fn(), removeAllListeners: vi.fn(), disconnect: vi.fn() })) }));
vi.mock("../../config/api", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
const account = { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", fullName: "Mentor Admin", email: "admin@example.test", role: "Admin" };
const denied = () => Promise.reject({ response: { status: 401, data: { error: "Authentication required" } } });
const dashboard = { totalUsers: 3, activeUsers: 3, totalTeams: 1, totalProjects: 1, activeProjects: 1, completedProjects: 0, assignedTasks: 0, overdueTasks: 0, taskStatus: { Pending: 1, "In Progress": 0, "In Review": 0, Completed: 0 }, upcoming: [], projects: [] };
function open(path) { window.history.replaceState({}, "", path); return render(<App />); }
beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(async path => {
    if (path === "/auth/me") return { data: account };
    if (path === "/dashboard") return { data: dashboard };
    if (path.includes("?")) return { data: { data: [], page: 1, pages: 1, total: 0 } };
    return { data: [] };
  });
});
test("restores a cookie session through /me without keeping a JWT in browser storage", async () => {
  open("/dashboard");
  expect(await screen.findByRole("heading", { name: "Welcome back, Mentor" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Users", exact: true })).toBeInTheDocument();
  expect(sessionStorage.getItem("pulseworks.token")).toBeNull();
  expect(JSON.parse(sessionStorage.getItem("pulseworks.profile"))).toEqual(account);
});
test("cookie login and logout update the protected frontend session", async () => {
  let loggedIn = false;
  api.get.mockImplementation(path => path === "/auth/me" ? loggedIn ? Promise.resolve({ data: account }) : denied() : Promise.resolve({ data: dashboard }));
  api.post.mockImplementation(async path => {
    loggedIn = path === "/auth/login";
    return { data: path === "/auth/login" ? { user: account } : undefined };
  });
  const user = userEvent.setup();
  open("/login");
  await user.type(await screen.findByLabelText("WORK EMAIL"), account.email);
  await user.type(screen.getByLabelText("PASSWORD", { exact: true }), "PrivatePass123");
  await user.click(screen.getByRole("button", { name: /Sign in/ }));
  await screen.findByRole("heading", { name: "Welcome back, Mentor" });
  expect(sessionStorage.getItem("pulseworks.token")).toBeNull();
  expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain("PrivatePass123");
  await user.click(screen.getByRole("link", { name: "Settings", exact: true }));
  await user.click(await screen.findByRole("button", { name: "Sign out" }));
  await screen.findByRole("button", { name: /Sign in/ });
  await waitFor(() => expect(sessionStorage.getItem("pulseworks.profile")).toBeNull());
  expect(api.post).toHaveBeenCalledWith("/auth/logout");
});
test("Employee navigation and direct Admin page access are restricted", async () => {
  api.get.mockImplementation(async path => ({ data: path === "/auth/me" ? { ...account, role: "Employee" } : path === "/dashboard" ? dashboard : [] }));
  open("/users");
  expect(await screen.findByRole("heading", { name: "Access restricted" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Users", exact: true })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Logs", exact: true })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Employees", exact: true })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Create task", exact: true })).not.toBeInTheDocument();
});
test("unavailable authentication service shows a retry instead of accepting a cached role", async () => {
  api.get.mockRejectedValueOnce(new Error("Offline"));
  const user = userEvent.setup();
  open("/dashboard");
  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to reach the account service");
  await user.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("heading", { name: "Welcome back, Mentor" });
});
test("AI summary handles empty input, loading, plain text results and changed descriptions", async () => {
  const user = userEvent.setup();
  const view = render(<TaskSummarizer description="" />);
  await user.click(screen.getByRole("button", { name: "Summarize with AI" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a task description first");
  expect(api.post).not.toHaveBeenCalled();
  let finish;
  api.post.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  view.rerender(<TaskSummarizer description="Review secure cookie login" />);
  await user.click(screen.getByRole("button", { name: "Summarize with AI" }));
  expect(screen.getByRole("button", { name: "Summarizing…" })).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Generating task summary");
  await act(async () => finish({ data: { summary: "<script>alert(1)</script> Review login." } }));
  expect(screen.getByText("<script>alert(1)</script> Review login.")).toBeInTheDocument();
  expect(document.querySelector("script")).toBeNull();
  view.rerender(<TaskSummarizer description="Review role permissions too" />);
  expect(screen.getByText(/The description changed/)).toBeInTheDocument();
});
test("AI rate-limit errors are shown and a retry can succeed", async () => {
  api.post.mockRejectedValueOnce({ response: { status: 429, data: { error: "Too many AI requests. Please try again in a minute." } } }).mockResolvedValueOnce({ data: { summary: "Review the workspace roles." } });
  const user = userEvent.setup();
  render(<TaskSummarizer description="Review workspace roles" />);
  await user.click(screen.getByRole("button", { name: "Summarize with AI" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many AI requests");
  await user.click(screen.getByRole("button", { name: "Summarize with AI" }));
  await waitFor(() => expect(screen.getByText("Review the workspace roles.")).toBeInTheDocument());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
