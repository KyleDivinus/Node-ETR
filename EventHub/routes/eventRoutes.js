const router = require("express").Router();
const requireLogin = require("../middleware/auth");
const requireRole = require("../middleware/role");
const c = require("../controllers/eventController");

router.use(requireLogin); // every event page needs login

// all of these start with /events
router.get("/", c.listEvents);
router.get("/new", c.newEvent);          // must be above /:id
router.post("/", c.createEvent);
router.get("/:id", c.showEvent);         // :id = the event's ID
router.get("/:id/edit", c.editEvent);
router.post("/:id", c.updateEvent);
router.post("/:id/approval", requireRole("Admin"), c.setApproval); // Admin only
router.post("/:id/delete", requireRole("Admin"), c.deleteEvent); // Admin only

module.exports = router;