const router = require("express").Router();
const requireLogin = require("../middleware/auth");
const requireRole = require("../middleware/role");
const c = require("../controllers/participantController");

router.use(requireLogin); // login needed for everything here

// all of these start with /participants
router.get("/", c.listParticipants);
router.get("/new", c.newParticipant);
router.post("/", c.createParticipant);
router.get("/:id", c.showParticipant);
router.get("/:id/edit", c.editParticipant);
router.post("/:id", c.updateParticipant);
router.post("/:id/approval", requireRole("Admin"), c.setApproval); // Admin only
router.post("/:id/delete", requireRole("Admin"), c.deleteParticipant); // Admin only

module.exports = router;