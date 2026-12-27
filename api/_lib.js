// Общи неща за сървърните страници (файловете с _ отпред не са адреси във Vercel)
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://lnavbcmjksyudwgqlzkf.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY || 'sb_publishable_NdSkTBZK16RVpysPyqHssw__mPLVfHc';
const SITE = 'https://pohod.bg';
const GA4_ID = 'G-WRZJX985ZL';
const POSTHOG_KEY = 'phc_zXRqwTL2kKTMQoCtqw3pgTsX4JcAKk5AT3Vm7TZrc3fC';

// региони — същите като в trail-ui.js (id в базата → име)
const REGIONS = {
  'rusenski-lom': 'Русенски Лом',
  'rila': 'Рила',
  'pirin': 'Пирин',
  'tsentralen-balkan': 'Централен Балкан',
  'iztochen-balkan': 'Източен Балкан',
  'shumensko-plato': 'Шуменско плато'
};
// „в Рила“, но „на Шуменско плато“
const inRegion = (id) => (id === 'shumensko-plato' ? 'на ' : 'в ') + REGIONS[id];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtKm = (km) => km == null ? '—' : String(Math.round(Number(km) * 10) / 10).replace('.', ',') + ' км';
const TR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sht',ъ:'a',ь:'y',ю:'yu',я:'ya' };
const slugify = (s) => String(s || '').toLowerCase().split('').map((c) => TR[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function shorten(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,.;:–-]+$/, '') + '…';
}

// име без "Екопътека"/"Екомаршрут" отпред (за да не се повтаря в шаблона)
const baseName = (name) => String(name || '').replace(/^\s*(еко\s*пътека|екопътека|еко\s*маршрут|екомаршрут)\s*[:\-–]?\s*/i, '').trim();
const regionId = (t) => (REGIONS[t.region] ? t.region : 'rusenski-lom');
const regionName = (t) => REGIONS[regionId(t)];
// маршрут до връх (в името има "връх", "вр." или "в.") → "Маршрут", иначе "Екопътека"
const isPeakRoute = (t) => /връх|(^|[\s(–-])вр?\.\s*\S/i.test(String(t && t.name || ''));
// върхът от името (последният, т.е. целта): "в. Ботев" → "връх Ботев", "Царев връх" → "Царев връх"
const peakOf = (t) => {
  const segs = String(t && t.name || '').split(/\s*[–—]\s*|\s+-\s*|\s*-\s+/);
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i].trim();
    let m = s.match(/(?:^|\s)(?:връх|вр\.|в\.)\s*(\S.*)$/i);
    if (m) return 'връх ' + m[1].trim();
    m = s.match(/(\S+\s+връх)(?=\s|$)/i);
    if (m) return m[1];
  }
  return '';
};
// видът идва от полето trail_type (проверено: само обозначените образователни екопътеки са „Екопътека“);
// за стари записи без него – всичко е „Маршрут“
// резервно, докато полето го няма в базата (supabase-update-12.sql) – проверените екопътеки
const ECO_SLUGS = ['h-skakavitsa-vodopad-skakavitsa', 'koshov-ivanovski-skalni-tsarkvi', 'koshov-r-beli-lom', 'koshov-cherven', 'koshov-cherven-1o1s', 'nisovo-golyam-nisovski-skalen-manastir'];
const isEko = (t) => !!t && (t.trail_type ? t.trail_type === 'ekopateka' : ECO_SLUGS.includes(t.slug));
const trailKind = (t) => (isEko(t) ? 'Екопътека' : 'Маршрут');
// шаблонът за всички пътеки: "<Екопътека|Маршрут> <име> в <регион> | Pohod.bg"
// заглавия за търсачките, които започват с целта, която хората търсят (одобрени от екипа).
// Сменят само заглавията на страниците; етикетите на картата идват от полето name и не се пипат.
const SEO_NAMES = {
  'h-ray-vrah-botev-leten': 'Връх Ботев от хижа Рай',
  'hizha-vasil-levski-vrah-botev': 'Връх Ботев от хижа Васил Левски',
  'hizha-pleven-vrah-botev': 'Връх Ботев от Априлци през хижа Плевен',
  'sedemte-rilski-ezera': 'Седемте рилски езера: от хижа Рилски езера до Езерен връх',
  'h-rilski-ezera-h-sedemte-ezera': 'Хижа Седемте езера от хижа Рилски езера',
  'ezeren-vrah-v-haramiyata-h-rilski-ezera': 'Връх Харамията: от Езерен връх до хижа Рилски езера',
  'panichishte-zeleni-preslap-h-skakavitsa': 'Хижа Скакавица от Паничище',
  'h-skakavitsa-vodopad-skakavitsa': 'Водопад Скакавица от хижа Скакавица',
  'tabachka-p-orlova-chuka-pepelina': 'Пещера Орлова чука: от Табачка до Пепелина',
  'koshov-cherven': 'Крепост Червен от Кошов',
  'koshov-cherven-1o1s': 'Крепост Червен от Кошов с обиколка на крепостта'
};
const seoName = (t) => (Object.prototype.hasOwnProperty.call(SEO_NAMES, t.slug) ? SEO_NAMES[t.slug] : '');
const trailTitle = (t) => (seoName(t) ? seoName(t) + ' – ' + trailKind(t).toLowerCase()
  : trailKind(t) + ' ' + baseName(t.name) + ' ' + inRegion(regionId(t))) + ' | Pohod.bg';
const trailH1 = (t) => seoName(t) || trailKind(t) + ' ' + baseName(t.name);

// цели със собствена страница /marshruti/<цел> (api/dest.js): кои маршрути водят до тях
const DESTS = {
  'vrah-botev': { name: 'Връх Ботев', to: 'връх Ботев', type: 'Mountain', region: 'tsentralen-balkan', at: [24.9176, 42.71716], elevation: 2376, routes: [
    { slug: 'h-ray-vrah-botev-leten', from: 'от хижа Рай', point: 'Хижа Рай', start: 'Хижа Рай (само пеша)', color: '#2563A8',
      text: 'По Тарзановата пътека, най-краткият подход към върха. Стръмна е, на серпентини през скали, с метални въжета на най-трудните места. Не е за мокро време, лед и сняг.' },
    { slug: 'hizha-vasil-levski-vrah-botev', from: 'от хижа Васил Левски', point: 'Хижа Васил Левски', start: 'Хижа Васил Левски (само пеша)', color: '#C2571A',
      text: 'Първите 40–50 минути са стръмни, през гора. След това пътеката минава по широки пасища през местността Дюза и заслон Ботев.' },
    { slug: 'hizha-pleven-vrah-botev', from: 'от Априлци през хижа Плевен', point: 'Априлци, паркинг', start: 'Паркинг над кв. Видима, Априлци', color: '#2F6B4F',
      text: 'Тръгва се от паркинга над квартал Видима. До хижа Плевен е около час през гора, след това пътеката е на открито. По-трудна е само финалната права.' }
  ] }
};
// връзки към страниците на целите: за един маршрут (slug) или за цял регион (region)
const destLinks = ({ slug, region }) => Object.keys(DESTS).filter((k) => (slug ? DESTS[k].routes.some((r) => r.slug === slug) : DESTS[k].region === region))
  .map((k) => `<p class="hub-more"><a href="/marshruti/${k}">Всички маршрути до ${DESTS[k].to} →</a></p>`).join('');

// източници (най-долу): по един на ред; линк → домейнът, rel=nofollow
function sourcesBlock(text) {
  const list = String(text || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (!list.length) return '';
  const item = (c) => {
    let url = null, label = c;
    if (/^https?:\/\//i.test(c) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(c)) {
      url = /^https?:/i.test(c) ? c : 'https://' + c;
      try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { url = null; }
    }
    return `<li>${url ? `<a href="${esc(url)}" target="_blank" rel="nofollow noopener">${esc(label)}</a>` : esc(c)}</li>`;
  };
  return `<div class="eko-sources"><h2>${list.length > 1 ? 'Източници' : 'Източник'}</h2><ul>${list.map(item).join('')}</ul></div>`;
}
// времето се показва през 15 минути: "~2,5 ч" → "~2 ч 30 мин", "1 ч 35 мин" → "~1 ч 30 мин"; непознат запис остава както е
const timeMin = (s) => {
  const m = String(s || '').replace(',', '.').match(/^\s*~?\s*(?:(\d+(?:\.\d+)?)\s*(?:часа|час|ч)?\.?(?![\d.]))?\s*(?:и\s*)?(?:(\d+)\s*(?:минути|мин)\.?)?\s*$/i);
  if (!m || (!m[1] && !m[2])) return null;
  return Math.max(15, Math.round((Number(m[1] || 0) * 60 + Number(m[2] || 0)) / 15) * 15);
};
const fmtMin = (n) => '~' + [n >= 60 ? Math.floor(n / 60) + ' ч' : '', n % 60 ? (n % 60) + ' мин' : ''].filter(Boolean).join(' ');
const fmtTime = (s) => { const n = timeMin(s); return n ? fmtMin(n) : s; };
// времето с думи: "~2,5 ч" → "около 2 часа и 30 минути", "~45 мин" → "около 45 минути"
const hoursText = (t) => {
  const n = timeMin(t && t.hours); if (!n) return '';
  const h = Math.floor(n / 60), m = n % 60;
  return 'около ' + [h ? (h === 1 ? '1 час' : h + ' часа') : '', m ? m + ' минути' : ''].filter(Boolean).join(' и ');
};

// автор на страницата: един от съоснователите, "на случаен принцип", но винаги същият за дадена страница (числото отпред само разпределя страниците поравно)
const AUTHORS = ['Георги Георгиев', 'Момчил Христов', 'Калоян Иванов'];
const authorOf = (key) => {
  let h = 2166136261;
  for (const ch of '35' + key) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return AUTHORS[((h ^ (h >>> 13)) >>> 0) % AUTHORS.length];
};
const bgDate = (d) => new Date(d).toLocaleDateString('bg-BG', { timeZone: 'Europe/Sofia' });
const byline = (key, updated) => `<p class="byline">Автор: ${esc(authorOf(key))}, съосновател на Pohod.bg${updated ? '<br>Последна промяна: ' + esc(bgDate(updated)) : ''}</p>`;
const authorLd = (key, updated) => ({ author: { '@type': 'Person', name: authorOf(key), jobTitle: 'Съосновател', worksFor: { '@type': 'Organization', name: 'Pohod.bg', url: SITE + '/' } },
  publisher: { '@type': 'Organization', name: 'Pohod.bg', url: SITE + '/' }, ...(updated ? { dateModified: new Date(updated).toISOString() } : {}) });

async function sbGet(query) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/trails?' + query, { headers: { apikey: SUPABASE_KEY, Accept: 'application/json' } });
  if (!r.ok) throw new Error('supabase ' + r.status);
  const rows = await r.json();
  rows.forEach((t) => { if (t.hours) t.hours = fmtTime(t.hours); });
  return rows;
}

// Само име и регион на чернова (Supabase RPC trail_stub); null ако няма такава или функцията липсва.
async function trailStub(slug) {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/trail_stub', { method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ p_slug: slug }) });
    if (!r.ok) return null;
    const j = await r.json();
    return (Array.isArray(j) ? j[0] : j) || null;
  } catch (e) { return null; }
}

const ANALYTICS = `<script>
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

const FAVICON = `<link rel="icon" href="/favicon.ico?v=2" sizes="any">
<link rel="icon" type="image/png" sizes="192x192" href="/logo-192.png?v=2">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=2">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
<link rel="manifest" href="/site.webmanifest">`;
const LOGO = '<img src="/logo-96.png?v=2" width="30" height="30" alt="" aria-hidden="true" class="logo-img">';

const CSS = `
:root{--accent:#2F6B4F;--ink:#1C211E;--muted:#5B635D;--soft:#F2F4EF;--line:#E6E9E2}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font:17px/1.65 Inter,system-ui,sans-serif;color:var(--ink);background:#fff;overflow-x:hidden}
a{color:var(--accent)}
.top{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.94);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
.top .in{max-width:860px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;gap:8px}
.logo-img{display:block;flex:none;object-fit:contain}
.brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px;color:var(--ink);text-decoration:none}
.top .map-link{margin-left:auto;font-size:14px;font-weight:600;text-decoration:none;padding:10px 14px;border-radius:999px;background:var(--soft);color:var(--ink)}
main{max-width:860px;margin:0 auto;padding:20px 20px 64px}
.crumbs{font-size:13px;color:var(--muted);margin:4px 0 14px}
.byline{font-size:13px;color:var(--muted);margin:22px 0 0}
.hub-more{margin-top:26px;font-weight:600}
.crumbs a{color:var(--muted);text-decoration:none}
.crumbs a:hover{text-decoration:underline}
.kicker{font-size:14px;font-weight:600;color:var(--accent);margin:0}
h1{margin:4px 0 8px;font-size:clamp(28px,5vw,40px);line-height:1.12;letter-spacing:-.02em;text-wrap:balance}
.lead{font-size:17px;color:var(--muted);margin:0 0 18px;max-width:68ch}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 20px}
.stat{padding:12px 14px;border-radius:14px;background:#F5F6F2}
.stat span{display:block;font-size:13px;color:var(--muted)}
.stat b{font-size:20px;white-space:nowrap}
.stat.level b{color:#9A5B00}
.stats.four{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:640px){.stats.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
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
.eko-pass{margin:8px 0 4px}
.eko-marking h2{margin:28px 0 10px}
.eko-gallery h2{margin:32px 0 10px}
.eko-gal-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr)) !important;gap:8px !important}
.eko-pass h2{margin:24px 0 10px}
.more{list-style:none;padding:0;margin:12px 0 0;display:grid;gap:8px}
.more a{display:flex;justify-content:space-between;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink);font-weight:600}
.more a span{font-weight:400;color:var(--muted);font-size:14px;white-space:nowrap}
.cards{display:grid;gap:14px;margin-top:8px}
.card{display:grid;grid-template-columns:200px minmax(0,1fr);border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;color:var(--ink)}
.card:hover{border-color:var(--accent)}
.card .ph{position:relative;background:#DDE2D8;min-height:150px;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:13px}
/* снимката запълва полето, но не определя височината на картата – тя идва от текста */
.card .ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.card .tx{padding:16px 18px}
.card h2{margin:0 0 4px;font-size:20px}
.card .meta{font-size:14px;color:var(--muted);margin:0 0 8px}
.card p{font-size:15px;margin:0;color:#3E4540;white-space:normal}
footer{max-width:860px;margin:0 auto;padding:24px 20px 40px;color:var(--muted);font-size:13px;border-top:1px solid var(--line)}
footer p{margin:0 0 4px}
footer a{color:inherit}
@media(max-width:600px){
  body{font-size:16px}
  #map{height:320px;border-radius:14px}
  .stat b{font-size:17px}
  .actions .btn{flex:1 1 100%}
  .card{grid-template-columns:1fr}
  .card .ph{aspect-ratio:16/9;min-height:0}
}
.soon{max-width:560px;margin:56px auto;text-align:center}
.soon .eyebrow{display:inline-block;background:#fff4e0;color:#9a5b00;font-weight:600;font-size:13px;padding:4px 10px;border-radius:999px;margin:0 0 12px}
.soon .btn{margin-top:8px}`;

function page({ title, description, canonical, head = '', body, css = '', status = 200, region = '' }) {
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
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preconnect" href="https://unpkg.com">
<link rel="preconnect" href="https://tiles.openfreemap.org" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
${ANALYTICS}
<style>${CSS}${css}</style>
</head>
<body>
<header class="top"><div class="in"><a class="brand" href="/">${LOGO}Pohod.bg</a><a class="map-link" href="/">Карта на пътеките</a></div></header>
${body}
<footer>${region === 'rusenski-lom' ? '<p><a href="/ekopateki/rusenski-lom">Екопътеки край Русе – Русенски Лом</a></p>' : ''}<p>© Copyright Pohod.bg 2026. Всички права запазени.</p><p>Контакт: <a href="mailto:pohodbg@gmail.com">pohodbg@gmail.com</a></p></footer>
</body>
</html>` };
}

function errorPage(status) {
  const nf = status === 404;
  return page({
    title: (nf ? 'Страницата не е намерена' : 'Временна грешка') + ' | Pohod.bg',
    description: nf ? 'Тази страница не съществува или още не е публикувана.' : 'Опитай пак след малко.',
    canonical: null, status,
    body: `<main><h1>${nf ? 'Страницата не е намерена' : 'Временна грешка'}</h1><p>${nf ? 'Може да е преместена или още да не е публикувана.' : 'Опитай пак след малко.'}</p><p><a class="btn primary" href="/">Към картата на пътеките</a></p></main>`
  });
}

function send(res, out, cache) {
  res.statusCode = out.status;
  res.setHeader('Content-Type', out.type || 'text/html; charset=utf-8');
  if (out.status === 200) res.setHeader('Cache-Control', cache || 'public, s-maxage=60, stale-while-revalidate=30');
  res.end(out.html);
}

// "↑ 750 м · ↓ 120 м" от geometry.elev (ако е изчислена)
const elevTxt = (t) => { const e = t && t.geometry && t.geometry.elev; return e && Number.isFinite(e.up) ? '↑ ' + e.up + ' м · ↓ ' + e.down + ' м' : ''; };
// публикуваните забележителности (за страниците на пътеките); при грешка – празен списък
async function sbLandmarks() {
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/landmarks?status=eq.published&select=id,kind,name,lng,lat,elevation,about,gallery,trail_ids&order=name',
      { headers: { apikey: SUPABASE_KEY, Accept: 'application/json' } });
    return r.ok ? await r.json() : [];
  } catch { return []; }
}
// t.lms – забележителностите към пътеката; t.sights – те (и старите акценти, ако има) във вид за картите на страницата
function withSights(t, lms) {
  const mine = (lms || []).filter((l) => Array.isArray(l.trail_ids) && l.trail_ids.includes(t.id));
  t.lms = mine;
  t.sights = [...(Array.isArray(t.spots) ? t.spots : []), ...mine.map((l) => {
    const g = (Array.isArray(l.gallery) ? l.gallery : []).find((x) => x && x.url);
    return { name: l.name, text: shorten(String(l.about || '').replace(/\s+/g, ' ').trim(), 220), photo_url: g ? g.url : null, credit: g ? g.credit || '' : '', at: [Number(l.lng), Number(l.lat)] };
  })];
  return t;
}

module.exports = { sourcesBlock, hoursText, authorOf, byline, authorLd, DESTS, destLinks, sbLandmarks, withSights, peakOf, isPeakRoute, isEko, trailKind, elevTxt, SUPABASE_URL, SUPABASE_KEY, SITE, REGIONS, inRegion, esc, fmtKm, slugify, shorten, baseName, regionId, regionName, trailTitle, trailH1, sbGet, trailStub, page, errorPage, send };
