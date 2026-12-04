const gemini = require("../services/geminiService");

async function generate(req, res) {
  const result = await gemini.generate(req.validatedBody.prompt);
  res.json(result);
}
module.exports = { generate };
