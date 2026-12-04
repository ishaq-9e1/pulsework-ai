const router = require("express").Router();
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { aiRateLimit } = require("../middleware/aiRateLimit");
const { aiInput } = require("../validation/aiSchema");
const controller = require("../controllers/aiController");

router.post("/generate", authenticate, aiRateLimit, validate(aiInput), controller.generate);
module.exports = router;
