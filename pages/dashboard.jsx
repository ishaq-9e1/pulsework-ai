import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock3,
  ListTodo,
  AlertCircle,
  FolderKanban,
  CalendarDays,
  Plus,
} from "lucide-react";
import {
  projects,
  formatDueDate,
  isOverdue,
} from "../src/services/taskService";
import { getProfile } from "../src/services/profileService";
import TaskTable from "../src/components/TaskTable";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "../src/components/ui/Card";
import { Button } from "../src/components/ui/Button";
import { Progress } from "../src/components/ui/Progress";
import { Badge } from "../src/components/ui/Badge";
export default function Dashboard() {
  const { tasks } = useWorkspaceTasks();
  const completed = tasks.filter((task) => task.status === "Completed").length;
  const active = tasks.filter((task) => task.status !== "Completed");
  const overdue = tasks.filter(isOverdue).length;
  const firstName = getProfile().fullName?.trim().split(" ")[0];
  const upcoming = [...active]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);
  const metrics = [
    [
      "Open tasks",
      active.length,
      ListTodo,
      "Waiting or in progress",
      "/tasks?status=active",
      "bg-slate-100 text-slate-600",
    ],
    [
      "In progress",
      tasks.filter((task) => task.status === "In Progress").length,
      Clock3,
      "Currently being worked on",
      "/tasks?status=In%20Progress",
      "bg-violet-50 text-violet-700",
    ],
    [
      "Completed",
      completed,
      CheckCircle2,
      "Finished across all projects",
      "/tasks?status=Completed",
      "bg-emerald-50 text-emerald-700",
    ],
    [
      "Overdue",
      overdue,
      AlertCircle,
      overdue ? "Needs a closer look" : "Nothing overdue",
      "/tasks?due=overdue",
      "bg-amber-50 text-amber-700",
    ],
  ];
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-medium tracking-widest text-primary">
            YOUR WORKSPACE
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {firstName ? "Welcome back, " + firstName : "Overview"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {active.length
              ? active.length +
                " open tasks across " +
                projects.length +
                " projects. Here’s what’s next."
              : "You’re all caught up. Create a task when you’re ready."}
          </p>
        </div>
        <Badge
          variant="outline"
          className="hidden gap-2 rounded-md bg-card px-3 py-2 font-normal sm:flex"
        >
          <CalendarDays />
          {new Date().toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </Badge>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        {metrics.map(([label, value, Icon, help, to, color]) => (
          <Link
            className="metric-link group rounded-xl no-underline outline-offset-4"
            to={to}
            key={label}
          >
            <Card className="h-full gap-4 py-5 shadow-none transition-colors group-hover:border-primary/40">
              <CardContent className="px-4 sm:px-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground sm:text-sm">
                    {label}
                  </span>
                  <span
                    className={
                      "grid size-8 shrink-0 place-items-center rounded-lg " +
                      color
                    }
                  >
                    <Icon className="size-4" />
                  </span>
                </div>
                <p className="mt-4 text-3xl font-semibold tracking-tight">
                  {value}
                </p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {help}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="min-w-0 gap-0 overflow-hidden py-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between gap-3 border-b px-5 py-5 sm:px-6">
            <div className="space-y-1.5">
              <CardTitle className="text-base">Due next</CardTitle>
              <CardDescription>
                Open tasks, ordered by due date.
              </CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/tasks">All tasks</Link>
            </Button>
          </CardHeader>
          <TaskTable tasks={upcoming} compact />
        </Card>
        <Card className="gap-0 py-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-5">
            <CardTitle className="text-base">Project progress</CardTitle>
            <FolderKanban className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="divide-y px-5">
            {projects.map((project) => {
              const list = tasks.filter(
                (task) => task.projectId === project.id,
              );
              const done = list.filter(
                (task) => task.status === "Completed",
              ).length;
              const progress = list.length
                ? Math.round((done / list.length) * 100)
                : 0;
              return (
                <Link
                  to={"/tasks?project=" + project.id}
                  className="group block py-5 no-underline"
                  key={project.id}
                >
                  <div className="mb-3 flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium group-hover:text-primary">
                      {project.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {progress}%
                    </span>
                  </div>
                  <Progress
                    value={progress}
                    aria-label={project.name + " completion"}
                    className="h-1.5"
                  />
                  <p className="mt-2.5 text-xs text-muted-foreground">
                    {done} of {list.length} tasks completed
                  </p>
                </Link>
              );
            })}
          </CardContent>
          <div className="flex items-center gap-2 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" />
            {upcoming.length
              ? "Next due: " + formatDueDate(upcoming[0].dueDate)
              : "No upcoming deadlines."}
          </div>
        </Card>
      </div>
      <section className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed bg-card/50 p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <h2 className="text-sm font-semibold">What needs to get done?</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Give it an owner and a due date. Keep the details in one place.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/tasks/new">
            <Plus />
            Create a task
          </Link>
        </Button>
      </section>
    </div>
  );
}
