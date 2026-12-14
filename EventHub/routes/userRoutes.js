const router = require("express").Router();
const requireLogin = require("../middleware/auth");
const requireRole = require("../middleware/role");
const c = require("../controllers/userController");

// login first, then only Admin may pass
router.use(requireLogin, requireRole("Admin"));

// all of these start with /users
router.get("/", c.listUsers);
router.get("/new", c.newUser);
router.post("/", c.createUser);
router.get("/:id/edit", c.editUser);
router.post("/:id", c.updateUser);
router.post("/:id/delete", c.deleteUser);

module.exports = router;
