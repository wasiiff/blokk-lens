import { Suspense } from 'react';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import TradingAssistantRedesigned from '@/components/trading-assistant/TradingAssistantRedesigned';
import BlockLoader from '@/components/ui/block-loader';
import { authOptions } from '@/lib/auth';
import { loginHref } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'AI Trading Assistant | BlokLens',
  description: 'Get AI-powered trading insights, technical analysis, and market predictions for cryptocurrencies',
};

export default async function TradingAssistantPage({ searchParams }: PageProps<'/trading-assistant'>) {
  if (!(await getServerSession(authOptions))) {
    // Bring the question or the saved chat along, so nothing is retyped after signing in.
    const { q, sessionId } = await searchParams;
    const kept = new URLSearchParams();
    if (typeof q === 'string') kept.set('q', q);
    if (typeof sessionId === 'string') kept.set('sessionId', sessionId);
    redirect(loginHref(kept.size ? `/trading-assistant?${kept}` : '/trading-assistant'));
  }

  return (
    <Suspense fallback={<BlockLoader className="min-h-screen" />}>
      <TradingAssistantRedesigned />
    </Suspense>
  );
}
