/**
 * Tool errors from the MCP adapter include the backend's
 * client-safe tool message ("Error calling tool add_to_cart: Dish
 * contains allergen..."). Surface that message (truncated) to the
 * user; anything unexpected becomes a generic failure so internals
 * and stack traces never reach the client.
 */
export function toolErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const message = err.message;
    const marker = ": ";
    const lastMarker = message.lastIndexOf(marker);
    const candidate = (
      lastMarker >= 0 ? message.slice(lastMarker + marker.length) : message
    ).trim();
    if (
      candidate.length > 0 &&
      candidate.length <= 300 &&
      !/at\s+.+\(|node_modules|Error calling tool.*stack/i.test(candidate)
    ) {
      return candidate;
    }
    return "That action could not be completed. Please try again.";
  }
  return "That action could not be completed. Please try again.";
}

export function genericToolFailure(): string {
  return "That action could not be completed. Please try again.";
}
