const mongoose = require("mongoose");
const encryptedValueSchema = new mongoose.Schema({
  iv:{ type:String, required:true },
  authTag:{ type:String, required:true },
  ciphertext:{ type:String, required:true }
}, { _id:false });

const participantSchema = new mongoose.Schema({
  fullName:{ type:String, required:true, trim:true, maxlength:120 },
  email:{ type:String, required:true, trim:true, lowercase:true,
    match:[/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/, "Enter a valid email address."] },
  phoneEncrypted:{ type:encryptedValueSchema, required:true },
  createdBy:{ type:mongoose.Schema.Types.ObjectId, ref:"User", required:true }
}, { timestamps:true });
participantSchema.index({ email:1 });
module.exports = mongoose.model("Participant", participantSchema);
