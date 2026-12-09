import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../services/authContext";
import { Button } from "./ui/Button";

export default function RoleGate({ roles, children }) {
  const { user, loading, error, refresh } = useContext(AuthContext);
  if (loading) return <p role="status" className="empty-state">Checking your session…</p>;
  if (error?.response?.status !== 401 && error)
    return <div role="alert" className="empty-state"><p>Unable to reach the account service.</p><Button onClick={refresh}>Retry</Button></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role))
    return <div className="empty-state" role="alert"><h2>Access restricted</h2><p>Your role does not have access to this page.</p></div>;
  return children;
}
