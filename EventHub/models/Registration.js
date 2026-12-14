const mongoose = require("mongoose");

// a registration links one participant to one event
const registrationSchema = new mongoose.Schema({
  // ObjectId + ref = points to another document, used by populate()
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  participant: { type: mongoose.Schema.Types.ObjectId, ref: "Participant", required: true },

  // only these 4 choices, new ones start as Pending
  status: { type: String, enum: ["Pending", "Approved", "Rejected", "Cancelled"], default: "Pending", required: true },
  notes: { type: String, trim: true, maxlength: 500, default: "" },

  // which staff or admin made the registration
  registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true }); // adds createdAt and updatedAt

// unique = the same person can't register twice for one event
registrationSchema.index({ event: 1, participant: 1 }, { unique: true });

// faster filtering by status, newest first (-1)
registrationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Registration", registrationSchema);