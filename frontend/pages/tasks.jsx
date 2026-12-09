import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../config/api";
import { useLiveQuery } from "../src/services/useLiveQuery";
import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import TaskTable from "../src/components/TaskTable";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import Pagination from "../src/components/ui/Pagination";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";

export default function Tasks() {
  const [params, setParams] = useSearchParams();
  const { users, projects, saveTask, deleteTask } = useWorkspaceTasks();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const query = new URLSearchParams({ page: params.get("page") || "1", limit: "10" });
  for (const key of ["status", "priority", "project"]) if (params.get(key)) query.set(key, params.get(key));
  if (params.get("q")) query.set("search", params.get("q"));
  if (params.get("assignee")) query.set("assignedTo", params.get("assignee"));
  const encoded = query.toString();
  const load = useCallback(async signal => (await api.get("/tasks?" + encoded, { signal })).data, [encoded]);
  const { data, loading, error: loadError, refresh } = useLiveQuery(load);
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  }
  const tasks = data?.data?.map(task => ({
    ...task, id: task._id, project: task.project?._id || "", manager: task.manager?._id || "", assignedTo: task.assignedTo?._id,
    assigneeName: task.assignedTo?.fullName || "Unassigned",
    dueDate: task.dueDate.slice(0, 10), projectName: task.project?.name || "No project",
  })) || [];
  async function status(task, value) {
    setError("");
    try { await saveTask({ ...task, status: value }, task.id); await refresh(); setNotice("Task status updated."); }
    catch (err) { setError(err.response?.data?.error || "Unable to update the task."); }
  }
  async function remove() {
    const task = pendingDelete; setPendingDelete(null);
    try { await deleteTask(task.id); await refresh(); setNotice("Task deleted."); }
    catch (err) { setError(err.response?.data?.error || "Unable to delete the task."); }
  }
  return <>
    <div className="page-heading"><div><p className="page-kicker">WORKSPACE</p><h1>My Tasks</h1><p>Track the tasks available to your role.</p></div></div>
    {notice && <p role="status" className="success-message">{notice}</p>}
    {(error || loadError) && <p role="alert" className="error-message">{error || loadError.response?.data?.error || "Unable to load tasks."}</p>}
    <Card className="gap-0 py-0">
      <div className="task-filters">
        <Input aria-label="Search tasks" placeholder="Search tasks…" value={params.get("q") || ""} onChange={event => filter("q", event.target.value)} />
        <NativeSelect aria-label="Filter by status" value={params.get("status") || ""} onChange={event => filter("status", event.target.value)}><option value="">All statuses</option>{["Pending", "In Progress", "In Review", "Completed"].map(value => <option key={value}>{value}</option>)}</NativeSelect>
        <NativeSelect aria-label="Filter by project" value={params.get("project") || ""} onChange={event => filter("project", event.target.value)}><option value="">All projects</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</NativeSelect>
      </div>
      <div className="secondary-filters">
        <NativeSelect aria-label="Filter by employee" value={params.get("assignee") || ""} onChange={event => filter("assignee", event.target.value)}><option value="">Anyone</option>{users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</NativeSelect>
        <NativeSelect aria-label="Filter by priority" value={params.get("priority") || ""} onChange={event => filter("priority", event.target.value)}><option value="">Any priority</option>{["Low", "Medium", "High"].map(value => <option key={value}>{value}</option>)}</NativeSelect>
      </div>
      {loading ? <p role="status" className="empty-state">Loading tasks…</p> : <TaskTable tasks={tasks} onDelete={setPendingDelete} onStatusChange={status} />}
      <Pagination page={data?.page || 1} pages={data?.pages} total={data?.total} onPage={value => filter("page", String(value))} />
    </Card>
    {pendingDelete && <ConfirmDialog title="Delete task?" message={"Remove " + pendingDelete.title + "?"} onConfirm={remove} onCancel={() => setPendingDelete(null)} />}
  </>;
}
