"use client";

import { useId, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { formatPercent, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { TradingAnalyzer } from '@/services/trading-analysis';

type Period = 7 | 30 | 90 | 365 | 'max';

const PERIODS: { label: string; name: string; days: Period; tick: string }[] = [
  { label: '7D', name: '7 days', days: 7, tick: 'MMM d' },
  { label: '30D', name: '30 days', days: 30, tick: 'MMM d' },
  { label: '90D', name: '90 days', days: 90, tick: 'MMM d' },
  { label: '1Y', name: '1 year', days: 365, tick: 'MMM yyyy' },
  // The free data plans stop short of a coin's full history, so this is not "all time".
  { label: 'Max', name: 'Longest range', days: 'max', tick: 'MMM yyyy' },
];

const AVERAGES = [
  { key: 'sma20', label: 'SMA 20', color: 'var(--series-sma20)' },
  { key: 'sma50', label: 'SMA 50', color: 'var(--series-sma50)' },
] as const;

const MAX_POINTS = 500;
const CHART_HEIGHT = 'h-[280px] sm:h-[340px]';

const axisPrice = (value: number) =>
  Math.abs(value) >= 1
    ? value.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2, minimumFractionDigits: 0 })
    : formatPrice(value);

interface PriceChartProps {
  coinId: string;
  /** The headline above the plot. */
  children?: ReactNode;
  defaultDays?: Period;
  /** Only the plot and its range, without averages and signals. */
  compact?: boolean;
}

/** Price history with optional moving averages. */
export default function PriceChart({ coinId, children, defaultDays = 30, compact = false }: PriceChartProps) {
  const [days, setDays] = useState<Period>(defaultDays);
  // Unique, because a fill can't be borrowed from another chart that is hidden.
  const fillId = useId();
  const [shown, setShown] = useState({ sma20: false, sma50: false });
  const height = compact ? 'h-[200px]' : CHART_HEIGHT;
  const period = PERIODS.find((p) => p.days === days)!;

  const { data, isError, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['coin-chart', coinId, days],
    queryFn: () => api<{ prices: [number, number][] }>(`/api/coins/chart?coinId=${encodeURIComponent(coinId)}&days=${days}`),
    staleTime: 300000,
    // Keep the old line up while the next range loads, but never another coin's.
    placeholderData: (previous, query) => (query?.queryKey[1] === coinId ? previous : undefined),
  });

  const { points, indicators } = useMemo(() => {
    if (!data?.prices?.length) return { points: [], indicators: null };
    const prices = data.prices.map((p) => p[1]);
    const average = (index: number, size: number) =>
      index >= size - 1 ? TradingAnalyzer.calculateSMA(prices.slice(index - size + 1, index + 1), size) : undefined;
    const step = Math.ceil(prices.length / MAX_POINTS);

    return {
      points: data.prices
        .map(([timestamp, price], i) => ({ timestamp, price, sma20: average(i, 20), sma50: average(i, 50) }))
        // Thin long ranges, always keeping the latest price.
        .filter((_, i) => i % step === 0 || i === prices.length - 1),
      indicators: TradingAnalyzer.analyzePriceData(prices),
    };
  }, [data]);

  const last = points.at(-1)?.price;
  const summary = last !== undefined
    ? `Price over ${period.name.toLowerCase()}: from ${formatPrice(points[0].price)} to ${formatPrice(last)}, low ${formatPrice(Math.min(...points.map((p) => p.price)))}, high ${formatPrice(Math.max(...points.map((p) => p.price)))}.`
    : 'Price chart';

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        {children}
        <div role="group" aria-label="Chart range" className="flex shrink-0 gap-0.5 rounded-lg bg-muted p-1">
          {PERIODS.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={p.days === days}
              aria-label={`${p.label}, ${p.name}`}
              onClick={() => setDays(p.days)}
              className={cn(
                'h-9 flex-1 rounded-md px-2 text-sm sm:px-3 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:h-8',
                p.days === days ? 'bg-card text-foreground shadow-xs dark:bg-accent' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        {points.length > 0 ? (
          <figure
            role="img"
            aria-label={summary}
            aria-busy={isPlaceholderData && isFetching}
            className={cn('transition-opacity duration-200', height, isPlaceholderData && 'opacity-50')}
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <defs>
                  <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--series-price)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--series-price)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                <XAxis
                  dataKey="timestamp"
                  type="number"
                  scale="time"
                  domain={['dataMin', 'dataMax']}
                  tickFormatter={(t) => format(new Date(t), period.tick)}
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  minTickGap={48}
                />
                <YAxis
                  orientation="right"
                  domain={['auto', 'auto']}
                  tickFormatter={axisPrice}
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  width="auto"
                />
                <Tooltip
                  cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
                  isAnimationActive={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const point = payload[0].payload as (typeof points)[number];
                    return (
                      <div className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(point.timestamp), days === 'max' || days === 365 ? 'MMM d, yyyy' : 'MMM d, h:mm a')}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatPrice(point.price)}</p>
                        {AVERAGES.map((a) => shown[a.key] && point[a.key] !== undefined && (
                          <p key={a.key} className="mt-1 flex items-center gap-1.5 text-xs tabular-nums">
                            <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: a.color }} />
                            <span className="text-muted-foreground">{a.label}</span>
                            {formatPrice(point[a.key])}
                          </p>
                        ))}
                      </div>
                    );
                  }}
                />
                <Area
                  type="linear"
                  dataKey="price"
                  stroke="var(--series-price)"
                  strokeWidth={2}
                  fill={`url(#${fillId})`}
                  activeDot={{ r: 4, stroke: 'var(--card)', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                {AVERAGES.map((a) => shown[a.key] && (
                  <Line key={a.key} type="linear" dataKey={a.key} stroke={a.color} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </figure>
        ) : isError ? (
          <div role="alert" className={cn('flex flex-col items-center justify-center gap-3 rounded-lg bg-muted/40 px-6 text-center', height)}>
            <p className="text-sm text-muted-foreground">Price history didn&apos;t load. The data provider may be busy.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? 'Trying again…' : 'Try again'}
            </Button>
          </div>
        ) : (
          <div role="status" aria-label="Loading price history" className={cn('rounded-lg bg-muted/40 motion-safe:animate-pulse', height)} />
        )}
      </div>

      {!compact && <div className="-ml-3 mt-3 flex flex-wrap items-center gap-1">
        {AVERAGES.map((a) => (
          <button
            key={a.key}
            type="button"
            aria-pressed={shown[a.key]}
            title={`${a.label}: average of the last ${a.key === 'sma20' ? 20 : 50} points on this chart`}
            onClick={() => setShown((s) => ({ ...s, [a.key]: !s[a.key] }))}
            className={cn(
              'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
              shown[a.key] ? 'bg-muted text-foreground' : 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground'
            )}
          >
            <span aria-hidden className="h-0.5 w-3.5 rounded-full" style={{ background: a.color, opacity: shown[a.key] ? 1 : 0.5 }} />
            {a.label}
          </button>
        ))}
      </div>}

      {isError && points.length > 0 && (
        <p role="alert" className="mt-3 text-sm text-muted-foreground">
          The {period.name.toLowerCase()} range didn&apos;t load.{' '}
          <button type="button" onClick={() => refetch()} className="font-medium text-foreground underline underline-offset-4">Try again</button>
        </p>
      )}

      {!compact && indicators && last !== undefined && (
        <section aria-label={`Technical signals over ${period.name.toLowerCase()}`} className="mt-5 border-t border-border/60 pt-5">
          <h2 className="text-sm font-medium text-muted-foreground">Technical signals, {period.name.toLowerCase()}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Signal label="Trend" value={{ bullish: 'Bullish', bearish: 'Bearish', neutral: 'Sideways' }[indicators.trend]} note={`MACD ${indicators.macd.histogram > 0 ? 'above' : 'below'} its signal`} />
            <Signal label="RSI (14)" value={indicators.rsi.toFixed(1)} note={indicators.rsi < 30 ? 'Oversold, below 30' : indicators.rsi > 70 ? 'Overbought, above 70' : 'Neutral, 30 to 70'} />
            <Signal label="Volatility" value={formatPercent((indicators.volatility / last) * 100).replace('+', '')} note="Std. deviation vs price" />
            <Signal label="MACD" value={indicators.macd.macd.toLocaleString('en-US', { maximumSignificantDigits: 4 })} note={`Signal ${indicators.macd.signal.toLocaleString('en-US', { maximumSignificantDigits: 4 })}`} />
          </dl>
        </section>
      )}
    </div>
  );
}

function Signal({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold leading-tight tabular-nums">{value}</dd>
      <dd className="mt-0.5 text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}
