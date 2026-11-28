# Life Countdown — Telegram Mini App

An interactive **Memento Mori / Life Countdown** Telegram Mini App with a live second-by-second ticking countdown, interactive monthly calendar, 90-year life grid, 4,680-week canvas, and milestone tracker.

Default configuration:
- **Birth Date:** August 7, 1985
- **Target Lifespan:** 90 years (**August 7, 2075**)

## Features
- **Live Ticking Countdown:** Years, months, days, hours, minutes, and seconds ticking down in real time, plus total days, weeks, and percentage remaining (with a toggle to view time lived).
- **Interactive Calendar:** Browse any month from birth to target end date, jump to Birth / Today / End Date, and tap any day to see how many days remain from that date.
- **Life Years & Life Weeks:** Tap any year (0–89) or any week dot on the 52-week/year canvas to inspect exact dates.
- **Telegram Native UX:** Adapts to Telegram theme colors (`tg.themeParams`), uses `tg.HapticFeedback`, `tg.MainButton` for sharing, and `tg.CloudStorage` to sync custom settings across devices.

## How to Deploy as a Telegram Mini App

Telegram Mini Apps require an **HTTPS** URL.

### 1. Host the static files
Deploy this folder (`index.html`, `styles.css`, `app.js`) to any free HTTPS static host:
- **GitHub Pages**, **Cloudflare Pages**, **Vercel**, or **Netlify**
- Or test locally with `npx serve .` + `ngrok http 3000`

### 2. Connect to your Telegram Bot
1. Open [@BotFather](https://t.me/BotFather) in Telegram.
2. Create a bot with `/newbot` (or pick an existing bot).
3. Run `/newapp` (or `/mybots` → select bot → **Bot Settings** → **Menu Button** → **Configure Menu Button**).
4. Paste your HTTPS URL (e.g. `https://your-domain.vercel.app`).
5. Open your bot in Telegram and tap the Menu button (or launch the Mini App link `https://t.me/<your_bot>/<app_name>`).
