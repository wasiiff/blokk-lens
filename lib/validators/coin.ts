import { z } from "zod";

/** A CoinGecko id. Rejects anything that could change the path or query of an upstream URL. */
export const coinIdSchema = z.string().max(128).regex(/^(?!\.+$)[^\s/\\?#%&,]+$/, "Invalid coin id");
