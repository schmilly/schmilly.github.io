// ============================================
// Stats page: breakdowns of STRIKE_DATA by union, state, industry, type,
// number of workers and month. Runs after locations.js, data.js and
// normalize.js (which cleans up states and gives baseUnions()).
//
// Counting:
// - "Disputes" mode groups entries by actionId, so a dispute with five
//   updates counts once. "Entries" mode counts every entry on the map.
// - A dispute involving several unions, states or industries counts once
//   in each, so those bars can add up to more than the total.
// - Workers for a dispute are the largest figure reported on any of its
//   entries (updates usually repeat the same workforce). In entries mode
//   each entry's figure is summed, which double-counts repeated updates.
// ============================================
(function () {
    'use strict';

    const DATA = Array.isArray(window.STRIKE_DATA) ? window.STRIKE_DATA : [];
    const N = window.StruggleNormalize || {};
    const baseUnions = N.baseUnions || (u => (u ? [String(u)] : []));

    const TYPE_LABELS = {
        strike: 'Strike', stoppage: 'Stoppage', action: 'Industrial action', lockout: 'Lockout',
        protest: 'Protest / rally', planned: 'Planned', ballot: 'Ballot', ballotpass: 'Ballot passed',
        ballotfail: 'Ballot failed', resolved: 'Resolved', update: 'Update', scab: 'Scabs / strikebreakers',
        other: 'Other'
    };
    const STATE_ORDER = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'];
    const SIZE_BANDS = [
        { label: 'Under 50', max: 49 },
        { label: '50 – 199', max: 199 },
        { label: '200 – 999', max: 999 },
        { label: '1,000 – 4,999', max: 4999 },
        { label: '5,000 or more', max: Infinity }
    ];
    const LIST_LIMIT = 12;

    const fmt = n => Number(n).toLocaleString('en-AU');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

    // ─── Per-entry clean-up ───
    function entryUnions(e) {
        const raw = e.union != null ? e.union : e.Union;
        if (raw == null || String(raw).trim() === '' || String(raw).trim().toLowerCase() === 'null') return [];
        return baseUnions(String(raw));
    }
    // Same rule as the map's state filter: the entry's own state plus its pins' states
    function entryStates(e) {
        const locs = Array.isArray(e.locations) ? e.locations : [];
        return [...new Set([e.state, ...locs.map(l => l && l.state)].filter(Boolean).map(x => String(x).toUpperCase()))];
    }
    function entryIndustry(e) {
        const v = String(e.industry || '').trim();
        return !v || /^n\/?a$/i.test(v) ? '' : v;
    }
    function entryWorkers(e) {
        const n = typeof e.workers === 'number' ? e.workers : parseInt(String(e.workers || '').replace(/[^\d]/g, ''), 10);
        return Number.isFinite(n) && n > 0 ? n : null;
    }
    const entries = DATA.map((e, i) => ({
        raw: e,
        key: e.actionId ? 'a:' + e.actionId : 'e:' + (e.id != null ? e.id : i),
        title: String(e.title || '').trim() || 'Untitled',
        type: String(e.type || 'other').toLowerCase(),
        start: e.startDate || '',
        end: e.endDate || '',
        unions: entryUnions(e),
        states: entryStates(e),
        industry: entryIndustry(e),
        workers: entryWorkers(e)
    }));

    // ─── State ───
    const state = { mode: 'disputes', range: 'all', from: '', to: '' };
    // Filters, with the same names and rules as the map's (app_alt.js applyFilters)
    const F = { q: '', type: null, state: null, union: null, industry: null, tag: null };
    const F_KEYS = ['q', 'type', 'state', 'union', 'industry', 'tag'];
    const F_NAMES = { q: 'Search', type: 'Type', state: 'State', union: 'Union', industry: 'Industry', tag: 'Tag' };

    function textMatches(en, q) {
        const e = en.raw;
        const has = v => v && String(v).toLowerCase().includes(q);
        return has(e.title) || has(e.union) || has(e.industry) || has(e.description) ||
            (Array.isArray(e.locations) && e.locations.some(l => l && (has(l.city) || has(l.name))));
    }
    const hasTagRaw = (en, tag) => Array.isArray(en.raw.tags) && en.raw.tags.includes(tag);
    const stateMatches = (states, s) => (s === 'UNKNOWN' ? states.length === 0 : states.includes(s));
    // One entry (entries mode)
    function entryPasses(en) {
        if (F.q && !textMatches(en, F.q.toLowerCase())) return false;
        if (F.type && en.type !== F.type) return false;
        if (F.state && !stateMatches(en.states, F.state)) return false;
        if (F.union && !en.unions.includes(F.union)) return false;
        if (F.industry && en.industry !== F.industry) return false;
        if (F.tag && !hasTagRaw(en, F.tag)) return false;
        return true;
    }
    // A dispute: search, type and state on its latest entry; union, industry and tag on any entry
    function disputePasses(d) {
        if (F.q && !textMatches(d.latest, F.q.toLowerCase())) return false;
        if (F.type && d.type !== F.type) return false;
        if (F.state && !stateMatches(d.states, F.state)) return false;
        if (F.union && !d.unions.includes(F.union)) return false;
        if (F.industry && !d.entries.some(x => x.industry === F.industry)) return false;
        if (F.tag && !d.entries.some(x => hasTagRaw(x, F.tag))) return false;
        return true;
    }

    function rangeBounds() {
        const today = new Date();
        const iso = d => d.toISOString().slice(0, 10);
        if (state.range === '90') { const f = new Date(today); f.setDate(f.getDate() - 90); return [iso(f), '9999-12-31']; }
        if (state.range === 'year') return [today.getFullYear() + '-01-01', today.getFullYear() + '-12-31'];
        if (state.range === 'custom') return [state.from || '0000-01-01', state.to || '9999-12-31'];
        return ['0000-01-01', '9999-12-31'];
    }
    function inRange(en, from, to) {
        if (!en.start) return state.range === 'all';
        const end = en.end && en.end >= en.start ? en.end : en.start;
        return en.start <= to && end >= from;
    }

    // ─── Links to the map ───
    // index.html reads these URL filters (see app_alt.js, "Filters in the URL").
    // The stats period becomes the map's date window.
    const MAP_TYPES = new Set(['strike', 'stoppage', 'action', 'lockout', 'protest', 'planned', 'update',
        'resolved', 'ballot', 'scab', 'ballotpass', 'ballotfail']);
    function periodParams() {
        const iso = d => d.toISOString().slice(0, 10);
        if (state.range === '90') { const f = new Date(); f.setDate(f.getDate() - 90); return { from: iso(f) }; }
        if (state.range === 'year') { const y = new Date().getFullYear(); return { from: y + '-01-01', to: y + '-12-31' }; }
        if (state.range === 'custom') {
            const o = { from: state.from || '' };
            if (state.to) o.to = state.to;
            return o;
        }
        return { dates: 'all' };
    }
    function mapUrl(filters, period) {
        const params = new URLSearchParams();
        const merged = {};
        F_KEYS.forEach(k => { if (F[k]) merged[k] = F[k]; });
        Object.assign(merged, filters || {});
        Object.entries(merged).forEach(([k, v]) => { if (v != null && v !== '') params.set(k, v); });
        Object.entries(period || periodParams()).forEach(([k, v]) => params.set(k, v));
        return 'index.html?' + params.toString();
    }
    const NO_LINK = new Set(['Not recorded', 'Unknown / national']);
    // The map filters one union / industry / state / type at a time. When that kind
    // of filter is already on here, only its own bar can be shown the same on the map;
    // the others (e.g. unions working alongside the filtered union) aren't linked.
    const clash = (k, v) => F[k] && F[k] !== v;
    const unionLink = r => (NO_LINK.has(r.name) || clash('union', r.name) ? null : mapUrl({ union: r.name }));
    const industryLink = r => (NO_LINK.has(r.name) || clash('industry', r.name) ? null : mapUrl({ industry: r.name }));
    const stateLink = r => {
        const v = r.name === 'Unknown / national' ? 'UNKNOWN' : r.name;
        return clash('state', v) ? null : mapUrl({ state: v });
    };
    const typeLink = r => (!MAP_TYPES.has(r.name) || clash('type', r.name) ? null : mapUrl({ type: r.name }));
    const noLinkReason = { union: 'unions', industry: 'industries', state: 'states', type: 'types' };

    // Disputes, built once the same way the map groups them (app_alt.js
    // buildGroupedActions): entries sorted by start, then end, then id, and the
    // last one is the dispute's latest entry. The map filters a dispute by its
    // latest entry's type, state and dates, and by any entry's union or industry,
    // so the stats do the same and a click-through shows the same number.
    const disputes = (() => {
        const groups = new Map();
        entries.forEach(en => { if (!groups.has(en.key)) groups.set(en.key, []); groups.get(en.key).push(en); });
        const t = v => { const n = Date.parse((v || '') + 'T00:00:00'); return Number.isNaN(n) ? 0 : n; };
        return [...groups.values()].map(list => {
            const sorted = list.slice().sort((a, b) =>
                (t(a.start) - t(b.start)) || (t(a.end || a.start) - t(b.end || b.start)) || ((a.raw.id || 0) - (b.raw.id || 0)));
            const latest = sorted[sorted.length - 1];
            const ws = list.map(x => x.workers).filter(x => x != null);
            const uniq = arr => [...new Set(arr)];
            return {
                title: latest.title,
                type: latest.type,
                actionId: latest.raw.actionId || null,
                latest,
                start: sorted.map(x => x.start).filter(Boolean).sort()[0] || '',
                end: sorted.map(x => x.end || x.start).filter(Boolean).sort().pop() || '',
                unions: uniq(list.flatMap(x => x.unions)),
                states: latest.states,
                industries: uniq(list.map(x => x.industry).filter(Boolean)),
                workers: ws.length ? Math.max(...ws) : null,
                entries: sorted
            };
        });
    })();

    // Build the records being counted: one per dispute, or one per entry
    function buildRecords() {
        const [from, to] = rangeBounds();
        if (state.mode === 'disputes') {
            // The map's date window: drop a dispute if its latest entry ended before
            // the window or starts after it
            const records = disputes.filter(d => inRange(d.latest, from, to) && disputePasses(d));
            return { picked: records.flatMap(r => r.entries), records };
        }
        const picked = entries.filter(en => inRange(en, from, to) && entryPasses(en));
        return {
            picked,
            records: picked.map(en => ({
                title: en.title, type: en.type, start: en.start, end: en.end, actionId: en.raw.actionId || null,
                unions: en.unions, states: en.states, industries: en.industry ? [en.industry] : [],
                workers: en.workers, entries: [en]
            }))
        };
    }


    // Count records (and sum workers) per key; empty key lists go to `fallback`
    function tally(records, keysOf, fallback) {
        const m = new Map();
        records.forEach(r => {
            let keys = keysOf(r);
            if (!keys.length && fallback) keys = [fallback];
            keys.forEach(k => {
                if (!m.has(k)) m.set(k, { name: k, count: 0, workers: 0, withWorkers: 0 });
                const o = m.get(k);
                o.count++;
                if (r.workers != null) { o.workers += r.workers; o.withWorkers++; }
            });
        });
        return [...m.values()];
    }

    // ─── Tooltip ───
    const tip = document.getElementById('stats-tip');
    const tips = new Map();
    let tipSeq = 0;
    function tipAttr(html) { const id = 't' + (++tipSeq); tips.set(id, html); return ` data-tip="${id}" tabindex="0"`; }
    function showTip(el, x, y) {
        const html = tips.get(el.getAttribute('data-tip'));
        if (!html) return;
        tip.innerHTML = html;
        tip.hidden = false;
        const r = tip.getBoundingClientRect();
        let left = x + 14, top = y + 14;
        if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
        if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
        tip.style.left = Math.max(8, left) + 'px';
        tip.style.top = Math.max(8, top) + 'px';
    }
    function hideTip() { tip.hidden = true; }
    document.addEventListener('mousemove', ev => {
        const el = ev.target.closest && ev.target.closest('[data-tip]');
        if (el) showTip(el, ev.clientX, ev.clientY); else hideTip();
    });
    document.addEventListener('focusin', ev => {
        const el = ev.target.closest && ev.target.closest('[data-tip]');
        if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.bottom); } else hideTip();
    });
    document.addEventListener('scroll', hideTip, true);
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') hideTip(); });

    // ─── Renderers ───
    const unitWord = () => (state.mode === 'entries' ? 'entries' : 'disputes');
    const unitOne = () => (state.mode === 'entries' ? 'entry' : 'dispute');

    function barList(el, opts) {
        const { title, sub, rows, total, valueOf, valueLabel, colorOf, tipExtra, empty, linkOf, order } = opts;
        const sorted = rows.slice().sort(order
            ? (a, b) => order.indexOf(a.name) - order.indexOf(b.name)
            : (a, b) => valueOf(b) - valueOf(a) || a.name.localeCompare(b.name));
        const rowTip = (r, href) => {
            const v = valueOf(r);
            const why = !href && opts.dim && F[opts.dim] ? `<br><span class="tip-muted">The map can only filter by one of these ${noLinkReason[opts.dim]} at a time, so this one isn't linked while the ${F_NAMES[opts.dim].toLowerCase()} filter is on.</span>` : '';
            return `<strong>${esc(r.label || r.name)}</strong>${valueLabel(v)}${total ? ` <span class="tip-muted">(${pct(v, total)}% of ${fmt(total)})</span>` : ''}${tipExtra ? tipExtra(r) : ''}${href ? '<br><span class="tip-muted">Click to see these on the map</span>' : why}`;
        };
        if (pieCharts.has(el.id)) { pieChart(el, opts, sorted, rowTip); return; }
        const max = Math.max(1, ...sorted.map(valueOf));
        const expanded = el.dataset.expanded === '1';
        const shown = expanded ? sorted : sorted.slice(0, LIST_LIMIT);
        const items = shown.map(r => {
            const v = valueOf(r);
            const share = total ? `<span class="pct">${pct(v, total)}%</span>` : '';
            const style = colorOf ? ` style="background:${colorOf(r)}"` : '';
            const href = linkOf ? linkOf(r) : null;
            const tipHtml = rowTip(r, href);
            const open = href ? `<li><a class="bar-row is-link" href="${esc(href)}"${tipAttr(tipHtml).replace(' tabindex="0"', '')}>` : `<li class="bar-row"${tipAttr(tipHtml)}>`;
            return `${open}
                <span class="bar-name">${colorOf ? `<span class="swatch"${style}></span>` : ''}${esc(r.label || r.name)}</span>
                <span class="bar-track"><span class="bar-fill" style="display:block;width:${(v / max) * 100}%${colorOf ? ';background:' + colorOf(r) : ''}"></span></span>
                <span class="bar-val">${fmt(v)}${share}</span>
            ${href ? '</a></li>' : '</li>'}`;
        }).join('');
        const more = sorted.length > LIST_LIMIT
            ? `<button type="button" class="show-more">${expanded ? 'Show top ' + LIST_LIMIT : 'Show all ' + sorted.length}</button>` : '';
        el.innerHTML = chartHead(el.id, title) + `<p class="chart-sub">${sub}</p>` +
            (sorted.length ? `<ul class="bar-list">${items}</ul>${more}` : `<p class="chart-empty">${empty || 'Nothing in this period.'}</p>`);
        const btn = el.querySelector('.show-more');
        if (btn) btn.addEventListener('click', () => { el.dataset.expanded = expanded ? '0' : '1'; barList(el, opts); });
    }

    // ─── Pie charts ───
    // Any breakdown can be shown as a pie instead of bars. A pie shows at most
    // PIE_SLICES groups, largest first, and folds the rest into "All others", because
    // more slices than the 8 palette colours can't be told apart. The legend beside
    // it gives every slice's name, figure and share, so colour never carries the
    // meaning alone. Shares are of everything counted in that chart, which can be
    // more than the total when a dispute counts under several groups.
    const PIE_SLICES = 10;
    const PIE_CHARTS = ['by-union', 'by-state', 'by-industry', 'by-type', 'workers-size', 'workers-union', 'workers-industry', 'workers-state'];
    const pieCharts = new Set();

    function chartHead(id, title) {
        if (!PIE_CHARTS.includes(id)) return `<h3>${esc(title)}</h3>`;
        const pie = pieCharts.has(id);
        return `<div class="chart-head"><h3>${esc(title)}</h3>
            <div class="seg seg-sm" role="group" aria-label="Chart style for ${esc(title)}">
                <button type="button" data-style-for="${id}" data-style="bars" aria-pressed="${!pie}">Bars</button>
                <button type="button" data-style-for="${id}" data-style="pie" aria-pressed="${pie}">Pie</button>
            </div></div>`;
    }

    function slicePath(cx, cy, r, a0, a1) {
        if (a1 - a0 >= Math.PI * 2 - 1e-6) {
            return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
        }
        const x0 = cx + r * Math.sin(a0), y0 = cy - r * Math.cos(a0);
        const x1 = cx + r * Math.sin(a1), y1 = cy - r * Math.cos(a1);
        return `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
    }

    function pieChart(el, opts, sorted, rowTip) {
        const { title, sub, valueOf, valueLabel, linkOf, empty } = opts;
        const rows = sorted.filter(r => valueOf(r) > 0);
        let slices = rows;
        if (rows.length > PIE_SLICES + 1) {
            const rest = rows.slice(PIE_SLICES);
            const other = { name: '__other__', label: `All others (${rest.length})`, count: 0, workers: 0, withWorkers: 0, rest };
            rest.forEach(r => { other.count += r.count; other.workers += r.workers; other.withWorkers += r.withWorkers; });
            slices = rows.slice(0, PIE_SLICES).concat(other);
        }
        const sum = slices.reduce((a, r) => a + valueOf(r), 0);
        const head = chartHead(el.id, title) + `<p class="chart-sub">${sub}${sum && opts.total && sum !== opts.total ? ` Pie shares are of all ${fmt(sum)} counted here.` : ''}</p>`;
        if (!sum) { el.innerHTML = head + `<p class="chart-empty">${empty || 'Nothing in this period.'}</p>`; return; }

        let a = 0;
        const paths = [], legend = [];
        slices.forEach((r, i) => {
            const v = valueOf(r);
            const isOther = r.name === '__other__';
            const color = isOther ? 'var(--pie-other)' : `var(--pie-${i + 1})`;
            const href = !isOther && linkOf ? linkOf(r) : null;
            const share = Math.round((v / sum) * 1000) / 10;
            const tip = isOther
                ? `<strong>${esc(r.label)}</strong>${valueLabel(v)} <span class="tip-muted">(${share}%)</span><br><span class="tip-muted">${esc(r.rest.slice(0, 8).map(x => x.label || x.name).join(', '))}${r.rest.length > 8 ? '…' : ''}</span>`
                : rowTip(r, href).replace(/\(\d+% of [\d,]+\)/, `(${share}% of ${fmt(sum)})`);
            const a1 = a + (v / sum) * Math.PI * 2;
            const path = `<path d="${slicePath(100, 100, 92, a, a1)}" fill="${color}" class="pie-slice"></path>`;
            paths.push(href ? `<a href="${esc(href)}"${tipAttr(tip).replace(' tabindex="0"', '')}>${path}</a>` : `<g${tipAttr(tip)}>${path}</g>`);
            const name = `<span class="swatch" style="background:${color}"></span><span class="legend-name">${esc(r.label || r.name)}</span>`;
            const val = `<span class="legend-val">${fmt(v)}<span class="pct">${share}%</span></span>`;
            legend.push(href
                ? `<li><a class="legend-row is-link" href="${esc(href)}"${tipAttr(tip).replace(' tabindex="0"', '')}>${name}${val}</a></li>`
                : `<li class="legend-row"${tipAttr(tip)}>${name}${val}</li>`);
            a = a1;
        });
        el.innerHTML = head + `<div class="pie-wrap">
            <svg class="pie" viewBox="0 0 200 200" role="img" aria-label="${esc(title)} pie chart">${paths.join('')}</svg>
            <ul class="pie-legend">${legend.join('')}</ul></div>`;
    }

    // Per-chart Bars / Pie buttons
    document.addEventListener('click', ev => {
        const b = ev.target.closest('[data-style-for]');
        if (!b) return;
        const id = b.getAttribute('data-style-for');
        if (b.dataset.style === 'pie') pieCharts.add(id); else pieCharts.delete(id);
        syncAllStyle();
        render();
    });
    // "All charts" Bars / Pie in the controls card
    function syncAllStyle() {
        const allPie = PIE_CHARTS.every(id => pieCharts.has(id));
        const noPie = pieCharts.size === 0;
        document.querySelectorAll('[data-all-style]').forEach(x => x.setAttribute('aria-pressed',
            String(x.dataset.allStyle === 'pie' ? allPie : noPie)));
    }
    document.querySelectorAll('[data-all-style]').forEach(x => x.addEventListener('click', () => {
        pieCharts.clear();
        if (x.dataset.allStyle === 'pie') PIE_CHARTS.forEach(id => pieCharts.add(id));
        syncAllStyle();
        render();
    }));

    function tiles(records, picked) {
        const [from, to] = rangeBounds();
        const disputeCount = disputes.filter(d => inRange(d.latest, from, to) && disputePasses(d)).length;
        const unions = new Set(records.flatMap(r => r.unions)).size;
        const industries = new Set(records.flatMap(r => r.industries)).size;
        const states = new Set(records.flatMap(r => r.states)).size;
        const withW = records.filter(r => r.workers != null);
        const workers = withW.reduce((s, r) => s + r.workers, 0);
        const inWindow = entries.filter(en => inRange(en, from, to) && entryPasses(en));
        const strikes = inWindow.filter(e => e.type === 'strike' || e.type === 'stoppage').length;
        const lockouts = inWindow.filter(e => e.type === 'lockout').length;
        const t = (num, lbl, sub, href) => {
            const inner = `<div class="num">${num}</div><div class="lbl">${lbl}</div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
            return href ? `<a class="stat-tile is-link" href="${esc(href)}" title="See these on the map">${inner}</a>` : `<div class="stat-tile">${inner}</div>`;
        };
        document.getElementById('stat-tiles').innerHTML = [
            t(fmt(disputeCount), 'Disputes', 'grouped by action ID', mapUrl({})),
            t(fmt(inWindow.length), 'Map entries', 'including updates'),
            t(fmt(unions), 'Unions involved'),
            t(fmt(industries), 'Industries'),
            t(fmt(states), 'States & territories'),
            t(fmt(strikes), 'Strike & stoppage entries'),
            t(fmt(lockouts), 'Lockout entries', null, mapUrl({ type: 'lockout' })),
            t(fmt(workers), 'Workers involved', `reported for ${fmt(withW.length)} of ${fmt(records.length)} ${unitWord()}`)
        ].join('');
    }

    function workersTip(r) {
        return r.withWorkers
            ? `<br>${fmt(r.workers)} workers reported <span class="tip-muted">(${fmt(r.withWorkers)} of ${fmt(r.count)} ${unitWord()} have a figure)</span>`
            : `<br><span class="tip-muted">No worker numbers reported</span>`;
    }

    function render() {
        tips.clear(); tipSeq = 0; hideTip();
        writeUrl();
        renderFilterUI();
        const { picked, records } = buildRecords();
        const total = records.length;
        const word = unitWord();
        const countLabel = v => `<br>${fmt(v)} ${v === 1 ? unitOne() : word}`;
        const multiNote = state.mode === 'disputes'
            ? `A dispute with more than one union counts once for each, so these can add up to more than ${fmt(total)}.`
            : `An entry with more than one union counts once for each.`;

        document.getElementById('ctl-note').textContent = state.mode === 'disputes'
            ? `Counting ${fmt(total)} disputes, grouping map entries by action ID and using the same rules as the map's filters, so clicking a bar shows the same number on the map. Each dispute counts once, however many updates it has.`
            : `Counting all ${fmt(total)} map entries, so a dispute with several updates is counted several times.`;

        tiles(records, picked);

        barList(document.getElementById('by-union'), {
            title: 'By union', sub: multiNote,
            rows: tally(records, r => r.unions, 'Not recorded'), total,
            valueOf: r => r.count, valueLabel: countLabel, tipExtra: workersTip, linkOf: unionLink, dim: 'union'
        });

        const stateRows = tally(records, r => r.states, 'Unknown / national');
        stateRows.sort((a, b) => STATE_ORDER.indexOf(a.name) - STATE_ORDER.indexOf(b.name));
        barList(document.getElementById('by-state'), {
            title: 'By state & territory',
            sub: `Taken from each ${unitOne()}'s state, or its locations when no state is set. One spread over several states counts in each.`,
            rows: stateRows, total, valueOf: r => r.count, valueLabel: countLabel, tipExtra: workersTip, linkOf: stateLink, dim: 'state'
        });

        barList(document.getElementById('by-industry'), {
            title: 'By industry', sub: `As recorded on each entry.`,
            rows: tally(records, r => r.industries, 'Not recorded'), total,
            valueOf: r => r.count, valueLabel: countLabel, tipExtra: workersTip, linkOf: industryLink, dim: 'industry'
        });

        const typeRows = tally(records, r => [r.type], 'other').map(r => ({ ...r, label: TYPE_LABELS[r.name] || r.name }));
        barList(document.getElementById('by-type'), {
            title: state.mode === 'disputes' ? 'By current status' : 'By entry type',
            sub: state.mode === 'disputes'
                ? 'The type of each dispute\'s most recent entry in this period, in the map\'s colours.'
                : 'The type of every entry, in the map\'s colours.',
            rows: typeRows, total, valueOf: r => r.count, valueLabel: countLabel,
            colorOf: r => `var(--type-${TYPE_LABELS[r.name] ? r.name : 'default'}-color)`, linkOf: typeLink, dim: 'type'
        });

        // Workers
        const withW = records.filter(r => r.workers != null);
        const bands = SIZE_BANDS.map(b => ({ name: b.label, count: 0, workers: 0, withWorkers: 0 }));
        withW.forEach(r => { const i = SIZE_BANDS.findIndex(b => r.workers <= b.max); bands[i].count++; bands[i].workers += r.workers; bands[i].withWorkers++; });
        bands.push({ name: 'Not reported', count: total - withW.length, workers: 0, withWorkers: 0 });
        const sizeEl = document.getElementById('workers-size');
        barList(sizeEl, {
            title: `${state.mode === 'disputes' ? 'Disputes' : 'Entries'} by number of workers`,
            sub: `Worker numbers are only reported for ${fmt(withW.length)} of ${fmt(total)} ${word} (${pct(withW.length, total)}%).`,
            rows: bands.filter(b => b.count), total, valueOf: r => r.count, valueLabel: countLabel, order: bands.map(b => b.name),
            tipExtra: r => (r.withWorkers ? `<br>${fmt(r.workers)} workers in total` : '')
        });

        const wSub = state.mode === 'disputes'
            ? 'Sum of the largest worker figure reported for each dispute. Disputes without a figure are left out.'
            : 'Sum of the worker figure on each entry, so repeated updates on one dispute are counted more than once.';
        const workersOnly = rows => rows.filter(r => r.workers > 0).map(r => ({ ...r }));
        const wLabel = v => `<br>${fmt(v)} workers`;
        const wTip = r => `<br><span class="tip-muted">from ${fmt(r.withWorkers)} ${r.withWorkers === 1 ? unitOne() : word}</span>`;
        barList(document.getElementById('workers-union'), {
            title: 'Workers by union', sub: wSub,
            rows: workersOnly(tally(records, r => r.unions, 'Not recorded')),
            valueOf: r => r.workers, valueLabel: wLabel, tipExtra: wTip, empty: 'No worker numbers in this period.', linkOf: unionLink, dim: 'union'
        });
        barList(document.getElementById('workers-industry'), {
            title: 'Workers by industry', sub: wSub,
            rows: workersOnly(tally(records, r => r.industries, 'Not recorded')),
            valueOf: r => r.workers, valueLabel: wLabel, tipExtra: wTip, empty: 'No worker numbers in this period.', linkOf: industryLink, dim: 'industry'
        });
        barList(document.getElementById('workers-state'), {
            title: 'Workers by state & territory', sub: wSub + ' One spread over several states counts in each.',
            rows: workersOnly(tally(records, r => r.states, 'Unknown / national')),
            valueOf: r => r.workers, valueLabel: wLabel, tipExtra: wTip, empty: 'No worker numbers in this period.', linkOf: stateLink, dim: 'state'
        });

        renderMonths(records);
        renderTop(records);
    }

    function renderMonths(records) {
        const el = document.getElementById('by-month');
        const months = new Map();
        records.forEach(r => {
            // disputes: the months where any of its entries started; entries: their start month
            const [from, to] = rangeBounds();
            const ms = new Set(r.entries.map(e => (e.start || '').slice(0, 7))
                .filter(m => m && m >= from.slice(0, 7) && m <= to.slice(0, 7)));
            ms.forEach(m => months.set(m, (months.get(m) || 0) + 1));
        });
        const keys = [...months.keys()].sort();
        if (!keys.length) { el.innerHTML = '<h3>Activity by month</h3><p class="chart-empty">Nothing in this period.</p>'; return; }
        // fill gaps so empty months show
        const all = [];
        let [y, m] = keys[0].split('-').map(Number);
        const [ly, lm] = keys[keys.length - 1].split('-').map(Number);
        while (y < ly || (y === ly && m <= lm)) { all.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } }
        const max = Math.max(1, ...all.map(k => months.get(k) || 0));
        const name = k => new Date(k + '-01T00:00:00').toLocaleDateString('en-AU', { month: 'short', year: 'numeric' });
        const step = Math.max(1, Math.ceil(all.length / 14));
        const cols = all.map(k => {
            const v = months.get(k) || 0;
            const [yy, mm] = k.split('-').map(Number);
            const last = new Date(yy, mm, 0).getDate();
            const href = mapUrl({}, { from: k + '-01', to: k + '-' + String(last).padStart(2, '0') });
            const t = `<strong>${esc(name(k))}</strong>${fmt(v)} ${v === 1 ? unitOne() : unitWord()}<br><span class="tip-muted">Click to see this month on the map</span>`;
            return `<a class="col" href="${esc(href)}"${tipAttr(t).replace(' tabindex="0"', '')}><div class="col-fill" style="height:${(v / max) * 100}%"></div></a>`;
        }).join('');
        const axis = all.map((k, i) => `<span>${i % step === 0 ? esc(name(k).replace(' 20', ' ’')) : ''}</span>`).join('');
        el.innerHTML = `<h3>Activity by month</h3>
            <p class="chart-sub">${state.mode === 'disputes'
                ? 'Disputes with at least one entry starting that month (peak ' + fmt(max) + ').'
                : 'Entries by the month they start (peak ' + fmt(max) + ').'} Hover a column for the count, or click it to see that month on the map.</p>
            <div class="col-chart">${cols}</div><div class="col-axis">${axis}</div>`;
    }

    function renderTop(records) {
        const el = document.getElementById('top-disputes');
        const top = records.filter(r => r.workers != null).sort((a, b) => b.workers - a.workers).slice(0, 15);
        const date = s => (s ? new Date(s + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
        el.innerHTML = `<h3>${state.mode === 'disputes' ? 'Disputes' : 'Entries'} with the most workers</h3>
            <p class="chart-sub">The ${top.length} largest by reported number of workers in this period.</p>` +
            (top.length ? `<div class="table-scroll"><table class="stats-table">
                <thead><tr><th>${state.mode === 'disputes' ? 'Dispute (latest entry)' : 'Entry'}</th><th>Union</th><th>State</th><th>Industry</th><th>Dates</th><th class="num">Workers</th></tr></thead>
                <tbody>${top.map(r => `<tr>
                    <td>${r.actionId ? `<a href="index.html#${encodeURIComponent(r.actionId)}">${esc(r.title)}</a>` : esc(r.title)}</td>
                    <td>${esc(r.unions.join(', ') || '—')}</td>
                    <td>${esc(r.states.join(', ') || '—')}</td>
                    <td>${esc(r.industries.join(', ') || '—')}</td>
                    <td>${esc(date(r.start))}${r.end && r.end !== r.start ? ' – ' + esc(date(r.end)) : ''}</td>
                    <td class="num">${fmt(r.workers)}</td></tr>`).join('')}</tbody>
            </table></div>` : '<p class="chart-empty">No worker numbers in this period.</p>');
    }

    // ─── Controls ───
    function press(group, btn) { group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn))); }
    document.querySelectorAll('[data-mode]').forEach(btn => btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode; press(btn.parentElement, btn);
        document.querySelectorAll('.chart-card').forEach(c => { c.dataset.expanded = '0'; });
        render();
    }));
    const custom = document.getElementById('custom-range');
    const from = document.getElementById('date-from'), to = document.getElementById('date-to');
    document.querySelectorAll('[data-range]').forEach(btn => btn.addEventListener('click', () => {
        state.range = btn.dataset.range; press(btn.parentElement, btn);
        custom.hidden = state.range !== 'custom';
        render();
    }));
    [from, to].forEach(inp => inp.addEventListener('change', () => { state.from = from.value; state.to = to.value; render(); }));
    const starts = entries.map(e => e.start).filter(Boolean).sort();
    if (starts.length) { from.min = to.min = starts[0]; from.value = starts[0]; to.value = new Date().toISOString().slice(0, 10); state.from = from.value; state.to = to.value; }

    // ─── Filter options (from the data, like the map's chip lists) ───
    const byCount = list => {
        const m = new Map(); list.forEach(v => m.set(v, (m.get(v) || 0) + 1));
        return [...m.keys()].sort((a, b) => m.get(b) - m.get(a) || a.localeCompare(b));
    };
    const OPTIONS = {
        type: Object.keys(TYPE_LABELS).filter(t => t !== 'other' && entries.some(e => e.type === t)),
        state: [...STATE_ORDER.filter(st => entries.some(e => e.states.includes(st))), ...(disputes.some(d => !d.states.length) ? ['UNKNOWN'] : [])],
        union: byCount(entries.flatMap(e => e.unions)),
        industry: byCount(entries.map(e => e.industry).filter(Boolean)),
        tag: byCount(entries.flatMap(e => (Array.isArray(e.raw.tags) ? e.raw.tags : [])))
    };
    const labelOf = (k, v) => (k === 'type' ? (TYPE_LABELS[v] || v) : k === 'state' && v === 'UNKNOWN' ? 'Unknown' : v);
    const CHIP_LIMIT = { type: 99, state: 99, union: 14, industry: 14, tag: 14 };
    const expandedChips = {};

    function setFilter(k, v) { F[k] = v || (k === 'q' ? '' : null); render(); }

    function renderChips(k) {
        const el = document.getElementById('f-' + k);
        if (!el) return;
        const all = OPTIONS[k];
        const limit = CHIP_LIMIT[k];
        const shown = expandedChips[k] ? all : all.filter((v, i) => i < limit || v === F[k]);
        el.innerHTML = [`<button type="button" class="filter-chip${F[k] ? '' : ' active'}" data-v="">All</button>`]
            .concat(shown.map(v => `<button type="button" class="filter-chip${F[k] === v ? ' active' : ''}" data-v="${esc(v)}" aria-pressed="${F[k] === v}">${k === 'type' ? `<span class="swatch" style="background:var(--type-${v}-color)"></span>` : ''}${esc(labelOf(k, v))}</button>`))
            .join('') + (all.length > limit ? `<button type="button" class="show-more" data-more="1">${expandedChips[k] ? 'Show fewer' : 'Show all ' + all.length}</button>` : '');
    }
    document.querySelectorAll('.chip-row').forEach(el => el.addEventListener('click', ev => {
        const k = el.id.slice(2);
        const more = ev.target.closest('[data-more]');
        if (more) { expandedChips[k] = !expandedChips[k]; renderChips(k); return; }
        const chip = ev.target.closest('.filter-chip');
        if (!chip) return;
        const v = chip.getAttribute('data-v');
        setFilter(k, F[k] === v ? null : v);
    }));

    const searchEl = document.getElementById('filter-search');
    let searchTimer;
    searchEl.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => setFilter('q', searchEl.value.trim()), 250); });

    const toggleEl = document.getElementById('filters-toggle');
    const bodyEl = document.getElementById('filters-body');
    toggleEl.addEventListener('click', () => {
        const open = bodyEl.hidden;
        bodyEl.hidden = !open;
        toggleEl.setAttribute('aria-expanded', String(open));
    });
    document.getElementById('filters-clear').addEventListener('click', () => {
        F_KEYS.forEach(k => { F[k] = k === 'q' ? '' : null; });
        searchEl.value = '';
        render();
    });
    document.getElementById('active-filters').addEventListener('click', ev => {
        const b = ev.target.closest('button[data-remove]');
        if (!b) return;
        const k = b.getAttribute('data-remove');
        if (k === 'q') searchEl.value = '';
        setFilter(k, null);
    });

    function renderFilterUI() {
        ['type', 'state', 'union', 'industry', 'tag'].forEach(renderChips);
        if (searchEl.value.trim() !== F.q) searchEl.value = F.q;
        const active = F_KEYS.filter(k => F[k]);
        const badge = document.getElementById('filters-badge');
        badge.hidden = !active.length;
        badge.textContent = active.length;
        document.getElementById('filters-clear').hidden = !active.length;
        document.getElementById('active-filters').innerHTML = active.length
            ? active.map(k => `<span class="active-filter"><span class="k">${F_NAMES[k]}:</span> ${esc(k === 'q' ? '“' + F.q + '”' : labelOf(k, F[k]))}<button type="button" data-remove="${k}" aria-label="Remove ${F_NAMES[k]} filter" title="Remove">×</button></span>`).join('')
            : '<span class="none">No filters: showing everything</span>';
    }

    // ─── Stats URL ───
    // stats.html?union=AMWU&state=VIC&type=strike&industry=…&tag=…&q=…   (same names as the map)
    //   &count=entries               count every entry instead of disputes
    //   &period=90 | &period=year    or &from=YYYY-MM-DD&to=YYYY-MM-DD for a custom range
    const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
    function readUrl() {
        let p;
        try { p = new URLSearchParams(window.location.search); } catch (e) { return; }
        if (p.get('count') === 'entries') state.mode = 'entries';
        const period = p.get('period');
        if (period === '90' || period === 'year') state.range = period;
        if ((p.has('from') && (p.get('from') === '' || DATE_RE.test(p.get('from')))) || DATE_RE.test(p.get('to') || '')) {
            state.range = 'custom';
            state.from = DATE_RE.test(p.get('from') || '') ? p.get('from') : '';
            state.to = DATE_RE.test(p.get('to') || '') ? p.get('to') : '';
            from.value = state.from; to.value = state.to;
        }
        F_KEYS.forEach(k => { const v = p.get(k); if (v) F[k] = k === 'state' ? v.toUpperCase() : v; });
        const pie = p.get('pie');
        if (pie === 'all') PIE_CHARTS.forEach(id => pieCharts.add(id));
        else if (pie) pie.split(',').forEach(x => { const id = PIE_CHARTS.includes(x) ? x : 'by-' + x; if (PIE_CHARTS.includes(id)) pieCharts.add(id); });
        syncAllStyle();
        if (F.type && !TYPE_LABELS[F.type]) F.type = null;
        // reflect in the controls
        document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
        document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === state.range)));
        custom.hidden = state.range !== 'custom';
        searchEl.value = F.q;
        if (F_KEYS.some(k => F[k])) { bodyEl.hidden = false; toggleEl.setAttribute('aria-expanded', 'true'); }
    }
    function writeUrl() {
        if (!window.history || !window.history.replaceState) return;
        const p = new URLSearchParams();
        F_KEYS.forEach(k => { if (F[k]) p.set(k, F[k]); });
        if (state.mode === 'entries') p.set('count', 'entries');
        if (state.range === '90' || state.range === 'year') p.set('period', state.range);
        if (state.range === 'custom') { p.set('from', state.from || ''); if (state.to) p.set('to', state.to); }
        if (pieCharts.size) p.set('pie', pieCharts.size === PIE_CHARTS.length ? 'all' : PIE_CHARTS.filter(id => pieCharts.has(id)).map(id => id.replace(/^by-/, '')).join(','));
        const q = p.toString();
        const url = window.location.pathname + (q ? '?' + q : '') + window.location.hash;
        if (url !== window.location.pathname + window.location.search + window.location.hash) {
            window.history.replaceState(window.history.state, '', url);
        }
    }

    readUrl();
    render();
})();
