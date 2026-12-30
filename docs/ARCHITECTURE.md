# Architecture

Blokk Lens is one Next.js app. Pages and API routes live together, MongoDB stores what belongs to a user, and market data comes from outside services.

```mermaid
flowchart LR
  B[Browser] --> R[API routes]
  B <--> W[Wallet]
  S[Vercel schedule<br>every 15 min] --> R
  R --> DB[(MongoDB)]
  R --> P[Prices<br>CoinGecko, Binance]
  R --> N[Networks<br>8 EVM chains]
  R --> A[AI provider]
  R --> X[News and market data<br>Exa, futures, on-chain]
```

## Where things are

| Folder | What's in it |
|---|---|
| `app/` | Pages, and API routes under `app/api/` |
| `components/` | Interface, grouped by feature. `ui/` holds the shared basics |
| `services/` | Talking to outside services, and work that needs the database |
| `lib/` | Calculations, sign-in, AI setup and rate limits |
| `lib/agents/` | The assistant's tools |
| `lib/validators/` | Zod schemas for everything that comes in |
| `lib/hooks/` | React hooks |
| `models/` | MongoDB models |
| `tests/` | Tests for the calculations in `lib/` |

## Prices

`services/coingecko.ts` is the main source. When it fails, `services/crypto-service.ts` asks Binance for the price of the coins it has a match for, so smaller coins have no backup.

The market routes keep recent answers in memory. They return a slightly old one if CoinGecko fails. That memory belongs to one server instance and is lost on a restart.

## The assistant

```mermaid
sequenceDiagram
  participant U as Browser
  participant R as /api/trading-assistant
  participant M as AI model
  participant T as Tools
  U->>R: Question and chat so far
  R->>R: Check session, input and limits
  loop Up to 8 rounds
    R->>M: Messages and tools
    M->>T: Look something up
    T-->>M: Live data
    T-->>U: Status, sources, cards
  end
  M-->>U: Answer, as it is written
  R->>R: Save the chat
  R-->>U: Follow-up questions
```

The reply is a stream with one JSON event per line. The event types are in `lib/assistant-stream.ts`.

There are 26 tools, in three files:

| File | Tools for |
|---|---|
| `assistant-tools.ts` | Coins, the market, comparing, charts, trade setups, backtests, watchlist, portfolio, news and links |
| `market-tools.ts` | Coin facts, converting, scanning, technical levels, futures, on-chain data and market mood |
| `account-tools.ts` | Portfolio history, journal, alerts, preferences, position size and recurring buys |

Three rules shape them:

- **The user decides.** Tools that would change an alert or the watchlist only show a button.
- **The browser isn't trusted.** It sends the chat back each time, so every field is checked and `system` messages are refused.
- **Preferences can't carry instructions.** They are fixed choices and numbers, never free text.

To add a tool, put it in the file that fits, and give it a description that says when to use it. If people would ask for it directly, add an example to `components/layout/ToolWall.tsx`.

## Alerts and trades

`services/alerts.ts` and `services/trades.ts` compare saved prices with the market. They run when a user opens the app, and every 15 minutes for everyone through `/api/scheduled-check`.

Trades are judged on past candles. If one candle touched both the stop and the target, it counts as a stop.

## What's stored

| Model | Holds |
|---|---|
| `User` | Name, email, password hash, wallet address, assistant preferences |
| `Favorite` | Watchlist |
| `ChatHistory` | Assistant chats, with their cards and sources |
| `Alert` | Price alerts |
| `Trade` | Journal entries and their results |
| `BacktestResult` | Past backtests |
| `PortfolioSnapshot` | A wallet's value, once a day |
| `PortfolioCost` | The price someone says they paid for a coin |
| `RateLimit` | Request counters, removed when their window ends |

## Portfolio

`services/portfolio.ts` reads balances for native coins and a fixed list of popular tokens on Ethereum, Polygon, BNB Chain, Arbitrum, Optimism, Base, Avalanche and Fantom. Other tokens don't show up.

A wallet can connect on the first six of those networks. Balances are read on all eight, because that only needs the address.
