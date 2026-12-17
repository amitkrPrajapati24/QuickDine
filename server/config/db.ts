import mongoose from "mongoose";

const connectDB = async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("MONGODB_URI is not defined in environment variables");
    }
    mongoose.connection.on("connected", () => console.log("MongoDB connected"));
    await mongoose.connect(uri);
};

export default connectDB;


