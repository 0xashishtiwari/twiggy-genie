import { Router } from "express";
import { validateParams, validateQuery } from "../../middleware/validate.middleware";
import * as restaurantController from "./restaurant.controller";
import {
  restaurantIdParamSchema,
  restaurantListQuerySchema,
} from "./restaurant.schema";

export const restaurantRoutes = Router();

restaurantRoutes.get(
  "/",
  validateQuery(restaurantListQuerySchema),
  restaurantController.listRestaurants,
);
restaurantRoutes.get(
  "/:restaurantId",
  validateParams(restaurantIdParamSchema),
  restaurantController.getRestaurant,
);
