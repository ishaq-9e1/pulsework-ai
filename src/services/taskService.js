const KEY = "pulseworks.tasks.v1";
export const teamMembers = [
  {
    id: "ava",
    name: "Ava Johnson",
    role: "Product Designer",
    email: "ava@example.com",
  },
  {
    id: "noah",
    name: "Noah Williams",
    role: "Frontend Developer",
    email: "noah@example.com",
  },
  {
    id: "mia",
    name: "Mia Davis",
    role: "Backend Developer",
    email: "mia@example.com",
  },
];
export const projects = [
  {
    id: "workspace",
    name: "Workspace launch",
    description:
      "Prepare the dashboard, forms and API for the first workspace release.",
  },
  {
    id: "experience",
    name: "Customer experience",
    description:
      "Review the sign-in flow and make the first visit easier to navigate.",
  },
];
const due = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const seedTasks = () => [
  {
    id: "task-1",
    title: "Design the workspace overview",
    description:
      "Review the dashboard layout and create the first workspace overview.",
    assignedTo: "ava",
    priority: "High",
    dueDate: due(2),
    status: "In Progress",
    projectId: "workspace",
  },
  {
    id: "task-2",
    title: "Build reusable form components",
    description:
      "Create consistent inputs, labels and validation messages for task forms.",
    assignedTo: "noah",
    priority: "Medium",
    dueDate: due(4),
    status: "Pending",
    projectId: "workspace",
  },
  {
    id: "task-3",
    title: "Plan the API endpoints",
    description:
      "Document task and user endpoints for the next integration session.",
    assignedTo: "mia",
    priority: "High",
    dueDate: due(5),
    status: "Pending",
    projectId: "workspace",
  },
  {
    id: "task-4",
    title: "Review the welcome experience",
    description: "Check the landing and sign-in pages on desktop and mobile.",
    assignedTo: "ava",
    priority: "Low",
    dueDate: due(-1),
    status: "Completed",
    projectId: "experience",
  },
];
export function getTasks() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = null;
  }
  if (
    Array.isArray(saved) &&
    saved.every((t) => typeof t.id === "string" && typeof t.title === "string")
  )
    return saved;
  const tasks = seedTasks();
  localStorage.setItem(KEY, JSON.stringify(tasks));
  return tasks;
}
export function getTask(id) {
  return getTasks().find((task) => task.id === id);
}
export function saveTask(data, id) {
  const tasks = getTasks();
  if (id && !tasks.some((task) => task.id === id))
    throw new Error("Task not found");
  const now = new Date().toISOString();
  const createdAt = id
    ? tasks.find((item) => item.id === id).createdAt || now
    : now;
  const task = {
    ...data,
    id: id || crypto.randomUUID(),
    createdAt,
    updatedAt: now,
  };
  localStorage.setItem(
    KEY,
    JSON.stringify(
      id
        ? tasks.map((item) => (item.id === id ? task : item))
        : [...tasks, task],
    ),
  );
  return task;
}
export function deleteTask(id) {
  localStorage.setItem(
    KEY,
    JSON.stringify(getTasks().filter((task) => task.id !== id)),
  );
}
export function resetTasks() {
  localStorage.removeItem(KEY);
  return getTasks();
}
export function employeeName(id) {
  return teamMembers.find((person) => person.id === id)?.name || "Unassigned";
}
export function formatDueDate(value) {
  const date = new Date(value + "T12:00:00");
  return Number.isNaN(date.getTime())
    ? "No date"
    : date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
}
export function todayDate() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function isOverdue(task) {
  return task.status !== "Completed" && task.dueDate < todayDate();
}
