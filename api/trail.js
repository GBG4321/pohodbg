// Страница на отделна пътека: /pateki/<slug>  (vercel.json пренасочва тук)
const L = require('./_lib');
const { esc, fmtKm } = L;

// до ~40 равномерно взети точки от линията (за бързо сравнение на разстояния)
function sample(c) {
  c = Array.isArray(c) ? c : [];
  const step = Math.max(1, Math.floor(c.length / 40));
  return c.filter((_, i) => i % step === 0 || i === c.length - 1);
}
// най-малкото разстояние (в км) между две пътеки
function closest(a, b) {
  if (!a.length || !b.length) return Infinity;
  let best = Infinity;
  for (const p of a) for (const q of b) {
    const kx = Math.cos(((p[1] + q[1]) / 2) * Math.PI / 180) * 111.32, dx = (p[0] - q[0]) * kx, dy = (p[1] - q[1]) * 110.57;
    const d = dx * dx + dy * dy; if (d < best) best = d;
  }
  return Math.sqrt(best);
}
// фон на страницата: бледа снимка от района (photos/bg/, само без хора); район без снимка остава с бял фон
const BG = {
  'rusenski-lom': { img: 'rusenski-lom-2', credit: 'Nikolov2010, Public domain, via Wikimedia Commons' },
  'rila': { img: 'rila', credit: '' },
  'tsentralen-balkan': { img: 'tsentralen-balkan', credit: 'Vislupus, CC BY-SA 4.0, via Wikimedia Commons' }
};
const bgCss = (img) => `
html{background:#F5F7F1}
body{background:transparent;--veil:.82}
body::before,body::after{content:"";position:fixed;top:0;left:0;right:0;height:100vh;height:100lvh;pointer-events:none}
body::before{z-index:-2;background:url(/photos/bg/${img}.webp) center/cover;opacity:.28}
/* средната колона е по-светла, за да се чете текстът */
body::after{z-index:-1;background:linear-gradient(90deg,transparent,rgba(247,249,244,var(--veil)) max(0px,calc(50% - 470px)),rgba(247,249,244,var(--veil)) min(100%,calc(50% + 470px)),transparent)}
main,footer{--muted:#434B45}
.stat,.btn.second,.more a,.spot{background:#fff}
.stat,.btn.second{box-shadow:inset 0 0 0 1px var(--line)}
@media(max-width:600px){body{--veil:.66}body::before{opacity:.16}}
/* на компютър съдържанието е в бяло поле, а снимката остава само отстрани */
@media(min-width:960px){
  body::after{display:none}
  main{max-width:916px;margin:28px auto 0;padding:24px 48px 48px;background:#fff;border:1px solid var(--line);border-radius:24px}
  footer{border-top:0}
  .stat{background:#F5F6F2;box-shadow:none}
  .btn.second{background:var(--soft);box-shadow:none}
}
@media print{body::before,body::after{display:none}}`;
function trailPage(t, others) {
  const url = `${L.SITE}/pateki/${encodeURIComponent(t.slug)}`;
  const inReg = L.inRegion(L.regionId(t));
  const km = fmtKm(t.km);
  const title = L.trailTitle(t);
  const h1 = L.trailH1(t);
  // описанието за Google: име, дължина, време и изкачване (еднакъв шаблон за всички маршрути)
  const aboutText = String(t.about || '').replace(/\s+/g, ' ').trim();
  const up = Number(t.geometry?.elev?.up) || 0;
  const hasMarks = (Array.isArray(t.marking) ? t.marking : []).some((m) => m && m !== 'Без маркировка');
  const description = L.shorten(`${h1}: ${[km, L.hoursText(t), up ? up + ' м изкачване' : ''].filter(Boolean).join(', ')}. Карта${hasMarks ? ', маркировка' : ''}, прогноза за времето и GPX.`, 170);
  const lead = L.isEko(t) ? `Екопътека ${inReg}.` : (L.isPeakRoute(t) && L.peakOf(t) ? `Маршрут за изкачване на ${L.peakOf(t)} ${inReg}.` : `Маршрут ${inReg}.`);
  const coords = (t.geometry?.coordinates || []).map((c) => [c[0], c[1]]);
  const spots = Array.isArray(t.sights) ? t.sights : (Array.isArray(t.spots) ? t.spots : []);
  const start = coords[0];
  const hubUrl = '/ekopateki/' + L.regionId(t);
  const hubName = 'Екопътеки и маршрути ' + inReg;
  const alt = (s) => `${s.name} – ${h1}`;

  const photoLd = (Array.isArray(t.gallery) ? t.gallery : []).find((g) => g && g.url && !g.thumb_only)?.url;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: h1, description, url, inLanguage: 'bg', ...L.authorLd(t.slug, t.updated_at) },
    {
      '@context': 'https://schema.org', '@type': 'TouristTrip', name: h1, description: aboutText || description, url,
      ...(photoLd ? { image: photoLd } : {}),
      inLanguage: 'bg', touristType: 'Пешеходен туризъм',
      ...(spots.length ? { itinerary: { '@type': 'ItemList', itemListElement: spots.map((s, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'TouristAttraction', name: s.name, ...(s.text ? { description: s.text } : {}),
          ...(s.photo_url ? { image: s.photo_url } : {}),
          geo: { '@type': 'GeoCoordinates', latitude: s.at[1], longitude: s.at[0] } }
      })) } } : {})
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Начало', item: L.SITE + '/' },
        { '@type': 'ListItem', position: 2, name: hubName, item: L.SITE + hubUrl },
        { '@type': 'ListItem', position: 3, name: h1, item: url }
      ]
    }
  ];
  // снимките с thumb_only са само за миниатюрата в списъците – не се показват в галерията
  const allPhotos = (Array.isArray(t.gallery) ? t.gallery : []).filter((g) => g && g.url);
  const gallery = allPhotos.filter((g) => !g.thumb_only);
  const firstPhoto = gallery[0]?.url || spots.find((s) => s.photo_url)?.photo_url || allPhotos[0]?.url;
  const head = `
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="article">
<meta property="og:locale" content="bg_BG">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="Pohod.bg">
<meta property="og:image" content="${esc(firstPhoto || L.SITE + '/og-image.jpg?v=2')}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<link rel="stylesheet" href="/trail-ui.css?v=s5">`;
  const bg = BG[L.regionId(t)];

  // кредит за снимка (линк → само домейна, rel=nofollow)
  const credit = (c) => {
    c = String(c || '').trim(); if (!c) return '';
    let url = null, label = c;
    if (/^https?:\/\//i.test(c) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(c)) {
      url = /^https?:/i.test(c) ? c : 'https://' + c;
      try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { url = null; }
    }
    return `<small class="eko-credit">Кредит: ${url ? `<a href="${esc(url)}" target="_blank" rel="nofollow noopener">${esc(label)}</a>` : esc(label)}</small>`;
  };
  // ред, който започва с „## “, е собствено подзаглавие в текста (напр. „## Кога може да се влезе“)
  const sec = (h, txt) => txt ? `<h2>${h}</h2>` + String(txt).trim().split(/^## +(.+)$/m).map((x, i) => (i % 2 ? `<h2>${esc(x.trim())}</h2>` : x.trim() ? `<p>${esc(x.trim())}</p>` : '')).join('') : '';
  const spotsHtml = spots.length ? `<h2>Забележителности по пътя</h2><div class="spots">${spots.map((s, i) => `
<article class="spot"><div class="ph">${s.photo_url ? `<img src="${esc(s.photo_url)}" alt="${esc(alt(s))}" loading="lazy" width="400" height="300">` : 'Снимка'}</div>
<div class="tx"><h3><span class="n">${i + 1}</span>${esc(s.name)}</h3>${s.text ? `<p>${esc(s.text)}</p>` : ''}${s.photo_url ? credit(s.credit) : ''}</div></article>`).join('')}</div>` : '';
  const othersHtml = others.length ? `<h2>Още пътеки ${esc(inReg)}</h2><ul class="more">${others.map((o) =>
    `<li><a href="/pateki/${encodeURIComponent(o.slug)}">${esc(L.trailH1(o))}<span>${esc(fmtKm(o.km))} · ${esc(o.hours || '—')}${L.elevTxt(o) ? ' · ' + esc(L.elevTxt(o).split(' · ')[0]) : ''}</span></a></li>`).join('')}</ul>` : '';

  const data = { gallery, id: t.id, name: t.name, slug: t.slug, color: t.color, coords, parts: t.geometry?.parts || [], branches: t.geometry?.branches || [], spots: Array.isArray(t.spots) ? t.spots : [], reversible: !!t.reversible, lms: t.lms || [], pois: t.pois || [],
    passability: t.passability || null, passability_by: t.passability_by || null, passability_at: t.passability_at || null,
    passability_comment: t.passability_comment || null, passability_photo: t.passability_photo || null,
    marking_season: Array.isArray(t.marking_season) ? t.marking_season : [] };
  const MARK = { 'Червена': '#C62828', 'Синя': '#1E5FB4', 'Зелена': '#2E7D32', 'Жълта': '#F2B705', 'Без маркировка': null };
  const marks = (Array.isArray(t.marking) ? t.marking : []).filter((m) => m in MARK);
  const SEASON_ICON = { 'Лятна': '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#E0A100" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>', 'Зимна': '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#3A8DD8" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5"/></svg>' };
  const seasons = (marks.some((m) => MARK[m]) && Array.isArray(t.marking_season) ? t.marking_season : []).filter((m) => m === 'Лятна' || m === 'Зимна');
  const markingBlock = marks.length || t.marking_note || seasons.length ? `<div class="eko-marking"><h2>Маркировка</h2>${
    seasons.length ? `<div class="eko-season">${seasons.map((x) => `<span>${SEASON_ICON[x]}${esc(x)} маркировка</span>`).join('')}</div>` : ''}<div class="eko-mark-row">${marks.map((m) =>
    `<span class="eko-mark-item"><span class="eko-mark${MARK[m] ? '' : ' none'}" aria-hidden="true">${MARK[m] ? `<i style="background:${MARK[m]}"></i>` : ''}</span>${esc(m)}</span>`).join('')}</div>${
    t.marking_note ? `<p class="eko-mark-note">${esc(t.marking_note)}</p>` : ''}</div>` : '';
  // блокът се рисува в браузъра от trail-ui.js; тук е текстов вариант за Google
  const passBlock = `<h2>Проходимост</h2><p>${esc(t.passability || 'Няма информация')}${t.passability_at ? ' · последна промяна ' + esc(new Date(t.passability_at).toLocaleDateString('bg-BG')) : ''}</p>${t.passability_comment ? `<p>„${esc(t.passability_comment)}“</p>` : ''}`;
  const body = `<main>
<nav class="crumbs" aria-label="Навигация"><a href="/">Начало</a> › <a href="${esc(hubUrl)}">${esc(hubName)}</a> › ${esc(h1)}</nav>
<h1>${esc(h1)}</h1>
<p class="lead">${esc(lead)}</p>
<div class="stats${L.elevTxt(t) ? ' four' : ''}">
  <div class="stat"><span>Дължина</span><b>${esc(km)}</b></div>
  <div class="stat"><span>Време</span><b>${esc(t.hours || '—')}</b></div>
  <div class="stat level"><span>Трудност</span><b>${esc(t.level || '—')}</b></div>${L.elevTxt(t) ? `
  <div class="stat"><span>Денивелация</span><b>${esc(L.elevTxt(t).replace(' · ', '  '))}</b></div>` : ''}
</div>
<div id="map" role="region" aria-label="Карта на ${esc(h1)}"></div>
<div class="actions">
  ${start ? `<a class="btn primary" id="nav" href="https://www.google.com/maps/dir/?api=1&amp;destination=${start[1]},${start[0]}" target="_blank" rel="noopener">Навигация до старта</a>` : ''}
  <a class="btn second" href="/#${encodeURIComponent(t.slug)}">Отвори на голямата карта</a>
  <button class="btn second" type="button" id="gpx">Свали GPX</button>
  <button class="btn second" type="button" id="share">Сподели</button>
</div>
<div id="pass">${passBlock}</div>
<div id="wx"></div>
${markingBlock}
${sec('За маршрута', t.about)}
${sec('Терен', t.terrain)}
${sec('Какво ще видите', t.see)}
${gallery.length ? `<div id="gallery" class="eko-gallery"><h2>Снимки</h2><div class="eko-gal-grid">${gallery.map((g, i) =>
  `<button type="button" class="eko-gal-item" data-gi="${i}" aria-label="Отвори снимка ${i + 1}"><img src="${esc(g.url)}" alt="${esc(g.caption ? alt({ name: g.caption }) : h1 + ', снимка ' + (i + 1))}" loading="lazy" width="300" height="300"></button>`).join('')}</div></div>` : ''}
${spotsHtml}
${othersHtml}
${L.sourcesBlock(t.sources)}
${L.byline(t.slug)}
${bg && bg.credit ? `<p class="byline">Снимка на фона: ${esc(bg.credit)}</p>` : ''}
${L.destLinks({ slug: t.slug })}
<p class="hub-more"><a href="${esc(hubUrl)}">${L.regionId(t) === 'rusenski-lom' ? 'Всички екопътеки край Русе (Русенски Лом) →' : 'Всички маршрути ' + esc(inReg) + ' →'}</a></p>
</main>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js"></script>
<script src="https://unpkg.com/maplibre-contour@0.1.0/dist/index.min.js"></script>
<script src="/trail-ui.js?v=s10"></script>
<script>
{
  const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  track('view_trail_page', { trail_name: D.name, trail_slug: D.slug });
  if (D.gallery.length) EKO.bindGallery(document, { gallery: D.gallery }, (i) => track('view_gallery', { trail_slug: D.slug, photo: i + 1 }));
  {
    const tv = EKO.fromRow({ id: D.id, name: D.name, slug: D.slug, geometry: { coordinates: D.coords }, passability: D.passability, passability_by: D.passability_by, passability_at: D.passability_at, passability_comment: D.passability_comment, passability_photo: D.passability_photo }, 1);
    const box = document.getElementById('pass');
    box.innerHTML = EKO.passHtml(tv).replace('<h3>Проходимост</h3>', '<h2>Проходимост</h2>');
    EKO.bindPass(box, tv, supabase.createClient(${JSON.stringify(L.SUPABASE_URL)}, ${JSON.stringify(L.SUPABASE_KEY)}),
      (status) => track('report_passability', { trail_slug: D.slug, status: status }));
  }
  if (EKO.loadForecast) {   // прогноза за времето – за всички пътеки
    const wx = document.getElementById('wx'); wx.innerHTML = EKO.forecastHtml().replace('<h3>', '<h2>').replace('</h3>', '</h2>');
    EKO.loadForecast(wx, { coords: D.coords });
  }
  document.getElementById('share')?.addEventListener('click', async () => {
    if (!EKO.share) return;
    const how = await EKO.share({ title: D.name + ' · Pohod.bg', url: location.origin + location.pathname });
    track('share_trail', { trail_slug: D.slug, method: how, page: 'trail' });
  });
  document.getElementById('nav')?.addEventListener('click', (e) => {
    const go = (from) => track('start_navigation', { trail_name: D.name, trail_slug: D.slug, from: from });
    // „Обърнат старт“: първо питаме от коя точка да започне
    if (EKO.chooseStart({ name: D.name, coords: D.coords, pois: D.pois, reversible: D.reversible }, go)) e.preventDefault(); else go('start');
  });
  document.getElementById('gpx').addEventListener('click', () => {
    const gpx = EKO.gpxOf(EKO.fromRow({ name: D.name, geometry: { coordinates: D.coords, branches: D.branches } }, 1));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' }));
    a.download = D.slug + '.gpx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    track('gpx_download', { trail_name: D.name, trail_slug: D.slug });
  });
  if (D.coords.length > 1) {
    const map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
      bounds: EKO.bounds(D.branches.reduce((a, b) => a.concat(b.coords), D.coords)), fitBoundsOptions: { padding: 50 }, cooperativeGestures: true, attributionControl: { compact: true } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      EKO.addLayers(map);
      const t = EKO.fromRow({ name: D.name, slug: D.slug, color: D.color, status: 'published', geometry: { coordinates: D.coords, parts: D.parts, branches: D.branches }, spots: D.spots, pois: D.pois }, 1);
      EKO.setTrails(map, [t]);
      EKO.showMarkers(map, t, (p) => track('view_spot', { trail_slug: D.slug, spot_name: p.name }));
      if (D.lms && D.lms.length) EKO.landmarkMarkers(map, D.lms.map(EKO.lmFromRow));
    });
  }
}
</script>`;
  return L.page({ title, description, canonical: url, head, body, css: bg ? bgCss(bg.img) : '', region: L.regionId(t) });
}

function soonPage(t, slug) {
  const name = t.name || 'Пътеката';
  return L.page({
    title: name + ' – скоро в Pohod.bg',
    description: 'Маршрутът „' + name + '“ е в разработка и скоро ще бъде наличен в Pohod.bg. Разгледай наличните пътеки на картата.',
    canonical: null,
    body: `<main class="soon"><p class="eyebrow">В разработка</p><h1>${L.esc(name)}</h1>
<p>Тази пътека в момента е в разработка и скоро ще бъде налична в Pohod.bg.</p>
<p>Междувременно разгледай пътеките, които вече са на картата.</p>
<p><a class="btn primary" href="/">Към картата на пътеките</a></p></main>`
  });
}

module.exports = async (req, res) => {
  const slug = String((req.query && req.query.slug) || '').toLowerCase();
  let out;
  try {
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) out = L.errorPage(404);
    else {
      const [rows, all, lms] = await Promise.all([
        L.sbGet('slug=eq.' + encodeURIComponent(slug) + '&status=eq.published&select=*&limit=1'),
        L.sbGet('status=eq.published&select=*&order=name'),
        L.sbLandmarks()
      ]);
      if (rows.length) L.withSights(rows[0], lms);
      if (!rows.length) {
        // Чернова: показваме „в разработка“ вместо 404 (името идва от публичната функция trail_stub).
        const stub = await L.trailStub(slug);
        out = stub ? soonPage(stub, slug) : L.errorPage(404);
      } else {
        const t = rows[0], reg = L.regionId(t);
        // "още пътеки": до 5 от същия регион, най-близките до тази пътека
        const here = sample(t.geometry?.coordinates);
        const others = all.filter((o) => o.slug !== slug && L.regionId(o) === reg)
          .map((o) => ({ o, d: closest(here, sample(o.geometry?.coordinates)) }))
          .sort((a, b) => a.d - b.d).slice(0, 5).map((x) => x.o);
        out = trailPage(t, others.map((o) => ({ slug: o.slug, name: o.name, km: o.km, hours: o.hours, geometry: { elev: o.geometry?.elev } })));
      }
    }
  } catch (err) {
    console.error(err);
    out = L.errorPage(503);
  }
  L.send(res, out);
};
