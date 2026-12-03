import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import { Progress } from "../src/components/ui/Progress";
import { Link } from "react-router-dom";
import { FolderKanban, Plus } from "lucide-react";
import { projects } from "../src/services/taskService";
import { Card } from "../src/components/ui/Card";
export default function Projects() {
  const { tasks } = useWorkspaceTasks();
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-kicker">WORKSPACE</p>
          <h1>Projects</h1>
          <p>Check progress and see the tasks behind each project.</p>
        </div>
        <span className="result-summary">{projects.length} projects</span>
      </div>
      <div className="project-grid grid gap-5 md:grid-cols-2">
        {projects.map((project) => {
          const items = tasks.filter((task) => task.projectId === project.id);
          const completed = items.filter(
            (task) => task.status === "Completed",
          ).length;
          const active = items.filter(
            (task) => task.status === "In Progress",
          ).length;
          const percentage = items.length
            ? Math.round((completed / items.length) * 100)
            : 0;
          return (
            <Card className="gap-0 p-6 project-card" key={project.id}>
              <span className="feature-icon">
                <FolderKanban size={21} />
              </span>
              <h2>{project.name}</h2>
              <p>{project.description}</p>
              <div className="project-summary">
                <span>
                  {completed} of {items.length} tasks complete
                </span>
                <strong>{percentage}%</strong>
              </div>
              <Progress
                value={percentage}
                aria-label={project.name + " completion"}
              />
              <p className="form-hint">
                {active} in progress · {items.length - completed - active}{" "}
                pending
              </p>
              <div className="project-links">
                <Link to={"/tasks?project=" + project.id}>View tasks</Link>
                <Link to={"/tasks/new?project=" + project.id}>
                  <Plus size={14} />
                  Add task
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
