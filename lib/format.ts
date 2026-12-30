type Maybe = number | null | undefined;

const MISSING = '—';

/** Full price: cents above $1, four significant digits below it. */
export function formatPrice(value: Maybe): string {
  if (value == null) return MISSING;
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    ...(Math.abs(value) >= 0.99995 || value === 0
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumSignificantDigits: 4 }),
  });
}

/** "$963.90B", "20.12M". Zero means the data source had no figure. */
export function formatCompact(value: Maybe, currency = false): string {
  if (!value) return MISSING;
  return value.toLocaleString('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
    ...(currency ? { style: 'currency', currency: 'USD', minimumFractionDigits: 2 } : {}),
  });
}

/** Two decimals, as shown, so a change of 0.001% counts as no change. */
export const roundPercent = (value: number) => Math.round(value * 100) / 100 || 0;

export function formatPercent(value: Maybe): string {
  if (value == null) return MISSING;
  value = roundPercent(value);
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}
