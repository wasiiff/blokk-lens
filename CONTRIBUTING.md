# Contributing

Thanks for helping with Blokk Lens. Bug reports, fixes, features and clearer docs are all welcome. Please be kind to each other.

## Set up

Fork the repository, clone your fork, then follow the [quick start](README.md#quick-start). [Architecture](docs/ARCHITECTURE.md) shows where things are.

Use your own database for development, never a shared or live one.

## Make a change

For anything large, open an issue first so we can agree on the approach.

1. Create a branch, like `feat/candlestick-charts` or `fix/alert-price`.
2. Make the change, and keep it to one topic.
3. Run the checks:

   ```bash
   npm test
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

   Lint already reports some older problems. Don't add new ones.

4. Commit with a prefix: `feat:`, `fix:`, `docs:`, `refactor:`, `perf:`, `test:` or `chore:`.
5. Open a pull request against `main`. Say what changed and why, and add screenshots if it's visible.

This version of Next.js may differ from what you or your AI tools know. Its own docs are in `node_modules/next/dist/docs/`.

## Guidelines

**Interface**
- Check it on a phone and a desktop, in light and dark mode.
- Use the colours in `app/globals.css` and the parts in `components/ui/`.
- Make it work with a keyboard, and label buttons that only have an icon.
- Show something while loading, when empty and when a request fails.
- Add `"use client"` only where it's needed.

**API routes**
- Check input with a Zod schema from `lib/validators/`.
- Check the session before touching anyone's data, and filter by their user id.
- Use `withinLimit` for anything that costs money or can be abused.
- Log the details of an error, and send the user a plain message.

**Calculations**
- Keep them in `lib/`, away from the database and React, and test them in `tests/logic.test.mjs`.
- When a trade result is unclear, count it against the trade.

**Docs**
- Update the page in `docs/` that covers what you changed.
- A new environment variable goes in `.env.example` and [Configuration](docs/CONFIGURATION.md).
- Take new screenshots with a demo account and an empty database, never with real user data. They live in `docs/screenshots/`.

## Report a bug

[Open an issue](https://github.com/wasiiff/blokk-lens/issues/new) with:

- What you did, what you expected and what happened
- Your browser, system and device
- A screenshot, if it helps

Found a security problem? Don't open an issue. Follow [SECURITY.md](SECURITY.md).

## License

Your contributions are shared under the [MIT license](LICENSE).
