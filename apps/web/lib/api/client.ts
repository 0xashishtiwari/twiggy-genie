import axios from "axios";

/**
 * Central API client. Point NEXT_PUBLIC_API_URL at the Twiggy Genie backend
 * when it is ready and the mock services below switch to live calls.
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "https://api.twiggygenie.example.com/v1";

export const USING_LIVE_API = Boolean(process.env.NEXT_PUBLIC_API_URL);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: { "Content-Type": "application/json" },
});
