// Jetson project page: the interactive figures.
//
// Figure 1 (#pipeline): pick a stage to see its share of the frame, and how long the
// frame would take if that stage took no time. The stage times come from #stage-notes.
//
// The token explorer, the latency/accuracy plot, Figure 2 and the results table: pick a
// token count. The data comes from the table (#results), so they can never disagree.
// Everything that stands for one setting carries data-tokens. Selecting a setting marks
// those elements is-selected; pointing at one marks them is-peek.
(function () {
    var TARGET = 500; // ms, for the whole loop
    var PATCHES = 24; // SigLIP's output is a 24 x 24 grid of patches

    // ——— shared pieces ———

    // Animate a list of numbers. The first call jumps, as does every call under reduced
    // motion; a new call takes over from wherever the last one had got to.
    function tween(ms, draw) {
        var at = null, frame = 0;
        return function (to) {
            cancelAnimationFrame(frame);
            if (!at || window.IBR.reduceMotion) {
                at = to;
                draw(at);
                return;
            }
            var from = at, start = null;
            frame = requestAnimationFrame(function step(now) {
                if (start === null) start = now;
                var k = Math.min(1, (now - start) / ms), ease = 1 - Math.pow(1 - k, 3);
                at = from.map(function (v, i) { return v + (to[i] - v) * ease; });
                draw(at);
                if (k < 1) frame = requestAnimationFrame(step);
            });
        };
    }

    // Where a key leads from position `at` in a row of n; null for keys that do nothing here.
    function keyStep(e, at, n) {
        if (e.altKey || e.ctrlKey || e.metaKey) return null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') return at + 1;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') return at - 1;
        if (e.key === 'Home') return 0;
        if (e.key === 'End') return n - 1;
        return null;
    }

    // Hover is for pointers that can hover: a tap would leave the highlight stuck.
    function onHover(node, enter, leave) {
        node.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') enter(); });
        if (leave) node.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') leave(); });
    }

    // A radio group: click, drag along it, or use the arrow keys, Home and End.
    // Each option is { value, label, name, note }; label is the accessible name.
    function radios(host, options, pick, peek) {
        var at = 0, drag = null;
        host.style.setProperty('--n', options.length);

        var buttons = options.map(function (o) {
            var b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('role', 'radio');
            b.setAttribute('aria-checked', 'false');
            b.setAttribute('aria-label', o.label);
            b.tabIndex = -1;
            var name = document.createElement('span'), note = document.createElement('small');
            name.textContent = o.name;
            note.textContent = o.note;
            b.appendChild(name);
            b.appendChild(note);
            onHover(b, function () { peek(o.value); }, function () { peek(null); });
            b.addEventListener('click', function () { pick(o.value); });
            host.appendChild(b);
            return b;
        });

        host.addEventListener('keydown', function (e) {
            var n = buttons.length, to = keyStep(e, at, n);
            if (to === null) return;
            e.preventDefault();
            pick(options[(to + n) % n].value);
        });

        // a drag has to set off sideways, so a swipe that scrolls the page never changes the choice
        host.addEventListener('pointerdown', function (e) {
            drag = e.button === 0 ? { x: e.clientX, y: e.clientY, on: false } : null;
        });
        host.addEventListener('pointermove', function (e) {
            if (!drag) return;
            if (!drag.on) {
                var dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
                if (dx < 8 || dx <= dy) return;
                drag.on = true;
            }
            var b = host.getBoundingClientRect();
            var i = Math.floor((e.clientX - b.left) / b.width * buttons.length);
            pick(options[Math.max(0, Math.min(buttons.length - 1, i))].value);
        });
        ['pointerup', 'pointercancel'].forEach(function (type) {
            window.addEventListener(type, function () { drag = null; });
        });

        return {
            buttons: buttons,
            set: function (value) {
                buttons.forEach(function (b, i) {
                    var on = options[i].value === value;
                    b.setAttribute('aria-checked', String(on));
                    b.tabIndex = on ? 0 : -1;
                    if (on) at = i;
                });
                host.style.setProperty('--at', at); // the ink bar slides to it
                if (host.contains(document.activeElement)) buttons[at].focus({ preventScroll: true });
            }
        };
    }

    // ——— Figure 1: one frame, stage by stage ———
    function pipelineFigure(I) {
        var host = document.getElementById('pipeline');
        var toggle = document.getElementById('stage-toggle');
        var readout = document.getElementById('stage-readout');
        var notes = document.querySelectorAll('#stage-notes [data-stage]');
        if (!host || !toggle || !notes.length) return;

        var total = 0;
        var stages = Array.prototype.map.call(notes, function (li) {
            var ms = parseFloat(li.getAttribute('data-ms'));
            // data-apart: benchmarked on its own, so it is drawn to scale at the end of the
            // stage before it and never added to the total
            var apart = li.hasAttribute('data-apart'), from = apart ? total - ms : total;
            if (!apart) total += ms;
            return { id: li.getAttribute('data-stage'), name: li.getAttribute('data-name'), ms: ms, from: from, to: from + ms, apart: apart, note: li };
        });
        stages.forEach(function (s) {
            s.share = (s.ms / total * 100).toFixed(1) + '%';
            s.label = s.name + ', ' + s.ms + ' ms, ' + s.share + ' of the frame';
        });

        // Boxes are [x, width, label], one per stage and then speech, which was not timed.
        // Both layouts share their vertical positions and a height of 232 (see .pipeline).
        var WIDE = { w: 640, pad: 10, gap: 4, size: 14, small: 12.5, boxes: [
            [10, 92, 'camera'], [128, 92, 'SigLIP'], [246, 120, 'token pooling'], [392, 120, 'Qwen2.5-0.5B'], [538, 92, 'speech']] };
        var NARROW = { w: 360, pad: 1, gap: 3, size: 11.5, small: 11.5, boxes: [
            [1, 62, 'camera'], [75, 62, 'SigLIP'], [149, 62, 'token|pooling'], [223, 62, 'Qwen2.5|0.5B'], [297, 62, 'speech']] };
        var TOP = 8, BOTTOM = 48, BAR = 104, BAR_H = 30, REST = 189, REST_H = 18;
        var small = window.matchMedia('(max-width: 560px)');

        var svg, groups, at, shareText, restText, drawRest;
        var pinned = null, shown = null;
        var slide = tween(300, function (v) { drawRest(v[0]); });

        function draw() {
            var L = small.matches ? NARROW : WIDE;
            at = function (ms) { return L.pad + ms / total * (L.w - 2 * L.pad); };
            if (svg) host.removeChild(svg);
            svg = document.createElementNS(I.NS, 'svg');
            svg.setAttribute('viewBox', '0 0 ' + L.w + ' 232');
            svg.setAttribute('class', 'diagram');
            svg.setAttribute('role', 'img');
            host.appendChild(svg);
            var d = I.pen(svg);

            // each stage: its box, its span of the time bar, and the funnel joining the two
            groups = [];
            L.boxes.forEach(function (b, i) {
                var s = stages[i], g = d.group(s ? 'stage' : 'untimed');
                if (s) {
                    g.path('M' + b[0] + ' ' + BOTTOM + 'H' + (b[0] + b[1]) + 'L' + at(s.to) + ' ' + BAR + 'H' + at(s.from) + 'Z', 'funnel');
                    // a stage too thin to see keeps its true width, but runs on below the bar as a tick
                    g.rect(at(s.from), BAR, at(s.to) - at(s.from), BAR_H + (s.apart ? 5 : 0), s.apart ? 'seg hairline' : 'seg', 0);
                    onHover(g.node, function () { peek(s); });
                    g.node.addEventListener('click', function () { pin(s); });
                    groups.push(g.node);
                }
                g.rect(b[0], TOP, b[1], BOTTOM - TOP, 'face', 1);
                var lines = b[2].split('|');
                lines.forEach(function (line, k) {
                    g.text(b[0] + b[1] / 2, (TOP + BOTTOM) / 2 + L.size * 0.35 + (k - (lines.length - 1) / 2) * 13, line, { anchor: 'middle', size: L.size });
                });
                var next = L.boxes[i + 1];
                if (next) d.arrow(b[0] + b[1] + L.gap, 28, next[0] - L.gap, 28, 'stroke');
            });
            // the highlight stays on the last stage pointed at until the pointer leaves the figure
            onHover(svg, function () {}, function () { peek(null); });

            // the measured frame
            d.rect(at(0), BAR, at(total) - at(0), BAR_H, 'stroke thin', 0);
            stages.forEach(function (s) {
                if (!s.apart && s.to < total) d.line(at(s.to), BAR, at(s.to), BAR + BAR_H, 'stroke thin');
            });
            // the hairline would otherwise be hidden under the divider it touches
            stages.forEach(function (s, i) { if (s.apart) svg.appendChild(groups[i]); });
            d.text(at(total) - 8, BAR + 19.5, total + ' ms', { anchor: 'end', size: L.small, cls: 'mono' });
            shareText = d.text(0, 151, '', { size: L.small, weight: 600, cls: 'hot' });

            // the same frame with the chosen stage taking no time
            restText = d.text(at(0), 181, '', { size: L.small, cls: 'muted' });
            d.rect(at(0), REST, at(total) - at(0), REST_H, 'stroke thin dash', 0).setAttribute('opacity', 0.45);
            var within = d.rect(at(0), REST, 0, REST_H, 'mid', 0);
            var beyond = d.rect(at(TARGET), REST, 0, REST_H, 'warn-fill', 0);
            var outline = d.rect(at(0), REST, 0, REST_H, 'stroke thin', 0);
            drawRest = function (ms) {
                within.setAttribute('width', at(Math.min(ms, TARGET)) - at(0));
                beyond.setAttribute('width', Math.max(0, at(ms) - at(TARGET)));
                outline.setAttribute('width', at(ms) - at(0));
            };

            // the target crosses both bars, with a break where the labels run between them
            d.line(at(TARGET), BAR - 6, at(TARGET), BAR + BAR_H + 6, 'stroke warn dash', 1.25);
            d.line(at(TARGET), REST - 5, at(TARGET), REST + REST_H + 5, 'stroke warn dash', 1.25);
            d.text(at(TARGET), 225, TARGET + ' ms target', { anchor: 'middle', size: L.small, cls: 'warn' });
        }

        function show(s) {
            var rest = total - s.ms, gain = total / rest;
            shown = s;
            stages.forEach(function (x, i) {
                groups[i].classList.toggle('is-on', x === s);
                x.note.classList.toggle('is-on', x === s);
                group.buttons[i].classList.toggle('is-peek', x === s);
            });
            shareText.setAttribute('x', at(s.from));
            shareText.textContent = s.name + ' ' + s.ms + ' ms · ' + s.share + ' of the frame';
            restText.textContent = s.name + ' at 0 ms: ' + (rest % 1 ? rest.toFixed(1) : rest) + ' ms, at most ' +
                gain.toFixed(gain >= 10 ? 1 : gain < 1.01 ? 3 : 2) + '× faster';
            slide([rest]);
        }

        function name() {
            svg.setAttribute('aria-label', 'Pipeline from camera through SigLIP, token pooling and Qwen2.5-0.5B to speech, over a bar of the ' +
                total + ' ms frame. Selected: ' + pinned.label + '. ' + restText.textContent + '.');
        }

        function peek(s) {
            s = s || pinned;
            if (s !== shown) show(s);
        }

        function pin(s) {
            if (s !== pinned) {
                var first = !pinned;
                pinned = s;
                group.set(s);
                show(s);
                name();
                if (readout && !first) readout.textContent = s.label + '. ' + s.note.textContent.trim();
            } else peek(s);
        }

        var group = radios(toggle, stages.map(function (s) {
            return { value: s, label: s.label, name: s.name, note: s.share };
        }), pin, peek);

        draw();
        pin(stages.reduce(function (a, b) { return b.ms > a.ms ? b : a; }));

        small.addEventListener('change', function () {
            draw();
            drawRest(total - pinned.ms);
            show(pinned);
            name();
        });

        // text elsewhere on the page can point at one stage
        document.querySelectorAll('a[data-stage-link]').forEach(function (a) {
            var s = stages.filter(function (x) { return x.id === a.getAttribute('data-stage-link'); })[0];
            if (s) a.addEventListener('click', function () { pin(s); });
        });
    }

    // ——— token pooling ———

    // The patches that adaptive average pooling puts in cell i of n, as [first, end).
    // Cells take whole patches, so where the grids do not line up neighbours share some.
    function bin(i, n) {
        return [Math.floor(i * PATCHES / n), Math.ceil((i + 1) * PATCHES / n)];
    }

    function tokenExplorer(I) {
        var toggle = document.getElementById('token-toggle');
        var gridHost = document.getElementById('token-grid');
        if (!toggle || !gridHost) return;

        var plotHost = document.getElementById('mini-plot');
        var lensNote = document.getElementById('lens-note');
        var readout = document.getElementById('token-readout');
        var sweep = document.querySelector('[data-diagram="sweep"]');
        var data = I.results();
        // the unpooled setting: every other one is compared with it
        var full = data.reduce(function (a, b) { return b.tokens > a.tokens ? b : a; });
        var current = null, peeked = null;

        function find(n) { return data.filter(function (r) { return r.tokens === n; })[0]; }

        function mark(cls, n) {
            document.querySelectorAll('[data-tokens]').forEach(function (node) {
                node.classList.toggle(cls, Number(node.getAttribute('data-tokens')) === n);
            });
        }

        function peek(n) {
            peeked = n;
            mark('is-peek', n);
            scene.preview(n);
            plot.name(find(n) || current, !!find(n) && n !== current.tokens);
        }

        function link(node, n) {
            onHover(node, function () { peek(n); }, function () { peek(null); });
            node.addEventListener('click', function () { select(n); });
        }

        var group = radios(toggle, data.map(function (r) {
            var dims = I.gridDims(r.tokens);
            return { value: r.tokens, label: r.tokens + ' image tokens, ' + dims[0] + ' by ' + dims[1], name: r.tokens, note: dims[0] + '×' + dims[1] };
        }), select, peek);
        group.buttons.forEach(function (b, i) { b.setAttribute('data-tokens', data[i].tokens); });

        // ——— pooled scene ———
        var scene = (function () {
            var stack = document.createElement('div');
            gridHost.appendChild(stack);

            // the overlay, back to front: a preview of another grid, then the lens
            var svg = document.createElementNS(I.NS, 'svg');
            svg.setAttribute('viewBox', '0 0 300 300');
            svg.setAttribute('class', 'diagram');
            svg.setAttribute('aria-hidden', 'true');
            gridHost.appendChild(svg);
            var d = I.pen(svg);
            var ghost = d.path('', 'stroke accent', 1);

            var lens = d.group();
            lens.node.style.display = 'none';
            lens.rect(0, 0, 300, 300, 'veil', 0);
            var hole = document.createElementNS(I.NS, 'rect');
            lens.el('clipPath', { id: 'token-lens' }).appendChild(hole);
            var patches = lens.group();
            patches.node.setAttribute('clip-path', 'url(#token-lens)');
            I.drawTokens(patches.node, PATCHES * PATCHES, 0, 0, 300);
            var cell = lens.rect(0, 0, 0, 0, 'stroke hot dash', 0);
            var frame = lens.rect(0, 0, 0, 0, 'stroke hot', 0);
            frame.setAttribute('stroke-width', 2);

            // the patch colours, row by row, read off the unpooled drawing: one scene, one source
            var colours = Array.prototype.map.call(patches.node.querySelectorAll('rect'), function (rect) {
                return rect.getAttribute('fill').match(/\d+/g).map(Number);
            });

            function mean(x, y) {
                var sum = [0, 0, 0], count = (x[1] - x[0]) * (y[1] - y[0]);
                for (var r = y[0]; r < y[1]; r++) for (var c = x[0]; c < x[1]; c++) {
                    for (var k = 0; k < 3; k++) sum[k] += colours[r * PATCHES + c][k];
                }
                return 'rgb(' + sum.map(function (v) { return Math.round(v / count); }).join(',') + ')';
            }

            function render(n) {
                var layer = document.createElementNS(I.NS, 'svg');
                layer.setAttribute('viewBox', '0 0 300 300');
                layer.setAttribute('class', 'diagram');
                layer.setAttribute('role', 'img');
                var dims = I.drawTokens(layer, n, 0, 0, 300);
                // each tile takes the mean of the patches the lens shows under it
                layer.querySelectorAll('rect').forEach(function (tile, i) {
                    tile.setAttribute('fill', mean(bin(i % dims[0], dims[0]), bin(Math.floor(i / dims[0]), dims[1])));
                });
                layer.setAttribute('aria-label', 'A synthetic street scene average-pooled to ' + n + ' tokens (' + dims[0] + '×' + dims[1] + ')');

                Array.prototype.forEach.call(stack.children, function (old) { old.setAttribute('aria-hidden', 'true'); });
                var first = !stack.firstChild;
                stack.appendChild(layer);

                // the new grid fades in over the old one, which is dropped once it is covered
                function dropOlder() {
                    while (layer.previousSibling) stack.removeChild(layer.previousSibling);
                }
                var fade = first ? null : I.fadeIn(layer, 260);
                if (fade) fade.onfinish = dropOlder;
                else dropOlder();
            }

            // the grid of the setting being pointed at, drawn over the current one
            function preview(n) {
                var dd = '';
                if (n !== null && current && n !== current.tokens) {
                    var dims = I.gridDims(n);
                    for (var c = 1; c < dims[0]; c++) dd += 'M' + c * 300 / dims[0] + ' 0V300';
                    for (var r = 1; r < dims[1]; r++) dd += 'M0 ' + r * 300 / dims[1] + 'H300';
                }
                ghost.setAttribute('d', dd);
            }

            function place(box, x, y, w, h) {
                box.setAttribute('x', x);
                box.setAttribute('y', y);
                box.setAttribute('width', w);
                box.setAttribute('height', h);
            }

            var col = 0, row = 0; // the token under the lens

            function say(text, colour) {
                if (!lensNote) return;
                lensNote.lastElementChild.textContent = text;
                lensNote.firstElementChild.style.backgroundColor = colour || '';
                lensNote.classList.toggle('has-colour', !!colour);
            }
            function hide() {
                lens.node.style.display = 'none';
                say(current === full ? 'One token per patch, nothing averaged yet.' : 'Point at a token to see the patches it averages.');
            }
            function show(c, r) {
                if (!current || current === full) { hide(); return; }
                var dims = I.gridDims(current.tokens), w = 300 / dims[0], h = 300 / dims[1], unit = 300 / PATCHES;
                col = Math.max(0, Math.min(dims[0] - 1, c));
                row = Math.max(0, Math.min(dims[1] - 1, r));
                var x = bin(col, dims[0]), y = bin(row, dims[1]);
                var shared = PATCHES % dims[0] !== 0 || PATCHES % dims[1] !== 0;
                [hole, frame].forEach(function (box) {
                    place(box, x[0] * unit, y[0] * unit, (x[1] - x[0]) * unit, (y[1] - y[0]) * unit);
                });
                // where patches are shared, the token's own cell is smaller than what it averages
                place(cell, col * w, row * h, w, h);
                cell.style.display = shared ? '' : 'none';
                lens.node.style.display = '';
                say('Row ' + (row + 1) + ', column ' + (col + 1) + ' averages ' + (x[1] - x[0]) + '×' + (y[1] - y[0]) + ' patches' +
                    (shared ? ', some shared with neighbours.' : '.'), mean(x, y));
            }
            function look(e) {
                if (!current) return;
                var b = gridHost.getBoundingClientRect(), dims = I.gridDims(current.tokens);
                show(Math.floor((e.clientX - b.left) / b.width * dims[0]), Math.floor((e.clientY - b.top) / b.height * dims[1]));
            }
            gridHost.addEventListener('pointerdown', look);
            gridHost.addEventListener('pointermove', look);
            gridHost.addEventListener('pointercancel', hide);
            // after a tap the lens stays until the next tap somewhere else
            gridHost.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hide(); });
            document.addEventListener('pointerdown', function (e) { if (!gridHost.contains(e.target)) hide(); });

            // the same lens from the keyboard, read out as it moves
            var MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            gridHost.tabIndex = 0;
            gridHost.setAttribute('role', 'group');
            gridHost.setAttribute('aria-label', 'Pooled scene. Arrow keys move a lens that shows the unpooled patches under one token.');
            gridHost.addEventListener('focus', function () {
                if (!gridHost.matches(':focus-visible')) return;
                if (lensNote) lensNote.setAttribute('aria-live', 'polite');
                show(col, row);
            });
            gridHost.addEventListener('blur', function () {
                if (lensNote) lensNote.removeAttribute('aria-live');
                hide();
            });
            gridHost.addEventListener('keydown', function (e) {
                if (e.altKey || e.ctrlKey || e.metaKey) return;
                if (e.key === 'Escape') { hide(); return; }
                var move = MOVES[e.key];
                if (!move) return;
                e.preventDefault();
                show(col + move[0], row + move[1]);
            });

            return { render: render, preview: preview, hideLens: hide };
        })();

        // ——— latency vs accuracy ———
        // Drawn once; selecting a setting moves the ring and its guide lines to that point.
        var plot = (function () {
            if (!plotHost) return { place: function () {}, name: function () {} };
            var W = 376, H = 280, x0 = 46, x1 = 362, y0 = 236, y1 = 26;
            var msMin = 300, msMax = 800, accMin = 20, accMax = 60;
            var X = function (ms) { return x0 + (ms - msMin) / (msMax - msMin) * (x1 - x0); };
            var Y = function (a) { return y0 - (a - accMin) / (accMax - accMin) * (y0 - y1); };

            var svg = document.createElementNS(I.NS, 'svg');
            svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
            svg.setAttribute('class', 'diagram');
            svg.setAttribute('role', 'img');
            plotHost.appendChild(svg);
            var d = I.pen(svg);

            // The Pareto front: settings that no other setting beats on both axes.
            // Everything below and to the right of it is dominated.
            var front = data.filter(function (p) {
                return !data.some(function (q) {
                    return q.ms <= p.ms && q.acc >= p.acc && (q.ms < p.ms || q.acc > p.acc);
                });
            }).sort(function (a, b) { return a.ms - b.ms; });
            var edge = 'M' + X(front[0].ms) + ' ' + y0;
            front.forEach(function (p) { edge += 'H' + X(p.ms) + 'V' + Y(p.acc); });
            edge += 'H' + x1;
            d.path(edge + 'V' + y0 + 'Z', 'soft').setAttribute('opacity', 0.6);

            // axes
            var ticks = [];
            [20, 30, 40, 50, 60].forEach(function (a) {
                if (a > accMin) d.line(x0, Y(a), x1, Y(a), 'stroke faint', 1);
                var t = d.text(x0 - 8, Y(a) + 3.5, a + '%', { anchor: 'end', size: 10, cls: 'mono muted' });
                ticks.push({ node: t, y: Y(a) });
            });
            [300, 400, 500, 600, 700, 800].forEach(function (ms) {
                d.line(X(ms), y0, X(ms), y0 + 4, 'stroke', 1);
                var t = d.text(X(ms), y0 + 16, String(ms), { anchor: 'middle', size: 10, cls: 'mono muted' });
                ticks.push({ node: t, x: X(ms) });
            });
            d.line(x0, y0, x1, y0, 'stroke', 1);
            d.text(10, 11, 'accuracy', { size: 10.5, cls: 'muted' });
            d.text(x1, y0 + 35, 'mean latency (ms)', { anchor: 'end', size: 10.5, cls: 'muted' });

            d.path(edge, 'stroke accent thin').setAttribute('opacity', 0.6);
            d.text(x1 - 6, Y(front[0].acc) + 16,
                front.length === 1 ? 'slower and no more accurate than ' + front[0].tokens : 'behind the Pareto front',
                { anchor: 'end', size: 10, cls: 'accent' });
            d.line(X(TARGET), y1, X(TARGET), y0, 'stroke warn dash', 1.25);
            d.text(X(TARGET) + 6, y1 + 13, TARGET + ' ms target', { size: 10.5, cls: 'warn' });
            d.arrow(65, 46, 54, 35, 'stroke thin');
            d.text(69, 50, 'better', { size: 10, cls: 'muted' });

            // the route the sweep takes, from the most tokens to the fewest: up and to the
            // left, until the last step turns back
            var route = data.slice().sort(function (a, b) { return b.tokens - a.tokens; });
            d.path('M' + route.map(function (r) { return X(r.ms) + ' ' + Y(r.acc); }).join('L'), 'stroke thin').setAttribute('opacity', 0.4);
            if (route.length > 1) {
                var ax = X(route[1].ms), ay = Y(route[1].acc), run = X(route[0].ms) - ax, rise = Y(route[0].acc) - ay;
                var len = Math.hypot(run, rise);
                d.text(ax + run * 0.4 + rise / len * 6, ay + rise * 0.4 - run / len * 6, '← fewer tokens',
                    { anchor: 'middle', size: 10, cls: 'muted', rotate: Math.atan2(rise, run) * 180 / Math.PI });
            }

            // guide lines from the selected point to both axes
            var down = d.line(0, 0, 0, 0, 'stroke hot thin dash');
            var across = d.line(0, 0, 0, 0, 'stroke hot thin dash');
            var msLabel = d.text(0, y0 + 16, '', { anchor: 'middle', size: 10, weight: 500, cls: 'mono hot' });
            var accLabel = d.text(x0 - 8, 0, '', { anchor: 'end', size: 10, weight: 500, cls: 'mono hot' });
            // which setting the numbers belong to: the one pointed at, else the selected one
            var title = d.text(x1, 11, '', { anchor: 'end', size: 10.5 });

            // where each point's label goes, so that no label meets a line or a neighbour
            var LABEL = { 36: [-8, -9, 'end'], 9: [13, 4, 'start'] };
            var pts = data.map(function (r) {
                var p = { tokens: r.tokens, x: X(r.ms), y: Y(r.acc) }, at = LABEL[r.tokens] || [8, -9, 'start'];
                var g = d.group('pt');
                g.node.setAttribute('data-tokens', r.tokens);
                g.circle(p.x, p.y, 4.5, 'under');
                g.circle(p.x, p.y, 4.5, 'mid');
                g.circle(p.x, p.y, 4.5, 'stroke accent');
                g.text(p.x + at[0], p.y + at[1], String(r.tokens), { anchor: at[2], size: 10.5, cls: 'mono muted' });
                return p;
            });
            var ring = d.group();
            ring.circle(0, 0, 9.5, 'hot-fill');
            ring.circle(0, 0, 6, 'stroke hot');

            function place(ms, acc) {
                var x = X(ms), y = Y(acc);
                ring.node.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
                down.setAttribute('x1', x); down.setAttribute('x2', x);
                down.setAttribute('y1', y + 6); down.setAttribute('y2', y0);
                across.setAttribute('x1', x0); across.setAttribute('x2', x - 6);
                across.setAttribute('y1', y); across.setAttribute('y2', y);
                msLabel.setAttribute('x', x);
                msLabel.textContent = Math.round(ms);
                accLabel.setAttribute('y', y + 3.5);
                accLabel.textContent = Math.round(acc) + '%';
                // the value replaces any tick label it would run into
                ticks.forEach(function (t) {
                    var hidden = t.x == null ? Math.abs(t.y - y) < 13 : Math.abs(t.x - x) < 24;
                    t.node.setAttribute('opacity', hidden ? 0 : 1);
                });
            }

            function name(r, isPeek) {
                title.textContent = r.tokens + ' tokens · ' + r.ms + ' ms · ' + r.acc + '%';
                title.setAttribute('class', isPeek ? 'mono' : 'mono hot');
                if (isPeek) return;
                svg.setAttribute('aria-label', 'Mean latency against accuracy for each token count, with the ' + TARGET + ' ms target. Selected: ' +
                    r.tokens + ' tokens, ' + r.ms + ' ms, ' + r.acc + '% correct.' +
                    (front.length === 1 ? ' Every other setting is slower and no more accurate than ' + front[0].tokens + ' tokens.' : ''));
            }

            // one transparent sheet on top: the nearest point answers, so close points stay easy to hit
            var sheet = d.rect(0, 0, W, H, 'sheet', 0), near = null;
            sheet.setAttribute('fill', 'transparent');
            function nearest(e) {
                var b = svg.getBoundingClientRect();
                var x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H;
                var best = null, reach = 40;
                pts.forEach(function (p) {
                    var far = Math.hypot(p.x - x, p.y - y);
                    if (far < reach) { reach = far; best = p.tokens; }
                });
                return best;
            }
            function hover(n) {
                if (n === near) return;
                near = n;
                sheet.style.cursor = n === null ? '' : 'pointer';
                peek(n);
            }
            sheet.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') hover(nearest(e)); });
            sheet.addEventListener('pointerleave', function () { hover(null); });
            sheet.addEventListener('click', function (e) {
                var n = nearest(e);
                if (n !== null) select(n);
            });

            return { place: place, name: name };
        })();

        // ——— the row of figures under the explorer ———
        var stats = {};
        document.querySelectorAll('[data-stat]').forEach(function (node) { stats[node.getAttribute('data-stat')] = node; });
        function setStat(name, text, over) {
            if (!stats[name]) return;
            stats[name].textContent = text;
            stats[name].classList.toggle('is-over', !!over);
        }

        // the ring and the numbers move together, as one animation
        var move = tween(320, function (v) {
            plot.place(v[0], v[1]);
            setStat('ms', Math.round(v[0]) + ' ms', v[0] > TARGET);
            setStat('acc', Math.round(v[1]) + '%');
            setStat('gain', (full.ms / v[0]).toFixed(1) + '×');
        });

        // how many patches one token averages: a range where the two grids do not line up
        function patchesEach(dims) {
            var low = 1, high = 1;
            dims.forEach(function (n) {
                var sizes = [];
                for (var i = 0; i < n; i++) sizes.push(bin(i, n)[1] - bin(i, n)[0]);
                low *= Math.min.apply(null, sizes);
                high *= Math.max.apply(null, sizes);
            });
            return (low === high ? low : low + '–' + high) + (high === 1 ? ' patch each' : ' patches each');
        }

        function describe(r) {
            var dims = I.gridDims(r.tokens), over = r.ms > TARGET, grid = dims[0] + '×' + dims[1];
            var margin = Math.abs(TARGET - r.ms) + ' ms ' + (over ? 'over' : 'under') + ' target';
            setStat('tokens', r.tokens);
            setStat('grid', grid + ', ' + patchesEach(dims));
            setStat('margin', margin, over);
            setStat('unknown', r.unknown === null ? '' : r.unknown + '% “unknown”');
            setStat('versus', r === full ? 'the baseline' : 'faster than ' + full.tokens);
            if (readout) {
                readout.textContent = r.tokens + ' tokens (' + grid + '): ' + r.ms + ' ms mean latency, ' + margin + ', ' + r.acc + '% correct' +
                    (r === full ? '.' : ', ' + (full.ms / r.ms).toFixed(1) + '× faster than ' + full.tokens + ' tokens.');
            }
        }

        // ——— Figure 2: point at a bar, click it, or step through with the arrow keys ———
        var chart = (function () {
            if (!sweep) return { set: function () {} };
            var hits = {};
            sweep.querySelectorAll('.hit[data-tokens]').forEach(function (hit) {
                var n = Number(hit.getAttribute('data-tokens'));
                hits[n] = hit;
                link(hit, n);
            });

            sweep.tabIndex = 0;
            sweep.setAttribute('role', 'slider');
            sweep.setAttribute('aria-label', 'Number of image tokens, shown as a bar chart of mean latency');
            sweep.setAttribute('aria-valuemin', 1);
            sweep.setAttribute('aria-valuemax', data.length);
            sweep.addEventListener('keydown', function (e) {
                var i = data.indexOf(current), to = keyStep(e, i, data.length);
                if (to === null) return;
                // on a slider, unlike in a radio group, up goes the same way as right
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') to = 2 * i - to;
                e.preventDefault();
                select(data[Math.max(0, Math.min(data.length - 1, to))].tokens);
            });

            return {
                set: function (r, first) {
                    sweep.setAttribute('aria-valuenow', data.indexOf(r) + 1);
                    sweep.setAttribute('aria-valuetext', r.tokens + ' image tokens, ' + r.ms + ' ms');
                    // on a narrow screen the chart scrolls sideways: bring the selected bar into it
                    if (first || !hits[r.tokens] || sweep.scrollWidth <= sweep.clientWidth) return;
                    var bar = hits[r.tokens].getBoundingClientRect(), box = sweep.getBoundingClientRect();
                    if (bar.left >= box.left && bar.right <= box.right) return;
                    sweep.scrollBy({ left: bar.left + bar.width / 2 - box.left - box.width / 2, behavior: I.reduceMotion ? 'auto' : 'smooth' });
                }
            };
        })();
        data.forEach(function (r) { if (r.row) link(r.row, r.tokens); });

        // ——— one selection, reflected everywhere ———
        function select(n) {
            var r = find(n);
            if (!r || r === current) return;
            var first = !current;
            current = r;
            scene.hideLens();
            scene.render(n);
            move([r.ms, r.acc]);
            describe(r);
            mark('is-selected', n);
            group.set(n);
            chart.set(r, first);
            plot.name(r, false);
            peek(peeked);
        }

        select(I.fastest().tokens);
    }

    function init() {
        if (!window.IBR) return;
        pipelineFigure(window.IBR);
        tokenExplorer(window.IBR);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
