// /relief/{z}/{x}/{y}.png – готови плочки със сенките на релефа. Около маршрутите те са файлове в папка relief/
// (правят се с tools/build-tiles.js), а останалите места се смятат тук.
// Смятат се веднъж от данните за височина (Terrain Tiles, terrarium) по същата формула като
// слоя „hillshade“ на MapLibre и се кешират в CDN-а на Vercel – браузърът само ги показва.
const zlib = require('zlib');

const DEM = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/';
const MIN_Z = 5, MAX_Z = 13;
// България с малко резерв
const BOX = { w: 21.8, s: 40.8, e: 29.2, n: 44.6 };
// същите настройки като слоя на картата
const STYLE = { dir: 335, intensity: 0.35, shadow: [0x4A, 0x3B, 0x2A], highlight: [0xFF, 0xFF, 0xFF], accent: [0x6B, 0x5A, 0x45] };

/* ---------- PNG: четене (8-битов RGB/RGBA/палитра, без interlace) ---------- */
function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not png');
  let p = 8, w = 0, h = 0, ct = 0, bd = 0, pal = null, trns = null; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; if (d[12]) throw new Error('interlaced'); }
    else if (type === 'PLTE') pal = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (bd !== 8) throw new Error('bit depth ' + bd);
  const bpp = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(w * h * 3);
  let prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = row[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 3;
      if (ct === 3) { const k = cur[x] * 3; out[o] = pal[k]; out[o + 1] = pal[k + 1]; out[o + 2] = pal[k + 2]; }
      else if (ct === 0 || ct === 4) { out[o] = out[o + 1] = out[o + 2] = cur[x * bpp]; }
      else { out[o] = cur[x * bpp]; out[o + 1] = cur[x * bpp + 1]; out[o + 2] = cur[x * bpp + 2]; }
    }
    [prev, cur] = [cur, prev];
  }
  return { w, h, rgb: out };
}

/* ---------- PNG: запис (RGBA) ---------- */
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const stride = w * 4, raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {   // филтър „Up“ – добре се компресира при плавни сенки
    raw[y * (stride + 1)] = 2;
    for (let i = 0; i < stride; i++) raw[y * (stride + 1) + 1 + i] = (rgba[y * stride + i] - (y ? rgba[(y - 1) * stride + i] : 0)) & 255;
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// палитра от нива на светлина × нива на прозрачност: цветовете на сенките лежат по линията
// кафяво → бяло, така че 1 байт на пиксел стига, а файлът е няколко пъти по-малък от пълен RGBA
const LL = 12, LA = 21;   // нива на светлина и на прозрачност (12 × 21 = 252 цвята)
function encodePalette(w, h, rgba) {
  const s0 = STYLE.shadow, h0 = STYLE.highlight, lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const L0 = lum(...s0), L1 = lum(...h0);
  const pal = Buffer.alloc(LL * LA * 3), trns = Buffer.alloc(LL * LA);
  for (let l = 0; l < LL; l++) for (let a = 0; a < LA; a++) {
    const k = l * LA + a, t = l / (LL - 1);
    for (let j = 0; j < 3; j++) pal[k * 3 + j] = Math.round(s0[j] + (h0[j] - s0[j]) * t);
    trns[k] = Math.round(a / (LA - 1) * 255);
  }
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, A = rgba[o + 3];
      const t = Math.max(0, Math.min(1, (lum(rgba[o], rgba[o + 1], rgba[o + 2]) - L0) / (L1 - L0)));
      raw[y * (w + 1) + 1 + x] = Math.round(t * (LL - 1)) * LA + Math.round(A / 255 * (LA - 1));
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('PLTE', pal), chunk('tRNS', trns),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- сенки (същата формула като hillshade в MapLibre GL) ---------- */
// elev(x, y) за x, y в [-1, 256] – с пикселите от съседните плочки
function shade(elev, z, latOf) {
  const N = 256, out = Buffer.alloc(N * N * 4);
  const ef = z < 2 ? 0.4 : z < 4.5 ? 0.35 : 0.3, ex = z < 15 ? (z - 15) * ef : 0, div = Math.pow(2, ex + (19.2562 - z));
  const az = STYLE.dir * Math.PI / 180 + Math.PI, I = STYLE.intensity, base = 1.875 - I * 1.75, maxV = Math.PI / 2;
  const k2 = Math.min(Math.max(I * 2, 0), 1), sh = STYLE.shadow.map((v) => v / 255), hi = STYLE.highlight.map((v) => v / 255), ac = STYLE.accent.map((v) => v / 255);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = elev(x - 1, y - 1), b = elev(x, y - 1), c = elev(x + 1, y - 1), d = elev(x - 1, y), f = elev(x + 1, y), g = elev(x - 1, y + 1), h = elev(x, y + 1), i = elev(x + 1, y + 1);
    // в MapLibre височината се чете ÷ 4 (getElevation), после се дели на 2^(…)
    let dx = ((c + f + f + i) - (a + d + d + g)) / 4 / div, dy = ((g + h + h + i) - (a + b + b + c)) / 4 / div;
    // в MapLibre производните минават през текстура 0..1 – същото отрязване до [-1, 1]
    dx = Math.max(-1, Math.min(1, dx)); dy = Math.max(-1, Math.min(1, dy));
    const slope = Math.atan(1.25 * Math.hypot(dx, dy) / Math.cos(latOf(y) * Math.PI / 180));
    const aspect = dx !== 0 ? Math.atan2(dy, -dx) : Math.PI / 2 * (dy > 0 ? 1 : -1);
    const ss = I !== 0.5 ? ((Math.pow(base, slope) - 1) / (Math.pow(base, maxV) - 1)) * maxV : slope;
    const accent = Math.cos(ss);
    const s = Math.abs(((((aspect + az) / Math.PI + 0.5) % 2) + 2) % 2 - 1);
    const sa = Math.sin(ss) * k2, aa = (1 - accent) * k2;   // алфа на сянката и на акцента
    // смесване в premultiplied вид: accent*(1-shade.a) + shade
    const sc = [0, 1, 2].map((j) => (sh[j] + (hi[j] - sh[j]) * s));   // цвят на сянката (alpha 1)
    const outA = aa * (1 - sa) + sa;
    const o = (y * N + x) * 4;
    if (outA <= 0.002) continue;
    for (let j = 0; j < 3; j++) out[o + j] = Math.round(Math.min(1, (ac[j] * aa * (1 - sa) + sc[j] * sa) / outA) * 255);
    out[o + 3] = Math.round(Math.min(1, outA) * 255);
  }
  return out;
}

function tileBox(z, x, y) {
  const n = Math.pow(2, z), lon = (v) => v / n * 360 - 180, lat = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI;
  return { w: lon(x), e: lon(x + 1), n: lat(y), s: lat(y + 1) };
}

async function demTile(z, x, y) {
  const n = Math.pow(2, z); if (y < 0 || y >= n) return null;
  x = ((x % n) + n) % n;
  const r = await fetch(DEM + z + '/' + x + '/' + y + '.png');
  if (!r.ok) return null;
  const { rgb } = decodePng(Buffer.from(await r.arrayBuffer()));
  const e = new Float32Array(256 * 256);
  for (let i = 0; i < e.length; i++) e[i] = rgb[i * 3] * 256 + rgb[i * 3 + 1] + rgb[i * 3 + 2] / 256 - 32768;
  return e;
}

async function render(z, x, y) {
  const tiles = await Promise.all([-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => demTile(z, x + dx, y + dy))));
  const mid = tiles[4]; if (!mid) return null;
  const elev = (px, py) => {
    const tx = px < 0 ? 0 : px > 255 ? 2 : 1, ty = py < 0 ? 0 : py > 255 ? 2 : 1, t = tiles[ty * 3 + tx];
    const lx = (px + 256) % 256, ly = (py + 256) % 256;
    if (t) return t[ly * 256 + lx];
    return mid[Math.min(255, Math.max(0, py)) * 256 + Math.min(255, Math.max(0, px))];   // няма съсед – ръбът се повтаря
  };
  const n = Math.pow(2, z), latOf = (py) => Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + (py + 0.5) / 256) / n))) * 180 / Math.PI;
  return encodePalette(256, 256, shade(elev, z, latOf));
}

module.exports = async (req, res) => {
  const z = parseInt(req.query.z, 10), x = parseInt(req.query.x, 10), y = parseInt(String(req.query.y || '').replace(/\.png$/, ''), 10);
  if (![z, x, y].every(Number.isInteger) || z < MIN_Z || z > MAX_Z) { res.statusCode = 400; return res.end('bad tile'); }
  const b = tileBox(z, x, y);
  if (b.e < BOX.w || b.w > BOX.e || b.n < BOX.s || b.s > BOX.n) { res.statusCode = 404; return res.end(); }
  try {
    const png = await render(z, x, y);
    if (!png) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=31536000, immutable');
    res.end(png);
  } catch (e) {
    res.statusCode = 502; res.setHeader('Cache-Control', 'no-store'); res.end('relief error');
  }
};
module.exports._test = { decodePng, encodePng, encodePalette, shade };
module.exports.render = render;
