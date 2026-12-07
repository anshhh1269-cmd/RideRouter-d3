(() => {
  const svg = document.getElementById('map');
  const mapCtl = document.getElementById('mapCtl');
  if (!svg || !mapCtl) return;

  const NS = 'http://www.w3.org/2000/svg';
  const BOUNDS = { south: 13.45, west: 100.3, north: 14, east: 100.98 };
  const LAT0 = 14, LNG0 = 100.3, PX = 40, KX = 108.1, KY = 110.57;
  const project = (lat, lon) => [(lon - LNG0) * KX * PX, (LAT0 - lat) * KY * PX];
  const features = [];
  let layer, dialog, body, dataUnavailable = false, loading = true, filters = { show: true, type: 'all', locking: false }, renderTimer;
  let clusterLookup = [];

  const button = document.createElement('button');
  button.id = 'parkingMapBtn';
  button.type = 'button';
  button.className = 'icon-btn glass';
  button.textContent = 'P';
  button.setAttribute('aria-label', 'Bicycle parking map and filters');
  button.title = 'Mapped bicycle parking';
  mapCtl.prepend(button);

  dialog = document.createElement('dialog');
  dialog.id = 'parkingDialog';
  dialog.setAttribute('aria-labelledby', 'parkingTitle');
  dialog.innerHTML = '<div class="parking-shell"><div id="parkingDialogBody"></div><div class="parking-actions"><button type="button" data-parking-close>Close</button></div></div>';
  document.body.append(dialog);
  body = document.getElementById('parkingDialogBody');

  const esc = (value) => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const tagsFor = (item) => item.tags || {};
  const kind = (item) => String(tagsFor(item).bicycle_parking || 'unspecified').toLowerCase();
  const rackKinds = ['stands', 'wide_stands', 'wall_loops', 'rack'];
  const uStandMapped = (item) => /u.?shaped|inverted.?u|u-rack/.test(String(tagsFor(item)['bicycle_parking:stand_type'] || '').toLowerCase());
  const lockingMapped = (item) => kind(item) === 'lockers' || rackKinds.includes(kind(item)) || uStandMapped(item) || ['yes', 'designated'].includes(String(tagsFor(item).lockable || '').toLowerCase());
  const matches = (item) => {
    if (filters.type !== 'all' && kind(item) !== filters.type) return false;
    if (filters.locking && !lockingMapped(item)) return false;
    return true;
  };
  const getCamera = () => {
    const value = document.getElementById('cam')?.getAttribute('transform') || '';
    const match = value.match(/translate\(([-\d.]+)\s+([-\d.]+)\)\s+scale\(([-\d.]+)\)/);
    return match ? { x: Number(match[1]), y: Number(match[2]), k: Number(match[3]) } : { x: 0, y: 0, k: 1 };
  };
  const visibleItems = () => {
    const camera = getCamera(), rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height || !camera.k) return [];
    const left = -camera.x / camera.k, top = -camera.y / camera.k;
    const right = (rect.width - camera.x) / camera.k, bottom = (rect.height - camera.y) / camera.k;
    return features.filter(item => {
      if (!matches(item)) return false;
      const [x, y] = item.xy;
      return x >= left && x <= right && y >= top && y <= bottom;
    });
  };
  const detail = (label, value) => value == null || value === '' ? '' : `<div class="parking-detail"><strong>${esc(label)}</strong>${esc(value)}</div>`;
  const documentedStatus = (item) => {
    const t = tagsFor(item);
    if (kind(item) === 'lockers') return 'Lockers mapped; independently verified security is not available.';
    if (uStandMapped(item)) return 'U-shaped stand is explicitly tagged in OSM; shape and condition are not verified.';
    if (rackKinds.includes(kind(item))) return 'Rack/stand type mapped; check its shape and condition on site before relying on it.';
    if (t.lockable === 'yes' || t.secure === 'yes') return 'A locking/security attribute is mapped; this is not independently verified.';
    if (t.supervised === 'yes' || t.surveillance === 'yes') return 'Supervision or surveillance is mapped; this is not independently verified.';
    return 'Mapped bicycle parking. Locking and security details are not documented.';
  };
  const showFacility = (item) => {
    const t = tagsFor(item);
    body.innerHTML = `<div class="parking-label">OpenStreetMap · mapped, not independently verified</div><h2 id="parkingTitle">${esc(t.name || t['name:en'] || 'Bicycle parking')}</h2><p>${esc(documentedStatus(item))}</p>${detail('Parking type', t.bicycle_parking || 'Not specified in OSM')}${detail('Stand type', t['bicycle_parking:stand_type'])}${detail('Capacity', t.capacity)}${detail('Covered', t.covered)}${detail('Locking facilities', kind(item) === 'lockers' ? 'Lockers mapped; security not independently verified' : uStandMapped(item) ? 'U-shaped stand tag mapped; verify onsite' : rackKinds.includes(kind(item)) ? 'Rack/stand type mapped; check onsite' : t.lockable || t.secure || 'Not documented')}${detail('Access', t.access)}${detail('Opening hours', t.opening_hours)}${detail('Fee', t.fee)}${detail('Last OSM check date', t.check_date || t['survey:date'])}${detail('Coordinates', `${item.lat.toFixed(5)}, ${item.lon.toFixed(5)}`)}${detail('Source', 'OpenStreetMap')}`;
    dialog.showModal();
  };
  const showCluster = (items) => {
    body.innerHTML = `<div class="parking-label">Mapped bicycle parking · OpenStreetMap</div><h2 id="parkingTitle">${items.length} nearby locations</h2><p>Zoom in to inspect individual mapped facilities. The pins are mapped locations, not verified security claims.</p>${items.slice(0, 8).map(item => `<div class="parking-detail"><strong>${esc(item.tags?.name || item.tags?.['name:en'] || 'Unnamed facility')}</strong>${esc(item.tags?.bicycle_parking || 'Parking type not specified')}</div>`).join('')}`;
    dialog.showModal();
  };
  const showFilters = () => {
    const current = visibleItems().length;
    const types = [...new Set(features.map(kind))].sort();
    body.innerHTML = `<div class="parking-label">OpenStreetMap coverage · Bangkok</div><h2 id="parkingTitle">Bicycle parking</h2><p>Mapped locations are not a complete inventory of real-world facilities. OSM pins are not independent security verification.</p><div class="parking-detail"><strong>Mapped locations in RideRouter data</strong>${loading ? 'Loading…' : features.length}</div><div class="parking-detail"><strong>Matching locations in current map area</strong><span data-parking-visible>${loading ? '…' : current}</span></div><div class="parking-detail"><strong>Independently verified locations</strong>Not available · this app has no authenticated verification flow</div><label class="parking-row"><input id="parkingShowToggle" type="checkbox" ${filters.show ? 'checked' : ''}> Show map pins</label><label for="parkingTypeFilter" class="parking-row">Parking type</label><select id="parkingTypeFilter"><option value="all">All mapped types</option>${types.map(type => `<option value="${esc(type)}" ${filters.type === type ? 'selected' : ''}>${esc(type.replaceAll('_', ' '))}</option>`).join('')}</select><label class="parking-row"><input id="parkingLockFilter" type="checkbox" ${filters.locking ? 'checked' : ''}> Show rack/stand/locker types or documented lockable features</label><p>Rack/stand types can include U-style racks, but OSM does not confirm exact shape, condition, or security. Source: OpenStreetMap; data may be incomplete or outdated.</p>`;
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
    if (!filters.show) return;
    const visible = visibleItems(), camera = getCamera(), cell = Math.max(24, 42 / Math.max(camera.k, 0.2));
    const bins = new Map();
    for (const item of visible) {
      const [x, y] = item.xy, key = `${Math.floor(x / cell)}:${Math.floor(y / cell)}:${lockingMapped(item) ? 'lockable' : 'parking'}`;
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
      const locking = items.every(lockingMapped);
      const markerColor = locking ? '#fbbf24' : '#6ee7b7';
      group.setAttribute('aria-label', items.length === 1 ? `${locking ? 'Rack/stand/locker type mapped; check onsite' : 'Bicycle parking'}: ${items[0].tags?.name || 'unnamed'}` : `${items.length} mapped ${locking ? 'rack/stand/locker locations; check onsite' : 'bicycle parking locations'}`);
      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('r', items.length > 1 ? '10' : '7');
      circle.setAttribute('fill', '#07130f');
      circle.setAttribute('stroke', markerColor);
      circle.setAttribute('stroke-width', '2');
      group.append(circle);
      if (items.length > 1) {
        const text = document.createElementNS(NS, 'text');
        text.textContent = `${locking ? 'L' : 'P'}${items.length}`;
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('y', '3');
        text.setAttribute('fill', markerColor);
        text.setAttribute('font-size', '7');
        text.setAttribute('font-weight', '700');
        group.append(text);
      } else {
        const text = document.createElementNS(NS, 'text');
        text.textContent = locking ? 'L' : 'P';
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('y', '2.7');
        text.setAttribute('fill', markerColor);
        text.setAttribute('font-size', '7');
        text.setAttribute('font-weight', '800');
        group.append(text);
      }
      fragment.append(group);
    }
    layer.append(fragment);
  };

  window.__rrParkingHit = (event) => {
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
    if (event.target !== button) return;
    if (dataUnavailable) {
      body.innerHTML = '<div class="parking-label">OpenStreetMap</div><h2 id="parkingTitle">Data unavailable</h2><p>Mapped bicycle parking could not be loaded right now. Please try again later. No placeholder pins are shown.</p>';
      if (!dialog.open) dialog.showModal();
    } else showFilters();
  });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-parking-close]')) dialog.close();
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('change', event => {
    if (event.target.id === 'parkingShowToggle') filters.show = event.target.checked;
    if (event.target.id === 'parkingTypeFilter') filters.type = event.target.value;
    if (event.target.id === 'parkingLockFilter') filters.locking = event.target.checked;
    if (['parkingShowToggle', 'parkingTypeFilter', 'parkingLockFilter'].includes(event.target.id)) {
      const count = body.querySelector('[data-parking-visible]');
      if (count) count.textContent = String(visibleItems().length);
      draw();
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
      draw();
    })
    .catch(() => {
      loading = false;
      dataUnavailable = true;
      button.setAttribute('aria-label', 'Bicycle parking data unavailable');
      button.title = 'Mapped bicycle parking data is temporarily unavailable';
    });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !dialog.open) return;
    dialog.close();
  });
})();
