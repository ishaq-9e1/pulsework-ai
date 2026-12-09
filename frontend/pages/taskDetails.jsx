import TaskComments from "../src/components/TaskComments";
import TaskSummarizer from "../src/components/TaskSummarizer";
import { useProfile } from "../src/services/useProfile";
import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  employeeName,
} from "../src/services/taskService";
import { Card } from "../src/components/ui/Card";
import { Button } from "../src/components/ui/Button";
import { StatusBadge } from "../src/components/TaskTable";
import NotFound from "./notFound";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";
export default function TaskDetails() {
  const { id } = useParams();
  return <TaskDetail key={id} id={id} />;
}
function TaskDetail({ id }) {
  const { tasks, loading, loadError, saveTask, deleteTask } = useWorkspaceTasks();
  const task = tasks.find(item => item.id === id);
  const profile = useProfile();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  if (!task && loading) return <p role="status">Loading task...</p>;
  if (!task && loadError) return <p role="alert">{loadError}</p>;
  if (!task) return <NotFound />;
  async function remove() {
    try {
      await deleteTask(id);
      navigate("/tasks");
    } catch {
      setError("Could not delete this task. Please try again.");
      setConfirming(false);
    }
  }
  async function updateStatus(event) {
    try {
      await saveTask(
          {
            ...task,
            status: event.target.value,
          },
          id,
      );
      setNotice("Status updated.");
      setError("");
    } catch {
      setError("Could not update the status. Please try again.");
    }
  }
  const dueDate = new Date(task.dueDate + "T12:00:00").toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  );

  return (
    <>
      <Link className="back-link" to="/tasks">
        Back to tasks
      </Link>
      {(notice || location.state?.message) && (
        <p role="status" className="success-message">
          {notice || location.state.message}
        </p>
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <div className="page-heading">
        <div>
          <p className="page-kicker">{task.projectName || "TASK DETAILS"}</p>
          <h1>{task.title}</h1>
        </div>
        <div className="row-actions">
          {profile.role !== "Employee" && <Button variant="outline" asChild>
            <Link to={"/tasks/" + id + "/edit"}>
              <Pencil size={14} />
              Edit task
            </Link>
          </Button>}
          {profile.role === "Admin" && <Button variant="destructive" onClick={() => setConfirming(true)}>
            <Trash2 size={14} />
            Delete
          </Button>}
        </div>
      </div>
      <div className="detail-layout">
        <Card className="gap-0 p-6 detail-card">
          <h2>Description</h2>
          <TaskSummarizer description={task.description} />
          <p className="task-description">{task.description}</p>
          <p className="detail-note">
            {task.updatedAt
              ? "Last updated " + new Date(task.updatedAt).toLocaleString()
              : "Open Edit task to change the description, assignment or due date."}
          </p>
        </Card>
        <Card className="gap-0 p-6 task-summary">
          <dl className="detail-grid">
            <div>
              <dt>
                <label htmlFor="task-status">Status</label>
              </dt>
              <dd>
                <NativeSelect
                  id="task-status"
                  className={
                    "status-select status-" +
                    task.status.toLowerCase().replaceAll(" ", "-")
                  }
                  value={task.status}
                  onChange={updateStatus}
                >
                  {["Pending", "In Progress", "In Review", "Completed"].map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </NativeSelect>
              </dd>
            </div>
            <div>
              <dt>Assigned employee</dt>
              <dd>{task.assigneeName || employeeName(task.assignedTo)}</dd>
            </div>
            <div>
              <dt>Due date</dt>
              <dd>{dueDate}</dd>
            </div>
            <div>
              <dt>Priority</dt>
              <dd>
                <StatusBadge value={task.priority} />
              </dd>
            </div>
            <div>
              <dt>Project</dt>
              <dd>
                <Link to={task.project ? "/tasks?project=" + task.project : "/tasks"}>
                  {task.projectName}
                </Link>
              </dd>
            </div>
          </dl>
        </Card>
      </div>
      <TaskComments taskId={id} />
      {confirming && (
        <ConfirmDialog
          title="Delete task?"
          message={"“" + task.title + "” will be removed from your workspace."}
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
