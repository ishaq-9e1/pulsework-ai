import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Logs from "../../pages/logs";
import api from "../../config/api";
vi.mock("../../config/api", () => ({ default: { get: vi.fn() } }));
const entries = [
  { id: "log-1", timestamp: "2026-12-09T06:00:00.000Z", level: "info", message: "http.request", method: "GET", route: "/api/tasks", status: 200, durationMs: 12.34, requestId: "request-123" },
  { id: "log-2", timestamp: "2026-12-09T06:01:00.000Z", level: "error", message: "http.error", method: "POST", route: "/api/tasks", status: 500, requestId: "request-456", errorType: "Error" },
];
beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(async path => {
    const query = new URL(path, "http://localhost").searchParams;
    const data = entries.filter(entry => (!query.get("level") || query.get("level") === entry.level) && (!query.get("search") || entry.message.includes(query.get("search"))));
    return { data: { data, total: data.length, retained: 2, capacity: 500 } };
  });
});
test("Logs tab shows requests, safe details, filters and manual refresh", async () => {
  const user = userEvent.setup(); render(<MemoryRouter><Logs /></MemoryRouter>);
  await screen.findByText("http.request");
  const row = screen.getByRole("row", { name: /INFO.*http.request/ });
  expect(within(row).getByText("200")).toBeInTheDocument();
  await user.click(within(row).getByText("View details"));
  expect(within(row).getByText(/request-123/)).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText("Filter log level"), "error");
  await screen.findByText("Showing 1 of 1 matching entries");
  expect(screen.queryByText("http.request")).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Search logs"), "missing");
  await screen.findByText(/No matching log entries/);
  const count = api.get.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Refresh logs" }));
  expect(api.get.mock.calls.length).toBeGreaterThan(count);
});
test("log loading failures can be retried without losing filters", async () => {
  api.get.mockRejectedValueOnce(new Error("Offline"));
  const user = userEvent.setup(); render(<MemoryRouter initialEntries={["/logs?level=error"]}><Logs /></MemoryRouter>);
  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load logs");
  await user.click(screen.getByRole("button", { name: "Retry logs" }));
  await screen.findByText("http.error");
  expect(screen.getByLabelText("Filter log level")).toHaveValue("error");
});
