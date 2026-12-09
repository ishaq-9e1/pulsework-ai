import AuthProvider from "./components/AuthProvider";
import RealtimeProvider from "./components/RealtimeProvider";
import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./App.css";
import RoleGate from "./components/RoleGate";
import WorkspaceLayout from "./components/WorkspaceLayout";
const Landing = lazy(() => import("../pages/landing"));
const Login = lazy(() => import("../pages/login"));
const Register = lazy(() => import("../pages/register"));
const Dashboard = lazy(() => import("../pages/dashboard"));
const Tasks = lazy(() => import("../pages/tasks"));
const TaskForm = lazy(() => import("../pages/taskForm"));
const TaskDetails = lazy(() => import("../pages/taskDetails"));
const Projects = lazy(() => import("../pages/projects"));
const Team = lazy(() => import("../pages/team"));
const Employees = lazy(() => import("../pages/employees"));
const Logs = lazy(() => import("../pages/logs"));
const Users = lazy(() => import("../pages/users"));
const Chat = lazy(() => import("../pages/chat"));
const Settings = lazy(() => import("../pages/settings"));
const NotFound = lazy(() => import("../pages/notFound"));
function App() {
  return (
    <AuthProvider><RealtimeProvider><BrowserRouter>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Suspense
        fallback={
          <main id="main-content" className="empty-state" role="status">
            Opening your workspace...
          </main>
        }
      >
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<RoleGate><WorkspaceLayout /></RoleGate>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/tasks/new" element={<TaskForm />} />
            <Route path="/tasks/:id" element={<TaskDetails />} />
            <Route path="/tasks/:id/edit" element={<TaskForm />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/team" element={<Team />} />
            <Route path="/employees" element={<RoleGate roles={["Admin", "Manager"]}><Employees /></RoleGate>} />
            <Route path="/users" element={<RoleGate roles={["Admin"]}><Users /></RoleGate>} />
            <Route path="/logs" element={<RoleGate roles={["Admin"]}><Logs /></RoleGate>} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter></RealtimeProvider></AuthProvider>
  );
}
export default App;
