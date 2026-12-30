import { z } from "zod";
import { coinIdSchema } from "./coin";

const price = z.number().positive().max(1e12);

export const tradeSetupSchema = z.object({
    id: z.string().regex(/^[\w-]{1,80}$/),
    coinId: coinIdSchema,
    symbol: z.string().min(1).max(40),
    name: z.string().min(1).max(100),
    direction: z.enum(["long", "short"]),
    entry: price,
    stop: price,
    target: price,
    reason: z.string().max(600),
}).refine(
    ({ direction, entry, stop, target }) => (direction === "long" ? stop < entry && entry < target : target < entry && entry < stop),
    "A long needs stop < entry < target. A short needs target < entry < stop."
);
export type TradeSetup = z.infer<typeof tradeSetupSchema>;
