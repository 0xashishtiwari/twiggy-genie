import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.routes";
import { evaluationRoutes } from "../modules/evaluation/evaluation.routes";
import { menuRoutes } from "../modules/menu/menu.routes";
import { restaurantRoutes } from "../modules/restaurants/restaurant.routes";
import { userRoutes } from "../modules/users/user.routes";

export const apiRoutes = Router();

apiRoutes.use("/auth", authRoutes);
apiRoutes.use("/users", userRoutes);
apiRoutes.use("/eval", evaluationRoutes);
apiRoutes.use("/restaurants", restaurantRoutes);
apiRoutes.use("/", menuRoutes);
