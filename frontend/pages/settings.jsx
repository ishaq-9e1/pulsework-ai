import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import api from "../config/api";
import ProfileImage from "../src/components/ProfileImage";
import { useProfile } from "../src/services/useProfile";
import { saveProfile, signOut } from "../src/services/profileService";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";

export default function Settings() {
  const profile = useProfile();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: profile });
  async function save(values) {
    setBusy(true); setError(""); setMessage("");
    try {
      const { data } = await api.put("/users/" + profile._id, { fullName: values.fullName, email: values.email });
      saveProfile(data);
      setMessage("Profile updated.");
    } catch (err) { setError(err.response?.data?.error || "Could not save your profile."); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try { await signOut(); navigate("/login"); }
    catch { setError("Could not sign out. Please retry."); setBusy(false); }
  }
  return <>
    <div className="page-heading"><div><p className="page-kicker">WORKSPACE</p><h1>Settings</h1><p>Update your profile and manage your session.</p></div></div>
    {message && <p role="status" className="success-message">{message}</p>}
    {error && <p role="alert" className="error-message">{error}</p>}
    <ProfileImage />
    <Card className="gap-3 p-6 settings-profile"><h2>Your profile</h2>
      <p>Signed in as {profile.role}.</p>
      <form noValidate onSubmit={handleSubmit(save)}>
        <div className="form-grid grid gap-5 md:grid-cols-2">
          <div className="form-field"><Label htmlFor="profileName">Full name</Label><Input id="profileName" {...register("fullName", { required: "Enter your name.", minLength: { value: 2, message: "Use at least 2 characters." } })} />{errors.fullName && <p className="field-error">{errors.fullName.message}</p>}</div>
          <div className="form-field"><Label htmlFor="profileEmail">Email</Label><Input type="email" id="profileEmail" {...register("email", { required: "Enter your email.", pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email." } })} />{errors.email && <p className="field-error">{errors.email.message}</p>}</div>
        </div>
        <div className="form-actions"><Button type="submit" disabled={busy}>Save profile</Button></div>
      </form>
    </Card>
    <Card className="gap-3 p-6 settings-profile"><h2>Session</h2><p>Signing out ends your account's existing sessions.</p><Button variant="outline" disabled={busy} onClick={logout}>Sign out</Button></Card>
  </>;
}
