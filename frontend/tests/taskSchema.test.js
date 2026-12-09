import { test } from "node:test";
import assert from "node:assert/strict";
import { taskSchema } from "../src/lib/taskSchema.js";
const valid = {
  title: "Build the task form",
  description: "Practice React Hook Form and validation.",
  assignedTo: "ava",
  priority: "Medium",
  dueDate: "2026-12-10",
  status: "Pending",
  projectId: "workspace",
};
test("accepts all required fields and trims text", () => {
  assert.equal(
    taskSchema.parse({ ...valid, title: "  Build the task form  " }).title,
    valid.title,
  );
});
test("rejects missing fields, invalid enums, short title and impossible dates", () => {
  for (const data of [
    { ...valid, title: "a" },
    { ...valid, description: "" },
    { ...valid, assignedTo: "" },
    { ...valid, priority: "Urgent" },
    { ...valid, status: "Done" },
    { ...valid, dueDate: "2026-02-30" },
    { ...valid, dueDate: "" },
  ])
    assert.equal(taskSchema.safeParse(data).success, false);
});
