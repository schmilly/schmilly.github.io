// ============================================
// Struggle Calendar — Month View (v3)
// Continuous, segmented bars; per-segment titles;
// update ticks; no cross-out on resolved.
// ============================================

(function () {
    'use strict';

    // ─── Config ───
    const MS_PER_DAY = 86400000;
    const STALE_DAYS = 30;
    const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    // Must match CSS .day-headers { gap: 4px }
    const CAL_GAP_PX = 4;
    const CAL_NUM_COLS = 7;
    const BAR_HEIGHT = 22;
    const BAR_GAP = 4;

    // ─── Type info (mirror of app_alt.js) ───
    const TYPE_INFO = {
        strike:       { emoji: '⚒',  color: 'var(--type-strike-color)',       label: 'Strike',                       showInFilter: true },
        stoppage:     { emoji: '✖',  color: 'var(--type-stoppage-color)',     label: 'Intermittent Strike/Stoppage', showInFilter: true },
        action:       { emoji: '⚒',  color: 'var(--type-action-color)',       label: 'Action',                       showInFilter: true },
        lockout:      { emoji: '⛔︎', color: 'var(--type-lockout-color)',      label: 'Lockout',                      showInFilter: true },
        protest:      { emoji: '⚑',  color: 'var(--type-protest-color)',      label: 'Protest',                      showInFilter: true },
        planned:      { emoji: '⛶',  color: 'var(--type-planned-color)',      label: 'Planned',                      showInFilter: true },
        update:       { emoji: '⚠',  color: 'var(--type-update-color)',       label: 'Update',                       showInFilter: true },
        resolved:     { emoji: '✔',  color: 'var(--type-resolved-color)',     label: 'Resolved',                     showInFilter: true },
        ballot:       { emoji: '☐',  color: 'var(--type-ballot-color)',       label: 'Ballot',                       showInFilter: true },
        scab:         { emoji: '⚠',  color: 'var(--type-scab-color)',         label: 'Scab Alert',                   showInFilter: true },
        ballotpass:   { emoji: '☑',  color: 'var(--type-ballotpass-color)',   label: 'Ballot Success',               showInFilter: true },
        ballotfail:   { emoji: '☒',  color: 'var(--type-ballotfail-color)',   label: 'Ballot Failed',                showInFilter: true },
    };

    function getTypeInfo(type) {
        return TYPE_INFO[type]
            || { emoji: '?', color: 'var(--type-default-color)', label: 'Other', showInFilter: false };
    }

    // ─── State ───
    let allStruggles = [];
    let filteredStruggles = [];
    let currentYear, currentMonth;
    let tagsExpanded = false;
    let unionsExpanded = false;
    let industriesExpanded = false;

    let filterState = {
        type: 'all', state: 'all', industry: null, union: null, tag: null,
        search: '', dateEnabled: false, dateFrom: '', dateTo: '',
        includeOngoing: true, includeStale: false, upcoming: false,
    };

    let els = {};
    function cacheEls() {
        els = {
            calendar: document.getElementById('calendar'),
            calendarScroll: document.getElementById('calendar-scroll'),
            currentMonth: document.getElementById('current-month'),
            filterPanel: document.getElementById('filter-panel'),
            filterToggle: document.getElementById('filter-toggle'),
            filterBadge: document.getElementById('filter-badge'),
            searchInput: document.getElementById('search-input'),
            typeFilters: document.getElementById('type-filters'),
            stateFilters: document.getElementById('state-filters'),
            industryFilters: document.getElementById('industry-filters'),
            unionFilters: document.getElementById('union-filters'),
            tagFilters: document.getElementById('tag-filters'),
            industryToggle: document.getElementById('industry-toggle'),
            unionToggle: document.getElementById('union-toggle'),
            tagToggle: document.getElementById('tag-toggle'),
            dateEnabled: document.getElementById('date-enabled'),
            dateFrom: document.getElementById('date-from'),
            dateTo: document.getElementById('date-to'),
            includeOngoing: document.getElementById('include-ongoing'),
            includeStale: document.getElementById('include-stale'),
            upcomingOnly: document.getElementById('upcoming-only'),
            prevMonth: document.getElementById('prev-month'),
            nextMonth: document.getElementById('next-month'),
            todayBtn: document.getElementById('today-btn'),
            clearFilters: document.getElementById('clear-filters'),
        };
    }

    // ─── Date helpers ───
    function toDateInputValue(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    function parseLocalDate(str) {
        if (!str) return null;
        const d = new Date(str + 'T00:00:00');
        return isNaN(d) ? null : d;
    }
    function dayDiff(d1, d2) {
        return Math.round((d1.getTime() - d2.getTime()) / MS_PER_DAY);
    }
    function getMonday(date) {
        const d = new Date(date);
        d.setHours(0, 0, 0, 0);
        const day = d.getDay();
        const diff = (day === 0) ? -6 : (1 - day);
        d.setDate(d.getDate() + diff);
        return d;
    }
    function isSameDay(a, b) {
        return a.getFullYear() === b.getFullYear()
            && a.getMonth() === b.getMonth()
            && a.getDate() === b.getDate();
    }
    function formatDate(str) {
        if (!str) return '';
        const d = new Date(str);
        if (isNaN(d)) return str;
        return d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    // ─── Column-position helpers ───
    function calcColPos(col) {
        const totalGap = (CAL_NUM_COLS - 1) * CAL_GAP_PX;
        return `calc(${col} * ((100% - ${totalGap}px) / ${CAL_NUM_COLS} + ${CAL_GAP_PX}px))`;
    }
    function calcColSpan(startCol, endCol) {
        const totalGap = (CAL_NUM_COLS - 1) * CAL_GAP_PX;
        const span = endCol - startCol + 1;
        return `calc(${span} * ((100% - ${totalGap}px) / ${CAL_NUM_COLS} + ${CAL_GAP_PX}px) - ${CAL_GAP_PX}px)`;
    }

    // ─── HTML helpers ───
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    const UNKNOWN_STATE = 'UNKNOWN';

    function splitUnions(str) {
        // Base union names, so "AMWU Vic" and "AMWU Victoria" both count as AMWU
        if (window.StruggleNormalize) return window.StruggleNormalize.baseUnions(str);
        if (!str) return [];
        return str.split('/').map(s => s.trim()).filter(Boolean);
    }

    // ─── Build struggles ───
    function buildStruggles(entries) {
        const actionMap = new Map();
        entries.forEach(entry => {
            const actionId = entry.actionId || String(entry.id);
            if (!actionMap.has(actionId)) actionMap.set(actionId, []);
            actionMap.get(actionId).push(entry);
        });

        const struggles = [];
        actionMap.forEach((actionEntries, actionId) => {
            actionEntries.sort((a, b) => {
                const da = new Date(a.startDate);
                const db = new Date(b.startDate);
                if (da - db !== 0) return da - db;
                return (a.id || 0) - (b.id || 0);
            });

            const latestEntry = actionEntries[actionEntries.length - 1];
            const firstStartDate = actionEntries[0].startDate;

            let endDateStr = latestEntry.endDate;
            const isOngoing = !endDateStr;
            if (isOngoing) endDateStr = toDateInputValue(new Date());

            let start = parseLocalDate(firstStartDate);
            let end = parseLocalDate(endDateStr);
            if (!start) return;
            if (!end || end < start) end = start;

            const stateSet = new Set();
            actionEntries.forEach(e => {
                if (e.state) stateSet.add(e.state.toUpperCase());
                if (e.locations) e.locations.forEach(loc => {
                    if (loc && loc.state) stateSet.add(loc.state.toUpperCase());
                });
            });
            // No state anywhere: file under "Unknown" so the state filter can still find it
            if (stateSet.size === 0) stateSet.add(UNKNOWN_STATE);
            const tagSet = new Set();
            actionEntries.forEach(e => {
                if (Array.isArray(e.tags)) e.tags.forEach(t => tagSet.add(t));
            });
            const unionSet = new Set();
            actionEntries.forEach(e => splitUnions(e.union).forEach(u => unionSet.add(u)));
            const industrySet = new Set();
            actionEntries.forEach(e => { if (e.industry) industrySet.add(e.industry); });

            struggles.push({
                actionId,
                title: latestEntry.title,
                type: latestEntry.type,
                union: latestEntry.union,
                industry: latestEntry.industry,
                tags: [...tagSet],
                unions: [...unionSet],
                industries: [...industrySet],
                states: [...stateSet],
                start, end, isOngoing,
                isResolved: latestEntry.type === 'resolved',
                latestEntry, entries: actionEntries, firstStartDate,
            });
        });
        return struggles;
    }

    function isStale(s) {
        if (!s.isOngoing) return false;
        const ts = new Date(s.latestEntry.startDate + 'T00:00:00').getTime();
        if (isNaN(ts)) return false;
        return (Date.now() - ts) / MS_PER_DAY >= STALE_DAYS;
    }

    // ─── Filter logic ───
    function applyFilters() {
        let result = [...allStruggles];

        if (filterState.type !== 'all') result = result.filter(s => s.type === filterState.type);
        if (filterState.state !== 'all') {
            const target = filterState.state.toUpperCase();
            result = result.filter(s => s.states.includes(target));
        }
        if (filterState.industry) result = result.filter(s => s.industries.includes(filterState.industry));
        if (filterState.union) result = result.filter(s => s.unions.includes(filterState.union));
        if (filterState.tag) result = result.filter(s => s.tags.includes(filterState.tag));

        if (filterState.search.trim()) {
            const q = filterState.search.toLowerCase().trim();
            result = result.filter(s => {
                if (s.title.toLowerCase().includes(q)) return true;
                if (s.union && s.union.toLowerCase().includes(q)) return true;
                if (s.industry && s.industry.toLowerCase().includes(q)) return true;
                return s.entries.some(e =>
                    (e.description && e.description.toLowerCase().includes(q)) ||
                    (e.locations && e.locations.some(loc =>
                        (loc.city && loc.city.toLowerCase().includes(q)) ||
                        (loc.name && loc.name.toLowerCase().includes(q))
                    ))
                );
            });
        }
        if (filterState.dateEnabled) {
            const fromTs = filterState.dateFrom ? parseLocalDate(filterState.dateFrom).getTime() : -Infinity;
            const toTs = filterState.dateTo ? parseLocalDate(filterState.dateTo).getTime() : Infinity;
            result = result.filter(s => s.end.getTime() >= fromTs && s.start.getTime() <= toTs);
        }
        if (!filterState.includeOngoing) result = result.filter(s => !s.isOngoing);
        if (!filterState.includeStale) result = result.filter(s => !isStale(s));
        if (filterState.upcoming) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            result = result.filter(s => s.start > today);
        }

        filteredStruggles = result;
        updateFilterBadge();
        renderCalendar();
    }

    function updateFilterBadge() {
        if (!els.filterBadge) return;
        let count = 0;
        if (filterState.type !== 'all') count++;
        if (filterState.state !== 'all') count++;
        if (filterState.industry) count++;
        if (filterState.union) count++;
        if (filterState.tag) count++;
        if (filterState.search.trim()) count++;
        if (filterState.dateEnabled && (filterState.dateFrom || filterState.dateTo)) count++;
        if (!filterState.includeOngoing) count++;
        if (filterState.includeStale) count++;
        if (filterState.upcoming) count++;
        els.filterBadge.textContent = String(count);
        els.filterBadge.hidden = count === 0;
    }

    // ─── Week bar data (segments with per-entry titles) ───
    function getWeekBarData(struggle, weekStart, weekEnd) {
        if (struggle.end < weekStart || struggle.start > weekEnd) return null;

        const fullStartDay = Math.max(0, dayDiff(struggle.start, weekStart));
        const fullEndDay = Math.min(6, dayDiff(struggle.end, weekStart));
        if (fullStartDay > fullEndDay) return null;

        const entries = struggle.entries;
        const segments = [];

        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const entryStart = parseLocalDate(entry.startDate);
            if (!entryStart) continue;

            let segEnd;
            if (i < entries.length - 1) {
                const nextStart = parseLocalDate(entries[i + 1].startDate);
                if (!nextStart) continue;
                segEnd = new Date(nextStart);
                segEnd.setDate(segEnd.getDate() - 1);
            } else {
                segEnd = struggle.end;
            }

            const segStartClamped = entryStart < struggle.start ? struggle.start : entryStart;
            const segEndClamped = segEnd > struggle.end ? struggle.end : segEnd;
            if (segStartClamped > segEndClamped) continue;

            // Does this segment overlap the current week?
            if (segEndClamped < weekStart || segStartClamped > weekEnd) continue;

            const segStartDay = Math.max(0, dayDiff(segStartClamped, weekStart));
            const segEndDay = Math.min(6, dayDiff(segEndClamped, weekStart));
            if (segStartDay > segEndDay) continue;

            const updateInThisWeek = i > 0 && entryStart >= weekStart && entryStart <= weekEnd;
            const info = getTypeInfo(entry.type);

            segments.push({
                startDay: segStartDay,
                endDay: segEndDay,
                type: entry.type,
                color: info.color,
                emoji: info.emoji,
                label: info.label,
                title: entry.title,          // ← per-update title
                hasUpdate: updateInThisWeek,
            });
        }

        if (segments.length === 0) return null;

        return {
            segments,
            fullStartDay,
            fullEndDay,
            continuesBefore: struggle.start < weekStart,
            continuesAfter: struggle.end > weekEnd,
        };
    }

    // ─── Rendering ───
    function renderCalendar() {
        const calendarEl = els.calendar;
        if (!calendarEl) return;
        calendarEl.innerHTML = '';

        const monthDate = new Date(currentYear, currentMonth, 1);
        els.currentMonth.textContent = monthDate.toLocaleDateString('en-AU', {
            month: 'long', year: 'numeric',
        });

        if (filteredStruggles.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'calendar-empty';
            empty.textContent = 'No struggles match the current filters.';
            calendarEl.appendChild(empty);
            return;
        }

        const monthStart = new Date(currentYear, currentMonth, 1);
        const monthEnd = new Date(currentYear, currentMonth + 1, 0);
        const firstMonday = getMonday(monthStart);
        const weeks = [];
        const cursor = new Date(firstMonday);
        while (cursor <= monthEnd) {
            weeks.push(new Date(cursor));
            cursor.setDate(cursor.getDate() + 7);
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        weeks.forEach(weekStart => {
            calendarEl.appendChild(renderWeek(weekStart, today));
        });
    }

    function renderWeek(weekStart, today) {
        const week = document.createElement('div');
        week.className = 'week';

        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        // Day headers
        const headersDiv = document.createElement('div');
        headersDiv.className = 'day-headers';
        for (let i = 0; i < 7; i++) {
            const day = new Date(weekStart);
            day.setDate(day.getDate() + i);
            const inMonth = day.getMonth() === currentMonth && day.getFullYear() === currentYear;
            const isToday = isSameDay(day, today);

            const header = document.createElement('div');
            let cls = 'day-label';
            if (!inMonth) cls += ' outside-month';
            if (isToday) cls += ' today';
            header.className = cls;
            header.innerHTML =
                `<span class="day-name">${DAY_NAMES[i]}</span>` +
                `<span class="day-num">${day.getDate()}</span>`;
            headersDiv.appendChild(header);
        }
        week.appendChild(headersDiv);

        // Bars
        const barDataList = [];
        filteredStruggles.forEach(s => {
            const data = getWeekBarData(s, weekStart, weekEnd);
            if (data) barDataList.push({ struggle: s, ...data });
        });
        if (barDataList.length === 0) return week;

        // Row assignment based on full weekly span (so segments stay aligned)
        barDataList.sort((a, b) => {
            const diff = a.fullStartDay - b.fullStartDay;
            if (diff !== 0) return diff;
            return (b.fullEndDay - b.fullStartDay) - (a.fullEndDay - a.fullStartDay);
        });
        const occupied = [];
        barDataList.forEach(bar => {
            let row = 0;
            while (true) {
                if (!occupied[row]) occupied[row] = [];
                const conflict = occupied[row].some(([s, e]) =>
                    !(bar.fullEndDay < s || bar.fullStartDay > e)
                );
                if (!conflict) {
                    occupied[row].push([bar.fullStartDay, bar.fullEndDay]);
                    break;
                }
                row++;
            }
            bar.row = row;
        });

        const numRows = occupied.length;
        const barsContainer = document.createElement('div');
        barsContainer.className = 'bars-container';
        barsContainer.style.height =
            `${numRows * BAR_HEIGHT + (numRows - 1) * BAR_GAP}px`;

        barDataList.forEach(barData => {
            const s = barData.struggle;
            const top = barData.row * (BAR_HEIGHT + BAR_GAP);
            const segCount = barData.segments.length;

            barData.segments.forEach((seg, segIndex) => {
                const isFirst = segIndex === 0;
                const isLast = segIndex === segCount - 1;

                const el = document.createElement('div');
                let cls = 'struggle-bar-segment';
                if (isFirst) cls += ' is-first';
                if (isLast) cls += ' is-last';
                if (isFirst && barData.continuesBefore) cls += ' continues-before';
                if (isLast && barData.continuesAfter) cls += ' continues-after';
                if (isLast && s.isOngoing && !barData.continuesAfter) cls += ' is-ongoing';
                if (seg.hasUpdate) cls += ' has-update';
                el.className = cls;

                el.style.left = calcColPos(seg.startDay);

                // Extend all non-last segments by the inter-column gap so
                // adjacent segments touch — creating a single continuous bar.
                const baseWidth = calcColSpan(seg.startDay, seg.endDay);
                el.style.width = isLast
                    ? baseWidth
                    : `calc(${baseWidth} + ${CAL_GAP_PX}px)`;

                el.style.top = `${top}px`;
                el.style.setProperty('--bar-color', seg.color);

                // ── Per-segment title (matches the entry governing this segment)
                const displayTitle = seg.title || s.title;
                el.innerHTML =
                    `<span class="bar-emoji" aria-hidden="true">${seg.emoji}</span>` +
                    `<span class="bar-title">${escapeHtml(displayTitle)}</span>`;

                const dateRange = s.isOngoing
                    ? `${formatDate(s.firstStartDate)} — Ongoing`
                    : `${formatDate(s.firstStartDate)} — ${formatDate(s.latestEntry.endDate || s.firstStartDate)}`;
                el.title =
                    `${displayTitle}\n${dateRange}\n${seg.label}` +
                    (seg.hasUpdate ? ' — UPDATE' : '');

                el.addEventListener('click', () => {
                    window.location.href = `./index.html#${encodeURIComponent(s.actionId)}`;
                });

                barsContainer.appendChild(el);
            });
        });

        week.appendChild(barsContainer);
        return week;
    }

    // ─── Filter chips ───
    function renderChipList(container, values, activeValue, onSelect, allLabel, collapsedLimit, expanded, toggleBtn) {
        if (!container) return;
        container.innerHTML = '';

        const allChip = document.createElement('div');
        allChip.className = 'filter-chip' + (activeValue === null ? ' active' : '');
        allChip.textContent = allLabel;
        allChip.addEventListener('click', () => onSelect(null));
        container.appendChild(allChip);

        values.forEach(v => {
            const chip = document.createElement('div');
            chip.className = 'filter-chip' + (activeValue === v ? ' active' : '');
            chip.textContent = v === UNKNOWN_STATE ? 'Unknown' : v;
            chip.addEventListener('click', () => onSelect(v));
            container.appendChild(chip);
        });

        const chips = [...container.querySelectorAll('.filter-chip')];
        chips.forEach((chip, i) => {
            const isActive = chip.classList.contains('active');
            chip.hidden = !expanded && !isActive && i >= collapsedLimit;
        });

        if (toggleBtn) {
            const hiddenCount = chips.filter(c => c.hidden).length;
            toggleBtn.hidden = hiddenCount === 0;
            toggleBtn.textContent = expanded ? 'Show fewer' : `Show all (${hiddenCount})`;
            toggleBtn.setAttribute('aria-expanded', String(expanded));
        }
    }

    function renderTypeFilters() {
        if (!els.typeFilters) return;
        els.typeFilters.innerHTML = '';

        const allChip = document.createElement('div');
        allChip.className = 'filter-chip' + (filterState.type === 'all' ? ' active' : '');
        allChip.textContent = 'All';
        allChip.addEventListener('click', () => {
            filterState.type = 'all';
            renderTypeFilters();
            applyFilters();
        });
        els.typeFilters.appendChild(allChip);

        Object.entries(TYPE_INFO).forEach(([key, info]) => {
            if (info.showInFilter === false) return;
            const chip = document.createElement('div');
            chip.className = 'filter-chip' + (filterState.type === key ? ' active' : '');
            chip.innerHTML = `<span style="color:${info.color}">${info.emoji}</span> ${escapeHtml(info.label)}`;
            chip.addEventListener('click', () => {
                filterState.type = key;
                renderTypeFilters();
                applyFilters();
            });
            els.typeFilters.appendChild(chip);
        });
    }

    function collectStates() {
        const set = new Set();
        allStruggles.forEach(s => s.states.forEach(st => set.add(st)));
        const preferred = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'];
        return [
            ...preferred.filter(s => set.has(s)),
            ...[...set].filter(s => !preferred.includes(s) && s !== UNKNOWN_STATE).sort(),
            ...(set.has(UNKNOWN_STATE) ? [UNKNOWN_STATE] : []),
        ];
    }
    function renderStateFilters() {
        renderChipList(els.stateFilters, collectStates(),
            filterState.state === 'all' ? null : filterState.state,
            v => {
                filterState.state = v === null ? 'all' : v;
                renderStateFilters(); applyFilters();
            }, 'All');
    }

    function collectIndustries() {
        const set = new Set();
        allStruggles.forEach(s => s.industries.forEach(i => set.add(i)));
        return [...set].sort();
    }
    function renderIndustryFilters() {
        renderChipList(els.industryFilters, collectIndustries(), filterState.industry,
            v => { filterState.industry = v; renderIndustryFilters(); applyFilters(); },
            'All Industries', 7, industriesExpanded, els.industryToggle);
    }

    function collectUnions() {
        const set = new Set();
        allStruggles.forEach(s => s.unions.forEach(u => set.add(u)));
        return [...set].sort();
    }
    function renderUnionFilters() {
        renderChipList(els.unionFilters, collectUnions(), filterState.union,
            v => { filterState.union = v; renderUnionFilters(); applyFilters(); },
            'All Unions', 7, unionsExpanded, els.unionToggle);
    }

    function collectTags() {
        const set = new Set();
        allStruggles.forEach(s => s.tags.forEach(t => set.add(t)));
        return [...set].sort();
    }
    function renderTagFilters() {
        renderChipList(els.tagFilters, collectTags(), filterState.tag,
            v => { filterState.tag = v; renderTagFilters(); applyFilters(); },
            'All Tags', 7, tagsExpanded, els.tagToggle);
    }

    // ─── Events ───
    function bindEvents() {
        els.prevMonth.addEventListener('click', () => {
            currentMonth--;
            if (currentMonth < 0) { currentMonth = 11; currentYear--; }
            renderCalendar();
        });
        els.nextMonth.addEventListener('click', () => {
            currentMonth++;
            if (currentMonth > 11) { currentMonth = 0; currentYear++; }
            renderCalendar();
        });
        els.todayBtn.addEventListener('click', () => {
            const now = new Date();
            currentYear = now.getFullYear();
            currentMonth = now.getMonth();
            renderCalendar();
        });

        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            if (e.key === 'ArrowLeft') els.prevMonth.click();
            if (e.key === 'ArrowRight') els.nextMonth.click();
        });

        els.filterToggle.addEventListener('click', () => {
            const isOpen = !els.filterPanel.hidden;
            els.filterPanel.hidden = isOpen;
            els.filterToggle.setAttribute('aria-expanded', String(!isOpen));
        });

        let searchTimeout;
        els.searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                filterState.search = els.searchInput.value;
                applyFilters();
            }, 200);
        });

        els.dateEnabled.addEventListener('change', () => {
            filterState.dateEnabled = els.dateEnabled.checked;
            els.dateFrom.disabled = !filterState.dateEnabled;
            els.dateTo.disabled = !filterState.dateEnabled;
            applyFilters();
        });
        els.dateFrom.addEventListener('change', () => {
            filterState.dateFrom = els.dateFrom.value;
            applyFilters();
        });
        els.dateTo.addEventListener('change', () => {
            filterState.dateTo = els.dateTo.value;
            applyFilters();
        });
        els.includeOngoing.addEventListener('change', () => {
            filterState.includeOngoing = els.includeOngoing.checked;
            applyFilters();
        });
        els.includeStale.addEventListener('change', () => {
            filterState.includeStale = els.includeStale.checked;
            applyFilters();
        });
        els.upcomingOnly.addEventListener('change', () => {
            filterState.upcoming = els.upcomingOnly.checked;
            applyFilters();
        });

        els.industryToggle.addEventListener('click', () => {
            industriesExpanded = !industriesExpanded;
            renderIndustryFilters();
        });
        els.unionToggle.addEventListener('click', () => {
            unionsExpanded = !unionsExpanded;
            renderUnionFilters();
        });
        els.tagToggle.addEventListener('click', () => {
            tagsExpanded = !tagsExpanded;
            renderTagFilters();
        });

        els.clearFilters.addEventListener('click', () => {
            filterState = {
                type: 'all', state: 'all', industry: null, union: null, tag: null,
                search: '', dateEnabled: false, dateFrom: '', dateTo: '',
                includeOngoing: true, includeStale: false, upcoming: false,
            };
            els.searchInput.value = '';
            els.dateEnabled.checked = false;
            els.dateFrom.value = '';
            els.dateTo.value = '';
            els.dateFrom.disabled = true;
            els.dateTo.disabled = true;
            els.includeOngoing.checked = true;
            els.includeStale.checked = false;
            els.upcomingOnly.checked = false;
            renderAllFilters();
            applyFilters();
        });
    }

    function renderAllFilters() {
        renderTypeFilters();
        renderStateFilters();
        renderIndustryFilters();
        renderUnionFilters();
        renderTagFilters();
    }

    function init() {
        cacheEls();
        if (!window.STRIKE_DATA || !Array.isArray(window.STRIKE_DATA)) {
            console.warn('No STRIKE_DATA found.');
            if (els.calendar) els.calendar.innerHTML =
                '<div class="calendar-empty">No data available.</div>';
            return;
        }
        allStruggles = buildStruggles(window.STRIKE_DATA);

        const now = new Date();
        currentYear = now.getFullYear();
        currentMonth = now.getMonth();

        els.dateFrom.disabled = true;
        els.dateTo.disabled = true;
        els.dateEnabled.checked = false;
        els.includeOngoing.checked = true;
        els.includeStale.checked = false;
        els.upcomingOnly.checked = false;

        renderAllFilters();
        applyFilters();
        bindEvents();
    }

    document.addEventListener('DOMContentLoaded', init);
})();