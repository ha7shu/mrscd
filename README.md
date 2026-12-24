# mrscd

A Telegram bot built with [grammY](https://grammy.dev/) and TypeScript that converts between plain text and International Morse code.

## Features

- `/morse <text>` — convert text to tap-to-copy Morse code (or reply to a message/caption)
- `/text <morse>` — convert Morse code to text (or reply to a message/caption)
- `/help` — show usage instructions
- **Private chat auto-detection** — send text or Morse code directly without a command
- **Inline mode** — type `@mrscdbot` in any chat followed by text/Morse (auto-detected) or use explicit prefixes:
  - `@mrscdbot [m|mrs|morse] <text>`
  - `@mrscdbot [t|txt|text] <morse>`
- Preserves line breaks, normalizes smart quotes/dashes/diacritics, accepts Unicode dot/dash variants (`·`, `•`, `–`, `—`, `_`), splits responses over Telegram's 4,096-character limit, and notes any skipped/unrecognized symbols.

## Setup

1. Create a bot via [@BotFather](https://t.me/BotFather) and copy the token.
2. Copy `.env.example` to `.env` (or export `BOT_TOKEN` in your environment).
3. Install dependencies and build:

```bash
npm install
npm run build
```

4. Start the bot (existing environment variables take precedence over `.env`):

```bash
npm start
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run build` | Compile TypeScript (`src/` → `dist/`) |
| `npm run typecheck` | Type-check without emitting files |
| `npm test` | Compile and run unit tests (`node:test`) |
| `npm run lint` | Lint and check formatting with Biome |
| `npm run format` | Format source and tests with Biome |
| `npm start` | Run the compiled bot (`node dist/index.js`) |

## License

Released into the public domain under the [Unlicense](LICENSE).
