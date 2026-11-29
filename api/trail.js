// Страница на отделна пътека: /pateki/<slug>  (vercel.json пренасочва тук)
// Сглобява се на сървъра, за да вижда Google заглавие, описание и текст.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://lnavbcmjksyudwgqlzkf.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'sb_publishable_NdSkTBZK16RVpysPyqHssw__mPLVfHc';
const SITE = 'https://pohod.bg';
const GA4_ID = 'G-WRZJX985ZL';
const POSTHOG_KEY = 'phc_zXRqwTL2kKTMQoCtqw3pgTsX4JcAKk5AT3Vm7TZrc3fC';
const REGIONS = { 'rusenski-lom': 'Природен парк „Русенски Лом“' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtKm = (km) => km == null ? '—' : String(Math.round(Number(km) * 10) / 10).replace('.', ',') + ' км';

function shorten(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:–-]+$/, '') + '…';
}

async function sbGet(query) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/trails?' + query, { headers: { apikey: SUPABASE_KEY, Accept: 'application/json' } });
  if (!r.ok) throw new Error('supabase ' + r.status);
  return r.json();
}

const posthogSnippet = `<script>
!function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="Hh Wh Vh Gh Zh Xh init Ad Rd $d Td Ld Oc Ed Dd kd Hd Ud Wd Vd Gd Jd capture getExtension Pd Rr Md Id calculateEventProperties Zd Kd register register_once register_for_session unregister unregister_for_session iv xd Xd getFeatureFlag getFeatureFlagPayload getFeatureFlagResult getAllFeatureFlags isFeatureEnabled reloadFeatureFlags updateFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSurveysLoaded onSessionId getSurveys getActiveMatchingSurveys onActiveMatchingSurveysChanged renderSurvey displaySurvey cancelPendingSurvey canRenderSurvey canRenderSurveyAsync nv identify setPersonProperties unsetPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset sv shutdown setIdentity clearIdentity get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException addExceptionStep captureLog startExceptionAutocapture stopExceptionAutocapture loadToolbar get_property getSessionProperty tv qd createPersonProfile setInternalOrTestUser ev rd nd opt_in_capturing opt_out_capturing sd has_opted_in_capturing has_opted_out_capturing get_explicit_consent_status is_capturing clear_opt_in_out_capturing Nd debug Fc Ds getPageViewId captureTraceFeedback captureTraceMetric bd".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init('${POSTHOG_KEY}', { api_host: 'https://eu.i.posthog.com', defaults: '2026-05-30', person_profiles: 'identified_only' });
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4_ID}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA4_ID}');
window.track = function (name, params) {
  gtag('event', name, params || {});
  if (window.posthog && posthog.capture) posthog.capture(name, params || {});
};
</script>`;

const FAVICON = `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%232F6B4F%27/%3E%3Cpath d=%27M6 24 L13.5 11 L18 18 L21 14 L26 24 Z%27 fill=%27none%27 stroke=%27white%27 stroke-width=%272.4%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E">`;
const LOGO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2F6B4F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20 L10 8 L14 14 L17 10 L21 20 Z"/><path d="M3 20 H21"/></svg>';

const CSS = `
:root{--accent:#2F6B4F;--ink:#1C211E;--muted:#5B635D;--soft:#F2F4EF;--line:#E6E9E2}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font:17px/1.65 Inter,system-ui,sans-serif;color:var(--ink);background:#fff;overflow-x:hidden}
a{color:var(--accent)}
.top{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
.top .in{max-width:860px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;gap:8px}
.brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px;color:var(--ink);text-decoration:none}
.top .map-link{margin-left:auto;font-size:14px;font-weight:600;text-decoration:none;padding:10px 14px;border-radius:999px;background:var(--soft);color:var(--ink)}
main{max-width:860px;margin:0 auto;padding:20px 20px 64px}
.crumbs{font-size:13px;color:var(--muted);margin:4px 0 14px}
.crumbs a{color:var(--muted);text-decoration:none}
.crumbs a:hover{text-decoration:underline}
.kicker{font-size:14px;font-weight:600;color:var(--accent);margin:0}
h1{margin:4px 0 18px;font-size:clamp(28px,5vw,40px);line-height:1.12;letter-spacing:-.02em;text-wrap:balance}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 20px}
.stat{padding:12px 14px;border-radius:14px;background:#F5F6F2}
.stat span{display:block;font-size:13px;color:var(--muted)}
.stat b{font-size:20px;white-space:nowrap}
.stat.level b{color:#9A5B00}
#map{position:relative;height:420px;border-radius:18px;overflow:hidden;background:#E9ECE4;margin-bottom:12px}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 32px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 18px;border-radius:14px;font-size:15px;font-weight:600;text-decoration:none;border:0;cursor:pointer;font-family:inherit}
.btn.primary{background:var(--accent);color:#fff}
.btn.second{background:var(--soft);color:var(--ink)}
h2{font-size:22px;line-height:1.25;margin:32px 0 8px;letter-spacing:-.01em}
h3{font-size:17px;margin:0 0 4px}
p{margin:0 0 12px;max-width:68ch;white-space:pre-line}
.spots{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px;margin-top:12px}
.spot{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff}
.spot .ph{aspect-ratio:4/3;background:#DDE2D8;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:13px}
.spot .ph img{width:100%;height:100%;object-fit:cover;display:block}
.spot .tx{padding:12px 14px 14px}
.spot .tx p{font-size:15px;color:var(--muted);margin:0}
.spot .n{display:inline-flex;width:22px;height:22px;border-radius:999px;background:#D9822B;color:#fff;font-size:12px;font-weight:700;align-items:center;justify-content:center;margin-right:6px;vertical-align:2px}
.more{list-style:none;padding:0;margin:12px 0 0;display:grid;gap:8px}
.more a{display:flex;justify-content:space-between;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink);font-weight:600}
.more a span{font-weight:400;color:var(--muted);font-size:14px;white-space:nowrap}
footer{max-width:860px;margin:0 auto;padding:24px 20px 40px;color:var(--muted);font-size:13px;border-top:1px solid var(--line)}
@media(max-width:600px){
  body{font-size:16px}
  #map{height:320px;border-radius:14px}
  .stat b{font-size:17px}
  .actions .btn{flex:1 1 100%}
}`;

function page({ title, description, canonical, head = '', body, status = 200 }) {
  return { status, html: `<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : '<meta name="robots" content="noindex">'}
${FAVICON}
${head}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
${posthogSnippet}
<style>${CSS}</style>
</head>
<body>
<header class="top"><div class="in"><a class="brand" href="/">${LOGO}Pohod.bg</a><a class="map-link" href="/">Карта на пътеките</a></div></header>
${body}
<footer>Pohod.bg · Поход за всеки</footer>
</body>
</html>` };
}

function notFound() {
  return page({
    title: 'Пътеката не е намерена | Pohod.bg',
    description: 'Тази пътека не съществува или още не е публикувана.',
    canonical: null, status: 404,
    body: `<main><h1>Пътеката не е намерена</h1><p>Може да е преместена или още да не е публикувана.</p><p><a class="btn primary" href="/">Към картата на пътеките</a></p></main>`
  });
}

function trailPage(t, others) {
  const url = `${SITE}/pateki/${encodeURIComponent(t.slug)}`;
  const region = REGIONS[t.region] || '';
  const km = fmtKm(t.km);
  const title = `${t.name} – еко пътека | Pohod.bg`;
  const description = shorten(t.about || `${t.name}: ${km}, ${t.hours || ''}, трудност ${t.level || ''}. Карта, забележителности и навигация до старта.`, 155);
  const coords = (t.geometry?.coordinates || []).map((c) => [c[0], c[1]]);
  const spots = Array.isArray(t.spots) ? t.spots : [];
  const start = coords[0];

  const ld = [
    {
      '@context': 'https://schema.org', '@type': 'TouristTrip', name: t.name, description, url,
      inLanguage: 'bg', touristType: 'Пешеходен туризъм',
      ...(spots.length ? { itinerary: { '@type': 'ItemList', itemListElement: spots.map((s, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'TouristAttraction', name: s.name, description: s.text || undefined,
          ...(s.photo_url ? { image: s.photo_url } : {}),
          geo: { '@type': 'GeoCoordinates', latitude: s.at[1], longitude: s.at[0] } }
      })) } } : {})
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Начало', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Пътеки', item: SITE + '/' },
        { '@type': 'ListItem', position: 3, name: t.name, item: url }
      ]
    }
  ];
  const firstPhoto = spots.find((s) => s.photo_url)?.photo_url;
  const head = `
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="article">
<meta property="og:locale" content="bg_BG">
<meta property="og:url" content="${esc(url)}">
<meta property="og:site_name" content="Pohod.bg">
${firstPhoto ? `<meta property="og:image" content="${esc(firstPhoto)}">` : ''}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<link rel="stylesheet" href="/trail-ui.css">`;

  const sec = (h, txt) => txt ? `<h2>${h}</h2><p>${esc(txt)}</p>` : '';
  const spotsHtml = spots.length ? `<h2>Забележителности по пътя</h2><div class="spots">${spots.map((s, i) => `
<article class="spot"><div class="ph">${s.photo_url ? `<img src="${esc(s.photo_url)}" alt="${esc(s.name)}" loading="lazy" width="400" height="300">` : 'Снимка'}</div>
<div class="tx"><h3><span class="n">${i + 1}</span>${esc(s.name)}</h3>${s.text ? `<p>${esc(s.text)}</p>` : ''}</div></article>`).join('')}</div>` : '';
  const othersHtml = others.length ? `<h2>Още пътеки</h2><ul class="more">${others.map((o) =>
    `<li><a href="/pateki/${encodeURIComponent(o.slug)}">${esc(o.name)}<span>${esc(fmtKm(o.km))} · ${esc(o.hours || '—')}</span></a></li>`).join('')}</ul>` : '';

  const data = { name: t.name, slug: t.slug, color: t.color, coords, spots, pois: t.pois || [] };
  const body = `<main>
<nav class="crumbs" aria-label="Навигация"><a href="/">Начало</a> › <a href="/">Пътеки</a> › ${esc(t.name)}</nav>
${region ? `<p class="kicker">${esc(region)}</p>` : ''}
<h1>${esc(t.name)}</h1>
<div class="stats">
  <div class="stat"><span>Дължина</span><b>${esc(km)}</b></div>
  <div class="stat"><span>Време</span><b>${esc(t.hours || '—')}</b></div>
  <div class="stat level"><span>Трудност</span><b>${esc(t.level || '—')}</b></div>
</div>
<div id="map" role="region" aria-label="Карта на пътеката ${esc(t.name)}"></div>
<div class="actions">
  ${start ? `<a class="btn primary" id="nav" href="https://www.google.com/maps/dir/?api=1&amp;destination=${start[1]},${start[0]}" target="_blank" rel="noopener">Навигация до старта</a>` : ''}
  <a class="btn second" href="/#${encodeURIComponent(t.slug)}">Отвори на голямата карта</a>
  <button class="btn second" type="button" id="gpx">Свали GPX</button>
</div>
${sec('За маршрута', t.about)}
${sec('Терен', t.terrain)}
${sec('Какво ще видиш', t.see)}
${spotsHtml}
${othersHtml}
</main>
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script src="/trail-ui.js"></script>
<script>
{
  const D = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  track('view_trail_page', { trail_name: D.name, trail_slug: D.slug });
  document.getElementById('nav')?.addEventListener('click', () => track('start_navigation', { trail_name: D.name, trail_slug: D.slug }));
  document.getElementById('gpx').addEventListener('click', () => {
    const pts = D.coords.map((c) => '<trkpt lat="' + c[1] + '" lon="' + c[0] + '"></trkpt>').join('');
    const gpx = '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Pohod.bg" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>' + EKO.esc(D.name) + '</name><trkseg>' + pts + '</trkseg></trk></gpx>';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' }));
    a.download = D.slug + '.gpx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    track('gpx_download', { trail_name: D.name, trail_slug: D.slug });
  });
  if (D.coords.length > 1) {
    const map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
      bounds: EKO.bounds(D.coords), fitBoundsOptions: { padding: 50 }, cooperativeGestures: true, attributionControl: { compact: true } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      EKO.addLayers(map);
      const t = { n: 1, name: D.name, color: D.color || EKO.DEFAULT_COLOR, status: 'published', coords: D.coords, spots: D.spots,
        pois: D.pois.filter((p) => EKO.POI[p.type]), labels: D.pois.filter((p) => p.type === 'label' && p.text && p.at),
        start: { text: 'Старт', icon: true, show: true }, finish: { text: 'Финиш', icon: true, show: true } };
      const st = D.pois.find((p) => p.type === 'start'), fn = D.pois.find((p) => p.type === 'finish');
      if (st) t.start = { text: st.text ?? 'Старт', icon: st.icon !== false, show: st.show !== false };
      if (fn) t.finish = { text: fn.text ?? 'Финиш', icon: fn.icon !== false, show: fn.show !== false };
      EKO.setTrails(map, [t]);
      EKO.showMarkers(map, t, (p, i) => track('view_spot', { trail_slug: D.slug, spot_name: p.name }));
    });
  }
}
</script>`;
  return page({ title, description, canonical: url, head, body });
}

module.exports = async (req, res) => {
  const slug = String((req.query && req.query.slug) || '').toLowerCase();
  let out;
  try {
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) out = notFound();
    else {
      const [rows, all] = await Promise.all([
        sbGet('slug=eq.' + encodeURIComponent(slug) + '&status=eq.published&select=*&limit=1'),
        sbGet('status=eq.published&select=slug,name,km,hours&order=name')
      ]);
      out = rows.length ? trailPage(rows[0], all.filter((o) => o.slug !== slug)) : notFound();
    }
  } catch (err) {
    console.error(err);
    out = page({ title: 'Временна грешка | Pohod.bg', description: 'Опитай пак след малко.', canonical: null, status: 503,
      body: '<main><h1>Временна грешка</h1><p>Пътеката не успя да се зареди. Опитай пак след малко.</p><p><a class="btn primary" href="/">Към картата</a></p></main>' });
  }
  res.statusCode = out.status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (out.status === 200) res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.end(out.html);
};
