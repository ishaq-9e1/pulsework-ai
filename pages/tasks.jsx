import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  projects,
  isOverdue,
} from "../src/services/taskService";
import TaskTable from "../src/components/TaskTable";
import { Button } from "../src/components/ui/Button";
import { Input } from "../src/components/ui/Input";
import { Card } from "../src/components/ui/Card";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";
export default function Tasks() {
  const { tasks, members: teamMembers, saveTask, deleteTask, loadError } = useWorkspaceTasks();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [params, setParams] = useSearchParams();
  const search = params.get("q") || "";
  const status = params.get("status") || "";
  const projectId = params.get("project") || "";
  const assignee = params.get("assignee") || "";
  const priority = params.get("priority") || "";
  const overdue = params.get("due") === "overdue";
  const sort = params.get("sort") || "due";
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, {
      replace: true,
    });
  }
  const filtered = tasks
    .filter(
      (task) =>
        (!status ||
          (status === "active"
            ? task.status !== "Completed"
            : task.status === status)) &&
        (!projectId || task.projectId === projectId) &&
        (!assignee || task.assignedTo === assignee) &&
        (!priority || task.priority === priority) &&
        (!overdue || isOverdue(task)) &&
        (task.title + " " + task.description)
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "priority"
          ? ["High", "Medium", "Low"].indexOf(a.priority) -
            ["High", "Medium", "Low"].indexOf(b.priority)
          : a.dueDate.localeCompare(b.dueDate),
    );
  async function remove() {
    try {
      await deleteTask(pendingDelete.id);
      setNotice("Task deleted.");
      setPendingDelete(null);
      setError("");
    } catch {
      setError(
        "Your changes could not be saved. Check the backend connection.",
      );
      setPendingDelete(null);
    }
  }
  async function changeStatus(task, nextStatus) {
    try {
      await saveTask(
        {
          ...task,
          status: nextStatus,
        },
        task.id,
      );
      setNotice("Task marked " + nextStatus.toLowerCase() + ".");
      setError("");
    } catch {
      setError("Could not update this task. Please try again.");
    }
  }
  return (
    <>
      {loadError && <p role="alert">{loadError}</p>}
      <div className="page-heading">
        <div>
          <p className="page-kicker">WORKSPACE</p>
          <h1>My Tasks</h1>
          <p>Plan, assign and keep track of the work in one place.</p>
        </div>
        <span className="result-summary">{tasks.length} total tasks</span>
      </div>
      {notice && (
        <p role="status" className="success-message">
          {notice}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={15} />
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <Card className="gap-0 py-0">
        <div className="task-filters">
          <div className="search-wrap">
            <Search size={17} />
            <Input
              className="pl-9"
              aria-label="Search tasks"
              placeholder="Search tasks..."
              value={search}
              onChange={(event) => filter("q", event.target.value)}
            />
          </div>
          <NativeSelect
            aria-label="Filter by status"
            value={status}
            onChange={(event) => filter("status", event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="active">Open tasks</option>
            {["Pending", "In Progress", "Completed"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filter by project"
            value={projectId}
            onChange={(event) => filter("project", event.target.value)}
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="secondary-filters">
          <SlidersHorizontal size={14} />
          <NativeSelect
            aria-label="Filter by employee"
            value={assignee}
            onChange={(event) => filter("assignee", event.target.value)}
          >
            <option value="">Anyone</option>
            {teamMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Filter by priority"
            value={priority}
            onChange={(event) => filter("priority", event.target.value)}
          >
            <option value="">Any priority</option>
            {["High", "Medium", "Low"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Sort tasks"
            value={sort}
            onChange={(event) => filter("sort", event.target.value)}
          >
            <option value="due">Due date</option>
            <option value="title">Task title</option>
            <option value="priority">Priority</option>
          </NativeSelect>
          {overdue && (
            <span className="active-filter">
              Overdue{" "}
              <button
                aria-label="Clear overdue filter"
                onClick={() => filter("due", "")}
              >
                <X size={12} />
              </button>
            </span>
          )}
          {params.size > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setParams({})}>
              Clear filters
            </Button>
          )}
          <span className="filter-count">
            {filtered.length} {filtered.length === 1 ? "task" : "tasks"}
          </span>
        </div>
        <TaskTable
          tasks={filtered}
          onDelete={setPendingDelete}
          onStatusChange={changeStatus}
        />
      </Card>
      {pendingDelete && (
        <ConfirmDialog
          title="Delete task?"
          message={
            "“" + pendingDelete.title + "” will be removed from your workspace."
          }
          onConfirm={remove}
          onCancel={() => setPendingDelete(null)}
        />
      )}
      <p className="task-list-tip">
        Tip: change a status directly in the list, or open a task for its full
        details. <Link to="/projects">Browse projects</Link>
      </p>
    </>
  );
}
