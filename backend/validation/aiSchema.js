const { z } = require("zod");
const sanitizeHtml = require("sanitize-html");
const { decodeHTML } = require("entities");

function plainText(value) {
  const normalized = decodeHTML(value).normalize("NFC").replace(/\r\n?/g, "\n");
  const text = sanitizeHtml(normalized, {
    allowedTags: [],
    allowedAttributes: {},
    nonTextTags: ["script", "style", "textarea", "option", "iframe", "object"],
  });
  return decodeHTML(text)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .trim();
}
const text = (maximum) => z.string().max(maximum).transform(plainText)
  .pipe(z.string().min(1, "Enter a message containing text.").max(maximum));
const message = z.object({
  role: z.enum(["user", "model"]),
  text: text(12000),
}).strict();
const aiInput = z.object({
  prompt: text(4000),
  history: z.array(message).max(6).default([]),
}).strict()
  .refine(data => Buffer.byteLength(JSON.stringify(data.history)) <= 10000, "Chat context is too large")
  .refine(data => data.history.length % 2 === 0 && data.history.every((item, index) =>
    item.role === (index % 2 === 0 ? "user" : "model")), "Invalid chat history");
const summaryInput = z.object({ description: text(12000) }).strict();
module.exports = { aiInput, summaryInput };
