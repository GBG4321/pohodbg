// /api/route — заявки за "Планирай маршрут" към OpenRouteService през нашия сървър
// (браузърът понякога не стига до api.openrouteservice.org; тук и грешките се виждат ясно).
// Ключът е същият публичен ключ от config.js; може да се смени с ORS_KEY в настройките на Vercel.
const KEY = process.env.ORS_KEY || 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjVjMDcxMzQ1MDQ0OTQxNjVhZmE2ODlmNjI4MzMxYzc0IiwiaCI6Im11cm11cjY0In0=';
const URL = 'https://api.heigit.org/openrouteservice/v2/directions/foot-hiking/geojson';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(JSON.stringify({ error: 'POST only' })); }
  try {
    let body = req.body;
    if (!body || typeof body === 'string') body = JSON.parse(body || '{}');
    const c = Array.isArray(body.coordinates) ? body.coordinates.slice(0, 2).map((p) => [Number(p[0]), Number(p[1])]) : [];
    if (!c.length || c.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || p[0] < 20 || p[0] > 30 || p[1] < 40 || p[1] > 45)) {
      res.statusCode = 400; return res.end(JSON.stringify({ error: 'bad coordinates' }));
    }
    const q = { coordinates: c, elevation: true, instructions: false };
    if (body.alternative_routes) q.alternative_routes = { target_count: 3, share_factor: 0.6, weight_factor: 1.8 };
    if (body.round_trip) q.options = { round_trip: { length: Math.min(30000, Math.max(1000, Number(body.round_trip.length) || 8000)), points: 4, seed: Number(body.round_trip.seed) || 1 } };
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch(URL, { signal: ctl.signal, method: 'POST', headers: { Authorization: KEY, 'Content-Type': 'application/json', Accept: 'application/json, application/geo+json' }, body: JSON.stringify(q) });
    const txt = await r.text(); clearTimeout(tm);
    res.statusCode = r.status; res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (!r.ok) console.error('ORS', r.status, txt.slice(0, 300));
    res.end(txt);
  } catch (err) {
    console.error(err); res.statusCode = 502; res.end(JSON.stringify({ error: String(err && err.message || err) }));
  }
};
