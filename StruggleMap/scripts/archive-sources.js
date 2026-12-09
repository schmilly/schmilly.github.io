#!/usr/bin/env node
/*
 * Save every source in data.js to the Internet Archive's Wayback Machine and
 * record the snapshot next to the source as `archive: "https://web.archive.org/web/…"`.
 *
 *   node scripts/archive-sources.js               find or create snapshots, write them into data.js
 *   node scripts/archive-sources.js --dry-run     show what would happen, change nothing
 *   node scripts/archive-sources.js --lookup-only only use snapshots that already exist (fast, no saving)
 *   node scripts/archive-sources.js --limit 20    stop after 20 sources
 *   node scripts/archive-sources.js --social      also try Facebook / Instagram / X (usually login-walled)
 *   node scripts/archive-sources.js --jobs 4      how many URLs to work on at once (default 3)
 *   node scripts/archive-sources.js --time-limit 600   stop cleanly after this many seconds
 *
 * Sources that already have `archive:` are skipped, so it is safe to re-run after
 * adding entries; only the new sources get looked up. data.js is saved every few
 * sources, so stopping it part-way (Ctrl+C) keeps what it has found.
 *
 * Uses the public, anonymous Wayback endpoints, which are rate limited, so it goes
 * slowly on purpose (a few at a time, with pauses between saves).
 *
 * No dependencies: Node 18+ (uses the built-in fetch).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'js', 'data.js');
const LOCATIONS = path.join(ROOT, 'js', 'locations.js');

const argv = process.argv.slice(2);
const flag = f => argv.includes(f);
const DRY = flag('--dry-run');
const LOOKUP_ONLY = flag('--lookup-only');
const SOCIAL = flag('--social');
const opt = (name, dflt) => (argv.includes(name) ? parseInt(argv[argv.indexOf(name) + 1], 10) : dflt);
const LIMIT = opt('--limit', Infinity);
const JOBS = Math.max(1, Math.min(6, opt('--jobs', 3)));
const TIME_LIMIT_MS = opt('--time-limit', 0) * 1000;
// URLs that failed before, so re-runs don't keep retrying them (delete the file to retry).
const FAILED_FILE = path.join(ROOT, 'scripts', '.archive-failed.json');

const SAVE_GAP_MS = 8000;      // between Save Page Now requests
const LOOKUP_GAP_MS = 1200;    // between snapshot lookups
const WRITE_EVERY = 1;         // write data.js after this many new snapshots
const UA = 'StruggleMap-archiver/1.0 (+https://schmilly.github.io/StruggleMap/)';
const SOCIAL_HOSTS = /(^|\.)(facebook\.com|fb\.com|instagram\.com|x\.com|twitter\.com|threads\.net|tiktok\.com)$/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function loadEntries() {
    const ctx = { window: {}, console };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(LOCATIONS, 'utf8'), ctx, { filename: LOCATIONS });
    vm.runInContext(fs.readFileSync(DATA, 'utf8'), ctx, { filename: DATA });
    return vm.runInContext('STRIKE_DATA', ctx);
}

function snapshotUrl(timestamp, original) {
    return `https://web.archive.org/web/${timestamp}/${original}`;
}

async function fetchWithTimeout(url, opts = {}, ms = 60000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
        return await fetch(url, { ...opts, signal: ctrl.signal, headers: { 'User-Agent': UA, ...(opts.headers || {}) } });
    } finally {
        clearTimeout(t);
    }
}

// Latest existing 200 snapshot, or null.
async function lookup(url) {
    const api = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(url)}&output=json&limit=-1&fl=timestamp,original&filter=statuscode:200`;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const res = await fetchWithTimeout(api, {}, 45000);
            if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
            const text = (await res.text()).trim();
            if (!text) return null;
            const rows = JSON.parse(text);
            if (rows.length < 2) return null;
            const [timestamp, original] = rows[rows.length - 1];
            return snapshotUrl(timestamp, original);
        } catch (e) {
            if (attempt === 3) throw e;
            await sleep(5000 * attempt);
        }
    }
    return null;
}

// Ask Save Page Now for a fresh snapshot. Returns the snapshot URL or null.
async function save(url) {
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const res = await fetchWithTimeout(`https://web.archive.org/save/${url}`, { redirect: 'manual' }, 90000);
            const loc = res.headers.get('location') || res.headers.get('content-location');
            if (loc && /\/web\/\d{14}/.test(loc)) {
                return loc.startsWith('http') ? loc : `https://web.archive.org${loc}`;
            }
            if (res.status === 429) { await sleep(60000 * attempt); continue; }
            if (res.status === 200) {
                // Sometimes it answers 200 with the snapshot inline; fall back to a lookup.
                await sleep(3000);
                const found = await lookup(url);
                if (found) return found;
            }
            if (res.status >= 500 || res.status === 520 || res.status === 523) { await sleep(15000 * attempt); continue; }
            return null;
        } catch (e) {
            if (attempt === 3) return null;
            await sleep(15000 * attempt);
        }
    }
    return null;
}

// Add `archive: "…"` to every source in data.js whose url matches and has none yet.
function writeArchives(found) {
    let src = fs.readFileSync(DATA, 'utf8');
    let changed = 0;
    for (const [url, archive] of found) {
        const quoted = JSON.stringify(url).slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(\\burl\\s*:\\s*)(["'])${quoted}\\2(?!\\s*,\\s*archive\\s*:)`, 'g');
        src = src.replace(re, (m, pre, q) => { changed++; return `${pre}${q}${url}${q}, archive: ${q}${archive}${q}`; });
    }
    if (changed && !DRY) fs.writeFileSync(DATA, src);
    return changed;
}

async function main() {
    const entries = loadEntries();
    const todo = new Map(); // url -> count
    let skippedSocial = 0, already = 0;
    for (const e of entries) {
        for (const s of e.sources || []) {
            if (!s || !/^https?:\/\//.test(s.url || '')) continue;
            if (s.archive) { already++; continue; }
            let host = '';
            try { host = new URL(s.url).hostname; } catch { continue; }
            if (!SOCIAL && SOCIAL_HOSTS.test(host)) { skippedSocial++; continue; }
            todo.set(s.url, (todo.get(s.url) || 0) + 1);
        }
    }
    let previouslyFailed = new Set();
    try { previouslyFailed = new Set(JSON.parse(fs.readFileSync(FAILED_FILE, 'utf8'))); } catch { /* none yet */ }
    const retry = flag('--retry-failed');
    const urls = [...todo.keys()].filter(u => retry || !previouslyFailed.has(u)).slice(0, LIMIT);
    const skippedFailed = todo.size - [...todo.keys()].filter(u => retry || !previouslyFailed.has(u)).length;
    if (skippedFailed) console.log(`${skippedFailed} URL(s) failed on an earlier run and are skipped (use --retry-failed to try again).`);
    console.log(`${todo.size} source URL(s) need a snapshot (${already} already have one, ${skippedSocial} social links skipped${SOCIAL ? '' : ' - use --social to try them'}).`);
    if (DRY) console.log('Dry run: nothing will be saved or written.');
    if (!urls.length) return;

    const pending = new Map();
    let ok = 0, created = 0, done = 0;
    const failed = [];
    let stopping = false;
    const started = Date.now();
    process.on('SIGINT', () => {
        if (stopping) process.exit(130);
        stopping = true;
        console.log('\nStopping - finishing the URLs in progress and writing what was found…');
    });

    let next = 0;
    async function worker(w) {
        await sleep(w * 1500); // stagger the start
        while (!stopping && next < urls.length) {
            if (TIME_LIMIT_MS && Date.now() - started > TIME_LIMIT_MS) { stopping = true; break; }
            const url = urls[next++];
            let archive = null, how = 'found  ';
            try {
                archive = await lookup(url);
                await sleep(LOOKUP_GAP_MS);
            } catch (e) {
                console.log(`lookup failed (${e.message}) ${url}`);
            }
            if (!archive && !LOOKUP_ONLY && !DRY) {
                archive = await save(url);
                how = 'saved  ';
                if (archive) created++;
                await sleep(SAVE_GAP_MS);
            }
            done++;
            const tag = `[${done}/${urls.length}]`;
            if (archive) {
                ok++;
                console.log(`${tag} ${how} ${url}`);
                pending.set(url, archive);
                if (pending.size >= WRITE_EVERY) { writeArchives(pending); pending.clear(); }
            } else if (!LOOKUP_ONLY && !DRY) {
                failed.push(url);
                console.log(`${tag} FAILED  ${url}`);
            } else {
                console.log(`${tag} none    ${url}`);
            }
        }
    }
    await Promise.all(Array.from({ length: JOBS }, (_, w) => worker(w)));
    writeArchives(pending);
    if (failed.length && !DRY) {
        failed.forEach(u => previouslyFailed.add(u));
        fs.writeFileSync(FAILED_FILE, JSON.stringify([...previouslyFailed].sort(), null, 1) + '\n');
    }
    const left = urls.length - done;
    if (left > 0) console.log(`\nStopped early: ${left} URL(s) not tried yet - run it again to continue.`);

    console.log(`\nDone: ${ok} archived (${created} newly saved), ${failed.length} failed.`);
    if (failed.length) {
        console.log('These could not be archived (dead link, blocked by the site, or rate limited - try again later):');
        failed.forEach(u => console.log(`  ${u}`));
    }
}

main().catch(e => { console.error(e); process.exit(1); });
