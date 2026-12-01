const Task = require("../model/task");
const User = require("../model/user");
const populate = { path: "assignedTo", select: "fullName email role" };
async function getTasks(req, res) {
  res.json(await Task.find().populate(populate).sort({ createdAt: -1 }));
}
async function getTaskById(req, res) {
  const task = await Task.findById(req.params.id).populate(populate);
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json(task);
}
async function createTask(req, res) {
  if (!(await User.exists({ _id: req.validatedBody.assignedTo })))
    return res.status(400).json({ error: "Assigned user does not exist" });
  const task = await Task.create(req.validatedBody);
  res.status(201).json(await task.populate(populate));
}
async function updateTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const { assignedTo } = req.validatedBody;
  if (assignedTo && !(await User.exists({ _id: assignedTo })))
    return res.status(400).json({ error: "Assigned user does not exist" });
  Object.assign(task, req.validatedBody);
  await task.save();
  res.json(await task.populate(populate));
}
async function deleteTask(req, res) {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json({ message: "Task deleted successfully" });
}
module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask };
