const mongoose = require("mongoose");
const Event = require("../models/Event");
const EventImage = require("../models/EventImage");
const Registration = require("../models/Registration");
const { isAdmin, visibleTo, canSee, canEdit, isLocked, denied } = require("../utils/approval");

const STATUSES = ["Draft", "Open", "Closed", "Completed", "Cancelled"];
const PER_PAGE = 5; // events per page

// keeps only the fields the form is allowed to change
const pickFields = ({ title, description, venue, startDate, endDate, capacity, status }) =>
  ({ title, description, venue, startDate, endDate, capacity, status });

// makes special characters safe inside a search pattern
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// turns Mongoose errors into readable messages
const getMessages = (err) => Object.values(err.errors).map((e) =>
  e.name === "CastError" ? `Invalid value for ${e.path}.` : e.message);

const notFound = (res) => res.status(404).render("error", { title: "Not found", message: "Event not found." });

const findEvent = (id) => (mongoose.isValidObjectId(id) ? Event.findById(id) : null);

// checks the first bytes to find the real file type (a renamed file won't pass)
const imageType = (buffer) => {
  const hex = buffer.toString("hex", 0, 12);
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("89504e470d0a1a0a")) return "image/png";
  if (hex.startsWith("52494646") && hex.endsWith("57454250")) return "image/webp";
  return null;
};

// problems with the uploaded picture, if any
const imageErrors = (req) => {
  if (req.uploadError) return [req.uploadError];
  if (req.file && !imageType(req.file.buffer)) return ["The picture must be a JPG, PNG or WEBP file."];
  return [];
};

// adds the picture or replaces the old one (does nothing if none was chosen)
const saveImage = async (file, eventId) => {
  if (!file) return;
  await EventImage.updateOne(
    { event: eventId },
    { data: file.buffer, contentType: imageType(file.buffer) },
    { upsert: true } // create it if it doesn't exist
  );
};

// one form for adding and editing
const showForm = (res, event, errors = []) =>
  res.status(errors.length ? 400 : 200).render("events/form", {
    title: event._id && !event.isNew ? "Edit Event" : "New Event",
    event, errors, STATUSES
  });

// list with search, filter, sort and pages
const listEvents = async (req, res) => {
  const q = String(req.query.q || "").trim();
  const status = STATUSES.includes(req.query.status) ? req.query.status : "";
  const sort = ["oldest", "title"].includes(req.query.sort) ? req.query.sort : "newest";

  const filter = {};
  if (q) filter.$or = ["title", "venue"].map((field) => ({ [field]: { $regex: escapeRegex(q), $options: "i" } }));
  if (status) filter.status = status;

  // hides other people's unapproved events from Staff
  const where = { $and: [filter, visibleTo(req.user)] };
  const order = { newest: { startDate: -1 }, oldest: { startDate: 1 }, title: { title: 1 } }[sort];

  const total = await Event.countDocuments(where);
  const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), pages);
  const events = await Event.find(where).sort(order).skip((page - 1) * PER_PAGE).limit(PER_PAGE);

  res.render("events/index", { title: "Events", events, q, status, sort, page, pages, STATUSES });
};

const newEvent = (req, res) => showForm(res, {});

// CREATE
const createEvent = async (req, res) => {
  const event = new Event({ ...pickFields(req.body), createdBy: req.user._id });
  event.approval = isAdmin(req.user) ? "Approved" : "Pending";

  // check the picture before saving anything
  const errors = imageErrors(req);
  if (errors.length) return showForm(res, event, errors);
  try {
    await event.save();
  } catch (err) {
    if (err.name !== "ValidationError") throw err;
    return showForm(res, event, getMessages(err));
  }
  await saveImage(req.file, event._id);
  req.session.flash = { type: "success", text: isAdmin(req.user) ? "Event created." : "Event submitted for Admin approval." };
  res.redirect(`/events/${event.id}`);
};

// READ one event
const showEvent = async (req, res) => {
  const query = findEvent(req.params.id);
  const event = query && (await query.populate("createdBy", "fullName"));
  if (!event || !canSee(req.user, event)) return notFound(res);
  // only checks that a picture exists, without loading it
  const image = await EventImage.findOne({ event: event._id }).select("updatedAt");
  res.render("events/show", { title: event.title, event, image, editable: canEdit(req.user, event) && !isLocked(req.user, event.approval) });
};

// sends the picture, only to users allowed to see the event
const showImage = async (req, res) => {
  const event = await findEvent(req.params.id);
  if (!event || !canSee(req.user, event)) return notFound(res);
  const image = await EventImage.findOne({ event: event._id });
  if (!image) return notFound(res);
  res.set("X-Content-Type-Options", "nosniff").type(image.contentType).send(image.data);
};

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

  const errors = imageErrors(req);
  if (errors.length) return showForm(res, event, errors);
  try {
    await event.save();
  } catch (err) {
    if (err.name !== "ValidationError") throw err;
    return showForm(res, event, getMessages(err));
  }
  await saveImage(req.file, event._id);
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

  if (await Registration.exists({ event: event._id })) {
    req.session.flash = { type: "danger", text: "This event has registrations. Set it to Cancelled instead." };
    return res.redirect(`/events/${event.id}`);
  }
  await EventImage.deleteOne({ event: event._id }); // remove its picture too
  await event.deleteOne();
  req.session.flash = { type: "success", text: "Event deleted." };
  res.redirect("/events");
};

module.exports = { listEvents, newEvent, createEvent, showEvent, showImage, editEvent, updateEvent, setApproval, deleteEvent };