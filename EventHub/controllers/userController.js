const mongoose = require("mongoose");
const User = require("../models/User");
const Event = require("../models/Event");
const Participant = require("../models/Participant");
const Registration = require("../models/Registration");

const ROLES = ["Admin", "Staff"];

const notFound = (res) => res.status(404).render("error", { title: "Not found", message: "User not found." });
const findUser = (id) => (mongoose.isValidObjectId(id) ? User.findById(id) : null);

// one form for add and edit
const showForm = (res, account, errors = []) =>
  res.status(errors.length ? 400 : 200).render("users/form", {
    title: account._id && !account.isNew ? "Edit User" : "New User",
    account, errors, ROLES
  });

// checks and saves (used by both create and update)
const saveUser = async (req, res, account, successText) => {
  const { fullName, username, email, role, password } = req.body;
  const isSelf = account.id === req.user.id;
  const isNew = account.isNew;
  account.set({ fullName, username, email });

  // admins cannot change their own role or turn off their own account
  if (!isSelf) {
    account.role = role;
    account.isActive = req.body.isActive === "on";
  }

  const errors = [];
  try {
    // required for a new user; when editing, blank means "keep the old one"
    if (isNew || password) await account.setPassword(password);
  } catch (err) {
    errors.push(err.message);
  }

  try {
    if (!errors.length) await account.save();
  } catch (err) {
    // 11000 = username or email already exists
    if (err.code === 11000) errors.push("That username or email is already used.");
    else if (err.name === "ValidationError") errors.push(...Object.values(err.errors).map((e) => e.message));
    else throw err;
  }
  if (errors.length) return showForm(res, account, errors);

  req.session.flash = { type: "success", text: successText };
  res.redirect("/users");
};

const listUsers = async (req, res) => {
  const users = await User.find().sort({ fullName: 1 });
  res.render("users/index", { title: "Users", users });
};

const newUser = (req, res) => showForm(res, new User());

const createUser = (req, res) => saveUser(req, res, new User(), "User added.");

const editUser = async (req, res) => {
  const account = await findUser(req.params.id);
  if (!account) return notFound(res);
  showForm(res, account);
};

const updateUser = async (req, res) => {
  const account = await findUser(req.params.id);
  if (!account) return notFound(res);
  await saveUser(req, res, account, "User updated.");
};

const deleteUser = async (req, res) => {
  const account = await findUser(req.params.id);
  if (!account) return notFound(res);

  let problem = "";
  if (account.id === req.user.id) problem = "You cannot delete your own account.";
  // keep accounts that records still point to
  else if (await Event.exists({ createdBy: account._id }) ||
           await Participant.exists({ createdBy: account._id }) ||
           await Registration.exists({ registeredBy: account._id })) {
    problem = "This user has records. Deactivate the account instead.";
  }

  if (!problem) await account.deleteOne();
  req.session.flash = problem ? { type: "danger", text: problem } : { type: "success", text: "User deleted." };
  res.redirect("/users");
};

module.exports = { listUsers, newUser, createUser, editUser, updateUser, deleteUser };
