const router = require("express").Router();
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { aiRateLimit } = require("../middleware/aiRateLimit");
const { aiInput, summaryInput } = require("../validation/aiSchema");
const controller = require("../controllers/aiController");

router.use(authenticate, aiRateLimit);
router.post("/summarize", validate(summaryInput), controller.summarize);
router.post("/generate", validate(aiInput), controller.generate);
module.exports = router;
