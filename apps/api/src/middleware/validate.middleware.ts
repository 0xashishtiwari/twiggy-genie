import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

/**
 * Parses and validates the request body with a Zod schema, replacing
 * req.body with the parsed value. Unknown keys are stripped by Zod,
 * and services additionally pick fields explicitly, which prevents
 * mass assignment of fields like id or passwordHash.
 */
export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body ?? {});
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Parses query parameters with Zod (including coercion of strings to
 * numbers/booleans) and replaces req.query with the parsed value.
 * Express 5 exposes req.query through a getter, so the parsed value
 * is installed as an own property via defineProperty.
 */
export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      Object.defineProperty(req, "query", {
        value: parsed,
        configurable: true,
      });
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Parses route parameters with Zod and replaces req.params. */
export function validateParams(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.params);
      Object.defineProperty(req, "params", {
        value: parsed,
        configurable: true,
      });
      next();
    } catch (err) {
      next(err);
    }
  };
}
