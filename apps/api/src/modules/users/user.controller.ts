import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../../utils/api-error";
import { asyncHandler } from "../../utils/async-handler";
import * as userService from "./user.service";
import type { UpdateProfileInput } from "./user.validation";

function requireUserId(req: Request): string {
  if (!req.user) {
    throw ApiError.unauthorized("Authentication required");
  }
  return req.user.id;
}

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const data = await userService.getMe(requireUserId(req));
  res.status(200).json({
    success: true,
    message: "Profile fetched successfully",
    data,
  });
});

export const updateMe = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const input = req.body as UpdateProfileInput;
    const data = await userService.updateMe(requireUserId(req), input);
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data,
    });
  },
);
