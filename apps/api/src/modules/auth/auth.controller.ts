import type { CookieOptions, NextFunction, Request, Response } from "express";
import { getEnv } from "../../config/env";
import { ACCESS_TOKEN_COOKIE } from "../../middleware/auth.middleware";
import { ApiError } from "../../utils/api-error";
import { asyncHandler } from "../../utils/async-handler";
import * as authService from "./auth.service";
import type { LoginInput, SignupInput } from "./auth.validation";

function cookieOptions(maxAge?: number): CookieOptions {
  const env = getEnv();
  const production = env.NODE_ENV === "production";
  return {
    httpOnly: true,
    // Cross-site production deployments need SameSite=None plus Secure.
    // Local http development uses Lax without Secure so the cookie works.
    secure: production,
    sameSite: production ? "none" : "lax",
    path: "/",
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

export const signup = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const input = req.body as SignupInput;
    const data = await authService.signup(input);
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data,
    });
  },
);

export const login = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const input = req.body as LoginInput;
    const { session, data } = await authService.login(input);
    res.cookie(
      ACCESS_TOKEN_COOKIE,
      session.token,
      cookieOptions(session.expiresAt.getTime() - Date.now()),
    );
    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data,
    });
  },
);

export const logout = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    if (!req.user || !req.sessionId) {
      throw ApiError.unauthorized("Authentication required");
    }
    await authService.logout(req.sessionId);
    res.clearCookie(ACCESS_TOKEN_COOKIE, cookieOptions());
    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  },
);

export const me = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    if (!req.user) {
      throw ApiError.unauthorized("Authentication required");
    }
    const data = await authService.getCurrentUser(req.user.id);
    res.status(200).json({
      success: true,
      message: "Current user fetched successfully",
      data,
    });
  },
);
