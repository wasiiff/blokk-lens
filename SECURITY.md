# Security

## Report a vulnerability

Please report it privately, not in a public issue: [open a security advisory](https://github.com/wasiiff/blokk-lens/security/advisories/new).

Include:

- What the problem is and what someone could do with it
- Steps to reproduce it
- The file, route or commit involved, if you know it

You can expect a reply within 48 hours, and a fix for critical problems within 7 days. You'll be credited in the advisory unless you'd rather not be.

Please don't open other people's data, disrupt the live site or share the problem before it's fixed.

## Supported versions

Blokk Lens is in beta. Only the latest version on `main` gets fixes.

## How the app protects people

**Accounts**
- Passwords are hashed with bcrypt.
- A wrong email and a wrong password give the same message and take about as long.
- Emails aren't confirmed at sign-up. Once someone signs in with Google, that account only opens with Google.
- Sign-in and sign-up are limited per IP address. Sign-in is also limited per email.

**Wallets**
- Wallet sign-in uses Sign-In with Ethereum. The server checks the signature, the site, its age and a one-time token.
- The app only reads balances. It never asks for a private key or a recovery phrase.

**Data and requests**
- Routes for personal data need a session and only return that user's records.
- Input is checked before it's used, including coin ids that become part of another service's address.
- AI and market-data keys stay on the server.
- Rate-limit counters store a hash, not the email or IP address.
- Other sites can't show the app in a frame.

**Assistant**
- The browser can't send it system instructions.
- It opens only links from the chat or its own search results.
- It can't change alerts or the watchlist by itself. The user presses a button.

## If you run your own copy

- Keep keys in `.env.local` or your host's settings, never in Git.
- Use a long random `NEXTAUTH_SECRET`, and a different one for each environment.
- Serve it over HTTPS.
- If a key leaks, replace it at the provider first, then clean up.
