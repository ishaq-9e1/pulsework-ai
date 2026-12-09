import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useLiveQuery } from "../../src/services/useLiveQuery";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
test("refreshes in place, retains data during failure and recovers", async () => {
  const load = vi.fn().mockResolvedValueOnce(["First"])
    .mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(["Updated"]);
  const { result } = renderHook(() => useLiveQuery(load));
  await act(async () => {});
  expect(result.current.data).toEqual(["First"]);
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(result.current.data).toEqual(["First"]);
  expect(result.current.loading).toBe(false);
  expect(result.current.error.message).toBe("Offline");
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(result.current.data).toEqual(["Updated"]);
  expect(result.current.error).toBeNull();
});
test("pauses hidden tabs and refreshes when the tab becomes visible", async () => {
  const load = vi.fn().mockResolvedValue([]);
  const { unmount } = renderHook(() => useLiveQuery(load));
  await act(async () => {});
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(() => vi.advanceTimersByTimeAsync(9000));
  expect(load).toHaveBeenCalledTimes(1);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(load).toHaveBeenCalledTimes(2);
  unmount();
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(load).toHaveBeenCalledTimes(2);
});
test("does not overlap polls and ignores responses replaced by a manual refresh", async () => {
  let resolveOld;
  const load = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValue(["New"]);
  const { result } = renderHook(() => useLiveQuery(load));
  const firstSignal = load.mock.calls[0][0];
  await act(() => vi.advanceTimersByTimeAsync(9000));
  expect(load).toHaveBeenCalledTimes(1);
  await act(async () => { await result.current.refresh(); });
  expect(firstSignal.aborted).toBe(true);
  await act(async () => resolveOld(["Stale"]));
  expect(result.current.data).toEqual(["New"]);
});
test("aborts pending work on unmount", () => {
  const load = vi.fn().mockImplementation(() => new Promise(() => {}));
  const { unmount } = renderHook(() => useLiveQuery(load));
  const signal = load.mock.calls[0][0];
  unmount();
  expect(signal.aborted).toBe(true);
});

test("a WebSocket event refreshes immediately and replaces an outstanding stale request", async () => {
  let finish;
  const load = vi.fn().mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValue(["Socket update"]);
  const { result } = renderHook(() => useLiveQuery(load));
  const original = load.mock.calls[0][0];
  await act(async () => window.dispatchEvent(new Event("pulseworks:workspace")));
  expect(original.aborted).toBe(true); expect(load).toHaveBeenCalledTimes(2);
  expect(result.current.data).toEqual(["Socket update"]);
  await act(async () => finish(["Old result"]));
  expect(result.current.data).toEqual(["Socket update"]);
});
