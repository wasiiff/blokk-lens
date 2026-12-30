import { z } from "zod";

/** What the assistant remembers about someone. Fixed choices and numbers only, so no text can slip into its instructions. */
export const preferencesSchema = z.object({
    currency: z.string().regex(/^[A-Z]{3}$/).describe("Three-letter code of the currency they think in, like EUR"),
    timeframe: z.enum(["hourly", "daily"]).describe("hourly for short trades, daily for swings and longer"),
    risk: z.enum(["low", "medium", "high"]),
    accountSize: z.number().positive().max(1e12).describe("Trading account in US dollars"),
    riskPercent: z.number().positive().max(100).describe("Percent of the account they risk on one trade"),
}).partial();
export type Preferences = z.infer<typeof preferencesSchema>;
