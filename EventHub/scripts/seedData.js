// adds fictional sample records; safe to run again (skips what already exists)
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Event = require("../models/Event");
const Participant = require("../models/Participant");
const Registration = require("../models/Registration");
const { encrypt } = require("../utils/crypto");

// title, venue, start, end, capacity, status
const EVENTS = [
  ["Web Development Workshop", "Computer Lab 1", "2027-01-15T09:00", "2027-01-15T16:00", 20, "Open"],
  ["Cybersecurity Seminar", "Audio Visual Room", "2027-01-22T13:00", "2027-01-22T17:00", 50, "Open"],
  ["Career Talk", "Main Hall", "2027-02-05T10:00", "2027-02-05T12:00", 100, "Open"],
  ["Database Design Bootcamp", "Computer Lab 2", "2027-02-19T09:00", "2027-02-20T16:00", 2, "Open"],
  ["Sports Festival", "School Gymnasium", "2027-03-12T08:00", "2027-03-12T17:00", 200, "Draft"],
  ["Year-End Programming Contest", "Computer Lab 1", "2026-11-20T09:00", "2026-11-20T15:00", 30, "Completed"]
];

// name, email, phone (all made up)
const PEOPLE = [
  ["Maria Reyes", "maria.reyes@example.com", "0900 000 0001"],
  ["Paolo Cruz", "paolo.cruz@example.com", "0900 000 0002"],
  ["Angela Bautista", "angela.bautista@example.com", "0900 000 0003"],
  ["Miguel Garcia", "miguel.garcia@example.com", "0900 000 0004"],
  ["Liza Mendoza", "liza.mendoza@example.com", "0900 000 0005"],
  ["Carlo Ramos", "carlo.ramos@example.com", "0900 000 0006"]
];

// event number, participant number, status (counting starts at 0)
const REGISTRATIONS = [
  [0, 0, "Approved"], [0, 1, "Pending"], [1, 2, "Approved"], [1, 3, "Rejected"],
  [2, 4, "Pending"], [3, 0, "Approved"], [3, 5, "Approved"], [2, 1, "Cancelled"]
];

// finds a record, or creates it if it is not there yet
const findOrCreate = async (Model, filter, data) =>
  (await Model.findOne(filter)) || Model.create({ ...filter, ...data() });

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const admin = await User.findOne({ role: "Admin" });
    if (!admin) throw new Error("No admin found. Run: npm run seed:admin");

    const events = [];
    for (const [title, venue, startDate, endDate, capacity, status] of EVENTS) {
      events.push(await findOrCreate(Event, { title }, () => ({
        venue, startDate, endDate, capacity, status,
        description: `Sample event: ${title}.`, createdBy: admin._id
      })));
    }

    const people = [];
    for (const [fullName, email, phone] of PEOPLE) {
      people.push(await findOrCreate(Participant, { email }, () => ({
        fullName, phoneEncrypted: encrypt(phone), createdBy: admin._id // phone is encrypted
      })));
    }

    for (const [e, p, status] of REGISTRATIONS) {
      await findOrCreate(Registration, { event: events[e]._id, participant: people[p]._id },
        () => ({ status, registeredBy: admin._id }));
    }
    console.log("Sample data is ready.");
  } catch (error) {
    console.error("Sample data failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seed();
