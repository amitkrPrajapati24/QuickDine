import { Request, Response } from "express";
import { Restaurant } from "../models/Restaurants.js";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { Booking } from "../models/Booking.js";
import { escapeRegex, parseUtcDayRange } from "../utils/dateRange.js";

// Get all restaurants with search and filters
// GET /api/restaurants
export const getRestaurants = async (req: Request, res: Response): Promise<void> => {
    try {
        const { search, cuisine, priceRange, rating, location, sort, guests, date } = req.query;

        // Build query object
        const queryObj: any = { status: "approved" };
        const andConditions: any[] = [];

        if (search) {
            const safeSearch = escapeRegex(String(search).trim());
            if (safeSearch) {
                andConditions.push({
                    $or: [
                        { name: { $regex: safeSearch, $options: "i" } },
                        { cuisine: { $regex: safeSearch, $options: "i" } },
                        { tags: { $regex: safeSearch, $options: "i" } },
                        { location: { $regex: safeSearch, $options: "i" } },
                    ],
                });
            }
        }

        if (cuisine) {
            const rawCuisines = Array.isArray(cuisine) ? cuisine : [cuisine];
            const cuisineRegexes = rawCuisines
                .map((c) => escapeRegex(String(c).trim()))
                .filter(Boolean)
                .map((c) => new RegExp(`^${c}$`, "i"));
            if (cuisineRegexes.length > 0) {
                andConditions.push({
                    $or: [
                        { cuisine: { $in: cuisineRegexes } },
                        { tags: { $in: cuisineRegexes } },
                    ],
                });
            }
        }

        if (andConditions.length > 0) {
            queryObj.$and = andConditions;
        }

        if (priceRange) {
            const prices = Array.isArray(priceRange) ? priceRange : [priceRange];
            queryObj.priceRange = { $in: prices };
        }

        if (rating) {
            const minRating = parseFloat(rating as string);
            if (!Number.isNaN(minRating)) {
                queryObj.rating = { $gte: minRating };
            }
        }

        if (location) {
            const safeLocation = escapeRegex(String(location).trim());
            if (safeLocation) {
                queryObj.location = { $regex: safeLocation, $options: "i" };
            }
        }

        const requestedGuests = guests ? Number(guests) : 0;
        if (Number.isFinite(requestedGuests) && requestedGuests > 0) {
            queryObj.totalSeats = { $gte: requestedGuests };
        }

        // Sorting
        let sortOption: any = { createdAt: -1 };
        if (sort === "rating") {
            sortOption = { rating: -1 };
        } else if (sort === "price_low") {
            sortOption = { priceRange: 1 };
        } else if (sort === "price_high") {
            sortOption = { priceRange: -1 };
        }

        let restaurants = await Restaurant.find(queryObj).sort(sortOption);

        if (date) {
            const dayRange = parseUtcDayRange(String(date));
            if (dayRange && restaurants.length > 0) {
                const minSeatsNeeded = Number.isFinite(requestedGuests) && requestedGuests > 0 ? requestedGuests : 1;
                const restaurantIds = restaurants.map((r) => r._id);
                const bookings = await Booking.find({
                    restaurant: { $in: restaurantIds },
                    date: { $gte: dayRange.dayStart, $lt: dayRange.dayEnd },
                    status: "confirmed",
                });

                const bookingsByRestaurant = new Map<string, Map<string, number>>();
                for (const b of bookings) {
                    const rId = b.restaurant.toString();
                    if (!bookingsByRestaurant.has(rId)) {
                        bookingsByRestaurant.set(rId, new Map());
                    }
                    const slotMap = bookingsByRestaurant.get(rId)!;
                    slotMap.set(b.time, (slotMap.get(b.time) || 0) + b.guests);
                }

                restaurants = restaurants.filter((r) => {
                    const slotMap = bookingsByRestaurant.get(r._id.toString());
                    const total = r.totalSeats || 20;
                    return r.availableSlots.some((slot) => {
                        const booked = slotMap?.get(slot) || 0;
                        return total - booked >= minSeatsNeeded;
                    });
                });
            }
        }

        res.json(restaurants);
    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};

// GET featured and exclusive restaurants
// GET /api/restaurants/featured
export const getFeaturedRestaurants = async (req: Request, res: Response): Promise<void> => {
    try {
        const featured = await Restaurant.find({
            status: "approved",
            $or: [{ featured: true }, { exclusive: true }],
        }).limit(6);

        res.json(featured);
    } catch (error) {
        console.error("Get Featured Restaurants Error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// GET single restaurant by slug
// GET /api/restaurants/:slug
export const getRestaurantsBySlug = async (req: Request, res: Response): Promise<void> => {
    try {
        const restaurant = await Restaurant.findOne({ slug: req.params.slug });
        if (!restaurant) {
            res.status(404).json({ message: "Restaurant not found" });
            return;
        }

        // If not approved, verify authorization (owner or admin)
        // let isAuthorized = false;
        if (restaurant.status !== "approved") {
              let isAuthorized = false;
            if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
                try {
                    const token = req.headers.authorization.split(" ")[1];
                    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string };
                    const user = await User.findById(decoded.id);

                    if (
                        user &&
                        (user.role === "admin" ||
                            (user.role === "owner" && restaurant.owner.toString() === user._id.toString()))
                    ) {
                        isAuthorized = true;
                    }
                } catch (err) {
                    // Ignore token verify error
                }
            }

            if (!isAuthorized) {
                res.status(404).json({ message: "Restaurant not found or pending approval" });
                return;
            }
        }

        res.json(restaurant);
    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};

// GET dynamic seat availability for slots
// GET /api/restaurants/:id/availability
export const getRestaurantsAvailability = async (req: Request, res: Response): Promise<void> => {
    try {
        const { date } = req.query;
        if (!date) {
            res.status(400).json({ message: "Please provide a date" });
            return;
        }

        const restaurant = await Restaurant.findById(req.params.id);
        if (!restaurant) {
            res.status(404).json({ message: "Restaurant not found" });
            return;
        }

        const dayRange = parseUtcDayRange(String(date));
        if (!dayRange) {
            res.status(400).json({ message: "Please provide a valid date" });
            return;
        }

        // Get all active bookings on this date for the restaurant
        const bookings = await Booking.find({
            restaurant: restaurant._id,
            date: { $gte: dayRange.dayStart, $lt: dayRange.dayEnd },
            status: "confirmed",
        });

        // Map slots to available capacities
        const availability = restaurant.availableSlots.map((slot) => {
            const bookedSeats = bookings.filter((b) => b.time === slot).reduce((sum, b) => sum + b.guests, 0);

            const totalSeats = restaurant.totalSeats || 20;
            const availableSeats = Math.max(0, totalSeats - bookedSeats);

            return {
                time: slot,
                availableSeats,
                isAvailable: availableSeats > 0,
            };
        });

        res.json(availability);
    } catch (error: any) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};

