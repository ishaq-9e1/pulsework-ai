import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { resetTasks } from "../src/services/taskService";
import {
  getProfile,
  saveProfile,
  clearProfile,
} from "../src/services/profileService";
import { Card } from "../src/components/ui/Card";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";
import ConfirmDialog from "../src/components/ui/ConfirmDialog";
export default function Settings() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: getProfile(),
  });
  function save(data) {
    try {
      saveProfile(data);
      setMessage("Profile updated.");
      setError("");
    } catch {
      setError(
        "Could not save your profile. Check that browser storage is available.",
      );
    }
  }
  function reset() {
    try {
      resetTasks();
      setMessage("Sample tasks restored.");
      setError("");
    } catch {
      setError("Could not restore the sample tasks.");
    }
    setConfirming(false);
  }
  function signOut() {
    clearProfile();
    navigate("/login");
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-kicker">WORKSPACE</p>
          <h1>Settings</h1>
          <p>Update your profile and manage data on this device.</p>
        </div>
      </div>
      {message && (
        <p className="success-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <Card className="gap-0 p-6 detail-card settings-profile">
        <h2>Your profile</h2>
        <p>Used for your name and initials in this workspace.</p>
        <form noValidate onSubmit={handleSubmit(save)}>
          <div className="form-grid grid gap-5 md:grid-cols-2">
            <div className="form-field">
              <Label htmlFor="profileName">Full name</Label>
              <Input
                id="profileName"
                autoComplete="name"
                {...register("fullName", {
                  required: "Enter your name.",
                  validate: (value) =>
                    value.trim().length >= 2 || "Use at least 2 characters.",
                })}
                aria-invalid={!!errors.fullName}
              />
              {errors.fullName && (
                <p className="field-error">{errors.fullName.message}</p>
              )}
            </div>
            <div className="form-field">
              <Label htmlFor="profileEmail">Email</Label>
              <Input
                type="email"
                id="profileEmail"
                autoComplete="email"
                {...register("email", {
                  required: "Enter your email.",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Enter a valid email.",
                  },
                })}
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="field-error">{errors.email.message}</p>
              )}
            </div>
          </div>
          <div className="form-actions">
            <Button type="submit">Save profile</Button>
          </div>
        </form>
      </Card>
      <Card className="gap-0 p-6 detail-card settings-profile">
        <h2>Workspace data</h2>
        <p>
          Tasks stay in this browser, and your preview profile stays in this
          tab. Employee records are managed separately through the backend API.
          Account authentication and task synchronization are not connected yet.
        </p>
        <div className="settings-row">
          <div>
            <h3>Restore sample tasks</h3>
            <p>Replace your task changes with the original sample data.</p>
          </div>
          <Button variant="outline" onClick={() => setConfirming(true)}>
            Reset demo tasks
          </Button>
        </div>
        <div className="settings-row">
          <div>
            <h3>Sign out</h3>
            <p>Clear your profile and return to the sign-in page.</p>
          </div>
          <Button variant="outline" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </Card>
      {confirming && (
        <ConfirmDialog
          title="Restore sample tasks?"
          message="Your task changes in this browser will be replaced with the original sample tasks."
          confirmLabel="Restore samples"
          onConfirm={reset}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
