import { useProfile } from "../services/useProfile";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/Table";
import { NativeSelect } from "./ui/NativeSelect";
import { Link } from "react-router-dom";
import {
  employeeName,
  formatDueDate,
  isOverdue,
} from "../services/taskService";
import { initials } from "../services/profileService";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
export function StatusBadge({ value }) {
  return (
    <Badge
      variant="outline"
      className={
        "badge " +
        ({
          Pending: "border-amber-200 bg-amber-50 text-amber-800",
          Medium: "border-amber-200 bg-amber-50 text-amber-800",
          "In Progress": "border-violet-200 bg-violet-50 text-violet-800",
          Completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
          Low: "border-emerald-200 bg-emerald-50 text-emerald-800",
          High: "border-red-200 bg-red-50 text-red-800",
        }[value] || "")
      }
    >
      <span className="badge-dot" />
      {value}
    </Badge>
  );
}
export default function TaskTable({
  tasks,
  onDelete,
  onStatusChange,
  compact = false,
}) {
  const profile = useProfile();
  if (!tasks.length)
    return (
      <div className="empty-state">
        <span className="empty-icon">✓</span>
        <h3>No tasks here yet</h3>
        <p>{profile.role === "Employee" ? "Your assigned tasks will appear here." : "Create a task, or adjust your filters to see more."}</p>
        {profile.role !== "Employee" && <Button asChild>
          <Link to="/tasks/new">Create a task</Link>
        </Button>}
      </div>
    );
  return (
    <div className="table-scroll">
      <Table className={"data-table" + (compact ? " compact-table" : "")}>
        <TableHeader>
          <TableRow>
            <TableHead>Task</TableHead>
            {!compact && <TableHead>Assignee</TableHead>}
            <TableHead>Due date</TableHead>
            <TableHead>Status</TableHead>
            {!compact && (
              <>
                <TableHead>Priority</TableHead>
                <TableHead>Actions</TableHead>
              </>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => (
            <TableRow key={task.id}>
              <TableCell
                className={
                  compact
                    ? "whitespace-normal px-3 py-4 first:pl-5 sm:px-6"
                    : ""
                }
              >
                <Link className="task-link" to={"/tasks/" + task.id}>
                  {task.title}
                </Link>
                {compact && (
                  <span className="task-meta">
                    {(task.assigneeName || employeeName(task.assignedTo))}
                  </span>
                )}
              </TableCell>
              {!compact && (
                <TableCell
                  className={
                    compact
                      ? "whitespace-normal px-3 py-4 first:pl-5 sm:px-6"
                      : ""
                  }
                >
                  <span className="assignee-cell">
                    <span className="avatar">
                      {initials((task.assigneeName || employeeName(task.assignedTo)))}
                    </span>
                    {(task.assigneeName || employeeName(task.assignedTo))}
                  </span>
                </TableCell>
              )}
              <TableCell
                className={
                  compact
                    ? "whitespace-normal px-3 py-4 first:pl-5 sm:px-6"
                    : ""
                }
              >
                <span className={isOverdue(task) ? "overdue-date" : ""}>
                  {formatDueDate(task.dueDate)}
                </span>
                {isOverdue(task) && (
                  <span className="task-meta overdue-date">Overdue</span>
                )}
              </TableCell>
              <TableCell
                className={
                  compact
                    ? "whitespace-normal px-3 py-4 first:pl-5 sm:px-6"
                    : ""
                }
              >
                {onStatusChange ? (
                  <NativeSelect
                    className={
                      "status-select status-" +
                      task.status.toLowerCase().replaceAll(" ", "-")
                    }
                    value={task.status}
                    aria-label={"Status for " + task.title}
                    onChange={(event) =>
                      onStatusChange(task, event.target.value)
                    }
                  >
                    {["Pending", "In Progress", "In Review", "Completed"].map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </NativeSelect>
                ) : (
                  <StatusBadge value={task.status} />
                )}
              </TableCell>
              {!compact && (
                <>
                  <TableCell
                    className={
                      compact
                        ? "whitespace-normal px-3 py-4 first:pl-5 sm:px-6"
                        : ""
                    }
                  >
                    <StatusBadge value={task.priority} />
                  </TableCell>
                  <TableCell
                    className={
                      compact
                        ? "whitespace-normal px-3 py-4 first:pl-5 sm:px-6"
                        : ""
                    }
                  >
                    <div className="row-actions">
                      {profile.role !== "Employee" && <Link
                        to={"/tasks/" + task.id + "/edit"}
                        aria-label={"Edit " + task.title}
                      >
                        Edit
                      </Link>}
                      {onDelete && profile.role === "Admin" && (
                        <button
                          className="text-danger text-destructive"
                          type="button"
                          aria-label={"Delete " + task.title}
                          onClick={() => onDelete(task)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </TableCell>
                </>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
