import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import api from "../config/api";
import { useProfile } from "../src/services/useProfile";
import { useLiveQuery } from "../src/services/useLiveQuery";
import MemberPicker from "../src/components/MemberPicker";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Textarea } from "../src/components/ui/Textarea";
import { Label } from "../src/components/ui/Label";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { Button } from "../src/components/ui/Button";
import Pagination from "../src/components/ui/Pagination";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a team name.").max(100),
  description: z.string().trim().max(2000),
  leader: z.string().min(1, "Choose a team leader."),
  members: z.array(z.string()),
});
async function loadPeople(signal) { return (await api.get("/users/assignees", { signal })).data; }
export default function Team() {
  const profile = useProfile(), admin = profile.role === "Admin";
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null), [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const encoded = new URLSearchParams({ page: params.get("page") || "1", limit: "10", search: params.get("q") || "" }).toString();
  const load = useCallback(async signal => (await api.get("/teams?" + encoded, { signal })).data, [encoded]);
  const records = useLiveQuery(load), people = useLiveQuery(loadPeople);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema), defaultValues: { name: "", description: "", leader: "", members: [] },
  });
  function filter(key, value) {
    const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page"); setParams(next, { replace: true });
  }
  function clear() { setEditing(null); reset({ name: "", description: "", leader: "", members: [] }); }
  function edit(team) {
    setEditing(team);
    reset({ name: team.name, description: team.description, leader: team.leader?._id || "", members: team.members.map(member => member._id) });
  }
  async function save(values) {
    setBusy(true); setError(""); setNotice("");
    try {
      if (editing) await api.put("/teams/" + editing._id, values); else await api.post("/teams", values);
      clear(); await records.refresh(); setNotice("Team saved.");
    } catch (err) { setError(err.response?.data?.error || "Unable to save team."); }
    finally { setBusy(false); }
  }
  async function remove() {
    const team = pendingDelete; setPendingDelete(null); setBusy(true); setError("");
    try { await api.delete("/teams/" + team._id); if (editing?._id === team._id) clear(); await records.refresh(); setNotice("Team deleted."); }
    catch (err) { setError(err.response?.data?.error || "Unable to delete team."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="page-heading"><div><p className="page-kicker">WORKSPACE</p><h1>Teams</h1><p>Team leaders, members and responsibilities.</p></div></div>
    {notice && <p role="status" className="success-message">{notice}</p>}
    {(error || records.error || people.error) && <p role="alert" className="error-message">{error || records.error?.response?.data?.error || "Unable to load team data."}</p>}
    {admin && <Card className="gap-3 p-6 form-card"><h2>{editing ? "Edit team" : "Create team"}</h2>
      <form noValidate onSubmit={handleSubmit(save)}><fieldset disabled={busy} className="grid gap-5">
        <div className="form-field"><Label htmlFor="team-name">Team name</Label><Input id="team-name" {...register("name")} />{errors.name && <p className="field-error">{errors.name.message}</p>}</div>
        <div className="form-field"><Label htmlFor="team-description">Description</Label><Textarea id="team-description" {...register("description")} />{errors.description && <p className="field-error">{errors.description.message}</p>}</div>
        <div className="form-field"><Label htmlFor="team-leader">Team leader</Label><NativeSelect id="team-leader" {...register("leader")}><option value="">Choose a Manager</option>{people.data?.filter(user => user.role === "Manager").map(user => <option key={user._id} value={user._id}>{user.fullName}</option>)}</NativeSelect>{errors.leader && <p className="field-error">{errors.leader.message}</p>}</div>
        <MemberPicker name="members" label="Employees" options={people.data?.filter(user => user.role === "Employee") || []} register={register} error={errors.members} />
        <div className="form-actions">{editing && <Button type="button" variant="outline" onClick={clear}>Cancel</Button>}<Button type="submit">{busy ? "Saving…" : editing ? "Save team" : "Create team"}</Button></div>
      </fieldset></form>
    </Card>}
    <div className="task-filters"><Input aria-label="Search teams" placeholder="Search teams…" value={params.get("q") || ""} onChange={event => filter("q", event.target.value)} /></div>
    {records.loading && <p role="status">Loading teams…</p>}
    <div className="module-cards">{records.data?.data.map(team => <Card className="gap-3 p-6" key={team._id}>
      <h2>{team.name}</h2><p>{team.description}</p><p>Leader · {team.leader?.fullName || "Unavailable"}</p>
      <h3>Members</h3>{team.members.length ? <ul>{team.members.map(member => <li key={member._id}>{member.fullName} · {member.email}</li>)}</ul> : <p>No employees assigned.</p>}
      {admin && <div className="row-actions"><Button variant="outline" disabled={busy} onClick={() => edit(team)}>Edit team</Button><Button variant="ghost" disabled={busy} onClick={() => setPendingDelete(team)}>Delete team</Button></div>}
    </Card>)}</div>
    {records.data && !records.data.total && <p className="empty-state">No teams found.</p>}
    <Pagination page={records.data?.page || 1} pages={records.data?.pages} total={records.data?.total} onPage={value => filter("page", String(value))} />
    {pendingDelete && <ConfirmDialog title="Delete team?" message={"Remove " + pendingDelete.name + "?"} onConfirm={remove} onCancel={() => setPendingDelete(null)} />}
  </>;
}
