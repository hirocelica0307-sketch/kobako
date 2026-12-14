/* まなびじま ── もんだい（算数は 数を かえて 自動で 作る／国語は ことばの データから 作る）
   node でも ブラウザでも うごく。ManabiMondai に 入る。
   もんだいの かたち：
     { unit, tier, kind: 'choice' | 'num', text, choices?, answer, suffix?, key }
     kind 'choice' … choices の 中から answer（文字）を えらぶ
     kind 'num'    … 10キーで 数を 入れる。answer は 数（文字）。suffix は □の うしろの ことば（cm など） */
(function (root) {
    'use strict';

    function makeRng(seed) {
        let a = (seed >>> 0) || 1;
        const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const int = n => Math.floor(next() * n);
        return {
            next, int, range: (lo, hi) => lo + int(hi - lo + 1), pick: arr => arr[int(arr.length)],
            shuffle: arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = int(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; },
        };
    }

    /* ---------- 単元（24）。ならびは あいことばの ならびと おなじ。かえない こと ----------
       ready … 段階1で 出す 単元 */
    const UNITS = [
        // 算数（山）0〜9
        { id: 'hyou', subj: 'sansu', name: 'ひょうと グラフ' },
        { id: 'anzan', subj: 'sansu', name: 'たし算と ひき算', ready: true },
        { id: 'nagasa', subj: 'sansu', name: '長さ', ready: true },
        { id: 'kazu1000', subj: 'sansu', name: '1000までの 数', ready: true },
        { id: 'jikoku', subj: 'sansu', name: '時こくと 時間', ready: true },
        { id: 'kasa', subj: 'sansu', name: '水の かさ', ready: true },
        { id: 'katachi', subj: 'sansu', name: '三かく形と 四かく形' },
        { id: 'kakezan', subj: 'sansu', name: 'かけ算', ready: true },
        { id: 'hako', subj: 'sansu', name: 'はこの 形' },
        { id: 'kazu10000', subj: 'sansu', name: '10000までの 数と 分数', ready: true },
        // 国語（森）10〜17
        { id: 'katakana', subj: 'kokugo', name: 'かたかなで 書く ことば' },
        { id: 'kanji', subj: 'kokugo', name: '2年の かん字の 読み' },
        { id: 'shugo', subj: 'kokugo', name: 'しゅ語と じゅつ語' },
        { id: 'nakama', subj: 'kokugo', name: 'なかまの ことば', ready: true },
        { id: 'hantai', subj: 'kokugo', name: 'はんたいの いみ・にた いみ' },
        { id: 'yousu', subj: 'kokugo', name: 'ようすを あらわす ことば' },
        { id: 'kosoado', subj: 'kokugo', name: 'こそあど ことば' },
        { id: 'tsunagu', subj: 'kokugo', name: '文を つなぐ ことば' },
        // 生活（はたけ）18〜23
        { id: 'kisetsu', subj: 'seikatsu', name: 'きせつの しぜん' },
        { id: 'yasai', subj: 'seikatsu', name: 'やさいの そだて方' },
        { id: 'ikimono', subj: 'seikatsu', name: '生きもの' },
        { id: 'machi', subj: 'seikatsu', name: 'まちたんけん' },
        { id: 'kimari', subj: 'seikatsu', name: 'くらしの きまり・あんぜん' },
        { id: 'seichou', subj: 'seikatsu', name: '自分の せいちょう' },
    ];
    const UNIT_INDEX = {};
    UNITS.forEach((u, i) => { u.index = i; UNIT_INDEX[u.id] = i; });

    /* ---------- 算数 ---------- */
    const numQ = (text, answer, suffix) => ({ kind: 'num', text, answer: String(answer), suffix: suffix || '' });
    /** えらぶ もんだい。まちがいの こうほ（wrong）は こたえと ちがう ものを 3つまで */
    function choiceQ(rng, text, answer, wrong) {
        const ws = [];
        wrong.forEach(w => { const s = String(w); if (s !== String(answer) && !ws.includes(s)) ws.push(s); });
        const choices = rng.shuffle([String(answer)].concat(rng.shuffle(ws).slice(0, 3)));
        return { kind: 'choice', text, answer: String(answer), choices };
    }
    const hm = (h, m) => `${h}時${m ? m + '分' : ''}`;

    const MATH = {
        anzan(rng, tier) {
            if (tier === 0) {
                // 2けた ＋ 1けた（くり上がり なし）・何十 の たし算 ひき算
                if (rng.int(2)) { const a = rng.range(1, 8) * 10 + rng.range(0, 5), b = rng.range(1, 9 - (a % 10)); return numQ(`${a} ＋ ${b} ＝ □`, a + b); }
                const a = rng.range(3, 9) * 10, b = rng.range(1, a / 10 - 1) * 10; return numQ(`${a} － ${b} ＝ □`, a - b);
            }
            if (tier === 1) {
                // 2けた ± 何十・2けた ± 2けた（くり上がり・くり下がり なし）
                if (rng.int(2)) { const a = rng.range(11, 49), b = rng.range(1, 4) * 10 + rng.range(0, 9 - (a % 10)); return numQ(`${a} ＋ ${b} ＝ □`, a + b); }
                const a = rng.range(30, 99), b = rng.range(1, Math.floor(a / 10) - 1) * 10 + rng.range(0, a % 10); return numQ(`${a} － ${b} ＝ □`, a - b);
            }
            // くり上がり・くり下がり あり
            if (rng.int(2)) { let a, b; do { a = rng.range(15, 69); b = rng.range(12, 29); } while ((a % 10) + (b % 10) < 10 || a + b > 99); return numQ(`${a} ＋ ${b} ＝ □`, a + b); }
            let a, b; do { a = rng.range(31, 98); b = rng.range(12, 49); } while ((a % 10) >= (b % 10) || b >= a); return numQ(`${a} － ${b} ＝ □`, a - b);
        },
        nagasa(rng, tier) {
            if (tier === 0) {
                if (rng.int(3) === 0) return numQ('1cm ＝ □mm', 10, 'mm');
                const c = rng.range(2, 9); return numQ(`${c}cm ＝ □mm`, c * 10, 'mm');
            }
            if (tier === 1) {
                const c = rng.range(2, 15), m = rng.range(1, 9);
                if (rng.int(2)) return numQ(`${c}cm${m}mm ＝ □mm`, c * 10 + m, 'mm');
                return numQ(`${c * 10 + m}mm ＝ ${c}cm □mm`, m, 'mm');
            }
            const k = rng.int(3);
            if (k === 0) return numQ('1m ＝ □cm', 100, 'cm');
            const c = rng.range(1, 9) * 10 + rng.range(0, 9) * (rng.int(2));
            if (k === 1) return numQ(`1m${c}cm ＝ □cm`, 100 + c, 'cm');
            return numQ(`${100 + c}cm ＝ 1m □cm`, c, 'cm');
        },
        kazu1000(rng, tier) {
            if (tier === 0) {
                const h = rng.range(1, 9), t = rng.range(0, 9), o = rng.range(1, 9);
                return numQ(`100を ${h}こ、10を ${t}こ、1を ${o}こ あわせた 数は？`, h * 100 + t * 10 + o);
            }
            if (tier === 1) {
                if (rng.int(2)) { const n = rng.range(12, 99); return numQ(`10を ${n}こ あつめた 数は？`, n * 10); }
                // 1・10・100 ずつ ふえる ならび（4つめが 1000を こえない）
                const step = rng.pick([1, 10, 100]);
                const start = step === 100 ? rng.range(1, 6) * 100 : step === 10 ? rng.range(10, 95) * 10 - 40 : rng.range(100, 990);
                const s = [0, 1, 2].map(i => start + step * i);
                return numQ(`${s[0]}、${s[1]}、${s[2]}、□`, s[2] + step);
            }
            if (rng.int(2)) {
                const d = rng.pick([1, 10, 100]);
                return numQ(`1000より ${d} 小さい 数は？`, 1000 - d);
            }
            let a, b; do { a = rng.range(100, 999); b = Math.floor(a / 100) * 100 + rng.range(0, 99); } while (a === b);
            return choiceQ(rng, `大きい ほうは どちら？`, Math.max(a, b), [Math.min(a, b)]);
        },
        jikoku(rng, tier) {
            if (tier === 0) {
                return rng.pick([() => numQ('1時間 ＝ □分', 60, '分'), () => numQ('1日 ＝ □時間', 24, '時間'), () => numQ('午前は □時間', 12, '時間')])();
            }
            if (tier === 1) {
                const h = rng.range(7, 10), m = rng.range(0, 5) * 5, add = rng.pick([10, 20, 30]);
                if (m + add >= 60) return numQ(`${hm(h, m)}から ${hm(h + 1, m + add - 60)}までは 何分？`, add, '分');
                const ans = hm(h, m + add);
                return choiceQ(rng, `${hm(h, m)}の ${add}分 あとの 時こくは？`, ans, [hm(h, m + add + 5), hm(h + 1, m + add), hm(h, Math.max(0, m - add)) === ans ? hm(h, m + add + 10) : hm(h, Math.max(0, m - add)), hm(h, m + add + 10)]);
            }
            const h = rng.range(7, 10), m = rng.range(7, 11) * 5, add = rng.pick([20, 30, 40]);
            const m2 = m + add;
            if (rng.int(2)) return numQ(`${hm(h, m)}から ${hm(h + 1, m2 - 60)}までは 何分？`, add, '分');
            const ans = hm(h + 1, m2 - 60);
            return choiceQ(rng, `${hm(h, m)}の ${add}分 あとの 時こくは？`, ans, [hm(h, m2 - 60), hm(h + 1, m2 - 50), hm(h + 2, m2 - 60)]);
        },
        kasa(rng, tier) {
            if (tier === 0) return rng.pick([() => numQ('1L ＝ □dL', 10, 'dL'), () => numQ('1dL ＝ □mL', 100, 'mL'), () => { const l = rng.range(2, 9); return numQ(`${l}L ＝ □dL`, l * 10, 'dL'); }])();
            if (tier === 1) {
                const l = rng.range(1, 6), d = rng.range(1, 9);
                if (rng.int(2)) return numQ(`${l}L${d}dL ＝ □dL`, l * 10 + d, 'dL');
                return numQ(`${l * 10 + d}dL ＝ ${l}L □dL`, d, 'dL');
            }
            if (rng.int(3) === 0) return numQ('1L ＝ □mL', 1000, 'mL');
            let a, b, c, d; do { a = rng.range(1, 4); b = rng.range(1, 9); c = rng.range(1, 3); d = rng.range(1, 9); } while (b + d < 10);
            return numQ(`${a}L${b}dL ＋ ${c}L${d}dL ＝ □dL`, (a + c) * 10 + b + d, 'dL');
        },
        kakezan(rng, tier) {
            const dans = tier === 0 ? [2, 5, 3] : tier === 1 ? [4, 6, 7] : [8, 9, 6, 7];
            const a = rng.pick(dans), b = rng.range(1, 9);
            if (tier === 2 && rng.int(3) === 0) return numQ(`□ × ${b} ＝ ${a * b}`, a);
            if (rng.int(4) === 0) return numQ(`1ふくろに ${a}こずつ 入って います。${b}ふくろで 何こ？`, a * b, 'こ');
            return numQ(`${a} × ${b} ＝ □`, a * b);
        },
        kazu10000(rng, tier) {
            if (tier === 0) {
                const th = rng.range(1, 9), h = rng.range(0, 9);
                return numQ(`1000を ${th}こ、100を ${h}こ あわせた 数は？`, th * 1000 + h * 100);
            }
            if (tier === 1) {
                if (rng.int(2)) { const a = rng.range(1, 9), b = rng.range(1, 9), c = rng.range(0, 9), d = rng.range(1, 9); return numQ(`${a}000 ＋ ${b}00 ＋ ${c ? c + '0 ＋ ' : ''}${d} ＝ □`, a * 1000 + b * 100 + c * 10 + d); }
                const d = rng.pick([1, 10, 100, 1000]);
                return numQ(`10000より ${d} 小さい 数は？`, 10000 - d);
            }
            const n = rng.pick([2, 3, 4, 8]);
            const fr = k => `${k}分の1`;
            if (rng.int(2)) return choiceQ(rng, `もとの 大きさを 同じ 大きさに ${n}つに 分けた 1つ分は？`, fr(n), [2, 3, 4, 8].filter(k => k !== n).map(fr));
            return choiceQ(rng, `${fr(n)}を ${n}こ あつめると？`, 'もとの 大きさ', ['もとの 大きさの 2ばい', `${fr(n * 2)}`, '0']);
        },
    };

    /* ---------- 国語：なかまの ことば ----------
       カテゴリの なかみは、ほかの カテゴリと かさならない こと（tests.js で たしかめる） */
    const NAKAMA = [
        { name: 'くだもの', up: 'たべもの', words: ['りんご', 'みかん', 'ぶどう', 'もも', 'バナナ', 'いちご', 'メロン', 'なし'] },
        { name: 'やさい', up: 'たべもの', words: ['にんじん', 'キャベツ', 'トマト', 'なす', 'きゅうり', 'ピーマン', 'だいこん', 'たまねぎ'] },
        { name: 'のりもの', words: ['でんしゃ', 'バス', 'ひこうき', 'ふね', 'じてん車', 'タクシー', 'トラック'] },
        { name: 'どうぶつ', up: '生きもの', words: ['いぬ', 'ねこ', 'ライオン', 'ぞう', 'きりん', 'うさぎ', 'さる', 'くま'] },
        { name: '虫', up: '生きもの', words: ['ちょう', 'とんぼ', 'せみ', 'かぶとむし', 'ばった', 'あり', 'てんとうむし'] },
        { name: '魚', up: '生きもの', words: ['まぐろ', 'さけ', 'さば', 'いわし', 'たい', 'あじ'] },
        { name: '花', words: ['チューリップ', 'ひまわり', 'あさがお', 'たんぽぽ', 'コスモス', 'バラ'] },
        { name: 'がっき', words: ['ピアノ', 'たいこ', 'ふえ', 'カスタネット', 'トライアングル', 'もっきん'] },
        { name: 'ぶんぼうぐ', words: ['えんぴつ', 'けしゴム', 'じょうぎ', 'ノート', 'はさみ', 'のり'] },
        { name: '天気', words: ['はれ', 'くもり', '雨', '雪'] },
        { name: 'きせつ', words: ['春', '夏', '秋', '冬'] },
        { name: '色', words: ['赤', '青', '黄色', '白', '黒', 'みどり'] },
        { name: '家ぞく', words: ['父', '母', '兄', '姉', '弟', '妹'] },
        { name: '体の ぶぶん', words: ['頭', '手', '足', '目', '耳', '口'] },
    ];
    const UPPER = ['たべもの', '生きもの'];
    const KOKUGO = {
        nakama(rng, tier) {
            if (tier === 0) {
                // 3つの ことばを まとめて いう ことば
                const c = rng.pick(NAKAMA), ws = rng.shuffle(c.words).slice(0, 3);
                return choiceQ(rng, `「${ws.join('・')}」を まとめて いう ことばは？`, c.name, rng.shuffle(NAKAMA.filter(x => x !== c)).map(x => x.name));
            }
            if (tier === 1) {
                // なかまに 入らない ことば
                const c = rng.pick(NAKAMA), ws = rng.shuffle(c.words).slice(0, 3);
                const o = rng.pick(NAKAMA.filter(x => x !== c && !(x.up && x.up === c.up)));
                const odd = rng.pick(o.words);
                const choices = rng.shuffle(ws.concat([odd]));
                return { kind: 'choice', text: `「${c.name}」の なかまに 入らない ことばは どれ？`, answer: odd, choices };
            }
            // 大きな なかま（2だんの なかま）
            const k = rng.int(3);
            const withUp = NAKAMA.filter(x => x.up);
            if (k === 0) {
                const up = rng.pick(UPPER), subs = withUp.filter(x => x.up === up).map(x => x.name);
                return choiceQ(rng, `「${subs.join('・')}」を まとめて いう ことばは？`, up, UPPER.filter(u => u !== up).concat(['のりもの', 'ぶんぼうぐ', 'きせつ']));
            }
            const c = rng.pick(withUp), w = rng.pick(c.words);
            if (k === 1) {
                // いちばん 大きな なかまを あらわす ことば
                return choiceQ(rng, 'いちばん 大きな なかまを あらわす ことばは どれ？', c.up, [c.name, w, rng.pick(c.words.filter(x => x !== w))]);
            }
            // 「〇〇」は 何の なかま？（大きな なかまで こたえる）
            return choiceQ(rng, `「${w}」は、「${c.name}」の なかまです。もっと 大きな なかまで いうと？`, c.up, UPPER.filter(u => u !== c.up).concat(['のりもの', 'ぶんぼうぐ']));
        },
    };

    const MAKERS = Object.assign({}, MATH, KOKUGO);
    const readyUnits = subj => UNITS.filter(u => u.ready && MAKERS[u.id] && (!subj || u.subj === subj)).map(u => u.index);

    /** 1もん つくる。key は おなじ もんだいを 見分ける ため */
    function makeQuestion(unitIndex, tier, rng) {
        const u = UNITS[unitIndex];
        const q = MAKERS[u.id](rng, tier);
        q.unit = unitIndex;
        q.tier = tier;
        q.key = u.id + ':' + q.text + (q.choices ? '|' + q.choices.slice().sort().join(',') : '');
        return q;
    }
    /** こたえあわせ。数は 前の 0 や 空白を むしする */
    function judge(q, input) {
        const s = String(input == null ? '' : input).replace(/\s/g, '');
        if (q.kind === 'num') return s !== '' && /^\d+$/.test(s) && Number(s) === Number(q.answer);
        return s === q.answer.replace(/\s/g, '');
    }

    const api = { makeRng, UNITS, UNIT_INDEX, MAKERS, NAKAMA, UPPER, readyUnits, makeQuestion, judge };
    root.ManabiMondai = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
