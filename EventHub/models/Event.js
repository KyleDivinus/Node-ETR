const mongoose = require("mongoose");

// a schema = the fields an event has and their rules
const eventSchema = new mongoose.Schema({
  // required = cannot be empty, trim = remove extra spaces
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  venue: { type: String, required: true, trim: true, maxlength: 200 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  // at least 1 person, whole numbers only
  capacity: {
    type: Number, required: true, min: 1,
    validate: { validator: Number.isInteger, message: "Capacity must be a whole number." }
  },
  // enum = only these choices are allowed
  status: { type: String, enum: ["Draft", "Open", "Closed", "Completed", "Cancelled"], default: "Draft" },
  // Staff records wait for Admin approval
  approval: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Approved" },
  // stores the ID of the user who made it (a relationship)
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true }); // adds createdAt and updatedAt automatically

// runs before validation: the end date must not be before the start date
// uses "function" (not arrow) so "this" means the event
eventSchema.pre("validate", function () {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate("endDate", "End date cannot be earlier than start date.");
  }
});

// index = helps searching by title or venue
eventSchema.index({ title: "text", venue: "text" });

// creates the "events" collection
module.exports = mongoose.model("Event", eventSchema);