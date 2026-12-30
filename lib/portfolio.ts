interface Position {
    coingeckoId: string;
    balance: number;
    price: number | null;
    value: number;
}

/** One entry per coin, added up across networks. */
export function byCoin<T extends Position>(balances: T[]): T[] {
    const coins = new Map<string, T>();
    for (const holding of balances) {
        const seen = coins.get(holding.coingeckoId);
        coins.set(holding.coingeckoId, seen ? { ...seen, balance: seen.balance + holding.balance, value: seen.value + holding.value } : holding);
    }
    return [...coins.values()];
}

/** Gain since buying, over the coins that have both a price and a saved buy price. Null when none do. */
export function profitLoss(balances: Position[], costs: Record<string, number>) {
    const known = balances.filter(({ coingeckoId, price }) => price !== null && costs[coingeckoId] !== undefined);
    if (known.length === 0) return null;
    const paid = known.reduce((sum, { balance, coingeckoId }) => sum + balance * costs[coingeckoId], 0);
    const profit = known.reduce((sum, { value }) => sum + value, 0) - paid;
    return { paid, profit, percent: paid > 0 ? (profit / paid) * 100 : null };
}
