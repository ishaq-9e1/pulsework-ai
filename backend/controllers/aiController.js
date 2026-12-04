const gemini = require("../services/geminiService");

async function generate(req, res) {
  const result = await gemini.generate(req.validatedBody.prompt, req.validatedBody.history);
  res.json(result);
}
module.exports = { generate };
