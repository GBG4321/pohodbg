// Планирай маршрут: избираш откъде и докъде (с търсене или с клик по картата) →
// получаваш до 3 варианта САМО по маркираните маршрути от картата (граф от трасетата им),
// всеки с дължина, денивелация, време и през кои места минава. Може да се тръгне и от населено място: пътят до
// най-удобната маркирана пътека се показва отделно, с точки. GPX и споделяне с линк (?plan=lng,lat;lng,lat&alt=N).
window.PLAN = (() => {
  let map = null, opts = {}, active = false, A = null, B = null, routes = [], sel = 0, busy = false, failed = false, mA = null, mB = null, pick = 'A', warnMsg = '', loopNote = '';
  const isLoop = () => A && B && dist(A, B) < 200;   // едно и също място → кръгов маршрут
  const $ = (id) => document.getElementById(id);
  const ACC = '#E0662B', LAYERS = ['plan-alt', 'plan-case', 'plan-lead', 'plan-line', 'plan-hit'];
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dist = (a, b) => { const k = Math.cos((a[1] + b[1]) / 2 * Math.PI / 180) * 111320; return Math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * 110570); };

  /* ---------- маршрути: само по маркираните пътеки от картата ---------- */
  // Граф от трасетата на всички публикувани пътеки: точките на различни пътеки на <12 м се сливат,
  // а краищата на всяка пътека се свързват с най-близката точка от друга пътека до 80 м (хижи, разклонения).
  let G = null, gSig = '';
  function graph() {
    const T = (opts.trails ? opts.trails() : []).filter((t) => t.coords && t.coords.length > 1);
    const sig = T.length + ':' + T.reduce((s, t) => s + t.coords.length + (t.branches || []).reduce((q, b) => q + b.coords.length, 0), 0);
    if (G && sig === gSig) return G;
    const X = [], Y = [], adj = [], E = [], cell = new Map(), C = 0.00025;
    const ck = (x, y) => Math.floor(x / C) + ':' + Math.floor(y / C);
    const near = (p, r) => {   // най-близкият възел до p в радиус r (м)
      const gx = Math.floor(p[0] / C), gy = Math.floor(p[1] / C), R = Math.ceil(r / 18);
      let best = -1, bd = r;
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
        const l = cell.get((gx + i) + ':' + (gy + j)); if (!l) continue;
        for (const n of l) { const d = dist(p, [X[n], Y[n]]); if (d < bd) { bd = d; best = n; } }
      }
      return best;
    };
    const node = (p) => {
      let n = near(p, 12); if (n >= 0) return n;
      n = X.length; X.push(p[0]); Y.push(p[1]); adj.push([]);
      const k = ck(p[0], p[1]); (cell.get(k) || cell.set(k, []).get(k)).push(n); return n;
    };
    const edge = (u, v, t) => { if (u === v) return; const w = dist([X[u], Y[u]], [X[v], Y[v]]); const id = E.length; E.push({ u, v, w, t }); adj[u].push(id); adj[v].push(id); };
    const ends = [];
    T.forEach((t, ti) => {
      [t.coords, ...(t.branches || []).map((b) => b.coords)].forEach((line) => {
        let prev = -1;
        line.forEach((p, i) => { const n = node(p); if (prev >= 0) edge(prev, n, ti); prev = n; if (i === 0 || i === line.length - 1) ends.push([n, ti]); });
      });
    });
    const tOf = (n) => new Set(adj[n].map((id) => E[id].t));
    ends.forEach(([n, ti]) => {   // край на пътека → най-близката точка от друга пътека
      const p = [X[n], Y[n]], gx = Math.floor(p[0] / C), gy = Math.floor(p[1] / C);
      let best = -1, bd = 80;
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
        const l = cell.get((gx + i) + ':' + (gy + j)); if (!l) continue;
        for (const m of l) { if (m === n || tOf(m).has(ti)) continue; const d = dist(p, [X[m], Y[m]]); if (d < bd) { bd = d; best = m; } }
      }
      if (best >= 0) edge(n, best, -1);
    });
    G = { X, Y, adj, E, T, near }; gSig = sig;
    return G;
  }
  // най-кратък път (Дейкстра); pen = множители за ребрата (за алтернативи и кръгове)
  function dijkstra(g, s, goal, pen) {
    const N = g.X.length, D = new Float64Array(N).fill(Infinity), P = new Int32Array(N).fill(-1);
    const H = [[0, s]]; D[s] = 0;
    const push = (x) => { H.push(x); let i = H.length - 1; while (i) { const q = (i - 1) >> 1; if (H[q][0] <= H[i][0]) break; [H[q], H[i]] = [H[i], H[q]]; i = q; } };
    const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return top; };
    while (H.length) {
      const [d, u] = pop(); if (d > D[u]) continue; if (u === goal) break;
      for (const id of g.adj[u]) { const e = g.E[id], v = e.u === u ? e.v : e.u, nd = d + e.w * (pen ? pen[id] : 1); if (nd < D[v]) { D[v] = nd; P[v] = id; push([nd, v]); } }
    }
    return { D, P };
  }
  function pathTo(g, P, s, t) {   // списък от ребра s → t
    const ids = []; let n = t;
    while (n !== s) { const id = P[n]; if (id < 0) return null; ids.push(id); const e = g.E[id]; n = e.u === n ? e.v : e.u; }
    return ids.reverse();
  }
  const joinC = (la, mid, lb) => la.slice(0, -1).concat(mid, lb ? lb.slice(1) : []);
  function toRoute(g, s, ids, from, to) {
    const mid = [[g.X[s], g.Y[s]]]; let n = s, m = 0; const names = [], tn = new Set();
    ids.forEach((id) => {
      const e = g.E[id]; n = e.u === n ? e.v : e.u; mid.push([g.X[n], g.Y[n]]); m += e.w;
      if (e.t >= 0) { tn.add(g.T[e.t].n); const nm = g.T[e.t].name; if (names[names.length - 1] !== nm) names.push(nm); }
    });
    // mid: частта по маркираните пътеки; la / lb: отсечките от началото до тях и от тях до края
    const la = [[from[0], from[1]], mid[0]], lb = to ? [mid[mid.length - 1], [to[0], to[1]]] : null;
    return { c: joinC(la, mid, lb), mid, la, lb, ids, m, tn: [...tn], trails: names.filter((x, i) => names.indexOf(x) === i) };
  }
  // колко от линията b лежи до ~40 м от линията a (за да не показваме почти еднакви варианти по успоредни трасета)
  function alike(a, b) {
    const pts = (c) => { const o = []; for (let i = 1; i < c.length; i++) { const n = Math.max(1, Math.floor(dist(c[i - 1], c[i]) / 30)); for (let k = 0; k < n; k++) o.push([c[i - 1][0] + (c[i][0] - c[i - 1][0]) * k / n, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * k / n]); } return o; };
    const P = pts(b), Q = pts(a), C = 0.0005, grid = new Map();
    Q.forEach((q) => { const k = Math.floor(q[0] / C) + ':' + Math.floor(q[1] / C); (grid.get(k) || grid.set(k, []).get(k)).push(q); });
    let hit = 0;
    P.forEach((p) => { const gx = Math.floor(p[0] / C), gy = Math.floor(p[1] / C); let ok = false;
      for (let i = -1; i <= 1 && !ok; i++) for (let j = -1; j <= 1 && !ok; j++) for (const q of grid.get((gx + i) + ':' + (gy + j)) || []) if (dist(p, q) < 40) { ok = true; break; }
      if (ok) hit++; });
    return P.length ? hit / P.length : 1;
  }
  const lenOf = (g, ids) => ids.reduce((s, id) => s + g.E[id].w, 0);
  const shared = (g, a, b) => { const B = new Set(b); return a.reduce((s, id) => s + (B.has(id) ? g.E[id].w : 0), 0); };
  /* От населено място до маркираните пътеки може да има няколко километра, а най-близката точка от тях невинаги е удобната.
     Затова се избира входът с най-малко общо ходене до целта (D = разстоянията по пътеките до нея); пътят извън тях „тежи“ повече. */
  const TOWN_M = 10000;
  function entry(g, p, D) {
    let dm = Infinity; const d = g.X.map((x, i) => { const v = dist(p, [x, g.Y[i]]); if (v < dm) dm = v; return v; });
    if (dm > TOWN_M * 1.02) throw Object.assign(new Error('far'), { msg: 'До ' + p.name + ' няма маркиран маршрут на по-малко от 10 км.' });
    const best = (cap) => { let n = -1, bv = Infinity; d.forEach((v, i) => { if (v > cap) return; const q = v * 3 + (D ? D[i] : 0); if (q < bv) { bv = q; n = i; } }); return n; };
    const n = best(dm * 1.5 + 500);
    return n >= 0 ? n : best(TOWN_M);
  }
  function snap(g, p, label, D) {
    if (p.town) { const e = entry(g, p, D); if (e >= 0) return e; }
    const n = g.near(p, 1500);
    if (n < 0) throw Object.assign(new Error('far'), { msg: 'Няма маркиран маршрут близо до ' + label + '. Избери точка по някоя от пътеките на картата.' });
    return n;
  }
  // от A до B: до 3 варианта – след всеки намерен път ребрата му „поскъпват“ и търсим отново
  function routesAB(a, b) {
    const g = graph();
    const t0 = snap(g, b, 'края'), s = snap(g, a, 'началото', a.town ? dijkstra(g, t0, -1).D : null);
    const t = b.town ? snap(g, b, 'края', dijkstra(g, s, -1).D) : t0;
    if (s === t) throw Object.assign(new Error('same'), { msg: 'Началото и краят са на едно място – избери кръгов маршрут.' });
    const pen = new Float64Array(g.E.length).fill(1), out = [];
    for (let k = 0; k < 7 && out.length < 3; k++) {
      const ids = pathTo(g, dijkstra(g, s, t, pen).P, s, t);
      if (!ids) break;
      const m = lenOf(g, ids);
      if (!out.length) out.push(toRoute(g, s, ids, a, b));
      else if (m <= out[0].m * 1.6 && out.every((o) => shared(g, ids, o.ids) / m < 0.6)) { const r = toRoute(g, s, ids, a, b); if (out.every((o) => alike(o.c, r.c) < 0.7)) out.push(r); }
      ids.forEach((id) => { pen[id] *= 2.5; });
    }
    if (!out.length) throw Object.assign(new Error('none'), { msg: 'Тези точки не са свързани с маркираните маршрути на сайта.' });
    return out;
  }
  // кръгов: тръгваш по най-краткия път до далечна точка и се връщаш по друг път (ребрата на отиването са „скъпи“)
  function routesLoop(a) {
    const g = graph(), s = snap(g, a, 'началото');
    const { D, P } = dijkstra(g, s, -1);
    const cand = [];
    for (let n = 0; n < g.X.length; n++) if (D[n] > 700 && D[n] < 15000 && g.adj[n].length !== 2) cand.push(n);
    cand.sort((x, y) => D[x] - D[y]);
    const picked = [];
    for (const n of cand) { if (picked.length >= 60) break; if (picked.every((m) => dist([g.X[n], g.Y[n]], [g.X[m], g.Y[m]]) > 300)) picked.push(n); }
    const all = [];
    picked.forEach((x) => {
      const go = pathTo(g, P, s, x); if (!go) return;
      const pen = new Float64Array(g.E.length).fill(1); go.forEach((id) => { pen[id] = 20; });
      const back = pathTo(g, dijkstra(g, x, s, pen).P, x, s); if (!back) return;
      const ids = go.concat(back), m = lenOf(g, ids);
      // връщане по същия коридор (и по успоредни трасета на същото място) = не е истински кръг
      const gc = toRoute(g, s, go, a, null).c, bc = toRoute(g, x, back, [g.X[x], g.Y[x]], null).c;
      const geo = Math.min(alike(gc, bc), alike(bc, gc));
      all.push({ ids, m, again: Math.max(shared(g, back, go) / m, geo > 0.6 ? 1 : 0) });
    });
    // истинските кръгове (без много връщане по същия път) с предимство, после по-кратките
    all.sort((p, q) => (p.again > 0.35) - (q.again > 0.35) || p.m - q.m);
    const out = [];
    for (const o of all) {
      if (out.length >= 3) break;
      if (!out.every((q) => shared(g, o.ids, q.ids) / o.m < 0.7)) continue;
      const r = Object.assign(toRoute(g, s, o.ids, a, a), { back: o.again > 0.35 });
      if (out.every((q) => alike(q.c, r.c) < 0.7 || alike(r.c, q.c) < 0.7)) out.push(r);
    }
    const loops = out.filter((r) => !r.back);
    if (loops.length) return loops.sort((p, q) => p.m - q.m);
    // няма истински кръг: предлагаме отиване до съседна точка и връщане по същия път
    loopNote = 'Оттук няма кръгов маршрут по маркираните пътеки. Можеш да се върнеш по същия път – връщането отнема горе-долу колкото отиването.';
    if (!out.length) throw Object.assign(new Error('none'), { msg: loopNote });
    out.sort((p, q) => p.m - q.m);
    return out.filter((r, i) => i === 0 || r.m <= out[0].m * 2.2);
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
  let editing = false;   // отворени полета при готов маршрут (телефон)
  let runId = 0, opening = false;   // opening: отваря се линк с маршрут (картата отива направо на място, без анимация)
  // ready се вика, щом маршрутът е готов за показване (денивелацията идва след това)
  async function compute(ready) {
    if (!A || !B) { routes = []; draw(); render(); return; }
    const my = ++runId;
    editing = false; busy = true; failed = false; warnMsg = ''; loopNote = ''; routes = []; draw(); render();
    await new Promise((r) => setTimeout(r, 30));   // да се покаже „Търся…“ преди изчислението
    try {
      const loop = isLoop();
      const rs = loop ? routesLoop(A) : routesAB(A, B);
      routes = rs.map((r) => ({ c: r.c, mid: r.mid, la: r.la, lb: r.lb, s: statsOf(r.c), via: [], vn: -1, trails: r.trails, tn: r.tn, loop, back: r.back }));
      if (!loop) routes.sort((x, y) => x.s.km - y.s.km);
    } catch (e) {
      failed = true; warnMsg = e.msg || 'Не успях да намеря маршрут по маркираните пътеки.'; if (!e.msg) console.warn('Планирай маршрут:', e);
      routes = [];
    }
    busy = false; if (sel >= routes.length) sel = 0;
    draw(); render(); fit();
    if (opts.track) opts.track('plan_routes', { options: routes.length, failed });
    const mine = routes;
    const roads = Promise.all(mine.map(async (r) => {
      // от населеното място до пътеката: по пътищата, вместо по права линия
      const [la, lb] = await Promise.all([A.town ? lead(r.la) : null, B && B.town && r.lb ? lead(r.lb) : null]);
      if (my !== runId) return;
      if (la || lb) { if (la) r.la = la; if (lb) r.lb = lb; r.c = joinC(r.la, r.mid, r.lb); r.s = statsOf(r.c); draw(); render(); fit(); }
    }));
    if (ready) roads.then(ready);
    await roads;
    await Promise.all(mine.map(async (r) => {
      // денивелация от релефа (като при пътеките)
      if (my !== runId || !window.EKO || !EKO.elevationOf) return;
      const e = await EKO.elevationOf(r.c).catch(() => null);
      if (my !== runId || !e) return;
      r.s.up = e.up; r.s.down = e.down; r.s.hasZ = true; r.s.hours = Math.max(0.25, Math.round((r.s.km / 4 + e.up / 600) * 4) / 4); render();
    }));
  }
  // пешеходен път между двата края на отсечката; null = услугата не отговори и остава правата линия
  const leads = new Map();
  function lead(seg) {
    const a = seg[0], b = seg[seg.length - 1], key = [...a, ...b].map((v) => v.toFixed(5)).join();
    if (dist(a, b) < 60) return Promise.resolve(null);
    if (!leads.has(key)) {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 9000);
      leads.set(key, fetch('/api/route', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ coordinates: [a, b] }) })
        .then((x) => (x.ok ? x.json() : Promise.reject(new Error('route-' + x.status))))
        .then((j) => { const l = [a, ...j.features[0].geometry.coordinates.map((c) => [c[0], c[1]]), b]; l.road = true; return l; })
        .catch((e) => { console.warn('Път до пътеката:', e); leads.delete(key); return null; }).finally(() => clearTimeout(tm)));
    }
    return leads.get(key);
  }
  const lenC = (c) => { let m = 0; for (let i = 1; i < c.length; i++) m += dist(c[i - 1], c[i]); return m; };

  /* ---------- карта ---------- */
  function draw() {
    // има маршрут: всички пътеки избледняват и свети само линията на избрания вариант
    // (пътеките, по които минава, продължават и извън него, затова не се осветяват цели)
    if (opts.focus) opts.focus(active && routes[sel] ? [] : null);
    const src = map && map.getSource('plan-route'); if (!src) return;
    if (routes.length) raise();
    const line = (i, c, lead) => ({ type: 'Feature', properties: { i, s: i === sel ? 1 : 0, lead: lead ? 1 : 0 }, geometry: { type: 'LineString', coordinates: c.map((p) => [p[0], p[1]]) } });
    src.setData({ type: 'FeatureCollection', features: routes.flatMap((r, i) => [line(i, r.mid), line(i, r.la, true)].concat(r.lb && !r.loop ? [line(i, r.lb, true)] : [])) });
  }
  // линиите на планера стоят над пътеките и под надписите
  function raise() {
    const under = window.EKO && EKO.labelLayer ? EKO.labelLayer(map) : undefined;
    LAYERS.forEach((l) => { if (map.getLayer(l)) map.moveLayer(l, under); });
  }
  function pin(kind) {
    const el = document.createElement('div'); el.className = 'plan-pt ' + (kind === 'A' ? 'start' : 'end'); el.title = (kind === 'A' ? 'Начало' : 'Край') + ' · влачи, за да преместиш';
    const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(kind === 'A' ? A : B).addTo(map);
    mk.on('dragend', () => { const ll = mk.getLngLat(); setPoint(kind, [ll.lng, ll.lat], 'Точка на картата'); });
    return mk;
  }
  function placeMarkers() {
    if (mA) { mA.remove(); mA = null; } if (mB) { mB.remove(); mB = null; }
    if (A) mA = pin('A'); if (B) mB = pin('B');
  }
  function fit() {
    // от линк: в средата е споделеният вариант; иначе се побират всички варианти
    const pts = routes.length ? (opening ? [routes[sel]] : routes).flatMap((r) => r.c) : [A, B].filter(Boolean);
    if (pts.length < 2) { if (pts[0]) map.easeTo({ center: [pts[0][0], pts[0][1]], zoom: Math.max(map.getZoom(), 12), duration: 600 }); return; }
    const b = pts.reduce((acc, p) => [[Math.min(acc[0][0], p[0]), Math.min(acc[0][1], p[1])], [Math.max(acc[1][0], p[0]), Math.max(acc[1][1], p[1])]], [[180, 90], [-180, -90]]);
    // на телефон картата се вижда само над панела на планера
    const phone = window.matchMedia('(max-width: 600px)').matches;
    map.fitBounds(b, { padding: phone ? { top: 56, bottom: $('plan').offsetHeight + 48, left: 56, right: 56 } : opts.padding ? opts.padding() : 60, maxZoom: 14, duration: opening ? 0 : 700 });
  }

  /* ---------- панел ---------- */
  const fmtH = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return '~' + (H ? H + ' ч' : '') + (M ? (H ? ' ' : '') + M + ' мин' : ''); };
  const fmtKm = (km) => (km < 10 ? km.toFixed(1).replace('.', ',') : String(Math.round(km))) + ' км';
  // колко от пътя е извън маркираните пътеки
  function leadTxt(r) {
    const one = (l, p, t) => { if (!p || !p.town || !l) return ''; const m = lenC(l); return m < 150 ? '' : '<span class="v">' + t + fmtKm(m / 1000) + (l.road ? '' : ' по права линия') + '</span>'; };
    return one(r.la, A, 'от ' + esc(A.name) + ' до маркираната пътека: ') + (r.loop ? '' : one(r.lb, B, 'от маркираната пътека до ' + esc(B.name) + ': '));
  }
  // „през …“ се смята наново, ако междувременно са се заредили още места (при отваряне от линк те идват след маршрута)
  function fillVia() {
    const n = opts.places ? opts.places().length : 0;
    routes.forEach((r) => { if (r.vn !== n) { r.via = viaOf(r.c); r.vn = n; } });
  }
  function render() {
    if (!active) return;
    fillVia();
    if (document.activeElement !== $('plan-a')) $('plan-a').value = A ? A.name || '' : '';
    if (document.activeElement !== $('plan-b')) $('plan-b').value = B ? B.name || '' : '';
    $('plan-a').classList.toggle('pick', pick === 'A'); $('plan-b').classList.toggle('pick', pick === 'B');
    const hint = !A ? 'Откъде тръгваш? Напиши място или цъкни на картата.' : !B ? 'Докъде отиваш? Напиши място или цъкни на картата.' : busy ? (isLoop() ? 'Търся кръгови маршрути по маркираните пътеки…' : 'Търся варианти по маркираните пътеки…') : '';
    $('plan-hint').textContent = hint; $('plan-hint').hidden = !hint;
    // на телефон: щом има маршрут, полетата се свиват в един ред „от → до“ (докосване ги отваря пак)
    $('plan').classList.toggle('has', routes.length > 0 && !busy && !editing);
    $('plan-sum-t').textContent = !A || !B ? '' : isLoop() ? 'Кръгов от ' + A.name : A.name + ' → ' + B.name;
    $('plan-back').hidden = !(editing && routes.length);
    const loop = isLoop();
    $('plan-mkloop').hidden = !A || loop;
    $('plan-opts').innerHTML = routes.map((r, i) => '<button type="button" class="plan-opt' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' +
      '<b>' + (r.loop ? (r.back ? 'Отиване и връщане' : 'Кръгов') + (routes.length > 1 ? ' – вариант ' + (i + 1) : '') : routes.length > 1 ? 'Вариант ' + (i + 1) : 'Маршрут') + (i === 0 && routes.length > 1 && !r.loop ? ' <i>най-кратък</i>' : '') + '</b>' +
      '<span class="m">' + fmtKm(r.s.km) + ' · ' + fmtH(r.s.hours) + (r.s.hasZ ? ' · ↑ ' + r.s.up + ' м ↓ ' + r.s.down + ' м' : '') + '</span>' +
      (r.via.length ? '<span class="v">през ' + r.via.map(esc).join(', ') + '</span>' : '') + leadTxt(r) + '</button>').join('');
    $('plan-warn').textContent = failed ? warnMsg : loopNote; $('plan-warn').hidden = !(failed || loopNote);
    const ok = routes.length > 0 && !busy;
    $('plan-gpx').disabled = !ok; $('plan-share').disabled = !ok; $('plan-swap').disabled = !(A && B);
  }
  // на телефон вариантите са в ред: избраният се превърта да се вижда целият
  function showOpt() {
    const box = $('plan-opts'), el = box.children[sel];
    if (el && box.scrollWidth > box.clientWidth + 2) box.scrollLeft = el.offsetLeft - box.offsetLeft - 14;
  }
  function setPoint(kind, at, name, town) {
    const p = Object.assign([at[0], at[1]], { name: name || 'Точка на картата', town: !!town });
    if (kind === 'A') A = p; else B = p;
    pick = !A ? 'A' : !B ? 'B' : kind;
    placeMarkers(); render();
    if (A && B) compute(); else fit();
  }

  // градове, села и махали (OpenStreetMap), файлът се тегли при отваряне на планера; d = м до най-близкия маркиран маршрут
  let towns = [], townsJob = null;
  function loadTowns() {
    if (!townsJob) townsJob = fetch('/naseleni-mesta.json').then((x) => (x.ok ? x.json() : Promise.reject(new Error(x.status)))).then((rows) => {
      towns = rows.map(([name, x, y, k]) => ({ name, at: [x, y], kind: ['Град', 'Село', 'Населено място'][k], k, town: true }));
      // точките от споделен линк получават името на селището
      [A, B].forEach((p) => { if (!p || !p.town || p.name !== 'Точка от линка') return; const t = towns.find((x) => dist(x.at, p) < 100); if (t) p.name = t.name; });
      if (active) render();
      const inp = document.activeElement; if (active && inp && /^plan-[ab]$/.test(inp.id) && inp.value !== ((inp.id === 'plan-a' ? A : B) || {}).name) suggest(inp, inp.id === 'plan-a' ? 'A' : 'B');
    }).catch((e) => { console.warn('населени места:', e); townsJob = null; });
    return townsJob;
  }
  function nearTrail(p) {
    if (p.d == null) { const g = graph(); let m = Infinity; for (let i = 0; i < g.X.length; i += 5) m = Math.min(m, dist(p.at, [g.X[i], g.Y[i]])); p.d = m; }
    return p.d;
  }

  // търсене на място в полетата „Откъде“ / „Докъде“
  function suggest(input, kind) {
    const q = input.value.trim().toLowerCase(), box = $('plan-sug');
    if (q.length < 2) { box.hidden = true; return; }
    const norm = (s) => s.toLowerCase().replace(/^(връх|вр\.|хижа|х\.|заслон|з\.|село|с\.|град|гр\.)\s*/, '');
    // ако е написан вид („хижа …“, „връх …“) – само места от този вид
    const kw = (q.match(/^(връх|вр\.|хижа|х\.|заслон|з\.|село|с\.|град|гр\.)\s*/) || [])[1];
    const want = kw ? ({ 'вр.': 'връх', 'х.': 'хижа', 'з.': 'заслон', 'с.': 'село', 'гр.': 'град' }[kw] || kw) : null;
    const nq = norm(q);
    // хижи, върхове и забележителности (и по част от името) + населени места (по началото на името)
    const low = (p) => p.name.toLowerCase(), tier = (p) => (low(p) === q || norm(p.name) === nq ? 0 : low(p).startsWith(q) || norm(p.name).startsWith(nq) ? 1 : 2);
    const all = (opts.places ? opts.places() : [])
      .filter((p) => (!want || p.kind.toLowerCase() === want) && (norm(p.name).startsWith(nq) || norm(p.name).includes(' ' + nq) || low(p).includes(q)))
      .concat(!nq || (want && !/^(село|град)$/.test(want)) ? [] : towns.filter((p) => (!want || p.k === 2 || p.kind.toLowerCase() === want) && low(p).startsWith(nq)));
    // само места, от които може да се тръгне: до 1,5 км от маркиран маршрут, а за населените места – до 10 км
    const list = all.filter((p) => nearTrail(p) <= (p.town ? TOWN_M : 1500))
      .sort((x, y) => tier(x) - tier(y) || (y.major || y.town ? 1 : 0) - (x.major || x.town ? 1 : 0) || x.d - y.d).slice(0, 7);
    const far = !list.length && all.length ? all.sort((x, y) => tier(x) - tier(y) || x.d - y.d)[0] : null;
    if (far) box.innerHTML = '<p>До ' + esc(far.name) + ' няма маркиран маршрут наблизо.</p>';
    if (!list.length && !far) { box.hidden = true; return; }
    const sub = (p) => (p.town ? p.kind + ' · ' + (p.d < 500 ? 'до маркиран маршрут' : 'на ' + fmtKm(p.d / 1000) + ' от маркиран маршрут') : p.kind || '');
    if (!far) box.innerHTML = list.map((p, i) => '<button type="button" data-i="' + i + '"><b>' + esc(p.name) + '</b><small>' + esc(sub(p)) + '</small></button>').join('');
    box.hidden = false; box.style.order = kind === 'A' ? 1 : 3;   // точно под полето, в което се пише
    box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const p = list[Number(b.dataset.i)]; box.hidden = true; input.blur(); setPoint(kind, p.at, p.name, p.town); };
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
    const url = location.origin + '/?plan=' + f(A) + ';' + f(B) + (sel ? '&alt=' + sel : '') + (A.town || B.town ? '&town=' + (A.town ? 1 : 0) + (B.town ? 1 : 0) : '');
    const how = window.EKO && EKO.share ? await EKO.share({ title: 'Маршрут · Pohod.bg', url }) : 'none';
    if (opts.track) opts.track('plan_share', { method: how, option: sel + 1 });
  }

  function onMapClick(e) {
    if (!active) return;
    const t = e.originalEvent && e.originalEvent.target; if (t && t.closest && t.closest('.plan-pt')) return;
    // клик върху вариант → избира го
    const f = map.getLayer('plan-hit') ? map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['plan-hit'] })[0] : null;
    if (f && routes.length > 1) { sel = f.properties.i; draw(); render(); showOpt(); return; }
    setPoint(!A ? 'A' : !B ? 'B' : pick, [e.lngLat.lng, e.lngLat.lat], 'Точка на картата');
  }
  function addPlace(at, name) { if (active) setPoint(!A ? 'A' : !B ? 'B' : pick, at, name); }

  function start(initA, initB, alt, town, ready) {
    if (active) return;
    active = true; window.__planning = true;
    if (opts.onStart) opts.onStart();
    document.body.classList.add('planning');
    $('plan').hidden = false; map.getCanvas().style.cursor = 'crosshair';
    pick = 'A'; loadTowns();
    if (initA && initB) { const pt = (p, t) => Object.assign([p[0], p[1]], { name: 'Точка от линка', town: t }); A = pt(initA, /^1/.test(town)); B = pt(initB, /1$/.test(town)); sel = alt || 0; placeMarkers(); compute(ready); }
    render();
    if (!initA && !(window.matchMedia && window.matchMedia('(max-width: 600px)').matches)) setTimeout(() => $('plan-a').focus(), 50);
    if (opts.track) opts.track('plan_start', { from_link: !!initA });
  }
  function stop() {
    if (!active) return;
    active = false; window.__planning = false;
    A = B = null; routes = []; sel = 0; editing = false; placeMarkers(); draw();
    $('plan').hidden = true; $('plan-sug').hidden = true; document.body.classList.remove('planning');
    map.getCanvas().style.cursor = '';
    if (location.search.includes('plan=')) history.replaceState(null, '', location.pathname + location.hash);
  }

  // линк от споделяне: ?plan=lng,lat;lng,lat&alt=N&town=10
  function linked() {
    const m = location.search.match(/[?&]plan=([^&]+)/); if (!m) return null;
    let p = []; try { p = decodeURIComponent(m[1]).split(';').map((s) => s.split(',').map(Number)).filter((x) => x.length === 2 && x.every(Number.isFinite)); } catch (e) {}
    return p.length < 2 ? null : { a: p[0], b: p[p.length - 1], alt: Number((location.search.match(/[?&]alt=(\d)/) || [])[1] || 0), town: (location.search.match(/[?&]town=([01]{2})/) || [])[1] || '' };
  }
  // отваря маршрута от линка; приключва, щом той е на картата (чака пътя от селото най-много 3 сек.)
  function openLink() {
    const l = linked(); if (!l || active) return Promise.resolve();
    opening = true;
    return new Promise((res) => { setTimeout(res, 3000); start(l.a, l.b, l.alt, l.town, res); });
  }
  // точно преди екранът за зареждане да се махне: панелът вече е с крайния си размер, маршрутът се центрира спрямо него
  function settle() { if (!opening) return; if (active && routes.length) { showOpt(); fit(); } opening = false; }

  function init(o) {
    opts = o || {}; map = o.map;
    const addLayers = () => {
      if (map.getSource('plan-route')) return;
      map.addSource('plan-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      const round = { 'line-join': 'round', 'line-cap': 'round' }, on = ['==', ['get', 's'], 1], off = ['==', ['get', 's'], 0], way = ['==', ['get', 'lead'], 0], led = ['==', ['get', 'lead'], 1];
      map.addLayer({ id: 'plan-alt', type: 'line', source: 'plan-route', filter: off, layout: round, paint: { 'line-color': '#4A4F4B', 'line-width': 3, 'line-opacity': 0.45, 'line-dasharray': [1, 2] } });
      map.addLayer({ id: 'plan-case', type: 'line', source: 'plan-route', filter: ['all', on, way], layout: round, paint: { 'line-color': '#fff', 'line-width': 11 } });
      map.addLayer({ id: 'plan-lead', type: 'line', source: 'plan-route', filter: ['all', on, led], layout: round, paint: { 'line-color': ACC, 'line-width': 5, 'line-dasharray': [0.1, 1.8] } });
      map.addLayer({ id: 'plan-line', type: 'line', source: 'plan-route', filter: ['all', on, way], layout: round, paint: { 'line-color': ACC, 'line-width': 6 } });
      map.addLayer({ id: 'plan-hit', type: 'line', source: 'plan-route', paint: { 'line-color': '#000', 'line-width': 16, 'line-opacity': 0 } });
    };
    try { addLayers(); } catch (e) { map.once('idle', addLayers); }
    map.on('click', onMapClick);
    $('plan-close').addEventListener('click', stop);
    $('plan-swap').addEventListener('click', () => { const t = A; A = B; B = t; placeMarkers(); render(); compute(); });
    $('plan-mkloop').addEventListener('click', () => { if (!A) return; setPoint('B', A, A.name, A.town); });
    $('plan-sum').addEventListener('click', () => { editing = true; render(); });
    $('plan-back').addEventListener('click', () => { editing = false; render(); showOpt(); });
    $('plan-gpx').addEventListener('click', gpx);
    $('plan-share').addEventListener('click', share);
    $('plan-opts').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; sel = Number(b.dataset.i); draw(); render(); showOpt(); if (opts.track) opts.track('plan_pick_option', { option: sel + 1 }); });
    [['plan-a', 'A'], ['plan-b', 'B']].forEach(([id, kind]) => {
      const inp = $(id);
      inp.addEventListener('focus', () => { pick = kind; $('plan-a').classList.toggle('pick', kind === 'A'); $('plan-b').classList.toggle('pick', kind === 'B'); inp.select(); });
      inp.addEventListener('input', () => suggest(inp, kind));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = $('plan-sug').querySelector('[data-i]'); if (b) b.click(); } if (e.key === 'Escape') $('plan-sug').hidden = true; });
      inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) render(); }, 200));
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('#plan-sug') && !e.target.closest('.plan-in')) $('plan-sug').hidden = true; });
  }
  return { init, linked, openLink, settle, refresh: () => { if (active) render(); }, start, stop, add: addPlace, isActive: () => active };
})();
