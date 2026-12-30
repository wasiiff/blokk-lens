import { createHash } from "node:crypto";
import mongoose, { Schema } from "mongoose";
import { connectDB } from "./db";

interface Hit {
    _id: string;
    count: number;
    expiresAt: Date;
}

const RateLimitSchema = new Schema<Hit>({
    _id: String,
    count: { type: Number, default: 0 },
    // MongoDB removes the counter once its window is over.
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
});

const RateLimit: mongoose.Model<Hit> =
    mongoose.models.RateLimit || mongoose.model<Hit>("RateLimit", RateLimitSchema);

/** Counts one hit and says if `key` is still within `limit`. Kept in MongoDB so it holds across server instances. */
export async function withinLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
    await connectDB();
    const window = Math.floor(Date.now() / (windowSeconds * 1000));
    // Keys can hold emails and IPs, so only a hash is stored.
    const _id = createHash("sha256").update(`${key}:${windowSeconds}:${window}`).digest("hex");
    const hit = await RateLimit.findOneAndUpdate(
        { _id },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowSeconds * 1000) } },
        { upsert: true, returnDocument: "after" }
    );
    return (hit?.count ?? 1) <= limit;
}

/** Vercel overwrites x-forwarded-for, so callers cannot choose their own value there. */
export function clientIp(headers: Headers | Record<string, unknown> | undefined): string {
    const value = headers instanceof Headers ? headers.get("x-forwarded-for") : headers?.["x-forwarded-for"];
    return String(value ?? "").split(",")[0].trim() || "unknown";
}
