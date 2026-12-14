const mongoose = require("mongoose");
const Registration = require("../models/Registration");
const Event = require("../models/Event");
const Participant = require("../models/Participant");
const { isAdmin, isOwner, visibleTo, canSee, isLocked, denied } = require("../utils/approval");

const STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];
const PER_PAGE = 5;

// Staff sees approved registrations and their own
const visibleRegistrations = (user) => isAdmin(user) ? {} :
  { $or: [{ status: "Approved" }, { registeredBy: user._id }] };
const canChange = (user, r) => isAdmin(user) || isOwner(user, r.registeredBy);

const notFound = (res) => res.status(404).render("error", { title: "Not found", message: "Registration not found." });
const findRegistration = (id) => (mongoose.isValidObjectId(id) ? Registration.findById(id) : null);

// shows a one-time message, then goes to a page
const redirectWith = (req, res, url, type, text) => {
  req.session.flash = { type, text };
  res.redirect(url);
};

// one form for add and edit; the dropdowns need events and participants
const showForm = async (req, res, registration, errors = []) => {
  const [events, participants] = await Promise.all([
    // only Open events, plus the one already chosen
    Event.find({ $and: [
      { $or: [{ status: "Open" }, { _id: registration.event || null }] },
      { approval: { $nin: ["Pending", "Rejected"] } } // approved events only
    ] }).sort({ title: 1 }),
    Participant.find(visibleTo(req.user)).sort({ fullName: 1 })
  ]);
  res.status(errors.length ? 400 : 200).render("registrations/form", {
    title: registration._id && !registration.isNew ? "Edit Registration" : "New Registration",
    registration, events, participants, errors
  });
};

// checks and saves (used by both create and update)
const saveRegistration = async (req, res, registration, successText) => {
  const eventId = String(req.body.event || "");
  const participantId = String(req.body.participant || "");
  const notes = String(req.body.notes || "").trim();

  const event = mongoose.isValidObjectId(eventId) ? await Event.findById(eventId) : null;
  const participant = mongoose.isValidObjectId(participantId) ? await Participant.findById(participantId) : null;

  const errors = [];
  if (!event || ["Pending", "Rejected"].includes(event.approval)) errors.push("Choose an approved event.");
  if (!participant || !canSee(req.user, participant)) errors.push("Choose a participant.");
  if (errors.length) {
    registration.notes = notes;
    return showForm(req, res, registration, errors);
  }

  // did the event or participant change?
  const changed = registration.isNew ||
    String(registration.event) !== eventId || String(registration.participant) !== participantId;

  const edited = changed || registration.notes !== notes;
  registration.set({ event: event._id, participant: participant._id, notes });

  if (changed) {
    if (event.status !== "Open") errors.push("That event is not open for registration.");
    registration.status = "Pending"; // a changed registration must be approved again
  }
  // any change by Staff needs approval again
  if (edited && !isAdmin(req.user)) registration.status = "Pending";

  try {
    if (!errors.length) await registration.save();
  } catch (err) {
    // 11000 = the unique index found the same event + participant
    if (err.code === 11000) errors.push("This participant is already registered for that event.");
    else if (err.name === "ValidationError") errors.push(...Object.values(err.errors).map((e) => e.message));
    else throw err;
  }
  if (errors.length) return showForm(req, res, registration, errors);

  redirectWith(req, res, `/registrations/${registration.id}`, "success", successText);
};

// list with status filter and pages
const listRegistrations = async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : "";
  const filter = { $and: [status ? { status } : {}, visibleRegistrations(req.user)] };

  const total = await Registration.countDocuments(filter);
  const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), pages);

  // populate swaps the IDs for the real event and participant
  const registrations = await Registration.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * PER_PAGE)
    .limit(PER_PAGE)
    .populate("event", "title")
    .populate("participant", "fullName");

  res.render("registrations/index", { title: "Registrations", registrations, status, page, pages, STATUSES });
};

const newRegistration = (req, res) => showForm(req, res, {});

const createRegistration = (req, res) =>
  saveRegistration(req, res, new Registration({ registeredBy: req.user._id }), "Registration added.");

const showRegistration = async (req, res) => {
  const query = findRegistration(req.params.id);
  const registration = query && (await query
    .populate("event", "title capacity status")
    .populate("participant", "fullName email")
    .populate("registeredBy", "fullName"));
  if (!registration || !(registration.status === "Approved" || canChange(req.user, registration))) {
    return notFound(res);
  }

  const approved = registration.event
    ? await Registration.countDocuments({ event: registration.event._id, status: "Approved" })
    : 0;
  res.render("registrations/show", {
    title: "Registration", registration, approved, editable: canChange(req.user, registration), locked: isLocked(req.user, registration.status)
  });
};

const editRegistration = async (req, res) => {
  const registration = await findRegistration(req.params.id);
  if (!registration) return notFound(res);
  if (!canChange(req.user, registration) || isLocked(req.user, registration.status)) return denied(res);
  await showForm(req, res, registration);
};

const updateRegistration = async (req, res) => {
  const registration = await findRegistration(req.params.id);
  if (!registration) return notFound(res);
  if (!canChange(req.user, registration) || isLocked(req.user, registration.status)) return denied(res);
  await saveRegistration(req, res, registration, "Registration updated.");
};

// approve, reject or cancel
const changeStatus = async (req, res) => {
  const registration = await findRegistration(req.params.id);
  if (!registration) return notFound(res);
  const url = `/registrations/${registration.id}`;
  const status = req.body.status;

  if (!["Approved", "Rejected", "Cancelled"].includes(status)) {
    return redirectWith(req, res, url, "danger", "Invalid status.");
  }

  // only Admin can approve or reject; Staff can cancel their own
  if (!canChange(req.user, registration) || (status !== "Cancelled" && !isAdmin(req.user))) return denied(res);

  // capacity limit: only approved registrations take a seat
  if (status === "Approved" && registration.status !== "Approved") {
    const event = await Event.findById(registration.event);
    if (!event || ["Cancelled", "Completed"].includes(event.status)) {
      return redirectWith(req, res, url, "danger", "This event no longer accepts approvals.");
    }
    const participant = await Participant.findById(registration.participant);
    if ([event, participant].some((r) => !r || ["Pending", "Rejected"].includes(r.approval))) {
      return redirectWith(req, res, url, "danger", "Approve the event and participant first.");
    }
    const approved = await Registration.countDocuments({ event: event._id, status: "Approved" });
    if (approved >= event.capacity) {
      return redirectWith(req, res, url, "danger", "This event is already full.");
    }
  }

  registration.status = status;
  await registration.save();
  redirectWith(req, res, url, "success", `Registration ${status.toLowerCase()}.`);
};

const deleteRegistration = async (req, res) => {
  const registration = await findRegistration(req.params.id);
  if (!registration) return notFound(res);
  await registration.deleteOne();
  redirectWith(req, res, "/registrations", "success", "Registration deleted.");
};

module.exports = {
  listRegistrations, newRegistration, createRegistration, showRegistration,
  editRegistration, updateRegistration, changeStatus, deleteRegistration
};
