// Jetson project page: the token-pooling explorer.
// Data comes from the results table (#results), so the table, Figure 2, the
// pooled scene and the latency/accuracy plot can never disagree.
(function () {
    function init() {
        var I = window.IBR;
        var toggle = document.getElementById('token-toggle');
        var gridHost = document.getElementById('token-grid');
        if (!I || !toggle || !gridHost) return;

        var plotHost = document.getElementById('mini-plot');
        var readout = document.getElementById('token-readout');
        var data = I.results();
        var BUDGET = 500;
        var current = null;

        // ——— radio group: click, or arrow keys / Home / End ———
        var buttons = data.map(function (r) {
            var b = document.createElement('button');
            b.type = 'button';
            b.value = r.tokens;
            b.textContent = r.tokens;
            b.setAttribute('role', 'radio');
            b.setAttribute('aria-checked', 'false');
            b.setAttribute('aria-label', r.tokens + ' image tokens');
            b.tabIndex = -1;
            b.addEventListener('click', function () { select(r.tokens); });
            toggle.appendChild(b);
            return b;
        });

        toggle.addEventListener('keydown', function (e) {
            var i = buttons.indexOf(document.activeElement);
            if (i < 0) return;
            var next = null;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % buttons.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = buttons.length - 1;
            if (next === null) return;
            e.preventDefault();
            buttons[next].focus();
            select(data[next].tokens);
        });

        // ——— pooled scene, crossfaded ———
        function renderGrid(n) {
            var svg = document.createElementNS(I.NS, 'svg');
            svg.setAttribute('viewBox', '0 0 300 300');
            svg.setAttribute('class', 'diagram');
            svg.setAttribute('role', 'img');
            var dims = I.drawTokens(svg, n, 0, 0, 300);
            svg.setAttribute('aria-label', 'A synthetic street scene average-pooled to ' + n + ' tokens (' + dims[0] + '×' + dims[1] + ')');

            var old = Array.prototype.slice.call(gridHost.querySelectorAll('svg'));
            if (I.reduceMotion || !old.length) {
                old.forEach(function (o) { gridHost.removeChild(o); });
                gridHost.appendChild(svg);
                return dims;
            }
            // drop anything still fading from a previous switch, fade the rest out
            old.slice(0, -1).forEach(function (o) { gridHost.removeChild(o); });
            var prev = old[old.length - 1];
            svg.classList.add('leaving');
            gridHost.appendChild(svg);
            void svg.getBoundingClientRect();
            requestAnimationFrame(function () {
                svg.classList.remove('leaving');
                prev.classList.add('leaving');
            });
            setTimeout(function () { if (prev.parentNode) prev.parentNode.removeChild(prev); }, 220);
            return dims;
        }

        // ——— latency vs accuracy, with the 500 ms budget ———
        function renderPlot(n) {
            if (!plotHost) return;
            I.clear(plotHost);
            var svg = document.createElementNS(I.NS, 'svg');
            svg.setAttribute('viewBox', '0 0 320 210');
            svg.setAttribute('class', 'diagram');
            svg.setAttribute('role', 'img');
            svg.setAttribute('aria-label', 'Mean latency against accuracy for each token count, with the ' + BUDGET + ' ms budget. Selected: ' + n + ' tokens.');
            plotHost.appendChild(svg);
            var d = I.pen(svg);

            var x0 = 44, x1 = 304, y0 = 170, y1 = 16;
            var msMin = 300, msMax = 800, accMin = 20, accMax = 60;
            var X = function (ms) { return x0 + (ms - msMin) / (msMax - msMin) * (x1 - x0); };
            var Y = function (a) { return y0 - (a - accMin) / (accMax - accMin) * (y0 - y1); };

            [30, 40, 50].forEach(function (a) {
                d.line(x0, Y(a), x1, Y(a), 'stroke faint', 1);
                d.text(x0 - 6, Y(a) + 4, a + '%', { anchor: 'end', size: 10, cls: 'mono muted' });
            });
            [300, 400, 500, 600, 700, 800].forEach(function (ms) {
                d.text(X(ms), y0 + 15, String(ms), { anchor: 'middle', size: 10, cls: 'mono muted' });
            });
            d.line(x0, y0, x1, y0, 'stroke', 1);
            d.text((x0 + x1) / 2, y0 + 32, 'mean latency (ms)', { anchor: 'middle', size: 10.5, cls: 'muted' });
            d.text(12, (y0 + y1) / 2, 'accuracy', { anchor: 'middle', size: 10.5, cls: 'muted', rotate: -90 });

            d.line(X(BUDGET), y1 - 4, X(BUDGET), y0, 'stroke warn dash', 1.25);
            d.text(X(BUDGET) + 5, y1 + 6, BUDGET + ' ms budget', { size: 10, cls: 'warn' });

            var pts = data.map(function (r) { return { r: r, x: X(r.ms), y: Y(r.acc) }; });
            pts.forEach(function (p) {
                var on = p.r.tokens === n;
                // put the label on the left when a neighbour to the right would collide with it
                var crowded = pts.some(function (q) { return q !== p && q.x > p.x && q.x - p.x < 26 && Math.abs(q.y - p.y) < 12; });
                d.circle(p.x, p.y, on ? 6 : 4.5, on ? 'hot-fill' : 'mid dot');
                d.circle(p.x, p.y, on ? 6 : 4.5, on ? 'stroke hot' : 'stroke accent thin');
                d.text(crowded ? p.x - 9 : p.x + 9, p.y + 4, String(p.r.tokens),
                    { anchor: crowded ? 'end' : 'start', size: 10.5, weight: on ? 600 : null, cls: on ? 'mono hot' : 'mono muted' });
                var hit = d.circle(p.x, p.y, 12, 'pt');
                hit.setAttribute('fill', 'transparent');
                hit.setAttribute('stroke', 'none');
                hit.addEventListener('click', function () { select(p.r.tokens); });
            });
        }

        // ——— one selection, reflected everywhere ———
        function select(n) {
            var r = data.filter(function (x) { return x.tokens === n; })[0];
            if (!r || n === current) return;
            current = n;

            var dims = renderGrid(n);
            renderPlot(n);

            buttons.forEach(function (b) {
                var on = Number(b.value) === n;
                b.setAttribute('aria-checked', String(on));
                b.tabIndex = on ? 0 : -1;
            });
            data.forEach(function (x) {
                if (x.row) x.row.classList.toggle('is-selected', x.tokens === n);
            });
            document.querySelectorAll('[data-diagram="sweep"] .bar[data-tokens]').forEach(function (bar) {
                bar.classList.toggle('is-selected', Number(bar.getAttribute('data-tokens')) === n);
            });
            if (readout) {
                readout.textContent = n + ' tokens (' + dims[0] + '×' + dims[1] + ') → ' + r.ms + ' ms mean latency, ' + r.acc + '% correct' +
                    (r.ms > BUDGET ? ', over the ' + BUDGET + ' ms budget' : '');
            }
        }

        // Figure 2 and the table select too
        document.querySelectorAll('[data-diagram="sweep"] .hit[data-tokens]').forEach(function (hit) {
            hit.addEventListener('click', function () { select(Number(hit.getAttribute('data-tokens'))); });
        });
        data.forEach(function (x) {
            if (x.row) x.row.addEventListener('click', function () { select(x.tokens); });
        });

        select(I.fastest().tokens);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
