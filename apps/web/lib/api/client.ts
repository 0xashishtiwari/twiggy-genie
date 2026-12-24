import axios from "axios";

/**
 * Central API client for the Twiggy Genie backend (apps/api).
 * NEXT_PUBLIC_API_URL points at the API origin (for example
 * http://localhost:5000). Routes on the backend live under /api, so
 * the origin is normalized to end with /api here. When the variable
 * is unset we default to the local backend so auth works in dev
 * out of the box; catalogue services fall back to mock data unless
 * the variable is explicitly set (see USING_LIVE_API).
 */
const rawOrigin = process.env.NEXT_PUBLIC_API_URL?.trim();
const origin = rawOrigin
  ? rawOrigin.replace(/\/+$/, "")
  : "http://localhost:5000";

export const API_BASE_URL = origin.endsWith("/api") ? origin : `${origin}/api`;

/**
 * Whether catalogue services should call the real backend instead of
 * mock data. Auth always uses the real client: in development it talks
 * to http://localhost:5000 by default, and errors surface in the UI.
 */
export const USING_LIVE_API = Boolean(rawOrigin);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  // Send the HttpOnly access_token cookie on browser requests. The JWT
  // itself is never stored in localStorage or sessionStorage.
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});
