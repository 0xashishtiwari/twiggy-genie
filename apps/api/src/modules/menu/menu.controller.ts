import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import * as menuService from "./menu.service";
import type {
  DishIdParams,
  DishListQuery,
  MenuQuery,
  RestaurantMenuParams,
} from "./menu.schema";

export const getRestaurantMenu = asyncHandler(
  async (req: Request, res: Response) => {
    const { restaurantId } = req.params as unknown as RestaurantMenuParams;
    const query = req.query as unknown as MenuQuery;
    const data = await menuService.getRestaurantMenu(restaurantId, query);
    res.status(200).json({
      success: true,
      message: "Menu fetched successfully",
      data,
    });
  },
);

export const getDish = asyncHandler(async (req: Request, res: Response) => {
  const { dishId } = req.params as unknown as DishIdParams;
  const data = await menuService.getDishById(dishId);
  res.status(200).json({
    success: true,
    message: "Dish fetched successfully",
    data,
  });
});

export const listDishes = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as DishListQuery;
  const data = await menuService.searchDishes(query);
  res.status(200).json({
    success: true,
    message: "Dishes fetched successfully",
    data,
  });
});
