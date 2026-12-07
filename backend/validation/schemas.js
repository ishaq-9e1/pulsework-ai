const { z } = require("zod");
const text = (minimum, maximum) =>
  z
    .string()
    .trim()
    .min(minimum)
    .max(maximum)
    .refine(
      (value) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value),
      "HTML markup and control characters are not accepted",
    );
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z
  .string()
  .min(8)
  .max(72)
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 UTF-8 bytes",
  );
const id = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "A valid user ObjectId is required");
const nonEmpty = (schema) =>
  schema.refine(
    (data) => Object.keys(data).length > 0,
    "Supply at least one field",
  );
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date in YYYY-MM-DD format")
  .refine((value) => {
    const parsed = new Date(value + "T12:00:00Z");
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date");
const employeeCreate = z
  .object({
    name: text(2, 100),
    email,
  })
  .strict();
const userCreate = z
  .object({
    fullName: text(2, 100),
    email,
    password,
    role: z.literal("Employee").default("Employee"),
  })
  .strict();
const userUpdate = nonEmpty(
  z
    .object({
      fullName: text(2, 100).optional(),
      email: email.optional(),
      password: password.optional(),
    })
    .strict(),
);
const taskFields = z
  .object({
    title: text(3, 120),
    description: text(1, 2000),
    projectId: z.enum(["workspace", "experience"]).optional(),
    project: id.nullable().optional(),
    manager: id.nullable().optional(),
    assignedTo: id,
    priority: z.enum(["Low", "Medium", "High"]),
    dueDate: date,
    status: z.enum(["Pending", "In Progress", "In Review", "Completed"]),
  })
  .strict();
const taskCreate = taskFields.extend({
  priority: taskFields.shape.priority.default("Medium"),
  status: taskFields.shape.status.default("Pending"),
});
module.exports = {
  employeeCreate,
  employeeUpdate: nonEmpty(employeeCreate.partial()),
  userCreate,
  userUpdate,
  adminUserUpdate: nonEmpty(z.object({ fullName: text(2, 100).optional(), email: email.optional(), password: password.optional(), role: z.enum(["Admin", "Manager", "Employee"]).optional() }).strict()),
  adminUserCreate: userCreate.extend({ role: z.enum(["Admin", "Manager", "Employee"]).default("Employee") }),
  accountStatus: z.object({ isActive: z.boolean() }).strict(),
  userRoleUpdate: z.object({ role: z.enum(["Admin", "Manager", "Employee"]) }).strict(),
  taskCreate,
  taskUpdate: nonEmpty(taskFields.partial()),
};
