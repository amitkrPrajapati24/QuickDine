import { Router } from "express";
import { approveResturants, getAdminstats, getAllResturants } from "../controllers/adminController.js"; // here i change approveResturant to approveResturants
import { adminOnly, protect } from "../middlewares/auth.js";
const adminRouter = Router();
adminRouter.use(protect);
adminRouter.use(adminOnly);
adminRouter.get("/restaurants", getAllResturants);
adminRouter.put("/restaurants/:id/approve", approveResturants); // here i change approveResturant to approveResturants
adminRouter.get("/stats", getAdminstats);
export default adminRouter;
