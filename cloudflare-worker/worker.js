const MS_PER_DAY = 86400000;
const HOLIDAYUA_API =
  'https://holidayua.com.ua/wp-json/wp/v2/posts?categories=4,6,8,11&per_page=8&_fields=id,date,link,title,excerpt,categories';
const CHRISTIAN_RE =
  /церков|християн|свят(ий|ого|ої|их)|апостол|мученик|різдв|великд|пост|іменин|свято|saint|feast|christian|orthodox|catholic/i;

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

async function fetchDailyDigest(env, lang = 'uk', forceRefresh = false) {
  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const normLang = lang === 'en' ? 'en' : 'uk';
  const cacheKey = `cache:daily:${todayKey}:${normLang}`;

  if (!forceRefresh && env.SUBSCRIBERS) {
    const cached = await env.SUBSCRIBERS.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
  }

  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const wikiUrl = `https://${normLang}.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`;

  const [huaRes, wikiRes] = await Promise.allSettled([
    fetch(HOLIDAYUA_API, { headers: { 'User-Agent': 'LifeCountdownWorker/1.0' } }),
    fetch(wikiUrl, { headers: { 'User-Agent': 'LifeCountdownWorker/1.0' } }),
  ]);

  const christian = [];
  const births = [];
  const world = [];
  const articles = [];

  if (huaRes.status === 'fulfilled' && huaRes.value.ok) {
    try {
      const posts = await huaRes.value.json();
      if (Array.isArray(posts)) {
        posts.forEach((p) => {
          const title = stripHtmlAndDecode(p.title?.rendered || '');
          if (!title) return;
          const entry = { title, link: p.link || 'https://holidayua.com.ua/' };
          articles.push(entry);
          const cats = Array.isArray(p.categories) ? p.categories : [];
          if (cats.includes(6) || cats.includes(11)) christian.push(entry);
          if (cats.includes(4) || cats.includes(8)) world.push(entry);
        });
      }
    } catch (_) {}
  }

  if (wikiRes.status === 'fulfilled' && wikiRes.value.ok) {
    try {
      const wiki = await wikiRes.value.json();
      if (Array.isArray(wiki?.births)) {
        wiki.births.slice(0, 5).forEach((b) => {
          if (!b?.text) return;
          const pageUrl = b.pages?.[0]?.content_urls?.desktop?.page || '';
          births.push({ year: b.year, title: b.text, link: pageUrl });
        });
      }
      if (Array.isArray(wiki?.holidays)) {
        wiki.holidays.forEach((h) => {
          if (!h?.text) return;
          const pageUrl = h.pages?.[0]?.content_urls?.desktop?.page || '';
          const entry = { title: h.text, link: pageUrl };
          if (CHRISTIAN_RE.test(h.text)) christian.push(entry);
          else world.push(entry);
        });
      }
    } catch (_) {}
  }

  const digest = { christian, births, world, articles };
  const hasAny = christian.length || births.length || world.length || articles.length;
  if (hasAny && env.SUBSCRIBERS) {
    await env.SUBSCRIBERS.put(cacheKey, JSON.stringify(digest), { expirationTtl: 86400 });
  }
  return digest;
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
    const digest = await fetchDailyDigest(env, isEn ? 'en' : 'uk');
    const sections = [];
    if (digest.christian?.length) {
      sections.push(
        (isEn ? '✝️ <b>Christian & Folk:</b>\n' : '✝️ <b>Християнські та народні:</b>\n') +
          digest.christian.slice(0, 2).map((i) => `• ${i.link ? `<a href="${i.link}">${i.title}</a>` : i.title}`).join('\n')
      );
    }
    if (digest.births?.length) {
      sections.push(
        (isEn ? '🎂 <b>Born Today:</b>\n' : '🎂 <b>Народились цього дня:</b>\n') +
          digest.births.slice(0, 2).map((i) => `• <b>${i.year}</b> — ${i.title}`).join('\n')
      );
    }
    if (digest.world?.length) {
      sections.push(
        (isEn ? '🌍 <b>Other Nations:</b>\n' : '🌍 <b>Інші народи та світ:</b>\n') +
          digest.world.slice(0, 2).map((i) => `• ${i.link ? `<a href="${i.link}">${i.title}</a>` : i.title}`).join('\n')
      );
    }
    if (!sections.length) {
      await telegramCall(env.BOT_TOKEN, 'sendMessage', {
        chat_id: chatId,
        text: isEn ? '⚠️ Could not fetch today’s data.' : '⚠️ Не вдалося завантажити дані на сьогодні.',
      });
      return;
    }
    await telegramCall(env.BOT_TOKEN, 'sendMessage', {
      chat_id: chatId,
      text: (isEn ? '📅 <b>On This Day · HolidayUA</b>\n\n' : '📅 <b>Цього дня · Як годиться</b>\n\n') + sections.join('\n\n'),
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
  const [digestUk, digestEn] = await Promise.all([
    fetchDailyDigest(env, 'uk', true),
    fetchDailyDigest(env, 'en', true),
  ]);
  const now = new Date();
  if (now.getUTCDay() !== 1) return;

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
        const d = isEn ? digestEn : digestUk;
        const topOccasion = d.christian?.[0] || d.articles?.[0] || d.world?.[0];
        let msgText = formatDigestMessage(sub, stats);
        if (topOccasion) {
          msgText += isEn
            ? `\n\n📅 <b>Today:</b> ${topOccasion.link ? `<a href="${topOccasion.link}">${topOccasion.title}</a>` : topOccasion.title}`
            : `\n\n📅 <b>Цього дня:</b> ${topOccasion.link ? `<a href="${topOccasion.link}">${topOccasion.title}</a>` : topOccasion.title}`;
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
      const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'uk';
      const digest = await fetchDailyDigest(env, lang);
      return Response.json(
        { ok: true, date: new Date().toISOString().slice(0, 10), lang, ...digest },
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
