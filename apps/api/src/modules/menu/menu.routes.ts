import { Router } from "express";
import { validateParams, validateQuery } from "../../middleware/validate.middleware";
import * as menuController from "./menu.controller";
import {
  dishIdParamSchema,
  dishListQuerySchema,
  menuQuerySchema,
  restaurantMenuParamsSchema,
} from "./menu.schema";

export const menuRoutes = Router();

menuRoutes.get(
  "/restaurants/:restaurantId/menu",
  validateParams(restaurantMenuParamsSchema),
  validateQuery(menuQuerySchema),
  menuController.getRestaurantMenu,
);
menuRoutes.get(
  "/dishes/:dishId",
  validateParams(dishIdParamSchema),
  menuController.getDish,
);
menuRoutes.get(
  "/dishes",
  validateQuery(dishListQuerySchema),
  menuController.listDishes,
);
