const mongoose = require("mongoose");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const { isAdmin, visibleTo, canSee, canEdit, isLocked, denied } = require("../utils/approval");

const STATUSES = ["Draft", "Open", "Closed", "Completed", "Cancelled"];
const PER_PAGE = 5; // events shown on each page

// keeps only the fields the form is allowed to change
const pickFields = ({ title, description, venue, startDate, endDate, capacity, status }) =>
  ({ title, description, venue, startDate, endDate, capacity, status });

// makes special characters safe inside a search pattern
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// turns Mongoose errors into readable messages
const getMessages = (err) => Object.values(err.errors).map((e) =>
  e.name === "CastError" ? `Invalid value for ${e.path}.` : e.message);

const notFound = (res) => res.status(404).render("error", { title: "Not found", message: "Event not found." });

// finds the event in the URL, or gives null if the ID is nonsense
const findEvent = (id) => (mongoose.isValidObjectId(id) ? Event.findById(id) : null);

// one form is used for both adding and editing
const showForm = (res, event, errors = []) =>
  res.status(errors.length ? 400 : 200).render("events/form", {
    title: event._id && !event.isNew ? "Edit Event" : "New Event",
    event, errors, STATUSES
  });

// READ: list with search, filter, sort and pages
const listEvents = async (req, res) => {
  // req.query = the values after ? in the URL
  const q = String(req.query.q || "").trim();
  const status = STATUSES.includes(req.query.status) ? req.query.status : "";
  const sort = ["oldest", "title"].includes(req.query.sort) ? req.query.sort : "newest";

  const filter = {};
  // search title OR venue, ignoring capital letters ("i")
  if (q) filter.$or = ["title", "venue"].map((field) => ({ [field]: { $regex: escapeRegex(q), $options: "i" } }));
  if (status) filter.status = status;

  // hide other people's unapproved events from Staff
  const where = { $and: [filter, visibleTo(req.user)] };

  // 1 = ascending, -1 = descending
  const order = { newest: { startDate: -1 }, oldest: { startDate: 1 }, title: { title: 1 } }[sort];

  // pagination: count, then skip the earlier pages
  const total = await Event.countDocuments(where);
  const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), pages);
  const events = await Event.find(where).sort(order).skip((page - 1) * PER_PAGE).limit(PER_PAGE);

  res.render("events/index", { title: "Events", events, q, status, sort, page, pages, STATUSES });
};

// shows an empty form
const newEvent = (req, res) => showForm(res, {});

// CREATE
const createEvent = async (req, res) => {
  const event = new Event({ ...pickFields(req.body), createdBy: req.user._id });
  event.approval = isAdmin(req.user) ? "Approved" : "Pending";
  try {
    await event.save(); // validation happens here
  } catch (err) {
    if (err.name !== "ValidationError") throw err;
    return showForm(res, event, getMessages(err));
  }
  req.session.flash = { type: "success", text: isAdmin(req.user) ? "Event created." : "Event submitted for Admin approval." }; // one-time message
  res.redirect(`/events/${event.id}`);
};

// READ: one event
const showEvent = async (req, res) => {
  const query = findEvent(req.params.id);
  // populate swaps the user ID for the user's name
  const event = query && (await query.populate("createdBy", "fullName"));
  if (!event || !canSee(req.user, event)) return notFound(res);
  res.render("events/show", { title: event.title, event, editable: canEdit(req.user, event) && !isLocked(req.user, event.approval) });
};

// shows the form filled with the current values
const editEvent = async (req, res) => {
  const event = await findEvent(req.params.id);
  if (!event || !canSee(req.user, event)) return notFound(res);
  if (!canEdit(req.user, event) || isLocked(req.user, event.approval)) return denied(res);
  showForm(res, event);
};

// UPDATE
const updateEvent = async (req, res) => {
  const event = await findEvent(req.params.id);
  if (!event || !canSee(req.user, event)) return notFound(res);
  if (!canEdit(req.user, event) || isLocked(req.user, event.approval)) return denied(res);
  event.set(pickFields(req.body));
  if (!isAdmin(req.user)) event.approval = "Pending"; // Staff changes need approval again
  try {
    await event.save();
  } catch (err) {
    if (err.name !== "ValidationError") throw err;
    return showForm(res, event, getMessages(err));
  }
  req.session.flash = { type: "success", text: isAdmin(req.user) ? "Event updated." : "Changes submitted for Admin approval." };
  res.redirect(`/events/${event.id}`);
};

// Admin approves or rejects
const setApproval = async (req, res) => {
  const event = await findEvent(req.params.id);
  if (!event) return notFound(res);
  const { approval } = req.body;
  if (["Approved", "Rejected"].includes(approval)) {
    await Event.updateOne({ _id: event._id }, { approval });
    req.session.flash = { type: "success", text: `Event ${approval.toLowerCase()}.` };
  }
  res.redirect(`/events/${event.id}`);
};

// DELETE
const deleteEvent = async (req, res) => {
  const event = await findEvent(req.params.id);
  if (!event) return notFound(res);

  // don't delete events that people registered for
  if (await Registration.exists({ event: event._id })) {
    req.session.flash = { type: "danger", text: "This event has registrations. Set it to Cancelled instead." };
    return res.redirect(`/events/${event.id}`);
  }
  await event.deleteOne();
  req.session.flash = { type: "success", text: "Event deleted." };
  res.redirect("/events");
};

module.exports = { listEvents, newEvent, createEvent, showEvent, editEvent, updateEvent, setApproval, deleteEvent };