require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");

async function seedAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
    const email = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) throw new Error("Set ADMIN_PASSWORD in .env (minimum 8 characters).");
    const existing = await User.findOne({ $or:[{username},{email}] });
    if (existing) { console.log("An account with that username or email already exists. No changes made."); return; }
    const admin = new User({
      fullName:process.env.ADMIN_FULL_NAME || "EventHub Administrator",
      username, email, role:"Admin", isActive:true
    });
    await admin.setPassword(password);
    await admin.save();
    console.log(`Admin account created: ${username}`);
  } catch (error) {
    console.error("Admin seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
seedAdmin();
