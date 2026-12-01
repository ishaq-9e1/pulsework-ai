const mongoose = require("mongoose");
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({
        error: "Validation failed",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    req.validatedBody = result.data;
    next();
  };
}
function objectId(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    return res.status(400).json({
      error: "Invalid MongoDB ObjectId",
    });
  next();
}
function rejectOperatorKeys(req, res, next) {
  function unsafe(value) {
    if (value === null || typeof value !== "object") return false;
    return Object.entries(value).some(
      ([key, child]) =>
        key.startsWith("$") ||
        key.includes(".") ||
        ["__proto__", "constructor", "prototype"].includes(key) ||
        unsafe(child),
    );
  }
  if (unsafe(req.body) || unsafe(req.query))
    return res.status(400).json({
      error: "MongoDB operators and unsafe keys are not accepted",
    });
  next();
}
module.exports = {
  validate,
  objectId,
  rejectOperatorKeys,
};
