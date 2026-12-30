import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { connectDB } from '@/lib/db'
import { clientIp, withinLimit } from '@/lib/rate-limit'
import { PortfolioSnapshot } from '@/models/PortfolioTracking'
import { getPortfolio } from '@/services/portfolio'

type Portfolio = Awaited<ReturnType<typeof getPortfolio>>

/** Keeps today's total for signed-in readers. A partial total would look like a loss, so it is skipped. */
async function recordValue({ walletAddress, totalValue, balances, failedChains }: Portfolio) {
  if (failedChains.length > 0 || balances.some(({ price }) => price === null)) return
  const session = await getServerSession(authOptions)
  if (!session) return
  await connectDB()
  await PortfolioSnapshot.updateOne(
    { userId: session.user.id, walletAddress: walletAddress.toLowerCase(), day: new Date().toISOString().slice(0, 10) },
    { $set: { value: totalValue } },
    { upsert: true }
  )
}

export async function GET(request: NextRequest) {
  const walletAddress = request.nextUrl.searchParams.get('address')
  if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    return NextResponse.json({ error: 'A valid wallet address is required' }, { status: 400 })
  }

  try {
    // Every request fans out to eight networks. If the counter itself is down, let the reader through.
    const allowed = await withinLimit(`portfolio:${clientIp(request.headers)}`, 60, 10 * 60).catch(() => true)
    if (!allowed) {
      return NextResponse.json({ error: 'Too many refreshes. Wait a few minutes and try again.' }, { status: 429 })
    }

    const portfolio = await getPortfolio(walletAddress)
    await recordValue(portfolio).catch((error) => console.error('Portfolio value not recorded:', error))
    return NextResponse.json(portfolio)
  } catch (error) {
    console.error('Portfolio API error:', error)
    return NextResponse.json({ error: 'Balances or prices didn’t load. Try again in a moment.' }, { status: 502 })
  }
}
