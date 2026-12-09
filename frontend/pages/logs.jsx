import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../config/api";
import { useLiveQuery } from "../src/services/useLiveQuery";
import { Card } from "../src/components/ui/Card";
import { Button } from "../src/components/ui/Button";
import { Input } from "../src/components/ui/Input";
import { NativeSelect } from "../src/components/ui/NativeSelect";
import { Badge } from "../src/components/ui/Badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../src/components/ui/Table";
const levels = ["info", "warn", "error", "debug"];
export default function Logs() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({ limit: "100", search: params.get("q") || "" });
  if (params.get("level")) query.set("level", params.get("level"));
  const encoded = query.toString();
  const load = useCallback(async signal => (await api.get("/logs?" + encoded, { signal })).data, [encoded]);
  const { data, loading, error, refresh } = useLiveQuery(load);
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  }
  return <>
    <div className="page-heading"><div><p className="page-kicker">ADMINISTRATION</p><h1>Logs</h1><p>Recent requests, errors and connection activity. Updates automatically.</p></div><Button variant="outline" onClick={refresh}>Refresh logs</Button></div>
    <Card className="gap-0 py-0">
      <div className="task-filters">
        <Input aria-label="Search logs" placeholder="Search event, route or request ID…" value={params.get("q") || ""} onChange={event => filter("q", event.target.value)} />
        <NativeSelect aria-label="Filter log level" value={params.get("level") || ""} onChange={event => filter("level", event.target.value)}><option value="">All levels</option>{levels.map(level => <option key={level} value={level}>{level.toUpperCase()}</option>)}</NativeSelect>
      </div>
      <div className="section-heading"><h2>Recent activity</h2><span>Showing {data?.data?.length || 0} of {data?.total || 0} matching entries</span></div>
      <p className="px-5 pb-4 text-sm text-muted-foreground">Latest 500 entries from this server session. Full history is saved in rotating backend log files.</p>
      {loading && <p role="status" className="empty-state">Loading logs…</p>}
      {error && <div role="alert" className="empty-state"><p>{error.response?.data?.error || "Unable to load logs. Reconnecting automatically…"}</p><Button variant="outline" onClick={refresh}>Retry logs</Button></div>}
      {!!data?.data?.length && <Table>
        <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Level</TableHead><TableHead>Event</TableHead><TableHead>Request</TableHead><TableHead>Status</TableHead><TableHead>Duration</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
        <TableBody>{data.data.map(entry => <TableRow key={entry.id}>
          <TableCell><time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleTimeString()}</time></TableCell>
          <TableCell><Badge variant="outline" className={entry.level === "error" ? "text-red-700" : entry.level === "warn" ? "text-amber-700" : "text-emerald-700"}>{entry.level.toUpperCase()}</Badge></TableCell>
          <TableCell>{entry.message}</TableCell><TableCell>{entry.method ? entry.method + " " + entry.route : "—"}</TableCell>
          <TableCell>{entry.status || "—"}</TableCell><TableCell>{entry.durationMs !== undefined ? entry.durationMs + " ms" : "—"}</TableCell>
          <TableCell><details><summary className="cursor-pointer">View details</summary><pre className="log-details">{JSON.stringify(entry, null, 2)}</pre></details></TableCell>
        </TableRow>)}</TableBody>
      </Table>}
      {!loading && !error && !data?.data?.length && <p className="empty-state">No matching log entries yet. Make a request or adjust the filters.</p>}
    </Card>
  </>;
}
