import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Clock3 } from "lucide-react";
import { Card } from "./ui/Card";
import { Badge } from "./ui/Badge";
import "../../pages/login.css";

export default function AuthLayout({ children, registration = false }) {
  return (
    <div
      id="main-content"
      className="login-page relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 sm:px-8"
    >
      <div className="mountain mountain-one" aria-hidden="true" />
      <div className="mountain mountain-two" aria-hidden="true" />
      <div className="mountain mountain-three" aria-hidden="true" />
      <Card className="relative grid w-full max-w-[1000px] gap-0 overflow-hidden border-white/20 bg-slate-950/80 py-0 text-white shadow-2xl backdrop-blur-2xl md:grid-cols-[1fr_0.95fr]">
        <div className="flex flex-col px-6 py-8 sm:px-10 sm:py-10">
          <Link
            className="flex items-center gap-3 text-lg font-semibold tracking-tight no-underline"
            to="/"
          >
            <span className="brand-mark">P</span>
            <span>
              PulseWorks <span className="text-violet-300">AI</span>
            </span>
          </Link>
          <div className="mt-10 mb-7">
            <h1 className="text-3xl font-semibold tracking-tight">
              {registration ? "Create your account." : "Welcome back."}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              {registration
                ? "A few details, and you’re ready to get started."
                : "Sign in to continue to your workspace."}
            </p>
          </div>
          <div className="auth-form">{children}</div>
          <p className="mt-9 text-xs leading-6 text-slate-500">
            © {new Date().getFullYear()} PulseWorks AI
          </p>
        </div>
        <aside className="relative hidden flex-col justify-between overflow-hidden border-l border-white/10 bg-white/[0.025] p-10 md:flex">
          <div className="visual-grid" aria-hidden="true" />
          <div className="relative">
            <Badge
              variant="outline"
              className="border-violet-300/20 bg-violet-300/5 text-violet-200"
            >
              A little more clarity.
            </Badge>
            <h2 className="mt-7 text-4xl leading-tight font-medium tracking-tight">
              Less scattered.
              <br />
              More together.
            </h2>
            <p className="mt-4 max-w-xs text-sm leading-7 text-slate-400">
              Your tasks, your teammates, and the next step—all in one
              workspace.
            </p>
          </div>
          <div
            className="relative my-12 space-y-3 rounded-xl border border-white/10 bg-slate-900/90 p-5 shadow-xl"
            aria-hidden="true"
          >
            <p className="mb-5 text-xs font-medium tracking-widest text-slate-400">
              A CLEARER WORKDAY
            </p>
            {[
              [CheckCircle2, "Know what’s finished", "text-emerald-300"],
              [Clock3, "See what’s moving", "text-violet-300"],
              [Circle, "Plan what’s next", "text-slate-400"],
            ].map(([Icon, text, color]) => (
              <div
                key={text}
                className="flex items-center gap-3 rounded-md bg-white/[0.035] px-3 py-3 text-sm text-slate-200"
              >
                <Icon className={"size-4 " + color} />
                {text}
              </div>
            ))}
          </div>
          <p className="relative text-xs leading-6 text-slate-500">
            Built around the work. Designed for the people doing it.
          </p>
        </aside>
      </Card>
    </div>
  );
}
