const User = require("../models/User");

// middleware = a checkpoint that runs before the page
const requireLogin = async (req, res, next) => {
  // no user ID in the session = not logged in
  if (!req.session.userId) return res.redirect("/login");

  // check the account still exists and is active
  const user = await User.findById(req.session.userId);
  if (!user || !user.isActive) return req.session.destroy(() => res.redirect("/login"));

  req.user = user;               // for routes
  res.locals.currentUser = user; // for EJS pages
  next();                        // allowed, continue to the page
};

module.exports = requireLogin;