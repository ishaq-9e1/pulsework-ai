const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: { type: String, required: true, minlength: 8, select: false },
    profileImageUrl: { type: String, default: null },
    profileImagePublicId: { type: String, default: null },
    pendingImageDeletes: { type: [String], select: false, default: [] },
    role: { type: String, enum: ["Employee", "Manager"], default: "Employee" },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(doc, result) {
        delete result.password;
        delete result.pendingImageDeletes;
        return result;
      },
    },
  },
);
userSchema.pre("save", async function () {
  if (this.isModified("password"))
    this.password = await bcrypt.hash(this.password, 12);
});
module.exports = mongoose.model("User", userSchema);
