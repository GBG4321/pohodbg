// /sitemap.xml — сглобява се сам от публикуваните пътеки
const L = require('./_lib');

module.exports = async (req, res) => {
  try {
    const all = await L.sbGet('status=eq.published&select=*&order=name');
    const day = (d) => (d ? new Date(d) : new Date()).toISOString().slice(0, 10);
    const latest = all.reduce((m, t) => (t.updated_at > m ? t.updated_at : m), '');
    const urls = [{ loc: L.SITE + '/', lastmod: day(latest) }];
    const cities = {};
    all.forEach((t) => {
      urls.push({ loc: `${L.SITE}/pateki/${encodeURIComponent(t.slug)}`, lastmod: day(t.updated_at) });
      const c = L.cityOf(t);
      if (c) { const s = L.slugify(c); if (!cities[s] || t.updated_at > cities[s]) cities[s] = t.updated_at; }
    });
    Object.keys(cities).forEach((s) => urls.push({ loc: `${L.SITE}/ekopateki/${s}`, lastmod: day(cities[s]) }));
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map((u) => `  <url><loc>${L.esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n') + '\n</urlset>\n';
    L.send(res, { status: 200, html: xml, type: 'application/xml; charset=utf-8' }, 'public, s-maxage=3600, stale-while-revalidate=86400');
  } catch (err) {
    console.error(err);
    L.send(res, { status: 503, html: 'temporary error', type: 'text/plain; charset=utf-8' });
  }
};
