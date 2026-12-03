import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import { Link } from "react-router-dom";
import {
  CheckSquare,
  Users,
  FolderKanban,
  CheckCircle2,
  CalendarDays,
  LayoutGrid,
} from "lucide-react";
import { Button } from "../src/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "../src/components/ui/Card";
import { Badge } from "../src/components/ui/Badge";
import { Separator } from "../src/components/ui/Separator";
import SystemBanner from "../src/components/SystemBanner";
import {
  employeeName,
  formatDueDate,
} from "../src/services/taskService";
import { StatusBadge } from "../src/components/TaskTable";
export default function Landing() {
  const { tasks } = useWorkspaceTasks();
  const open = tasks.filter((task) => task.status !== "Completed");
  const inProgress = tasks.filter(
    (task) => task.status === "In Progress",
  ).length;
  const completed = tasks.filter((task) => task.status === "Completed").length;
  return (
    <div className="min-h-screen bg-background">
      <SystemBanner />
      <nav
        className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-6 sm:px-8"
        aria-label="Main navigation"
      >
        <Link
          to="/"
          className="flex items-center gap-2.5 text-base font-semibold tracking-tight no-underline"
        >
          <span className="grid size-9 place-items-center rounded-lg bg-slate-900 text-lg text-white">
            P
          </span>
          <span>
            PulseWorks <span className="text-primary">AI</span>
          </span>
        </Link>
        <div className="flex items-center gap-3 text-sm sm:gap-6">
          <a
            href="#features"
            className="hidden text-muted-foreground no-underline hover:text-foreground sm:inline"
          >
            How it works
          </a>
          <Link
            to="/login"
            className="font-medium no-underline hover:text-primary"
          >
            Log in
          </Link>
          <Button size="sm" asChild>
            <Link to="/register">Get started</Link>
          </Button>
        </div>
      </nav>
      <main id="main-content">
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-16 sm:px-8 sm:pt-16 sm:pb-24 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
          <div>
            <Badge
              variant="secondary"
              className="mb-6 gap-2 rounded-md px-2.5 py-1.5"
            >
              <LayoutGrid />A calmer way to manage work
            </Badge>
            <h1 className="max-w-xl text-[2.75rem] leading-[1.12] font-semibold tracking-[-0.045em] sm:text-6xl">
              Know what’s next.
              <br />
              <span className="text-primary">Get it done together.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-8 text-muted-foreground">
              Give every task a clear owner, a due date and a place in the plan.
              Keep the details where your team can find them.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link to="/dashboard">Open workspace</Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/register">Create an account</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs leading-6 text-muted-foreground">
              Explore the local workspace preview. No setup required.
            </p>
          </div>
          <Card
            className="gap-0 overflow-hidden border-slate-200 py-0 shadow-xl shadow-slate-200/40"
            aria-label="Live workspace preview"
          >
            <div className="flex items-center justify-between gap-3 border-b bg-muted/50 px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <LayoutGrid className="size-4 text-primary" />
                My workspace
              </div>
              <Badge
                variant="outline"
                className="bg-card text-muted-foreground"
              >
                Live preview
              </Badge>
            </div>
            <CardHeader className="px-5 pt-6 pb-4">
              <CardTitle className="text-lg">
                A clear view of the work.
              </CardTitle>
              <CardDescription>One place for the next step.</CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-2">
              <div className="mb-6 grid grid-cols-3 gap-2">
                {[
                  [open.length, "Open tasks"],
                  [inProgress, "In progress"],
                  [completed, "Completed"],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="rounded-lg border bg-muted/30 px-3 py-4"
                  >
                    <p className="text-2xl font-semibold">{value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between pb-3">
                <h2 className="text-sm font-medium">Due next</h2>
                <CalendarDays className="size-4 text-muted-foreground" />
              </div>
              <div className="divide-y">
                {[...open]
                  .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                  .slice(0, 3)
                  .map((task) => (
                    <Link
                      className="group flex items-center gap-3 py-4 no-underline"
                      key={task.id}
                      to={"/tasks/" + task.id}
                    >
                      <CheckSquare className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-6 group-hover:text-primary">
                          {task.title}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {task.assigneeName || employeeName(task.assignedTo)} ·{" "}
                          {formatDueDate(task.dueDate)}
                        </p>
                      </div>
                      <StatusBadge value={task.status} />
                    </Link>
                  ))}
                {!open.length && (
                  <p className="py-6 text-sm text-muted-foreground">
                    No open tasks. Your team is caught up.
                  </p>
                )}
              </div>
            </CardContent>
            <div className="flex items-center gap-2 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground">
              <CheckCircle2 className="size-3.5" />
              Preview data from your workspace
            </div>
          </Card>
        </section>
        <Separator />
        <section
          id="features"
          className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20"
        >
          <p className="text-xs font-medium tracking-widest text-primary">
            BUILT AROUND THE EVERYDAY
          </p>
          <h2 className="mt-3 max-w-xl text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
            Less chasing updates.
            <br />
            More getting things done.
          </h2>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {[
              [
                CheckSquare,
                "Make the next step clear",
                "Add context, set a priority and give each task a due date. Update its status as the work moves forward.",
              ],
              [
                Users,
                "Know who owns the work",
                "Assign tasks to teammates and filter by person. Responsibilities stay clear, even when plans change.",
              ],
              [
                FolderKanban,
                "Keep the project in view",
                "Group tasks by project and see progress at a glance. Open any summary to get into the details.",
              ],
            ].map(([Icon, title, text]) => (
              <Card key={title} className="gap-4 bg-card shadow-none">
                <CardHeader>
                  <span className="mb-3 grid size-10 place-items-center rounded-lg bg-secondary text-primary">
                    <Icon className="size-5" />
                  </span>
                  <CardTitle className="text-base leading-6">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-7 text-muted-foreground">
                    {text}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-muted-foreground sm:px-8">
          <span>© {new Date().getFullYear()} PulseWorks AI</span>
          <Link
            to="/dashboard"
            className="font-medium text-primary no-underline hover:underline"
          >
            Go to workspace
          </Link>
        </div>
      </footer>
    </div>
  );
}
