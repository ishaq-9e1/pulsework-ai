import { Link } from "react-router-dom";
import { Button } from "../src/components/ui/Button";
export default function NotFound() {
  return (
    <div className="empty-state not-found">
      <span className="eyebrow">404 · NOTHING HERE YET</span>
      <h1>Let us get you back on track.</h1>
      <p>This page or task could not be found.</p>
      <Button asChild>
        <Link to="/dashboard">Go to dashboard</Link>
      </Button>
    </div>
  );
}
