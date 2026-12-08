import ActivityFeed from "../src/components/ActivityFeed";
import { Link } from "react-router-dom";
import api from "../config/api";
import { useProfile } from "../src/services/useProfile";
import { useLiveQuery } from "../src/services/useLiveQuery";
import { Card } from "../src/components/ui/Card";
import { Progress } from "../src/components/ui/Progress";
async function loadDashboard(signal) { return (await api.get("/dashboard", { signal })).data; }
export default function Dashboard() {
  const profile = useProfile();
  const { data, loading, error } = useLiveQuery(loadDashboard);
  const metrics = data ? [
    ["Users", data.totalUsers], ["Active users", data.activeUsers], ["Teams", data.totalTeams],
    ["Projects", data.totalProjects], ["Active projects", data.activeProjects], ["Completed projects", data.completedProjects],
    ["Assigned to me", data.assignedTasks], ["Overdue tasks", data.overdueTasks],
  ] : [];
  return <>
    <div className="page-heading"><div><p className="page-kicker">{profile.role?.toUpperCase()} WORKSPACE</p><h1>{profile.fullName ? "Welcome back, " + profile.fullName.split(" ")[0] : "Overview"}</h1><p>Your workspace progress and upcoming work.</p></div></div>
    {loading && <p role="status">Loading dashboard…</p>}
    {error && <p role="alert" className="error-message">Unable to load dashboard. Reconnecting automatically…</p>}
    <div className="module-cards">{metrics.map(([name, value]) => <Card className="gap-2 p-5" key={name}><span>{name}</span><strong className="text-3xl">{value}</strong></Card>)}</div>
    {data && <Card className="gap-4 p-6"><h2>Task status</h2><div className="flex flex-wrap gap-5">{Object.entries(data.taskStatus).map(([name, count]) => <Link key={name} to={"/tasks?status=" + encodeURIComponent(name)}>{name} · {count}</Link>)}</div></Card>}
    <div className="module-cards">
      <Card className="gap-4 p-6"><h2>Upcoming tasks</h2>{data?.upcoming.map(task => <div key={task._id}><Link to={"/tasks/" + task._id}>{task.title}</Link><p>{task.assignedTo?.fullName || "Unassigned"} · {task.dueDate.slice(0, 10)}</p></div>)}{data && !data.upcoming.length && <p>No upcoming tasks.</p>}</Card>
      <Card className="gap-4 p-6"><h2>Project progress</h2>{data?.projects.map(project => <div key={project._id}><Link to={"/tasks?project=" + project._id}>{project.name}</Link><p>{project.completedTasks}/{project.totalTasks} completed · {project.progress}%</p><Progress value={project.progress} aria-label={project.name + " completion"} /></div>)}{data && !data.projects.length && <p>No projects assigned yet.</p>}</Card>
    </div>
    <ActivityFeed />
  </>;
}
