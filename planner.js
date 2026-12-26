// Планирай маршрут: избираш откъде и докъде (с търсене или с клик по картата) →
// получаваш до 3 варианта по пътеките (OpenRouteService, профил „туризъм пеша“, alternative_routes),
// всеки с дължина, денивелация, време и през кои места минава. GPX и споделяне с линк (?plan=lng,lat;lng,lat&alt=N).
window.PLAN = (() => {
  let map = null, opts = {}, active = false, A = null, B = null, routes = [], sel = 0, busy = false, failed = false, mA = null, mB = null, pick = 'A', loopKm = 8;
  const isLoop = () => A && B && dist(A, B) < 200;   // едно и също място → кръгов маршрут
  const $ = (id) => document.getElementById(id);
  const ACC = '#E0662B';
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dist = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180) * 111320; return Math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * 110570); };

  /* ---------- маршрути ---------- */
  async function fetchRoutes(a, b) {
    const key = (window.EKO_CONFIG || {}).ORS_KEY;
    if (!key) throw new Error('no-key');
    const body = { coordinates: [[a[0], a[1]], [b[0], b[1]]], elevation: true, instructions: false };
    if (dist(a, b) < 95000) body.alternative_routes = { target_count: 3, share_factor: 0.6, weight_factor: 1.8 };
    const r = await fetch('https://api.openrouteservice.org/v2/directions/foot-hiking/geojson', {
      method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error('ors-' + r.status);
    return (await r.json()).features.map((f) => f.geometry.coordinates);
  }
  // кръгов маршрут: OpenRouteService round_trip с желана дължина; 3 различни варианта (seed)
  async function fetchLoops(a, km) {
    const key = (window.EKO_CONFIG || {}).ORS_KEY;
    if (!key) throw new Error('no-key');
    const one = async (seed) => {
      const r = await fetch('https://api.openrouteservice.org/v2/directions/foot-hiking/geojson', {
        method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ coordinates: [[a[0], a[1]]], elevation: true, instructions: false, options: { round_trip: { length: Math.round(km * 1000), points: 4, seed } } })
      });
      if (!r.ok) throw new Error('ors-' + r.status);
      return (await r.json()).features[0].geometry.coordinates;
    };
    const res = await Promise.allSettled([1, 2, 3].map(one));
    const ok = res.filter((x) => x.status === 'fulfilled').map((x) => x.value);
    if (!ok.length) throw new Error('loop-failed');
    return ok;
  }
  function statsOf(c) {
    let m = 0, up = 0, down = 0;
    for (let i = 1; i < c.length; i++) m += dist(c[i - 1], c[i]);
    const hasZ = c.every((p) => typeof p[2] === 'number');
    if (hasZ) { let ref = c[0][2]; for (let i = 1; i < c.length; i++) { const d = c[i][2] - ref; if (Math.abs(d) >= 3) { if (d > 0) up += d; else down -= d; ref = c[i][2]; } } }
    const km = m / 1000, h = Math.max(0.25, Math.round((km / 4 + up / 600) * 4) / 4);
    return { km, up: Math.round(up), down: Math.round(down), hours: h, hasZ };
  }
  // през кои места минава: забележителности и хижи до ~150 м от линията, по реда по пътя (известните с предимство)
  function viaOf(c) {
    const places = (opts.places ? opts.places() : []).filter((p) => dist(p.at, A) > 250 && (isLoop() || dist(p.at, B) > 250));
    const step = Math.max(1, Math.floor(c.length / 400)), found = [];
    places.forEach((p) => {
      let best = 1e9, bi = 0;
      for (let i = 0; i < c.length; i += step) { const d = dist(p.at, c[i]); if (d < best) { best = d; bi = i; } }
      if (best < 150) found.push({ name: p.name, i: bi, major: !!p.major });
    });
    const seen = new Set();
    const uniq = found.sort((x, y) => x.i - y.i).filter((x) => (seen.has(x.name) ? false : seen.add(x.name)));
    return uniq.sort((x, y) => (y.major - x.major) || (x.i - y.i)).slice(0, 4).sort((x, y) => x.i - y.i).map((x) => x.name);
  }
  async function compute() {
    if (!A || !B) { routes = []; draw(); render(); return; }
    busy = true; failed = false; routes = []; draw(); render();
    try {
      const loop = isLoop();
      const rs = loop ? await fetchLoops(A, loopKm) : await fetchRoutes(A, B);
      routes = rs.map((c) => ({ c, s: statsOf(c), via: viaOf(c), loop })).sort((x, y) => x.s.hours - y.s.hours);
    } catch (e) {
      failed = true; const c = [[A[0], A[1]], [B[0], B[1]]]; routes = [{ c, s: statsOf(c), via: [], line: true }];
    }
    busy = false; if (sel >= routes.length) sel = 0;
    draw(); render(); fit();
    if (opts.track) opts.track('plan_routes', { options: routes.length, failed });
  }

  /* ---------- карта ---------- */
  function draw() {
    const src = map && map.getSource('plan-route'); if (!src) return;
    src.setData({ type: 'FeatureCollection', features: routes.map((r, i) => ({ type: 'Feature', properties: { i, s: i === sel ? 1 : 0, line: r.line ? 1 : 0 }, geometry: { type: 'LineString', coordinates: r.c.map((p) => [p[0], p[1]]) } })) });
  }
  function pin(kind) {
    const el = document.createElement('div'); el.className = 'plan-pt ' + (kind === 'A' ? 'start' : 'end'); el.textContent = kind === 'A' ? 'С' : 'Ф';
    el.title = 'Влачи, за да преместиш';
    const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(kind === 'A' ? A : B).addTo(map);
    mk.on('dragend', () => { const ll = mk.getLngLat(); setPoint(kind, [ll.lng, ll.lat], 'Точка на картата'); });
    return mk;
  }
  function placeMarkers() {
    if (mA) { mA.remove(); mA = null; } if (mB) { mB.remove(); mB = null; }
    if (A) mA = pin('A'); if (B) mB = pin('B');
  }
  function fit() {
    const pts = routes.length ? routes.flatMap((r) => r.c) : [A, B].filter(Boolean);
    if (pts.length < 2) { if (pts[0]) map.easeTo({ center: [pts[0][0], pts[0][1]], zoom: Math.max(map.getZoom(), 12), duration: 600 }); return; }
    const b = pts.reduce((acc, p) => [[Math.min(acc[0][0], p[0]), Math.min(acc[0][1], p[1])], [Math.max(acc[1][0], p[0]), Math.max(acc[1][1], p[1])]], [[180, 90], [-180, -90]]);
    map.fitBounds(b, { padding: opts.padding ? opts.padding() : 60, maxZoom: 14, duration: 700 });
  }

  /* ---------- панел ---------- */
  const fmtH = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return '~' + (H ? H + ' ч' : '') + (M ? (H ? ' ' : '') + M + ' мин' : ''); };
  const fmtKm = (km) => (km < 10 ? km.toFixed(1).replace('.', ',') : String(Math.round(km))) + ' км';
  function render() {
    if (!active) return;
    if (document.activeElement !== $('plan-a')) $('plan-a').value = A ? A.name || '' : '';
    if (document.activeElement !== $('plan-b')) $('plan-b').value = B ? B.name || '' : '';
    $('plan-a').classList.toggle('pick', pick === 'A'); $('plan-b').classList.toggle('pick', pick === 'B');
    const hint = !A ? 'Откъде тръгваш? Напиши място или цъкни на картата.' : !B ? 'Докъде отиваш? Напиши място или цъкни на картата.' : busy ? (isLoop() ? 'Търся кръгови маршрути…' : 'Търся варианти по пътеките…') : '';
    $('plan-hint').textContent = hint; $('plan-hint').hidden = !hint;
    const loop = isLoop();
    $('plan-loop').hidden = !loop;
    $('plan-loop').querySelectorAll('[data-km]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.km) === loopKm ? 'true' : 'false'));
    $('plan-mkloop').hidden = !A || loop;
    $('plan-opts').innerHTML = routes.map((r, i) => '<button type="button" class="plan-opt' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' +
      '<b>' + (r.loop ? 'Кръгов' + (routes.length > 1 ? ' – вариант ' + (i + 1) : '') : routes.length > 1 ? 'Вариант ' + (i + 1) : 'Маршрут') + (i === 0 && routes.length > 1 && !r.loop ? ' <i>най-бърз</i>' : '') + '</b>' +
      '<span class="m">' + fmtKm(r.s.km) + ' · ' + fmtH(r.s.hours) + (r.s.hasZ ? ' · ↑ ' + r.s.up + ' м ↓ ' + r.s.down + ' м' : '') + '</span>' +
      (r.via.length ? '<span class="v">през ' + r.via.map(esc).join(', ') + '</span>' : '') + '</button>').join('');
    $('plan-warn').hidden = !failed;
    const ok = routes.length > 0 && !busy;
    $('plan-gpx').disabled = !ok; $('plan-share').disabled = !ok; $('plan-swap').disabled = !(A && B);
  }
  function setPoint(kind, at, name) {
    const p = Object.assign([at[0], at[1]], { name: name || 'Точка на картата' });
    if (kind === 'A') A = p; else B = p;
    pick = !A ? 'A' : !B ? 'B' : kind;
    placeMarkers(); render();
    if (A && B) compute(); else fit();
  }

  // търсене на място в полетата „Откъде“ / „Докъде“
  function suggest(input, kind) {
    const q = input.value.trim().toLowerCase(), box = $('plan-sug');
    if (q.length < 2) { box.hidden = true; return; }
    const norm = (s) => s.toLowerCase().replace(/^(връх|вр\.|хижа|х\.|заслон|з\.)\s*/, '');
    // ако е написан вид („хижа …“, „връх …“) – само места от този вид
    const kw = (q.match(/^(връх|вр\.|хижа|х\.|заслон|з\.)\s*/) || [])[1];
    const want = kw ? ({ 'вр.': 'връх', 'х.': 'хижа', 'з.': 'заслон' }[kw] || kw) : null;
    const nq = norm(q);
    const score = (p) => (p.name.toLowerCase().startsWith(q) ? 0 : norm(p.name).startsWith(nq) ? 1 : 2) * 2 + (p.major ? 0 : 1);
    const list = (opts.places ? opts.places() : [])
      .filter((p) => (!want || p.kind.toLowerCase() === want) && (norm(p.name).startsWith(nq) || norm(p.name).includes(' ' + nq) || p.name.toLowerCase().includes(q)))
      .sort((x, y) => score(x) - score(y)).slice(0, 7);
    if (!list.length) { box.hidden = true; return; }
    box.innerHTML = list.map((p, i) => '<button type="button" data-i="' + i + '"><b>' + esc(p.name) + '</b><small>' + esc(p.kind || '') + '</small></button>').join('');
    box.hidden = false; box.style.top = (input.offsetTop + input.offsetHeight + 4) + 'px';
    box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const p = list[Number(b.dataset.i)]; box.hidden = true; input.blur(); setPoint(kind, p.at, p.name); };
  }

  function gpx() {
    const r = routes[sel]; if (!r) return;
    const t = r.c.map((p) => '<trkpt lat="' + p[1].toFixed(6) + '" lon="' + p[0].toFixed(6) + '">' + (typeof p[2] === 'number' ? '<ele>' + Math.round(p[2]) + '</ele>' : '') + '</trkpt>').join('');
    const name = esc((A.name || 'Старт') + ' – ' + (B.name || 'Финал'));
    const x = '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Pohod.bg" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>' + name + '</name><trkseg>' + t + '</trkseg></trk></gpx>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x], { type: 'application/gpx+xml' })); a.download = 'pohod-marshrut.gpx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    if (opts.track) opts.track('plan_gpx', { km: Math.round(r.s.km * 10) / 10, option: sel + 1 });
  }
  async function share() {
    const f = (p) => p[0].toFixed(5) + ',' + p[1].toFixed(5);
    const url = location.origin + '/?plan=' + f(A) + ';' + f(B) + (isLoop() ? '&km=' + loopKm : '') + (sel ? '&alt=' + sel : '');
    const how = window.EKO && EKO.share ? await EKO.share({ title: 'Маршрут · Pohod.bg', url }) : 'none';
    if (opts.track) opts.track('plan_share', { method: how, option: sel + 1 });
  }

  function onMapClick(e) {
    if (!active) return;
    const t = e.originalEvent && e.originalEvent.target; if (t && t.closest && t.closest('.plan-pt')) return;
    // клик върху вариант → избира го
    const f = map.getLayer('plan-hit') ? map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['plan-hit'] })[0] : null;
    if (f && routes.length > 1) { sel = f.properties.i; draw(); render(); return; }
    setPoint(!A ? 'A' : !B ? 'B' : pick, [e.lngLat.lng, e.lngLat.lat], 'Точка на картата');
  }
  function addPlace(at, name) { if (active) setPoint(!A ? 'A' : !B ? 'B' : pick, at, name); }

  function start(initA, initB, alt) {
    if (active) return;
    active = true; window.__planning = true;
    if (opts.onStart) opts.onStart();
    document.body.classList.add('planning');
    $('plan').hidden = false; map.getCanvas().style.cursor = 'crosshair';
    pick = 'A';
    if (initA && initB) { A = Object.assign([initA[0], initA[1]], { name: 'Точка от линка' }); B = Object.assign([initB[0], initB[1]], { name: 'Точка от линка' }); sel = alt || 0; placeMarkers(); compute(); }
    render();
    if (!initA && !(window.matchMedia && window.matchMedia('(max-width: 600px)').matches)) setTimeout(() => $('plan-a').focus(), 50);
    if (opts.track) opts.track('plan_start', { from_link: !!initA });
  }
  function stop() {
    if (!active) return;
    active = false; window.__planning = false;
    A = B = null; routes = []; sel = 0; placeMarkers(); draw();
    $('plan').hidden = true; $('plan-sug').hidden = true; document.body.classList.remove('planning');
    map.getCanvas().style.cursor = '';
    if (location.search.includes('plan=')) history.replaceState(null, '', location.pathname + location.hash);
  }

  function init(o) {
    opts = o || {}; map = o.map;
    const addLayers = () => {
      if (map.getSource('plan-route')) return;
      map.addSource('plan-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'plan-alt', type: 'line', source: 'plan-route', filter: ['==', ['get', 's'], 0], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#8A6F5C', 'line-width': 4, 'line-opacity': 0.55 } });
      map.addLayer({ id: 'plan-case', type: 'line', source: 'plan-route', filter: ['==', ['get', 's'], 1], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9, 'line-opacity': 0.9 } });
      map.addLayer({ id: 'plan-line', type: 'line', source: 'plan-route', filter: ['==', ['get', 's'], 1], layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': ACC, 'line-width': 5, 'line-dasharray': ['case', ['==', ['get', 'line'], 1], ['literal', [1.5, 1.5]], ['literal', [1, 0]]] } });
      map.addLayer({ id: 'plan-hit', type: 'line', source: 'plan-route', paint: { 'line-color': '#000', 'line-width': 16, 'line-opacity': 0 } });
    };
    try { addLayers(); } catch (e) { map.once('idle', addLayers); }
    map.on('click', onMapClick);
    $('plan-close').addEventListener('click', stop);
    $('plan-swap').addEventListener('click', () => { const t = A; A = B; B = t; placeMarkers(); render(); compute(); });
    $('plan-loop').addEventListener('click', (e) => { const b = e.target.closest('[data-km]'); if (!b) return; loopKm = Number(b.dataset.km); render(); compute(); if (opts.track) opts.track('plan_loop_km', { km: loopKm }); });
    $('plan-mkloop').addEventListener('click', () => { if (!A) return; setPoint('B', A, A.name); });
    $('plan-gpx').addEventListener('click', gpx);
    $('plan-share').addEventListener('click', share);
    $('plan-opts').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; sel = Number(b.dataset.i); draw(); render(); if (opts.track) opts.track('plan_pick_option', { option: sel + 1 }); });
    [['plan-a', 'A'], ['plan-b', 'B']].forEach(([id, kind]) => {
      const inp = $(id);
      inp.addEventListener('focus', () => { pick = kind; $('plan-a').classList.toggle('pick', kind === 'A'); $('plan-b').classList.toggle('pick', kind === 'B'); inp.select(); });
      inp.addEventListener('input', () => suggest(inp, kind));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = $('plan-sug').querySelector('[data-i]'); if (b) b.click(); } if (e.key === 'Escape') $('plan-sug').hidden = true; });
      inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) render(); }, 200));
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('#plan-sug') && !e.target.closest('.plan-in')) $('plan-sug').hidden = true; });
    // линк от споделяне: ?plan=lng,lat;lng,lat&alt=N
    const m = location.search.match(/[?&]plan=([^&]+)/);
    if (m) {
      const p = decodeURIComponent(m[1]).split(';').map((s) => s.split(',').map(Number)).filter((x) => x.length === 2 && x.every(Number.isFinite));
      const alt = Number((location.search.match(/[?&]alt=(\d)/) || [])[1] || 0);
      const km = Number((location.search.match(/[?&]km=(\d+)/) || [])[1] || 0); if (km) loopKm = km;
      if (p.length >= 2) map.once('idle', () => setTimeout(() => start(p[0], p[p.length - 1], alt), 50));
    }
  }
  return { init, start, stop, add: addPlace, isActive: () => active };
})();
