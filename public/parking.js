(() => {
  const svg = document.getElementById('map');
  const mapCtl = document.getElementById('mapCtl');
  if (!svg || !mapCtl) return;

  const NS = 'http://www.w3.org/2000/svg';
  const BOUNDS = { south: 13.45, west: 100.3, north: 14, east: 100.98 };
  const LAT0 = 14, LNG0 = 100.3, PX = 40, KX = 108.1, KY = 110.57;
  const project = (lat, lon) => [(lon - LNG0) * KX * PX, (LAT0 - lat) * KY * PX];
  const features = [];
  let layer, dialog, body, dataUnavailable = false, loading = true, renderTimer, enabled = false;
  let clusterLookup = [];

  const button = document.createElement('button');
  button.id = 'parkingMapBtn';
  button.type = 'button';
  button.className = 'icon-btn glass';
  button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  button.setAttribute('aria-label', 'Show mapped U-lock locations');
  button.title = 'U-lock locations';
  mapCtl.prepend(button);

  dialog = document.createElement('dialog');
  dialog.id = 'parkingDialog';
  dialog.setAttribute('aria-labelledby', 'parkingTitle');
  dialog.innerHTML = '<div class="parking-shell"><div id="parkingDialogBody"></div><div class="parking-actions"><button type="button" data-parking-close>Close</button></div></div>';
  document.body.append(dialog);
  body = document.getElementById('parkingDialogBody');

  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const tagsFor = item => item.tags || {};
  const uStandMapped = item => tagsFor(item).bicycle_parking === 'stands' || /u.?shaped|inverted.?u|u-rack|stands/.test(String(tagsFor(item)['bicycle_parking:stand_type'] || '').toLowerCase());
  const getCamera = () => {
    const value = document.getElementById('cam')?.getAttribute('transform') || '';
    const match = value.match(/translate\(\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)\s*\)\s*scale\(\s*(-?\d+(?:\.\d+)?)\s*\)/);
    return match ? { x: Number(match[1]), y: Number(match[2]), k: Number(match[3]) } : { x: 0, y: 0, k: 1 };
  };
  const visibleItems = () => {
    const camera = getCamera(), rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height || !camera.k) return [];
    const left = -camera.x / camera.k, top = -camera.y / camera.k;
    const right = (rect.width - camera.x) / camera.k, bottom = (rect.height - camera.y) / camera.k;
    return features.filter(item => {
      const [x, y] = item.xy;
      return x >= left && x <= right && y >= top && y <= bottom;
    });
  };
  const detail = (label, value) => value == null || value === '' ? '' : `<div class="parking-detail"><strong>${esc(label)}</strong>${esc(value)}</div>`;
  const documentedStatus = item => {
    const t = tagsFor(item);
    if (uStandMapped(item)) return 'U-shaped stand is tagged in OSM; physical shape, condition, and security are not independently verified.';
    return 'Mapped bicycle parking. Locking and security details are not documented.';
  };
  const showFacility = item => {
    const t = tagsFor(item);
    const routeBtn = `<button class="btn-neon" data-act="parking-route-here" data-lat="${item.lat}" data-lng="${item.lon}">Route here</button>`;
    body.innerHTML = `<div class="parking-label">OpenStreetMap · mapped, not independently verified</div><h2 id="parkingTitle">${esc(t.name || t['name:en'] || 'U-lock location')}</h2><p>${esc(documentedStatus(item))}</p>${detail('Parking type', t.bicycle_parking || 'Not specified in OSM')}${detail('Stand type', t['bicycle_parking:stand_type'])}${detail('Capacity', t.capacity)}${detail('Covered', t.covered)}${detail('Access', t.access)}${detail('Opening hours', t.opening_hours)}${detail('Fee', t.fee)}${detail('Last OSM check date', t.check_date || t['survey:date'])}${detail('Coordinates', `${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}`)}${detail('Source', 'OpenStreetMap')}<div class="mt-4 grid grid-cols-2 gap-2"><button class="btn-ghost" data-parking-close>Close</button>${routeBtn}</div>`;
    dialog.showModal();
  };
  const showCluster = items => {
    body.innerHTML = `<div class="parking-label">Mapped U-lock locations · OpenStreetMap</div><h2 id="parkingTitle">${items.length} nearby locations</h2><p>Zoom in to inspect individual mapped facilities. Pins show OSM tags, not verified security.</p>${items.slice(0, 8).map(item => `<div class="parking-detail"><strong>${esc(item.tags?.name || item.tags?.['name:en'] || 'Unnamed facility')}</strong>${esc(item.tags?.bicycle_parking || 'Parking type not specified')}</div>`).join('')}`;
    dialog.showModal();
  };
  const distanceToDestination = item => {
    const destination = window.GL?.endpoint?.(window.GL?.state?.B);
    if (!destination || !Number.isFinite(destination.lat) || !Number.isFinite(destination.lng)) return Infinity;
    const rad = value => value * Math.PI / 180;
    const dLat = rad(item.lat - destination.lat), dLon = rad(item.lon - destination.lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(destination.lat)) * Math.cos(rad(item.lat)) * Math.sin(dLon / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  const showFilters = () => {
    const current = visibleItems().length;
    const destination = window.GL?.endpoint?.(window.GL?.state?.B);
    const nearby = features.map(item => ({ item, metres: distanceToDestination(item) })).filter(entry => entry.metres <= 300).sort((a, b) => a.metres - b.metres);
    const nearbyMarkup = destination ? loading ? '<div class="parking-detail"><strong>Searching mapped U-lock locations…</strong>Checking OSM data around your destination.</div>' : nearby.length ? `<h3>Within 300 m of destination</h3>${nearby.map(({ item, metres }) => `<div class="parking-detail"><strong>${esc(item.tags?.name || item.tags?.['name:en'] || 'Mapped U-lock stand')}</strong>${Math.round(metres)} m · ${esc(item.tags?.bicycle_parking || 'bicycle parking')} · OSM mapped<button class="btn-neon" data-act="parking-route-here" data-lat="${item.lat}" data-lng="${item.lon}">Route here to park</button></div>`).join('')}` : '<div class="parking-detail"><strong>No mapped U-lock locations found within 300 m</strong>None appear in the current OSM data; this does not prove there are none onsite.</div>' : '<p>Set a destination to check mapped locations within 300 m of it.</p>';
    body.innerHTML = `<div class="parking-label">OpenStreetMap coverage · Bangkok</div><h2 id="parkingTitle">U-lock locations</h2><p>Only bicycle parking with a mapped U-shaped stand tag is included. OSM records are not an independent real-world verification.</p><div class="parking-detail"><strong>Mapped U-lock locations in Bangkok</strong>${loading ? 'Loading…' : features.length}</div><div class="parking-detail"><strong>Locations currently in view</strong><span data-parking-visible>${loading ? '…' : current}</span></div>${nearbyMarkup}<p>Use the map control to show the pins around the whole mapped Bangkok area as you pan and zoom.</p>`;
    if (!dialog.open) dialog.showModal();
  };

  const draw = () => {
    const cam = document.getElementById('cam');
    if (!cam) return;
    if (!layer || !layer.isConnected) {
      layer = document.createElementNS(NS, 'g');
      layer.id = 'parkingPins';
      cam.append(layer);
    }
    layer.replaceChildren();
    clusterLookup = [];
    if (!enabled) return;
    const visible = visibleItems(), camera = getCamera(), cell = Math.max(24, 42 / Math.max(camera.k, 0.2));
    const bins = new Map();
    for (const item of visible) {
      const [x, y] = item.xy, key = `${Math.floor(x / cell)}:${Math.floor(y / cell)}`;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(item);
    }
    const fragment = document.createDocumentFragment();
    for (const items of bins.values()) {
      const x = items.reduce((sum, item) => sum + item.xy[0], 0) / items.length;
      const y = items.reduce((sum, item) => sum + item.xy[1], 0) / items.length;
      const index = clusterLookup.push(items) - 1;
      const group = document.createElementNS(NS, 'g');
      group.setAttribute('class', 'parking-dot');
      group.setAttribute('data-parking-index', String(index));
      group.setAttribute('data-x', x.toFixed(2));
      group.setAttribute('data-y', y.toFixed(2));
      group.setAttribute('transform', `translate(${x} ${y}) scale(${1 / camera.k})`);
      group.setAttribute('role', 'button');
      group.setAttribute('tabindex', '0');
      group.setAttribute('aria-label', items.length === 1 ? `U-lock location: ${items[0].tags?.name || 'unnamed'}` : `${items.length} mapped U-lock locations`);
      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('r', items.length > 1 ? '10' : '7');
      circle.setAttribute('fill', '#07130f');
      circle.setAttribute('stroke', '#fbbf24');
      circle.setAttribute('stroke-width', '2');
      group.append(circle);
      const text = document.createElementNS(NS, 'text');
      text.textContent = items.length > 1 ? `L${items.length}` : 'L';
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('y', items.length > 1 ? '3' : '2.7');
      text.setAttribute('fill', '#fbbf24');
      text.setAttribute('font-size', '7');
      text.setAttribute('font-weight', '800');
      group.append(text);
      fragment.append(group);
    }
    layer.append(fragment);
  };

  window.__rrParkingHit = event => {
    const group = event.target?.closest?.('[data-parking-index]');
    if (!group) return false;
    const items = clusterLookup[Number(group.getAttribute('data-parking-index'))];
    if (!items?.length) return false;
    if (items.length === 1) showFacility(items[0]); else showCluster(items);
    return true;
  };
  svg.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && window.__rrParkingHit(event)) event.preventDefault();
  });

  mapCtl.addEventListener('click', event => {
    if (!event.target.closest?.('#parkingMapBtn')) return;
    enabled = true;
    if (features.length) window.GL?.fitView(features.map(item => item.xy), 700);
    draw();
    if (dataUnavailable) {
      body.innerHTML = '<div class="parking-label">OpenStreetMap</div><h2 id="parkingTitle">Data unavailable</h2><p>Mapped U-lock locations could not be loaded right now. Please try again later. No placeholder pins are shown.</p>';
      if (!dialog.open) dialog.showModal();
    } else showFilters();
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-parking-close]')) dialog.close();
    if (event.target === dialog) dialog.close();
    const routeBtn = event.target.closest('[data-act="parking-route-here"]');
    if (routeBtn) {
      dialog.close();
      const lat = Number(routeBtn.dataset.lat), lng = Number(routeBtn.dataset.lng);
      if (!navigator.geolocation) return toast('No GPS available. Add a start location to route.', 'warn');
      navigator.geolocation.getCurrentPosition(pos => {
        const from = { id: 'parking-route-start', n: 'Your current location', th: 'ตำแหน่งของคุณ', lat: pos.coords.latitude, lng: pos.coords.longitude, xy: project(pos.coords.latitude, pos.coords.longitude), t: 'pin' };
        const to = { id: 'parking-route-lock', n: 'U-lock', lat, lng, xy: project(lat, lng), t: 'pin' };
        EXTRA[from.id] = from; EXTRA[to.id] = to;
        state.A = from.id; state.B = to.id; state.active = 'fastest';
        closeModal(); setTab('map'); populateSelects(); replan(true);
        toast('Routing to U-lock', 'ok');
      }, () => toast('Could not get your location.', 'warn'), { enableHighAccuracy: true });
    }
  });

  const scheduleDraw = () => {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(draw, 140);
  };
  const observer = new MutationObserver(scheduleDraw);
  const watchCamera = () => {
    const cam = document.getElementById('cam');
    if (cam) observer.observe(cam, { attributes: true, attributeFilter: ['transform'] });
  };
  watchCamera();
  window.addEventListener('resize', scheduleDraw, { passive: true });
  fetch('/api/osm/parking', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) })
    .then(response => { if (!response.ok) throw new Error('Parking data unavailable'); return response.json(); })
    .then(payload => {
      if (!Array.isArray(payload.features)) throw new Error('Invalid parking data');
      const seen = new Set();
      for (const item of payload.features) {
        if (!item || typeof item.id !== 'string' || !Number.isFinite(item.lat) || !Number.isFinite(item.lon) || item.lat < BOUNDS.south || item.lat > BOUNDS.north || item.lon < BOUNDS.west || item.lon > BOUNDS.east || seen.has(item.id)) continue;
        seen.add(item.id);
        item.xy = project(item.lat, item.lon);
        features.push(item);
      }
      loading = false;
      window.__rrParkingFeatures = features;
      draw();
      if (enabled && dialog.open) showFilters();
    })
    .catch(() => {
      loading = false;
      dataUnavailable = true;
      button.setAttribute('aria-label', 'U-lock data unavailable');
      button.title = 'Mapped U-lock data is temporarily unavailable';
    });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !dialog.open) return;
    dialog.close();
  });
})();
