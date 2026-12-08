const { z } = require("zod");
const { listQuery, searchFilter, list, paged } = require("../services/listQuery");
const User = require("../model/user");
const { trusted } = require("mongoose");
const { taskScope } = require("../services/taskAccess");
const { teamScope } = require("../services/access");
const Team = require("../model/team");
const Task = require("../model/task");
const { recordActivity, changedFields } = require("../services/activityService");
const { disconnectUser } = require("../realtime/server");
async function userActivity(req, user, type, verb) {
  await recordActivity(req, { type, message: `${req.user.fullName} ${verb} account “${user.fullName}”.`, targetUser: user._id });
}
async function getUsers(req, res) {
  const q = listQuery(req.query, { role: z.enum(["Admin", "Manager", "Employee"]).optional(), active: z.enum(["true", "false"]).optional() });
  const filter = {};
  if (q.role) filter.role = q.role;
  if (q.active) filter.isActive = q.active === "true" ? trusted({ $ne: false }) : false;
  res.json(await list(User, { $and: [filter, searchFilter(q.search, ["fullName", "email"])] }, q, null, paged(req)));
}
async function getUserById(req, res) {
  if (req.user.role !== "Admin" && req.user.id !== req.params.id.toLowerCase()) {
    const relevant = req.user.role === "Manager" && (
      await Task.exists({ $and: [await taskScope(req.user), { assignedTo: req.params.id }] }) ||
      await Team.exists({ $and: [await teamScope(req.user), { members: req.params.id }] })
    );
    if (!relevant) return res.status(403).json({ error: "You cannot view this account" });
  }
  const user = await User.findById(req.params.id);
  if (!user)
    return res.status(404).json({
      error: "User not found",
    });
  res.json(user);
}
async function createUser(req, res) {
  const user = await User.create(req.validatedBody);
  await userActivity(req, user, "user.created", "created");
  res.status(201).json(user);
}
async function updateUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user)
    return res.status(404).json({
      error: "User not found",
    });
  if (req.validatedBody.role) await checkRoleChange(user.id, req.validatedBody.role, req.user);
  const changed = changedFields(user, req.validatedBody, Object.keys(req.validatedBody));
  Object.assign(user, req.validatedBody);
  await user.save();
  if (changed.includes("role")) disconnectUser(req.app, user.id, "permissions-changed");
  if (changed.length) await userActivity(req, user, "user.updated", "updated");
  res.json(user);
}
async function deleteUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user)
    return res.status(404).json({
      error: "User not found",
    });
  if (req.user.id === user.id && user.role === "Admin")
    return res.status(403).json({ error: "Ask another Admin to delete your account" });
  if (await require("../model/team").exists({ $or: [{ leader: user._id }, { members: user._id }] }) ||
      await require("../model/project").exists({ manager: user._id }))
    return res.status(409).json({ error: "Remove team memberships and reassign projects before deleting this account" });
  if (
    await Task.exists({ $or: [{ assignedTo: user._id }, { manager: user._id }] })
  )
    return res.status(409).json({
      error: "Reassign or delete this user's tasks before deleting the user",
    });
  const deleted = await User.deleteOne({
    _id: user._id, profileImagePublicId: null, "pendingImageDeletes.0": trusted({ $exists: false }),
  });
  if (!deleted.deletedCount)
    return res.status(409).json({ error: "Delete your profile image before deleting your account" });
  disconnectUser(req.app, user.id, "account-deleted");
  await userActivity(req, user, "user.deleted", "deleted");
  res.json({
    message: "User deleted successfully",
  });
}
async function checkRoleChange(id, role, actor) {
  const current = await User.findById(id);
  if (!current) throw Object.assign(new Error("User not found"), { status: 404 });
  if (current.role === role) return;
  if (actor.id === id.toLowerCase())
    throw Object.assign(new Error("Ask another Admin to change your role"), { status: 403 });
  const referenced = await require("../model/team").exists({ $or: [{ leader: id }, { members: id }] }) ||
    await require("../model/project").exists({ manager: id }) || await Task.exists({ manager: id, project: null });
  if (referenced) throw Object.assign(new Error("Reassign team, project and task responsibilities before changing this role"), { status: 409 });
}
async function updateRole(req, res) {
  await checkRoleChange(req.params.id, req.validatedBody.role, req.user);
  const user = await User.findById(req.params.id);
  const changed = user.role !== req.validatedBody.role;
  user.role = req.validatedBody.role;
  await user.save();
  if (changed) {
    disconnectUser(req.app, user.id, "permissions-changed");
    await userActivity(req, user, "user.updated", "changed the role of");
  }
  res.json(user);
}
async function getAssignees(req, res) {
  let filter = { isActive: trusted({ $ne: false }) };
  if (req.user.role === "Manager") filter.$or = [{ role: "Employee" }, { _id: req.user._id }];
  if (req.user.role === "Employee") filter = { _id: req.user._id };
  res.json(await User.find(filter).select("fullName email role isActive").sort({ fullName: 1 }));
}
async function updateStatus(req, res) {
  if (req.user.id === req.params.id.toLowerCase())
    return res.status(403).json({ error: "You cannot deactivate your own account" });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.isActive !== req.validatedBody.isActive) {
    user.isActive = req.validatedBody.isActive;
    await user.save();
    if (!user.isActive) disconnectUser(req.app, user.id, "account-inactive");
    await userActivity(req, user, user.isActive ? "user.activated" : "user.deactivated", user.isActive ? "activated" : "deactivated");
  }
  res.json(user);
}
module.exports = {
  getAssignees,
  updateStatus,
  updateRole,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
