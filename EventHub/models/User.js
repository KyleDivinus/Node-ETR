const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const userSchema = new mongoose.Schema({
  fullName: { type:String, required:true, trim:true, maxlength:100 },
  username: { type:String, required:true, unique:true, trim:true, lowercase:true, minlength:3, maxlength:30 },
  email: { type:String, required:true, unique:true, trim:true, lowercase:true,
    match:[/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/, "Enter a valid email address."] },
  passwordHash: { type:String, required:true, select:false },
  role: { type:String, enum:["Admin","Staff"], default:"Staff", required:true },
  isActive: { type:Boolean, default:true }
}, { timestamps:true });

userSchema.methods.setPassword = async function(plainPassword) {
  if (typeof plainPassword !== "string" || plainPassword.length < 8) throw new Error("Password must contain at least 8 characters.");
  this.passwordHash = await bcrypt.hash(plainPassword, 12);
};
userSchema.methods.comparePassword = function(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};
module.exports = mongoose.model("User", userSchema);
