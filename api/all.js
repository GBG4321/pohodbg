// Страница "Екопътеки и маршрути в България": /marshruti – всички публикувани маршрути, подредени по райони.
// Попълва се сама от базата: нов публикуван маршрут или район се появява тук без промяна в кода.
const L = require('./_lib');
const { esc, fmtKm } = L;

const ORDER = ['rila', 'tsentralen-balkan', 'rusenski-lom'];   // останалите райони идват след тях
const plural = (n) => (n === 1 ? '1 маршрут' : n + ' маршрута');
const joinBg = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1]);

function allPage(rows) {
  const url = L.SITE + '/marshruti';
  const ids = Object.keys(L.REGIONS).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  const groups = ids.map((id) => ({ id, name: L.REGIONS[id], trails: rows.filter((t) => L.regionId(t) === id).sort((a, b) => L.trailH1(a).localeCompare(L.trailH1(b), 'bg')) })).filter((g) => g.trails.length);
  const names = joinBg(groups.map((g) => g.name));
  const h1 = 'Екопътеки и маршрути в България';
  const title = 'Всички екопътеки и планински маршрути в България | Pohod.bg';
  const description = L.shorten(`${plural(rows.length)} и екопътеки в ${names}. Карта, дължина, време, изкачване, трудност, прогноза за времето и GPX. Безплатно, без регистрация.`, 170);
  const updated = rows.reduce((m, t) => (t.updated_at > m ? t.updated_at : m), '');
  const trailUrl = (t) => '/pateki/' + encodeURIComponent(t.slug);
  const ordered = groups.flatMap((g) => g.trails);
  const firstPhoto = ordered.map((t) => (Array.isArray(t.gallery) ? t.gallery : []).find((g) => g && g.url)?.url).find(Boolean);

  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, description, inLanguage: 'bg', ...L.authorLd('marshruti', updated),
      mainEntity: { '@type': 'ItemList', numberOfItems: ordered.length, itemListElement: ordered.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: L.SITE + trailUrl(t), name: L.trailH1(t) })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Начало', item: L.SITE + '/' },
      { '@type': 'ListItem', position: 2, name: h1, item: url }] }
  ];
  const head = `
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="bg_BG">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="Pohod.bg">
<meta property="og:image" content="${esc(firstPhoto || L.SITE + '/og-image.jpg?v=2')}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<link rel="stylesheet" href="/trail-ui.css">
<style>.reg h2{margin:36px 0 2px}.reg .more{margin-top:10px}.reg .hub-more{margin:14px 0 0;font-size:15px}
.reg .more a{align-items:baseline;flex-wrap:wrap;justify-content:flex-start;gap:2px 14px}.reg .more b{flex:1 1 320px;font-weight:600}.reg .more a:hover{border-color:var(--accent)}
.reg-pt{font:600 14px/1.2 Inter,system-ui,sans-serif;background:var(--accent);color:#fff;padding:7px 12px;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.25);white-space:nowrap;text-decoration:none}</style>`;

  const up = (t) => Number(t.geometry?.elev?.up) || 0;
  const row = (t) => `<li><a href="${trailUrl(t)}"><b>${esc(L.trailH1(t))}</b><span>${esc([fmtKm(t.km), String(t.hours || '').replace('.', ',').replace(/~\s+/, '~'), t.level, up(t) ? '↑ ' + up(t) + ' м' : ''].filter(Boolean).join(' · '))}</span></a></li>`;
  const sections = groups.map((g) => `<section class="reg" id="${g.id}"><h2>${esc(g.name)}</h2>
<ul class="more">${g.trails.map(row).join('')}</ul>
${L.destLinks({ region: g.id })}
<p class="hub-more"><a href="/ekopateki/${g.id}">${esc(g.name)} с карта и снимки →</a></p></section>`).join('\n');

  const pts = groups.map((g) => {
    const c = g.trails.flatMap((t) => { const k = t.geometry?.coordinates || []; return k.length ? [k[Math.floor(k.length / 2)]] : []; });
    return c.length ? { id: g.id, text: g.name + ' · ' + g.trails.length, at: [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length] } : null;
  }).filter(Boolean);
  const body = `<main>
<nav class="crumbs" aria-label="Навигация"><a href="/">Начало</a> › ${esc(h1)}</nav>
<h1>${esc(h1)}</h1>
<p class="lead">Всички маршрути в Pohod.bg, подредени по райони: ${plural(rows.length)} в ${esc(names)}. За всеки има карта, дължина, време, изкачване, прогноза за времето и GPX.</p>
<div id="map" role="region" aria-label="Карта на районите с маршрути в България"></div>
${sections}
${L.byline('marshruti', updated)}
</main>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script>
{
  track('view_all_trails_page');
  const P = ${JSON.stringify(pts).replace(/</g, '\\u003c')};
  const map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
    bounds: [[22.3, 41.2], [28.7, 44.25]], fitBoundsOptions: { padding: 10 }, cooperativeGestures: true, attributionControl: { compact: true } });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  P.forEach((p) => { const el = document.createElement('a'); el.className = 'reg-pt'; el.href = '#' + p.id; el.textContent = p.text; new maplibregl.Marker({ element: el }).setLngLat(p.at).addTo(map); });
}
</script>`;
  return L.page({ title, description, canonical: url, head, body });
}

module.exports = async (req, res) => {
  let out;
  try {
    const rows = await L.sbGet('status=eq.published&select=*&order=name');
    out = rows.length ? allPage(rows) : L.errorPage(404);
  } catch (err) {
    console.error(err);
    out = L.errorPage(503);
  }
  L.send(res, out);
};
