const router = require("express").Router();
const { z } = require("zod");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const controller = require("../controllers/aiController");

const input = z.object({ prompt: z.string().trim().min(1).max(4000) }).strict();
router.post("/generate", authenticate, validate(input), controller.generate);
module.exports = router;
