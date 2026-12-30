// Страница "Екопътеки и маршрути в <регион>": /ekopateki/<регион>  (напр. /ekopateki/rusenski-lom)
const L = require('./_lib');
const { esc, fmtKm } = L;

// SEO съдържание за региони, за които има написан текст (ключови думи, описание на парка, въпроси и отговори)
const tLink = (trails, slug, label) => { const t = trails.find((x) => x.slug === slug); return t ? `<a href="/pateki/${encodeURIComponent(t.slug)}">${esc(label || L.trailH1(t))}</a>` : esc(label || ''); };
const kmNum = (t) => Number(t.km) || 0;
const REGION_SEO = {
  'rusenski-lom': {
    title: (n) => `Екопътеки край Русе – Русенски Лом: карта, маршрути и снимки | Pohod.bg`,
    description: (n) => `${n} екопътеки край Русе в ПП „Русенски Лом“ – Иваново, Червен, Кошов, Нисово, Ивановски скални църкви. Карта, снимки, дължина и трудност.`,
    h1: 'Екопътеки и маршрути в Русенски Лом край Русе',
    lead: (n) => `${n} екопътеки и маршрута в Природен парк „Русенски Лом“, на 20–30 км южно от Русе – с карта, снимки, дължина, време, трудност и навигация до старта.`,
    place: { name: 'Природен парк „Русенски Лом“', lat: 43.6958, lng: 26.0286, about: 'Природен парк край Русе с каньоните на Русенски, Бели, Черни и Малки Лом, скални манастири и Ивановските скални църкви (ЮНЕСКО).' },
    about: (tr) => `<section class="hub-about"><h2>Русенски Лом – екопътеки край Русе</h2>
<p>Природен парк „Русенски Лом“ е обявен през 1970 г., за да опази каньона на Русенски Лом – последния голям десен приток на Дунав. Започва на около 15–20 км южно от Русе и обхваща долините на Русенски, Бели, Черни и Малки Лом, с отвесни варовикови скали, крайречни гори и десетки скални манастири от Второто българско царство.</p>
<p>Най-известни са ${tLink(tr, 'bozhichen-ivanovski-skalni-tsarkvi', 'Ивановските скални църкви')} – обект на ЮНЕСКО край село Иваново, и средновековният град Червен, до който води пътеката ${tLink(tr, 'koshov-cherven', 'Кошов – Червен')}. Край Нисово се стига до двата Нисовски скални манастира по ${tLink(tr, 'nisovo-golyam-nisovski-skalen-manastir', 'екопътеката от Нисово')}, а от Кошов тръгват пътеки към скалния манастир Грамовец и Смесите – мястото, където Бели и Черни Лом дават началото на Русенски Лом.</p>
<p>Повечето пътеки са леки и почти равни, покрай реката, затова са подходящи и за деца. Изкачванията са кратки – до скалните манастири или до панорамните места над каньона. Добре е да си с удобни затворени обувки, а след дъжд по пътеките може да е кално.</p>
</section>`,
    faq: (tr) => {
      const easy = tr.filter((t) => /лесн/i.test(t.level || ''));
      const longest = [...tr].sort((a, b) => kmNum(b) - kmNum(a))[0];
      // най-лесна: лека пътека от поне 2 км (късите връзки между пътеки не са разходка сами по себе си) с най-малко изкачване
      const gain = (t) => (t.geometry && t.geometry.elev && Number(t.geometry.elev.up)) || 0;
      const e = easy.filter((t) => kmNum(t) >= 2).sort((a, b) => gain(a) - gain(b) || kmNum(a) - kmNum(b))[0];
      return [
        ['Кои са екопътеките край Русе?', `В Природен парк „Русенски Лом“ край Русе има ${tr.length} маршрута на Pohod.bg: ${tr.map((t) => t.name).join(', ')}.`],
        ['Колко е далеч Русенски Лом от Русе?', 'Паркът започва на около 15–20 км южно от Русе. Ивановските скални църкви са на около 20 км от града, а крепостта Червен – на около 30 км.'],
        e ? ['Коя е най-лесната екопътека край Русе?', `Добър избор за начало е „${e.name}“ – ${fmtKm(e.km)}, ${e.hours || 'около час'}, лесна. Общо ${easy.length} от маршрутите са с лесна трудност.`] : null,
        longest ? ['Коя е най-дългата пътека в Русенски Лом?', `„${longest.name}“ – ${fmtKm(longest.km)}, ${longest.hours || ''}.`.replace(/, \.$/, '.')] : null,
        ['Подходящи ли са пътеките в Русенски Лом за деца?', `Да – повечето са леки и почти равни, покрай реката. ${easy.length} от ${tr.length} маршрута са с лесна трудност.`]
      ].filter(Boolean);
    }
  }
};

function hubPage(city, regionId, trails) {
  const url = `${L.SITE}/ekopateki/${regionId}`;
  const n = trails.length, inCity = L.inRegion(regionId);
  const seo = REGION_SEO[regionId] || null;
  const title = seo ? seo.title(n) : `Екопътеки и маршрути ${inCity} – карта и снимки | Pohod.bg`;
  const description = L.shorten(seo ? seo.description(n) : `Екопътеки и маршрути ${inCity}: ${n === 1 ? '1 маршрут' : n + ' маршрута'} с дължина, време, трудност, карта, снимки и навигация до старта. Безплатно, без регистрация.`, 160);
  const h1 = seo ? seo.h1 : `Екопътеки и маршрути ${inCity}`;
  const faq = seo ? seo.faq(trails) : [];
  // миниатюра на пътеката: първата ѝ снимка (вкл. „само за миниатюра“), иначе снимка на забележителност по нея
  const thumbOf = (t) => {
    const g = (Array.isArray(t.gallery) ? t.gallery : []).find((x) => x && x.url);
    // от Wikimedia – по-малкият вариант (500 px) стига за миниатюрата
    if (g) return { photo_url: String(g.url).replace(/(upload\.wikimedia\.org\/.+\/)\d+px-/, '$1500px-'), name: g.caption || '' };
    return (t.sights || t.spots || []).find((s) => s.photo_url) || null;
  };
  const firstPhoto = trails.map(thumbOf).find(Boolean)?.photo_url;

  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, description, inLanguage: 'bg', ...L.authorLd(regionId, trails.reduce((m, t) => (t.updated_at > m ? t.updated_at : m), '')),
      mainEntity: { '@type': 'ItemList', itemListElement: trails.map((t, i) => ({
        '@type': 'ListItem', position: i + 1, url: `${L.SITE}/pateki/${encodeURIComponent(t.slug)}`, name: L.trailH1(t) })) }
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Начало', item: L.SITE + '/' },
        { '@type': 'ListItem', position: 2, name: `Екопътеки и маршрути ${inCity}`, item: url }
      ]
    }
  ];
  if (seo && seo.place) ld.push({ '@context': 'https://schema.org', '@type': ['TouristDestination', 'Park'], name: seo.place.name, description: seo.place.about,
    geo: { '@type': 'GeoCoordinates', latitude: seo.place.lat, longitude: seo.place.lng }, url, containedInPlace: { '@type': 'Country', name: 'България' } });
  if (faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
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
<style>.hub-about,.hub-faq{margin-top:34px}.hub-about p{line-height:1.65}.hub-faq details{border-top:1px solid var(--line);padding:12px 0}.hub-faq details:last-child{border-bottom:1px solid var(--line)}.hub-faq summary{cursor:pointer;font-weight:600}.hub-faq details p{margin:8px 0 0;line-height:1.6;color:var(--muted)}</style>`;

  const cards = trails.map((t) => {
    const photo = thumbOf(t);
    const h = L.trailH1(t);
    return `<a class="card" href="/pateki/${encodeURIComponent(t.slug)}">
<div class="ph">${photo ? `<img src="${esc(photo.photo_url)}" alt="${esc((photo.name ? photo.name + ' – ' : '') + h + ', ' + city)}" loading="lazy" width="400" height="300">` : 'Снимка'}</div>
<div class="tx"><h2>${esc(h)}</h2><p class="meta">${esc(fmtKm(t.km))} · ${esc(t.hours || '—')} · ${esc(t.level || '—')}${L.elevTxt(t) ? ' · ' + esc(L.elevTxt(t).split(' · ')[0]) : ''}</p>${t.about ? `<p>${esc(L.shorten(t.about, 180))}</p>` : ''}</div></a>`;
  }).join('');

  const data = trails.map((t) => ({ slug: t.slug, name: t.name, color: t.color, coords: (t.geometry?.coordinates || []).map((c) => [c[0], c[1]]), parts: t.geometry?.parts || [], branches: t.geometry?.branches || [] }));
  const body = `<main>
<nav class="crumbs" aria-label="Навигация"><a href="/">Начало</a> › Екопътеки и маршрути ${esc(inCity)}</nav>
<h1>${esc(h1)}</h1>
<p class="lead">${seo ? esc(seo.lead(n)) : `${n === 1 ? 'Маршрут' : 'Маршрути'} за поход в природата ${esc(inCity)}: дължина, време, трудност, забележителности и навигация до старта. Избери пътека, за да видиш картата и снимките.`}</p>
<div id="map" role="region" aria-label="Карта на пътеките ${esc(inCity)}"></div>
<div class="cards">${cards}</div>
${L.destLinks({ region: regionId })}
${seo ? seo.about(trails) : ''}
${faq.length ? `<section class="hub-faq"><h2>Въпроси и отговори</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>` : ''}
${L.byline(regionId)}
</main>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/maplibre-contour@0.1.0/dist/index.min.js"></script>
<script src="/trail-ui.js?v=s10"></script>
<script>
{
  const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  track('view_hub_page', { region: ${JSON.stringify(regionId)} });
  const all = D.filter((t) => t.coords.length > 1);
  if (all.length) {
    const map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
      bounds: EKO.bounds(all.flatMap(EKO.allCoords)), fitBoundsOptions: { padding: 50 }, cooperativeGestures: true, attributionControl: { compact: true } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      EKO.addLayers(map);
      const views = all.map((t, i) => EKO.fromRow({ name: t.name, slug: t.slug, color: t.color, status: 'published', geometry: { coordinates: t.coords, parts: t.parts, branches: t.branches } }, i + 1));
      EKO.setTrails(map, views);
      map.on('click', 'eko-hit', (e) => { const v = views.find((x) => x.n === EKO.trailN(e.features[0])); if (v) location.href = '/pateki/' + encodeURIComponent(v.slug); });
      map.on('mouseenter', 'eko-hit', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'eko-hit', () => { map.getCanvas().style.cursor = ''; });
    });
  } else document.getElementById('map').remove();
}
</script>`;
  return L.page({ title, description, canonical: url, head, body, region: regionId });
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
