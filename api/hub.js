// Страница "Екопътеки и маршрути в <регион>": /ekopateki/<регион>  (напр. /ekopateki/rusenski-lom)
const L = require('./_lib');
const { esc, fmtKm } = L;

function hubPage(city, regionId, trails) {
  const url = `${L.SITE}/ekopateki/${regionId}`;
  const n = trails.length;
  const title = `Екопътеки и маршрути в ${city} – карта и снимки | Pohod.bg`;
  const description = L.shorten(`Екопътеки и маршрути в ${city}: ${n === 1 ? '1 маршрут' : n + ' маршрута'} с дължина, време, трудност, карта, снимки и навигация до старта. Безплатно, без регистрация.`, 160);
  // миниатюра на пътеката: първата ѝ снимка (вкл. „само за миниатюра“), иначе снимка на забележителност по нея
  const thumbOf = (t) => {
    const g = (Array.isArray(t.gallery) ? t.gallery : []).find((x) => x && x.url);
    // от Wikimedia – по-малкият вариант (500 px) стига за миниатюрата
    if (g) return { photo_url: String(g.url).replace(/(upload\.wikimedia\.org\/.+\/)\d+px-/, '$1500px-'), name: g.caption || t.name };
    return (t.sights || t.spots || []).find((s) => s.photo_url) || null;
  };
  const firstPhoto = trails.map(thumbOf).find(Boolean)?.photo_url;

  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: `Екопътеки и маршрути в ${city}`, url, description, inLanguage: 'bg',
      mainEntity: { '@type': 'ItemList', itemListElement: trails.map((t, i) => ({
        '@type': 'ListItem', position: i + 1, url: `${L.SITE}/pateki/${encodeURIComponent(t.slug)}`, name: L.trailH1(t) })) }
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Начало', item: L.SITE + '/' },
        { '@type': 'ListItem', position: 2, name: `Екопътеки и маршрути в ${city}`, item: url }
      ]
    }
  ];
  const head = `
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="bg_BG">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="Pohod.bg">
${firstPhoto ? `<meta property="og:image" content="${esc(firstPhoto)}">` : ''}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<link rel="stylesheet" href="/trail-ui.css">`;

  const cards = trails.map((t) => {
    const photo = thumbOf(t);
    const h = L.trailH1(t);
    return `<a class="card" href="/pateki/${encodeURIComponent(t.slug)}">
<div class="ph">${photo ? `<img src="${esc(photo.photo_url)}" alt="${esc(photo.name + ' – ' + h.toLowerCase() + ', ' + city)}" loading="lazy" width="400" height="300">` : 'Снимка'}</div>
<div class="tx"><h2>${esc(h)}</h2><p class="meta">${esc(fmtKm(t.km))} · ${esc(t.hours || '—')} · ${esc(t.level || '—')}${L.elevTxt(t) ? ' · ' + esc(L.elevTxt(t).split(' · ')[0]) : ''}</p>${t.about ? `<p>${esc(L.shorten(t.about, 180))}</p>` : ''}</div></a>`;
  }).join('');

  const data = trails.map((t) => ({ slug: t.slug, name: t.name, color: t.color, coords: (t.geometry?.coordinates || []).map((c) => [c[0], c[1]]), parts: t.geometry?.parts || [] }));
  const body = `<main>
<nav class="crumbs" aria-label="Навигация"><a href="/">Начало</a> › Екопътеки и маршрути в ${esc(city)}</nav>
<h1>Екопътеки и маршрути в ${esc(city)}</h1>
<p class="lead">${n === 1 ? 'Маршрут' : 'Маршрути'} за поход в природата в ${esc(city)}: дължина, време, трудност, забележителности и навигация до старта. Избери пътека, за да видиш картата и снимките.</p>
<div id="map" role="region" aria-label="Карта на пътеките в ${esc(city)}"></div>
<div class="cards">${cards}</div>
</main>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/maplibre-contour@0.1.0/dist/index.min.js"></script>
<script src="/trail-ui.js"></script>
<script>
{
  const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  track('view_hub_page', { region: ${JSON.stringify(regionId)} });
  const all = D.filter((t) => t.coords.length > 1);
  if (all.length) {
    const map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
      bounds: EKO.bounds(all.flatMap((t) => t.coords)), fitBoundsOptions: { padding: 50 }, cooperativeGestures: true, attributionControl: { compact: true } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      EKO.addLayers(map);
      const views = all.map((t, i) => EKO.fromRow({ name: t.name, slug: t.slug, color: t.color, status: 'published', geometry: { coordinates: t.coords, parts: t.parts } }, i + 1));
      EKO.setTrails(map, views);
      map.on('click', 'eko-hit', (e) => { const v = views.find((x) => x.n === EKO.trailN(e.features[0])); if (v) location.href = '/pateki/' + encodeURIComponent(v.slug); });
      map.on('mouseenter', 'eko-hit', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'eko-hit', () => { map.getCanvas().style.cursor = ''; });
    });
  } else document.getElementById('map').remove();
}
</script>`;
  return L.page({ title, description, canonical: url, head, body });
}

module.exports = async (req, res) => {
  const id = String((req.query && req.query.region) || '').toLowerCase();
  let out;
  try {
    if (!L.REGIONS[id]) out = L.errorPage(404);
    else {
      const [all, lms] = await Promise.all([L.sbGet('status=eq.published&select=*&order=name'), L.sbLandmarks()]);
      const trails = all.filter((t) => L.regionId(t) === id).map((t) => L.withSights(t, lms));
      out = trails.length ? hubPage(L.REGIONS[id], id, trails) : L.errorPage(404);
    }
  } catch (err) {
    console.error(err);
    out = L.errorPage(503);
  }
  L.send(res, out);
};
