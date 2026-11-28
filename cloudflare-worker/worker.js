/**
 * Optional Weekly Digest Telegram Bot (Cloudflare Worker + KV + Cron Trigger)
 *
 * Environment variables / bindings required:
 * - BOT_TOKEN (Secret): Your Telegram bot token from @BotFather
 * - MINI_APP_URL (Var): Your GitHub Pages URL (e.g. https://user.github.io/life-countdown/)
 * - SUBSCRIBERS (KV Namespace): Stores subscribed users keyed by chatId
 */

const MS_PER_DAY = 86400000;

function daysBetween(birthDate, targetAge, endRule) {
  const [y, m, d] = birthDate.split('-').map(Number);
  const extra = endRule === 'year_end' ? 1 : 0;
  const endUtc = Date.UTC(y + Number(targetAge) + extra, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.floor((endUtc - todayUtc) / MS_PER_DAY));
}

async function tgApi(token, method, body) {
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') {
      return new Response('Life Countdown Bot Worker is running.', { status: 200 });
    }

    const update = await request.json().catch(() => null);
    const msg = update?.message;
    if (!msg || !msg.text) return new Response('OK');

    const chatId = String(msg.chat.id);
    const text = msg.text.trim();

    if (text.startsWith('/start')) {
      await tgApi(env.BOT_TOKEN, 'sendMessage', {
        chat_id: chatId,
        text:
          '⏳ Відлік життя\n\n' +
          'Натисніть кнопку нижче, щоб відкрити інтерактивний календар.\n\n' +
          'Щоб отримувати щопонеділкове нагадування, надішліть:\n' +
          '/subscribe YYYY-MM-DD 90\n' +
          '(наприклад: /subscribe 1985-08-07 90)\n\n' +
          'Скасувати підписку: /unsubscribe',
        reply_markup: {
          inline_keyboard: [[{ text: '📅 Відкрити календар', web_app: { url: env.MINI_APP_URL } }]],
        },
      });
    } else if (text.startsWith('/subscribe')) {
      const parts = text.split(/\s+/);
      const birthDate = parts[1];
      const targetAge = Number(parts[2] || 90);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '') || targetAge < 1 || targetAge > 150) {
        await tgApi(env.BOT_TOKEN, 'sendMessage', {
          chat_id: chatId,
          text: 'Формат: /subscribe 1985-08-07 90',
        });
      } else {
        await env.SUBSCRIBERS.put(
          chatId,
          JSON.stringify({ chatId, birthDate, targetAge, endRule: 'birthday' })
        );
        const days = daysBetween(birthDate, targetAge, 'birthday');
        const weeks = Math.floor(days / 7);
        await tgApi(env.BOT_TOKEN, 'sendMessage', {
          chat_id: chatId,
          text: `✅ Підписку активовано!\nЩопонеділка ви отримуватимете оновлення.\nЗараз залишилось: ${weeks} тижнів (${days} днів).`,
        });
      }
    } else if (text.startsWith('/unsubscribe')) {
      await env.SUBSCRIBERS.delete(chatId);
      await tgApi(env.BOT_TOKEN, 'sendMessage', {
        chat_id: chatId,
        text: '🔕 Щотижневі нагадування вимкнено.',
      });
    }

    return new Response('OK');
  },

  // Runs every Monday at 06:00 UTC (Cron: "0 6 * * 1")
  async scheduled(_event, env) {
    const list = await env.SUBSCRIBERS.list();
    for (const key of list.keys) {
      const raw = await env.SUBSCRIBERS.get(key.name);
      if (!raw) continue;
      const sub = JSON.parse(raw);
      const days = daysBetween(sub.birthDate, sub.targetAge, sub.endRule);
      const weeks = Math.floor(days / 7);
      await tgApi(env.BOT_TOKEN, 'sendMessage', {
        chat_id: sub.chatId,
        text: `🌅 Новий тиждень!\n⏳ Залишилось: ${weeks.toLocaleString('uk-UA')} тижнів (${days.toLocaleString('uk-UA')} днів).`,
        reply_markup: {
          inline_keyboard: [[{ text: '📅 Відкрити календар', web_app: { url: env.MINI_APP_URL } }]],
        },
      });
    }
  },
};
