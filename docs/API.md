# API reference

These routes serve the app itself. They aren't a public API and can change without notice.

- Coin ids are CoinGecko ids, like `bitcoin`.
- Errors look like `{ "error": "What went wrong" }`.
- 🔒 means the route needs a signed-in session, and otherwise returns `401`.

## Market data

| Route | Returns | Parameters |
|---|---|---|
| `GET /api/coins/market` | Coins by market cap | `page` 1 to 100, `per_page` up to 250 (default 20) |
| `GET /api/coins/search` | Up to 25 matching coins | `query` |
| `GET /api/coins/[id]` | One coin in detail | |
| `GET /api/coins/chart` | Price history | `coinId`, `days` 1 to 3650 or `max` (default 30) |
| `GET /api/coins/compare` | Figures for 1 to 4 coins | `ids`, separated by commas |
| `GET /api/coins/trending` | Trending coins | |
| `GET /api/coins/global` | Totals for the whole market | |
| `GET /api/coins/stats` | Statistics over the 1,000 largest coins | |
| `GET /api/prices` | Dollar prices for up to 100 coins | `ids`, separated by commas |
| `GET /api/convert` | `rate`, `fromPrice` and `toPrice` | `from`, `to` |

```bash
curl "http://localhost:3000/api/convert?from=bitcoin&to=ethereum"
```

```json
{ "rate": 31.07037, "fromPrice": 48215, "toPrice": 1551.8 }
```

## Assistant

### `POST /api/trading-assistant` 🔒

| Field | |
|---|---|
| `messages` | The chat so far, 1 to 200 messages, ending with a `user` one. Questions can be 4,000 characters long |
| `sessionId` | Id of the chat |
| `answerId` | Id to save the answer under |
| `coinId` | Optional. The coin being looked at |
| `walletAddress` | Optional. The connected wallet |
| `webSearch` | Optional. `false` turns web search off |

Returns `application/x-ndjson`, with one event per line:

| `type` | Meaning |
|---|---|
| `status` | What is being looked up |
| `search`, `sources` | A web search and what it found |
| `text` | The next piece of the answer |
| `card` | A chart, table, trade setup or button |
| `done` | The answer is complete |
| `suggestions` | Follow-up questions |
| `error` | The answer couldn't be finished |

### Chat history 🔒

| Route | Does |
|---|---|
| `GET /api/chat-history` | Lists chats, or returns one with `sessionId` |
| `PATCH /api/chat-history` | Rates an answer: `sessionId`, `messageId`, `feedback` |
| `DELETE /api/chat-history` | Deletes the chat in `sessionId` |

Chats are saved by the assistant route.

## Account data

| Route | Does |
|---|---|
| `GET /api/favorites` 🔒 | Lists the watchlist |
| `POST /api/favorites` 🔒 | Adds `coinId`. Holds up to 250 |
| `DELETE /api/favorites?coinId=` 🔒 | Removes a coin |
| `GET /api/coins/favorites` 🔒 | The watchlist with market data |
| `GET /api/alerts` 🔒 | Checks and lists alerts, with trades finished in the last 7 days |
| `POST /api/alerts` 🔒 | Adds an alert: `id`, `coinId`, `price`. Holds up to 100 |
| `PATCH /api/alerts` 🔒 | Marks the notifications in `ids` as read |
| `DELETE /api/alerts?id=` 🔒 | Deletes an alert |
| `GET /api/trades` 🔒 | Updates and lists the journal |
| `POST /api/trades` 🔒 | Saves a setup. Holds up to 200 |
| `PATCH /api/trades?id=` 🔒 | Closes an open trade at the current price |
| `DELETE /api/trades?id=` 🔒 | Deletes a trade |

Alerts and trades take an `id` chosen by the caller, so sending the same one twice saves it once.

## Backtests

| Route | Does |
|---|---|
| `GET /api/backtest` 🔒 | Lists past results. Optional `coinId` and `limit` (up to 50) |
| `POST /api/backtest` 🔒 | Runs one: `coinId`, `coinSymbol`, `days` 30 to 365, `initialCapital`, `strategyParams.minConfidence` 0 to 100 |
| `DELETE /api/backtest?resultId=` 🔒 | Deletes a result |

## Portfolio

| Route | Does |
|---|---|
| `GET /api/portfolio/balances?address=` | Balances and values on eight networks. When signed in, also records today's total |
| `GET /api/portfolio/tracking?address=` 🔒 | Daily values and buy prices |
| `PUT /api/portfolio/tracking` 🔒 | Saves a buy price: `address`, `coinId`, `price`. `null` removes it |

## Sign-in and system

| Route | Does |
|---|---|
| `POST /api/auth/register` | Creates an account: `name`, `email`, `password` |
| `/api/auth/*` | NextAuth.js |
| `GET /api/coins/health` 🔒 | Whether CoinGecko and Binance respond |
| `GET /api/validate-api-key` 🔒 | Whether the CoinGecko key works |
| `POST /api/scheduled-check` | Checks everyone's alerts and trades. Only Vercel's scheduler can call it |

## Limits

Going over one returns `429`, except for sign-in, where NextAuth returns the message.

| What | Limit |
|---|---|
| Assistant | 20 questions in 10 minutes and 150 a day, per account |
| Backtests | 30 an hour, per account |
| Wallet balances | 60 in 10 minutes, per IP address |
| Sign-in | 30 in 15 minutes per IP address, and 50 per email |
| New accounts | 10 an hour, per IP address |
