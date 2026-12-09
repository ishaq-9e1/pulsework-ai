const { errorDetails } = require("../config/logger");
const { requestRoute } = require("./requestLogger");
function notFound(req, res) {
  res.status(404).json({ error: "Endpoint not found" });
}
function errorHandler(error, req, res, next) {
  const mappedStatus = error.code === "CLOUDINARY_AUTH_FAILED" ? 502 : error.code === 11000 ? 409
    : ["ValidationError", "CastError"].includes(error.name) || error.type === "entity.parse.failed" ? 400
    : Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
  req.app.locals.logger[mappedStatus >= 500 ? "error" : "warn"]("http.error", {
    requestId: req.requestId, method: req.method, route: requestRoute(req), status: mappedStatus, ...errorDetails(error),
  });
  if (res.headersSent) return next(new Error("Response could not be completed"));
  if (error.code === "CLOUDINARY_AUTH_FAILED")
    return res.status(502).json({ error: "Cloudinary rejected the server credentials. Check the API key and secret for this cloud." });
  if (error.code === 11000)
    return res
      .status(409)
      .json({ error: "An entry with this email already exists" });
  if (error.name === "ValidationError") {
    return res.status(400).json({
      error: "Validation failed",
      details: Object.values(error.errors).map((item) => item.message),
    });
  }
  if (error.name === "CastError")
    return res.status(400).json({ error: "Invalid field value or ID" });
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON body" });
  const status = mappedStatus;
  return res
    .status(status)
    .json({ error: status >= 500 && !error.expose ? "Internal server error" : error.message });
}
module.exports = { notFound, errorHandler };
