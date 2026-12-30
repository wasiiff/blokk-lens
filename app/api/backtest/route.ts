import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import { withinLimit } from '@/lib/rate-limit';
import { coinIdSchema } from '@/lib/validators/coin';
import BacktestResult from '@/models/BacktestResult';
import { runBacktest, WARM_UP } from '@/services/backtest';
import { getCoinMarketChart } from '@/services/crypto-service';

const requestSchema = z.object({
  coinId: coinIdSchema,
  coinSymbol: z.string().trim().min(1).max(40),
  days: z.number().int().min(30).max(365).default(90),
  initialCapital: z.number().min(1).max(1e9).default(10000),
  strategyParams: z.object({ minConfidence: z.number().min(0).max(100).default(50) }).default({ minConfidence: 50 }),
});

const unauthorized = () => NextResponse.json({ error: 'Sign in to use backtests.' }, { status: 401 });

// GET - Fetch user's backtest results
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return unauthorized();

    const coinId = req.nextUrl.searchParams.get('coinId');
    const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 10));

    await dbConnect();
    const results = await BacktestResult.find({ userId: session.user.id, ...(coinId && { coinId }) })
      .sort({ createdAt: -1 })
      .limit(limit);

    return NextResponse.json(results);
  } catch (error) {
    console.error('Error fetching backtest results:', error);
    return NextResponse.json({ error: 'Failed to fetch results' }, { status: 500 });
  }
}

// POST - Run a new backtest
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return unauthorized();

    const parsed = requestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Check the period, capital and confidence values.' }, { status: 400 });
    }
    const { coinId, coinSymbol, days, initialCapital, strategyParams } = parsed.data;

    if (!(await withinLimit(`backtest:${session.user.id}`, 30, 60 * 60))) {
      return NextResponse.json({ error: 'You have run 30 backtests this hour. Try again later.' }, { status: 429 });
    }

    // Over 90 days both providers send daily prices. The extra days warm the indicators up,
    // except on the 1-year range, where 365 days is all the free data plan allows.
    const chart = await getCoinMarketChart(coinId, 'usd', Math.min(365, Math.max(91, days + WARM_UP)));
    const points = (chart?.prices ?? []) as [number, number][];
    if (points.length <= WARM_UP) {
      return NextResponse.json({ error: 'This coin has too little price history to backtest.' }, { status: 400 });
    }

    const start = Math.max(WARM_UP, points.length - days);
    const { trades, ...summary } = runBacktest(points.map(([, price]) => price), {
      initialCapital,
      minConfidence: strategyParams.minConfidence,
      start,
    });

    const result = await BacktestResult.create({
      userId: session.user.id,
      coinId,
      coinSymbol,
      strategyName: 'Technical Signals',
      strategyParams,
      startDate: new Date(points[start][0]),
      endDate: new Date(points[points.length - 1][0]),
      initialCapital,
      ...summary,
      tradeHistory: trades.slice(-20).map(({ index, ...trade }) => ({ ...trade, date: new Date(points[index][0]) })),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Error running backtest:', error);
    return NextResponse.json({ error: 'The backtest didn’t run. The price provider may be busy, so try again.' }, { status: 500 });
  }
}

// DELETE - Delete a backtest result
export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return unauthorized();

    const resultId = req.nextUrl.searchParams.get('resultId');
    if (!isValidObjectId(resultId)) {
      return NextResponse.json({ error: 'Result ID required' }, { status: 400 });
    }

    await dbConnect();
    const result = await BacktestResult.findOneAndDelete({ _id: resultId, userId: session.user.id });
    if (!result) return NextResponse.json({ error: 'Result not found' }, { status: 404 });

    return NextResponse.json({ message: 'Backtest result deleted successfully' });
  } catch (error) {
    console.error('Error deleting backtest result:', error);
    return NextResponse.json({ error: 'Failed to delete result' }, { status: 500 });
  }
}
