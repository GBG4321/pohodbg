// /contours/<slug>.svg – хоризонталите на истинския терен около маршрута, за фон на страницата му.
// Смятат се от същите данни за височина като /relief и се кешират в CDN-а на Vercel.
const L = require('./_lib');
const { demTile } = require('./relief');

const W = 1600, H = 1000;            // размер на рисунката
const GX = 200, GY = 125;            // мрежа за изчисление (клетка 8 px)
const STEPS = [2, 5, 10, 20, 25, 50, 100, 200];
const LINES = 32;                    // приблизителен брой нива

const mx = (lon) => (lon + 180) / 360;
const my = (lat) => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

// прозорец около маршрута с пропорция W:H (в единици 0..1 на Web Mercator)
function windowOf(coords) {
  const xs = coords.map((c) => mx(c[0])), ys = coords.map((c) => my(c[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const km = 1 / (40075 * Math.cos(coords[0][1] * Math.PI / 180));   // 1 км в тези единици
  const w = Math.max((x1 - x0) * 1.4, (y1 - y0) * 1.4 * W / H, 6 * km), h = w * H / W;
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
}

async function heights(win) {
  const z = Math.max(8, Math.min(13, Math.round(Math.log2(GX * 1.5 / 256 / win.w)))), n = Math.pow(2, z);
  const tx0 = Math.floor(win.x * n), tx1 = Math.floor((win.x + win.w) * n), ty0 = Math.floor(win.y * n), ty1 = Math.floor((win.y + win.h) * n);
  const jobs = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push(demTile(z, tx, ty).then((d) => [tx + '/' + ty, d]));
  const tiles = new Map(await Promise.all(jobs));
  if ([...tiles.values()].some((d) => !d)) throw new Error('no dem');
  const px = (x, y) => {
    x = Math.max(tx0 * 256, Math.min(tx1 * 256 + 255, x)); y = Math.max(ty0 * 256, Math.min(ty1 * 256 + 255, y));
    return tiles.get(Math.floor(x / 256) + '/' + Math.floor(y / 256))[(y % 256) * 256 + (x % 256)];
  };
  let g = new Float32Array((GX + 1) * (GY + 1));
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) {
    const x = (win.x + win.w * i / GX) * n * 256 - 0.5, y = (win.y + win.h * j / GY) * n * 256 - 0.5;
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    g[j * (GX + 1) + i] = (px(xi, yi) * (1 - fx) + px(xi + 1, yi) * fx) * (1 - fy) + (px(xi, yi + 1) * (1 - fx) + px(xi + 1, yi + 1) * fx) * fy;
  }
  // изглаждане, за да са линиите спокойни
  for (let k = 0; k < 3; k++) {
    const o = new Float32Array(g.length), at = (i, j) => g[Math.max(0, Math.min(GY, j)) * (GX + 1) + Math.max(0, Math.min(GX, i))];
    for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) {
      o[j * (GX + 1) + i] = (4 * at(i, j) + 2 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) + at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 16;
    }
    g = o;
  }
  return g;
}

// marching squares за едно ниво → свързани линии
function contour(g, level) {
  const V = GX + 1, next = new Map(), pts = new Map();
  const hEdge = (i, j) => 'h' + i + ',' + j, vEdge = (i, j) => 'v' + i + ',' + j;
  const point = (id, i0, j0, i1, j1) => {
    if (!pts.has(id)) {
      const a = g[j0 * V + i0], b = g[j1 * V + i1], t = (level - a) / (b - a);
      pts.set(id, [(i0 + (i1 - i0) * t) * W / GX, (j0 + (j1 - j0) * t) * H / GY]);
    }
    return id;
  };
  const link = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!next.has(p)) next.set(p, []); next.get(p).push(q); } };
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const a = g[j * V + i] >= level, b = g[j * V + i + 1] >= level, c = g[(j + 1) * V + i + 1] >= level, d = g[(j + 1) * V + i] >= level;
    const e = [];
    if (a !== b) e.push(point(hEdge(i, j), i, j, i + 1, j));
    if (b !== c) e.push(point(vEdge(i + 1, j), i + 1, j, i + 1, j + 1));
    if (c !== d) e.push(point(hEdge(i, j + 1), i, j + 1, i + 1, j + 1));
    if (d !== a) e.push(point(vEdge(i, j), i, j, i, j + 1));
    if (e.length === 2) link(e[0], e[1]);
    else if (e.length === 4) { link(e[0], e[1]); link(e[2], e[3]); }
  }
  const seen = new Set(), lines = [];
  const walk = (s) => {
    const line = [s]; seen.add(s);
    for (let cur = s; ;) {
      const n = next.get(cur).find((q) => !seen.has(q));
      if (!n) { if (line.length > 2 && next.get(cur).includes(s)) line.push(s); break; }
      seen.add(n); line.push(n); cur = n;
    }
    lines.push(line.map((id) => pts.get(id)));
  };
  for (const [id, l] of next) if (l.length === 1 && !seen.has(id)) walk(id);
  for (const id of next.keys()) if (!seen.has(id)) walk(id);
  return lines.filter((l) => l.length > 14);   // без дребните кръгчета
}

// всяка трета точка, свързани с плавни криви
function path(line) {
  const closed = line[0] === line[line.length - 1];
  const p = line.filter((_, i) => i % 3 === 0 || i === line.length - 1), r = (v) => Math.round(v);
  let d = `M${r(p[0][0])} ${r(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${r(p[i][0])} ${r(p[i][1])} ${r((p[i][0] + p[i + 1][0]) / 2)} ${r((p[i][1] + p[i + 1][1]) / 2)}`;
  const e = p[p.length - 1];
  return d + `L${r(e[0])} ${r(e[1])}` + (closed ? 'Z' : '');
}

async function svgFor(coords) {
  const g = await heights(windowOf(coords));
  let lo = Infinity, hi = -Infinity; for (const v of g) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const step = STEPS.find((s) => (hi - lo) / s <= LINES) || 200;
  let thin = '', bold = '';
  for (let l = Math.ceil(lo / step) * step; l < hi; l += step) {
    const d = contour(g, l + 0.01).map(path).join('');
    if (Math.round(l / step) % 5 === 0) bold += d; else thin += d;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#2F6B4F" stroke-linejoin="round"><path d="${thin}" stroke-width="1.2" opacity=".6"/><path d="${bold}" stroke-width="2.4"/></svg>`;
}

module.exports = async (req, res) => {
  const slug = String((req.query && req.query.slug) || '').toLowerCase().replace(/\.svg$/, '');
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) { res.statusCode = 400; return res.end('bad slug'); }
  try {
    const rows = await L.sbGet('slug=eq.' + encodeURIComponent(slug) + '&status=eq.published&select=geometry&limit=1');
    const coords = rows[0]?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) { res.statusCode = 404; return res.end(); }
    const svg = await svgFor(coords);
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400');
    res.end(svg);
  } catch (e) {
    console.error(e);
    res.statusCode = 502; res.setHeader('Cache-Control', 'no-store'); res.end('contours error');
  }
};
