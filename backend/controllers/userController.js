const User = require("../model/user");
const { trusted } = require("mongoose");
const Task = require("../model/task");
async function getUsers(req, res) {
  res.json(
    await User.find().sort({
      createdAt: -1,
    }),
  );
}
async function getUserById(req, res) {
  const user = await User.findById(req.params.id);
  if (!user)
    return res.status(404).json({
      error: "User not found",
    });
  res.json(user);
}
async function createUser(req, res) {
  res.status(201).json(await User.create(req.validatedBody));
}
async function updateUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user)
    return res.status(404).json({
      error: "User not found",
    });
  Object.assign(user, req.validatedBody);
  await user.save();
  res.json(user);
}
async function deleteUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user)
    return res.status(404).json({
      error: "User not found",
    });
  if (
    await Task.exists({
      assignedTo: user._id,
    })
  )
    return res.status(409).json({
      error: "Reassign or delete this user's tasks before deleting the user",
    });
  const deleted = await User.deleteOne({
    _id: user._id, profileImagePublicId: null, "pendingImageDeletes.0": trusted({ $exists: false }),
  });
  if (!deleted.deletedCount)
    return res.status(409).json({ error: "Delete your profile image before deleting your account" });
  res.json({
    message: "User deleted successfully",
  });
}
module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
