//build a web server
const express=require("express");
//s1-require the package
const mongoose=require('mongoose') 

const jwt=require('jsonwebtoken')
const bcrypt=require('bcrypt')
const {rateLimit}=require('express-rate-limit')
const cors=require("cors");

//dotenv
const dotenv=require('dotenv')
dotenv.config()
const nodemailer=require('nodemailer')
const helmet=require('helmet')
const app=express();
const port=process.env.PORT
let secretkey=process.env.SECRETKEY
//design an api
app.use(cors())
const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	limit: 55, // Limit each IP to 100 requests per `window` (here, per 15 minutes).
	standardHeaders: 'draft-8', // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
	ipv6Subnet: 56, // Set to 60 or 64 to be less aggressive, or 52 or 48 to be more aggressive
	// store: ... , // Redis, Memcached, etc. See below.
})

app.use(limiter)
app.use(helmet())
app.use(express.json())
//db
//s2-estabish a connection
async function connection(){
  await  mongoose.connect(process.env.MONGODBURL)
}

//s3=create a schema
let productschema=new mongoose.Schema({
title:{
    type:String,
    required:true
},
price:{
    type:Number,
    required:true
},
img:{
    type:String,
    required:true
}
})
//s4-create a model
let finalproducts=mongoose.model('products',productschema)
//---------USER MODEL-----------------------------------
let userschema=new mongoose.Schema({
    username:{type:String,required:true,unique:true},
    email:{type:String,required:true},
    password:{type:String,required:true}
})

let usermodel=mongoose.model('users',userschema)


//------------API-------------------------------------

//dummy api
app.get('/dummy',(req,res)=>{
const age=req.query.age
const location=req.query.location
const name=req.query.name
res.send(`my name is ${name} and age is ${age} and i live in ${location}`)
})




//api-1 store products in the database
app.post('/products',async (req,res)=>{
try {
    const {title,price,img}=req.body
    let newproduct={title,price,img}
   await finalproducts.create(newproduct)
   res.status(201).json({
    msg:"products are added successfully"
   })
} catch (error) {
    res.json({
        msg:error.message
    })
}
})
//api 1.2-registartion details

app.post('/signup',async (req,res)=>{
try {
    const {username,email,password}=req.body
   let isuser=await usermodel.findOne({username})
   if(isuser) return res.json({msg:"user already exists"})
    let hashedpassword=await bcrypt.hash(password,10)
  await usermodel.create({username,email,password:hashedpassword})
  //send a mail to registered user
  const transporter=nodemailer.createTransport({
    service:'gmail',
    auth:{
        user:process.env.GMAIL_USER,
        pass:process.env.GMAIL_APP_PASSWORD,
    }})

  const mailOptions = {
  from: process.env.GMAIL_USER,
  to: email, 
  subject: 'account registration',
  text: 'REGISTRATION PROCESS.',
  html: `
    <h2>Hi,${username} your account is created succesully</h2>
  `
};
transporter.sendMail(mailOptions)


  res.json({
    msg:"Registration Successful"
  })

} catch (error) {
    res.json({
        msg:error.message
    })
}
})

//api for signin

app.post('/signin',async (req,res)=>{
    try {
        const {username,password}=req.body
         let userdetails=await usermodel.findOne({username})
         if(!userdetails) return  res.json({msg:"user not found"})
          //check the password
         let checkpassword=  await bcrypt.compare(password,userdetails.password)
        if(!checkpassword) return res.json({msg:"username or password is wrong"})
        //token generation
        let payload={username:username}
        let token= await jwt.sign(payload,secretkey,{expiresIn:"1hr"})
            res.json({
        msg:"login is succesful",
        token
        })
        
    } catch (error) {
        res.json({
            msg:error.message
        })
    }
})


//api-2 fetch all the products
app.get('/products',async (req,res)=>{
    try {
        let products= await finalproducts.find()
        res.json({
            products
        })

    } catch (error) {
        res.json({
            msg:error.message
        })
    }
})

//fetch single products
app.get('/product/:productid',async (req,res)=>{
  id=req.params.productid
  let product=await finalproducts.findById(id)
  res.json({
    product
  })
})

//api3-delete a product
app.delete('/deleteproduct',async (req,res)=>{
try {
    const {title}=req.body
   let pro= await finalproducts.findOne({title})
     await finalproducts.findByIdAndDelete(pro._id)
     res.json({
        msg:"product is deleted"
     })
} catch (error) {
    res.json({
        msg:error.message
    })
}
})

//api-4 update a product
app.put('/updateproduct/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { title, price, img } = req.body;
        await finalproducts.findByIdAndUpdate(id, { title, price, img });
        res.json({ msg: "Product updated successfully" });
    } catch (error) {
        res.json({ msg: error.message });
    }
});

app.listen(port,async ()=>{
    console.log(`the server is running on ${port}`)
    connection();
   
       
})