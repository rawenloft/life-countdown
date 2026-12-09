const MS_PER_DAY = 86400000;
const HOLIDAYUA_API = 'https://holidayua.com.ua/wp-json/wp/v2/posts?per_page=3&_fields=id,date,link,title,excerpt';

function stripHtmlAndDecode(html = '') {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchDailyHolidayUA(env, forceRefresh = false) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const cacheKey = `cache:holidayua:${todayKey}`;

  if (!forceRefresh && env.SUBSCRIBERS) {
    const cached = await env.SUBSCRIBERS.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
  }

  try {
    const res = await fetch(HOLIDAYUA_API, {
      headers: { 'User-Agent': 'LifeCountdownWorker/1.0' },
    });
    if (!res.ok) return [];
    const posts = await res.json();
    if (!Array.isArray(posts)) return [];
    const items = posts
      .map((p) => ({
        id: p.id,
        date: p.date || '',
        link: p.link || 'https://holidayua.com.ua/',
        title: stripHtmlAndDecode(p.title?.rendered || ''),
        excerpt: stripHtmlAndDecode(p.excerpt?.rendered || ''),
      }))
      .filter((i) => i.title);

    if (items.length && env.SUBSCRIBERS) {
      await env.SUBSCRIBERS.put(cacheKey, JSON.stringify(items), { expirationTtl: 86400 });
    }
    return items;
  } catch (_) {
    return [];
  }
}

function parseISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function getEndDate(birthDate, targetAge, endRule) {
  const b = parseISODate(birthDate);
  if (endRule === 'year_end') {
    return new Date(Date.UTC(b.getUTCFullYear() + targetAge + 1, b.getUTCMonth(), b.getUTCDate()));
  }
  return new Date(Date.UTC(b.getUTCFullYear() + targetAge, b.getUTCMonth(), b.getUTCDate()));
}

function computeStats(sub, now = new Date()) {
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const birth = parseISODate(sub.birthDate);
  const end = getEndDate(sub.birthDate, sub.targetAge, sub.endRule);

  const totalDays = Math.max(1, Math.round((end - birth) / MS_PER_DAY));
  const elapsedDays = Math.max(0, Math.min(totalDays, Math.round((todayUtc - birth) / MS_PER_DAY)));
  const daysLeft = Math.max(0, Math.round((end - todayUtc) / MS_PER_DAY));
  const weeksLeft = Math.floor(daysLeft / 7);
  const livedPct = ((elapsedDays / totalDays) * 100).toFixed(1);

  return { daysLeft, weeksLeft, livedPct };
}

function formatDigestMessage(sub, stats) {
  const isEn = sub.lang === 'en';
  if (isEn) {
    return (
      `⏳ <b>Monday Life Digest</b>\n\n` +
      `• Days remaining: <b>${stats.daysLeft.toLocaleString('en-US')}</b>\n` +
      `• Weeks remaining: <b>${stats.weeksLeft.toLocaleString('en-US')}</b>\n` +
      `• Life lived: <b>${stats.livedPct}%</b>\n\n` +
      `Make this week count.`
    );
  }
  return (
    `⏳ <b>Щотижневий відлік життя</b>\n\n` +
    `• Залишилось днів: <b>${stats.daysLeft.toLocaleString('uk-UA')}</b>\n` +
    `• Залишилось тижнів: <b>${stats.weeksLeft.toLocaleString('uk-UA')}</b>\n` +
    `• Прожито: <b>${stats.livedPct}%</b>\n\n` +
    `Нехай цей тиждень буде наповненим змістом.`
  );
}

async function telegramCall(botToken, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function buildOpenAppMarkup(env, isEn) {
  if (!env.WEBAPP_URL) return undefined;
  return {
    inline_keyboard: [
      [
        {
          text: isEn ? '⏳ Open Life Countdown' : '⏳ Відкрити Відлік життя',
          web_app: { url: env.WEBAPP_URL },
        },
      ],
    ],
  };
}

async function handleMessage(msg, env) {
  const chatId = msg.chat?.id;
  if (!chatId || typeof msg.text !== 'string') return;

  const text = msg.text.trim();
  const isEn = msg.from?.language_code?.startsWith('en') ?? false;
  const replyMarkup = buildOpenAppMarkup(env, isEn);
  const subKey = `sub:${chatId}`;

  if (text.startsWith('/start') || text.startsWith('/help')) {
    const helpText = isEn
      ? `👋 Welcome to <b>Life Countdown</b>!\n\n` +
        `To receive a weekly Monday digest, send:\n` +
        `<code>/subscribe YYYY-MM-DD AGE</code>\n` +
        `Example: <code>/subscribe 1990-05-15 90</code>\n\n` +
        `Other commands: /status, /unsubscribe`
      : `👋 Вітаємо у <b>Відліку життя</b>!\n\n` +
        `Щоб отримувати щотижневий понеділковий дайджест, надішліть:\n` +
        `<code>/subscribe РРРР-ММ-ДД ВІК</code>\n` +
        `Наприклад: <code>/subscribe 1990-05-15 90</code>\n\n` +
        `Інші команди: /status, /unsubscribe`;

    await telegramCall(env.BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      text: helpText,
      parse_mode: 'HTML',
      reply_markup: replyMarkup,
    });
    return;
  }

  if (text.startsWith('/subscribe')) {
    const parts = text.split(/\s+/);
    const birthDate = parts[1];
    const targetAge = Number(parts[2]);
    const ruleArg = parts[3] === 'y' ? 'year_end' : 'birthday';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '') || !Number.isInteger(targetAge) || targetAge < 1 || targetAge > 150) {
      await telegramCall(env.BOT_TOKEN, 'sendMessage', {
        chat_id: chatId,
        text: isEn
          ? '⚠️ Usage: <code>/subscribe 1990-05-15 90</code>'
          : '⚠️ Формат: <code>/subscribe 1990-05-15 90</code>',
        parse_mode: 'HTML',
      });
      return;
    }

    const sub = {
      chatId,
      birthDate,
      targetAge,
      endRule: ruleArg,
      lang: isEn ? 'en' : 'uk',
      updatedAt: new Date().toISOString(),
    };
    await env.SUBSCRIBERS.put(subKey, JSON.stringify(sub));

    const stats = computeStats(sub);
    await telegramCall(env.BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      text:
        (isEn
          ? `✅ Subscribed to Monday digests!\n\n`
          : `✅ Підписку на понеділковий дайджест активовано!\n\n`) + formatDigestMessage(sub, stats),
      parse_mode: 'HTML',
      reply_markup: replyMarkup,
    });
    return;
  }

  if (text.startsWith('/status')) {
    const raw = await env.SUBSCRIBERS.get(subKey);
    if (!raw) {
      await telegramCall(env.BOT_TOKEN, 'sendMessage', {
        chat_id: chatId,
        text: isEn
          ? 'ℹ️ Not subscribed yet. Use <code>/subscribe YYYY-MM-DD AGE</code>.'
          : 'ℹ️ Ви ще не підписані. Використайте <code>/subscribe РРРР-ММ-ДД ВІК</code>.',
        parse_mode: 'HTML',
      });
      return;
    }
    const sub = JSON.parse(raw);
    const stats = computeStats(sub);
    await telegramCall(env.BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      text: formatDigestMessage(sub, stats),
      parse_mode: 'HTML',
      reply_markup: replyMarkup,
    });
    return;
  }

  if (text.startsWith('/today')) {
    const items = await fetchDailyHolidayUA(env);
    if (!items.length) {
      await telegramCall(env.BOT_TOKEN, 'sendMessage', {
        chat_id: chatId,
        text: isEn ? '⚠️ Could not fetch today’s data from holidayua.com.ua.' : '⚠️ Не вдалося завантажити дані з holidayua.com.ua.',
      });
      return;
    }
    const lines = items.slice(0, 3).map((item, i) => `${i + 1}. <a href="${item.link}">${item.title}</a>`).join('\n');
    await telegramCall(env.BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      text: (isEn ? '🎉 <b>Daily Occasions · HolidayUA</b>\n\n' : '🎉 <b>Нагоди дня · Як годиться</b>\n\n') + lines,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: replyMarkup,
    });
    return;
  }

  if (text.startsWith('/unsubscribe')) {
    await env.SUBSCRIBERS.delete(subKey);
    await telegramCall(env.BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      text: isEn ? '🛑 Weekly digest stopped.' : '🛑 Щотижневий дайджест вимкнено.',
    });
  }
}

async function runDailyCron(env) {
  const dailyItems = await fetchDailyHolidayUA(env, true);
  const now = new Date();
  if (now.getUTCDay() !== 1) return;

  const topOccasion = dailyItems[0];
  let cursor;
  do {
    const list = await env.SUBSCRIBERS.list({ prefix: 'sub:', cursor });
    for (const key of list.keys) {
      const raw = await env.SUBSCRIBERS.get(key.name);
      if (!raw) continue;
      try {
        const sub = JSON.parse(raw);
        const stats = computeStats(sub);
        const isEn = sub.lang === 'en';
        let msgText = formatDigestMessage(sub, stats);
        if (topOccasion) {
          msgText += isEn
            ? `\n\n🎉 <b>Occasion:</b> <a href="${topOccasion.link}">${topOccasion.title}</a>`
            : `\n\n🎉 <b>Нагода дня:</b> <a href="${topOccasion.link}">${topOccasion.title}</a>`;
        }
        const res = await telegramCall(env.BOT_TOKEN, 'sendMessage', {
          chat_id: sub.chatId,
          text: msgText,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          reply_markup: buildOpenAppMarkup(env, isEn),
        });
        if (!res.ok && res.error_code === 403) {
          await env.SUBSCRIBERS.delete(key.name);
        }
      } catch (_) {
        // Skip malformed KV entry
      }
    }
    cursor = list.list_complete ? undefined : list.cursor;
  } while (cursor);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/daily') {
      const items = await fetchDailyHolidayUA(env);
      return Response.json(
        { ok: true, date: new Date().toISOString().slice(0, 10), items },
        { headers: { 'Access-Control-Allow-Origin': '*' } }
      );
    }
    if (request.method === 'GET') {
      return Response.json({ ok: true, service: 'life-countdown-digest-worker' });
    }
    if (request.method === 'POST') {
      try {
        const update = await request.json();
        if (update.message) {
          await handleMessage(update.message, env);
        }
      } catch (_) {
        // Acknowledge malformed webhook payloads with 200 so Telegram does not retry endlessly
      }
      return new Response('OK', { status: 200 });
    }
    return new Response('Method Not Allowed', { status: 405 });
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runDailyCron(env));
  },
};
