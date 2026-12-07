import { useLiveQuery } from "./useLiveQuery";
import api from "../../config/api";
import { getProfile } from "./profileService";

function fromDatabase(task) {
  return {
    ...task,
    id: task._id,
    assignedTo: task.assignedTo?._id || "",
    manager: task.manager?._id || "",
    project: task.project?._id || "",
    projectName: task.project?.name || "No project",
    assigneeName: task.assignedTo?.fullName || "Unassigned",
    managerName: task.manager?.fullName || "Unassigned",
    dueDate: task.dueDate.slice(0, 10),
    projectId: task.projectId || "workspace",
  };
}
async function loadWorkspace(signal) {
  const [tasks, members, projects, teams] = await Promise.all([
    api.get("/tasks", { signal }), api.get("/users/assignees", { signal }), api.get("/projects", { signal }), api.get("/teams", { signal }),
  ]);
  return {
    tasks: tasks.data.map(fromDatabase),
    projects: projects.data.map(project => ({ ...project, id: project._id })),
    teams: teams.data,
    users: members.data.map(user => ({ ...user, id: user._id, name: user.fullName })),
  };
}
export function useWorkspaceTasks() {
  const { data, loading, error, refresh } = useLiveQuery(loadWorkspace);
  const tasks = data?.tasks || [];
  const users = data?.users || [];
  const loadError = error ? (error.response?.data?.error || "Unable to load tasks. Reconnecting automatically…") : "";
  async function saveTask(data, id) {
    const { title, description, assignedTo, priority, status, dueDate, projectId, project } = data;
    let body = { title, description, assignedTo, priority, status, dueDate, projectId, project: project || null };
    if (getProfile().role === "Admin" && !project) body.manager = data.manager || null;
    if (getProfile().role === "Employee") body = { status };
    const response = id ? await api.put("/tasks/" + id, body) : await api.post("/tasks", body);
    await refresh();
    return fromDatabase(response.data);
  }
  async function deleteTask(id) {
    await api.delete("/tasks/" + id);
    await refresh();
  }
  return { tasks, users, members: users, saveTask, deleteTask, loading, loadError, refresh, projects: data?.projects || [], teams: data?.teams || [] };
}
