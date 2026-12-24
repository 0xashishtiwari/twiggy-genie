import axios from "axios";
import { apiClient } from "./client";

/**
 * Shapes returned by the backend auth endpoints
 * (apps/api/src/modules/auth). The backend sets an HttpOnly
 * access_token cookie on login; user/profile data comes back in the
 * JSON body, but the credential itself is never exposed to JS.
 */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthProfile {
  id: string;
  userId: string;
  phone: string | null;
  diet: string;
  allergens: string[];
  city: string;
  defaultBudget: number;
  spicePreference: string;
  notifications: boolean;
  deliveryAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MeResponse {
  user: AuthUser;
  profile: AuthProfile;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export async function signupRequest(
  name: string,
  email: string,
  password: string,
): Promise<MeResponse> {
  const { data } = await apiClient.post<ApiResponse<MeResponse>>(
    "/auth/signup",
    { name, email, password },
  );
  return data.data;
}

export async function loginRequest(
  email: string,
  password: string,
): Promise<MeResponse> {
  const { data } = await apiClient.post<ApiResponse<MeResponse>>("/auth/login", {
    email,
    password,
  });
  return data.data;
}

export async function logoutRequest(): Promise<void> {
  await apiClient.post("/auth/logout");
}

export async function fetchMe(): Promise<MeResponse> {
  const { data } = await apiClient.get<ApiResponse<MeResponse>>("/auth/me");
  return data.data;
}

/** Extracts a human-readable message from an API error. */
export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data as
      | { message?: unknown }
      | undefined;
    if (typeof responseData?.message === "string" && responseData.message) {
      return responseData.message;
    }
    if (error.response?.status === 429) {
      return "Too many attempts. Please wait a moment and try again.";
    }
    if (!error.response) {
      return "Could not reach the server. Check that the API is running, then try again.";
    }
    return "Something went wrong. Please try again.";
  }
  return "Something went wrong. Please try again.";
}
