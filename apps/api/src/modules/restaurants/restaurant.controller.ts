import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import * as restaurantService from "./restaurant.service";
import type {
  RestaurantIdParams,
  RestaurantListQuery,
} from "./restaurant.schema";

export const listRestaurants = asyncHandler(async (req: Request, res: Response) => {
  // Query was validated and coerced by validateQuery middleware.
  const query = req.query as unknown as RestaurantListQuery;
  const data = await restaurantService.listRestaurants(query);
  res.status(200).json({
    success: true,
    message: "Restaurants fetched successfully",
    data,
  });
});

export const getRestaurant = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId } = req.params as unknown as RestaurantIdParams;
  const data = await restaurantService.getRestaurantById(restaurantId);
  res.status(200).json({
    success: true,
    message: "Restaurant fetched successfully",
    data,
  });
});
