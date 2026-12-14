const mongoose = require("mongoose");
const registrationSchema = new mongoose.Schema({
  event:{ type:mongoose.Schema.Types.ObjectId, ref:"Event", required:true },
  participant:{ type:mongoose.Schema.Types.ObjectId, ref:"Participant", required:true },
  status:{ type:String, enum:["Pending","Approved","Rejected","Cancelled"], default:"Pending", required:true },
  notes:{ type:String, trim:true, maxlength:500, default:"" },
  registeredBy:{ type:mongoose.Schema.Types.ObjectId, ref:"User", required:true }
}, { timestamps:true });
registrationSchema.index({ event:1, participant:1 }, { unique:true });
registrationSchema.index({ status:1, createdAt:-1 });
module.exports = mongoose.model("Registration", registrationSchema);
