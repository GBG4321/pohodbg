// Планирай маршрут: цъкаш точки по картата → маршрутът се чертае по пътеките (OpenRouteService, профил „туризъм пеша“).
// Показва дължина, изкачване/спускане и време; GPX и споделяне с линк (?plan=lng,lat;lng,lat…). Нищо не се пази в базата.
window.PLAN = (() => {
  let map = null, opts = {}, active = false, pts = [], segs = [], modes = [], markers = [], busy = 0;
  const $ = (id) => document.getElementById(id);
  const ACC = '#E0662B';
  const dist = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180) * 111320; return Math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * 110570); };

  async function route(a, b) {
    const key = (window.EKO_CONFIG || {}).ORS_KEY;
    if (!key) throw new Error('no-key');
    const r = await fetch('https://api.openrouteservice.org/v2/directions/foot-hiking/geojson', {
      method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ coordinates: [a, b], elevation: true, instructions: false })
    });
    if (!r.ok) throw new Error('ors-' + r.status);
    const j = await r.json();
    return j.features[0].geometry.coordinates;
  }
  async function computeSeg(i) {
    const a = pts[i], b = pts[i + 1];
    segs[i] = [a, b]; modes[i] = 'wait'; busy++; render();
    try { segs[i] = await route(a, b); modes[i] = 'snap'; }
    catch (e) { segs[i] = [a, b]; modes[i] = 'line'; }
    busy--; render();
  }

  function coords() { const out = []; segs.forEach((s, i) => { (i ? s.slice(1) : s).forEach((c) => out.push(c)); }); return out.length ? out : pts.slice(); }
  function stats() {
    const c = coords(); let m = 0, up = 0, down = 0;
    for (let i = 1; i < c.length; i++) m += dist(c[i - 1], c[i]);
    // височината от OpenRouteService; изглаждане с праг 3 м срещу „шум“
    const z = c.map((p) => p[2]).filter((v) => typeof v === 'number');
    if (z.length === c.length && z.length > 1) {
      let ref = z[0];
      for (let i = 1; i < z.length; i++) { const d = z[i] - ref; if (Math.abs(d) >= 3) { if (d > 0) up += d; else down -= d; ref = z[i]; } }
    }
    const km = m / 1000, h = Math.max(0.25, Math.round((km / 4 + up / 600) * 4) / 4);
    return { km, up: Math.round(up), down: Math.round(down), hours: h, hasZ: z.length === c.length };
  }
  const fmtH = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return '~' + (H ? H + ' ч' : '') + (M ? (H ? ' ' : '') + M + ' мин' : (H ? '' : '15 мин')); };

  function draw() {
    const src = map.getSource('plan-route'); if (!src) return;
    const feats = segs.map((s, i) => ({ type: 'Feature', properties: { m: modes[i] }, geometry: { type: 'LineString', coordinates: s.map((p) => [p[0], p[1]]) } }));
    src.setData({ type: 'FeatureCollection', features: feats });
  }
  function drawMarkers() {
    markers.forEach((m) => m.remove()); markers = [];
    pts.forEach((p, i) => {
      const el = document.createElement('div');
      el.className = 'plan-pt' + (i === 0 ? ' start' : i === pts.length - 1 && pts.length > 1 ? ' end' : '');
      el.textContent = i === 0 ? 'С' : i === pts.length - 1 && pts.length > 1 ? 'Ф' : String(i);
      el.title = 'Влачи, за да преместиш · двоен клик – махни';
      const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(p).addTo(map);
      mk.on('dragend', () => { const ll = mk.getLngLat(); pts[i] = [ll.lng, ll.lat]; if (i > 0) computeSeg(i - 1); if (i < pts.length - 1) computeSeg(i); render(); });
      el.addEventListener('dblclick', (e) => { e.stopPropagation(); e.preventDefault(); removeAt(i); });
      markers.push(mk);
    });
  }
  function removeAt(i) {
    pts.splice(i, 1);
    if (!pts.length) { segs = []; modes = []; }
    else if (i === 0) { segs.shift(); modes.shift(); }
    else if (i >= pts.length) { segs.pop(); modes.pop(); }
    else { segs.splice(i - 1, 2, [pts[i - 1], pts[i]]); modes.splice(i - 1, 2, 'wait'); computeSeg(i - 1); }
    drawMarkers(); render();
  }

  function render() {
    if (!active) return;
    draw();
    const s = stats(), n = pts.length, box = $('plan');
    box.querySelector('.plan-hint').textContent = n === 0 ? 'Цъкни на картата за начална точка.' : n === 1 ? 'Цъкни още една точка – маршрутът се чертае по пътеките.' :
      busy ? 'Чертая по пътеките…' : 'Цъкни още точки, влачи ги за промяна. Двоен клик върху точка я маха.';
    box.querySelector('.plan-stats').hidden = n < 2;
    box.querySelector('[data-k="km"]').textContent = s.km < 10 ? s.km.toFixed(1).replace('.', ',') + ' км' : Math.round(s.km) + ' км';
    box.querySelector('[data-k="t"]').textContent = fmtH(s.hours);
    box.querySelector('[data-k="el"]').textContent = s.hasZ ? '↑ ' + s.up + ' м ↓ ' + s.down + ' м' : '—';
    const line = modes.includes('line');
    box.querySelector('.plan-warn').hidden = !line;
    ['plan-undo', 'plan-clear'].forEach((id) => { $(id).disabled = !n; });
    ['plan-gpx', 'plan-share'].forEach((id) => { $(id).disabled = n < 2 || busy > 0; });
  }

  function add(at) {
    pts.push([at[0], at[1]]);
    if (pts.length > 1) { segs.push([pts[pts.length - 2], pts[pts.length - 1]]); modes.push('wait'); computeSeg(pts.length - 2); }
    drawMarkers(); render();
    if (opts.track) opts.track('plan_point', { n: pts.length });
  }
  function clear() { pts = []; segs = []; modes = []; drawMarkers(); render(); }

  function gpx() {
    const c = coords(), name = 'Маршрут от Pohod.bg';
    const t = c.map((p) => '<trkpt lat="' + p[1].toFixed(6) + '" lon="' + p[0].toFixed(6) + '">' + (typeof p[2] === 'number' ? '<ele>' + Math.round(p[2]) + '</ele>' : '') + '</trkpt>').join('');
    const x = '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Pohod.bg" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>' + name + '</name><trkseg>' + t + '</trkseg></trk></gpx>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x], { type: 'application/gpx+xml' })); a.download = 'pohod-marshrut.gpx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    if (opts.track) opts.track('plan_gpx', { km: Math.round(stats().km * 10) / 10 });
  }
  const planParam = () => pts.map((p) => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join(';');
  async function share() {
    const url = location.origin + '/?plan=' + planParam();
    const how = window.EKO && EKO.share ? await EKO.share({ title: 'Маршрут · Pohod.bg', url }) : 'none';
    if (opts.track) opts.track('plan_share', { method: how, points: pts.length });
  }

  function onMapClick(e) {
    if (!active) return;
    if (e.originalEvent && e.originalEvent.target && e.originalEvent.target.closest && e.originalEvent.target.closest('.plan-pt')) return;
    add([e.lngLat.lng, e.lngLat.lat]);
  }
  function start(initial) {
    if (active) return;
    active = true; window.__planning = true;
    if (opts.onStart) opts.onStart();
    document.body.classList.add('planning');
    $('plan').hidden = false;
    map.getCanvas().style.cursor = 'crosshair';
    if (initial && initial.length) { initial.forEach((p, i) => { pts.push(p); if (i) { segs.push([pts[i - 1], p]); modes.push('wait'); } }); drawMarkers(); segs.forEach((_, i) => computeSeg(i)); }
    render();
    if (initial && initial.length > 1) {
      const b = initial.reduce((acc, p) => [[Math.min(acc[0][0], p[0]), Math.min(acc[0][1], p[1])], [Math.max(acc[1][0], p[0]), Math.max(acc[1][1], p[1])]], [[180, 90], [-180, -90]]);
      map.fitBounds(b, { padding: opts.padding ? opts.padding() : 60, maxZoom: 14, duration: 0 });
    }
    if (opts.track) opts.track('plan_start', { from_link: !!(initial && initial.length) });
  }
  function stop() {
    if (!active) return;
    active = false; window.__planning = false;
    clear(); $('plan').hidden = true; document.body.classList.remove('planning');
    map.getCanvas().style.cursor = '';
    if (location.search.includes('plan=')) history.replaceState(null, '', location.pathname + location.hash);
  }

  function init(o) {
    opts = o || {}; map = o.map;
    const add2 = () => {
      if (map.getSource('plan-route')) return;
      map.addSource('plan-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'plan-case', type: 'line', source: 'plan-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 8, 'line-opacity': 0.9 } });
      map.addLayer({ id: 'plan-line', type: 'line', source: 'plan-route', layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': ACC, 'line-width': 4.5, 'line-dasharray': ['case', ['==', ['get', 'm'], 'snap'], ['literal', [1, 0]], ['literal', [1.5, 1.5]]] } });
    };
    // init() се вика след като картата е заредена; ако стилът още дорисува, опитваме отново при първото „idle“
    try { add2(); } catch (e) { map.once('idle', add2); }
    map.on('click', onMapClick);
    $('plan-close').addEventListener('click', stop);
    $('plan-undo').addEventListener('click', () => { if (pts.length) removeAt(pts.length - 1); });
    $('plan-clear').addEventListener('click', clear);
    $('plan-gpx').addEventListener('click', gpx);
    $('plan-share').addEventListener('click', share);
    // линк от споделяне: ?plan=lng,lat;lng,lat
    const m = location.search.match(/[?&]plan=([^&]+)/);
    if (m) {
      const p = decodeURIComponent(m[1]).split(';').map((s) => s.split(',').map(Number)).filter((x) => x.length === 2 && x.every(Number.isFinite)).slice(0, 30);
      if (p.length) map.once('idle', () => setTimeout(() => start(p), 50));   // след началния изглед на картата
    }
  }
  return { init, start, stop, add, isActive: () => active };
})();
