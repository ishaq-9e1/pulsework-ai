const router = require("express").Router();
router.get("/", require("../middleware/auth").authenticate, require("../controllers/dashboardController").getDashboard);
module.exports = router;
