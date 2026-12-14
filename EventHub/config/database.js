// mongoose is the library that lets Node talk to MongoDB
const mongoose = require("mongoose");

// async = this function waits for slow things, like the internet
const connectDB = async () => {
  // stop early with a clear message if .env is incomplete
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing from .env");

  // await = wait until connected before going to the next line
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("MongoDB connected successfully.");
};

// lets other files use this with require()
module.exports = connectDB;