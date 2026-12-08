const Comment = require("../model/comment");
const Task = require("../model/task");
const { canAccessTask } = require("../services/taskAccess");
const { listQuery, list } = require("../services/listQuery");
const { recordActivity, taskUsers } = require("../services/activityService");
const { fail } = require("../services/access");
async function permittedTask(req) {
  const task = await Task.findById(req.params.id);
  if (!task) throw fail(404, "Task not found");
  if (!(await canAccessTask(req.user, task))) throw fail(403, "This task is not assigned to you");
  return task;
}
async function getComments(req, res) {
  await permittedTask(req);
  res.json(await list(Comment, { task: req.params.id }, listQuery(req.query), { path: "author", select: "fullName" }, true));
}
async function addComment(req, res) {
  const task = await permittedTask(req);
  const comment = await Comment.create({ task: task._id, author: req.user._id, body: req.validatedBody.body });
  await recordActivity(req, { type: "comment.created", message: `${req.user.fullName} commented on task “${task.title}”.`,
    recipients: await taskUsers(task), targetUser: task.assignedTo, project: task.project, task: task._id });
  res.status(201).json(await comment.populate({ path: "author", select: "fullName" }));
}
module.exports = { getComments, addComment };
