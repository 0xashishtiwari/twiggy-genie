import axios from "axios";

/**
 * Central API client for the Twiggy Genie backend (apps/api).
 * NEXT_PUBLIC_API_URL points at the API origin (for example
 * http://localhost:5000). Routes on the backend live under /api, so
 * the origin is normalized to end with /api here. When the variable
 * is unset we default to the local backend. There is no mock-data
 * fallback: failures surface as typed ApiClientErrors in the UI.
 */
const rawOrigin = process.env.NEXT_PUBLIC_API_URL?.trim();
const origin = rawOrigin
  ? rawOrigin.replace(/\/+$/, "")
  : "http://localhost:5000";

export const API_BASE_URL = origin.endsWith("/api") ? origin : `${origin}/api`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // Hosted Postgres (Neon) can take >10s to wake from suspend; 30s
  // matches the database connect_timeout instead of failing the
  // first cart fetch (which previously left the panel empty).
  timeout: 30000,
  // Send the HttpOnly access_token cookie on browser requests. The JWT
  // itself is never stored in localStorage or sessionStorage.
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});
