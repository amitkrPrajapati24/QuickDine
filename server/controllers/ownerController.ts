import { Request, Response } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { AuthRequest } from "../middlewares/auth.js";
import { Restaurant } from "../models/Restaurants.js";
import { v2 as cloudinary } from "cloudinary";
import { Booking } from "../models/Booking.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = process.env.VERCEL ? "/tmp/uploads" : path.resolve(__dirname, "..", "uploads");
let cloudinaryDisabled = false;

// Helper function to upload buffer to Cloudinary
const uploadToCloudinary = (fileBuffer: Buffer): Promise<{ secure_url: string }> => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({ folder: "QuickDine", timeout: 8000 }, (error, result) => {
            if (error) return reject(error);
            if (!result) return reject(new Error("Upload failed"));
            resolve({ secure_url: result.secure_url });
        });
        stream.end(fileBuffer);
    });
};

// Saves image locally if Cloudinary is unavailable or rejects uploads (e.g., 403)
const saveLocalUpload = async (req: Request, file: Express.Multer.File): Promise<string> => {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const rawExt = path.extname(file.originalname || "").toLowerCase();
    const safeExt = /^\.[a-z0-9]{1,5}$/.test(rawExt) ? rawExt : ".png";
    const filename = `${crypto.randomUUID()}${safeExt}`;
    await fs.writeFile(path.join(UPLOADS_DIR, filename), file.buffer);
    return `${req.protocol}://${req.get("host")}/uploads/${filename}`;
};

const uploadRestaurantImage = async (req: Request, file: Express.Multer.File): Promise<string> => {
    if (process.env.CLOUDINARY_URL && !cloudinaryDisabled) {
        try {
            const result = await uploadToCloudinary(file.buffer);
            return result.secure_url;
        } catch (err: any) {
            if (err?.http_code === 401 || err?.http_code === 403) {
                cloudinaryDisabled = true;
            }
            console.warn("Cloudinary upload failed, falling back to local storage:", err?.message || err);
        }
    }
    return saveLocalUpload(req, file);
};


// Get owner's restaurant
//GET /api/owner/restaurant

export const getOwnerRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
         const restaurant = await Restaurant.findOne({owner: req.user?._id})
         if(!restaurant){
            res.status(200).json(null);
            return
         }
         res.json(restaurant);
    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
}

// Create owner's restaurant (submitted to pending)
//POST /api/owner/restaurant

export const createOwnerRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const existing = await Restaurant.findOne({owner: req.user?._id})
        if(existing){
            res.status(400).json({ message: "You already have a restaurant registered"});
             return;
        }

        const { name, description ,cuisine, priceRange, location, address , chef, tags, availableSlots, totalSeats } = req.body;
        if( !name || !description || !cuisine || !priceRange || !location || !address || !chef ){
            res.status(400).json({message: "Please provide all required fields"})
            return;
        }

        //Generate Slug from name
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");

        const slugExists = await Restaurant.findOne({slug});
        if(slugExists){
            res.status(400).json({ message: "A restaurant with this name already exists "})
            return;
        }

        //Handle image
        let imageUrl = "";
        if(req.file){
            imageUrl = await uploadRestaurantImage(req, req.file);
        }

        //Setup parsed tags and slots
        const parsedTags = typeof tags === "string"
            ? tags.split(",").map((t) => t.trim()).filter(Boolean)
            : Array.isArray(tags) ? tags : [];
        const parsedSlots = typeof availableSlots === "string"
            ? availableSlots.split(",").map((s) => s.trim()).filter(Boolean)
            : Array.isArray(availableSlots) && availableSlots.length > 0
                ? availableSlots
                : ["17:00", "18:00", "19:00", "20:00", "21:00"];

        const restaurant = await Restaurant.create({
               name,
               slug,
               description,
               cuisine,
               priceRange,
               location,
               address,
               chef,
               image: imageUrl,
               tags: parsedTags,
               availableSlots: parsedSlots,
               totalSeats: totalSeats ? Number(totalSeats) : 20,
               owner: req.user?._id,
               status: "pending"
       })
       res.status(201).json(restaurant);
        
    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
}


// Update owner's restaurant 
//POST /api/owner/restaurant

export const updateOwnerRestaurant = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const restaurant = await Restaurant.findOne({owner: req.user?._id})
        if(!restaurant){
            res.status(404).json({ message: "Restaurant profile not found"});
            return;
        }
        const { name, description ,cuisine, priceRange, location, address , chef, tags, availableSlots, totalSeats } = req.body;

        if(name) restaurant.name = name;
        if(description) restaurant.description = description;
        if(cuisine) restaurant.cuisine = cuisine;
        if(priceRange) restaurant.priceRange = priceRange;
        if(location) restaurant.location = location;
        if(address) restaurant.address = address;
        if(chef) restaurant.chef = chef;
        if (totalSeats !== undefined && totalSeats !== "") {
            const seatsNum = Number(totalSeats);
            if (!Number.isInteger(seatsNum) || seatsNum < 1) {
                res.status(400).json({ message: "Total seats must be a positive integer" });
                return;
            }
            restaurant.totalSeats = seatsNum;
        }
        if (tags !== undefined) {
            restaurant.tags = typeof tags === "string"
                ? tags.split(",").map((t) => t.trim()).filter(Boolean)
                : tags;
        }
        if (availableSlots !== undefined) {
            const parsed = typeof availableSlots === "string"
                ? availableSlots.split(",").map((s) => s.trim()).filter(Boolean)
                : availableSlots;
            if (parsed.length > 0) {
                restaurant.availableSlots = parsed;
            }
        }

        //Handle new image upload if any
        if(req.file){
            restaurant.image = await uploadRestaurantImage(req, req.file);
        }

        const updated = await restaurant.save()
        res.json(updated);

    } catch (error: any) { // FIXED: added missing brace before catch
        console.error(error);
        res.status(400).json({ message: error.message });
    }
}


//Get bookings for owner's restaurant 
//GET /api/owner/bookings

export const getOwnerBookings = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
       const restaurant = await Restaurant.findOne({ owner: req.user?._id});
       if(!restaurant) {
        res.status(404).json({message: "Restaurant profile not found"});
        return;
       }
       const bookings = await Booking.find({restaurant: restaurant._id}).populate("user", "name email phone").sort({date: -1 , time: -1})
       res.json(bookings);

    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
}

//Update status of a booking
//PUT /api/owner/bookings/:id/status

export const updateBookingsStatus = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { status } = req.body;
        if(!status || !["confirmed","cancelled","completed"].includes(status)){ // FIXED: corrected "cancel" -> "cancelled"
            res.status(400).json({ message: "Please enter a valid booking status"}); // FIXED: spelling
            return;
        }

        const booking = await Booking.findById(req.params.id)
        if (!booking){
            res.status(404).json({ message: "Booking not found" });
            return
        }

        //Verify booking belongs to the owner's restaurant
        const restaurant = await Restaurant.findById(booking.restaurant)
        if(!restaurant || restaurant.owner.toString() !== req.user?._id.toString()){
            res.status(401).json({ message: "Not authorized to manage this booking"});
            return
        }

        booking.status = status;
        await booking.save();
        res.json(booking);
    
    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
        return;
    }
}