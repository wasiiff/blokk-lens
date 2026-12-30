import { z } from "zod";

/** A CoinGecko id. Rejects anything that could change the path or query of an upstream URL. */
export const coinIdSchema = z.string().max(128).regex(/^(?!\.+$)[^\s/\\?#%&,]+$/, "Invalid coin id");

/** How many coins can be compared at once. Each one gets its own line colour. */
export const MAX_COMPARED = 4;

const figure = z.number().nullable();

export const comparedCoinSchema = z.object({
    id: coinIdSchema,
    symbol: z.string().max(40),
    name: z.string().max(100),
    image: z.string().max(500),
    price: figure,
    change24h: figure,
    change7d: figure,
    change30d: figure,
    change1y: figure,
    marketCap: figure,
    rank: figure,
    volume24h: figure,
    athChange: figure,
    circulatingSupply: figure,
    maxSupply: figure,
});
export type ComparedCoin = z.infer<typeof comparedCoinSchema>;
