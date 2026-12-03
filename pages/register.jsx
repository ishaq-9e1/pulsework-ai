import api from "../config/api";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "../src/services/profileService";
import AuthLayout from "../src/components/AuthLayout";
import { Input } from "../src/components/ui/Input";
import { Label } from "../src/components/ui/Label";
import { Button } from "../src/components/ui/Button";
const schema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().pipe(z.email("Enter a valid email.")),
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords must match.",
  });
export default function Register() {
  const navigate = useNavigate();
  const [showPasswords, setShowPasswords] = useState(false);
  const [saveError, setSaveError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
  });
  async function onSubmit(data) {
    setSaveError("");
    try {
      await api.post("/auth/register", { fullName: data.fullName, email: data.email, password: data.password });
      await signIn(data.email.trim(), data.password);
      navigate("/dashboard");
    } catch (error) {
      setSaveError(error.response?.data?.error || "Could not reach the account service.");
    }
  }
  const fields = [
    ["fullName", "FULL NAME", "text", "Your full name", "name"],
    ["email", "WORK EMAIL", "email", "you@company.com", "email"],
    [
      "password",
      "PASSWORD",
      showPasswords ? "text" : "password",
      "At least 8 characters",
      "new-password",
    ],
    [
      "confirmPassword",
      "CONFIRM PASSWORD",
      showPasswords ? "text" : "password",
      "Repeat your password",
      "new-password",
    ],
  ];
  return (
    <AuthLayout registration>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <p className="auth-note">
          Preview access · Your profile stays in this tab.
        </p>
        {saveError && (
          <p className="field-error" role="alert">
            {saveError}
          </p>
        )}
        {fields.map(([name, label, type, placeholder, autoComplete]) => (
          <div className="input-group" key={name}>
            <Label htmlFor={name}>{label}</Label>
            <Input
              className="h-11"
              id={name}
              type={type}
              autoComplete={autoComplete}
              placeholder={placeholder}
              {...register(name)}
              aria-invalid={!!errors[name]}
              aria-describedby={errors[name] ? name + "-error" : undefined}
            />
            {errors[name] && (
              <p className="field-error" id={name + "-error"}>
                {errors[name].message}
              </p>
            )}
          </div>
        ))}
        <label className="remember">
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(event) => setShowPasswords(event.target.checked)}
          />
          <span>Show passwords</span>
        </label>
        <Button disabled={isSubmitting} type="submit" className="sign-in-btn h-11 w-full">
          Create account
        </Button>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
