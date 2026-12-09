import { useSearchParams } from "react-router-dom";
import Pagination from "../src/components/ui/Pagination";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import api from "../config/api";
import { useLiveQuery } from "../src/services/useLiveQuery";
import { useProfile } from "../src/services/useProfile";
import { Card } from "../src/components/ui/Card";
import { Button } from "../src/components/ui/Button";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../src/components/ui/Table";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";

const roles = ["Admin", "Manager", "Employee"];
const schema = z.object({
  fullName: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  email: z.string().trim().pipe(z.email("Enter a valid email.")),
  password: z.string().max(72).refine(value => !value || (value.length >= 8 && new TextEncoder().encode(value).length <= 72), "Use 8–72 bytes."),
  role: z.enum(roles),
});
export default function Users() {
  const profile = useProfile();
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({ page: params.get("page") || "1", limit: "10", search: params.get("q") || "" });
  for (const field of ["role", "active"]) if (params.get(field)) query.set(field, params.get(field));
  const encoded = query.toString();
  const loadUsers = useCallback(async signal => (await api.get("/users?" + encoded, { signal })).data, [encoded]);
  const { data: result, loading, error: loadError, refresh } = useLiveQuery(loadUsers);
  const data = result?.data || [];
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  }
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const { register, handleSubmit, reset, setError: fieldError, formState: { errors } } = useForm({
    resolver: zodResolver(schema), defaultValues: { fullName: "", email: "", password: "", role: "Employee" },
  });
  function edit(user) {
    setEditing(user);
    reset({ fullName: user.fullName, email: user.email, password: "", role: user.role });
  }
  function clear() {
    setEditing(null);
    reset({ fullName: "", email: "", password: "", role: "Employee" });
  }
  async function action(run, message) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await run();
      await refresh();
      setNotice(message);
    } catch (err) {
      setError(err.response?.data?.error || "Unable to save changes. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function save(values) {
    if (!editing && !values.password) return fieldError("password", { message: "Set an initial password." });
    await action(async () => {
      if (editing) {
        const { fullName, email, password } = values;
        await api.put("/users/" + editing._id, { fullName, email, role: values.role, ...(password ? { password } : {}) });
      } else await api.post("/users", values);
      clear();
    }, editing ? "User updated." : "User created.");
  }
  return <>
    <div className="page-heading"><div><p className="page-kicker">ADMINISTRATION</p><h1>Users</h1><p>Manage accounts, roles and access to the workspace.</p></div></div>
    {notice && <p role="status" className="success-message">{notice}</p>}
    {(error || loadError) && <p role="alert" className="error-message">{error || loadError.response?.data?.error || "Unable to load users."}</p>}
    <Card className="gap-0 p-6 form-card">
      <h2>{editing ? "Edit user" : "Add user"}</h2>
      <form noValidate onSubmit={handleSubmit(save)}>
        <fieldset disabled={busy} className="form-grid grid gap-5 md:grid-cols-2">
          <div className="form-field"><Label htmlFor="user-name">Full name</Label><Input id="user-name" {...register("fullName")} />{errors.fullName && <p className="field-error">{errors.fullName.message}</p>}</div>
          <div className="form-field"><Label htmlFor="user-email">Email</Label><Input type="email" id="user-email" {...register("email")} />{errors.email && <p className="field-error">{errors.email.message}</p>}</div>
          <div className="form-field"><Label htmlFor="user-password">{editing ? "New password (optional)" : "Initial password"}</Label><Input type="password" autoComplete="new-password" id="user-password" {...register("password")} />{errors.password && <p className="field-error">{errors.password.message}</p>}</div>
          <div className="form-field"><Label htmlFor="user-role">Role</Label><NativeSelect id="user-role" {...register("role")}>{(editing?._id === profile._id ? [editing.role] : roles).map(role => <option key={role}>{role}</option>)}</NativeSelect></div>
        </fieldset>
        <div className="form-actions">{editing && <Button type="button" variant="outline" onClick={clear} disabled={busy}>Cancel</Button>}<Button type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save user" : "Create user"}</Button></div>
      </form>
    </Card>
    <div className="task-filters">
      <Input aria-label="Search users" placeholder="Search users…" value={params.get("q") || ""} onChange={event => filter("q", event.target.value)} />
      <NativeSelect aria-label="Filter users by role" value={params.get("role") || ""} onChange={event => filter("role", event.target.value)}><option value="">All roles</option>{roles.map(role => <option key={role}>{role}</option>)}</NativeSelect>
      <NativeSelect aria-label="Filter account status" value={params.get("active") || ""} onChange={event => filter("active", event.target.value)}><option value="">Any account status</option><option value="true">Active</option><option value="false">Inactive</option></NativeSelect>
    </div>
    <Card className="gap-0 py-0">
      <div className="section-heading"><h2>Accounts</h2><span>{result?.total || 0} users</span></div>
      {loading ? <p role="status" className="empty-state">Loading users…</p> : <Table>
        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
        <TableBody>{data?.map(user => <TableRow key={user._id}>
          <TableCell>{user.fullName}</TableCell><TableCell>{user.email}</TableCell><TableCell>{user.role}</TableCell><TableCell>{user.isActive === false ? "Inactive" : "Active"}</TableCell>
          <TableCell><div className="row-actions">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => edit(user)}>Edit</Button>
            {user._id !== profile._id && <>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => action(() => api.put("/users/" + user._id + "/status", { isActive: user.isActive === false }), user.isActive === false ? "Account activated." : "Account deactivated.")}>{user.isActive === false ? "Activate" : "Deactivate"}</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPendingDelete(user)}>Delete</Button>
            </>}
          </div></TableCell>
        </TableRow>)}</TableBody>
      </Table>}
    </Card>
    <Pagination page={result?.page || 1} pages={result?.pages} total={result?.total} onPage={value => filter("page", String(value))} />
    {pendingDelete && <ConfirmDialog title="Delete user?" message={"Remove " + pendingDelete.fullName + " from the workspace?"} onCancel={() => setPendingDelete(null)} onConfirm={() => {
      const user = pendingDelete;
      setPendingDelete(null);
      return action(() => api.delete("/users/" + user._id), "User deleted.");
    }} />}
  </>;
}
