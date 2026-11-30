// ============================================
// Data normalisation, run once after data.js loads and before the app scripts.
// - Cleans up state codes ("Vic" -> "VIC", "Victoria" -> "VIC")
// - Fills in a missing location state from its coordinates
// - Fills in a missing entry state from its locations, union branch or title
// - Provides baseUnions(): "AMWU Victoria" / "AMWU Vic" -> "AMWU"
// Nothing here changes data.js on disk.
// ============================================
(function () {
    'use strict';

    const STATE_NAMES = {
        'NSW': 'NSW', 'NEW SOUTH WALES': 'NSW',
        'VIC': 'VIC', 'VICTORIA': 'VIC',
        'QLD': 'QLD', 'QUEENSLAND': 'QLD',
        'WA': 'WA', 'WESTERN AUSTRALIA': 'WA',
        'SA': 'SA', 'SOUTH AUSTRALIA': 'SA',
        'TAS': 'TAS', 'TASMANIA': 'TAS',
        'ACT': 'ACT', 'AUSTRALIAN CAPITAL TERRITORY': 'ACT',
        'NT': 'NT', 'NORTHERN TERRITORY': 'NT'
    };

    function normalizeState(value) {
        if (!value) return '';
        return STATE_NAMES[String(value).trim().toUpperCase()] || '';
    }

    // The "Unknown" placeholder pin in the middle of Australia: no real location
    function isPlaceholder(lat, lng) {
        return Math.abs(lat + 25.5) < 1e-6 && Math.abs(lng - 134.0) < 1e-6;
    }

    // Murray River (NSW/VIC border) as [lng, lat] points, then the straight line to Cape Howe
    const MURRAY = [
        [141.0, -34.0], [142.1, -34.2], [143.55, -35.34], [144.75, -36.13],
        [146.92, -36.08], [147.9, -36.2], [148.2, -36.8], [149.98, -37.5]
    ];
    function murrayLat(lng) {
        for (let i = 1; i < MURRAY.length; i++) {
            const [x0, y0] = MURRAY[i - 1], [x1, y1] = MURRAY[i];
            if (lng <= x1) return y0 + (y1 - y0) * (lng - x0) / (x1 - x0);
        }
        return MURRAY[MURRAY.length - 1][1];
    }

    // Approximate state from coordinates. Borders are simplified, so this is only
    // used when a location has no state recorded.
    function stateFromCoords(lat, lng) {
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || isPlaceholder(lat, lng)) return '';
        if (lat < -39.2) return 'TAS';
        if (lng < 129) return 'WA';
        if (lng < 138) return lat > -26 ? 'NT' : 'SA';
        if (lng < 141) return lat > -26 ? 'QLD' : 'SA';
        if (lat > -28.9) return 'QLD';
        if (lat < murrayLat(lng)) return 'VIC';
        // ACT box, minus Queanbeyan (NSW) just over the eastern border
        const inActBox = lat > -35.93 && lat < -35.12 && lng > 148.76 && lng < 149.4;
        const queanbeyan = lng > 149.2 && lat > -35.45 && lat < -35.3;
        if (inActBox && !queanbeyan) return 'ACT';
        return 'NSW';
    }

    // ─── Unions ───
    const UNION_ALIASES = {
        'PA': 'Professionals Australia',
        'APESMA': 'Professionals Australia',
        'HSUWA': 'HSU',
        'THE SERVICES UNION': 'The Services Union',
        'TSU': 'The Services Union'
    };
    const STATE_SUFFIX = /\s+(?:\((?:[^)]*)\)|(?:NSW|VIC|Vic|Victoria|QLD|Qld|Queensland|WA|SA|TAS|Tas|Tasmania|ACT|NT)(?:\s*&\s*(?:NSW|VIC|Vic|QLD|Qld|WA|SA|TAS|Tas|ACT|NT))?)$/;

    function cleanUnion(token) {
        let t = token.trim();
        if (!t) return '';
        // A token that is only a state or a note ("NT and others") is not a union
        if (normalizeState(t) || /^(?:NSW|VIC|QLD|WA|SA|TAS|ACT|NT)\b.*\bothers?$/i.test(t)) return '';
        let prev;
        do { prev = t; t = t.replace(STATE_SUFFIX, '').trim(); } while (t !== prev);
        return UNION_ALIASES[t.toUpperCase()] || t;
    }

    // "Offshore Alliance (AWU / MUA)" -> Offshore Alliance, AWU, MUA
    // "AMWU / ETU WA" -> AMWU, ETU
    function baseUnions(unionStr) {
        if (!unionStr) return [];
        const parts = [];
        String(unionStr).replace(/\(([^)]*)\)/g, (m, inner) => {
            // Brackets holding unions (not states) count as separate unions
            if (!/^[\s&A-Za-z]*$/.test(inner) || inner.split(/[\/\\]/).some(x => !normalizeState(x) && !/&/.test(x))) {
                parts.push(...inner.split(/[\/\\]/));
            }
            return '';
        });
        const outside = String(unionStr).replace(/\([^)]*\)/g, ' ');
        parts.unshift(...outside.split(/[\/\\]/));
        const seen = new Set();
        return parts.map(cleanUnion).filter(u => u && !seen.has(u) && seen.add(u));
    }

    // Branch state from a union string: "ASU Victoria" -> VIC, "AMWU / ETU WA" -> WA
    function stateFromUnion(unionStr) {
        if (!unionStr) return '';
        const found = new Set();
        String(unionStr).split(/[\/\\]/).forEach(tok => {
            const t = tok.trim();
            // "AMWU QLD & NT" covers two states, so it can't pick one
            if (/&/.test(t)) { found.add('MULTI1'); found.add('MULTI2'); return; }
            const m = t.match(/\s(NSW|VIC|Vic|Victoria|QLD|Qld|Queensland|WA|SA|TAS|Tas|Tasmania|ACT|NT)$/);
            if (m) found.add(normalizeState(m[1]));
        });
        return found.size === 1 ? [...found][0] : '';
    }

    const TITLE_STATES = [
        [/\bNew South Wales\b|\bNSW\b/, 'NSW'], [/\bVictoria(?:n|ns)?\b|\(Vic\)/, 'VIC'],
        [/\bQueensland\b/, 'QLD'], [/\bWestern Australia(?:n)?\b/, 'WA'],
        [/\bSouth Australia(?:n)?\b/, 'SA'], [/\bTasmania(?:n)?\b|\bTasPorts\b/, 'TAS'],
        [/\bNorthern Territory\b/, 'NT'], [/\bACT\b|\bCanberra\b/, 'ACT']
    ];
    function stateFromTitle(title) {
        if (!title) return '';
        const found = TITLE_STATES.filter(([re]) => re.test(title)).map(([, s]) => s);
        return found.length === 1 ? found[0] : '';
    }

    function normalizeEntries(entries) {
        const stats = { locFilled: 0, entryFilled: 0, stillUnknown: 0 };
        entries.forEach(entry => {
            const locs = Array.isArray(entry.locations) ? entry.locations : [];
            locs.forEach(loc => {
                if (!loc) return;
                const s = normalizeState(loc.state);
                if (s) { loc.state = s; return; }
                const guess = stateFromCoords(loc.lat, loc.lng);
                if (guess) { loc.state = guess; stats.locFilled++; }
            });

            let state = normalizeState(entry.state);
            if (!state) {
                const locStates = [...new Set(locs.map(l => l && l.state).filter(Boolean))];
                state = locStates.length === 1 ? locStates[0]
                    : stateFromUnion(entry.union) || stateFromTitle(entry.title) || '';
                // Placeholder pins inherit the entry's state so the state filter finds them
                if (state) stats.entryFilled++;
            }
            entry.state = state;
            if (!state && !locs.some(l => l && l.state)) stats.stillUnknown++;
        });
        return stats;
    }

    window.StruggleNormalize = {
        normalizeState, stateFromCoords, baseUnions, stateFromUnion, stateFromTitle, normalizeEntries
    };

    if (Array.isArray(window.STRIKE_DATA)) {
        window.StruggleNormalize.lastRun = normalizeEntries(window.STRIKE_DATA);
    }
})();
