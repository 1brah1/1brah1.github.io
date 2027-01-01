// Rare-events paper page: the pipeline explorer, the detector scores and the BibTeX button.
//
// What comes from the paper (arXiv:2612.47764): CONSTANTS, PAPER, the quoted motion prompts and the
// TRACED height curves, which were read off its Figure 1 every 0.1 s. What is ours: the room, the
// mannequin's poses, and every motion marked sketch. The explorer runs its own small check on that
// drawing (see inspect), so pass and fail on the page are computed, not scripted.
//
// Units are metres and seconds: x to the right, y up, z away from the photo's camera.
// Colours come from CSS classes, so the drawing follows the light/dark theme:
// is-hot = the event, is-cold = the look-alike, is-warn = a failed check.
(function () {
    var NS = 'http://www.w3.org/2000/svg';
    var LENGTH = 5; // seconds in a clip

    // constants of the agent's check, as printed in Figure 2
    var CONSTANTS = { HIPS_FLOOR: 0.25, FAST: 1.0, NEAR_CHAIR: 0.8 };
    // what the paper reports for the two motions that passed
    var PAPER = {
        f8: { from: 3.5, to: 4.3, low: '0.12 m' },
        l2: { low: '0.53 m' }
    };
    var TRACED = {
        f8: [1.09, 1.12, 1.06, 0.99, 1.01, 1.03, 1.06, 1.06, 1.04, 1.03, 1.03, 1.03, 1.04, 1.03, 0.98, 0.87, 0.75, 0.68, 0.64, 0.61, 0.60, 0.60, 0.60, 0.60, 0.60, 0.61, 0.61, 0.61, 0.61, 0.61, 0.61, 0.60, 0.61, 0.64, 0.65, 0.64, 0.56, 0.45, 0.23, 0.14, 0.18, 0.16, 0.15, 0.13, 0.13, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12],
        l2: [1.09, 1.08, 0.98, 0.99, 1.03, 1.00, 0.99, 1.01, 1.03, 1.04, 1.04, 1.04, 1.03, 1.03, 1.01, 0.99, 0.98, 0.96, 0.94, 0.93, 0.92, 0.91, 0.90, 0.87, 0.84, 0.82, 0.79, 0.76, 0.74, 0.72, 0.69, 0.67, 0.64, 0.60, 0.56, 0.55, 0.54, 0.53, 0.53, 0.54, 0.54, 0.56, 0.56, 0.55, 0.55, 0.55, 0.55, 0.54, 0.54, 0.54, 0.54]
    };

    // ——— the room ———
    // boxes as [x0, x1, y0, y1, z0, z1]; the sofa stands nearer the camera, with its back to it
    var BOXES = [
        { part: 'seat', of: 'chair', at: [-1.0, -0.42, 0, 0.44, -0.3, 0.3] },
        { part: 'back', of: 'chair', at: [-1.2, -1.0, 0, 0.98, -0.42, 0.42] },
        { part: 'arm', of: 'chair', at: [-1.0, -0.47, 0, 0.62, 0.3, 0.42] },
        { part: 'arm', of: 'chair', at: [-1.0, -0.47, 0, 0.62, -0.42, -0.3] },
        { part: 'seat', of: 'sofa', at: [1.55, 3.05, 0, 0.42, -0.55, 0.05] },
        { part: 'back', of: 'sofa', at: [1.55, 3.05, 0, 0.8, -0.75, -0.55] }
    ];
    var WALL = 1.6;
    var WINDOW = { x0: -0.35, x1: 1.35, y0: 0.85, y1: 2.3, bars: [0.2, 0.78], rail: 1.62 };

    // ——— motions ———
    // One row per key pose: time, hips x and z, lean (degrees back from upright), left foot x and y,
    // right foot x and y, then upper arm and forearm on each side (degrees forward from hanging).
    // Hips height comes from TRACED, or from the sketch's own list of [time, height].
    var MOTIONS = {
        f2: {
            name: 'F2', clip: 'event',
            hips: [[0, 1.03], [1.3, 1.03], [1.9, 0.62], [3.4, 0.6], [3.7, 0.36], [4, 0.12], [4.4, 0.04], [5, 0.02]],
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [1.2, -0.02, 0, -8, 0.04, 0.08, -0.02, 0.08, 0, 20, 5, 25],
                [1.6, -0.35, 0, -24, 0.02, 0.08, 0, 0.08, 20, 50, 20, 50],
                [2, -0.62, 0, 4, 0, 0.08, 0.02, 0.08, 20, 75, 25, 80],
                [3.4, -0.6, 0, 10, 0.04, 0.08, 0.06, 0.08, 20, 75, 25, 80],
                [3.8, -0.5, 0, 40, 0.25, 0.08, 0.3, 0.08, 60, 90, 70, 95],
                [4.3, -0.38, 0, 78, 0.5, 0.06, 0.4, 0.06, 85, 92, 90, 95],
                [5, -0.36, 0, 84, 0.55, 0.05, 0.42, 0.05, 88, 92, 92, 95]
            ]
        },
        sit: {
            name: 'The sketch', clip: 'event',
            hips: [[0, 1.03], [1.3, 1.03], [1.9, 0.62], [3, 0.6], [5, 0.6]],
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [1.2, -0.02, 0, -8, 0.04, 0.08, -0.02, 0.08, 0, 20, 5, 25],
                [1.6, -0.35, 0, -24, 0.02, 0.08, 0, 0.08, 20, 50, 20, 50],
                [2, -0.62, 0, 4, 0, 0.08, 0.02, 0.08, 20, 75, 25, 80],
                [3.6, -0.62, 0, 10, 0.02, 0.08, 0.08, 0.08, 15, 70, 25, 80],
                [5, -0.62, 0, 10, 0.02, 0.08, 0.12, 0.08, 15, 70, 30, 85]
            ]
        },
        hidden: {
            name: 'The sketch', clip: 'event',
            hips: [[0, 1.03], [3.1, 1.02], [3.5, 0.6], [3.8, 0.22], [4.2, 0.14], [5, 0.12]],
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [0.45, 0.2, 0.05, -4, 0.08, 0.08, 0.4, 0.08, 15, 30, -15, 5],
                [0.9, 0.6, 0.15, -4, 0.85, 0.08, 0.4, 0.08, -15, 5, 15, 30],
                [1.35, 1.05, 0.28, -4, 0.85, 0.08, 1.3, 0.08, 15, 30, -15, 5],
                [1.8, 1.5, 0.42, -4, 1.75, 0.08, 1.3, 0.08, -15, 5, 15, 30],
                [2.25, 1.95, 0.54, -4, 1.75, 0.08, 2.2, 0.08, 15, 30, -15, 5],
                [2.7, 2.35, 0.64, -4, 2.55, 0.08, 2.2, 0.08, -15, 5, 15, 30],
                [3.1, 2.5, 0.66, 4, 2.6, 0.08, 2.65, 0.08, 20, 40, 30, 50],
                [3.5, 2.5, 0.66, 28, 2.85, 0.08, 2.95, 0.08, 60, 90, 70, 95],
                [4.2, 2.6, 0.66, 80, 3.4, 0.08, 3.2, 0.08, 85, 95, 92, 98],
                [5, 2.62, 0.66, 87, 3.5, 0.08, 3.28, 0.08, 92, 95, 94, 98]
            ]
        },
        f8: {
            name: 'F8', clip: 'event', traced: true, good: true,
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [1.2, 0, 0, -8, 0.04, 0.08, -0.02, 0.08, 0, 20, 5, 25],
                [1.6, -0.35, 0, -24, 0.02, 0.08, 0, 0.08, 20, 50, 20, 50],
                [2, -0.62, 0, 4, 0, 0.08, 0.02, 0.08, 20, 75, 25, 80],
                [3.2, -0.58, 0, 8, 0.02, 0.08, 0.05, 0.08, 20, 75, 25, 80],
                [3.5, -0.4, 0, 14, 0.12, 0.08, 0.18, 0.08, 45, 90, 50, 95],
                [3.65, -0.24, 0, 22, 0.25, 0.08, 0.32, 0.08, 60, 100, 65, 100],
                [3.8, -0.05, 0, 24, 0.42, 0.08, 0.5, 0.08, 65, 100, 70, 105],
                [4, 0.08, 0, 26, 0.56, 0.08, 0.62, 0.08, 65, 95, 70, 100],
                [4.4, 0.32, 0, 62, 0.98, 0.08, 0.86, 0.08, 80, 92, 84, 96],
                [4.8, 0.44, 0, 85, 1.3, 0.08, 1.04, 0.08, 90, 92, 92, 96],
                [5, 0.45, 0, 87, 1.35, 0.08, 1.08, 0.08, 91, 92, 93, 96]
            ]
        },
        topple: {
            name: 'The sketch', clip: 'look',
            hips: [[0, 1.03], [1.3, 1.02], [2.6, 0.78], [3, 0.6], [3.2, 0.46], [3.45, 0.28], [3.8, 0.15], [5, 0.12]],
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [1.4, 0.08, 0, -6, 0.08, 0.08, 0.02, 0.08, 5, 15, 8, 18],
                [2.6, 0.34, 0, -14, 0.06, 0.08, 0.02, 0.08, 25, 45, 28, 48],
                [3, 0.46, 0, -24, 0.02, 0.1, -0.02, 0.1, 40, 65, 45, 70],
                [3.2, 0.54, 0, -38, -0.14, 0.13, -0.16, 0.13, 50, 85, 55, 90],
                [3.45, 0.62, 0, -62, -0.27, 0.12, -0.28, 0.12, 62, 110, 66, 115],
                [3.9, 0.66, 0, -84, -0.28, 0.09, -0.29, 0.09, 70, 145, 74, 150],
                [5, 0.66, 0, -86, -0.28, 0.08, -0.29, 0.08, 72, 148, 76, 152]
            ]
        },
        sink: {
            name: 'The sketch', clip: 'look',
            hips: [[0, 1.03], [1.3, 1.02], [2.6, 0.74], [3.3, 0.48], [3.8, 0.38], [5, 0.38]],
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [1.4, 0.08, 0, -6, 0.08, 0.08, 0.02, 0.08, 5, 15, 8, 18],
                [2.7, 0.32, 0, -12, 0.06, 0.06, 0.02, 0.06, 15, 35, 18, 38],
                [3.4, 0.44, 0, -6, 0.05, -0.04, 0.02, -0.04, 12, 45, 15, 48],
                [5, 0.46, 0, -2, 0.05, -0.06, 0.02, -0.06, 10, 50, 12, 52]
            ]
        },
        l2: {
            name: 'L2', clip: 'look', traced: true, good: true,
            keys: [
                [0, 0.02, 0, 0, 0.08, 0.08, -0.04, 0.08, -30, 50, -25, 45],
                [1.4, 0.08, 0, -6, 0.08, 0.08, 0.02, 0.08, 5, 15, 8, 18],
                [2.7, 0.32, 0, -12, 0.06, 0.08, 0.02, 0.08, 15, 35, 18, 38],
                [3.6, 0.45, 0, -4, 0.06, 0.09, 0.03, 0.09, 10, 45, 12, 48],
                [5, 0.46, 0, 0, 0.06, 0.09, 0.03, 0.09, 8, 48, 10, 50]
            ]
        }
    };
    var REPAIRED = { event: 'f8', look: 'l2' };

    // ——— words ———
    // the two sentences this run was given, shortened as in the paper
    var SENTENCES = {
        event: '“… loses their balance at a chair … and falls to the floor.”',
        look: '“… kneels down on the floor on purpose … without falling.”'
    };
    var MOVE_TEXT = {
        f2: 'F2 is one of the attempts that failed. The paper says only that it was “a fall, but through seat and floor”, so this motion is our sketch of that. Run the check on it.',
        sit: 'Someone sits down and stays there. The sentence asked for a person who “loses their balance at a chair … and falls to the floor”.',
        hidden: 'The person walks behind the sofa and falls there. Run the check, then look at it from the photo\'s camera.',
        f8: 'The agent\'s prompt for F8 was “… sits down but slips and falls hard to the floor.” Kimodo turns text like that into 3D motion. This run tried 10 event prompts.',
        topple: 'They start to kneel, then topple over. The look-alike\'s sentence was “… kneels down on the floor on purpose … without falling.”',
        sink: 'A calm kneel, as asked, except that the knees end up in the floor.',
        l2: 'The agent\'s prompt for L2 was “… kneels down on both knees … and stays there …”. Close to a fall at first, and never one.'
    };
    var VERDICTS = {
        f2: 'It is a fall, so the label is right, and F2 still fails: the body goes through the seat and the floor. The agent has to change the motion and run the check again.',
        sit: 'The hips never reach the line, so the check says no fall. The sentence asked for one, and a prompt alone would have labelled this clip a fall anyway.',
        hidden: 'The check finds a fall, but from the photo\'s camera the sofa hides it. Turn the camera to see what it would have missed.',
        f8: 'F8 passes. The hips get down to 0.12 m, and the check times the fall from 3.5 to 4.3 s. That is the label the clip ships with.',
        topple: 'The hips cross the line, so the check calls this a fall. In a look-alike the event must not happen.',
        sink: 'No fall, so the label is right. But the knees are inside the floor, and in a look-alike every part of every body is checked.',
        l2: 'L2 passes. The hips never drop below 0.53 m, well clear of the 0.25 m line.'
    };

    function byId(id) { return document.getElementById(id); }
    function each(list, fn) { Array.prototype.forEach.call(list, fn); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    function reduced() { return motionQuery.matches; } // read live, so a changed setting needs no reload

    // ——— curves through key values ———
    // Monotone cubic: smooth between keys and never beyond them, so a foot on the floor stays there.
    function track(times, values) {
        var n = times.length, slope = [], tangent = [], i;
        for (i = 0; i < n - 1; i++) slope.push((values[i + 1] - values[i]) / (times[i + 1] - times[i]));
        for (i = 0; i < n; i++) {
            var a = slope[i - 1], b = slope[i];
            tangent.push(a === undefined || b === undefined || a * b <= 0 ? 0 : 2 * a * b / (a + b));
        }
        return function (t) {
            if (t <= times[0]) return values[0];
            if (t >= times[n - 1]) return values[n - 1];
            var k = 0;
            while (t > times[k + 1]) k++;
            var w = times[k + 1] - times[k], s = (t - times[k]) / w, s2 = s * s, s3 = s2 * s;
            return (2 * s3 - 3 * s2 + 1) * values[k] + (s3 - 2 * s2 + s) * w * tangent[k] +
                (3 * s2 - 2 * s3) * values[k + 1] + (s3 - s2) * w * tangent[k + 1];
        };
    }

    Object.keys(MOTIONS).forEach(function (id) {
        var m = MOTIONS[id], times = m.keys.map(function (k) { return k[0]; });
        m.id = id;
        m.channels = [];
        for (var c = 1; c < m.keys[0].length; c++) m.channels.push(track(times, m.keys.map(function (k) { return k[c]; })));
        var curve = m.traced ? TRACED[id].map(function (h, i) { return [i / 10, h]; }) : m.hips;
        m.height = track(curve.map(function (p) { return p[0]; }), curve.map(function (p) { return p[1]; }));
    });

    // ——— the body: capsules between joints ———
    var THIGH = 0.48, SHIN = 0.47, SPINE = 0.47, UPPER = 0.28, FORE = 0.25;

    function pose(m, t) {
        var c = m.channels.map(function (f) { return f(t); });
        var x = c[0], z = c[1], lean = c[2] * Math.PI / 180;
        var y = Math.min(m.height(t), THIGH + SHIN + 0.08); // the traced bob at the start is above leg length
        var up = [-Math.sin(lean), Math.cos(lean)];
        function at(px, py, side) { return [px, py, z + side]; }
        function along(p, deg, len, side) {
            var a = deg * Math.PI / 180;
            return at(p[0] + Math.sin(a) * len, p[1] - Math.cos(a) * len, side);
        }
        var neck = [x + up[0] * SPINE, y + up[1] * SPINE], parts = [];
        function limb(a, b, r, kind) { parts.push({ a: a, b: b, r: r, kind: kind }); }

        function leg(footX, footY, side) {
            var dx = footX - x, dy = footY - y, far = Math.sqrt(dx * dx + dy * dy) || 1e-6, reach = THIGH + SHIN - 0.002;
            dx /= far; dy /= far;
            far = Math.min(far, reach);
            var half = (far * far + THIGH * THIGH - SHIN * SHIN) / (2 * far), bow = Math.sqrt(Math.max(0, THIGH * THIGH - half * half));
            var hip = at(x, y, side), knee = at(x + dx * half - dy * bow, y + dy * half + dx * bow, side), ankle = at(x + dx * far, y + dy * far, side);
            var sx = (ankle[0] - knee[0]) / SHIN, sy = (ankle[1] - knee[1]) / SHIN;
            var toe = at(ankle[0] - sy * 0.15, ankle[1] + sx * 0.15 - 0.02, side);
            // kneeling turns the foot down: lay it along the floor behind the shin instead
            if (toe[1] < ankle[1] - 0.05) toe = at(ankle[0] + (sx < 0 ? -0.15 : 0.15), ankle[1] - 0.02, side);
            limb(hip, knee, 0.072, 'shorts');
            limb(knee, ankle, 0.052, 'skin');
            limb(ankle, toe, 0.04, 'shoe');
        }
        function arm(deg, foreDeg, side) {
            var shoulder = at(neck[0], neck[1] - 0.02, side), elbow = along(shoulder, deg, UPPER, side), hand = along(elbow, foreDeg, FORE, side * 0.9);
            limb(shoulder, elbow, 0.046, 'shirt');
            limb(elbow, hand, 0.038, 'skin');
        }
        leg(c[3], c[4], 0.1);
        arm(c[7], c[8], 0.19);
        limb(at(x, y, 0), at(neck[0] - up[0] * 0.02, neck[1] - up[1] * 0.02, 0), 0.125, 'shirt');
        limb(at(neck[0] + up[0] * 0.19, neck[1] + up[1] * 0.19, 0), at(neck[0] + up[0] * 0.23, neck[1] + up[1] * 0.23, 0), 0.1, 'head');
        leg(c[5], c[6], -0.1);
        arm(c[9], c[10], -0.19);
        return parts;
    }

    // ——— cameras ———
    // The photo's camera looks at PIVOT from a fixed place. Turning swings a second camera round it.
    var PIVOT = { x: 0.85, y: 0.8, z: 0.1 }, EYE = 1.45, AWAY = 5.1;
    var TILT = Math.atan((EYE - PIVOT.y) / AWAY), COS = Math.cos(TILT), SIN = Math.sin(TILT);

    function camera(yaw, V) {
        var a = yaw * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), f = V.metre * AWAY;
        var cx = V.frame.x + V.frame.w / 2, cy = V.frame.y + V.frame.h / 2;
        function see(p) {
            var dx = p[0] - PIVOT.x, dz = p[2] - PIVOT.z;
            var rx = dx * ca + dz * sa, vz = -dx * sa + dz * ca + AWAY, vy = p[1] - EYE;
            var depth = Math.max(0.2, vz * COS - vy * SIN);
            return [cx + f * rx / depth, cy - f * (vy * COS + vz * SIN) / depth, depth];
        }
        see.eye = [PIVOT.x + AWAY * sa, EYE, PIVOT.z - AWAY * ca];
        see.scale = function (depth) { return f / depth; };
        // the ray through a screen point, for the photo's camera only
        see.ray = function (sx, sy) {
            var u = (sx - cx) / f, v = (cy - sy) / f, d = [u, v * COS - SIN, v * SIN + COS];
            var n = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
            return [d[0] / n, d[1] / n, d[2] / n];
        };
        return see;
    }

    // ——— ray casting: what each pixel of the photo sees ———
    function hitBox(o, d, b) { // distance and the axis of the face that was hit
        var near = -1e9, far = 1e9, axis = 0;
        for (var i = 0; i < 3; i++) {
            if (Math.abs(d[i]) < 1e-9) { if (o[i] < b[2 * i] || o[i] > b[2 * i + 1]) return null; continue; }
            var t0 = (b[2 * i] - o[i]) / d[i], t1 = (b[2 * i + 1] - o[i]) / d[i], lo = Math.min(t0, t1);
            if (lo > near) { near = lo; axis = i; }
            far = Math.min(far, Math.max(t0, t1));
        }
        return near < far && far > 0 && near > 0 ? { t: near, axis: axis } : null;
    }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function minus(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function hitCapsule(o, d, c) {
        var ba = minus(c.b, c.a), oa = minus(o, c.a);
        var bb = dot(ba, ba), bd = dot(ba, d), bo = dot(ba, oa), dO = dot(d, oa), oo = dot(oa, oa);
        var qa = bb - bd * bd, qb = bb * dO - bo * bd, qc = bb * oo - bo * bo - c.r * c.r * bb, h = qb * qb - qa * qc;
        if (h < 0) return 0;
        var t = (-qb - Math.sqrt(h)) / qa, y = bo + t * bd;
        if (y > 0 && y < bb) return t;
        var oc = y <= 0 ? oa : minus(o, c.b);
        qb = dot(d, oc);
        h = qb * qb - dot(oc, oc) + c.r * c.r;
        return h > 0 ? -qb - Math.sqrt(h) : 0;
    }

    // how much ink each surface takes, from 0 to 1
    function roomTone(kind, p, axis) {
        if (kind === 'floor') {
            var rug = p[0] > -0.35 && p[0] < 1.45 && p[2] > -0.75 && p[2] < 0.75;
            return rug ? 0.3 : 0.16 + (Math.abs(p[2] * 4 - Math.round(p[2] * 4)) < 0.08 ? 0.12 : 0);
        }
        if (kind === 'chair') return axis === 1 ? 0.28 : axis === 0 ? 0.58 : 0.42;
        if (kind === 'sofa') return axis === 1 ? 0.32 : 0.48;
        // the wall: a bright window between two curtains
        var W = WINDOW;
        if (p[0] > W.x0 && p[0] < W.x1 && p[1] > W.y0) {
            var bar = W.bars.some(function (b) { return Math.abs(p[0] - b) < 0.05; }) || Math.abs(p[1] - W.rail) < 0.045;
            return bar ? 0.34 : 0.04;
        }
        if (p[1] > 0.3 && (Math.abs(p[0] - W.x0 + 0.24) < 0.24 || Math.abs(p[0] - W.x1 - 0.24) < 0.24)) return 0.44 + 0.16 * Math.sin(p[0] * 42);
        return 0.13;
    }
    var BODY_TONE = { shirt: 0.95, shorts: 0.8, skin: 0.5, shoe: 1, head: 0.5 };
    function bodyTone(c, p) {
        if (c.kind === 'head') { // hair on the far side of the head from the face
            var along = minus(c.b, c.a), k = dot(minus(p, c.a), along) / Math.sqrt(dot(along, along));
            return k > 0.045 ? 1 : 0.5;
        }
        return BODY_TONE[c.kind];
    }

    function photo(V) {
        var see = camera(0, V), F = V.frame, cols = Math.floor(F.w / V.dot), rows = Math.floor(F.h / V.dot), o = see.eye, pixels = [];
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                var sx = F.x + (c + 0.5) * F.w / cols, sy = F.y + (r + 0.5) * F.h / rows, d = see.ray(sx, sy);
                var best = (WALL - o[2]) / d[2], kind = 'wall', axis = 2, floor = d[1] < 0 ? -o[1] / d[1] : 1e9;
                if (floor < best) { best = floor; kind = 'floor'; axis = 1; }
                BOXES.forEach(function (b) {
                    var h = hitBox(o, d, b.at);
                    if (h && h.t < best) { best = h.t; kind = b.of; axis = h.axis; }
                });
                var p = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
                pixels.push({ x: sx, y: sy, d: d, t: best, kind: kind, p: p, tone: roomTone(kind, p, axis) });
            }
        }
        // the pixels with a body in front of the room
        pixels.withBody = function (parts) {
            var boxes = parts.map(function (c) {
                var a = see(c.a), b = see(c.b), r = c.r * see.scale(Math.min(a[2], b[2])) * 1.1;
                return [Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r];
            });
            return pixels.map(function (px) {
                var best = px.t, hit = null;
                for (var i = 0; i < parts.length; i++) {
                    var q = boxes[i];
                    if (px.x < q[0] || px.x > q[1] || px.y < q[2] || px.y > q[3]) continue;
                    var t = hitCapsule(o, px.d, parts[i]);
                    if (t > 0 && t < best) { best = t; hit = parts[i]; }
                }
                if (!hit) return px;
                var p = [o[0] + px.d[0] * best, o[1] + px.d[1] * best, o[2] + px.d[2] * best];
                return { x: px.x, y: px.y, p: p, kind: 'person', tone: bodyTone(hit, p) };
            });
        };
        return pixels;
    }

    // ——— the page's own check ———
    // A part may touch what it rests on. It fails once its centre line is more than SLACK past touching.
    var SLACK = 0.06;
    function through(c) {
        for (var k = 0; k <= 6; k++) {
            var s = k / 6, p = [c.a[0] + (c.b[0] - c.a[0]) * s, c.a[1] + (c.b[1] - c.a[1]) * s, c.a[2] + (c.b[2] - c.a[2]) * s], pad = c.r - SLACK;
            if (p[1] < pad) return { at: p, what: 'floor' };
            for (var i = 0; i < BOXES.length; i++) {
                var b = BOXES[i].at;
                if (p[0] > b[0] - pad && p[0] < b[1] + pad && p[1] < b[3] + pad && p[2] > b[4] - pad && p[2] < b[5] + pad) return { at: p, what: BOXES[i].of };
            }
        }
        return null;
    }
    // how much of the body the photo's camera can see past the furniture
    function seen(parts) {
        var eye = [PIVOT.x, EYE, PIVOT.z - AWAY], clear = 0;
        parts.forEach(function (c) {
            var m = [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2], d = minus(m, eye), far = Math.sqrt(dot(d, d));
            d = [d[0] / far, d[1] / far, d[2] / far];
            if (!BOXES.some(function (b) { var h = hitBox(eye, d, b.at); return h && h.t < far - c.r; })) clear++;
        });
        return clear / parts.length;
    }
    function inspect(m) {
        if (m.report) return m.report;
        var onset = null, lowest = 9, views = [], worst = { count: 0, t: 0 }, things = {};
        for (var i = 0; i <= LENGTH * 20; i++) {
            var t = i / 20, parts = pose(m, t), h = m.height(t), bad = parts.map(through).filter(Boolean);
            lowest = Math.min(lowest, h);
            if (h < CONSTANTS.HIPS_FLOOR && onset === null) onset = t;
            bad.forEach(function (b) { things[b.what] = true; });
            if (bad.length > worst.count) worst = { count: bad.length, t: t };
            views.push(seen(parts));
        }
        // an event has to be in view once it starts; a look-alike has to be in view throughout
        var from = m.clip === 'event' && onset !== null ? Math.round(onset * 20) : 0, part = views.slice(from);
        var r = {
            happened: onset !== null,
            onset: onset,
            lowest: lowest,
            labelled: (onset !== null) === (m.clip === 'event'),
            inView: part.reduce(function (a, b) { return a + b; }, 0) / part.length > 0.5,
            clear: worst.count === 0,
            worstAt: worst.t,
            things: Object.keys(things)
        };
        r.passes = r.labelled && r.inView && r.clear;
        // the moment worth looking at first
        r.show = !r.clear ? r.worstAt : m.clip === 'event' ? (m.good ? 3.9 : LENGTH) : r.happened ? onset : LENGTH;
        m.report = r;
        return r;
    }

    // ——— drawing ———
    // Two layouts, so that text stays readable on a phone. Both show the same 4.5 m of the room.
    var WIDE = { width: 660, height: 392, metre: 106, dot: 4.5, size: 11.5, small: 10.5, frame: { x: 90, y: 12, w: 480, h: 270 }, plot: { y: 306, h: 62 } };
    var NARROW = { width: 340, height: 282, metre: 72, dot: 4, size: 10.5, small: 9.5, frame: { x: 7, y: 10, w: 326, h: 184 }, plot: { y: 212, h: 50 } };
    var TOP = 1.2; // metres at the top of the height plot

    function n(v) { return Math.round(v * 10) / 10; }
    function tag(name, attrs, inner) {
        var s = '<' + name;
        for (var k in attrs) s += ' ' + k + '="' + attrs[k] + '"';
        return s + '>' + (inner || '') + '</' + name + '>';
    }
    function line(a, b, cls) { return tag('line', { x1: n(a[0]), y1: n(a[1]), x2: n(b[0]), y2: n(b[1]), 'class': cls }); }
    function words(x, y, s, size, cls, anchor) { return tag('text', { x: n(x), y: n(y), 'font-size': size, 'text-anchor': anchor || 'start', 'class': cls || '' }, s); }

    // dots of equal ink share one path, which keeps thousands of them cheap
    function halftone(list, size, cls) {
        var LEVELS = 7, paths = [];
        list.forEach(function (q) {
            var level = clamp(Math.round(q.tone * LEVELS), 0, LEVELS);
            if (level) paths[level] = (paths[level] || '') + 'M' + n(q.x) + ' ' + n(q.y) + 'h.01';
        });
        return paths.map(function (d, level) {
            return d ? tag('path', { d: d, 'class': 'dots ' + cls, 'stroke-width': n(size * 1.12 * Math.sqrt(level / LEVELS)) }) : '';
        }).join('');
    }

    function boxFaces(see, b) {
        var C = [], i;
        for (i = 0; i < 8; i++) C.push([b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2 & 1)]]);
        var P = C.map(see), eye = see.eye, out = '';
        [[0, 2, 6, 4, 0, -1], [1, 3, 7, 5, 0, 1], [2, 3, 7, 6, 1, 1], [0, 1, 3, 2, 2, -1], [4, 5, 7, 6, 2, 1]].forEach(function (q) {
            var side = C[q[0]][q[4]];
            if ((eye[q[4]] - side) * q[5] <= 0) return; // faces away
            out += tag('path', { d: 'M' + [0, 1, 2, 3].map(function (k) { var p = P[q[k]]; return n(p[0]) + ' ' + n(p[1]); }).join('L') + 'Z', 'class': 'face' });
        });
        return out;
    }
    // is a point on the camera's side of a box?
    function before(p, b, eye) {
        for (var i = 0; i < 3; i++) {
            if (p[i] >= b[2 * i + 1] && eye[i] > b[2 * i + 1]) return true;
            if (p[i] <= b[2 * i] && eye[i] < b[2 * i]) return true;
        }
        return false;
    }

    function limbSvg(see, c, cls) {
        var a = see(c.a), b = see(c.b), w = 2 * c.r * see.scale((a[2] + b[2]) / 2);
        function stroke(width, name) { return tag('line', { x1: n(a[0]), y1: n(a[1]), x2: n(b[0]), y2: n(b[1]), 'stroke-width': n(width), 'class': name }); }
        return stroke(w + 2, 'limb-gap') + stroke(w, 'limb ' + cls);
    }

    // furniture and body, far to near; parts that go through something are drawn last so they show
    function solids(see, parts, cls, mark) {
        var eye = see.eye;
        function far(p) { var d = minus(p, eye); return dot(d, d); }
        var boxes = BOXES.map(function (b) { var q = b.at; return { at: q, far: far([(q[0] + q[1]) / 2, (q[2] + q[3]) / 2, (q[4] + q[5]) / 2]), body: [] }; });
        boxes.sort(function (a, b) { return b.far - a.far; });
        var last = [], xray = [];
        (parts || []).forEach(function (c) {
            var m = [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, (c.a[2] + c.b[2]) / 2], item = { c: c, far: far(m) };
            if (mark && through(c)) { xray.push(item); return; }
            for (var i = 0; i < boxes.length; i++) if (!before(m, boxes[i].at, eye)) { boxes[i].body.push(item); return; }
            last.push(item);
        });
        function body(list, name) {
            return list.sort(function (a, b) { return b.far - a.far; }).map(function (q) { return limbSvg(see, q.c, name); }).join('');
        }
        return boxes.map(function (b) { return body(b.body, cls) + boxFaces(see, b.at); }).join('') + body(last, cls) + body(xray, 'is-warn');
    }

    function floorGrid(see) {
        var out = '', k;
        for (k = -2; k <= 4; k++) out += line(see([k, 0, -1]), see([k, 0, WALL]), 'grid');
        [-1, 0, 1, WALL].forEach(function (z) { out += line(see([-2, 0, z]), see([4, 0, z]), 'grid'); });
        var W = WINDOW, q = [[W.x0, W.y0], [W.x1, W.y0], [W.x1, 2.05], [W.x0, 2.05]].map(function (p) { var s = see([p[0], p[1], WALL]); return n(s[0]) + ' ' + n(s[1]); });
        return out + tag('path', { d: 'M' + q.join('L') + 'Z', 'class': 'grid' });
    }

    // ——— radio groups: click, or arrow keys / Home / End ———
    function radios(group, pick) {
        var buttons = Array.prototype.slice.call(group.querySelectorAll('button'));
        buttons.forEach(function (b) { b.addEventListener('click', function () { pick(b.value); }); });
        group.addEventListener('keydown', function (e) {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            var i = buttons.indexOf(document.activeElement), next;
            if (i < 0) return;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % buttons.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = buttons.length - 1;
            else return;
            e.preventDefault();
            buttons[next].focus();
            pick(buttons[next].value);
        });
        return function (value) {
            buttons.forEach(function (b) {
                var on = b.value === value;
                b.setAttribute('aria-checked', String(on));
                b.tabIndex = on ? 0 : -1;
            });
        };
    }

    // ——— the explorer ———
    function explorer(root) {
        var STAGES = ['lift', 'check', 'move', 'verify', 'film'];
        var host = byId('scene'), dialTime = byId('dial-time'), dialYaw = byId('dial-yaw'), dialLine = byId('dial-line');
        var play = byId('play'), back = byId('step-back'), next = byId('step-next');

        var S;
        function fresh() {
            return { stage: 'lift', layer: 'points', clip: 'event', event: 'f2', look: 'topple', film: 'guide', t: 0, yaw: 0, line: CONSTANTS.HIPS_FLOOR, turned: false };
        }
        S = fresh();

        function motion() { return MOTIONS[S[S.clip]]; }
        function staged() { return S.stage === 'move' || S.stage === 'verify' || S.stage === 'film'; }
        function canFilm() { return inspect(motion()).passes; }
        function yaw() { return S.stage === 'film' ? 0 : S.yaw; }
        function tone(m) { return m.clip === 'event' ? 'is-hot' : 'is-cold'; }

        // ——— picture ———
        var V = null, svg = null, room = null, standing = null;
        var narrow = window.matchMedia('(max-width: 700px)'); // the same breakpoint as the stage's aspect ratio
        function layout() {
            V = narrow.matches ? NARROW : WIDE;
            room = photo(V);
            standing = room.withBody(pose(MOTIONS.f8, 0));
            host.textContent = '';
            svg = document.createElementNS(NS, 'svg');
            svg.setAttribute('viewBox', '0 0 ' + V.width + ' ' + V.height);
            svg.setAttribute('role', 'img');
            svg.setAttribute('class', 'diagram');
            host.appendChild(svg);
        }

        function frameRect(cls) {
            var F = V.frame;
            return tag('rect', { x: F.x, y: F.y, width: F.w, height: F.h, 'class': cls });
        }

        function drawLift() {
            var see = camera(S.yaw, V), list = S.yaw === 0 ? standing : standing.map(function (q) {
                var p = see(q.p);
                return { x: p[0], y: p[1], tone: q.tone, kind: q.kind };
            });
            list = list.filter(function (q) { return q.x > 0 && q.x < V.width && q.y > 0 && q.y < V.plot.y - 6; });
            var person = list.filter(function (q) { return q.kind === 'person'; }), rest = list.filter(function (q) { return q.kind !== 'person'; });
            var solid = S.layer === 'solids', faint = solid ? ' is-faint' : '';
            var out = solid ? floorGrid(see) : '';
            out += halftone(rest, V.dot, 'is-room' + faint);
            if (!solid) out += halftone(person, V.dot, '');
            else out += solids(see, pose(MOTIONS.f8, 0), 'is-plain');
            if (S.yaw === 0) out += frameRect('ghost');
            var y = V.plot.y, mid = V.frame.x + V.frame.w / 2;
            out += words(mid, y, S.yaw === 0 ? 'The start frame, from its own camera. ↔ Drag to turn.' :
                solid ? 'Boxes for the chair, a fitted body for the person' : 'The same pixels from the ' + (S.yaw > 0 ? 'right' : 'left') + '. Gaps are what the photo can\'t see.', V.small, 'muted halo', 'middle');
            out += words(mid, y + V.plot.h * 0.52, '+ ' + SENTENCES.event, V.size, 'hot', 'middle');
            out += words(mid, y + V.plot.h * 0.52 + V.size * 1.75, '− ' + SENTENCES.look, V.size, 'accent', 'middle');
            return out;
        }

        function plotX(t) { return V.frame.x + V.frame.w * t / LENGTH; }
        function plotY(h) { return V.plot.y + V.plot.h * (1 - clamp(h, 0, TOP) / TOP); }
        function curve(m, until) {
            var d = '';
            for (var i = 0; i <= 100; i++) {
                var t = i * LENGTH / 100;
                if (t > until) break;
                d += (d ? 'L' : 'M') + n(plotX(t)) + ' ' + n(plotY(m.height(t)));
            }
            return tag('path', { d: d, 'class': 'curve ' + tone(m) + (m.traced ? '' : ' is-sketch') });
        }
        function plotBase(withLine) {
            var x0 = V.frame.x, x1 = x0 + V.frame.w, base = V.plot.y + V.plot.h, out = line([x0, base], [x1, base], 'grid'), s;
            for (s = 0; s <= LENGTH; s++) out += words(plotX(s), base + 14, s + (s === LENGTH ? ' s' : ''), V.small, 'mono muted', s === 0 ? 'start' : s === LENGTH ? 'end' : 'middle');
            if (withLine) out += line([x0, plotY(S.line)], [x1, plotY(S.line)], 'stroke dash');
            return out;
        }

        function drawCheck() {
            var see = camera(S.yaw, V), h = S.line;
            var plane = [[-0.35, h, -0.5], [0.75, h, -0.5], [0.75, h, 0.5], [-0.35, h, 0.5]].map(function (p) { var s = see(p); return n(s[0]) + ' ' + n(s[1]); });
            var out = floorGrid(see) + solids(see, pose(MOTIONS.f8, 0), 'is-plain');
            out += tag('path', { d: 'M' + plane.join('L') + 'Z', 'class': 'stroke dash' });
            var edge = see([0.75, h, 0]);
            out += words(edge[0] + 8, edge[1] + 4, 'floor line', V.small, '');
            out += words(V.frame.x, V.plot.y - 6, 'hips height', V.small, 'muted');
            out += plotBase(true) + curve(MOTIONS.f8, LENGTH) + curve(MOTIONS.l2, LENGTH);
            out += words(plotX(4.96), plotY(0.54) - 6, 'L2, kneels', V.small, 'accent', 'end');
            out += words(plotX(2.4), plotY(0.6) + (V === WIDE ? 15 : 13), 'F8, falls', V.small, 'hot', 'middle');
            return out;
        }

        function drawStaged() {
            var m = motion(), see = camera(S.yaw, V), parts = pose(m, S.t), checked = S.stage === 'verify', r = inspect(m);
            var out = floorGrid(see) + solids(see, parts, tone(m), checked);
            if (S.yaw === 0) out += frameRect('ghost');
            if (checked && !r.clear) { // ring the deepest part, as the paper rings contacts
                var hits = parts.map(through).filter(Boolean);
                if (hits.length) {
                    var mid = [0, 1, 2].map(function (i) { return hits.reduce(function (a, b) { return a + b.at[i]; }, 0) / hits.length; }), p = see(mid);
                    out += tag('circle', { cx: n(p[0]), cy: n(p[1]), r: V === WIDE ? 42 : 30, 'class': 'stroke warn', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' });
                    out += words(p[0], p[1] + (V === WIDE ? 57 : 42), 'inside the ' + (hits.some(function (q) { return q.what !== 'floor'; }) ? 'chair' : 'floor'), V.size, 'warn halo', 'middle');
                }
            }
            if (checked && !r.inView && S.yaw === 0 && S.t > r.onset) {
                var hips = see([parts[0].a[0] - 0.25, 1.02, parts[0].a[2]]);
                out += words(hips[0], hips[1], 'out of view', V.size, 'warn', 'middle');
            }

            out += words(V.frame.x, V.plot.y - 6, checked ? 'hips height' : 'hips height, not checked yet', V.small, 'muted');
            if (checked && PAPER[m.id] && PAPER[m.id].from) {
                var w = PAPER[m.id];
                out += tag('rect', { x: n(plotX(w.from)), y: V.plot.y, width: n(plotX(w.to) - plotX(w.from)), height: V.plot.h, 'class': 'hot-fill' });
                out += words(plotX((w.from + w.to) / 2), V.plot.y - 6, 'fall, 3.5–4.3 s', V.small, 'hot', 'middle');
            } else if (checked) {
                out += words(V.frame.x + V.frame.w, V.plot.y - 6, r.happened ? 'fall' : 'no fall', V.small, r.labelled ? (m.clip === 'event' ? 'hot' : 'accent') : 'warn', 'end');
            }
            out += plotBase(checked) + curve(m, checked ? LENGTH : S.t);
            if (checked) out += words(V.frame.x + 3, plotY(S.line) - 4, '0.25 m', V.small, 'mono');
            out += line([plotX(S.t), V.plot.y], [plotX(S.t), V.plot.y + V.plot.h], 'stroke thin');
            out += tag('circle', { cx: n(plotX(S.t)), cy: n(plotY(m.height(S.t))), r: 5, 'class': 'knob ' + tone(m) });
            return out;
        }

        function drawFilm() {
            var F = V.frame, m = motion(), parts = pose(m, S.t), out = '', mid = F.x + F.w / 2, k;
            if (!canFilm()) {
                out += frameRect('ghost') + words(mid, F.y + F.h / 2, 'no clip', V.size * 1.6, 'warn', 'middle');
                out += words(mid, F.y + F.h / 2 + 20, 'this motion failed the check', V.size, 'muted', 'middle');
            } else if (S.film === 'clip') {
                var pixels = room.withBody(parts);
                out += halftone(pixels.filter(function (q) { return q.kind !== 'person'; }), V.dot, 'is-room');
                out += halftone(pixels.filter(function (q) { return q.kind === 'person'; }), V.dot, '') + frameRect('ghost');
            } else {
                out += halftone(room, V.dot, 'is-room is-faint');
                parts.slice().sort(function (a, b) { return b.a[2] - a.a[2]; }).forEach(function (c) { out += limbSvg(camera(0, V), c, 'is-plain'); });
                out += frameRect('ghost');
            }
            // sprocket holes along both edges of the film
            var holes = V === WIDE ? 24 : 18, size = V === WIDE ? 5 : 4, d = '';
            for (k = 0; k < holes; k++) {
                var x = n(F.x + (k + 0.5) * F.w / holes - size / 2);
                d += 'M' + x + ' ' + (F.y - size - 2.5) + 'h' + size + 'v' + size + 'h-' + size + 'zM' + x + ' ' + (F.y + F.h + 2.5) + 'h' + size + 'v' + size + 'h-' + size + 'z';
            }
            out += tag('path', { d: d, 'class': 'muted', opacity: 0.55 });

            if (canFilm()) {
                // the label travels with the clip as a bar under it
                var y = V.plot.y + 12, w = PAPER[m.id], event = m.clip === 'event';
                out += line([F.x, y], [F.x + F.w, y], 'ghost');
                if (event) out += tag('rect', { x: n(plotX(w.from)), y: y - 5, width: n(plotX(w.to) - plotX(w.from)), height: 10, fill: 'currentColor', 'class': 'hot' });
                out += tag('circle', { cx: n(plotX(S.t)), cy: y, r: 5, 'class': 'knob ' + tone(m) });
                out += event ? words(plotX((w.from + w.to) / 2), y + 24, 'fall, 3.5–4.3 s', V.size, 'hot', 'middle') : words(mid, y + 24, 'no fall', V.size, 'accent', 'middle');
                out += words(F.x, y + 24, 'label, from 3D', V.small, 'muted');
                out += words(mid, y + (V === WIDE ? 52 : 46), SENTENCES[m.clip], V.size, 'muted', 'middle');
            }
            return out;
        }

        function describe() {
            var m = motion(), at = S.t.toFixed(1) + ' seconds';
            if (S.stage === 'lift') return 'A living room with an armchair, a sofa and a standing person, drawn as ' + (S.layer === 'points' ? 'one dot per pixel' : 'boxes and a mannequin') + ', seen from ' + S.yaw + ' degrees.';
            if (S.stage === 'check') return 'A standing mannequin with a dashed floor line at ' + S.line.toFixed(2) + ' metres, above a plot of hips height for the fall F8 and the kneel L2.';
            if (S.stage === 'film') return canFilm() ? (S.film === 'clip' ? 'The finished clip' : 'The plain render') + ' of ' + m.name + ' at ' + at + ', from the photo\'s camera.' : 'An empty film frame: this motion failed the check.';
            return 'A mannequin in the room at ' + at + ' of ' + m.name + ', hips ' + Math.max(0, m.height(S.t)).toFixed(2) + ' metres from the floor, above a plot of hips height over time.';
        }

        function draw() {
            svg.innerHTML = S.stage === 'lift' ? drawLift() : S.stage === 'check' ? drawCheck() : S.stage === 'film' ? drawFilm() : drawStaged();
            svg.setAttribute('aria-label', describe());
            dialTime.value = S.t;
            dialYaw.value = yaw();
            byId('out-time').textContent = S.t.toFixed(1) + ' s';
            byId('out-yaw').textContent = S.stage === 'film' ? 'fixed' : yaw() + '°';
            dialTime.setAttribute('aria-valuetext', S.t.toFixed(1) + ' seconds');
            dialYaw.setAttribute('aria-valuetext', S.stage === 'film' ? 'fixed to the photo\'s camera' : yaw() + ' degrees');
        }

        // ——— words and numbers under the picture ———
        function lineText() {
            var h = S.line, out = 'Before anything moves, the agent writes the code that decides the label. ';
            if (Math.abs(h - CONSTANTS.HIPS_FLOOR) < 0.005) return out + 'In this run its floor line for the hips was 0.25 m. Move the line to see why it has to be settled first.';
            if (h <= 0.12) return out + 'At ' + h.toFixed(2) + ' m even F8, a real fall to the floor, would count as no fall.';
            if (h < 0.53) return out + 'At ' + h.toFixed(2) + ' m F8 still goes under the line and L2 still stays above it.';
            if (h < 0.6) return out + 'At ' + h.toFixed(2) + ' m kneeling counts as a fall, so L2 would get the wrong label.';
            return out + 'At ' + h.toFixed(2) + ' m kneeling and sitting both count as falls.';
        }
        function readout() {
            var m = motion();
            if (S.stage === 'lift') {
                return S.layer === 'points' ?
                    'Every dot is a pixel of the photo, pushed back to where MoGe-2 estimates it sits in the room. Turn the camera and the flat picture comes apart into a scene measured in metres.' :
                    'SAM 3.1 tells the person, the chair and the floor apart, and GEM-X fits a body to the person. The agent\'s own code does the rest: here it boxed in the chair, moved the fitted body and scaled everything by 1.15.';
            }
            if (S.stage === 'check') return lineText();
            if (S.stage === 'move') return MOVE_TEXT[m.id];
            if (S.stage === 'verify') return VERDICTS[m.id];
            if (!canFilm()) return 'Only a motion that passes gets filmed. Go back and fix this one first.';
            return S.film === 'guide' ?
                'Blender draws the motion as a plain mannequin over a background image, through the photo\'s own camera. This render guides the video model, so it doesn\'t have to invent the motion.' :
                'SCAIL-2, a fine-tuned Wan2.1 image-to-video model, makes the guide photoreal and takes the person\'s look from the photo. These dots only stand in for it; the real frames are in the paper. The label was settled before this step.';
        }
        function stats() {
            var m = motion(), r = inspect(m);
            if (S.stage === 'lift') return [['Input', '1 photo'], ['Scene scale', '× 1.15', 'agent\'s correction'], ['Floor grid', '1 m']];
            if (S.stage === 'check') return [['HIPS_FLOOR', S.line.toFixed(2) + ' m', S.line === CONSTANTS.HIPS_FLOOR ? 'as written' : 'yours, not the agent\'s'], ['FAST', '1.0 m/s', 'as written'], ['NEAR_CHAIR', '0.8 m', 'as written']];
            if (S.stage === 'move') return [['Motion model', 'Kimodo', 'text to 3D motion'], ['Clip', '5 s'], ['Event prompts', '10 tried', 'in this run']];
            if (S.stage === 'verify') {
                return [
                    ['Label', (r.labelled ? '✓ ' : '✕ ') + (r.happened ? 'fall' : 'no fall'), 'wanted ' + (m.clip === 'event' ? 'a fall' : 'no fall'), r.labelled],
                    ['In view', r.inView ? '✓ yes' : '✕ no', 'from the photo\'s camera', r.inView],
                    ['Solid', r.clear ? '✓ yes' : '✕ no', r.clear ? 'passes through nothing' : 'through ' + r.things.sort().join(' and '), r.clear]
                ];
            }
            var ready = { event: inspect(MOTIONS[S.event]).passes, look: inspect(MOTIONS[S.look]).passes };
            return [
                ['Label', canFilm() ? (m.clip === 'event' ? 'fall' : 'no fall') : '—', 'measured in 3D'],
                ['Event time', canFilm() && m.clip === 'event' ? '3.5–4.3 s' : canFilm() ? 'none' : '—', canFilm() && m.clip === 'event' ? 'onset to offset' : ''],
                ['Pair', (ready.event + ready.look) + ' of 2', ready.event && ready.look ? 'both passed' : ready.event ? 'look-alike to do' : ready.look ? 'event to do' : 'both to do']
            ];
        }

        var groups = {};
        function render() {
            var m = motion(), r = inspect(m), failing = (S.stage === 'verify' || S.stage === 'film') && !r.passes;
            groups.stage(S.stage);
            groups.layer(S.layer);
            groups.clip(S.clip);
            groups.event(S.event);
            groups.look(S.look);
            groups.film(S.film);
            each(root.querySelectorAll('[data-for]'), function (row) {
                var clip = row.getAttribute('data-clip');
                row.hidden = row.getAttribute('data-for').split(' ').indexOf(S.stage) < 0 || (clip !== null && clip !== S.clip);
            });

            byId('loop').classList.toggle('is-failing', failing);
            byId('loop-text').textContent = failing ? 'failed: fix the motion, not the check' : S.stage === 'verify' || S.stage === 'film' ? 'passed: no need to go back' : 'if it fails, fix the motion';

            byId('stats').innerHTML = stats().map(function (s) {
                return '<div><dt>' + s[0] + '</dt><dd' + (s[3] === false ? ' class="is-warn"' : '') + '>' + s[1] + '<small>' + (s[2] || '') + '</small></dd></div>';
            }).join('');
            byId('readout').textContent = readout();

            dialTime.disabled = !staged() || (S.stage === 'film' && !r.passes);
            dialYaw.disabled = S.stage === 'film';
            host.classList.toggle('can-turn', !dialYaw.disabled);
            dialLine.value = S.line;
            byId('out-line').textContent = S.line.toFixed(2) + ' m';
            dialLine.setAttribute('aria-valuetext', S.line.toFixed(2) + ' metres');

            play.disabled = dialTime.disabled;
            back.disabled = S.stage === 'lift';
            next.textContent = nextStep().label;
            next.classList.toggle('is-fix', !!nextStep().fix);
            labelPlay();
            draw();
        }

        // ——— moving between steps ———
        function go(stage) {
            stop();
            S.stage = stage;
            S.line = CONSTANTS.HIPS_FLOOR; // the check is fixed once the agent has written it
            if (stage !== 'lift' && !S.turned && S.yaw === 0) S.yaw = -24;
            if (stage === 'move') S.t = 0;
            if (stage === 'verify') {
                S.t = inspect(motion()).show;
                if (!inspect(motion()).inView) S.yaw = 0; // show what the photo's camera would get
            }
            if (stage === 'film') S.t = canFilm() ? inspect(motion()).show : 0;
            render();
            if (stage === 'move') autoplay();
        }
        function fix() {
            S[S.clip] = REPAIRED[S.clip];
            go('move');
        }
        function nextStep() {
            if (S.stage === 'lift') return { label: 'Write the check →', run: function () { go('check'); } };
            if (S.stage === 'check') return { label: 'Stage a motion →', run: function () { go('move'); } };
            if (S.stage === 'move') return { label: 'Run the check →', run: function () { go('verify'); } };
            if (!canFilm()) return { label: '↩ Fix the motion', fix: true, run: fix };
            if (S.stage === 'verify') return { label: 'Film it →', run: function () { go('film'); } };
            var other = S.clip === 'event' ? 'look' : 'event';
            if (!inspect(MOTIONS[S[other]]).passes) {
                return { label: other === 'look' ? 'Now the look-alike →' : 'Now the event →', run: function () { S.clip = other; go('move'); } };
            }
            return { label: '↺ Start again', run: function () { var turned = S.turned; S = fresh(); S.turned = turned; go('lift'); } };
        }

        // ——— playback ———
        // Nothing moves until the visitor acts. With reduced motion the button steps through the
        // moments the paper's figures show, and choosing a motion only shows its last frame.
        var frame = 0, lastTick = 0;
        var STEPS = [0, 2, 3.5, 3.8, LENGTH];
        function labelPlay() { play.textContent = reduced() ? 'Next frame' : frame ? 'Pause' : 'Play'; }
        function stop() {
            cancelAnimationFrame(frame);
            frame = 0;
            labelPlay();
        }
        function tick(now) {
            var wait = S.stage === 'film' && S.film === 'clip' ? 40 : 0; // the ray-cast clip runs at video rate
            if (now - lastTick >= wait) {
                S.t = Math.min(LENGTH, S.t + Math.min(now - lastTick, 100) / 1000);
                lastTick = now;
                draw();
            }
            if (S.t >= LENGTH) { stop(); return; }
            frame = requestAnimationFrame(tick);
        }
        function start() {
            if (S.t >= LENGTH) S.t = 0;
            lastTick = performance.now();
            frame = requestAnimationFrame(tick);
            labelPlay();
        }
        function autoplay() {
            if (reduced()) { S.t = LENGTH; draw(); } else start();
        }
        play.addEventListener('click', function () {
            if (reduced()) {
                S.t = STEPS.filter(function (s) { return s > S.t + 0.01; })[0] || 0;
                draw();
            } else if (frame) stop();
            else start();
        });
        document.addEventListener('visibilitychange', function () { if (document.hidden && frame) stop(); });

        // ——— controls ———
        function choose(name, then) {
            return function (value) {
                if (S[name] === value) return;
                stop();
                S[name] = value;
                if (then) then();
                else render();
            };
        }
        function restage() { // another clip or motion, seen at the current step
            go(S.stage);
        }
        var picks = {
            stage: function (value) { if (value !== S.stage) go(value); },
            layer: choose('layer', function () { if (S.layer === 'solids' && !S.turned && S.yaw === 0) S.yaw = -24; render(); }),
            clip: choose('clip', restage),
            event: choose('event', restage),
            look: choose('look', restage),
            film: choose('film')
        };
        each(root.querySelectorAll('[data-group]'), function (node) {
            var name = node.getAttribute('data-group');
            groups[name] = radios(node, picks[name]);
        });
        next.addEventListener('click', function () { nextStep().run(); });
        back.addEventListener('click', function () { go(STAGES[Math.max(0, STAGES.indexOf(S.stage) - 1)]); });

        dialTime.addEventListener('input', function () { stop(); S.t = Number(dialTime.value); draw(); });
        function turn(deg) {
            S.yaw = clamp(Math.round(deg), -60, 60);
            S.turned = true;
            draw();
        }
        dialYaw.addEventListener('input', function () { turn(Number(dialYaw.value)); });
        dialLine.addEventListener('input', function () { S.line = Number(dialLine.value); render(); });

        var drag = null;
        host.addEventListener('pointerdown', function (e) {
            if (dialYaw.disabled || e.button > 0) return;
            drag = { x: e.clientX, yaw: S.yaw };
            host.setPointerCapture(e.pointerId);
            host.classList.add('is-turning');
        });
        host.addEventListener('pointermove', function (e) {
            if (drag && e.clientX !== drag.x) turn(drag.yaw - (e.clientX - drag.x) * 110 / host.clientWidth);
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
            host.addEventListener(type, function () { drag = null; host.classList.remove('is-turning'); });
        });

        layout();
        render();
        narrow.addEventListener('change', function () { layout(); draw(); });
        motionQuery.addEventListener('change', function () { stop(); });
    }

    // ——— detector scores, read from the table ———
    function scores(root) {
        var LOW = 0.4, HIGH = 1, CHANCE = 0.5;
        var TEXT = {
            wild: 'Our lead over the best outside source, OF-Syn, is clear. Real clips still train a clearly better detector here.',
            indoor: 'A clear lead over the outside sources and over our own fixed rules. Real clips aren\'t clearly better on this test.',
            orall: 'Highest, but within noise of the strongest outside source. Everything sits close to guessing. There are no real breaches to train on, so there is no real-clip reference.',
            ormiss: 'A near miss is someone in the same role coming close to the same surface without a breach. Our lead over direct diffusion and our fixed rules is clear. Over the strongest outside source it\'s within noise.',
            push: 'Within noise of direct diffusion, and of real clips. Motion nearly solves this test by itself: an untrained frame difference already gets 0.891.'
        };
        var table = byId('scores-table'), list = byId('scores'), heads = Array.prototype.slice.call(table.querySelectorAll('thead th'));
        function at(v) { return (v - LOW) / (HIGH - LOW) * 100; }

        var rows = Array.prototype.map.call(table.querySelectorAll('tbody tr'), function (tr) {
            var li = document.createElement('li'), name = tr.cells[0].textContent;
            li.innerHTML = '<span class="name"></span><span class="lane" aria-hidden="true"><i class="chance" style="left:' + at(CHANCE) + '%"></i><i class="stem"></i><i class="dot"></i></span><span class="value"></span>';
            li.querySelector('.name').textContent = name;
            li.classList.toggle('is-ours', tr.classList.contains('ours'));
            li.classList.toggle('is-real', tr.hasAttribute('data-real'));
            list.appendChild(li);
            return { tr: tr, li: li };
        });
        var axis = document.createElement('li');
        axis.className = 'axis';
        axis.setAttribute('aria-hidden', 'true');
        axis.innerHTML = '<span class="name"></span><span class="lane"><span style="left:' + at(0.5) + '%">0.5, guessing</span><span style="left:' + at(0.75) + '%">0.75</span><span style="left:' + at(1) + '%">1</span></span><span class="value"></span>';
        list.appendChild(axis);

        function show(test) {
            var col = heads.map(function (th) { return th.getAttribute('data-test'); }).indexOf(test);
            select(test);
            rows.forEach(function (r) {
                var text = r.tr.cells[col].textContent, v = parseFloat(text), off = isNaN(v);
                r.li.classList.toggle('is-off', off);
                r.li.querySelector('.value').textContent = text;
                if (off) return;
                r.li.querySelector('.dot').style.left = at(v) + '%';
                r.li.querySelector('.stem').style.left = at(Math.min(v, CHANCE)) + '%';
                r.li.querySelector('.stem').style.width = Math.abs(at(v) - at(CHANCE)) + '%';
            });
            each(table.rows, function (tr) { each(tr.cells, function (cell, i) { cell.classList.toggle('is-on', i === col); }); });
            byId('score-readout').textContent = TEXT[test];
        }
        var select = radios(root.querySelector('[data-group]'), show);
        show('wild');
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
        var root = byId('event-explorer'), board = byId('score-explorer'), button = byId('copy-bibtex');
        if (root) explorer(root);
        if (board) scores(board);
        if (button) copyButton(button, byId('bibtex'), byId('copy-status'));
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
