import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import api from "../config/api";
import { useProfile } from "../src/services/useProfile";
import { useLiveQuery } from "../src/services/useLiveQuery";
import MemberPicker from "../src/components/MemberPicker";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Textarea } from "../src/components/ui/Textarea";
import { Button } from "../src/components/ui/Button";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { Progress } from "../src/components/ui/Progress";
import Pagination from "../src/components/ui/Pagination";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";

const statuses = ["Planning", "Active", "On Hold", "Completed"];
const schema = z.object({
  name: z.string().trim().min(2, "Enter a project name.").max(120),
  description: z.string().trim().min(1, "Enter a description.").max(2000),
  startDate: z.string().min(1, "Choose a start date."), endDate: z.string().min(1, "Choose an end date."),
  manager: z.string().min(1, "Choose a project Manager."),
  teams: z.array(z.string()).min(1, "Choose at least one team."),
  status: z.enum(statuses),
}).refine(value => value.endDate >= value.startDate, { path: ["endDate"], message: "End date must follow the start date." });
async function loadOptions(signal) {
  const [teams, users] = await Promise.all([api.get("/teams", { signal }), api.get("/users/assignees", { signal })]);
  return { teams: teams.data, users: users.data };
}
export default function Projects() {
  const profile = useProfile(), canManage = ["Admin", "Manager"].includes(profile.role);
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null), [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const encoded = new URLSearchParams({ page: params.get("page") || "1", limit: "10", search: params.get("q") || "", ...(params.get("status") ? { status: params.get("status") } : {}) }).toString();
  const load = useCallback(async signal => (await api.get("/projects?" + encoded, { signal })).data, [encoded]);
  const records = useLiveQuery(load), options = useLiveQuery(loadOptions);
  const defaults = { name: "", description: "", startDate: "", endDate: "", manager: profile.role === "Manager" ? profile._id : "", teams: [], status: "Planning" };
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  function filter(key, value) {
    const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page"); setParams(next, { replace: true });
  }
  function clear() { setEditing(null); reset(defaults); }
  function edit(project) {
    setEditing(project); reset({ name: project.name, description: project.description,
      startDate: project.startDate.slice(0, 10), endDate: project.endDate.slice(0, 10),
      manager: project.manager?._id || "", teams: project.teams.map(team => team._id), status: project.status });
  }
  async function save(values) {
    setBusy(true); setError(""); setNotice("");
    try {
      if (editing) await api.put("/projects/" + editing._id, values); else await api.post("/projects", values);
      clear(); await records.refresh(); setNotice("Project saved.");
    } catch (err) { setError(err.response?.data?.error || "Unable to save project."); }
    finally { setBusy(false); }
  }
  async function remove() {
    const project = pendingDelete; setPendingDelete(null); setBusy(true); setError("");
    try { await api.delete("/projects/" + project._id); if (editing?._id === project._id) clear(); await records.refresh(); setNotice("Project deleted."); }
    catch (err) { setError(err.response?.data?.error || "Unable to delete project."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="page-heading"><div><p className="page-kicker">WORKSPACE</p><h1>Projects</h1><p>Teams, deadlines and progress in one place.</p></div></div>
    {notice && <p role="status" className="success-message">{notice}</p>}
    {(error || records.error || options.error) && <p role="alert" className="error-message">{error || records.error?.response?.data?.error || "Unable to load project data."}</p>}
    {canManage && <Card className="gap-3 p-6 form-card"><h2>{editing ? "Edit project" : "Create project"}</h2>
      <form noValidate onSubmit={handleSubmit(save)}><fieldset disabled={busy} className="grid gap-5">
        <div className="form-field"><Label htmlFor="project-name">Project name</Label><Input id="project-name" {...register("name")} />{errors.name && <p className="field-error">{errors.name.message}</p>}</div>
        <div className="form-field"><Label htmlFor="project-description">Description</Label><Textarea id="project-description" {...register("description")} />{errors.description && <p className="field-error">{errors.description.message}</p>}</div>
        <div className="form-grid grid gap-5 md:grid-cols-2">{["startDate", "endDate"].map(field => <div className="form-field" key={field}><Label htmlFor={field}>{field === "startDate" ? "Start date" : "End date"}</Label><Input id={field} type="date" {...register(field)} />{errors[field] && <p className="field-error">{errors[field].message}</p>}</div>)}</div>
        <div className="form-field"><Label htmlFor="project-manager">Project Manager</Label><NativeSelect id="project-manager" {...register("manager")}>
          {profile.role === "Admin" && <option value="">Choose a Manager</option>}
          {options.data?.users.filter(user => user.role === "Manager").map(user => <option key={user._id} value={user._id}>{user.fullName}</option>)}
        </NativeSelect>{errors.manager && <p className="field-error">{errors.manager.message}</p>}</div>
        <MemberPicker name="teams" label="Assigned teams" options={options.data?.teams || []} register={register} error={errors.teams} />
        <div className="form-field"><Label htmlFor="project-status">Project status</Label><NativeSelect id="project-status" {...register("status")}>{statuses.map(status => <option key={status}>{status}</option>)}</NativeSelect></div>
        <div className="form-actions">{editing && <Button type="button" variant="outline" onClick={clear}>Cancel</Button>}<Button type="submit">{busy ? "Saving…" : editing ? "Save project" : "Create project"}</Button></div>
      </fieldset></form>
    </Card>}
    <div className="task-filters"><Input aria-label="Search projects" placeholder="Search projects…" value={params.get("q") || ""} onChange={event => filter("q", event.target.value)} /><NativeSelect aria-label="Filter project status" value={params.get("status") || ""} onChange={event => filter("status", event.target.value)}><option value="">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}</NativeSelect></div>
    {records.loading && <p role="status">Loading projects…</p>}
    <div className="module-cards">{records.data?.data.map(project => <Card className="gap-3 p-6 project-card" key={project._id}>
      <h2>{project.name}</h2><p>{project.description}</p><p>{project.status} · {project.startDate.slice(0, 10)} – {project.endDate.slice(0, 10)}</p>
      <p>Manager · {project.manager?.fullName || "Unavailable"}</p><p>Teams · {project.teams.map(team => team.name).join(", ")}</p>
      <p>{project.completedTasks}/{project.totalTasks} tasks completed · {project.progress}%</p><Progress value={project.progress} aria-label={project.name + " completion"} />
      <div className="row-actions"><Link to={"/tasks?project=" + project._id}>View tasks</Link>{canManage && <><Link to={"/tasks/new?project=" + project._id}>Add task</Link><Button variant="outline" disabled={busy} onClick={() => edit(project)}>Edit project</Button><Button variant="ghost" disabled={busy} onClick={() => setPendingDelete(project)}>Delete project</Button></>}</div>
    </Card>)}</div>
    {records.data && !records.data.total && <p className="empty-state">No projects found.</p>}
    <Pagination page={records.data?.page || 1} pages={records.data?.pages} total={records.data?.total} onPage={value => filter("page", String(value))} />
    {pendingDelete && <ConfirmDialog title="Delete project?" message={"Remove " + pendingDelete.name + "?"} onConfirm={remove} onCancel={() => setPendingDelete(null)} />}
  </>;
}
