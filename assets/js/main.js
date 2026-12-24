(function () {
    var root = document.documentElement;

    function isEditable(node) {
        return !!node && (node.isContentEditable || /^(input|textarea|select)$/i.test(node.nodeName));
    }

    // A letter key does the same as its button, except while typing or as part of another shortcut
    function shortcut(button, letter, run) {
        button.setAttribute('aria-keyshortcuts', letter.toUpperCase());
        document.addEventListener('keydown', function (e) {
            if (e.key !== letter && e.key !== letter.toUpperCase()) return;
            if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || e.defaultPrevented) return;
            if (isEditable(e.target) || isEditable(document.activeElement)) return;
            run();
        });
    }

    // ——— audit mode: site.css shows how each number was obtained while the attribute is on ———
    var audit = document.getElementById('audit-toggle');

    function auditing() { return root.getAttribute('data-audit-mode') === 'on'; }
    // The notes open on hover or focus, so while the mode is on each noted claim is a tab stop
    function syncAudit() {
        var on = auditing();
        audit.setAttribute('aria-pressed', String(on));
        Array.prototype.forEach.call(document.querySelectorAll('[data-audit-note]'), function (claim) {
            if (on) claim.setAttribute('tabindex', '0');
            else claim.removeAttribute('tabindex');
        });
    }
    function switchAudit() {
        if (auditing()) root.removeAttribute('data-audit-mode');
        else root.setAttribute('data-audit-mode', 'on');
        syncAudit();
    }

    if (audit) {
        syncAudit();
        audit.addEventListener('click', switchAudit);
        shortcut(audit, 'a', switchAudit);
    }

    // ——— theme ———
    var toggle = document.getElementById('theme-toggle');
    if (!toggle) return;

    var moon = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
    var sun = '<circle cx="12" cy="12" r="4.5"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>';
    var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

    // The browser's own bar takes its colour from two <meta name="theme-color"> tags, one per
    // system scheme. A chosen theme can differ from the system's, so it has to set both.
    var bars = Array.prototype.map.call(document.querySelectorAll('meta[name="theme-color"]'), function (meta) {
        return { meta: meta, own: meta.content, scheme: /dark/.test(meta.media) ? 'dark' : 'light' };
    });

    function currentTheme() {
        return root.getAttribute('data-theme') || (systemDark.matches ? 'dark' : 'light');
    }

    // bring the icon and the browser bar in line with the page
    function sync() {
        var theme = currentTheme(), chosen = root.hasAttribute('data-theme');
        toggle.querySelector('svg').innerHTML = theme === 'dark' ? sun : moon;
        var match = bars.filter(function (b) { return b.scheme === theme; })[0];
        bars.forEach(function (b) { b.meta.content = chosen && match ? match.own : b.own; });
    }

    // Links and borders have colour transitions for hovering. Left on during a theme change they
    // trail behind the rest of the page, so they are off while the new colours are applied.
    function withoutTransitions(change) {
        var off = document.createElement('style');
        off.textContent = '*, *::before, *::after { transition: none !important; }';
        document.head.appendChild(off);
        change();
        void document.body.offsetWidth; // apply the new colours now, while transitions are off
        setTimeout(function () { off.remove(); }, 1);
    }

    function switchTheme() {
        var next = currentTheme() === 'dark' ? 'light' : 'dark';
        withoutTransitions(function () {
            root.setAttribute('data-theme', next);
            sync();
        });
        try { localStorage.setItem('ibr-theme', next); } catch (e) {}
    }

    sync();
    if (systemDark.addEventListener) systemDark.addEventListener('change', sync); // absent before Safari 14
    toggle.addEventListener('click', switchTheme);
    toggle.title = 'Light or dark (T)';
    shortcut(toggle, 't', switchTheme);
})();
