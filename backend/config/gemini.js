function geminiConfig() {
  const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL;
  if (!key || !model) throw Object.assign(new Error("The AI service is not configured on the server"), { status: 503, expose: true });
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw Object.assign(new Error("The AI model setting is invalid"), { status: 503, expose: true });
  return { key, model };
}
module.exports = { geminiConfig };
