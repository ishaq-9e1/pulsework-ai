const { databaseHooks, account, session, api, User, cloud, expectPublic } = require("./helpers.cjs");
databaseHooks();
const path = "/api/users/me/profile-image";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/t9sAAAAASUVORK5CYII=", "base64");
let user;
beforeEach(async () => {
  user = await account();
  cloud.upload.mockImplementation(async (buffer, publicId) => "https://images.example.test/" + publicId);
  cloud.destroy.mockResolvedValue(undefined);
});
const upload = (buffer = png, filename = "avatar.png") => api().post(path).set("Cookie", session(user)).attach("image", buffer, filename);

test("Multer validates a real image and stores the mocked secure URL and public ID in MongoDB", async () => {
  const response = await upload().expect(200);
  expect(cloud.upload).toHaveBeenCalledWith(png, expect.stringContaining("pulseworks/profiles/" + user.id + "/"));
  expect(response.body.profileImageUrl).toBe("https://images.example.test/" + response.body.profileImagePublicId);
  expectPublic(response.body);
  const saved = await User.findById(user.id);
  expect(saved.profileImagePublicId).toBe(response.body.profileImagePublicId);
  expect(saved.profileImageUrl).toBe(response.body.profileImageUrl);
});
test("replacement deletes the previous Cloudinary image and deletion clears MongoDB", async () => {
  const first = await upload().expect(200);
  const next = await upload().expect(200);
  expect(next.body.profileImagePublicId).not.toBe(first.body.profileImagePublicId);
  expect(cloud.destroy).toHaveBeenCalledWith(first.body.profileImagePublicId);
  await api().delete(path).set("Cookie", session(user)).expect(204);
  expect(cloud.destroy).toHaveBeenCalledWith(next.body.profileImagePublicId);
  expect((await User.findById(user.id)).profileImageUrl).toBeNull();
});
test.each([
  ["extension", Buffer.from("text"), "file.txt", 415],
  ["signature", Buffer.alloc(512), "fake.png", 415],
  ["MIME mismatch", png, { filename: "photo.jpg", contentType: "image/png" }, 415],
  ["oversized", Buffer.alloc(2 * 1024 * 1024 + 1), "large.png", 413],
])("rejects invalid %s before contacting Cloudinary", async (label, buffer, filename, status) => {
  await upload(buffer, filename).expect(status);
  expect(cloud.upload).not.toHaveBeenCalled();
  expect((await User.findById(user.id)).profileImageUrl).toBeNull();
});
test("upload and delete require authentication", async () => {
  await api().post(path).attach("image", png, "avatar.png").expect(401);
  await api().delete(path).expect(401);
  expect(cloud.upload).not.toHaveBeenCalled();
  expect(cloud.destroy).not.toHaveBeenCalled();
});
test("provider failures leave the existing image unchanged and return a safe error", async () => {
  const first = await upload().expect(200);
  cloud.upload.mockRejectedValueOnce(new Error("provider secret must never be returned"));
  const failure = await upload().expect(500);
  expect(failure.body).toEqual({ error: "Internal server error" });
  expect((await User.findById(user.id)).profileImagePublicId).toBe(first.body.profileImagePublicId);
});
test("database update failure cleans up the new Cloudinary image", async () => {
  jest.spyOn(User, "findOneAndUpdate").mockRejectedValueOnce(new Error("database unavailable"));
  await upload().expect(500);
  const publicId = cloud.upload.mock.calls[0][1];
  expect(cloud.destroy).toHaveBeenCalledWith(publicId);
  expect((await User.findById(user.id)).profileImagePublicId).toBeNull();
});
