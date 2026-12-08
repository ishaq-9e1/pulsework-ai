import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { io } from "socket.io-client";
import api from "../../config/api";
import { AuthContext } from "../../src/services/authContext";
import RealtimeProvider from "../../src/components/RealtimeProvider";
import Notifications from "../../src/components/Notifications";
import TaskComments from "../../src/components/TaskComments";
vi.mock("socket.io-client", () => ({ io: vi.fn() }));
vi.mock("../../config/api", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
let handlers, socket;
beforeEach(() => {
  vi.resetAllMocks(); handlers = {};
  socket = { on: vi.fn((event, handler) => { handlers[event] = handler; }), removeAllListeners: vi.fn(), disconnect: vi.fn(), connect: vi.fn() };
  io.mockReturnValue(socket);
});
test("one cookie-authenticated socket deduplicates deliveries and disconnects when signing out", async () => {
  const listener = vi.fn(); window.addEventListener("pulseworks:workspace", listener);
  const user = { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", role: "Employee" };
  const view = render(<AuthContext.Provider value={{ user }}><RealtimeProvider><p>Workspace</p></RealtimeProvider></AuthContext.Provider>);
  expect(io).toHaveBeenCalledWith(window.location.origin, expect.objectContaining({ withCredentials: true, transports: ["websocket"] }));
  act(() => handlers.connect());
  act(() => handlers["activity:new"]({ _id: "event-1" }));
  act(() => handlers["activity:new"]({ _id: "event-1" }));
  expect(listener).toHaveBeenCalledTimes(2);
  view.rerender(<AuthContext.Provider value={{ user: null }}><RealtimeProvider><p>Signed out</p></RealtimeProvider></AuthContext.Provider>);
  expect(socket.removeAllListeners).toHaveBeenCalledTimes(1); expect(socket.disconnect).toHaveBeenCalledTimes(1);
  window.removeEventListener("pulseworks:workspace", listener);
});
test("server session revocation clears the cached profile and closes the socket", () => {
  sessionStorage.setItem("pulseworks.profile", JSON.stringify({ _id: "aaaaaaaaaaaaaaaaaaaaaaaa", role: "Employee" }));
  render(<AuthContext.Provider value={{ user: { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", role: "Employee" } }}><RealtimeProvider>Workspace</RealtimeProvider></AuthContext.Provider>);
  act(() => handlers["session:ended"]({ reason: "account-inactive" }));
  expect(sessionStorage.getItem("pulseworks.profile")).toBeNull(); expect(socket.disconnect).toHaveBeenCalled();
});
test("notification bell displays unread entries, read actions and persisted state", async () => {
  let unread = true;
  const entry = { _id: "event-1", type: "task.created", task: "task-1", message: "Manager assigned a task.", createdAt: new Date().toISOString() };
  api.get.mockImplementation(async () => ({ data: { data: [{ ...entry, read: !unread }], unreadCount: unread ? 1 : 0 } }));
  api.put.mockImplementation(async () => { unread = false; return {}; });
  const user = userEvent.setup();
  render(<MemoryRouter><Notifications /></MemoryRouter>);
  await user.click(await screen.findByRole("button", { name: "Notifications (1 unread)" }));
  expect(await screen.findByRole("link", { name: entry.message })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Mark as read", exact: true }));
  await screen.findByRole("button", { name: "Notifications (0 unread)" });
  expect(api.put).toHaveBeenCalledWith("/notifications/event-1/read");
  expect(screen.queryByRole("button", { name: "Mark as read", exact: true })).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("region", { name: "Notifications" })).not.toBeInTheDocument();
});
test("comments validate empty input, save through the protected API and preserve a failed draft", async () => {
  let comments = [];
  api.get.mockImplementation(async () => ({ data: { data: comments, total: comments.length, page: 1, pages: 1 } }));
  api.post.mockRejectedValueOnce({ response: { data: { error: "Too many comments. Try again in a minute." } } }).mockImplementationOnce(async (url, values) => {
    comments = [{ _id: "comment-1", author: { fullName: "Employee" }, body: values.body, createdAt: new Date().toISOString() }]; return {};
  });
  const user = userEvent.setup(); render(<TaskComments taskId="task-1" />);
  await user.click(screen.getByRole("button", { name: "Add comment", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Write a comment first"); expect(api.post).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText("Add a comment"), "Ready for review.");
  await user.click(screen.getByRole("button", { name: "Add comment", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many comments");
  expect(screen.getByLabelText("Add a comment")).toHaveValue("Ready for review.");
  await user.click(screen.getByRole("button", { name: "Add comment", exact: true }));
  await waitFor(() => expect(screen.getByText("Ready for review.")).toBeInTheDocument());
  expect(screen.getByLabelText("Add a comment")).toHaveValue("");
});

test("a temporary authentication-service outage retries and cleanup cancels its timer", async () => {
  vi.useFakeTimers();
  try {
    const view = render(<AuthContext.Provider value={{ user: { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", role: "Employee" } }}><RealtimeProvider>Workspace</RealtimeProvider></AuthContext.Provider>);
    act(() => handlers.connect_error({ data: { code: "UNAVAILABLE" } }));
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(socket.connect).toHaveBeenCalledTimes(1);
    act(() => handlers.connect_error({ data: { code: "UNAVAILABLE" } }));
    view.unmount();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(socket.connect).toHaveBeenCalledTimes(1);
  } finally { vi.useRealTimers(); }
});
