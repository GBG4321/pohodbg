// /contours/{z}/{x}/{y}.pbf – готови плочки с изохипсите. Около маршрутите те са файлове в папка contours/
// (правят се с tools/build-tiles.js); за останалите места се смятат тук и се кешират в CDN-а на Vercel.
const lib = require('./_maplibre-contour.js');
const { decodePng } = require('./relief.js')._test;
const { LocalDemManager } = lib.default || lib;

const MIN_Z = 11, MAX_Z = 15;
const BOX = { w: 21.8, s: 40.8, e: 29.2, n: 44.6 };
// [през колко метра има линия, през колко – дебела линия] за всеки мащаб
const LEVELS = { 11: [100, 500], 12: [50, 250], 13: [50, 250], 14: [20, 100], 15: [10, 50] };

const EXTENT = 2048;   // точност 1/4 пиксел – линиите изглеждат същите, а файловете са по-малки

const dem = new LocalDemManager({
  demUrlPattern: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
  cacheSize: 60, encoding: 'terrarium', maxzoom: 13, timeoutMs: 15000,
  getTile: async (url) => {
    const r = await fetch(url); if (!r.ok) throw new Error('dem ' + r.status);
    return { data: Buffer.from(await r.arrayBuffer()) };
  },
  decodeImage: async (buf) => {
    const { w, h, rgb } = decodePng(buf), data = new Float32Array(w * h);
    for (let i = 0; i < data.length; i++) data[i] = rgb[i * 3] * 256 + rgb[i * 3 + 1] + rgb[i * 3 + 2] / 256 - 32768;
    return { width: w, height: h, data };
  }
});

// библиотеката връща буфер с празно място накрая – остава само истинското съдържание
function trim(b) {
  let p = 0;
  const varint = () => { let v = 0, m = 1, c; do { c = b[p++]; v += (c & 127) * m; m *= 128; } while (c & 128); return v; };
  while (p < b.length && b[p]) { p++; const len = varint(); p += len; }   // на най-горно ниво има само слоеве (дължина + данни)
  return b.subarray(0, Math.min(p, b.length));
}

async function render(z, x, y) {
  const t = await dem.fetchContourTile(z, x, y, { levels: LEVELS[z], contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level', extent: EXTENT }, new AbortController());
  return Buffer.from(trim(Buffer.from(t.arrayBuffer)));
}

module.exports = async (req, res) => {
  const fail = (code) => { res.statusCode = code; res.setHeader('Cache-Control', 'no-store'); res.end(); };
  const z = parseInt(req.query.z, 10), x = parseInt(req.query.x, 10), y = parseInt(req.query.y, 10), n = Math.pow(2, z);
  if (![z, x, y].every(Number.isInteger) || z < MIN_Z || z > MAX_Z) return fail(400);
  const lon = (v) => v / n * 360 - 180, lat = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI;
  if (lon(x + 1) < BOX.w || lon(x) > BOX.e || lat(y) < BOX.s || lat(y + 1) > BOX.n) return fail(404);
  try {
    const body = await render(z, x, y);
    res.setHeader('Content-Type', 'application/x-protobuf');
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=31536000, immutable');
    res.end(body);
  } catch (e) { console.error('contour', z, x, y, e && e.message); fail(502); }
};
module.exports.render = render;
