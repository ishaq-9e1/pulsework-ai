import { useWorkspaceTasks } from "../src/services/useWorkspaceTasks";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "../src/components/ui/Table";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Mail, RefreshCw } from "lucide-react";

import { fetchMockEmployees } from "../src/services/mockApi";
import { Card } from "../src/components/ui/Card";
import { Button } from "../src/components/ui/Button";
export default function Team() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { tasks, members: teamMembers } = useWorkspaceTasks();
  useEffect(() => {
    const controller = new AbortController();
    fetchMockEmployees(controller.signal)
      .then((data) => {
        setEmployees(data);
        setError("");
      })
      .catch((err) => {
        if (!axios.isCancel(err))
          setError(
            "Unable to load the employee directory. Check your connection and try again.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);
  function reload() {
    setLoading(true);
    setError("");
    setAttempt(attempt + 1);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="page-kicker">WORKSPACE</p>
          <h1>Team Members</h1>
          <p>See who’s on the team and the work assigned to them.</p>
        </div>
        <span className="result-summary">
          {teamMembers.length} team members
        </span>
      </div>
      <div className="team-grid grid gap-5 md:grid-cols-3">
        {teamMembers.map((member) => {
          const open = tasks.filter(
            (task) =>
              task.assignedTo === member.id && task.status !== "Completed",
          ).length;
          return (
            <Card className="gap-0 p-6 team-card" key={member.id}>
              <span className="avatar avatar-large">
                {member.name
                  .split(" ")
                  .map((name) => name[0])
                  .join("")}
              </span>
              <h2>{member.name}</h2>
              <p>{member.role}</p>
              <a href={"mailto:" + member.email}>
                <Mail size={14} />
                {member.email}
              </a>
              <Link
                className="team-task-count"
                to={"/tasks?assignee=" + member.id + "&status=active"}
              >
                {open} open {open === 1 ? "task" : "tasks"}{" "}
              </Link>
            </Card>
          );
        })}
      </div>
      <Card className="gap-0 py-0">
        <div className="section-heading">
          <div>
            <h2>Mock API directory</h2>
            <p>Sample contacts from JSONPlaceholder.</p>
          </div>
          <div className="row-actions">
            <Link to="/employees">Manage employees</Link>
            <Button
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={reload}
            >
              <RefreshCw size={14} />
              Refresh
            </Button>
          </div>
        </div>
        {loading ? (
          <p role="status" className="empty-state">
            Loading employees...
          </p>
        ) : error ? (
          <div className="error-message" role="alert">
            {error}
            <Button variant="outline" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="table-scroll">
            <Table className="data-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Company</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((person) => (
                  <TableRow key={person.id}>
                    <TableCell>{person.name}</TableCell>
                    <TableCell>
                      <a href={"mailto:" + person.email}>{person.email}</a>
                    </TableCell>
                    <TableCell>{person.company?.name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {employees.length === 0 && (
              <p className="empty-state">The directory is empty.</p>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
