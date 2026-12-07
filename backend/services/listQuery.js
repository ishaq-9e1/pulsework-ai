const { z } = require("zod");
const { trusted } = require("mongoose");
const { fail } = require("./access");
function listQuery(raw, extra = {}) {
  const parsed = z.object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).default(""),
    ...extra,
  }).strict().safeParse(raw);
  if (!parsed.success) throw fail(400, "Invalid search, filters or pagination");
  return parsed.data;
}
function searchFilter(search, fields) {
  if (!search) return {};
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return { $or: fields.map(field => ({ [field]: trusted({ $regex: escaped, $options: "i" }) })) };
}
async function list(Model, filter, query, populate, paged) {
  const cursor = Model.find(filter).sort({ createdAt: -1, _id: -1 }).populate(populate || []);
  if (!paged) return cursor;
  const [data, total] = await Promise.all([
    cursor.skip((query.page - 1) * query.limit).limit(query.limit), Model.countDocuments(filter),
  ]);
  return { data, total, page: query.page, limit: query.limit, pages: Math.max(1, Math.ceil(total / query.limit)) };
}
const paged = req => req.query.page !== undefined || req.query.limit !== undefined;
module.exports = { listQuery, searchFilter, list, paged };
