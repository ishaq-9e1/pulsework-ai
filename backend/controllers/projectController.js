const Project = require("../model/project");
const Team = require("../model/team");
const Task = require("../model/task");
const User = require("../model/user");
const { trusted } = require("mongoose");
const { z } = require("zod");
const { projectScope, teamScope, requireProject, fail } = require("../services/access");
const { listQuery, searchFilter, list, paged } = require("../services/listQuery");
const { recordActivity, projectUsers, changedFields } = require("../services/activityService");
const populate = [{ path: "manager", select: "fullName email role" }, { path: "teams", select: "name leader members" }];
async function validateProject(data, user) {
  if (new Date(data.endDate) < new Date(data.startDate)) throw fail(400, "End date must be on or after start date");
  const manager = await User.findById(data.manager);
  if (!manager || manager.role !== "Manager" || manager.isActive === false) throw fail(400, "Choose an active project Manager");
  if (user.role === "Manager" && manager.id !== user.id) throw fail(403, "You can manage your own projects only");
  const count = await Team.countDocuments({ $and: [{ _id: trusted({ $in: data.teams }) }, await teamScope(user)] });
  if (count !== data.teams.length) throw fail(403, "Choose teams within your permissions");
}
async function progress(projects) {
  const ids = projects.map(project => project._id);
  const stats = await Task.aggregate([
    { $match: { project: { $in: ids } } },
    { $group: { _id: "$project", total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } } } },
  ]);
  return projects.map(project => {
    const stat = stats.find(item => String(item._id) === String(project._id));
    const totalTasks = stat?.total || 0, completedTasks = stat?.completed || 0;
    return { ...project.toJSON(), totalTasks, completedTasks, progress: totalTasks ? Math.round(100 * completedTasks / totalTasks) : 0 };
  });
}
async function getProjects(req, res) {
  const q = listQuery(req.query, { status: z.enum(["Planning", "Active", "On Hold", "Completed"]).optional() });
  const filter = { $and: [await projectScope(req.user), searchFilter(q.search, ["name", "description"]), q.status ? { status: q.status } : {}] };
  const result = await list(Project, filter, q, populate, paged(req));
  if (Array.isArray(result)) return res.json(await progress(result));
  res.json({ ...result, data: await progress(result.data) });
}
async function getProject(req, res) {
  const project = await requireProject(req.user, req.params.id);
  res.json((await progress([await project.populate(populate)]))[0]);
}
async function createProject(req, res) {
  await validateProject(req.validatedBody, req.user);
  const project = await Project.create(req.validatedBody);
  await recordActivity(req, { type: "project.created", message: `${req.user.fullName} created project “${project.name}”.`,
    recipients: await projectUsers(project), project: project._id });
  res.status(201).json((await progress([await project.populate(populate)]))[0]);
}
async function updateProject(req, res) {
  const project = await requireProject(req.user, req.params.id);
  const previous = project.toObject();
  const previousUsers = await projectUsers(project);
  const data = { ...previous, ...req.validatedBody };
  await validateProject(data, req.user);
  Object.assign(project, req.validatedBody);
  await project.save();
  await Task.updateMany({ project: project._id }, { $set: { manager: project.manager } });
  const changed = changedFields(previous, project, ["name", "description", "startDate", "endDate", "manager", "teams", "status"]);
  if (changed.length) await recordActivity(req, { type: changed.includes("status") ? "project.status_changed" : "project.updated",
    message: `${req.user.fullName} updated project “${project.name}”${changed.includes("status") ? ` to ${project.status}` : ""}.`,
    recipients: [...previousUsers, ...await projectUsers(project)], project: project._id });
  res.json((await progress([await project.populate(populate)]))[0]);
}
async function deleteProject(req, res) {
  const project = await requireProject(req.user, req.params.id);
  if (await Task.exists({ project: req.params.id })) throw fail(409, "Delete or move the project's tasks first");
  const recipients = await projectUsers(project);
  await Project.deleteOne({ _id: req.params.id });
  await recordActivity(req, { type: "project.deleted", message: `${req.user.fullName} deleted project “${project.name}”.`, recipients, project: project._id });
  res.sendStatus(204);
}
module.exports = { getProjects, getProject, createProject, updateProject, deleteProject, progress };
