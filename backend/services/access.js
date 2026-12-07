const { trusted } = require("mongoose");
const Team = require("../model/team");
const Project = require("../model/project");
const fail = (status, message) => Object.assign(new Error(message), { status });
async function projectScope(user) {
  if (user.role === "Admin") return {};
  if (user.role === "Manager") return { manager: user._id };
  const ids = await Team.find({ members: user._id }).distinct("_id");
  return { teams: trusted({ $in: ids }) };
}
async function teamScope(user) {
  if (user.role === "Admin") return {};
  if (user.role === "Employee") return { members: user._id };
  const projects = await Project.find({ manager: user._id }).select("teams");
  return { $or: [{ leader: user._id }, { _id: trusted({ $in: projects.flatMap(project => project.teams) }) }] };
}
async function taskScope(user) {
  if (user.role === "Admin") return {};
  const projects = await Project.find(await projectScope(user)).distinct("_id");
  if (user.role === "Employee")
    return { assignedTo: user._id, $or: [{ project: null }, { project: trusted({ $in: projects }) }] };
  return { $or: [
    { project: trusted({ $in: projects }) },
    { project: null, $or: [{ manager: user._id }, { assignedTo: user._id }] },
  ] };
}
async function requireProject(user, id) {
  const project = await Project.findById(id);
  if (!project) throw fail(404, "Project not found");
  if (!(await Project.exists({ $and: [{ _id: id }, await projectScope(user)] })))
    throw fail(403, "This project is not assigned to you");
  return project;
}
async function projectMember(project, userId) {
  if (String(project.manager) === String(userId)) return true;
  return Boolean(await Team.exists({ _id: trusted({ $in: project.teams }), members: userId }));
}
module.exports = { fail, projectScope, taskScope, teamScope, requireProject, projectMember };
