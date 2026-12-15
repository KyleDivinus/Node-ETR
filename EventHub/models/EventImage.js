const mongoose = require("mongoose");

// each event can have one picture, saved in its own collection
const eventImageSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, unique: true },
  data: { type: Buffer, required: true },        // the picture itself
  contentType: { type: String, required: true }  // e.g. image/jpeg
}, { timestamps: true });

module.exports = mongoose.model("EventImage", eventImageSchema);