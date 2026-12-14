// sets the admin's password to ADMIN_PASSWORD from .env
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");

const resetAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const username = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    // look for the admin account
    const user = await User.findOne({ username });
    if (!user) throw new Error(`No user "${username}" found. Run: npm run seed:admin`);

    await user.setPassword(password); // hashes the new password
    user.isActive = true;             // makes sure the account is enabled
    await user.save();

    // shows the length only, never the password itself
    console.log(`Password reset for "${username}" (${password.length} characters)`);
  } catch (error) {
    console.error("Reset failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

resetAdmin();