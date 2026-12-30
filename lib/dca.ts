/** Buys `amount` dollars every `everyDays` days of past daily prices, and compares it with buying everything on day one. */
export function dollarCostAverage(prices: number[], amount: number, everyDays: number) {
    const buys = prices.filter((_, day) => day % everyDays === 0);
    const units = buys.reduce((sum, price) => sum + amount / price, 0);
    const invested = buys.length * amount;
    const last = prices[prices.length - 1];
    const value = units * last;
    return {
        purchases: buys.length,
        invested,
        value,
        returnPercent: (value / invested - 1) * 100,
        averagePrice: invested / units,
        allAtOnce: { price: prices[0], value: (invested / prices[0]) * last, returnPercent: (last / prices[0] - 1) * 100 },
    };
}
