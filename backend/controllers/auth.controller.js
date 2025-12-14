
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

exports.signup = async (req,res)=>{
  try{
    const {name,email,password} = req.body;
    let user = await User.findOne({email});
    if(user) return res.status(400).json({message:"User exists"});

    const hash = await bcrypt.hash(password,10);
    user = await User.create({name,email,password:hash});

    const token = jwt.sign({id:user._id}, process.env.JWT_SECRET,{expiresIn:"7d"});

    res.json({success:true, token, user});
  }catch(err){
    res.status(500).json({error:err.message});
  }
};

exports.login = async(req,res)=>{
  try{
    const {email,password}=req.body;
    const user = await User.findOne({email}).select("+password");
    if(!user) return res.status(400).json({message:"Invalid credentials"});

    const ok = await bcrypt.compare(password,user.password);
    if(!ok) return res.status(400).json({message:"Invalid credentials"});

    const token = jwt.sign({id:user._id}, process.env.JWT_SECRET,{expiresIn:"7d"});

    res.json({success:true, token, user});
  }catch(err){
    res.status(500).json({error:err.message});
  }
};
