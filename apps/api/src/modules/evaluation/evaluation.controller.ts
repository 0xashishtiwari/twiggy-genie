import type { NextFunction, Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import * as evaluationService from "./evaluation.service";
import type { EvalTokenInput } from "./evaluation.validation";

export const createToken = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const input = req.body as EvalTokenInput;
    const token = await evaluationService.createEvalToken(input);
    // Exact evaluation contract: the raw token is returned once.
    res.status(201).json({ token });
  },
);
