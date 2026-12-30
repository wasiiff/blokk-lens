import assert from "node:assert/strict";
import test from "node:test";
import { alertDirection, alertReached } from "../lib/alerts.ts";
import { averageTrueRange, candlePatterns, fibonacci, toDaily } from "../lib/candles.ts";
import { compareSeries } from "../lib/compare-series.ts";
import { dollarCostAverage } from "../lib/dca.ts";
import { byCoin, profitLoss } from "../lib/portfolio.ts";
import { positionSize } from "../lib/position-size.ts";
import { followTrade, journalStats, resultPerRisk, rewardToRisk } from "../lib/trade-outcome.ts";

const long = { direction: "long", entry: 100, stop: 90, target: 120, status: "waiting", savedAt: 10 };
const short = { direction: "short", entry: 100, stop: 110, target: 80, status: "waiting", savedAt: 10 };
/** Candles closing at 10, 20, 30… from [high, low, close]. */
const candles = (...rows) => rows.map(([high, low, close], i) => [(i + 1) * 10, close, high, low, close]);
const status = (trade, ...rows) => followTrade(trade, candles(...rows)).status;

test("a trade waits for its entry, then ends at the target or the stop", () => {
  assert.equal(status(long, [105, 104, 105], [106, 103, 104]), "waiting");
  assert.equal(status(long, [105, 104, 105], [106, 99, 101]), "open");
  assert.deepEqual(followTrade(long, candles([105, 104, 105], [106, 99, 101], [121, 100, 119])), { status: "target", enteredAt: 20, closedAt: 30, exitPrice: 120 });
  assert.equal(status(long, [105, 104, 105], [106, 99, 101], [102, 89, 95]), "stopped");
  assert.equal(status(short, [95, 94, 95], [101, 94, 99], [100, 79, 85]), "target");
  assert.equal(status(short, [95, 94, 95], [101, 94, 99], [111, 95, 105]), "stopped");
});

test("doubt counts against the trade", () => {
  assert.equal(status(long, [105, 104, 105], [106, 99, 101], [125, 85, 100]), "stopped");
  assert.equal(status(long, [105, 104, 105], [125, 99, 110]), "open");
  assert.equal(status(long, [105, 104, 105], [106, 85, 95]), "stopped");
});

test("prices from before the trade was saved are ignored", () => {
  assert.equal(status({ ...long, savedAt: 15 }, [105, 104, 105], [106, 80, 105], [106, 104, 105]), "waiting");
});

test("a gap over the entry price still enters", () => {
  assert.equal(status(long, [98, 97, 98], [106, 102, 104]), "open");
});

test("results are measured against the risk, in both directions", () => {
  assert.equal(rewardToRisk(long), 2);
  assert.equal(rewardToRisk(short), 2);
  assert.equal(resultPerRisk(long, 90), -1);
  assert.equal(resultPerRisk(short, 110), -1);
});

test("profit counts only coins with a price and a buy price", () => {
  const holdings = [
    { coingeckoId: "eth", balance: 1, price: 200, value: 200 },
    { coingeckoId: "eth", balance: 1, price: 200, value: 200 },
    { coingeckoId: "dai", balance: 50, price: 1, value: 50 },
    { coingeckoId: "odd", balance: 5, price: null, value: 0 },
  ];
  assert.deepEqual(byCoin(holdings).map(({ balance, value }) => [balance, value]), [[2, 400], [50, 50], [5, 0]]);
  assert.deepEqual(profitLoss(holdings, { eth: 100, odd: 3 }), { paid: 200, profit: 200, percent: 100 });
  assert.equal(profitLoss(holdings, {}), null);
});

test("compared coins start at 0% from their first shared moment", () => {
  const rows = compareSeries({ a: [[0, 1], [10, 2], [20, 4]], b: [[10, 50], [20, 25]] }, 2);
  assert.deepEqual(rows, [{ time: 10, a: 0, b: 0 }, { time: 20, a: 100, b: -50 }]);
  assert.deepEqual(compareSeries({ a: [] }), []);
});

test("journal stats count finished trades only", () => {
  assert.equal(journalStats([long]), null);
  const stats = journalStats([long, { ...long, exitPrice: 120 }, { ...long, exitPrice: 90 }, { ...short, exitPrice: 90 }]);
  assert.equal(stats.finished, 3);
  assert.equal(Math.round(stats.winRate), 67);
  assert.equal(stats.averageResult, (2 - 1 + 1) / 3);
  assert.deepEqual([stats.best.result, stats.worst.result, stats.averagePlannedReward], [2, -1, 2]);
});

test("an alert fires once the price gets there, from either side", () => {
  assert.deepEqual([alertDirection(110, 100), alertDirection(90, 100), alertDirection(100, 100)], ["above", "below", null]);
  assert.deepEqual([99, 110, 111].map((now) => alertReached({ direction: "above", price: 110 }, now)), [false, true, true]);
  assert.deepEqual([91, 90, 89].map((now) => alertReached({ direction: "below", price: 90 }, now)), [false, true, true]);
});

test("a position loses exactly the chosen risk at its stop", () => {
  const { atRisk, units, value, leverageNeeded } = positionSize({ accountSize: 10_000, riskPercent: 1, entry: 100, stop: 95 });
  assert.deepEqual([atRisk, units, value, leverageNeeded], [100, 20, 2000, null]);
  assert.equal(units * (100 - 95), atRisk);
  assert.equal(positionSize({ accountSize: 1000, riskPercent: 2, entry: 100, stop: 101 }).leverageNeeded, 2);
});

test("recurring buys average the price", () => {
  const { purchases, invested, value, averagePrice, allAtOnce } = dollarCostAverage([10, 99, 20, 99, 40], 100, 2);
  assert.deepEqual([purchases, invested, value], [3, 300, 700]);
  assert.equal(averagePrice, 300 / 17.5);
  assert.deepEqual(allAtOnce, { price: 10, value: 1200, returnPercent: 300 });
});

test("candles merge into days, and one closing at midnight belongs to the day before", () => {
  const hour = 3_600_000;
  assert.deepEqual(toDaily([[12 * hour, 10, 15, 9, 12], [24 * hour, 12, 20, 11, 18], [28 * hour, 18, 19, 5, 6]]), [
    [24 * hour, 10, 20, 9, 18],
    [28 * hour, 18, 19, 5, 6],
  ]);
});

test("average true range includes gaps and needs enough candles", () => {
  assert.equal(averageTrueRange([[1, 10, 11, 9, 10]], 14), null);
  // The third candle gaps up from 10 to 20, so its true range is 11 and not 2.
  assert.equal(averageTrueRange([[1, 10, 11, 9, 10], [2, 10, 11, 9, 10], [3, 20, 21, 19, 20]], 2), 6.5);
});

test("fibonacci levels run back from the end of the swing", () => {
  const up = fibonacci([[1, 100, 110, 100, 105], [2, 105, 200, 104, 190]]);
  assert.deepEqual([up.swing, up.levels["50.0%"]], ["up", 150]);
  const down = fibonacci([[1, 190, 200, 180, 185], [2, 185, 186, 100, 110]]);
  assert.equal(down.swing, "down");
  assert.ok(Math.abs(down.levels["23.6%"] - 123.6) < 1e-9);
});

test("candlestick shapes are named", () => {
  const shapes = (...rows) => candlePatterns(rows.map(([open, high, low, close], i) => [i, open, high, low, close])).map(({ pattern }) => pattern);
  assert.deepEqual(shapes([10, 10.5, 7.5, 8], [7.9, 11.5, 7.5, 11]), ["bullish engulfing"]);
  assert.deepEqual(shapes([8, 10.5, 7.5, 10], [10.1, 10.5, 6.5, 7]), ["bearish engulfing"]);
  assert.deepEqual(shapes([10, 11, 9, 10.5], [10, 11, 9, 10.05]), ["doji"]);
  assert.deepEqual(shapes([10, 11, 9, 10.5], [10, 11.1, 7, 11]), ["hammer"]);
  assert.deepEqual(shapes([10, 11, 9, 10.5], [10, 13, 9.9, 11]), ["shooting star"]);
});
