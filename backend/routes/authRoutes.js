const router = require("express").Router();
const { register, login, me } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { userCreate } = require("../validation/schemas");

router.post("/register", validate(userCreate), register);
router.post("/login", validate(userCreate.pick({ email: true, password: true })), login);
router.get("/me", authenticate, me);
module.exports = router;
