const Task = require("../model/task");
const User = require("../model/user");
const { canAccessTask, taskScope } = require("../services/taskAccess");
const { requireProject, projectMember } = require("../services/access");
const { listQuery, searchFilter, list, paged } = require("../services/listQuery");
const { id } = require("../validation/management");
const { z } = require("zod");
const { recordActivity, taskUsers, changedFields } = require("../services/activityService");
const populate = [
  { path: "assignedTo", select: "fullName email role isActive" },
  { path: "manager", select: "fullName email role isActive" },
  { path: "project", select: "name manager teams" },
];
async function getTasks(req, res) {
  const q = listQuery(req.query, {
    status: z.enum(["Pending", "In Progress", "In Review", "Completed"]).optional(),
    priority: z.enum(["Low", "Medium", "High"]).optional(),
    assignedTo: id.optional(), project: id.optional(),
  });
  const filters = {};
  for (const key of ["status", "priority", "assignedTo", "project"]) if (q[key]) filters[key] = q[key];
  res.json(await list(Task, { $and: [await taskScope(req.user), filters, searchFilter(q.search, ["title", "description"])] },
    q, populate, paged(req)));
}
async function getTaskById(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  if (!(await canAccessTask(req.user, task))) return res.status(403).json({ error: "This task is not assigned to you" });
  res.json(await task.populate(populate));
}
async function validateAssignment(data, user) {
  const assignee = await User.findById(data.assignedTo);
  if (!assignee || assignee.isActive === false)
    return "Choose an active assigned user";
  if (user.role === "Manager" && assignee.role !== "Employee" && assignee.id !== user.id)
    return "Managers can assign tasks to Employees or themselves";
  if (data.manager) {
    const manager = await User.findById(data.manager);
    if (!manager || manager.role !== "Manager" || manager.isActive === false)
      return "Choose an active Manager";
  }
}
async function createTask(req, res) {
  const data = { ...req.validatedBody };
  if (req.user.role === "Manager") {
    if (data.manager && data.manager.toLowerCase() !== req.user.id)
      return res.status(403).json({ error: "You cannot assign another Manager's tasks" });
    data.manager = req.user.id;
  }
  if (data.project) {
    const project = await requireProject(req.user, data.project);
    if (!(await projectMember(project, data.assignedTo))) return res.status(400).json({ error: "Assign a project or team member" });
    data.manager = project.manager;
  }
  const error = await validateAssignment(data, req.user);
  if (error) return res.status(400).json({ error });
  const task = await Task.create(data);
  await recordActivity(req, { type: "task.created", message: `${req.user.fullName} assigned task “${task.title}”.`,
    recipients: await taskUsers(task, false), targetUser: task.assignedTo, project: task.project, task: task._id });
  res.status(201).json(await task.populate(populate));
}
async function updateTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  if (!(await canAccessTask(req.user, task))) return res.status(403).json({ error: "This task is not assigned to you" });
  const previous = task.toObject();
  const data = req.validatedBody;
  if (req.user.role === "Employee" && Object.keys(data).some(key => key !== "status"))
    return res.status(403).json({ error: "Employees can update task status only" });
  if (req.user.role === "Manager" && Object.hasOwn(data, "manager") && data.manager?.toLowerCase() !== String(task.manager))
    return res.status(403).json({ error: "Only Admin can change a task's Manager" });
  const projectId = Object.hasOwn(data, "project") ? data.project : task.project;
  if (projectId) {
    const project = await requireProject(req.user, projectId);
    if (!(await projectMember(project, data.assignedTo || task.assignedTo))) return res.status(400).json({ error: "Assign a project or team member" });
    if (req.user.role !== "Employee") data.manager = project.manager;
  }
  if (data.assignedTo || Object.hasOwn(data, "manager")) {
    const error = await validateAssignment({ assignedTo: data.assignedTo || task.assignedTo, manager: Object.hasOwn(data, "manager") ? data.manager : task.manager }, req.user);
    if (error) return res.status(400).json({ error });
  }
  // Include the access condition in the write so a concurrent reassignment revokes access.
  const updated = await Task.findOneAndUpdate({ $and: [{ _id: task._id }, await taskScope(req.user)] },
    { $set: data }, { returnDocument: "after", runValidators: true }).populate(populate);
  if (!updated) return res.status(403).json({ error: "Task access changed. Refresh your task list" });
  const changed = changedFields(previous, updated, ["title", "description", "assignedTo", "manager", "project", "priority", "dueDate", "status"]);
  if (changed.length) {
    const assignmentOnly = changed.every(field => ["assignedTo", "manager", "project"].includes(field));
    const details = changed.map(field => field === "status" ? `status ${updated.status}` : field === "priority" ? `priority ${updated.priority}` : field === "dueDate" ? `due ${updated.dueDate.toISOString().slice(0, 10)}` : field).join(", ");
    await recordActivity(req, { type: changed.includes("assignedTo") ? "task.assigned" : "task.updated",
      message: `${req.user.fullName} updated task “${updated.title}”: ${details}.`,
      recipients: [...await taskUsers(previous, !assignmentOnly), ...await taskUsers(updated, !assignmentOnly)],
      targetUser: updated.assignedTo._id, project: updated.project?._id, task: updated._id });
  }
  res.json(updated);
}
async function deleteTask(req, res) {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  await require("../model/comment").deleteMany({ task: task._id });
  await recordActivity(req, { type: "task.deleted", message: `${req.user.fullName} deleted task “${task.title}”.`,
    recipients: await taskUsers(task), targetUser: task.assignedTo, project: task.project, task: task._id });
  res.json({ message: "Task deleted successfully" });
}
module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask };
