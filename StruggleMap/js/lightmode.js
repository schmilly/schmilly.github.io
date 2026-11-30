/* Theme handling for every Struggle Map page.
   The theme is a data-theme attribute on <html>, set here before first paint and saved in localStorage
   under the same 'dm-theme' key the old light/dark toggle used, so anyone's saved choice carries over.
   'dark' (Original) and 'light' are the two original themes; the rest are styled in css/themes.css
   after Earth Elects' themes (Y2K, Metro, Aero, Fluent, Liquid).
   The #theme-toggle button that each page already has now opens a small picker instead of flipping
   between dark and light. */
(function () {
    var KEY = 'dm-theme';
    var THEMES = [
        { id: 'dark',   label: 'Original', title: 'The original dark purple theme' },
        { id: 'light',  label: 'Light',    title: 'The original light theme' },
        { id: 'y2k',    label: 'Y2K',      title: 'Grey and blue, Windows 98 and 2000 style' },
        { id: 'metro',  label: 'Metro',    title: 'Blue plastic windows and buttons, Windows XP Royale style' },
        { id: 'aero',   label: 'Aero',     title: 'Dark blue glass, Vista and Windows 7 style' },
        { id: 'fluent', label: 'Fluent',   title: 'Frosted acrylic panels and flat controls, Windows 10 style' },
        { id: 'liquid', label: 'Liquid',   title: 'Plain dark navy with a teal accent' }
    ];
    var META_COLOURS = { dark: '#1a1a1a', light: '#ffffff', y2k: '#535a57', metro: '#133877', aero: '#051a44', fluent: '#1b1b1f', liquid: '#0f1420' };
    function known(t) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === t) return true; return false; }

    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    var theme = known(stored) ? stored : (prefersLight ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);

    function setMeta(t) {
        var m = document.querySelector('meta[name="theme-color"]');
        if (m) m.setAttribute('content', META_COLOURS[t] || '#1a1a1a');
    }

    window.__dmTheme = {
        key: KEY,
        themes: THEMES,
        get: function () { return document.documentElement.getAttribute('data-theme') || 'dark'; },
        set: function (t) {
            if (!known(t)) t = 'dark';
            document.documentElement.setAttribute('data-theme', t);
            try { localStorage.setItem(KEY, t); } catch (e) {}
            setMeta(t);
            syncPicker();
            window.dispatchEvent(new CustomEvent('dm:themechange', { detail: { theme: t } }));
        },
        /* kept for anything that still calls it: flips between the two original themes */
        toggle: function () { this.set(this.get() === 'light' ? 'dark' : 'light'); }
    };

    /* ── Picker ── */
    var picker = null, btn = null;

    function buildPicker() {
        picker = document.createElement('div');
        picker.className = 'theme-picker';
        picker.id = 'theme-picker';
        picker.setAttribute('role', 'dialog');
        picker.setAttribute('aria-label', 'Choose a theme');
        picker.hidden = true;
        var head = document.createElement('div');
        head.className = 'theme-picker-title';
        head.textContent = 'Theme';
        picker.appendChild(head);
        var row = document.createElement('div');
        row.className = 'theme-picker-buttons';
        THEMES.forEach(function (th) {
            var b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('data-theme-choice', th.id);
            b.title = th.title;
            b.textContent = th.label;
            b.addEventListener('click', function () { window.__dmTheme.set(th.id); });
            row.appendChild(b);
        });
        picker.appendChild(row);
        document.body.appendChild(picker);
        syncPicker();
    }

    function syncPicker() {
        if (!picker) return;
        var t = window.__dmTheme.get();
        var bs = picker.querySelectorAll('button[data-theme-choice]');
        for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(bs[i].getAttribute('data-theme-choice') === t));
    }

    function place() {
        if (!picker || !btn) return;
        var r = btn.getBoundingClientRect();
        var w = picker.offsetWidth, h = picker.offsetHeight;
        var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
        var left = Math.min(Math.max(8, r.left), vw - w - 8);
        var top = r.bottom + 8;
        if (top + h > vh - 8) top = Math.max(8, r.top - h - 8);
        picker.style.left = left + 'px';
        picker.style.top = top + 'px';
    }

    function open() {
        picker.hidden = false;
        place();
        btn.setAttribute('aria-expanded', 'true');
        var on = picker.querySelector('button[aria-pressed="true"]');
        if (on) on.focus({ preventScroll: true });
    }
    function close(refocus) {
        if (!picker || picker.hidden) return;
        picker.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        if (refocus) btn.focus();
    }

    /* Fluent's "reveal" light: a soft glow that follows the pointer across a button */
    document.addEventListener('pointermove', function (e) {
        if (document.documentElement.getAttribute('data-theme') !== 'fluent') return;
        var el = e.target.closest && e.target.closest('button, .chip, .filter-chip, .page-nav a, .cal-back');
        if (!el) return;
        var r = el.getBoundingClientRect();
        el.style.setProperty('--rx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--ry', (e.clientY - r.top) + 'px');
    }, { passive: true });

    document.addEventListener('DOMContentLoaded', function () {
        setMeta(window.__dmTheme.get());
        btn = document.getElementById('theme-toggle');
        if (!btn) return;
        buildPicker();
        btn.removeAttribute('aria-pressed');
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'theme-picker');
        btn.setAttribute('aria-label', 'Change theme');
        btn.title = 'Change theme';
        var icon = btn.querySelector('.theme-icon');
        if (icon) icon.textContent = '🎨';
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (picker.hidden) open(); else close(false);
        });
        document.addEventListener('click', function (e) {
            if (!picker.hidden && !picker.contains(e.target) && e.target !== btn) close(false);
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') close(true);
        });
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
    });
})();
