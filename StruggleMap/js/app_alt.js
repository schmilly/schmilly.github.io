// ============================================
// AU Strike Watch - Main Application
// Features: grouped actions (multiple entries), multiple locations,
// unified emoji markers with colored backgrounds, collapsible filter
// sections, union-based filtering, stale-entry detection.
// ============================================

(function () {
    'use strict';

    // ─── Configuration ───
    const MAP_CENTER = [-25.5, 134.0];
    const MAP_ZOOM = 4;
    const STALE_DAYS = 30;
    // StruggleWiki: each dispute's page is Struggle:<actionId>, each entry reachable as EID-<id>
    const WIKI_BASE = 'https://struggle-wiki.schmilly.xyz/index.php/';
    const wikiDisputeUrl = actionId => WIKI_BASE + 'Struggle:' + encodeURIComponent(String(actionId)).replace(/%20/g, '_');
    const wikiEntryUrl = id => WIKI_BASE + 'EID-' + encodeURIComponent(String(id));
    const MS_PER_DAY = 86400000;
    const TILE_LAYER_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    const TILE_LAYER_ATTRIBUTION = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community';

    // ─── Type definitions ───
    const TYPE_INFO = {
        strike: { emoji: '⚒', color: 'var(--type-strike-color)', label: 'Strike', showInFilter: true },
        stoppage: { emoji: '✖', color: 'var(--type-stoppage-color)', label: 'Intermittent Strike/Stoppage', showInFilter: true },
        action: { emoji: '⚒', color: 'var(--type-action-color)', label: 'Action', showInFilter: true },
        lockout: { emoji: '⛔︎', color: 'var(--type-lockout-color)', label: 'Lockout', showInFilter: true },
        protest: { emoji: '⚑', color: 'var(--type-protest-color)', label: 'Protest', showInFilter: true },
        update: { emoji: '⚠', color: 'var(--type-update-color)', label: 'Update', showInFilter: true },
        resolved: { emoji: '✔', color: 'var(--type-resolved-color)', label: 'Resolved', showInFilter: true },
        ballot: { emoji: '☐', color: 'var(--type-ballot-color)', label: 'Ballot', showInFilter: true },
        scab: { emoji: '⚠', color: 'var(--type-scab-color)', label: 'Scab Alert', showInFilter: true },
        ballotpass: { emoji: '☑', color: 'var(--type-ballotpass-color)', label: 'Ballot Success', showInFilter: true },
        ballotfail: { emoji: '☒', color: 'var(--type-ballotfail-color)', label: 'Ballot Failed', showInFilter: true },
        default: { emoji: '?', color: 'var(--type-default-color)', label: 'Other', showInFilter: false },
        unkown: { emoji: '?', color: 'var(--type-unkown-color)', label: 'Unknown', showInFilter: false },
    };
    function getTypeInfo(type) {
        return TYPE_INFO[type] || TYPE_INFO.default;
    }

    // ─── Tag helpers ───
    // Tag to highlight in the event list. Normalised so "supporters wanted",
    // "supporters-wanted" and "supporters_welcome" all count.
    const HIGHLIGHT_TAG = 'supporters-wanted';

    function normalizeTag(tag) {
        return String(tag).trim().toLowerCase().replace(/[\s_]+/g, '-');
    }

    function hasTag(entry, tag) {
        if (!entry || !Array.isArray(entry.tags)) return false;
        const target = normalizeTag(tag);
        return entry.tags.some(t => normalizeTag(t) === target);
    }

    function hasHighlightTag(entry) {
        return hasTag(entry, HIGHLIGHT_TAG);
    }

    function getEmojiHtml(type, size = 20) {
        const info = getTypeInfo(type);
        const fontSize = size;
        return `<span style="font-size: ${fontSize}px; line-height: 1; color: ${info.color}">${info.emoji}</span>`;
    }

    function getLabelText(type) {
        const info = getTypeInfo(type);
        return `${info.label}`;
    }

    function getLabelHTML(type, size = 20) {
        const info = getTypeInfo(type);
        const fontSize = size;
        return `<span style="font-size: ${fontSize}px; line-height: 1; color: ${info.color}">${info.label}</span>`;
    }

    // ─── State ───
    let allEntries = [];
    let groupedActions = [];
    let filteredActions = [];
    let activityIndex = new Map();
    let activeTypeFilter = 'all';
    let activeStateFilter = 'all';
    let activeDateFrom = '';
    let activeDateTo = '';
    let dateFilterEnabled = true;
    let includeStaleEntries = false;
    let includeOngoingEntries = true;
    let activeUpcomingFilter = false;
    let activeTagFilter = null;
    let activeUnionFilter = null;
    let activeIndustryFilter = null;
    let tagsExpanded = false;
    let unionsExpanded = false;
    let industriesExpanded = false;
    let searchQuery = '';
    let defaultDateFromValue = '';
    let selectedActionId = null;
    let hoveredActionId = null;
    let map;
    let markerClusterGroup;
    let markersMap = new Map();
    let markerCache = new Map();

    // Sidebar auto-collapse on mobile
    const MOBILE_MQ = window.matchMedia('(max-width: 768px)');
    let sidebarAutoCollapsed = false;

    // ─── DOM Elements ───
    const mapContainer = document.getElementById('map');
    const eventListEl = document.getElementById('event-list');
    const searchInput = document.getElementById('search-input');
    const searchToggleBtn = document.getElementById('search-toggle');
    const searchDropdown = document.getElementById('search-dropdown');
    const filterToggleBtn = document.getElementById('filter-toggle');
    const filterDropdown  = document.getElementById('filter-dropdown');
    const typeFilterContainer = document.getElementById('type-filters');
    const stateFilterContainer = document.getElementById('state-filters');
    const dateFromInput = document.getElementById('date-from');
    const dateToInput = document.getElementById('date-to');
    const enableDateFilterInput = document.getElementById('enable-date-filter');
    const dateOptionsEl = document.querySelector('.date-options');
    const includeStaleInput = document.getElementById('include-stale');
    const includeOngoingInput = document.getElementById('include-ongoing');
    const tagFilterContainer = document.getElementById('tag-filters');
    const tagToggleBtn = document.getElementById('tag-toggle');
    const unionFilterContainer = document.getElementById('union-filters');
    const unionToggleBtn = document.getElementById('union-toggle');
    const industryFilterContainer = document.getElementById('industry-filters');
    const industryToggleBtn = document.getElementById('industry-toggle');
    const statActiveEl = document.getElementById('stat-active');
    const statPlannedEl = document.getElementById('stat-planned');
    const statWorkersEl = document.getElementById('stat-workers');
    const statTotalEl = document.getElementById('stat-total');
    // Ticker elements might not exist in the new HTML
    const tickerContentEl = document.getElementById('ticker-content');
    const addModal = document.getElementById('add-modal');
    const detailModal = document.getElementById('detail-modal');
    const detailModalContent = document.getElementById('detail-modal-content');
    const addForm = document.getElementById('add-form');
    const addCancelBtn = document.getElementById('add-cancel');
    const sidebarToggleBtn = document.getElementById('sidebar-toggle');
    const sidebarEl = document.getElementById('sidebar');
    const listIndicatorEl   = document.getElementById('list-indicator');
const listFilterSummary = document.getElementById('list-filter-summary');
const listCountEl       = document.getElementById('list-count');

    // New UI Elements
    const upcomingFilterChip = document.getElementById('upcoming-filter');
    const upcomingFilterBtn = document.getElementById('upcoming-filter-btn');

    // ─── Initialization ───
    function init() {
        const defaultDateFrom = new Date();
        defaultDateFrom.setDate(defaultDateFrom.getDate() - STALE_DAYS);
        activeDateFrom = toDateInputValue(defaultDateFrom);
        activeDateTo = '';
        defaultDateFromValue = activeDateFrom;
        readFiltersFromUrl();
        if (dateFromInput) dateFromInput.value = activeDateFrom;
        if (dateToInput) dateToInput.value = activeDateTo;
        if (enableDateFilterInput) enableDateFilterInput.checked = dateFilterEnabled;
        if (dateFromInput) dateFromInput.disabled = !dateFilterEnabled;
        if (dateToInput) dateToInput.disabled = !dateFilterEnabled;
        if (includeStaleInput) includeStaleInput.disabled = !dateFilterEnabled;
        if (includeOngoingInput) {
            includeOngoingInput.disabled = !dateFilterEnabled;
            includeOngoingInput.checked = includeOngoingEntries;
        }
        if (dateOptionsEl) dateOptionsEl.classList.toggle('is-disabled', !dateFilterEnabled);

        if (window.STRIKE_DATA && Array.isArray(window.STRIKE_DATA)) {
            allEntries = window.STRIKE_DATA;
        } else {
            allEntries = [];
            console.warn('No STRIKE_DATA found.');
        }

        initNoticeBar(); // <-- Initialize Notice Bar
        buildGroupedActions();
        buildActivityIndex();
        initMap();
        buildTypeFilters();
        buildStateFilters();
        buildLegend();
        initCollapsibleSections();
        initSidebarState();
        syncSidebarToggle();  
        bindUIEvents();
        syncUrlFilterControls();
        buildTagFilters();
        buildUnionFilters();
        buildIndustryFilters();
        applyFilters();
        selectActionFromHash();
    }

    // ─── Notice Bar Logic ───
    function initNoticeBar() {
        const bar = document.getElementById('notice-bar');
        const close = document.getElementById('notice-close');
        if (!bar || !close) return;

        // Check if previously dismissed
        if (localStorage.getItem('struggle-notice-dismissed') === '1') {
            bar.hidden = true;
        }

        close.addEventListener('click', () => {
            bar.hidden = true;
            localStorage.setItem('struggle-notice-dismissed', '1');
        });
    }

    // ─── Sidebar: collapsed by default on mobile ───
    function initSidebarState() {
        if (MOBILE_MQ.matches) {
            // Suppress the slide transition on first paint so it doesn't animate open→closed.
            sidebarEl.style.transition = 'none';
            sidebarEl.classList.add('collapsed');
            void sidebarEl.offsetWidth; // force style commit
            sidebarEl.style.transition = '';
            sidebarAutoCollapsed = true;
        }

        const onBreakpointChange = (e) => {
            if (e.matches) {
                // Entered mobile: collapse
                sidebarEl.classList.add('collapsed');
                sidebarAutoCollapsed = true;
            } else if (sidebarAutoCollapsed) {
                // Returned to desktop: restore
                sidebarEl.classList.remove('collapsed');
                sidebarAutoCollapsed = false;
            }
            syncSidebarToggle();
            setTimeout(() => map && map.invalidateSize(), 300);
        };

        if (typeof MOBILE_MQ.addEventListener === 'function') {
            MOBILE_MQ.addEventListener('change', onBreakpointChange);
        } else if (typeof MOBILE_MQ.addListener === 'function') {
            MOBILE_MQ.addListener(onBreakpointChange); // Safari < 14
        }

        syncSidebarToggle();
    }

function syncSidebarToggle() {
    if (!sidebarToggleBtn) return;
    const expanded = !sidebarEl.classList.contains('collapsed');

    // Sync the internal sidebar close button
    sidebarToggleBtn.setAttribute('aria-expanded', String(expanded));

    // Sync the external reopen tab
    const mapChromeToggle = document.getElementById('map-chrome-toggle');
    if (mapChromeToggle) {
        mapChromeToggle.setAttribute('aria-expanded', String(expanded));
    }

    // Toggle body class so CSS can show/hide the reopen tab
    document.body.classList.toggle('sidebar-collapsed', !expanded);
}
    // ─── Group entries by actionId ───
    function buildGroupedActions() {
        const actionMap = new Map();

        allEntries.forEach(entry => {
            const actionId = entry.actionId || String(entry.id);
            if (!actionMap.has(actionId)) {
                actionMap.set(actionId, []);
            }
            actionMap.get(actionId).push(entry);
        });

        groupedActions = [];
        actionMap.forEach((entries, actionId) => {
            entries.sort((a, b) => {
                const dateA = new Date(a.startDate);
                const dateB = new Date(b.startDate);
                if (dateA - dateB !== 0) return dateA - dateB;
                // Same start date: the entry that runs later is the more recent update
                const endA = new Date(a.endDate || a.startDate);
                const endB = new Date(b.endDate || b.startDate);
                if (endA - endB !== 0) return endA - endB;
                return (a.id || 0) - (b.id || 0);
            });

            const latestEntry = entries[entries.length - 1];

            let firstStartDate = entries[0].startDate;
            entries.forEach(e => {
                const d = new Date(e.startDate);
                if (d < new Date(firstStartDate)) {
                    firstStartDate = e.startDate;
                }
            });

            groupedActions.push({
                actionId,
                entries,
                latestEntry,
                firstStartDate
            });
        });

        groupedActions.sort((a, b) => new Date(b.latestEntry.startDate) - new Date(a.latestEntry.startDate));
    }

    // ─── Build stale activity index (actionId -> latest timestamp) ───
    function buildActivityIndex() {
        activityIndex = new Map();
        groupedActions.forEach(action => {
            const latest = Date.parse(action.latestEntry.startDate);
            if (!isNaN(latest)) activityIndex.set(action.actionId, latest);
        });
    }

    function getStaleInfo(action, now = Date.now()) {
        // Only flag actions that are still marked ongoing (no end date on the latest entry).
        const latest = action.latestEntry;
        if (latest.endDate) return null;

        const ts = activityIndex.get(action.actionId);
        if (ts === undefined) return null;
        const days = Math.floor((now - ts) / MS_PER_DAY);
        if (days < STALE_DAYS) return null;
        return { days, lastTs: ts, lastDate: new Date(ts) };
    }

    function getStaleBadgeHtml(action) {
        const info = getStaleInfo(action);
        if (!info) return '';
        return `<button type="button" class="stale-badge" aria-expanded="false"
            title="No update in ${info.days} days">
            <span aria-hidden="true">⏱</span>Stale — ${info.days}d
        </button>`;
    }

    function getStaleNoticeHtml(action) {
        const info = getStaleInfo(action);
        if (!info) return '';
        const iso = info.lastDate.toISOString().split('T')[0];
        return `<div class="stale-notice" hidden>
            No update recorded for this dispute in the last
            <strong>${info.days} days</strong>
            (last activity <time datetime="${iso}">${formatDate(iso)}</time>) and it is marked as still ongoing.
            If you have newer information, please <a href="mailto:schmilly@proton.me">email me</a>.
        </div>`;
    }

    // ─── Upcoming helpers ───
    function isUpcomingEntry(entry) {
        if (!entry || !entry.startDate) return false;
        const start = new Date(entry.startDate + 'T00:00:00');
        if (isNaN(start)) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return start > today;
    }

    function daysUntil(entry) {
        const start = new Date(entry.startDate + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return Math.round((start - today) / MS_PER_DAY);
    }

    function getUpcomingBadgeHtml(entry) {
        if (!isUpcomingEntry(entry)) return '';
        const days = daysUntil(entry);
        const label = days === 1 ? 'Tomorrow' : `in ${days} days`;
        return `<span class="meta-tag upcoming"
            title="Upcoming: starts ${formatDate(entry.startDate)}">📅 Upcoming · ${label}</span>`;
    }

    // ─── Event times (rallies, protests, pickets) ───
    // In data.js a location can say when something happens there:
    //   { ..., name: "The Book Grocer Northcote", event: "Rally", date: "2026-12-05", time: "14:00", endTime: "16:00" }
    // date defaults to the entry's startDate. An entry can also carry startTime / endTime
    // for a single event. Times are local to the event's state.
    const STATE_TZ = {
        WA: 'Australia/Perth', SA: 'Australia/Adelaide', NT: 'Australia/Darwin', QLD: 'Australia/Brisbane',
        NSW: 'Australia/Sydney', ACT: 'Australia/Sydney', VIC: 'Australia/Melbourne', TAS: 'Australia/Hobart',
    };
    const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/;

    function tzOffsetMs(tz, utcMs) {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
        }).formatToParts(new Date(utcMs)).reduce((o, p) => (o[p.type] = p.value, o), {});
        return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second) - utcMs;
    }
    // A wall-clock date + time in a time zone → the real moment.
    function zonedDate(date, time, tz) {
        const [y, m, d] = date.split('-').map(Number);
        const [hh, mm] = (time || '00:00').split(':').map(Number);
        const guess = Date.UTC(y, m - 1, d, hh, mm);
        return new Date(guess - tzOffsetMs(tz, guess - tzOffsetMs(tz, guess)));
    }
    function formatClock(hhmm) {
        const m = HHMM.exec(hhmm || '');
        if (!m) return '';
        const h = +m[1], min = m[2];
        if (h === 12 && min === '00') return '12 noon';
        return `${h % 12 || 12}${min === '00' ? '' : ':' + min}${h < 12 ? 'am' : 'pm'}`;
    }
    function tzAbbr(tz, when) {
        try {
            const part = new Intl.DateTimeFormat('en-AU', { timeZone: tz, timeZoneName: 'short' })
                .formatToParts(when).find(p => p.type === 'timeZoneName');
            return part ? part.value : '';
        } catch (e) { return ''; }
    }
    function formatEventDay(date) {
        const d = new Date(date + 'T00:00:00');
        if (isNaN(d)) return date;
        const opts = { weekday: 'short', day: 'numeric', month: 'short' };
        if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
        return d.toLocaleDateString('en-AU', opts);
    }

    // Everything in an entry that has a specific day or time, in order.
    function getSchedule(entry) {
        if (!entry) return [];
        const items = [];
        (entry.locations || []).forEach(loc => {
            if (!loc || !(loc.date || loc.time)) return; // an event label alone has no date to show
            items.push({
                loc,
                event: loc.event || '',
                date: loc.date || entry.startDate,
                time: HHMM.test(loc.time || '') ? loc.time : (!loc.date && HHMM.test(entry.startTime || '') ? entry.startTime : ''),
                endTime: HHMM.test(loc.endTime || '') ? loc.endTime : '',
            });
        });
        if (!items.length && HHMM.test(entry.startTime || '')) {
            const loc = (entry.locations || [])[0] || null;
            items.push({ loc, event: '', date: entry.startDate, time: entry.startTime, endTime: HHMM.test(entry.endTime || '') ? entry.endTime : '' });
        }
        items.forEach(it => {
            it.tz = STATE_TZ[(it.loc && it.loc.state) || entry.state] || 'Australia/Sydney';
            if (!it.date || !/^\d{4}-\d{2}-\d{2}$/.test(it.date)) return;
            it.start = zonedDate(it.date, it.time || '00:00', it.tz);
            it.end = it.endTime ? zonedDate(it.date, it.endTime, it.tz)
                : it.time ? new Date(it.start.getTime() + 2 * 3600e3)   // assume ~2 hours if no end given
                    : zonedDate(it.date, '23:59', it.tz);
        });
        return items.filter(it => it.start).sort((a, b) => a.start - b.start);
    }

    // "Sat 5 Dec, 2pm–4pm AEDT"
    function scheduleWhen(it, withZone = true) {
        const clock = it.time ? `${formatClock(it.time)}${it.endTime ? `–${formatClock(it.endTime)}` : ''}` : '';
        const zone = clock && withZone ? ` ${tzAbbr(it.tz, it.start)}` : '';
        return `${formatEventDay(it.date)}${clock ? `, ${clock}${zone}` : ''}`;
    }
    // Upcoming / today / now / finished, relative to the viewer's clock.
    function scheduleStatus(it) {
        const now = new Date();
        if (now >= it.start && now <= it.end) return it.time ? { key: 'now', label: 'Happening now' } : { key: 'today', label: 'Today' };
        if (now > it.end) return { key: 'past', label: 'Finished' };
        const dayStr = d => new Intl.DateTimeFormat('en-CA', { timeZone: it.tz }).format(d);
        const today = dayStr(now), tomorrow = dayStr(new Date(now.getTime() + 864e5));
        if (it.date === today) return { key: 'today', label: it.time ? `Today, ${formatClock(it.time)}` : 'Today' };
        if (it.date === tomorrow) return { key: 'soon', label: 'Tomorrow' };
        const days = Math.ceil((it.start - now) / 864e5);
        return { key: 'soon', label: `In ${days} days` };
    }
    function nextScheduleItem(entry) {
        const items = getSchedule(entry);
        const now = new Date();
        return items.find(it => it.end >= now) || null;
    }
    const CLOCK_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

    // Pick one status for a group of schedule items: happening now beats today beats upcoming beats finished.
    function groupStatus(items) {
        const sts = items.map(scheduleStatus);
        return sts.find(s => s.key === 'now') || sts.find(s => s.key === 'today')
            || sts.find(s => s.key === 'soon') || sts[0];
    }

    // The "When" block in the details panel.
    // Items on the same day share one card. Inside a card, places with the same event and
    // local times share one line, so a nationwide strike at 30 depots is one card, not 30.
    function scheduleHtml(entry) {
        const items = getSchedule(entry);
        if (!items.length) return '';
        const days = [];
        items.forEach(it => {
            let d = days.find(x => x.date === it.date);
            if (!d) days.push(d = { date: it.date, slots: [] });
            const key = `${it.time}|${it.endTime}|${it.event}`;
            let slot = d.slots.find(x => x.key === key);
            if (!slot) d.slots.push(slot = { key, time: it.time, endTime: it.endTime, event: it.event, items: [] });
            slot.items.push(it);
        });
        const MAX_SHOWN = 4;
        return `<div class="detail-section when-section"><div class="detail-label">When</div>
            <ul class="when-list">${days.map(d => {
            const dayItems = d.slots.flatMap(s => s.items);
            const st = groupStatus(dayItems);
            const day = new Date(d.date + 'T00:00:00');
            const slotsHtml = d.slots.map(slot => {
                const zones = [...new Set(slot.items.map(it => tzAbbr(it.tz, it.start)).filter(Boolean))];
                const slotSt = d.slots.length > 1 ? groupStatus(slot.items) : null;
                const places = slot.items.filter(it => it.loc)
                    .map(it => locLinkHtml(it.loc, escapeHtml(it.loc.name || it.loc.city || '')));
                const local = zones.length > 1 ? ' local time' : '';
                let placesHtml = '';
                if (places.length === 1) placesHtml = places[0];
                else if (places.length > 1) {
                    const li = (h, i) => `<li${i >= MAX_SHOWN ? ' class="when-place-hidden" hidden' : ''}>${h}</li>`;
                    placesHtml = `<span class="when-count">${places.length} locations</span>
                        <ul class="when-places">${places.map(li).join('')}</ul>${places.length > MAX_SHOWN
                            ? `<button type="button" class="when-places-toggle" aria-expanded="false" data-more="${places.length - MAX_SHOWN}">Show all ${places.length}</button>` : ''}`;
                }
                return `<div class="when-slot">
                    <div class="when-time">${slot.time ? `${formatClock(slot.time)}${slot.endTime ? ` – ${formatClock(slot.endTime)}` : ''}${local} <span class="when-tz">${zones.join(' · ')}</span>` : 'Time not announced'}
                        ${slotSt ? `<span class="when-status">${slotSt.label}</span>` : ''}</div>
                    <div class="when-what">${slot.event ? `<strong>${escapeHtml(slot.event)}</strong>${places.length === 1 ? ' · ' : ''}` : ''}${placesHtml}</div>
                </div>`;
            }).join('');
            return `<li class="when-row is-${st.key}">
                <div class="when-cal" aria-hidden="true">
                    <span class="when-cal-dow">${day.toLocaleDateString('en-AU', { weekday: 'short' })}</span>
                    <span class="when-cal-day">${day.getDate()}</span>
                    <span class="when-cal-mon">${day.toLocaleDateString('en-AU', { month: 'short' })}</span>
                </div>
                <div class="when-body">
                    ${d.slots.length === 1 ? '' : `<div class="when-daystatus"><span class="when-status">${st.label}</span></div>`}
                    ${d.slots.length === 1 ? slotsHtml.replace('</div>', ` <span class="when-status">${st.label}</span></div>`) : slotsHtml}
                    <span class="sr-only">${escapeHtml(dayItems.map(it => scheduleWhen(it)).filter((v, i, a) => a.indexOf(v) === i).join('; '))}</span>
                </div>
            </li>`;
        }).join('')}</ul></div>`;
    }

    // Wire up "Show all" buttons in a rendered When block.
    function bindScheduleToggles(root) {
        if (!root) return;
        root.querySelectorAll('.when-places-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
                const open = btn.getAttribute('aria-expanded') === 'true';
                btn.parentElement.querySelectorAll('.when-place-hidden').forEach(li => { li.hidden = open; });
                btn.setAttribute('aria-expanded', String(!open));
                btn.textContent = open ? `Show all ${btn.parentElement.querySelectorAll('.when-places li').length}` : 'Show fewer';
            });
        });
    }

    // Small "🕑 Sat 5 Dec, 2pm" chip for the event list.
    function scheduleChipHtml(entry) {
        const items = getSchedule(entry);
        if (!items.length) return '';
        const it = nextScheduleItem(entry) || items[items.length - 1];
        const st = scheduleStatus(it);
        const otherDays = new Set(items.map(x => x.date)).size - 1;
        const more = otherDays > 0 ? ` +${otherDays} day${otherDays > 1 ? 's' : ''}` : '';
        return `<span class="meta-tag when-tag is-${st.key}" title="${escapeHtml(`${it.event ? it.event + ': ' : ''}${scheduleWhen(it)}${st.key === 'past' ? ' (finished)' : ''}`)}">${CLOCK_SVG} ${st.key === 'now' ? 'Now · ' : ''}${escapeHtml(scheduleWhen(it, false))}${more}</span>`;
    }

    // One line for map popups: "Rally · Sat 5 Dec, 2pm AEDT"
    function popupWhenHtml(entry, loc) {
        const it = getSchedule(entry).find(x => x.loc === loc);
        if (!it) return '';
        const st = scheduleStatus(it);
        return `<div class="popup-when is-${st.key}">${CLOCK_SVG} ${it.event ? `<strong>${escapeHtml(it.event)}</strong> · ` : ''}${escapeHtml(scheduleWhen(it))}${st.key !== 'past' ? ` <span class="popup-when-status">${st.label}</span>` : ''}</div>`;
    }

    // ─── Union helpers ───
    function splitUnions(unionStr) {
        // Base union names, so "AMWU Vic" and "AMWU Victoria" both count as AMWU
        if (window.StruggleNormalize) return window.StruggleNormalize.baseUnions(unionStr);
        if (!unionStr) return [];
        return unionStr.split('/').map(s => s.trim()).filter(Boolean);
    }

    function collectUnions() {
        const set = new Set();
        allEntries.forEach(entry => {
            splitUnions(entry.union).forEach(u => set.add(u));
        });
        return [...set].sort((a, b) => a.localeCompare(b));
    }

    function collectIndustries() {
        const set = new Set();
        allEntries.forEach(entry => {
            if (entry.industry) set.add(entry.industry);
        });
        return [...set].sort((a, b) => a.localeCompare(b));
    }

    // ─── Generic expandable chip list ───
    function renderChipList({ container, toggleBtn, values, allLabel, activeValue, collapsedCount, expanded, onSelect }) {
        if (!container) return;
        container.innerHTML = '';

        const allChip = document.createElement('div');
        allChip.className = 'filter-chip' + (activeValue === null ? ' active' : '');
        allChip.dataset.value = '__all__';
        allChip.textContent = allLabel;
        allChip.addEventListener('click', () => onSelect(null));
        container.appendChild(allChip);

        values.forEach(value => {
            const chip = document.createElement('div');
            chip.className = 'filter-chip' + (activeValue === value ? ' active' : '');
            chip.dataset.value = value;
            chip.textContent = value;
            chip.addEventListener('click', () => onSelect(value));
            container.appendChild(chip);
        });

        const chips = [...container.querySelectorAll('.filter-chip')];
        chips.forEach((chip, index) => {
            chip.hidden = !expanded && index >= collapsedCount && chip.dataset.value !== activeValue;
        });

        if (toggleBtn) {
            const hiddenCount = chips.filter(c => c.hidden).length;
            toggleBtn.hidden = hiddenCount === 0;
            toggleBtn.textContent = expanded ? 'Show fewer' : `Show all (${hiddenCount})`;
            toggleBtn.setAttribute('aria-expanded', String(expanded));
        }
    }

    // ─── Build tag filter chips dynamically ───
    function buildTagFilters() {
        const tagSet = new Set();
        allEntries.forEach(entry => {
            if (entry.tags && Array.isArray(entry.tags)) {
                entry.tags.forEach(tag => tagSet.add(tag));
            }
        });

        renderChipList({
            container: tagFilterContainer,
            toggleBtn: tagToggleBtn,
            values: [...tagSet].sort((a, b) => a.localeCompare(b)),
            allLabel: 'All Tags',
            activeValue: activeTagFilter,
            collapsedCount: 7,
            expanded: tagsExpanded,
            onSelect: (value) => {
                activeTagFilter = value;
                buildTagFilters();
                applyFilters();
            }
        });
    }

    // ─── Build union filter chips dynamically ───
    function buildUnionFilters() {
        renderChipList({
            container: unionFilterContainer,
            toggleBtn: unionToggleBtn,
            values: collectUnions(),
            allLabel: 'All Unions',
            activeValue: activeUnionFilter,
            collapsedCount: 7,
            expanded: unionsExpanded,
            onSelect: (value) => {
                activeUnionFilter = value;
                buildUnionFilters();
                applyFilters();
            }
        });
    }

    function buildIndustryFilters() {
        renderChipList({
            container: industryFilterContainer,
            toggleBtn: industryToggleBtn,
            values: collectIndustries(),
            allLabel: 'All Industries',
            activeValue: activeIndustryFilter,
            collapsedCount: 7,
            expanded: industriesExpanded,
            onSelect: (value) => {
                activeIndustryFilter = value;
                buildIndustryFilters();
                applyFilters();
            }
        });
    }

    // ─── Build event-type filter chips dynamically ───
    function buildTypeFilters() {
        if (!typeFilterContainer) return;
        typeFilterContainer.innerHTML = '';

        const makeChip = (value, html, isActive) => {
            const chip = document.createElement('div');
            chip.className = 'filter-chip' + (isActive ? ' active' : '');
            chip.dataset.type = value;
            chip.innerHTML = html;
            chip.addEventListener('click', () => {
                activeTypeFilter = value;
                buildTypeFilters();
                applyFilters();
            });
            return chip;
        };

        typeFilterContainer.appendChild(makeChip('all', 'All', activeTypeFilter === 'all'));

        Object.entries(TYPE_INFO).forEach(([key, info]) => {
            if (info.showInFilter === false) return;
            const html = `<span aria-hidden="true" style="color:${info.color}">${info.emoji}</span> ${escapeHtml(info.label)}`;
            typeFilterContainer.appendChild(makeChip(key, html, activeTypeFilter === key));
        });
    }

    const UNKNOWN_STATE = 'UNKNOWN';
    function entryHasState(e) {
        return Boolean(e.state) || (Array.isArray(e.locations) && e.locations.some(loc => loc && loc.state));
    }

    // ─── Collect states present in the data (normalised to upper-case) ───
    function collectStates() {
        const set = new Set();
        const add = (s) => { if (s) set.add(s.toUpperCase()); };
        allEntries.forEach(entry => {
            add(entry.state);
            if (Array.isArray(entry.locations)) entry.locations.forEach(loc => loc && add(loc.state));
        });
        const preferred = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'];
        const known = preferred.filter(s => set.has(s));
        const extra = [...set].filter(s => !preferred.includes(s)).sort();
        // Disputes with no state anywhere still need to be findable
        const anyUnknown = groupedActions.some(a => !entryHasState(a.latestEntry));
        return [...known, ...extra, ...(anyUnknown ? [UNKNOWN_STATE] : [])];
    }

    // ─── Build state filter chips dynamically ───
    function buildStateFilters() {
        if (!stateFilterContainer) return;
        stateFilterContainer.innerHTML = '';

        const makeChip = (value, label, isActive) => {
            const chip = document.createElement('div');
            chip.className = 'filter-chip' + (isActive ? ' active' : '');
            chip.dataset.state = value;
            chip.textContent = label;
            chip.addEventListener('click', () => {
                activeStateFilter = value;
                buildStateFilters();
                applyFilters();
            });
            return chip;
        };

        stateFilterContainer.appendChild(makeChip('all', 'All', activeStateFilter === 'all'));
        collectStates().forEach(state => {
            const label = state === UNKNOWN_STATE ? 'Unknown' : state;
            stateFilterContainer.appendChild(makeChip(state, label, activeStateFilter === state));
        });
    }

    // ─── Build the map legend from TYPE_INFO, showing only types in use ───
    function buildLegend() {
        const container = document.getElementById('map-container');
        if (!container) return;

        let legend = container.querySelector('.map-legend');
        if (!legend) {
            legend = document.createElement('div');
            legend.className = 'map-legend';
            container.appendChild(legend);
        }

        const present = new Set();
        groupedActions.forEach(action => present.add(action.latestEntry.type));

        const rows = [];
        Object.entries(TYPE_INFO).forEach(([key, info]) => {
            if (info.showInFilter === false) return;
            if (!present.has(key)) return;
            rows.push(
                `<div class="legend-row">
                <span class="legend-emoji" aria-hidden="true" style="color:${info.color}">${info.emoji}</span>
                <span>${escapeHtml(info.label)}</span>
            </div>`
            );
        });

        legend.innerHTML =
            `<div class="legend-title">Legend</div>` +
            (rows.length ? rows.join('') : '<div class="legend-row">No entries</div>');
    }

    // ─── Collapsible filter sections ───
    function initCollapsibleSections() {
        document.querySelectorAll('.filter-section.collapsible').forEach(section => {
            const header = section.querySelector('.filter-header');
            if (!header) return;
            header.addEventListener('click', () => {
                const isCollapsed = section.classList.toggle('collapsed');
                header.setAttribute('aria-expanded', String(!isCollapsed));
            });
        });
    }

    // ─── Map Initialization ───
    function initMap() {
        map = L.map(mapContainer, {
            center: MAP_CENTER,
            zoom: MAP_ZOOM,
            attributionControl: true,
        });

        applyBasemap();
        if (window.StruggleBasemap) window.StruggleBasemap.onChange(applyBasemap);
        map.on('click', () => clearSelection()); // clicking empty map deselects

        markerClusterGroup = L.markerClusterGroup({
            chunkedLoading: true,
            showCoverageOnHover: false,
            maxClusterRadius: 25,
            iconCreateFunction: function (cluster) {
                const count = cluster.getChildCount();
                return L.divIcon({
                    html: `<div style="background-color: var(--map-background); border: 1px solid var(--map-border); border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; color: var(--map-centre); font-weight: 700; font-size: 13px;">${count}</div>`,
                    className: 'custom-cluster-icon',
                    iconSize: L.point(36, 36)
                });
            }
        });

        map.addLayer(markerClusterGroup);

        // Ensure map resizes correctly on window resize
        window.addEventListener('resize', () => {
            if (map) map.invalidateSize();
        });
    }

    // Base map tiles: themed grey map or satellite + labels (see js/basemap.js)
    let baseLayers = [];
    function applyBasemap() {
        baseLayers.forEach(layer => map.removeLayer(layer));
        const sets = window.StruggleBasemap
            ? window.StruggleBasemap.layers()
            : [{ url: TILE_LAYER_URL, attribution: TILE_LAYER_ATTRIBUTION, maxZoom: 16, themed: true }];
        baseLayers = sets.map((t, i) => L.tileLayer(t.url, {
            attribution: t.attribution,
            maxZoom: 20,
            maxNativeZoom: t.maxZoom,
            className: t.themed ? 'sm-tiles sm-tiles-themed' : 'sm-tiles',
            zIndex: i + 1,
        }).addTo(map));
    }

    // ─── Previous locations of the selected dispute ───
    // Places used by earlier entries but not by the latest one. Shown greyed out,
    // and only while that dispute is selected.
    let previousLayer = null;
    const validLoc = l => l && Number.isFinite(l.lat) && Number.isFinite(l.lng);
    const locKey = l => `${l.lat.toFixed(4)},${l.lng.toFixed(4)}`;

    function getPreviousLocations(action) {
        if (!action) return [];
        const current = new Set((action.latestEntry.locations || []).filter(validLoc).map(locKey));
        const seen = new Map();
        action.entries.slice().reverse().forEach(entry => { // newest first, so each place shows its latest use
            if (entry === action.latestEntry) return;
            (entry.locations || []).filter(validLoc).forEach(location => {
                const k = locKey(location);
                if (!current.has(k) && !seen.has(k)) seen.set(k, { entry, location });
            });
        });
        return [...seen.values()];
    }

    function previousPopupHtml(entry, location) {
        return `<div style="text-align:center;">
        <div class="prev-loc-label">Earlier location</div>
        <strong>${escapeHtml(entry.title)}</strong><br>
        <span style="font-size:12px;">${locLinkHtml(location, escapeHtml(location.name || location.city || ''))} · ${formatDate(entry.startDate)}</span>
        ${popupWhenHtml(entry, location)}
        </div>`;
    }

    function clearPreviousLocations() {
        if (previousLayer) { map.removeLayer(previousLayer); previousLayer = null; }
    }

    function showPreviousLocations(action) {
        clearPreviousLocations();
        const previous = getPreviousLocations(action);
        if (!previous.length) return previous;
        previousLayer = L.layerGroup(previous.map(({ entry, location }) => {
            const marker = L.marker([location.lat, location.lng], {
                icon: L.divIcon({
                    className: 'custom-emoji-marker previous-location-marker',
                    html: getEmojiHtml(entry.type, 16),
                    iconSize: [24, 24],
                    iconAnchor: [12, 12],
                    popupAnchor: [0, -12],
                }),
                zIndexOffset: 900, // above the cluster circles
                title: `Earlier: ${location.name || location.city || ''}`,
            });
            marker.bindPopup(previousPopupHtml(entry, location), { maxWidth: 250 });
            return marker;
        })).addTo(map);
        return previous;
    }

    // The selected dispute's markers are taken out of the numbered cluster circles
    // and shown on their own (highlighted), so every location is visible at once.
    let selectedLayer = null;
    let ungroupedMarkers = [];
    function ungroupSelected(actionId) {
        regroupSelected();
        const markers = markersMap.get(actionId) || [];
        if (!markers.length) return markers;
        markerClusterGroup.removeLayers(markers);
        markers.forEach(m => m.setZIndexOffset(1000)); // above clusters and earlier locations
        selectedLayer = L.layerGroup(markers).addTo(map);
        ungroupedMarkers = markers;
        updateMarkerHighlights();
        return markers;
    }
    function regroupSelected() {
        if (!selectedLayer) return;
        map.removeLayer(selectedLayer);
        selectedLayer.clearLayers();
        ungroupedMarkers.forEach(m => m.setZIndexOffset(0));
        selectedLayer = null;
        const stillShown = ungroupedMarkers.filter(m => [...markersMap.values()].some(list => list.includes(m)));
        if (stillShown.length) markerClusterGroup.addLayers(stillShown);
        ungroupedMarkers = [];
    }

    function clearSelection() {
        if (!selectedActionId) return;
        selectedActionId = null;
        document.body.classList.remove('has-selection');
        regroupSelected();
        clearPreviousLocations();
        hideSelectionChip();
        if (detailModal.classList.contains('visible')) detailModal.classList.remove('visible');
        updateMarkerHighlights();
        updateEventList();
        if (window.StruggleGlobe) window.StruggleGlobe.clearSelection();
        clearUrlForAction();
    }

    // Closing the details keeps the dispute selected, so its locations stay on the map.
    // Clicking empty map, Escape, or the chip's ✕ clears the selection.
    function closeDetailModal() {
        detailModal.classList.remove('visible');
    }

    let selectionChip = null;
    function showSelectionChip(action, previousCount) {
        if (!selectionChip) {
            selectionChip = document.createElement('div');
            selectionChip.className = 'selection-chip';
            selectionChip.setAttribute('role', 'status');
            document.getElementById('map-container').appendChild(selectionChip);
            selectionChip.addEventListener('click', e => {
                if (e.target.closest('[data-clear]')) clearSelection();
                else if (e.target.closest('[data-open]') && selectedActionId) openDetailModal(selectedActionId);
            });
        }
        const count = (action.latestEntry.locations || []).filter(validLoc).length;
        selectionChip.innerHTML = `
            <button type="button" class="selection-chip-title" data-open title="Show details">${escapeHtml(action.latestEntry.title)}</button>
            <span class="selection-chip-key"><span class="key-now"></span>${count} current</span>
            ${previousCount ? `<span class="selection-chip-key"><span class="key-prev"></span>${previousCount} earlier</span>` : ''}
            <button type="button" class="selection-chip-clear" data-clear title="Clear selection (Esc)" aria-label="Clear selection">✕</button>`;
        selectionChip.hidden = false;
    }
    function hideSelectionChip() {
        if (selectionChip) selectionChip.hidden = true;
    }

    // ─── Rendering Markers ───
    function renderMarkers() {
        regroupSelected(); // put the selected dispute back in the clusters while redrawing
        const visibleActionIds = new Set(filteredActions.map(action => action.actionId));
        const markersToRemove = [];

        markersMap.forEach((markers, actionId) => {
            if (!visibleActionIds.has(actionId)) {
                markersToRemove.push(...markers);
                markersMap.delete(actionId);
            }
        });
        if (markersToRemove.length > 0) {
            markerClusterGroup.removeLayers(markersToRemove);
        }

        filteredActions.forEach(action => {
            const cached = markerCache.get(action.actionId);
            if (cached && cached.entry !== action.latestEntry) {
                markerClusterGroup.removeLayers(cached.markers);
                markerCache.delete(action.actionId);
                markersMap.delete(action.actionId);
            }

            const markersForAction = getMarkersForAction(action);
            if (!markersMap.has(action.actionId)) {
                markerClusterGroup.addLayers(markersForAction);
            }
            markersMap.set(action.actionId, markersForAction);
        });

        if (filteredActions.length > 0 && filteredActions.length <= 30) {
            const allLatLngs = [];
            filteredActions.forEach(action => {
                const latest = action.latestEntry;
                const locs = latest.locations || [{ lat: latest.lat, lng: latest.lng }];
                locs.forEach(l => {
                    if (l && Number.isFinite(l.lat) && Number.isFinite(l.lng)) allLatLngs.push([l.lat, l.lng]);
                });
            });
            const bounds = L.latLngBounds(allLatLngs);
            if (bounds.isValid()) {
                map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 });
            }
        } else if (filteredActions.length === 0) {
            map.setView(MAP_CENTER, MAP_ZOOM);
        }

        if (selectedActionId && markersMap.has(selectedActionId)) ungroupSelected(selectedActionId);
        updateMarkerHighlights();
    }

    function getMarkersForAction(action) {
        const cached = markerCache.get(action.actionId);
        if (cached && cached.entry === action.latestEntry) {
            return cached.markers;
        }

        const latest = action.latestEntry;
        const locations = latest.locations && latest.locations.length > 0
            ? latest.locations
            : [{ city: latest.city, lat: latest.lat, lng: latest.lng, name: latest.city, state: latest.state }];
        // Skip any location without usable coordinates so one bad entry can't break the whole map
        const markers = locations
            .filter(loc => loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng))
            .map(location => createMarker(latest, location, action.actionId, action));
        markerCache.set(action.actionId, { entry: latest, markers });
        return markers;
    }

    function createMarker(entry, location, actionId) {
        const icon = L.divIcon({
            className: 'custom-emoji-marker',
            html: getEmojiHtml(entry.type, 18),
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            popupAnchor: [0, -12]
        });

        const marker = L.marker([location.lat, location.lng], { icon });

        marker.on('mouseover', () => {
            hoveredActionId = actionId;
            updateMarkerHighlights();
        });
        marker.on('mouseout', () => {
            if (hoveredActionId === actionId) {
                hoveredActionId = null;
                updateMarkerHighlights();
            }
        });
        marker.on('add', updateMarkerHighlights);

        let popupHtml = `<div style="text-align:center;">
        <strong>${escapeHtml(entry.title)}</strong><br>
        <span style="font-size:12px;">${locLinkHtml(location, escapeHtml(location.name || location.city || ''))} · ${formatDate(entry.startDate)}</span><br>
        ${popupWhenHtml(entry, location)}
        <span style="font-size:11px; color:#aaa;">${entry.union} · ${entry.industry}</span><br>
        <button class="btn" style="margin-top:8px;" onclick="openDetailFromPopup('${actionId}')">Details</button>
        </div>`;

        marker.bindPopup(popupHtml, { maxWidth: 250 });
        return marker;
    }

    function updateMarkerHighlights() {
        markersMap.forEach((markers, actionId) => {
            const isHighlighted = actionId === selectedActionId || actionId === hoveredActionId;
            markers.forEach(marker => {
                const element = marker.getElement();
                if (element) {
                    element.classList.toggle('related-location-marker', isHighlighted);
                }
            });
        });
    }

    // Helpers shared with js/globe.js
    window.StruggleMapApp = {
        getTypeInfo,
        getEmojiHtml,
        formatDate: d => formatDate(d),
        syncUrl: () => writeFiltersToUrl(),
        getPreviousLocations,
        previousPopupHtml,
        getAction: id => groupedActions.find(a => a.actionId === id),
        locLinkHtml,
        popupWhenHtml,
        clearSelection: () => clearSelection(),
        getSelectedActionId: () => selectedActionId,
        onFlatShown: () => { if (map) map.invalidateSize(); },
    };

    window.openDetailFromPopup = function (actionId) {
        selectAction(actionId);
    };

    // ─── Dispute links: /d/<actionId>/ ───
    // Each dispute's link is <site>/d/<actionId>/. Old #<actionId> links still work and are
    // rewritten to the /d/ form. Opening /d/… directly needs the host to serve a page for it:
    // the generated d/<actionId>/index.html stubs (scripts/build-dispute-pages.js) or 404.html
    // send the browser to #<actionId>, and this script swaps the address back to /d/….
    const APP_BASE = (() => {
        const p = window.location.pathname;
        const m = /^(.*\/)d\/[^/]+\/?$/.exec(p);
        return m ? m[1] : p.replace(/[^/]*$/, '');
    })();

    function actionUrl(actionId) {
        return `${APP_BASE}d/${encodeURIComponent(actionId)}/`;
    }

    function actionIdFromUrl() {
        const m = /\/d\/([^/]+)\/?$/.exec(window.location.pathname);
        const raw = m ? m[1] : window.location.hash.slice(1);
        if (!raw) return '';
        try { return decodeURIComponent(raw); } catch (e) { return ''; }
    }

    // Put a dispute's link in the address bar without reloading. Falls back to #id where
    // the History API won't take a path (e.g. opening the files straight from disk).
    function setUrlForAction(actionId, push = true) {
        const target = actionUrl(actionId) + window.location.search;
        if (window.location.pathname + window.location.search === target && !window.location.hash) return;
        try {
            window.history[push ? 'pushState' : 'replaceState']({ actionId }, '', target);
        } catch (e) {
            if (window.location.hash !== '#' + encodeURIComponent(actionId)) window.location.hash = encodeURIComponent(actionId);
        }
    }

    function clearUrlForAction() {
        const target = APP_BASE + window.location.search;
        if (window.location.pathname + window.location.search + window.location.hash === target) return;
        try {
            window.history.replaceState({}, '', target);
        } catch (e) {
            if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        }
    }

    function selectAction(actionId, updateUrl = true) {
        const action = groupedActions.find(item => item.actionId === actionId);
        if (!action) return;

        selectedActionId = actionId;
        document.body.classList.add('has-selection'); // fades every other marker (see CSS)
        updateMarkerHighlights();
        if (updateUrl) setUrlForAction(actionId);
        updateEventList();
        openDetailModal(actionId);
        if (window.StruggleGlobe) window.StruggleGlobe.focus(actionId);

        const previous = showPreviousLocations(action);
        const markers = ungroupSelected(actionId);
        // Zoom to show every location of this dispute: current ones and greyed-out earlier ones.
        const points = markers.map(m => m.getLatLng())
            .concat(previous.map(p => L.latLng(p.location.lat, p.location.lng)));
        showSelectionChip(action, previous.length);
        // Keep the locations clear of the details panel, which covers the left of the map.
        const panel = detailModal.querySelector('.modal');
        const mapBox = mapContainer.getBoundingClientRect();
        const panelRight = panel && detailModal.classList.contains('visible')
            ? Math.max(0, panel.getBoundingClientRect().right - mapBox.left) : 0;
        const leftPad = panelRight && panelRight < mapBox.width * 0.75 ? panelRight + 40 : 70;
        if (points.length) {
            map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [leftPad, 90], paddingBottomRight: [70, 70], maxZoom: 14 });
        }
    }

    // Open the dispute named in the address (/d/<id>/ or an old #<id> link).
    function selectActionFromHash() {
        const actionId = actionIdFromUrl();
        if (!actionId) { clearSelection(); return; }
        if (!groupedActions.some(a => a.actionId === actionId)) return;
        if (actionId !== selectedActionId) selectAction(actionId, false);
        if (window.location.hash) setUrlForAction(actionId, false); // #id → /d/id/
    }

    // ─── Filters in the URL ───
    // index.html?union=AMWU&state=VIC&type=strike&industry=Healthcare&tag=…&q=…
    //   &from=YYYY-MM-DD&to=YYYY-MM-DD   date window (from= with no value means no lower bound)
    //   &dates=all                       date filter switched off
    //   &stale=1  &ongoing=0  &upcoming=1
    // Only filters that differ from the defaults are written, and the #actionId
    // hash for a selected dispute is kept as it is. The stats page links here.
    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

    function readFiltersFromUrl() {
        let params;
        try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
        const get = key => (params.has(key) ? params.get(key) : null);

        if (get('q')) searchQuery = get('q');
        const type = get('type');
        if (type && TYPE_INFO[type] && TYPE_INFO[type].showInFilter !== false) activeTypeFilter = type;
        if (get('state')) activeStateFilter = get('state').toUpperCase();
        if (get('union')) activeUnionFilter = get('union');
        if (get('industry')) activeIndustryFilter = get('industry');
        if (get('tag')) activeTagFilter = get('tag');

        if (get('dates') === 'all') {
            dateFilterEnabled = false;
        } else {
            const from = get('from'), to = get('to');
            if (from !== null && (from === '' || DATE_RE.test(from))) activeDateFrom = from;
            if (to !== null && DATE_RE.test(to)) activeDateTo = to;
        }
        if (get('stale') === '1') includeStaleEntries = true;
        if (get('ongoing') === '0') includeOngoingEntries = false;
        if (get('upcoming') === '1') activeUpcomingFilter = true;
    }

    // Controls that init() doesn't set from the filter state
    function syncUrlFilterControls() {
        if (searchInput && searchQuery) {
            searchInput.value = searchQuery;
            if (searchToggleBtn) searchToggleBtn.classList.add('has-query');
        }
        if (includeStaleInput) includeStaleInput.checked = includeStaleEntries;
        if (upcomingFilterChip) upcomingFilterChip.classList.toggle('active', activeUpcomingFilter);
        if (upcomingFilterBtn) upcomingFilterBtn.setAttribute('aria-pressed', String(activeUpcomingFilter));
    }

    function writeFiltersToUrl() {
        if (!window.history || !window.history.replaceState) return;
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (activeTypeFilter !== 'all') params.set('type', activeTypeFilter);
        if (activeStateFilter !== 'all') params.set('state', activeStateFilter);
        if (activeUnionFilter) params.set('union', activeUnionFilter);
        if (activeIndustryFilter) params.set('industry', activeIndustryFilter);
        if (activeTagFilter) params.set('tag', activeTagFilter);
        if (!dateFilterEnabled) {
            params.set('dates', 'all');
        } else {
            if (activeDateFrom !== defaultDateFromValue) params.set('from', activeDateFrom || '');
            if (activeDateTo) params.set('to', activeDateTo);
            if (includeStaleEntries) params.set('stale', '1');
            if (!includeOngoingEntries) params.set('ongoing', '0');
        }
        if (activeUpcomingFilter) params.set('upcoming', '1');
        if (window.StruggleGlobe && !window.StruggleGlobe.isActive()) params.set('view', 'map'); // the globe is the default
        if (window.StruggleBasemap && window.StruggleBasemap.get() === 'satellite') params.set('base', 'satellite');

        const query = params.toString();
        const url = window.location.pathname + (query ? '?' + query : '') + window.location.hash;
        if (url !== window.location.pathname + window.location.search + window.location.hash) {
            window.history.replaceState(window.history.state, '', url);
        }
    }

    // ─── Filtering ───
    function toDateInputValue(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function parseDateOnly(value) {
        if (!value) return NaN;
        const timestamp = Date.parse(`${value}T00:00:00`);
        return Number.isNaN(timestamp) ? NaN : timestamp;
    }

    // ─── Filter status header (window-title style) ───
function updateListHeader() {
    if (!listFilterSummary || !listCountEl) return;

    // Collect every currently-active filter as a {label, kind} pair
    const chips = [];

    if (searchQuery.trim()) {
        chips.push({ label: `“${searchQuery.trim()}”`, kind: 'search' });
    }
    if (activeTypeFilter !== 'all') {
        chips.push({ label: getTypeInfo(activeTypeFilter).label, kind: 'type' });
    }
    if (activeStateFilter !== 'all') {
        chips.push({ label: activeStateFilter, kind: 'state' });
    }
    if (activeIndustryFilter) {
        chips.push({ label: activeIndustryFilter, kind: 'industry' });
    }
    if (activeUnionFilter) {
        chips.push({ label: activeUnionFilter, kind: 'union' });
    }
    if (activeTagFilter) {
        chips.push({ label: `#${activeTagFilter}`, kind: 'tag' });
    }
    if (activeUpcomingFilter) {
        chips.push({ label: 'Upcoming', kind: 'upcoming' });
    }

    // Date filter is on by default (last 30 days). Always show it —
// it genuinely narrows the list, so it deserves a chip either way.
if (dateFilterEnabled) {
    // Match init()'s DST-safe calendar arithmetic instead of the
    // millisecond subtraction that drifts across clock changes.
    const defaultFromDate = new Date();
    defaultFromDate.setDate(defaultFromDate.getDate() - STALE_DAYS);
    const defaultFrom = toDateInputValue(defaultFromDate);

    const isDefaultWindow =
        activeDateFrom === defaultFrom &&
        activeDateTo === '' &&
        !includeStaleEntries &&
        includeOngoingEntries;

    if (isDefaultWindow) {
        // Friendly label for the untouched default
        chips.push({ label: `Last ${STALE_DAYS} days`, kind: 'date' });
    } else {
        // Custom window — show the exact values + sub-toggles
        const parts = [];
        if (activeDateFrom) parts.push(activeDateFrom);
        if (activeDateTo) parts.push(activeDateTo);
        if (includeStaleEntries) parts.push('+stale');
        if (!includeOngoingEntries) parts.push('−ongoing');
        chips.push({ label: parts.join(' → '), kind: 'date' });
    }
}
    // Render either the empty state or the chips (with +N overflow)
    if (chips.length === 0) {
        listFilterSummary.innerHTML = `<span class="list-filter-none">All entries</span>`;
        if (listIndicatorEl) listIndicatorEl.classList.remove('active');
    } else {
        const MAX_VISIBLE = 3;
        let visibleChips = chips;
        let overflowCount = 0;

        if (chips.length > MAX_VISIBLE) {
            visibleChips = chips.slice(0, MAX_VISIBLE - 1);
            overflowCount = chips.length - (MAX_VISIBLE - 1);
        }

        let html = visibleChips
            .map(c =>
                `<span class="list-filter-chip" data-kind="${c.kind}" ` +
                `title="${escapeHtml(c.label)}">${escapeHtml(c.label)}</span>`
            )
            .join('');

        if (overflowCount > 0) {
            const fullList = chips
                .slice(MAX_VISIBLE - 1)
                .map(c => c.label)
                .join(' · ');
            html += `<span class="list-filter-chip" data-kind="overflow" ` +
                    `title="${escapeHtml(fullList)}">+${overflowCount}</span>`;
        }

        listFilterSummary.innerHTML = html;
        if (listIndicatorEl) listIndicatorEl.classList.add('active');
    }

    // Update the count badge
    listCountEl.textContent = filteredActions.length;
}

    function applyFilters() {
        let result = [...groupedActions];

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(action => {
                const e = action.latestEntry;
                return (
                    e.title.toLowerCase().includes(q) ||
                    (e.union && e.union.toLowerCase().includes(q)) ||
                    (e.industry && e.industry.toLowerCase().includes(q)) ||
                    (e.description && e.description.toLowerCase().includes(q)) ||
                    (e.locations && e.locations.some(loc =>
                        (loc && loc.city && loc.city.toLowerCase().includes(q)) ||
                        (loc && loc.name && loc.name.toLowerCase().includes(q))
                    ))
                );
            });
        }

        if (activeTypeFilter !== 'all') {
            result = result.filter(action => action.latestEntry.type === activeTypeFilter);
        }

        if (activeStateFilter !== 'all') {
            const target = activeStateFilter.toUpperCase();
            result = result.filter(action => {
                const e = action.latestEntry;
                if (target === UNKNOWN_STATE) return !entryHasState(e);
                if ((e.state || '').toUpperCase() === target) return true;
                if (e.locations && e.locations.some(loc => (loc.state || '').toUpperCase() === target)) return true;
                return false;
            });
        }

        const rangeStart = parseDateOnly(activeDateFrom);
        const rangeEnd = parseDateOnly(activeDateTo);
        if (dateFilterEnabled) result = result.filter(action => {
            const e = action.latestEntry;
            const start = parseDateOnly(e.startDate);
            const end = parseDateOnly(e.endDate);
            const hasEndDate = Number.isFinite(end);
            const lastActivity = hasEndDate ? end : start;
            const outsideSelectedRange =
                (Number.isFinite(rangeStart) && lastActivity < rangeStart) ||
                (Number.isFinite(rangeEnd) && start > rangeEnd);

            if (!includeOngoingEntries && !hasEndDate) return false;
            if (outsideSelectedRange && (!includeStaleEntries || !getStaleInfo(action))) return false;
            return true;
        });

        if (activeUpcomingFilter) {
            const now = new Date();
            result = result.filter(action => {
                const e = action.latestEntry;
                const start = new Date(e.startDate);
                return start > now;
            });
        }

        if (activeUnionFilter) {
            result = result.filter(action =>
                action.entries.some(entry => splitUnions(entry.union).includes(activeUnionFilter))
            );
        }

        if (activeIndustryFilter) {
            result = result.filter(action =>
                action.entries.some(entry => entry.industry === activeIndustryFilter)
            );
        }

        if (activeTagFilter) {
            result = result.filter(action =>
                action.entries.some(entry => Array.isArray(entry.tags) && entry.tags.includes(activeTagFilter))
            );
        }

        filteredActions = result;
        writeFiltersToUrl();
        updateListHeader();
        updateFilterSummaries();
        updateStats();
        updateEventList();
        renderMarkers();
        if (window.StruggleGlobe) window.StruggleGlobe.update(filteredActions);
    }

    // ─── Filter summary labels (shown in collapsed headers) ───
    function activeChipLabel(containerId) {
        const chip = document.querySelector(`#${containerId} .filter-chip.active`);
        return chip ? chip.textContent.trim() : '';
    }

    function updateFilterSummaries() {
        const setSummary = (key, text) => {
            const el = document.querySelector(`.filter-section[data-filter-section="${key}"] .filter-summary`);
            if (el) el.textContent = text || '';
        };

        setSummary('type', activeTypeFilter === 'all' ? '' : activeChipLabel('type-filters'));
        setSummary('state', activeStateFilter === 'all' ? '' : (activeStateFilter === UNKNOWN_STATE ? 'Unknown' : activeStateFilter));
        setSummary('industry', activeIndustryFilter || '');
        setSummary('union', activeUnionFilter || '');
        const dateSummary = !dateFilterEnabled
            ? 'Off'
            : [activeDateFrom, activeDateTo].filter(Boolean).join(' - ');
        const dateOptions = [
            dateFilterEnabled && includeStaleEntries ? 'stale' : '',
            dateFilterEnabled && includeOngoingEntries ? 'ongoing' : ''
        ].filter(Boolean);
        setSummary('date', [dateSummary, ...dateOptions].filter(Boolean).join(' · '));
        setSummary('upcoming', activeUpcomingFilter ? 'On' : '');
        setSummary('tags', activeTagFilter || '');
    }

    function updateStats() {
        // "Upcoming": disputes whose latest entry hasn't started yet (replaces the old "planned" type)
        const today = toDateInputValue(new Date());
        const isUpcoming = a => (a.latestEntry.startDate || '') > today;
        const activeCount = filteredActions.filter(a => a.latestEntry.type !== 'resolved' && !isUpcoming(a)).length;
        const plannedCount = filteredActions.filter(isUpcoming).length;
        const totalWorkers = filteredActions.reduce((sum, a) => sum + (a.latestEntry.workers || 0), 0);
        const totalCount = filteredActions.length;

        if (statActiveEl) statActiveEl.textContent = activeCount;
        if (statPlannedEl) statPlannedEl.textContent = plannedCount;
        if (statWorkersEl) statWorkersEl.textContent = totalWorkers.toLocaleString();
        if (statTotalEl) statTotalEl.textContent = totalCount;
    }

    function updateEventList() {
        if (!eventListEl) return;
        const fragment = document.createDocumentFragment();

        if (filteredActions.length === 0) {
            const emptyState = document.createElement('div');
            emptyState.className = 'event-list-empty';
            emptyState.textContent = 'No events match your filters.';
            fragment.appendChild(emptyState);
            eventListEl.replaceChildren(fragment);
            return;
        }

        filteredActions.forEach(action => {
            const latest = action.latestEntry;
            const item = document.createElement('div');
            const isSupporters = hasHighlightTag(latest);
            item.className = 'event-item'
                + (selectedActionId === action.actionId ? ' selected' : '')
                + (isSupporters ? ' supporters-wanted' : '');
            item.dataset.actionId = action.actionId;

            const updateCount = action.entries.length > 1 ? ` <span class="meta-tag updates">${action.entries.length} updates</span>` : '';
            const staleBadge = getStaleBadgeHtml(action);
            const staleNotice = getStaleNoticeHtml(action);
            const upcomingBadge = getUpcomingBadgeHtml(latest);
            const whenChip = scheduleChipHtml(latest);
            const upcomingOrWhen = whenChip || upcomingBadge; // the time chip already says how soon

            item.innerHTML = `
            <div class="event-heading">
            <div class="event-type-icon">${getEmojiHtml(latest.type, 18)}</div>
            <button type="button" class="event-title">${escapeHtml(latest.title)}</button>
            <div class="event-date">
                ${formatDate(latest.startDate)}
                <a class="event-link" href="${actionUrl(action.actionId)}" aria-label="Open link for ${escapeHtml(latest.title)}" title="Copy or share this dispute link">#</a>
            </div>
            </div>
            <div class="event-meta">
            <span class="meta-tag">${getLabelHTML(latest.type, 10)}</span>
            ${upcomingOrWhen}
            <span class="meta-tag">${latest.union || 'N/A'}</span>
            <span class="meta-tag">${latest.industry || 'N/A'}</span>
            ${updateCount}
${latest.tags ? latest.tags.map(t => {
                const cls = normalizeTag(t) === HIGHLIGHT_TAG ? 'meta-tag hash tag-supporters' : 'meta-tag hash';
                return `<span class="${cls}">${t}</span>`;
            }).join('') : ''}
            ${staleBadge}
            </div>
            ${staleNotice}
            `;

            fragment.appendChild(item);
        });

        eventListEl.replaceChildren(fragment);
    }

    // ─── Share ───
    // Hashtag that opens the post text, by entry type. Edit to taste.
    const SHARE_HASHTAGS = {
        strike: '#Strike', stoppage: '#Strike', action: '#IndustrialAction', lockout: '#Lockout',
        protest: '#Protest', update: '#StruggleUpdate', resolved: '#WorkerWin',
        ballot: '#StrikeBallot', ballotpass: '#StrikeBallot', ballotfail: '#StrikeBallot', scab: '#ScabAlert',
    };

    function shareUrl(actionId) {
        return window.location.origin + actionUrl(actionId);
    }

    // "Nationally" across three or more states; otherwise the states, or the one place
    function shareLocation(entry) {
        const locs = (entry.locations && entry.locations.length) ? entry.locations : [{ city: entry.city, state: entry.state }];
        const states = [...new Set(locs.map(l => (l.state || '').trim()).filter(Boolean))];
        if (states.length >= 3) return 'Nationally';
        if (states.length === 2) return states.join(' & ');
        if (locs.length === 1) return [locs[0].city || locs[0].name, locs[0].state].filter(Boolean).join(', ');
        return states[0] || '';
    }

    function plainText(html) {
        const div = document.createElement('div');
        div.innerHTML = html || '';
        return (div.textContent || '').replace(/\s+/g, ' ').trim();
    }

    // Format: "#WorkerWin: Title\n✔ Resolved\n📍Nationally\nWorkers: 900\nDescription"
    function shareText(action) {
        const e = action.latestEntry;
        const info = getTypeInfo(e.type);
        const tag = SHARE_HASHTAGS[e.type];
        const lines = [
            (tag ? tag + ': ' : '') + e.title,
            `${info.emoji} ${info.label}`,
        ];
        const where = shareLocation(e);
        if (where) lines.push('📍' + where);
        getSchedule(e).forEach(it => {
            const place = it.loc && getSchedule(e).length > 1 ? ` – ${it.loc.name || it.loc.city || ''}` : '';
            lines.push(`🕑 ${it.event ? it.event + ': ' : ''}${scheduleWhen(it)}${place}`);
        });
        if (e.workers) lines.push('Workers: ' + Number(e.workers).toLocaleString());
        const desc = plainText(e.description);
        if (desc) lines.push(desc);
        return lines.join('\n');
    }

    async function copyToClipboard(text, fallbackField) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (err) {
            if (!fallbackField) return false;
            fallbackField.focus();
            fallbackField.select();
            try { return document.execCommand('copy'); } catch (e) { return false; }
        }
    }

    function flash(btn, msg) {
        const original = btn.dataset.label || btn.textContent;
        btn.dataset.label = original;
        btn.textContent = msg;
        clearTimeout(btn._flashTimer);
        btn._flashTimer = setTimeout(() => { btn.textContent = original; }, 1500);
    }

    function setupSharePanel(action) {
        const toggle = detailModalContent.querySelector('#detail-share');
        const panel = detailModalContent.querySelector('#share-panel');
        if (!toggle || !panel) return;
        const linkField = panel.querySelector('.share-link');
        const textField = panel.querySelector('.share-text');
        const count = panel.querySelector('.share-count');
        const nativeBtn = panel.querySelector('.share-native');
        const url = shareUrl(action.actionId);
        const defaultText = shareText(action);

        linkField.value = url;
        textField.value = defaultText;
        const updateCount = () => { count.textContent = `(${[...textField.value].length} characters)`; };
        updateCount();
        textField.addEventListener('input', updateCount);

        toggle.addEventListener('click', () => {
            panel.hidden = !panel.hidden;
            toggle.setAttribute('aria-expanded', String(!panel.hidden));
        });
        linkField.addEventListener('focus', () => linkField.select());

        panel.querySelector('[data-share-copy="link"]').addEventListener('click', async (ev) => {
            flash(ev.currentTarget, (await copyToClipboard(url, linkField)) ? 'Copied!' : 'Press Ctrl+C');
        });
        panel.querySelector('[data-share-copy="text"]').addEventListener('click', async (ev) => {
            flash(ev.currentTarget, (await copyToClipboard(textField.value, textField)) ? 'Copied!' : 'Press Ctrl+C');
        });
        panel.querySelector('[data-share-reset]').addEventListener('click', () => {
            textField.value = defaultText;
            updateCount();
        });

        if (navigator.share) {
            nativeBtn.hidden = false;
            nativeBtn.addEventListener('click', () => {
                navigator.share({ title: action.latestEntry.title, url }).catch(() => {});
            });
        }
    }

    // ─── Detail Modal ───
    // ─── Open a location in the device's maps app ───
    // iPhone/iPad/Mac → Apple Maps, Android → geo: (asks which maps app, or uses the default),
    // anything else → Google Maps in the browser.
    function mapsPlatform() {
        const ua = navigator.userAgent || '';
        if (/android/i.test(ua)) return 'android';
        if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && 'ontouchend' in document) || /Mac OS X/i.test(ua)) return 'apple';
        return 'web';
    }
    function mapsUrl(loc) {
        if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return '';
        const lat = +loc.lat.toFixed(6), lng = +loc.lng.toFixed(6);
        // Brackets would end the geo: label early, so swap them for dashes.
        const label = String(loc.name || loc.city || '').replace(/\s*\(([^)]*)\)/g, ' - $1').replace(/[()]/g, '').trim();
        switch (mapsPlatform()) {
            case 'android':
                return `geo:${lat},${lng}?q=${lat},${lng}${label ? `(${encodeURIComponent(label)})` : ''}`;
            case 'apple':
                return `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(label || `${lat},${lng}`)}`;
            default:
                return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
        }
    }
    function coordsText(loc) {
        return `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}`;
    }
    // Wrap a location's text in a link that opens it in the device's maps app.
    function locLinkHtml(loc, html) {
        const url = mapsUrl(loc);
        if (!url) return html;
        const external = url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a class="loc-link" href="${escapeHtml(url)}"${external} title="Open in your maps app (${escapeHtml(coordsText(loc))})">${html}</a>`;
    }

    // Link to the Wayback Machine copy of a source, if scripts/archive-sources.js found one.
    function archiveLinkHtml(src, cls = 'archive-link') {
        if (!src || !src.archive || !/^https:\/\/web\.archive\.org\//.test(src.archive)) return '';
        const m = /\/web\/(\d{4})(\d{2})(\d{2})/.exec(src.archive);
        const when = m ? ` from ${formatDate(`${m[1]}-${m[2]}-${m[3]}`)}` : '';
        return `<a href="${escapeHtml(src.archive)}" target="_blank" rel="noopener noreferrer" class="${cls}" title="Archived copy${when} (Wayback Machine) - use this if the original link is dead">archived</a>`;
    }

    // ─── Dispute timeline (detail modal) ───
    const TL_CLAMP_CHARS = 220; // descriptions longer than this start collapsed

    function formatDateRange(start, end) {
        if (!start) return '';
        if (!end || end === start) return formatDate(start);
        const s = new Date(start), e = new Date(end);
        if (isNaN(s) || isNaN(e)) return `${formatDate(start)} – ${formatDate(end)}`;
        const sameYear = s.getFullYear() === e.getFullYear();
        const sameMonth = sameYear && s.getMonth() === e.getMonth();
        const startFmt = s.toLocaleDateString('en-AU', sameMonth
            ? { day: '2-digit' }
            : sameYear ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: 'short', year: 'numeric' });
        return `${startFmt} – ${formatDate(end)}`;
    }

    function daysBetween(a, b) {
        const da = new Date(a), db = new Date(b);
        if (isNaN(da) || isNaN(db)) return null;
        return Math.round((db - da) / 86400000);
    }

    function gapLabel(days) {
        if (days === null || days <= 0) return '';
        if (days === 1) return '1 day later';
        if (days < 14) return `${days} days later`;
        if (days < 60) return `${Math.round(days / 7)} weeks later`;
        return `${Math.round(days / 30)} months later`;
    }

    function buildTimelineHtml(action) {
        const latest = action.latestEntry;
        const ordered = action.entries.slice().reverse(); // newest first
        const latestUnion = latest.union || '';

        const items = ordered.map((entry, i) => {
            const info = getTypeInfo(entry.type);
            const isLatest = entry === latest;
            const desc = entry.description || '';
            const long = plainText(desc).length > TL_CLAMP_CHARS;
            const ongoing = !entry.endDate && ['strike', 'lockout', 'action', 'stoppage'].includes(entry.type);
            const when = formatDateRange(entry.startDate, entry.endDate) + (ongoing ? ' – ongoing' : '');
            const union = entry.union && entry.union !== latestUnion
                ? `<span class="tl-union">${escapeHtml(entry.union)}</span>` : '';
            const supporters = hasHighlightTag(entry)
                ? '<span class="tl-supporters" title="This action is asking for supporters to come along">Supporters wanted</span>' : '';
            const locs = (entry.locations || []).filter(l => l && (l.name || l.city));
            const entrySchedule = getSchedule(entry);
            const locLink = l => {
                const name = escapeHtml(l.name || `${l.city}${l.state ? `, ${l.state}` : ''}`);
                const label = l.event && !entrySchedule.some(it => it.loc === l) ? `<strong>${escapeHtml(l.event)}</strong> · ` : '';
                const url = mapsUrl(l);
                if (!url) return label + name;
                const external = url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
                return `${label}<a class="tl-loc-link" href="${escapeHtml(url)}"${external} title="Open in your maps app (${escapeHtml(coordsText(l))})">${name}</a>`;
            };
            const PIN_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';
            let locationsHtml = '';
            if (entrySchedule.length) {
                // Something specific is happening: one line per event, time first.
                const timed = entrySchedule.map(it => {
                    const st = scheduleStatus(it);
                    return `<div class="tl-event is-${st.key}">
                        <span class="tl-when">${CLOCK_SVG}${escapeHtml(scheduleWhen(it))}</span>
                        <span class="tl-event-what">${it.event ? `<strong>${escapeHtml(it.event)}</strong>${it.loc ? ' · ' : ''}` : ''}${it.loc ? locLink(it.loc) : ''}</span>
                        ${st.key !== 'past' ? `<span class="tl-event-status">${st.label}</span>` : ''}
                    </div>`;
                }).join('');
                const others = locs.filter(l => !entrySchedule.some(it => it.loc === l));
                locationsHtml = `<div class="tl-events">${timed}</div>` + (others.length ? `
                    <div class="tl-locations">${PIN_SVG}<span>${others.slice(0, 3).map(locLink).join('<span class="tl-loc-sep"> · </span>')}${others.length > 3 ? ` <span class="tl-loc-more">+${others.length - 3} more</span>` : ''}</span></div>` : '');
            } else if (locs.length) {
                locationsHtml = `
                    <div class="tl-locations">${PIN_SVG}<span>${locs.slice(0, 3).map(locLink).join('<span class="tl-loc-sep"> · </span>')}${locs.length > 3 ? ` <span class="tl-loc-more">+${locs.length - 3} more</span>` : ''}</span></div>`;
            }
            const sources = (entry.sources || []).map(src =>
                `<span class="tl-src"><a href="${src.url}" target="_blank" rel="noopener noreferrer" class="tl-source">${escapeHtml(src.name || src.url)}</a>${archiveLinkHtml(src, 'tl-archive')}</span>`
            ).join('');

            // gap to the next-older entry (rendered below this one)
            const older = ordered[i + 1];
            const gap = older ? gapLabel(daysBetween(older.startDate, entry.startDate)) : '';

            return `
            <li class="tl-item${isLatest ? ' tl-latest' : ''}${supporters ? ' tl-is-supporters' : ''}" style="--tl-color:${info.color}">
                <span class="tl-dot" aria-hidden="true">${info.emoji}</span>
                <div class="tl-card">
                    <div class="tl-meta">
                        <time datetime="${escapeHtml(entry.startDate || '')}">${when}</time>
                        <span class="tl-type">${escapeHtml(info.label)}</span>
                        ${isLatest ? '<span class="tl-badge">Latest</span>' : ''}
                        ${supporters}
                        ${union}
                    </div>
                    <div class="tl-title">${escapeHtml(entry.title)}</div>
                    ${locationsHtml}
                    ${desc ? `<div class="tl-desc${long ? ' is-clamped' : ''}">${desc}</div>` : ''}
                    ${long ? '<button type="button" class="tl-more" aria-expanded="false">Show more</button>' : ''}
                    ${sources ? `<div class="tl-sources">${sources}</div>` : ''}
                    ${entry.id != null ? `<div class="tl-sources"><a href="${escapeHtml(wikiEntryUrl(entry.id))}" target="_blank" rel="noopener" class="tl-source" title="This entry on StruggleWiki">Wiki entry ${escapeHtml(String(entry.id))}</a></div>` : ''}
                </div>
            </li>
            ${gap ? `<li class="tl-gap" aria-hidden="true"><span>${gap}</span></li>` : ''}`;
        }).join('');

        const first = action.entries[0];
        const span = daysBetween(first.startDate, latest.startDate);
        const spanText = span && span > 0 ? ` · over ${gapLabel(span).replace(' later', '')}` : '';

        return `
        <div class="detail-section tl-section">
            <div class="detail-label">Timeline <span class="tl-count">${action.entries.length} entries${spanText}</span></div>
            <ol class="tl">${items}</ol>
        </div>`;
    }

    function bindTimeline(root) {
        root.querySelectorAll('.tl-more').forEach(btn => {
            btn.addEventListener('click', () => {
                const desc = btn.previousElementSibling;
                const open = btn.getAttribute('aria-expanded') === 'true';
                desc.classList.toggle('is-clamped', open);
                btn.setAttribute('aria-expanded', String(!open));
                btn.textContent = open ? 'Show more' : 'Show less';
            });
        });
    }

    function openDetailModal(actionId) {
        const action = groupedActions.find(a => a.actionId === actionId);
        if (!action) return;

        const latest = action.latestEntry;
        const firstStart = action.firstStartDate || latest.startDate;
        const typeInfo = getTypeInfo(latest.type);

        let locationsHtml = '';
        if (latest.locations && latest.locations.length > 0) {
            locationsHtml = latest.locations.map((loc, index) =>
                `<div class="location-entry${index >= 4 ? ' location-entry-hidden' : ''}"${index >= 4 ? ' hidden' : ''}><span>📍 ${loc.event ? `<strong>${escapeHtml(loc.event)}</strong> – ` : ''}${locLinkHtml(loc, `${escapeHtml(loc.name || loc.city)}, ${escapeHtml(loc.state || '')}`)}</span></div>`
            ).join('');
            if (latest.locations.length > 4) {
                locationsHtml += `<button type="button" class="locations-toggle" aria-expanded="false">See more (${latest.locations.length - 4})</button>`;
            }
        } else {
            locationsHtml = `<div>📍 ${escapeHtml(latest.city || '')}, ${escapeHtml(latest.state || '')}</div>`;
        }

        let sourcesHtml = '';
        if (latest.sources && latest.sources.length > 0) {
            sourcesHtml = latest.sources.map(src =>
                `<a href="${src.url}" target="_blank" rel="noopener noreferrer" class="source-link">${src.name || src.url}</a>${archiveLinkHtml(src)}`
            ).join('<br>');
        }

        let historyHtml = '';
        if (action.entries.length > 1) {
            historyHtml = buildTimelineHtml(action);
        }

        // Stale block for the detail modal
        const staleInfo = getStaleInfo(action);
        let staleHtml = '';
        if (staleInfo) {
            const iso = staleInfo.lastDate.toISOString().split('T')[0];
            staleHtml = `
            <div class="stale-notice" style="display:block;">
                ⏱ <strong>Stale entry</strong> — no update recorded in the last
                <strong>${staleInfo.days} days</strong>
                (last activity <time datetime="${iso}">${formatDate(iso)}</time>) and it is marked as still ongoing.
            If you have newer information, please <a href="mailto:schmilly@proton.me">email me</a>.
            </div>`;
        }

        detailModalContent.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
        <div>${getEmojiHtml(latest.type, 24)}</div>
        <span style="font-size: 13px; font-weight: 700; color: ${typeInfo.color};">${getLabelText(latest.type)}</span>
        <span style="margin-left: auto; font-size: 12px; color: var(--text-really-muted);">${formatDate(latest.startDate)}</span><a class="btn detail-wiki" href="${escapeHtml(wikiDisputeUrl(action.actionId))}" target="_blank" rel="noopener" title="Open this dispute on StruggleWiki" aria-label="Open this dispute on StruggleWiki" style="text-decoration:none">Wiki</a><button class="btn" id="detail-share" type="button" aria-expanded="false" aria-controls="share-panel" title="Share this entry" aria-label="Share this entry"><svg class="share-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg></button><button class="btn" id="detail-close">X</button>
        </div>
        <div class="share-panel" id="share-panel" hidden>
            <div class="share-row">
                <div class="detail-label">Link</div>
                <div class="share-inline">
                    <input type="text" class="share-link" readonly aria-label="Link to this entry">
                    <button type="button" class="btn" data-share-copy="link">Copy link</button>
                    <button type="button" class="btn share-native" hidden>Share…</button>
                </div>
            </div>
            <div class="share-row">
                <div class="detail-label">Post text <span class="share-count"></span></div>
                <textarea class="share-text" rows="7" aria-label="Text to share, editable"></textarea>
                <div class="share-inline share-actions">
                    <button type="button" class="btn" data-share-reset>Reset</button>
                    <button type="button" class="btn primary" data-share-copy="text">Copy text</button>
                </div>
            </div>
        </div>
        <h3 style="margin-bottom: 8px;">${escapeHtml(latest.title)}</h3>
        ${staleHtml}
        <div style="display:flex;width:100%;">
            <div style="flex:1;" class="detail-section"><div class="detail-label">Union</div><div class="detail-value">${escapeHtml(latest.union || 'Not specified')}</div></div>
            <div style="flex:1;" class="detail-section"><div class="detail-label">Industry</div><div class="detail-value">${escapeHtml(latest.industry || 'Not specified')}</div></div>
            <div style="flex:1;" class="detail-section"><div class="detail-label">Workers Involved</div><div class="detail-value">${latest.workers ? latest.workers.toLocaleString() : 'Unknown'}</div></div>
        </div>
        ${scheduleHtml(latest)}
        <div class="detail-section"><div class="detail-label">Locations</div><div class="detail-value">${locationsHtml}</div></div>
        
        <div class="detail-section"><div class="detail-label">Duration</div><div class="detail-value">${formatDate(firstStart)} — ${latest.endDate ? formatDate(latest.endDate) : 'Ongoing'}</div></div>
        <div class="detail-section"><div class="detail-label">Description</div><div class="detail-value" style="font-size: 13px; color: var(--text-tertiary);">${latest.description}</div></div>
        <div class="detail-section"><div class="detail-label">Tags</div><div class="detail-value alt">${latest.tags ? latest.tags.map(t => `<a class="tag">${t}</a>`).join(' ') : 'None'}</div></div>
        <div class="detail-section" style="display:flex;width:100%"><div style="flex:2;"><div class="detail-label">Sources</div><div class="detail-value">${sourcesHtml || 'No sources provided'}</div></div>
        <div style="flex:1;margin-top: 16px; display: flex; gap: 8px; justify-content: flex-end;"> <span style="margin-left: auto; font-size: 12px; color: var(--text-really-muted);">Added: ${latest.adddate || 'Date added missing'}</span>
        </div>
        </div>
        ${historyHtml}
        `;

        detailModal.classList.add('visible');
        document.getElementById('detail-close').addEventListener('click', () => {
            closeDetailModal();
        });
        setupSharePanel(action);
        bindTimeline(detailModalContent);
        bindScheduleToggles(detailModalContent);
        const locationsToggle = detailModalContent.querySelector('.locations-toggle');
        if (locationsToggle) {
            locationsToggle.addEventListener('click', () => {
                const isExpanded = locationsToggle.getAttribute('aria-expanded') === 'true';
                detailModalContent.querySelectorAll('.location-entry-hidden').forEach(location => {
                    location.hidden = isExpanded;
                });
                locationsToggle.setAttribute('aria-expanded', String(!isExpanded));
                locationsToggle.textContent = isExpanded
                    ? `See more (${latest.locations.length - 4})`
                    : 'See less';
            });
        }
        detailModal.onclick = (e) => {
            if (e.target === detailModal) closeDetailModal();
        };
    }

    // ─── Add Report Modal ───
    function openAddModal() {
        if (!addModal) return;
        addModal.classList.add('visible');
        const fStart = document.getElementById('f-start');
        if (fStart) fStart.value = new Date().toISOString().split('T')[0];
    }

    function closeAddModal() {
        if (!addModal) return;
        addModal.classList.remove('visible');
        if (addForm) addForm.reset();
        const locsContainer = document.getElementById('locations-container');
        if (locsContainer) {
            locsContainer.innerHTML = `
            <div class="location-row" style="display: flex; gap: 8px; margin-bottom: 6px;">
            <input type="text" class="location-name" placeholder="Location name" style="flex: 1;">
            <input type="text" class="location-city" placeholder="City" style="flex: 1;" required>
            <input type="text" class="location-state" placeholder="State (e.g. VIC)" style="flex: 0 0 80px;" required>
            <input type="number" step="any" class="location-lat" placeholder="Lat" style="flex: 0 0 80px;">
            <input type="number" step="any" class="location-lng" placeholder="Lng" style="flex: 0 0 80px;">
            <button type="button" class="btn remove-location" style="padding: 4px 8px;">✕</button>
            </div>
            `;
        }
        const sourcesContainer = document.getElementById('sources-container');
        if (sourcesContainer) {
            sourcesContainer.innerHTML = `
            <div class="source-row" style="display: flex; gap: 8px; margin-bottom: 6px;">
            <input type="text" class="source-name" placeholder="Source name" style="flex: 1;">
            <input type="url" class="source-url" placeholder="https://…" style="flex: 2;">
            <button type="button" class="btn remove-source" style="padding: 4px 8px;">✕</button>
            </div>
            `;
        }
    }

    function handleAddSubmit(e) {
        e.preventDefault();

        const title = document.getElementById('f-title').value.trim();
        const union = document.getElementById('f-union').value.trim();
        const industry = document.getElementById('f-industry').value;
        const type = document.getElementById('f-type').value;
        const startDate = document.getElementById('f-start').value;
        const endDate = document.getElementById('f-end').value || '';
        const workers = parseInt(document.getElementById('f-workers').value, 10) || 0;
        const description = document.getElementById('f-desc').value.trim();
        const actionIdInput = document.getElementById('f-action-id').value.trim();

        const locations = [];
        document.querySelectorAll('#locations-container .location-row').forEach(row => {
            const name = row.querySelector('.location-name').value.trim();
            const city = row.querySelector('.location-city').value.trim();
            const state = row.querySelector('.location-state').value.trim().toUpperCase();
            const lat = parseFloat(row.querySelector('.location-lat').value);
            const lng = parseFloat(row.querySelector('.location-lng').value);
            if (city && state && !isNaN(lat) && !isNaN(lng)) {
                locations.push({ name: name || city, city, state, lat, lng });
            }
        });

        if (locations.length === 0) {
            alert('Please add at least one valid location with city, state, latitude, and longitude.');
            return;
        }

        const sources = [];
        document.querySelectorAll('#sources-container .source-row').forEach(row => {
            const name = row.querySelector('.source-name').value.trim();
            const url = row.querySelector('.source-url').value.trim();
            if (url) sources.push({ name: name || url, url });
        });

        const tags = [];
        if (industry) tags.push(industry.toLowerCase().replace(/\s+/g, '-'));
        if (union) tags.push(union.toLowerCase().replace(/\s+/g, '-'));

        const newEntry = {
            id: Date.now(),
            actionId: actionIdInput || `action-${Date.now()}`,
            title,
            union,
            industry,
            type,
            startDate,
            endDate,
            workers,
            description,
            tags,
            locations,
            sources
        };

        allEntries.push(newEntry);
        buildGroupedActions();
        buildActivityIndex();
        buildTagFilters();
        buildStateFilters();
        buildLegend();
        buildUnionFilters();
        buildIndustryFilters();
        closeAddModal();
        applyFilters();
    }

    // ─── Search / Filter dropdown controllers ───
function openSearch() {
    if (!searchDropdown || !searchToggleBtn) return;
    searchDropdown.classList.add('open');
    searchToggleBtn.setAttribute('aria-expanded', 'true');
    // Mutual exclusivity: close filter panel if it's open
    if (filterDropdown && filterDropdown.classList.contains('open')) {
        filterDropdown.classList.remove('open');
        if (filterToggleBtn) filterToggleBtn.setAttribute('aria-expanded', 'false');
    }
    // Focus after the animation kicks off so the input doesn't jump mid-transition
    setTimeout(() => searchInput && searchInput.focus(), 150);
}

function closeSearch() {
    if (!searchDropdown || !searchToggleBtn) return;
    searchDropdown.classList.remove('open');
    searchToggleBtn.setAttribute('aria-expanded', 'false');
}

function toggleSearch() {
    if (!searchDropdown) return;
    if (searchDropdown.classList.contains('open')) closeSearch();
    else openSearch();
}

function openFilters() {
    if (!filterDropdown || !filterToggleBtn) return;
    filterDropdown.classList.add('open');
    filterToggleBtn.setAttribute('aria-expanded', 'true');
    // Mutual exclusivity: close search panel if it's open
    if (searchDropdown && searchDropdown.classList.contains('open')) {
        searchDropdown.classList.remove('open');
        if (searchToggleBtn) searchToggleBtn.setAttribute('aria-expanded', 'false');
    }
}

function closeFilters() {
    if (!filterDropdown || !filterToggleBtn) return;
    filterDropdown.classList.remove('open');
    filterToggleBtn.setAttribute('aria-expanded', 'false');
}

function toggleFilters() {
    if (!filterDropdown) return;
    if (filterDropdown.classList.contains('open')) closeFilters();
    else openFilters();
}

    // ─── UI Event Binding ───
    function bindUIEvents() {
        window.addEventListener('hashchange', selectActionFromHash);
        window.addEventListener('popstate', selectActionFromHash); // back/forward between disputes

        eventListEl.addEventListener('click', (event) => {
            const item = event.target.closest('.event-item');
            if (!item || !eventListEl.contains(item)) return;

            const staleBtn = event.target.closest('.stale-badge');
            if (staleBtn) {
                const notice = item.querySelector('.stale-notice');
                const isOpen = staleBtn.getAttribute('aria-expanded') === 'true';
                staleBtn.setAttribute('aria-expanded', String(!isOpen));
                if (notice) notice.hidden = isOpen;
                return;
            }

            if (event.target.closest('.event-link')) {
                // A plain click opens the dispute here; ctrl/cmd-click or "copy link" still get the real link.
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) return;
                event.preventDefault();
            }
            selectAction(item.dataset.actionId);
        });

        if (tagToggleBtn) {
            tagToggleBtn.addEventListener('click', () => {
                tagsExpanded = !tagsExpanded;
                buildTagFilters();
            });
        }

        if (unionToggleBtn) {
            unionToggleBtn.addEventListener('click', () => {
                unionsExpanded = !unionsExpanded;
                buildUnionFilters();
            });
        }

        if (industryToggleBtn) {
            industryToggleBtn.addEventListener('click', () => {
                industriesExpanded = !industriesExpanded;
                buildIndustryFilters();
            });
        }

        if (sidebarToggleBtn) {
            sidebarToggleBtn.addEventListener('click', () => {
                sidebarEl.classList.toggle('collapsed');
                sidebarAutoCollapsed = false; // user made an explicit choice
                syncSidebarToggle();
                setTimeout(() => map && map.invalidateSize(), 300);
            });
        }

        const mapChromeToggleBtn = document.getElementById('map-chrome-toggle');
if (mapChromeToggleBtn) {
    mapChromeToggleBtn.addEventListener('click', () => {
        sidebarEl.classList.remove('collapsed');
        sidebarAutoCollapsed = false; // user made an explicit choice
        syncSidebarToggle();
        setTimeout(() => map && map.invalidateSize(), 300);
    });
}

        let searchTimeout;
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    searchQuery = searchInput.value;
                    if (searchToggleBtn) {
                        searchToggleBtn.classList.toggle('has-query', searchQuery.trim().length > 0);
                    }
                    applyFilters();
                }, 250);
            });
        }

        if (dateFromInput) {
            dateFromInput.addEventListener('change', () => {
                activeDateFrom = dateFromInput.value;
                applyFilters();
            });
        }

        if (dateToInput) {
            dateToInput.addEventListener('change', () => {
                activeDateTo = dateToInput.value;
                applyFilters();
            });
        }

        if (enableDateFilterInput) {
            enableDateFilterInput.addEventListener('change', () => {
                dateFilterEnabled = enableDateFilterInput.checked;
                if (dateFromInput) dateFromInput.disabled = !dateFilterEnabled;
                if (dateToInput) dateToInput.disabled = !dateFilterEnabled;
                if (includeStaleInput) includeStaleInput.disabled = !dateFilterEnabled;
                if (includeOngoingInput) includeOngoingInput.disabled = !dateFilterEnabled;
                if (dateOptionsEl) dateOptionsEl.classList.toggle('is-disabled', !dateFilterEnabled);
                applyFilters();
            });
        }

        if (includeStaleInput) {
            includeStaleInput.addEventListener('change', () => {
                includeStaleEntries = includeStaleInput.checked;
                applyFilters();
            });
        }

        if (includeOngoingInput) {
            includeOngoingInput.addEventListener('change', () => {
                includeOngoingEntries = includeOngoingInput.checked;
                applyFilters();
            });
        }

        // --- UPCOMING FILTERS (Fixed Duplicate ID logic) ---
        function toggleUpcoming() {
            activeUpcomingFilter = !activeUpcomingFilter;
            if (upcomingFilterChip) upcomingFilterChip.classList.toggle('active', activeUpcomingFilter);
            if (upcomingFilterBtn) upcomingFilterBtn.setAttribute('aria-pressed', String(activeUpcomingFilter));
            applyFilters();
        }

        if (upcomingFilterChip) upcomingFilterChip.addEventListener('click', toggleUpcoming);
        if (upcomingFilterBtn) upcomingFilterBtn.addEventListener('click', toggleUpcoming);

        document.getElementById('add-report-btn')?.addEventListener('click', openAddModal);
        if (addCancelBtn) addCancelBtn.addEventListener('click', closeAddModal);
        if (addModal) {
            addModal.addEventListener('click', (e) => {
                if (e.target === addModal) closeAddModal();
            });
        }
        if (addForm) {
            addForm.addEventListener('submit', handleAddSubmit);
        }

if (searchToggleBtn) searchToggleBtn.addEventListener('click', toggleSearch);
if (filterToggleBtn) filterToggleBtn.addEventListener('click', toggleFilters);

        document.getElementById('add-location-btn')?.addEventListener('click', () => {
            const container = document.getElementById('locations-container');
            if (!container) return;
            const newRow = document.createElement('div');
            newRow.className = 'location-row';
            newRow.style.display = 'flex';
            newRow.style.gap = '8px';
            newRow.style.marginBottom = '6px';
            newRow.innerHTML = `
            <input type="text" class="location-name" placeholder="Location name" style="flex: 1;">
            <input type="text" class="location-city" placeholder="City" style="flex: 1;">
            <input type="text" class="location-state" placeholder="State (e.g. VIC)" style="flex: 0 0 80px;">
            <input type="number" step="any" class="location-lat" placeholder="Lat" style="flex: 0 0 80px;">
            <input type="number" step="any" class="location-lng" placeholder="Lng" style="flex: 0 0 80px;">
            <button type="button" class="btn remove-location" style="padding: 4px 8px;">✕</button>
            `;
            container.appendChild(newRow);
        });

        document.getElementById('add-source-btn')?.addEventListener('click', () => {
            const container = document.getElementById('sources-container');
            if (!container) return;
            const newRow = document.createElement('div');
            newRow.className = 'source-row';
            newRow.style.display = 'flex';
            newRow.style.gap = '8px';
            newRow.style.marginBottom = '6px';
            newRow.innerHTML = `
            <input type="text" class="source-name" placeholder="Source name" style="flex: 1;">
            <input type="url" class="source-url" placeholder="https://…" style="flex: 2;">
            <button type="button" class="btn remove-source" style="padding: 4px 8px;">✕</button>
            `;
            container.appendChild(newRow);
        });

        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('remove-location')) {
                const rows = document.querySelectorAll('#locations-container .location-row');
                if (rows.length > 1) e.target.closest('.location-row').remove();
            }
            if (e.target.classList.contains('remove-source')) {
                e.target.closest('.source-row').remove();
            }
        });

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;

    // Priority order: dropdowns → modals
    if (searchDropdown && searchDropdown.classList.contains('open')) {
        closeSearch();
        if (searchToggleBtn) searchToggleBtn.focus();
        return;
    }
    if (filterDropdown && filterDropdown.classList.contains('open')) {
        closeFilters();
        if (filterToggleBtn) filterToggleBtn.focus();
        return;
    }
    if (addModal && addModal.classList.contains('visible')) {
        closeAddModal();
        return;
    }
    if (detailModal && detailModal.classList.contains('visible')) {
        closeDetailModal();
        return;
    }
    clearSelection();
});
    }

    // ─── Utility Functions ───
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        if (isNaN(date)) return dateStr;
        return date.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    // ─── Bootstrap ───
    document.addEventListener('DOMContentLoaded', init);
})();