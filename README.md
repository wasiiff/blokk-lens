<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/blokklensDark.svg">
  <img src="public/blokklensLight.svg" alt="" width="84">
</picture>

# Blokk Lens

**See crypto up close.** Live prices for up to 10,000 coins, and an AI assistant that looks things up before it answers.

[**Open the app**](https://blokklens.vercel.app) · [Quick start](#quick-start) · [Docs](#documentation) · [Report a bug](https://github.com/wasiiff/blokk-lens/issues/new)

![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-1b3a93?logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-1b3a93?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-1b3a93?logo=tailwindcss&logoColor=white)
[![Latest release](https://img.shields.io/github/v/release/wasiiff/blokk-lens?color=1b3a93)](https://github.com/wasiiff/blokk-lens/releases)
[![MIT license](https://img.shields.io/badge/license-MIT-000)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.webp">
  <img src="docs/screenshots/home-light.webp" alt="The Blokk Lens home page: a wall of coins with a lens magnifying one of them" width="100%">
</picture>

</div>

## What it does

| | |
|---|---|
| **Markets** | Prices, 24-hour change and a 7-day line for up to 10,000 coins, with search and sorting |
| **Coin pages** | Charts from 7 days to all time, technical signals, supply, performance and a backtest |
| **AI assistant** | Answers from live prices, futures, on-chain data and linked news, and plans trades |
| **Compare** | Up to four coins on one chart, with their figures side by side |
| **Convert** | What one coin is worth in any other |
| **Portfolio** | What a wallet holds across eight networks, with daily history and profit since buying |
| **Alerts** | Name a price and get told when a coin reaches it |
| **Journal** | Saved trade setups, followed until they hit their target or stop |
| **Watchlist** | The coins you star, saved to your account |

Markets, coin pages, comparing, converting and wallet balances work without an account. The rest needs a free one: use an email, Google or a wallet.

## A closer look

### An assistant that checks first

Ask in plain words. The assistant has 26 tools for live data and planning, and answers with charts, tables and trade cards. When it uses the web, it links its sources. It can suggest an alert or a watchlist change, but nothing happens until you press the button.

![The assistant planning a Solana trade, with its reasoning and a card showing the entry, stop and target](docs/screenshots/assistant.webp)

Not sure what to ask? The **What you can ask** page has 25 examples to try.

![A wall of blocks, each one something the assistant can do](docs/screenshots/ask.webp)

### The market, coin by coin

![A grid of coins with prices, 24-hour change and 7-day lines](docs/screenshots/markets.webp)

![The Bitcoin page with a 30-day price chart, technical signals and market stats](docs/screenshots/coin.webp)

### Tools for deciding

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/compare.webp" alt="Bitcoin, Ethereum and Solana compared on one chart"><br><b>Compare</b> up to four coins</td>
    <td width="50%"><img src="docs/screenshots/convert.webp" alt="Converting one Bitcoin to Ethereum"><br><b>Convert</b> at the current rate</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/journal.webp" alt="Two saved trade setups waiting for their entry price"><br><b>Journal</b> of saved setups</td>
    <td><img src="docs/screenshots/alerts.webp" alt="A form for a new price alert above three active ones"><br><b>Alerts</b> for any coin</td>
  </tr>
</table>

### On your phone

<p align="center">
  <img src="docs/screenshots/phone-home.webp" alt="The home page on a phone" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/phone-coin.webp" alt="The Bitcoin page on a phone" width="260">
</p>

<sub>Screenshots were taken in December 2026 with a demo account and example trades.</sub>

## Quick start

You need:

- [Node.js](https://nodejs.org/) 22.18 or newer
- A [MongoDB](https://www.mongodb.com/atlas) database, local or hosted
- A key for one AI provider: [OpenRouter](https://openrouter.ai/keys), [Vercel AI Gateway](https://vercel.com/docs/ai-gateway), [Google Gemini](https://aistudio.google.com/apikey) or [OpenAI](https://platform.openai.com/api-keys)

```bash
git clone https://github.com/wasiiff/blokk-lens.git
cd blokk-lens
npm install
cp .env.example .env.local
```

Open `.env.local` and **replace or empty every placeholder**, because a leftover one counts as a real key. This is enough to start:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/blokklens
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=            # openssl rand -base64 32

OPENROUTER_ENABLED=true
OPENROUTER_API_KEY=
OPENAI_MODEL=               # empty uses a free model
```

```bash
npm run dev
```

Then open [localhost:3000](http://localhost:3000). Google sign-in, wallets and web search each need one more key, listed in [Configuration](docs/CONFIGURATION.md).

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Makes a production build |
| `npm start` | Runs the production build |
| `npm test` | Runs the logic tests |
| `npm run lint` | Checks the code with ESLint |

## Built with

- **App:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts
- **Data:** MongoDB with Mongoose, TanStack Query, Zod
- **AI:** Vercel AI SDK 6, with OpenRouter, AI Gateway, Gemini or OpenAI
- **Accounts and wallets:** NextAuth.js, RainbowKit, wagmi, viem
- **Market data:** CoinGecko, with Binance as a backup for prices of major coins

## Documentation

| Guide | What's inside |
|---|---|
| [Configuration](docs/CONFIGURATION.md) | Every environment variable, choosing an AI provider, deploying |
| [Architecture](docs/ARCHITECTURE.md) | How the parts fit together and where to find them |
| [API reference](docs/API.md) | Every route, its inputs and its limits |
| [Contributing](CONTRIBUTING.md) | Setting up, checking and sending a change |
| [Security](SECURITY.md) | Reporting a vulnerability, and how accounts are protected |

## What's next

- Launching a coin of your own
- Candlestick charts
- Prices over WebSocket
- DeFi positions and NFTs in the portfolio
- More languages

Have an idea? [Open an issue](https://github.com/wasiiff/blokk-lens/issues/new).

## License

[MIT](LICENSE). Made by [Wasif Bin Nasir](https://github.com/wasiiff).

Nothing in Blokk Lens is financial advice.
