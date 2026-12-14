const mongoose = require("mongoose");
const Participant = require("../models/Participant");
const Registration = require("../models/Registration");
const { encrypt, decrypt } = require("../utils/crypto");
const { isAdmin, visibleTo, canSee, canEdit, denied } = require("../utils/approval");

// digits, +, - and spaces, 7 to 20 characters
const PHONE_PATTERN = /^[0-9+\- ]{7,20}$/;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const notFound = (res) => res.status(404).render("error", { title: "Not found", message: "Participant not found." });
const findParticipant = (id) => (mongoose.isValidObjectId(id) ? Participant.findById(id) : null);

// decrypts the phone, or shows a notice if the key is wrong
const readPhone = (participant) => {
  try {
    return decrypt(participant.phoneEncrypted);
  } catch {
    return "Unable to decrypt";
  }
};

const showForm = (res, participant, phone, errors = []) =>
  res.status(errors.length ? 400 : 200).render("participants/form", {
    title: participant._id && !participant.isNew ? "Edit Participant" : "New Participant",
    participant, phone, errors
  });

// checks, encrypts and saves (used by both create and update)
const saveParticipant = async (req, res, participant, successText) => {
  const fullName = String(req.body.fullName || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const phone = String(req.body.phone || "").trim();
  participant.set({ fullName, email });
  // Admin records are approved; Staff records and changes wait for approval
  if (participant.isNew) participant.approval = isAdmin(req.user) ? "Approved" : "Pending";
  else if (!isAdmin(req.user)) participant.approval = "Pending";

  const errors = [];
  // encrypt BEFORE saving, so plain text never reaches the database
  if (PHONE_PATTERN.test(phone)) participant.phoneEncrypted = encrypt(phone);
  else errors.push("Enter a valid phone number (7 to 20 digits).");

  // $ne = "not equal", so editing doesn't count its own email
  if (await Participant.exists({ email, _id: { $ne: participant._id } })) errors.push("That email is already used.");

  try {
    if (!errors.length) await participant.save();
  } catch (err) {
    if (err.name !== "ValidationError") throw err;
    errors.push(...Object.values(err.errors).map((e) => e.message));
  }
  if (errors.length) return showForm(res, participant, phone, errors);

  req.session.flash = { type: "success", text: isAdmin(req.user) ? successText : "Submitted for Admin approval." };
  res.redirect(`/participants/${participant.id}`);
};

// list with search by name or email
const listParticipants = async (req, res) => {
  const q = String(req.query.q || "").trim();
  const filter = q
    ? { $or: ["fullName", "email"].map((field) => ({ [field]: { $regex: escapeRegex(q), $options: "i" } })) }
    : {};
  const participants = await Participant.find({ $and: [filter, visibleTo(req.user)] }).sort({ fullName: 1 });
  res.render("participants/index", { title: "Participants", participants, q });
};

const newParticipant = (req, res) => showForm(res, {}, "");

const createParticipant = (req, res) =>
  saveParticipant(req, res, new Participant({ createdBy: req.user._id }), "Participant added.");

// details page with this person's registrations
const showParticipant = async (req, res) => {
  const participant = await findParticipant(req.params.id);
  if (!participant || !canSee(req.user, participant)) return notFound(res);
  // populate swaps each event ID for the event's title
  const registrations = await Registration.find({
    participant: participant._id,
    ...(isAdmin(req.user) ? {} : { $or: [{ status: "Approved" }, { registeredBy: req.user._id }] })
  }).populate("event", "title");
  res.render("participants/show", { title: participant.fullName, participant, phone: readPhone(participant), registrations, editable: canEdit(req.user, participant) });
};

const editParticipant = async (req, res) => {
  const participant = await findParticipant(req.params.id);
  if (!participant || !canSee(req.user, participant)) return notFound(res);
  if (!canEdit(req.user, participant)) return denied(res);
  showForm(res, participant, readPhone(participant));
};

const updateParticipant = async (req, res) => {
  const participant = await findParticipant(req.params.id);
  if (!participant || !canSee(req.user, participant)) return notFound(res);
  if (!canEdit(req.user, participant)) return denied(res);
  await saveParticipant(req, res, participant, "Participant updated.");
};

// Admin approves or rejects
const setApproval = async (req, res) => {
  const participant = await findParticipant(req.params.id);
  if (!participant) return notFound(res);
  const { approval } = req.body;
  if (["Approved", "Rejected"].includes(approval)) {
    await Participant.updateOne({ _id: participant._id }, { approval });
    req.session.flash = { type: "success", text: `Participant ${approval.toLowerCase()}.` };
  }
  res.redirect(`/participants/${participant.id}`);
};

const deleteParticipant = async (req, res) => {
  const participant = await findParticipant(req.params.id);
  if (!participant) return notFound(res);

  if (await Registration.exists({ participant: participant._id })) {
    req.session.flash = { type: "danger", text: "This participant has registrations and cannot be deleted." };
    return res.redirect(`/participants/${participant.id}`);
  }
  await participant.deleteOne();
  req.session.flash = { type: "success", text: "Participant deleted." };
  res.redirect("/participants");
};

module.exports = { listParticipants, newParticipant, createParticipant, showParticipant, editParticipant, updateParticipant, setApproval, deleteParticipant };