import { useEffect, useState } from "react";
import api from "../../config/api";
import { getTasks, deleteTask as deleteLocal, saveTask as saveLocal, teamMembers } from "./taskService";

function fromDatabase(task) {
  return {
    ...task,
    id: task._id,
    assignedTo: task.assignedTo?._id || "",
    assigneeName: task.assignedTo?.fullName || "Unassigned",
    dueDate: task.dueDate.slice(0, 10),
    projectId: task.projectId || "workspace",
  };
}

export function useWorkspaceTasks() {
  const [local, setLocal] = useState(getTasks);
  const [remote, setRemote] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [tasks, members] = await Promise.all([api.get("/tasks"), api.get("/users")]);
        if (active) {
          setRemote(tasks.data.map(fromDatabase));
          setUsers(members.data.map(user => ({ ...user, id: user._id, name: user.fullName })));
        }
      } catch {
        if (active) setLoadError("Unable to load saved tasks and assignees. Refresh to try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);
  async function saveTask(data, id) {
    const legacy = local.some(task => task.id === id);
    if (legacy && teamMembers.some(member => member.id === data.assignedTo)) {
      const task = saveLocal(data, id);
      setLocal(getTasks());
      return task;
    }
    const { title, description, assignedTo, priority, status, dueDate, projectId } = data;
    const body = { title, description, assignedTo, priority, status, dueDate, projectId };
    const response = id && !legacy ? await api.put("/tasks/" + id, body) : await api.post("/tasks", body);
    const saved = fromDatabase(response.data);
    setRemote(tasks => [saved, ...tasks.filter(task => task.id !== saved.id)]);
    if (legacy) {
      deleteLocal(id);
      setLocal(getTasks());
    }
    return saved;
  }
  async function deleteTask(id) {
    if (local.some(task => task.id === id)) {
      deleteLocal(id);
      setLocal(getTasks());
    } else {
      await api.delete("/tasks/" + id);
      setRemote(tasks => tasks.filter(task => task.id !== id));
    }
  }
  return { tasks: [...remote, ...local], users, members: [...users, ...teamMembers], saveTask, deleteTask, loading, loadError };
}
