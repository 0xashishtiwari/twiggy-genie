import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { rateLimit } from "../../middleware/rate-limit.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import * as authController from "./auth.controller";
import { loginSchema, signupSchema } from "./auth.validation";

export const authRoutes = Router();

const authRateLimit = rateLimit({
  max: 10,
  windowMs: 15 * 60_000,
  keyPrefix: "auth",
});

authRoutes.post(
  "/signup",
  authRateLimit,
  validateBody(signupSchema),
  authController.signup,
);
authRoutes.post(
  "/login",
  authRateLimit,
  validateBody(loginSchema),
  authController.login,
);
authRoutes.post("/logout", authenticate, authController.logout);
authRoutes.get("/me", authenticate, authController.me);
