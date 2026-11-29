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

  // региони: id се пази в базата (колона region) и е част от адреса /ekopateki/<id>
  const REGIONS = [
    { id: 'rusenski-lom',      name: 'Русенски Лом',     center: [26.00, 43.66], zoom: 11 },
    { id: 'rila',              name: 'Рила',             center: [23.55, 42.15], zoom: 9.6 },
    { id: 'pirin',             name: 'Пирин',            center: [23.45, 41.75], zoom: 9.6 },
    { id: 'tsentralen-balkan', name: 'Централен Балкан', center: [24.90, 42.72], zoom: 9.2 },
    { id: 'iztochen-balkan',   name: 'Източен Балкан',   center: [26.60, 42.80], zoom: 9 }
  ];
  const DEFAULT_REGION = REGIONS[0].id;
  const regionOf = (id) => REGIONS.find((r) => r.id === id) || REGIONS[0];

  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const POI = {
    bridge:   { name: 'Мост',   svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M4 12Q12 2 20 12"/><path d="M2 19Q12 8 22 19"/><path d="M4 12v5M9.3 6.6v7M14.7 6.6v7M20 12v5"/></svg>' },
    shelter:  { name: 'Заслон', svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/></svg>' },
    fountain: { name: 'Чешма',  svg: '<svg viewBox="0 0 24 24" ' + S + ' aria-hidden="true"><path d="M12 3.5c3.4 4.3 5.8 7.3 5.8 10.2a5.8 5.8 0 0 1-11.6 0c0-2.9 2.4-5.9 5.8-10.2z"/></svg>' }
  };
  const FLAG_START = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
  const FLAG_FINISH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h12l-2.5 4 2.5 4H5"/></svg>';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const fmtKm = (km) => km == null || isNaN(km) ? '—' : String(Math.round(km * 10) / 10).replace('.', ',') + ' км';
  const isColor = (c) => /^#[0-9a-fA-F]{6}$/.test(c || '');

  // надписи: старт, финиш и свободни надписи се пазят в pois заедно с обектите
  const DEF_FLAG = { start: { text: 'Старт', icon: true, show: true }, finish: { text: 'Финиш', icon: true, show: true } };
  function flagOf(list, kind) {
    const f = list.find((p) => p.type === kind);
    return f ? { text: f.text ?? DEF_FLAG[kind].text, icon: f.icon !== false, show: f.show !== false } : { ...DEF_FLAG[kind] };
  }

  // ред от базата → обект за изгледа
  function fromRow(r, n) {
    const all = Array.isArray(r.pois) ? r.pois : [];
    return {
      n, uuid: r.id, slug: r.slug, name: r.name, status: r.status, region: regionOf(r.region).id,
      kmNum: r.km == null ? null : Number(r.km), km: fmtKm(r.km == null ? null : Number(r.km)),
      hours: r.hours || '—', level: r.level || '—',
      about: r.about || '', terrain: r.terrain || '', see: r.see || '', facts: r.facts || [],
      color: isColor(r.color) ? r.color : DEFAULT_COLOR,
      coords: (r.geometry?.coordinates || []).map((c) => [c[0], c[1]]),
      spots: Array.isArray(r.spots) ? r.spots : [],
      pois: all.filter((p) => POI[p.type]),
      labels: all.filter((p) => p.type === 'label' && p.text && Array.isArray(p.at)),
      start: flagOf(all, 'start'),
      finish: flagOf(all, 'finish')
    };
  }

  function bounds(coords) {
    const b = new maplibregl.LngLatBounds(coords[0], coords[0]);
    coords.forEach((c) => b.extend(c));
    return b;
  }

  // слоеве: сиво покривало + пътеки (публикувани плътни, чернови на пунктир)
  function addLayers(map) {
    map.addSource('eko-world', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon',
      coordinates: [[[-180,-85],[180,-85],[180,85],[-180,85],[-180,-85]]] } } });
    map.addLayer({ id: 'eko-dim', type: 'fill', source: 'eko-world',
      paint: { 'fill-color': '#7C817D', 'fill-opacity': 0, 'fill-opacity-transition': { duration: 400 } } });
    map.addSource('eko-trails', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const width = ['case', ['boolean', ['feature-state', 'selected'], false], 6, 4];
    map.addLayer({ id: 'eko-halo', type: 'line', source: 'eko-trails', layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 12, 8] } });
    map.addLayer({ id: 'eko-line', type: 'line', source: 'eko-trails', filter: ['!=', ['get', 'status'], 'draft'],
      layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': width } });
    map.addLayer({ id: 'eko-draft', type: 'line', source: 'eko-trails', filter: ['==', ['get', 'status'], 'draft'],
      layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': width, 'line-dasharray': [2, 1.5] } });
    map.addLayer({ id: 'eko-hit', type: 'line', source: 'eko-trails', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 24 } });
  }
  function setTrails(map, trails) {
    map.getSource('eko-trails').setData({ type: 'FeatureCollection', features: trails.filter((t) => t.coords.length > 1).map((t) => ({
      type: 'Feature', id: t.n, properties: { color: t.color, status: t.status || 'published', name: t.name },
      geometry: { type: 'LineString', coordinates: t.coords } })) });
  }
  let focused = null;
  function setFocus(map, n) {
    if (focused !== null) map.setFeatureState({ source: 'eko-trails', id: focused }, { selected: false });
    focused = n;
    if (n !== null) map.setFeatureState({ source: 'eko-trails', id: n }, { selected: true });
    const op = n === null ? 1 : ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0.15];
    ['eko-halo', 'eko-line', 'eko-draft'].forEach((l) => map.setPaintProperty(l, 'line-opacity', op));
    map.setPaintProperty('eko-dim', 'fill-opacity', n === null ? 0 : 0.5);
  }

  // елементи на маркерите
  function poiEl(type) {
    const el = document.createElement('div');
    el.className = 'eko-poi'; el.title = POI[type].name; el.innerHTML = POI[type].svg;
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', POI[type].name);
    return el;
  }
  // kind: 'start' | 'finish' | 'label'; icon=false → само текст
  function flagEl(kind, text, icon) {
    const el = document.createElement('div');
    el.className = 'eko-flag ' + kind;
    const ic = icon && kind === 'start' ? FLAG_START : icon && kind === 'finish' ? FLAG_FINISH : '';
    el.innerHTML = '<span class="pill">' + ic + '<span>' + esc(text) + '</span></span><span class="stem"></span><span class="dot"></span>';
    return el;
  }
  function spotEl(p, i) {
    const el = document.createElement('div');
    el.className = 'eko-spot ' + (p.side === 'l' ? 'l' : 'r');
    const photo = p.photo_url ? '<img src="' + esc(p.photo_url) + '" alt="">' : 'Снимка';
    el.innerHTML = '<button type="button" class="eko-card" aria-label="' + esc((i + 1) + '. ' + p.name) + '">' +
      '<div class="eko-photo">' + photo + '</div><div class="eko-text"><b>' + (i + 1) + '. ' + esc(p.name) + '</b>' +
      (p.text ? '<span>' + esc(p.text) + '</span>' : '') + '</div></button><span class="eko-pin" aria-hidden="true">' + (i + 1) + '</span>';
    return el;
  }

  // всички маркери на избрана пътека; връща функция за махане
  function showMarkers(map, t, onSpot) {
    const ms = [];
    const add = (el, at, anchor) => ms.push(new maplibregl.Marker({ element: el, anchor: anchor || 'center' }).setLngLat(at).addTo(map));
    t.pois.forEach((p) => add(poiEl(p.type), p.at));
    if (t.start.show && t.start.text) add(flagEl('start', t.start.text, t.start.icon), t.coords[0], 'bottom');
    if (t.finish.show && t.finish.text) add(flagEl('finish', t.finish.text, t.finish.icon), t.coords[t.coords.length - 1], 'bottom');
    t.labels.forEach((l) => add(flagEl('label', l.text, false), l.at, 'bottom'));
    t.spots.forEach((p, i) => {
      const el = spotEl(p, i);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.eko-spot').forEach((m) => m.classList.toggle('front', m === el));
        if (onSpot) onSpot(p, i);
      });
      add(el, p.at);
    });
    return () => ms.forEach((m) => m.remove());
  }

  function infoHtml(t) {
    let h = '';
    if (t.about) h += '<div><h3>За маршрута</h3><p>' + esc(t.about) + '</p></div>';
    if (t.terrain) h += '<div><h3>Терен</h3><p>' + esc(t.terrain) + '</p></div>';
    if (t.see) h += '<div><h3>Какво ще видиш</h3><p>' + esc(t.see) + '</p></div>';
    return h;
  }

  return { PALETTE, DEFAULT_COLOR, REGIONS, DEFAULT_REGION, regionOf, POI, DEF_FLAG, esc, fmtKm, fromRow, bounds, addLayers, setTrails, setFocus, poiEl, flagEl, spotEl, showMarkers, infoHtml };
})();
