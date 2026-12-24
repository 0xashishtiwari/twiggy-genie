import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../middleware/validate.middleware";
import * as orderController from "./order.controller";
import {
  cancelOrderSchema,
  orderIdParamSchema,
  orderListQuerySchema,
} from "./order.schema";

export const orderRoutes = Router();

orderRoutes.use(authenticate);

orderRoutes.get(
  "/",
  validateQuery(orderListQuerySchema),
  orderController.listOrders,
);
orderRoutes.get(
  "/:orderId",
  validateParams(orderIdParamSchema),
  orderController.getOrder,
);
orderRoutes.get(
  "/:orderId/track",
  validateParams(orderIdParamSchema),
  orderController.trackOrder,
);
orderRoutes.post(
  "/:orderId/cancel",
  validateParams(orderIdParamSchema),
  validateBody(cancelOrderSchema),
  orderController.cancelOrder,
);
