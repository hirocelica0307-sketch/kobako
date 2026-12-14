/* きまりの たしかめ（ブラウザで tests.html を ひらくと 動きます。node tests.js でも 動きます）
   もんだいが とける こと・こたえが 1つに きまる こと・データの まちがいを しらべます。 */
(function (root) {
    'use strict';
    const G = root.PurintoGen || require('./gen.js');
    const D = root.PurintoData || require('./data.js');
    const S = root.PurintoSheets || require('./sheets.js');
    const TB = root.PurintoTetsubou || require('./tetsubou.js');
    const K = root.PurintoSakubun || require('./sakubun.js');
    const GK = root.PurintoGenkou || require('./genkou.js');
    const F = root.PurintoFinder || require('./finder.js');
    const KK = root.PurintoKuku || require('./kuku.js');
    const AW = root.PurintoAward || require('./award.js');
    const OF = root.PurintoOffice || require('./office.js');

    function runTests() {
        const rows = [];
        const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail || '' });

        /* さいころ */
        const a = G.makeRng(7), b = G.makeRng(7);
        t('おなじ たねなら おなじ ならび', [1, 2, 3].every(() => a.next() === b.next()));
        t('shuffle は なかみを かえない', G.makeRng(3).shuffle([1, 2, 3, 4, 5]).sort().join() === '1,2,3,4,5');

        /* もじの かぞえかた（ことばかいだん の きまり） */
        const cnt = w => G.moraSplit(w).length;
        t('らっこ ＝ 3もじ', cnt('らっこ') === 3);
        t('ティッシュ ＝ 3もじ', cnt('ティッシュ') === 3);
        t('パーティ ＝ 3もじ', cnt('パーティ') === 3);
        t('パーティー ＝ 4もじ', cnt('パーティー') === 4);
        t('きょうりゅう ＝ 4もじ', cnt('きょうりゅう') === 4, G.moraSplit('きょうりゅう').join('/'));
        t('カタカナ → ひらがな', G.toHira('ライオン') === 'らいおん');

        /* ものがたり めいろ */
        for (const s of D.STORIES) {
            const forks = s.parts.filter(p => typeof p !== 'string');
            t(`おはなし「${s.title}」: わかれみちの 1もじめが ちがう`, forks.every(f => G.chars(f.ok)[0] !== G.chars(f.ng)[0]));
            let total = 0;
            for (const p of s.parts) total += typeof p === 'string' ? G.chars(p).length : G.chars(p.ok).length + G.chars(p.ng).length;
            t(`おはなし「${s.title}」: 1まいに はいる ながさ（${total}マス）`, total <= 66);
            const [mw, mh] = G.mazeDims(total, 186 / 160);
            const m = G.storyMaze(s, mw, mh, G.makeRng(11)) || G.storyMaze(s, mw, mh + 1, G.makeRng(12));
            t(`おはなし「${s.title}」: めいろが できる`, !!m);
            if (!m) continue;
            const main = m.main;
            let adj = true;
            for (let i = 1; i < main.length; i++) if (Math.abs(main[i][0] - main[i - 1][0]) + Math.abs(main[i][1] - main[i - 1][1]) !== 1) adj = false;
            t(`おはなし「${s.title}」: みちは となりへ 1マスずつ`, adj);
            /* みちが となりどうし くっついて いないか（つながって いる マス いがい） */
            const allCells = [...m.cells.keys()].map(k => k.split(',').map(Number));
            const links = new Set();
            const link = (p, q) => links.add([p.join(','), q.join(',')].sort().join('|'));
            for (let i = 1; i < main.length; i++) link(main[i - 1], main[i]);
            m.branches.forEach(br => { link(main[br.at], br.cells[0]); for (let i = 1; i < br.cells.length; i++) link(br.cells[i - 1], br.cells[i]); });
            let touch = 0;
            for (const [x, y] of allCells) for (const [dx, dy] of [[1, 0], [0, 1]]) {
                const k2 = (x + dx) + ',' + (y + dy);
                if (m.cells.has(k2) && !links.has([x + ',' + y, k2].sort().join('|'))) touch++;
            }
            t(`おはなし「${s.title}」: べつの みちと くっつかない`, touch === 0, `${touch}か所`);
            t(`おはなし「${s.title}」: よむと ただしい ぶんに なる`, main.map(([x, y]) => m.cells.get(x + ',' + y).ch).join('') === m.text);
        }

        /* けいさん めいろ */
        for (const lv of ['add1', 'sub1', 'mix2', 'mul2', 'mix3']) {
            const e = S.CATALOG.find(c => c.id === 'calcmaze');
            const html = S.buildSheet(e, { level: lv }, 5).page;
            t(`けいさん めいろ（${lv}）が できる`, html.includes('class="cmaze"'));
        }
        const path = G.cornerPath(6, 8, 17, G.makeRng(9));
        t('けいさん めいろの みちは ゴールまで とどく', path && path[path.length - 1].join() === '5,7' && path.length >= 17);
        const L = { ops: ['+'], min: 0, max: 10, maxA: 20 };
        const r1 = G.makeRng(1);
        let exprOk = true;
        for (let i = 0; i < 50; i++) {
            const e = G.makeExpr(L, 10, r1), d = G.makeDecoy(L, 10, r1);
            if (!e || eval(e.text.replace('＋', '+')) !== 10) exprOk = false;
            if (!d || eval(d.text.replace('＋', '+')) === 10) exprOk = false;
        }
        t('しきの こたえが ただしい・まよわせる しきは ちがう こたえ', exprOk);

        /* ことば さがし */
        for (const th of D.WS_THEMES) {
            const words = th.words.slice(0, 8).map(w => ({ word: w }));
            const ws = G.wordSearch(words, 8, 8, 'mid', th.script === 'kata' ? D.KATA_FILL : D.HIRA_FILL, G.makeRng(3));
            t(`ことばさがし「${th.title}」: ぜんぶ 1かいずつ かくれて いる`, ws && ws.placed.every(p => G.countWord(ws.grid, p.word, G.WS_DIRS.mid) === 1));
        }
        t('まわぶん（トマト）も 1かいと かぞえる', G.countWord([['ト', 'マ', 'ト']], 'トマト', G.WS_DIRS.hard) === 1);

        /* まほうじん */
        t('ロ・シュの まほうじん', G.isMagic(G.LO_SHU));
        t('まわしても うらがえしても まほうじん（8とおり）', G.symmetries(G.LO_SHU).every(G.isMagic) && new Set(G.symmetries(G.LO_SHU).map(g => g.flat().join())).size === 8);
        let magicOk = true;
        for (let i = 0; i < 20; i++) {
            const q = G.magicSquare(6, i % 4, G.makeRng(i + 1));
            if (!q || G.magicSolutions(q.puzzle, q.holes, q.holes.map(([x, y]) => q.answer[y][x])) !== 1) magicOk = false;
        }
        t('あなあき まほうじんの こたえは 1つだけ', magicOk);

        /* ピラミッド */
        const pr = G.pyramidFrom([1, 2, 3]);
        t('ピラミッド 1・2・3 → 3・5 → 8', pr[1].join() === '3,5' && pr[2][0] === 8);
        let pyrOk = true;
        for (let i = 0; i < 20; i++) {
            const q = G.pyramid(5, 1, 9, 'hard', G.makeRng(i + 1));
            if (!G.pyramidSolvable(q.rows, q.known) || q.known.flat().every(Boolean)) pyrOk = false;
        }
        t('あなあき ピラミッドは けいさんで ぜんぶ うまる', pyrOk);

        /* ナンプレ */
        for (const n of [4, 6]) {
            let ok = true;
            for (let i = 0; i < 8; i++) {
                const q = G.sudoku(n, n === 4 ? 5 : 14, G.makeRng(i + 1));
                if (G.sudokuCount(q.puzzle, n) !== 1) ok = false;
                for (let y = 0; y < n; y++) {
                    if (new Set(q.answer[y]).size !== n) ok = false;
                    if (new Set(q.answer.map(r => r[y])).size !== n) ok = false;
                }
            }
            t(`ナンプレ ${n}×${n}: こたえが 1つ・たて よこ そろう`, ok);
        }

        /* きごう さがし */
        t('かぞえない きまり（🍌の すぐ みぎの 🍎）', G.countSymbols(['🍎', '🍌', '🍎', '🍎'], '🍎', '🍌') === 2);

        /* てん つなぎ */
        t('かがみ うつし', G.transformLines([[0, 0, 1, 0]], 4, 'mirror')[0].join() === '3,0,2,0');
        t('さかさま うつし', G.transformLines([[0, 0, 1, 0]], 4, 'rotate')[0].join() === '3,3,2,3');
        const fig = G.dotFigure(4, 7, true, G.makeRng(2));
        t('てんつなぎの せんは となりの てんどうし', fig.length === 7 && fig.every(([x1, y1, x2, y2]) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2)) === 1));

        /* まちがい さがし */
        const df = G.differences(5, 5, D.PIC_SETS.animals, 5, G.makeRng(4));
        let diffCount = 0;
        for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (df.left[y][x] !== df.right[y][x]) diffCount++;
        t('まちがいは きめた かずだけ', diffCount === 5 && df.spots.length === 5);

        /* はんぶんの え */
        for (const p of D.HALF_PICS) {
            t(`はんぶんの え「${p.title}」: さゆう たいしょう`, G.isSymmetric(p.rows) && p.rows.every(r => r.length === p.rows[0].length));
            t(`はんぶんの え「${p.title}」: いろが きまって いる`, p.rows.join('').replace(/\./g, '').split('').every(c => D.HALF_COLORS[c]));
        }
        t('ランダムな かたちも さゆう たいしょう', G.isSymmetric(G.randomHalfPicture(10, 10, G.makeRng(5))));

        /* あたまの もじ */
        for (const w of D.HEAD_TARGETS) {
            const q = G.headQuiz(D.WORDS, w, G.makeRng(1));
            t(`あたまの もじ「${w}」: えが そろう`, q && q.map(d => G.toHira(d.word)[0]).join('') === w);
        }

        /* ならびかえ */
        let scrOk = true;
        for (const w of D.WORDS) {
            const ms = G.moraSplit(w.word);
            if (new Set(ms).size < 2) continue;
            const s = G.scramble(w.word, G.makeRng(ms.length));
            if (s.join('') === ms.join('') || s.slice().sort().join() !== ms.slice().sort().join()) scrOk = false;
        }
        t('ならびかえは もとの ことばと ちがう・もじは おなじ', scrOk);

        /* ビンゴ */
        for (const th of D.BINGO_THEMES) {
            t(`ビンゴ「${th.title}」: 4×4 が つくれる（${th.items.length}こ）`, th.items.length >= 16);
            t(`ビンゴ「${th.title}」: おなじ おだいが ない`, new Set(th.items.map(i => i[1])).size === th.items.length);
        }

        /* かんじ */
        t('かんじ たしざん: おなじ こたえが ない', new Set(D.KANJI_ADD.map(k => k.kanji)).size === D.KANJI_ADD.length);


        /* さくぶん（あのね にっき） */
        const allOdai = K.CATEGORIES.flatMap(c => c.items);
        t(`お題の ばんごうが かぶらない（${allOdai.length}こ）`, new Set(allOdai.map(o => o.id)).size === allOdai.length);
        t('お題が 200こ いじょう', allOdai.length >= 200, String(allOdai.length));
        const kanjiOut = [];
        const textsOf = [...allOdai.map(o => o.text), ...K.CATEGORIES.flatMap(c => [c.title, c.short, c.nerai, ...c.words]), ...K.RULES_OF_ODAI,
            ...Object.values(K.ORGANIZERS).flat(2), ...Object.values(K.WEB_PROMPTS).flat(), ...K.POINTS_LOW.list, ...K.POINTS_LOW.special, ...K.POINTS_LOW.stars,
            ...K.POINTS_MID.steps.flatMap(([h, l]) => [h, ...l]), ...K.POINTS_MID.special, ...K.POINTS_MID.stars];
        for (const x of textsOf) {
            const bare = x.replace(/\{[^|{}]+\|[^{}]+\}/g, '');
            if (/[\u4e00-\u9fff々]/.test(bare)) kanjiOut.push(x);
        }
        t('漢字には ぜんぶ ふりがなが ある', kanjiOut.length === 0, kanjiOut.slice(0, 3).join(' / '));
        t('なかまの かたちに あう 図と ふきだしが ある', K.CATEGORIES.every(c => K.ORGANIZERS[c.type] && K.WEB_PROMPTS[c.type]));
        const an = S.CATALOG.find(c => c.id === 'anone'), anm = S.CATALOG.find(c => c.id === 'anone-mid');
        let anOk = true;
        for (const o of allOdai) for (const e of [an, anm]) {
            const h = S.buildSheet(e, { odai: o.id }, 1).page;
            if (!h.includes('class="gk') || /undefined|NaN|\{[^}]*\|/.test(h) || !h.includes(o.id)) anOk = false;
        }
        t('どの お題でも あのね にっきが できる（1・2ねん・3・4ねん）', anOk);
        t('ふりがな なしでは <ruby> を つかわない', !S.buildSheet(anm, { odai: 'B1', furi: false }, 1).page.includes('<ruby>'));
        const ol = S.buildSheet(S.CATALOG.find(c => c.id === 'odailist'), {}, 1).page;
        t('お題 いちらんに ぜんぶの お題が のる', allOdai.every(o => ol.includes(`>${o.id}<`)));

        /* げんこうようしの きまり */
        const GG = GK.G, J = x => JSON.stringify(x);
        t('げんこうようし：だんらくは 1マス・「。」は 前の マスへ', J(GG.layout(GG.parse({ body: 'あいうえ。\nか' }), 5).map(GG.colStr)) === J(['␣あいう{え。}', '␣か␣␣␣']));
        t('げんこうようし：かいわは 行を かえて 1マス目から・「。」」は 1マス', J(GG.layout(GG.parse({ body: 'あ。「い。」と。' }), 4).map(GG.colStr)) === J(['␣あ。␣', '「い{。」}␣', 'と。␣␣']));
        let mOk = true, mWhy = '';
        for (const d of GK.TEXTS) for (const N of [10, 12, 15, 20]) for (const n of [3, 5, 7]) {
            const r = GK.makeMistakes(d, N, n, G.makeRng(N * 7 + n), { name: 'やまだ はなこ' });
            const want = Math.min(n, 3);
            if (r.items.length < want) { mOk = false; mWhy = `${d.id} ${N}マス ${n}こ → ${r.items.length}こ`; }
            for (const it of r.items) {
                const cell = r.cols[it.c] && r.cols[it.c].cells[it.r];
                if (!cell || !it.text) { mOk = false; mWhy = `${d.id} ${it.type} の マスが ない`; }
            }
            if (new Set(r.items.map(it => it.c + ',' + it.r)).size !== r.items.length) { mOk = false; mWhy = `${d.id} おなじ マスに 2つ`; }
            if (J(r.cols.map(GG.colStr)) === J(r.answer.map(GG.colStr)) && r.items.every(it => !['kuten', 'nobasu'].includes(it.type))) { mOk = false; mWhy = `${d.id} まちがいが 見えない`; }
        }
        t('まちがい さがし：どの 文・マスでも まちがいが 3こ いじょう 入り、こたえの マスが ある', mOk, mWhy);
        const m5 = GK.TEXTS.map(d => GK.makeMistakes(d, 15, 5, G.makeRng(1), { name: 'やまだ はなこ' }).items.length);
        t('まちがい さがし：15マス・5こ なら どの 文でも 5こ', m5.every(x => x === 5), m5.join(','));
        t('たしかめ カード：どの こうもくにも れいが ある', GK.CHECK_ITEMS.every(it => { const g = GK.checkExample(it.id); return g && g.cols.length; }));
        t('おてほんの 文：だいめいは 6字まで・空白なし', GK.TEXTS.every(d => GG.chars(d.title).length <= 6 && !/[ 　]/.test(d.body)));
        for (const id of ['genkou-machigai', 'genkou-shisha', 'genkou-check']) {
            const e = S.CATALOG.find(c => c.id === id);
            let ok = !!e;
            const opts = id === 'genkou-shisha' ? [{ mode: 'grid' }, { mode: 'yoko' }, { mode: 'yoko', masu: '8', name: false }]
                : id === 'genkou-check' ? [{ per: '1' }, { per: '2', kaiwa: false }, { per: '4', friend: false }] : [{ n: '3', masu: '10' }, { n: '7', masu: '20', hint: false }, { text: 'kaiwa' }];
            for (const o of opts) for (let seed = 1; seed <= 5 && e; seed++) {
                const r = S.buildSheet(e, o, seed);
                if (/undefined|NaN/.test(r.page + (r.answer || '')) || !r.page.includes('g-grid') && id !== 'genkou-check') ok = false;
            }
            t(`プリント「${e ? e.title : id}」：せっていを かえても できる`, ok);
        }


        /* てつぼう わざ カード */
        t(`てつぼうの わざの id が かぶらない（${TB.WAZA.length}こ）`, new Set(TB.WAZA.map(w => w.id)).size === TB.WAZA.length);
        for (const gk of ['low', 'mid', 'high']) t(`てつぼう ${gk}: わざが 8こ いじょう`, TB.WAZA.filter(w => w.grade === gk).length >= 8);
        const tbBad = TB.WAZA.filter(w => !TB.GRADES[w.grade] || !(w.stars >= 1 && w.stars <= 3) || !w.steps.length || w.steps.length > 3
            || !w.points.length || !w.drill || !w.icon || w.steps.some(st => !st.s || (st.turn && !TB.TURN[st.turn])));
        t('てつぼう: どの わざにも え・じゅんばん・コツ・れんしゅう が ある', tbBad.length === 0, tbBad.map(w => w.id).join(','));
        const tbKanji = TB.WAZA.flatMap(w => [w.name, w.group, w.drill, ...w.points, ...w.steps.map(st => st.s)]).concat(TB.SAFETY, Object.values(TB.GRADES).flatMap(g => [g.label, g.title]))
            .filter(x => /[\u4e00-\u9fff々]/.test(x.replace(/\{[^|{}]+\|[^{}]+\}/g, '')));
        t('てつぼう: 漢字には ぜんぶ ふりがなが ある', tbKanji.length === 0, tbKanji.slice(0, 3).join(' / '));
        const tbE = S.CATALOG.find(c => c.id === 'tetsubou');
        const tbAll = S.buildSheet(tbE, { grade: 'all' }, 1).page;
        t('わざ カードに ぜんぶの わざが のる（6こずつ）', (tbAll.match(/class="tb-card[ "]/g) || []).length === TB.WAZA.length && (tbAll.match(/<section/g) || []).length === Math.ceil(TB.WAZA.length / 6));
        const tbL = S.buildSheet(tbE, { grade: 'all', kata: 'list' }, 1).page;
        t('チャレンジ カードは 学年ごとに 1まい', (tbL.match(/<section/g) || []).length === 3);

        /* 音読・九九けんてい カード */
        for (const id of ['kentei', 'kentei-sansu']) {
            const kt = S.buildSheet(S.CATALOG.find(c => c.id === id), {}, 1).page;
            t(`けんてい カード（${id}）：おもて・うらの 2まい`, (kt.match(/<section class="page subj-\w+ kentei"/g) || []).length === 2 && kt.includes('音読けんてい') && kt.includes('九九けんてい'));
            t(`けんてい カード（${id}）：音読 12行・九九 1〜9の だん`, (kt.match(/class="kt-no"/g) || []).length === 12 && (kt.match(/class="kt-dan /g) || []).length === 9 && kt.includes('9<small>のだん</small>'));
        }


        /* むかしばなし めいろ（あいた マスを うめる） */
        t(`むかしばなしが 12わ いじょう（${D.STORIES.length}わ）`, D.STORIES.length >= 12);
        t('にほんと がいこくの むかしばなしが ある', D.STORIES.some(s => s.country === 'にほん') && D.STORIES.some(s => s.country !== 'にほん'));
        t('まちがいの みちは ちがう むかしばなし（from が ある）', D.STORIES.every(s => s.parts.filter(p => typeof p !== 'string').every(p => p.from && p.from !== s.title)));
        let fillOk = true, fillDetail = '';
        for (const s of D.STORIES) {
            let tot = 0;
            for (const p of s.parts) tot += typeof p === 'string' ? G.chars(p).length : G.chars(p.ok).length + G.chars(p.ng).length;
            const [mw, mh] = G.mazeDims(tot, 186 / 146);
            const rr = G.makeRng(21);
            const m = G.storyMaze(s, mw, mh, rr) || G.storyMaze(s, mw, mh + 1, rr);
            if (!m) { fillOk = false; fillDetail = s.id + ' めいろが できない'; continue; }
            const others = D.STORIES.filter(o => o !== s).map(o => o.parts.map(p => typeof p === 'string' ? p : p.ok).join(''));
            G.fillMaze(m, others, rr);
            if (m.cells.size !== m.W * m.H) { fillOk = false; fillDetail = s.id + ' あきマスが ある'; }
            for (let i = 0; i < m.main.length - 1; i++) {
                const [x, y] = m.main[i], want = m.cells.get(m.main[i + 1].join(',')).ch;
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const c = m.cells.get((x + dx) + ',' + (y + dy));
                    if (c && c.kind === 'fill' && c.ch === want) { fillOk = false; fillDetail = `${s.id} ${i}ばんめの となり`; }
                }
            }
            if (m.main.map(p => m.cells.get(p.join(',')).ch).join('') !== m.text) { fillOk = false; fillDetail = s.id + ' ただしい みちが かわった'; }
        }
        t('あいた マスを ぜんぶ うめても、ただしい みちは 1つに 読める', fillOk, fillDetail);
        const smE = S.CATALOG.find(c => c.id === 'storymaze');
        t('めいろの プリントに あいた マス（かべ）が ない', !S.buildSheet(smE, {}, 5).page.includes('sm-wall'));
        t('「うめない」に すると かべが でる', S.buildSheet(smE, { ume: false }, 5).page.includes('sm-wall'));

        /* へんてこ ぶんづくり（4〜8つ） */
        const dsE = S.CATALOG.find(c => c.id === 'dicestory');
        for (const n of [4, 5, 6, 7, 8]) {
            const ks = D.DICE_SETS[n];
            t(`へんてこ ぶんづくり ${n}つ：はこが ${n}こ・どれも 6こ いじょう`, ks && ks.length === n && ks.every(k => D.DICE_POOLS[k] && D.DICE_POOLS[k].pool.length >= 6));
            const h = S.buildSheet(dsE, { n: String(n) }, 2).page;
            t(`へんてこ ぶんづくり ${n}つ：ひょうに ${n * 6}マス`, (h.match(/<td>/g) || []).length === n * 6);
        }

        /* ぜんぶの プリント */
        for (const e of S.CATALOG) {
            let ok = true, err = '';
            try {
                for (let seed = 1; seed <= 3; seed++) {
                    const r = S.buildSheet(e, {}, seed);
                    if (!r.page || /undefined|NaN/.test(r.page) || (r.answer && /undefined|NaN/.test(r.answer))) ok = false;
                    if (!r.page.includes(`subj-${e.subject}`)) ok = false;
                }
            } catch (ex) { ok = false; err = String(ex); }
            t(`プリント「${e.title}」が できる`, ok, err);
        }
        t('メニューの id が かぶらない', new Set(S.CATALOG.map(c => c.id)).size === S.CATALOG.length);
        t('おなじ たね → おなじ プリント', S.buildSheet(S.CATALOG[1], {}, 99).page === S.buildSheet(S.CATALOG[1], {}, 99).page);
        t('じぶんで いれた もじは エスケープ', !S.buildSheet(S.CATALOG.find(c => c.id === 'acrostic'), { custom: '<b>' }, 1).page.includes('<b>」'));

        /* 九九・かけ算（kuku.js）：どの せっていでも できる ＋ こたえが ただしい */
        const kukuIds = ['kuku-nurie', 'kuku-angou', 'kuku-bingo', 'kake-jintori', 'kuku-hyou', 'kuku-puzzle', 'kuku-meiro', 'kuku-array', 'kuku-cards', 'kuku-sagashi'];
        for (const id of kukuIds) {
            const e = S.CATALOG.find(c => c.id === id), sh = S.SHEETS[e.sheet];
            let ok = true, err = '';
            for (const o of sh.options.filter(o => o.type === 'select')) for (const [v] of o.choices) for (let seed = 1; seed <= 4; seed++) {
                try {
                    const r = S.buildSheet(e, { [o.key]: v }, seed);
                    if (!r.page || /undefined|NaN|null/.test(r.page + (r.answer || ''))) { ok = false; err = `${o.key}=${v} seed=${seed}`; }
                } catch (ex) { ok = false; err = `${o.key}=${v}: ${ex}`; }
            }
            t(`九九「${e.title}」：どの せっていでも できる`, ok, err);
        }
        const cellsOf = (html, re) => [...html.matchAll(re)];
        const kk = (id, opt, seed) => S.buildSheet(S.CATALOG.find(c => c.id === id), opt, seed);
        let kmOk = true;
        for (let n = 2; n <= 9; n++) for (let seed = 1; seed <= 5; seed++) {
            const a = kk('kuku-meiro', { dan: String(n) }, seed).answer;
            for (const [, cls, v] of cellsOf(a, /<div class="cm km([^"]*)">(\d+)/g)) if (cls.includes('cm-ok') !== (+v % n === 0)) kmOk = false;
        }
        t('九九：○の だん めいろ ― みちだけが その だんの こたえ', kmOk);
        let ksOk = true;
        for (const lv of ['easy', 'mid', 'hard']) for (let seed = 1; seed <= 5; seed++) {
            for (const [, on, v] of cellsOf(kk('kuku-sagashi', { level: lv }, seed).answer, /<div class="sgc( on)?">(\d+)/g)) if (!!on === KK.KUKU_SET.has(+v)) ksOk = false;
        }
        t('九九：でて こない かず ― ○の かずだけ 九九に ない', ksOk);
        let kaOk = true;
        for (const dan of ['25', '69', 'all']) for (let seed = 1; seed <= 8; seed++) {
            const a = kk('kuku-angou', { dan }, seed).answer;
            const table = new Map(cellsOf(a, /<span class="ag-code"><b>(\d+)<\/b><i>([^<]+)<\/i>/g).map(m => [m[1], m[2]]));
            if (new Set(table.keys()).size !== table.size) kaOk = false;
            for (const [, x, y, p, c] of cellsOf(a, /<div class="ag-ex">(\d)×(\d)<\/div><div class="ag-num"><b class="red">(\d+)<\/b><\/div><div class="ag-ch"><b class="red">([^<]+)<\/b>/g)) {
                if (x * y !== +p || table.get(p) !== c) kaOk = false;
            }
            for (const row of a.split('<div class="ag-q">').slice(1)) {
                const word = cellsOf(row, /<div class="ag-ch"><b class="red">([^<]+)<\/b>/g).map(m => m[1]).join('');
                if (![...KK.RIDDLES.map(r => r[1]), ...KK.MESSAGES].includes(word)) kaOk = false;
            }
        }
        t('九九：あんごう ― しき・かず・もじ が ひょうと あう', kaOk);
        let knOk = true;
        for (let seed = 1; seed <= 6; seed++) {
            const a = kk('kuku-nurie', { rule: 'list' }, seed).answer;
            const paint = new Set(cellsOf(a.split('class="kn"')[0], /<span class="kn-chip">(\d+)<\/span>/g).map(m => +m[1]));
            for (const [, on, x, y, p] of cellsOf(a, /<div class="knc( on)?">(\d)×(\d)<small>(\d+)<\/small>/g)) if (x * y !== +p || !!on !== paint.has(+p)) knOk = false;
        }
        t('九九：ぬりえ ― ぬる マスだけ ひょうの かず', knOk);
        let kpOk = true;
        for (const level of ['easy', 'mid', 'hard', 'oni']) for (let seed = 1; seed <= 6; seed++) {
            const q = kk('kuku-puzzle', { level }, seed).page;
            if ((q.match(/pzc( hd)? hole/g) || []).length < 20) kpOk = false;
        }
        t('九九：九九ひょう パズル ― あなが ある', kpOk);
        t('九九：カードバトル ― 20まい', (kk('kuku-cards', {}, 3).page.match(/class="kcard"/g) || []).length === 20 && (kk('kuku-cards', { dan: '7' }, 3).page.match(/class="kcard"/g) || []).length === 20);

        /* さがす（目的・教科・学年・時期・ことば） */
        const items = F.build(S.CATALOG);
        const covered = new Set(items.flatMap(it => [it.id, ...it.also]));
        t('さがす：ぜんぶの プリントが いちらんに ある', S.CATALOG.every(c => covered.has(c.id)), S.CATALOG.filter(c => !covered.has(c.id)).map(c => c.id).join(' '));
        t('さがす：id が かぶらない', new Set(items.map(it => it.id)).size === items.length);
        t('さがす：目的・教科・学年が ただしい', items.every(it => F.purposeOf(it.purpose) && it.subjects.length && it.subjects.every(F.subjLabel) && it.grades.length && it.grades.every(g => F.GRADES.some(x => x.k === g))));
        t('さがす：月は 1〜12', items.every(it => it.months.every(m => m >= 1 && m <= 12)));
        t('さがす：めあてカード 22カテゴリ（ビンゴ・すごろく・マラソンを ふくむ）', items.filter(it => it.kind === 'meate').length === 22);
        const ids = f => F.filter(items, f).map(it => it.id);
        for (const [q, want] of [['くく', 'kentei'], ['九九', 'kentei'], ['てつぼう', 'tetsubou'], ['鉄棒', 'tetsubou'], ['ナンプレ', 'sudoku'], ['すうどく', 'sudoku'],
            ['うんどうかい', 'meate:undo'], ['運動会', 'meate:undo'], ['目標', 'meate:g1'], ['2がっき', 'meate:g2'], ['さくぶん', 'anone'], ['かかり', 'meate:kakari'], ['コグトレ', 'diffs'], ['あのね にっき', 'anone']])
            t(`さがす：「${q}」で ${want} が 見つかる`, ids({ q }).includes(want), ids({ q }).join(' '));
        t('さがす：みつからない ことば', ids({ q: 'ぷりんとにない' }).length === 0);
        t('さがす：目的で しぼる', ids({ purpose: 'kaku' }).every(id => items.find(it => it.id === id).purpose === 'kaku') && ids({ purpose: 'kaku' }).length >= 5);
        t('さがす：学年で しぼる（3・4年に 1・2年だけの ものは 出ない）', !ids({ grade: 'mid' }).includes('anone') && ids({ grade: 'mid' }).includes('anone-mid'));
        t('さがす：月で しぼる（10月に 運動会、4月に 自己紹介）', ids({ month: '10' }).includes('meate:undo') && ids({ month: '4' }).includes('meate:jiko') && !ids({ month: '4' }).includes('meate:g3'));
        t('さがす：けんてい（算数の URL）も おなじ ものに', F.itemOfSheet(items, 'kentei-sansu') === F.itemOfSheet(items, 'kentei'));
        t('さがす：賞状メーカー（かわいい・かっこいい）が「賞状」に ある', ['award:cute', 'award:cool'].every(id => ids({ purpose: 'shou' }).includes(id)) && ids({ purpose: 'shou' }).includes('meate:shoujou'));
        t('さがす：「しょうじょう」「表彰状」で 賞状メーカー', ids({ q: 'しょうじょう' }).includes('award:cute') && ids({ q: '表彰状' }).includes('award:cool'));
        t('さがす：リンクは この ページの なか（#p= #c= #a=）', items.every(it => /^#[pca]=/.test(it.href)));

        /* 賞状メーカー */
        t('賞状：かわいい 12・かっこいい 12', AW.DESIGNS.filter(d => d.style === 'cute').length === 12 && AW.DESIGNS.filter(d => d.style === 'cool').length === 12);
        t('賞状：id が かぶらない', new Set(AW.DESIGNS.map(d => d.id)).size === AW.DESIGNS.length);
        t('賞状：わくが ぜんぶ ある', AW.DESIGNS.every(d => typeof AW.FRAMES[d.frame] === 'function'));
        let awOk = true, awBad = '';
        const longF = { ...AW.defaults(), title: 'とくべつ ひょうしょうじょう', award: 'さいごまで あきらめなかったで賞 スペシャル', body: 'あ'.repeat(200), from: 'さくら小学校 2年1組 たんにん やまだ', honor: '様' };
        for (const d of AW.DESIGNS) for (const mono of [false, true]) for (const [f, nm] of [[AW.defaults(), ''], [AW.defaults(), 'やまだ はなこ'], [longF, 'ながい なまえの こども さん']]) {
            const svg = AW.render(d, f, nm, { mono });
            if (/NaN|undefined|null|Infinity/.test(svg) || !svg.startsWith('<svg')) { awOk = false; awBad = `${d.id} ${mono}`; }
            if (mono && /<image(?![^>]*>)/.test(svg)) awOk = false;
        }
        t('賞状：ぜんぶの デザイン × カラー・白黒 × ことば が かける', awOk, awBad);
        t('賞状：白黒は 絵も 白黒（フィルター）', AW.DESIGNS.every(d => { const s = AW.render(d, AW.defaults(), 'a', { mono: true }); return (s.match(/<image /g) || []).length === (s.match(/data-gray="1"><image /g) || []).length; }));
        t('賞状：えもじの 絵は assets に ある もの だけ', AW.DESIGNS.every(d => (AW.render(d, AW.defaults(), 'a', {}).match(/assets\/emoji\/[0-9a-f-]+\.webp/g) || []).length >= 1));
        t('賞状：なまえ 1行に 1人 → 1まいずつ', AW.namesOf({ names: 'あ\n\n い \nう' }).join() === 'あ,い,う' && AW.namesOf({ names: '' }).length === 1);
        const wl = AW.wrapText('あなたは いつも さいごまで あきらめずに がんばりました。', 6, 60, '', 700);
        t('賞状：ぶんの おりかえし（はばに おさまる・行の はじめに 。が こない）', wl.length > 1 && wl.every(l => l.length && !/^[。、]/.test(l)), wl.join('/'));
        t('賞状：令和の 日づけ', AW.reiwa(new Date(2026, 11, 7)) === '令和8年12月7日');

        /* Word・Excel・PowerPoint（zip の しくみ） */
        const page = { w: 210, h: 297, items: [
            { t: 'rect', x: 10, y: 10, w: 190, h: 277, fill: '#ffeecc', stroke: '#333333', sw: 0.5, r: 4 },
            { t: 'line', x1: 20, y1: 40, x2: 10, y2: 60, stroke: '#ff0000', sw: 0.4, dash: true },
            { t: 'pic', x: 30, y: 30, w: 20, h: 20, png: new Uint8Array([137, 80, 78, 71]) },
            { t: 'text', x: 20, y: 80, w: 170, h: 20, paras: [{ align: 'c', runs: [{ text: 'しょうじょう <&>', size: 30, bold: true, color: '#aa0000', font: 'HG丸ｺﾞｼｯｸM-PRO' }] }] },
        ] };
        const unzip = u8 => {
            const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = {};
            let p = 0;
            while (dv.getUint32(p, true) === 0x04034b50) {
                const crc = dv.getUint32(p + 14, true), sz = dv.getUint32(p + 18, true), nl = dv.getUint16(p + 26, true);
                const name = new TextDecoder().decode(u8.subarray(p + 30, p + 30 + nl)), data = u8.subarray(p + 30 + nl, p + 30 + nl + sz);
                out[name] = { ok: OF.crc32(data) === crc, text: new TextDecoder().decode(data) };
                p += 30 + nl + sz;
            }
            return out;
        };
        for (const kind of ['docx', 'xlsx', 'pptx']) {
            const files = unzip(OF[kind]({ title: 't', pages: [page, page] }));
            const names = Object.keys(files);
            t(`${kind}：zip が ただしい（crc）`, names.length > 5 && names.every(n => files[n].ok));
            t(`${kind}：[Content_Types] と がぞう`, names.includes('[Content_Types].xml') && names.some(n => /media\/image1\.png$/.test(n)));
            const xml = names.filter(n => n.endsWith('.xml')).map(n => files[n].text).join('');
            t(`${kind}：文字が テキストボックスに なる・&<> が エスケープ`, xml.includes('しょうじょう &lt;&amp;&gt;') && !/しょうじょう <&>/.test(xml));
        }
        t('pptx：A4 たて の スライド', unzip(OF.pptx({ pages: [page] }))['ppt/presentation.xml'].text.includes('cx="7560000" cy="10692000"'));
        t('docx：ページごとに あらたな ページ', (unzip(OF.docx({ pages: [page, page, page] }))['word/document.xml'].text.match(/pageBreakBefore/g) || []).length === 2);

        return rows;
    }

    root.runTests = runTests;
    if (typeof module !== 'undefined' && require.main === module) {
        const r = runTests();
        const ng = r.filter(x => !x.ok);
        for (const x of ng) console.log('NG', x.name, x.detail);
        console.log(ng.length ? `${ng.length}こ まちがい（ぜんぶで ${r.length}こ）` : `ぜんぶ OK（${r.length}こ）`);
        process.exitCode = ng.length ? 1 : 0;
    }
})(typeof window !== 'undefined' ? window : globalThis);
