// Страница "Маршрути до <цел>": /marshruti/<цел>  (напр. /marshruti/vrah-botev)
// Сравнява публикуваните маршрути до една цел. Кои са те – в DESTS в _lib.js; данните идват от базата.
const L = require('./_lib');
const { esc, fmtKm } = L;

const time = (t) => String(t.hours || '—').replace('.', ',');
const COUNT = { 2: 'двата', 3: 'трите', 4: 'четирите', 5: 'петте' };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// текстове за всяка цел; by(slug) връща маршрута или undefined, ако не е публикуван
const TEXT = {
  'vrah-botev': {
    title: 'Връх Ботев: маршрути, карта и време за изкачване | Pohod.bg',
    description: (n) => (n === 3 ? 'Три маршрута' : 'Маршрути') + ' до връх Ботев: от Априлци, от хижа Рай и от хижа Васил Левски. Сравнете дължина, време и изкачване и изберете откъде да тръгнете.',
    lead: (n) => `Връх Ботев (2376 м) е първенецът на Стара планина. Сравнете ${COUNT[n] || ''} маршрута до него: от хижа Рай, от хижа Васил Левски и от Априлци.`,
    faq: (by) => {
      const ray = by('h-ray-vrah-botev-leten'), apr = by('hizha-pleven-vrah-botev'), lev = by('hizha-vasil-levski-vrah-botev');
      return [
        ray && ['Кой е най-краткият маршрут до връх Ботев?', `От хижа Рай: ${fmtKm(ray.km)} и ${L.hoursText(ray)}. До самата хижа обаче се стига само пеша, от Калофер за около 4 часа и 30 минути.`],
        apr && ['Откъде може да се тръгне направо от паркинг?', `От Априлци. Паркингът е над квартал Видима, а до върха са ${fmtKm(apr.km)} и ${L.hoursText(apr)}.`],
        ray && apr && lev && ['Има ли маркировка до връх Ботев?', 'Да, и трите маршрута са с лятна маркировка. От хижа Рай тя е синя и зелена. От Априлци и от хижа Васил Левски следвате зелената до заслон Ботев, а после червената до върха.']
      ].filter(Boolean);
    }
  }
};

function destPage(slug, rows) {
  const d = L.DESTS[slug], x = TEXT[slug];
  const list = d.routes.map((r) => ({ r, t: rows.find((t) => t.slug === r.slug) })).filter((o) => o.t);
  if (list.length < d.routes.length) console.warn('dest', slug, 'липсват маршрути:', d.routes.length - list.length);
  const url = `${L.SITE}/marshruti/${slug}`;
  const description = x.description(list.length);
  const h1 = 'Маршрути до ' + d.to;
  const hubUrl = '/ekopateki/' + d.region, hubName = 'Екопътеки и маршрути ' + L.inRegion(d.region);
  const faq = x.faq((s) => (list.find((o) => o.t.slug === s) || {}).t);
  const photoOf = (t) => (Array.isArray(t.gallery) ? t.gallery : []).find((g) => g && g.url);
  const up = (t) => t.geometry?.elev?.up;
  const trailUrl = (t) => '/pateki/' + encodeURIComponent(t.slug);
  const firstPhoto = list.map((o) => photoOf(o.t)).find(Boolean)?.url;

  const updated = list.reduce((m, o) => (o.t.updated_at > m ? o.t.updated_at : m), '');
  const sources = [...new Set(list.flatMap((o) => String(o.t.sources || '').split(/\n+/).map((s) => s.trim())).filter(Boolean))].join('\n');

  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, description, inLanguage: 'bg', ...L.authorLd(slug, updated),
      about: { '@type': d.type, name: d.name, geo: { '@type': 'GeoCoordinates', latitude: d.at[1], longitude: d.at[0], elevation: d.elevation } },
      mainEntity: { '@type': 'ItemList', itemListElement: list.map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: L.SITE + trailUrl(o.t), name: L.trailH1(o.t) })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Начало', item: L.SITE + '/' },
      { '@type': 'ListItem', position: 2, name: hubName, item: L.SITE + hubUrl },
      { '@type': 'ListItem', position: 3, name: d.name, item: url }] }
  ];
  if (faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const head = `
<meta property="og:title" content="${esc(x.title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="bg_BG">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="Pohod.bg">
<meta property="og:image" content="${esc(firstPhoto || L.SITE + '/og-image.jpg?v=2')}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<link rel="stylesheet" href="/trail-ui.css">
<style>.cmp{width:100%;border-collapse:collapse;font-size:15px;margin-top:10px}.cmp th{text-align:left;font-size:13px;font-weight:500;color:var(--muted)}.cmp th,.cmp td{padding:12px 10px 12px 0;border-bottom:1px solid var(--line);vertical-align:top}.cmp td{white-space:nowrap}.cmp td:first-child,.cmp td:last-child{white-space:normal}.cmp td:first-child{font-weight:600}.cmp i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:8px}
.credits{font-size:14px;color:var(--muted);margin:10px 0}.dest-pt{font:600 13px/1.2 Inter,system-ui,sans-serif;background:#fff;color:var(--ink);padding:4px 8px;border-radius:8px;box-shadow:0 1px 4px rgba(0,0,0,.25);white-space:nowrap}.dest-pt.goal{background:var(--ink);color:#fff}
.hub-faq summary h3{display:inline;margin:0;font-size:inherit}.hub-faq{margin-top:34px}.hub-faq details{border-top:1px solid var(--line);padding:12px 0}.hub-faq details:last-child{border-bottom:1px solid var(--line)}.hub-faq summary{cursor:pointer;font-weight:600}.hub-faq details p{margin:8px 0 0;line-height:1.6;color:var(--muted)}
@media(max-width:600px){.cmp thead{display:none}.cmp tr{display:block;padding:12px 0;border-bottom:1px solid var(--line)}.cmp td{display:flex;gap:12px;border:0;padding:3px 0;white-space:normal}.cmp td:first-child{display:block}.cmp td[data-l]::before{content:attr(data-l);flex:0 0 92px;color:var(--muted)}}</style>`;

  const rowsHtml = list.map(({ r, t }) => `<tr><td><i style="background:${r.color}"></i><a href="${trailUrl(t)}">${esc(cap(r.from))}</a></td><td data-l="Дължина">${esc(fmtKm(t.km))}</td><td data-l="Време">${esc(time(t))}</td><td data-l="Изкачване">${Number.isFinite(up(t)) ? up(t) + ' м' : '—'}</td><td data-l="Старт">${esc(r.start)}</td></tr>`).join('');
  const cards = list.map(({ r, t }) => {
    const p = photoOf(t);
    return `<a class="card" href="${trailUrl(t)}">
<div class="ph">${p ? `<img src="${esc(p.url)}" alt="${esc((p.caption ? p.caption + ' – ' : '') + 'маршрут до ' + d.to + ' ' + r.from)}" loading="lazy" width="400" height="300">` : 'Снимка'}</div>
<div class="tx"><h2>${esc(L.trailH1(t))}</h2><p class="meta">${esc(fmtKm(t.km))} · ${esc(time(t))} · ${esc(t.level || '—')}${Number.isFinite(up(t)) ? ' · ↑ ' + up(t) + ' м' : ''}</p><p>${esc(r.text)}</p></div></a>`;
  }).join('');
  const credits = [...new Set(list.map((o) => String(photoOf(o.t)?.credit || '').trim()).filter(Boolean))];

  const data = list.map(({ r, t }) => ({ slug: t.slug, name: t.name, color: r.color, start: r.point, coords: (t.geometry?.coordinates || []).map((c) => [c[0], c[1]]), branches: t.geometry?.branches || [] }));
  const body = `<main>
<nav class="crumbs" aria-label="Навигация"><a href="/">Начало</a> › <a href="${hubUrl}">${esc(hubName)}</a> › ${esc(d.name)}</nav>
<h1>${esc(h1)}</h1>
<p class="lead">${esc(x.lead(list.length))}</p>
<div id="map" role="region" aria-label="Карта на маршрутите до ${esc(d.to)}"></div>
<h2>Сравнение на маршрутите</h2>
<table class="cmp"><thead><tr><th>Маршрут</th><th>Дължина</th><th>Време</th><th>Изкачване</th><th>Старт</th></tr></thead><tbody>${rowsHtml}</tbody></table>
<h2>Маршрутите</h2>
<div class="cards">${cards}</div>
${credits.length ? `<p class="credits">Снимки: ${esc(credits.join('; '))}</p>` : ''}
${faq.length ? `<section class="hub-faq"><h2>Въпроси и отговори</h2>${faq.map(([q, a]) => `<details open><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('')}</section>` : ''}
${L.sourcesBlock(sources)}
${L.byline(slug, updated)}
<p class="hub-more"><a href="${hubUrl}">Всички маршрути ${esc(L.inRegion(d.region))} →</a></p>
</main>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/maplibre-contour@0.1.0/dist/index.min.js"></script>
<script src="/trail-ui.js?v=s10"></script>
<script>
{
  const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  const GOAL = ${JSON.stringify({ at: d.at, name: d.name })};
  track('view_dest_page', { dest: ${JSON.stringify(slug)} });
  const all = D.filter((t) => t.coords.length > 1);
  if (all.length) {
    const map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
      bounds: EKO.bounds(all.flatMap(EKO.allCoords)), fitBoundsOptions: { padding: 50 }, cooperativeGestures: true, attributionControl: { compact: true } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const tag = (at, text, cls) => { const el = document.createElement('div'); el.className = 'dest-pt ' + cls; el.textContent = text; new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -6] }).setLngLat(at).addTo(map); };
    all.forEach((t) => tag(t.coords[0], t.start, ''));
    tag(GOAL.at, GOAL.name, 'goal');
    map.on('load', () => {
      EKO.addLayers(map);
      const views = all.map((t, i) => EKO.fromRow({ name: t.name, slug: t.slug, color: t.color, status: 'published', geometry: { coordinates: t.coords, parts: [], branches: t.branches } }, i + 1));
      EKO.setTrails(map, views);
      map.on('click', 'eko-hit', (e) => { const v = views.find((x) => x.n === EKO.trailN(e.features[0])); if (v) location.href = '/pateki/' + encodeURIComponent(v.slug); });
      map.on('mouseenter', 'eko-hit', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'eko-hit', () => { map.getCanvas().style.cursor = ''; });
    });
  } else document.getElementById('map').remove();
}
</script>`;
  return L.page({ title: x.title, description, canonical: url, head, body, region: d.region });
}

module.exports = async (req, res) => {
  const slug = String((req.query && req.query.slug) || '').toLowerCase();
  let out;
  try {
    if (!Object.prototype.hasOwnProperty.call(L.DESTS, slug)) out = L.errorPage(404);
    else {
      const rows = await L.sbGet('status=eq.published&select=*&slug=in.(' + L.DESTS[slug].routes.map((r) => r.slug).join(',') + ')');
      out = rows.length ? destPage(slug, rows) : L.errorPage(404);
    }
  } catch (err) {
    console.error(err);
    out = L.errorPage(503);
  }
  L.send(res, out);
};
