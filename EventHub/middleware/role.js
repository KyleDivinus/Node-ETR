// example: requireRole("Admin") lets only admins pass
const requireRole = (...roles) => (req, res, next) => {
  // is the user's role in the allowed list?
  if (roles.includes(req.user.role)) return next();

  // 403 means "forbidden"
  res.status(403).render("error", { title: "Access denied", message: "You do not have permission to do this." });
};

module.exports = requireRole;