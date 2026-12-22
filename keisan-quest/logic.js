/* けいさんクエスト ── 画面を つかわない きまり
   出題（足し算・引き算・九九の いろいろな 問題）・仲間の 力・宝箱・きろくを ここに まとめます。
   tests.js が この ファイルだけを 読みこんで たしかめます（ブラウザでも node でも うごく）。 */
(function (root) {
    'use strict';

    const LIVES = 3;
    const GATE_SEC = 8;                 /* 1問の 時間（びょう）。さいごまで かわらない */
    const CHEST_NEED = 6;               /* 宝箱までの ポイント（ふつう 1・金の 問題 2） */
    const JOIN_RATE = 0.14;             /* 自分で 正解した とき、仲間が 来る わりあい */
    const JOIN_FROM = 2, JOIN_BY = 15;  /* 2問めから。15問めまでに かならず 1体は 来る */
    const MODES = [
        { id: 'm3', name: '3分', gates: Math.floor(180 / GATE_SEC) },
        { id: 'm5', name: '5分', gates: Math.floor(300 / GATE_SEC) },
        { id: 'endless', name: 'どこまでも', gates: Infinity },
    ];
    const modeById = id => MODES.find(m => m.id === id) || MODES[0];

    /* ---------- キャラクター ----------
       rate：レベル 1〜3 の 力が 出る わりあい。くまは rate の かわりに ふっかつまでの 正解数 */
    const CHARS = [
        { id: 'knight', name: '剣士', color: '#d8433b', skill: 'つきやぶり斬り',
          text: 'まちがえても、たまに 剣で パネルを 切って 進める！', rate: [0.20, 0.35, 0.50],
          weapons: ['剣と たて', '強い たて', '大きな 剣'] },
        { id: 'mage', name: '魔法使い', color: '#6a4bc4', skill: 'まほうの たま',
          text: 'たまに パネルが 来る 前に 魔法で こわして クリア！', rate: [0.10, 0.18, 0.25],
          weapons: ['小さな つえ', '長い つえ', '魔法の 本'] },
        { id: 'archer', name: '弓使い', color: '#1f8f4d', skill: 'ねらいうち',
          text: 'たまに まちがいの パネルを うちぬいて 教えてくれる！', rate: [0.15, 0.25, 0.35],
          weapons: ['小さな 弓', '大きな 弓', '弓と ナイフ'] },
        { id: 'bear', name: 'くま戦士', color: '#8a5a2b', skill: 'がっちり ガード',
          text: 'ミスを 1回 かならず 守ってくれる！ 正解を つづけると ふっかつ', recharge: [10, 7, 5],
          weapons: ['おの', 'おのと たて', '大きな おの'] },
    ];
    const charById = id => CHARS.find(c => c.id === id) || CHARS[0];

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

    /** 出題の じゅんばん。さいしょの 2問は やさしく。まちがえた 問題は 3問ほど あとに もういちど */
    function createDeck(rng) {
        rng = rng || Math.random;
        let n = 0;
        const recent = [], again = [];
        return {
            next() {
                n++;
                const i = again.findIndex(x => x.at <= n);
                if (i >= 0) {
                    const q = Object.assign({}, again.splice(i, 1)[0].q, { review: true });
                    return arrange(rng, q);
                }
                let q;
                do { q = makeQuestion(rng, n <= 2 ? 'easy' : null, n === 1 ? 'target' : null); } while (recent.includes(q.key));
                recent.push(q.key);
                if (recent.length > 12) recent.shift();
                return q;
            },
            miss(q) { if (!again.some(x => x.q.key === q.key)) again.push({ q, at: n + 2 }); },
        };
    }

    /* ---------- 仲間 ---------- */
    function createParty(heroId, rng) {
        rng = rng || Math.random;
        const members = [{ id: charById(heroId).id, lv: 1, charge: 0 }];
        const get = id => members.find(m => m.id === id);
        const roll = id => {
            const m = get(id);
            return !!m && rng() < charById(id).rate[m.lv - 1];
        };
        return {
            members, get,
            /** パネルが 来る 前に 出る 力：'mage' ／ 'archer' ／ null（1問に 1つまで） */
            before() {
                if (roll('mage')) return 'mage';
                if (roll('archer')) return 'archer';
                return null;
            },
            /** まちがえた ときに 助ける 仲間：'knight' ／ 'bear' ／ null。
                used：もう この 問題で 力が 出たか（くまの ガードは やくそくなので いつでも 出る） */
            onMiss(used) {
                if (!used && roll('knight')) return 'knight';
                const b = get('bear');
                if (b && b.charge <= 0) { b.charge = charById('bear').recharge[b.lv - 1]; return 'bear'; }
                return null;
            },
            /** 自分で 正解：くまの ガードが ふっかつしたら true */
            onCorrect() {
                const b = get('bear');
                if (b && b.charge > 0) { b.charge--; return b.charge === 0; }
                return false;
            },
            /** 仲間が 来るか（count：いま なん問めか）。来る ときは その id */
            tryJoin(count) {
                const rest = CHARS.filter(c => !get(c.id));
                if (!rest.length || count < JOIN_FROM) return null;
                const must = members.length === 1 && count >= JOIN_BY;
                if (!must && rng() >= JOIN_RATE) return null;
                return pick(rng, rest).id;
            },
            join(id) { if (!get(id)) members.push({ id, lv: 1, charge: 0 }); },
            /** 宝箱の なかみ：{type:'heart'} か {type:'weapon', id, lv, name} か {type:'star'} */
            openChest(lives) {
                const up = members.filter(m => m.lv < 3);
                if (lives < LIVES && (!up.length || rng() < 0.4)) return { type: 'heart' };
                if (!up.length) return { type: 'star' };
                const m = pick(rng, up);
                m.lv++;
                if (m.id === 'bear') m.charge = Math.min(m.charge, charById('bear').recharge[m.lv - 1]);
                return { type: 'weapon', id: m.id, lv: m.lv, name: charById(m.id).weapons[m.lv - 1] };
            },
        };
    }

    const PRAISE = ['せいかい！', 'いいね！', 'すごい！', 'さえてる！', 'でんせつ！！'];
    function praiseOf(combo) {
        return PRAISE[combo >= 20 ? 4 : combo >= 12 ? 3 : combo >= 7 ? 2 : combo >= 3 ? 1 : 0];
    }

    /* ---------- きろく（こわれた データでも うごく ように） ---------- */
    function sanitize(o) {
        o = o && typeof o === 'object' ? o : {};
        const best = {};
        for (const m of MODES) {
            const v = Number(o.best && o.best[m.id]);
            best[m.id] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
        }
        return { hero: charById(o.hero).id, mode: modeById(o.mode).id, lite: o.lite === true, best };
    }

    root.KeisanQuestLogic = {
        LIVES, GATE_SEC, CHEST_NEED, JOIN_BY, MODES, CHARS, FORMS, TIER_FORMS, KINDS,
        modeById, charById, evaluate, makeQuestion, createDeck, createParty, praiseOf, sanitize,
    };
})(typeof window !== 'undefined' ? window : globalThis);
