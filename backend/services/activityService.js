const { randomUUID } = require("node:crypto");
const { trusted } = require("mongoose");
const Activity = require("../model/activity");
const User = require("../model/user");
const Team = require("../model/team");
const Project = require("../model/project");
const { room } = require("../realtime/server");
const uniqueIds = values => [...new Set(values.filter(Boolean).map(value => String(value._id || value)))];
const teamUsers = team => team ? uniqueIds([team.leader, ...team.members]) : [];
async function projectUsers(project) {
  if (!project) return [];
  const teams = await Team.find({ _id: trusted({ $in: project.teams }) }).select("leader members");
  return uniqueIds([project.manager, ...teams.flatMap(teamUsers)]);
}
async function taskUsers(task, includeTeam = true) {
  const project = includeTeam && task.project ? await Project.findById(task.project._id || task.project) : null;
  return uniqueIds([task.assignedTo, task.manager, ...await projectUsers(project)]);
}
function activityDto(activity, userId) {
  const entry = activity.toObject();
  return {
    _id: String(entry._id), type: entry.type, message: entry.message,
    performedBy: { _id: entry.performedBy?._id ? String(entry.performedBy._id) : null, fullName: entry.performedBy?.fullName || entry.performedByName },
    targetUser: entry.targetUser ? String(entry.targetUser) : null,
    targetTeam: entry.targetTeam ? String(entry.targetTeam) : null,
    project: entry.project ? String(entry.project) : null,
    task: entry.task ? String(entry.task) : null,
    createdAt: entry.createdAt,
    read: (entry.readBy || []).some(id => String(id) === String(userId)),
  };
}
async function recordActivity(req, { type, message, recipients = [], performedBy = req.user, targetUser, targetTeam, project, task }) {
  // One persisted event per request; overlapping team/project memberships cannot duplicate delivery.
  req.activityEventKey ||= randomUUID();
  const admins = await User.find({ role: "Admin", isActive: trusted({ $ne: false }) }).select("_id");
  const candidates = uniqueIds([...recipients, ...admins, performedBy._id]);
  const active = await User.find({ _id: trusted({ $in: candidates }), isActive: trusted({ $ne: false }) }).select("+authVersion");
  const visibleTo = active.map(user => user.id);
  const notify = visibleTo.filter(id => id !== String(performedBy._id));
  let activity;
  try {
    activity = await Activity.create({ eventKey: req.activityEventKey, type, message,
      performedBy: performedBy._id, performedByName: performedBy.fullName, targetUser, targetTeam, project, task, recipients: notify, visibleTo });
  } catch (error) {
    if (error.code === 11000) return Activity.findOne({ eventKey: req.activityEventKey });
    throw error;
  }
  await activity.populate({ path: "performedBy", select: "fullName" });
  const io = req.app.get("io");
  if (io) {
    for (const user of active) {
      for (const id of io.sockets.adapter.rooms.get(room(user.id)) || []) {
        const socket = io.sockets.sockets.get(id);
        if (socket && (socket.data.version !== (user.authVersion || 0) || socket.data.role !== user.role || socket.data.expiresAt <= Date.now())) {
          socket.emit("session:ended", { reason: "permissions-changed" });
          socket.disconnect(true);
        }
      }
    }
    // Socket.IO unions these private rooms, so a socket receives the event once.
    if (visibleTo.length) io.to(visibleTo.map(room)).emit("activity:new", activityDto(activity));
  }
  return activity;
}
function changedFields(previous, current, fields) {
  const value = item => item instanceof Date ? item.toISOString() : item == null ? "" : String(item._id || item);
  return fields.filter(field => value(previous[field]) !== value(current[field]));
}
module.exports = { recordActivity, activityDto, teamUsers, projectUsers, taskUsers, uniqueIds, changedFields };
