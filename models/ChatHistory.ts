import mongoose, { Schema, Document } from 'mongoose';
import type { AssistantCard } from '@/lib/assistant-cards';

export interface IChatMessage {
  /** The id the browser knows this message by. */
  messageId?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  feedback?: 'up' | 'down' | null;
  metadata?: {
    cards?: AssistantCard[];
    coinId?: string;
    coinSymbol?: string;
    priceAtTime?: number;
    analysisType?: string;
    sources?: {
      title: string;
      url: string;
      snippet: string;
      publishedDate?: string;
      favicon?: string;
      image?: string;
    }[];
  };
}

export interface IChatHistory extends Document {
  userId: string;
  sessionId: string;
  messages: IChatMessage[];
  title?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>({
  messageId: String,
  role: { type: String, required: true, enum: ['user', 'assistant', 'system'] },
  // An answer can be cards alone.
  content: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now },
  feedback: { type: String, enum: ['up', 'down', null] },
  metadata: {
    // Checked with assistantCardSchema before saving.
    cards: { type: [Schema.Types.Mixed], default: undefined },
    coinId: String,
    coinSymbol: String,
    priceAtTime: Number,
    analysisType: String,
    sources: [{
      title: String,
      url: String,
      snippet: String,
      publishedDate: String,
      favicon: String,
      image: String,
    }],
  },
}, { _id: true }); // Ensure each message gets an _id

const ChatHistorySchema = new Schema<IChatHistory>(
  {
    userId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true, unique: true, index: true },
    messages: [ChatMessageSchema],
    title: { type: String },
  },
  { timestamps: true }
);

// Create compound index for efficient queries
ChatHistorySchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.ChatHistory || 
  mongoose.model<IChatHistory>('ChatHistory', ChatHistorySchema);
