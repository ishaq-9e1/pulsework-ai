import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  getTasks,
  getTask,
  saveTask,
  deleteTask,
  resetTasks,
} from "../src/services/taskService.js";
const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: (key) => values.delete(key),
};
beforeEach(() => values.clear());
test("browser task CRUD persists and preserves stable IDs", () => {
  const initial = getTasks();
  assert.equal(initial.length, 4);
  const task = saveTask({
    title: "Persistent task",
    description: "Check the browser service",
    assignedTo: "ava",
    priority: "High",
    status: "Pending",
    dueDate: "2026-12-20",
    projectId: "workspace",
  });
  assert.equal(getTasks().length, 5);
  assert.equal(getTask(task.id).title, "Persistent task");
  saveTask({ ...task, status: "Completed" }, task.id);
  assert.equal(getTask(task.id).priority, "High");
  assert.equal(getTask(task.id).status, "Completed");
  deleteTask(task.id);
  assert.equal(getTask(task.id), undefined);
  assert.equal(getTasks().length, 4);
});
test("storage recovery, reset, and missing-task edit are deterministic", () => {
  values.set("pulseworks.tasks.v1", "{invalid");
  assert.equal(getTasks().length, 4);
  deleteTask("task-1");
  assert.equal(getTasks().length, 3);
  assert.equal(resetTasks().length, 4);
  assert.throws(
    () => saveTask({ title: "Missing" }, "missing"),
    /Task not found/,
  );
});
