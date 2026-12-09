import { z } from "zod";
export const taskSchema = z.object({
  project: z.string().optional(),
  manager: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Task title must have at least 3 characters.")
    .max(120, "Use 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(1, "Please enter a description.")
    .max(2000),
  assignedTo: z.string().min(1, "Please select an employee."),
  priority: z.enum(["Low", "Medium", "High"], {
    error: "Please select a priority.",
  }),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a valid due date.")
    .refine((value) => {
      const date = new Date(value + "T12:00:00Z");
      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }, "Please choose a valid due date."),
  status: z.enum(["Pending", "In Progress", "In Review", "Completed"], {
    error: "Please select a task status.",
  }),
  projectId: z.enum(["workspace", "experience"]),
});
