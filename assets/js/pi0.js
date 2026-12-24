// π₀ paper page: the model-stitching explorer, the wall of “Sub”, the phrase that takes the
// figure captions away, and the BibTeX button.
//
// The scores in the drawing and the bars are read from the results table (#results). A row
// carries data-model (pg, pi0, pi05), data-cut (none, h9, r17) and data-option (the prompt or
// the map). Options without a row are disabled. VERDICTS, OUTPUTS, PROBE and WALL below quote a
// few numbers directly, so if a result changes in the table, change it there too.
//
// Colours come from CSS classes, so the drawing follows the light/dark theme:
// is-cold = PaliGemma-pt's weights, is-hot = the policy's weights.
(function () {
    var NS = 'http://www.w3.org/2000/svg';
    var BLOCKS = 18;      // language-model blocks, numbered 0 to 17
    var CUT_BLOCK = 9;    // H9 cuts after this block

    var MODELS = {
        pg: { name: 'PaliGemma-pt', parts: ['PaliGemma-pt'] },
        pi0: { name: 'π₀', parts: ['π', { sub: '0' }] },
        pi05: { name: 'π₀.₅', parts: ['π', { sub: '0.5' }] }
    };
    var OPTIONS = { scalar: 'one scalar', procrustes: 'Procrustes', affine: 'affine map' };

    // full width of each score bar
    var SCALE = { cider: 125, recall: 100 };

    // what each result means, keyed model/cut/option
    var VERDICTS = {
        'pg/none/default': "The parent captions images. Its two scores are the blue ticks that every other setup is measured against.",
        'pi0/none/default': "As released, π₀ does not caption: 0.0 CIDEr-D, and CLIP almost never pairs its output with the right image.",
        'pi0/r17/': "Given PaliGemma-pt's states, π₀'s readout captions again and keeps 84% of the parent's CIDEr-D. The readout is intact, so the damage is upstream of it.",
        'pi0/h9/scalar': "PaliGemma-pt cannot caption from π₀'s block-9 state after a rescaling. A linear object probe on that block's image tokens also scores 36.8 mAP lower than on PaliGemma's.",
        'pi0/h9/procrustes': "Allowing a rotation helps only a little: 9.5 against the parent's 55.8. By block 9, π₀'s image tokens have already lost object content that a linear probe can read from PaliGemma's.",
        'pi05/none/default': "As released, π₀.₅ captions poorly, yet CLIP still pairs 34.5% of its outputs correctly. Some of the image is getting through.",
        'pi05/r17/': "Given PaliGemma-pt's states, π₀.₅'s readout collapses and answers “Sub” for 1,496 of 1,500 images. This is the opposite of π₀, whose readout survives the same test.",
        'pi05/h9/scalar': "One number is enough to connect them. PaliGemma-pt captions from π₀.₅'s block-9 state, so what the image contains is still there and still readable.",
        'pi05/none/question': "Asked “What is in this image?”, π₀.₅ captions with its own readout. The prompt differs from the other setups, so this is not a like-for-like win over the parent."
    };

    // what the network actually writes, where the paper says so
    var OUTPUTS = { 'pi05/r17/': { text: '“Sub”', note: '1,496 of 1,500' } };

    // the linear object probe at block 9, shown next to the H9 stitch it explains
    var PROBE = { pi0: '−36.8 mAP' };

    // Figure 2: one cell per image. Four images did not get “Sub”; which four is not given on
    // this page, so the gaps are only spread out, and the caption says so.
    var WALL = { images: 1500, word: 'Sub', gaps: [217, 611, 988, 1342] };

    function byId(id) { return document.getElementById(id); }
    function each(list, fn) { Array.prototype.forEach.call(list, fn); }

    // ——— results, read from the table ———
    function readRuns() {
        var runs = [];
        each(document.querySelectorAll('#results tr[data-model]'), function (tr) {
            function numbers(col) {
                var cell = tr.querySelector('[data-col="' + col + '"]');
                return ((cell && cell.textContent.match(/\d+(?:\.\d+)?/g)) || []);
            }
            var model = tr.getAttribute('data-model'), cut = tr.getAttribute('data-cut'), option = tr.getAttribute('data-option');
            runs.push({
                key: model + '/' + cut + '/' + option,
                model: model, cut: cut, option: option, row: tr,
                cider: numbers('cider'),    // a second number is the unmasked score
                recall: numbers('recall')
            });
        });
        return runs;
    }

    // the model whose readout writes the caption
    function readerOf(run) {
        if (run.cut === 'none') return run.model;
        return run.cut === 'h9' ? 'pg' : run.model;
    }
    function tone(model) { return model === 'pg' ? 'is-cold' : 'is-hot'; }

    // which model supplies block i; the readout counts as block 18
    function ownerOf(run, i) {
        if (run.cut === 'none') return run.model;
        if (run.cut === 'h9') return i <= CUT_BLOCK ? run.model : 'pg';
        return i < BLOCKS ? 'pg' : run.model;
    }

    function setupName(run) {
        if (run.cut === 'h9') return 'H₉ stitch, ' + (OPTIONS[run.option] || run.option);
        if (run.cut === 'r17') return 'R₁₇ readout swap';
        return run.option === 'question' ? 'asked “What is in this image?”' : 'as released';
    }

    // ——— drawing ———
    function el(parent, tag, attrs, cls) {
        var n = document.createElementNS(NS, tag);
        for (var k in attrs) n.setAttribute(k, attrs[k]);
        if (cls) n.setAttribute('class', cls);
        parent.appendChild(n);
        return n;
    }

    // text whose parts are strings or subscripts, { sub: '0' }
    function label(parent, x, y, parts, size, anchor, cls) {
        var t = el(parent, 'text', { x: x, y: y, 'font-size': size, 'text-anchor': anchor || 'start' }, cls);
        var drop = 0;
        [].concat(parts).forEach(function (p) {
            var isSub = typeof p !== 'string', want = isSub ? size * 0.2 : 0;
            var s = el(t, 'tspan', isSub ? { 'font-size': size * 0.74 } : {});
            if (want !== drop) s.setAttribute('dy', want - drop);
            drop = want;
            s.textContent = isSub ? p.sub : p;
        });
        return t;
    }

    function shift(node, dx) { node.style.transform = 'translateX(' + dx + 'px)'; }

    // Two layouts, so that text stays readable on a phone without sideways scrolling.
    var WIDE = {
        width: 660, patch: 8, patches: 4, inArrow: [40, 51],
        x0: 56, pitch: 23, block: 20, readoutGap: 8, readout: 62, open: 26,
        outArrow: [568, 580], bubble: [584, 75], size: 11.5, small: 10, score: 17, allNumbers: true
    };
    var NARROW = {
        width: 340, patch: 6.5, patches: 3, inArrow: [25, 32],
        x0: 35, pitch: 11, block: 9, readoutGap: 5, readout: 34, open: 16,
        outArrow: [289, 296], bubble: [299, 40], size: 10.5, small: 9.5, score: 11.5, allNumbers: false
    };
    var HEIGHT = 150, TOP = 30, TALL = 62, BOTTOM = TOP + TALL, MIDDLE = TOP + TALL / 2;

    function drawing(host, L, pickCut) {
        while (host.firstChild) host.removeChild(host.firstChild);
        var svg = el(host, 'svg', { viewBox: '0 0 ' + L.width + ' ' + HEIGHT, role: 'img' }, 'diagram');

        function left(i) { return L.x0 + i * L.pitch; }
        var lastEdge = left(BLOCKS - 1) + L.block;
        var readoutX = lastEdge + L.readoutGap, readoutEnd = readoutX + L.readout;
        var seamX = {
            h9: left(CUT_BLOCK) + L.block + (L.pitch - L.block) / 2,
            r17: lastEdge + L.readoutGap / 2
        };

        function arrow(x1, x2) {
            el(svg, 'path', { d: 'M' + x1 + ' ' + MIDDLE + 'H' + x2 + 'm-4 -3.5l4 3.5l-4 3.5', 'stroke-width': 1.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, 'stroke');
        }

        // the image, as patches
        var step = L.patch + 1, side = L.patches * step - 1;
        for (var r = 0; r < L.patches; r++) {
            for (var c = 0; c < L.patches; c++) {
                el(svg, 'rect', { x: c * step, y: MIDDLE - side / 2 + r * step, width: L.patch, height: L.patch, fill: 'currentColor', opacity: [0.16, 0.3, 0.44][(r * 2 + c) % 3] });
            }
        }
        label(svg, 0, BOTTOM + 14, 'image', L.small, 'start', 'muted');
        arrow(L.inArrow[0], L.inArrow[1]);

        // 18 blocks and the readout
        var parts = [];
        for (var i = 0; i <= BLOCKS; i++) {
            var isReadout = i === BLOCKS, x = isReadout ? readoutX : left(i), w = isReadout ? L.readout : L.block;
            var g = el(svg, 'g', {}, 'part');
            g.style.setProperty('--i', i);
            el(g, 'rect', { x: x, y: TOP, width: w, height: TALL, rx: 1 });
            if (isReadout) label(g, x + w / 2, BOTTOM + 14, 'readout', L.small, 'middle', 'muted');
            else if (L.allNumbers || i === 0 || i === CUT_BLOCK || i === BLOCKS - 1) label(g, x + w / 2, BOTTOM + 14, String(i), L.small, 'middle', 'mono muted');
            parts.push(g);
        }

        // Out to the caption. Without a stitch the readout sits further left and a longer line reaches it.
        var leadLine = el(svg, 'line', { x1: readoutEnd + 5, y1: MIDDLE, x2: L.outArrow[0], y2: MIDDLE, 'stroke-width': 1.25 }, 'stroke lead-line');
        arrow(L.outArrow[0], L.outArrow[1]);
        var bx = L.bubble[0], bw = L.bubble[1], bt = MIDDLE - 21, bb = MIDDLE + 21;
        var bubble = el(svg, 'path', {
            d: 'M' + bx + ' ' + bt + 'h' + bw + 'V' + bb + 'H' + (bx + 14) + 'l-7 7v-7H' + bx + 'Z', 'stroke-linejoin': 'round'
        }, 'bubble');
        label(svg, bx + bw / 2, BOTTOM + 14, 'caption', L.small, 'middle', 'muted');

        // the dashed seam, and the two places where a cut was scored
        var seam = el(svg, 'g', {}, 'seam');
        el(seam, 'line', { x1: 0, y1: TOP - 7, x2: 0, y2: BOTTOM + 26 });
        var markers = {};
        [['h9', ['H', { sub: '9' }]], ['r17', ['R', { sub: '17' }]]].forEach(function (m) {
            var g = el(svg, 'g', {}, 'part marker'), at = seamX[m[0]];
            el(g, 'line', { x1: at, y1: BOTTOM + 5, x2: at, y2: BOTTOM + 26, 'stroke-width': 1 });
            label(g, at, BOTTOM + 38, m[1], L.size, 'middle');
            el(g, 'rect', { x: at - 14, y: TOP - 6, width: 28, height: HEIGHT - TOP + 6 }, 'hit');
            g.addEventListener('click', function () { pickCut(m[0]); });
            markers[m[0]] = g;
        });

        var notes = null; // everything that is rewritten on each change

        return function update(run, canCut) {
            var open = run.cut === 'none' ? 0 : L.open;
            parts.forEach(function (g, i) {
                g.setAttribute('class', 'part ' + tone(ownerOf(run, i)));
                var moves = run.cut === 'h9' ? i > CUT_BLOCK : i === BLOCKS;
                shift(g, moves ? open : 0);
            });
            leadLine.style.opacity = open ? 0 : 1;
            bubble.style.stroke = readerOf(run) === 'pg' ? 'var(--accent)' : 'var(--hot)';

            seam.style.opacity = open ? 1 : 0;
            shift(seam, (seamX[run.cut] || seamX.r17) + open / 2); // hidden, it waits at the readout
            shift(markers.h9, run.cut === 'h9' ? open / 2 : 0);
            shift(markers.r17, run.cut === 'h9' ? open : open / 2);
            ['h9', 'r17'].forEach(function (cut) {
                markers[cut].setAttribute('class', 'part marker' + (run.cut === cut ? ' is-active' : canCut(cut) ? ' is-open' : ''));
            });

            if (notes) svg.removeChild(notes);
            notes = el(svg, 'g', { 'pointer-events': 'none' });

            // who supplies which stretch of the network
            function owner(model, from, to, what, centred) {
                var cls = model === 'pg' ? 'accent' : 'hot';
                el(notes, 'path', { d: 'M' + from + ' ' + (TOP - 6) + 'v-4H' + to + 'v4', 'stroke-width': 1 }, 'stroke ' + cls);
                label(notes, centred ? (from + to) / 2 : from, TOP - 16, MODELS[model].parts.concat(L.allNumbers ? ' ' + what : []), L.size, centred ? 'middle' : 'start', cls);
            }
            if (run.cut === 'h9') {
                owner(run.model, left(0), left(CUT_BLOCK) + L.block, 'blocks 0–9');
                owner('pg', left(CUT_BLOCK + 1) + open, readoutEnd + open, 'blocks 10–17 and readout');
            } else if (run.cut === 'r17') {
                owner('pg', left(0), lastEdge, 'blocks 0–17');
                owner(run.model, readoutX + open, readoutEnd + open, 'readout', true);
            } else {
                owner(run.model, left(0), readoutEnd, 'blocks 0–17 and readout');
            }

            // under the seam: what connects the two models
            if (open) {
                label(notes, seamX[run.cut] + open / 2, BOTTOM + 53, run.cut === 'h9' ? OPTIONS[run.option] || run.option : 'readout swap', L.small, 'middle', 'muted');
            }

            // the probe that explains why this stitch fails
            if (run.cut === 'h9' && PROBE[run.model]) {
                var px = left(CUT_BLOCK) + L.block / 2;
                el(notes, 'path', { d: 'M' + px + ' ' + (BOTTOM + 19) + 'V' + (BOTTOM + 34) + 'h-7', 'stroke-width': 1 }, 'stroke warn');
                label(notes, px - 11, BOTTOM + 37.5, 'object probe ' + PROBE[run.model], L.small, 'end', 'warn');
            }

            // what comes out
            var out = OUTPUTS[run.key], mid = bx + bw / 2;
            label(notes, mid, MIDDLE + 1, out ? out.text : run.cider[0], L.score, 'middle', 'mono').setAttribute('font-weight', 500);
            label(notes, mid, MIDDLE + 14, out && L.allNumbers ? out.note : out ? '' : 'CIDEr-D', L.small, 'middle', 'muted');

            svg.setAttribute('aria-label', describe(run));
        };
    }

    function describe(run) {
        var name = MODELS[run.model].name, how;
        if (run.cut === 'h9') how = name + ' supplies blocks 0 to 9. After the H₉ stitch (' + (OPTIONS[run.option] || run.option) + '), PaliGemma-pt supplies blocks 10 to 17 and the readout.';
        else if (run.cut === 'r17') how = 'PaliGemma-pt supplies blocks 0 to 17. After the R₁₇ swap, ' + name + ' supplies the readout.';
        else how = name + ' supplies all 18 blocks and the readout. There is no stitch.';
        return 'Network diagram. ' + how;
    }

    // ——— radio groups: click, or arrow keys / Home / End ———
    function radios(group, pick) {
        var buttons = Array.prototype.slice.call(group.querySelectorAll('button'));
        buttons.forEach(function (b) { b.addEventListener('click', function () { pick(b.value); }); });
        group.addEventListener('keydown', function (e) {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            var on = buttons.filter(function (b) { return !b.disabled; }), i = on.indexOf(document.activeElement), next;
            if (i < 0) return;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % on.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + on.length) % on.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = on.length - 1;
            else return;
            e.preventDefault();
            on[next].focus();
            pick(on[next].value);
        });
        return function (value, enabled) {
            buttons.forEach(function (b) {
                var checked = b.value === value;
                b.disabled = !enabled(b.value);
                b.setAttribute('aria-checked', String(checked));
                b.tabIndex = checked ? 0 : -1;
            });
        };
    }

    // ——— explorer ———
    function explorer(root) {
        var runs = readRuns();
        var parent = runs.filter(function (r) { return r.model === 'pg'; })[0];
        var stage = byId('stitch-stage');
        if (!parent || !stage) return;

        // What the visitor asked for. It is kept even while the chosen model has no such
        // result, so a detour through PaliGemma-pt comes back to the same stitch.
        // The page opens on the failure and leaves the visitor to find its cause.
        var want = { model: 'pi0', cut: 'none', none: 'default', h9: 'scalar', r17: '' };

        function matching(model, cut, option) {
            return runs.filter(function (r) {
                return r.model === model && r.cut === cut && (option === undefined || r.option === option);
            });
        }
        function current() {
            var cut = matching(want.model, want.cut).length ? want.cut : 'none';
            return matching(want.model, cut, want[cut])[0] || matching(want.model, cut)[0];
        }
        function set(name) {
            return function (value) {
                if (want[name] === value) return;
                want[name] = value;
                render();
            };
        }
        function canCut(cut) { return matching(want.model, cut).length > 0; }

        var groups = {};
        each(root.querySelectorAll('[data-group]'), function (node) {
            var name = node.getAttribute('data-group');
            groups[name] = radios(node, set(name));
        });

        var update = null;
        var narrow = window.matchMedia('(max-width: 700px)'); // the same breakpoint as the stage's aspect ratio
        function redraw() {
            update = drawing(stage, narrow.matches ? NARROW : WIDE, function (cut) { if (canCut(cut)) set('cut')(cut); });
            update(current(), canCut);
        }

        function renderScore(name, run) {
            var box = root.querySelector('[data-score="' + name + '"]'), unit = name === 'recall' ? '%' : '';
            var value = run[name][0], also = run[name][1];
            function at(v) { return Math.min(100, v / SCALE[name] * 100) + '%'; }

            var dd = box.querySelector('[data-value]'), small = document.createElement('small');
            dd.textContent = value === undefined ? '— ' : value + unit + ' ';
            small.textContent = value === undefined ? 'no value given here' : also ? 'masked, ' + also + ' unmasked' : '';
            dd.appendChild(small);

            var fill = box.querySelector('.fill'), ring = box.querySelector('.also');
            fill.className = 'fill ' + tone(readerOf(run));
            fill.style.width = value === undefined ? '0' : at(value);
            ring.hidden = !also;
            if (also) ring.style.left = at(also);
            box.querySelector('.parent').style.left = at(parent[name][0]);
            var key = box.querySelector('.track-key span');
            key.style.left = at(parent[name][0]);
            key.textContent = 'parent ' + parent[name][0] + unit;
        }

        function render() {
            var run = current();
            groups.model(run.model, function () { return true; });
            groups.cut(run.cut, canCut);
            ['none', 'h9'].forEach(function (cut) {
                groups[cut](run.cut === cut ? run.option : want[cut], function (option) { return matching(run.model, cut, option).length > 0; });
            });
            each(root.querySelectorAll('[data-for]'), function (row) { row.hidden = row.getAttribute('data-for') !== run.cut; });
            byId('swap-text').textContent = "PaliGemma-pt's block-17 state goes into " + MODELS[run.model].name + "'s readout.";

            if (update) update(run, canCut);
            renderScore('cider', run);
            renderScore('recall', run);

            var name = MODELS[run.model].name;
            byId('stitch-scores').textContent = name + ', ' + setupName(run) + '. CIDEr-D ' + run.cider[0] +
                (run.cider[1] ? ' masked, ' + run.cider[1] + ' unmasked' : '') +
                (run.recall.length ? ', CLIP R@1 ' + run.recall[0] + '%. ' : '. ');
            byId('stitch-verdict').textContent = VERDICTS[run.key] || name + ', ' + setupName(run) + ': ' + run.cider[0] + ' CIDEr-D, against ' + parent.cider[0] + ' for the parent.';
            // the question stands for as long as a policy is failing and uncut
            byId('stitch-ask').hidden = !(run.cut === 'none' && run.option === 'default' && run.model !== 'pg');

            runs.forEach(function (r) { r.row.classList.toggle('is-selected', r === run); });
        }

        runs.forEach(function (r) {
            r.row.addEventListener('click', function () {
                if (String(window.getSelection())) return; // the reader is copying text, not choosing a row
                want.model = r.model;
                want.cut = r.cut;
                want[r.cut] = r.option;
                render();
            });
        });

        redraw();
        render();
        narrow.addEventListener('change', redraw);
    }

    // ——— the wall of “Sub” ———
    function wall(host) {
        var cells = document.createDocumentFragment();
        for (var i = 0; i < WALL.images; i++) {
            var cell = document.createElement('i');
            if (WALL.gaps.indexOf(i) < 0) cell.textContent = WALL.word;
            else cell.className = 'is-gap';
            cells.appendChild(cell);
        }
        host.appendChild(cells);
    }

    // ——— let the page forget to speak ———
    // The phrase in the introduction takes every figure caption away; the phrase, or any of the
    // notes left in their place, brings them all back.
    function hush(button, status) {
        var captions = Array.prototype.slice.call(document.querySelectorAll('figcaption'));
        var kept = null; // the captions' own contents while they are away

        function silence() {
            var heights = captions.map(function (c) { return c.offsetHeight; });
            kept = captions.map(function (caption, i) {
                var words = document.createDocumentFragment(), note = document.createElement('button');
                while (caption.firstChild) words.appendChild(caption.firstChild);
                note.type = 'button';
                note.className = 'hushed';
                note.textContent = '[caption omitted — click again to restore]';
                note.addEventListener('click', function () {
                    speak();
                    caption.tabIndex = -1; // the note is gone, so keyboard focus moves to its caption
                    caption.focus({ preventScroll: true });
                });
                caption.style.minHeight = heights[i] + 'px'; // the page below stays where it is
                caption.appendChild(note);
                return words;
            });
            tell(true, 'Figure captions omitted');
        }
        function speak() {
            captions.forEach(function (caption, i) {
                caption.textContent = '';
                caption.appendChild(kept[i]);
                caption.style.minHeight = '';
            });
            kept = null;
            tell(false, 'Figure captions restored');
        }
        function tell(silent, text) {
            button.setAttribute('aria-pressed', String(silent));
            status.textContent = text;
        }

        button.addEventListener('click', function () { if (kept) speak(); else silence(); });
        button.disabled = false; // without this script it stays plain text
    }

    // ——— BibTeX ———
    function copyButton(button, source, status) {
        var idle = button.textContent, timer = 0;

        function say(text, done) {
            button.textContent = done ? 'Copied' : idle;
            button.classList.toggle('is-copied', done);
            status.textContent = text;
            clearTimeout(timer);
            timer = setTimeout(function () {
                button.textContent = idle;
                button.classList.remove('is-copied');
                status.textContent = '';
            }, done ? 2000 : 6000);
        }
        // Without clipboard access (an old browser, or a page opened from disk) select the entry
        // and try the older command. If that fails too, the selection is ready to copy by hand.
        function byHand() {
            var range = document.createRange(), selection = window.getSelection(), done = false;
            range.selectNodeContents(source);
            selection.removeAllRanges();
            selection.addRange(range);
            try { done = document.execCommand('copy'); } catch (e) {}
            if (done) selection.removeAllRanges();
            say(done ? 'BibTeX copied' : 'Could not copy. The entry is selected, so you can copy it with the keyboard.', done);
        }
        button.addEventListener('click', function () {
            if (!navigator.clipboard || !navigator.clipboard.writeText) { byHand(); return; }
            navigator.clipboard.writeText(source.textContent).then(function () { say('BibTeX copied', true); }, byHand);
        });
    }

    function init() {
        var root = byId('stitch-explorer'), cells = byId('sub-cells'), phrase = byId('hush'), button = byId('copy-bibtex');
        if (root) explorer(root);
        if (cells) wall(cells);
        if (phrase) hush(phrase, byId('hush-status'));
        if (button) copyButton(button, byId('bibtex'), byId('copy-status'));
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
