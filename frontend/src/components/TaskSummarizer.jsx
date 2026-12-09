import { useState } from "react";
import api from "../../config/api";
import { Button } from "./ui/Button";
export default function TaskSummarizer({ description }) {
  const [summary, setSummary] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function summarize() {
    const text = description?.trim();
    if (!text) { setError("Enter a task description first."); return; }
    setBusy(true); setError(""); setSummary("");
    try {
      const { data } = await api.post("/ai/summarize", { description: text }, { timeout: 35000 });
      setSummary(data.summary); setSource(text);
    } catch (err) { setError(err.response?.data?.details?.[0]?.message || err.response?.data?.error || "Unable to generate a summary. Please retry."); }
    finally { setBusy(false); }
  }
  return <div className="task-summary">
    <Button type="button" variant="outline" disabled={busy} onClick={summarize}>{busy ? "Summarizing…" : "Summarize with AI"}</Button>
    {busy && <p role="status">Generating task summary…</p>}
    {error && <p role="alert" className="field-error">{error}</p>}
    {summary && <div className="ai-message"><h3>AI task summary</h3><p style={{ whiteSpace: "pre-wrap" }}>{summary}</p>{source !== description?.trim() && <p className="form-hint">The description changed. Generate a new summary to update this result.</p>}</div>}
  </div>;
}
