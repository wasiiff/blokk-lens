import mongoose, { Schema } from "mongoose";
import type { AlertDirection } from "@/lib/alerts";

export interface IAlert {
    userId: string;
    /** Id given by the form or the chat, so saving twice keeps one alert. */
    requestId: string;
    coinId: string;
    symbol: string;
    name: string;
    direction: AlertDirection;
    price: number;
    triggeredAt?: Date;
    triggeredPrice?: number;
    seenAt?: Date;
    createdAt: Date;
}

const AlertSchema = new Schema<IAlert>(
    {
        userId: { type: String, required: true },
        requestId: { type: String, required: true },
        coinId: { type: String, required: true },
        symbol: { type: String, required: true },
        name: { type: String, required: true },
        direction: { type: String, enum: ["above", "below"], required: true },
        price: { type: Number, required: true },
        triggeredAt: Date,
        triggeredPrice: Number,
        seenAt: Date,
    },
    { timestamps: true }
);

AlertSchema.index({ userId: 1, requestId: 1 }, { unique: true });
AlertSchema.index({ triggeredAt: 1 });

export default (mongoose.models.Alert as mongoose.Model<IAlert>) || mongoose.model<IAlert>("Alert", AlertSchema);
