// who can see and change records that need Admin approval
const isAdmin = (user) => user.role === "Admin";

// works for a plain ID or a populated user
const isOwner = (user, owner) => String(owner?._id || owner) === String(user._id);

// database filter: Admin sees all; Staff sees approved records and their own
// ($nin also matches old records that have no approval field)
const visibleTo = (user) => isAdmin(user) ? {} :
  { $or: [{ approval: { $nin: ["Pending", "Rejected"] } }, { createdBy: user._id }] };

const canSee = (user, record) =>
  isAdmin(user) || !["Pending", "Rejected"].includes(record.approval) || isOwner(user, record.createdBy);

// Staff can change only what they created
const canEdit = (user, record) => isAdmin(user) || isOwner(user, record.createdBy);

// once approved, only Admin can edit
const isLocked = (user, approval) => !isAdmin(user) && approval === "Approved";

const denied = (res) => res.status(403).render("error", {
  title: "Access denied", message: "You do not have permission to do this."
});

module.exports = { isAdmin, isOwner, visibleTo, canSee, canEdit, isLocked, denied };
