const router = require("express").Router();
const multer = require("multer"); // reads uploaded files
const requireLogin = require("../middleware/auth");
const requireRole = require("../middleware/role");
const c = require("../controllers/eventController");

// keeps the upload in memory, 2 MB at most
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

// reads the form and picture; upload problems are passed to the controller
const uploadImage = (req, res, next) => upload.single("image")(req, res, (err) => {
  if (err) req.uploadError = err.code === "LIMIT_FILE_SIZE" ? "The picture must be 2 MB or smaller." : "Picture upload failed.";
  next();
});

router.use(requireLogin); // every event page needs login

router.get("/", c.listEvents);
router.get("/new", c.newEvent);
router.post("/", uploadImage, c.createEvent);
router.get("/:id", c.showEvent);
router.get("/:id/image", c.showImage);   // sends the picture
router.get("/:id/edit", c.editEvent);
router.post("/:id", uploadImage, c.updateEvent);
router.post("/:id/approval", requireRole("Admin"), c.setApproval); // Admin only
router.post("/:id/delete", requireRole("Admin"), c.deleteEvent);   // Admin only

module.exports = router;