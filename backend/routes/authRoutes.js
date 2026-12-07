const router = require("express").Router();
const { register, login, me, logout } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { userCreate } = require("../validation/schemas");

router.post("/register", require("../middleware/authRateLimit"), validate(userCreate), register);
router.post("/login", require("../middleware/authRateLimit"), validate(userCreate.pick({ email: true, password: true })), login);
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, me);
module.exports = router;
