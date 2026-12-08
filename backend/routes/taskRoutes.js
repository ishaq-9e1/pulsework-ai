const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
router.use(authenticate);
const controller = require("../controllers/taskController");
const { validate, objectId } = require("../middleware/validate");
const { taskCreate, taskUpdate } = require("../validation/schemas");
router.get("/", controller.getTasks);
router.post("/", authorize("Admin", "Manager"), validate(taskCreate), controller.createTask);
router.get("/:id/comments", objectId, require("../controllers/commentController").getComments);
router.post("/:id/comments", objectId, require("../middleware/commentRateLimit"),
  validate(require("zod").z.object({ body: require("../validation/management").text(1, 2000) }).strict()),
  require("../controllers/commentController").addComment);
router.get("/:id", objectId, controller.getTaskById);
router.put("/:id", objectId, validate(taskUpdate), controller.updateTask);
router.delete("/:id", authorize("Admin"), objectId, controller.deleteTask);
module.exports = router;
