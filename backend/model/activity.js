const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  eventKey: { type: String, required: true, unique: true },
  type: { type: String, required: true, maxlength: 60 },
  message: { type: String, required: true, maxlength: 500 },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  performedByName: { type: String, required: true, maxlength: 100 },
  targetUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  targetTeam: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
  task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
  recipients: { type: [mongoose.Schema.Types.ObjectId], ref: "User", select: false, default: [] },
  visibleTo: { type: [mongoose.Schema.Types.ObjectId], ref: "User", select: false, default: [] },
  readBy: { type: [mongoose.Schema.Types.ObjectId], ref: "User", select: false, default: [] },
}, { timestamps: true, versionKey: false });
schema.index({ visibleTo: 1, createdAt: -1 });
schema.index({ recipients: 1, createdAt: -1 });
module.exports = mongoose.model("Activity", schema);
