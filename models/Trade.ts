import mongoose, { Schema } from "mongoose";
import type { TradeStatus } from "@/lib/trade-outcome";

export interface ITrade {
    userId: string;
    /** Id of the setup in the chat, so saving it twice keeps one trade. */
    setupId: string;
    coinId: string;
    symbol: string;
    name: string;
    direction: "long" | "short";
    entry: number;
    stop: number;
    target: number;
    reason: string;
    status: TradeStatus;
    enteredAt?: Date;
    closedAt?: Date;
    exitPrice?: number;
    /** Prices up to here have been compared with the trade. */
    checkedAt: Date;
    /** When its result was read in the notifications. */
    seenAt?: Date;
    createdAt: Date;
}

const TradeSchema = new Schema<ITrade>(
    {
        userId: { type: String, required: true },
        setupId: { type: String, required: true },
        coinId: { type: String, required: true },
        symbol: { type: String, required: true },
        name: { type: String, required: true },
        direction: { type: String, enum: ["long", "short"], required: true },
        entry: { type: Number, required: true },
        stop: { type: Number, required: true },
        target: { type: Number, required: true },
        reason: { type: String, default: "" },
        status: { type: String, enum: ["waiting", "open", "target", "stopped", "closed"], default: "waiting" },
        enteredAt: Date,
        closedAt: Date,
        exitPrice: Number,
        checkedAt: { type: Date, default: Date.now },
        seenAt: Date,
    },
    { timestamps: true }
);

TradeSchema.index({ userId: 1, setupId: 1 }, { unique: true });

export default (mongoose.models.Trade as mongoose.Model<ITrade>) || mongoose.model<ITrade>("Trade", TradeSchema);
