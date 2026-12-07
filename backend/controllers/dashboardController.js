const { trusted } = require("mongoose");
const Task = require("../model/task");
const User = require("../model/user");
const Team = require("../model/team");
const Project = require("../model/project");
const { projectScope, teamScope, taskScope } = require("../services/access");
const { progress } = require("./projectController");
async function getDashboard(req, res) {
  const [tasks, teams, projects] = await Promise.all([
    Task.find(await taskScope(req.user)).populate({ path: "assignedTo", select: "fullName" }),
    Team.find(await teamScope(req.user)), Project.find(await projectScope(req.user)),
  ]);
  const ids = [...new Set([req.user.id, ...teams.flatMap(team => team.members.map(String)), ...tasks.map(task => String(task.assignedTo?._id || ""))])];
  const userFilter = req.user.role === "Admin" ? {} : { _id: trusted({ $in: ids.filter(Boolean) }) };
  const [totalUsers, activeUsers] = await Promise.all([
    User.countDocuments(userFilter), User.countDocuments({ ...userFilter, isActive: trusted({ $ne: false }) }),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const status = Object.fromEntries(["Pending", "In Progress", "In Review", "Completed"].map(value =>
    [value, tasks.filter(task => task.status === value).length]));
  res.json({
    totalUsers, activeUsers, totalTeams: teams.length, totalProjects: projects.length,
    activeProjects: projects.filter(project => project.status === "Active").length,
    completedProjects: projects.filter(project => project.status === "Completed").length,
    taskStatus: status, totalTasks: tasks.length,
    assignedTasks: tasks.filter(task => String(task.assignedTo?._id) === req.user.id).length,
    overdueTasks: tasks.filter(task => task.status !== "Completed" && task.dueDate.toISOString().slice(0, 10) < today).length,
    projects: await progress(projects),
    upcoming: tasks.filter(task => task.status !== "Completed").sort((a, b) => a.dueDate - b.dueDate).slice(0, 5),
  });
}
module.exports = { getDashboard };
