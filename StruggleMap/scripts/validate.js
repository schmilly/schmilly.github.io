#!/usr/bin/env node
/*
 * Struggle Map data validator.
 *
 *   node scripts/validate.js            check js/locations.js + js/data.js
 *   node scripts/validate.js --strict   also fail on warnings
 *   node scripts/validate.js --verbose  list every warning, not just the first few per rule
 *
 * Exits 1 if there are errors (or warnings with --strict).
 * In GitHub Actions it also prints ::error / ::warning annotations so problems
 * show up on the right line of data.js in the PR / commit view.
 *
 * No dependencies: run it with plain Node 18+.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const FILES = {
    locations: path.join(ROOT, 'js', 'locations.js'),
    data: path.join(ROOT, 'js', 'data.js'),
    app: path.join(ROOT, 'js', 'app_alt.js'),
};
const REL = f => path.relative(path.resolve(ROOT, '..'), f).split(path.sep).join('/');

const args = new Set(process.argv.slice(2));
const STRICT = args.has('--strict');
const VERBOSE = args.has('--verbose');
const IN_GITHUB = !!process.env.GITHUB_ACTIONS;
const SHOW_PER_RULE = 5;

// ─── What is allowed ────────────────────────────────────────────────────────
const ENTRY_KEYS = new Set([
    'id', 'actionId', 'title', 'union', 'industry', 'type', 'startDate', 'endDate',
    'workers', 'state', 'adddate', 'description', 'locations', 'sources', 'tags', 'see_also',
    'startTime', 'endTime',
]);
const REQUIRED = ['id', 'actionId', 'title', 'type', 'startDate', 'description', 'sources'];
// event/date/time/endTime: when a rally or protest happens at that place (time is 24h "HH:MM", local)
const LOCATION_KEYS = new Set(['city', 'state', 'lat', 'lng', 'name', 'event', 'date', 'time', 'endTime']);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const SOURCE_KEYS = new Set(['name', 'url', 'archive']);
const STATES = new Set(['VIC', 'NSW', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
// Australia incl. Tasmania, the NT top end and Norfolk/Christmas Islands, generously.
const BOUNDS = { latMin: -48, latMax: -8, lngMin: 100, lngMax: 170 };

// Types come from TYPE_INFO in app_alt.js so the two can't drift apart.
function readTypes() {
    try {
        const src = fs.readFileSync(FILES.app, 'utf8');
        const block = src.slice(src.indexOf('const TYPE_INFO = {'), src.indexOf('};', src.indexOf('const TYPE_INFO = {')));
        const keys = [...block.matchAll(/^\s*([a-z]+)\s*:\s*\{/gm)].map(m => m[1]);
        const real = keys.filter(k => !['default', 'unkown', 'unknown'].includes(k));
        if (real.length) return new Set([...real, 'other']);
    } catch (e) { /* fall through */ }
    return new Set(['strike', 'stoppage', 'action', 'lockout', 'protest', 'update', 'resolved',
        'ballot', 'ballotpass', 'ballotfail', 'scab', 'other']);
}
const TYPES = readTypes();

// ─── Reporting ──────────────────────────────────────────────────────────────
const problems = []; // { level, rule, msg, file, line }
function report(level, rule, msg, line, file = FILES.data) {
    problems.push({ level, rule, msg, file, line });
}
const error = (rule, msg, line, file) => report('error', rule, msg, line, file);
const warn = (rule, msg, line, file) => report('warning', rule, msg, line, file);

// ─── Load the data the same way the browser does ────────────────────────────
function load() {
    const ctx = { window: {}, console };
    vm.createContext(ctx);
    for (const key of ['locations', 'data']) {
        const code = fs.readFileSync(FILES[key], 'utf8');
        try {
            // Run both files in one global scope so data.js can see the location objects.
            vm.runInContext(code, ctx, { filename: FILES[key] });
        } catch (e) {
            const m = /:(\d+)/.exec((e.stack || '').split('\n').find(l => l.includes(FILES[key])) || '');
            const hint = /reading '[01]'|reading 'lat'|is not defined/.test(e.message)
                ? ' - probably a location key that does not exist in locations.js (check spelling)'
                : '';
            error('syntax', `${path.basename(FILES[key])} failed to load: ${e.message}${hint}`, m ? +m[1] : 1, FILES[key]);
            return null;
        }
    }
    const data = vm.runInContext('typeof STRIKE_DATA !== "undefined" ? STRIKE_DATA : window.STRIKE_DATA', ctx);
    if (!Array.isArray(data)) {
        error('syntax', 'STRIKE_DATA is not an array', 1);
        return null;
    }
    return data;
}

// Replace comments with spaces (keeping line breaks) while respecting strings,
// so `// ...` and `/* ... */` never hide or invent entries.
function blankComments(src) {
    let out = '';
    let i = 0;
    while (i < src.length) {
        const c = src[i], n = src[i + 1];
        if (c === '"' || c === "'" || c === '`') {
            let j = i + 1;
            while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n' && c !== '`') break; j++; }
            out += src.slice(i, j + 1); i = j + 1;
        } else if (c === '/' && n === '/') {
            let j = src.indexOf('\n', i); if (j === -1) j = src.length;
            out += ' '.repeat(j - i); i = j;
        } else if (c === '/' && n === '*') {
            let j = src.indexOf('*/', i + 2); j = j === -1 ? src.length : j + 2;
            out += src.slice(i, j).replace(/[^\n]/g, ' '); i = j;
        } else { out += c; i++; }
    }
    return out;
}

// Line number of each `id: N,` in data.js, for annotations.
function indexLines() {
    const lines = fs.readFileSync(FILES.data, 'utf8').split('\n');
    // Blank out /* block comments */ (keeping line breaks) so commented-out entries don't count.
    const live = blankComments(fs.readFileSync(FILES.data, 'utf8')).split('\n');
    const byId = new Map();
    const inOrder = []; // line of the Nth entry's id, so duplicates point at the right place
    live.forEach((l, i) => {
        const m = /^\s*"?id"?\s*:\s*(\d+)\s*,/.exec(l);
        if (!m) return;
        inOrder.push(i + 1);
        if (!byId.has(+m[1])) byId.set(+m[1], i + 1);
    });
    return { lines, live, byId, inOrder };
}

// ─── Checks ─────────────────────────────────────────────────────────────────
function checkEntries(data, { live, byId, inOrder }) {
    const seenIds = new Map();
    // A day of slack so entries added in Australian time aren't flagged before UTC catches up.
    const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10);

    data.forEach((e, idx) => {
        const line = (inOrder.length === data.length ? inOrder[idx] : byId.get(e && e.id)) || 1;
        const label = `Entry ${e && e.id !== undefined ? e.id : `#${idx}`}`;
        if (!e || typeof e !== 'object') { error('shape', `${label} is not an object`, line); return; }

        for (const k of Object.keys(e)) {
            if (!ENTRY_KEYS.has(k)) {
                const hint = [...ENTRY_KEYS].find(a => a.toLowerCase() === k.toLowerCase());
                error('unknown-key', `${label}: unknown field "${k}"${hint ? ` (did you mean "${hint}"?)` : ''}`, line);
            }
        }
        for (const k of REQUIRED) {
            if (e[k] === undefined || e[k] === null || e[k] === '') error('required', `${label}: missing "${k}"`, line);
        }

        // id
        if (!Number.isInteger(e.id)) error('id', `${label}: id must be a whole number`, line);
        else if (seenIds.has(e.id)) error('duplicate-id', `${label}: duplicate id (also at line ${seenIds.get(e.id)})`, line);
        else seenIds.set(e.id, line);

        // actionId
        if (typeof e.actionId === 'string' && !/^[a-z0-9][a-z0-9-]*$/.test(e.actionId)) {
            warn('action-id', `${label}: actionId "${e.actionId}" should be lower-case-with-dashes`, line);
        }

        // type
        if (e.type && !TYPES.has(e.type)) error('type', `${label}: unknown type "${e.type}" (allowed: ${[...TYPES].join(', ')})`, line);

        // dates
        if (e.startDate && !ISO_DATE.test(e.startDate)) error('date', `${label}: startDate "${e.startDate}" is not YYYY-MM-DD`, line);
        if (e.endDate && !ISO_DATE.test(e.endDate)) error('date', `${label}: endDate "${e.endDate}" is not YYYY-MM-DD`, line);
        if (e.endDate === null || e.endDate === undefined) warn('date', `${label}: use endDate: "" for ongoing, not null`, line);
        if (ISO_DATE.test(e.startDate || '') && ISO_DATE.test(e.endDate || '') && e.endDate < e.startDate) {
            error('date-order', `${label}: endDate ${e.endDate} is before startDate ${e.startDate}`, line);
        }
        if (!e.adddate) warn('adddate', `${label}: missing adddate`, line);
        else if (!ISO_DATE.test(e.adddate)) error('date', `${label}: adddate "${e.adddate}" is not YYYY-MM-DD`, line);
        else if (e.adddate > today) warn('adddate', `${label}: adddate ${e.adddate} is in the future`, line);

        // times
        for (const k of ['startTime', 'endTime']) {
            if (e[k] !== undefined && !HHMM.test(e[k])) error('time', `${label}: ${k} "${e[k]}" should be 24-hour HH:MM, e.g. "14:00"`, line);
        }

        // state
        if (e.state && !STATES.has(e.state)) error('state', `${label}: state "${e.state}" should be one of ${[...STATES].join(', ')}`, line);

        // workers
        if (e.workers !== null && e.workers !== undefined && !(Number.isFinite(e.workers) && e.workers >= 0)) {
            error('workers', `${label}: workers must be a number or null`, line);
        }

        // tags
        if (e.tags !== undefined && !Array.isArray(e.tags)) error('tags', `${label}: tags must be an array`, line);

        // locations
        if (!Array.isArray(e.locations) || e.locations.length === 0) {
            warn('no-location', `${label}: has no locations, so it won't appear on the map`, line);
        } else {
            e.locations.forEach((l, i) => {
                const where = `${label} location ${i + 1}${l && l.name ? ` ("${l.name}")` : ''}`;
                if (!l || typeof l !== 'object') { error('location', `${where} is not an object (bad locations.js key?)`, line); return; }
                for (const k of Object.keys(l)) if (!LOCATION_KEYS.has(k)) warn('location-key', `${where}: unknown field "${k}"`, line);
                if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng)) {
                    error('location', `${where}: lat/lng don't resolve to numbers - check the locations.js key exists`, line);
                } else if (l.lat < BOUNDS.latMin || l.lat > BOUNDS.latMax || l.lng < BOUNDS.lngMin || l.lng > BOUNDS.lngMax) {
                    warn('location-bounds', `${where}: ${l.lat}, ${l.lng} is outside Australia - lat/lng swapped?`, line);
                }
                for (const k of ['time', 'endTime']) {
                    if (l[k] !== undefined && !HHMM.test(l[k])) error('time', `${where}: ${k} "${l[k]}" should be 24-hour HH:MM, e.g. "14:00"`, line);
                }
                if (l.date !== undefined) {
                    if (!ISO_DATE.test(l.date)) error('date', `${where}: date "${l.date}" is not YYYY-MM-DD`, line);
                    else if (ISO_DATE.test(e.startDate || '') && (l.date < e.startDate || (e.endDate && l.date > e.endDate))) {
                        warn('location-date', `${where}: date ${l.date} is outside the entry's ${e.startDate}${e.endDate ? ` to ${e.endDate}` : ' onwards'}`, line);
                    }
                }
                if (l.endTime && l.time && l.endTime <= l.time) warn('time', `${where}: endTime ${l.endTime} is not after time ${l.time}`, line);
                if (/\b\d{1,2}(:\d{2})?\s*(am|pm)\b/i.test(l.name || '')) {
                    warn('time-in-name', `${where}: has a time in its name - use event / date / time fields instead`, line);
                }
                if (l.state && !STATES.has(l.state)) warn('state', `${where}: state "${l.state}" is not a standard abbreviation`, line);
            });
        }

        // sources
        if (Array.isArray(e.sources)) {
            if (e.sources.length === 0) warn('sources', `${label}: has no sources`, line);
            const urls = new Set();
            e.sources.forEach((s, i) => {
                const where = `${label} source ${i + 1}`;
                if (!s || typeof s !== 'object') { error('source', `${where} is not an object`, line); return; }
                for (const k of Object.keys(s)) if (!SOURCE_KEYS.has(k)) warn('source-key', `${where}: unknown field "${k}"`, line);
                if (!s.url) error('source', `${where}: missing url`, line);
                else if (!/^(https?:\/\/|mailto:)/.test(s.url)) error('source', `${where}: url "${s.url}" should start with https://`, line);
                else if (urls.has(s.url)) warn('source-dupe', `${where}: same url listed twice`, line);
                urls.add(s.url);
                if (s.archive && !/^https:\/\/web\.archive\.org\/web\//.test(s.archive)) {
                    warn('source-archive', `${where}: archive "${s.archive}" is not a web.archive.org snapshot link`, line);
                }
            });
        } else if (e.sources !== undefined) {
            error('source', `${label}: sources must be an array`, line);
        }
    });

    // Raw coordinates in data.js - new locations should be keys in locations.js
    live.forEach((l, i) => {
        if (/\blat\s*:\s*-?\d/.test(l)) {
            warn('raw-coords', 'Raw coordinates in data.js - add a key to locations.js and reference it instead', i + 1);
        }
    });

    // Consistency inside a dispute
    const byAction = new Map();
    data.forEach(e => { if (e && e.actionId) (byAction.get(e.actionId) || byAction.set(e.actionId, []).get(e.actionId)).push(e); });
    byAction.forEach((entries, actionId) => {
        const lower = new Map();
        entries.forEach(e => lower.set(String(e.actionId).toLowerCase(), true));
        const industries = new Set(entries.map(e => e.industry).filter(Boolean));
        if (industries.size > 1) {
            warn('dispute-industry', `Dispute "${actionId}" uses ${industries.size} industries: ${[...industries].join(', ')}`, byId.get(entries[0].id));
        }
    });
    // actionIds that differ only by case are almost certainly a typo
    const caseMap = new Map();
    byAction.forEach((entries, actionId) => {
        const k = actionId.toLowerCase();
        if (caseMap.has(k) && caseMap.get(k) !== actionId) {
            warn('action-id-case', `actionIds "${actionId}" and "${caseMap.get(k)}" differ only by case - same dispute?`, byId.get(entries[0].id));
        }
        caseMap.set(k, actionId);
    });
}

// ─── Run ────────────────────────────────────────────────────────────────────
function main() {
    const data = load();
    if (data) checkEntries(data, indexLines());

    const errors = problems.filter(p => p.level === 'error');
    const warnings = problems.filter(p => p.level === 'warning');

    if (IN_GITHUB) {
        // GitHub only shows ~10 annotations of each kind per step, errors first.
        for (const p of [...errors, ...warnings]) {
            const msg = p.msg.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
            console.log(`::${p.level} file=${REL(p.file)},line=${p.line || 1},title=${p.rule}::${msg}`);
        }
    }

    const byRule = new Map();
    for (const p of problems) {
        const key = `${p.level}:${p.rule}`;
        (byRule.get(key) || byRule.set(key, []).get(key)).push(p);
    }
    const colour = (c, s) => (process.stdout.isTTY ? `\x1b[${c}m${s}\x1b[0m` : s);
    const sorted = [...byRule.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    for (const [key, list] of sorted) {
        const [level, rule] = key.split(':');
        console.log(`\n${colour(level === 'error' ? 31 : 33, level.toUpperCase())} ${rule} (${list.length})`);
        const shown = VERBOSE || level === 'error' ? list : list.slice(0, SHOW_PER_RULE);
        for (const p of shown) console.log(`  ${path.basename(p.file)}:${p.line || 1}  ${p.msg}`);
        if (shown.length < list.length) console.log(`  … and ${list.length - shown.length} more (use --verbose)`);
    }

    const total = data ? data.length : 0;
    console.log(`\n${total} entries checked: ${errors.length} error(s), ${warnings.length} warning(s).`);

    if (process.env.GITHUB_STEP_SUMMARY) {
        const rows = sorted.map(([key, list]) => `| ${key.split(':')[0]} | ${key.split(':')[1]} | ${list.length} |`).join('\n');
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
            `## Struggle Map data check\n\n${total} entries · **${errors.length} errors** · ${warnings.length} warnings\n\n` +
            (rows ? `| Level | Rule | Count |\n|---|---|---|\n${rows}\n` : 'All clear ✅\n'));
    }

    process.exit(errors.length || (STRICT && warnings.length) ? 1 : 0);
}

main();
