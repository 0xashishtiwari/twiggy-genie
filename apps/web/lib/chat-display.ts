/**
 * Presentation-only helpers for chat text.
 *
 * Backend assistant text can contain full UUIDs and ISO timestamps,
 * e.g. "Order placed successfully! Order ID: 58417a1d-…, status:
 * PLACED, total ₹686" or "This preview expires at 2026-12-27T…Z.".
 * Nothing here changes SSE events, APIs or auth — it only turns
 * those raw strings into short, human-readable UI (receipt cards,
 * `#<short-id>`, "Expires in 9 mins") at render time.
 */

const UUID_RE =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const ISO_STAMP =
  "\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|[+-]\\d{2}:?\\d{2})?";
const ISO_RE = new RegExp(`\\b${ISO_STAMP}\\b`, "g");

/** `#<short-id>` from a full UUID (first 6 hex chars, upper-cased). */
export function shortOrderId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9]/g, "");
  return clean ? `#${clean.slice(0, 6).toUpperCase()}` : id.trim();
}

function localTime(date: Date): string {
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Human expiry label: relative when it is under an hour away
 * ("Expires in 9 mins"), otherwise the local clock time
 * ("Expires at 7:14 PM"). Invalid dates never leak through.
 */
export function formatExpiry(
  value: string | number | Date,
  now: number = Date.now(),
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Expiry unavailable";
  const diffMs = date.getTime() - now;
  if (diffMs <= 0) return "Expired";
  const diffMins = Math.round(diffMs / 60_000);
  if (diffMins < 1) return "Expires in under a minute";
  if (diffMins < 60) {
    return `Expires in ${diffMins} min${diffMins === 1 ? "" : "s"}`;
  }
  return `Expires at ${localTime(date)}`;
}

/** Local clock/datetime label for a stray ISO timestamp. */
export function formatIsoLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Strip raw backend identifiers/timestamps from free-form chat
 * text: UUIDs become short order ids, "expires at <ISO>" becomes
 * a relative expiry, and any remaining ISO stamps become local
 * times. Confirmation ids are dropped entirely (they are internal
 * one-time tokens, meaningless to show even shortened).
 */
export function cleanChatText(text: string): string {
  let cleaned = text;
  // Drop "Confirmation ID <uuid>" (and a following space) entirely.
  cleaned = cleaned.replace(
    new RegExp(`Confirmation ID\\s+${UUID_RE.source}\\s*`, "gi"),
    "",
  );
  // "expires at <ISO>" -> relative/local expiry.
  cleaned = cleaned.replace(
    new RegExp(`\\bexpires at\\s+(${ISO_STAMP})`, "gi"),
    (_match, iso: string) => formatExpiry(iso),
  );
  cleaned = cleaned.replace(
    new RegExp(`\\bexpires\\s+(${ISO_STAMP})`, "gi"),
    (_match, iso: string) => formatExpiry(iso),
  );
  // Any remaining ISO timestamps -> readable local datetime.
  cleaned = cleaned.replace(ISO_RE, (iso) => formatIsoLabel(iso));
  // Remaining UUIDs -> short order ids. "Order ID: #<short-id>" reads
  // well; a bare UUID mid-sentence becomes "#<short-id>" too.
  cleaned = cleaned.replace(
    new RegExp(UUID_RE.source, "gi"),
    (id) => shortOrderId(id),
  );
  return cleaned.replace(/[ \t]{2,}/g, " ").trim();
}

export interface PlacedOrderInfo {
  orderId: string;
  shortId: string;
  status: string;
  total: number | null;
}

/** Parse an order-placed reply ("Order placed successfully! …"). */
export function parsePlacedOrder(text: string): PlacedOrderInfo | null {
  if (!/order placed/i.test(text)) return null;
  const idMatch = text.match(new RegExp(UUID_RE.source, "i"));
  const totalMatch = text.match(/\btotal\s*₹\s*([\d,]+(?:\.\d{1,2})?)/i);
  const statusMatch = text.match(
    /status[:\s]*([A-Z_]+)/i,
  );
  const total = totalMatch?.[1]
    ? Number(totalMatch[1].replace(/,/g, ""))
    : null;
  return {
    orderId: idMatch?.[0] ?? "",
    shortId: idMatch?.[0] ? shortOrderId(idMatch[0]) : "",
    status: (statusMatch?.[1] ?? "PLACED").toUpperCase(),
    total: total !== null && Number.isFinite(total) ? total : null,
  };
}

export interface PreviewTextItem {
  name: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
}

export interface PreviewTextInfo {
  restaurantName: string | null;
  items: PreviewTextItem[];
  subtotal: number | null;
  deliveryFee: number | null;
  total: number | null;
  expiresAt: string | null;
  estimatedDeliveryMinutes: number | null;
  deliveryAddress: string | null;
}

/**
 * Parse a plain-text order preview such as the backend's
 * "Here's your order preview from X:\n- Dish x2 at ₹… = ₹…\n
 * Subtotal ₹… + delivery ₹… = total ₹…. … expires at <ISO>."
 * Returns null when the text is not a preview or has no items.
 */
export function parsePreviewText(text: string): PreviewTextInfo | null {
  if (!/order preview/i.test(text)) return null;

  const items: PreviewTextItem[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(
      /^[-•*]\s+(.+?)\s+x\s*(\d+)\s+at\s+₹\s*([\d,]+(?:\.\d+)?)\s*=\s*₹\s*([\d,]+(?:\.\d+)?)/i,
    );
    if (m) {
      items.push({
        name: m[1]!.trim(),
        quantity: Number(m[2]),
        unitPrice: Number(m[3]!.replace(/,/g, "")),
        itemTotal: Number(m[4]!.replace(/,/g, "")),
      });
    }
  }
  if (items.length === 0) return null;

  const restaurant =
    text.match(/preview from\s+(.+?):/is)?.[1]?.trim() ?? null;
  const money = (re: RegExp): number | null => {
    const v = text.match(re)?.[1];
    if (!v) return null;
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  };
  const expiresAt =
    text.match(new RegExp(`expires at\\s+(${ISO_STAMP})`, "i"))?.[1] ?? null;
  const etaRaw = text.match(/delivery in\s+(\d+)\s+minutes/i)?.[1];

  return {
    restaurantName: restaurant,
    items,
    subtotal: money(/subtotal\s*₹\s*([\d,]+(?:\.\d+)?)/i),
    deliveryFee: money(/delivery\s*₹\s*([\d,]+(?:\.\d+)?)/i),
    total:
      // \b keeps "Subtotal ₹480" from matching as the total.
      money(/\btotal\s*₹\s*([\d,]+(?:\.\d+)?)/i) ??
      items.reduce((sum, item) => sum + item.itemTotal, 0),
    expiresAt,
    estimatedDeliveryMinutes: etaRaw ? Number(etaRaw) : null,
    deliveryAddress:
      text.match(/delivery in\s+\d+\s+minutes\s+to\s+([^.]+)\./i)?.[1]?.trim() ??
      null,
  };
}
