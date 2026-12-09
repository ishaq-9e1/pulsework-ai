import { useCallback, useEffect, useRef, useState } from "react";

export function useLiveQuery(load, intervalMs = 3000) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const request = useRef(null);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const data = await load(controller.signal);
      if (!controller.signal.aborted && mounted.current) {
        setState({ data, loading: false, error: null });
        return data;
      }
    } catch (error) {
      if (!controller.signal.aborted && mounted.current)
        setState(previous => ({ ...previous, loading: false, error }));
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [load]);

  useEffect(() => {
    mounted.current = true;
    const check = () => {
      if (document.visibilityState !== "hidden" && !request.current) void refresh();
    };
    const live = () => { if (document.visibilityState !== "hidden") void refresh(); };
    void refresh();
    const timer = window.setInterval(check, intervalMs);
    window.addEventListener("focus", check);
    window.addEventListener("pulseworks:workspace", live);
    document.addEventListener("visibilitychange", check);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pulseworks:workspace", live);
      document.removeEventListener("visibilitychange", check);
      request.current?.abort();
    };
  }, [refresh, intervalMs]);

  return { ...state, refresh };
}
