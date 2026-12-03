import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import { Textarea } from "../src/components/ui/Textarea";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { taskSchema } from "../src/lib/taskSchema";
import {
  projects,
} from "../src/services/taskService";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";
import NotFound from "./notFound";
export default function TaskForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const store = useWorkspaceTasks();
  if (store.loading) return <p role="status">Loading assignees...</p>;
  if (store.loadError) return <p role="alert">{store.loadError}</p>;
  return (
    <TaskEditor store={store} key={id || "new"} id={id} projectId={params.get("project")} />
  );
}
function TaskEditor({ id, projectId, store }) {
  const existing = store.tasks.find(task => task.id === id);
  const navigate = useNavigate();
  const [saveError, setSaveError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: existing || {
      title: "",
      description: "",
      assignedTo: "",
      priority: "Medium",
      dueDate: "",
      status: "Pending",
      projectId: projects.some((item) => item.id === projectId)
        ? projectId
        : "workspace",
    },
  });
  if (id && !existing) return <NotFound />;
  async function onSubmit(data) {
    try {
      console.log("Submitted task:", data);
      const task = await store.saveTask(data, id);
      navigate("/tasks/" + task.id, {
        state: {
          message: id
            ? "Task updated successfully."
            : "Task created successfully.",
        },
      });
    } catch {
      setSaveError(
        "Unable to save this task. Check the backend connection and assigned user.",
      );
    }
  }
  const error = (field) =>
    errors[field] && (
      <p id={field + "-error"} className="field-error" role="alert">
        {errors[field].message}
      </p>
    );
  const accessibility = (field) => ({
    "aria-invalid": !!errors[field],
    "aria-describedby": errors[field] ? field + "-error" : undefined,
  });
  return (
    <>
      <Link className="back-link" to="/tasks">
        Back to tasks
      </Link>
      <div className="page-heading">
        <div>
          <p className="page-kicker">TASKS</p>
          <h1>{id ? "Edit task" : "Create New Task"}</h1>
          <p>
            {id
              ? "Update the details and save your changes."
              : "Add the details your teammate needs to get started."}
          </p>
        </div>
      </div>
      <Card className="gap-0 p-6 form-card">
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          {saveError && (
            <p role="alert" className="field-error">
              {saveError}
            </p>
          )}
          <div className="form-field">
            <Label htmlFor="title">Task Title *</Label>
            <Input
              id="title"
              placeholder="What needs to get done?"
              {...register("title")}
              {...accessibility("title")}
            />
            {error("title")}
          </div>
          <div className="form-field">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              rows={4}
              id="description"
              placeholder="Add context, goals or useful details..."
              {...register("description")}
              {...accessibility("description")}
            />
            {error("description")}
          </div>
          <div className="form-grid grid gap-5 md:grid-cols-2">
            <div className="form-field">
              <Label htmlFor="assignedTo">Assigned Employee *</Label>
              <NativeSelect
                id="assignedTo"
                {...register("assignedTo")}
                {...accessibility("assignedTo")}
              >
                <option value="">Select an employee</option>
                {store.users.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </NativeSelect>
              {error("assignedTo")}
              {!store.users.length && <p>Register a PulseWorks user to assign this task.</p>}
            </div>
            <div className="form-field">
              <Label htmlFor="priority">Priority *</Label>
              <NativeSelect
                id="priority"
                {...register("priority")}
                {...accessibility("priority")}
              >
                {["Low", "Medium", "High"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </NativeSelect>
              {error("priority")}
            </div>
            <div className="form-field">
              <Label htmlFor="dueDate">Due Date *</Label>
              <Input
                id="dueDate"
                type="date"
                {...register("dueDate")}
                {...accessibility("dueDate")}
              />
              {error("dueDate")}
            </div>
            <div className="form-field">
              <Label htmlFor="status">Task Status *</Label>
              <NativeSelect
                id="status"
                {...register("status")}
                {...accessibility("status")}
              >
                {["Pending", "In Progress", "Completed"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </NativeSelect>
              {error("status")}
            </div>
          </div>
          <div className="form-field">
            <Label htmlFor="projectId">Project</Label>
            <NativeSelect
              id="projectId"
              {...register("projectId")}
              {...accessibility("projectId")}
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </NativeSelect>
            {error("projectId")}
          </div>
          <div className="form-actions">
            <Button variant="outline" asChild>
              <Link to={id ? "/tasks/" + id : "/tasks"}>Cancel</Link>
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {id ? "Save changes" : "Create Task"}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
