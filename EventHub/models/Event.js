const mongoose = require("mongoose");
const eventSchema = new mongoose.Schema({
  title: { type:String, required:true, trim:true, maxlength:120 },
  description: { type:String, trim:true, maxlength:2000, default:"" },
  venue: { type:String, required:true, trim:true, maxlength:200 },
  startDate: { type:Date, required:true },
  endDate: { type:Date, required:true },
  capacity: { type:Number, required:true, min:1, validate:{ validator:Number.isInteger, message:"Capacity must be a whole number." } },
  status: { type:String, enum:["Draft","Open","Closed","Completed","Cancelled"], default:"Draft" },
  createdBy: { type:mongoose.Schema.Types.ObjectId, ref:"User", required:true }
}, { timestamps:true });
eventSchema.pre("validate", function(next) {
  if (this.startDate && this.endDate && this.endDate < this.startDate) this.invalidate("endDate", "End date cannot be earlier than start date.");
  next();
});
eventSchema.index({ title:"text", venue:"text" });
module.exports = mongoose.model("Event", eventSchema);
