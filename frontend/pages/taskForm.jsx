import TaskSummarizer from "../src/components/TaskSummarizer";
import { useProfile } from "../src/services/useProfile";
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
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { taskSchema } from "../src/lib/taskSchema";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";
import NotFound from "./notFound";
export default function TaskForm() {
  const profile = useProfile();
  const { id } = useParams();
  const [params] = useSearchParams();
  const store = useWorkspaceTasks();
  if (profile.role === "Employee") return <p role="alert">You can update your assigned task status from My Tasks.</p>;
  if (store.loading) return <p role="status">Loading assignees...</p>;
  if (store.loadError) return <p role="alert">{store.loadError}</p>;
  return (
    <TaskEditor store={store} key={id || "new"} id={id} projectId={params.get("project")} />
  );
}
function TaskEditor({ id, projectId, store }) {
  const profile = useProfile();
  const existing = store.tasks.find(task => task.id === id);
  const navigate = useNavigate();
  const [saveError, setSaveError] = useState("");
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: existing || {
      manager: "",
      title: "",
      description: "",
      assignedTo: "",
      priority: "Medium",
      dueDate: "",
      status: "Pending",
      project: store.projects.some(item => item.id === projectId) ? projectId : "",
      projectId: "workspace",
    },
  });
  const description = useWatch({ control, name: "description" });
  const selectedProject = useWatch({ control, name: "project" });
  const project = store.projects.find(item => item.id === selectedProject);
  const projectUsers = project ? new Set([project.manager?._id, ...project.teams.flatMap(team => team.members)].map(String)) : null;
  const assignees = store.users.filter(user => !projectUsers || projectUsers.has(user.id));
  if (id && !existing) return <NotFound />;
  async function onSubmit(data) {
    try {

      const task = await store.saveTask(data, id);
      navigate("/tasks/" + task.id, {
        state: {
          message: id
            ? "Task updated successfully."
            : "Task created successfully.",
        },
      });
    } catch (error) {
      setSaveError(error.response?.data?.error || "Unable to save this task. Please retry.");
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
            <TaskSummarizer description={description} />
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
                {assignees.map((member) => (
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
                {["Pending", "In Progress", "In Review", "Completed"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </NativeSelect>
              {error("status")}
            </div>
          </div>
          {profile.role === "Admin" && !selectedProject && <div className="form-field">
            <Label htmlFor="manager">Task Manager</Label>
            <NativeSelect id="manager" {...register("manager")}>
              <option value="">Unassigned</option>
              {store.users.filter(user => user.role === "Manager").map(user =>
                <option key={user.id} value={user.id}>{user.name}</option>)}
            </NativeSelect>
          </div>}
          <div className="form-field">
            <Label htmlFor="project">Project</Label>
            <NativeSelect
              id="project"
              {...register("project")}
              {...accessibility("project")}
            >
              <option value="">No project</option>
              {store.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </NativeSelect>
            {error("project")}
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
