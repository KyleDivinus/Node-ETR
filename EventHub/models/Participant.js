const mongoose = require("mongoose");

// an encrypted value is saved in 3 parts
const encryptedValueSchema = new mongoose.Schema({
  iv: { type: String, required: true },         // random starting value, new every time
  authTag: { type: String, required: true },    // detects if the data was tampered with
  ciphertext: { type: String, required: true }  // the scrambled phone number
}, { _id: false }); // no separate ID for this small object

const participantSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: {
    type: String, required: true, trim: true, lowercase: true,
    // pattern: text @ text . text, with no spaces
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."]
  },
  // phone is never saved as plain text
  phoneEncrypted: { type: encryptedValueSchema, required: true },
  // Staff records wait for Admin approval
  approval: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Approved" },
  // which user added this participant
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

// makes searching by email faster
participantSchema.index({ email: 1 });

module.exports = mongoose.model("Participant", participantSchema);