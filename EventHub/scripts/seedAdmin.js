// run once with: npm run seed:admin (creates the first admin)
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");

const seedAdmin = async () => {
  // try = attempt this, and jump to catch if something fails
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    // read from .env, and use the value after || if it's missing
    const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
    const email = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
    const password = process.env.ADMIN_PASSWORD; // no default, for safety

    if (!password || password.length < 8) throw new Error("Set ADMIN_PASSWORD in .env (minimum 8 characters).");

    // $or = find a user with this username OR this email
    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing) {
      console.log("An account with that username or email already exists. No changes made.");
      return; // stop here, so no duplicates
    }

    // build the admin (not saved yet)
    const admin = new User({
      fullName: process.env.ADMIN_FULL_NAME || "EventHub Administrator",
      username,
      email,
      role: "Admin",
      isActive: true
    });

    await admin.setPassword(password); // hashes the password
    await admin.save();                // now saved in the database
    console.log(`Admin account created: ${username}`);
  } catch (error) {
    console.error("Admin seed failed:", error.message);
    process.exitCode = 1; // 1 means the script failed
  } finally {
    // finally = always runs, so the connection gets closed
    await mongoose.disconnect();
  }
};

seedAdmin(); // start the function