// Small SVG diagrams, drawn from code so they follow the light/dark theme.
// Any element with data-diagram="name" gets an <svg> with that drawing;
// its data-label becomes the svg's accessible name.
//
// House style for the 240 x 150 thumbnails: a 14-unit margin on every side,
// labels at 9 units or larger, near-square corners, numbers in mono (at most
// weight 500, the heaviest the site loads), cold = accent, hot = hot, and warn
// only for failures and budget lines.
(function () {
    var NS = 'http://www.w3.org/2000/svg';

    // A 240px-wide thumbnail leaves 238 x 148px inside its border, which this viewBox maps one to
    // one. The half-unit offset puts whole coordinates on pixel centres, so a 1-unit stroke there
    // fills exactly one pixel; a shape with no stroke is sharp when its edges are on halves.
    var THUMB_VIEW = '0.5 0.5 238 148';

    var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var clipCount = 0;

    // read live, so changing the system setting takes effect without a reload
    function reduced() { return !!(motionQuery && motionQuery.matches); }

    // Fade a node in. Returns the animation, or null when nothing was animated.
    function fadeIn(node, ms) {
        if (reduced() || !node.animate) return null;
        return node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
    }

    function pen(svg) {
        function el(tag, attrs, cls) {
            var n = document.createElementNS(NS, tag);
            for (var k in attrs) n.setAttribute(k, attrs[k]);
            if (cls) n.setAttribute('class', cls);
            svg.appendChild(n);
            return n;
        }
        var d = {
            el: el,
            rect: function (x, y, w, h, cls, rx) {
                return el('rect', { x: x, y: y, width: w, height: h, rx: rx == null ? 3 : rx, 'stroke-width': 1.25 }, cls || 'stroke');
            },
            // a filled rectangle with an outline (the theme classes set one or the other)
            box: function (x, y, w, h, fill, line, rx) {
                d.rect(x, y, w, h, fill, rx);
                return d.rect(x, y, w, h, line, rx);
            },
            // a bar standing on a baseline: only the top corners are rounded
            column: function (x, y, w, h, cls) {
                var r = Math.min(1, h);
                return d.path('M' + x + ' ' + (y + h) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y +
                    'H' + (x + w - r) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'V' + (y + h) + 'Z', cls);
            },
            line: function (x1, y1, x2, y2, cls, sw) {
                return el('line', { x1: x1, y1: y1, x2: x2, y2: y2, 'stroke-width': sw || 1.25 }, cls || 'stroke');
            },
            path: function (dd, cls, sw) {
                return el('path', { d: dd, 'stroke-width': sw || 1.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, cls || 'stroke');
            },
            circle: function (cx, cy, r, cls) {
                return el('circle', { cx: cx, cy: cy, r: r, 'stroke-width': 1.25 }, cls || 'stroke');
            },
            text: function (x, y, s, o) {
                o = o || {};
                var t = el('text', { x: x, y: y, 'font-size': o.size || 11 }, o.cls || '');
                if (o.anchor) t.setAttribute('text-anchor', o.anchor);
                if (o.weight) t.setAttribute('font-weight', o.weight);
                if (o.rotate) t.setAttribute('transform', 'rotate(' + o.rotate + ' ' + x + ' ' + y + ')');
                t.textContent = s;
                return t;
            },
            // text with subscripts: parts are strings or { sub: '0' }
            rich: function (x, y, parts, o) {
                var t = d.text(x, y, '', o), size = (o && o.size) || 11, drop = 0;
                parts.forEach(function (p) {
                    var isSub = typeof p !== 'string', want = isSub ? size * 0.2 : 0;
                    var s = document.createElementNS(NS, 'tspan');
                    s.textContent = isSub ? p.sub : p;
                    if (want !== drop) s.setAttribute('dy', want - drop);
                    if (isSub) s.setAttribute('font-size', size * 0.72);
                    drop = want;
                    t.appendChild(s);
                });
                return t;
            },
            // an open arrowhead at (x, y) pointing along angle a
            head: function (x, y, a, cls, len) {
                var L = len || 5.5, s = 0.5;
                return d.path('M' + (x - L * Math.cos(a - s)) + ' ' + (y - L * Math.sin(a - s)) +
                    ' L' + x + ' ' + y +
                    ' L' + (x - L * Math.cos(a + s)) + ' ' + (y - L * Math.sin(a + s)), cls);
            },
            arrow: function (x1, y1, x2, y2, cls) {
                d.line(x1, y1, x2, y2, cls);
                d.head(x2, y2, Math.atan2(y2 - y1, x2 - x1), cls);
            },
            hatch: function (x, y, w, h, gap, cls) {
                // diagonal hatching clipped to a rectangle
                var id = 'ibr-hatch-' + (++clipCount);
                var cp = el('clipPath', { id: id });
                var r = document.createElementNS(NS, 'rect');
                r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', h);
                cp.appendChild(r);
                var dd = '';
                for (var i = -h; i < w; i += gap) dd += 'M' + (x + i) + ' ' + (y + h) + ' l' + h + ' ' + (-h);
                var p = d.path(dd, (cls || 'stroke') + ' thin', 0.8);
                p.setAttribute('clip-path', 'url(#' + id + ')');
                return p;
            },
            group: function (cls) {
                return pen(el('g', {}, cls));
            }
        };
        d.node = svg;
        return d;
    }

    function dim(node, opacity) { node.setAttribute('opacity', opacity); return node; }
    function visible(g, on) { g.node.style.display = on ? '' : 'none'; }

    // ——— timing helpers for looped drawings (times in ms) ———
    // 0 before a, 1 after b, linear in between
    function ramp(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
    // rises for `up` from a, holds, then falls for `down` to reach 0 at b
    function pulse(t, a, b, up, down) { return Math.min(ramp(t, a, a + up), 1 - ramp(t, b - down, b)); }
    function smooth(k) { return k * k * (3 - 2 * k); }

    // Calls render(t, level) every frame while a drawing is hovered, focused from the keyboard or
    // tapped. t loops over `period`; level fades 0 to 1 on the way in and back on the way out, and
    // once it is 0 the clock stops, so the static drawing is what remains. Off screen the clock
    // waits where it is. With reduced motion it never starts and the drawing is not a tab stop.
    function loopWhileActive(svg, host, period, render) {
        var FADE = 240;
        var hovered = false, focused = false, tapped = false, touch = false, onScreen = true;
        var frame = 0, last = null, t = 0, level = 0;

        function wanted() { return (hovered || focused || tapped) && !reduced(); }

        function tick(now) {
            var dt = last === null ? 0 : Math.max(0, Math.min(now - last, 50));
            last = now;
            level = reduced() ? 0 : Math.max(0, Math.min(1, level + (wanted() ? dt : -dt) / FADE));
            if (level === 0 && !wanted()) {
                frame = 0;
                last = null;
                t = 0;
                render(0, 0);
                return;
            }
            t = (t + dt) % period;
            render(t, level);
            frame = requestAnimationFrame(tick);
        }

        function update() {
            if (!onScreen) {
                cancelAnimationFrame(frame);
                frame = 0;
                last = null;
            } else if (!frame && (wanted() || level > 0)) {
                frame = requestAnimationFrame(tick);
            }
        }

        host.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { hovered = true; update(); } });
        host.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') { hovered = false; update(); } });
        // touch has no hover, so a tap starts the loop and the next one stops it
        host.addEventListener('pointerdown', function (e) { touch = e.pointerType === 'touch'; });
        host.addEventListener('click', function () { if (touch) { tapped = !tapped; update(); } });
        svg.addEventListener('focus', function () { focused = svg.matches(':focus-visible'); update(); });
        svg.addEventListener('blur', function () { focused = tapped = false; update(); });

        if (window.IntersectionObserver) {
            new IntersectionObserver(function (entries) {
                onScreen = entries[entries.length - 1].isIntersecting;
                update();
            }).observe(host);
        }

        function followMotionSetting() {
            if (reduced()) {
                svg.removeAttribute('tabindex');
                focused = tapped = false; // losing the tab stop need not fire blur
            } else {
                svg.setAttribute('tabindex', '0');
            }
            update();
        }
        followMotionSetting();
        if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', followMotionSetting);

        render(0, 0);
    }

    // Buttons under a thumbnail, styled by .thumb-tabs. Each name is a list of parts, as in
    // pen.rich. A thumbnail without a .thumb-wrap gets none, because it may itself be a link.
    function tabs(host, label, names, pick) {
        var wrap = host.parentNode, group = null, buttons = [];
        if (wrap.classList.contains('thumb-wrap')) {
            group = document.createElement('div');
            group.className = 'thumb-tabs';
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', label);
            buttons = names.map(function (parts, i) {
                var b = document.createElement('button');
                b.type = 'button';
                parts.forEach(function (p) {
                    if (typeof p === 'string') { b.appendChild(document.createTextNode(p)); return; }
                    var s = document.createElement('sub');
                    s.textContent = p.sub;
                    s.style.lineHeight = '0';
                    b.appendChild(s);
                });
                b.addEventListener('click', function () { pick(i); });
                group.appendChild(b);
                return b;
            });
            wrap.insertBefore(group, host.nextSibling);
        }
        return {
            contains: function (node) { return !!group && group.contains(node); },
            select: function (i) {
                buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
            }
        };
    }

    // ——— Jetson sweep data ———
    // On the project page the results table is the single source of truth;
    // the homepage has no table, so it falls back to the same numbers here.
    var JETSON_FALLBACK = [
        { tokens: 576, ms: 747, acc: 25, unknown: 46 },
        { tokens: 192, ms: 443, acc: 39, unknown: 39 },
        { tokens: 81, ms: 365, acc: 50, unknown: 32 },
        { tokens: 36, ms: 346, acc: 50, unknown: 36 },
        { tokens: 9, ms: 373, acc: 43, unknown: 36 }
    ];
    var resultsCache = null;

    function results() {
        if (resultsCache) return resultsCache;
        var body = document.querySelector('#results tbody');
        if (!body) return (resultsCache = JETSON_FALLBACK);
        var num = function (td) { return parseFloat(td.textContent.replace(/[^0-9.]/g, '')); };
        var rows = [];
        Array.prototype.forEach.call(body.rows, function (tr) {
            var c = tr.cells;
            if (c.length < 3) return;
            var r = { tokens: num(c[0]), ms: num(c[1]), acc: num(c[2]), unknown: c[3] ? num(c[3]) : null, row: tr };
            if (isNaN(r.tokens) || isNaN(r.ms)) return;
            tr.setAttribute('data-tokens', r.tokens);
            rows.push(r);
        });
        return (resultsCache = rows.length ? rows : JETSON_FALLBACK);
    }

    function fastest() {
        return results().reduce(function (a, b) { return b.ms < a.ms ? b : a; });
    }

    // token grids as pooled from SigLIP's 24x24 patch grid
    var GRID = { 576: [24, 24], 192: [12, 16], 81: [9, 9], 36: [6, 6], 9: [3, 3] };
    function gridDims(n) {
        if (GRID[n]) return GRID[n];
        var g = Math.round(Math.sqrt(n));
        return [g, g];
    }

    // A made-up street scene (sky, a crossing light, a zebra crossing), not the model's real input.
    function scene(u, v) {
        if (Math.hypot(u - 0.8, v - 0.2) < 0.075) return [0.2, 0.8, 0.35];
        if (u > 0.785 && u < 0.815 && v > 0.2 && v < 0.62) return [0.15, 0.15, 0.15];
        if (u > 0.73 && u < 0.87 && v > 0.08 && v < 0.32) return [0.12, 0.12, 0.14];
        if (v < 0.48) return [0.74, 0.79, 0.86];
        if (v < 0.56) return [0.55, 0.53, 0.5];
        var stripe = Math.floor(Math.pow((v - 0.56) / 0.44, 0.7) * 7) % 2 === 0;
        return stripe ? [0.93, 0.93, 0.9] : [0.28, 0.28, 0.3];
    }

    // Average-pool the scene into n tokens and draw them into `parent` at (x, y), size x size.
    function drawTokens(parent, n, x, y, size) {
        var dims = gridDims(n), cols = dims[0], rows = dims[1];
        var cw = size / cols, ch = size / rows, sub = Math.max(2, Math.round(48 / Math.max(cols, rows)));
        var tiles = document.createElementNS(NS, 'g');
        // tiles snap to device pixels and overlap their neighbour slightly, so no seams show
        tiles.setAttribute('shape-rendering', 'crispEdges');
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                var acc = [0, 0, 0];
                for (var i = 0; i < sub; i++) for (var j = 0; j < sub; j++) {
                    var px = scene((c + (i + 0.5) / sub) / cols, (r + (j + 0.5) / sub) / rows);
                    acc[0] += px[0]; acc[1] += px[1]; acc[2] += px[2];
                }
                var k = sub * sub, rect = document.createElementNS(NS, 'rect');
                rect.setAttribute('x', x + c * cw);
                rect.setAttribute('y', y + r * ch);
                rect.setAttribute('width', cw + (c < cols - 1 ? 0.5 : 0));
                rect.setAttribute('height', ch + (r < rows - 1 ? 0.5 : 0));
                rect.setAttribute('fill', 'rgb(' + Math.round(acc[0] / k * 255) + ',' + Math.round(acc[1] / k * 255) + ',' + Math.round(acc[2] / k * 255) + ')');
                tiles.appendChild(rect);
            }
        }
        parent.appendChild(tiles);
        var grid = document.createElementNS(NS, 'path'), dd = '';
        for (var t = 1; t < cols; t++) dd += 'M' + (x + t * cw) + ' ' + y + 'V' + (y + size);
        for (var u = 1; u < rows; u++) dd += 'M' + x + ' ' + (y + u * ch) + 'H' + (x + size);
        grid.setAttribute('d', dd);
        grid.setAttribute('class', 'grid-line');
        grid.setAttribute('stroke-width', Math.max(cols, rows) > 12 ? 0.4 : 1);
        parent.appendChild(grid);
        return dims;
    }

    var drawings = {
        // ——— thumbnails: drawn on 240 x 150 units, see THUMB_VIEW ———
        // hot = VRAM (the working set), cold = DRAM and the Wi-Fi link. Hovering or focusing loops
        // one decode step. It shows the design, not measurements: the timing is for reading.
        thesis: function (d, svg, host) {
            // client
            d.rect(14, 49, 28, 52, 'stroke', 5);
            d.line(25, 54.5, 31, 54.5, 'stroke thin');
            d.rect(19, 62, 13, 4.5, 'mid', 2);
            d.rect(24, 70, 13, 4.5, 'soft', 2);
            d.rect(19, 78, 13, 4.5, 'mid', 2);
            d.rect(24, 86, 13, 4.5, 'soft', 2);
            d.text(28, 114, 'client', { anchor: 'middle', cls: 'muted', size: 9.5 });

            // Wi-Fi: only token-sized messages cross it
            var SLOTS = 5, slotX = function (i) { return 50.5 + i * 10; };
            [5, 10, 15].forEach(function (r) {
                var k = r * Math.SQRT1_2;
                d.path('M' + (73 - k) + ' ' + (62 - k) + 'A' + r + ' ' + r + ' 0 0 1 ' + (73 + k) + ' ' + (62 - k), 'stroke accent');
            });
            d.circle(73, 61.5, 1.3, 'accent');
            for (var s = 0; s < SLOTS; s++) d.box(slotX(s), 72.5, 5, 5, 'mid', 'stroke accent thin', 1);
            d.text(73, 93, 'tokens only', { anchor: 'middle', cls: 'accent', size: 9.5 });

            // server: three tiers of three pages, with cold pages prefetched upwards
            var VRAM = 0, DRAM = 1, NVME = 2, PITCH = 33;
            var tierY = function (i) { return 36 + i * PITCH; };
            var pageX = function (k) { return 186 + k * 9.5; };
            var pageY = function (i) { return tierY(i) + 7; };
            var resident = []; // the tint of each page in VRAM
            d.rect(104, 14, 122, 122, 'stroke', 2);
            d.text(165, 28.5, 'H800 node', { anchor: 'middle', size: 10, weight: 600 });
            [
                ['VRAM · hot', 'hot-fill', 'stroke hot thin', 'mono hot'],
                ['DRAM · cold', 'soft', 'stroke accent thin', 'mono accent'],
                ['NVMe', '', 'stroke thin', 'mono muted']
            ].forEach(function (tier, i) {
                if (tier[1]) d.rect(112, tierY(i), 106, 26, tier[1], 1);
                var frame = d.rect(112, tierY(i), 106, 26, tier[2], 1);
                if (i === NVME) dim(frame, 0.4);
                d.text(118, tierY(i) + 16.3, tier[0], { size: 9.5, cls: tier[3] });
                for (var k = 0; k < 3; k++) {
                    if (tier[1]) {
                        var tint = d.rect(pageX(k), pageY(i), 7, 12, i === VRAM ? 'hot-fill' : 'mid', 1);
                        if (i === VRAM) resident.push(tint);
                    }
                    var cell = d.rect(pageX(k), pageY(i), 7, 12, tier[2], 1);
                    if (i === NVME) dim(cell, 0.4);
                }
            });
            d.arrow(208.5, 75, 208.5, 57, 'stroke hot');
            d.arrow(208.5, 108, 208.5, 90, 'stroke accent');

            // The loop. Tinted = resident, solid = running or moving. A token arrives; the three layers
            // in VRAM run in turn, and while the first two run the third slot is refilled from DRAM and
            // its DRAM page from NVMe, so the page is in place before its layer starts; a token goes back.
            var live = d.group(), packets = [], running = [];
            for (var p = 0; p < SLOTS; p++) packets.push(live.rect(slotX(p), 72.5, 5, 5, 'accent', 1));
            for (var l = 0; l < 3; l++) running.push(live.rect(pageX(l), pageY(VRAM), 7, 12, 'hot', 1));
            var hotFrame = live.rect(112, tierY(VRAM), 106, 26, 'stroke hot', 1);
            var coldFrame = live.rect(112, tierY(DRAM), 106, 26, 'stroke accent', 1);
            hotFrame.setAttribute('stroke-width', 2);
            coldFrame.setAttribute('stroke-width', 2);
            var staged = live.rect(pageX(2), pageY(NVME), 7, 12, 'accent', 1);
            var fetched = live.rect(pageX(2), pageY(DRAM), 7, 12, 'accent', 1);
            var warmed = live.rect(pageX(2), pageY(DRAM), 7, 12, 'hot', 1); // the same page, turning hot

            // brightness of a slot as a packet passes: a sharp front and a short tail, dark at k = 0 and 1
            function packet(slot, k) {
                var behind = -0.5 + k * (SLOTS + 1.1) - slot;
                return Math.max(0, behind < 0 ? 1 + 2 * behind : 1 - behind / 1.6);
            }

            loopWhileActive(svg, host, 4600, function (t, level) {
                visible(live, level > 0);
                dim(live.node, level); // on the group, so stacked shapes fade as one

                var sent = ramp(t, 0, 800), returned = ramp(t, 3200, 4000);
                packets.forEach(function (n, i) {
                    dim(n, Math.max(packet(i, sent), packet(SLOTS - 1 - i, returned)));
                });
                running.forEach(function (n, i) { dim(n, pulse(t, 800 + i * 800, 1680 + i * 800, 120, 160)); });
                dim(hotFrame, pulse(t, 800, 3280, 160, 240));
                dim(coldFrame, pulse(t, 900, 2500, 160, 240));

                // DRAM to VRAM: the slot empties, the page rises and turns hot as it crosses over
                dim(resident[2], 1 - level * pulse(t, 800, 2150, 100, 200));
                var rise = smooth(ramp(t, 1000, 1900)), heat = ramp(rise, 0.55, 0.9);
                var shown = pulse(t, 900, 2150, 100, 200);
                fetched.setAttribute('y', pageY(DRAM) - PITCH * rise);
                warmed.setAttribute('y', pageY(DRAM) - PITCH * rise);
                dim(fetched, heat < 1 ? shown : 0);
                dim(warmed, shown * heat);

                // NVMe to DRAM, one step behind
                staged.setAttribute('y', pageY(NVME) - PITCH * smooth(ramp(t, 1400, 2300)));
                dim(staged, pulse(t, 1300, 2500, 100, 200));
            });
        },

        // Model stitching, two views. Blue is PaliGemma, orange is the robot policy, and each
        // number takes the colour of the model that produces the caption. Strips are the 18
        // language-model blocks. Hovering or focusing previews the second view; the buttons, or a
        // click on the drawing, pick one for good.
        vlaStitch: function (d, svg, host) {
            var PI0 = ['π', { sub: '0' }], PI05 = ['π', { sub: '0.5' }];
            var X0 = 40, STEP = 6;

            svg.setAttribute('aria-label', 'Two views of model stitching. π₀: PaliGemma blocks stitched at R17 into π₀\'s readout still caption at 47.1 CIDEr-D, ' +
                'while π₀\'s image tokens lose 36.8 mAP upstream. π₀.₅: its blocks 0 to 9 stitched at H9 into PaliGemma reach 39.7% R@1, while its own head collapses to 0.0 CIDEr-D.');

            // the image, as patches, feeding both rows
            for (var r = 0; r < 3; r++) {
                for (var c = 0; c < 3; c++) d.rect(14 + c * 6, 59 + r * 6, 5, 5, (r + c) % 2 ? 'soft' : 'mid', 1);
            }
            d.path('M32 67.5q3 0 3 -3V46q0 -3 3 -3', 'stroke thin');
            d.path('M32 67.5q3 0 3 3V89q0 3 3 3', 'stroke thin');

            // n consecutive blocks, drawn as one ruled strip
            function strip(g, x, n, y, h, fill, line) {
                var dd = '';
                for (var i = 1; i < n; i++) dd += 'M' + (x + i * STEP) + ' ' + y + 'v' + h;
                if (fill) g.rect(x, y, n * STEP, h, fill, 1);
                dim(g.path(dd, line + ' thin'), 0.4);
                g.rect(x, y, n * STEP, h, line, 1);
            }
            // cross-stitches over the gap between the two models
            function seam(g, x, name) {
                [36, 43, 50].forEach(function (y) {
                    g.path('M' + (x - 3) + ' ' + (y - 3) + 'l6 6m0 -6l-6 6', 'stroke', 1.3);
                });
                g.text(x, 67, 'stitch at ' + name, { anchor: 'middle', size: 9.5, cls: 'muted' });
            }
            // a working captioning head, speaking
            function speaker(g, fill, tone) {
                g.path('M163 31L172 36V50L163 55Z', fill);
                g.path('M163 31L172 36V50L163 55Z', 'stroke ' + tone);
                g.path('M176 39q3 4 0 8M179 36q5 7 0 14', 'stroke ' + tone);
            }
            function metric(g, y, size, value, unit, tone) {
                g.text(185, y, value, { size: size, weight: 500, cls: 'mono ' + tone });
                g.text(185, y + 11, unit, { size: 9, cls: 'muted' });
            }

            // View A, π₀: its readout still works on PaliGemma's states, so the damage is upstream
            var a = d.group();
            a.text(X0, 24, 'PaliGemma-pt', { size: 9.5, cls: 'accent' });
            a.rich(167.5, 24, PI0.concat(' readout'), { anchor: 'middle', size: 9.5, cls: 'hot' });
            strip(a, X0, 18, 31, 24, 'mid', 'stroke accent');
            seam(a, 155.5, 'R17');
            speaker(a, 'hot-fill', 'hot');
            metric(a, 45, 13.5, '47.1', 'CIDEr-D', 'hot');
            a.rich(X0, 79, PI0.concat(' image tokens, upstream'), { size: 9.5, cls: 'hot' });
            strip(a, X0, 18, 85, 14, '', 'stroke hot dash');
            a.line(152, 92, 180, 92, 'stroke warn');
            metric(a, 92, 12, '−36.8', 'mAP', 'warn');

            // View B, π₀.₅: PaliGemma can read its block-9 state, but its own head has collapsed
            var b = d.group();
            b.rich(X0, 24, PI05.concat(' blocks 0–9'), { size: 9.5, cls: 'hot' });
            b.text(112, 24, 'PaliGemma', { size: 9.5, cls: 'accent' });
            strip(b, X0, 10, 31, 24, 'hot-fill', 'stroke hot');
            seam(b, 106, 'H9');
            strip(b, 112, 8, 31, 24, 'mid', 'stroke accent');
            speaker(b, 'mid', 'accent');
            metric(b, 45, 13.5, '39.7%', 'R@1', 'accent');
            b.rich(X0, 79, PI05.concat(' with its own head'), { size: 9.5, cls: 'hot' });
            strip(b, X0, 18, 85, 14, 'hot-fill', 'stroke hot');
            b.line(152, 92, 159, 92, 'stroke hot');
            b.path('M163 85L172 88V96L163 99Z', 'stroke warn dash');
            b.line(176, 92, 181, 92, 'stroke warn');
            metric(b, 92, 12, '0.0', 'CIDEr-D', 'warn');

            // colour key on the left, the view's verdict on the right
            d.line(14, 115, 226, 115, 'stroke faint', 1);
            d.box(14.5, 123.5, 7, 7, 'mid', 'stroke accent thin', 0.5);
            d.text(26, 130.3, 'PaliGemma', { size: 9, cls: 'muted' });
            d.box(84.5, 123.5, 7, 7, 'hot-fill', 'stroke hot thin', 0.5);
            d.text(96, 130.3, 'policy', { size: 9, cls: 'muted' });
            a.text(226, 130.3, 'damage upstream', { anchor: 'end', size: 9, cls: 'warn' });
            b.text(226, 130.3, 'own head collapses', { anchor: 'end', size: 9, cls: 'warn' });

            var views = [a, b], view = null, pinned = null;
            var controls = tabs(host, 'Robot policy shown in the diagram', [PI0, PI05], pin);

            function show(v) {
                if (v === view) return;
                var first = view === null;
                view = v;
                views.forEach(function (g, i) { visible(g, i === v); });
                controls.select(v);
                if (!first) fadeIn(views[v].node, 220);
            }
            function pin(v) { pinned = v; show(v); }
            function rest() { show(pinned === null ? 0 : pinned); }
            function preview() { if (pinned === null) show(1); }

            rest();
            host.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') preview(); });
            host.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') rest(); });
            if (!host.closest('a')) {
                host.style.cursor = 'pointer';
                // the first click keeps the previewed view; after that a click switches
                host.addEventListener('click', function () { pin(pinned === null ? 1 : 1 - view); });
            }
            var item = host.closest('.item') || host;
            item.addEventListener('focusin', function (e) {
                if (!controls.contains(e.target) && e.target.matches(':focus-visible')) preview();
            });
            item.addEventListener('focusout', function (e) { if (!item.contains(e.relatedTarget)) rest(); });
        },

        // Five frames of footage with one signal running through them
        rareVideo: function (d) {
            d.rect(14, 30, 212, 64, 'stroke', 2);
            for (var i = 0; i < 15; i++) {
                d.rect(18.5 + i * 14, 34.5, 7, 4, 'mid', 1);
                d.rect(18.5 + i * 14, 85.5, 7, 4, 'mid', 1);
            }
            for (var f = 0; f < 5; f++) {
                var x = 20 + f * 41;
                if (f === 3) {
                    d.box(x, 42, 36, 40, 'hot-fill', 'stroke hot', 1);
                    d.path('M' + (x + 5) + ' 68H' + (x + 12) + 'L' + (x + 16) + ' 49L' + (x + 21) + ' 76L' + (x + 24) + ' 68H' + (x + 31), 'stroke hot', 1.5);
                } else {
                    d.rect(x + 0.5, 42.5, 35, 39, 'soft', 1);
                    d.path('M' + (x + 5) + ' 68q3.25 -3 6.5 0t6.5 0t6.5 0t6.5 0', 'stroke accent');
                }
            }
            dim(d.path('M20 100v4H138v-4M184 100v4H220v-4', 'stroke thin'), 0.45);
            d.path('M143 100v4H179v-4', 'stroke hot');
            d.text(79, 118, 'common', { anchor: 'middle', size: 10, cls: 'muted' });
            d.text(161, 118, 'rare, generated', { anchor: 'middle', size: 10, cls: 'hot' });
        },

        // Pooled street scene plus the latency of every setting. Static at the fastest
        // setting; on hover or focus it steps down from 576 tokens once. Buttons pick a setting.
        jetsonThumb: function (d, svg, host) {
            var data = results(), best = fastest();
            var tiles = d.group();
            d.rect(14, 14, 122, 122, 'stroke faint', 0);
            // the first line's cap height meets the top edge of the scene
            var tokens = d.text(148, 20.6, '', { size: 9.5, cls: 'mono muted' });
            var latency = d.text(148, 40, '', { size: 15, weight: 500 });
            var correct = d.text(148, 53.5, '', { size: 9.5, cls: 'muted' });

            var base = 136, left = 148, right = 226, w = 11;
            var s = 62 / Math.max.apply(null, data.map(function (x) { return x.ms; }));
            var step = data.length > 1 ? (right - left - w) / (data.length - 1) : 0;
            var layers = {}, marks = {}, shown = null;

            data.forEach(function (x, i) {
                var h = x.ms * s, bx = left + i * step;
                d.column(bx, base - h, w, h, 'mid');
                var on = marks[x.tokens] = d.group();
                on.column(bx, base - h, w, h, 'hot-fill');
                on.column(bx, base - h, w, h, 'stroke hot');
                on.node.style.opacity = 0;
                if (!reduced()) on.node.style.transition = 'opacity 0.28s ease';
            });
            d.line(left, base, right, base, 'stroke thin');
            d.line(left, base - 500 * s, right, base - 500 * s, 'stroke warn dash thin');
            d.text(right, base - 500 * s - 4.5, '500 ms', { anchor: 'end', size: 9, cls: 'mono warn' });

            function show(n, fade) {
                var r = data.filter(function (x) { return x.tokens === n; })[0];
                if (!r || n === shown) return;
                shown = n;
                if (!layers[n]) {
                    layers[n] = tiles.group().node;
                    drawTokens(layers[n], n, 14, 14, 122);
                }
                // the new grid fades in over the old one, which stays opaque underneath
                tiles.node.appendChild(layers[n]);
                if (fade) fadeIn(layers[n], 300);
                for (var k in marks) marks[k].node.style.opacity = Number(k) === n ? 1 : 0;
                tokens.textContent = n + ' tokens';
                latency.textContent = r.ms + ' ms';
                latency.setAttribute('class', 'mono ' + (r.ms <= 500 ? 'hot' : 'warn'));
                correct.textContent = r.acc + '% correct';
                controls.select(data.indexOf(r));
                svg.setAttribute('aria-label', 'A street scene pooled to ' + n + ' image tokens, beside mean latency for each token count. ' +
                    'At ' + n + ' tokens: ' + r.ms + ' ms against a 500 ms budget, ' + r.acc + '% correct.');
            }

            var item = host.closest('.item') || host, timer = null, picked = false;
            var steps = [576, 192, 81, best.tokens].filter(function (n, i, a) {
                return a.indexOf(n) === i && data.some(function (x) { return x.tokens === n; });
            });
            var controls = tabs(host, 'Number of image tokens', data.map(function (x) { return [String(x.tokens)]; }), function (i) {
                // an explicit choice stops the step-through for good
                clearTimeout(timer);
                timer = null;
                picked = true;
                show(data[i].tokens, true);
            });

            show(best.tokens);

            function cycle(e) {
                if (timer || picked || reduced() || controls.contains(e.target)) return;
                var i = 0;
                show(steps[0], true);
                (function next() {
                    timer = setTimeout(function () {
                        i++;
                        show(steps[i], true);
                        if (i < steps.length - 1) next();
                        else timer = null;
                    }, 460);
                })();
            }
            item.addEventListener('mouseenter', cycle);
            item.addEventListener('focusin', cycle);
        },

        // Walk-forward folds along a time axis, then the verdict on an injected leak
        signalproof: function (d) {
            d.text(117, 22, 'embargo', { anchor: 'middle', size: 9.5, cls: 'muted' });
            d.line(117, 25.5, 117, 30, 'stroke thin');
            for (var i = 0; i < 3; i++) {
                var x = 14 + i * 31, y = 32 + i * 22;
                d.box(x, y, 96, 16, 'soft', 'stroke accent thin', 0.5);
                dim(d.hatch(x + 96, y, 14, 16, 4, 'stroke'), 0.55);
                d.box(x + 110, y, 40, 16, 'mid', 'stroke accent thin', 0.5);
            }
            d.text(62, 43.4, 'train', { anchor: 'middle', size: 10 });
            d.text(144, 43.4, 'test', { anchor: 'middle', size: 10 });
            d.text(14, 106, 'time', { size: 9.5, cls: 'muted' });
            d.arrow(38, 103, 226, 103, 'stroke thin');

            d.text(14, 128, 'injected leak', { size: 9.5, cls: 'muted' });
            d.arrow(82, 124.5, 101, 124.5, 'stroke thin');
            d.text(106, 128, 'PBO 0.90', { size: 10, cls: 'mono' });
            d.arrow(160, 124.5, 175, 124.5, 'stroke thin');
            d.box(180, 113, 46, 23, 'warn-fill', 'stroke warn', 1);
            d.text(203, 128.4, 'FAIL', { anchor: 'middle', size: 11, weight: 500, cls: 'mono warn' });
        },

        // Site plan: two towers, the street, and a corridor that bends between them
        sbd: function (d) {
            function tower(x, y, w, h, name) {
                var cx = x + w / 2, cy = y + h / 2;
                d.box(x, y, w, h, 'soft', 'stroke', 0.5);
                // lift core, crossed as on a floor plan
                dim(d.path('M' + (cx - 10) + ' ' + (cy - 11) + 'h20v22h-20Zl20 22m0 -22l-20 22', 'stroke thin'), 0.45);
                d.text(x + 9, y + 17, name, { size: 12, cls: 'muted' });
            }
            tower(14, 24, 76, 82, 'A');
            tower(152, 40, 74, 66, 'B');

            d.path('M97 116L101 68L113 14H141L129 68L125 116Z', 'soft');
            d.path('M97 116L101 68L113 14M125 116L129 68L141 14', 'stroke accent');
            [7, 14, 21].forEach(function (o, i) {
                var y0 = i === 1 ? 110 : 98, y1 = i === 1 ? 22 : 32;
                var x0 = 97.5 + o + (110 - y0) / 12, x1 = 111 + o - (y1 - 22) / 4.5;
                d.path('M' + x0 + ' ' + y0 + 'Q' + (101 + o) + ' 66 ' + x1 + ' ' + y1, 'stroke accent thin');
                d.head(x1, y1, Math.atan2(y1 - 66, x1 - 101 - o), 'stroke accent thin', 4.5);
            });
            d.text(152, 30, 'wind corridor', { size: 9.5, cls: 'accent' });

            d.path('M14 116H97M125 116H226M14 136H226', 'stroke');
            dim(d.path('M14 126H98M142 126H226', 'stroke thin dash'), 0.45);
            d.text(120, 129.2, 'street', { anchor: 'middle', size: 9.5, cls: 'muted' });
        },

        // Throughput drawn as the tokens produced in one second
        rag: function (d) {
            [
                [24, 'local 4-bit, RTX 4060', 14.94, 'hot-fill', 'hot'],
                [71, 'NVIDIA NIM, hosted', 33.66, 'mid', 'accent']
            ].forEach(function (row) {
                var y = row[0], rate = row[2];
                d.text(14, y + 7, row[1], { size: 10, cls: 'muted' });
                d.text(226, y + 7, rate.toFixed(1) + ' tok/s', { anchor: 'end', size: 10.5, cls: 'mono ' + row[4] });
                // whole units, so every cell looks the same; the last one is cut to its fraction
                for (var i = 0; i < rate; i++) {
                    d.box(14 + i * 6, y + 14, Math.min(1, rate - i) * 4, 16, row[3], 'stroke thin ' + row[4], 0.5);
                }
            });
            d.text(14, 125, 'one cell = one token per second', { size: 9.5, cls: 'muted' });
        },

        // a = (4, 1) and b = (1, 3) on an integer lattice, so the area can be checked by eye:
        // det = 4·3 − 1·1 = 11, and Pick's theorem agrees (10 interior points + 4/2 − 1).
        signed: function (d) {
            var U = 20, ox = 34, oy = 114, a = [4, 1], b = [1, 3];
            var det = a[0] * b[1] - a[1] * b[0];
            var X = function (x) { return ox + x * U; }, Y = function (y) { return oy - y * U; };
            var P = function (x, y) { return X(x) + ' ' + Y(y); };

            d.path('M' + P(0, 0) + 'L' + P(a[0], a[1]) + 'L' + P(a[0] + b[0], a[1] + b[1]) + 'L' + P(b[0], b[1]) + 'Z', 'soft');
            for (var i = -1; i <= 6; i++) {
                for (var j = -1; j <= 5; j++) {
                    var s = (i * b[1] - j * b[0]) / det, t = (a[0] * j - a[1] * i) / det;
                    var inside = s > 0 && s < 1 && t > 0 && t < 1;
                    var dot = d.circle(X(i), Y(j), inside ? 1.6 : 1.1, inside ? 'accent' : 'muted');
                    if (!inside) dim(dot, 0.55);
                }
            }
            d.path('M' + P(a[0], a[1]) + 'L' + P(a[0] + b[0], a[1] + b[1]) + 'L' + P(b[0], b[1]), 'stroke thin dash');
            d.arrow(X(0), Y(0), X(a[0]), Y(a[1]), 'stroke accent');
            d.arrow(X(0), Y(0), X(b[0]), Y(b[1]), 'stroke hot');

            // turning from a to b is counter-clockwise, hence the plus sign
            var ta = Math.atan2(a[1], a[0]), tb = Math.atan2(b[1], b[0]), R = 21;
            var ex = X(0) + R * Math.cos(tb), ey = Y(0) - R * Math.sin(tb);
            d.path('M' + (X(0) + R * Math.cos(ta)) + ' ' + (Y(0) - R * Math.sin(ta)) + 'A' + R + ' ' + R + ' 0 0 0 ' + ex + ' ' + ey, 'stroke thin');
            d.head(ex, ey, Math.atan2(-Math.cos(tb), -Math.sin(tb)), 'stroke thin', 4.5);

            d.text(84, 113, 'a', { anchor: 'middle', size: 12, weight: 600, cls: 'accent' });
            d.text(33, 88, 'b', { anchor: 'middle', size: 12, weight: 600, cls: 'hot' });
            d.text(166, 47, 'a = (' + a.join(', ') + ')', { size: 9.5, cls: 'mono accent' });
            d.text(166, 63, 'b = (' + b.join(', ') + ')', { size: 9.5, cls: 'mono hot' });
            dim(d.line(166, 72, 226, 72, 'stroke thin'), 0.45);
            d.text(166, 88, 'det[a b]', { size: 9.5, cls: 'mono muted' });
            d.text(166, 108, (det > 0 ? '+' : '−') + Math.abs(det), { size: 17, weight: 500, cls: 'mono' });
        },

        recycle: function (d) {
            // microphone
            d.circle(31, 73, 17, 'soft');
            d.circle(31, 73, 17, 'stroke');
            d.rect(27, 61, 8, 14, 'stroke', 4);
            d.path('M23 71a8 8 0 0 0 16 0M31 79v4M28 83h6', 'stroke');
            d.text(31, 104, 'mic', { anchor: 'middle', size: 9.5, cls: 'muted' });

            d.arrow(52, 73, 74, 73, 'stroke');
            d.text(63, 66, 'DMA', { anchor: 'middle', size: 9, cls: 'mono muted' });

            // microcontroller, with pins and the pin-1 dot
            var pins = '';
            for (var i = 0; i < 4; i++) {
                pins += 'M78 ' + (55 + i * 12) + 'h4M138 ' + (55 + i * 12) + 'h4';
                pins += 'M' + (92 + i * 12) + ' 43v4M' + (92 + i * 12) + ' 99v4';
            }
            d.path(pins, 'stroke accent');
            d.box(82, 47, 56, 52, 'mid', 'stroke accent', 1);
            d.circle(88.5, 53.5, 1.5, 'accent');
            d.text(110, 77, 'STM32', { anchor: 'middle', size: 11, weight: 500, cls: 'mono' });

            // one bus, two outputs
            d.path('M146 73H150Q154 73 154 69V46Q154 42 158 42H165', 'stroke');
            d.path('M150 73Q154 73 154 77V100Q154 104 158 104H165', 'stroke');
            d.head(165, 42, 0, 'stroke');
            d.head(165, 104, 0, 'stroke');

            d.rect(170, 20, 56, 44, 'stroke', 1);
            [10, 19, 28, 15, 23, 12].forEach(function (h, k) { d.column(177.5 + k * 7, 56.5 - h, 5, h, k === 2 ? 'hot-fill' : 'mid'); });
            d.text(198, 75.5, 'LCD volume', { anchor: 'middle', size: 9.5, cls: 'muted' });

            // sorting flap at both ends of its travel
            d.rect(170, 84, 56, 40, 'stroke', 1);
            d.path('M186.7 97.7A16 16 0 0 1 209.3 97.7', 'stroke thin dash');
            dim(d.line(198, 109, 186.7, 97.7, 'stroke'), 0.45);
            d.line(198, 109, 209.3, 97.7, 'stroke hot', 1.75);
            d.circle(198, 109, 3, 'stroke');
            d.path('M177 118h12M207 118h12', 'stroke');
            d.text(198, 135.5, 'servo sort', { anchor: 'middle', size: 9.5, cls: 'muted' });
        },

        // ——— 404: the page was looked up in every tier and found in none ———
        // viewBox 480 x 210; the lookup falls through the same empty slot in each tier
        notResident: function (d) {
            var slot = 295, mid = slot + 12;
            [
                ['VRAM', 'hot-fill', 'stroke hot thin', 'mono hot'],
                ['DRAM', 'mid', 'stroke accent thin', 'mono accent'],
                ['NVMe', 'soft', 'stroke thin', 'mono muted']
            ].forEach(function (t, i) {
                var y = 24 + i * 52;
                d.text(24, y + 23.5, t[0], { size: 13, weight: 500, cls: t[3] });
                d.rect(76, y, 312, 38, 'stroke thin', 1);
                for (var k = 0; k < 10; k++) {
                    var x = 85 + k * 30;
                    if (x === slot) d.rect(x, y + 7, 24, 24, 'stroke warn thin dash', 1);
                    else {
                        d.rect(x, y + 7, 24, 24, t[1], 1);
                        dim(d.rect(x, y + 7, 24, 24, t[2], 1), 0.6);
                    }
                }
                d.arrow(mid, i === 0 ? 10 : y - 19, mid, y + 4, 'stroke warn');
                d.path('M405 ' + (y + 14) + 'l10 10m0 -10l-10 10', 'stroke warn', 1.5);
                d.text(456, y + 23, 'miss', { anchor: 'end', size: 12, cls: 'mono warn' });
            });
            d.arrow(mid, 161, mid, 178, 'stroke warn');
            d.text(76, 194, 'page not resident in any tier', { size: 12, cls: 'muted' });
            d.text(mid, 195, '404', { anchor: 'middle', size: 14, weight: 500, cls: 'mono warn' });
        },

        // ——— project page figures ———
        // Each timed stage opens onto its share of the frame time (viewBox 640 x 176)
        vqaPipeline: function (d) {
            var x0 = 10, w = 620, total = 612, top = 12, bottom = 52, bar = 116;
            var at = function (ms) { return x0 + ms / total * w; };
            [
                [10, 102, 0, 14, 'soft'],
                [128, 220, 14, 55, 'soft'],
                [392, 512, 55, 612, 'hot-fill']
            ].forEach(function (s) {
                dim(d.path('M' + s[0] + ' ' + bottom + 'H' + s[1] + 'L' + at(s[3]) + ' ' + bar + 'H' + at(s[2]) + 'Z', s[4]), 0.55);
            });

            var boxes = [['camera', 10, 92], ['SigLIP', 128, 92], ['token pooling', 246, 120], ['Qwen2.5-0.5B', 392, 120], ['speech', 538, 92]];
            boxes.forEach(function (b, i) {
                var fill = i === 2 ? 'mid' : i === 3 ? 'hot-fill' : 'soft';
                var line = i === 2 ? 'stroke accent' : i === 3 ? 'stroke hot' : 'stroke thin';
                d.box(b[1], top, b[2], bottom - top, fill, line, 1);
                d.text(b[1] + b[2] / 2, 37, b[0], { anchor: 'middle', size: 14 });
                if (i < boxes.length - 1) d.arrow(b[1] + b[2] + 4, 32, boxes[i + 1][1] - 4, 32, 'stroke');
            });

            d.rect(at(0), bar, at(14) - at(0), 30, 'mid', 0);
            d.rect(at(14), bar, at(55) - at(14), 30, 'soft', 0);
            d.rect(at(55), bar, at(612) - at(55), 30, 'hot-fill', 0);
            d.rect(x0, bar, w, 30, 'stroke thin', 0);
            d.path('M' + at(14) + ' ' + bar + 'v30M' + at(55) + ' ' + bar + 'v30', 'stroke thin');
            d.text(at(55) + 12, bar + 20, 'language model 557 ms', { size: 14, weight: 600, cls: 'hot' });
            d.text(x0, 164, 'capture 14 ms · SigLIP 41 ms', { size: 12.5, cls: 'muted' });
            d.text(x0 + w, 164, 'stage medians, 612 ms in total', { anchor: 'end', size: 12.5, cls: 'muted' });
        },

        // Columns, table rows and the explorer share data-tokens, which jetson.js uses to sync them
        sweep: function (d) {
            var ox = 64, oy = 250, right = 624, s = 0.28, data = results(), best = fastest();
            var step = (right - ox) / data.length, limit = oy - 500 * s;
            // ticks only: every bar carries its value, so gridlines would just cross the labels
            [0, 200, 400, 600, 800].forEach(function (ms) {
                d.line(ox - 4, oy - ms * s, ox, oy - ms * s, 'stroke', 1);
                d.text(ox - 8, oy - ms * s + 4, String(ms), { anchor: 'end', size: 12, cls: 'mono muted' });
            });
            d.text(18, oy - 112, 'mean latency (ms)', { anchor: 'middle', size: 12, cls: 'muted', rotate: -90 });
            data.forEach(function (r, i) {
                var cx = ox + step * (i + 0.5), h = r.ms * s, isBest = r === best;
                var col = d.group('col');
                col.node.setAttribute('data-tokens', r.tokens);
                col.column(cx - 29, oy - h, 58, h, 'bar ' + (isBest ? 'mid' : 'soft')).setAttribute('data-tokens', r.tokens);
                var ly = oy - h - 8;
                // a label that would sit on the target line moves inside its bar
                if (Math.abs(ly - limit) < 14) ly = oy - h + 19;
                col.text(cx, ly, r.ms + ' ms', { anchor: 'middle', size: 13, cls: 'val mono' + (isBest ? ' accent' : '') });
                col.text(cx, oy + 20, r.tokens + ' tokens', { anchor: 'middle', size: 13, cls: 'val' });
                col.text(cx, oy + 38, r.acc + '% correct', { anchor: 'middle', size: 12, cls: isBest ? 'accent' : 'muted' });
            });
            d.line(ox, oy, right, oy, 'stroke');
            d.line(ox, limit, right, limit, 'stroke warn dash', 1.5);
            d.text(right - 2, limit - 7, '500 ms target', { anchor: 'end', size: 12, cls: 'warn' });
            data.forEach(function (r, i) {
                var hit = d.rect(ox + step * i, 0, step, 300, 'hit', 0);
                hit.setAttribute('fill', 'transparent');
                hit.setAttribute('data-tokens', r.tokens);
            });
        }
    };

    function draw(host) {
        var fn = drawings[host.getAttribute('data-diagram')];
        if (!fn) return;
        var svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', host.getAttribute('data-viewbox') || THUMB_VIEW);
        svg.setAttribute('class', 'diagram');
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', host.getAttribute('data-label') || host.getAttribute('data-diagram'));
        host.insertBefore(svg, host.firstChild);
        fn(pen(svg), svg, host);
    }

    // shared with jetson.js
    window.IBR = {
        NS: NS, pen: pen, fadeIn: fadeIn, results: results, fastest: fastest, gridDims: gridDims, drawTokens: drawTokens,
        get reduceMotion() { return reduced(); }
    };

    function init() {
        document.querySelectorAll('[data-diagram]').forEach(draw);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
