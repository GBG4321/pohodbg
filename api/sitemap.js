// /sitemap.xml — сглобява се сам от публикуваните пътеки
const L = require('./_lib');

module.exports = async (req, res) => {
  try {
    const all = await L.sbGet('status=eq.published&select=*&order=name');
    const day = (d) => (d ? new Date(d) : new Date()).toISOString().slice(0, 10);
    const latest = all.reduce((m, t) => (t.updated_at > m ? t.updated_at : m), '');
    const urls = [{ loc: L.SITE + '/', lastmod: day(latest) }];
    if (all.length) urls.push({ loc: L.SITE + '/marshruti', lastmod: day(latest) });
    const regions = {};
    all.forEach((t) => {
      urls.push({ loc: `${L.SITE}/pateki/${encodeURIComponent(t.slug)}`, lastmod: day(t.updated_at) });
      const r = L.regionId(t);
      if (!regions[r] || t.updated_at > regions[r]) regions[r] = t.updated_at;
    });
    Object.keys(regions).forEach((r) => urls.push({ loc: `${L.SITE}/ekopateki/${r}`, lastmod: day(regions[r]) }));
    Object.keys(L.DESTS).forEach((k) => {
      const mine = all.filter((t) => L.DESTS[k].routes.some((r) => r.slug === t.slug));
      if (mine.length) urls.push({ loc: `${L.SITE}/marshruti/${k}`, lastmod: day(mine.reduce((m, t) => (t.updated_at > m ? t.updated_at : m), '')) });
    });
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map((u) => `  <url><loc>${L.esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n') + '\n</urlset>\n';
    L.send(res, { status: 200, html: xml, type: 'application/xml; charset=utf-8' }, 'public, s-maxage=3600, stale-while-revalidate=86400');
  } catch (err) {
    console.error(err);
    L.send(res, { status: 503, html: 'temporary error', type: 'text/plain; charset=utf-8' });
  }
};
