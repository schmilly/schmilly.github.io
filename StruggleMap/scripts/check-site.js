#!/usr/bin/env node
/*
 * Struggle Map site check.
 *
 *   node scripts/check-site.js
 *
 * - Every js/*.js file parses (syntax check, without running it).
 * - Every local file an HTML page links to (scripts, stylesheets, images,
 *   other pages) exists, so a rename can't silently break the live site.
 *
 * No dependencies: plain Node 18+.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const IN_GITHUB = !!process.env.GITHUB_ACTIONS;
const REL = f => path.relative(path.resolve(ROOT, '..'), f).split(path.sep).join('/');
const problems = [];

function fail(file, line, msg) {
    problems.push({ file, line, msg });
    if (IN_GITHUB) console.log(`::error file=${REL(file)},line=${line}::${msg}`);
}

// 1. JS syntax
for (const dir of ['js', 'scripts']) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const name of fs.readdirSync(full).filter(n => n.endsWith('.js'))) {
        const file = path.join(full, name);
        let code = fs.readFileSync(file, 'utf8');
        if (code.startsWith('#!')) code = '//' + code; // allow a shebang line
        try {
            new vm.Script(code, { filename: file });
        } catch (e) {
            const m = /:(\d+)/.exec(String(e.stack).split('\n')[0]);
            fail(file, m ? +m[1] : 1, `Syntax error: ${e.message}`);
        }
    }
}

// 2. Local links in HTML pages
const ATTR = /\b(?:src|href)\s*=\s*"([^"]+)"/g;
for (const name of fs.readdirSync(ROOT).filter(n => n.endsWith('.html'))) {
    const file = path.join(ROOT, name);
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
        for (const m of line.matchAll(ATTR)) {
            let ref = m[1].trim();
            if (/^(https?:|mailto:|tel:|data:|javascript:|#|\/\/)/i.test(ref) || ref.includes('${')) continue;
            ref = decodeURIComponent(ref.split('#')[0].split('?')[0]);
            if (!ref) continue;
            const target = ref.startsWith('/') ? path.join(ROOT, '..', ref) : path.join(ROOT, ref);
            if (!fs.existsSync(target)) fail(file, i + 1, `Missing file: ${m[1]}`);
        }
    });
}

for (const p of problems) console.log(`ERROR ${path.relative(ROOT, p.file)}:${p.line}  ${p.msg}`);
console.log(problems.length ? `\n${problems.length} problem(s) found.` : 'Site check passed: scripts parse and all local links resolve.');
process.exit(problems.length ? 1 : 0);
