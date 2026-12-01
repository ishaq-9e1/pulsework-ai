import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { getProfile, saveProfile } from "../src/services/profileService";
import AuthLayout from "../src/components/AuthLayout";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";
export default function Login() {
  const navigate = useNavigate();
  const [help, setHelp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [saveError, setSaveError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();
  function onSubmit(data) {
    try {
      const previous = getProfile();
      saveProfile({
        email: data.email.trim(),
        fullName: previous.email === data.email.trim() ? previous.fullName : "",
      });
      navigate("/dashboard");
    } catch {
      setSaveError(
        "Could not open the workspace. Check that browser storage is available.",
      );
    }
  }
  return (
    <AuthLayout>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <p className="auth-note">
          Workspace preview · Your session stays on this device.
        </p>
        {saveError && (
          <p className="field-error" role="alert">
            {saveError}
          </p>
        )}
        <div className="input-group">
          <Label htmlFor="email">WORK EMAIL</Label>
          <Input
            className="h-11"
            type="email"
            id="email"
            autoComplete="email"
            placeholder="Enter your email"
            {...register("email", {
              required: "Email is required.",
              validate: (value) =>
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ||
                "Enter a valid email.",
            })}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p className="field-error" id="email-error">
              {errors.email.message}
            </p>
          )}
        </div>
        <div className="input-group">
          <div className="password-heading">
            <Label htmlFor="password">PASSWORD</Label>
            <button
              type="button"
              className="forgot-link"
              onClick={() => setHelp(!help)}
            >
              Forgot password?
            </button>
          </div>
          <div className="password-input">
            <Input
              className="h-11"
              type={showPassword ? "text" : "password"}
              id="password"
              autoComplete="current-password"
              placeholder="At least 8 characters"
              {...register("password", {
                required: "Password is required.",
                minLength: {
                  value: 8,
                  message: "Use at least 8 characters.",
                },
              })}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
            />
            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p className="field-error" id="password-error">
              {errors.password.message}
            </p>
          )}
        </div>
        {help && (
          <p role="status" className="auth-note">
            Password recovery is not available in this preview. Use any email
            and a password with at least 8 characters to explore the workspace.
          </p>
        )}
        <Button type="submit" className="sign-in-btn h-11 w-full">
          Sign in
        </Button>
        <p className="auth-switch">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
