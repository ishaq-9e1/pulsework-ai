import { useState, useEffect } from "react";
import { Activity, CheckCircle, AlertTriangle } from "lucide-react";
function SystemBanner({
  status = import.meta.env.VITE_SYSTEM_STATUS || "operational",
}) {
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const messages = {
    operational: "All systems operational",
    maintenance: "System maintenance in progress",
    error: "System requires attention",
  };
  const systemStatus = Object.hasOwn(messages, status) ? status : "error";
  return (
    <div className="system-banner">
      <div>
        <Activity size={15} />
        <strong>PulseWorks AI</strong>
        <span className="environment">{import.meta.env.MODE}</span>
      </div>
      <div>
        {systemStatus === "operational" ? (
          <CheckCircle size={14} className="status-ok" />
        ) : (
          <AlertTriangle size={14} />
        )}
        <span>{messages[systemStatus]}</span>
        <time dateTime={currentTime.toISOString()}>
          {currentTime.toLocaleString()}
        </time>
      </div>
    </div>
  );
}
export default SystemBanner;
