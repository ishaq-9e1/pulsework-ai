const { z } = require("zod");
const sanitizeHtml = require("sanitize-html");
const { decodeHTML } = require("entities");
const id = z.string().regex(/^[a-fA-F0-9]{24}$/, "Choose a valid record");
const text = (min, max) => z.string().max(max).transform(value =>
  decodeHTML(sanitizeHtml(decodeHTML(value), { allowedTags: [], allowedAttributes: {} }))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim())
  .pipe(z.string().min(min).max(max));
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(value + "T12:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Choose a valid date");
const ids = z.array(id).max(100).refine(values =>
  new Set(values.map(value => value.toLowerCase())).size === values.length, "Duplicate membership is not allowed");
const nonEmpty = schema => schema.refine(value => Object.keys(value).length > 0, "Supply a field to update");
const team = z.object({ name: text(2, 100), description: text(0, 2000).default(""), leader: id, members: ids.default([]) }).strict();
const project = z.object({
  name: text(2, 120), description: text(1, 2000), startDate: date, endDate: date, manager: id, teams: ids.min(1),
  status: z.enum(["Planning", "Active", "On Hold", "Completed"]).default("Planning"),
}).strict();
// Creation defaults must not overwrite fields omitted from a partial update.
const teamUpdate = nonEmpty(team.omit({ description: true, members: true }).partial().extend({
  description: text(0, 2000).optional(), members: ids.optional(),
}));
const projectUpdate = nonEmpty(project.omit({ status: true }).partial().extend({
  status: z.enum(["Planning", "Active", "On Hold", "Completed"]).optional(),
}));
module.exports = { id, text, team, project, teamUpdate, projectUpdate };
