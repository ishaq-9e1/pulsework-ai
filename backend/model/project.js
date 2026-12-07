const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  manager: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  teams: [{ type: mongoose.Schema.Types.ObjectId, ref: "Team" }],
  status: { type: String, enum: ["Planning", "Active", "On Hold", "Completed"], default: "Planning" },
}, { timestamps: true, versionKey: false });
module.exports = mongoose.model("Project", schema);
