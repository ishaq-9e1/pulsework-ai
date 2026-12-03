const { randomUUID } = require("node:crypto");
const User = require("../model/user");
const cloud = require("../config/cloudinary");

async function cleanup(userId) {
  const user = await User.findById(userId).select("+pendingImageDeletes");
  for (const id of user?.pendingImageDeletes || []) {
    await cloud.destroy(id);
    await User.updateOne({ _id: userId }, { $pull: { pendingImageDeletes: id } });
  }
}

async function replace(req, res) {
  const id = req.user.id;
  await cleanup(id);
  const previous = req.user.profileImagePublicId || null;
  const publicId = "pulseworks/profiles/" + id + "/" + randomUUID();
  const url = await cloud.upload(req.file.buffer, publicId);
  const changes = { $set: { profileImagePublicId: publicId, profileImageUrl: url } };
  if (previous) changes.$addToSet = { pendingImageDeletes: previous };
  let updated;
  try {
    updated = await User.findOneAndUpdate({ _id: id, profileImagePublicId: previous }, changes, { returnDocument: "after" });
  } catch (error) {
    const current = await User.findById(id);
    if (current?.profileImagePublicId !== publicId) await cloud.destroy(publicId);
    throw error;
  }
  if (!updated) {
    await cloud.destroy(publicId);
    return res.status(409).json({ error: "Profile changed. Retry the upload." });
  }
  await cleanup(id);
  res.json(updated);
}

async function remove(req, res) {
  const previous = req.user.profileImagePublicId;
  if (previous) {
    const result = await User.updateOne({ _id: req.user.id, profileImagePublicId: previous }, {
      $set: { profileImagePublicId: null, profileImageUrl: null },
      $addToSet: { pendingImageDeletes: previous },
    });
    if (!result.matchedCount) return res.status(409).json({ error: "Profile changed. Retry deletion." });
  }
  await cleanup(req.user.id);
  res.sendStatus(204);
}

module.exports = { replace, remove };
