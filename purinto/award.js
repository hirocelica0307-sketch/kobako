/* プリント＆カード工房 ── 賞状（しょうじょう）メーカー
   ------------------------------------------------------------------
   ・デザインは「かわいい」12しゅるい と「かっこいい」12しゅるい
   ・どれも カラー と 白黒 を えらべる（白黒は 絵も 白黒に なる）
   ・タイトル・賞の なまえ・なまえ・ぶん・日づけ・おくる 人 を じゆうに かえられる
   ・なまえを 1行に 1人ずつ 入れると、1人 1まいずつ できる
   わくは かたち（線・てん・しま・なみ）だけで つくり、
   絵は Fluent Emoji 3D（assets/emoji/）を つかう。
   1まい ＝ A4 たて（210×297mm）。SVG の 1 ＝ 1mm。
   ------------------------------------------------------------------ */
(function (root) {
    'use strict';
    const MAP = root.PURINTO_EMOJI || (typeof require !== 'undefined' ? (() => {
        try { const t = require('fs').readFileSync(require('path').join(__dirname, 'assets/emoji-map.js'), 'utf8'); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return {}; }
    })() : {});

    const n = v => +(+v).toFixed(2);
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    /* ---------- 書体 ---------- */
    const FONTS = {
        pop: { title: "'Mochiy Pop One','Zen Maru Gothic',sans-serif", tw: 400, body: "'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif", bw: 700 },
        formal: { title: "'Zen Old Mincho','Hiragino Mincho ProN','Yu Mincho',serif", tw: 900, body: "'Zen Old Mincho','Hiragino Mincho ProN','Yu Mincho',serif", bw: 700 },
        impact: { title: "'Dela Gothic One','Mochiy Pop One',sans-serif", tw: 400, body: "'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif", bw: 700 },
    };

    /* ---------- いろ ---------- */
    const MONO = { main: '#333333', sub: '#e6e6e6', accent: '#666666', bg: '#ffffff', title: '#222222', ink: '#222222', band: '#d9d9d9', gold: ['#555555', '#cfcfcf', '#555555'], rainbow: ['#555', '#777', '#999', '#aaa', '#888', '#666'] };
    const GOLD = ['#a8741a', '#f6d77a', '#b8862b'];

    /* ---------- きほんの かたち ---------- */
    const at = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => `${k}="${typeof v === 'number' ? n(v) : esc(v)}"`).join(' ');
    const rect = (x, y, w, h, o = {}) => `<rect ${at({ x, y, width: w, height: h, rx: o.r, fill: o.fill || 'none', stroke: o.stroke, 'stroke-width': o.sw, 'stroke-dasharray': o.dash, opacity: o.op })}/>`;
    const circ = (cx, cy, r, o = {}) => `<circle ${at({ cx, cy, r, fill: o.fill || 'none', stroke: o.stroke, 'stroke-width': o.sw, opacity: o.op })}/>`;
    const path = (d, o = {}) => `<path ${at({ d, fill: o.fill || 'none', stroke: o.stroke, 'stroke-width': o.sw, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': o.dash, opacity: o.op })}/>`;
    const poly = (pts, o = {}) => path('M' + pts.map(p => n(p[0]) + ',' + n(p[1])).join(' L') + ' Z', o);
    const line = (x1, y1, x2, y2, o = {}) => `<line ${at({ x1, y1, x2, y2, stroke: o.stroke || '#000', 'stroke-width': o.sw || 0.5, 'stroke-dasharray': o.dash, 'stroke-linecap': 'round' })}/>`;
    const diamond = (x, y, r, o) => poly([[x, y - r], [x + r, y], [x, y + r], [x - r, y]], o);

    /** えもじ の 3D の 絵（なければ なし） */
    function emo(ch, cx, cy, size, ctx) {
        const code = MAP[String(ch).replace(/️/g, '')];
        if (!code) return '';
        const im = `<image href="assets/emoji/${code}.webp" x="${n(cx - size / 2)}" y="${n(cy - size / 2)}" width="${n(size)}" height="${n(size)}"/>`;
        return ctx.mono ? `<g filter="url(#aw-gray)" data-gray="1">${im}</g>` : im;
    }

    /** 四角の まわりに そって なみ線 */
    function waveRect(x, y, w, h, amp, len, ph) {
        const P = 2 * (w + h);
        let d = '';
        for (let s = 0; s <= P; s += 1) {
            let px, py, nx, ny;
            if (s < w) { px = x + s; py = y; nx = 0; ny = -1; }
            else if (s < w + h) { px = x + w; py = y + s - w; nx = 1; ny = 0; }
            else if (s < 2 * w + h) { px = x + w - (s - w - h); py = y + h; nx = 0; ny = 1; }
            else { px = x; py = y + h - (s - 2 * w - h); nx = -1; ny = 0; }
            const o = amp * Math.sin(2 * Math.PI * s / len + ph);
            d += (d ? 'L' : 'M') + n(px + nx * o) + ',' + n(py + ny * o);
        }
        return d + 'Z';
    }
    /** 四角の へりに そって ならべる（えもじ・まる など） */
    function along(x, y, w, h, step, fn) {
        let s = '';
        const nx = Math.max(1, Math.round(w / step)), ny = Math.max(1, Math.round(h / step));
        for (let i = 0; i <= nx; i++) { s += fn(x + w * i / nx, y, i) + fn(x + w * i / nx, y + h, i + 1); }
        for (let j = 1; j < ny; j++) { s += fn(x, y + h * j / ny, j) + fn(x + w, y + h * j / ny, j + 1); }
        return s;
    }

    /* =================================================================
       わく（かたちだけ）
       ================================================================= */
    const FRAMES = {
        /* --- かわいい --- */
        scallop(p) {
            let s = '';
            s += along(10, 10, 190, 277, 9, (x, y) => circ(x, y, 5.2, { fill: p.sub, stroke: p.main, sw: 0.6 }));
            s += rect(10, 10, 190, 277, { r: 7, fill: '#fff', stroke: p.main, sw: 0.9 });
            s += rect(15.5, 15.5, 179, 266, { r: 5, stroke: p.accent, sw: 0.6, dash: '2.2 1.6' });
            return s;
        },
        dots(p) {
            let s = rect(7, 7, 196, 283, { r: 9, fill: p.sub, stroke: p.main, sw: 0.9 });
            for (let x = 13; x <= 197; x += 6.1) s += circ(x, 12, 1.5, { fill: p.main, op: 0.55 }) + circ(x, 285, 1.5, { fill: p.main, op: 0.55 });
            for (let y = 18.1; y <= 279; y += 6.1) s += circ(12, y, 1.5, { fill: p.main, op: 0.55 }) + circ(198, y, 1.5, { fill: p.main, op: 0.55 });
            s += rect(17, 17, 176, 263, { r: 6, fill: '#fff', stroke: p.main, sw: 0.8 });
            return s;
        },
        stripe(p, ctx) {
            let s = rect(7, 7, 196, 283, { r: 6, fill: `url(#aw-stripe-${ctx.key})`, stroke: p.main, sw: 0.9 });
            s += rect(17, 17, 176, 263, { r: 4, fill: '#fff', stroke: p.main, sw: 0.8 });
            s += rect(20, 20, 170, 257, { r: 3, stroke: p.accent, sw: 0.4, dash: '1.4 1.2' });
            return s;
        },
        stitch(p) {
            let s = rect(8, 8, 194, 281, { r: 12, fill: p.bg, stroke: p.main, sw: 2.4 });
            s += rect(13, 13, 184, 271, { r: 9, stroke: p.accent, sw: 0.7, dash: '2.4 1.8' });
            s += rect(18, 18, 174, 261, { r: 6, fill: '#fff', stroke: p.main, sw: 0.5 });
            return s;
        },
        wave(p) {
            let s = rect(7, 7, 196, 283, { r: 4, fill: p.bg });
            s += path(waveRect(13, 13, 184, 271, 2.2, 10, 0), { stroke: p.main, sw: 1.1 });
            s += path(waveRect(13, 13, 184, 271, 2.2, 10, Math.PI), { stroke: p.accent, sw: 0.7 });
            s += rect(19, 19, 172, 259, { r: 4, fill: '#fff', stroke: p.main, sw: 0.5 });
            return s;
        },
        rainbow(p, ctx) {
            const cols = ctx.mono ? MONO.rainbow : ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
            let s = rect(9, 9, 192, 279, { r: 10, fill: '#fff', stroke: p.main, sw: 1.2 });
            s += rect(13, 13, 184, 271, { r: 7, stroke: p.accent, sw: 0.5, dash: '1.6 1.4' });
            cols.forEach((c, i) => {
                const r = 72 - i * 5.2;
                s += path(`M${105 - r},66 A${r},${r} 0 0 1 ${105 + r},66`, { stroke: c, sw: 5.4 });
            });
            return s;
        },
        /* --- かっこいい --- */
        gold(p, ctx) {
            const g = `url(#aw-gold-${ctx.key})`;
            let s = rect(7, 7, 196, 283, { fill: p.bg });
            s += rect(8.5, 8.5, 193, 280, { stroke: g, sw: 3 });
            s += rect(13, 13, 184, 271, { stroke: g, sw: 0.7 });
            s += rect(16, 16, 178, 265, { fill: '#fff', stroke: p.main, sw: 1.1 });
            for (const [x, y] of [[16, 16], [194, 16], [16, 281], [194, 281]]) s += diamond(x, y, 5, { fill: g, stroke: p.main, sw: 0.5 }) + circ(x, y, 1.4, { fill: '#fff' });
            for (const [x, y] of [[105, 13], [105, 284], [13, 148.5], [197, 148.5]]) s += diamond(x, y, 3, { fill: g, stroke: p.main, sw: 0.4 });
            return s;
        },
        royal(p, ctx) {
            const g = `url(#aw-gold-${ctx.key})`;
            let s = rect(6, 6, 198, 285, { fill: p.main });
            s += rect(11, 11, 188, 275, { stroke: g, sw: 1.2 });
            s += rect(15, 15, 180, 267, { fill: '#fff', stroke: g, sw: 0.8 });
            s += rect(18.5, 18.5, 173, 260, { stroke: p.main, sw: 0.4 });
            for (const [x, y] of [[11, 11], [199, 11], [11, 286], [199, 286]]) s += diamond(x, y, 4.5, { fill: g, stroke: p.main, sw: 0.4 });
            return s;
        },
        flame(p, ctx) {
            let s = rect(7, 7, 196, 283, { r: 3, fill: '#fff', stroke: p.main, sw: 2 });
            s += rect(11, 11, 188, 275, { r: 2, stroke: p.accent, sw: 0.6 });
            s += rect(11, 232, 188, 54, { fill: `url(#aw-fire-${ctx.key})` });
            s += rect(11, 11, 188, 10, { fill: p.main });
            return s;
        },
        zigzag(p) {
            let s = rect(7, 7, 196, 283, { fill: '#fff', stroke: p.main, sw: 1.6 });
            for (const y of [10, 271]) {
                s += rect(10, y, 190, 16, { fill: p.sub });
                let d = `M10,${y + 12}`;
                for (let x = 10, k = 0; x < 200; x += 9.5, k++) d += ` L${n(x + 4.75)},${y + (k % 2 ? 12 : 4)}`;
                s += path(d + ` L200,${y + 8}`, { stroke: p.main, sw: 2.2 });
                s += line(10, y, 200, y, { stroke: p.main, sw: 0.8 }) + line(10, y + 16, 200, y + 16, { stroke: p.main, sw: 0.8 });
            }
            s += line(14, 30, 14, 267, { stroke: p.main, sw: 0.6 }) + line(196, 30, 196, 267, { stroke: p.main, sw: 0.6 });
            return s;
        },
        space(p, ctx) {
            let s = rect(7, 7, 196, 283, { r: 4, fill: '#fff', stroke: p.main, sw: 1.6 });
            s += rect(7, 7, 196, 62, { r: 4, fill: `url(#aw-sky-${ctx.key})` });
            const R = [[20, 18, 0.8], [40, 30, 0.5], [62, 14, 0.7], [150, 20, 0.6], [172, 36, 0.9], [190, 16, 0.5], [30, 52, 0.6], [186, 56, 0.6], [122, 13, 0.5], [86, 26, 0.4]];
            for (const [x, y, r] of R) s += circ(x, y, r, { fill: '#fff', op: 0.9 });
            s += rect(11, 73, 188, 213, { r: 2, stroke: p.accent, sw: 0.5, dash: '3 2' });
            return s;
        },
        spikes(p) {
            let s = rect(7, 7, 196, 283, { r: 3, fill: p.bg, stroke: p.main, sw: 1.4 });
            const T = (x, y, w, h, dir) => {
                let d = '';
                const k = Math.round((dir === 'h' ? w : h) / 9);
                for (let i = 0; i < k; i++) {
                    if (dir === 'h') { const a = x + w * i / k, b = x + w * (i + 1) / k; d += `M${n(a)},${y} L${n((a + b) / 2)},${n(y + h)} L${n(b)},${y} Z`; }
                    else { const a = y + h * i / k, b = y + h * (i + 1) / k; d += `M${x},${n(a)} L${n(x + w)},${n((a + b) / 2)} L${x},${n(b)} Z`; }
                }
                return d;
            };
            s += path(T(9, 9, 192, 6, 'h') + T(9, 288, 192, -6, 'h') + T(9, 15, 6, 267, 'v') + T(201, 15, -6, 267, 'v'), { fill: p.main });
            s += rect(18, 18, 174, 261, { r: 2, fill: '#fff', stroke: p.main, sw: 0.9 });
            return s;
        },
        sash(p) {
            let s = rect(7, 7, 196, 283, { fill: '#fff', stroke: p.main, sw: 1.4 });
            s += poly([[7, 7], [62, 7], [7, 62]], { fill: p.main }) + poly([[70, 7], [79, 7], [7, 79], [7, 70]], { fill: p.accent });
            s += poly([[203, 290], [148, 290], [203, 235]], { fill: p.main }) + poly([[140, 290], [131, 290], [203, 218], [203, 227]], { fill: p.accent });
            s += rect(12, 12, 186, 273, { stroke: p.main, sw: 0.5 });
            return s;
        },
        seigaiha(p, ctx) {
            let s = rect(7, 7, 196, 283, { fill: '#fff', stroke: p.main, sw: 1.6 });
            s += rect(10, 10, 190, 20, { fill: `url(#aw-wave-${ctx.key})`, stroke: p.main, sw: 0.6 });
            s += rect(10, 267, 190, 20, { fill: `url(#aw-wave-${ctx.key})`, stroke: p.main, sw: 0.6 });
            s += rect(13, 33, 184, 231, { stroke: p.accent, sw: 0.5 });
            return s;
        },
        cut(p) {
            const oct = (i, c) => [[7 + i + c, 7 + i], [203 - i - c, 7 + i], [203 - i, 7 + i + c], [203 - i, 290 - i - c], [203 - i - c, 290 - i], [7 + i + c, 290 - i], [7 + i, 290 - i - c], [7 + i, 7 + i + c]];
            let s = poly(oct(0, 16), { fill: p.main });
            s += poly(oct(5, 14), { fill: '#fff', stroke: p.accent, sw: 0.8 });
            s += poly(oct(9, 12), { stroke: p.main, sw: 0.4 });
            for (const [x, y] of [[105, 9.5], [105, 287.5]]) s += diamond(x, y, 2.4, { fill: p.accent });
            return s;
        },
        checker(p) {
            let s = rect(7, 7, 196, 283, { fill: '#fff', stroke: p.main, sw: 1.4 });
            for (const y0 of [10, 274]) for (let r = 0; r < 2; r++) for (let c = 0; c < 29; c++) {
                if ((r + c) % 2) s += rect(10 + c * 6.55, y0 + r * 6.5, 6.55, 6.5, { fill: p.main });
            }
            s += rect(10, 10, 190, 13, { stroke: p.main, sw: 0.5 }) + rect(10, 274, 190, 13, { stroke: p.main, sw: 0.5 });
            s += line(13, 27, 13, 270, { stroke: p.accent, sw: 1.2 }) + line(197, 27, 197, 270, { stroke: p.accent, sw: 1.2 });
            return s;
        },
        burst(p, ctx) {
            let s = rect(7, 7, 196, 283, { fill: '#fff', stroke: `url(#aw-gold-${ctx.key})`, sw: 2.6 });
            s += rect(12, 12, 186, 273, { stroke: p.main, sw: 0.6 });
            let d = '';
            for (let i = 0; i < 24; i++) {
                const a1 = (i / 24) * Math.PI * 2, a2 = ((i + 0.5) / 24) * Math.PI * 2;
                d += `M105,46 L${n(105 + 110 * Math.cos(a1))},${n(46 + 110 * Math.sin(a1))} L${n(105 + 110 * Math.cos(a2))},${n(46 + 110 * Math.sin(a2))} Z`;
            }
            s += `<g clip-path="url(#aw-top-${ctx.key})">${path(d, { fill: p.sub })}</g>`;
            return s;
        },
        chevron(p) {
            let s = rect(7, 7, 196, 283, { fill: '#fff', stroke: p.main, sw: 1.2 });
            s += rect(11, 11, 188, 275, { stroke: p.main, sw: 2.2 });
            s += rect(15, 15, 180, 267, { stroke: p.accent, sw: 0.5 });
            for (const [x, y, sx, sy] of [[15, 15, 1, 1], [195, 15, -1, 1], [15, 282, 1, -1], [195, 282, -1, -1]]) {
                for (let k = 0; k < 3; k++) {
                    const o = 6 + k * 5;
                    s += path(`M${x + sx * o},${y} L${x + sx * o},${y + sy * o} L${x},${y + sy * o}`, { stroke: k === 1 ? p.accent : p.main, sw: 1.4 });
                }
            }
            return s;
        },
    };

    /* =================================================================
       デザイン
         hero：上の 大きな 絵 ／ corners：4すみ ／ row：下に ならべる 絵
         ring：わくに そって ならべる 絵 ／ bottom：文字の 下はし
       ================================================================= */
    const P = (main, sub, accent, bg, title, ink) => ({ main, sub, accent, bg, title, ink: ink || '#3a2a20' });
    const DESIGNS = [
        { id: 'sakura', style: 'cute', name: 'さくら', frame: 'scallop', font: 'pop', pal: P('#e86a92', '#ffd6e4', '#f39ab6', '#fff5f8', '#e5487d'), hero: '🏅', corners: ['🌸', '🌸', '🌸', '🌸'] },
        { id: 'ribbon', style: 'cute', name: 'リボン', frame: 'stripe', font: 'pop', pal: P('#e0475f', '#ffd9de', '#f38599', '#fff4f5', '#d93654'), hero: '🎀', banner: true },
        { id: 'kirakira', style: 'cute', name: 'きらきら ほし', frame: 'dots', font: 'pop', pal: P('#f0a400', '#fff0b8', '#ffc93c', '#fffbea', '#e08a00'), hero: '🏆', ring: ['⭐', '🌟'], ringStep: 30 },
        { id: 'doubutsu', style: 'cute', name: 'どうぶつ なかよし', frame: 'stitch', font: 'pop', pal: P('#c47a3a', '#ffe3c4', '#e7a15f', '#fff7ee', '#b8622a'), hero: '🏅', row: ['🐶', '🐱', '🐰', '🐻', '🐼', '🐨'], bottom: 238 },
        { id: 'sweets', style: 'cute', name: 'スイーツ', frame: 'scallop', font: 'pop', pal: P('#3fb6a8', '#c9f2ec', '#f48fb1', '#f2fffd', '#e2588c'), hero: '🏅', corners: ['🍰', '🧁', '🍩', '🍭'] },
        { id: 'niji', style: 'cute', name: 'にじ', frame: 'rainbow', font: 'pop', pal: P('#5aa9e6', '#dff0ff', '#9ccfff', '#fff', '#3d8bd4'), corners2: ['☁', '☁'], heroAt: [105, 52, 26], hero: '🏅' },
        { id: 'umi', style: 'cute', name: 'うみ', frame: 'wave', font: 'pop', pal: P('#2f8fd1', '#d4ecff', '#6cc3f0', '#f1f9ff', '#1f7cc0'), hero: '🏅', row: ['🐬', '🐟', '🐳', '🐙', '🦀', '🐡'], bottom: 238 },
        { id: 'mori', style: 'cute', name: 'もりの なかま', frame: 'dots', font: 'pop', pal: P('#4c9a4a', '#dff2d8', '#8ccf7e', '#f6fff2', '#3f8a3d'), hero: '🏆', corners: ['🍀', '🍀', '🍄', '🍄'], row: ['🐿', '🦉', '🌳', '🦊', '🐿'], bottom: 238 },
        { id: 'heart', style: 'cute', name: 'ハート', frame: 'stitch', font: 'pop', pal: P('#e2557a', '#ffe0ea', '#ff8fb0', '#fff5f8', '#d8406a'), hero: '🏅', ring: ['💖'], ringStep: 32 },
        { id: 'hana', style: 'cute', name: 'おはなばたけ', frame: 'stripe', font: 'pop', pal: P('#7ab648', '#eaf7d4', '#f6c445', '#fbfff4', '#5d9a2e'), hero: '🏅', row: ['🌷', '🌻', '🌼', '🌷', '🌻', '🌼'], bottom: 238 },
        { id: 'yozora', style: 'cute', name: 'ほしぞら', frame: 'dots', font: 'pop', pal: P('#6c5ccf', '#e4ddff', '#a99cf2', '#f8f6ff', '#5a49c2'), hero: '🏆', corners: ['🌙', '⭐', '⭐', '🌟'] },
        { id: 'fuusen', style: 'cute', name: 'ふうせん', frame: 'wave', font: 'pop', pal: P('#f07a3a', '#ffe1cf', '#ffb36b', '#fff7f1', '#e5622a'), hero: '🏅', corners: ['🎈', '🎈', '🎁', '🎈'] },

        { id: 'gold', style: 'cool', name: 'ゴールド', frame: 'gold', font: 'formal', pal: P('#5a3e12', '#f7e7b5', '#c9a23c', '#fffdf6', 'GOLD', '#2a1f10'), hero: '🏆', formal: true },
        { id: 'royal', style: 'cool', name: 'ロイヤル', frame: 'royal', font: 'formal', pal: P('#1d2f6f', '#dfe6ff', '#c9a23c', '#fff', '#1d2f6f', '#1b2340'), hero: '🏅', formal: true },
        { id: 'honoo', style: 'cool', name: 'ほのお', frame: 'flame', font: 'impact', pal: P('#b3261e', '#ffd8c2', '#ff8a3d', '#fff', '#c62a1e', '#2b1a14'), hero: '🏆', row: ['🔥', '🔥', '🔥', '🔥', '🔥', '🔥', '🔥'], rowY: 262, bottom: 228 },
        { id: 'inazuma', style: 'cool', name: 'いなずま', frame: 'zigzag', font: 'impact', pal: P('#1f1f1f', '#ffd43b', '#f59f00', '#fff', '#1f1f1f', '#1f1f1f'), hero: '🏅', corners: ['⚡', '⚡', null, null], cornerIn: 30, cornerY: [44, 44] },
        { id: 'uchu', style: 'cool', name: 'うちゅう', frame: 'space', font: 'impact', pal: P('#1b2a5a', '#cfd8ff', '#5c7cfa', '#fff', '#1b2a5a', '#1b2340'), hero: '🚀', heroAt: [105, 38, 30], extra: [['🌕', 30, 38, 16], ['⭐', 180, 34, 10]] },
        { id: 'kyoryu', style: 'cool', name: 'きょうりゅう', frame: 'spikes', font: 'impact', pal: P('#2f6b2f', '#e3f2d9', '#7bb661', '#f7fbf3', '#245524', '#1d2a1a'), hero: '🦖', corners: ['🌋', '🌿', '🌿', '🌋'] },
        { id: 'sports', style: 'cool', name: 'スポーツ', frame: 'sash', font: 'impact', pal: P('#1c4fb8', '#dbe6ff', '#e03131', '#fff', '#1c4fb8', '#14213d'), hero: '🏅', row: ['⚽', '🏀', '🏃', '🏊'], rowSpan: [18, 128], bottom: 238 },
        { id: 'ninja', style: 'cool', name: 'にんじゃ', frame: 'cut', font: 'formal', pal: P('#262b4a', '#e6e8f5', '#8a2b2b', '#fff', '#262b4a', '#1a1d33'), hero: '🥷', formal: true },
        { id: 'wa', style: 'cool', name: '和（せいがいは）', frame: 'seigaiha', font: 'formal', pal: P('#8f1d1d', '#f6e3d4', '#c9a23c', '#fff', '#8f1d1d', '#2a1a14'), hero: '🏅', formal: true, corners: ['🌸', '🌸', null, null], cornerIn: 26, cornerY: [46, 46] },
        { id: 'race', style: 'cool', name: 'レース', frame: 'checker', font: 'impact', pal: P('#1f1f1f', '#eeeeee', '#e03131', '#fff', '#e03131', '#1f1f1f'), hero: '🏆', corners: ['🏁', '🏁', null, null], cornerIn: 28, cornerY: [42, 42] },
        { id: 'lion', style: 'cool', name: 'ライオン', frame: 'burst', font: 'impact', pal: P('#8a5a12', '#fff1cc', '#e8a33a', '#fff', '#b06d0a', '#2a1f10'), hero: '🦁', heroAt: [105, 46, 38] },
        { id: 'eagle', style: 'cool', name: 'イーグル', frame: 'chevron', font: 'formal', pal: P('#24476b', '#dde9f5', '#4f86c6', '#fff', '#24476b', '#16283d'), hero: '🦅', formal: true },
    ];
    // 絵が assets に ない ものは つかわない
    DESIGNS.forEach(d => {
        const ok = ch => !!MAP[String(ch).replace(/️/g, '')];
        for (const k of ['corners', 'corners2']) if (d[k]) d[k] = d[k].map(c => ok(c) ? c : null);
        for (const k of ['row', 'ring']) if (d[k]) d[k] = d[k].filter(ok);
        if (d.hero && !ok(d.hero)) d.hero = '🏅';
        if (d.extra) d.extra = d.extra.filter(e => ok(e[0]));
    });

    /* =================================================================
       ことば（えらぶ だけで 入る ぶん）
       ================================================================= */
    const TITLES = ['しょうじょう', '賞状', '表彰状', 'かんしゃじょう', '感謝状', 'ごうかくしょう', 'にんていしょう'];
    const HONOR = [['さん', 'さん'], ['くん', 'くん'], ['様', '様'], ['殿', '殿'], ['', '（なし）']];
    const PRESETS = [
        { k: 'ganbari', name: 'がんばったで賞', body: 'あなたは いつも さいごまで あきらめずに がんばりました。そのがんばりを たたえて ここに しょうします。' },
        { k: 'doryoku', name: '努力賞', body: 'あなたは 日々の学習に 粘り強く取り組み、大きく成長しました。その努力を称え、ここに表彰します。' },
        { k: 'nikoniko', name: 'にこにこ賞', body: 'あなたは いつも えがおで みんなを げんきに してくれました。すてきな えがおに ありがとう。' },
        { k: 'arigato', name: 'ありがとう賞', body: 'あなたは クラスの ために すすんで はたらいて くれました。みんなの かんしゃの きもちを こめて おくります。' },
        { k: 'aisatsu', name: 'あいさつ名人賞', body: 'あなたは 毎日 げんきな こえで あいさつを して、みんなを えがおに しました。' },
        { k: 'yasashisa', name: 'やさしさ賞', body: 'あなたは こまっている ともだちに いつも やさしく こえを かけて くれました。' },
        { k: 'nawa', name: 'なわとび名人賞', body: 'あなたは なわとびの れんしゅうを がんばり、たくさんの わざが できるように なりました。' },
        { k: 'kuku', name: '九九マスター賞', body: 'あなたは 九九の れんしゅうを がんばり、ぜんぶの だんを すらすら いえるように なりました。' },
        { k: 'dokusho', name: '読書チャンピオン賞', body: 'あなたは たくさんの 本を よみ、ことばの せかいを ひろげました。これからも 本と なかよく してね。' },
        { k: 'kanji', name: '漢字はかせ賞', body: 'あなたは 漢字の 学習に こつこつ 取り組み、たくさんの 漢字を 書けるように なりました。' },
        { k: 'keisan', name: '計算名人賞', body: 'あなたは 計算の れんしゅうを がんばり、はやく 正しく 計算できるように なりました。' },
        { k: 'kakari', name: 'かかり活動MVP', body: 'あなたは かかりの しごとを せきにんを もって やりとげ、クラスを ささえて くれました。' },
        { k: 'happyou', name: 'はっぴょう名人賞', body: 'あなたは 大きな こえで 自分の 考えを はっぴょうし、みんなの 学びを ふかめて くれました。' },
        { k: 'undoukai', name: '運動会MVP', body: 'あなたは 運動会で 力いっぱい がんばり、みんなに 大きな ゆうきを くれました。' },
        { k: 'yuushou', name: '優勝', body: 'あなたたちは 力を 合わせて 最後まで たたかい、みごと 優勝しました。その健闘を たたえます。' },
        { k: 'kaikin', name: '皆勤賞', body: 'あなたは 1年間 1日も 休まず 元気に 登校しました。その がんばりを 称え、ここに 表彰します。' },
        { k: 'challenge', name: 'チャレンジ賞', body: 'あなたは むずかしい ことにも すすんで チャレンジしました。その ゆうきを たたえます。' },
        { k: 'free', name: '', body: '' },
    ];

    function reiwa(d = new Date()) { return `令和${d.getFullYear() - 2018}年${d.getMonth() + 1}月${d.getDate()}日`; }
    const BLANK_DATE = '令和　　年　　月　　日';

    function defaults() {
        const p = PRESETS[0];
        return { title: 'しょうじょう', award: p.name, preset: p.k, names: '', honor: 'さん', body: p.body, date: reiwa(), from: '' };
    }

    /* =================================================================
       文字の ならべかた
       ================================================================= */
    let CV = null;
    try { CV = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null; } catch (e) { CV = null; }
    function cw(ch) {
        if (ch === ' ') return 0.32;
        if (/[\x21-\x7e]/.test(ch)) return 0.6;
        if (/[｡-ﾟ]/.test(ch)) return 0.5;
        return 1;
    }
    /** ことばの はば（mm）。ブラウザで はかれる ときは はかる */
    function width(s, size, font, weight) {
        if (CV) {
            CV.font = `${weight || 700} 100px ${font}`;
            const w = CV.measureText(s).width / 100;
            const est = [...s].reduce((a, c) => a + cw(c), 0);
            return Math.max(w, est * 0.92) * size;
        }
        return [...s].reduce((a, c) => a + cw(c), 0) * size;
    }
    const NOHEAD = /[、。，．・：；？！ゝゞー〜）」』】ぁぃぅぇぉっゃゅょァィゥェォッャュョ）\)]/;
    /** ぶんを はばで おりかえす（スペース・句読点の あとで きれいに） */
    function wrapText(text, size, maxW, font, weight) {
        const out = [];
        for (const para of String(text).split(/\n/)) {
            let cur = '', lastSp = -1;
            const chars = [...para];
            for (let i = 0; i < chars.length; i++) {
                const ch = chars[i];
                const next = cur + ch;
                if (cur && width(next, size, font, weight) > maxW && !NOHEAD.test(ch)) {
                    if (lastSp > cur.length * 0.45) {
                        out.push(cur.slice(0, lastSp).trimEnd());
                        cur = cur.slice(lastSp).trimStart() + ch;
                    } else { out.push(cur.trimEnd()); cur = ch === ' ' ? '' : ch; }
                    lastSp = -1;
                } else cur = next;
                if (ch === ' ' || ch === '　' || /[、。]/.test(ch)) lastSp = cur.length;
            }
            out.push(cur.trim());
        }
        while (out.length > 1 && !out[out.length - 1]) out.pop();
        return out;
    }

    function text(x, y, s, o) {
        const a = { x, y, 'font-size': o.size, 'font-family': o.font, 'font-weight': o.weight || 700, fill: o.fill || '#222', 'text-anchor': o.anchor || 'middle', 'letter-spacing': o.ls, 'data-oxc': o.oxc, stroke: o.stroke, 'stroke-width': o.sw, 'paint-order': o.stroke ? 'stroke' : undefined, 'stroke-linejoin': o.stroke ? 'round' : undefined };
        return `<text ${at(a)}>${esc(String(s).replace(/ /g, ' '))}</text>`;
    }

    /* =================================================================
       1まい かく
       ================================================================= */
    function defs(p, ctx, d) {
        const g = ctx.mono ? MONO.gold : GOLD;
        let s = `<filter id="aw-gray"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.08" intercept="0.04"/><feFuncG type="linear" slope="1.08" intercept="0.04"/><feFuncB type="linear" slope="1.08" intercept="0.04"/></feComponentTransfer></filter>`;
        s += `<linearGradient id="aw-gold-${ctx.key}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset=".5" stop-color="${g[1]}"/><stop offset="1" stop-color="${g[2]}"/></linearGradient>`;
        s += `<pattern id="aw-stripe-${ctx.key}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${p.sub}"/><rect width="3" height="6" fill="${ctx.mono ? '#bdbdbd' : p.accent}" opacity=".55"/></pattern>`;
        s += `<linearGradient id="aw-fire-${ctx.key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ctx.mono ? '#fff' : '#fff'}" stop-opacity="0"/><stop offset=".55" stop-color="${ctx.mono ? '#bbb' : '#ffb347'}"/><stop offset="1" stop-color="${ctx.mono ? '#777' : '#e8431e'}"/></linearGradient>`;
        s += `<linearGradient id="aw-sky-${ctx.key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ctx.mono ? '#444' : '#0f1a44'}"/><stop offset="1" stop-color="${ctx.mono ? '#888' : '#3b4fb8'}"/></linearGradient>`;
        s += `<pattern id="aw-wave-${ctx.key}" width="12" height="6" patternUnits="userSpaceOnUse"><rect width="12" height="6" fill="${p.sub}"/>${[0, 12].map(cx => [5.6, 4, 2.4].map((r, i) => circ(cx, 6, r, { fill: i % 2 ? p.sub : '#fff', stroke: p.main, sw: 0.35 })).join('')).join('')}${[5.6, 4, 2.4].map((r, i) => circ(6, 9, r, { fill: i % 2 ? p.sub : '#fff', stroke: p.main, sw: 0.35 })).join('')}</pattern>`;
        s += `<clipPath id="aw-top-${ctx.key}"><rect x="12" y="12" width="186" height="76"/></clipPath>`;
        return `<defs>${s}</defs>`;
    }

    /**
     * d：デザイン ／ f：ことば（defaults() の かたち） ／ name：この 1まいの なまえ
     * opt：{ mono:true|false }
     */
    function render(d, f, name, opt = {}) {
        const mono = !!opt.mono;
        const ctx = { mono, key: d.id + (mono ? '-m' : '-c') };
        const pal = mono ? { ...MONO } : { ...d.pal };
        const goldTitle = d.pal.title === 'GOLD';
        if (goldTitle && !mono) pal.title = '#8a5a12';
        const F = FONTS[d.font];
        let s = defs(pal, ctx, d);
        s += FRAMES[d.frame](pal, ctx, d);

        /* 絵 */
        const bottom = d.bottom || 258;
        if (d.hero) {
            const [hx, hy, hs] = d.heroAt || [105, 44, 34];
            s += emo(d.hero, hx, hy, hs, ctx);
        }
        if (d.corners) {
            const ci = d.cornerIn || 27, [cy1, cy2] = d.cornerY || [ci, 297 - ci];
            const pos = [[ci, cy1], [210 - ci, cy1], [ci, cy2], [210 - ci, cy2]];
            d.corners.forEach((c, i) => { if (c) s += emo(c, pos[i][0], pos[i][1], 18, ctx); });
        }
        if (d.corners2) s += emo(d.corners2[0], 33, 64, 20, ctx) + emo(d.corners2[1], 177, 64, 20, ctx);
        if (d.ring) {
            const st = d.ringStep || 30;
            s += along(13, 13, 184, 271, st, (x, y, i) => emo(d.ring[i % d.ring.length], x, y, 10, ctx));
        }
        if (d.row) {
            const y = d.rowY || 266, k = d.row.length, [rx, rw] = d.rowSpan || [21, 168], gap = rw / k;
            d.row.forEach((c, i) => { if (c) s += emo(c, rx + gap * (i + 0.5), y, Math.min(22, gap * 0.92), ctx); });
        }
        if (d.extra) for (const [c, x, y, sz] of d.extra) s += emo(c, x, y, sz, ctx);

        /* 文字 */
        const ink = pal.ink, tcol = pal.title;
        const title = String(f.title || '').trim();
        const tY = d.heroAt ? Math.max(90, d.heroAt[1] + d.heroAt[2] / 2 + 26) : 92;
        if (title) {
            const len = [...title].length;
            const ls = d.formal ? Math.max(0, Math.min(8, (120 - len * 18) / Math.max(1, len - 1))) : 0;
            const size = Math.min(d.formal ? 20 : 19, 156 / Math.max(1, width(title, 1, F.title, F.tw) + (ls / 19) * (len - 1)));
            if (d.banner) {
                const bw = Math.min(180, width(title, size, F.title, F.tw) + 34), bx = 105 - bw / 2, by = tY - size * 0.95, bh = size * 1.35;
                s += poly([[bx - 10, by + 4], [bx + 4, by + 4], [bx + 4, by + bh + 4], [bx - 10, by + bh + 4], [bx - 4, by + bh / 2 + 4]], { fill: pal.accent });
                s += poly([[bx + bw + 10, by + 4], [bx + bw - 4, by + 4], [bx + bw - 4, by + bh + 4], [bx + bw + 10, by + bh + 4], [bx + bw + 4, by + bh / 2 + 4]], { fill: pal.accent });
                s += rect(bx, by, bw, bh, { r: 2, fill: pal.main });
                s += text(105, tY, title, { size, font: F.title, weight: F.tw, fill: '#fff' });
            } else if (d.font === 'pop') {
                s += text(105, tY, title, { size, font: F.title, weight: F.tw, fill: tcol, stroke: '#fff', sw: size * 0.14 });
            } else {
                const gold = goldTitle && !mono;
                s += text(105, tY, title, { size, font: F.title, weight: F.tw, fill: gold ? `url(#aw-gold-${ctx.key})` : tcol, ls: ls ? n(ls) : undefined, oxc: gold ? '#8a5a12' : undefined, stroke: gold ? '#6b4a10' : undefined, sw: gold ? 0.25 : undefined });
            }
        }
        let y = tY + 19;
        const award = String(f.award || '').trim();
        if (award) {
            const size = Math.min(9.5, 160 / Math.max(1, width(award, 1, F.title, F.tw)));
            s += text(105, y, award, { size, font: d.font === 'formal' ? F.title : F.title, weight: F.tw, fill: d.font === 'pop' ? pal.main : ink });
            y += 8;
        }
        /* なまえ */
        const ny = y + 24;
        const honor = f.honor || '';
        const nm = String(name || '').trim();
        const hs = 7;
        s += line(40, ny + 3, 170, ny + 3, { stroke: d.font === 'pop' ? pal.accent : ink, sw: 0.5 });
        if (nm) {
            const size = Math.min(13, 118 / Math.max(1, width(nm, 1, F.body, 700)));
            s += text(105 - (honor ? width(honor, hs, F.body, 700) / 2 + 2 : 0), ny, nm, { size, font: F.body, weight: 700, fill: ink });
            if (honor) s += text(105 + width(nm, size, F.body, 700) / 2 + 2 - width(honor, hs, F.body, 700) / 2 + 2, ny, honor, { size: hs, font: F.body, weight: 700, fill: ink, anchor: 'start' });
        } else if (honor) s += text(172, ny, honor, { size: hs, font: F.body, weight: 700, fill: ink, anchor: 'end' });

        /* ぶん */
        const body = String(f.body || '').trim();
        const dateY = bottom - 14, fromY = bottom - 2;
        const top = ny + 18, room = dateY - 10 - top;
        if (body) {
            let size = 7.6, lines;
            for (; size >= 3.6; size -= 0.2) {
                lines = wrapText(body, size, d.formal ? 146 : 150, F.body, F.bw);
                if (lines.length * size * 1.75 <= room) break;
            }
            const lh = size * 1.75;
            const startY = top + size + Math.max(0, (room - lines.length * lh) / 2);
            const anchor = d.formal ? 'start' : 'middle', x = d.formal ? 32 : 105;
            s += `<g data-oxg="${d.formal ? 'l' : 'c'}">${lines.map((l, i) => text(x, startY + i * lh, l, { size, font: F.body, weight: F.bw, fill: ink, anchor })).join('')}</g>`;
        }
        /* 日づけ・おくる 人 */
        if (f.date) s += text(d.formal ? 32 : 178, dateY, f.date, { size: 5, font: F.body, weight: F.bw, fill: ink, anchor: d.formal ? 'start' : 'end' });
        if (f.from) {
            const size = Math.min(6, 150 / Math.max(1, width(f.from, 1, F.body, F.bw)));
            s += text(178, fromY + 2, f.from, { size, font: F.body, weight: F.bw, fill: ink, anchor: 'end' });
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm"><rect width="210" height="297" fill="#fff"/>${s}</svg>`;
    }

    /** なまえの らん → 1まいずつの なまえ（からなら 1まい、書きこみ用） */
    const namesOf = f => { const a = String(f.names || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean); return a.length ? a.slice(0, 60) : ['']; };

    const api = { DESIGNS, PRESETS, TITLES, HONOR, FRAMES, render, defaults, namesOf, wrapText, reiwa, BLANK_DATE };
    root.PurintoAward = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
