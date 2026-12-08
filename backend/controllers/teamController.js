const Team = require("../model/team");
const User = require("../model/user");
const Project = require("../model/project");
const { trusted } = require("mongoose");
const { teamScope, fail } = require("../services/access");
const { listQuery, searchFilter, list, paged } = require("../services/listQuery");
const { recordActivity, teamUsers, changedFields } = require("../services/activityService");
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
  const team = await Team.create(req.validatedBody);
  await recordActivity(req, { type: "team.created", message: `${req.user.fullName} created team “${team.name}”.`,
    recipients: teamUsers(team), targetTeam: team._id });
  res.status(201).json(await team.populate(populate));
}
async function updateTeam(req, res) {
  const team = await Team.findById(req.params.id);
  if (!team) throw fail(404, "Team not found");
  const previous = team.toObject();
  const data = { leader: String(team.leader), members: team.members, ...req.validatedBody };
  await validateMembers(data);
  Object.assign(team, req.validatedBody);
  await team.save();
  const added = team.members.filter(id => !previous.members.some(old => String(old) === String(id))).length;
  const removed = previous.members.filter(id => !team.members.some(current => String(current) === String(id))).length;
  const fields = changedFields(previous, team, ["name", "description", "leader"]);
  if (fields.length || added || removed) await recordActivity(req, { type: added || removed ? "team.members_changed" : "team.updated",
    message: `${req.user.fullName} updated team “${team.name}”${added || removed ? ` (${added} added, ${removed} removed)` : ""}.`,
    recipients: [...teamUsers(previous), ...teamUsers(team)], targetTeam: team._id });
  res.json(await team.populate(populate));
}
async function deleteTeam(req, res) {
  if (await Project.exists({ teams: req.params.id })) throw fail(409, "Remove this team from its projects first");
  const team = await Team.findByIdAndDelete(req.params.id);
  if (!team) throw fail(404, "Team not found");
  await recordActivity(req, { type: "team.deleted", message: `${req.user.fullName} deleted team “${team.name}”.`,
    recipients: teamUsers(team), targetTeam: team._id });
  res.sendStatus(204);
}
module.exports = { getTeams, getTeam, createTeam, updateTeam, deleteTeam };
