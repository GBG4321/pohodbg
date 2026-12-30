// Общ код за изгледа на пътеките — ползва се от index.html (публично) и admin.html ("Виж").
window.EKO = (() => {
  const PALETTE = [
    { name: 'Зелен',   hex: '#2F6B4F' },
    { name: 'Син',     hex: '#2563A8' },
    { name: 'Червен',  hex: '#B83A2E' },
    { name: 'Жълт',    hex: '#C99A06' },
    { name: 'Лилав',   hex: '#6B4BA3' },
    { name: 'Кафяв',   hex: '#8A5A2B' },
    { name: 'Черен',   hex: '#1C211E' }
  ];
  const DEFAULT_COLOR = PALETTE[0].hex;
  // времето се показва през 15 минути: "~2,5 ч" → "~2 ч 30 мин", "1 ч 35 мин" → "~1 ч 30 мин"; непознат запис остава както е
  const timeMin = (s) => {
    const m = String(s || '').replace(',', '.').match(/^\s*~?\s*(?:(\d+(?:\.\d+)?)\s*(?:часа|час|ч)?\.?(?![\d.]))?\s*(?:и\s*)?(?:(\d+)\s*(?:минути|мин)\.?)?\s*$/i);
    if (!m || (!m[1] && !m[2])) return null;
    return Math.max(15, Math.round((Number(m[1] || 0) * 60 + Number(m[2] || 0)) / 15) * 15);
  };
  const fmtMin = (n) => '~' + [n >= 60 ? Math.floor(n / 60) + ' ч' : '', n % 60 ? (n % 60) + ' мин' : ''].filter(Boolean).join(' ');
  const fmtTime = (s) => { const n = timeMin(s); return n ? fmtMin(n) : s; };
  // сезон на маркировката (по желание): лятна / зимна
  const SEASONS = [
    { id: 'Лятна', icon: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#E0A100" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>' },
    { id: 'Зимна', icon: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#3A8DD8" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5"/></svg>' }
  ];
  const MARKING = [
    { id: 'Червена', hex: '#C62828' },
    { id: 'Синя',    hex: '#1E5FB4' },
    { id: 'Зелена',  hex: '#2E7D32' },
    { id: 'Жълта',   hex: '#F2B705' },
    { id: 'Без маркировка', hex: null }
  ];

  // региони: id се пази в базата (колона region) и е част от адреса /ekopateki/<id>
  const REGIONS = [
    { id: 'rusenski-lom',      name: 'Русенски Лом',     center: [26.00, 43.66], zoom: 11 },
    { id: 'rila',              name: 'Рила',             center: [23.55, 42.15], zoom: 9.6 },
    { id: 'pirin',             name: 'Пирин',            center: [23.45, 41.75], zoom: 9.6 },
    { id: 'tsentralen-balkan', name: 'Централен Балкан', center: [24.90, 42.72], zoom: 9.2 },
    { id: 'iztochen-balkan',   name: 'Източен Балкан',   center: [26.60, 42.80], zoom: 9 },
    { id: 'shumensko-plato',   name: 'Шуменско плато',   center: [26.88, 43.26], zoom: 11.4 }
  ];
  const DEFAULT_REGION = REGIONS[0].id;
  // резервно, докато полето trail_type го няма в базата (supabase-update-12.sql) – проверените екопътеки
  const ECO_SLUGS = ['h-skakavitsa-vodopad-skakavitsa', 'koshov-ivanovski-skalni-tsarkvi', 'koshov-r-beli-lom', 'koshov-cherven', 'koshov-cherven-1o1s', 'nisovo-golyam-nisovski-skalen-manastir'];
  const regionOf = (id) => REGIONS.find((r) => r.id === id) || REGIONS[0];
  // „в Рила“, но „на Шуменско плато“
  const inRegion = (id) => (id === 'shumensko-plato' ? 'на ' : 'в ') + regionOf(id).name;

  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const POI = {
    bridge:   { name: 'Мост',   svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M4 12Q12 2 20 12"/><path d="M2 19Q12 8 22 19"/><path d="M4 12v5M9.3 6.6v7M14.7 6.6v7M20 12v5"/></svg>' },
    shelter:  { name: 'Заслон', svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/></svg>' },
    fountain: { name: 'Чешма',  svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M12 3.5c3.4 4.3 5.8 7.3 5.8 10.2a5.8 5.8 0 0 1-11.6 0c0-2.9 2.4-5.9 5.8-10.2z"/></svg>' },
    grill:    { name: 'Скара',  svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M4 10.5h16a8 8 0 0 1-16 0Z"/><path d="M8.2 17.6 6.6 21M15.8 17.6l1.6 3.4M12 18.5V21"/><path d="M9 3.5c-.8 1 .8 2 0 3.2M12 3c-.8 1 .8 2 0 3.2M15 3.5c-.8 1 .8 2 0 3.2"/></svg>' },
    parking:  { name: 'Паркинг', svg: '<svg class="ic-parking" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 20V4h5a4.75 4.75 0 0 1 0 9.5h-5"/></svg>' }
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const fmtKm = (km) => km == null || isNaN(km) ? '—' : String(Math.round(km * 10) / 10).replace('.', ',') + ' км';
  const isColor = (c) => /^#[0-9a-fA-F]{6}$/.test(c || '');

  // надписи: старт, финиш и свободни надписи се пазят в pois заедно с обектите
  const DEF_FLAG = { start: { text: 'Старт', show: true }, finish: { text: 'Финиш', show: true } };
  function flagOf(list, kind) {
    const f = list.find((p) => p.type === kind);
    return f ? { text: f.text ?? DEF_FLAG[kind].text, show: f.show !== false,
      photo_url: f.photo_url || null, ptext: f.ptext || '', credit: f.credit || '', side: f.side === 'l' ? 'l' : 'r' } : { ...DEF_FLAG[kind] };
  }

  // ред от базата → обект за изгледа
  function fromRow(r, n) {
    const all = Array.isArray(r.pois) ? r.pois : [];
    return {
      n, uuid: r.id, slug: r.slug, name: r.name, status: r.status, region: regionOf(r.region).id, trailType: (r.trail_type ? r.trail_type === 'ekopateka' : ECO_SLUGS.includes(r.slug)) ? 'ekopateka' : 'marshrut',
      kmNum: r.km == null ? null : Number(r.km), km: fmtKm(r.km == null ? null : Number(r.km)),
      hours: fmtTime(r.hours) || '—', level: r.level || '—',
      about: r.about || '', terrain: r.terrain || '', see: r.see || '', facts: r.facts || [],
      color: isColor(r.color) ? r.color : DEFAULT_COLOR,
      coords: (r.geometry?.coordinates || []).map((c) => [c[0], c[1]]),
      // участъци в друг цвят: [{ i: индекс на първата точка, c: цвят или null = основният }]
      elev: r.geometry?.elev && Number.isFinite(r.geometry.elev.up) ? r.geometry.elev : null,
      parts: Array.isArray(r.geometry?.parts) ? r.geometry.parts.filter((p) => p && Number.isInteger(p.i) && (p.c === null || isColor(p.c))) : [],
      // клонове при сплитване: другите линии от същия маршрут; дължината и изкачването са през първия клон
      branches: (Array.isArray(r.geometry?.branches) ? r.geometry.branches : []).filter((b) => b && Array.isArray(b.coords) && b.coords.length > 1)
        .map((b) => ({ coords: b.coords.map((c) => [c[0], c[1]]), parts: Array.isArray(b.parts) ? b.parts.filter((p) => p && Number.isInteger(p.i) && (p.c === null || isColor(p.c))) : [] })),
      spots: Array.isArray(r.spots) ? r.spots : [],
      pois: all.filter((p) => POI[p.type]),
      passability: r.passability || null, passabilityBy: r.passability_by || null, passabilityAt: r.passability_at || null,
      marking: Array.isArray(r.marking) ? r.marking.filter((m) => MARKING.some((x) => x.id === m)) : [], markingNote: r.marking_note || '', sources: r.sources || '',
      seasons: Array.isArray(r.seasons) && r.seasons.length ? r.seasons.filter((m) => SEASONS.some((x) => x.id === m)) : ['Лятна'],
      markingSeason: Array.isArray(r.marking_season) ? r.marking_season.filter((m) => SEASONS.some((x) => x.id === m)) : [],
      gallery: Array.isArray(r.gallery) ? r.gallery.filter((g) => g && g.url && !g.thumb_only) : [],
      passabilityComment: r.passability_comment || null, passabilityPhoto: r.passability_photo || null,
      labels: all.filter((p) => p.type === 'label' && p.text && Array.isArray(p.at)),
      reversible: !!r.reversible,
      start: flagOf(all, 'start'),
      finish: flagOf(all, 'finish')
    };
  }

  // всички точки на маршрута заедно с клоновете
  function allCoords(t) { return (t.branches || []).reduce((a, b) => a.concat(b.coords), t.coords); }
  // GPX: маршрутът през първия клон и всеки следващ клон са отделни трасета
  function gpxOf(t) {
    const trk = (name, coords) => '<trk><name>' + esc(name) + '</name><trkseg>' + coords.map((c) => '<trkpt lat="' + c[1] + '" lon="' + c[0] + '"></trkpt>').join('') + '</trkseg></trk>';
    return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Pohod.bg" xmlns="http://www.topografix.com/GPX/1/1">' + trk(t.name, t.coords) +
      (t.branches || []).map((b, i) => trk(t.name + ' – клон ' + (i + 2), b.coords)).join('') + '</gpx>';
  }

  function bounds(coords) {
    const b = new maplibregl.LngLatBounds(coords[0], coords[0]);
    coords.forEach((c) => b.extend(c));
    return b;
  }

  // първият слой с надписи (имена на села, върхове…) — нашите линии влизат под него, за да не ги закриват
  // слой, под който се слагат нашите линии: първият надпис СЛЕД последната линия/площ от картата.
  // (стилът рисува мостовете с пешеходните пътеки – белия пунктир –, сградите и границите след първите надписи;
  // ако нашите пътеки са под тях, белите пунктири застават отгоре)
  function labelLayer(map) {
    const L = (map.getStyle().layers || []).filter((x) => !/^(eko-|edit-)/.test(x.id));
    let last = -1;
    L.forEach((x, i) => { if (x.type !== 'symbol') last = i; });
    const l = L.slice(last + 1).find((x) => x.type === 'symbol');
    return l ? l.id : undefined;
  }

  /* ---------- денивелация от релефните данни (Terrain Tiles, terrarium) ---------- */
  const DEM_URL = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png', DEM_Z = 13;
  const demTiles = new Map();
  function demTile(x, y) {
    const key = x + '/' + y;
    if (!demTiles.has(key)) demTiles.set(key, (async () => {
      const r = await fetch(DEM_URL.replace('{z}', DEM_Z).replace('{x}', x).replace('{y}', y), { mode: 'cors' });
      if (!r.ok) throw new Error('DEM ' + r.status);
      const bmp = await createImageBitmap(await r.blob());
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
      return { w: c.width, d: g.getImageData(0, 0, c.width, c.height).data };
    })());
    return demTiles.get(key);
  }
  async function demAt(lng, lat) {
    const n = 2 ** DEM_Z, fx = (lng + 180) / 360 * n;
    const rad = lat * Math.PI / 180, fy = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n;
    const tx = Math.floor(fx), ty = Math.floor(fy), t = await demTile(tx, ty);
    const px = (fx - tx) * t.w - 0.5, py = (fy - ty) * t.w - 0.5;
    const h = (x, y) => { x = Math.min(t.w - 1, Math.max(0, x)); y = Math.min(t.w - 1, Math.max(0, y)); const i = (y * t.w + x) * 4; return t.d[i] * 256 + t.d[i + 1] + t.d[i + 2] / 256 - 32768; };
    const x0 = Math.floor(px), y0 = Math.floor(py), ax = px - x0, ay = py - y0;
    return h(x0, y0) * (1 - ax) * (1 - ay) + h(x0 + 1, y0) * ax * (1 - ay) + h(x0, y0 + 1) * (1 - ax) * ay + h(x0 + 1, y0 + 1) * ax * ay;
  }
  const geoDist = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180) * 111320, dx = (a[0] - b[0]) * k, dy = (a[1] - b[1]) * 110570; return Math.sqrt(dx * dx + dy * dy); };
  // изкачване/спускане (м) по линията: точки през ~25 м, изглаждане и праг 4 м срещу "шума" на данните
  async function elevationOf(coords) {
    if (!coords || coords.length < 2) return null;
    const pts = [coords[0]];
    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1], b = coords[i], d = geoDist(a, b), n = Math.floor(d / 25);
      for (let k = 1; k <= n; k++) pts.push([a[0] + (b[0] - a[0]) * k / (n + 1), a[1] + (b[1] - a[1]) * k / (n + 1)]);
      pts.push(b);
    }
    const step = Math.max(1, Math.ceil(pts.length / 4000));   // най-много ~4000 точки
    const P = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const raw = await Promise.all(P.map((p) => demAt(p[0], p[1])));
    const sm = raw.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 2); k <= Math.min(raw.length - 1, i + 2); k++) { s += raw[k]; c++; } return s / c; });
    let up = 0, down = 0, ref = sm[0];
    for (const h of sm) { if (h - ref >= 4) { up += h - ref; ref = h; } else if (ref - h >= 4) { down += ref - h; ref = h; } }
    return { up: Math.round(up), down: Math.round(down), min: Math.round(Math.min(...sm)), max: Math.round(Math.max(...sm)) };
  }
  const elevTxt = (e) => (e && Number.isFinite(e.up) ? '↑ ' + e.up + ' м · ↓ ' + e.down + ' м' : '');

  /* ---------- забележителности (върхове, крепости…) ---------- */
  const W = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  // библиотека от иконки за забележителностите; нов вид = нов ред тук (ключът се пази в базата)
  const LANDMARK = {
    path: { name: 'Пътека', color: '#8A5A2B', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M8 21c0-3 3-4 5-5.5s3-3.2 1-4.7-5-1.6-5-4.3S12 3 14 3" stroke-dasharray="2.8 2.2"/><circle cx="8" cy="21" r=".6"/><path d="M16.5 2.8l1.7 1.7-1.7 1.7"/></svg>' },
    area: { name: 'Район', color: '#2F6B4F', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke-dasharray="2.6 2.4"/><path d="M5.5 16.5 9.5 10l2.6 3.6 1.7-2.2 4.7 5.1"/></svg>' },
    sight: { name: 'Забележителност', color: '#A8791C', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z"/></svg>' },
    peak: { name: 'Връх', color: '#3D5266', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M2.5 19.5 10 6.5l4.2 6.8 2.3-3.3 5 9.5Z"/><path d="M7.4 11l1.6 1.4 1.8-1.5 1.7 1.3"/></svg>' },
    viewpoint: { name: 'Гледка', color: '#C2742B', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><circle cx="6.5" cy="15.5" r="3.5"/><circle cx="17.5" cy="15.5" r="3.5"/><path d="M10 15.5h4"/><path d="M3.5 14 6 5.5h3l1 7"/><path d="M20.5 14 18 5.5h-3l-1 7"/></svg>' },
    rock: { name: 'Скално образувание', color: '#6B6259', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 20l2.5-7 3-2 1-5 4 1 2 4 3 2 2.5 7Z"/><path d="M9.5 6l1 6 3 1"/></svg>' },
    rock_bridge: { name: 'Скален мост', color: '#6B6259', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M2.5 20V9.5h19V20"/><path d="M6.5 20v-2.5a5.5 5.5 0 0 1 11 0V20"/></svg>' },
    cave: { name: 'Пещера', color: '#4E4A45', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M2.5 19.5 6 11.5l3 1.8 3.4-6 4.2 5 2-1.2 2.9 8.4Z"/><path d="M8.8 19.5v-2.3a3.2 3.2 0 0 1 6.4 0v2.3Z" fill="currentColor"/></svg>' },
    gorge: { name: 'Каньон / ждрело', color: '#3F6F6A', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 4v16h5l1.5-6L8 8.5 9 4"/><path d="M21 4v16h-5l-1.5-6L16 8.5 15 4"/><path d="M10.8 20c.8-1.2 1.6-1.2 2.4 0"/></svg>' },
    waterfall: { name: 'Водопад', color: '#2F6E8C', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3.5 4.5h17"/><path d="M8 4.5v10"/><path d="M12 4.5v12"/><path d="M16 4.5v10"/><path d="M3.5 19.5c1.4-1.2 2.9-1.2 4.3 0s2.9 1.2 4.2 0 2.9-1.2 4.2 0 2.9 1.2 4.3 0"/></svg>' },
    lake: { name: 'Езеро', color: '#2F6E8C', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 14c0-3 4-5.5 9-5.5s9 2.5 9 5.5-4 5.5-9 5.5-9-2.5-9-5.5Z"/><path d="M7.5 14c1.1-.8 2.2-.8 3.3 0s2.2.8 3.3 0 2.2-.8 3.3 0"/></svg>' },
    river: { name: 'Река', color: '#2F6E8C', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 7.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0"/><path d="M3 12c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0"/><path d="M3 16.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0"/></svg>' },
    spring: { name: 'Извор / чешма', color: '#2F7E9C', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M12 3.5c3 4 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.5 6-10.5Z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/></svg>' },
    forest: { name: 'Гора', color: '#3F7A3A', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M8 3 3.5 11h3L3 17h10l-3.5-6h3Z"/><path d="M8 17v3.5"/><path d="M16.5 7 13 13h2.5L13 17.5h8L18.5 13H21Z"/><path d="M16.5 17.5v3"/></svg>' },
    old_tree: { name: 'Вековно дърво', color: '#3F7A3A', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M12 15v6M9 21h6M12 17.5l-2.5-2M12 16.5l2.5-2"/></svg>' },
    meadow: { name: 'Поляна', color: '#6E8B2E', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 20h18"/><path d="M6 20c0-3-1-5-2.5-6.5M6 20c0-3 1-5 2.5-6.5"/><path d="M17 20v-7"/><circle cx="17" cy="10.5" r="2.5"/><path d="M11.5 20c0-2.5.5-4 2-5.5"/></svg>' },
    fortress: { name: 'Крепост', color: '#8A4B2D', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M4 20V7.5h3.4V10h2.9V7.5h3.4V10h2.9V7.5H20V20Z"/><path d="M9.8 20v-3.6a2.2 2.2 0 0 1 4.4 0V20"/></svg>' },
    ruins: { name: 'Руини / античен обект', color: '#8A6A2D', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 20h18"/><path d="M5.5 20V9h3v11"/><path d="M10.5 20v-7l3-1.5V20"/><path d="M15.5 20V8h3v12"/><path d="M4.5 9h5M14.5 8h5"/></svg>' },
    monument: { name: 'Паметник', color: '#6B5A45', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M10 18 10.8 6 12 3.5 13.2 6 14 18"/><path d="M8 18h8v2.5H8Z"/></svg>' },
    museum: { name: 'Музей', color: '#5C4D7A', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 9.5 12 4l9 5.5Z"/><path d="M5.5 10v8M9.8 10v8M14.2 10v8M18.5 10v8"/><path d="M3 20.5h18"/></svg>' },
    monastery: { name: 'Манастир', color: '#6D4C7D', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M4 20v-9h16v9Z"/><path d="M8 11a4 4 0 0 1 8 0"/><path d="M12 2.5V7M10.5 4h3"/><path d="M10.5 20v-3.5a1.5 1.5 0 0 1 3 0V20"/></svg>' },
    rock_monastery: { name: 'Скален манастир', color: '#7A5236', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M3 20V9l4-4.5h10L21 9v11Z"/><path d="M9.8 20v-4a2.2 2.2 0 0 1 4.4 0v4"/><path d="M12 7.5v5M10.3 9.3h3.4"/></svg>' },
    church: { name: 'Църква', color: '#6D4C7D', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M5 20v-8l7-5 7 5v8Z"/><path d="M12 2.5v4.5M10 4.3h4"/><path d="M10 20v-4a2 2 0 0 1 4 0v4"/></svg>' },
    chapel: { name: 'Параклис', color: '#6D4C7D', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M7 20v-7l5-4 5 4v7Z"/><path d="M12 3v6M10.2 5h3.6"/></svg>' },
    village: { name: 'Село / стара архитектура', color: '#9A5B3C', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M4 20v-9l8-6.5 8 6.5v9Z"/><path d="M9.5 20v-5h5v5"/></svg>' },
    bridge: { name: 'Мост', color: '#55606B', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M2.5 9h19"/><path d="M2.5 18c3-6.5 16-6.5 19 0"/><path d="M7 9v4.5M12 9v3M17 9v4.5"/></svg>' },
    picnic: { name: 'Място за почивка', color: '#5E7D4E', svg: '<svg viewBox="0 0 24 24" ' + W + ' aria-hidden="true"><path d="M4 9h16"/><path d="M7.5 9 4.5 20M16.5 9l3 11"/><path d="M4.8 15h14.4"/></svg>' }
  };
  const lmKind = (k) => LANDMARK[k] || LANDMARK.peak;
  function lmFromRow(r) {
    return { id: r.id, kind: LANDMARK[r.kind] ? r.kind : 'sight', name: r.name || '', at: [Number(r.lng), Number(r.lat)],
      ele: r.elevation == null ? null : Number(r.elevation), about: r.about || '', status: r.status || 'published',
      gallery: Array.isArray(r.gallery) ? r.gallery.filter((g) => g && g.url && !g.thumb_only) : [],
      trails: Array.isArray(r.trail_ids) ? r.trail_ids : [], radius: r.radius_m > 0 ? Number(r.radius_m) : null, altPrefix: 'Снимка: ' };
  }
  function lmKicker(lm) { return lmKind(lm.kind).name + (lm.ele ? ' · ' + lm.ele + ' м' : ''); }
  // кратко име за надписа на картата: без „Скален манастир/комплекс“ в началото и без кавичките
  // („Скален манастир "Малък Рай"“ → „Малък Рай“); в панела остава пълното име
  function lmShortName(name) {
    const n = String(name || '').trim(), s = n.replace(/^скал(ен|на)\s+(манастир|комплекс|църква|обител)\s+/i, '').replace(/^връх\s+/i, '').replace(/^["„“”«»']+|["„“”«»']+$/g, '').trim();
    return s || n;
  }
  // йерархия: известните върхове (тези със снимки) се виждат отдалеч, останалите – чак при голямо приближаване (от мащаб 13)
  const isMinorLm = (lm) => lm.kind === 'peak' && !(lm.gallery && lm.gallery.length);
  function landmarkEl(lm, withName) {
    const k = lmKind(lm.kind);
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'eko-lm' + (isMinorLm(lm) ? ' minor' : '');
    el.setAttribute('aria-label', k.name + ' ' + lm.name);
    el.innerHTML = '<span class="eko-lm-ic" style="background:' + k.color + '">' + k.svg + '</span>' +
      (withName === false ? '' : '<span class="eko-lm-name" title="' + esc(lm.name) + '">' + esc(lmShortName(lm.name)) + '</span>');
    return el;
  }
  // заети места от хижите (слой на картата): иконка + приблизително името под нея, в пиксели спрямо картата
  function hutBoxes(map) {
    const ids = ['eko-huts-db', 'eko-huts'].filter((id) => map.getLayer(id)), out = [];
    if (!ids.length) return out;
    let fs = []; try { fs = map.queryRenderedFeatures({ layers: ids }); } catch (e) {}
    const seen = new Set();
    fs.forEach((f) => {
      const g = f.geometry && f.geometry.coordinates; if (!g) return;
      const p = map.project(g), key = Math.round(p.x / 4) + ':' + Math.round(p.y / 4);
      if (seen.has(key)) return; seen.add(key);
      const name = String((f.properties && f.properties.name) || ''), tw = map.getZoom() >= 11 ? Math.min(160, name.length * 6.5) : 0;
      out.push({ x: p.x - 13, y: p.y - 13, w: 26, h: 26 });
      if (tw) out.push({ x: p.x - tw / 2, y: p.y + 14, w: tw, h: 15 });
    });
    return out;
  }
  // правоъгълниците (иконка и видимо име) на забележителностите, в пиксели спрямо картата
  function lmBoxes(map) {
    const box = map.getContainer().getBoundingClientRect(), out = [];
    map.getContainer().querySelectorAll('.eko-lm .eko-lm-ic, .eko-lm .eko-lm-name').forEach((el) => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') return;
      out.push({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height });
    });
    return out;
  }
  const overlaps = (r, list, gap) => list.some((t) => r.x < t.x + t.w + gap && r.x + r.w + gap > t.x && r.y < t.y + t.h + gap && r.y + r.h + gap > t.y);
  // подреждането на надписите мери страницата и бави кадъра – докато картата се движи, то чака да спре (и се прави веднъж)
  const whenStill = (map, fn) => {
    let wait = false;
    return () => {
      if (wait) return; wait = true;
      const go = () => requestAnimationFrame(() => { wait = false; fn(); });
      if (map.isMoving()) map.once('moveend', go); else go();
    };
  };
  // скритите отдалеч маркери не се местят на всеки кадър; щом станат видими, пак следват картата
  const sleepy = (m, hidden) => { const up = m._update; if (typeof up === 'function') m._update = (e) => { if (!(e && e.type === 'move' && hidden())) up(e); }; return m; };
  // маркери за всички забележителности; onPick(lm) при клик
  function landmarkMarkers(map, list, onPick) {
    const ms = list.map((lm) => {
      const el = landmarkEl(lm);
      el.addEventListener('click', (e) => { e.stopPropagation(); if (onPick) onPick(lm); });
      return { lm, m: sleepy(new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, -17] }).setLngLat(lm.at), () => map.getZoom() < 10.7).addTo(map) };
    });
    // отдалеч не се виждат: иконките се появяват от мащаб 10.7, имената — от 11.7
    const lmFire = () => { try { map.fire('eko-lm'); } catch (e) {} };
    const zoomCls = () => {
      const z = map.getZoom(), c = map.getContainer().classList, far = z < 10.7, mid = z < 11.7, low = z < 13;
      const changed = c.contains('eko-lm-far') !== far || c.contains('eko-lm-mid') !== mid || c.contains('eko-lm-low') !== low;
      c.toggle('eko-lm-far', far); c.toggle('eko-lm-mid', mid); c.toggle('eko-lm-low', low);
      if (changed) lmFire();
    };
    // имената на забележителностите: под иконката; ако там има хижа или друга забележителност – над нея; иначе се скриват
    const lmDeclutter = () => {
      const box = map.getContainer().getBoundingClientRect();
      const taken = hutBoxes(map);
      const vis = ms.map((x) => x.m.getElement()).filter((el) => el.offsetWidth);
      vis.forEach((el) => { const r = el.querySelector('.eko-lm-ic').getBoundingClientRect(); taken.push({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }); });
      vis.forEach((el) => {
        const nm = el.querySelector('.eko-lm-name'); if (!nm) return;
        el.classList.remove('up', 'noname');
        if (!nm.offsetWidth) return;
        for (const up of [false, true]) {
          el.classList.toggle('up', up);
          const r0 = nm.getBoundingClientRect(), r = { x: r0.left - box.left, y: r0.top - box.top, w: r0.width, h: r0.height };
          if (!overlaps(r, taken, 2)) { taken.push(r); return; }
        }
        el.classList.remove('up'); el.classList.add('noname');
      });
      lmFire();
    };
    // пренареждане при смяна на мащаба – веднага и още веднъж, когато картата дорисува хижите (idle)
    let lmZ = null, lmPending = true;
    const lmRelayout = () => { const z = map.getZoom(); if (lmZ === null || Math.abs(z - lmZ) > 0.2) { lmZ = z; lmPending = true; requestAnimationFrame(lmDeclutter); } };
    const lmIdle = () => { if (!lmPending) return; lmPending = false; requestAnimationFrame(lmDeclutter); };
    map.on('zoom', zoomCls); zoomCls();
    map.on('moveend', lmRelayout); map.on('idle', lmIdle); lmRelayout();
    return {
      remove: () => { ms.forEach((x) => x.m.remove()); map.off('zoom', zoomCls); map.off('moveend', lmRelayout); map.off('idle', lmIdle); },
      // active: избраната забележителност (другите избледняват); null = всички нормални
      focus: (active) => ms.forEach((x) => {
        const el = x.m.getElement();
        el.classList.toggle('faded', !!active && x.lm.id !== active.id);
        el.classList.toggle('active', !!active && x.lm.id === active.id);   // избраната се вижда винаги
      })
    };
  }
  // съдържание на панела: снимки, описание, свързани пътеки
  function landmarkHtml(lm, trails) {
    return galleryHtml(lm, 'h3') +
      (lm.about ? '<div><h3>За мястото</h3><p>' + esc(lm.about) + '</p></div>' : '') +
      (trails.length ? '<div><h3>Пътеки до тук</h3><div class="eko-lm-trails">' + trails.map((t) =>
        '<button type="button" class="eko-lm-trail" data-lt="' + t.n + '"><i style="background:' + t.color + '"></i><span><b>' + esc(t.name) + '</b>' +
        '<small>' + esc(t.km) + ' · ' + esc(t.hours) + ' · ' + esc(t.level) + '</small></span></button>').join('') + '</div></div>' : '');
  }

  /* ---------- хижи и заслони (таблица huts; резервно – huts.js) ---------- */
  // ред от базата → хижа
  function hutFromRow(r) {
    return { id: r.id, slug: r.slug, osmId: r.osm_id || null, name: r.name || '', kind: r.kind === 'shelter' ? 'shelter' : 'hut',
      at: [Number(r.lng), Number(r.lat)], ele: r.elevation == null ? null : Number(r.elevation),
      about: r.about || '', sleep: r.sleep || '', amenities: r.amenities || '', prices: r.prices || '', booking: r.booking || '',
      host: r.host || '', phones: Array.isArray(r.phones) ? r.phones.filter(Boolean) : [], phonesNote: r.phones_note || '',
      email: r.email || '', url: r.source_url || '', status: r.status || 'published',
      photos: (Array.isArray(r.photos) ? r.photos : []).map((g) => (typeof g === 'string' ? { url: g, credit: '' } : { url: g.url, credit: g.credit || '' })).filter((g) => g.url) };
  }
  // "х.Амбарица" → "Хижа Амбарица", "з. Ботев" → "Заслон Ботев"
  function hutDisplayName(n) {
    n = String(n || '').trim().replace(/\s+/g, ' ');
    return n.replace(/^х(ижа|\.)\s*/i, 'Хижа ').replace(/^з(аслон|\.)\s*/i, 'Заслон ').replace(/^(Хижа|Заслон) ([„"«])?(.*?)([“"»])?$/, '$1 $3');
  }
  const hasHutInfo = (h) => !!(h.about || h.sleep || h.amenities || h.phones.length || h.email || h.photos.length);
  // най-близкият запис до точка [lng, lat] (до maxM метра) или null; list – по подразбиране huts.js
  function hutAt(p, maxM, list) {
    list = list || window.EKO_HUTS || [];
    const k0 = Math.cos(p[1] * Math.PI / 180) * 111320, k1 = 110570;
    let best = null, bd = (maxM || 500) ** 2;
    list.forEach((h) => { const d = ((h.at[0] - p[0]) * k0) ** 2 + ((h.at[1] - p[1]) * k1) ** 2; if (d < bd) { bd = d; best = h; } });
    return best;
  }
  // хижата като "забележителност" за панела; trails – номерата (uuid) на пътеките, които минават до нея
  function hutAsLm(h, trailIds) {
    return { id: 'hut:' + (h.slug || h.url), kind: 'hut', name: hutDisplayName(h.name), at: h.at, ele: h.ele, about: h.about, trails: trailIds || [],
      gallery: (h.photos || []).map((g) => (typeof g === 'string' ? { url: g, caption: '', credit: '' } : { url: g.url, caption: '', credit: g.credit || '' })),
      altPrefix: 'Снимка: ', hut: h };
  }
  // бележка за източника: при БТС – текстът за авторските права; иначе линк към източника
  function hutSourceHtml(h) {
    if (!h.url) return '';
    if (/btsbg\.org/i.test(h.url)) return '<p class="eko-hut-src">Снимките и информацията са обект на авторски права на Български туристически съюз. ' +
      '<a href="' + esc(h.url) + '" target="_blank" rel="noopener">Виж хижата на сайта на БТС</a></p>';
    let host = h.url; try { host = new URL(h.url).hostname.replace(/^www\./, ''); } catch (e) {}
    return '<p class="eko-hut-src">Източник на информацията: <a href="' + esc(h.url) + '" target="_blank" rel="noopener">' + esc(host) + '</a></p>';
  }
  function hutHtml(lm, trails) {
    const h = lm.hut, row = (k, v) => (v ? '<div class="eko-hut-row"><b>' + k + '</b><span>' + v + '</span></div>' : '');
    const tel = (h.phones || []).map((p) => '<a href="tel:' + p.replace(/[^0-9+]/g, '') + '">' + esc(p) + '</a>').join(', ');
    return galleryHtml(lm, 'h3') +
      hutReviewsHtml() +
      (h.about ? '<div><h3>' + (h.kind === 'shelter' ? 'За заслона' : 'За хижата') + '</h3><p>' + esc(h.about) + '</p></div>' : '') +
      '<div class="eko-hut-info">' +
        row('Надморска височина', h.ele ? esc(h.ele + ' м') : '') +
        row('Спане', esc(h.sleep || '')) +
        row('Удобства', esc(h.amenities || '')) +
        row('Цени', esc(h.prices || '')) +
        row('Резервации', esc(h.booking || '')) +
        row('Стопанин', esc(h.host || '')) +
        row('Телефон', tel ? tel + (h.phonesNote ? ' <small>(' + esc(h.phonesNote) + ')</small>' : '') : '') +
        row('Имейл', h.email ? '<a href="mailto:' + esc(h.email) + '">' + esc(h.email) + '</a>' : '') +
      '</div>' +
      hutSourceHtml(h) +
      (trails.length ? '<div><h3>Пътеки до тук</h3><div class="eko-lm-trails">' + trails.map((t) =>
        '<button type="button" class="eko-lm-trail" data-lt="' + t.n + '"><i style="background:' + t.color + '"></i><span><b>' + esc(t.name) + '</b>' +
        '<small>' + esc(t.km) + ' · ' + esc(t.hours) + ' · ' + esc(t.level) + '</small></span></button>').join('') + '</div></div>' : '');
  }
  const hutKey = (h) => h.slug || (h.url || '').replace(/\/+$/, '').split('/').pop().toLowerCase().replace(/[^a-z0-9-]/g, '');
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8Z"/></svg>';
  const starsHtml = (v) => '<span class="eko-stars" aria-label="' + v.toFixed(1).replace('.', ',') + ' от 5">' +
    [1, 2, 3, 4, 5].map((i) => '<i style="--f:' + Math.max(0, Math.min(1, v - i + 1)) * 100 + '%">' + STAR + '</i>').join('') + '</span>';
  const ratingWord = (n) => (n === 1 ? 'оценка' : 'оценки');
  // оценки (хижа или забележителност): средна оценка, одобрените мнения и форма (съдържанието идва от bindReviews)
  // забележителностите ползват същата таблица hut_reviews с ключ „lm-<id>“
  const lmReviewKey = (lm) => 'lm-' + String(lm.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  function hutReviewsHtml(forLm) {
    return '<div class="eko-pass eko-rev"><h3>Оценки от посетители</h3><div class="eko-rev-sum"><span class="eko-pass-last">Зареждане…</span></div>' +
      '<div class="eko-rev-list"></div>' +
      '<button type="button" class="eko-pass-open">Остави оценка</button>' +
      '<form class="eko-pass-form" hidden novalidate>' +
        '<p class="eko-pass-q">Твоята оценка</p>' +
        '<div class="eko-rev-pick" role="radiogroup" aria-label="Оценка">' + [1, 2, 3, 4, 5].map((i) =>
          '<button type="button" role="radio" aria-checked="false" data-star="' + i + '" aria-label="' + i + ' от 5">' + STAR + '</button>').join('') + '</div>' +
        '<label class="eko-pass-lbl">Твоето име<input type="text" name="name" maxlength="60" autocomplete="name" required></label>' +
        '<label class="eko-pass-lbl">Мнение <span class="opt">(по желание)</span><textarea name="comment" maxlength="500" rows="3" placeholder="' + (forLm ? 'напр. Страхотна гледка, пътят дотам е лек' : 'напр. Чисто, топло и много вкусна храна') + '"></textarea></label>' +
        '<div class="eko-pass-photo"><label class="eko-pass-pick">Добави снимка <span class="opt">(по желание)</span><input type="file" name="photo" accept="image/*" hidden></label>' +
        '<span class="eko-pass-prev" hidden><img alt=""><button type="button" class="eko-pass-rm" aria-label="Махни снимката">×</button></span></div>' +
        '<div class="eko-pass-actions"><button type="submit" class="eko-pass-send">Изпрати</button><button type="button" class="eko-pass-cancel">Отказ</button></div>' +
        '<p class="eko-pass-msg" role="status"></p>' +
      '</form></div>';
  }
  // зарежда одобрените оценки и закача формата; sb = Supabase клиент, onSent(rating) за анализи
  function bindHutReviews(root, h, sb, onSent) { bindReviews(root, { key: hutKey(h), name: h.name, what: 'тази хижа' }, sb, onSent); }
  function bindLmReviews(root, lm, sb, onSent) { bindReviews(root, { key: lmReviewKey(lm), name: lm.name, what: 'това място' }, sb, onSent); }
  function bindReviews(root, o, sb, onSent) {
    const box = root.querySelector('.eko-rev'); if (!box || !sb || !o.key || o.key.length < 4) return;
    const h = { name: o.name };
    const key = o.key, sum = box.querySelector('.eko-rev-sum'), list = box.querySelector('.eko-rev-list');
    const form = box.querySelector('.eko-pass-form'), open = box.querySelector('.eko-pass-open'), msg = box.querySelector('.eko-pass-msg');
    const one = (r) => '<div class="eko-rev-item"><div class="eko-rev-head">' + starsHtml(r.rating) + '<b>' + esc(r.name) + '</b><span>' + fmtDate(r.created_at) + '</span></div>' +
      (r.comment || r.photo_url ? '<div class="eko-pass-review">' +
        (r.photo_url ? '<a href="' + esc(r.photo_url) + '" target="_blank" rel="noopener"><img src="' + esc(r.photo_url) + '" alt="Снимка от посетител" loading="lazy"></a>' : '') +
        (r.comment ? '<p>„' + esc(r.comment) + '“</p>' : '') + '</div>' : '') + '</div>';
    sb.from('hut_reviews').select('id,rating,name,comment,photo_url,created_at').eq('hut_key', key).eq('state', 'approved')
      .order('created_at', { ascending: false }).limit(200).then(({ data, error }) => {
        if (error) { sum.innerHTML = '<span class="eko-pass-last">Оценките не можаха да се заредят.</span>'; return; }
        const rs = data || [];
        if (!rs.length) { sum.innerHTML = '<span class="eko-pass-last">Още няма оценки – бъди първият.</span>'; return; }
        const avg = rs.reduce((a, r) => a + r.rating, 0) / rs.length;
        sum.innerHTML = '<span class="eko-rev-avg">' + avg.toFixed(1).replace('.', ',') + '</span>' + starsHtml(avg) +
          '<span class="eko-pass-last">' + rs.length + ' ' + ratingWord(rs.length) + '</span>';
        const SHOW = 3;
        list.innerHTML = rs.slice(0, SHOW).map(one).join('') +
          (rs.length > SHOW ? '<button type="button" class="eko-rev-more">Покажи всички ' + rs.length + ' мнения</button>' : '');
        const more = list.querySelector('.eko-rev-more');
        if (more) more.addEventListener('click', () => { list.innerHTML = rs.map(one).join(''); });
      });
    // форма
    const KEY = 'pohod-hutrev-' + key;
    let chosen = 0, photo = null;
    const stars = form.querySelectorAll('[data-star]');
    const paint = (v) => stars.forEach((b) => b.classList.toggle('on', Number(b.dataset.star) <= v));
    form.querySelector('.eko-rev-pick').addEventListener('click', (e) => {
      const b = e.target.closest('[data-star]'); if (!b) return;
      chosen = Number(b.dataset.star); paint(chosen);
      stars.forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false'));
    });
    const pick = form.querySelector('input[name=photo]'), prev = form.querySelector('.eko-pass-prev');
    pick.addEventListener('change', async () => {
      const f = pick.files[0]; pick.value = '';
      if (!f) return;
      try {
        photo = await shrinkImage(f, 1600);
        prev.querySelector('img').src = URL.createObjectURL(photo);
        prev.hidden = false; form.querySelector('.eko-pass-pick').hidden = true;
      } catch (err) { msg.textContent = 'Тази снимка не може да се отвори.'; }
    });
    form.querySelector('.eko-pass-rm').addEventListener('click', () => { photo = null; prev.hidden = true; form.querySelector('.eko-pass-pick').hidden = false; });
    open.addEventListener('click', () => { form.hidden = false; open.hidden = true; });
    box.querySelector('.eko-pass-cancel').addEventListener('click', () => { form.hidden = true; open.hidden = false; msg.textContent = ''; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      if (!chosen) { msg.textContent = 'Избери от 1 до 5 звезди.'; return; }
      if (name.length < 2) { msg.textContent = 'Напиши името си.'; form.elements.name.focus(); return; }
      try { const last = Number(localStorage.getItem(KEY) || 0); if (Date.now() - last < 24 * 3600 * 1000) { msg.textContent = 'Вече остави оценка за ' + o.what + '. Благодарим!'; return; } } catch (err) {}
      const btn = form.querySelector('.eko-pass-send'); btn.disabled = true; msg.textContent = 'Изпращане…';
      try {
        const comment = form.elements.comment.value.trim().slice(0, 500) || null;
        let photo_path = null;
        if (photo) {
          const id = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
          photo_path = 'pending/' + id + (photo.type === 'image/webp' ? '.webp' : '.jpg');
          const up = await sb.storage.from('report-photos').upload(photo_path, photo, { contentType: photo.type });
          if (up.error) throw up.error;
        }
        const { error } = await sb.from('hut_reviews').insert({ hut_key: key, hut_name: h.name, rating: chosen, name, comment, photo_path });
        if (error) throw error;
        try { localStorage.setItem(KEY, String(Date.now())); } catch (err) {}
        form.innerHTML = '<p class="eko-pass-thanks">Благодарим! Оценката ще се появи след одобрение.</p>';
        if (onSent) onSent(chosen);
      } catch (err) {
        msg.textContent = 'Не успяхме да изпратим оценката. Опитай пак след малко.';
        btn.disabled = false;
      }
    });
  }

  /* ---------- изохипси (линии на височината) ---------- */
  // данни за релефа: отворените Terrain Tiles на AWS (без ключ); линиите се смятат в браузъра от maplibre-contour
  let dem = null;
  function addContours(map, before) {
    if (!window.mlcontour || map.getSource('eko-contours')) return;
    if (!dem) {
      dem = new mlcontour.DemSource({
        url: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
        encoding: 'terrarium', maxzoom: 13, worker: true
      });
      dem.setupMaplibre(maplibregl);
    }
    // сенки на релефа (hillshade) – от същите данни, под изохипсите
    // отдалеч – готови плочки със сенките (/relief/…, кеширани в CDN), отблизо – смятани от данните както досега
    // (?relief=old връща стария начин – за сравнение)
    const reliefNew = !/[?&]relief=old\b/.test(location.search);
    if (reliefNew) try {
      map.addSource('eko-relief', { type: 'raster', tileSize: 256, minzoom: 5, maxzoom: 12, bounds: [21.8, 40.8, 29.2, 44.6],
        tiles: [location.origin + '/relief/{z}/{x}/{y}.png?v=2'] });
      map.addLayer({ id: 'eko-relief', type: 'raster', source: 'eko-relief', maxzoom: 11.5, paint: { 'raster-fade-duration': 0 } }, before);
    } catch (e) { console.warn('релеф:', e); }
    try {
      map.addSource('eko-dem', { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 13,
        tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'] });
      map.addLayer({ id: 'eko-hillshade', type: 'hillshade', source: 'eko-dem', ...(reliefNew ? { minzoom: 11.5 } : {}),
        paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#4A3B2A',
          'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#6B5A45' } }, before);
    } catch (e) { console.warn('сенки:', e); }
    map.addSource('eko-contours', { type: 'vector', maxzoom: 15, tiles: [dem.contourProtocolUrl({
      thresholds: { 11: [100, 500], 12: [50, 250], 13: [50, 250], 14: [20, 100], 15: [10, 50] },
      contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level'
    })] });
    map.addLayer({ id: 'eko-contour-lines', type: 'line', source: 'eko-contours', 'source-layer': 'contours', minzoom: 11,
      paint: {
        'line-color': '#8C6239',
        'line-opacity': ['match', ['get', 'level'], 1, 0.55, 0.3],
        'line-width': ['match', ['get', 'level'], 1, 1.1, 0.6]
      } }, before);
    const font = (map.getStyle().layers || []).map((l) => l.layout && l.layout['text-font']).find((f) => Array.isArray(f));
    if (font) map.addLayer({ id: 'eko-contour-labels', type: 'symbol', source: 'eko-contours', 'source-layer': 'contours', minzoom: 12,
      filter: ['>', ['get', 'level'], 0],
      layout: { 'symbol-placement': 'line', 'text-size': 10, 'text-font': font, 'text-field': ['number-format', ['get', 'ele'], {}] },
      paint: { 'text-color': '#7A5530', 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': 1.2 } }, before);
    // докато камерата сама лети отдалеч към регион или пътека, изохипсите и сенките чакат – появяват се, щом картата спре
    const heavy = ['eko-hillshade', 'eko-contour-lines', 'eko-contour-labels'];
    let held = false;
    const hold = (on) => { held = on; heavy.forEach((id) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'none' : 'visible'); }); };
    map.on('movestart', (e) => { if (!held && !e.originalEvent && map.isZooming() && map.getZoom() < 11) hold(true); });
    map.on('moveend', () => { if (held && !map.isEasing()) hold(false); });
  }

  /* ---------- хижи от OpenStreetMap ---------- */
  // взима хижите (tourism=alpine_hut / wilderness_hut) от слоя "poi" на картата и ги показва с наша иконка
  function hutIcon() {
    const r = 4, w = 22 * r, c = document.createElement('canvas'); c.width = c.height = w;
    const g = c.getContext('2d'); g.scale(r, r);
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(11, 11, 10.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7A4A1E'; g.beginPath(); g.arc(11, 11, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF'; g.beginPath();
    g.moveTo(5, 11.5); g.lineTo(11, 5.5); g.lineTo(17, 11.5); g.lineTo(15.5, 11.5); g.lineTo(15.5, 16);
    g.lineTo(6.5, 16); g.lineTo(6.5, 11.5); g.closePath(); g.fill();
    g.fillStyle = '#7A4A1E'; g.fillRect(9.7, 12.3, 2.6, 3.7);
    return { width: w, height: w, data: g.getImageData(0, 0, w, w).data };
  }
  // хижите от базата като слой на картата (същата иконка) – над слоя от OpenStreetMap
  function setHuts(map, list) {
    if (!map.getStyle()) return;
    const data = { type: 'FeatureCollection', features: list.map((h, i) => ({ type: 'Feature', id: i,
      properties: { i, name: hutDisplayName(h.name) }, geometry: { type: 'Point', coordinates: h.at } })) };
    if (map.getSource('eko-hut-data')) { map.getSource('eko-hut-data').setData(data); }
    else {
      if (!map.hasImage('eko-hut')) map.addImage('eko-hut', hutIcon(), { pixelRatio: 4 });
      map.addSource('eko-hut-data', { type: 'geojson', data });
      const font = (map.getStyle().layers || []).map((l) => l.layout && l.layout['text-font']).find((f) => Array.isArray(f));
      const layout = { 'icon-image': 'eko-hut', 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 1.3, 13, 1.7], 'icon-allow-overlap': true };
      if (font) Object.assign(layout, { 'text-field': ['step', ['zoom'], '', 11, ['get', 'name']],
        'text-font': font, 'text-size': 11, 'text-offset': [0, 1.75], 'text-anchor': 'top', 'text-optional': true });
      map.addLayer({ id: 'eko-huts-db', type: 'symbol', source: 'eko-hut-data', minzoom: 14, layout,   // както преди: хижите от картата се появяват от мащаб 14
        paint: { 'text-color': '#5A3A18', 'text-halo-color': 'rgba(255,255,255,0.95)', 'text-halo-width': 1.4 } });
      // отворената хижа се вижда при всеки мащаб (напр. след избор от търсачката, когато картата е по-далеч от 14)
      const selLayout = Object.assign({}, layout, { 'icon-size': 1.7 });
      if (font) Object.assign(selLayout, { 'text-field': ['get', 'name'], 'text-allow-overlap': false });
      map.addLayer({ id: 'eko-huts-sel', type: 'symbol', source: 'eko-hut-data', maxzoom: 14, filter: ['==', ['get', 'i'], -1], layout: selLayout,
        paint: { 'text-color': '#5A3A18', 'text-halo-color': 'rgba(255,255,255,0.95)', 'text-halo-width': 1.4 } });
    }
    map.__hutList = list;
    if (map.__hutSel) setHutSel(map, map.__hutSel);
    // слоят от OpenStreetMap остава видим – нито една хижа от картата не изчезва (иконките съвпадат по място)
  }
  // очертава район (забележителност с radius) и избелява всичко около него; null – маха
  function setArea(map, lm) {
    const src = map.getSource('eko-area'); if (!src) return;
    if (!lm || !lm.radius) { src.setData({ type: 'FeatureCollection', features: [] }); return; }
    const [lng, lat] = lm.at, R = lm.radius, k0 = 111320 * Math.cos(lat * Math.PI / 180), ring = [];
    for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; ring.push([lng + (R * Math.cos(a)) / k0, lat + (R * Math.sin(a)) / 110570]); }
    const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    if (map.getLayer('eko-dim')) map.setPaintProperty('eko-dim', 'fill-opacity', 0);   // вътре в района – без общото сиво покривало
    src.setData({ type: 'FeatureCollection', features: [
      { type: 'Feature', properties: { p: 'mask' }, geometry: { type: 'Polygon', coordinates: [world, ring.slice().reverse()] } },
      { type: 'Feature', properties: { p: 'ring' }, geometry: { type: 'LineString', coordinates: ring } }
    ] });
  }
  // показва избраната хижа (обект от списъка на setHuts) при всеки мащаб; null – скрива
  function setHutSel(map, h) {
    map.__hutSel = h || null;
    if (!map.getLayer('eko-huts-sel')) return;
    const i = h && map.__hutList ? map.__hutList.indexOf(h) : -1;
    map.setFilter('eko-huts-sel', ['==', ['get', 'i'], i]);
  }
  function addHuts(map) {
    const style = map.getStyle() || {}, layers = style.layers || [];
    const poi = layers.find((l) => l['source-layer'] === 'poi');
    if (!poi || map.getLayer('eko-huts')) return;
    if (!map.hasImage('eko-hut')) map.addImage('eko-hut', hutIcon(), { pixelRatio: 4 });
    const font = layers.map((l) => l.layout && l.layout['text-font']).find((f) => Array.isArray(f));
    const layout = { 'icon-image': 'eko-hut', 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 1.3, 13, 1.7],
      'icon-allow-overlap': true, 'symbol-sort-key': 0 };
    if (font) Object.assign(layout, { 'text-field': ['step', ['zoom'], '', 11, ['coalesce', ['get', 'name:bg'], ['get', 'name']]],
      'text-font': font, 'text-size': 11, 'text-offset': [0, 1.75], 'text-anchor': 'top', 'text-optional': true });
    map.addLayer({ id: 'eko-huts', type: 'symbol', source: poi.source, 'source-layer': 'poi',
      filter: ['in', ['get', 'subclass'], ['literal', ['alpine_hut', 'wilderness_hut']]],
      layout, paint: { 'text-color': '#5A3A18', 'text-halo-color': 'rgba(255,255,255,0.95)', 'text-halo-width': 1.4 } });
  }

  // слоеве: изохипси + сиво покривало + пътеки (публикувани плътни, чернови на пунктир)
  function addLayers(map) {
    const below = labelLayer(map);
    try { addContours(map, below); } catch (e) { console.warn('изохипси:', e); }
    map.addSource('eko-world', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon',
      coordinates: [[[-180,-85],[180,-85],[180,85],[-180,85],[-180,-85]]] } } });
    map.addLayer({ id: 'eko-dim', type: 'fill', source: 'eko-world',
      paint: { 'fill-color': '#7C817D', 'fill-opacity': 0, 'fill-opacity-transition': { duration: 400 } } }, below);
    // район (напр. Седемте рилски езера): всичко извън кръга се избелява, а кръгът се очертава
    map.addSource('eko-area', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'eko-area-mask', type: 'fill', source: 'eko-area', filter: ['==', ['get', 'p'], 'mask'],
      paint: { 'fill-color': '#F4F6F2', 'fill-opacity': 0.62 } }, below);
    map.addLayer({ id: 'eko-area-line', type: 'line', source: 'eko-area', filter: ['==', ['get', 'p'], 'ring'],
      layout: { 'line-join': 'round' }, paint: { 'line-color': '#2F6B4F', 'line-width': 2.5, 'line-dasharray': [2, 1.6], 'line-opacity': 0.9 } }, below);
    map.addSource('eko-trails', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    // вид "маркировка" като на туристическа карта: плътен цвят, насечен от тънки тъмни чертички, с лек тъмен кант
    const sel = (on, off) => ['case', ['boolean', ['feature-state', 'selected'], false], on, off];
    // дебелината (и изместването на успоредните) зависят от мащаба: отдалеч тънки, отблизо – пълни
    const Z = (v) => ['interpolate', ['linear'], ['zoom'], 7, ['*', v, 0.3], 10, ['*', v, 0.5], 12, ['*', v, 0.85], 14, v];
    const W = Z(sel(8, 5.5)), TICK = [0.18, 2.82], TICK_C = 'rgba(30,32,30,0.55)', TICK_Z = 11;
    map.addLayer({ id: 'eko-case', type: 'line', source: 'eko-trails', layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': 'rgba(28,33,30,0.45)', 'line-width': Z(sel(10, 7)) } }, below);
    map.addLayer({ id: 'eko-halo', type: 'line', source: 'eko-trails', layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': W } }, below);
    map.addLayer({ id: 'eko-line', type: 'line', source: 'eko-trails', filter: ['!=', ['get', 'status'], 'draft'], minzoom: TICK_Z,
      layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': TICK_C, 'line-width': W, 'line-dasharray': TICK } }, below);
    map.addLayer({ id: 'eko-draft', type: 'line', source: 'eko-trails', filter: ['==', ['get', 'status'], 'draft'],
      layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': '#ffffff', 'line-width': W, 'line-dasharray': [0.5, 1.2] } }, below);
    // изгледът без избрана пътека: всяка пътека пак е една цяла линия, но там, където върви заедно с друга,
    // минава по общата средна линия, изместена встрани (off, в пиксели) – така двете вървят успоредно на еднакво разстояние
    map.addSource('eko-cut', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const cw = Z(['get', 'w']), coff = Z(['get', 'off']);
    const notAlt = ['==', ['get', 'alt'], 0];
    map.addLayer({ id: 'eko-c-case', type: 'line', source: 'eko-cut', filter: notAlt, layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': 'rgba(28,33,30,0.45)', 'line-width': Z(['+', ['get', 'w'], 1.5]), 'line-offset': coff } }, below);
    map.addLayer({ id: 'eko-c-halo', type: 'line', source: 'eko-cut', filter: notAlt, layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': cw, 'line-offset': coff } }, below);
    // по една и съща пътека: вторият цвят се рисува на парчета върху първия → цветовете се редуват (едно с едно)
    // общ участък: парчетата на другите цветове са истински отсечки с еднаква дължина (не пунктир – той се изкривява
    // при смяна на мащаба); за всеки диапазон от мащаби има свой комплект парчета (alt = номер на диапазона + 1)
    ALT_BANDS.forEach(([z0, z1], i) =>
      map.addLayer({ id: 'eko-c-alt' + i, type: 'line', source: 'eko-cut', minzoom: z0, maxzoom: z1, filter: ['==', ['get', 'alt'], i + 1],
        layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': ['get', 'color'], 'line-width': cw } }, below));
    map.addLayer({ id: 'eko-c-line', type: 'line', source: 'eko-cut', filter: ['all', ['!=', ['get', 'status'], 'draft'], notAlt], minzoom: TICK_Z,
      layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': TICK_C, 'line-width': cw, 'line-offset': coff, 'line-dasharray': TICK } }, below);
    map.addLayer({ id: 'eko-c-draft', type: 'line', source: 'eko-cut', filter: ['==', ['get', 'status'], 'draft'],
      layout: { 'line-join': 'round', 'line-cap': 'butt' }, paint: { 'line-color': '#ffffff', 'line-width': cw, 'line-offset': coff, 'line-dasharray': [0.5, 1.2] } }, below);
    map.addLayer({ id: 'eko-hit', type: 'line', source: 'eko-trails', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 24 } }, below);
    try { addHuts(map); } catch (e) { console.warn('хижи:', e); }
    setFocus(map, null);   // начално състояние: видими са изрязаните линии и общите участъци
  }
  // разделя линията на парчета по цвят (участъци с различна маркировка); клоновете са отделни парчета
  function colorPieces(t) {
    const more = (t.branches || []).flatMap((b) => colorPieces({ color: t.color, coords: b.coords, parts: b.parts }));
    const parts = (t.parts || []).filter((p) => p.i >= 0 && p.i < t.coords.length - 1).sort((a, b) => a.i - b.i);
    if (!parts.length) return [{ color: t.color, coords: t.coords }].concat(more);
    if (parts[0].i > 0) parts.unshift({ i: 0, c: null });
    return parts.map((p, k) => ({ color: p.c || t.color, coords: t.coords.slice(p.i, k + 1 < parts.length ? parts[k + 1].i + 1 : t.coords.length) }))
      .filter((x) => x.coords.length > 1).concat(more);
  }
  /* ---------- общи участъци: там, където пътеки вървят по една и съща пътека ----------
     Картата се разделя на ОБЩИ отсечки (по около 15 м). Пътеките се обработват по номер:
       – участъците на пътека, които не съвпадат с вече нарисувана линия, стават нови отсечки (нейният цвят);
       – там, където пътеката върви по вече съществуваща линия (до SH_SAME м, в същата посока, поне SH_MIN м),
         тя не се рисува отделно, а добавя своя цвят към тези отсечки; влиза в линията и излиза от нея
         с къса плътна връзка в своя цвят.
     Отсечка с един цвят → плътна линия. С няколко цвята → ЕДНА линия (един кант), в която цветовете се редуват.
     Така всяка пътека е цяла и плътна, докато е сама, а общият участък е една обща линия. */
  // [от мащаб, до мащаб, дължина на парче в м] – на екрана парчетата са ~10–20 px при всеки мащаб
  const ALT_BANDS = [[0, 12, 560], [12, 13, 280], [13, 14, 140], [14, 15, 70], [15, 16, 35], [16, 24, 18]];
  const SH_SAME = 15, SH_LOOSE = 30, SH_STEP = 15, SH_MIN = 120, SH_COS = 0.8, SH_W = 5.5, SH_GAP = 4;
  function splitShared(trails) {
    const k0 = Math.cos(42.5 * Math.PI / 180) * 111320, k1 = 110570, CELL = 60;
    const xy = (p) => [p[0] * k0, p[1] * k1], ll = (q) => [q[0] / k0, q[1] / k1];
    const cells = new Map(), cs = [], chains = [];   // cs: общите отсечки { a, b, owner, chain, idx, cols: [{ c, t }] }
    const addCanon = (a, b, t, chain, color) => {
      const id = cs.length, idx = chains[chain].length;
      cs.push({ a, b, owner: t.n, chain, idx, cols: [{ c: color, t }] }); chains[chain].push(id);
      const x0 = Math.floor(Math.min(a[0], b[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0]) / CELL);
      const y0 = Math.floor(Math.min(a[1], b[1]) / CELL), y1 = Math.floor(Math.max(a[1], b[1]) / CELL);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return;
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const key = x + ',' + y; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(id);
      }
    };
    // най-близката обща отсечка от ДРУГА пътека в почти същата посока (до r м): { id, q }
    const nearCanon = (p, dir, me, r) => {
      const cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL);
      let best = null, bd = r * r;
      for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) {
        for (const id of cells.get(x + ',' + y) || []) {
          const sg = cs[id]; if (sg.owner === me) continue;
          const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], L = dx * dx + dy * dy; if (!L) continue;
          if (Math.abs((dx * dir[0] + dy * dir[1]) / Math.sqrt(L)) < SH_COS) continue;
          const u = Math.max(0, Math.min(1, ((p[0] - sg.a[0]) * dx + (p[1] - sg.a[1]) * dy) / L));
          const q = [sg.a[0] + u * dx, sg.a[1] + u * dy], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
          if (d < bd) { bd = d; best = { id, q }; }
        }
      }
      return best;
    };
    // серии от true (дупки до SH_GAP точки се запълват), поне SH_MIN м
    const runsOf = (flag, X) => {
      flag = flag.slice();
      for (let i = 1; i < flag.length - 1; i++) {
        if (flag[i] || !flag[i - 1]) continue;
        let j = i; while (j < flag.length && !flag[j] && j - i < SH_GAP) j++;
        if (j < flag.length && flag[j]) for (let k = i; k < j; k++) flag[k] = true;
      }
      const runs = []; let r0 = -1;
      for (let i = 0; i <= flag.length; i++) {
        if (i < flag.length && flag[i]) { if (r0 < 0) r0 = i; continue; }
        if (r0 >= 0) {
          let len = 0; for (let k = r0 + 1; k < i; k++) len += Math.hypot(X[k][0] - X[k - 1][0], X[k][1] - X[k - 1][1]);
          if (len >= SH_MIN && i - r0 >= 3) runs.push([r0, i - 1]);
          r0 = -1;
        }
      }
      return runs;
    };
    const out = [];
    const pcs = [];
    trails.forEach((t) => colorPieces(t).forEach((pc) => pcs.push({ t, color: pc.color, coords: pc.coords })));
    pcs.sort((x, y) => x.t.n - y.t.n);
    pcs.forEach(({ t, color: col, coords }) => {
      // точки през ~15 м + посока във всяка точка
      const P = [coords[0]];
      for (let i = 1; i < coords.length; i++) {
        const A = coords[i - 1], B = coords[i], a = xy(A), b = xy(B);
        const st = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / SH_STEP));
        for (let k = 1; k <= st; k++) P.push([A[0] + (B[0] - A[0]) * k / st, A[1] + (B[1] - A[1]) * k / st]);
      }
      const X = P.map(xy);
      const D = X.map((x, i) => {
        const a = X[Math.max(0, i - 2)], b = X[Math.min(X.length - 1, i + 2)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        return [dx / L, dy / L];
      });
      const hits = X.map((x, i) => nearCanon(x, D[i], t.n, SH_SAME));
      const own = (s0, s1) => {
        if (s1 <= s0) return;
        const chain = chains.length; chains.push([]);
        for (let k = s0 + 1; k <= s1; k++) addCanon(X[k - 1], X[k], t, chain, col);
      };
      const mark = (id) => { const c = cs[id].cols; if (!c.some((x) => x.c === col)) c.push({ c: col, t }); };
      let from = 0;
      runsOf(hits.map(Boolean), X).forEach(([a, b]) => {
        const qs = [];
        let prev = null;
        for (let k = a; k <= b; k++) {
          const h = hits[k] || nearCanon(X[k], D[k], t.n, SH_LOOSE);
          if (!h) continue;
          qs.push(h.q);
          mark(h.id);
          // прескочени отсечки от същата линия между две поредни точки също получават цвета
          const p = prev != null ? cs[prev] : null, c = cs[h.id];
          if (p && p.chain === c.chain && Math.abs(p.idx - c.idx) <= 8) {
            const ch = chains[c.chain]; for (let m = Math.min(p.idx, c.idx); m <= Math.max(p.idx, c.idx); m++) mark(ch[m]);
          }
          prev = h.id;
        }
        // влизане/излизане от общата линия – плавна плътна връзка в своя цвят: собствената линия свършва ~30 м
        // преди сливането и се свързва по диагонал с общата линия малко след него (и обратно при разделянето)
        const a2 = a > 0 ? Math.max(from, a - 2) : a, b2 = b < P.length - 1 ? Math.min(P.length - 1, b + 2) : b;
        own(from, a2);
        if (qs.length && a > 0) out.push({ t, color: col, coords: [P[a2], ll(qs[Math.min(qs.length - 1, 1)])], w: SH_W, alt: 0 });
        if (qs.length && b < P.length - 1) out.push({ t, color: col, coords: [ll(qs[Math.max(0, qs.length - 2)]), P[b2]], w: SH_W, alt: 0 });
        from = b2;
      });
      own(from, P.length - 1);
    });
    // реже линия (в метри) на поредни парчета с дължина len
    const cutAlt = (pts, len) => {
      const res = []; let cur = [pts[0]], acc = 0;
      for (let i = 1; i < pts.length; i++) {
        let a = pts[i - 1]; const b = pts[i];
        let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (acc + d >= len) {
          const f = (len - acc) / d, m = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          cur.push(m); res.push(cur); cur = [m]; a = m; d -= len - acc; acc = 0;
        }
        acc += d; cur.push(b);
      }
      if (cur.length > 1 && acc > 0.5) res.push(cur);
      return res;
    };
    // общите отсечки → линии: поредни отсечки с еднакъв набор цветове се свързват в една линия
    chains.forEach((ch) => {
      let g = null;
      const flush = () => {
        if (!g) return;
        const coords = g.pts.map(ll);
        const base = g.cols[0];
        out.push({ t: base.t, color: base.c, coords, w: SH_W, alt: 0 });
        if (g.cols.length > 1) ALT_BANDS.forEach(([, , len], bi) => cutAlt(g.pts, len).forEach((piece, i) => {
          const x = g.cols[i % g.cols.length];
          if (x !== base) out.push({ t: x.t, color: x.c, coords: piece.map(ll), w: SH_W, alt: bi + 1 });
        }));
        g = null;
      };
      ch.forEach((id) => {
        const sg = cs[id], key = sg.cols.map((x) => x.c).join('|');
        if (g && g.key === key) { g.pts.push(sg.b); return; }
        flush(); g = { key, cols: sg.cols, pts: [sg.a, sg.b] };
      });
      flush();
    });
    // по-леки данни, без видима разлика: излишните точки по правите (през ~15 м) се махат (отклонение < 0,5 м),
    // а координатите се закръглят до 6 знака (~0,1 м)
    const slim = (coords) => {
      const X = coords.map(xy), keep = new Array(X.length).fill(false);
      keep[0] = keep[X.length - 1] = true;
      const st = [[0, X.length - 1]];
      while (st.length) {
        const [a, b] = st.pop(); if (b - a < 2) continue;
        const dx = X[b][0] - X[a][0], dy = X[b][1] - X[a][1], L = Math.hypot(dx, dy) || 1e-9;
        let mi = -1, md = 0.5;
        for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * (X[i][0] - X[a][0]) - dx * (X[i][1] - X[a][1])) / L; if (d > md) { md = d; mi = i; } }
        if (mi >= 0) { keep[mi] = true; st.push([a, mi], [mi, b]); }
      }
      return coords.filter((_, i) => keep[i]).map((c) => [Math.round(c[0] * 1e6) / 1e6, Math.round(c[1] * 1e6) / 1e6]);
    };
    out.forEach((x) => { if (x.coords.length > 2) x.coords = slim(x.coords); else x.coords = x.coords.map((c) => [Math.round(c[0] * 1e6) / 1e6, Math.round(c[1] * 1e6) / 1e6]); });
    return { single: out, shared: [] };
  }
  const shareCache = new Map();   // изчислените общи участъци за даден набор пътеки
  /* Изчислението на общите участъци е тежко (на телефон ~1 сек.), затова върви в отделна нишка (Web Worker),
     за да не спира зареждането и местенето на картата. Докато се смята, пътеките се показват като цели линии. */
  let shareWorker = null, shareJob = 0;
  const shareWaiting = new Map();
  function getShareWorker() {
    if (shareWorker !== null) return shareWorker;
    try {
      // константите на splitShared (ако се добави нова – добави я и тук; при липса Worker-ът гърми и се смята тук, на място)
      const consts = 'const ALT_BANDS = ' + JSON.stringify(ALT_BANDS) + ', SH_SAME = ' + SH_SAME + ', SH_LOOSE = ' + SH_LOOSE + ', SH_STEP = ' + SH_STEP +
        ', SH_MIN = ' + SH_MIN + ', SH_COS = ' + SH_COS + ', SH_W = ' + SH_W + ', SH_GAP = ' + SH_GAP + ';\n';
      const src = consts + colorPieces.toString() + '\n' + splitShared.toString() + '\n' +
        'onmessage = (e) => { const { id, trails } = e.data; let out = null;' +
        ' try { const r = splitShared(trails); out = r.single.map((x) => ({ n: x.t.n, color: x.color, coords: x.coords, off: x.off || 0, w: x.w || SH_W, alt: x.alt || 0 })); } catch (err) {}' +
        ' postMessage({ id, out }); };';
      shareWorker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      shareWorker.onmessage = (e) => { const cb = shareWaiting.get(e.data.id); shareWaiting.delete(e.data.id); if (cb) cb(e.data.out); };
      shareWorker.onerror = () => { shareWorker = false; shareWaiting.forEach((cb) => cb(null)); shareWaiting.clear(); };
    } catch (e) { shareWorker = false; }
    return shareWorker;
  }
  function setTrails(map, trails) {
    // всяко цветно парче има свое id (n*1000 + k); properties.n е номерът на пътеката.
    // setFocus осветява всички парчета на пътеката.
    const pieces = {};
    map.getSource('eko-trails').setData({ type: 'FeatureCollection', features: trails.filter((t) => t.coords.length > 1).flatMap((t) =>
      colorPieces(t).map((pc, k) => {
        const id = t.n * 1000 + k; (pieces[t.n] = pieces[t.n] || []).push(id);
        return { type: 'Feature', id, properties: { n: t.n, color: pc.color, status: t.status || 'published', name: t.name },
          geometry: { type: 'LineString', coordinates: pc.coords } };
      })) });
    map._ekoPieces = pieces;
    if (map.getSource('eko-cut')) {
      // изгледът без избрана пътека: единични линии без общите участъци + общите като две успоредни линии
      let res = null;
      const pub = trails.filter((t) => t.coords.length > 1 && t.status !== 'draft');
      const key = pub.map((t) => t.n + ':' + t.color + ':' + t.coords.length + ':' + t.coords[0] + ':' + t.coords[t.coords.length - 1] + ':' + JSON.stringify(t.parts || []) + ':' + JSON.stringify(t.branches || [])).join('|');
      res = shareCache.get(key) || null;
      map._ekoShareJob = 0;   // по-стар незавършен резултат вече не важи
      const wk = res ? null : getShareWorker();
      if (!res && !wk) {   // без Worker (стар браузър) – както досега, направо тук
        try { res = splitShared(pub); shareCache.set(key, res); } catch (e) { console.warn('общи участъци:', e); }
      } else if (!res) {
        const id = ++shareJob; map._ekoShareJob = id;
        const byN = new Map(pub.map((t) => [t.n, t]));
        shareWaiting.set(id, (out) => {
          if (!out) {   // Worker-ът не успя – смятаме тук, както преди
            try { shareCache.set(key, splitShared(pub)); } catch (e) { console.warn('общи участъци:', e); return; }
            if (map._ekoShareJob === id) setTrails(map, trails);
            return;
          }
          const r = { single: out.filter((x) => byN.has(x.n)).map((x) => Object.assign(x, { t: byN.get(x.n) })), shared: [] };
          shareCache.set(key, r); if (shareCache.size > 8) shareCache.delete(shareCache.keys().next().value);
          if (map._ekoShareJob === id) setTrails(map, trails);   // все още са същите пътеки – прерисува се с готовия резултат
        });
        wk.postMessage({ id, trails: pub.map((t) => ({ n: t.n, color: t.color, coords: t.coords, parts: t.parts || [], branches: t.branches || [] })) });
      }
      const drafts = trails.filter((t) => t.coords.length > 1 && t.status === 'draft').flatMap((t) => colorPieces(t).map((pc) => ({ t, color: pc.color, coords: pc.coords })));
      const single = (res ? res.single : pub.flatMap((t) => colorPieces(t).map((pc) => ({ t, color: pc.color, coords: pc.coords })))).concat(drafts);
      map.getSource('eko-cut').setData({ type: 'FeatureCollection', features: single.filter((x) => x.coords.length > 1).map((x) => ({ type: 'Feature',
        properties: { n: x.t.n, color: x.color, status: x.t.status || 'published', off: x.off || 0, w: x.w || SH_W, alt: x.alt || 0 }, geometry: { type: 'LineString', coordinates: x.coords } })) });
    }
    if (focused.length) setFocus(map, focusedN);   // запазва осветяването след смяна на данните
  }
  let focused = [], focusedN = null;   // focused: id-та на парчетата; focusedN: каквото е подадено на setFocus
  // n: номер на пътека, масив от номера (свързани пътеки) или null (без фокус)
  function setFocus(map, n) {
    focused.forEach((id) => map.setFeatureState({ source: 'eko-trails', id }, { selected: false }));
    const on = n !== null && n !== undefined;
    focusedN = on ? n : null;
    const P = map._ekoPieces || {};
    focused = (!on ? [] : Array.isArray(n) ? n : [n]).flatMap((x) => P[x] || [x * 1000]);
    focused.forEach((id) => map.setFeatureState({ source: 'eko-trails', id }, { selected: true }));
    // без фокус: видими са "изрязаните" линии + общите участъци; с фокус: пълните линии (избраната ярка, другите бледи)
    const cut = !!map.getLayer('eko-c-halo');
    const op = !on ? (cut ? 0 : 1) : ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0.15];
    ['eko-case', 'eko-halo', 'eko-line', 'eko-draft'].forEach((l) => map.setPaintProperty(l, 'line-opacity', op));
    if (cut) ['eko-c-case', 'eko-c-halo', ...ALT_BANDS.map((b, i) => 'eko-c-alt' + i), 'eko-c-line', 'eko-c-draft'].forEach((l) => map.setPaintProperty(l, 'line-opacity', on ? 0 : 1));
    // при избрана пътека общите участъци се скриват, за да се вижда само нейната маркировка
    map.setPaintProperty('eko-dim', 'fill-opacity', !on ? 0 : 0.5);
  }

  // елементи на маркерите
  // label – дискретен надпис над иконката (името на обекта или вида му)
  function poiEl(type, label) {
    const el = document.createElement('div'), txt = label || POI[type].name;
    el.className = 'eko-poi'; el.title = txt; el.innerHTML = POI[type].svg + '<span class="eko-poi-lbl" aria-hidden="true">' + esc(txt) + '</span>';
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', txt);
    return el;
  }
  // kind: 'start' | 'finish' | 'label' – само текст, без иконки
  function flagEl(kind, text) {
    const el = document.createElement('div');
    el.className = 'eko-flag ' + kind;
    el.innerHTML = '<span class="pill">' + esc(text) + '</span><span class="stem"></span><span class="dot"></span>';
    return el;
  }
  // карта със снимка до точка; anchor = HTML на самата точка (номер, иконка или нищо при Старт/Финиш)
  /* кредит за снимка: "Кредит: сайт" — ако е линк, показва само домейна */
  function creditInfo(c) {
    c = String(c || '').trim(); if (!c) return null;
    let url = null, label = c;
    if (/^https?:\/\//i.test(c) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(c)) {
      url = /^https?:/i.test(c) ? c : 'https://' + c;
      try { label = new URL(url).hostname.replace(/^www\./, ''); } catch { url = null; }
    }
    return { url, label };
  }
  function creditHtml(c, asText) {
    const k = creditInfo(c); if (!k) return '';
    const v = k.url && !asText ? '<a href="' + esc(k.url) + '" target="_blank" rel="nofollow noopener">' + esc(k.label) + '</a>' : esc(k.label);
    return '<small class="eko-credit">Кредит: ' + v + '</small>';
  }
  /* източници на информацията за пътеката: по един на ред; линк → само домейнът */
  function sourcesHtml(text, tag) {
    const list = String(text || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
    if (!list.length) return '';
    return '<div class="eko-sources"><' + (tag || 'h3') + '>' + (list.length > 1 ? 'Източници' : 'Източник') + '</' + (tag || 'h3') + '><ul>' +
      list.map((c) => {
        const k = creditInfo(c);
        return '<li>' + (k.url ? '<a href="' + esc(k.url) + '" target="_blank" rel="nofollow noopener">' + esc(k.label) + '</a>' : esc(c)) + '</li>';
      }).join('') + '</ul></div>';
  }
  function cardEl(o) {
    const el = document.createElement('div');
    el.className = 'eko-spot ' + (o.side === 'l' ? 'l' : 'r') + (o.extra ? ' ' + o.extra : '');
    const photo = o.photo_url ? '<img src="' + esc(o.photo_url) + '" alt="">' : 'Снимка';
    el.innerHTML = '<button type="button" class="eko-card" aria-label="' + esc(o.title) + '">' +
      '<div class="eko-photo">' + photo + '</div><div class="eko-text"><b>' + esc(o.title) + '</b>' +
      (o.text ? '<span>' + esc(o.text) + '</span>' : '') + '</div></button>' + (o.anchor || '');   // кредитът се показва при отваряне на снимката, не в картата
    return el;
  }
  function spotEl(p, i) {
    return cardEl({ side: p.side, photo_url: p.photo_url, title: (i + 1) + '. ' + p.name, text: p.text, credit: p.credit,
      anchor: '<span class="eko-pin" aria-hidden="true">' + (i + 1) + '</span>' });
  }

  /* ---------- галерия ---------- */
  // heading: 'h2' на страницата на пътеката, 'h3' в панела
  function galleryHtml(t, heading) {
    if (!t.gallery || !t.gallery.length) return '';
    const h = heading || 'h3';
    return '<div class="eko-gallery"><' + h + '>Снимки</' + h + '><div class="eko-gal-grid">' + t.gallery.map((g, i) =>
      '<button type="button" class="eko-gal-item" data-gi="' + i + '" aria-label="Отвори снимка ' + (i + 1) + '">' +
      '<img src="' + esc(g.url) + '" alt="' + esc(g.caption || ((t.altPrefix || (t.trailType === 'ekopateka' ? 'Снимка от екопътека ' : 'Снимка от маршрут ')) + t.name)) + '" loading="lazy"></button>').join('') + '</div></div>';
  }
  let lb = null;
  function openLightbox(items, start) {
    if (!lb) {
      lb = document.createElement('div');
      lb.className = 'eko-lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Снимки');
      lb.innerHTML = '<button type="button" class="eko-lb-x" aria-label="Затвори">×</button>' +
        '<button type="button" class="eko-lb-prev" aria-label="Предишна">‹</button><figure><img alt=""><figcaption></figcaption><div class="eko-lb-credit"></div></figure>' +
        '<button type="button" class="eko-lb-next" aria-label="Следваща">›</button><span class="eko-lb-n"></span>';
      document.body.appendChild(lb);
    }
    let i = start;
    const img = lb.querySelector('img'), cap = lb.querySelector('figcaption'), n = lb.querySelector('.eko-lb-n');
    const show = () => {
      const g = items[i]; img.src = g.url; img.alt = g.caption || ''; cap.textContent = g.caption || '';
      lb.querySelector('.eko-lb-credit').innerHTML = creditHtml(g.credit);
      n.textContent = (i + 1) + ' / ' + items.length;
      lb.querySelector('.eko-lb-prev').hidden = lb.querySelector('.eko-lb-next').hidden = items.length < 2;
    };
    const close = () => { lb.hidden = true; document.removeEventListener('keydown', onKey); };
    const step = (d) => { i = (i + d + items.length) % items.length; show(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); };
    lb.onclick = (e) => {
      if (e.target.closest('.eko-lb-prev')) step(-1);
      else if (e.target.closest('.eko-lb-next')) step(1);
      else if (e.target.closest('.eko-lb-x') || e.target === lb) close();
    };
    // плъзгане с пръст на телефон
    let x0 = null;
    lb.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
    lb.ontouchend = (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); x0 = null; };
    document.addEventListener('keydown', onKey);
    lb.hidden = false; show();
    lb.querySelector('.eko-lb-x').focus();
  }
  function bindGallery(root, t, onOpen) {
    root.querySelectorAll('.eko-gal-item').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.gi); openLightbox(t.gallery, i); if (onOpen) onOpen(i);
    }));
  }

  // точка по средата на линията (по дължина) — за етикета с името
  function midPoint(coords) {
    if (coords.length < 2) return coords[0];
    const seg = []; let total = 0;
    for (let i = 1; i < coords.length; i++) {
      const dx = (coords[i][0] - coords[i - 1][0]) * Math.cos(coords[i][1] * Math.PI / 180), dy = coords[i][1] - coords[i - 1][1];
      const l = Math.hypot(dx, dy); seg.push(l); total += l;
    }
    let half = total / 2;
    for (let i = 0; i < seg.length; i++) {
      if (half <= seg[i]) { const k = seg[i] ? half / seg[i] : 0; const a = coords[i], b = coords[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
      half -= seg[i];
    }
    return coords[coords.length - 1];
  }
  // етикети с имената на пътеките върху картата; onPick(t) при клик; връща { remove, show(bool) }
  // табелки с имената: отдалеч (под TAG_Z) са скрити, за да не претрупват картата;
  // при посочване на пътека с мишката табелката ѝ се показва веднага
  const TAG_Z = 13;
  function nameTags(map, trails, onPick) {
    const byN = {};
    const ms = trails.filter((t) => t.coords.length > 1).map((t) => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'eko-tag';
      // съкращенията (х., р., в., яз. …) не се откъсват от думата след тях при пренасяне на нов ред
      el.innerHTML = '<i style="background:' + t.color + '"></i><span>' + esc(t.name).replace(/(^|[\s(])(х|р|в|яз|п|м|с|гр|кв|м-ст|ез)\. /gi, '$1$2.\u00a0').replace(/ ([–—-]) /g, '\u00a0$1 ') + '</span>';
      el.setAttribute('aria-label', 'Отвори ' + t.name);
      el.addEventListener('click', (e) => { e.stopPropagation(); if (onPick) onPick(t); });
      const m = sleepy(new maplibregl.Marker({ element: el, anchor: 'left', offset: [10, 0] }).setLngLat(midPoint(t.coords)), () => map.getZoom() < 11.5).addTo(map);
      byN[t.n] = el;
      m._eko = t;
      return m;
    });
    // на телефон: табелката застава на мястото от пътеката, което е най-близо до центъра на екрана
    // (там, където си приближил), а не в средата на цялата пътека, която може да е извън екрана
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    // централен квадрат на екрана: етикет вътре в него не се мести
    const inCenter = (m) => {
      const r = map.getContainer().getBoundingClientRect(), side = Math.min(r.width, r.height) * 0.7;
      const p = map.project(m.getLngLat());
      return Math.abs(p.x - r.width / 2) <= side / 2 && Math.abs(p.y - r.height / 2) <= side / 2;
    };
    const place = (all) => {
      if (!touch || map.getZoom() < TAG_Z) return false;
      const c = map.getCenter(), b = map.getBounds(), kx = Math.cos(c.lat * Math.PI / 180);
      let moved = false;
      ms.forEach((m) => {
        if (!all && inCenter(m)) return;   // още е в средата на екрана – остава на мястото си
        moved = true;
        const pts = m._eko.coords;
        let best = null, bd = Infinity;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], q = pts[i], dx = (q[0] - a[0]) * kx, dy = q[1] - a[1], L = dx * dx + dy * dy;
          const u = L ? Math.max(0, Math.min(1, (((c.lng - a[0]) * kx) * dx + (c.lat - a[1]) * dy) / L)) : 0;
          const p = [a[0] + u * (q[0] - a[0]), a[1] + u * (q[1] - a[1])], d = ((p[0] - c.lng) * kx) ** 2 + (p[1] - c.lat) ** 2;
          if (d < bd) { bd = d; best = p; }
        }
        m.setLngLat(best && b.contains(best) ? best : midPoint(pts));
      });
      return moved;
    };
    // без застъпване: етикетите се нареждат един по един (първо най-близките до центъра);
    // ако място няма, етикетът се пробва от другата страна / над / под линията, иначе се скрива
    const GAP = 6;
    const declutter = () => {
      if (map.getZoom() < TAG_Z) return;
      const box = map.getContainer().getBoundingClientRect(), c = map.project(map.getCenter());
      // забележителностите (иконка + име) и хижите са заети места – името на пътеката не ляга до тях
      const taken = [];
      const blocked = [...lmBoxes(map), ...hutBoxes(map)].map((t) => ({ x: t.x - 8, y: t.y - 8, w: t.w + 16, h: t.h + 16 }));
      const items = ms.map((m) => {
        const el = m.getElement(); el.classList.remove('eko-tag-off');
        const p = map.project(m.getLngLat());
        return { m, el, p, d: (p.x - c.x) ** 2 + (p.y - c.y) ** 2 };
      }).filter((x) => x.el.style.display !== 'none').sort((a, b) => a.d - b.d);
      items.forEach(({ m, el, p }) => {
        const w = el.offsetWidth, h = el.offsetHeight;
        const tries = [[10, 0], [-w - 10, 0], [10, -h - 4], [10, h + 4], [-w - 10, -h - 4], [-w - 10, h + 4]];
        const fits = (o) => {
          const r = { x: p.x + o[0], y: p.y + o[1] - h / 2, w, h };
          if (r.x < 0 || r.y < 0 || r.x + w > box.width || r.y + h > box.height) return false;
          return !overlaps(r, taken, GAP) && !overlaps(r, blocked, 0) ? r : false;
        };
        let ok = null, off = tries[0];
        for (const o of tries) { const r = fits(o); if (r) { ok = r; off = o; break; } }
        if (ok) { taken.push(ok); m.setOffset(off); }
        else { el.classList.add('eko-tag-off'); m.setOffset(tries[0]); }
      });
    };
    // пренареждане само когато има нужда: смяна на мащаба или етикет, излязъл от централния квадрат
    let lastZ = null;
    const relayout = () => {
      const z = map.getZoom(), zoomed = lastZ === null || Math.abs(z - lastZ) > 0.3 || (lastZ < TAG_Z) !== (z < TAG_Z);
      const moved = place(zoomed);
      if (zoomed || moved) { lastZ = z; requestAnimationFrame(declutter); }
    };
    map.on('moveend', relayout); relayout();
    // забележителностите идват по-късно (или се показват/скриват с мащаба) – пренареждане
    const reLm = whenStill(map, declutter);
    map.on('eko-lm', reLm);
    const box = map.getContainer();
    const onZoom = () => box.classList.toggle('eko-tags-far', map.getZoom() < TAG_Z);
    let peek = null;
    const setPeek = (el) => { if (peek === el) return; if (peek) peek.classList.remove('peek'); peek = el; if (el) el.classList.add('peek'); };
    // името при посочване – чак от мащаб 11.5 (отдалеч само пречи)
    const onMove = (e) => setPeek(map.getZoom() >= 11.5 ? byN[trailN(e.features[0])] || null : null);
    const onLeave = () => setPeek(null);
    map.on('zoom', onZoom); onZoom();
    // показване на името при посочване – само с мишка: на телефон (iPhone) поява на съдържание при "посочване"
    // кара първото докосване да се брои само за посочване и пътеката се избира чак с второ докосване
    const canHover = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (canHover && map.getLayer('eko-hit')) { map.on('mousemove', 'eko-hit', onMove); map.on('mouseleave', 'eko-hit', onLeave); }
    return {
      remove: () => {
        ms.forEach((m) => m.remove());
        map.off('zoom', onZoom); map.off('moveend', relayout); map.off('eko-lm', reLm); map.off('mousemove', 'eko-hit', onMove); map.off('mouseleave', 'eko-hit', onLeave);
      },
      show: (on) => ms.forEach((m) => { m.getElement().style.display = on ? '' : 'none'; })
    };
  }


  // всички маркери на избрана пътека; връща функция за махане
  function showMarkers(map, t, onSpot) {
    const ms = [];
    const add = (el, at, anchor) => ms.push(new maplibregl.Marker({ element: el, anchor: anchor || 'center' }).setLngLat(at).addTo(map));
    // снимките на всички карти (акценти, обекти, старт/финиш) – за голям изглед с кредит
    const photos = [];
    const addPhoto = (el, url, title, text, credit) => { if (!url) return; el.dataset.ph = photos.length; photos.push({ url, caption: title + (text ? ' – ' + text : ''), credit: credit || '' }); };
    // докосване на картата със снимка – веднага отваря снимката на голям екран;
    // докосване на точката – избира акцента (и отваря картата му, ако е свита)
    const wire = (el, onFirst) => el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest('.eko-card') && el.dataset.ph != null) { openLightbox(photos, Number(el.dataset.ph)); return; }
      document.querySelectorAll('.eko-spot').forEach((m) => { m.classList.toggle('front', m === el); if (m !== el) m.classList.remove('show'); });
      if (el.classList.contains('mini')) el.classList.add('show');
      if (onFirst) onFirst();
    });
    const front = (el) => wire(el);
    t.pois.forEach((p) => {
      if (!p.photo_url) { add(poiEl(p.type, p.name), p.at); return; }
      // обект със снимка: карта до иконката
      const el = cardEl({ side: p.side, photo_url: p.photo_url, title: p.name || POI[p.type].name, text: p.text, credit: p.credit,
        anchor: '<span class="eko-poi" role="img" aria-label="' + POI[p.type].name + '">' + POI[p.type].svg + '</span>' });
      addPhoto(el, p.photo_url, p.name || POI[p.type].name, p.text, p.credit);
      front(el); add(el, p.at);
    });
    [['start', t.coords[0]], ['finish', t.coords[t.coords.length - 1]]].forEach(([k, at]) => {
      const f = t[k];
      if (f.show && f.text) add(flagEl(k, f.text), at, 'bottom');
      if (f.photo_url) {
        const el = cardEl({ side: f.side, photo_url: f.photo_url, title: f.text || (k === 'start' ? 'Старт' : 'Финиш'), text: f.ptext, credit: f.credit, extra: 'flagcard' });
        addPhoto(el, f.photo_url, f.text || (k === 'start' ? 'Старт' : 'Финиш'), f.ptext, f.credit);
        front(el); add(el, at);
      }
    });
    t.labels.forEach((l) => add(flagEl('label', l.text), l.at, 'bottom'));
    t.spots.forEach((p, i) => {
      const el = spotEl(p, i);
      addPhoto(el, p.photo_url, (i + 1) + '. ' + p.name, p.text, p.credit);
      wire(el, () => { if (onSpot) onSpot(p, i); });
      add(el, p.at);
    });
    // без застъпване: точките/иконките/флагчетата винаги се виждат; картите със снимки се пробват на своята страна,
    // после на другата, а ако пак застъпват нещо – се свиват до точката си (докосване я отваря)
    const declutter = () => {
      const taken = [], cards = [];
      const rectOf = (node) => { const r = node.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
      // нещата на същата точка като картата (напр. иконка на обект на финиша) не ѝ пречат
      const hit = (r, c) => taken.some((t) => !(c && Math.abs(t.x + t.w / 2 - c.x) < 24 && Math.abs(t.y + t.h / 2 - c.y) < 24) &&
        r.x < t.x + t.w + 4 && r.x + r.w + 4 > t.x && r.y < t.y + t.h + 4 && r.y + r.h + 4 > t.y);
      ms.forEach((m) => {
        const el = m.getElement();
        if (el.classList.contains('eko-flag')) { const r = rectOf(el.querySelector('.pill')); if (r) taken.push(r); return; }
        if (el.classList.contains('eko-spot')) {
          el._wasShow = el.classList.contains('show');   // отворена с докосване – остава отворена и след приближаването
          el.classList.remove('mini', 'show');
          const pin = el.querySelector('.eko-pin, .eko-poi');
          const r = pin ? rectOf(pin) : null; if (r) taken.push(r);
          if (el.querySelector('.eko-card')) cards.push(el);
          return;
        }
        const r = rectOf(el); if (r) taken.push(r);
      });
      cards.forEach((el) => {
        if (!el.dataset.side0) el.dataset.side0 = el.classList.contains('l') ? 'l' : 'r';
        const card = el.querySelector('.eko-card'), first = el.dataset.side0, other = first === 'l' ? 'r' : 'l';
        const a = el.getBoundingClientRect(), c = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
        for (const side of [first, other]) {
          el.classList.toggle('l', side === 'l'); el.classList.toggle('r', side === 'r');
          const r = rectOf(card);
          if (r && !hit(r, c)) { taken.push(r); return; }
        }
        el.classList.toggle('l', first === 'l'); el.classList.toggle('r', first === 'r');
        el.classList.add('mini');
        if (el._wasShow) el.classList.add('show');
      });
    };
    const run = () => requestAnimationFrame(declutter);
    // клик другаде по картата затваря отворената свита карта
    const closeAll = () => document.querySelectorAll('.eko-spot.show').forEach((m) => m.classList.remove('show'));
    map.on('zoomend', run); map.on('click', closeAll); run();
    ms.forEach((m) => m.getElement().querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', run, { once: true }); }));
    // надписите над обектите не се застъпват с флагчетата, другите иконки, забележителностите и помежду си:
    // над иконката → под нея → скрит
    const poiLbl = () => {
      const box = map.getContainer().getBoundingClientRect(), rel = (r) => ({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height });
      const taken = [...lmBoxes(map), ...hutBoxes(map)];
      map.getContainer().querySelectorAll('.eko-flag .pill, .eko-poi, .eko-tag:not(.eko-tag-off)').forEach((el) => {
        const r = el.getBoundingClientRect(); if (r.width && r.height) taken.push({ ...rel(r), el });
      });
      ms.map((m) => m.getElement()).filter((el) => el.classList.contains('eko-poi')).forEach((el) => {
        const lb = el.querySelector('.eko-poi-lbl'); if (!lb) return;
        el.classList.remove('lbl-below', 'lbl-off');
        for (const below of [false, true]) {
          el.classList.toggle('lbl-below', below);
          const r = rel(lb.getBoundingClientRect());
          if (!overlaps(r, taken.filter((t) => t.el !== el), 3)) { taken.push(r); return; }
        }
        el.classList.remove('lbl-below'); el.classList.add('lbl-off');
      });
    };
    const poiLblSoon = whenStill(map, poiLbl);
    map.on('moveend', poiLblSoon); map.on('eko-lm', poiLblSoon); poiLblSoon(); setTimeout(poiLblSoon, 400);
    return () => { map.off('zoomend', run); map.off('click', closeAll); map.off('moveend', poiLblSoon); map.off('eko-lm', poiLblSoon); ms.forEach((m) => m.remove()); };
  }

  // маркировка: бяло – цвят – бяло (български стандарт)
  function markSwatch(m) {
    if (!m.hex) return '<span class="eko-mark none" aria-hidden="true"></span>';
    return '<span class="eko-mark" aria-hidden="true"><i style="background:' + m.hex + '"></i></span>';
  }
  function markingHtml(t) {
    // сезонът се показва само когато има маркировка
    const marked = t.marking.some((id) => id !== 'Без маркировка');
    const seasons = (marked ? t.markingSeason || [] : []).map((id) => SEASONS.find((x) => x.id === id)).filter(Boolean);
    if (!t.marking.length && !t.markingNote && !seasons.length) return '';
    const items = t.marking.map((id) => MARKING.find((x) => x.id === id));
    return '<div class="eko-marking"><h3>Маркировка</h3>' +
      (seasons.length ? '<div class="eko-season">' + seasons.map((x) => '<span>' + x.icon + esc(x.id) + ' маркировка</span>').join('') + '</div>' : '') +
      (items.length ? '<div class="eko-mark-row">' + items.map((m) => '<span class="eko-mark-item">' + markSwatch(m) + esc(m.id) + '</span>').join('') + '</div>' : '') +
      (t.markingNote ? '<p class="eko-mark-note">' + esc(t.markingNote) + '</p>' : '') + '</div>';
  }

  // линк за навигация до началото на пътеката
  function directionsHtml(t) {
    const c = t.coords && t.coords[0]; if (!c) return '';
    const url = 'https://www.google.com/maps/dir/?api=1&destination=' + c[1].toFixed(6) + ',' + c[0].toFixed(6);
    return '<a class="eko-dir" href="' + url + '" target="_blank" rel="noopener">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8-8-2Z"/></svg>Как да стигна до началото</a>';
  }
  /* ---------- „Обърнат старт“: от коя точка да започне маршрутът ---------- */
  // двата края с имена: надписът на старта/финиша, а ако е общ („Старт“, „Финиш“, „Паркинг“) – името от маршрута
  function endPoints(t) {
    const c = t.coords, first = c[0], last = c[c.length - 1];
    const seg = String(t.name || '').replace(/^\s*(екопътека|екомаршрут)\s*[:\-–]?\s*/i, '').split(/\s*[–—]\s*|\s+-\s*|\s*-\s+/).map((x) => x.trim()).filter(Boolean);
    const nameOf = (kind, fallback) => {
      const f = t[kind] || flagOf(Array.isArray(t.pois) ? t.pois : [], kind), txt = String(f.text || '').trim();
      return /^(старт|финиш|паркинг)?$/i.test(txt) ? fallback : txt;
    };
    const dx = (first[0] - last[0]) * Math.cos(first[1] * Math.PI / 180) * 111320, dy = (first[1] - last[1]) * 110570;
    return {
      a: { name: nameOf('start', seg.length > 1 ? seg[0] : 'Начална точка'), at: first },
      b: { name: nameOf('finish', seg.length > 1 ? seg[seg.length - 1] : 'Крайна точка'), at: last },
      loop: Math.hypot(dx, dy) < 150   // кръгов маршрут – няма какво да се избира
    };
  }
  // Отваря избора и връща true; false = няма избор (без тага или кръгов маршрут) и линкът работи както обикновено.
  // onPick('start' | 'finish') – за анализите
  function chooseStart(t, onPick) {
    if (!t.reversible || !t.coords || t.coords.length < 2 || !window.HTMLDialogElement) return false;
    const p = endPoints(t);
    if (p.loop) return false;
    const opt = (kind, x, note) => '<a class="eko-from-opt" data-from="' + kind + '" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + x.at[1].toFixed(6) + ',' + x.at[0].toFixed(6) + '" target="_blank" rel="noopener">' +
      '<span><b>' + esc(x.name) + '</b><small>' + note + '</small></span>' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 21 3l-8 18-2-8-8-2Z"/></svg></a>';
    const d = document.createElement('dialog');
    d.className = 'eko-from'; d.setAttribute('aria-labelledby', 'eko-from-h');
    d.innerHTML = '<div class="eko-from-in"><button type="button" class="eko-from-x" aria-label="Затвори">×</button>' +
      '<h2 id="eko-from-h">Откъде искате да започнете?</h2><p>Маршрутът може да се мине и в двете посоки.</p>' +
      opt('start', p.a, 'Обичайното начало') + opt('finish', p.b, 'В обратна посока') + '</div>';
    d.addEventListener('close', () => d.remove());
    d.addEventListener('keydown', (e) => e.stopPropagation());   // Esc затваря само избора, не и панела на картата
    d.addEventListener('click', (e) => {
      const a = e.target.closest('.eko-from-opt');
      if (a) { if (onPick) onPick(a.dataset.from); setTimeout(() => d.close(), 0); }
      else if (e.target === d || e.target.closest('.eko-from-x')) d.close();
    });
    document.body.appendChild(d); d.showModal();
    return true;
  }
  function infoHtml(t) {
    let h = markingHtml(t);   // навигацията до старта е бутонът долу в панела
    if (t.about) h += '<div><h3>За маршрута</h3><p>' + esc(t.about) + '</p></div>';
    if (t.terrain) h += '<div><h3>Терен</h3><p>' + esc(t.terrain) + '</p></div>';
    // ред с „## “ отпред е подзаглавие – същото като в api/trail.js
    if (t.see) h += '<div><h3>Какво ще видите</h3>' + t.see.trim().split(/^## +(.+)$/m).map((x, i) => (i % 2 ? '</div><div><h3>' + esc(x.trim()) + '</h3>' : x.trim() ? '<p>' + esc(x.trim()) + '</p>' : '')).join('') + '</div>';
    return h;
  }

  /* ---------- прогноза за времето (Open-Meteo, CC BY 4.0) ---------- */
  // тегли се от браузъра на посетителя само при отворена пътека; пази се ~1 час в браузъра
  const WX = [[[0], '☀️', 'Ясно'], [[1], '🌤️', 'Предимно ясно'], [[2], '⛅', 'Разкъсана облачност'], [[3], '☁️', 'Облачно'],
    [[45, 48], '🌫️', 'Мъгла'], [[51, 53, 55, 56, 57], '🌦️', 'Ръмеж'], [[61, 63, 65, 66, 67], '🌧️', 'Дъжд'], [[71, 73, 75, 77], '🌨️', 'Сняг'],
    [[80, 81, 82], '🌦️', 'Превалявания'], [[85, 86], '🌨️', 'Снеговалеж'], [[95, 96, 99], '⛈️', 'Гръмотевици']];
  const wxOf = (c) => { const w = WX.find((x) => x[0].includes(c)); return w ? { ic: w[1], txt: w[2] } : { ic: '🌡️', txt: '' }; };
  const WX_TEST = [];   // вече не се ползва: прогнозата е за всички пътеки
  const forecastHtml = () => '<div class="eko-wx" data-wx><h3>Прогноза за времето</h3><p class="eko-wx-load">Зарежда…</p></div>';
  // кратък ред с 4 дни (на телефон – в свития панел, без да се отваря „Повече“)
  function forecastMini(el, d) {
    if (!el || !d || !d.time) return;
    const WD = ['Нед', 'Пон', 'Вт', 'Ср', 'Чет', 'Пет', 'Съб'];
    el.innerHTML = d.time.map((iso, i) => '<span><b>' + (i === 0 ? 'Днес' : WD[new Date(iso + 'T12:00:00').getDay()]) + '</b> ' + wxOf(d.weather_code[i]).ic + ' ' + Math.round(d.temperature_2m_max[i]) + '°</span>').join('');
    el.hidden = false; el.scrollLeft = 0;
    const upd = () => el.classList.toggle('end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    el.onscroll = upd; upd();
  }
  async function loadForecast(root, t) {
    const box = root.querySelector('[data-wx]'); if (!box || !t.coords || !t.coords[0]) return;
    const [lng, lat] = t.coords[0];
    const key = 'wx7:' + lat.toFixed(3) + ',' + lng.toFixed(3);
    let d = null;
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 3600e3) d = c.d; } catch (e) {}
    if (!d) {
      try {
        const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(4) + '&longitude=' + lng.toFixed(4) +
          '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max&timezone=Europe%2FSofia&forecast_days=7';
        const r = await fetch(url); if (!r.ok) throw new Error(r.status);
        d = (await r.json()).daily;
        try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
      } catch (e) { box.querySelector('.eko-wx-load').textContent = 'Прогнозата не можа да се зареди.'; return; }
    }
    if (!root.contains(box) || !d || !d.time) return;
    const WD = ['нед', 'пон', 'вт', 'ср', 'чет', 'пет', 'съб'];
    const days = d.time.map((iso, i) => {
      const w = wxOf(d.weather_code[i]), dt = new Date(iso + 'T12:00:00');
            const gust = Math.round(d.wind_gusts_10m_max[i] || 0), rain = d.precipitation_probability_max[i];
      const warn = gust >= 50 || [95, 96, 99].includes(d.weather_code[i]);
      // компактно: ден, иконка, макс/мин; валеж само ако е вероятен; подробностите – при посочване (title)
      const tip = w.txt + ' · валеж ' + (rain == null ? '–' : rain + '%') + ' · вятър ' + Math.round(d.wind_speed_10m_max[i] || 0) + ' км/ч' + (gust >= 50 ? ' · пориви до ' + gust + ' км/ч' : '');
      return '<div class="eko-wx-day' + (warn ? ' warn' : '') + '" title="' + esc(tip) + '"><b>' + (i === 0 ? 'Днес' : WD[dt.getDay()].charAt(0).toUpperCase() + WD[dt.getDay()].slice(1)) + '</b>' +
        '<span class="ic" aria-hidden="true">' + w.ic + '</span><span class="t">' + Math.round(d.temperature_2m_max[i]) + '°<i>' + Math.round(d.temperature_2m_min[i]) + '°</i></span>' +
        (rain >= 40 ? '<span class="r">' + rain + '%</span>' : '') + '</div>';
    }).join('');
    const warnI = d.time.findIndex((x, i) => (d.wind_gusts_10m_max[i] || 0) >= 50 || [95, 96, 99].includes(d.weather_code[i]));
    const warnTxt = warnI < 0 ? '' : '<p class="eko-wx-warn">⚠ ' + (warnI === 0 ? 'Днес' : 'В ' + ['неделя', 'понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота'][new Date(d.time[warnI] + 'T12:00:00').getDay()]) + ': ' +
      ((d.wind_gusts_10m_max[warnI] || 0) >= 50 ? 'пориви до ' + Math.round(d.wind_gusts_10m_max[warnI]) + ' км/ч' : 'гръмотевици') + '</p>';
    // видими са 4 дни; стрелките превъртат напред/назад
    box.innerHTML = '<h3>Прогноза за времето</h3><div class="eko-wx-wrap"><button type="button" class="eko-wx-nav prev" aria-label="Предишни дни" hidden>‹</button>' +
      '<div class="eko-wx-row">' + days + '</div><button type="button" class="eko-wx-nav next" aria-label="Следващи дни">›</button></div>' + warnTxt +
      '<p class="eko-wx-src">обобщено от <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a></p>';
    const row = box.querySelector('.eko-wx-row'), prev = box.querySelector('.prev'), next = box.querySelector('.next');
    const upd = () => { prev.hidden = row.scrollLeft < 4; next.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4; };
    const step = () => (row.firstElementChild ? row.firstElementChild.getBoundingClientRect().width + 4 : 60) * 3;
    prev.addEventListener('click', () => row.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => row.scrollBy({ left: step(), behavior: 'smooth' }));
    row.addEventListener('scroll', upd, { passive: true }); upd();
    return d;
  }

  /* ---------- споделяне ---------- */
  // телефон: системното меню (Viber, Messenger, WhatsApp…); иначе – линкът се копира
  const SHARE_SVG = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M13.5 4.5 21 11l-7.5 6.5v-3.6C8.6 13.9 5.4 16 3.5 20c0-6.2 3.6-10.6 10-11.4Z"/></svg>';   // извита стрелка напред
  function toast(msg) {
    let el = document.getElementById('eko-toast');
    if (!el) { el = document.createElement('div'); el.id = 'eko-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200);
  }
  async function share(data) {   // data: { title, text, url } → 'shared' | 'copied' | 'cancel'
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      try { await navigator.share(data); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    try { await navigator.clipboard.writeText(data.url); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = data.url; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove(); }
    toast('Линкът е копиран'); return 'copied';
  }

  /* ---------- проходимост ---------- */
  const PASS = [
    { id: 'Проходима',        color: '#2F6B4F', bg: '#E2F0E7' },
    { id: 'Трудно проходима', color: '#8A5A00', bg: '#FBEFD9' },
    { id: 'Непроходима',      color: '#B3261E', bg: '#FBE4E1' }
  ];
  const passOf = (id) => PASS.find((p) => p.id === id) || null;
  const fmtDate = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('bg-BG', { day: '2-digit', month: '2-digit', year: 'numeric' }); };

  // блок "Проходимост" + форма "Докладвай проходимост"
  function passHtml(t) {
    const p = passOf(t.passability);
    const last = t.passabilityAt
      ? (t.passabilityBy ? 'Последен отзив: ' + esc(t.passabilityBy) + ' · ' + fmtDate(t.passabilityAt) : 'Обновено: ' + fmtDate(t.passabilityAt))
      : 'Още няма отзиви.';
    return '<div class="eko-pass"><h3>Проходимост</h3>' +
      '<div class="eko-pass-row">' + (p
        ? '<span class="eko-pass-badge" style="color:' + p.color + ';background:' + p.bg + '"><i style="background:' + p.color + '"></i>' + esc(p.id) + '</span>'
        : '<span class="eko-pass-badge none"><i></i>Няма информация</span>') +
      '<span class="eko-pass-last">' + last + '</span></div>' +
      (t.passabilityComment || t.passabilityPhoto ? '<div class="eko-pass-review">' +
        (t.passabilityPhoto ? '<a href="' + esc(t.passabilityPhoto) + '" target="_blank" rel="noopener"><img src="' + esc(t.passabilityPhoto) + '" alt="Снимка от отзив за проходимост" loading="lazy"></a>' : '') +
        (t.passabilityComment ? '<p>„' + esc(t.passabilityComment) + '“</p>' : '') + '</div>' : '') +
      '<button type="button" class="eko-pass-open">Докладвай проходимост</button>' +
      '<form class="eko-pass-form" hidden novalidate>' +
        '<p class="eko-pass-q">Каква беше пътеката, когато мина?</p>' +
        '<div class="eko-pass-opts" role="radiogroup" aria-label="Проходимост">' + PASS.map((x) =>
          '<button type="button" role="radio" aria-checked="false" data-pass="' + x.id + '">' + x.id + '</button>').join('') + '</div>' +
        '<label class="eko-pass-lbl">Твоето име<input type="text" name="name" maxlength="60" autocomplete="name" required></label>' +
        '<label class="eko-pass-lbl">Кратък коментар <span class="opt">(по желание)</span><textarea name="comment" maxlength="300" rows="2" placeholder="напр. Мостът след извора е паднал"></textarea></label>' +
        '<div class="eko-pass-photo"><label class="eko-pass-pick">Добави снимка <span class="opt">(по желание)</span><input type="file" name="photo" accept="image/*" hidden></label>' +
        '<span class="eko-pass-prev" hidden><img alt=""><button type="button" class="eko-pass-rm" aria-label="Махни снимката">×</button></span></div>' +
        '<div class="eko-pass-actions"><button type="submit" class="eko-pass-send">Изпрати</button><button type="button" class="eko-pass-cancel">Отказ</button></div>' +
        '<p class="eko-pass-msg" role="status"></p>' +
      '</form></div>';
  }

  // смалява снимка до макс. 1600 px, WebP (или JPEG, ако браузърът не може WebP)
  async function shrinkImage(file, max) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, (max || 1600) / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const webp = await new Promise((res) => c.toBlob(res, 'image/webp', 0.8));
    if (webp && webp.type === 'image/webp') return webp;
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.8));
  }

  // закача поведението на формата; sb = Supabase клиент, onSent(status) за анализи
  function bindPass(root, t, sb, onSent) {
    const box = root.querySelector('.eko-pass'); if (!box) return;
    const form = box.querySelector('.eko-pass-form'), open = box.querySelector('.eko-pass-open'), msg = box.querySelector('.eko-pass-msg');
    const KEY = 'pohod-report-' + t.uuid;
    let chosen = null, photo = null;
    const pick = form.querySelector('input[name=photo]'), prev = form.querySelector('.eko-pass-prev');
    pick.addEventListener('change', async () => {
      const f = pick.files[0]; pick.value = '';
      if (!f) return;
      try {
        photo = await shrinkImage(f, 1600);
        prev.querySelector('img').src = URL.createObjectURL(photo);
        prev.hidden = false; form.querySelector('.eko-pass-pick').hidden = true;
      } catch (err) { msg.textContent = 'Тази снимка не може да се отвори.'; }
    });
    form.querySelector('.eko-pass-rm').addEventListener('click', () => {
      photo = null; prev.hidden = true; form.querySelector('.eko-pass-pick').hidden = false;
    });
    open.addEventListener('click', () => { form.hidden = false; open.hidden = true; const f = form.querySelector('[data-pass]'); if (f) f.focus(); });
    box.querySelector('.eko-pass-cancel').addEventListener('click', () => { form.hidden = true; open.hidden = false; msg.textContent = ''; });
    form.querySelector('.eko-pass-opts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pass]'); if (!b) return;
      chosen = b.dataset.pass;
      form.querySelectorAll('[data-pass]').forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false'));
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      if (!chosen) { msg.textContent = 'Избери как беше пътеката.'; return; }
      if (name.length < 2) { msg.textContent = 'Напиши името си.'; form.elements.name.focus(); return; }
      try { const last = Number(localStorage.getItem(KEY) || 0); if (Date.now() - last < 6 * 3600 * 1000) { msg.textContent = 'Вече изпрати отзив за тази пътека. Благодарим!'; return; } } catch (err) {}
      const btn = form.querySelector('.eko-pass-send'); btn.disabled = true; msg.textContent = 'Изпращане…';
      try {
        const comment = form.elements.comment.value.trim().slice(0, 300) || null;
        let photo_path = null;
        if (photo) {
          const id = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
          photo_path = 'pending/' + id + (photo.type === 'image/webp' ? '.webp' : '.jpg');
          const up = await sb.storage.from('report-photos').upload(photo_path, photo, { contentType: photo.type });
          if (up.error) throw up.error;
        }
        const { error } = await sb.from('passability_reports').insert({ trail_id: t.uuid, status: chosen, name, comment, photo_path });
        if (error) throw error;
        try { localStorage.setItem(KEY, String(Date.now())); } catch (err) {}
        form.innerHTML = '<p class="eko-pass-thanks">Благодарим! Отзивът ще се появи след одобрение.</p>';
        if (onSent) onSent(chosen);
      } catch (err) {
        msg.textContent = 'Не успяхме да изпратим отзива. Опитай пак след малко.';
        btn.disabled = false;
      }
    });
  }

  // номер на пътеката от кликнат обект на картата
  const trailN = (f) => (f && f.properties && f.properties.n != null ? Number(f.properties.n) : Math.floor(f.id / 1000));
  return { fmtTime, fmtMin, allCoords, gpxOf, inRegion, endPoints, chooseStart, lmShortName, hutFromRow, hutDisplayName, hasHutInfo, setHuts, setHutSel, setArea, hutAt, hutAsLm, hutHtml, bindHutReviews, bindLmReviews, reviewsHtml: hutReviewsHtml, hutKey, starsHtml, sourcesHtml, elevationOf, elevTxt, trailN, creditInfo, creditHtml, LANDMARK, lmFromRow, lmKicker, landmarkEl, landmarkMarkers, landmarkHtml, galleryHtml, bindGallery, openLightbox, midPoint, nameTags, labelLayer, cardEl, MARKING, SEASONS, SHARE_SVG, share, toast, forecastHtml, loadForecast, forecastMini, WX_TEST, directionsHtml, markSwatch, markingHtml, PALETTE, DEFAULT_COLOR, REGIONS, DEFAULT_REGION, regionOf, POI, DEF_FLAG, PASS, passOf, fmtDate, passHtml, bindPass, shrinkImage, esc, fmtKm, fromRow, bounds, addLayers, setTrails, setFocus, poiEl, flagEl, spotEl, showMarkers, infoHtml };
})();
