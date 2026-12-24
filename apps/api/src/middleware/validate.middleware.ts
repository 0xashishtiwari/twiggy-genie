import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

/**
 * Parses and validates the request body with a Zod schema, replacing
 * req.body with the parsed value. Unknown keys are stripped by Zod,
 * and services additionally pick fields explicitly, which prevents
 * mass assignment of fields like id or passwordHash.
 */
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body ?? {});
      next();
    } catch (err) {
      next(err);
    }
  };
}
