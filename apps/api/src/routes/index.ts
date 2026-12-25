import { Router } from "express";
import { agentRoutes } from "../modules/agent/routes/agent.routes";
import { authRoutes } from "../modules/auth/auth.routes";
import { cartRoutes } from "../modules/cart/cart.routes";
import { checkoutRoutes } from "../modules/checkout/checkout.routes";
import { evaluationRoutes } from "../modules/evaluation/evaluation.routes";
import { menuRoutes } from "../modules/menu/menu.routes";
import { orderRoutes } from "../modules/orders/order.routes";
import { restaurantRoutes } from "../modules/restaurants/restaurant.routes";
import { userRoutes } from "../modules/users/user.routes";

export const apiRoutes = Router();

apiRoutes.use("/auth", authRoutes);
apiRoutes.use("/users", userRoutes);
apiRoutes.use("/eval", evaluationRoutes);
apiRoutes.use("/cart", cartRoutes);
apiRoutes.use("/checkout", checkoutRoutes);
apiRoutes.use("/orders", orderRoutes);
apiRoutes.use("/restaurants", restaurantRoutes);
apiRoutes.use("/agent", agentRoutes);
apiRoutes.use("/", menuRoutes);
