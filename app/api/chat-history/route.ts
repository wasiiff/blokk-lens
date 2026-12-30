import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import ChatHistory from '@/models/ChatHistory';
import dbConnect from '@/lib/db';

export const runtime = 'nodejs';

const feedbackSchema = z.object({
  sessionId: z.string().min(1).max(100),
  messageId: z.string().min(1).max(100),
  feedback: z.enum(['up', 'down']).nullable(),
});

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');

    if (sessionId) {
      // Get specific chat session
      const chat = await ChatHistory.findOne({
        userId: session.user.id,
        sessionId,
      });
      return NextResponse.json(chat);
    }

    // Get all chat sessions for user
    const chats = await ChatHistory.find({ userId: session.user.id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .select('sessionId title createdAt updatedAt');

    return NextResponse.json(chats);
  } catch (error) {
    console.error('Error fetching chat history:', error);
    return NextResponse.json(
      { error: 'Failed to fetch chat history' },
      { status: 500 }
    );
  }
}

/** Rates one answer. */
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = feedbackSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid feedback' }, { status: 400 });
    }
    const { sessionId, messageId, feedback } = parsed.data;

    await dbConnect();
    // Chats from before messages had their own id are found by the database id.
    const ids = [{ messageId }, ...(isValidObjectId(messageId) ? [{ _id: messageId }] : [])];
    const { matchedCount } = await ChatHistory.updateOne(
      { userId: session.user.id, sessionId, messages: { $elemMatch: { role: 'assistant', $or: ids } } },
      { $set: { 'messages.$.feedback': feedback } }
    );
    if (matchedCount === 0) {
      return NextResponse.json({ error: 'Answer not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error saving feedback:', error);
    return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID required' },
        { status: 400 }
      );
    }

    await dbConnect();

    await ChatHistory.deleteOne({
      userId: session.user.id,
      sessionId,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting chat history:', error);
    return NextResponse.json(
      { error: 'Failed to delete chat history' },
      { status: 500 }
    );
  }
}
