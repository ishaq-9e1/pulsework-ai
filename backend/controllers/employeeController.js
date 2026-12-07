const { trusted } = require("mongoose");
const { randomUUID } = require("node:crypto");
const Employee = require("../model/employee");
const employees = [];
async function relevantEmails(req) {
  if (req.user.role === "Admin") return null;
  const Task = require("../model/task");
  const { taskScope, teamScope } = require("../services/access");
  const [assigned, teams] = await Promise.all([
    Task.find(await taskScope(req.user)).distinct("assignedTo"),
    require("../model/team").find(await teamScope(req.user)).select("members"),
  ]);
  const ids = [...assigned, ...teams.flatMap(team => team.members)];
  const users = await require("../model/user").find({ _id: trusted({ $in: ids }) }).select("email");
  return [...users.map(user => user.email), req.user.email];
}
const useMongo = () => process.env.EMPLOYEE_STORAGE !== "memory";
const validId = (req, res) => {
  if (useMongo() && !require("mongoose").isObjectIdOrHexString(req.params.id)) {
    res.status(400).json({
      error: "Invalid MongoDB ObjectId",
    });
    return false;
  }
  if (!useMongo() && !/^[0-9a-f-]{36}$/i.test(req.params.id)) {
    res.status(400).json({
      error: "Invalid employee ID",
    });
    return false;
  }
  return true;
};
async function getEmployees(req, res) {
  const emails = await relevantEmails(req);
  res.json(
    useMongo()
      ? await Employee.find(emails ? { email: trusted({ $in: emails }) } : {}).sort({
          createdAt: -1,
        })
      : employees.filter(employee => !emails || emails.includes(employee.email)),
  );
}
async function getEmployeeById(req, res) {
  if (!validId(req, res)) return;
  const employee = useMongo()
    ? await Employee.findById(req.params.id)
    : employees.find((item) => item.id === req.params.id);
  if (!employee)
    return res.status(404).json({
      error: "Employee not found",
    });
  const emails = await relevantEmails(req);
  if (emails && !emails.includes(employee.email))
    return res.status(403).json({ error: "This employee is not assigned to your team or tasks" });
  res.json(employee);
}
async function createEmployee(req, res) {
  if (useMongo())
    return res.status(201).json(await Employee.create(req.validatedBody));
  if (employees.some((item) => item.email === req.validatedBody.email))
    return res.status(409).json({
      error: "Email already exists",
    });
  const id = randomUUID();
  const employee = {
    id,
    _id: id,
    ...req.validatedBody,
  };
  employees.push(employee);
  res.status(201).json(employee);
}
async function updateEmployee(req, res) {
  if (!validId(req, res)) return;
  if (useMongo()) {
    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      req.validatedBody,
      {
        returnDocument: "after",
        runValidators: true,
      },
    );
    if (!employee)
      return res.status(404).json({
        error: "Employee not found",
      });
    return res.json(employee);
  }
  const employee = employees.find((item) => item.id === req.params.id);
  if (!employee)
    return res.status(404).json({
      error: "Employee not found",
    });
  if (
    req.validatedBody.email &&
    employees.some(
      (item) =>
        item.id !== employee.id && item.email === req.validatedBody.email,
    )
  )
    return res.status(409).json({
      error: "Email already exists",
    });
  Object.assign(employee, req.validatedBody);
  res.json(employee);
}
async function deleteEmployee(req, res) {
  if (!validId(req, res)) return;
  if (useMongo()) {
    if (!(await Employee.findByIdAndDelete(req.params.id)))
      return res.status(404).json({
        error: "Employee not found",
      });
  } else {
    const index = employees.findIndex((item) => item.id === req.params.id);
    if (index === -1)
      return res.status(404).json({
        error: "Employee not found",
      });
    employees.splice(index, 1);
  }
  res.json({
    message: "Employee deleted successfully",
  });
}
module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};
