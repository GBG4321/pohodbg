// Прави готовите плочки с изохипси (contours/) и сенки (relief/) около публикуваните маршрути.
// Пуска се при нов маршрут, който е далеч от досегашните:  node tools/build-tiles.js
// (без това картата пак работи – плочките се смятат от api/contour.js и api/relief.js при първото отваряне)
// Вече направените файлове се прескачат.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// колко км около маршрута за всеки мащаб
const PLAN = { contours: { 11: 15, 12: 15, 13: 8, 14: 3, 15: 1.5 }, relief: { 11: 25, 12: 15, 13: 12 } };
// сенките за общия изглед – за цяла България (кутията на api/relief.js)
const ALL = { relief: [5, 6, 7, 8, 9, 10] }, BOX = { w: 21.8, s: 40.8, e: 29.2, n: 44.6 };

// една и съща плочка с височини се ползва от много съседни – тегли се веднъж
const real = globalThis.fetch, memo = new Map();
globalThis.fetch = (u, o) => {
  if (!/terrarium/.test(String(u))) return real(u, o);
  if (!memo.has(u)) memo.set(u, (async () => {
    for (let k = 0; ; k++) try { const r = await real(u); if (r.status >= 500) throw new Error(r.status); return { ok: r.ok, status: r.status, b: r.ok ? Buffer.from(await r.arrayBuffer()) : null }; }
    catch (e) { if (k > 3) throw e; await new Promise((s) => setTimeout(s, 500 * (k + 1))); }
  })());
  if (memo.size > 1500) memo.delete(memo.keys().next().value);
  return memo.get(u).then((r) => ({ ok: r.ok, status: r.status, arrayBuffer: async () => r.b }));
};
const RENDER = { contours: [require('../api/contour.js').render, 'pbf'], relief: [require('../api/relief.js').render, 'png'] };

(async () => {
  const rows = await new Promise((ok, no) => Promise.resolve(require('../api/trails.js')({ query: {} }, { setHeader() {}, end: (b) => ok(JSON.parse(b)) })).catch(no));
  const lines = rows.map((r) => {
    const out = [], walk = (o) => { if (Array.isArray(o)) { if (typeof o[0] === 'number') out.push(o); else o.forEach(walk); } };
    walk(r.geometry.coordinates); (r.geometry.branches || []).forEach((b) => walk(b.coords)); return out;
  });
  const jobs = [];
  for (const kind in PLAN) for (const z in PLAN[kind]) {
    const n = Math.pow(2, z), set = new Set();
    lines.forEach((pts) => pts.forEach(([lon, lat]) => {
      const c = Math.cos(lat * Math.PI / 180), r = PLAN[kind][z] / (40075 * c / n);
      const x = (lon + 180) / 360 * n, y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
      for (let i = Math.floor(x - r); i <= x + r; i++) for (let j = Math.floor(y - r); j <= y + r; j++) set.add(i + '/' + j);
    }));
    [...set].sort().forEach((k) => jobs.push([kind, +z, ...k.split('/').map(Number)]));
  }
  for (const kind in ALL) for (const z of ALL[kind]) {
    const n = Math.pow(2, z), tx = (v) => Math.floor((v + 180) / 360 * n), ty = (v) => Math.floor((1 - Math.asinh(Math.tan(v * Math.PI / 180)) / Math.PI) / 2 * n);
    for (let x = tx(BOX.w); x <= tx(BOX.e); x++) for (let y = ty(BOX.n); y <= ty(BOX.s); y++) jobs.push([kind, z, x, y]);
  }
  let made = 0, bytes = 0, bad = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let j; (j = jobs.shift());) {
      const [kind, z, x, y] = j, [render, ext] = RENDER[kind], f = path.join(ROOT, kind, String(z), String(x), y + '.' + ext);
      if (fs.existsSync(f)) continue;
      try { const b = await render(z, x, y); if (!b) continue; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); made++; bytes += b.length; }
      catch (e) { bad++; console.error(kind, z, x, y, e.message); }
    }
  }));
  console.log('нови:', made, 'MB:', (bytes / 1e6).toFixed(1), 'грешки:', bad);
})();
