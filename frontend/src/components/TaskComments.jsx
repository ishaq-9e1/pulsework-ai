import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import api from "../../config/api";
import { useLiveQuery } from "../services/useLiveQuery";
import { Card } from "./ui/Card";
import { Button } from "./ui/Button";
import { Textarea } from "./ui/Textarea";
import { Label } from "./ui/Label";
import Pagination from "./ui/Pagination";
const schema = z.object({ body: z.string().trim().min(1, "Write a comment first.").max(2000, "Use at most 2,000 characters.") });
export default function TaskComments({ taskId }) {
  const [page, setPage] = useState(1), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const load = useCallback(async signal => (await api.get(`/tasks/${taskId}/comments?page=${page}&limit=10`, { signal })).data, [taskId, page]);
  const comments = useLiveQuery(load);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { body: "" } });
  async function save(values) {
    setError(""); setNotice("");
    try { await api.post(`/tasks/${taskId}/comments`, values); reset(); setPage(1); await comments.refresh(); setNotice("Comment added."); }
    catch (err) { setError(err.response?.data?.details?.[0]?.message || err.response?.data?.error || "Unable to add your comment."); }
  }
  return <Card className="gap-4 p-6 task-comments"><h2>Comments and updates</h2>
    <form noValidate onSubmit={handleSubmit(save)}>
      <Label htmlFor="task-comment">Add a comment</Label><Textarea id="task-comment" rows={3} {...register("body")} aria-invalid={!!errors.body} />
      {errors.body && <p className="field-error" role="alert">{errors.body.message}</p>}
      <div className="form-actions"><Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Adding…" : "Add comment"}</Button></div>
    </form>
    {notice && <p className="success-message" role="status">{notice}</p>}
    {(error || comments.error) && <p className="field-error" role="alert">{error || "Unable to load comments. Reconnecting automatically…"}</p>}
    {comments.loading && <p role="status">Loading comments…</p>}
    <ul className="activity-list">{comments.data?.data?.map(comment => <li key={comment._id}>
      <strong>{comment.author?.fullName || "Former user"}</strong><p className="comment-body">{comment.body}</p>
      <small><time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString()}</time></small>
    </li>)}</ul>
    {!comments.loading && !comments.error && !comments.data?.data?.length && <p>No comments yet.</p>}
    <Pagination page={page} pages={comments.data?.pages} total={comments.data?.total} onPage={setPage} />
  </Card>;
}
