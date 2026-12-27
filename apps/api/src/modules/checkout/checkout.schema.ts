import { z } from "zod";

/**
 * Optional per-preview delivery details. All fields are optional:
 * omitted values fall back to the saved profile, then to a derived
 * city delivery point in the service. Supplied values are saved to
 * the profile so confirmation uses the same address.
 */
export const previewOrderSchema = z.object({
  deliveryAddress: z.string().trim().min(1).max(500).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export type PreviewOrderInput = z.infer<typeof previewOrderSchema>;

export const confirmOrderSchema = z.object({
  confirmationId: z.string().trim().min(1, "Confirmation ID is required"),
  /**
   * Must be true to place orders above the high-value threshold.
   * The preview response marks those orders with
   * requiresAdditionalConfirmation so clients can ask explicitly.
   */
  highValueConfirmed: z.boolean().optional().default(false),
});

export type ConfirmOrderInput = z.infer<typeof confirmOrderSchema>;
