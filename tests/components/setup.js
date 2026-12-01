import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
function createStorage() {
  const data = new Map();
  return {
    get length() {
      return data.size;
    },
    getItem(key) {
      return data.get(String(key)) ?? null;
    },
    setItem(key, value) {
      data.set(String(key), String(value));
    },
    removeItem(key) {
      data.delete(String(key));
    },
    clear() {
      data.clear();
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
  };
}
vi.stubGlobal("localStorage", createStorage());
vi.stubGlobal("sessionStorage", createStorage());
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
