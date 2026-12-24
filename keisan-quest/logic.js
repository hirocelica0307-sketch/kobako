/* けいさんクエスト ── 画面を つかわない きまり
   出題（足し算・引き算・九九の いろいろな 問題）・仲間の 力・宝箱・きろくを ここに まとめます。
   tests.js が この ファイルだけを 読みこんで たしかめます（ブラウザでも node でも うごく）。 */
(function (root) {
    'use strict';

    const LIVES = 3;
    const GATE_SEC = 8;                 /* 1問の 時間（びょう）。さいごまで かわらない */
    const CHEST_NEED = 6;               /* 宝箱までの ポイント（ふつう 1・金の 問題 2） */
    const MODES = [
        { id: 'm3', name: '3分', gates: Math.floor(180 / GATE_SEC) },
        { id: 'm5', name: '5分', gates: Math.floor(300 / GATE_SEC) },
        { id: 'endless', name: 'どこまでも', gates: Infinity },
    ];
    const modeById = id => MODES.find(m => m.id === id) || MODES[0];

    /* ---------- キャラクター ----------
       rate：いつもの 技が 出る わりあい（アイテム 0〜3こ）。くまは rate の かわりに ふっかつまでの 正解数。
       special：必殺技（自分で 10問 正解で まんたん。ボス戦でも つかえる。アイテムとは かんけい ない） */
    const ITEM_KINDS = ['weapon', 'hat', 'cape'];
    const GAUGE_MAX = 10;
    const CHARS = [
        { id: 'knight', name: '剣士', color: '#d8433b', text: 'まちがえても、たまに 剣で パネルを 切って 進める！', rate: [0.20, 0.25, 0.30, 0.35],
          special: '一刀両断', specialText: '今の 問題を 切って 突破！', items: { weapon: 'でんせつの 大剣', hat: '金の かぶと', cape: '青い マント' } },
        { id: 'mage', name: '魔法使い', color: '#6a4bc4', text: 'たまに パネルが 来る 前に 魔法で こわして クリア！', rate: [0.10, 0.13, 0.16, 0.20],
          special: '時の魔法', specialText: 'パネルを 10秒 止めて ゆっくり 考えられる！', items: { weapon: '大魔法の つえ', hat: '赤い ぼうし', cape: '海の マント' } },
        { id: 'archer', name: '弓使い', color: '#1f8f4d', text: 'たまに まちがいの パネルを うちぬいて 教えてくれる！', rate: [0.15, 0.20, 0.25, 0.30],
          special: '必中の矢', specialText: '今の 問題の まちがいを かならず うちぬく！', items: { weapon: '大きな 弓', hat: 'むらさきの ずきん', cape: '夕日の マント' } },
        { id: 'bear', name: 'くま戦士', color: '#8a5a2b', text: 'ミスを 1回 守ってくれる！ 正解を つづけると ふっかつ', recharge: [10, 9, 8, 6],
          special: '鉄のかべ', specialText: 'つぎの ミスを 1回 かならず 守る！', items: { weapon: '大きな おの', hat: '白くまの ぼうし', cape: '赤い マント' } },
    ];
    /* とくべつな 仲間：はやい モードでだけ 出会う。必殺技と アイテムは なく、いつもの 技だけ（道だけ） */
    const FRIENDS = [
        { id: 'skmage', name: 'がいこつ魔法使い', color: '#9c2f55', rate: 0.15, skill: 'いたずら変身', text: 'たまに 問題を やさしい 問題に かえちゃう！' },
        { id: 'king', name: 'がいこつ大王', color: '#b07400', rate: 0.10, skill: '大王タイム', text: '3問の あいだ、正解すると ゲージが 3ばい たまる！' },
    ];
    const KING_GATES = 3, KING_GAUGE = 3;
    const charById = id => CHARS.find(c => c.id === id) || CHARS[0];
    const personById = id => FRIENDS.find(c => c.id === id) || charById(id);

    /* ---------- 乱数の どうぐ ---------- */
    const int = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
    const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
    /** [[もの, 重さ], …] から 1つ */
    function weighted(rng, list) {
        let r = rng() * list.reduce((s, x) => s + x[1], 0);
        for (const x of list) { r -= x[1]; if (r < 0) return x[0]; }
        return list[list.length - 1][0];
    }

    /* ---------- 式を つくる ----------
       FORMS[なまえ](rng, T)：答えが T に なる 式の 文字。つくれない ときは null */
    const FORMS = {
        /* やさしい */
        tens(rng, T) {                                  /* 60+40 */
            if (T % 10 || T < 20 || T > 100) return null;
            const a = 10 * int(rng, 1, T / 10 - 1);
            return `${a}+${T - a}`;
        },
        plusEasy(rng, T) {                              /* 32+5・くり上がりなし */
            if (T < 5 || T > 99 || T % 10 < 2) return null;
            const b1 = int(rng, 1, T % 10 - 1), b10 = 10 * int(rng, 0, Math.max(0, Math.floor(T / 10) - 1));
            return `${T - b10 - b1}+${b10 + b1}`;
        },
        minusEasy(rng, T) {                             /* 58-6・くり下がりなし */
            if (T < 1 || T > 90 || T % 10 > 8) return null;
            const b1 = int(rng, 1, 9 - T % 10), b10 = 10 * int(rng, 0, 9 - Math.floor(T / 10) > 0 ? 1 : 0);
            return `${T + b1 + b10}-${b1 + b10}`;
        },
        hundreds(rng, T) {                              /* 300+500 */
            if (T % 100 || T < 200 || T > 1000) return null;
            const a = 100 * int(rng, 1, T / 100 - 1);
            return `${a}+${T - a}`;
        },
        /* ふつう */
        plusCarry(rng, T) {                             /* 47+38 */
            if (T < 21 || T > 100 || T % 10 === 9) return null;
            const a1 = int(rng, T % 10 + 1, 9);
            const max = Math.floor((T - a1 - 1) / 10);
            const a = 10 * int(rng, 0, Math.max(0, max)) + a1;
            const b = T - a;
            return a >= 2 && b >= 2 ? `${a}+${b}` : null;
        },
        minusBorrow(rng, T) {                           /* 82-37・120-20 */
            if (T < 5 || T > 100 || T % 10 === 0 && T !== 100) return null;
            if (T === 100) { const b = 10 * int(rng, 1, 8); return `${100 + b}-${b}`; }
            const b1 = int(rng, 10 - T % 10, 9);
            const max = Math.floor((99 - T - b1) / 10);
            if (max < 0) return null;
            const b = 10 * int(rng, 0, Math.min(5, max)) + b1;
            return `${T + b}-${b}`;
        },
        kuku(rng, T) {                                  /* 4×6 */
            const c = [];
            for (let a = 1; a <= 9; a++) if (T % a === 0 && T / a <= 9) c.push(`${a}×${T / a}`);
            return c.length ? pick(rng, c) : null;
        },
        /* むずかしい */
        kukuPlus(rng, T) {                              /* 7×8+44 */
            const c = [];
            for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) {
                const r = T - a * b;
                if (r >= 1 && r <= 50) c.push(`${a}×${b}+${r}`);
            }
            return c.length ? pick(rng, c) : null;
        },
        kukuMinus(rng, T) {                             /* 9×6-4 */
            const c = [];
            for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) {
                const r = a * b - T;
                if (r >= 1 && r <= 9) c.push(`${a}×${b}-${r}`);
            }
            return c.length ? pick(rng, c) : null;
        },
        three(rng, T) {                                 /* 27+3+40 */
            if (T < 24 || T > 100) return null;
            const a1 = int(rng, 1, 9), rest = T - 10;
            const a10 = 10 * int(rng, 0, Math.floor((rest - 2) / 10));
            const c = rest - a10;
            return c > 0 ? `${a10 + a1}+${10 - a1}+${c}` : null;
        },
        paren(rng, T) {                                 /* 34+(8+12) */
            if (T < 25 || T > 100) return null;
            const s = 10 * int(rng, 1, Math.min(4, Math.floor((T - 3) / 10)));
            const x = int(rng, 1, s - 1);
            return x % 10 ? `${T - s}+(${x}+${s - x})` : null;
        },
    };
    const TIER_FORMS = {
        easy: ['tens', 'plusEasy', 'minusEasy', 'hundreds'],
        normal: ['plusCarry', 'minusBorrow'],
        hard: ['kukuPlus', 'kukuMinus', 'three', 'paren'],
    };
    function exprFor(rng, T, tier) {
        const forms = TIER_FORMS[tier].slice();
        while (forms.length) {
            const i = Math.floor(rng() * forms.length);
            const s = FORMS[forms.splice(i, 1)[0]](rng, T);
            if (s) return s;
        }
        return null;
    }

    /** 式の 答え（かけ算が 先・（ ）は いちばん 先）。画面の 説明と たしかめに つかう */
    function evaluate(text) {
        const t = String(text).match(/\d+|[+\-×()]/g) || [];
        let i = 0;
        const atom = () => {
            if (t[i] === '(') { i++; const v = sum(); i++; return v; }
            return Number(t[i++]);
        };
        const prod = () => { let v = atom(); while (t[i] === '×') { i++; v *= atom(); } return v; };
        const sum = () => {
            let v = prod();
            while (t[i] === '+' || t[i] === '-') { const op = t[i++]; const w = prod(); v = op === '+' ? v + w : v - w; }
            return v;
        };
        return sum();
    }

    /* まちがいの 答え：10 ちがい・1〜2 ちがい（1のくらいだけ 見ても えらべない ように 10ちがいを 多く） */
    function nearValue(rng, T, big) {
        const step = big ? weighted(rng, [[100, 3], [200, 1]]) : weighted(rng, [[10, 5], [1, 2], [2, 2], [20, 1]]);
        return T + (rng() < 0.5 ? -step : step);
    }

    /* ---------- 問題の しゅるい ----------
       かえす もの：{ kind, tier, lines:[上の 2行], options:[左, 右], correct, explain:[○の 式, ×の 式] } */
    function targetQ(rng, tier) {                       /* 答えが 100に なる 計算は どれ？ */
        const hundred = rng() < 0.4;
        let T;
        if (hundred) T = 100;
        else if (tier === 'easy') T = weighted(rng, [[10 * int(rng, 3, 9), 3], [int(rng, 12, 79), 4], [100 * int(rng, 3, 10), 2]]);
        else T = weighted(rng, [[10 * int(rng, 3, 9), 2], [int(rng, 24, 96), 4]]);
        const U = nearValue(rng, T, T >= 200);
        const good = exprFor(rng, T, tier), bad = exprFor(rng, U, tier);
        if (!good || !bad) return null;
        return { lines: [`答えが ${T}に なる`, '計算は どれ？'], good, bad };
    }
    function kukuQ(rng, tier) {                         /* 答えが 24に なる 九九は どれ？ */
        const lo = tier === 'easy' ? 1 : 3, hi = tier === 'easy' ? 5 : 9;
        const a = int(rng, lo, hi), b = int(rng, 2, 9), T = a * b;
        const near = [[a, b - 1], [a, b + 1], [a - 1, b], [a + 1, b]].filter(p => p.every(n => n >= 1 && n <= 9) && p[0] * p[1] !== T);
        const w = pick(rng, near);
        return { lines: [`答えが ${T}に なる`, '九九は どれ？'], good: `${a}×${b}`, bad: `${w[0]}×${w[1]}` };
    }
    function compareQ(rng, tier) {                      /* 答えが 大きいのは どっち？ */
        const T = tier === 'easy' ? int(rng, 12, 75) : int(rng, 25, 90);
        const U = T - int(rng, 3, 15);
        const x = exprFor(rng, T, tier), y = exprFor(rng, U, tier);
        if (!x || !y) return null;
        const big = rng() < 0.65;
        return { lines: ['答えが', `${big ? '大きい' : '小さい'}のは どっち？`], good: big ? x : y, bad: big ? y : x };
    }
    function blankQ(rng, tier) {                        /* □+8=15 */
        let text, ans, full;
        if (tier === 'hard') {
            const a = int(rng, 2, 9); ans = int(rng, 2, 9);
            text = `${a}×□=${a * ans}`; full = `${a}×${ans}=${a * ans}`;
        } else {
            const max = tier === 'easy' ? 9 : 40;
            ans = int(rng, 2, max);
            const b = int(rng, 2, max);
            const k = int(rng, 0, 2);
            if (k === 0) { text = `□+${b}=${ans + b}`; full = `${ans}+${b}=${ans + b}`; }
            else if (k === 1) { text = `${b}+□=${ans + b}`; full = `${b}+${ans}=${ans + b}`; }
            else { text = `${ans + b}-□=${b}`; full = `${ans + b}-${ans}=${b}`; }
        }
        let bad = ans + weighted(rng, [[1, 3], [-1, 3], [2, 1], [ans > 12 ? 10 : -2, 2]]);
        if (bad < 1) bad = ans + 1;
        return { lines: ['□に 入る 数は？', text], good: String(ans), bad: String(bad), full };
    }
    function answerQ(rng, tier) {                       /* 38+25 の 答えは？ */
        let expr;
        if (tier === 'normal' && rng() < 0.4) expr = `${int(rng, 2, 9)}×${int(rng, 2, 9)}`;
        else expr = exprFor(rng, tier === 'easy' ? int(rng, 12, 90) : int(rng, 25, 98), tier);
        if (!expr) return null;
        const ans = evaluate(expr);
        const isKuku = /^\d×\d$/.test(expr);
        let bad = isKuku ? ans + Number(expr[0]) * (rng() < 0.5 ? -1 : 1) : nearValue(rng, ans, false);
        if (bad < 1) bad = ans + 10;
        return { lines: ['つぎの 答えは？', expr], good: String(ans), bad: String(bad), full: `${expr}=${ans}` };
    }
    const KINDS = { target: targetQ, kuku: kukuQ, compare: compareQ, blank: blankQ, answer: answerQ };
    const KIND_WEIGHT = {
        easy: [['target', 45], ['kuku', 15], ['compare', 16], ['blank', 12], ['answer', 12]],
        normal: [['target', 40], ['kuku', 25], ['compare', 13], ['blank', 11], ['answer', 11]],
        hard: [['target', 65], ['compare', 13], ['blank', 12], ['answer', 10]],
    };
    const TIER_WEIGHT = [['easy', 50], ['normal', 30], ['hard', 20]];

    const withAns = s => `${s}=${evaluate(s)}`;

    /** 左右に ならべる */
    function arrange(rng, q) {
        q.correct = rng() < 0.5 ? 0 : 1;
        q.options = q.correct === 0 ? [q.good, q.bad] : [q.bad, q.good];
        return q;
    }

    function makeQuestion(rng, tier, kind) {
        tier = tier || weighted(rng, TIER_WEIGHT);
        for (;;) {
            const k = kind || weighted(rng, KIND_WEIGHT[tier]);
            const q = KINDS[k](rng, tier);
            if (!q || q.good === q.bad) continue;
            q.kind = k; q.tier = tier;
            q.key = q.lines.join('') + '|' + q.good;
            q.explain = q.full ? [q.full] : [withAns(q.good), withAns(q.bad)];
            return arrange(rng, q);
        }
    }

    /* ======================================================================
       ストーリーの ステージ
       SKILLS：問題の「たね」。式を 1つ つくって かえす。むずかしさの じゅんに ステージへ 入れる
       ====================================================================== */
    const kukuOf = list => rng => { const [a, b] = pick(rng, list); return `${a}×${b}`; };
    const dan = (a, from, to) => Array.from({ length: to - from + 1 }, (_, i) => [a, from + i]);
    /* まちがえやすい 九九：6・7・8の だんと、4（し）と 7（しち）、7と 8（はち）の 組 */
    const HARD_KUKU = [[6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [8, 7], [4, 7], [7, 4], [6, 9], [9, 6], [7, 9], [9, 7], [8, 9], [9, 8], [4, 8], [8, 4]];
    const SKILLS = {
        plus1(r) { const a = int(r, 1, 8); return `${a}+${int(r, 1, 9 - a)}`; },                                  /* 3+4 */
        plus1c(r) { const a = int(r, 2, 9); return `${a}+${int(r, 11 - a, 9)}`; },                               /* 8+5 */
        minus1(r) { const a = int(r, 3, 10); return `${a}-${int(r, 1, a - 1)}`; },                                /* 9-4 */
        minus1b(r) { const o = int(r, 1, 8); return `${10 + o}-${int(r, o + 1, 9)}`; },                           /* 15-8 */
        tens(r) { const a = int(r, 1, 9), b = int(r, 1, 9); return a + b <= 10 ? `${a * 10}+${b * 10}` : `${Math.max(a, b) * 10}-${(Math.min(a, b) === Math.max(a, b) ? 1 : Math.min(a, b)) * 10}`; },
        plus21(r) { const o = int(r, 1, 8); return `${int(r, 1, 9) * 10 + o}+${int(r, 1, 9 - o)}`; },             /* 23+5 */
        minus21(r) { const o = int(r, 2, 9); return `${int(r, 1, 9) * 10 + o}-${int(r, 1, o - 1)}`; },            /* 48-6 */
        plus21c(r) { const o = int(r, 2, 9); return `${int(r, 1, 8) * 10 + o}+${int(r, 11 - o, 9)}`; },           /* 27+5 */
        plus22(r) { const o = int(r, 1, 7), t = int(r, 1, 7); return `${t * 10 + o}+${int(r, 1, 8 - t) * 10 + int(r, 1, 9 - o)}`; },   /* 34+25 */
        minus21b(r) { const o = int(r, 1, 8); return `${int(r, 2, 9) * 10 + o}-${int(r, o + 1, 9)}`; },           /* 32-7 */
        minus22(r) { const o = int(r, 2, 9), t = int(r, 3, 9); return `${t * 10 + o}-${int(r, 1, t - 1) * 10 + int(r, 1, o - 1)}`; },  /* 68-25 */
        hundreds(r) { const a = int(r, 1, 9), b = int(r, 1, 9); return a + b <= 10 ? `${a * 100}+${b * 100}` : `${Math.max(a, b) * 100}-${(a === b ? 1 : Math.min(a, b)) * 100}`; },
        plus22c(r) { const o = int(r, 2, 9), t = int(r, 1, 7); return `${t * 10 + o}+${int(r, 1, 8 - t) * 10 + int(r, 11 - o, 9)}`; }, /* 47+38 */
        make100(r) { const a = int(r, 11, 89); return a % 10 ? `${a}+${100 - a}` : `${a + 5}+${95 - a}`; },       /* 65+35 */
        three(r) { return FORMS.three(r, int(r, 30, 98)); },                                                      /* 27+3+40 */
        minus22b(r) { const o = int(r, 1, 8), t = int(r, 3, 9); return `${t * 10 + o}-${int(r, 1, t - 2) * 10 + int(r, o + 1, 9)}`; }, /* 62-37 */
        minus100(r) { const b = int(r, 11, 89); return `100-${b % 10 ? b : b + 3}`; },                            /* 100-36 */
        paren(r) { return FORMS.paren(r, int(r, 35, 98)); },                                                      /* 34+(8+12) */
        plus3(r) { const o = int(r, 2, 9), t = int(r, 3, 9); return `${t * 10 + o}+${int(r, 11 - t, 9) * 10 + int(r, 11 - o, 9)}`; },   /* 85+47 */
        minus3(r) { const a = int(r, 111, 158), o = a % 10; return o === 9 ? 'x' : `${a}-${int(r, 6, 9) * 10 + int(r, o + 1, 9)}`; },     /* 132-85 */
        kukuPlus(r) { return `${int(r, 3, 9)}×${int(r, 3, 9)}+${int(r, 2, 9)}`; },                                /* 5×6+7 */
        kukuMinus(r) { const a = int(r, 4, 9), b = int(r, 4, 9); return `${a}×${b}-${int(r, 2, Math.min(19, a * b - 2))}`; },            /* 9×6-18 */
        kuku100(r) { return FORMS.kukuPlus(r, 100); },                                                            /* 7×8+44 */
        k1: kukuOf(dan(1, 1, 9)), k5: kukuOf(dan(5, 1, 9)), k2a: kukuOf(dan(2, 1, 5)), k2: kukuOf(dan(2, 1, 9)),
        k3: kukuOf(dan(3, 1, 9)), k4: kukuOf(dan(4, 1, 9)), k69a: kukuOf(dan(6, 1, 5).concat(dan(9, 1, 5))),
        k69: kukuOf(dan(6, 2, 9).concat(dan(9, 2, 9))), k78: kukuOf(dan(7, 2, 9).concat(dan(8, 2, 9))), kHard: kukuOf(HARD_KUKU),
    };
    /* pool：[たね, 重さ]。blank：□の 問題の わりあい。treasure：[はじめての クリア, 2回め] */
    const STAGES = [
        { name: '緑の森', boss: 'こがいこつ', pool: [['plus1', 3], ['plus1c', 3], ['minus1', 3], ['k1', 1]], blank: 0, treasure: ['four_leaf_clover', 'feather'] },
        { name: '食べ物の国', boss: 'くいしんぼう がいこつ', pool: [['minus1b', 3], ['tens', 2], ['k5', 2], ['k2a', 2]], blank: 0, treasure: ['teapot', 'bell'] },
        { name: 'にぎやかな町', boss: 'いたずら がいこつ', pool: [['plus21', 3], ['minus21', 3], ['k2', 2], ['tens', 1]], blank: 0.05, treasure: ['key', 'compass'] },
        { name: '秋の森', boss: 'がいこつの 弓使い', pool: [['plus21c', 3], ['plus22', 3], ['k3', 3]], blank: 0.08, treasure: ['maple_leaf', 'amphora'] },
        { name: '夕やけの岩山', boss: 'がいこつ戦士', pool: [['minus21b', 3], ['minus22', 3], ['hundreds', 2], ['k4', 3]], blank: 0.1, treasure: ['gem_stone', 'moai'] },
        { name: 'かぼちゃ畑', boss: 'がいこつ魔法使い', pool: [['plus22c', 4], ['three', 2], ['make100', 2], ['k69a', 3]], blank: 0.1, treasure: ['hourglass_done', 'old_key'] },
        { name: '夜の森', boss: '影の がいこつ', pool: [['minus22b', 4], ['make100', 1], ['k69', 4]], blank: 0.25, treasure: ['glowing_star', 'telescope'] },
        { name: 'おばけの野原', boss: 'がいこつ隊長', pool: [['minus100', 3], ['paren', 2], ['k78', 4], ['minus22b', 1]], blank: 0.12, treasure: ['crystal_ball', 'nazar_amulet'] },
        { name: '地下の城', boss: '大王の 右うで', pool: [['plus3', 3], ['minus3', 2], ['kHard', 3], ['kukuPlus', 3]], blank: 0.12, treasure: ['world_map', 'magic_wand'] },
        { name: '大王の城', boss: 'がいこつ大王', pool: [['kuku100', 2], ['kukuMinus', 3], ['kukuPlus', 2], ['minus3', 2], ['plus3', 1], ['kHard', 2], ['paren', 1], ['minus100', 1]], blank: 0.15, treasure: ['trophy', 'dragon'] },
    ];
    const ROAD_GATES = 15, BOSS_GATES = 5;
    const TREASURES = {
        four_leaf_clover: '四つ葉の クローバー', feather: 'かぜの 羽', teapot: 'まほうの ティーポット', bell: '金の ベル',
        key: '町の 金の かぎ', compass: 'たびびとの コンパス', maple_leaf: 'まっかな もみじ', amphora: '大むかしの つぼ',
        gem_stone: '青い ダイヤ', moai: 'なぞの 石ぞう', hourglass_done: '時の すなどけい', old_key: 'ひみつの かぎ',
        glowing_star: '夜空の 星', telescope: '星見の ぼうえんきょう', crystal_ball: 'うらないの 水晶', nazar_amulet: 'おまもりの 目',
        world_map: '宝の 地図', magic_wand: '光の つえ', trophy: '黄金の 宝物', dragon: '緑の りゅう',
    };
    const TREASURE_IDS = STAGES.flatMap(x => x.treasure);

    /** おなじ「たね」から、答えが 近くて ちがう 式を さがす（まちがいの パネル用） */
    function rival(rng, make, expr) {
        const v = evaluate(expr), big = v >= 200, list = [];
        for (let i = 0; i < 60; i++) {
            const e = make(rng);
            if (!e || !/^[\d(]/.test(e)) continue;
            const d = Math.abs(evaluate(e) - v);
            if (d > 0 && e !== expr) list.push({ e, d: big ? d / 100 : d === 10 ? 1 : d });
        }
        if (!list.length) return null;
        list.sort((a, b) => a.d - b.d);
        return pick(rng, list.slice(0, 4)).e;
    }
    /** 式から 問題を 1つ つくる */
    function questionFrom(rng, make, expr, blankRate) {
        const v = evaluate(expr), m = /^(\d+)([+\-×])(\d+)$/.exec(expr), isKuku = !!m && m[2] === '×';
        if (m && rng() < blankRate) {
            const left = rng() < 0.5 && m[2] !== '-' && !isKuku;
            const ans = Number(left ? m[1] : m[3]);
            if (ans <= 60) {
                const text = left ? `□${m[2]}${m[3]}=${v}` : `${m[1]}${m[2]}□=${v}`;
                let bad = ans + pick(rng, ans > 12 ? [10, -10, 1, -1] : [1, -1, 2]);
                if (bad < 1 || isKuku && bad > 9) bad = ans > 1 ? ans - 1 : ans + 1;
                if (!(isKuku && m[1] === '1')) return { kind: 'blank', lines: ['□に 入る 数は？', text], good: String(ans), bad: String(bad), full: `${expr}=${v}` };
            }
        }
        const kind = weighted(rng, [['target', 55], ['answer', 27], ['compare', 18]]);
        if (kind === 'answer') {
            let bad;
            if (isKuku) bad = v + Number(m[1]) * (rng() < 0.5 ? -1 : 1);
            else bad = v < 20 ? v + pick(rng, [1, -1, 2, -2]) : nearValue(rng, v, v >= 200);
            if (bad < 1) bad = v + 1;
            return { kind, lines: ['つぎの 答えは？', expr], good: String(v), bad: String(bad), full: `${expr}=${v}` };
        }
        const other = rival(rng, make, expr);
        if (!other) return null;
        if (kind === 'compare') {
            const big = rng() < 0.65, exprBig = v > evaluate(other);
            return { kind, lines: ['答えが', `${big ? '大きい' : '小さい'}のは どっち？`], good: big === exprBig ? expr : other, bad: big === exprBig ? other : expr };
        }
        return { kind, lines: [`答えが ${v}に なる`, `${isKuku ? '九九' : '計算'}は どれ？`], good: expr, bad: other };
    }
    /** ステージ n（1〜10）の 問題。30% は まえの ステージから（ボス戦は その ステージだけ） */
    function stageQuestion(rng, n, boss) {
        for (;;) {
            const from = !boss && n > 1 && rng() < 0.3 ? Math.max(1, n - int(rng, 1, 3)) : n;
            const st = STAGES[from - 1], skill = weighted(rng, st.pool);
            /* 100を つくる たねは あいてが 100に ならない ように、にた 計算を まぜる */
            const make = skill === 'make100' ? SKILLS.plus22c : skill === 'kuku100' ? SKILLS.kukuPlusBig : skill === 'minus100' ? SKILLS.minus100 : SKILLS[skill];
            const expr = SKILLS[skill](rng);
            if (!expr || !/^[\d(]/.test(expr)) continue;
            const q = questionFrom(rng, make, expr, STAGES[n - 1].blank);
            if (!q || q.good === q.bad) continue;
            q.tier = 'normal'; q.skill = skill;
            q.key = q.lines.join('') + '|' + q.good;
            q.explain = q.full ? [q.full] : [withAns(q.good), withAns(q.bad)];
            return arrange(rng, q);
        }
    }
    /* 7×8+44 の あいて（答えが 100の 近く） */
    SKILLS.kukuPlusBig = r => FORMS.kukuPlus(r, pick(r, [90, 98, 99, 101, 102, 110]));

    /** 出題の じゅんばん。さいしょの 2問は やさしく。まちがえた 問題は 3問ほど あとに もういちど */
    function createDeck(rng, stage) {
        rng = rng || Math.random;
        const fresh = stage ? boss => stageQuestion(rng, stage, boss) : () => makeQuestion(rng, n <= 2 ? 'easy' : null, n === 1 ? 'target' : null);
        let n = 0;
        const recent = [], again = [];
        return {
            next(boss) {
                n++;
                const i = boss ? -1 : again.findIndex(x => x.at <= n);
                if (i >= 0) {
                    const q = Object.assign({}, again.splice(i, 1)[0].q, { review: true });
                    return arrange(rng, q);
                }
                let q;
                do { q = fresh(boss); } while (recent.includes(q.key));
                recent.push(q.key);
                if (recent.length > 12) recent.shift();
                return q;
            },
            miss(q) { if (!again.some(x => x.q.key === q.key)) again.push({ q, at: n + 2 }); },
        };
    }

    /* ---------- 仲間 ----------
       start：[{id, items:['weapon', …]}]（1人めが 先頭） */
    const JOIN = { free: 0.25 }, ITEM = { free: 0.15 };
    /* ストーリーの はやさ。sec：1問の びょう数、rate：仲間・アイテムが 1問で 出る わりあい。
       2つめからは ストーリーを ぜんぶ クリアすると ひらく */
    const PACES = [
        { id: 'normal', name: 'ふつう', sec: GATE_SEC, rate: 0.01, text: '1問 8びょうの いつもの はやさ' },
        { id: 'fast', name: '1.5ばい速', sec: 6, rate: 0.03, text: '1問 6びょう！ 仲間と アイテムは 3ばい 出やすい' },
        { id: 'turbo', name: '2ばい速', sec: 4, rate: 0.05, text: '1問 4びょう！ 仲間と アイテムは 5ばい 出やすい' },
    ];
    const paceById = id => PACES.find(p => p.id === id) || PACES[0];
    function createParty(start, rng, friends) {
        rng = rng || Math.random;
        const make = m => ({ id: m.id, items: (m.items || []).slice(), charge: 0, gauge: 0 });
        const members = start.map(make);
        const get = id => members.find(m => m.id === id);
        const roll = id => {
            const m = get(id);
            return !!m && rng() < charById(id).rate[m.items.length];
        };
        const recharge = m => charById('bear').recharge[m.items.length];
        const missing = () => members.flatMap(m => ITEM_KINDS.filter(k => !m.items.includes(k)).map(k => ({ id: m.id, kind: k })));
        const give = x => {
            const m = get(x.id);
            m.items.push(x.kind);
            if (m.id === 'bear') m.charge = Math.min(m.charge, recharge(m));
            return { type: 'item', id: x.id, kind: x.kind, name: charById(x.id).items[x.kind] };
        };
        return {
            members, get, friends: (friends || []).slice(),
            /** とくべつな 仲間の 技が 出るか */
            friendSkill(id) { return this.friends.includes(id) && rng() < personById(id).rate; },
            wall: false,            /* 鉄のかべを はって いるか */
            /** パネルが 来る 前に 出る いつもの 技：'mage' ／ 'archer' ／ null（1問に 1つまで） */
            before() {
                if (roll('mage')) return 'mage';
                if (roll('archer')) return 'archer';
                return null;
            },
            /** まちがえた とき 助ける もの：'wall'（必殺技）／ 'knight' ／ 'bear' ／ null。
                used：もう この 問題で 技が 出たか。boss：ボス戦では いつもの 技は 出ない */
            onMiss(used, boss) {
                if (this.wall) { this.wall = false; return 'wall'; }
                if (boss) return null;
                if (!used && roll('knight')) return 'knight';
                const b = get('bear');
                if (b && b.charge <= 0) { b.charge = recharge(b); return 'bear'; }
                return null;
            },
            /** 自分で 正解：ゲージが たまる。まんたんに なった 人の id と、くまが ふっかつしたか */
            onCorrect(n) {
                const full = this.addGauge(n || 1);
                const b = get('bear');
                let back = false;
                if (b && b.charge > 0) { b.charge--; back = b.charge === 0; }
                return { full, back };
            },
            addGauge(n) {
                const full = [];
                for (const m of members) {
                    const old = m.gauge;
                    m.gauge = Math.min(GAUGE_MAX, m.gauge + n);
                    if (old < GAUGE_MAX && m.gauge === GAUGE_MAX) full.push(m.id);
                }
                return full;
            },
            ready(id) { const m = get(id); return !!m && m.gauge >= GAUGE_MAX; },
            spend(id) { get(id).gauge = 0; },
            /** 仲間が 来るか（いつでも 1問に つき おなじ わりあい）。来る ときは その id */
            tryJoin(rate, special) {
                const rest = CHARS.filter(c => !get(c.id)).concat(special ? FRIENDS.filter(f => !this.friends.includes(f.id)) : []);
                return rest.length && rng() < rate ? pick(rng, rest).id : null;
            },
            join(id) { if (FRIENDS.some(f => f.id === id)) { if (!this.friends.includes(id)) this.friends.push(id); } else if (!get(id)) members.push(make({ id })); },
            /** アイテムが 出るか。いる 仲間の まだ もって いない ものだけ */
            tryItem(rate) {
                const l = missing();
                return l.length && rng() < rate ? give(pick(rng, l)) : null;
            },
            /** 道の 宝箱。ストーリー：ハートか ゲージ／自由：ハートか アイテム */
            openChest(lives, story) {
                const l = missing();
                if (lives < LIVES && (rng() < 0.5 || !story && !l.length)) return { type: 'heart' };
                if (story) return { type: 'gauge', n: 2 };
                return l.length ? give(pick(rng, l)) : { type: 'star' };
            },
        };
    }

    const PRAISE = ['せいかい！', 'いいね！', 'すごい！', 'さえてる！', 'でんせつ！！'];
    function praiseOf(combo) {
        return PRAISE[combo >= 20 ? 4 : combo >= 12 ? 3 : combo >= 7 ? 2 : combo >= 3 ? 1 : 0];
    }

    /* ---------- ストーリーの きろく ----------
       hero：先頭の id（はじめる 前は null）／ team：{id:[もって いる アイテム]} ／ cleared：クリアした ステージ数 ／
       crowns：ノーミスで クリアした ステージ ／ treasures：手に 入れた 宝物 */
    const newStory = () => ({ hero: null, team: {}, cleared: 0, crowns: [], treasures: [], friends: [] });
    function sanitizeStory(o) {
        const s = newStory();
        if (!o || typeof o !== 'object' || !o.team || typeof o.team !== 'object') return s;
        for (const c of CHARS) if (Array.isArray(o.team[c.id])) s.team[c.id] = ITEM_KINDS.filter(k => o.team[c.id].includes(k));
        const ids = Object.keys(s.team);
        if (!ids.length) return s;
        s.hero = s.team[o.hero] ? o.hero : ids[0];
        s.cleared = Math.max(0, Math.min(STAGES.length, Math.floor(Number(o.cleared)) || 0));
        s.crowns = [...new Set((Array.isArray(o.crowns) ? o.crowns : []).filter(n => Number.isInteger(n) && n >= 1 && n <= s.cleared))].sort((x, y) => x - y);
        s.friends = FRIENDS.map(f => f.id).filter(id => Array.isArray(o.friends) && o.friends.includes(id));
        s.treasures = TREASURE_IDS.filter(t => Array.isArray(o.treasures) && o.treasures.includes(t));
        return s;
    }
    /** ステージ クリア：もらえる 宝物の id（もう 2つとも もって いたら null） */
    function clearStage(story, n, noMiss) {
        story.cleared = Math.max(story.cleared, n);
        if (noMiss && !story.crowns.includes(n)) story.crowns.push(n);
        const t = STAGES[n - 1].treasure.find(x => !story.treasures.includes(x)) || null;
        if (t) story.treasures.push(t);
        return t;
    }

    /* ---------- 合言葉（ひらがな 12字 ＝ 72ビット） ----------
       きろく 54ビット（先頭 2・仲間 4・アイテム 12・ステージ 4・王冠 10・宝物 20・とくべつな 仲間 2）＋ たしかめ 18ビット。
       まえの 合言葉（とくべつな 仲間が なく、きろく 52・たしかめ 20）も 読める。
       たしかめの 数で ぜんたいを まぜるので、書きまちがいは ほぼ かならず わかる */
    const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだでどばびぶべぼ';
    const MASK64 = (1n << 64n) - 1n;
    const FORMATS = [{ body: 54n, salt: 991n }, { body: 52n, salt: 77n }];      /* あたらしい・まえの */
    const low = n => (1n << n) - 1n;
    function mix(x) {
        x = (x + 0x9E3779B97F4A7C15n) & MASK64;
        x = ((x ^ (x >> 30n)) * 0xBF58476D1CE4E5B9n) & MASK64;
        x = ((x ^ (x >> 27n)) * 0x94D049BB133111EBn) & MASK64;
        return x ^ (x >> 31n);
    }
    function encodeStory(story) {
        let v = 0n;
        const add = (n, bits) => { v = (v << BigInt(bits)) | BigInt(n); };
        add(Math.max(0, CHARS.findIndex(c => c.id === story.hero)), 2);
        for (const c of CHARS) add(story.team[c.id] ? 1 : 0, 1);
        for (const c of CHARS) for (const k of ITEM_KINDS) add(story.team[c.id] && story.team[c.id].includes(k) ? 1 : 0, 1);
        add(story.cleared, 4);
        for (let n = 1; n <= 10; n++) add(story.crowns.includes(n) ? 1 : 0, 1);
        for (const t of TREASURE_IDS) add(story.treasures.includes(t) ? 1 : 0, 1);
        for (const f of FRIENDS) add(story.friends.includes(f.id) ? 1 : 0, 1);
        const { body, salt } = FORMATS[0], check = mix(v) & low(72n - body);
        let w = (check << body) | (v ^ (mix(check + salt) & low(body))), out = '';
        for (let i = 0; i < 12; i++) { out = KANA[Number(w & 63n)] + out; w >>= 6n; }
        return out;
    }
    /** 合言葉 → きろく。ちがって いたら null */
    function decodeStory(text) {
        const s = String(text || '').normalize('NFC').replace(/[\s　・ー-]/g, '');
        if (s.length !== 12) return null;
        let w = 0n;
        for (const ch of s) { const i = KANA.indexOf(ch); if (i < 0) return null; w = (w << 6n) | BigInt(i); }
        for (const f of FORMATS) {
            const check = w >> f.body, v = (w & low(f.body)) ^ (mix(check + f.salt) & low(f.body));
            if ((mix(v) & low(72n - f.body)) === check) return readBits(v, Number(f.body));
        }
        return null;
    }
    function readBits(v, size) {
        const bits = [];
        for (let i = size - 1; i >= 0; i--) bits.push(Number((v >> BigInt(i)) & 1n));
        let p = 0;
        const take = n => { let x = 0; while (n--) x = x * 2 + bits[p++]; return x; };
        const o = { hero: CHARS[take(2)].id, team: {}, crowns: [], treasures: [], friends: [] };
        for (const c of CHARS) if (take(1)) o.team[c.id] = [];
        for (const c of CHARS) for (const k of ITEM_KINDS) if (take(1)) { if (!o.team[c.id]) return null; o.team[c.id].push(k); }
        o.cleared = take(4);
        for (let n = 1; n <= 10; n++) if (take(1)) o.crowns.push(n);
        for (const t of TREASURE_IDS) if (take(1)) o.treasures.push(t);
        if (size === 54) for (const f of FRIENDS) if (take(1)) o.friends.push(f.id);
        if (!o.team[o.hero] || o.cleared > 10) return null;
        return sanitizeStory(o);
    }

    /* ---------- きろく（こわれた データでも うごく ように） ---------- */
    function sanitize(o) {
        o = o && typeof o === 'object' ? o : {};
        const best = {};
        for (const m of MODES) {
            const v = Number(o.best && o.best[m.id]);
            best[m.id] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
        }
        return { hero: charById(o.hero).id, mode: modeById(o.mode).id, lite: o.lite === true, pace: paceById(o.pace).id, best, story: sanitizeStory(o.story) };
    }

    root.KeisanQuestLogic = {
        LIVES, GATE_SEC, CHEST_NEED, JOIN, ITEM, PACES, paceById, FRIENDS, KING_GATES, KING_GAUGE, personById, GAUGE_MAX, ITEM_KINDS, MODES, CHARS, FORMS, KINDS,
        STAGES, SKILLS, TREASURES, TREASURE_IDS, ROAD_GATES, BOSS_GATES, KANA, stageQuestion, newStory, sanitizeStory, clearStage, encodeStory, decodeStory,
        modeById, charById, evaluate, makeQuestion, createDeck, createParty, praiseOf, sanitize,
    };
})(typeof window !== 'undefined' ? window : globalThis);
