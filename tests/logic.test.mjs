import assert from "node:assert/strict";
import test from "node:test";
import { compareSeries } from "../lib/compare-series.ts";
import { byCoin, profitLoss } from "../lib/portfolio.ts";
import { followTrade, resultPerRisk, rewardToRisk } from "../lib/trade-outcome.ts";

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
