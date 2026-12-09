/*
 * Struggle Map - base map tiles, shared by the flat map (app_alt.js) and the globe (globe.js).
 *
 * Two choices, switched with the "Map | Satellite" control on the map:
 *   map        Esri grey canvas tiles that follow the site theme. Each theme picks
 *              light or dark tiles and a colour tint in CSS:
 *                --map-tiles: dark | light;
 *                --map-tile-filter: <css filter>;
 *              (see "Map tiles per theme" in css/styles_alt.css)
 *   satellite  Esri satellite imagery with a second, transparent layer of borders
 *              and place names on top (the "dual overlay").
 *
 * The choice is kept in localStorage and in the URL as ?base=satellite.
 */
(function () {
    'use strict';

    const KEY = 'sm-basemap';
    const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
    const CANVAS_ATTRIBUTION = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community';
    const IMAGERY_ATTRIBUTION = 'Imagery &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';

    const TILESETS = {
        dark: [{ id: 'base', url: `${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, maxZoom: 16, attribution: CANVAS_ATTRIBUTION, themed: true }],
        light: [{ id: 'base', url: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, maxZoom: 16, attribution: CANVAS_ATTRIBUTION, themed: true }],
        satellite: [
            { id: 'base', url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, maxZoom: 19, attribution: IMAGERY_ATTRIBUTION },
            { id: 'labels', url: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, maxZoom: 19, attribution: '' },
        ],
    };

    const listeners = [];
    let base = readInitial();

    function readInitial() {
        const fromUrl = new URLSearchParams(window.location.search).get('base');
        if (fromUrl === 'satellite' || fromUrl === 'map') return fromUrl;
        try { return localStorage.getItem(KEY) === 'satellite' ? 'satellite' : 'map'; } catch (e) { return 'map'; }
    }

    function themeTiles() {
        const v = getComputedStyle(document.documentElement).getPropertyValue('--map-tiles').trim();
        return v === 'light' ? 'light' : 'dark';
    }

    // Key that changes whenever the tiles need swapping.
    function key() {
        return base === 'satellite' ? 'satellite' : themeTiles();
    }

    function layers() {
        return TILESETS[key()];
    }

    function emit() {
        document.body.classList.toggle('basemap-satellite', base === 'satellite');
        listeners.forEach(fn => { try { fn(layers(), key()); } catch (e) { console.error(e); } });
        syncControl();
    }

    function set(next) {
        next = next === 'satellite' ? 'satellite' : 'map';
        if (next === base) return;
        base = next;
        try { localStorage.setItem(KEY, base); } catch (e) { /* private mode */ }
        emit();
        if (window.StruggleMapApp && window.StruggleMapApp.syncUrl) window.StruggleMapApp.syncUrl();
    }

    // ─── Control ───
    let control = null;
    function getControls() {
        const host = document.getElementById('map-container');
        if (!host) return null;
        let box = host.querySelector('.map-view-controls');
        if (!box) {
            box = document.createElement('div');
            box.className = 'map-view-controls';
            host.appendChild(box);
        }
        return box;
    }

    function syncControl() {
        if (!control) return;
        control.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.base === base)));
    }

    function init() {
        document.body.classList.toggle('basemap-satellite', base === 'satellite');
        const box = getControls();
        if (!box) return;
        control = document.createElement('div');
        control.className = 'basemap-switch';
        control.setAttribute('role', 'group');
        control.setAttribute('aria-label', 'Base map');
        control.innerHTML = `
            <button type="button" data-base="map" title="Map coloured to match the theme">Map</button>
            <button type="button" data-base="satellite" title="Satellite imagery with borders and place names">Satellite</button>`;
        control.addEventListener('click', e => {
            const b = e.target.closest('button[data-base]');
            if (b) set(b.dataset.base);
        });
        box.prepend(control);
        syncControl();

        // Theme switches can change light/dark tiles; the tint itself is pure CSS.
        let lastKey = key();
        window.addEventListener('dm:themechange', () => {
            requestAnimationFrame(() => {
                const k = key();
                if (k !== lastKey) { lastKey = k; emit(); }
            });
        });
        listeners.push((_, k) => { lastKey = k; });
    }

    window.StruggleBasemap = {
        get: () => base,
        set,
        key,
        layers,
        onChange(fn) { listeners.push(fn); },
        getControls,
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
