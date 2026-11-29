// trip-sync: shared state for lisbon.html (tasks, ideas, bookings, expenses).
// Storage: one JSON doc per trip in KV. Items merge by id, newest `ts` wins;
// deletions are tombstones (del:true) so two phones never resurrect each other's deletes.

const ALLOWED_ORIGINS = ['https://liornim.github.io', 'http://localhost:8000', 'http://127.0.0.1:8000'];
const MAX_ITEMS = 2000;
const MAX_FIELD = 4000;

function cors(req) {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Trip-Key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(req) },
  });
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function clean(item) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id || item.id.length > 64) return null;
  const out = {};
  for (const [k, v] of Object.entries(item)) {
    if (k.length > 40) continue;
    if (typeof v === 'string') out[k] = v.slice(0, MAX_FIELD);
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
    else if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 60));
  }
  out.ts = typeof item.ts === 'number' ? item.ts : Date.now();
  return out;
}

export function merge(doc, items) {
  doc.items = doc.items || {};
  for (const raw of items) {
    const it = clean(raw);
    if (!it) continue;
    const cur = doc.items[it.id];
    if (!cur || it.ts >= cur.ts) doc.items[it.id] = it;
  }
  const ids = Object.keys(doc.items);
  if (ids.length > MAX_ITEMS) {
    ids.sort((a, b) => doc.items[a].ts - doc.items[b].ts);
    for (const id of ids.slice(0, ids.length - MAX_ITEMS)) delete doc.items[id];
  }
  doc.rev = (doc.rev || 0) + 1;
  doc.updated = Date.now();
  return doc;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    const url = new URL(req.url);
    const trip = (url.searchParams.get('trip') || 'lisbon2027').replace(/[^a-z0-9-]/gi, '').slice(0, 40);

    if (url.pathname === '/health') return json(req, { ok: true });
    if (url.pathname !== '/state') return json(req, { error: 'not found' }, 404);
    if (!env.PASSCODE || !safeEqual(req.headers.get('X-Trip-Key') || '', env.PASSCODE)) {
      return json(req, { error: 'bad passcode' }, 401);
    }

    const key = 'trip:' + trip;
    const doc = (await env.TRIP.get(key, 'json')) || { items: {}, rev: 0 };

    if (req.method === 'GET') return json(req, doc);

    if (req.method === 'POST') {
      let body;
      try { body = await req.json(); } catch { return json(req, { error: 'bad json' }, 400); }
      const items = Array.isArray(body && body.items) ? body.items.slice(0, 200) : [];
      merge(doc, items);
      await env.TRIP.put(key, JSON.stringify(doc));
      return json(req, doc);
    }
    return json(req, { error: 'method' }, 405);
  },
};
