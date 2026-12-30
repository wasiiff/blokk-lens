"use client";

import { memo } from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BookmarkPlus, Check } from 'lucide-react';
import ComparisonTable from '@/components/coins/ComparisonTable';
import TradeLevels from '@/components/journal/TradeLevels';
import { Button } from '@/components/ui/button';
import type { AssistantCard } from '@/lib/assistant-cards';
import type { TradeSetup } from '@/lib/validators/trade';
import { saveTrade } from '@/services/queries';
import PriceChart from './PriceChart';

const CARD = 'rounded-xl border bg-card p-4';
const cardLink = 'inline-flex items-center gap-1 rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring';

function SetupCard({ setup }: { setup: TradeSetup }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveTrade(setup),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trades'] }),
  });

  return (
    <section aria-label={`${setup.name} trade setup`} className={CARD}>
      <TradeLevels trade={setup} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {save.isSuccess ? (
          <>
            <p role="status" className="inline-flex h-9 items-center gap-1.5 text-sm font-medium"><Check aria-hidden className="size-4" />Saved to your journal</p>
            <Link href="/journal" className={cardLink}>Open journal<ArrowRight aria-hidden className="size-3.5" /></Link>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => save.mutate()} disabled={save.isPending}>
              <BookmarkPlus />
              {save.isPending ? 'Saving…' : 'Save to journal'}
            </Button>
            <p role={save.isError ? 'alert' : undefined} className="text-xs text-muted-foreground">
              {save.isError ? "It wasn't saved. Try again." : 'Theoretical setup, not financial advice'}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

/** Charts, tables and trade setups shown under an answer. */
function AssistantCards({ cards }: { cards: AssistantCard[] }) {
  return cards.map((card, index) => {
    if (card.type === 'setup') return <SetupCard key={card.setup.id} setup={card.setup} />;
    if (card.type === 'comparison') {
      return (
        <section key={index} aria-label="Comparison" className={CARD}>
          <ComparisonTable coins={card.coins} />
          <Link href={`/compare?coins=${card.coins.map(({ id }) => encodeURIComponent(id)).join(',')}`} className={`${cardLink} mt-3`}>
            Compare on a chart<ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </section>
      );
    }
    return (
      <section key={index} aria-label={`${card.name} price chart`} className={CARD}>
        <PriceChart coinId={card.coinId} defaultDays={card.days} compact>
          <Link href={`/coins/${card.coinId}`} className="rounded-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            {card.name} <span className="font-normal text-muted-foreground">{card.symbol.toUpperCase()}</span>
          </Link>
        </PriceChart>
      </section>
    );
  });
}

export default memo(AssistantCards);
