const router = require("express").Router();
const requireLogin = require("../middleware/auth");
const requireRole = require("../middleware/role");
const c = require("../controllers/registrationController");

router.use(requireLogin); // login needed for everything here

// all of these start with /registrations
router.get("/", c.listRegistrations);
router.get("/new", c.newRegistration);   // must be above /:id
router.post("/", c.createRegistration);
router.get("/:id", c.showRegistration);
router.get("/:id/edit", c.editRegistration);
router.post("/:id", c.updateRegistration);
router.post("/:id/status", c.changeStatus); // Admin and Staff
router.post("/:id/delete", requireRole("Admin"), c.deleteRegistration); // Admin only

module.exports = router;
