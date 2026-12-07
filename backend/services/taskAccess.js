const Task = require("../model/task");
const { taskScope } = require("./access");
async function canAccessTask(user, task) {
  return Boolean(await Task.exists({ $and: [{ _id: task._id }, await taskScope(user)] }));
}
module.exports = { taskScope, canAccessTask };
