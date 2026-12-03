const path = require("node:path");
const multer = require("multer");

const formats = new Map([
  [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"],
  [".png", "image/png"], [".webp", "image/webp"],
]);
const unsupported = () => Object.assign(new Error("Choose a JPG, PNG or WEBP image"), { status: 415 });
const parse = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fields: 0, parts: 2, fileSize: 2 * 1024 * 1024 + 1 },
  fileFilter(req, file, done) {
    const expected = formats.get(path.extname(file.originalname).toLowerCase());
    if (expected !== file.mimetype) return done(unsupported());
    done(null, true);
  },
}).single("image");

function readImage(req, res, next) {
  parse(req, res, async (error) => {
    if (error?.code === "LIMIT_FILE_SIZE" || req.file?.size > 2 * 1024 * 1024)
      return res.status(413).json({ error: "Maximum image size is 2 MB" });
    if (error) return res.status(error.status || 400).json({ error: error.status ? error.message : "Send one file under the image field" });
    if (!req.file?.size) return res.status(400).json({ error: "Select an image file" });
    try {
      const { fileTypeFromBuffer } = await import("file-type");
      const type = await fileTypeFromBuffer(req.file.buffer);
      if (type?.mime !== req.file.mimetype) return next(unsupported());
    } catch (error) {
      if (error.name === "EndOfStreamError" || error instanceof RangeError) return next(unsupported());
      return next(error);
    }
    next();
  });
}
module.exports = { readImage };
