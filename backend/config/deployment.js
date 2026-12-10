function frontendOrigin() {
  const value = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  let url;
  try { url = new URL(value); } catch { throw new Error("CLIENT_ORIGIN must be a frontend origin URL"); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new Error("CLIENT_ORIGIN must contain only the frontend origin");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:")
    throw new Error("Production CLIENT_ORIGIN must use HTTPS");
  return url.origin;
}
function configureDeployment(app) {
  frontendOrigin();
  // Render terminates TLS at its reverse proxy. Trust one hop, never arbitrary chains.
  app.set("trust proxy", process.env.RENDER === "true" || process.env.TRUST_PROXY === "1" ? 1 : false);
  if (process.env.NODE_ENV === "production") app.use((req, res, next) => {
    // Render's internal health probes can use HTTP; application traffic must use HTTPS.
    if (!req.secure && !["/api/health", "/health"].includes(req.path))
      return res.status(400).json({ error: "HTTPS is required" });
    next();
  });
}
module.exports = { frontendOrigin, configureDeployment };
