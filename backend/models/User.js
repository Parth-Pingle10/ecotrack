
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: String,
  email: {type:String, unique:true},
  password: {type:String, select:true}
},{timestamps:true});

module.exports = mongoose.model("User", userSchema);
