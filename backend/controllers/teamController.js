const Team = require("../model/team");
const User = require("../model/user");
const Project = require("../model/project");
const { trusted } = require("mongoose");
const { teamScope, fail } = require("../services/access");
const { listQuery, searchFilter, list, paged } = require("../services/listQuery");
const populate = [{ path: "leader", select: "fullName email role" }, { path: "members", select: "fullName email role isActive" }];
async function validateMembers(data) {
  const leader = await User.findById(data.leader);
  if (!leader || leader.role !== "Manager" || leader.isActive === false) throw fail(400, "Choose an active Manager as team leader");
  const count = await User.countDocuments({ _id: trusted({ $in: data.members }), role: "Employee", isActive: trusted({ $ne: false }) });
  if (count !== data.members.length) throw fail(400, "Team members must be active Employees");
}
async function getTeams(req, res) {
  const q = listQuery(req.query);
  res.json(await list(Team, { $and: [await teamScope(req.user), searchFilter(q.search, ["name", "description"])] }, q, populate, paged(req)));
}
async function getTeam(req, res) {
  const team = await Team.findById(req.params.id);
  if (!team) throw fail(404, "Team not found");
  if (!(await Team.exists({ $and: [{ _id: team._id }, await teamScope(req.user)] }))) throw fail(403, "This team is not assigned to you");
  res.json(await team.populate(populate));
}
async function createTeam(req, res) {
  await validateMembers(req.validatedBody);
  res.status(201).json(await (await Team.create(req.validatedBody)).populate(populate));
}
async function updateTeam(req, res) {
  const team = await Team.findById(req.params.id);
  if (!team) throw fail(404, "Team not found");
  const data = { leader: String(team.leader), members: team.members, ...req.validatedBody };
  await validateMembers(data);
  Object.assign(team, req.validatedBody);
  await team.save();
  res.json(await team.populate(populate));
}
async function deleteTeam(req, res) {
  if (await Project.exists({ teams: req.params.id })) throw fail(409, "Remove this team from its projects first");
  if (!(await Team.findByIdAndDelete(req.params.id))) throw fail(404, "Team not found");
  res.sendStatus(204);
}
module.exports = { getTeams, getTeam, createTeam, updateTeam, deleteTeam };
