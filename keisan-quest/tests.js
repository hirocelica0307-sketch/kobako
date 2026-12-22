/* けいさんクエスト ── きまりの たしかめ（node tests.js ／ tests.html） */
(function (root) {
    'use strict';
    if (!root.KeisanQuestLogic && typeof require === 'function') require('./logic.js');
    const L = root.KeisanQuestLogic;
    function seeded(seed) {
        let s = seed >>> 0;
        return () => {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function runTests() {
        const rows = [];
        const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail || '' });
        const E = L.evaluate;

        t('計算：かけ算が 先', E('7×8+44') === 100);
        t('計算：（ ）が 先', E('34+(8+12)') === 54 && E('50-(8+12)') === 30);

        /* 式の 形ごとに、答えと 数の 大きさ */
        const rng = seeded(1);
        for (const [name, f] of Object.entries(L.FORMS)) {
            let bad = '', made = 0;
            for (let T = 1; T <= 1000; T++) for (let k = 0; k < 15; k++) {
                const s = f(rng, T);
                if (!s) continue;
                made++;
                if (E(s) !== T || /(^|\D)0/.test(s) || s.includes('NaN')) bad = `${T}: ${s}`;
            }
            t(`式「${name}」の 答えが いつも 合う`, made > 0 && !bad, bad);
        }
        let carry = '';
        for (let T = 12; T < 100; T++) for (let k = 0; k < 20; k++) {
            const s = L.FORMS.plusEasy(rng, T);
            if (s) { const [a, b] = s.split('+').map(Number); if (a % 10 + b % 10 >= 10) carry = s; }
            const m = L.FORMS.minusEasy(rng, T);
            if (m) { const [a, b] = m.split('-').map(Number); if (a % 10 < b % 10 || a > 109) carry = m; }
            const c = L.FORMS.plusCarry(rng, T);
            if (c) { const [a, b] = c.split('+').map(Number); if (a % 10 + b % 10 < 10) carry = c; }
            const d = L.FORMS.minusBorrow(rng, T);
            if (d) { const [a, b] = d.split('-').map(Number); if (a % 10 >= b % 10) carry = d; }
        }
        t('くり上がり・くり下がりの 区別', !carry, carry);

        /* 問題 2まんこ */
        const tiers = {}, kinds = {}, left = [0, 0];
        let ng = '', tooBig = '', hundred = 0;
        const N = 20000;
        for (let i = 0; i < N; i++) {
            const q = L.makeQuestion(rng);
            tiers[q.tier] = (tiers[q.tier] || 0) + 1;
            kinds[q.kind] = (kinds[q.kind] || 0) + 1;
            left[q.correct]++;
            const good = q.options[q.correct], bad = q.options[1 - q.correct];
            const head = q.lines.join(' ');
            const show = `${head} ${q.options}`;
            let ok = good === q.good && bad === q.bad;
            if (q.kind === 'target' || q.kind === 'kuku') {
                const T = Number(/答えが (\d+)に/.exec(head)[1]);
                ok = ok && E(good) === T && E(bad) !== T;
                if (T === 100) hundred++;
            } else if (q.kind === 'compare') {
                ok = ok && (head.includes('大きい') ? E(good) > E(bad) : E(good) < E(bad));
            } else if (q.kind === 'blank') {
                const [l, r] = q.lines[1].split('=');
                ok = ok && E(l.replace('□', good)) === Number(r) && E(l.replace('□', bad)) !== Number(r);
            } else ok = ok && E(q.lines[1]) === Number(good) && good !== bad;
            for (const x of q.explain) { const [l, r] = x.split('='); if (E(l) !== Number(r)) ok = false; }
            if (!ok) ng = show;
            if ((show.match(/\d+/g) || []).some(n => Number(n) > 1200)) tooBig = show;
            if (q.options.some(s => s.length > 10 || /-\d+$/.test(s) && s[0] === '-')) tooBig = show;
        }
        t('2まん問：正しい ほうは いつも 1つだけ', !ng, ng);
        t('2まん問：2年生の 数の 大きさに おさまる', !tooBig, tooBig);
        t('むずかしさは 5：3：2 くらい', Math.abs(tiers.easy / N - 0.5) < 0.03 && Math.abs(tiers.hard / N - 0.2) < 0.03, JSON.stringify(tiers));
        t('5しゅるい ぜんぶ 出る', Object.keys(kinds).length === 5, JSON.stringify(kinds));
        t('「100に なる」が よく 出る', hundred / N > 0.1, String(hundred / N));
        t('左右は 半分ずつ', Math.abs(left[0] / N - 0.5) < 0.02);
        const dans = new Set();
        for (let i = 0; i < 4000; i++) { const q = L.makeQuestion(rng, null, 'kuku' ); dans.add(q.good[0]); }
        t('九九は 1〜9の だん ぜんぶ', dans.size === 9, [...dans].sort().join(''));

        /* 出題 */
        {
            const d = L.createDeck(seeded(5));
            const a = d.next(); const b = d.next();
            t('さいしょは「〜に なる 計算は どれ？」で やさしい', a.kind === 'target' && a.tier === 'easy' && b.tier === 'easy');
            d.miss(b);
            const after = [d.next(), d.next(), d.next()];
            t('まちがえた 問題が もういちど 出る', after.some(q => q.review && q.key === b.key));
            t('もういちどは 1回だけ', !Array.from({ length: 20 }, () => d.next()).some(q => q.review));
            const keys = Array.from({ length: 12 }, () => d.next().key);
            t('つづけて おなじ 問題は 出ない', new Set(keys).size === 12);
        }

        /* 仲間 */
        {
            const always = () => 0, never = () => 0.999;
            let p = L.createParty('bear', never);
            t('くま：さいしょの ミスは 守る', p.onMiss(true) === 'bear');
            t('くま：つづけては 守れない', p.onMiss(false) === null);
            let back = 0;
            for (let i = 1; i <= 10; i++) if (p.onCorrect()) back = i;
            t('くま：10問 正解で ふっかつ', back === 10 && p.onMiss(false) === 'bear');
            t('運が わるくても 15問めに 1体 来る', p.tryJoin(14) === null && p.tryJoin(15) !== null);
            p = L.createParty('knight', always);
            t('剣士：1問に 力は 1つまで', p.onMiss(true) === null && p.onMiss(false) === 'knight');
            t('剣士だけなら 先に 出る 力は ない', p.before() === null);
            p.join('mage'); p.join('mage'); p.join('archer'); p.join('bear');
            t('おなじ 仲間は ふえない・4体まで', p.members.length === 4 && p.tryJoin(50) === null);
            t('魔法使いが 先に 力を 出す', p.before() === 'mage');
            const r = seeded(9), q = L.createParty('knight', r);
            let hit = 0; for (let i = 0; i < 20000; i++) if (q.onMiss(false)) hit++;
            t('剣士の 力は 20% くらい', Math.abs(hit / 20000 - 0.2) < 0.015, String(hit / 20000));
            const c1 = q.openChest(3), c2 = q.openChest(3), c3 = q.openChest(3);
            t('宝箱：武器で レベル3まで', c1.lv === 2 && c2.lv === 3 && c3.type === 'star');
            t('宝箱：レベルが いっぱいで ハートが へって いれば ハート', q.openChest(1).type === 'heart');
        }
        t('時間：3分＝22問・5分＝37問', L.modeById('m3').gates === 22 && L.modeById('m5').gates === 37);
        t('こわれた きろくでも うごく', L.sanitize('x').hero === 'knight' && L.sanitize({ best: { m3: 'a' }, hero: 'zzz' }).best.m3 === 0);
        return rows;
    }
    root.runKeisanQuestTests = runTests;
    if (typeof module !== 'undefined' && typeof window === 'undefined') {
        const rows = runTests(), bad = rows.filter(r => !r.ok);
        for (const r of bad) console.log('NG', r.name, r.detail);
        console.log(bad.length ? `NG ${bad.length}こ` : `ぜんぶ OK（${rows.length}こ）`);
        process.exitCode = bad.length ? 1 : 0;
    }
})(typeof window !== 'undefined' ? window : globalThis);
