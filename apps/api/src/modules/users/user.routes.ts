import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import * as userController from "./user.controller";
import { updateProfileSchema } from "./user.validation";

export const userRoutes = Router();

userRoutes.get("/me", authenticate, userController.getMe);
userRoutes.patch(
  "/me",
  authenticate,
  validateBody(updateProfileSchema),
  userController.updateMe,
);
