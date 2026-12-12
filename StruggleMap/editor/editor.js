/* =====================================================================
   Struggle Map · Data Editor (v9 rebuild)

   Edits js/data.js and js/locations.js in place, keeping their formatting:
   every change is a small text splice at the exact spot in the file (found
   with the acorn parser), so untouched entries, comments and references
   like MELB["Book Grocer Northcote"][0] are left exactly as they are.

   Views: Entries (list + form), Disputes, Locations, Problems, Source.
   ===================================================================== */
'use strict';

/* ─── Constants ───────────────────────────────────────────────────── */
const FILES = ['data.js', 'locations.js'];
const CACHE_KEY = 'sm-editor-v2';
const LAST_PULL_KEY = 'sm-editor-last-pull';
const SITE = 'https://struggle-map.schmilly.xyz';
const ROW_H = 52;            // entry list row height (px) for virtual scrolling
const UNDO_LIMIT = 60;

const TYPES = [
    ['strike', 'Strike', '⚒'], ['stoppage', 'Stoppage', '✖'], ['action', 'Action', '⚒'],
    ['lockout', 'Lockout', '⛔'], ['protest', 'Protest', '⚑'], ['update', 'Update', '⚠'],
    ['resolved', 'Resolved', '✔'], ['ballot', 'Ballot', 'B'], ['ballotpass', 'Ballot passed', 'B✓'],
    ['ballotfail', 'Ballot failed', 'B✗'], ['scab', 'Scab alert', '⚠'], ['other', 'Other', '?'],
];
const TYPE_INFO = Object.fromEntries(TYPES.map(([k, label, icon]) => [k, { label, icon }]));
const STATES = ['VIC', 'NSW', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'];
const ENTRY_KEY_ORDER = ['id', 'actionId', 'title', 'union', 'industry', 'type', 'startDate', 'endDate',
    'workers', 'state', 'adddate', 'description', 'locations', 'sources', 'tags', 'see_also'];
const ENTRY_KEYS = new Set([...ENTRY_KEY_ORDER, 'startTime', 'endTime']);
const REQUIRED = ['id', 'actionId', 'title', 'type', 'startDate', 'description', 'sources'];
const LOC_KEYS = ['city', 'state', 'lat', 'lng', 'name', 'event', 'date', 'time', 'endTime'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const HIGHLIGHT_TAG = 'supporters wanted';

/* ─── State ───────────────────────────────────────────────────────── */
const S = {
    files: {},          // name -> { source, original, ast, handle }
    dir: null,          // FileSystemDirectoryHandle (StruggleMap or js folder)
    origin: '',         // where the data came from, for the banner
    runtime: {},        // evaluated locations.js globals
    loc: { vars: [], list: [], byId: new Map(), usage: new Map() },
    entries: [], arr: null, byId: new Map(), disputes: [], disputeById: new Map(),
    problems: [], idCounts: new Map(),
    undo: [], redo: [],
    tab: 'entries',
    sel: null,          // selected entry id
    multi: new Set(),   // multi-selected entry ids
    f: { q: '', type: '', state: '', dispute: '', flags: new Set(), sort: 'start' },
    locSel: null, locF: { q: '', v: '', unused: false },
    dispF: { q: '', status: '' },
    probF: { level: '' },
    srcFile: 'data.js',
    rev: 0,             // bumps on every change to either file
};

/* ─── Small helpers ───────────────────────────────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lit = v => (v === null || v === undefined) ? 'null' : typeof v === 'string' ? JSON.stringify(v) : String(v);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDate = d => {
    if (!ISO.test(d || '')) return d || '';
    const [y, m, day] = d.split('-').map(Number);
    return `${day} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`;
};
const daysSince = d => ISO.test(d || '') ? Math.floor((Date.now() - Date.parse(d)) / 864e5) : null;
const round6 = n => +(+n).toFixed(6);
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const typeIcon = t => `<span class="ticon t-${esc(t || 'other')}" title="${esc((TYPE_INFO[t] || TYPE_INFO.other).label)}">${(TYPE_INFO[t] || TYPE_INFO.other).icon}</span>`;
const isIdent = s => /^[A-Za-z_$][\w$]*$/.test(s);
const normTag = t => String(t).trim().toLowerCase().replace(/[\s_-]+/g, ' ');

function toast(msg, kind = '', ms = 2800) {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 400);
}

function lineCol(src, pos) {
    let line = 1, last = 0;
    for (let i = src.indexOf('\n'); i !== -1 && i < pos; i = src.indexOf('\n', i + 1)) { line++; last = i + 1; }
    return { line, col: pos - last };
}
function lineStart(src, pos) { return src.lastIndexOf('\n', pos - 1) + 1; }
function indentAt(src, pos) { const ls = lineStart(src, pos); return /^[ \t]*/.exec(src.slice(ls, pos))[0]; }

/* ─── Parsing & evaluation ────────────────────────────────────────── */
function parse(src) { return acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script', ranges: false }); }

function propKey(p) {
    if (p.type !== 'Property') return null;
    if (!p.computed && p.key.type === 'Identifier') return p.key.name;
    if (p.key.type === 'Literal') return String(p.key.value);
    return null;
}
function topVars(ast) {
    const out = [];
    for (const st of ast.body) if (st.type === 'VariableDeclaration')
        for (const d of st.declarations) if (d.id.type === 'Identifier' && d.init) out.push({ name: d.id.name, node: d.init });
    return out;
}
// Member chain → { root, parts:[{v, node, computed}] } or null
function chainOf(node) {
    const parts = [];
    let cur = node;
    while (cur && cur.type === 'MemberExpression') {
        if (cur.computed) {
            if (cur.property.type !== 'Literal') return null;
            parts.unshift({ v: String(cur.property.value), node: cur.property, computed: true });
        } else parts.unshift({ v: cur.property.name, node: cur.property, computed: false });
        cur = cur.object;
    }
    return cur && cur.type === 'Identifier' ? { root: cur.name, parts } : null;
}

const exprCache = new Map();
function evalText(text) {
    if (exprCache.has(text)) return exprCache.get(text);
    let v;
    try {
        const names = Object.keys(S.runtime).filter(isIdent);
        v = new Function(...names, `return (${text});`)(...names.map(n => S.runtime[n]));
    } catch (e) { v = undefined; }
    exprCache.set(text, v);
    return v;
}
// Value of an AST node: literals directly, references looked up in locations.js.
function evalNode(node, src) {
    if (!node) return undefined;
    switch (node.type) {
        case 'Literal': return node.regex ? src.slice(node.start, node.end) : node.value;
        case 'TemplateLiteral': return node.expressions.length ? evalText(src.slice(node.start, node.end)) : node.quasis.map(q => q.value.cooked).join('');
        case 'UnaryExpression':
            if (node.argument.type === 'Literal' && typeof node.argument.value === 'number')
                return node.operator === '-' ? -node.argument.value : +node.argument.value;
            return evalText(src.slice(node.start, node.end));
        case 'ArrayExpression': return node.elements.map(e => e ? evalNode(e, src) : null);
        case 'ObjectExpression': {
            const o = {};
            for (const p of node.properties) {
                if (p.type === 'SpreadElement') Object.assign(o, evalNode(p.argument, src) || {});
                else { const k = propKey(p); if (k != null) o[k] = evalNode(p.value, src); }
            }
            return o;
        }
        case 'Identifier': return node.name === 'undefined' ? undefined : S.runtime[node.name];
        case 'MemberExpression': {
            const ch = chainOf(node);
            if (ch && ch.root in S.runtime) {
                let v = S.runtime[ch.root];
                for (const p of ch.parts) v = v == null ? undefined : v[p.v];
                return v;
            }
            return evalText(src.slice(node.start, node.end));
        }
        default: return evalText(src.slice(node.start, node.end));
    }
}
// How many entries use a locations.js place (lat and lng refs count once).
function usesCount(id) { const u = S.loc.usage.get(id); return u ? new Set(u.map(x => x.entry)).size : 0; }
const isNumLit = n => n && (n.type === 'Literal' && typeof n.value === 'number'
    || n.type === 'UnaryExpression' && n.argument.type === 'Literal' && typeof n.argument.value === 'number');

/* ─── Models ──────────────────────────────────────────────────────── */
function buildLocations() {
    const f = S.files['locations.js'];
    S.runtime = {}; exprCache.clear();
    S.loc = { vars: [], list: [], byId: new Map(), usage: new Map() };
    if (!f) return;
    const vars = topVars(f.ast);
    try {
        const names = vars.map(v => v.name).filter(isIdent);
        S.runtime = new Function('window', 'self', 'globalThis', `${f.source}\n;return {${names.join(',')}};`)({}, {}, {});
    } catch (e) { console.warn('locations.js evaluation failed', e); }
    const src = f.source;
    for (const v of vars) {
        if (v.node.type !== 'ObjectExpression') continue;
        S.loc.vars.push(v.name);
        const walk = (obj, path) => {
            for (const p of obj.properties) {
                const k = propKey(p);
                if (k == null) continue;
                const val = p.value;
                const item = {
                    varName: v.name, path: [...path, k], key: k, prop: p, parent: obj,
                    line: lineCol(src, p.start).line,
                };
                if (val.type === 'ArrayExpression' && val.elements.length === 2 && val.elements.every(isNumLit)) {
                    Object.assign(item, { form: 'array', lat: evalNode(val.elements[0], src), lng: evalNode(val.elements[1], src) });
                } else if (val.type === 'ObjectExpression' && val.properties.some(q => propKey(q) === 'lat')) {
                    const o = evalNode(val, src);
                    Object.assign(item, { form: 'object', lat: o.lat, lng: o.lng, name: o.name || '', city: o.city || '', state: o.state || '' });
                } else if (val.type === 'ObjectExpression' && path.length === 0) {
                    walk(val, [k]);   // one level of nesting, e.g. HOSP.VIC["…"]
                    continue;
                } else continue;
                item.id = [v.name, ...item.path].join('|');
                item.ref = v.name + item.path.map(x => `[${JSON.stringify(x)}]`).join('');
                S.loc.list.push(item);
                S.loc.byId.set(item.id, item);
            }
        };
        walk(v.node, []);
    }
}

// Which locations.js entry a lat/lng reference points at (or null).
function locIdOfNode(node) {
    const ch = chainOf(node);
    if (!ch || !S.loc.vars.includes(ch.root)) return null;
    const parts = ch.parts.map(p => p.v);
    if (['0', '1', 'lat', 'lng'].includes(parts[parts.length - 1])) parts.pop();
    const id = [ch.root, ...parts].join('|');
    return S.loc.byId.has(id) ? { id, chain: ch, depth: parts.length } : null;
}
function locIdOfText(text) {
    try { return locIdOfNode(acorn.parseExpressionAt(text, 0, { ecmaVersion: 2022 })); } catch (e) { return null; }
}

function locModel(node, src) {
    if (node.type === 'SpreadElement') {
        // e.g. ...AIRPORT_ARRAY or ...CENTURION_SITES.map(…): kept as written, values expanded for checks.
        const items = evalText(src.slice(node.argument.start, node.argument.end));
        return { raw: src.slice(node.start, node.end), spread: true, dirty: false, extra: [], items: Array.isArray(items) ? items : [], name: '', city: '' };
    }
    const m = { raw: src.slice(node.start, node.end), dirty: false, base: null, extra: [] };
    for (const k of LOC_KEYS) m[k] = '';
    m.lat = m.lng = null; m.latExpr = m.lngExpr = null;
    const props = [];
    if (node.type === 'ObjectExpression') {
        for (const p of node.properties) {
            if (p.type === 'SpreadElement') m.base = src.slice(p.argument.start, p.argument.end);
            else props.push(p);
        }
    } else m.base = m.raw;
    if (m.base) {
        const b = evalText(m.base);
        if (Array.isArray(b)) { m.lat = b[0]; m.lng = b[1]; m.latExpr = m.base + '[0]'; m.lngExpr = m.base + '[1]'; }
        else if (b && typeof b === 'object') {
            for (const k of ['city', 'state', 'name']) m[k] = b[k] || '';
            m.lat = b.lat; m.lng = b.lng; m.latExpr = m.base + '.lat'; m.lngExpr = m.base + '.lng';
        }
    }
    for (const p of props) {
        const k = propKey(p);
        if (k === 'lat' || k === 'lng') {
            m[k] = evalNode(p.value, src);
            m[k + 'Expr'] = isNumLit(p.value) ? null : src.slice(p.value.start, p.value.end);
        } else if (LOC_KEYS.includes(k)) m[k] = evalNode(p.value, src) ?? '';
        else m.extra.push({ key: k, text: src.slice(p.value.start, p.value.end) });
    }
    m.locId = m.latExpr ? (locIdOfText(m.latExpr) || {}).id || null : null;
    m.rawCoords = m.latExpr == null && m.lat != null;
    return m;
}
function genLoc(m) {
    if (!m.dirty) return m.raw;
    const parts = [];
    if (m.city) parts.push(`city: ${lit(m.city)}`);
    if (m.state) parts.push(`state: ${lit(m.state)}`);
    parts.push(`lat: ${m.latExpr ?? lit(round6(m.lat ?? 0))}`);
    parts.push(`lng: ${m.lngExpr ?? lit(round6(m.lng ?? 0))}`);
    parts.push(`name: ${lit(m.name || m.city || '')}`);
    for (const k of ['event', 'date', 'time', 'endTime']) if (m[k]) parts.push(`${k}: ${lit(m[k])}`);
    for (const x of m.extra) parts.push(`${isIdent(x.key) ? x.key : JSON.stringify(x.key)}: ${x.text}`);
    return `{ ${parts.join(', ')} }`;
}
function srcModel(node, src) {
    const m = { raw: src.slice(node.start, node.end), dirty: false, name: '', url: '', archive: '', extra: [] };
    if (node.type !== 'ObjectExpression') { m.opaque = true; return m; }
    for (const p of node.properties) {
        const k = propKey(p);
        if (['name', 'url', 'archive'].includes(k) && p.value.type === 'Literal') m[k] = p.value.value ?? '';
        else if (k) m.extra.push({ key: k, text: src.slice(p.value.start, p.value.end) });
    }
    return m;
}
function genSrc(m) {
    if (!m.dirty) return m.raw;
    const parts = [`name: ${lit(m.name || '')}`, `url: ${lit(m.url || '')}`];
    if (m.archive) parts.push(`archive: ${lit(m.archive)}`);
    for (const x of m.extra) parts.push(`${isIdent(x.key) ? x.key : JSON.stringify(x.key)}: ${x.text}`);
    return `{ ${parts.join(', ')} }`;
}

function buildEntries() {
    const f = S.files['data.js'];
    S.entries = []; S.arr = null; S.byId = new Map(); S.idCounts = new Map();
    S.loc.usage = new Map();
    if (!f) return;
    const src = f.source;
    const decl = topVars(f.ast).find(v => v.name === 'STRIKE_DATA');
    if (!decl || decl.node.type !== 'ArrayExpression') return;
    S.arr = decl.node;
    decl.node.elements.forEach((node, idx) => {
        if (!node || node.type !== 'ObjectExpression') return;
        const props = new Map();
        for (const p of node.properties) { const k = propKey(p); if (k != null) props.set(k, p); }
        const v = {};
        for (const [k, p] of props) {
            if (k === 'locations' || k === 'sources') continue;
            v[k] = evalNode(p.value, src);
        }
        const locNode = props.get('locations')?.value;
        const srcNode = props.get('sources')?.value;
        const e = {
            idx, node, props, v,
            id: v.id, line: lineCol(src, node.start).line,
            locs: locNode && locNode.type === 'ArrayExpression' ? locNode.elements.filter(Boolean).map(n => locModel(n, src)) : [],
            locsOpaque: locNode && locNode.type !== 'ArrayExpression' ? src.slice(locNode.start, locNode.end) : null,
            srcs: srcNode && srcNode.type === 'ArrayExpression' ? srcNode.elements.filter(Boolean).map(n => srcModel(n, src)) : [],
            tags: Array.isArray(v.tags) ? v.tags.filter(t => t != null).map(String) : [],
        };
        e.title = String(v.title ?? '');
        e.hay = [v.id, v.actionId, v.title, v.union, v.industry, v.state, v.description, ...e.tags,
            ...e.locs.flatMap(l => l.spread ? l.items.map(x => `${x?.name || ''} ${x?.city || ''}`) : [`${l.name} ${l.city}`])].join(' ').toLowerCase();
        S.entries.push(e);
        S.idCounts.set(e.id, (S.idCounts.get(e.id) || 0) + 1);
        if (!S.byId.has(e.id)) S.byId.set(e.id, e);
    });
    // Location usage (which entries refer to each locations.js place)
    for (const e of S.entries) {
        const seen = new Set();
        const walk = n => {
            if (!n || typeof n !== 'object') return;
            if (Array.isArray(n)) { n.forEach(walk); return; }
            if (n.type === 'MemberExpression' || n.type === 'Identifier') {
                const hit = n.type === 'MemberExpression' ? locIdOfNode(n) : null;
                if (hit) {
                    const leaf = hit.chain.parts[hit.depth - 1];
                    const list = S.loc.usage.get(hit.id) || [];
                    list.push({ entry: e, start: leaf.node.start, end: leaf.node.end, computed: leaf.computed });
                    S.loc.usage.set(hit.id, list);
                    seen.add(hit.id);
                    return;
                }
            }
            for (const k in n) if (k !== 'start' && k !== 'end' && n[k] && typeof n[k] === 'object') walk(n[k]);
        };
        walk(e.node);
    }
}

function latestOf(list) {
    return [...list].sort((a, b) => String(a.v.startDate || '').localeCompare(String(b.v.startDate || ''))
        || String(a.v.endDate || a.v.startDate || '').localeCompare(String(b.v.endDate || b.v.startDate || ''))
        || (a.id || 0) - (b.id || 0)).pop();
}
function disputeStatus(latest, stale) {
    const v = latest.v, t = today();
    if (latest.v.type === 'resolved') return 'resolved';
    if ((v.startDate || '') > t) return 'upcoming';
    if (v.endDate) return v.endDate >= t ? 'ongoing' : 'ended';
    return stale >= 30 ? 'stale' : 'ongoing';
}
function buildDisputes() {
    const g = new Map();
    for (const e of S.entries) {
        const k = String(e.v.actionId ?? '');
        if (!g.has(k)) g.set(k, []);
        g.get(k).push(e);
    }
    S.disputes = []; S.disputeById = new Map();
    for (const [actionId, list] of g) {
        const latest = latestOf(list);
        const first = [...list].sort((a, b) => String(a.v.startDate || '').localeCompare(String(b.v.startDate || '')))[0];
        const stale = !latest.v.endDate ? daysSince(latest.v.startDate) : null;
        const d = {
            actionId, entries: list.sort((a, b) => String(b.v.startDate || '').localeCompare(String(a.v.startDate || ''))),
            latest, first, status: disputeStatus(latest, stale),
            staleDays: stale,
        };
        S.disputes.push(d);
        S.disputeById.set(actionId, d);
    }
}

/* ─── Validation (same rules as scripts/validate.js) ─────────────── */
function checkEntry(e) {
    const out = [];
    const v = e.v;
    const err = (msg, field) => out.push({ level: 'error', msg, field, e });
    const warn = (msg, field) => out.push({ level: 'warning', msg, field, e });
    for (const k of e.props.keys()) if (!ENTRY_KEYS.has(k)) {
        const hint = [...ENTRY_KEYS].find(a => a.toLowerCase() === k.toLowerCase());
        err(`Unknown field "${k}"${hint ? ` (did you mean "${hint}"?)` : ''}`, k);
    }
    for (const k of REQUIRED) if (v[k] === undefined || v[k] === null || v[k] === '') {
        if (k === 'sources' && e.props.has('sources')) continue;
        err(`Missing ${k}`, k);
    }
    if (!Number.isInteger(v.id)) err('id must be a whole number', 'id');
    else if (S.idCounts.get(v.id) > 1) err(`Duplicate id ${v.id}`, 'id');
    if (typeof v.actionId === 'string' && v.actionId && !/^[a-z0-9][a-z0-9-]*$/.test(v.actionId)) warn('actionId should be lower-case-with-dashes', 'actionId');
    if (v.type && !TYPE_INFO[v.type]) err(`Unknown type "${v.type}"`, 'type');
    if (v.startDate && !ISO.test(v.startDate)) err('startDate is not YYYY-MM-DD', 'startDate');
    if (v.endDate && !ISO.test(v.endDate)) err('endDate is not YYYY-MM-DD', 'endDate');
    if (v.endDate === null || v.endDate === undefined) warn('Use endDate: "" for ongoing, not null', 'endDate');
    if (ISO.test(v.startDate || '') && ISO.test(v.endDate || '') && v.endDate < v.startDate) err('endDate is before startDate', 'endDate');
    if (!v.adddate) warn('Missing adddate', 'adddate');
    else if (!ISO.test(v.adddate)) err('adddate is not YYYY-MM-DD', 'adddate');
    else if (v.adddate > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) warn('adddate is in the future', 'adddate');
    if (v.state && !STATES.includes(v.state)) err(`state "${v.state}" is not a standard abbreviation`, 'state');
    if (v.workers != null && !(Number.isFinite(v.workers) && v.workers >= 0)) err('workers must be a number or empty', 'workers');
    for (const k of ['startTime', 'endTime']) if (v[k] !== undefined && !HHMM.test(v[k])) err(`${k} should be HH:MM`, k);
    if (!e.locs.length && !e.locsOpaque) warn('No locations, so it is not on the map', 'locations');
    const flat = [];
    for (const l of e.locs) {
        if (!l.spread) { flat.push(l); continue; }
        if (!l.items.length) err(`Locations: ${l.raw} doesn't resolve to a list of places`, 'locations');
        for (const it of l.items) flat.push({ ...it, extra: Object.keys(it || {}).filter(k => !LOC_KEYS.includes(k)).map(key => ({ key })), rawCoords: false, name: it?.name || '' });
    }
    flat.forEach((l, i) => {
        const w = `Location ${i + 1}`;
        if (!l || typeof l !== 'object') { err(`${w} is not an object`, 'locations'); return; }
        if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng)) err(`${w}: coordinates don't resolve (missing locations.js key?)`, 'locations');
        else if (l.lat < -48 || l.lat > -8 || l.lng < 100 || l.lng > 170) warn(`${w}: outside Australia (lat/lng swapped?)`, 'locations');
        if (l.rawCoords) warn(`${w}: raw coordinates; save the place to locations.js`, 'locations');
        for (const k of ['time', 'endTime']) if (l[k] && !HHMM.test(l[k])) err(`${w}: ${k} should be HH:MM`, 'locations');
        if (l.date && !ISO.test(l.date)) err(`${w}: date is not YYYY-MM-DD`, 'locations');
        else if (l.date && ISO.test(v.startDate || '') && (l.date < v.startDate || (v.endDate && l.date > v.endDate))) warn(`${w}: event date is outside the entry's dates`, 'locations');
        if (l.endTime && l.time && l.endTime <= l.time) warn(`${w}: end time is not after start time`, 'locations');
        for (const x of l.extra) warn(`${w}: unknown field "${x.key}"`, 'locations');
        if (l.state && !STATES.includes(l.state)) warn(`${w}: state "${l.state}" is not a standard abbreviation`, 'locations');
        if (/\b\d{1,2}(:\d{2})?\s*(am|pm)\b/i.test(l.name || '')) warn(`${w}: time in the name; use the event time fields`, 'locations');
    });
    if (e.props.has('sources') && !e.srcs.length) warn('No sources', 'sources');
    const urls = new Set();
    e.srcs.forEach((s, i) => {
        if (s.opaque) return;
        if (!s.url) err(`Source ${i + 1}: missing url`, 'sources');
        else if (!/^(https?:\/\/|mailto:)/.test(s.url)) err(`Source ${i + 1}: url should start with https://`, 'sources');
        else if (urls.has(s.url)) warn(`Source ${i + 1}: same url twice`, 'sources');
        urls.add(s.url);
        if (s.archive && !/^https:\/\/web\.archive\.org\/web\//.test(s.archive)) warn(`Source ${i + 1}: archive is not a web.archive.org snapshot link`, 'sources');
        for (const x of s.extra) warn(`Source ${i + 1}: unknown field "${x.key}"`, 'sources');
    });
    return out;
}
function buildProblems() {
    S.problems = [];
    for (const e of S.entries) { e.problems = checkEntry(e); S.problems.push(...e.problems); }
    // Dispute-level checks, attached to the dispute's newest entry
    const caseMap = new Map();
    for (const d of S.disputes) {
        const inds = [...new Set(d.entries.map(x => x.v.industry).filter(Boolean))];
        const add = msg => { const p = { level: 'warning', msg, field: 'industry', e: d.latest }; d.latest.problems.push(p); S.problems.push(p); };
        if (inds.length > 1) add(`Dispute uses ${inds.length} industries: ${inds.join(', ')}`);
        const k = d.actionId.toLowerCase();
        if (caseMap.has(k)) add(`actionIds "${d.actionId}" and "${caseMap.get(k)}" differ only by case`);
        caseMap.set(k, d.actionId);
    }
}

function rebuild(which = FILES) {
    if (which.includes('locations.js')) buildLocations();
    buildEntries();
    buildDisputes();
    buildProblems();
}

/* ─── Editing: splices, commit, undo ─────────────────────────────── */
function applySplices(src, splices) {
    const sorted = [...splices].sort((a, b) => b.start - a.start);
    for (let i = 1; i < sorted.length; i++) if (sorted[i].end > sorted[i - 1].start) throw new Error('Overlapping edits');
    for (const s of sorted) src = src.slice(0, s.start) + s.text + src.slice(s.end);
    return src;
}

// changes: { 'data.js': [splices], 'locations.js': [splices] } or { 'data.js': {source} }
function commit(label, changes, opts = {}) {
    const next = {};
    try {
        for (const [name, ch] of Object.entries(changes)) {
            if (!S.files[name]) throw new Error(`${name} is not loaded`);
            const src = Array.isArray(ch) ? applySplices(S.files[name].source, ch.filter(Boolean)) : ch.source;
            next[name] = { source: src, ast: parse(src) };
        }
    } catch (e) {
        toast(`Couldn't apply "${label}": ${e.message}`, 'err', 5000);
        console.error(e);
        return false;
    }
    const before = {};
    for (const name of Object.keys(next)) {
        if (next[name].source === S.files[name].source) { delete next[name]; continue; }
        before[name] = S.files[name].source;
    }
    if (!Object.keys(next).length) return true;
    S.undo.push({ label, files: before, sel: S.sel });
    if (S.undo.length > UNDO_LIMIT) S.undo.shift();
    S.redo = [];
    for (const [name, n] of Object.entries(next)) Object.assign(S.files[name], n);
    S.rev++;
    rebuild(Object.keys(next));
    if (opts.select !== undefined) S.sel = opts.select;
    saveCache();
    render();
    return true;
}
function undoRedo(from, to, verb) {
    const step = from.pop();
    if (!step) return;
    const back = { label: step.label, files: {}, sel: S.sel };
    for (const [name, src] of Object.entries(step.files)) {
        back.files[name] = S.files[name].source;
        S.files[name].source = src;
        S.files[name].ast = parse(src);
    }
    to.push(back);
    S.rev++;
    rebuild(Object.keys(step.files));
    if (step.sel !== undefined && S.byId.has(step.sel)) S.sel = step.sel;
    saveCache();
    render();
    toast(`${verb}: ${step.label}`);
}
const undo = () => undoRedo(S.undo, S.redo, 'Undid');
const redo = () => undoRedo(S.redo, S.undo, 'Redid');

/* Property-level splices on an object literal, keeping the file's layout. */
function propSplice(name, obj, key, text, order = ENTRY_KEY_ORDER) {
    const src = S.files[name].source;
    const props = obj.properties;
    const idx = props.findIndex(p => propKey(p) === key);
    if (text == null) return idx < 0 ? null : removeAt(src, props, idx);
    if (idx >= 0) return { start: props[idx].value.start, end: props[idx].value.end, text };
    const keyText = isIdent(key) ? key : JSON.stringify(key);
    const multiline = src.slice(obj.start, obj.end).includes('\n');
    if (!props.length) return { start: obj.start + 1, end: obj.start + 1, text: multiline ? `\n${keyText}: ${text}\n` : ` ${keyText}: ${text} ` };
    const rank = k => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
    let anchor = -1;
    for (let i = 0; i < props.length; i++) if (rank(propKey(props[i])) <= rank(key)) anchor = i;
    if (anchor < 0) {  // goes first
        const p = props[0];
        const sep = multiline ? `\n${indentAt(src, p.start)}` : ' ';
        return { start: p.start, end: p.start, text: `${keyText}: ${text},${sep}` };
    }
    const a = props[anchor];
    const sep = multiline ? `\n${indentAt(src, a.start)}` : ' ';
    const comma = /^\s*,/.exec(src.slice(a.end));
    if (comma) return { start: a.end + comma[0].length, end: a.end + comma[0].length, text: `${sep}${keyText}: ${text},` };
    return { start: a.end, end: a.end, text: `,${sep}${keyText}: ${text}` };
}
function removeAt(src, list, idx) {
    const p = list[idx];
    if (idx < list.length - 1) return { start: p.start, end: list[idx + 1].start, text: '' };
    if (idx > 0) return { start: list[idx - 1].end, end: p.end, text: '' };
    const comma = /^\s*,/.exec(src.slice(p.end));
    return { start: p.start, end: p.end + (comma ? comma[0].length : 0), text: '' };
}
function arrayText(items, propIndent, multiline) {
    if (!items.length) return '[]';
    if (!multiline) return `[${items.join(', ')}]`;
    const inner = propIndent + '    ';
    return `[\n${items.map(t => inner + t).join(',\n')}\n${propIndent}]`;
}
function entryPropIndent(e) {
    const src = S.files['data.js'].source;
    const p = e.node.properties[0];
    return p ? indentAt(src, p.start) : '';
}
function setEntryProp(e, key, text) { return propSplice('data.js', e.node, key, text); }
function locsSplice(e, models) {
    return setEntryProp(e, 'locations', arrayText(models.map(genLoc), entryPropIndent(e), true));
}
function srcsSplice(e, models) {
    return setEntryProp(e, 'sources', arrayText(models.map(genSrc), entryPropIndent(e), true));
}
function tagsSplice(e, tags) {
    return setEntryProp(e, 'tags', arrayText(tags.map(t => lit(t)), '', false));
}

// New entries continue from the newest ids (the top of the file), not the odd large ones.
function nextId() {
    let max = 0;
    const recent = [...S.entries].sort((a, b) => a.idx - b.idx).slice(0, 25);
    for (const e of recent) if (Number.isInteger(e.id) && e.id > max) max = e.id;
    let n = max + 1;
    while (S.idCounts.has(n)) n++;
    return n;
}
function entryText(fields) {
    const lines = [];
    for (const k of ENTRY_KEY_ORDER) {
        if (!(k in fields)) continue;
        const v = fields[k];
        if (k === 'locations') lines.push(`locations: ${arrayText(v.map(genLoc), '', true)}`);
        else if (k === 'sources') lines.push(`sources: ${arrayText(v.map(genSrc), '', true)}`);
        else if (k === 'tags') lines.push(`tags: ${arrayText(v.map(t => lit(t)), '', false)}`);
        else lines.push(`${k}: ${lit(v)}`);
    }
    return `{\n${lines.join(',\n')}\n}`;
}
function insertEntrySplice(text) {
    return { start: S.arr.start + 1, end: S.arr.start + 1, text: `\n${text},` };
}
function deleteEntrySplices(entries) {
    const els = S.arr.elements;
    const idxs = new Set(entries.map(e => e.idx));
    // Remove runs from the end so ranges never overlap.
    const out = [];
    const src = S.files['data.js'].source;
    [...idxs].sort((a, b) => b - a).forEach(i => out.push(removeAt(src, els, i)));
    // Adjacent deletions can overlap at shared boundaries; merge them.
    out.sort((a, b) => a.start - b.start);
    const merged = [];
    for (const s of out) {
        const last = merged[merged.length - 1];
        if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
        else merged.push({ ...s });
    }
    return merged;
}
function cloneModel(m) { return { ...m, extra: [...(m.extra || [])] }; }

/* ─── Files: open, save, cache ───────────────────────────────────── */
function loadText(name, text, handle, origin) {
    let ast;
    try { ast = parse(text); } catch (e) { toast(`${name} has a syntax error: ${e.message}`, 'err', 6000); return false; }
    S.files[name] = { source: text, original: text, ast, handle: handle || null };
    S.rev++;
    if (origin) S.origin = origin;
    return true;
}
function afterLoad(msg) {
    S.undo = []; S.redo = [];
    rebuild();
    if (S.sel != null && !S.byId.has(S.sel)) S.sel = null;
    saveCache();
    applyHash();
    render();
    if (msg) toast(msg, 'ok');
}

async function openFolder() {
    if (!window.showDirectoryPicker) { toast('This browser cannot open folders. Use Chrome or Edge, or "Open files…".', 'err', 5000); return; }
    let dir;
    try { dir = await window.showDirectoryPicker({ id: 'struggle-map', mode: 'readwrite' }); }
    catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); return; }
    await loadFromDir(dir);
}
async function jsDirOf(dir) {
    try { return await dir.getDirectoryHandle('js'); } catch (e) { /* maybe this IS the js folder */ }
    try { await dir.getFileHandle('data.js'); return dir; } catch (e) { return null; }
}
async function loadFromDir(dir) {
    const js = await jsDirOf(dir);
    if (!js) { toast('No js/data.js in that folder. Pick the StruggleMap folder.', 'err', 5000); return; }
    let n = 0;
    for (const name of FILES) {
        try {
            const h = await js.getFileHandle(name);
            if (loadText(name, await (await h.getFile()).text(), h, `folder “${dir.name}”`)) n++;
        } catch (e) { toast(`Couldn't read ${name}: ${e.message}`, 'err'); }
    }
    S.dir = dir;
    idbSet('dir', dir).catch(() => { });
    afterLoad(`Opened ${n} file(s) from “${dir.name}”`);
}
async function openFiles() {
    if (!window.showOpenFilePicker) { $('#fileInput').click(); return; }
    try {
        const hs = await window.showOpenFilePicker({ multiple: true, types: [{ description: 'JavaScript', accept: { 'text/javascript': ['.js'] } }] });
        let n = 0;
        for (const h of hs) {
            if (!FILES.includes(h.name)) { toast(`Skipped ${h.name} (expected data.js or locations.js)`); continue; }
            if (loadText(h.name, await (await h.getFile()).text(), h, 'opened files')) n++;
        }
        afterLoad(`Opened ${n} file(s)`);
    } catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); }
}
async function loadFileObjects(list) {
    let n = 0;
    for (const f of list) {
        if (!FILES.includes(f.name)) { toast(`Skipped ${f.name}`); continue; }
        if (loadText(f.name, await f.text(), null, 'dropped files')) n++;
    }
    if (n) afterLoad(`Loaded ${n} file(s). Use Download to save them.`);
}
async function pull(urls, origin) {
    const got = {};
    const errs = [];
    await Promise.all(FILES.map(async name => {
        try {
            const r = await fetch(urls[name], { cache: 'no-store' });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            got[name] = await r.text();
        } catch (e) { errs.push(`${name}: ${e.message}`); }
    }));
    if (!Object.keys(got).length) { toast(`Couldn't load: ${errs.join('; ')}`, 'err', 6000); return false; }
    for (const [name, text] of Object.entries(got)) loadText(name, text, null, origin);
    try { localStorage.setItem(LAST_PULL_KEY, JSON.stringify({ at: Date.now(), urls })); } catch (e) { }
    afterLoad(`Loaded ${Object.keys(got).length} file(s) from ${origin}${errs.length ? ` (${errs.length} failed)` : ''}`);
    return true;
}
function siteUrls(base) {
    base = base.replace(/\/$/, '');
    return { 'data.js': `${base}/js/data.js`, 'locations.js': `${base}/js/locations.js` };
}
async function pullSite() {
    const sameOrigin = /^https?:/.test(location.protocol) && !/github\.io$/.test(location.hostname);
    const base = sameOrigin ? new URL('..', location.href).href : SITE;
    return pull(siteUrls(base), sameOrigin ? 'this site' : 'the live site');
}
function pullCustom() {
    const base = prompt('Site address (data is read from <address>/js/data.js and /js/locations.js):', SITE);
    if (base) pull(siteUrls(base.trim()), base.trim());
}

const changedFiles = () => FILES.filter(n => S.files[n] && S.files[n].source !== S.files[n].original);
async function ensureWritable(handle) {
    if (!handle.queryPermission) return true;
    if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
    return await handle.requestPermission({ mode: 'readwrite' }) === 'granted';
}
async function save() {
    const names = changedFiles();
    if (!names.length) { toast('Nothing to save'); return; }
    const missing = names.filter(n => !S.files[n].handle);
    if (missing.length) {
        toast(`${missing.join(', ')} weren't opened from your computer, so they can't be saved in place. Downloading instead.`, '', 5000);
        download(missing);
    }
    let ok = 0;
    for (const n of names.filter(x => S.files[x].handle)) {
        const f = S.files[n];
        try {
            if (!await ensureWritable(f.handle)) throw new Error('permission denied');
            const w = await f.handle.createWritable();
            await w.write(f.source); await w.close();
            f.original = f.source; ok++; S.rev++;
        } catch (e) { toast(`Saving ${n} failed: ${e.message}`, 'err', 6000); }
    }
    if (ok) { if (!changedFiles().length) bannerNote = null; toast(`Saved ${ok} file(s)`, 'ok'); saveCache(); render(); }
}
function download(names = FILES.filter(n => S.files[n])) {
    for (const n of names) {
        const url = URL.createObjectURL(new Blob([S.files[n].source], { type: 'text/javascript' }));
        const a = Object.assign(document.createElement('a'), { href: url, download: n });
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
    }
}

function saveCache() {
    try {
        const files = {};
        for (const n of FILES) if (S.files[n]) files[n] = { source: S.files[n].source, original: S.files[n].original };
        localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), origin: S.origin, files }));
    } catch (e) { /* quota: not fatal */ }
}
function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; } }
function discardChanges() {
    if (!confirm('Throw away every unsaved change and go back to the files as they were opened?')) return;
    const before = {};
    for (const n of changedFiles()) { before[n] = S.files[n].source; }
    bannerNote = null;
    commit('Discard all changes', Object.fromEntries(Object.keys(before).map(n => [n, { source: S.files[n].original }])));
    closeModal();
}

// Folder handle survives reloads in IndexedDB (permission is asked again on use).
function idb() {
    return new Promise((res, rej) => {
        const r = indexedDB.open('sm-editor', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
}
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function reconnectFolder() {
    const dir = await idbGet('dir').catch(() => null);
    if (!dir) return openFolder();
    try {
        if (await dir.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
        const js = await jsDirOf(dir);
        if (!js) return;
        // Keep the current (possibly edited) text, just attach the handles.
        for (const name of FILES) {
            const h = await js.getFileHandle(name).catch(() => null);
            if (!h) continue;
            if (S.files[name]) {
                const disk = await (await h.getFile()).text();
                S.files[name].handle = h;
                if (disk !== S.files[name].original) {
                    if (S.files[name].source === S.files[name].original) { loadText(name, disk, h); }
                    else toast(`${name} changed on disk since your edits started; saving will overwrite it.`, '', 6000);
                }
            } else loadText(name, await (await h.getFile()).text(), h);
        }
        S.dir = dir; S.origin = `folder “${dir.name}”`;
        rebuild(); render();
        toast(`Connected to “${dir.name}”. Save writes straight to it.`, 'ok');
    } catch (e) { toast(e.message, 'err'); }
}

/* ─── Shell rendering ─────────────────────────────────────────────── */
function render() {
    renderTopbar();
    renderBanner();
    renderTabs();
    const v = $('#view');
    if (!S.files['data.js'] && !S.files['locations.js']) { renderWelcome(v); return; }
    ({ entries: renderEntries, disputes: renderDisputes, locations: renderLocations, problems: renderProblems, source: renderSource })[S.tab](v);
    writeHash();
}
function renderTopbar() {
    const chips = FILES.map(n => {
        const f = S.files[n];
        if (!f) return `<span class="chip off" title="Not loaded">${n}</span>`;
        const dirty = f.source !== f.original;
        const what = n === 'data.js' ? `${S.entries.length} entries` : `${S.loc.list.length} places`;
        return `<span class="chip ${dirty ? 'dirty' : ''}" title="${f.handle ? 'Saves in place' : 'Read-only copy: use Download'}">${dirty ? '● ' : ''}${n}<small>${what}${f.handle ? '' : ' · copy'}</small></span>`;
    }).join('');
    $('#fileChips').innerHTML = chips;
    const changed = changedFiles();
    const nChanges = countChanges();
    $('#changesCount').textContent = nChanges;
    $('#changesBtn').disabled = !changed.length;
    $('#saveBtn').disabled = !changed.length;
    $('#downloadBtn').disabled = !Object.keys(S.files).length;
    $('#undoBtn').disabled = !S.undo.length;
    $('#redoBtn').disabled = !S.redo.length;
    $('#undoBtn').title = S.undo.length ? `Undo: ${S.undo[S.undo.length - 1].label} (Ctrl+Z)` : 'Undo (Ctrl+Z)';
    $('#redoBtn').title = S.redo.length ? `Redo: ${S.redo[S.redo.length - 1].label} (Ctrl+Shift+Z)` : 'Redo';
    document.title = (changed.length ? '● ' : '') + 'Struggle Map · Data Editor';
}
let bannerNote = null;
function renderBanner() {
    const b = $('#banner');
    const loaded = Object.keys(S.files).length;
    let html = '';
    if (bannerNote) html = bannerNote;
    else if (loaded && FILES.some(n => S.files[n] && !S.files[n].handle) && window.showDirectoryPicker) {
        html = `Editing a copy from ${esc(S.origin || 'the site')}. <button class="link" data-act="reconnect">Connect your StruggleMap folder</button> to save straight to the files, or use Download.`;
    }
    b.innerHTML = html ? `<span>${html}</span><button class="icon-btn small" data-act="banner-close" title="Hide">×</button>` : '';
    b.classList.toggle('hidden', !html);
}
function renderTabs() {
    $$('#tabs [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === S.tab));
    const loaded = !!S.files['data.js'];
    $('#tabCountEntries').textContent = loaded ? S.entries.length : '';
    $('#tabCountDisputes').textContent = loaded ? S.disputes.length : '';
    $('#tabCountLocations').textContent = S.files['locations.js'] ? S.loc.list.length : '';
    const errs = S.problems.filter(p => p.level === 'error').length;
    const pc = $('#tabCountProblems');
    pc.textContent = loaded ? (errs ? `${errs} err · ${S.problems.length - errs}` : S.problems.length) : '';
    pc.classList.toggle('bad', errs > 0);
}
function renderWelcome(v) {
    const cache = readCache();
    const http = /^https?:/.test(location.protocol);
    v.innerHTML = `
    <div class="welcome">
      <h1>Struggle Map <span>Data Editor</span></h1>
      <p>Edit <code>js/data.js</code> and <code>js/locations.js</code> without touching code. Changes are spliced into the files in place, so formatting, comments and location references stay as they are.</p>
      <div class="welcome-actions">
        ${window.showDirectoryPicker ? `<button class="btn primary big" data-act="open-folder">Open StruggleMap folder<small>Edit and save straight to the files</small></button>` : ''}
        <button class="btn big" data-act="pull-site">Load from ${http ? 'this site' : 'the live site'}<small>Read the current data, then download or connect a folder to save</small></button>
        <button class="btn big" data-act="open-files">Open files…<small>data.js and locations.js</small></button>
      </div>
      ${cache ? `<div class="card restore"><b>Last session</b> from ${new Date(cache.at).toLocaleString()} (${esc(cache.origin || '')})
         <button class="btn" data-act="restore-cache">Restore it</button></div>` : ''}
      <p class="muted">You can also drop data.js and locations.js anywhere on this page.</p>
    </div>`;
}

/* ─── Modals ──────────────────────────────────────────────────────── */
function openModal(html, cls = '') {
    closeModal();
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal ${cls}"><div class="modal-backdrop" data-act="modal-close"></div><div class="modal-card" role="dialog" aria-modal="true">${html}</div></div>`;
    const first = root.querySelector('input, select, textarea, button.primary');
    if (first) setTimeout(() => first.focus(), 30);
    return root.querySelector('.modal-card');
}
function closeModal() {
    if (mapState.map) { mapState.map.remove(); mapState.map = null; }
    $('#modalRoot').innerHTML = '';
}

/* ─── Entries view ────────────────────────────────────────────────── */
const FLAGS = [
    ['problems', 'Has problems'], ['errors', 'Errors'], ['raw', 'Raw coords'], ['noloc', 'No location'],
    ['ongoing', 'Ongoing'], ['upcoming', 'Upcoming'], ['supporters', 'Supporters wanted'], ['noadd', 'No adddate'],
    ['recent', 'Added last 7 days'],
];
function entryMatches(e, f) {
    const v = e.v;
    if (f.type && v.type !== f.type) return false;
    if (f.state) {
        const st = new Set([v.state, ...e.locs.map(l => l.state)].filter(Boolean));
        if (!st.has(f.state)) return false;
    }
    if (f.dispute && String(v.actionId) !== f.dispute) return false;
    for (const fl of f.flags) {
        if (fl === 'problems' && !e.problems.length) return false;
        if (fl === 'errors' && !e.problems.some(p => p.level === 'error')) return false;
        if (fl === 'raw' && !e.locs.some(l => l.rawCoords)) return false;
        if (fl === 'noloc' && (e.locs.length || e.locsOpaque)) return false;
        if (fl === 'ongoing' && v.endDate) return false;
        if (fl === 'upcoming' && !(v.startDate > today())) return false;
        if (fl === 'supporters' && !e.tags.some(t => normTag(t) === HIGHLIGHT_TAG)) return false;
        if (fl === 'noadd' && v.adddate) return false;
        if (fl === 'recent' && !(v.adddate && daysSince(v.adddate) <= 7)) return false;
    }
    if (f.q) {
        const q = f.q.toLowerCase().trim();
        if (/^\d+$/.test(q) && String(v.id) === q) return true;
        return q.split(/\s+/).every(w => e.hay.includes(w));
    }
    return true;
}
function sortedEntries() {
    const list = S.entries.filter(e => entryMatches(e, S.f));
    const by = {
        start: (a, b) => String(b.v.startDate || '').localeCompare(String(a.v.startDate || '')) || (b.id || 0) - (a.id || 0),
        added: (a, b) => String(b.v.adddate || '').localeCompare(String(a.v.adddate || '')) || (b.id || 0) - (a.id || 0),
        id: (a, b) => (b.id || 0) - (a.id || 0),
        file: (a, b) => a.idx - b.idx,
        title: (a, b) => a.title.localeCompare(b.title),
        problems: (a, b) => b.problems.length - a.problems.length || (b.id || 0) - (a.id || 0),
    }[S.f.sort] || ((a, b) => a.idx - b.idx);
    return list.sort(by);
}
let listCache = [];
function renderEntries(v) {
    if (!S.files['data.js']) { v.innerHTML = `<div class="empty">data.js isn't loaded.</div>`; return; }
    const keepScroll = $('#entryList')?.scrollTop ?? 0;
    const keepFocus = rememberFocus();
    listCache = sortedEntries();
    const unions = [...new Set(S.entries.map(e => e.v.union).filter(Boolean))].sort();
    v.innerHTML = `
    <div class="split">
      <section class="pane list-pane">
        <div class="toolbar">
          <input type="search" id="entrySearch" placeholder="Search title, union, place, tag, id…  ( / )" value="${esc(S.f.q)}" data-focus="entrySearch">
          <button class="btn primary" data-act="new-entry" title="New entry (Alt+N)">+ New</button>
        </div>
        <div class="toolbar wrap">
          <select id="fType" title="Type"><option value="">All types</option>${TYPES.map(([k, l]) => `<option value="${k}" ${S.f.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select id="fState" title="State"><option value="">All states</option>${STATES.map(s => `<option ${S.f.state === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          <select id="fSort" title="Sort">
            ${[['start', 'Newest date'], ['added', 'Recently added'], ['id', 'Highest id'], ['file', 'File order'], ['title', 'Title A–Z'], ['problems', 'Most problems']].map(([k, l]) => `<option value="${k}" ${S.f.sort === k ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
          ${S.f.dispute ? `<span class="pill on">Dispute: ${esc(S.f.dispute)} <button class="x" data-act="clear-dispute" title="Show all">×</button></span>` : ''}
        </div>
        <div class="flags">${FLAGS.map(([k, l]) => `<button class="pill ${S.f.flags.has(k) ? 'on' : ''}" data-flag="${k}">${l}</button>`).join('')}</div>
        <div class="list-head"><label class="chk"><input type="checkbox" id="selAll" ${listCache.length && listCache.every(e => S.multi.has(e.id)) ? 'checked' : ''}> <span>${listCache.length} of ${S.entries.length}</span></label>
          ${S.multi.size ? `<span class="bulk">${S.multi.size} selected · <button class="link" data-act="bulk-edit">Edit…</button> · <button class="link" data-act="bulk-tag">Add tag…</button> · <button class="link danger" data-act="bulk-delete">Delete</button> · <button class="link" data-act="bulk-clear">Clear</button></span>` : ''}
        </div>
        <div class="vlist" id="entryList" tabindex="0"><div class="vlist-spacer" style="height:${listCache.length * ROW_H}px"></div><div class="vlist-rows" id="entryRows"></div></div>
      </section>
      <section class="pane form-pane" id="formPane"></section>
    </div>
    <datalist id="dlUnions">${unions.map(u => `<option value="${esc(u)}">`).join('')}</datalist>`;
    const list = $('#entryList');
    list.scrollTop = keepScroll;
    list.addEventListener('scroll', () => requestAnimationFrame(drawRows));
    drawRows();
    renderForm();
    restoreFocus(keepFocus);
}
function drawRows() {
    const list = $('#entryList'), rows = $('#entryRows');
    if (!list || !rows) return;
    const first = Math.max(0, Math.floor(list.scrollTop / ROW_H) - 6);
    const last = Math.min(listCache.length, first + Math.ceil(list.clientHeight / ROW_H) + 14);
    let html = '';
    for (let i = first; i < last; i++) {
        const e = listCache[i];
        const v = e.v;
        const errs = e.problems.filter(p => p.level === 'error').length;
        const warns = e.problems.length - errs;
        const sup = e.tags.some(t => normTag(t) === HIGHLIGHT_TAG);
        html += `<div class="row ${S.sel === e.id ? 'sel' : ''} ${S.multi.has(e.id) ? 'multi' : ''}" style="top:${i * ROW_H}px" data-id="${esc(e.id)}">
          <input type="checkbox" class="rowchk" ${S.multi.has(e.id) ? 'checked' : ''} title="Select for bulk edit">
          ${typeIcon(v.type)}
          <div class="row-main"><div class="row-title">${esc(e.title || '(untitled)')}</div>
          <div class="row-meta">#${esc(v.id)} · ${esc(fmtDate(v.startDate))} · ${esc(v.union || '—')}${v.state ? ' · ' + esc(v.state) : ''}${!v.endDate ? ' · <span class="ongoing">ongoing</span>' : ''}</div></div>
          <div class="row-badges">${sup ? '<span class="b sup" title="Supporters wanted">★</span>' : ''}${e.locs.some(l => l.rawCoords) ? '<span class="b raw" title="Raw coordinates">⌖</span>' : ''}${errs ? `<span class="b err" title="${errs} error(s)">${errs}</span>` : ''}${warns ? `<span class="b warn" title="${warns} warning(s)">${warns}</span>` : ''}</div>
        </div>`;
    }
    rows.innerHTML = html;
}
function scrollEntryIntoView(id) {
    const i = listCache.findIndex(e => e.id === id);
    const list = $('#entryList');
    if (i < 0 || !list) return;
    const top = i * ROW_H;
    if (top < list.scrollTop || top + ROW_H > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 2 + ROW_H / 2;
    drawRows();
}
function selectEntry(id, opts = {}) {
    S.sel = id;
    if (S.tab !== 'entries') { S.tab = 'entries'; render(); }
    else { drawRows(); renderForm(); writeHash(); }
    if (opts.scroll !== false) scrollEntryIntoView(id);
    if (opts.field) setTimeout(() => { const el = $(`[data-field="${opts.field}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }, 50);
}

function rememberFocus() {
    const a = document.activeElement;
    if (!a || !a.dataset || !a.dataset.focus) return null;
    return { key: a.dataset.focus, s: a.selectionStart, e: a.selectionEnd, scroll: $('#formPane')?.scrollTop };
}
function restoreFocus(f) {
    if (!f) return;
    const el = $(`[data-focus="${CSS.escape(f.key)}"]`);
    if (!el) return;
    el.focus({ preventScroll: true });
    try { if (f.s != null) el.setSelectionRange(f.s, f.e); } catch (e) { }
}

/* ─── Entry form ──────────────────────────────────────────────────── */
function curEntry() { return S.sel != null ? S.byId.get(S.sel) : null; }
function renderForm() {
    const pane = $('#formPane');
    if (!pane) return;
    const e = curEntry();
    const scroll = pane.scrollTop;
    const focus = rememberFocus();
    if (!e) {
        pane.innerHTML = `<div class="empty"><p>Pick an entry on the left, or</p><button class="btn primary" data-act="new-entry">+ Add a new entry</button>
          <p class="muted small">Tip: use “Add update” on an entry to start a new entry for the same dispute with its details filled in.</p></div>`;
        return;
    }
    const v = e.v;
    const d = S.disputeById.get(String(v.actionId ?? ''));
    const dupId = S.idCounts.get(v.id) > 1;
    const probs = e.problems;
    const field = (key, label, input, extra = '', cls = '') => `<label class="field ${cls} ${probs.some(p => p.field === key) ? 'has-problem' : ''}" data-field="${key}"><span class="lbl">${label}${extra}</span>${input}</label>`;
    const txt = (key, val, attrs = '') => `<input type="text" data-k="${key}" data-focus="f-${key}" value="${esc(val ?? '')}" ${attrs}>`;
    const actionIds = S.disputes.map(x => x.actionId).filter(Boolean);
    pane.innerHTML = `
    <div class="form-head">
      ${typeIcon(v.type)}
      <div class="fh-main"><h2>${esc(e.title || '(untitled)')}</h2>
        <div class="muted small">Entry #${esc(v.id)}${dupId ? ' <span class="b err">duplicate id</span>' : ''} · data.js line ${e.line}${v.adddate ? ` · added ${esc(fmtDate(v.adddate))}` : ''}</div></div>
      <div class="fh-actions">
        <button class="btn" data-act="add-update" title="New entry for the same dispute, with union, place and details copied">+ Add update</button>
        <button class="btn" data-act="duplicate" title="Copy this entry">Duplicate</button>
        <a class="btn" href="${SITE}/d/${encodeURIComponent(v.actionId || '')}/" target="_blank" rel="noopener" title="Open this dispute on the live map">View ↗</a>
        <button class="btn" data-act="goto-source" title="Show in the Source view">Source</button>
        <button class="btn danger" data-act="delete-entry">Delete</button>
      </div>
    </div>
    ${probs.length ? `<div class="problems-box">${probs.map(p => `<div class="prob ${p.level}"><span>${p.level === 'error' ? '✖' : '⚠'}</span> ${esc(p.msg)}</div>`).join('')}</div>` : ''}
    <div class="form-grid">
      ${field('title', 'Title', txt('title', v.title), '', 'wide')}
      ${field('actionId', 'Dispute (actionId)', `<input type="text" data-k="actionId" data-focus="f-actionId" list="dlActionIds" value="${esc(v.actionId ?? '')}" spellcheck="false">`,
        d && d.entries.length > 1 ? ` <button class="link small" data-act="filter-dispute">${d.entries.length} entries</button>` : '', 'span2')}
      ${field('type', 'Type', `<select data-k="type" data-focus="f-type">${TYPES.map(([k, l, i]) => `<option value="${k}" ${v.type === k ? 'selected' : ''}>${i} ${l}</option>`).join('')}${v.type && !TYPE_INFO[v.type] ? `<option selected value="${esc(v.type)}">${esc(v.type)} (unknown)</option>` : ''}</select>`)}
      ${field('union', 'Union', `<input type="text" data-k="union" data-focus="f-union" list="dlUnions" value="${esc(v.union ?? '')}">`)}
      ${field('industry', 'Industry', `<input type="text" data-k="industry" data-focus="f-industry" list="dlIndustries" value="${esc(v.industry ?? '')}">`)}
      ${field('startDate', 'Start date', `<input type="date" data-k="startDate" data-focus="f-startDate" value="${esc(ISO.test(v.startDate || '') ? v.startDate : '')}">`)}
      ${field('endDate', 'End date', `<input type="date" data-k="endDate" data-focus="f-endDate" value="${esc(ISO.test(v.endDate || '') ? v.endDate : '')}" ${v.endDate ? '' : 'disabled'}>`,
        `<span class="spacer"></span><span class="chk small"><input type="checkbox" data-act="toggle-ongoing" ${v.endDate ? '' : 'checked'}> Ongoing</span>`)}
      ${field('workers', 'Workers', `<input type="number" min="0" step="1" data-k="workers" data-focus="f-workers" value="${v.workers ?? ''}" placeholder="Unknown">`)}
      ${field('state', 'State', `<select data-k="state" data-focus="f-state"><option value="">—</option>${STATES.map(s => `<option ${v.state === s ? 'selected' : ''}>${s}</option>`).join('')}${v.state && !STATES.includes(v.state) ? `<option selected>${esc(v.state)}</option>` : ''}</select>`)}
      ${field('adddate', 'Added', `<div class="inline"><input type="date" data-k="adddate" data-focus="f-adddate" value="${esc(ISO.test(v.adddate || '') ? v.adddate : '')}"><button class="btn small" data-act="adddate-today">Today</button></div>`)}
      ${field('id', 'Id', `<div class="inline"><input type="number" data-k="id" data-focus="f-id" value="${esc(v.id ?? '')}">${dupId ? `<button class="btn small" data-act="fix-id">Use ${nextId()}</button>` : ''}</div>`)}
      <label class="field wide ${probs.some(p => p.field === 'description') ? 'has-problem' : ''}" data-field="description"><span class="lbl">Description <span class="muted small">${String(v.description || '').length} chars</span></span>
        <textarea data-k="description" data-focus="f-description" rows="5">${esc(v.description ?? '')}</textarea></label>
    </div>
    <datalist id="dlActionIds">${actionIds.map(a => `<option value="${esc(a)}">`).join('')}</datalist>
    <datalist id="dlIndustries">${[...new Set(S.entries.map(x => x.v.industry).filter(Boolean))].sort().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    ${renderLocsSection(e)}
    ${renderSrcsSection(e)}
    ${renderTagsSection(e)}
    ${renderExtraSection(e)}
    ${d && d.entries.length > 1 ? renderTimeline(d, e) : ''}`;
    pane.scrollTop = scroll;
    restoreFocus(focus);
    autosize($('textarea[data-k="description"]', pane));
}
function autosize(t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(600, t.scrollHeight + 4) + 'px'; }

function renderLocsSection(e) {
    const probs = e.problems.filter(p => p.field === 'locations');
    if (e.locsOpaque) return `<section class="fsec" data-field="locations"><h3>Locations</h3><p class="muted">This entry's locations are a single expression (<code>${esc(e.locsOpaque)}</code>). Edit it in the Source view.</p></section>`;
    return `<section class="fsec ${probs.length ? 'has-problem' : ''}" data-field="locations"><h3>Locations <span class="count">${e.locs.length}</span>
      <span class="spacer"></span><button class="btn small" data-act="loc-add">+ Add place</button></h3>
      ${e.locs.map((l, i) => {
        const item = l.locId ? S.loc.byId.get(l.locId) : null;
        const badge = item ? `<span class="ref" title="${esc(item.ref)}">${esc(item.varName)}${item.path.length > 1 ? '.' + esc(item.path[0]) : ''} · ${esc(item.key)}</span>`
            : l.rawCoords ? `<span class="ref raw" title="Coordinates typed into data.js">raw ${l.lat?.toFixed?.(4)}, ${l.lng?.toFixed?.(4)}</span>`
                : l.latExpr ? `<span class="ref bad" title="${esc(l.latExpr)}">unresolved ref</span>` : '';
        if (l.spread) return `<div class="loc-card spread" data-i="${i}">
          <div class="loc-top"><span class="ref" title="${esc(l.raw)}">${esc(l.raw.length > 60 ? l.raw.slice(0, 60) + '…' : l.raw)}</span>
            <span class="muted small">${l.items.length} places, written as code</span><span class="spacer"></span>
            <button class="icon-btn small" data-act="loc-up" title="Move up" ${i ? '' : 'disabled'}>↑</button>
            <button class="icon-btn small" data-act="loc-down" title="Move down" ${i < e.locs.length - 1 ? '' : 'disabled'}>↓</button>
            <button class="icon-btn small danger" data-act="loc-del" title="Remove">×</button></div>
          <div class="muted small spread-list">${l.items.slice(0, 12).map(x => esc(x?.name || x?.city || '?')).join(' · ')}${l.items.length > 12 ? ` · +${l.items.length - 12} more` : ''}</div>
          <div class="muted small">Edit this one in the <button class="link" data-act="goto-source">Source</button> view.</div></div>`;
        const hasEvent = l.event || l.date || l.time || l.endTime;
        return `<div class="loc-card" data-i="${i}">
          <div class="loc-top">${badge}
            <span class="spacer"></span>
            <button class="btn small" data-act="loc-pick" title="Choose a place from locations.js">Place…</button>
            <button class="btn small" data-act="loc-map" title="Pick coordinates on a map">Map…</button>
            ${l.rawCoords ? `<button class="btn small accent" data-act="loc-save" title="Add these coordinates to locations.js and reference them">Save to locations.js</button>` : ''}
            <button class="icon-btn small" data-act="loc-up" title="Move up" ${i ? '' : 'disabled'}>↑</button>
            <button class="icon-btn small" data-act="loc-down" title="Move down" ${i < e.locs.length - 1 ? '' : 'disabled'}>↓</button>
            <button class="icon-btn small danger" data-act="loc-del" title="Remove">×</button>
          </div>
          <div class="loc-grid">
            <label class="field wide"><span class="lbl">Name shown</span><input type="text" data-l="name" data-focus="l${i}-name" value="${esc(l.name)}"></label>
            <label class="field"><span class="lbl">City</span><input type="text" data-l="city" data-focus="l${i}-city" value="${esc(l.city)}"></label>
            <label class="field"><span class="lbl">State</span><select data-l="state" data-focus="l${i}-state"><option value="">—</option>${STATES.map(s => `<option ${l.state === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
          </div>
          <details class="loc-event" ${hasEvent ? 'open' : ''}><summary>Event time ${hasEvent ? `<span class="muted small">${esc([l.event, fmtDate(l.date), l.time && l.time + (l.endTime ? '–' + l.endTime : '')].filter(Boolean).join(' · '))}</span>` : '<span class="muted small">for a rally, picket or protest</span>'}</summary>
            <div class="loc-grid">
              <label class="field wide"><span class="lbl">Event</span><input type="text" data-l="event" data-focus="l${i}-event" value="${esc(l.event)}" placeholder="Rally, March, Picket…" list="dlEvents"></label>
              <label class="field"><span class="lbl">Date</span><input type="date" data-l="date" data-focus="l${i}-date" value="${esc(l.date)}"></label>
              <label class="field"><span class="lbl">Start</span><input type="time" data-l="time" data-focus="l${i}-time" value="${esc(l.time)}"></label>
              <label class="field"><span class="lbl">End</span><input type="time" data-l="endTime" data-focus="l${i}-endTime" value="${esc(l.endTime)}"></label>
            </div>
          </details>
        </div>`;
    }).join('')}
      <datalist id="dlEvents">${['Rally', 'March', 'Picket', 'Protest', 'Rally and march', 'Walk-off and rally', 'Snap rally', 'Community BBQ', 'Read-in / picnic'].map(x => `<option value="${x}">`).join('')}</datalist>
    </section>`;
}
function renderSrcsSection(e) {
    return `<section class="fsec" data-field="sources"><h3>Sources <span class="count">${e.srcs.length}</span><span class="spacer"></span><button class="btn small" data-act="src-add">+ Add source</button></h3>
      ${e.srcs.map((s, i) => s.opaque ? `<div class="src-row" data-i="${i}"><code>${esc(s.raw)}</code><button class="icon-btn small danger" data-act="src-del">×</button></div>` : `
        <div class="src-row" data-i="${i}">
          <input type="text" class="src-name" data-s="name" data-focus="s${i}-name" value="${esc(s.name)}" placeholder="Name, e.g. ABC News – headline">
          <input type="url" class="src-url" data-s="url" data-focus="s${i}-url" value="${esc(s.url)}" placeholder="https://…">
          ${s.url ? `<a class="icon-btn small" href="${esc(s.url)}" target="_blank" rel="noopener" title="Open">↗</a>` : ''}
          ${s.archive ? `<a class="icon-btn small" href="${esc(s.archive)}" target="_blank" rel="noopener" title="Archived copy">⟲</a>` : ''}
          <button class="icon-btn small" data-act="src-up" ${i ? '' : 'disabled'} title="Move up">↑</button>
          <button class="icon-btn small danger" data-act="src-del" title="Remove">×</button>
        </div>`).join('')}
      ${!e.srcs.length ? `<p class="muted small">Paste a link into a new source and the name fills itself in from the site.</p>` : ''}
    </section>`;
}
function renderTagsSection(e) {
    const all = new Map();
    for (const x of S.entries) for (const t of x.tags) all.set(t, (all.get(t) || 0) + 1);
    const sup = e.tags.some(t => normTag(t) === HIGHLIGHT_TAG);
    return `<section class="fsec" data-field="tags"><h3>Tags <span class="count">${e.tags.length}</span><span class="spacer"></span>
      <button class="btn small ${sup ? 'on' : ''}" data-act="toggle-supporters" title="Highlights the entry on the map">★ Supporters wanted</button></h3>
      <div class="tags">${e.tags.map((t, i) => `<span class="tag ${normTag(t) === HIGHLIGHT_TAG ? 'sup' : ''}">${esc(t)}<button class="x" data-act="tag-del" data-i="${i}" title="Remove">×</button></span>`).join('')}
        <input type="text" id="tagInput" data-focus="tagInput" placeholder="Add tag…" list="dlTags"></div>
      <datalist id="dlTags">${[...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, 300).map(([t]) => `<option value="${esc(t)}">`).join('')}</datalist>
    </section>`;
}
function renderExtraSection(e) {
    const extra = [...e.props.keys()].filter(k => !ENTRY_KEY_ORDER.includes(k) || k === 'see_also');
    const src = S.files['data.js'].source;
    return `<details class="fsec more"><summary>More fields ${extra.length ? `<span class="count">${extra.length}</span>` : ''}</summary>
      <p class="muted small">Other fields as raw JavaScript (strings need quotes). Useful for <code>see_also</code>, <code>startTime</code>/<code>endTime</code> or fixing odd fields.</p>
      ${extra.map(k => { const p = e.props.get(k); return `<div class="raw-row" data-key="${esc(k)}"><code class="k">${esc(k)}</code><input type="text" data-raw="${esc(k)}" data-focus="r-${esc(k)}" value="${esc(src.slice(p.value.start, p.value.end))}" spellcheck="false"><button class="icon-btn small danger" data-act="raw-del" title="Remove field">×</button></div>`; }).join('')}
      <div class="raw-row"><input type="text" id="rawNewKey" placeholder="field" spellcheck="false"><input type="text" id="rawNewVal" placeholder='value, e.g. "14:00"' spellcheck="false"><button class="btn small" data-act="raw-add">Add field</button></div>
    </details>`;
}
function renderTimeline(d, e) {
    return `<section class="fsec timeline"><h3>Dispute timeline <span class="count">${d.entries.length}</span>
      <span class="spacer"></span><span class="status s-${d.status}">${d.status}${d.status === 'stale' ? ` · ${d.staleDays}d` : ''}</span></h3>
      <ol>${d.entries.map(x => `<li class="${x === e ? 'cur' : ''}" data-goto="${esc(x.id)}">${typeIcon(x.v.type)}<span class="tl-date">${esc(fmtDate(x.v.startDate))}</span><span class="tl-title">${esc(x.title)}</span><span class="muted small">#${esc(x.id)}</span></li>`).join('')}</ol>
    </section>`;
}

// Read a form control's value as the literal text for data.js
function fieldText(key, el) {
    const val = el.value;
    if (key === 'workers' || key === 'id') return val.trim() === '' ? (key === 'workers' ? 'null' : null) : String(Math.round(+val));
    return lit(val);
}
function onFormChange(ev) {
    const e = curEntry();
    if (!e) return;
    const el = ev.target;
    if (el.dataset.k) {
        const key = el.dataset.k;
        const text = fieldText(key, el);
        if (text == null) return;
        if (key === 'id' && +el.value !== e.id && S.idCounts.has(+el.value)) toast(`Id ${el.value} is already used by another entry`, 'err');
        const old = e.props.get(key);
        const oldText = old ? S.files['data.js'].source.slice(old.value.start, old.value.end) : null;
        if (oldText === text) return;
        const newSel = key === 'id' ? +el.value : S.sel;
        commit(`Edit ${key} of #${e.id}`, { 'data.js': [setEntryProp(e, key, text)] }, { select: newSel });
        return;
    }
    if (el.dataset.l) {
        const i = +el.closest('.loc-card').dataset.i;
        const models = e.locs.map(cloneModel);
        models[i][el.dataset.l] = el.value;
        models[i].dirty = true;
        commit(`Edit location ${i + 1} of #${e.id}`, { 'data.js': [locsSplice(e, models)] });
        return;
    }
    if (el.dataset.s) {
        const i = +el.closest('.src-row').dataset.i;
        const models = e.srcs.map(cloneModel);
        models[i][el.dataset.s] = el.value.trim();
        if (el.dataset.s === 'url' && !models[i].name && el.value) models[i].name = nameFromUrl(el.value);
        models[i].dirty = true;
        commit(`Edit source ${i + 1} of #${e.id}`, { 'data.js': [srcsSplice(e, models)] });
        return;
    }
    if (el.dataset.raw) {
        const key = el.dataset.raw;
        try { acorn.parseExpressionAt(el.value, 0, { ecmaVersion: 2022 }); }
        catch (err) { toast(`${key}: not valid JavaScript (${err.message})`, 'err'); return; }
        commit(`Edit ${key} of #${e.id}`, { 'data.js': [setEntryProp(e, key, el.value.trim())] });
    }
}
function nameFromUrl(u) {
    try {
        const h = new URL(u).hostname.replace(/^www\./, '');
        const known = { 'abc.net.au': 'ABC News', 'facebook.com': 'Facebook', 'instagram.com': 'Instagram', 'reddit.com': 'Reddit', 'disputesreport.substack.com': 'Disputes Report', 'greenleft.org.au': 'Green Left', 'solidarity.net.au': 'Solidarity', 'wsws.org': 'WSWS', 'fwc.gov.au': 'Fair Work Commission', 'newshub.medianet.com.au': 'Medianet', 'bsky.app': 'Bluesky', 'onnotice.com.au': 'OnNotice', 'theguardian.com': 'The Guardian' };
        return known[h] || Object.entries(known).find(([k]) => h.endsWith('.' + k))?.[1] || h;
    } catch (e) { return ''; }
}

function newEntryFields(base, mode) {
    const f = { id: nextId() };
    if (mode === 'update' || mode === 'duplicate') {
        const v = base.v;
        Object.assign(f, {
            actionId: v.actionId ?? '', title: mode === 'duplicate' ? `${v.title} (copy)` : '',
            union: v.union ?? '', industry: v.industry ?? '', type: mode === 'update' ? 'update' : v.type,
            startDate: mode === 'update' ? today() : v.startDate ?? '', endDate: mode === 'update' ? '' : v.endDate ?? '',
            workers: v.workers ?? null,
        });
        if (v.state) f.state = v.state;
        f.adddate = today();
        f.description = mode === 'duplicate' ? v.description ?? '' : '';
        // Copy places but not their rally times (those belong to the old entry).
        f.locations = base.locs.map(l => {
            const m = cloneModel(l);
            if (mode === 'update' && (m.event || m.date || m.time || m.endTime)) { m.event = m.date = m.time = m.endTime = ''; m.dirty = true; }
            return m;
        });
        f.sources = mode === 'duplicate' ? base.srcs.map(cloneModel) : [];
        f.tags = [...base.tags];
    } else {
        Object.assign(f, { actionId: '', title: '', union: '', industry: '', type: 'strike', startDate: today(), endDate: '', workers: null, adddate: today(), description: '', locations: [], sources: [], tags: ['labour union'] });
    }
    return f;
}
function addEntry(mode) {
    const base = curEntry();
    if (mode !== 'new' && !base) return;
    if (!S.arr) { toast('No STRIKE_DATA array in data.js', 'err'); return; }
    const fields = newEntryFields(base, mode);
    if (commit(mode === 'new' ? 'New entry' : mode === 'update' ? `Add update to ${base.v.actionId}` : `Duplicate #${base.id}`,
        { 'data.js': [insertEntrySplice(entryText(fields))] }, { select: fields.id })) {
        S.f.dispute = ''; render();
        selectEntry(fields.id);
        setTimeout(() => { const t = $('[data-k="title"]'); if (t) { t.focus(); t.select(); } }, 60);
        toast(`Added entry #${fields.id}${mode === 'update' ? ' (fill in the title and what happened)' : ''}`, 'ok');
    }
}
function deleteEntries(list) {
    if (!list.length) return;
    const what = list.length === 1 ? `entry #${list[0].id} “${list[0].title}”` : `${list.length} entries`;
    if (!confirm(`Delete ${what}? You can undo this.`)) return;
    commit(`Delete ${what}`, { 'data.js': deleteEntrySplices(list) }, { select: null });
    S.multi.clear(); render();
}

/* Bulk edit: set one field on every selected entry */
function bulkEdit() {
    const ids = [...S.multi];
    openModal(`
      <h2>Edit ${ids.length} entries</h2>
      <label class="field"><span class="lbl">Field</span><select id="bkField">
        ${['type', 'union', 'industry', 'state', 'actionId', 'adddate', 'endDate', 'workers'].map(k => `<option>${k}</option>`).join('')}</select></label>
      <label class="field"><span class="lbl">New value</span><input type="text" id="bkVal" placeholder="Leave empty to clear"></label>
      <p class="muted small">Dates as YYYY-MM-DD. For workers, a number or empty.</p>
      <div class="modal-actions"><button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-act="bulk-apply">Apply to ${ids.length}</button></div>`);
}
function bulkApply() {
    const key = $('#bkField').value, raw = $('#bkVal').value.trim();
    const text = key === 'workers' ? (raw ? String(Math.round(+raw)) : 'null') : lit(raw);
    const list = [...S.multi].map(id => S.byId.get(id)).filter(Boolean);
    closeModal();
    commit(`Set ${key} on ${list.length} entries`, { 'data.js': list.map(e => setEntryProp(e, key, text)) });
}
function bulkTag() {
    const t = prompt(`Tag to add to ${S.multi.size} entries:`);
    if (!t) return;
    const list = [...S.multi].map(id => S.byId.get(id)).filter(e => e && !e.tags.includes(t.trim()));
    commit(`Tag ${list.length} entries “${t.trim()}”`, { 'data.js': list.map(e => tagsSplice(e, [...e.tags, t.trim()])) });
}

/* ─── Place picker, map, save-to-locations ───────────────────────── */
function placeResults(q, limit = 60) {
    q = q.toLowerCase().trim();
    const words = q.split(/\s+/).filter(Boolean);
    const list = S.loc.list.filter(it => {
        if (!words.length) return true;
        const hay = `${it.varName} ${it.path.join(' ')} ${it.name || ''} ${it.city || ''} ${it.state || ''}`.toLowerCase();
        return words.every(w => hay.includes(w));
    });
    return list.sort((a, b) => usesCount(b.id) - usesCount(a.id)).slice(0, limit);
}
function openPlacePicker(onPick, initial = '') {
    const card = openModal(`
      <h2>Choose a place <span class="muted small">from locations.js</span></h2>
      <input type="search" id="ppSearch" placeholder="Search key, name, city or region (MELB, SYD…)" value="${esc(initial)}" autocomplete="off">
      <div class="pp-list" id="ppList"></div>
      <div class="modal-actions"><span class="muted small">Not there? Use “Map…” on the place to set coordinates, then “Save to locations.js”.</span><span class="spacer"></span><button class="btn" data-act="modal-close">Cancel</button></div>`, 'wide');
    const draw = () => {
        $('#ppList').innerHTML = placeResults($('#ppSearch').value).map(it => `<button class="pp-item" data-id="${esc(it.id)}">
          <span class="ref">${esc(it.varName)}${it.path.length > 1 ? '.' + esc(it.path[0]) : ''}</span><b>${esc(it.key)}</b>
          <span class="muted small">${esc([it.name && it.name !== it.key ? it.name : '', it.city, it.state].filter(Boolean).join(', '))}</span>
          <span class="spacer"></span><span class="muted small">${usesCount(it.id)} uses</span></button>`).join('') || '<p class="muted">No matches.</p>';
    };
    $('#ppSearch').addEventListener('input', debounce(draw, 80));
    $('#ppList').addEventListener('click', ev => { const b = ev.target.closest('.pp-item'); if (b) { closeModal(); onPick(S.loc.byId.get(b.dataset.id)); } });
    $('#ppSearch').addEventListener('keydown', ev => { if (ev.key === 'Enter') { const b = $('#ppList .pp-item'); if (b) b.click(); } });
    draw();
    return card;
}
function applyPlace(m, it) {
    const latE = it.form === 'array' ? `${it.ref}[0]` : `${it.ref}.lat`;
    const lngE = it.form === 'array' ? `${it.ref}[1]` : `${it.ref}.lng`;
    Object.assign(m, { latExpr: latE, lngExpr: lngE, lat: it.lat, lng: it.lng, base: null, dirty: true });
    if (it.form === 'object') { if (it.city) m.city = it.city; if (it.state) m.state = it.state; if (!m.name) m.name = it.name || it.key; }
    if (!m.name) m.name = it.key;
    if (!m.state) m.state = guessState(it);
    if (!m.city && it.form === 'array') m.city = guessCity(it);
}
const VAR_STATE = { MELB: 'VIC', VIC: 'VIC', SYD: 'NSW', NSW: 'NSW', BRIS: 'QLD', QLD: 'QLD', PER: 'WA', WA: 'WA', SA: 'SA', ADL: 'SA', TAS: 'TAS', CAN: 'ACT', ACT: 'ACT', NT: 'NT' };
const VAR_CITY = { MELB: 'Melbourne', SYD: 'Sydney', BRIS: 'Brisbane', PER: 'Perth', ADL: 'Adelaide', CAN: 'Canberra' };
function guessState(it) { return VAR_STATE[it.varName] || VAR_STATE[it.path[0]] || it.state || ''; }
function guessCity(it) { return VAR_CITY[it.varName] || (it.varName === 'CITY_COORDS' ? it.key : ''); }

const mapState = { map: null };
function openMapPicker({ lat, lng, title = 'Pick coordinates', onPick, onPickPlace }) {
    const has = Number.isFinite(lat) && Number.isFinite(lng);
    openModal(`
      <div class="map-head"><h2>${esc(title)}</h2>
        <input type="search" id="geoQ" placeholder="Search an address or place (OpenStreetMap)…" autocomplete="off">
        <button class="btn" data-act="geo-search">Search</button></div>
      <div class="geo-results" id="geoResults"></div>
      <div id="pickMap"></div>
      <div class="modal-actions"><span class="readout" id="mapReadout">${has ? `${round6(lat)}, ${round6(lng)}` : 'Click the map to place the pin'}</span>
        <label class="chk small"><input type="checkbox" id="mapSat"> Satellite</label>
        <span class="spacer"></span><span class="muted small">Grey dots are places already in locations.js: click one to use it.</span>
        <button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" id="mapApply" ${has ? '' : 'disabled'}>Use these coordinates</button></div>`, 'map-modal');
    const map = L.map('pickMap', { zoomControl: true }).setView(has ? [lat, lng] : [-27, 134], has ? 15 : 4);
    mapState.map = map;
    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery &copy; Esri' });
    $('#mapSat').addEventListener('change', ev => { if (ev.target.checked) { map.removeLayer(street); sat.addTo(map); } else { map.removeLayer(sat); street.addTo(map); } });
    let pt = has ? [lat, lng] : null;
    const pin = L.divIcon({ className: 'pin-icon', html: '<span></span>', iconSize: [26, 26], iconAnchor: [13, 26] });
    const marker = L.marker(has ? [lat, lng] : [0, 0], { draggable: true, icon: pin });
    if (has) marker.addTo(map);
    const setPt = (la, ln) => {
        pt = [round6(la), round6(ln)];
        marker.setLatLng(pt); if (!map.hasLayer(marker)) marker.addTo(map);
        $('#mapReadout').textContent = `${pt[0]}, ${pt[1]}`;
        $('#mapApply').disabled = false;
    };
    map.on('click', ev => setPt(ev.latlng.lat, ev.latlng.lng));
    marker.on('dragend', () => { const ll = marker.getLatLng(); setPt(ll.lat, ll.lng); });
    // Known places as small dots
    const known = L.layerGroup().addTo(map);
    const drawKnown = () => {
        known.clearLayers();
        if (map.getZoom() < 10) return;
        const b = map.getBounds();
        for (const it of S.loc.list) {
            if (!Number.isFinite(it.lat) || !b.contains([it.lat, it.lng])) continue;
            L.circleMarker([it.lat, it.lng], { radius: 5, color: '#c7c7d1', weight: 1, fillColor: '#8b8bf5', fillOpacity: 0.8 })
                .bindTooltip(`${it.varName} · ${it.key}`).on('click', ev => {
                    L.DomEvent.stopPropagation(ev);
                    if (onPickPlace && confirm(`Use the existing place “${it.key}” (${it.varName}) instead of raw coordinates?`)) { closeModal(); onPickPlace(it); }
                    else setPt(it.lat, it.lng);
                }).addTo(known);
        }
    };
    map.on('moveend', drawKnown); drawKnown();
    $('#mapApply').addEventListener('click', () => { if (!pt) return; closeModal(); onPick(pt[0], pt[1]); });
    const search = async () => {
        const q = $('#geoQ').value.trim();
        if (!q) return;
        $('#geoResults').innerHTML = '<span class="muted small">Searching…</span>';
        try {
            const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=au&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'en' } });
            const res = await r.json();
            $('#geoResults').innerHTML = res.length ? res.map(x => `<button class="geo-item" data-lat="${x.lat}" data-lng="${x.lon}">${esc(x.display_name)}</button>`).join('') : '<span class="muted small">Nothing found.</span>';
        } catch (e) { $('#geoResults').innerHTML = `<span class="muted small">Search failed: ${esc(e.message)}</span>`; }
    };
    $('[data-act="geo-search"]').addEventListener('click', search);
    $('#geoQ').addEventListener('keydown', ev => { if (ev.key === 'Enter') search(); });
    $('#geoResults').addEventListener('click', ev => {
        const b = ev.target.closest('.geo-item'); if (!b) return;
        setPt(+b.dataset.lat, +b.dataset.lng); map.setView(pt, 17);
    });
    setTimeout(() => map.invalidateSize(), 60);
}

function suggestVarFor(m) {
    const byState = { VIC: 'VIC', NSW: 'NSW', QLD: 'QLD', WA: 'WA', SA: 'SA', TAS: 'TAS', ACT: 'CAN', NT: 'NT' };
    const city = (m.city || '').toLowerCase();
    if (/melbourne|fitzroy|carlton|northcote|brunswick|richmond|footscray|tullamarine|dandenong/.test(city) && S.loc.vars.includes('MELB')) return 'MELB';
    if (/sydney|parramatta/.test(city) && S.loc.vars.includes('SYD')) return 'SYD';
    if (/brisbane/.test(city) && S.loc.vars.includes('BRIS')) return 'BRIS';
    if (/perth|fremantle/.test(city) && S.loc.vars.includes('PER')) return 'PER';
    const v = byState[m.state];
    return v && S.loc.vars.includes(v) ? v : S.loc.vars.includes('SPECIFIC') ? 'SPECIFIC' : S.loc.vars[0];
}
function varForm(varName) {
    const items = S.loc.list.filter(it => it.varName === varName && it.path.length === 1);
    const obj = items.filter(it => it.form === 'object').length;
    return obj > items.length / 2 ? 'object' : 'array';
}
// Add a new place to one of locations.js's objects. Returns { splice, item } or null.
function newPlaceSplice(varName, key, place) {
    const f = S.files['locations.js'];
    const decl = topVars(f.ast).find(v => v.name === varName);
    if (!decl || decl.node.type !== 'ObjectExpression') return null;
    const obj = decl.node, props = obj.properties, src = f.source;
    const form = varForm(varName);
    const lat = round6(place.lat), lng = round6(place.lng);
    const valText = form === 'object'
        ? `{ city: ${lit(place.city || '')}, state: ${lit(place.state || '')}, lat: ${lat}, lng: ${lng}, name: ${lit(place.name || key)} }`
        : `[${lat}, ${lng}]`;
    const last = props[props.length - 1];
    const indent = last ? indentAt(src, last.start) : '    ';
    const stamp = `// Added ${fmtDate(today())}`;
    const already = src.slice(obj.start, obj.end).includes(stamp);
    const line = `${already ? '' : `\n${indent}${stamp}`}\n${indent}${JSON.stringify(key)}: ${valText},`;
    if (!last) return { start: obj.start + 1, end: obj.start + 1, text: line + '\n', form };
    const comma = /^\s*,/.exec(src.slice(last.end));
    if (comma) return { start: last.end + comma[0].length, end: last.end + comma[0].length, text: line, form };
    return { start: last.end, end: last.end, text: ',' + line, form };
}
function openSaveToLocations(e, i) {
    const m = e.locs[i];
    const varName = suggestVarFor(m);
    openModal(`
      <h2>Save place to locations.js</h2>
      <p class="muted small">Adds these coordinates to locations.js and changes the entry to reference them, so the place can be reused.</p>
      <div class="form-grid">
        <label class="field"><span class="lbl">Group</span><select id="slVar">${S.loc.vars.map(v => `<option ${v === varName ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <label class="field"><span class="lbl">Key</span><input type="text" id="slKey" value="${esc(m.name || m.city || '')}"></label>
        <label class="field"><span class="lbl">Coordinates</span><input type="text" id="slCoords" value="${round6(m.lat)}, ${round6(m.lng)}" disabled></label>
        <label class="field"><span class="lbl">Format</span><input type="text" id="slForm" value="${varForm(varName)} (like the rest of the group)" disabled></label>
      </div>
      <div class="modal-actions"><button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" id="slGo">Save and reference it</button></div>`);
    $('#slVar').addEventListener('change', () => { $('#slForm').value = `${varForm($('#slVar').value)} (like the rest of the group)`; });
    $('#slGo').addEventListener('click', () => {
        const v = $('#slVar').value, key = $('#slKey').value.trim();
        if (!key) { toast('Give it a key', 'err'); return; }
        if (S.loc.byId.has(`${v}|${key}`)) { toast(`${v} already has “${key}”`, 'err'); return; }
        const sp = newPlaceSplice(v, key, m);
        if (!sp) { toast(`Can't add to ${v}`, 'err'); return; }
        const ref = `${v}[${JSON.stringify(key)}]`;
        const models = e.locs.map(cloneModel);
        Object.assign(models[i], { latExpr: sp.form === 'object' ? `${ref}.lat` : `${ref}[0]`, lngExpr: sp.form === 'object' ? `${ref}.lng` : `${ref}[1]`, dirty: true });
        closeModal();
        commit(`Save “${key}” to ${v}`, { 'locations.js': [sp], 'data.js': [locsSplice(e, models)] });
    });
}

/* ─── Disputes view ───────────────────────────────────────────────── */
function renderDisputes(v) {
    const q = S.dispF.q.toLowerCase();
    const list = S.disputes.filter(d => (!S.dispF.status || d.status === S.dispF.status)
        && (!q || `${d.actionId} ${d.latest.title} ${d.latest.v.union}`.toLowerCase().includes(q)))
        .sort((a, b) => String(b.latest.v.startDate || '').localeCompare(String(a.latest.v.startDate || '')));
    const counts = {};
    for (const d of S.disputes) counts[d.status] = (counts[d.status] || 0) + 1;
    const focus = rememberFocus();
    v.innerHTML = `<section class="pane full">
      <div class="toolbar"><input type="search" id="dispSearch" data-focus="dispSearch" placeholder="Search disputes…" value="${esc(S.dispF.q)}">
        ${['', 'ongoing', 'stale', 'upcoming', 'ended', 'resolved'].map(s => `<button class="pill ${S.dispF.status === s ? 'on' : ''}" data-dstatus="${s}">${s || 'All'} ${s ? `<span class="count">${counts[s] || 0}</span>` : ''}</button>`).join('')}
        <span class="spacer"></span><span class="muted small">${list.length} disputes</span></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Latest</th><th>Dispute</th><th>Union</th><th>Entries</th><th>Last update</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map(d => `<tr data-dispute="${esc(d.actionId)}">
        <td>${typeIcon(d.latest.v.type)}</td>
        <td><div class="t1">${esc(d.latest.title)}</div><div class="muted small mono">${esc(d.actionId || '(no actionId)')}</div></td>
        <td>${esc(d.latest.v.union || '')}</td><td>${d.entries.length}</td>
        <td>${esc(fmtDate(d.latest.v.startDate))}</td>
        <td><span class="status s-${d.status}">${d.status}${d.status === 'stale' ? ` · ${d.staleDays}d` : ''}</span></td>
        <td class="nowrap"><button class="btn small" data-act="d-open">Entries</button> <button class="btn small" data-act="d-rename" title="Rename or merge into another dispute">Rename…</button> ${d.status === 'stale' || d.status === 'ongoing' ? `<button class="btn small" data-act="d-resolve" title="Add a resolved entry">Resolve…</button>` : ''}</td>
      </tr>`).join('')}
      </tbody></table></div></section>`;
    restoreFocus(focus);
}
function renameDispute(actionId) {
    const d = S.disputeById.get(actionId);
    const nv = prompt(`New actionId for all ${d.entries.length} entries of “${actionId}”.\nUse an existing actionId to merge the two disputes.`, actionId);
    if (!nv || nv.trim() === actionId) return;
    const target = nv.trim();
    const merge = S.disputeById.has(target);
    if (merge && !confirm(`“${target}” already exists. Merge ${d.entries.length} entries into it?`)) return;
    commit(`${merge ? 'Merge' : 'Rename'} ${actionId} → ${target}`, { 'data.js': d.entries.map(e => setEntryProp(e, 'actionId', lit(target))) });
}
function resolveDispute(actionId) {
    const d = S.disputeById.get(actionId);
    S.sel = d.latest.id;
    addEntry('update');
    const e = curEntry();
    if (!e) return;
    commit('Mark as resolved', { 'data.js': [setEntryProp(e, 'type', '"resolved"'), setEntryProp(e, 'endDate', lit(today()))] });
}

/* ─── Locations view ──────────────────────────────────────────────── */
function renderLocations(v) {
    if (!S.files['locations.js']) { v.innerHTML = `<div class="empty">locations.js isn't loaded.</div>`; return; }
    const q = S.locF.q.toLowerCase().trim();
    const words = q.split(/\s+/).filter(Boolean);
    const list = S.loc.list.filter(it => (!S.locF.v || it.varName === S.locF.v)
        && (!S.locF.unused || !usesCount(it.id))
        && words.every(w => `${it.varName} ${it.path.join(' ')} ${it.name || ''} ${it.city || ''}`.toLowerCase().includes(w)));
    const focus = rememberFocus();
    const scroll = $('#locTable')?.scrollTop ?? 0;
    v.innerHTML = `<div class="split">
      <section class="pane list-pane">
        <div class="toolbar"><input type="search" id="locSearch" data-focus="locSearch" placeholder="Search places…" value="${esc(S.locF.q)}">
          <button class="btn primary" data-act="loc-new">+ New place</button></div>
        <div class="toolbar"><select id="locVar"><option value="">All groups</option>${S.loc.vars.map(x => `<option ${S.locF.v === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
          <button class="pill ${S.locF.unused ? 'on' : ''}" data-act="loc-unused">Unused</button><span class="spacer"></span><span class="muted small">${list.length} places</span></div>
        <div class="table-wrap" id="locTable"><table class="tbl compact"><thead><tr><th>Group</th><th>Key</th><th>Uses</th></tr></thead><tbody>
        ${list.slice(0, 1500).map(it => `<tr data-loc="${esc(it.id)}" class="${S.locSel === it.id ? 'sel' : ''}"><td class="mono small">${esc(it.varName)}${it.path.length > 1 ? '.' + esc(it.path[0]) : ''}</td><td>${esc(it.key)}${it.form === 'object' && it.name && it.name !== it.key ? `<div class="muted small">${esc(it.name)}</div>` : ''}</td><td>${usesCount(it.id)}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
      <section class="pane form-pane" id="locPane">${renderLocDetail()}</section></div>`;
    $('#locTable').scrollTop = scroll;
    restoreFocus(focus);
}
function renderLocDetail() {
    const it = S.locSel ? S.loc.byId.get(S.locSel) : null;
    if (!it) return `<div class="empty"><p>Pick a place to edit it, see where it's used, rename it or move its pin.</p></div>`;
    const uses = S.loc.usage.get(it.id) || [];
    const usedBy = [...new Map(uses.map(u => [u.entry.id, u.entry])).values()];
    return `<div class="form-head"><div class="fh-main"><h2>${esc(it.key)}</h2><div class="muted small mono">${esc(it.ref)} · locations.js line ${it.line} · ${it.form} format</div></div>
      <div class="fh-actions"><button class="btn" data-act="loc-rename">Rename…</button><button class="btn danger" data-act="loc-delete" ${uses.length ? 'disabled title="Still used by entries"' : ''}>Delete</button></div></div>
      <div class="form-grid">
        <label class="field"><span class="lbl">Latitude</span><input type="number" step="any" data-lk="lat" data-focus="lk-lat" value="${it.lat}"></label>
        <label class="field"><span class="lbl">Longitude</span><input type="number" step="any" data-lk="lng" data-focus="lk-lng" value="${it.lng}"></label>
        ${it.form === 'object' ? `
        <label class="field wide"><span class="lbl">Name</span><input type="text" data-lk="name" data-focus="lk-name" value="${esc(it.name)}"></label>
        <label class="field"><span class="lbl">City</span><input type="text" data-lk="city" data-focus="lk-city" value="${esc(it.city)}"></label>
        <label class="field"><span class="lbl">State</span><select data-lk="state"><option value="">—</option>${STATES.map(s => `<option ${it.state === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}
      </div>
      <div class="inline gap"><button class="btn" data-act="loc-move">Move pin on map…</button>
        <a class="btn" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${it.lat}&mlon=${it.lng}#map=17/${it.lat}/${it.lng}">OpenStreetMap ↗</a></div>
      <section class="fsec"><h3>Used by <span class="count">${usedBy.length}</span></h3>
        ${usedBy.length ? `<ol class="uses">${usedBy.map(x => `<li data-goto="${esc(x.id)}">${typeIcon(x.v.type)} <span class="tl-date">${esc(fmtDate(x.v.startDate))}</span> ${esc(x.title)} <span class="muted small">#${esc(x.id)}</span></li>`).join('')}</ol>` : '<p class="muted">No entries use this place.</p>'}
      </section>`;
}
function locValueSplices(it, changes) {
    const f = S.files['locations.js'];
    const val = it.prop.value;
    if (it.form === 'array') {
        const sp = [];
        if ('lat' in changes) sp.push({ start: val.elements[0].start, end: val.elements[0].end, text: String(round6(changes.lat)) });
        if ('lng' in changes) sp.push({ start: val.elements[1].start, end: val.elements[1].end, text: String(round6(changes.lng)) });
        return sp;
    }
    return Object.entries(changes).map(([k, v]) => propSplice('locations.js', val, k, typeof v === 'number' ? String(round6(v)) : lit(v), LOC_KEYS));
}
function renameLocation(it) {
    const nk = prompt(`Rename “${it.key}”. Every entry that uses it is updated too.`, it.key);
    if (!nk || nk.trim() === it.key) return;
    const key = nk.trim();
    if (S.loc.byId.has([it.varName, ...it.path.slice(0, -1), key].join('|'))) { toast(`“${key}” already exists in ${it.varName}`, 'err'); return; }
    const uses = S.loc.usage.get(it.id) || [];
    const dataSp = uses.map(u => u.computed ? { start: u.start, end: u.end, text: JSON.stringify(key) }
        : { start: u.start - 1, end: u.end, text: `[${JSON.stringify(key)}]` });
    const newId = [it.varName, ...it.path.slice(0, -1), key].join('|');
    if (commit(`Rename place ${it.key} → ${key}`, { 'locations.js': [{ start: it.prop.key.start, end: it.prop.key.end, text: JSON.stringify(key) }], ...(dataSp.length ? { 'data.js': dataSp } : {}) })) {
        S.locSel = newId; render();
        toast(`Renamed, and updated ${uses.length} reference(s)`, 'ok');
    }
}
function newPlace() {
    openMapPicker({
        title: 'New place: set its position', onPick: (lat, lng) => {
            const v = S.locF.v || 'SPECIFIC';
            const key = prompt(`Key for the new place (it goes in ${v}; change the group in the Locations filter first if needed):`);
            if (!key) return;
            if (S.loc.byId.has(`${v}|${key.trim()}`)) { toast('That key already exists', 'err'); return; }
            const sp = newPlaceSplice(v, key.trim(), { lat, lng, name: key.trim(), city: '', state: VAR_STATE[v] || '' });
            if (sp && commit(`New place ${key}`, { 'locations.js': [sp] })) { S.locSel = `${v}|${key.trim()}`; render(); }
        },
    });
}

/* ─── Problems view ───────────────────────────────────────────────── */
function renderProblems(v) {
    const list = S.problems.filter(p => !S.probF.level || p.level === S.probF.level);
    const byMsg = new Map();
    for (const p of list) {
        const k = p.level + '|' + p.msg.replace(/\d+/g, '#').replace(/"[^"]*"/g, '"…"');
        if (!byMsg.has(k)) byMsg.set(k, []);
        byMsg.get(k).push(p);
    }
    const groups = [...byMsg.values()].sort((a, b) => (a[0].level === 'error' ? 0 : 1) - (b[0].level === 'error' ? 0 : 1) || b.length - a.length);
    const errs = S.problems.filter(p => p.level === 'error').length;
    v.innerHTML = `<section class="pane full">
      <div class="toolbar"><button class="pill ${!S.probF.level ? 'on' : ''}" data-plevel="">All <span class="count">${S.problems.length}</span></button>
        <button class="pill ${S.probF.level === 'error' ? 'on' : ''}" data-plevel="error">Errors <span class="count">${errs}</span></button>
        <button class="pill ${S.probF.level === 'warning' ? 'on' : ''}" data-plevel="warning">Warnings <span class="count">${S.problems.length - errs}</span></button>
        <span class="spacer"></span><span class="muted small">Same checks as <code>scripts/validate.js</code>. Errors fail the GitHub check.</span></div>
      <div class="problem-groups">${groups.map(g => `<details class="pgroup ${g[0].level}" ${g.length <= 8 || g[0].level === 'error' ? 'open' : ''}>
        <summary><span class="lvl">${g[0].level === 'error' ? '✖' : '⚠'}</span> ${esc(g[0].msg.replace(/Location \d+/, 'Location'))} <span class="count">${g.length}</span></summary>
        <ul>${g.slice(0, 300).map(p => `<li data-goto="${esc(p.e.id)}" data-field="${esc(p.field || '')}">${typeIcon(p.e.v.type)} <b>#${esc(p.e.id)}</b> ${esc(p.e.title)} <span class="muted small">${esc(p.msg)}</span></li>`).join('')}</ul>
      </details>`).join('') || '<div class="empty">No problems found. Nice.</div>'}</div></section>`;
}

/* ─── Source view ─────────────────────────────────────────────────── */
let srcJump = null;
function renderSource(v) {
    const f = S.files[S.srcFile] || S.files[FILES.find(n => S.files[n])];
    if (!f) return;
    const name = S.files[S.srcFile] ? S.srcFile : FILES.find(n => S.files[n]);
    v.innerHTML = `<section class="pane full source">
      <div class="toolbar">
        ${FILES.filter(n => S.files[n]).map(n => `<button class="pill ${n === name ? 'on' : ''}" data-srcfile="${n}">${n}</button>`).join('')}
        <input type="search" id="srcFind" placeholder="Find (Enter for next)…">
        <input type="number" id="srcLine" placeholder="Line" min="1" style="width:90px">
        <span class="spacer"></span><span class="muted small" id="srcPos"></span>
        <button class="btn" data-act="src-revert">Revert edits here</button>
        <button class="btn primary" data-act="src-apply">Apply</button></div>
      <textarea id="srcText" spellcheck="false" wrap="off"></textarea></section>`;
    const t = $('#srcText');
    t.value = f.source;
    const pos = () => { const lc = lineCol(t.value, t.selectionStart); $('#srcPos').textContent = `Line ${lc.line}, col ${lc.col + 1}`; };
    t.addEventListener('keyup', pos); t.addEventListener('click', pos);
    $('#srcFind').addEventListener('keydown', ev => {
        if (ev.key !== 'Enter') return;
        const q = ev.target.value; if (!q) return;
        let i = t.value.toLowerCase().indexOf(q.toLowerCase(), t.selectionEnd);
        if (i < 0) i = t.value.toLowerCase().indexOf(q.toLowerCase());
        if (i < 0) { toast('Not found'); return; }
        selectInTextarea(t, i, i + q.length); ev.target.focus(); pos();
    });
    $('#srcLine').addEventListener('change', ev => {
        const n = +ev.target.value; let i = 0;
        for (let l = 1; l < n && i >= 0; l++) i = t.value.indexOf('\n', i) + 1;
        selectInTextarea(t, i, t.value.indexOf('\n', i)); pos();
    });
    if (srcJump != null) { const j = srcJump; srcJump = null; setTimeout(() => { selectInTextarea(t, j.start, j.end); pos(); }, 30); }
}
function selectInTextarea(t, start, end) {
    t.focus();
    t.setSelectionRange(start, end);
    const lines = t.value.slice(0, start).split('\n').length;
    const lh = parseFloat(getComputedStyle(t).lineHeight) || 18;
    t.scrollTop = Math.max(0, (lines - 8) * lh);
}

/* ─── Changes review ──────────────────────────────────────────────── */
// Entry texts by id, for comparing against the file as it was opened.
function entryMapFromAst(ast, src) {
    const m = new Map();
    const decl = topVars(ast).find(v => v.name === 'STRIKE_DATA');
    if (!decl) return m;
    for (const n of decl.node.elements) {
        if (!n || n.type !== 'ObjectExpression') continue;
        const idP = n.properties.find(p => propKey(p) === 'id');
        const titleP = n.properties.find(p => propKey(p) === 'title');
        const txt = src.slice(n.start, n.end);
        const id = idP && idP.value.type === 'Literal' ? idP.value.value : txt;
        m.set(id, { node: n, txt: txt.replace(/\s+/g, ' '), title: titleP?.value.value || '' });
    }
    return m;
}
function fieldsOf(node, src) {
    const fields = {};
    for (const p of node.properties) { const k = propKey(p); if (k) fields[k] = src.slice(p.value.start, p.value.end).replace(/\s+/g, ' '); }
    return fields;
}
const origCache = { src: null, map: null };
function originalEntries() {
    const f = S.files['data.js'];
    if (origCache.src !== f.original) {
        try { origCache.map = entryMapFromAst(parse(f.original), f.original); } catch (e) { origCache.map = new Map(); }
        origCache.src = f.original;
    }
    return origCache.map;
}
let changeCache = { rev: -1, data: null };
function computeChanges() {
    if (changeCache.rev === S.rev) return changeCache.data;
    const f = S.files['data.js'], lf = S.files['locations.js'];
    const out = { added: [], removed: [], modified: [], places: [] };
    if (f && f.source !== f.original) {
        const a = originalEntries(), b = entryMapFromAst(f.ast, f.source);
        for (const [id, x] of b) {
            if (!a.has(id)) out.added.push({ id, title: x.title });
            else if (a.get(id).txt !== x.txt) {
                const fa = fieldsOf(a.get(id).node, f.original), fb = fieldsOf(x.node, f.source);
                const diffs = [...new Set([...Object.keys(fa), ...Object.keys(fb)])].filter(k => fa[k] !== fb[k]).map(k => ({ k, from: fa[k], to: fb[k] }));
                out.modified.push({ id, title: x.title, diffs });
            }
        }
        for (const [id, x] of a) if (!b.has(id)) out.removed.push({ id, title: x.title });
    }
    if (lf && lf.source !== lf.original) {
        const keysOf = src => { const m = new Map(); const re = /^\s*("(?:[^"\\]|\\.)*"|[A-Za-z_$][\w$]*)\s*:\s*(.+?),?\s*$/gm; let mm; while ((mm = re.exec(src))) m.set(mm[1], mm[2]); return m; };
        const a = keysOf(lf.original), b = keysOf(lf.source);
        for (const [k, val] of b) if (!a.has(k)) out.places.push({ k, kind: 'added', val }); else if (a.get(k) !== val) out.places.push({ k, kind: 'changed', val, from: a.get(k) });
        for (const [k, val] of a) if (!b.has(k)) out.places.push({ k, kind: 'removed', val });
    }
    changeCache = { rev: S.rev, data: out };
    return out;
}
function countChanges() {
    if (!changedFiles().length) return 0;
    const c = computeChanges();
    return c.added.length + c.removed.length + c.modified.length + c.places.length || 1;
}
function openChanges() {
    const c = computeChanges();
    const short = s => esc(s == null ? '—' : s.length > 140 ? s.slice(0, 140) + '…' : s);
    openModal(`<h2>Unsaved changes</h2>
      <div class="changes">
      ${c.added.length ? `<h3>Added <span class="count">${c.added.length}</span></h3><ul>${c.added.map(x => `<li class="add" data-goto="${esc(x.id)}">+ #${esc(x.id)} ${esc(x.title)}</li>`).join('')}</ul>` : ''}
      ${c.modified.length ? `<h3>Changed <span class="count">${c.modified.length}</span></h3><ul>${c.modified.map(x => `<li class="mod" data-goto="${esc(x.id)}">~ #${esc(x.id)} ${esc(x.title)}
          <div class="diffs">${x.diffs.map(d => `<div><code>${esc(d.k)}</code> <del>${short(d.from)}</del> → <ins>${short(d.to)}</ins></div>`).join('')}</div></li>`).join('')}</ul>` : ''}
      ${c.removed.length ? `<h3>Deleted <span class="count">${c.removed.length}</span></h3><ul>${c.removed.map(x => `<li class="del">− #${esc(x.id)} ${esc(x.title)}</li>`).join('')}</ul>` : ''}
      ${c.places.length ? `<h3>Places in locations.js <span class="count">${c.places.length}</span></h3><ul>${c.places.map(x => `<li class="${x.kind === 'added' ? 'add' : x.kind === 'removed' ? 'del' : 'mod'}">${x.kind === 'added' ? '+' : x.kind === 'removed' ? '−' : '~'} <code>${esc(x.k)}</code> <span class="muted small">${short(x.val)}</span></li>`).join('')}</ul>` : ''}
      ${!c.added.length && !c.modified.length && !c.removed.length && !c.places.length ? '<p class="muted">The files differ from when they were opened (formatting or source edits).</p>' : ''}
      </div>
      <div class="modal-actions"><button class="btn danger" data-act="discard">Discard all changes</button><span class="spacer"></span>
        <button class="btn" data-act="download-changed">Download</button><button class="btn primary" data-act="save">Save</button></div>`, 'wide');
}

/* ─── Routing (#entry=…, #dispute=…, #tab=…) ─────────────────────── */
let hashLock = false;
function writeHash() {
    if (hashLock) return;
    const p = new URLSearchParams();
    if (S.tab !== 'entries') p.set('tab', S.tab);
    if (S.tab === 'entries' && S.sel != null) p.set('entry', S.sel);
    if (S.tab === 'entries' && S.f.dispute) p.set('dispute', S.f.dispute);
    if (S.tab === 'locations' && S.locSel) p.set('place', S.locSel);
    const h = p.toString();
    if (location.hash.slice(1) !== h) history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : ''));
}
function applyHash() {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (!raw) return;
    hashLock = true;
    if (!raw.includes('=')) {   // old style: #actionId
        const d = S.disputeById.get(raw);
        if (d) { S.tab = 'entries'; S.f.dispute = raw; S.sel = d.latest.id; }
    } else {
        const p = new URLSearchParams(raw);
        if (p.get('tab')) S.tab = p.get('tab');
        if (p.get('dispute')) S.f.dispute = p.get('dispute');
        if (p.get('entry') != null && S.byId.has(+p.get('entry'))) S.sel = +p.get('entry');
        if (p.get('place')) S.locSel = p.get('place');
        if (p.get('file')) S.srcFile = p.get('file');
    }
    hashLock = false;
}

/* ─── Events ──────────────────────────────────────────────────────── */
function act(name, el, ev) {
    const e = curEntry();
    switch (name) {
        case 'open-folder': return openFolder();
        case 'open-files': return openFiles();
        case 'pull-site': return pullSite();
        case 'pull-custom': return pullCustom();
        case 'reconnect': return reconnectFolder();
        case 'restore-cache': {
            const c = readCache(); if (!c) return;
            for (const [n, x] of Object.entries(c.files)) { loadText(n, x.source, null, c.origin); S.files[n].original = x.original ?? x.source; }
            afterLoad('Restored your last session');
            return;
        }
        case 'banner-close': bannerNote = null; $('#banner').classList.add('hidden'); return;
        case 'modal-close': return closeModal();
        case 'new-entry': return addEntry('new');
        case 'add-update': return addEntry('update');
        case 'duplicate': return addEntry('duplicate');
        case 'delete-entry': return e && deleteEntries([e]);
        case 'goto-source': if (e) { srcJump = { start: e.node.start, end: e.node.start }; S.srcFile = 'data.js'; S.tab = 'source'; render(); } return;
        case 'filter-dispute': if (e) { S.f.dispute = String(e.v.actionId); renderEntries($('#view')); } return;
        case 'clear-dispute': S.f.dispute = ''; renderEntries($('#view')); return;
        case 'toggle-ongoing': {
            if (!e) return;
            const on = el.checked;
            commit(on ? `Mark #${e.id} ongoing` : `Give #${e.id} an end date`, { 'data.js': [setEntryProp(e, 'endDate', on ? '""' : lit(e.v.startDate || today()))] });
            return;
        }
        case 'adddate-today': return e && commit(`Set adddate of #${e.id}`, { 'data.js': [setEntryProp(e, 'adddate', lit(today()))] });
        case 'fix-id': { if (!e) return; const n = nextId(); const sp = { start: e.props.get('id').value.start, end: e.props.get('id').value.end, text: String(n) }; commit(`Change duplicate id to ${n}`, { 'data.js': [sp] }, { select: n }); return; }
        case 'toggle-supporters': {
            if (!e) return;
            const has = e.tags.some(t => normTag(t) === HIGHLIGHT_TAG);
            const tags = has ? e.tags.filter(t => normTag(t) !== HIGHLIGHT_TAG) : [...e.tags, HIGHLIGHT_TAG];
            commit(`${has ? 'Remove' : 'Add'} supporters wanted`, { 'data.js': [tagsSplice(e, tags)] });
            return;
        }
        case 'tag-del': if (e) { const tags = e.tags.filter((_, i) => i !== +el.dataset.i); commit(`Remove tag “${e.tags[+el.dataset.i]}”`, { 'data.js': [tagsSplice(e, tags)] }); } return;
        case 'loc-add':
            if (!e) return;
            openPlacePicker(it => { const m = { raw: '', dirty: true, extra: [], city: '', state: '', name: '', event: '', date: '', time: '', endTime: '' }; applyPlace(m, it); commit(`Add place to #${e.id}`, { 'data.js': [locsSplice(e, [...e.locs.map(cloneModel), m])] }); });
            return;
        case 'loc-pick': case 'loc-map': case 'loc-save': case 'loc-up': case 'loc-down': case 'loc-del': {
            if (!e) return;
            const i = +el.closest('.loc-card').dataset.i;
            const models = e.locs.map(cloneModel);
            if (name === 'loc-pick') openPlacePicker(it => { applyPlace(models[i], it); commit(`Change place ${i + 1} of #${e.id}`, { 'data.js': [locsSplice(e, models)] }); }, models[i].name);
            else if (name === 'loc-map') openMapPicker({
                lat: models[i].lat, lng: models[i].lng, title: `Position of “${models[i].name || 'place'}”`,
                onPick: (la, ln) => { Object.assign(models[i], { lat: la, lng: ln, latExpr: null, lngExpr: null, dirty: true }); commit(`Set coordinates of place ${i + 1}`, { 'data.js': [locsSplice(e, models)] }); },
                onPickPlace: it => { applyPlace(models[i], it); commit(`Change place ${i + 1} of #${e.id}`, { 'data.js': [locsSplice(e, models)] }); },
            });
            else if (name === 'loc-save') openSaveToLocations(e, i);
            else if (name === 'loc-del') { models.splice(i, 1); commit(`Remove place ${i + 1} from #${e.id}`, { 'data.js': [locsSplice(e, models)] }); }
            else { const j = name === 'loc-up' ? i - 1 : i + 1; [models[i], models[j]] = [models[j], models[i]]; commit('Reorder places', { 'data.js': [locsSplice(e, models)] }); }
            return;
        }
        case 'src-add': if (e) { const m = { raw: '', dirty: true, name: '', url: '', archive: '', extra: [] }; commit(`Add source to #${e.id}`, { 'data.js': [srcsSplice(e, [...e.srcs.map(cloneModel), m])] }); setTimeout(() => $(`[data-focus="s${e.srcs.length}-url"]`)?.focus(), 50); } return;
        case 'src-del': case 'src-up': {
            if (!e) return;
            const i = +el.closest('.src-row').dataset.i;
            const models = e.srcs.map(cloneModel);
            if (name === 'src-del') models.splice(i, 1); else [models[i - 1], models[i]] = [models[i], models[i - 1]];
            commit(name === 'src-del' ? `Remove source ${i + 1}` : 'Reorder sources', { 'data.js': [srcsSplice(e, models)] });
            return;
        }
        case 'raw-del': if (e) { const k = el.closest('.raw-row').dataset.key; commit(`Remove ${k} from #${e.id}`, { 'data.js': [setEntryProp(e, k, null)] }); } return;
        case 'raw-add': {
            if (!e) return;
            const k = $('#rawNewKey').value.trim(), val = $('#rawNewVal').value.trim();
            if (!k || !val) return;
            try { acorn.parseExpressionAt(val, 0, { ecmaVersion: 2022 }); } catch (err) { toast(`Not valid JavaScript: ${err.message}`, 'err'); return; }
            commit(`Add ${k} to #${e.id}`, { 'data.js': [setEntryProp(e, k, val)] });
            return;
        }
        case 'bulk-edit': return bulkEdit();
        case 'bulk-apply': return bulkApply();
        case 'bulk-tag': return bulkTag();
        case 'bulk-delete': return deleteEntries([...S.multi].map(id => S.byId.get(id)).filter(Boolean));
        case 'bulk-clear': S.multi.clear(); renderEntries($('#view')); return;
        case 'd-open': { const id = el.closest('tr').dataset.dispute; S.f.dispute = id; S.tab = 'entries'; S.sel = S.disputeById.get(id).latest.id; render(); return; }
        case 'd-rename': return renameDispute(el.closest('tr').dataset.dispute);
        case 'd-resolve': S.tab = 'entries'; return resolveDispute(el.closest('tr').dataset.dispute);
        case 'loc-new': return newPlace();
        case 'loc-unused': S.locF.unused = !S.locF.unused; return renderLocations($('#view'));
        case 'loc-rename': return renameLocation(S.loc.byId.get(S.locSel));
        case 'loc-delete': {
            const it = S.loc.byId.get(S.locSel);
            if (!it || usesCount(it.id)) return;
            if (!confirm(`Delete “${it.key}” from ${it.varName}?`)) return;
            commit(`Delete place ${it.key}`, { 'locations.js': [removeAt(S.files['locations.js'].source, it.parent.properties, it.parent.properties.indexOf(it.prop))] });
            S.locSel = null; render();
            return;
        }
        case 'loc-move': {
            const it = S.loc.byId.get(S.locSel);
            openMapPicker({ lat: it.lat, lng: it.lng, title: `Move “${it.key}”`, onPick: (la, ln) => commit(`Move ${it.key}`, { 'locations.js': locValueSplices(it, { lat: la, lng: ln }) }) });
            return;
        }
        case 'src-apply': {
            const t = $('#srcText'); const name = S.files[S.srcFile] ? S.srcFile : FILES.find(n => S.files[n]);
            try { parse(t.value); } catch (err) { toast(`Syntax error: ${err.message}`, 'err', 6000); return; }
            commit(`Edit ${name} source`, { [name]: { source: t.value } });
            toast('Applied', 'ok');
            return;
        }
        case 'src-revert': {
            const name = S.files[S.srcFile] ? S.srcFile : FILES.find(n => S.files[n]);
            if (S.files[name].source === S.files[name].original || !confirm(`Undo every change to ${name} since it was opened?`)) return;
            commit(`Revert ${name}`, { [name]: { source: S.files[name].original } });
            return;
        }
        case 'discard': return discardChanges();
        case 'save': closeModal(); return save();
        case 'download-changed': return download(changedFiles());
    }
}

document.addEventListener('click', ev => {
    const a = ev.target.closest('[data-act]');
    if (a && !a.disabled) {
        if (a.tagName === 'INPUT' && a.type === 'checkbox') { /* handled on change */ }
        else { ev.preventDefault(); act(a.dataset.act, a, ev); }
        $('#openMenu').classList.add('hidden');
        return;
    }
    const tab = ev.target.closest('#tabs [data-tab]');
    if (tab) { S.tab = tab.dataset.tab; render(); return; }
    if (ev.target.closest('#openMenuBtn')) { const m = $('#openMenu'); m.classList.toggle('hidden'); $('#openMenuBtn').setAttribute('aria-expanded', String(!m.classList.contains('hidden'))); return; }
    if (!ev.target.closest('.menu-wrap')) $('#openMenu')?.classList.add('hidden');
    const row = ev.target.closest('#entryRows .row');
    if (row) {
        const id = isNaN(+row.dataset.id) ? row.dataset.id : +row.dataset.id;
        if (ev.target.classList.contains('rowchk') || ev.shiftKey || ev.ctrlKey || ev.metaKey) {
            if (S.multi.has(id)) S.multi.delete(id); else S.multi.add(id);
            renderEntries($('#view'));
        } else selectEntry(id, { scroll: false });
        return;
    }
    const flag = ev.target.closest('[data-flag]');
    if (flag) { const k = flag.dataset.flag; if (S.f.flags.has(k)) S.f.flags.delete(k); else S.f.flags.add(k); renderEntries($('#view')); return; }
    const go = ev.target.closest('[data-goto]');
    if (go) {
        const id = +go.dataset.goto;
        const ent = S.byId.get(id);
        closeModal();
        if (!ent) return;
        if (S.f.dispute && String(ent.v.actionId) !== S.f.dispute) S.f.dispute = '';
        if (!entryMatches(ent, S.f)) { S.f.q = ''; S.f.flags.clear(); S.f.type = ''; S.f.state = ''; }
        S.sel = id; S.tab = 'entries'; render();
        scrollEntryIntoView(id);
        if (go.dataset.field) setTimeout(() => { const el = $(`#formPane [data-field="${go.dataset.field}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }, 60);
        return;
    }
    const dtr = ev.target.closest('tr[data-dispute]');
    if (dtr && !ev.target.closest('button')) { const id = dtr.dataset.dispute; S.f.dispute = id; S.tab = 'entries'; S.sel = S.disputeById.get(id).latest.id; render(); return; }
    const ltr = ev.target.closest('tr[data-loc]');
    if (ltr) { S.locSel = ltr.dataset.loc; $$('#locTable tr.sel').forEach(r => r.classList.remove('sel')); ltr.classList.add('sel'); $('#locPane').innerHTML = renderLocDetail(); writeHash(); return; }
    const ds = ev.target.closest('[data-dstatus]');
    if (ds) { S.dispF.status = ds.dataset.dstatus; renderDisputes($('#view')); return; }
    const pl = ev.target.closest('[data-plevel]');
    if (pl) { S.probF.level = pl.dataset.plevel; renderProblems($('#view')); return; }
    const sf = ev.target.closest('[data-srcfile]');
    if (sf) { S.srcFile = sf.dataset.srcfile; renderSource($('#view')); return; }
});
document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.matches('[data-act="toggle-ongoing"]')) return act('toggle-ongoing', t, ev);
    if (t.id === 'selAll') { if (t.checked) listCache.forEach(e => S.multi.add(e.id)); else S.multi.clear(); renderEntries($('#view')); return; }
    if (t.id === 'fType') { S.f.type = t.value; return renderEntries($('#view')); }
    if (t.id === 'fState') { S.f.state = t.value; return renderEntries($('#view')); }
    if (t.id === 'fSort') { S.f.sort = t.value; return renderEntries($('#view')); }
    if (t.id === 'locVar') { S.locF.v = t.value; return renderLocations($('#view')); }
    if (t.id === 'fileInput') { loadFileObjects([...t.files]); t.value = ''; return; }
    if (t.id === 'tagInput') return;
    if (t.dataset.lk) {
        const it = S.loc.byId.get(S.locSel);
        if (!it) return;
        const val = t.dataset.lk === 'lat' || t.dataset.lk === 'lng' ? +t.value : t.value;
        if ((t.dataset.lk === 'lat' || t.dataset.lk === 'lng') && !Number.isFinite(val)) return;
        commit(`Edit ${t.dataset.lk} of ${it.key}`, { 'locations.js': locValueSplices(it, { [t.dataset.lk]: val }) });
        return;
    }
    if (t.closest('#formPane')) onFormChange(ev);
});
document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'entrySearch') return searchEntries(t.value);
    if (t.id === 'dispSearch') return searchDisputes(t.value);
    if (t.id === 'locSearch') return searchLocs(t.value);
    if (t.matches('textarea[data-k="description"]')) autosize(t);
});
const searchEntries = debounce(q => { S.f.q = q; listCache = sortedEntries(); const sp = $('.vlist-spacer'); if (sp) sp.style.height = listCache.length * ROW_H + 'px'; const lh = $('.list-head span'); if (lh) lh.textContent = `${listCache.length} of ${S.entries.length}`; $('#entryList').scrollTop = 0; drawRows(); }, 90);
const searchDisputes = debounce(q => { S.dispF.q = q; renderDisputes($('#view')); }, 120);
const searchLocs = debounce(q => { S.locF.q = q; renderLocations($('#view')); }, 120);

document.addEventListener('keydown', ev => {
    const inField = ev.target.matches('input, textarea, select, [contenteditable]');
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && ev.key.toLowerCase() === 's') { ev.preventDefault(); document.activeElement?.blur?.(); setTimeout(save, 30); return; }
    if (ev.key === 'Escape') { if ($('#modalRoot').innerHTML) closeModal(); $('#openMenu').classList.add('hidden'); return; }
    if (ev.target.id === 'tagInput' && ev.key === 'Enter') {
        const e = curEntry(); const t = ev.target.value.trim();
        if (e && t && !e.tags.includes(t)) commit(`Add tag “${t}”`, { 'data.js': [tagsSplice(e, [...e.tags, t])] });
        return;
    }
    if (ev.target.matches('input[data-k], input[data-l], input[data-s], input[data-raw], input[data-lk]') && ev.key === 'Enter') { ev.target.blur(); return; }
    if (mod && ev.key.toLowerCase() === 'z' && !inField) { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
    if (mod && ev.key.toLowerCase() === 'y' && !inField) { ev.preventDefault(); redo(); return; }
    if (inField) return;
    if (ev.key === '/') { const s = $('#entrySearch') || $('#locSearch') || $('#dispSearch'); if (s) { ev.preventDefault(); s.focus(); s.select(); } return; }
    if (ev.altKey && ev.key.toLowerCase() === 'n') { ev.preventDefault(); if (S.files['data.js']) { S.tab = 'entries'; addEntry('new'); } return; }
    if (S.tab === 'entries' && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'j' || ev.key === 'k')) {
        ev.preventDefault();
        const i = listCache.findIndex(e => e.id === S.sel);
        const n = listCache[Math.max(0, Math.min(listCache.length - 1, i + (ev.key === 'ArrowDown' || ev.key === 'j' ? 1 : -1)))];
        if (n) selectEntry(n.id);
    }
});
// Paste a URL into a source's name or url → fill both
document.addEventListener('paste', ev => {
    const t = ev.target;
    if (!t.matches || !t.matches('input[data-s="name"]')) return;
    const text = ev.clipboardData.getData('text').trim();
    if (!/^https?:\/\//.test(text)) return;
    ev.preventDefault();
    const e = curEntry(); if (!e) return;
    const i = +t.closest('.src-row').dataset.i;
    const models = e.srcs.map(cloneModel);
    models[i].url = text; if (!models[i].name) models[i].name = nameFromUrl(text); models[i].dirty = true;
    commit('Paste source link', { 'data.js': [srcsSplice(e, models)] });
});
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#saveBtn').addEventListener('click', save);
$('#downloadBtn').addEventListener('click', () => download());
$('#changesBtn').addEventListener('click', openChanges);
window.addEventListener('dragover', ev => { ev.preventDefault(); document.body.classList.add('dragging'); });
window.addEventListener('dragleave', ev => { if (!ev.relatedTarget) document.body.classList.remove('dragging'); });
window.addEventListener('drop', ev => { ev.preventDefault(); document.body.classList.remove('dragging'); if (ev.dataTransfer.files?.length) loadFileObjects([...ev.dataTransfer.files]); });
window.addEventListener('resize', debounce(drawRows, 100));
window.addEventListener('hashchange', () => { applyHash(); render(); });
window.addEventListener('beforeunload', ev => { if (changedFiles().length && FILES.some(n => S.files[n]?.handle)) { ev.preventDefault(); ev.returnValue = ''; } });

/* ─── Boot ────────────────────────────────────────────────────────── */
(async function boot() {
    const cache = readCache();
    if (cache && Object.keys(cache.files || {}).length) {
        for (const [n, x] of Object.entries(cache.files)) {
            if (loadText(n, x.source, null, cache.origin)) S.files[n].original = x.original ?? x.source;
        }
        rebuild();
        applyHash();
        const dirty = changedFiles().length;
        if (dirty) bannerNote = `Restored unsaved edits from ${new Date(cache.at).toLocaleString()}. ${window.showDirectoryPicker ? '<button class="link" data-act="reconnect">Connect your StruggleMap folder</button> to save them, or' : ''} use Download. <button class="link" data-act="discard">Discard them</button>`;
        render();
    } else if (/^https?:/.test(location.protocol) && !/github\.io$/.test(location.hostname)) {
        render();
        await pullSite();
    } else render();
})();
