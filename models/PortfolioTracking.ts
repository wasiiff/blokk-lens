import mongoose, { Schema } from "mongoose";

interface ITracking {
    userId: string;
    walletAddress: string;
}

/** What a wallet was worth, once per UTC day. The last visit of the day wins. */
interface ISnapshot extends ITracking {
    day: string;
    value: number;
}

/** The average price someone says they paid for a coin. */
interface ICost extends ITracking {
    coinId: string;
    price: number;
}

const wallet = {
    userId: { type: String, required: true },
    walletAddress: { type: String, required: true, lowercase: true },
};

const SnapshotSchema = new Schema<ISnapshot>({ ...wallet, day: { type: String, required: true }, value: { type: Number, required: true } });
SnapshotSchema.index({ userId: 1, walletAddress: 1, day: 1 }, { unique: true });

const CostSchema = new Schema<ICost>({ ...wallet, coinId: { type: String, required: true }, price: { type: Number, required: true } });
CostSchema.index({ userId: 1, walletAddress: 1, coinId: 1 }, { unique: true });

export const PortfolioSnapshot =
    (mongoose.models.PortfolioSnapshot as mongoose.Model<ISnapshot>) || mongoose.model<ISnapshot>("PortfolioSnapshot", SnapshotSchema);
export const PortfolioCost =
    (mongoose.models.PortfolioCost as mongoose.Model<ICost>) || mongoose.model<ICost>("PortfolioCost", CostSchema);
