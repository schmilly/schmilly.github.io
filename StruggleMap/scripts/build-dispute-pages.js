#!/usr/bin/env node
/*
 * Build one small page per dispute at d/<actionId>/index.html.
 *
 *   node scripts/build-dispute-pages.js
 *
 * Each page is what a link like https://struggle-map.schmilly.xyz/d/twu-centurion-2026/
 * serves. It carries that dispute's title and summary as link-preview tags (Open Graph /
 * Twitter), so Facebook, Discord, Signal, X etc. show the dispute rather than the
 * generic site preview, then sends the browser on to the map, which opens the dispute
 * and keeps /d/<actionId>/ in the address bar.
 *
 * Pages for disputes that no longer exist are removed. Run after changing data.js;
 * the "Struggle Map dispute pages" GitHub job does this automatically on push.
 *
 * No dependencies: plain Node 18+.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'd');
const SITE = (process.env.STRUGGLE_MAP_SITE || 'https://struggle-map.schmilly.xyz').replace(/\/$/, '');
const IMAGE = `${SITE}/assets/StruggleMapLogo.png`;

const TYPE_LABELS = {
    strike: 'Strike', stoppage: 'Stoppage', action: 'Industrial action', lockout: 'Lockout',
    protest: 'Protest', update: 'Update', resolved: 'Resolved', ballot: 'Ballot',
    ballotpass: 'Ballot passed', ballotfail: 'Ballot failed', scab: 'Scab alert', other: 'Other',
};

function load() {
    const ctx = { window: {}, console };
    vm.createContext(ctx);
    for (const f of ['locations.js', 'data.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
    }
    return vm.runInContext('STRIKE_DATA', ctx);
}

const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

function fmtDate(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return '';
    const [y, m, day] = d.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day} ${months[m - 1]} ${y}`;
}

// Same "latest entry" rule as the map: by start date, then end date, then id.
function groupDisputes(entries) {
    const byAction = new Map();
    for (const e of entries) {
        if (!e || !e.actionId) continue;
        (byAction.get(e.actionId) || byAction.set(e.actionId, []).get(e.actionId)).push(e);
    }
    const out = [];
    byAction.forEach((list, actionId) => {
        list.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')
            || (a.endDate || a.startDate || '').localeCompare(b.endDate || b.startDate || '')
            || (a.id || 0) - (b.id || 0));
        out.push({ actionId, entries: list, latest: list[list.length - 1], first: list[0] });
    });
    return out;
}

// Only characters that are safe as a folder name and in a URL path.
const safeId = id => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id);

function page(d) {
    const e = d.latest;
    const states = [...new Set([e.state, ...(e.locations || []).map(l => l && l.state)].filter(Boolean))];
    const where = states.length >= 3 ? 'National' : states.join(' & ');
    const status = e.endDate ? (e.type === 'resolved' ? 'Resolved' : `Ended ${fmtDate(e.endDate)}`) : 'Ongoing';
    const meta = [TYPE_LABELS[e.type] || 'Dispute', e.union, where, `${fmtDate(d.first.startDate)}${d.entries.length > 1 ? ` – ${status}` : ''}`]
        .filter(Boolean).join(' · ');
    const title = e.title || d.actionId;
    const description = clip(`${meta}. ${plain(e.description)}`, 280);
    const url = `${SITE}/d/${encodeURIComponent(d.actionId)}/`;
    const id = JSON.stringify(d.actionId);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Struggle Map</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Struggle Map">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(IMAGE)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(IMAGE)}">
<script>location.replace('../../' + location.search + '#' + encodeURIComponent(${id}));</script>
</head>
<body>
<p><a href="../../#${esc(encodeURIComponent(d.actionId))}">${esc(title)} — open on Struggle Map</a></p>
</body>
</html>
`;
}

function main() {
    const disputes = groupDisputes(load());
    fs.mkdirSync(OUT, { recursive: true });
    let written = 0, unchanged = 0, skipped = [];
    const keep = new Set();
    for (const d of disputes) {
        if (!safeId(d.actionId)) { skipped.push(d.actionId); continue; }
        keep.add(d.actionId);
        const dir = path.join(OUT, d.actionId);
        const file = path.join(dir, 'index.html');
        const html = page(d);
        if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === html) { unchanged++; continue; }
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file, html);
        written++;
    }
    // Remove pages for disputes that are gone (renamed actionId, merged, deleted).
    let removed = 0, notRemoved = [];
    for (const name of fs.readdirSync(OUT)) {
        const dir = path.join(OUT, name);
        if (keep.has(name) || !fs.statSync(dir).isDirectory()) continue;
        try { fs.rmSync(dir, { recursive: true }); removed++; } catch (e) { notRemoved.push(name); }
    }
    console.log(`Dispute pages: ${written} written, ${unchanged} unchanged, ${removed} removed (${keep.size} disputes).`);
    if (skipped.length) console.log(`Skipped (actionId not usable in a URL): ${skipped.join(', ')}`);
    if (notRemoved.length) console.log(`Could not remove old pages: ${notRemoved.join(', ')}`);
}

main();
