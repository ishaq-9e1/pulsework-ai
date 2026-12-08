const { trusted } = require("mongoose");
const { z } = require("zod");
const Activity = require("../model/activity");
const { listQuery } = require("../services/listQuery");
const { activityDto } = require("../services/activityService");
const { room } = require("../realtime/server");
const unreadFilter = id => ({ recipients: id, readBy: trusted({ $ne: id }) });
async function entries(req, res, notifications) {
  const q = listQuery(req.query, { unread: z.enum(["true", "false"]).optional() });
  const filter = notifications ? { recipients: req.user._id } : { visibleTo: req.user._id };
  if (notifications && q.unread === "true") filter.readBy = trusted({ $ne: req.user._id });
  const [records, total, unreadCount] = await Promise.all([
    Activity.find(filter).select("+readBy").populate({ path: "performedBy", select: "fullName" })
      .sort({ createdAt: -1, _id: -1 }).skip((q.page - 1) * q.limit).limit(q.limit),
    Activity.countDocuments(filter), Activity.countDocuments(unreadFilter(req.user._id)),
  ]);
  res.json({ data: records.map(entry => activityDto(entry, req.user.id)), total, unreadCount,
    page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}
async function getActivities(req, res) { return entries(req, res, false); }
async function getNotifications(req, res) { return entries(req, res, true); }
async function readNotification(req, res) {
  const entry = await Activity.findOneAndUpdate({ _id: req.params.id, recipients: req.user._id },
    { $addToSet: { readBy: req.user._id } }, { returnDocument: "after" });
  if (!entry) return res.status(404).json({ error: "Notification not found" });
  req.app.get("io")?.to(room(req.user.id)).emit("notifications:read", { id: entry.id });
  res.sendStatus(204);
}
async function readAll(req, res) {
  await Activity.updateMany({ ...unreadFilter(req.user._id), createdAt: trusted({ $lte: new Date() }) },
    { $addToSet: { readBy: req.user._id } });
  req.app.get("io")?.to(room(req.user.id)).emit("notifications:read", { all: true });
  res.sendStatus(204);
}
module.exports = { getActivities, getNotifications, readNotification, readAll };
