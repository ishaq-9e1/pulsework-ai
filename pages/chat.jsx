import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Send, MessageSquare, RotateCcw } from "lucide-react";
import { generateText } from "../src/services/aiService";
import { profileAuth } from "../src/services/profileService";
import { Card } from "../src/components/ui/Card";
import { Button } from "../src/components/ui/Button";
import { Textarea } from "../src/components/ui/Textarea";

export default function Chat() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const end = useRef(null);
  const composer = useRef(null);
  const signedIn = Boolean(profileAuth()) && !expired;
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);
  async function send(event) {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt || busy) return;
    setBusy(true);
    setError("");
    try {
      const text = await generateText(prompt, messages);
      setMessages(items => [...items, { role: "user", text: prompt }, { role: "model", text }]);
      setDraft("");
    } catch (err) {
      if (err.response?.status === 401) setExpired(true);
      setError(err.response?.data?.error || err.message || "Unable to send your message. Please retry.");
    } finally {
      setBusy(false);
      composer.current?.focus();
    }
  }
  return <>
    <div className="page-heading">
      <div>
        <p className="page-kicker">PULSEWORKS AI</p>
        <h1>AI Chat</h1>
        <p>Ask a question, plan your work, or work through an idea.</p>
      </div>
      <Button variant="outline" disabled={busy || !messages.length} onClick={() => {
        setMessages([]);
        setError("");
        setDraft("");
        composer.current?.focus();
      }}><RotateCcw size={16} />New chat</Button>
    </div>
    <Card className="ai-chat">
      {!signedIn ? <div className="empty-state">
        <h2>Sign in to chat</h2>
        <p>Your account gives you access to the AI assistant.</p>
        <Button asChild><Link to="/login">Sign in</Link></Button>
      </div> : <>
        <div className="ai-messages" role="log" aria-label="Chat messages" aria-live="polite" aria-busy={busy}>
          {!messages.length && <div className="ai-chat-welcome">
            <MessageSquare size={32} aria-hidden="true" />
            <h2>What are you working on?</h2>
            <p>Try “Help me break a project into manageable tasks.”</p>
          </div>}
          {messages.map((message, index) => <article key={index} className={"ai-message ai-message-" + message.role}>
            <strong>{message.role === "user" ? "You" : "PulseWorks AI"}</strong>
            <p>{message.text}</p>
          </article>)}
          {busy && <p role="status" className="ai-reply-status">Writing a reply…</p>}
          <div ref={end} />
        </div>
        <form className="ai-composer" onSubmit={send}>
          {error && <p className="field-error" role="alert">{error}</p>}
          <label htmlFor="ai-message">Message</label>
          <Textarea ref={composer} id="ai-message" rows={3} maxLength={4000}
            placeholder="Ask PulseWorks AI…" value={draft}
            readOnly={busy} onChange={event => setDraft(event.target.value)} />
          <div className="ai-composer-actions">
            <span>AI can make mistakes. Review its suggestions.</span>
            <Button type="submit" disabled={busy || !draft.trim()}><Send size={16} />{busy ? "Sending…" : "Send"}</Button>
          </div>
        </form>
      </>}
    </Card>
  </>;
}
