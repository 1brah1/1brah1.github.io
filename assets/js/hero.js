// Homepage only: the three hero plates (#plate-stage) and the page memory map (#lru-map).
// Every element is optional; what is missing is skipped.
//
// Drawings use the .diagram classes of site.css, so they follow the light/dark theme:
// hot = VRAM and headline numbers, accent = cold, warn = misses. With reduced motion nothing
// moves: each plate shows a still that says the same thing.
(function () {
    var NS = 'http://www.w3.org/2000/svg';
    var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    function reduced() { return !!(motionQuery && motionQuery.matches); }
    function byId(id) { return document.getElementById(id); }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function empty(node) { while (node.firstChild) node.removeChild(node.firstChild); }

    // times in ms: 0 before a, 1 after b, linear in between
    function ramp(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
    // rises for `up` from a, holds, then falls for `down` to reach 0 at b
    function pulse(t, a, b, up, down) { return Math.min(ramp(t, a, a + up), 1 - ramp(t, b - down, b)); }
    function smooth(k) { return k * k * (3 - 2 * k); }

    // ——— small drawing helpers ———
    function html(parent, tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text) n.textContent = text;
        parent.appendChild(n);
        return n;
    }
    function el(parent, tag, attrs, cls) {
        var n = document.createElementNS(NS, tag);
        for (var k in attrs) n.setAttribute(k, attrs[k]);
        if (cls) n.setAttribute('class', cls);
        parent.appendChild(n);
        return n;
    }
    function rect(p, x, y, w, h, cls, rx) {
        return el(p, 'rect', { x: x, y: y, width: w, height: h, rx: rx === undefined ? 1 : rx, 'stroke-width': 1.25 }, cls);
    }
    function path(p, d, cls, width) {
        return el(p, 'path', { d: d, 'stroke-width': width || 1.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, cls);
    }
    function fade(node, opacity) { node.setAttribute('opacity', opacity); return node; }
    // text whose parts are strings or subscripts, { sub: '0' }
    function label(p, x, y, parts, size, cls, anchor) {
        var t = el(p, 'text', { x: x, y: y, 'font-size': size, 'text-anchor': anchor || 'start' }, cls), drop = 0;
        [].concat(parts).forEach(function (part) {
            var isSub = typeof part !== 'string', want = isSub ? size * 0.2 : 0;
            var s = el(t, 'tspan', isSub ? { 'font-size': size * 0.74 } : {});
            if (want !== drop) s.setAttribute('dy', want - drop);
            drop = want;
            s.textContent = isSub ? part.sub : part;
        });
        return t;
    }

    // Layout for what this file creates. :where() keeps it at zero specificity, so any class rule
    // in site.css wins over it.
    function addStyles() {
        var css = [
            ':where(.plate-view) { position: absolute; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; }',
            ':where(.plate-canvas) { position: relative; min-width: 0; min-height: 0; overflow: hidden; }',
            ':where(.plate-canvas) > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }',
            ':where(.plate-row) { display: flex; align-items: center; gap: 0.9rem; min-height: 3.25rem; padding: 0.3rem 0.9rem; border-top: 1px solid var(--rule); }',
            '.plate-row > .thumb-tabs { flex: none; flex-wrap: nowrap; margin: 0; }',
            '.plate-row > .thumb-tabs button { min-width: 32px; font-size: 0.95rem; }',
            ':where(.plate-note) { min-width: 0; font-size: 0.8rem; line-height: 1.35; color: var(--text-2); }',
            ':where(.plate-ask) { appearance: none; flex: none; min-height: 40px; padding: 0 1rem; border: 1px solid var(--text); border-radius: 0; background: var(--text); color: var(--bg); font: 600 0.92rem/1.2 var(--font-sans); cursor: pointer; transition: background-color var(--ease), border-color var(--ease); }',
            ':where(.plate-ask):hover { background: var(--hot); border-color: var(--hot); }',
            // outside the button: the ring would not show against its dark fill
            '.plate-ask:focus-visible { outline-offset: 2px; }',
            // as wide as "resume", so the header keeps its shape when the label changes
            '#plate-pause { min-width: calc(6ch + 0.2rem); }',
            '#plate-pause[aria-disabled="true"] { opacity: 0.5; cursor: default; }',
            '@media (pointer: coarse) { :where(.plate-ask) { min-height: 44px; } }',
            '@media print { .plate-ask { display: none; } }'
        ];
        html(document.head, 'style', '', css.join('\n'));
    }

    // ——— the plates ———
    // Each maker gets `stage`: say(text) for screen readers, redraw(), wake() after a change that
    // may start or stop motion, and play() for a press that asks for motion even when paused.
    // It returns { title, caption, link, moving(), advance(dt), row(host), describe(),
    // draw(svg, w, h) }, where draw returns the function that paints the current moment.

    // Plate I. Two walkers step off a kerb the moment they ask, and stop when the answer arrives.
    // The plan is to scale and runs in real time. The latencies are the measured means on the
    // Jetson page; the walking speed is an assumption, and the caption says so.
    function kerb(stage) {
        var CM_PER_MS = 0.12; // 1.2 m/s
        var RUNS = [
            { tokens: 576, ms: 747, tone: 'warn' }, // misses the 500 ms target
            { tokens: 36, ms: 346, tone: 'hot' }
        ];
        var END = Math.max(RUNS[0].ms, RUNS[1].ms);
        var BODY = 24, SHOULDERS = 44, STEP = 70; // cm
        var STILL = 'Motion is off, so both stops are shown.';
        var t = reduced() ? END : 0, walking = false, note = null;

        function reach(run, at) { return Math.min(at, run.ms) * CM_PER_MS; }
        function cm(run) { return Math.round(reach(run, END)); }
        function finish() {
            t = END;
            walking = false;
            note.textContent = RUNS[1].tokens + ' tokens stops ' + (cm(RUNS[0]) - cm(RUNS[1])) + ' cm sooner.';
            stage.say(RUNS.map(function (r) {
                return 'With ' + r.tokens + ' tokens the answer takes ' + r.ms + ' milliseconds and the walker stops ' + cm(r) + ' centimetres into the road.';
            }).join(' '));
        }

        return {
            title: 'Plate III · The kerb',
            caption: 'Both walkers step off as they ask, at an assumed 1.2 m/s, to scale and in real time. The scene is an illustration, but the answer times are means measured on the Jetson, before speech.',
            link: { text: 'Write-up', href: 'jetson/' },
            moving: function () { return walking; },
            advance: function (dt) {
                t += dt; // the wall clock, never slowed down
                if (t >= END) finish();
            },
            settle: function () { t = END; walking = false; note.textContent = STILL; },
            row: function (host) {
                var ask = html(host, 'button', 'plate-ask', 'Is the light green?');
                ask.type = 'button';
                note = html(host, 'p', 'plate-note', reduced() ? STILL : 'Both step off as you ask.');
                ask.addEventListener('click', function () {
                    if (reduced()) { finish(); stage.wake(); return; }
                    t = 0;
                    walking = true;
                    note.textContent = 'Waiting for the answer…';
                    stage.play();
                });
            },
            describe: function () {
                var plan = 'A kerb and crossing seen from above, with two walkers. ';
                if (t < END) return plan + 'Both stand at the kerb, one waiting on 576 image tokens and one on 36.';
                return plan + RUNS.map(function (r) { return r.tokens + ' tokens: stopped ' + cm(r) + ' cm into the road after ' + r.ms + ' ms.'; }).join(' ');
            },
            draw: function (svg, w, h) {
                var s = Math.min((h - 52) / (2 * SHOULDERS), (w - 106) / 124); // units per cm
                var K = Math.round(14 + BODY * s), X = function (c) { return K + c * s; };
                var floor = Math.round(h - 24) + 0.5, laneH = SHOULDERS * s;
                var top = (floor - 2 * laneH - 20) / 2;

                // the crossing: painted bands are paper, asphalt is tinted
                for (var b = 50; X(b) < w; b += 100) {
                    fade(rect(svg, X(b), 0, Math.min(50 * s, w - X(b)), floor, '', 0), 0.08).setAttribute('fill', 'currentColor');
                }
                // the pavement: tactile studs, then the kerb stone
                var stone = K - 10 * s;
                for (var sx = stone - 9; sx > 0; sx -= 12) {
                    for (var sy = 9; sy < floor - 3; sy += 12) fade(el(svg, 'circle', { cx: sx, cy: sy, r: 1.6 }, 'muted'), 0.45);
                }
                rect(svg, stone, 0, 10 * s, floor, 'soft', 0);
                path(svg, 'M' + (Math.round(stone) + 0.5) + ' 0V' + floor, 'stroke faint', 1);
                path(svg, 'M' + K + ' 0V' + floor, 'stroke', 2);

                // the rule, in centimetres from the kerb
                var ticks = 'M' + K + ' ' + floor + 'H' + w;
                for (var c = 0; X(c) < w; c += 10) ticks += 'M' + X(c) + ' ' + floor + 'v' + (c % 50 ? 3 : 6);
                path(svg, ticks, 'stroke thin', 1);
                label(svg, K - 10, floor + 17, 'kerb', 10.5, 'muted', 'end');
                label(svg, K, floor + 17, '0', 10.5, 'mono muted', 'middle');
                label(svg, X(50), floor + 17, '50', 10.5, 'mono muted', 'middle');
                label(svg, X(100), floor + 17, '100 cm', 10.5, 'mono muted', 'middle');

                var lanes = RUNS.map(function (run, i) {
                    var y = top + i * (laneH + 10), cy = y + laneH / 2, tx = X(100) + 7;
                    var bar = rect(svg, K, y + laneH + 2, 0, 3, run.tone, 0);
                    var mark = path(svg, 'M0 ' + y + 'V' + (y + laneH + 5), 'stroke dash ' + run.tone, 1.25);

                    // a person in plan: feet, shoulders, head
                    var body = el(svg, 'g', {});
                    function foot(side) {
                        var f = rect(body, -12 * s, cy + side * 9 * s - 4.5 * s, 24 * s, 9 * s, 'stroke ' + run.tone, 4.5 * s);
                        f.style.fill = 'var(--bg)';
                        return f;
                    }
                    var feet = [foot(-1), foot(1)], turn = el(body, 'g', {});
                    ['paper', run.tone + '-fill', 'stroke ' + run.tone].forEach(function (cls) {
                        var e = el(turn, 'ellipse', { cx: 0, cy: cy, rx: BODY / 2 * s, ry: laneH / 2, 'stroke-width': 1.25 }, cls);
                        if (cls === 'paper') e.style.fill = 'var(--bg)';
                    });
                    el(turn, 'circle', { cx: 1.5 * s, cy: cy, r: 8 * s }, run.tone);

                    label(svg, tx, cy - 19, run.tokens + ' tokens', 12, 'mono');
                    var far = label(svg, tx, cy + 9, '', 23, 'mono ' + run.tone), clock = label(svg, tx, cy + 27, '', 12, 'mono muted');
                    far.setAttribute('font-weight', 500);

                    return function () {
                        var d = reach(run, t), x = X(d);
                        // the leading foot stays under the chest, so nothing passes the mark
                        function trail(from) { return d < from ? 0 : -14 * (1 - Math.cos(Math.PI * (d - from) / STEP)); }
                        body.setAttribute('transform', 'translate(' + (x - BODY / 2 * s) + ' 0)');
                        feet[0].setAttribute('transform', 'translate(' + trail(0) * s + ' 0)');
                        feet[1].setAttribute('transform', 'translate(' + trail(STEP) * s + ' 0)');
                        turn.setAttribute('transform', 'rotate(' + 7 * Math.sin(Math.PI * d / STEP) + ' 0 ' + cy + ')');
                        bar.setAttribute('width', x - K);
                        mark.setAttribute('transform', 'translate(' + x + ' 0)');
                        fade(mark, d > 0 ? 1 : 0);
                        far.textContent = Math.round(d) + ' cm';
                        clock.textContent = Math.round(Math.min(t, run.ms)) + ' ms';
                    };
                });
                return function () { lanes.forEach(function (paint) { paint(); }); };
            }
        };
    }

    // Plate II. The same two stitches for either policy. Scores are from the table in pi0/.
    // π₀.₅'s 0.0 is its own head reading PaliGemma's states (the R17 swap), not the released
    // model, which scores 2.7; the lane is labelled that way.
    function stitching(stage) {
        var BLOCKS = 18, PERIOD = 4600;
        var POLICIES = [
            {
                name: 'π₀', parts: ['π', { sub: '0' }],
                h9: { value: '0.5%', word: 'damaged' },
                r17: { value: '47.1', word: 'intact', ok: true },
                note: 'Its head still captions, so the damage is upstream.'
            },
            {
                name: 'π₀.₅', parts: ['π', { sub: '0.5' }],
                h9: { value: '39.7%', word: 'intact', ok: true },
                r17: { value: '0.0', word: 'collapsed' },
                note: 'PaliGemma captions from its states, but its own head fails.'
            }
        ];
        var pick = 0, t = 0, buttons = [], note = null;

        function choose(i, quiet) {
            pick = i;
            t = 0;
            buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
            note.textContent = POLICIES[i].note;
            if (quiet) return;
            stage.say(POLICIES[i].name + '. ' + POLICIES[i].note);
            stage.redraw();
        }

        return {
            title: 'Plate I · Model stitching',
            caption: 'Blue blocks run PaliGemma-3B’s weights and orange ones the robot policy’s. H₉ joins the two after block 9, and R₁₇ swaps in only the policy’s head. Scores are for COCO captions.',
            link: { text: 'Interactive write-up', href: 'pi0/' },
            moving: function () { return true; },
            advance: function (dt) { t = (t + Math.min(dt, 50)) % PERIOD; },
            settle: function () { t = 0; },
            row: function (host) {
                var group = html(host, 'div', 'thumb-tabs');
                group.setAttribute('role', 'group');
                group.setAttribute('aria-label', 'Robot policy');
                buttons = POLICIES.map(function (p, i) {
                    var b = html(group, 'button', '', p.parts[0]);
                    b.type = 'button';
                    html(b, 'sub', '', p.parts[1].sub).style.lineHeight = '0';
                    b.addEventListener('click', function () { choose(i); });
                    return b;
                });
                note = html(host, 'p', 'plate-note');
                choose(pick, true);
            },
            describe: function () {
                var p = POLICIES[pick];
                return 'Two ways of joining ' + p.name + ' to PaliGemma-3B. H9 stitch, ' + p.name + ' blocks 0 to 9 read by PaliGemma: ' +
                    p.h9.value + ' CLIP R@1, ' + p.h9.word + '. R17 swap, PaliGemma blocks 0 to 17 read by ' + p.name + '’s own head: ' +
                    p.r17.value + ' CIDEr-D, ' + p.r17.word + '.';
            },
            draw: function (svg, w, h) {
                var p = POLICIES[pick], X0 = 14, SEAM = 16, HEAD = 30;
                var pitch = (w - X0 - 86 - SEAM - HEAD - 3) / BLOCKS, out = w - 74;
                var tall = clamp((h - 96) / 2, 30, 60), lane = tall + 36;
                var top = (h - 2 * lane - 14) / 2 + 18;

                function drawLane(y, cut, owner, score, unit, stitch, titles) {
                    function left(i) { return X0 + i * pitch + (i > cut ? SEAM : 0) + (i === BLOCKS ? 3 : 0); }
                    var lit = [];
                    for (var i = 0; i <= BLOCKS; i++) {
                        var hot = owner(i), cw = i === BLOCKS ? HEAD : pitch - 2;
                        rect(svg, left(i), y, cw, tall, hot ? 'hot-fill' : 'mid');
                        rect(svg, left(i), y, cw, tall, 'stroke thin ' + (hot ? 'hot' : 'accent'));
                        // a head that is handed good states and still fails lights up red
                        var fails = i === BLOCKS && hot && !score.ok;
                        lit.push(fade(rect(svg, left(i), y, cw, tall, fails ? 'warn' : hot ? 'hot' : 'accent'), 0));
                    }
                    label(svg, X0, y - 7, titles[0], 11, owner(0) ? 'hot' : 'accent');
                    label(svg, left(cut + 1), y - 7, titles[1], 11, owner(BLOCKS) ? 'hot' : 'accent');

                    // cross-stitches over the gap, and what the stitch is
                    var sx = X0 + (cut + 1) * pitch - 1 + SEAM / 2 + (cut === BLOCKS - 1 ? 1.5 : 0);
                    [0.22, 0.5, 0.78].forEach(function (k) {
                        path(svg, 'M' + (sx - 3) + ' ' + (y + tall * k - 3) + 'l6 6m0 -6l-6 6', 'stroke');
                    });
                    label(svg, sx, y + tall + 14, stitch, 10.5, 'muted', 'middle');

                    var tone = !score.ok ? 'warn' : owner(BLOCKS) ? 'hot' : 'accent', mid = y + tall / 2;
                    label(svg, out, mid - 3, score.value, 19, 'mono ' + tone).setAttribute('font-weight', 500);
                    label(svg, out, mid + 11, unit, 10.5, 'muted');
                    label(svg, out, mid + 24, score.word, 11, tone);

                    return function (at) {
                        lit.forEach(function (n, i) {
                            var behind = at - i, k = behind < 0 ? 1 + 1.5 * behind : i === BLOCKS ? 1 - (behind - 3) / 2 : 1 - behind / 3;
                            // damaged states carry little past the seam
                            var weak = !score.ok && !owner(BLOCKS) && i > cut;
                            fade(n, clamp(k, 0, 1) * (weak ? 0.2 : 0.85));
                        });
                    };
                }

                var h9 = drawLane(top, 9, function (i) { return i <= 9; }, p.h9, 'CLIP R@1',
                    ['H', { sub: '9' }, ' stitch'], [p.parts.concat(' blocks 0–9'), 'PaliGemma-3B 10–17, head']);
                var r17 = drawLane(top + lane + 14, 17, function (i) { return i === BLOCKS; }, p.r17, 'CIDEr-D',
                    ['R', { sub: '17' }, ' swap'], ['PaliGemma-3B blocks 0–17', p.parts.concat(' own head')]);
                return function () {
                    var at = t ? -1 + 24 * ramp(t, 200, 3900) : -1;
                    h9(at);
                    r17(at);
                };
            }
        };
    }

    // Plate III. The thesis design as a loop. It carries no measurements on purpose: the thesis is
    // in progress and unpublished, so only what the page already says in words is drawn.
    function decode() {
        var PERIOD = 5400, SLOTS = 4, SWAP = 3; // the VRAM slot that is refilled each round
        var STEPS = [
            [0, 'A token comes in over Wi-Fi.'],
            [800, 'Hot layers run while the next cold one is fetched.'],
            [3200, 'The fetched layer runs from VRAM.'],
            [4000, 'The next token goes back over Wi-Fi.']
        ];
        var t = 0, note = null;

        function step() {
            var text = reduced() ? 'Layers move up inside the server. Only tokens cross the Wi-Fi.' :
                STEPS.filter(function (s) { return t >= s[0]; }).pop()[1];
            if (note.textContent !== text) note.textContent = text;
        }

        return {
            title: 'Plate II · Decode loop',
            caption: 'The wireless GPU decode loop I’m designing for my thesis, which is still in progress. Nothing here is measured, and the timing is only set so you can follow it.',
            link: { text: 'About the thesis', href: '#research' },
            moving: function () { return true; },
            advance: function (dt) { t = (t + Math.min(dt, 50)) % PERIOD; },
            settle: function () { t = 0; },
            row: function (host) { note = html(host, 'p', 'plate-note'); step(); },
            describe: function () {
                return 'A client exchanges only tokens with a GPU server over Wi-Fi. In the server, layers are prefetched from NVMe to DRAM and from DRAM to VRAM, where the hot layers run.';
            },
            draw: function (svg, w, h) {
                var mid = Math.round(h / 2);

                // client
                rect(svg, 14, mid - 36, 40, 72, 'stroke', 5);
                path(svg, 'M30 ' + (mid - 30) + 'h8', 'stroke thin');
                [0, 1, 2, 3].forEach(function (i) { rect(svg, 20 + (i % 2) * 8, mid - 20 + i * 11, 20, 6, i % 2 ? 'soft' : 'mid', 2); });
                label(svg, 34, mid + 51, 'client', 11, 'muted', 'middle');

                // Wi-Fi: token-sized messages only
                var slotX = function (i) { return 66 + i * 13; };
                [5, 10, 15].forEach(function (r) {
                    var k = r * Math.SQRT1_2;
                    path(svg, 'M' + (88.5 - k) + ' ' + (mid - 14 - k) + 'A' + r + ' ' + r + ' 0 0 1 ' + (88.5 + k) + ' ' + (mid - 14 - k), 'stroke accent');
                });
                el(svg, 'circle', { cx: 88.5, cy: mid - 13.5, r: 1.5 }, 'accent');
                var packets = [];
                for (var i = 0; i < SLOTS; i++) {
                    rect(svg, slotX(i), mid - 3, 6, 6, 'mid');
                    rect(svg, slotX(i), mid - 3, 6, 6, 'stroke accent thin');
                    packets.push(rect(svg, slotX(i), mid - 3, 6, 6, 'accent'));
                }
                label(svg, 88.5, mid + 18, 'tokens', 11, 'accent', 'middle');
                label(svg, 88.5, mid + 31, 'only', 11, 'accent', 'middle');

                // server: three tiers, with cold layers prefetched upwards
                var sx = 122, sw = w - 14 - sx, GAP = 16;
                var tierH = (h - 16 - 24 - 8 - 2 * GAP) / 3, tierW = sw - 16, pitch = (tierW - 12) / 6;
                var tierY = function (k) { return 32 + k * (tierH + GAP); };
                var cellX = function (k) { return sx + 16 + k * pitch; }, cellW = pitch - 5;
                var cellY = function (k) { return tierY(k) + 20; }, cellH = Math.max(6, tierH - 27);
                rect(svg, sx, 8, sw, h - 16, 'stroke', 2);
                label(svg, sx + sw / 2, 24, 'GPU server', 11.5, '', 'middle').setAttribute('font-weight', 600);
                var resident = null;
                [
                    ['VRAM · hot', 'layers, live KV', 'hot-fill', 'hot', 4],
                    ['DRAM · cold', 'next layers', 'soft', 'accent', 6],
                    ['NVMe', 'the rest', '', 'muted', 6]
                ].forEach(function (tier, k) {
                    var line = tier[3] === 'muted' ? 'stroke thin' : 'stroke thin ' + tier[3], quiet = tier[2] ? 1 : 0.45;
                    if (tier[2]) rect(svg, sx + 8, tierY(k), tierW, tierH, tier[2]);
                    fade(rect(svg, sx + 8, tierY(k), tierW, tierH, line), quiet);
                    label(svg, sx + 16, tierY(k) + 14, tier[0], 11, 'mono ' + tier[3]);
                    label(svg, sx + tierW, tierY(k) + 14, tier[1], 10.5, 'muted', 'end');
                    for (var c = 0; c < tier[4]; c++) {
                        if (tier[2]) {
                            var tint = rect(svg, cellX(c), cellY(k), cellW, cellH, k === 0 ? 'hot-fill' : 'mid');
                            if (k === 0 && c === SWAP) resident = tint;
                        }
                        fade(rect(svg, cellX(c), cellY(k), cellW, cellH, line), quiet);
                    }
                });
                [['hot', 0], ['accent', 1]].forEach(function (a) {
                    var x = cellX(SWAP) + cellW / 2, y = tierY(a[1] + 1) - 3;
                    path(svg, 'M' + x + ' ' + y + 'v' + (6 - GAP) + 'm-3.5 4l3.5 -4l3.5 4', 'stroke ' + a[0]);
                });

                // Solid = running or moving. The swapped layer lands in VRAM before its turn comes.
                var running = [0, 1, 2, 3].map(function (c) { return rect(svg, cellX(c), cellY(0), cellW, cellH, 'hot'); });
                var staged = rect(svg, cellX(SWAP), 0, cellW, cellH, 'accent');
                var fetched = rect(svg, cellX(SWAP), 0, cellW, cellH, 'accent');
                var warmed = rect(svg, cellX(SWAP), 0, cellW, cellH, 'hot'); // the same layer, turning hot

                // a sharp front and a short tail, dark at k = 0 and 1
                function packet(slot, k) {
                    var behind = -0.5 + k * (SLOTS + 1.1) - slot;
                    return Math.max(0, behind < 0 ? 1 + 2 * behind : 1 - behind / 1.6);
                }
                function climb(from, k) { return cellY(from) - (tierH + GAP) * smooth(k); }

                return function () {
                    var sent = ramp(t, 0, 800), back = ramp(t, 4000, 4800);
                    packets.forEach(function (n, i) { fade(n, Math.max(packet(i, sent), packet(SLOTS - 1 - i, back))); });
                    running.forEach(function (n, i) { fade(n, pulse(t, 800 + i * 800, 1680 + i * 800, 120, 160)); });

                    fade(resident, 1 - pulse(t, 850, 2550, 150, 200));
                    var rise = ramp(t, 1150, 2250), heat = ramp(smooth(rise), 0.55, 0.9), shown = pulse(t, 1000, 2550, 150, 200);
                    fetched.setAttribute('y', climb(1, rise));
                    warmed.setAttribute('y', climb(1, rise));
                    fade(fetched, heat < 1 ? shown : 0);
                    fade(warmed, shown * heat);
                    staged.setAttribute('y', climb(2, ramp(t, 1900, 3000)));
                    fade(staged, pulse(t, 1750, 3250, 150, 200));
                    step();
                };
            }
        };
    }

    // ——— the stage: one plate at a time, one clock ———
    function plates(host) {
        var MAKERS = [stitching, decode, kerb];
        var title = byId('plate-title'), caption = byId('plate-caption'), next = byId('plate-next'), pause = byId('plate-pause');
        var index = 0, plate = null, paint = null, svg = null;
        var paused = false, onScreen = true, frame = 0, last = null, size = '';

        empty(host);
        var view = html(host, 'div', 'plate-view');
        var canvas = html(view, 'div', 'plate-canvas'), row = html(view, 'div', 'plate-row');
        var status = html(host, 'p', 'sr-only');
        status.setAttribute('role', 'status');

        // Drawn at one unit per pixel where that is readable: a stage under 360 px shrinks the
        // drawing a little, one over 520 px enlarges it.
        function redraw() {
            var cw = canvas.clientWidth, ch = canvas.clientHeight;
            size = cw + 'x' + ch;
            if (!cw || !ch) return;
            var w = clamp(cw, 360, 520), h = ch * w / cw;
            empty(canvas);
            svg = el(canvas, 'svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img' }, 'diagram');
            paint = plate.draw(svg, w, h);
            render();
        }
        function render() {
            if (!paint) return;
            paint();
            var text = plate.describe();
            if (svg.getAttribute('aria-label') !== text) svg.setAttribute('aria-label', text);
        }

        function tick(now) {
            frame = 0;
            plate.advance(last === null ? 0 : Math.max(0, now - last));
            last = now;
            render();
            wake();
        }
        // run the clock only while something moves, on screen, unpaused and with motion allowed
        function wake() {
            var live = plate.moving() && !reduced();
            if (live && !paused && onScreen) {
                if (!frame) frame = requestAnimationFrame(tick);
            } else {
                cancelAnimationFrame(frame);
                frame = 0;
                last = null;
            }
            if (pause) {
                // aria-disabled rather than disabled, so it never drops the keyboard focus
                pause.setAttribute('aria-disabled', String(!live));
                pause.textContent = live && paused ? 'resume' : 'pause';
            }
        }

        var stage = {
            say: function (text) { status.textContent = text; },
            redraw: redraw,
            wake: function () { render(); wake(); },
            play: function () {
                paused = false;
                last = performance.now(); // time counts from the press, not from the next frame
                render();
                wake();
            }
        };

        function show(i) {
            index = i;
            last = null;
            plate = MAKERS[i](stage);
            host.setAttribute('data-plate', i + 1);
            if (title) title.textContent = plate.title;
            if (caption) {
                caption.textContent = plate.caption + ' ';
                html(caption, 'a', '', plate.link.text).setAttribute('href', plate.link.href);
            }
            empty(row);
            plate.row(row);
            redraw();
            wake();
        }

        if (next) next.addEventListener('click', function () {
            show((index + 1) % MAKERS.length);
            stage.say(plate.title);
            if (!reduced() && svg && svg.animate) svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
        });
        if (pause) pause.addEventListener('click', function () {
            if (pause.getAttribute('aria-disabled') === 'true') return;
            paused = !paused;
            wake();
        });
        if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', function () {
            if (reduced()) plate.settle();
            render();
            wake();
        });
        if (window.IntersectionObserver) new IntersectionObserver(function (entries) {
            onScreen = entries[entries.length - 1].isIntersecting;
            wake();
        }).observe(host);

        show(0);
        function refit() { if (canvas.clientWidth + 'x' + canvas.clientHeight !== size) redraw(); }
        if (window.ResizeObserver) new ResizeObserver(refit).observe(canvas);
        else window.addEventListener('resize', refit);
    }

    // ——— a page that pages ———
    // One redacted bar per section of the page, styled by .lru-item. The section being read is
    // resident in VRAM (data-tier="hot"). Reading another one evicts it to DRAM
    // (data-tier="cold"). A section that has not been read yet has no tier.
    function pageMap(host) {
        var sections = Array.prototype.slice.call(document.querySelectorAll('main > section'));
        if (!sections.length) return;
        var MAP_HEIGHT = 260; // px, shared out by section height; site.css sets the shortest bar
        var active = -1, held = false, atEnd = false;
        var crossing = sections.map(function () { return false; });

        function nameOf(section) {
            var heading = byId(section.getAttribute('aria-labelledby') || '');
            return heading ? heading.textContent.trim() : section.getAttribute('aria-label') || 'Intro';
        }
        // every bar links to its section, so a section without an id is given one
        function idOf(section, name) {
            if (section.id) return section.id;
            var id = (section.getAttribute('aria-labelledby') || '').replace(/-title$/, '') || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            while (byId(id)) id += '-section';
            section.id = id;
            if (location.hash === '#' + id) section.scrollIntoView();
            return id;
        }

        var pages = sections.map(function (section, i) {
            var name = nameOf(section), link = html(host, 'a', 'lru-item', name);
            link.href = '#' + idOf(section, name);
            link.addEventListener('click', function (e) {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
                held = true; // sections flown past on the way were not read
                touch(i);
            });
            return link;
        });

        function touch(i) {
            if (i < 0 || i === active) return;
            if (active >= 0) {
                pages[active].setAttribute('data-tier', 'cold');
                pages[active].removeAttribute('aria-current');
            }
            active = i;
            pages[i].setAttribute('data-tier', 'hot');
            pages[i].setAttribute('aria-current', 'location');
        }
        function measure() {
            var heights = sections.map(function (s) { return s.offsetHeight; });
            var total = heights.reduce(function (a, b) { return a + b; }, 0) || 1;
            pages.forEach(function (link, i) { link.style.height = Math.round(MAP_HEIGHT * heights[i] / total) + 'px'; });
        }
        function settle() {
            if (held) return;
            touch(atEnd ? sections.length - 1 : crossing.lastIndexOf(true));
        }

        measure();
        window.addEventListener('load', measure); // the web fonts change the heights a little
        window.addEventListener('resize', measure);
        touch(0);
        if (!window.IntersectionObserver) return;

        // the section being read is the one that crosses a line about a third of the way down
        var reading = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) { crossing[sections.indexOf(e.target)] = e.isIntersecting; });
            settle();
        }, { rootMargin: '-35% 0px -64% 0px' });
        sections.forEach(function (s) { reading.observe(s); });

        // the last section may be too short to reach that line, so the end of the page counts too
        var footer = document.querySelector('.footer');
        if (footer) new IntersectionObserver(function (entries) {
            atEnd = entries[entries.length - 1].intersectionRatio > 0.98;
            settle();
        }, { threshold: [0, 0.99] }).observe(footer);

        // a click holds until the reader scrolls again
        ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (type) {
            window.addEventListener(type, function () { held = false; }, { passive: true, capture: true });
        });
    }

    function init() {
        var stage = byId('plate-stage'), map = byId('lru-map');
        if (stage) { addStyles(); plates(stage); }
        if (map) pageMap(map);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
