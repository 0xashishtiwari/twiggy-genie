import { z } from "zod";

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
