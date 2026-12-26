"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import {
  fetchMe,
  loginRequest,
  logoutRequest,
  signupRequest,
  type MeResponse,
} from "@/lib/api/auth";
import type { LoginValues, SignupValues } from "@/lib/auth-schemas";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: MeResponse | null;
  status: AuthStatus;
  login: (input: LoginValues) => Promise<MeResponse>;
  signup: (input: SignupValues) => Promise<MeResponse>;
  logout: () => Promise<void>;
  isLoggingIn: boolean;
  isSigningUp: boolean;
  isLoggingOut: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Authentication state backed by the HttpOnly session cookie.
 * The current user is always revalidated against GET /api/auth/me,
 * so a page refresh restores the session from the cookie instead of
 * trusting anything stored on the client. The backend remains the
 * authority: it verifies the JWT signature and the server-side
 * session record on every request.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
    retry: false,
    staleTime: 5 * 60_000,
  });

  // If any other request comes back 401 (expired or revoked session),
  // refresh the current-user query so guards re-evaluate promptly.
  useEffect(() => {
    const interceptorId = apiClient.interceptors.response.use(
      (response) => response,
      (error: unknown) => {
        const status = (
          error as { response?: { status?: number }; config?: { url?: string } }
        )?.response?.status;
        const url = String(
          (error as { config?: { url?: string } })?.config?.url ?? "",
        );
        if (
          status === 401 &&
          !url.includes("/auth/me") &&
          !url.includes("/auth/login")
        ) {
          void queryClient.invalidateQueries({ queryKey: ["me"] });
        }
        return Promise.reject(error);
      },
    );
    return () => {
      apiClient.interceptors.response.eject(interceptorId);
    };
  }, [queryClient]);

  const loginMutation = useMutation({
    mutationFn: (input: LoginValues) =>
      loginRequest(input.email, input.password),
    onSuccess: (data) => {
      queryClient.setQueryData(["me"], data);
    },
  });

  const signupMutation = useMutation({
    mutationFn: (input: SignupValues) =>
      signupRequest(input.name, input.email, input.password),
    // Deliberately no cache write: signup does not set a session
    // cookie on the backend. The signup form logs in right after.
  });

  const logoutMutation = useMutation({
    mutationFn: logoutRequest,
    onSettled: () => {
      queryClient.removeQueries({ queryKey: ["me"] });
    },
  });

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data ?? null,
      status: meQuery.isPending
        ? "loading"
        : meQuery.data
          ? "authenticated"
          : "unauthenticated",
      login: (input) => loginMutation.mutateAsync(input),
      signup: (input) => signupMutation.mutateAsync(input),
      logout: async () => {
        try {
          await logoutMutation.mutateAsync();
        } catch {
          // Even if the server call fails (already revoked, offline),
          // clear local auth state by refetching /me in onSettled.
        }
      },
      isLoggingIn: loginMutation.isPending,
      isSigningUp: signupMutation.isPending,
      isLoggingOut: logoutMutation.isPending,
    }),
    [
      meQuery.data,
      meQuery.isPending,
      loginMutation,
      signupMutation,
      logoutMutation,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
