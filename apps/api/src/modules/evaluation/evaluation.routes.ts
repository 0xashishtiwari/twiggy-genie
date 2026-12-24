import { Router } from "express";
import { rateLimit } from "../../middleware/rate-limit.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import * as evaluationController from "./evaluation.controller";
import { evalTokenSchema } from "./evaluation.validation";

export const evaluationRoutes = Router();

evaluationRoutes.post(
  "/token",
  rateLimit({ max: 20, windowMs: 15 * 60_000, keyPrefix: "eval" }),
  validateBody(evalTokenSchema),
  evaluationController.createToken,
);
