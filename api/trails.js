// /api/trails — публикуваните пътеки за картата, кеширани на сървъра на Vercel (по-близо и по-бързо от базата).
// Съдържанието е същото като от Supabase, само без служебните данни на редактора (geometry.editor)
// и с координати, закръглени до 6 знака (~10 см). Обновява се до около минута след запис.
const L = require('./_lib');
const r6 = (v) => Math.round(v * 1e6) / 1e6;

module.exports = async (req, res) => {
  try {
    const rows = await L.sbGet('status=eq.published&select=*&order=name');
    const slim = rows.map((t) => {
      const g = t.geometry && typeof t.geometry === 'object' ? Object.assign({}, t.geometry) : t.geometry;
      if (g && typeof g === 'object') {
        delete g.editor;
        if (Array.isArray(g.coordinates)) g.coordinates = g.coordinates.map((c) => (Array.isArray(c) ? c.map((v, i) => (i < 2 && typeof v === 'number' ? r6(v) : v)) : c));
      }
      return Object.assign({}, t, { geometry: g });
    });
    L.send(res, { status: 200, html: JSON.stringify(slim), type: 'application/json; charset=utf-8' }, 'public, s-maxage=60, stale-while-revalidate=30');
  } catch (err) {
    console.error(err);
    L.send(res, { status: 503, html: '{"error":"temporary"}', type: 'application/json; charset=utf-8' });
  }
};
