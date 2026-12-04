async function generate(prompt, history = []) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model) {
    throw Object.assign(new Error("Configure GEMINI_API_KEY and GEMINI_MODEL in backend/.env"), { status: 503, expose: true });
  }
  let response;
  try {
    response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [...history.map(item => ({ role: item.role, parts: [{ text: item.text }] })), { role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 1024 },
        }),
        signal: AbortSignal.timeout(30000),
      },
    );
  } catch {
    throw Object.assign(new Error("Gemini could not be reached. Please retry."), { status: 503, expose: true });
  }
  if (!response.ok) {
    throw Object.assign(new Error(
      response.status === 429
        ? "Gemini request quota reached. Please retry later."
        : "Gemini rejected the request. Check the server key and model configuration.",
    ), { status: response.status === 429 ? 429 : 502, expose: true });
  }
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts
    ?.filter(part => !part.thought && typeof part.text === "string")
    .map(part => part.text).join("\n");
  if (!text) throw Object.assign(new Error("Gemini returned no text. Try rephrasing your request."), { status: 422 });
  return { text };
}
module.exports = { generate };
