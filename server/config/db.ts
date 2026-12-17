import mongoose from "mongoose";

let connectionPromise: Promise<typeof mongoose> | null = null;

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return;
    }
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("MONGODB_URI is not defined in environment variables");
    }
    if (!connectionPromise) {
        mongoose.connection.on("connected", () => console.log("MongoDB connected"));
        connectionPromise = mongoose.connect(uri).catch((err) => {
            connectionPromise = null;
            throw err;
        });
    }
    await connectionPromise;
};

export default connectDB;


