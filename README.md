# Відлік життя / Life Countdown — Telegram Mini App

An interactive **Memento Mori / Life Countdown** Telegram Mini App (Ukrainian default + English switcher) with:
- **Live Ticking Countdown:** Years, months, days, hours, minutes, and seconds ticking down in real time.
- **Relatable Life Counters:** Summers, weekends, and New Years remaining (or lived).
- **Mandatory Personal Onboarding:** New users enter their own Date of Birth and Target Age on first launch, stored privately in `tg.CloudStorage` / `localStorage`.
- **Interactive Calendar & Personal Goals:** Jump to Birth / Today / End Date, inspect any day, and save personal bucket-list goals on any date.
- **Life Years & Life Weeks:** Interactive 90-year grid and 52-week/year canvas.
- **Shareable Visual Card:** Export a 1080×1080 dark-mode PNG summary card for Telegram Stories or chats.
- **Native Telegram & Browser Sharing:** Uses `tg.MainButton` inside Telegram and a fallback **Share** button in regular browsers.

## Native Deep Links (`TELEGRAM_APP_PATH`)
In `app.js`, set:
```js
const TELEGRAM_APP_PATH = 'your_bot_username/your_app_name';
```
(using the short name you created with `/newapp` in `@BotFather`) so shared links open directly inside Telegram (`https://t.me/your_bot/your_app?startapp=...`).

## Optional Weekly Monday Digest Bot (Cloudflare Worker)
See `cloudflare-worker/worker.js` and `cloudflare-worker/wrangler.toml` for a free-tier Cloudflare Worker webhook + Monday Cron trigger (`0 6 * * 1`):
1. Create a KV namespace: `npx wrangler kv namespace create SUBSCRIBERS` and put its ID in `wrangler.toml`.
2. Set your bot token: `npx wrangler secret put BOT_TOKEN`.
3. Deploy: `npx wrangler deploy`.
4. Set Telegram webhook:
   `https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://<your-worker>.workers.dev`
