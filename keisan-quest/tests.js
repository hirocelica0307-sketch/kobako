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

        /* ステージの 問題 */
        for (let n = 1; n <= 10; n++) {
            let ng = '', max = 0;
            const skills = new Set(), kinds = new Set();
            for (let i = 0; i < 3000; i++) {
                const boss = i % 3 === 0, q = L.stageQuestion(rng, n, boss);
                const good = q.options[q.correct], bad = q.options[1 - q.correct], head = q.lines.join(' ');
                let ok = good === q.good && bad === q.bad;
                if (q.kind === 'target') { const T = Number(/答えが (\d+)に/.exec(head)[1]); ok = ok && E(good) === T && E(bad) !== T; }
                else if (q.kind === 'compare') ok = ok && (head.includes('大きい') ? E(good) > E(bad) : E(good) < E(bad));
                else if (q.kind === 'blank') {
                    const [l, r] = q.lines[1].split('=');
                    ok = ok && E(l.replace('□', good)) === Number(r) && E(l.replace('□', bad)) !== Number(r);
                } else ok = ok && E(q.lines[1]) === Number(good) && good !== bad;
                if (Number(good) < 1 || Number(bad) < 1 || /NaN|null|undefined|x/.test(head + good + bad)) ok = false;
                if (q.options.some(s => s.length > 10)) ok = false;
                if (boss && !L.STAGES[n - 1].pool.some(p => p[0] === q.skill)) ok = false;
                if (!ok) ng = `${head} ${q.options}`;
                skills.add(q.skill); kinds.add(q.kind);
                for (const x of q.explain) { const v = E(x.split('=')[0]); max = Math.max(max, v); if (v < 0 || !Number.isInteger(v)) ng = x; }
            }
            t(`ステージ${n}：3000問 ぜんぶ 正しい`, !ng, ng);
            t(`ステージ${n}：その ステージの 問題が ぜんぶ 出る`, L.STAGES[n - 1].pool.every(p => skills.has(p[0])), [...skills].join());
            if (n === 1) t('ステージ1の 答えは 18まで', max <= 18, String(max));
        }
        {
            const carry = f => { for (let i = 0; i < 500; i++) { const [a, op, b] = f(rng).match(/\d+|\D/g); const x = a % 10, y = b % 10; if (op === '+' ? x + y >= 10 : x < y) return true; } return false; };
            const S = L.SKILLS;
            t('くり上がり なしの たね', ['plus1', 'minus1', 'plus21', 'minus21', 'plus22', 'minus22', 'tens'].every(k => !carry(S[k]) || k === 'minus1'));
            let all = true;
            for (const k of ['plus1c', 'minus1b', 'plus21c', 'minus21b', 'plus22c', 'minus22b', 'plus3']) for (let i = 0; i < 300; i++) {
                const [a, op, b] = S[k](rng).match(/\d+|\D/g); const x = a % 10, y = b % 10;
                if (!(op === '+' ? x + y >= 10 || k === 'plus1c' : x < y)) all = false;
            }
            t('くり上がり・くり下がり ありの たね', all);
        }

        /* 仲間 */
        {
            const always = () => 0, never = () => 0.999;
            const one = (id, items) => [{ id, items: items || [] }];
            let p = L.createParty(one('bear'), never);
            t('くま：さいしょの ミスは 守る', p.onMiss(true) === 'bear');
            t('くま：つづけては 守れない', p.onMiss(false) === null);
            let back = 0;
            for (let i = 1; i <= 10; i++) if (p.onCorrect().back) back = i;
            t('くま：10問 正解で ふっかつ', back === 10 && p.onMiss(false) === 'bear');
            p = L.createParty(one('knight'), always);
            t('剣士：1問に 技は 1つまで', p.onMiss(true) === null && p.onMiss(false) === 'knight');
            t('ボス戦では いつもの 技は 出ない', p.onMiss(false, true) === null && L.createParty(one('bear'), always).onMiss(false, true) === null);
            p.wall = true;
            t('鉄のかべは ボス戦でも 1回だけ 守る', p.onMiss(false, true) === 'wall' && p.onMiss(false, true) === null);
            p.join('mage'); p.join('mage'); p.join('archer'); p.join('bear');
            t('おなじ 仲間は ふえない・4体まで', p.members.length === 4 && p.tryJoin(1) === null);
            for (let i = 0; i < 9; i++) p.onCorrect();
            t('必殺技は 9問では まだ', !p.ready('knight'));
            t('必殺技は 10問で まんたん', p.onCorrect().full.length === 4 && p.ready('mage'));
            p.spend('mage');
            t('つかった 人だけ ゲージが 0', !p.ready('mage') && p.ready('knight'));
            const rate = (id, items) => { const r = seeded(9), q = L.createParty(one(id, items), r); let h = 0; for (let i = 0; i < 20000; i++) if (id === 'knight' ? q.onMiss(false) : q.before()) h++; return h / 20000; };
            t('アイテムで いつもの 技が 出やすくなる', [['knight', [], .2], ['knight', ['hat'], .25], ['knight', ['weapon', 'hat', 'cape'], .35], ['mage', [], .1], ['mage', ['cape', 'hat'], .16], ['archer', ['weapon', 'hat', 'cape'], .3]]
                .every(([id, it, want]) => Math.abs(rate(id, it) - want) < 0.015));
            const r = seeded(3), q = L.createParty(one('knight'), r);
            let j = 0, it = 0;
            for (let i = 0; i < 100000; i++) { if (q.tryJoin(L.PACES[0].rate)) j++; const x = L.createParty(one('knight'), r).tryItem(L.PACES[0].rate); if (x) it++; }
            t('ストーリー：仲間も アイテムも 1問 1%', Math.abs(j / 1e5 - 0.01) < 0.0015 && Math.abs(it / 1e5 - 0.01) < 0.0015, `${j} ${it}`);
            const got = new Set(); for (let i = 0; i < 3; i++) got.add(q.tryItem(1).kind);
            t('アイテムは おなじ ものが 出ない・いる 仲間だけ', got.size === 3 && q.tryItem(1) === null);
            t('宝箱：ストーリーは ハートか ゲージ', q.openChest(3, true).type === 'gauge' && L.createParty(one('knight'), always).openChest(1, true).type === 'heart');
        }

        /* 合言葉 */
        {
            const r = seeded(77);
            let same = true, wrong = 0, tries = 0;
            t('合言葉の 字は 64しゅるい', L.KANA.length === 64 && new Set(L.KANA).size === 64);
            for (let i = 0; i < 3000; i++) {
                const s = L.newStory();
                for (const c of L.CHARS) if (r() < 0.6) s.team[c.id] = L.ITEM_KINDS.filter(() => r() < 0.5);
                if (!Object.keys(s.team).length) s.team.mage = [];
                s.hero = Object.keys(s.team)[Math.floor(r() * Object.keys(s.team).length)];
                s.cleared = Math.floor(r() * 11);
                for (let n = 1; n <= s.cleared; n++) if (r() < 0.5) s.crowns.push(n);
                s.treasures = L.TREASURE_IDS.filter(() => r() < 0.5);
                s.friends = L.FRIENDS.map(f => f.id).filter(() => r() < 0.5);
                const w = L.encodeStory(s);
                if (w.length !== 12 || JSON.stringify(L.decodeStory(w)) !== JSON.stringify(L.sanitizeStory(s))) same = false;
                for (let k = 0; k < 5; k++) {
                    const at = Math.floor(r() * 12), ch = L.KANA[Math.floor(r() * 64)];
                    if (ch === w[at]) continue;
                    tries++; if (L.decodeStory(w.slice(0, at) + ch + w.slice(at + 1))) wrong++;
                }
            }
            t('合言葉で まったく おなじ ところから', same);
            t('1字の 書きまちがいは わかる', wrong <= 1, `${wrong}/${tries}`);
            {
                const a = L.decodeStory('よららばのふこおへねごも'), b = L.decodeStory('たうつおおぐぞまんぎふず');
                t('まえの 合言葉も つかえる', !!a && a.cleared === 10 && Object.keys(a.team).join() === 'knight' && !!b && b.cleared === 9 && Object.keys(b.team).length === 4 && !a.friends.length);
                const r2 = seeded(8), all = L.CHARS.map(c => ({ id: c.id })), n = 40000;
                const q = L.createParty(all, r2, ['skmage', 'king']); let m = 0, k = 0;
                for (let i = 0; i < n; i++) { if (q.friendSkill('skmage')) m++; if (q.friendSkill('king')) k++; }
                t('とくべつな 仲間の 技の わりあい', Math.abs(m / n - 0.15) < 0.01 && Math.abs(k / n - 0.1) < 0.01, `${m / n} ${k / n}`);
                const e = L.createParty(all, r2);
                t('とくべつな 仲間は はやい モードだけ', e.tryJoin(1) === null && ['skmage', 'king'].includes(e.tryJoin(1, true)) && !e.friendSkill('king'));
                e.join('king'); e.join('king'); e.onCorrect(L.KING_GAUGE);
                t('とくべつな 仲間は 4体と べつ・ゲージ 3ばい', e.members.length === 4 && e.friends.join() === 'king' && e.get('mage').gauge === 3);
            }
            t('あいだの あき・ちがう 字', L.decodeStory('') === null && L.decodeStory('アアアアアアアアアアアア') === null);
            const s = L.newStory(); s.hero = 'knight'; s.team.knight = [];
            const w = L.encodeStory(s);
            t('4字ずつ あけて 入れても よい', !!L.decodeStory(`${w.slice(0, 4)} ${w.slice(4, 8)}　${w.slice(8)}`));
            t('宝物：1回めと 2回めで ちがう・3回めは なし', L.clearStage(s, 1, true) === 'four_leaf_clover' && L.clearStage(s, 1, false) === 'feather' && L.clearStage(s, 1, false) === null && s.cleared === 1 && s.crowns.length === 1);
            t('宝物 20こ・ぜんぶ 名前が ある', L.TREASURE_IDS.length === 20 && L.TREASURE_IDS.every(x => L.TREASURES[x]));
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
