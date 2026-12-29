/*
 * Struggle Map - globe view.
 *
 * A 3D globe (MapLibre GL, loaded only the first time someone opens it) that
 * shows the same filtered disputes as the flat map. app_alt.js tells it when the
 * filters change through window.StruggleGlobe.update(actions), and the globe
 * opens disputes through window.openDetailFromPopup(actionId).
 *
 * The globe is the default view. The flat map is opened with the toggle button
 * or ?view=map in the URL; ?view=globe forces the globe. The last choice made
 * with the button is remembered in localStorage ('sm-view').
 */
(function () {
    'use strict';

    const MAPLIBRE_VERSION = '5';
    const MAPLIBRE_JS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;
    const MAPLIBRE_CSS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
    // Tiles come from js/basemap.js (themed map or satellite + labels); this is only a fallback.
    const FALLBACK_TILES = [{
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        maxZoom: 16, themed: true,
        attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
    }];
    const tileSets = () => (window.StruggleBasemap ? window.StruggleBasemap.layers() : FALLBACK_TILES);
    const HOME = { center: [134, -26], zoom: 2.6 };
    const SOURCE = 'disputes';
    const CLUSTER_MAX_ZOOM = 15; // beyond this, markers on the same spot are spread out on click

    let container = null;
    let button = null;
    let map = null;
    let loading = null;
    let active = false;
    let actions = [];
    let byAction = new Map();
    const markers = new Map();      // key -> maplibregl.Marker currently on the globe
    const markerCache = new Map();  // key -> maplibregl.Marker (reused between renders)
    let popup = null;
    let previousMarkers = [];       // greyed-out earlier locations of the selected dispute
    let selectedMarkers = [];       // the selected dispute's own locations, outside the clusters
    let selectedId = null;
    let baseLayerIds = [];

    const app = () => window.StruggleMapApp || {};

    // ─── Loading MapLibre on demand ───
    function loadMapLibre() {
        if (window.maplibregl) return Promise.resolve(window.maplibregl);
        if (loading) return loading;
        loading = new Promise((resolve, reject) => {
            const css = document.createElement('link');
            css.rel = 'stylesheet';
            css.href = MAPLIBRE_CSS;
            document.head.appendChild(css);
            const js = document.createElement('script');
            js.src = MAPLIBRE_JS;
            js.onload = () => resolve(window.maplibregl);
            js.onerror = () => { loading = null; reject(new Error('Could not load the globe library')); };
            document.head.appendChild(js);
        });
        return loading;
    }

    // ─── Data ───
    function toGeoJSON(list) {
        const features = [];
        byAction = new Map();
        list.forEach(action => {
            byAction.set(action.actionId, action);
            if (action.actionId === selectedId) return; // shown un-clustered instead
            const latest = action.latestEntry;
            (latest.locations || []).forEach((loc, i) => {
                if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return;
                features.push({
                    type: 'Feature',
                    geometry: { type: 'Point', coordinates: [loc.lng, loc.lat] },
                    properties: { actionId: action.actionId, i, type: latest.type || 'default' },
                });
            });
        });
        return { type: 'FeatureCollection', features };
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text == null ? '' : String(text);
        return div.innerHTML;
    }

    // ─── Markers (HTML so they match the flat map's icons) ───
    function pointMarker(props, coords) {
        const key = `p:${props.actionId}:${props.i}`;
        let m = markerCache.get(key);
        if (!m) {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'globe-marker custom-emoji-marker';
            const action = byAction.get(props.actionId);
            const info = (app().getTypeInfo || (() => ({ label: '' })))(props.type);
            el.title = action ? `${action.latestEntry.title} (${info.label})` : '';
            el.setAttribute('aria-label', el.title || 'Dispute');
            el.innerHTML = app().getEmojiHtml ? app().getEmojiHtml(props.type, 18) : '●';
            el.addEventListener('click', ev => { ev.stopPropagation(); showPopup(props.actionId, props.i, coords); });
            m = new window.maplibregl.Marker({ element: el }).setLngLat(coords);
            markerCache.set(key, m);
        }
        return [key, m];
    }

    // ─── Spread out overlapping markers ("spiderfy"), like the flat map ───
    // When a cluster can't be split by zooming (its places are on top of each other),
    // clicking it fans its markers out in a circle with a line back to the real spot.
    const SPIDER_LINES = 'spider-lines';
    let spider = null; // { clusterKey, markers: [], center }

    // Fold the fan back into its bubble. Animated like Leaflet.markercluster unless
    // `instant` (used when the markers underneath are about to be rebuilt anyway).
    function unspiderfy(instant = false) {
        if (!spider) return;
        const closing = spider;
        spider = null;
        const finish = () => {
            closing.markers.forEach(m => m.remove());
            if (!spider && map.getSource(SPIDER_LINES)) map.getSource(SPIDER_LINES).setData({ type: 'FeatureCollection', features: [] });
            syncMarkers();
        };
        if (instant) { cancelAnimationFrame(closing.raf); finish(); return; }
        closing.markers.forEach(m => m.getElement().classList.add('spider-fading'));
        animateSpider(closing, closing.t, 0, finish);
    }

    const SPIDER_MS = 200; // Leaflet.markercluster's spiderfy animation length
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    function animateSpider(sp, from, to, done) {
        cancelAnimationFrame(sp.raf);
        const start = performance.now();
        const step = now => {
            const k = Math.min(1, (now - start) / SPIDER_MS);
            sp.t = from + (to - from) * easeOut(k);
            layoutSpider(sp);
            if (k < 1) sp.raf = requestAnimationFrame(step);
            else if (done) done();
        };
        sp.raf = requestAnimationFrame(step);
    }

    // Pixel spots around the centre: a circle for a few markers, a spiral for many,
    // as Leaflet.markercluster does. Recomputed as the view moves, so the fan keeps
    // its size on screen while you pan, zoom or open a dispute.
    function spiderSpots(centre, n) {
        const spots = [];
        if (n <= 8) {
            const r = Math.max(34, n * 9);
            for (let i = 0; i < n; i++) {
                const a = (2 * Math.PI * i) / n - Math.PI / 2;
                spots.push([centre.x + r * Math.cos(a), centre.y + r * Math.sin(a)]);
            }
            return spots;
        }
        let len = 11, ang = 0;
        for (let i = n; i >= 0; i--) {
            if (i < n) spots[i] = [centre.x + len * Math.cos(ang), centre.y + len * Math.sin(ang)];
            ang += 28 / len + i * 0.0005;
            len += (2 * Math.PI * 5) / ang;
        }
        return spots;
    }

    function layoutSpider(sp = spider) {
        if (!sp || !sp.markers) return;
        const t = sp.t == null ? 1 : sp.t;
        const centre = map.project(sp.center);
        const spots = spiderSpots(centre, sp.markers.length);
        const legs = sp.markers.map((m, i) => {
            const x = centre.x + (spots[i][0] - centre.x) * t;
            const y = centre.y + (spots[i][1] - centre.y) * t;
            const ll = map.unproject([x, y]);
            m.setLngLat(ll);
            m.getElement().style.opacity = String(Math.min(1, 0.2 + t));
            return { type: 'Feature', geometry: { type: 'LineString', coordinates: [sp.center, [ll.lng, ll.lat]] }, properties: {} };
        });
        if (map.getSource(SPIDER_LINES)) map.getSource(SPIDER_LINES).setData({ type: 'FeatureCollection', features: legs });
    }

    // Is this spot (lng/lat) where the open fan is centred?
    function atSpiderCentre(coords) {
        if (!spider) return false;
        const a = map.project(spider.center), b = map.project(coords);
        return Math.hypot(a.x - b.x, a.y - b.y) < 3;
    }

    function markSpiderSelection() {
        if (!spider) return;
        spider.markers.forEach(m => m.getElement().classList.toggle('related-location-marker', m._actionId === selectedId));
    }

    async function spiderfy(props, coords) {
        unspiderfy(true);
        const leaves = await map.getSource(SOURCE).getClusterLeaves(props.cluster_id, Infinity, 0);
        if (!leaves.length) return;
        const ms = leaves.map(f => {
            const p = f.properties;
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'globe-marker custom-emoji-marker spider-leg';
            const action = byAction.get(p.actionId);
            const info = (app().getTypeInfo || (() => ({ label: '' })))(p.type);
            el.title = action ? `${action.latestEntry.title} (${info.label})` : '';
            el.setAttribute('aria-label', el.title || 'Dispute');
            el.innerHTML = app().getEmojiHtml ? app().getEmojiHtml(p.type, 18) : '●';
            const m = new window.maplibregl.Marker({ element: el }).setLngLat(coords).addTo(map);
            m._actionId = p.actionId;
            el.addEventListener('click', ev => {
                ev.stopPropagation();
                const ll = m.getLngLat();
                showPopup(p.actionId, p.i, [ll.lng, ll.lat]);
            });
            return m;
        });
        spider = { markers: ms, center: coords, t: 0 };
        layoutSpider();
        markSpiderSelection();
        syncMarkers();
        animateSpider(spider, 0, 1); // fan out from the bubble
    }

    function clusterMarker(props, coords) {
        const key = `c:${props.cluster_id}:${props.point_count}`;
        let m = markerCache.get(key);
        if (!m) {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'globe-cluster';
            const n = props.point_count;
            const size = n < 10 ? 32 : n < 50 ? 38 : 46;
            el.style.width = el.style.height = `${size}px`;
            el.textContent = props.point_count_abbreviated || n;
            el.setAttribute('aria-label', `${n} locations - click to zoom in`);
            el.addEventListener('click', async ev => {
                ev.stopPropagation();
                try {
                    const zoom = await map.getSource(SOURCE).getClusterExpansionZoom(props.cluster_id);
                    if (zoom > CLUSTER_MAX_ZOOM || map.getZoom() >= CLUSTER_MAX_ZOOM) {
                        // Zooming won't separate them: spread them out instead.
                        if (map.getZoom() < CLUSTER_MAX_ZOOM - 0.5) {
                            map.once('moveend', () => spiderfy(props, coords));
                            map.easeTo({ center: coords, zoom: CLUSTER_MAX_ZOOM, duration: 700 });
                        } else {
                            spiderfy(props, coords);
                        }
                    } else {
                        map.easeTo({ center: coords, zoom: Math.min(zoom + 0.5, 16), duration: 700 });
                    }
                } catch (e) {
                    map.easeTo({ center: coords, zoom: map.getZoom() + 2 });
                }
            });
            m = new window.maplibregl.Marker({ element: el }).setLngLat(coords);
            markerCache.set(key, m);
        }
        return [key, m];
    }

    function syncMarkers() {
        if (!map || !map.getSource(SOURCE) || !map.isSourceLoaded(SOURCE)) return;
        const next = new Map();
        for (const f of map.querySourceFeatures(SOURCE)) {
            const coords = f.geometry.coordinates;
            const [key, m] = f.properties.cluster ? clusterMarker(f.properties, coords) : pointMarker(f.properties, coords);
            if (next.has(key)) continue;
            // The bubble the fan came out of stays hidden while the fan is open.
            if (f.properties.cluster) m.getElement().classList.toggle('is-spiderfied', atSpiderCentre(coords));
            next.set(key, m);
            if (!markers.has(key)) m.addTo(map);
        }
        markers.forEach((m, key) => { if (!next.has(key)) m.remove(); });
        markers.clear();
        next.forEach((m, k) => markers.set(k, m));
    }

    function showPopup(actionId, i, coords) {
        const action = byAction.get(actionId);
        if (!action) return;
        const e = action.latestEntry;
        const loc = (e.locations || [])[i] || {};
        const fmt = app().formatDate || (d => d);
        const html = `
            <div class="globe-popup">
                <strong>${escapeHtml(e.title)}</strong>
                <div>${app().locLinkHtml ? app().locLinkHtml(loc, escapeHtml(loc.name || loc.city || '')) : escapeHtml(loc.name || loc.city || '')}${e.startDate ? ` · ${escapeHtml(fmt(e.startDate))}` : ''}</div>
                ${app().popupWhenHtml ? app().popupWhenHtml(e, loc) : ''}
                <div class="globe-popup-muted">${escapeHtml([e.union, e.industry].filter(Boolean).join(' · '))}</div>
                <button class="btn" type="button" data-open="${escapeHtml(actionId)}">Details</button>
            </div>`;
        if (popup) popup.remove();
        popup = new window.maplibregl.Popup({ offset: 14, maxWidth: '260px', className: 'globe-popup-wrap', focusAfterOpen: false })
            .setLngLat(coords).setHTML(html).addTo(map);
        const btn = popup.getElement().querySelector('[data-open]');
        if (btn) btn.addEventListener('click', () => {
            if (popup) popup.remove();
            if (window.openDetailFromPopup) window.openDetailFromPopup(actionId);
        });
    }

    // ─── Base map ───
    function baseStyle(sets) {
        const sources = {}, layers = [];
        sets.forEach((t, i) => {
            sources[`bm-${i}`] = { type: 'raster', tiles: [t.url], tileSize: 256, maxzoom: t.maxZoom || 16, attribution: t.attribution || '' };
            layers.push({ id: `bm-${i}`, type: 'raster', source: `bm-${i}` });
        });
        return { sources, layers };
    }

    function applyBasemap(sets) {
        container.classList.toggle('is-themed', !!(sets[0] && sets[0].themed));
        if (!map || !map.isStyleLoaded()) return;
        baseLayerIds.forEach(id => { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); });
        const { sources, layers } = baseStyle(sets);
        const before = map.getLayer('disputes-hit') ? 'disputes-hit' : undefined;
        Object.entries(sources).forEach(([id, src]) => map.addSource(id, src));
        layers.forEach(l => map.addLayer(l, before));
        baseLayerIds = layers.map(l => l.id);
    }

    // ─── Earlier locations of the selected dispute ───
    function clearPrevious() {
        previousMarkers.forEach(m => m.remove());
        previousMarkers = [];
        selectedMarkers.forEach(m => m.remove());
        selectedMarkers = [];
    }

    function refreshSource() {
        if (!map || !map.getSource(SOURCE)) return;
        markers.forEach(m => m.remove());
        markers.clear();
        markerCache.clear();
        map.getSource(SOURCE).setData(toGeoJSON(actions));
    }

    // Take the selected dispute out of the numbered clusters and show each of its
    // locations as its own highlighted marker.
    function showSelected(action) {
        markSpiderSelection();
        const inFan = spider && spider.markers.some(m => m._actionId === action.actionId);
        (action.latestEntry.locations || []).forEach((loc, i) => {
            if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return;
            const coords = [loc.lng, loc.lat];
            if (inFan && atSpiderCentre(coords)) return; // already highlighted in the open fan
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'globe-marker custom-emoji-marker related-location-marker';
            el.title = loc.name || loc.city || '';
            el.innerHTML = app().getEmojiHtml ? app().getEmojiHtml(action.latestEntry.type, 18) : '●';
            el.addEventListener('click', ev => { ev.stopPropagation(); showPopup(action.actionId, i, coords); });
            selectedMarkers.push(new window.maplibregl.Marker({ element: el }).setLngLat(coords).addTo(map));
        });
    }

    function showPrevious(action) {
        clearPrevious();
        if (!map || !app().getPreviousLocations) return [];
        if (selectedId !== action.actionId) { selectedId = action.actionId; refreshSource(); }
        showSelected(action);
        const previous = app().getPreviousLocations(action);
        previous.forEach(({ entry, location }) => {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'globe-marker custom-emoji-marker previous-location-marker';
            el.title = `Earlier: ${location.name || location.city || ''}`;
            el.innerHTML = app().getEmojiHtml ? app().getEmojiHtml(entry.type, 16) : '●';
            const coords = [location.lng, location.lat];
            el.addEventListener('click', ev => {
                ev.stopPropagation();
                if (popup) popup.remove();
                popup = new window.maplibregl.Popup({ offset: 14, maxWidth: '260px', className: 'globe-popup-wrap', focusAfterOpen: false })
                    .setLngLat(coords)
                    .setHTML(`<div class="globe-popup">${app().previousPopupHtml ? app().previousPopupHtml(entry, location) : escapeHtml(entry.title)}</div>`)
                    .addTo(map);
            });
            previousMarkers.push(new window.maplibregl.Marker({ element: el }).setLngLat(coords).addTo(map));
        });
        return previous;
    }

    // ─── Map ───
    function createMap() {
        const maplibregl = window.maplibregl;
        map = new maplibregl.Map({
            container,
            style: {
                version: 8,
                projection: { type: 'globe' },
                ...baseStyle(tileSets()),
                sky: {
                    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
                },
            },
            center: [134, -20],
            zoom: 1.2,
            attributionControl: false,
            maxPitch: 70,
        });
        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
        map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

        baseLayerIds = baseStyle(tileSets()).layers.map(l => l.id);
        container.classList.toggle('is-themed', !!(tileSets()[0] && tileSets()[0].themed));
        if (window.StruggleBasemap) window.StruggleBasemap.onChange(applyBasemap);

        map.on('load', () => {
            map.addSource(SOURCE, {
                type: 'geojson',
                data: toGeoJSON(actions),
                cluster: true,
                clusterRadius: 32,
                clusterMaxZoom: CLUSTER_MAX_ZOOM,
            });
            map.addSource(SPIDER_LINES, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            map.addLayer({
                id: SPIDER_LINES, type: 'line', source: SPIDER_LINES,
                paint: { 'line-color': '#9aa0a6', 'line-width': 1.5, 'line-opacity': 0.85 },
            });
            // Keep the fan the same size on screen as the view moves.
            map.on('move', () => layoutSpider());
            // Invisible layer so the source gets tiled and querySourceFeatures works.
            map.addLayer({ id: 'disputes-hit', type: 'circle', source: SOURCE, paint: { 'circle-radius': 0, 'circle-opacity': 0 } });
            map.on('render', syncMarkers);
            // Start with the attribution folded into its (i) button, like a compact map.
            const attrib = container.querySelector('.maplibregl-ctrl-attrib');
            if (attrib) attrib.classList.remove('maplibregl-compact-show');
            const selected = app().getSelectedActionId && app().getSelectedActionId();
            if (selected && app().getAction && app().getAction(selected)) {
                window.StruggleGlobe.focus(selected); // zoom to the selected dispute's locations
            } else {
                map.easeTo({ ...HOME, duration: 1600 });
            }
        });
        // Clicking empty globe closes a popup, or else clears the selected dispute.
        map.on('click', () => {
            if (spider) { unspiderfy(); if (popup) popup.remove(); return; }
            if (popup && popup.isOpen()) popup.remove();
            else if (app().clearSelection) app().clearSelection();
        });
    }

    // ─── Show / hide ───
    async function show() {
        active = true;
        document.body.classList.add('globe-active');
        setButton();
        container.hidden = false;
        if (!map) {
            container.classList.add('is-loading');
            try {
                await loadMapLibre();
                createMap();
            } catch (e) {
                console.error(e);
                container.classList.remove('is-loading');
                // Fall back to the flat map so the page still works without WebGL / the CDN.
                hide();
                if (button) button.title = 'The globe couldn\'t load. Showing the flat map.';
                return;
            }
            container.classList.remove('is-loading');
        } else {
            map.resize();
        }
        if (app().syncUrl) app().syncUrl();
    }

    function hide() {
        active = false;
        document.body.classList.remove('globe-active');
        setButton();
        container.hidden = true;
        if (popup) popup.remove();
        if (app().onFlatShown) app().onFlatShown();
        if (app().syncUrl) app().syncUrl();
    }

    function setButton() {
        if (!button) return;
        button.setAttribute('aria-pressed', String(active));
        button.title = active ? 'Switch to the flat map' : 'Switch to the globe';
        button.querySelector('.globe-toggle-label').textContent = active ? 'Flat map' : 'Globe';
    }

    // ─── Public API used by app_alt.js ───
    window.StruggleGlobe = {
        getMap: () => map, // for debugging in the browser console
        isActive: () => active,
        update(list) {
            actions = list || [];
            if (map && map.getSource(SOURCE)) {
                unspiderfy(true); // filters changed, so the fanned-out markers may be stale
                refreshSource();
            } else {
                toGeoJSON(actions);
            }
        },
        focus(actionId) {
            if (!map) return;
            const action = byAction.get(actionId) || (app().getAction && app().getAction(actionId));
            if (!action) return;
            const previous = showPrevious(action);
            if (!active) return;
            const points = (action.latestEntry.locations || []).filter(l => l && Number.isFinite(l.lat))
                .concat(previous.map(p => p.location));
            // Picked from an open fan with nowhere else to show: leave the view (and fan) as it is.
            if (points.length && points.every(p => atSpiderCentre([p.lng, p.lat]))) {
                // ...but slide it out from under the details panel if it's hidden there.
                const panel = document.querySelector('#detail-modal.visible .modal');
                if (panel) {
                    const box = container.getBoundingClientRect();
                    const right = panel.getBoundingClientRect().right - box.left;
                    const c = map.project(spider.center);
                    if (right > 0 && right < box.width * 0.75 && c.x < right + 120) {
                        map.easeTo({ center: spider.center, offset: [right / 2, 0], duration: 700 });
                    }
                }
                return;
            }
            if (points.length) {
                // Keep clear of the details panel on the left of the map, if it is open.
                const panel = document.querySelector('#detail-modal.visible .modal');
                const box = container.getBoundingClientRect();
                const right = panel ? panel.getBoundingClientRect().right - box.left : 0;
                const left = right > 0 && right < box.width * 0.75 ? right + 40 : 80;
                const lngs = points.map(p => p.lng), lats = points.map(p => p.lat);
                map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
                    { padding: { top: 90, bottom: 80, left, right: 80 }, maxZoom: 14, duration: 1800 });
            }
        },
        clearSelection() {
            clearPrevious();
            if (popup) popup.remove();
            if (selectedId) { selectedId = null; refreshSource(); }
            markSpiderSelection();
        },
        show,
        hide,
    };

    const VIEW_KEY = 'sm-view';
    // ?view= in the URL wins, then the last choice made with the button, then the globe.
    function startView() {
        const fromUrl = new URLSearchParams(window.location.search).get('view');
        if (fromUrl === 'map' || fromUrl === 'globe') return fromUrl;
        try { if (localStorage.getItem(VIEW_KEY) === 'map') return 'map'; } catch (e) { /* private mode */ }
        return 'globe';
    }

    function init() {
        const host = document.getElementById('map-container');
        if (!host) return;
        container = document.createElement('div');
        container.id = 'globe';
        container.hidden = true;
        host.appendChild(container);

        button = document.createElement('button');
        button.type = 'button';
        button.id = 'globe-toggle';
        button.className = 'globe-toggle';
        button.innerHTML = `
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            <span class="globe-toggle-label">Globe</span>`;
        button.addEventListener('click', () => {
            if (active) hide(); else show();
            try { localStorage.setItem(VIEW_KEY, active ? 'globe' : 'map'); } catch (e) { /* private mode */ }
        });
        const controls = window.StruggleBasemap ? window.StruggleBasemap.getControls() : null;
        (controls || host).appendChild(button);
        setButton();

        if (startView() === 'globe') show();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
