"use client";

import { memo } from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Bell, BookmarkPlus, Check, Star } from 'lucide-react';
import ComparisonTable from '@/components/coins/ComparisonTable';
import TradeLevels from '@/components/journal/TradeLevels';
import { Button } from '@/components/ui/button';
import { linkTarget, type AssistantCard } from '@/lib/assistant-cards';
import { formatPercent, formatPrice } from '@/lib/format';
import type { TradeSetup } from '@/lib/validators/trade';
import { addFavorite, createAlert, removeFavorite, saveTrade } from '@/services/queries';
import PriceChart from './PriceChart';

const CARD = 'rounded-xl border bg-card p-4';
const cardLink = 'inline-flex items-center gap-1 rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring';

function SetupCard({ setup }: { setup: TradeSetup }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveTrade(setup),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trades'] });
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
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

function AlertCard({ card }: { card: Extract<AssistantCard, { type: 'alert' }> }) {
  const { alert, symbol, name, priceNow } = card;
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => createAlert(alert),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  return (
    <section aria-label={`${name} price alert`} className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
      <div className="min-w-0 tabular-nums">
        <p className="font-semibold">Alert when {symbol.toUpperCase()} {alert.price > priceNow ? 'rises' : 'falls'} to {formatPrice(alert.price)}</p>
        <p role={save.isError ? 'alert' : undefined} className="mt-0.5 text-sm text-muted-foreground">
          {save.isError ? save.error.message : `${formatPercent((alert.price / priceNow - 1) * 100)} from ${formatPrice(priceNow)} when you asked`}
        </p>
      </div>
      {save.isSuccess ? (
        <div className="flex items-center gap-4">
          <p role="status" className="inline-flex h-9 items-center gap-1.5 text-sm font-medium"><Check aria-hidden className="size-4" />Alert is on</p>
          <Link href="/alerts" className={cardLink}>Your alerts<ArrowRight aria-hidden className="size-3.5" /></Link>
        </div>
      ) : (
        <Button variant="outline" onClick={() => save.mutate()} disabled={save.isPending}><Bell />{save.isPending ? 'Setting…' : 'Set alert'}</Button>
      )}
    </section>
  );
}

function WatchlistCard({ card: { action, coins } }: { card: Extract<AssistantCard, { type: 'watchlist' }> }) {
  const queryClient = useQueryClient();
  const adding = action === 'add';
  const save = useMutation({
    mutationFn: () => Promise.all(coins.map(({ id }) => (adding ? addFavorite(id) : removeFavorite(id)))),
    // Some may have worked even when one failed.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  return (
    <section aria-label="Watchlist change" className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="font-semibold">{adding ? 'Add to your watchlist' : 'Remove from your watchlist'}</p>
        <p role={save.isError ? 'alert' : undefined} className="mt-0.5 text-sm text-muted-foreground wrap-anywhere">
          {save.isError ? "Your watchlist wasn't fully updated. Try again." : coins.map(({ name }) => name).join(', ')}
        </p>
      </div>
      {save.isSuccess ? (
        <p role="status" className="inline-flex h-9 items-center gap-1.5 text-sm font-medium"><Check aria-hidden className="size-4" />{adding ? 'Added' : 'Removed'}</p>
      ) : (
        <Button variant="outline" onClick={() => save.mutate()} disabled={save.isPending}><Star />{save.isPending ? 'Saving…' : adding ? 'Add' : 'Remove'}</Button>
      )}
    </section>
  );
}

/** Charts, tables, trade setups and buttons shown under an answer. */
function AssistantCards({ cards }: { cards: AssistantCard[] }) {
  return cards.map((card, index) => {
    if (card.type === 'setup') return <SetupCard key={card.setup.id} setup={card.setup} />;
    if (card.type === 'alert') return <AlertCard key={card.alert.id} card={card} />;
    if (card.type === 'watchlist') return <WatchlistCard key={index} card={card} />;
    if (card.type === 'link') {
      const { href, label } = linkTarget(card);
      return <Button key={index} variant="outline" asChild className="h-auto min-h-9 max-w-full whitespace-normal"><Link href={href}>{label}<ArrowRight aria-hidden /></Link></Button>;
    }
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
