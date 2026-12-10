// Small SVG diagrams, drawn from code so they follow the light/dark theme.
// Any element with data-diagram="name" gets an <svg> with that drawing;
// its data-label becomes the svg's accessible name.
(function () {
    var NS = 'http://www.w3.org/2000/svg';
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
            arrow: function (x1, y1, x2, y2, cls) {
                var a = Math.atan2(y2 - y1, x2 - x1), L = 6, s = 0.5;
                d.line(x1, y1, x2, y2, cls);
                d.path('M' + (x2 - L * Math.cos(a - s)) + ' ' + (y2 - L * Math.sin(a - s)) +
                    ' L' + x2 + ' ' + y2 +
                    ' L' + (x2 - L * Math.cos(a + s)) + ' ' + (y2 - L * Math.sin(a + s)), cls);
            },
            hatch: function (x, y, w, h, gap, cls) {
                // diagonal hatching clipped to a rectangle
                var id = 'h' + Math.random().toString(36).slice(2, 8);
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

    function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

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
                rect.setAttribute('width', cw + 0.5);
                rect.setAttribute('height', ch + 0.5);
                rect.setAttribute('fill', 'rgb(' + Math.round(acc[0] / k * 255) + ',' + Math.round(acc[1] / k * 255) + ',' + Math.round(acc[2] / k * 255) + ')');
                parent.appendChild(rect);
            }
        }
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
        // ——— thumbnails: viewBox 240 x 150 ———
        // hot = VRAM (the working set), cold = DRAM and the Wi-Fi link
        thesis: function (d) {
            d.rect(20, 42, 30, 54, 'stroke', 5);
            d.line(30, 89, 40, 89);
            d.text(35, 112, 'client', { anchor: 'middle', cls: 'muted', size: 10 });
            d.path('M56 69 q 7 -10 14 0 t 14 0 t 14 0 t 14 0', 'stroke accent');
            d.text(84, 56, 'tokens only', { anchor: 'middle', cls: 'accent', size: 9.5 });
            d.rect(122, 20, 102, 108, 'stroke', 5);
            d.text(173, 36, 'H800 node', { anchor: 'middle', size: 10, weight: 600 });
            d.rect(132, 44, 82, 22, 'hot-fill', 2);
            d.rect(132, 44, 82, 22, 'stroke hot thin', 2);
            d.text(173, 59, 'VRAM · hot', { anchor: 'middle', size: 10, cls: 'mono hot' });
            d.rect(132, 72, 82, 22, 'soft', 2);
            d.text(173, 87, 'DRAM · cold', { anchor: 'middle', size: 10, cls: 'mono accent' });
            d.rect(132, 100, 82, 20, 'stroke faint', 2);
            d.text(173, 114, 'NVMe', { anchor: 'middle', size: 10, cls: 'mono muted' });
        },

        // Model stitching editorial diagram (theme-aware light & dark).
        // Camera patch grid -> parent VLM stack (intact speech wave) vs robot VLA stack (broken bubble),
        // bridged across layers by a hot dashed stitch seam and needle.
        vlaStitch: function (d) {
            // Left camera-eye badge with 3x3 image-patch grid
            d.circle(26, 75, 14, 'stroke');
            d.circle(26, 75, 11, 'stroke faint thin');
            for (var r = 0; r < 3; r++) {
                for (var c = 0; c < 3; c++) {
                    var on = (r + c) % 2 === 0;
                    d.rect(19.5 + c * 4.5, 68.5 + r * 4.5, 3.2, 3.2, on ? 'mid' : 'soft', 0.6);
                }
            }
            // Forked feed lines from camera-eye to both model stacks
            d.path('M40 72 H46 Q50 72 50 68 V48 Q50 44 54 44 H58', 'stroke thin');
            d.path('M40 78 H46 Q50 78 50 82 V102 Q50 106 54 106 H58', 'stroke thin');

            // Two 5-block stacks: top = PaliGemma parent (cold blue), bottom = robot policy (muted)
            var xs = [58, 82, 106, 130, 154];
            xs.forEach(function (x, i) {
                if (i > 0) {
                    d.line(x - 8, 44, x, 44, 'stroke accent thin');
                    d.line(x - 8, 106, x, 106, 'stroke faint thin');
                }
                d.rect(x, 31, 16, 26, 'soft', 3);
                d.rect(x, 31, 16, 26, 'stroke accent', 3);
                d.rect(x, 93, 16, 26, 'stroke faint', 3);
                d.rect(x, 93, 16, 26, 'stroke', 3);
            });

            // Hot dashed stitch seam + sewing needle bridging parent block 3 -> policy block 4
            d.circle(114, 57, 3, 'stroke hot');
            d.circle(138, 93, 3, 'stroke hot');
            d.path('M114 60 C114 77 138 73 138 90', 'stroke hot dash', 1.3);
            d.line(150, 74, 137, 94, 'stroke', 1.5);
            d.circle(149, 76, 1.3, 'stroke hot');
            d.path('M149 77 C153 79 152 84 155 86', 'stroke hot thin', 1);

            // Top output: intact speech bubble with hot voice waveform
            d.line(170, 44, 182, 44, 'stroke accent thin');
            d.path('M192 31 H218 Q228 31 228 41 V47 Q228 57 218 57 H198 L190 63 L192 57 Q182 57 182 47 V41 Q182 31 192 31 Z', 'stroke', 1.25);
            d.path('M188 44 L193 44 L196 41 L200 48 L205 37 L210 50 L214 41 L217 44 L222 44', 'stroke hot', 1.4);

            // Bottom output: broken/dashed speech bubble with muted dashes
            d.line(170, 106, 182, 106, 'stroke faint thin');
            d.path('M192 93 H218 Q228 93 228 103 V109 Q228 119 218 119 H198 L190 125 L192 119 Q182 119 182 109 V103 Q182 93 192 93 Z', 'stroke faint dash', 1.2);
            d.line(191, 106, 198, 106, 'stroke faint', 1.2);
            d.line(201, 102, 207, 102, 'stroke faint', 1.2);
            d.line(205, 110, 212, 110, 'stroke faint', 1.2);
            d.line(214, 105, 220, 105, 'stroke faint', 1.2);
        },

        rareVideo: function (d) {
            d.rect(16, 42, 208, 66, 'stroke', 3);
            for (var i = 0; i < 13; i++) {
                d.rect(22 + i * 16, 47, 7, 5, 'soft', 1);
                d.rect(22 + i * 16, 98, 7, 5, 'soft', 1);
            }
            for (var f = 0; f < 5; f++) {
                d.rect(24 + f * 40, 57, 34, 36, f === 3 ? 'hot-fill' : 'soft', 2);
            }
            d.rect(144, 57, 34, 36, 'stroke hot', 2);
            d.text(161, 80, '!', { anchor: 'middle', size: 16, weight: 700, cls: 'hot' });
            d.text(120, 128, 'rare events, generated', { anchor: 'middle', size: 10, cls: 'muted' });
        },

        // Pooled street scene plus the latency of every setting. Static at the fastest
        // setting; on hover or focus it steps down from 576 tokens once.
        jetsonThumb: function (d, svg, host) {
            var data = results(), best = fastest();
            var tiles = d.group();
            var label = d.group();
            var bars = d.group();
            var base = 128, s = 60 / 747;

            function show(n) {
                var r = data.filter(function (x) { return x.tokens === n; })[0];
                clear(tiles.node); clear(label.node); clear(bars.node);
                drawTokens(tiles.node, n, 14, 15, 120);
                tiles.rect(14, 15, 120, 120, 'stroke faint', 0);
                label.text(150, 30, n + ' tokens', { size: 10, cls: 'mono muted' });
                label.text(150, 50, r.ms + ' ms', { size: 15, weight: 600, cls: 'mono ' + (r.ms <= 500 ? 'hot' : 'warn') });
                label.text(150, 64, r.acc + '% correct', { size: 9.5, cls: 'muted' });
                data.forEach(function (x, i) {
                    var h = x.ms * s, bx = 152 + i * 15;
                    bars.rect(bx, base - h, 10, h, x.tokens === n ? 'hot-fill' : 'soft', 1);
                    if (x.tokens === n) bars.rect(bx, base - h, 10, h, 'stroke hot thin', 1);
                });
                bars.line(148, base, 228, base, 'stroke faint', 1);
                bars.line(148, base - 500 * s, 228, base - 500 * s, 'stroke warn dash', 1);
                bars.text(228, base - 500 * s - 4, '500 ms', { anchor: 'end', size: 8.5, cls: 'warn' });
            }

            show(best.tokens);
            if (reduceMotion) return;

            var item = host.closest('.item') || host, timer = null;
            var steps = [576, 192, 81, best.tokens].filter(function (n, i, a) {
                return a.indexOf(n) === i && data.some(function (x) { return x.tokens === n; });
            });
            function cycle() {
                if (timer) return;
                var i = 0;
                show(steps[0]);
                timer = setInterval(function () {
                    i++;
                    show(steps[i]);
                    if (i >= steps.length - 1) { clearInterval(timer); timer = null; }
                }, 420);
            }
            item.addEventListener('mouseenter', cycle);
            item.addEventListener('focusin', cycle);
        },

        signalproof: function (d) {
            [[18, 30], [38, 56], [58, 82]].forEach(function (r) {
                d.rect(r[0], r[1], 96, 18, 'soft', 2);
                d.hatch(r[0] + 96, r[1], 12, 18, 4, 'stroke');
                d.rect(r[0] + 96, r[1], 12, 18, 'stroke thin', 0);
                d.rect(r[0] + 108, r[1], 34, 18, 'mid', 2);
            });
            d.text(66, 43, 'train', { anchor: 'middle', size: 10 });
            d.text(143, 43, 'test', { anchor: 'middle', size: 10 });
            d.text(84, 124, 'embargo gap', { anchor: 'middle', size: 10, cls: 'muted' });
            d.line(114, 103, 118, 112, 'stroke thin');
            d.rect(176, 104, 50, 24, 'stroke warn', 3);
            d.text(201, 120, 'FAIL', { anchor: 'middle', size: 11, weight: 600, cls: 'mono warn' });
        },

        sbd: function (d) {
            d.line(12, 126, 228, 126, 'stroke');
            d.line(12, 138, 228, 138, 'stroke');
            d.rect(22, 30, 72, 82, 'soft', 2);
            d.rect(22, 30, 72, 82, 'stroke thin', 2);
            d.rect(150, 46, 70, 66, 'soft', 2);
            d.rect(150, 46, 70, 66, 'stroke thin', 2);
            d.path('M100 124 L104 80 L114 16 L138 16 L128 80 L126 124 Z', 'stroke accent', 1.5);
            d.text(58, 75, 'A', { anchor: 'middle', size: 12, cls: 'muted' });
            d.text(185, 83, 'B', { anchor: 'middle', size: 12, cls: 'muted' });
            d.text(144, 30, 'wind corridor', { size: 9.5, cls: 'accent' });
            d.text(120, 148, 'street', { anchor: 'middle', size: 9, cls: 'muted' });
        },

        rag: function (d) {
            var s = 4.6;
            d.text(18, 40, 'local 4-bit', { size: 10, cls: 'muted' });
            d.rect(18, 46, 14.94 * s, 20, 'soft', 2);
            d.text(18 + 14.94 * s + 6, 60, '14.9 tok/s', { size: 10, cls: 'mono' });
            d.text(18, 88, 'NVIDIA NIM', { size: 10, cls: 'muted' });
            d.rect(18, 94, 33.66 * s, 20, 'mid', 2);
            d.text(18 + 33.66 * s + 6, 108, '33.7', { size: 10, cls: 'mono accent' });
            d.text(18, 136, 'RTX 4060, 8 GB', { size: 9.5, cls: 'muted' });
        },

        signed: function (d) {
            d.path('M60 118 L150 100 L190 30 L100 48 Z', 'soft');
            d.path('M60 118 L150 100 L190 30 L100 48 Z', 'stroke thin dash');
            d.arrow(60, 118, 150, 100, 'stroke accent');
            d.arrow(60, 118, 100, 48, 'stroke accent');
            d.text(108, 124, 'a', { size: 12, cls: 'accent' });
            d.text(70, 78, 'b', { size: 12, cls: 'accent' });
            d.text(204, 122, 'det[a b]', { anchor: 'end', size: 10, cls: 'mono muted' });
        },

        recycle: function (d) {
            d.rect(14, 56, 34, 34, 'soft', 17);
            d.rect(14, 56, 34, 34, 'stroke thin', 17);
            d.rect(26, 63, 10, 15, 'stroke thin', 5);
            d.line(31, 78, 31, 83, 'stroke thin');
            d.text(31, 106, 'mic', { anchor: 'middle', size: 10, cls: 'muted' });
            d.arrow(52, 73, 78, 73, 'stroke');
            d.text(65, 66, 'DMA', { anchor: 'middle', size: 9, cls: 'mono muted' });
            d.rect(82, 46, 60, 54, 'mid', 3);
            d.rect(82, 46, 60, 54, 'stroke accent', 3);
            d.text(112, 78, 'STM32', { anchor: 'middle', size: 11, weight: 600, cls: 'mono' });
            d.arrow(146, 62, 166, 44, 'stroke');
            d.arrow(146, 86, 166, 104, 'stroke');
            d.rect(170, 18, 56, 40, 'stroke thin', 3);
            [10, 18, 26, 14, 21].forEach(function (h, i) { d.rect(178 + i * 9, 50 - h, 6, h, 'mid', 1); });
            d.text(198, 70, 'LCD', { anchor: 'middle', size: 9.5, cls: 'muted' });
            d.rect(170, 90, 56, 34, 'stroke thin', 3);
            d.path('M188 115 L198 101 L208 115', 'stroke', 1.25);
            d.text(198, 138, 'servo sort', { anchor: 'middle', size: 9.5, cls: 'muted' });
        },

        // ——— 404: the page was looked up in every tier and found in none ———
        notResident: function (d) {
            var tiers = [
                ['VRAM', 'hot-fill', 'mono hot'],
                ['DRAM', 'soft', 'mono accent'],
                ['NVMe', 'mid', 'mono muted']
            ];
            tiers.forEach(function (t, i) {
                var y = 20 + i * 54;
                d.text(20, y + 25, t[0], { size: 13, weight: 500, cls: t[2] });
                d.rect(80, y, 304, 38, 'stroke thin', 4);
                for (var k = 0; k < 10; k++) {
                    var x = 88 + k * 29.5;
                    if (k === 7) d.rect(x, y + 7, 24, 24, 'stroke thin dash', 2);
                    else d.rect(x, y + 7, 24, 24, i === 2 && k % 3 === 1 ? 'soft' : t[1], 2);
                }
                d.line(88 + 7 * 29.5 + 12, y - 6, 88 + 7 * 29.5 + 12, y + 2, 'stroke faint', 1);
                d.path('M402 ' + (y + 13) + ' l10 10 M412 ' + (y + 13) + ' l-10 10', 'stroke warn', 1.5);
                d.text(420, y + 24, 'miss', { size: 12, cls: 'mono warn' });
            });
            d.text(80, 196, 'page not resident in any tier', { size: 12, cls: 'muted' });
            d.text(384, 196, '404', { anchor: 'end', size: 14, weight: 600, cls: 'mono warn' });
        },

        // ——— project page figures ———
        vqaPipeline: function (d) {
            var boxes = [['camera', 10, 92], ['SigLIP', 128, 92], ['token pooling', 246, 120], ['Qwen2.5-0.5B', 392, 120], ['speech', 538, 92]];
            boxes.forEach(function (b, i) {
                d.rect(b[1], 14, b[2], 40, i === 2 ? 'mid' : 'soft', 4);
                d.rect(b[1], 14, b[2], 40, i === 2 ? 'stroke accent' : 'stroke thin', 4);
                d.text(b[1] + b[2] / 2, 39, b[0], { anchor: 'middle', size: 14 });
                if (i < boxes.length - 1) d.arrow(b[1] + b[2] + 3, 34, boxes[i + 1][1] - 4, 34, 'stroke');
            });
            var x0 = 10, w = 620, scale = w / 612;
            d.rect(x0, 120, 14 * scale, 30, 'mid', 0);
            d.rect(x0 + 14 * scale, 120, 41 * scale, 30, 'soft', 0);
            d.rect(x0 + 55 * scale, 120, 557 * scale, 30, 'hot-fill', 0);
            d.rect(x0, 120, w, 30, 'stroke thin', 0);
            d.line(x0 + 55 * scale, 120, x0 + 55 * scale, 150, 'stroke thin');
            d.text(x0, 112, 'capture 14 ms · SigLIP 41 ms', { size: 13, cls: 'muted' });
            d.text(x0 + 55 * scale + 10, 140, 'language model 557 ms', { size: 14, cls: 'hot' });
        },

        sweep: function (d) {
            var ox = 64, oy = 250, s = 0.28, data = results(), best = fastest();
            var step = 540 / data.length;
            d.line(ox, oy, 620, oy, 'stroke');
            [0, 200, 400, 600, 800].forEach(function (ms) {
                d.line(ox, oy - ms * s, 620, oy - ms * s, 'stroke faint', 1);
                d.text(ox - 8, oy - ms * s + 4, String(ms), { anchor: 'end', size: 12, cls: 'mono muted' });
            });
            d.text(18, oy - 110, 'mean latency (ms)', { anchor: 'middle', size: 12, cls: 'muted', rotate: -90 });
            data.forEach(function (r, i) {
                var cx = ox + step * (i + 0.5), h = r.ms * s, isBest = r === best;
                var bar = d.rect(cx - 26, oy - h, 52, h, 'bar ' + (isBest ? 'mid' : 'soft'), 2);
                bar.setAttribute('data-tokens', r.tokens);
                if (isBest) d.rect(cx - 26, oy - h, 52, h, 'stroke accent', 2).setAttribute('pointer-events', 'none');
                var ly = oy - h - 8;
                if (Math.abs(ly - (oy - 500 * s)) < 14) ly = oy - h + 18;
                d.text(cx, ly, r.ms + ' ms', { anchor: 'middle', size: 13, cls: isBest ? 'mono accent' : 'mono' });
                d.text(cx, oy + 20, r.tokens + ' tokens', { anchor: 'middle', size: 13 });
                d.text(cx, oy + 38, r.acc + '% correct', { anchor: 'middle', size: 12, cls: isBest ? 'accent' : 'muted' });
                var hit = d.rect(cx - step / 2, 0, step, oy, 'hit', 0);
                hit.setAttribute('fill', 'transparent');
                hit.setAttribute('data-tokens', r.tokens);
            });
            d.line(ox, oy - 500 * s, 620, oy - 500 * s, 'stroke warn dash', 1.5);
            d.text(618, oy - 500 * s - 7, '500 ms target', { anchor: 'end', size: 12, cls: 'warn' });
        }
    };

    function draw(host) {
        var fn = drawings[host.getAttribute('data-diagram')];
        if (!fn) return;
        var svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', host.getAttribute('data-viewbox') || '0 0 240 150');
        svg.setAttribute('class', 'diagram');
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', host.getAttribute('data-label') || host.getAttribute('data-diagram'));
        host.insertBefore(svg, host.firstChild);
        fn(pen(svg), svg, host);
    }

    // shared with jetson.js
    window.IBR = { NS: NS, pen: pen, clear: clear, results: results, fastest: fastest, gridDims: gridDims, drawTokens: drawTokens, reduceMotion: reduceMotion };

    function init() {
        document.querySelectorAll('[data-diagram]').forEach(draw);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
