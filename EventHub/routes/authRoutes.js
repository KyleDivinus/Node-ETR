// a router groups related URLs
const router = require("express").Router();
const { showLogin, login, logout } = require("../controllers/authController");

router.get("/login", showLogin); // GET = open the page
router.post("/login", login);    // POST = submit the form
router.post("/logout", logout);

module.exports = router;