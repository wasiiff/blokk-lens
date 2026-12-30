import { z } from "zod";
import { coinIdSchema } from "./coin";

/** `id` comes from whoever asks, so saving the same alert twice keeps one. */
export const newAlertSchema = z.object({
    id: z.string().regex(/^[\w-]{1,80}$/),
    coinId: coinIdSchema,
    price: z.number().positive().max(1e12),
});
export type NewAlert = z.infer<typeof newAlertSchema>;
