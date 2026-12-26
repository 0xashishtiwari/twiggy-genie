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
  const { data } = await apiClient.post<ApiResponse<MeResponse>>(
    "/auth/login",
    {
      email,
      password,
    },
  );
  return data.data;
}

export async function logoutRequest(): Promise<void> {
  await apiClient.post("/auth/logout");
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string | null;
  city?: string;
  deliveryAddress?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  diet?: "veg" | "nonveg" | "jain" | "eggetarian";
  allergens?: string[];
  defaultBudget?: number;
  spicePreference?: "mild" | "medium" | "hot";
  notifications?: boolean;
}

export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<MeResponse> {
  const { data } = await apiClient.patch<ApiResponse<MeResponse>>(
    "/users/me",
    payload,
  );
  return data.data;
}

export async function fetchMe(): Promise<MeResponse> {
  const { data } = await apiClient.get<ApiResponse<MeResponse>>("/auth/me");
  return data.data;
}

/** Extracts a human-readable message from an API error. */
export { getApiErrorMessage } from "./errors";
