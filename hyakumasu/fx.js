/* 九九 百マス ── チャレンジ合格の 演出（見た目だけ。音は 出さない）
   ------------------------------------------------------------------
   ドパ九九（dopa-kuku/）の 演出と おなじ しくみを、この フォルダーの 中だけで 作りなおした もの。
   - canvas 1まいに 紙吹雪・光の 粒・光の 輪（衝撃波）・花火 を かく
   - 帯（カットイン）・暗転・虹の 広がり・はんこ は HTML と CSS（index.html の .fx-*）
   ステージが すすむほど はでに なる（lvl 1〜6。6 は 100マス クリア）。
   安全の きまり：画面ぜんたいの 強い 明滅は しない（暗転は 1回だけ）。粒子は 同時に 900こ まで。
   「視差効果を減らす」が オンの 端末では 粒子を へらし、ゆれを 出さない。
   ------------------------------------------------------------------ */
(function (root) {
    'use strict';
    const LIMIT = 900;
    const CONFETTI = ['#ff3b6b', '#ffb300', '#ffe14d', '#34d27b', '#29b6ff', '#7c5cff', '#ff5ce1', '#ffffff'];
    const GOLD = ['#fff4b0', '#ffe066', '#ffd23f', '#f5b700', '#e09a00', '#fffbe6'];
    const RAINBOW = ['#ff2d6f', '#ff9d00', '#ffe600', '#2be07a', '#00b7ff', '#7a4dff', '#ff2dd2'];
    const calm = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cv = null, cx = null, W = 0, H = 0, dpr = 1, list = [], raf = 0, last = 0, timers = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));

    /* 光の 粒は 先に かいた ぼかし玉を はる（shadowBlur は おもい） */
    const sprites = {};
    function glow(color) {
        if (sprites[color]) return sprites[color];
        const s = document.createElement('canvas');
        s.width = s.height = 64;
        const g = s.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        return (sprites[color] = s);
    }
    const hue = h => `hsl(${(Math.round(h / 30) * 30) % 360},100%,66%)`;

    function init(canvas) {
        if (cv === canvas) { resize(); return; }
        cv = canvas; cx = cv.getContext('2d');
        resize(); root.addEventListener('resize', resize);
    }
    function resize() {
        if (!cv) return;
        dpr = Math.min(root.devicePixelRatio || 1, 1.25);
        W = root.innerWidth; H = root.innerHeight;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    const n = c => Math.max(1, Math.round(c * (calm() ? 0.3 : 1)));
    function add(p) { if (list.length >= LIMIT) return false; list.push(p); run(); return true; }

    /* ---------- 出す ---------- */
    /** 紙吹雪：x,y が あれば そこから ふきあげる。なければ 上から ふらせる */
    function confetti(o) {
        o = o || {};
        const colors = o.colors || (o.gold ? GOLD : CONFETTI);
        for (let i = 0, c = n(o.count || 40); i < c; i++) {
            const burst = o.x != null, a = burst ? rnd(-Math.PI * 0.85, -Math.PI * 0.15) : 0, sp = burst ? rnd(420, 950) * (o.power || 1) : 0, sz = rnd(7, 13);
            if (!add({ k: 'c', x: burst ? o.x + rnd(-(o.spread || 40), o.spread || 40) : rnd(0, W), y: burst ? o.y : rnd(-H * 0.4, -10),
                vx: burst ? Math.cos(a) * sp : rnd(-60, 60), vy: burst ? Math.sin(a) * sp : rnd(80, 260), g: 620, drag: 1.9,
                w: sz, h: sz * rnd(0.45, 0.7), rot: rnd(0, 6.28), vr: rnd(-9, 9), fl: rnd(0, 6.28), vf: rnd(7, 14),
                life: 0, max: o.life || rnd(2.2, 3.4), color: pick(colors) })) break;
        }
    }
    /** きらきら（光の 粒が まわりに とぶ） */
    function stars(o) {
        for (let i = 0, c = n(o.count || 14); i < c; i++) {
            const a = rnd(0, Math.PI * 2), sp = rnd(160, 520);
            if (!add({ k: 'k', x: o.x, y: o.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 120, drag: 2.4, size: rnd(16, 30), life: 0, max: rnd(0.6, 1.1), color: o.color || pick(['#ffe14d', '#ffffff', '#7cf3ff']) })) break;
        }
    }
    /** 光の 輪（衝撃波） */
    function shockwave(o) {
        add({ k: 'w', x: o.x, y: o.y, life: 0, max: o.life || 0.6, r0: o.r0 || 40, r1: o.r1 || 500, lw: o.width || 14, color: o.color || '#ffffff', vx: 0, vy: 0, g: 0, drag: 0 });
    }
    /** 花火：下から 上がって ひらく（peony：まるく／ring：輪／willow：金の しだれ柳） */
    function firework(o) {
        o = o || {};
        const tx = o.x != null ? o.x : rnd(W * 0.12, W * 0.88), ty = o.y != null ? o.y : rnd(H * 0.12, H * 0.42);
        const h = o.hue != null ? o.hue : rnd(0, 360);
        add({ k: 'r', x: tx + rnd(-30, 30), y: H + 10, sx: tx + rnd(-30, 30), sy: H + 10, tx, ty, life: 0, max: 0.36, vx: 0, vy: 0, g: 0, drag: 0,
            color: o.gold || o.type === 'willow' ? '#ffd23f' : hue(h), h, type: o.type || 'peony', gold: !!o.gold || o.type === 'willow', sparks: o.sparks || 46 });
    }
    function explode(p) {
        const c = n(p.type === 'willow' ? 60 : p.sparks), ring = p.type === 'ring', willow = p.type === 'willow';
        for (let i = 0; i < c; i++) {
            const a = ring ? (i / c) * Math.PI * 2 : rnd(0, Math.PI * 2), sp = ring ? 330 : rnd(90, 420) * (willow ? 0.75 : 1);
            add({ k: 'k', x: p.tx, y: p.ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: willow ? 90 : 160, drag: willow ? 1.3 : 2.1,
                size: rnd(14, 24), life: 0, max: willow ? rnd(1.8, 2.6) : rnd(0.9, 1.4), color: p.gold ? pick(GOLD) : (Math.random() < 0.25 ? '#ffffff' : p.color), tail: willow });
        }
        shockwave({ x: p.tx, y: p.ty, r0: 10, r1: 130, width: 6, color: p.color, life: 0.4 });
    }

    /* ---------- うごかす ---------- */
    function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
    function step(t) {
        /* rAF の 時こくが 少し 前に なる ことが あるので、マイナスに しない */
        const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cx.clearRect(0, 0, W, H);
        /* はじけた 花火の 粒は list に 足されるので、いまの 分を べつに して まわす */
        const now = list, keep = [];
        list = [];
        for (const p of now) {
            p.life += dt;
            const k = p.life / p.max;
            if (k >= 1) { if (p.k === 'r') explode(p); continue; }
            if (p.k === 'r') {
                const e = 1 - (1 - k) * (1 - k);
                p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e;
                cx.globalAlpha = 1; cx.drawImage(glow(p.color), p.x - 9, p.y - 9, 18, 18);
                keep.push(p); continue;
            }
            if (p.k === 'w') {
                const r = p.r0 + (p.r1 - p.r0) * (1 - (1 - k) * (1 - k));
                cx.globalAlpha = 1 - k; cx.strokeStyle = p.color; cx.lineWidth = Math.max(1, p.lw * (1 - k));
                cx.beginPath(); cx.arc(p.x, p.y, r, 0, Math.PI * 2); cx.stroke();
                keep.push(p); continue;
            }
            p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; p.vy += p.g * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.k === 'c') {
                p.rot += p.vr * dt; p.fl += p.vf * dt;
                cx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
                cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.cos(p.fl));
                cx.fillStyle = p.color; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
            } else {
                const s = p.size * (p.tail ? 1 : 1 - k * 0.5);
                cx.globalAlpha = 1 - k;
                cx.drawImage(glow(p.color), p.x - s / 2, p.y - s / 2, s, s);
            }
            if (p.y < H + 60) keep.push(p);
        }
        cx.globalAlpha = 1;
        list = keep.concat(list);
        raf = list.length ? requestAnimationFrame(step) : 0;
        if (!raf) cx.clearRect(0, 0, W, H);
    }

    /* ---------- HTML の 演出（帯・暗転・虹・はんこ・ゆれ） ---------- */
    let layer = null, box = null;
    function spawn(cls, html, ms) {
        const e = document.createElement('div');
        e.className = cls; if (html) e.innerHTML = html;
        layer.append(e);
        later(() => e.remove(), ms);
        return e;
    }
    /** 帯（カットイン）：文字を 3回 ならべて ななめに 横切る */
    function band(text, cls, rev) { spawn('fx-band ' + (cls || '') + (rev ? ' rev' : ''), `<span>${(text + '　').repeat(3)}</span>`, 950); }
    function stamp(text) { spawn('fx-stamp', `<span>${text}</span>`, 2600); }
    const SHAKE = { s: [260, [[5, -3], [-5, 3], [3, 2]]], m: [380, [[10, -6], [-10, 5], [7, 4], [-5, -3]]], l: [650, [[18, -12], [-18, 10], [14, 8], [-12, -8], [8, 5], [-4, -3]]] };
    function shake(size) {
        if (calm() || !box || !box.animate) return;
        const [ms, pts] = SHAKE[size];
        box.animate([{ translate: '0 0' }].concat(pts.map(([x, y]) => ({ translate: `${x}px ${y}px` })), [{ translate: '0 0' }]), { duration: ms });
    }

    /* ---------- ステージごとの 演出（だんだん はでに。前の ステージの ものも つみあげる） ---------- */
    const BANDS = ['', 'blue', 'red', 'purple', 'gold', 'purple', 'rainbow'];
    function celebrate(lvl, title, opt) {
        stop();
        layer = opt.layer; box = opt.box;
        const r = box.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const big = Math.max(W, H);
        const go = () => {
            /* 1：光の 輪・きらきら・紙吹雪・帯 */
            band(title, BANDS[lvl]);
            shockwave({ x, y, r0: 60, r1: big * (0.5 + lvl * 0.1), width: 16 + lvl * 2, color: ['#5ab8ff', '#5ab8ff', '#ff8a3d', '#c45cff', '#ffd23f', '#ff4d6d', '#ffffff'][lvl] });
            stars({ x, y: r.top + 20, count: 10 + lvl * 4 });
            confetti({ x, y: r.top, count: 40 + lvl * 20, spread: r.width * 0.4, gold: lvl === 4 });
            /* 2：紙吹雪を 上から・花火 1発・小さく ゆれる */
            if (lvl >= 2) { later(() => confetti({ count: 60 + lvl * 30 }), 250); later(() => firework({ hue: 20 }), 200); shake('s'); }
            /* 3：花火 3発・光の 輪 2重・中くらいに ゆれる（背景の 光線は CSS） */
            if (lvl >= 3) {
                for (let i = 0; i < 3; i++) later(() => firework({ hue: 200 + i * 50, type: i === 1 ? 'ring' : 'peony' }), 380 + i * 150);
                later(() => shockwave({ x, y, r0: 80, r1: big * 0.9, width: 12, color: '#ffffff', life: 0.75 }), 120);
                shake('m');
            }
            /* 4：金の 紙吹雪・金の しだれ柳 */
            if (lvl >= 4) {
                later(() => confetti({ count: 160, gold: true }), 500);
                for (let i = 0; i < 2; i++) later(() => firework({ type: 'willow', x: W * (0.25 + i * 0.5) }), 700 + i * 220);
            }
            /* 5：帯 2本 クロス・花火 ふえる・光の 輪 3重 */
            if (lvl >= 5) {
                later(() => band(title, 'gold', true), 160);
                for (let i = 0; i < 4; i++) later(() => firework({ type: ['peony', 'ring', 'willow', 'peony'][i], hue: i * 90 }), 1300 + i * 180);
                for (let i = 0; i < 3; i++) later(() => shockwave({ x, y, r0: 60, r1: big * (1 + i * 0.25), width: 12, color: RAINBOW[i * 2], life: 0.8 }), 300 + i * 120);
            }
            /* 6（100マス）：虹の 帯・虹の 光の 輪 4重・確定の はんこ・大ゆれ・紙吹雪 300・輪の 花火 */
            if (lvl >= 6) {
                later(() => band(title, 'rainbow', true), 180);
                for (let i = 0; i < 4; i++) later(() => shockwave({ x, y, r0: 60, r1: big * 1.2, width: 20, color: RAINBOW[i * 2 % 7], life: 0.9 }), i * 110);
                later(() => { stamp('確定'); shake('l'); confetti({ count: 300 }); confetti({ count: 120, gold: true }); }, 460);
                for (let i = 0; i < 6; i++) later(() => firework({ type: i % 2 ? 'ring' : 'willow', hue: i * 60, gold: i % 3 === 0 }), 700 + i * 160);
                for (let i = 0; i < 5; i++) later(() => firework({ hue: i * 72 }), 2300 + i * 260);
                later(() => confetti({ count: 200 }), 2400);
            }
        };
        /* 3 から：一瞬 暗く なってから（ため） */
        if (lvl >= 3 && !calm()) { spawn('fx-dim', null, 800); later(go, lvl >= 6 ? 300 : 120); }
        else go();
        if (lvl >= 6) spawn('fx-niji', null, 1400);
    }
    function stop() {
        timers.forEach(clearTimeout); timers = [];
        list = []; if (cx) cx.clearRect(0, 0, W, H);
        if (layer) layer.querySelectorAll('.fx-band,.fx-dim,.fx-niji,.fx-stamp').forEach(e => e.remove());
    }

    root.HyakuFx = { init, celebrate, stop };
})(window);
