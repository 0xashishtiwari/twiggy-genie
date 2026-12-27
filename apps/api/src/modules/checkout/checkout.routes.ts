import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import * as checkoutController from "./checkout.controller";
import { confirmOrderSchema, previewOrderSchema } from "./checkout.schema";

export const checkoutRoutes = Router();

checkoutRoutes.use(authenticate);

checkoutRoutes.post(
  "/preview",
  validateBody(previewOrderSchema),
  checkoutController.preview,
);
checkoutRoutes.post(
  "/confirm",
  validateBody(confirmOrderSchema),
  checkoutController.confirm,
);
