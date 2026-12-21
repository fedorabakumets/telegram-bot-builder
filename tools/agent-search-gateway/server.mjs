/** @fileoverview HTTPS-шлюз Railway для поиска через приватный SearXNG. */
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';

const expected = process.env.SEARCH_KEY_SHA256 ?? '';
if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error('Не настроен ключ поиска');
const digest = Buffer.from(expected, 'hex');
const engines = new Set(['google,duckduckgo,yandex,wikipedia', 'bing,mojeek']);
let active = 0;
let remaining = 60;
setInterval(() => { remaining = 60; }, 60_000).unref();

/** Читает ограниченный по размеру JSON из запроса или ответа поисковика. */
async function readJson(stream, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('Превышен размер данных');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/** Принимает только запрос к поиску, адрес назначения не зависит от клиента. */
const server = createServer({ requestTimeout: 10000, headersTimeout: 8000 }, async (req, res) => {
  /** Исключает кэширование ответов и выдачу внутренней диагностики. */
  function send(status, data = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  }
  if (req.url === '/health' && req.method === 'GET') return send(200, { ok: true });
  if (req.url !== '/search') return send(404);
  if (req.headers['x-forwarded-proto'] !== 'https') return send(403);
  const key = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization ?? '')?.[1];
  if (!key || !timingSafeEqual(createHash('sha256').update(key).digest(), digest)) return send(401);
  if (req.method !== 'POST') return send(405);
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415);
  if (Number(req.headers['content-length']) > 32768) return send(413);
  if (active >= 4 || remaining <= 0) return send(429);
  remaining--;
  active++;
  try {
    const body = await readJson(req, 32768).catch(() => null);
    if (typeof body?.q !== 'string' || !body.q.trim() || body.q.length > 4096 ||
        !engines.has(body.engines) || !['ru', 'en'].includes(body.language)) return send(400);
    const url = new URL('http://searxng.railway.internal:8080/search');
    url.search = new URLSearchParams({ q: body.q.trim(), engines: body.engines,
      language: body.language, format: 'json', safesearch: '0' });
    const upstream = await fetch(url, { signal: AbortSignal.timeout(13000), redirect: 'error',
      headers: { Accept: 'application/json', 'User-Agent': 'bot-builder-agent/1.0' } });
    if (!upstream.ok) {
      await upstream.body?.cancel();
      return send(502);
    }
    const result = await readJson(upstream.body, 2097152);
    if (!Array.isArray(result?.results)) return send(502);
    const results = result.results.slice(0, 40).map(({ title, url, content }) => ({ title, url, content }));
    send(200, { results });
  } catch {
    send(502);
  } finally {
    active--;
  }
});
server.listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
