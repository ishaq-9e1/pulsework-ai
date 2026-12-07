const mongoose = require("mongoose");
const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    projectId: { type: String, enum: ["workspace", "experience"], default: "workspace" },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["Pending", "In Progress", "In Review", "Completed"],
      default: "Pending",
    },
  },
  { timestamps: true, versionKey: false },
);
module.exports = mongoose.model("Task", taskSchema);
