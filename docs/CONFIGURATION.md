# Configuration

Settings are environment variables. Copy [`.env.example`](../.env.example) to `.env.local` and fill it in. Git ignores that file, so keep real keys there and nowhere else.

Replace or empty every placeholder. The app can't tell `your-api-key` from a real key.

## Required

| Variable | What it is |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `NEXTAUTH_URL` | The address the app runs on, like `http://localhost:3000`. Wallet sign-in rejects signatures made for any other site |
| `NEXTAUTH_SECRET` | Signs sessions. Make one with `openssl rand -base64 32` |
| One AI provider | See below |

## AI provider

The first match in this order is used:

| Order | Provider | Variables |
|---|---|---|
| 1 | OpenRouter | `OPENROUTER_ENABLED=true` and `OPENROUTER_API_KEY` |
| 2 | Vercel AI Gateway | `AI_GATEWAY_API_KEY` |
| 3 | Google Gemini | `GOOGLE_GENERATIVE_AI_API_KEY` |
| 4 | OpenAI | `OPENAI_API_KEY` |

| Variable | What it does |
|---|---|
| `OPENAI_MODEL` | The model to use, with **any** provider despite its name. Write it the way your provider does, like `google/gemini-2.5-flash` |
| `OPENROUTER_FALLBACK_MODEL` | The backup model. Defaults to a free one |

**Backup model.** With `OPENROUTER_API_KEY` set, a failed request is tried again on OpenRouter, whichever provider is first. That covers errors and replies that take over 20 seconds to start, but not an answer that breaks off halfway.

Free models get retired. If answers stop, check that yours is still on [openrouter.ai/models](https://openrouter.ai/models).

## Optional

| Variable | Adds |
|---|---|
| `COINGECKO_API_KEY` | Higher price-data limits. Must be a **Demo** key (`CG-…`); Pro keys use a different header |
| `COINGECKO_BASE_URL` | A different CoinGecko address |
| `EXA_API_KEY` | Web search and link reading in the assistant ([get a key](https://dashboard.exa.ai/api-keys)) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | "Continue with Google". Allow the redirect `<your site>/api/auth/callback/google` |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Wallet connections through WalletConnect |
| `ETHEREUM_RPC_URL`, `POLYGON_RPC_URL`, `BSC_RPC_URL`, `ARBITRUM_RPC_URL`, `OPTIMISM_RPC_URL`, `BASE_RPC_URL`, `AVALANCHE_RPC_URL`, `FANTOM_RPC_URL` | Your own network endpoints for reading balances. Public ones are used otherwise |

`NEXT_PUBLIC_BASE_URL` is in `.env.example`, but the code doesn't read it at the moment.

## Deploying to Vercel

1. Import the repository in Vercel.
2. Add the variables above, with `NEXTAUTH_URL` set to your public address.
3. Let your database accept connections from Vercel.
4. Deploy.

[`vercel.json`](../vercel.json) sets up a schedule that checks alerts and trades every 15 minutes. On other hosts that route returns 404, so alerts and trades are only checked while their owner is using the app.

## Common problems

| What you see | Likely cause |
|---|---|
| `Please define MONGODB_URI` | The variable is missing, or the server started before you added it |
| `Missing API key` | No AI provider is set |
| `OPENROUTER_ENABLED is true but OPENROUTER_API_KEY is missing` | Add the key, or set `OPENROUTER_ENABLED=false` |
| Wallet sign-in can't be verified | `NEXTAUTH_URL` doesn't match the address in the browser |
| Prices are slow or missing | CoinGecko's limit was reached. Add a Demo key |
| The assistant can't find news | `EXA_API_KEY` is missing |
