import axios, { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { getApiErrorMessage, toApiClientError } from "./errors";

function axiosErrorWith(
  status: number,
  data: unknown,
  message = "Request failed",
): AxiosError {
  const response = {
    status,
    statusText: "",
    data,
    headers: {},
    config: { headers: new axios.AxiosHeaders() },
  } as AxiosError["response"];
  return new AxiosError(
    message,
    "ERR_BAD_REQUEST",
    undefined,
    undefined,
    response,
  );
}

describe("toApiClientError", () => {
  it("preserves backend messages for 401/403/404/409/410/500", () => {
    for (const status of [401, 403, 404, 409, 410, 500]) {
      const err = toApiClientError(
        axiosErrorWith(status, { success: false, message: `msg-${status}` }),
      );
      expect(err.status).toBe(status);
      expect(err.message).toBe(`msg-${status}`);
    }
  });

  it("preserves validation field errors", () => {
    const err = toApiClientError(
      axiosErrorWith(400, {
        success: false,
        message: "Validation failed",
        errors: [
          { field: "email", message: "That email looks off" },
          { field: "password", message: "Too short" },
        ],
      }),
    );
    expect(err.fieldErrors).toEqual([
      { field: "email", message: "That email looks off" },
      { field: "password", message: "Too short" },
    ]);
  });

  it("maps rate limiting and network failures to friendly messages", () => {
    expect(toApiClientError(axiosErrorWith(429, {})).message).toContain(
      "Too many attempts",
    );
    const network = new AxiosError("Network Error", "ERR_NETWORK");
    expect(getApiErrorMessage(network)).toContain("Could not reach the server");
  });

  it("wraps unknown errors generically", () => {
    const err = toApiClientError(new Error("secret internals"));
    expect(err.status).toBe(0);
    expect(err.message).not.toContain("secret");
  });
});
