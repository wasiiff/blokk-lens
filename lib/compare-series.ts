type Point = [time: number, price: number];

/**
 * Puts coins with different timestamps and prices on one chart: percent change since the
 * first moment they all have a price, at `size` evenly spaced times.
 */
export function compareSeries(series: Record<string, Point[]>, size = 200): ({ time: number } & Record<string, number>)[] {
    const entries = Object.entries(series).filter(([, points]) => points.length > 1);
    if (entries.length === 0) return [];
    const start = Math.max(...entries.map(([, points]) => points[0][0]));
    const end = Math.min(...entries.map(([, points]) => points[points.length - 1][0]));
    if (end <= start) return [];

    const cursors = entries.map(() => 0);
    const bases: number[] = [];
    return Array.from({ length: size }, (_, i) => {
        const time = start + ((end - start) * i) / (size - 1);
        const row: { time: number } & Record<string, number> = { time };
        entries.forEach(([id, points], n) => {
            while (points[cursors[n] + 1]?.[0] <= time) cursors[n]++;
            const price = points[cursors[n]][1];
            bases[n] ??= price;
            row[id] = (price / bases[n] - 1) * 100;
        });
        return row;
    });
}
