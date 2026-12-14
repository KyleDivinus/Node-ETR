const User = require("../models/User");

// shows the login page
const showLogin = (req, res) => {
  // already logged in? go to the dashboard
  if (req.session.userId) return res.redirect("/");
  res.render("auth/login", { title: "Login", error: null });
};

// runs when the login form is submitted
const login = async (req, res, next) => {
  // req.body holds what was typed in the form
  const username = String(req.body.username || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  // find the user, and include the hidden password hash
  const user = await User.findOne({ username }).select("+passwordHash");

  // bcrypt compares the typed password with the hash (no decrypting)
  const valid = user && user.isActive && (await user.comparePassword(password));

  // 401 = not authorized. Same message so hackers can't guess usernames
  if (!valid) return res.status(401).render("auth/login", { title: "Login", error: "Invalid username or password." });

  // make a fresh session ID for safety
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = user.id; // this remembers who logged in
    res.redirect("/");
  });
};

// ends the session
const logout = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("connect.sid"); // remove the cookie from the browser
    res.redirect("/login");
  });
};

module.exports = { showLogin, login, logout };