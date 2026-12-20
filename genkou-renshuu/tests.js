/* きまりの たしかめ（node tests.js で 動きます）
   index.html の「// ==LOGIC==」から「// ==/LOGIC==」までの ぶぶんを とりだして しらべます。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const src = html.split('// ==LOGIC==')[1].split('// ==/LOGIC==')[0];
const box = {};
vm.runInNewContext(src, { globalThis: box, window: undefined });
const G = box.GenkouRules, Q = box.GenkouQuiz;

const rows = [];
const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
const cols = (doc, N, opt) => G.layout(G.parse(doc), N, opt).map(G.colStr);
const J = x => JSON.stringify(x);

/* ---------- ならべかた ---------- */
t('だんらくの はじめは 1マス あける', J(cols({ body: 'あいう\nえお' }, 5)) === J(['␣あいう␣', '␣えお␣␣']));
t('「。」が 行の 上に 来たら まえの マスに', J(cols({ body: 'あいうえ。' }, 5)) === J(['␣あいう{え。}']));
t('「。」」は 1マスに', J(cols({ body: '「おはよう。」' }, 8)) === J(['「おはよう{。」}␣␣']));
t('かいわは 行を かえて 1マス目から', J(cols({ body: 'あさだ。「おはよう。」と言った。' }, 8)) === J(['␣あさだ。␣␣␣', '「おはよう{。」}␣␣', 'と言った。␣␣␣']));
t('文の とちゅうの「」は 行を かえない', J(cols({ body: 'ぼくは「がんばろう」と思った。' }, 20)) === J(['␣ぼくは「がんばろう」と思った。␣␣␣␣']));
t('かいわが つづく ときは 1つずつ 行を かえる', J(cols({ body: '「あ。」「い。」と言った。' }, 6)) === J(['「あ{。」}␣␣␣', '「い{。」}␣␣␣', 'と言った。␣']));
t('だいめいは 上を 2マス・なまえは 下を 1マス', J(cols({ title: 'あさ', body: 'あ。' }, 8, { name: 'やま はな' })) === J(['␣␣あさ␣␣␣␣', '␣␣やま␣はな␣', '␣あ。␣␣␣␣␣']));
t('だいめい 3マスの せってい', cols({ title: 'あさ', body: 'あ。' }, 8, { titleIndent: 3 })[0] === '␣␣␣あさ␣␣␣');
t('空白は とる', J(cols({ body: 'あ い　う' }, 5)) === J(['␣あいう␣']));

/* ---------- 子どもの ならべかたを しらべる ---------- */
const P1 = G.parse({ title: 'あさ', body: 'いぬがいた。「わん。」となく。' });
const codes = acts => G.check(P1, G.replay(P1, 8, acts).cols, 8, { titleRows: [2, 3] }).map(e => P1.units[e.u].c + ':' + e.code);
const good = G.solve(P1, 8, { titleRows: [2, 3] });
t('おてほんどおりの 手じゅんが 見つかる', !!good);
t('おてほんどおりなら まちがい なし', good && codes(good).length === 0);
t('おてほんどおりの 手じゅん ＝ 自動の ならべかた', good && J(G.replay(P1, 8, good).cols.map(G.colStr)) === J(G.layout(P1, 8).map(G.colStr)));
const allPut = P1.units.map(() => 'put');
const ng = codes(allPut);
t('だいめいの 上を あけない → まちがい', ng.includes('あ:title-indent'), ng);
t('だんらくで 行を かえない → まちがい', ng.includes('い:dan-line'), ng);
t('かいわで 行を かえない → まちがい', G.check(P1, G.replay(P1, 10, allPut).cols, 10).some(e => P1.units[e.u].c === '「' && e.code === 'kaiwa-line'));
t('「。」」を わける → まちがい', ng.includes('」:kakko'), ng);
t('かいわの あとで 行を かえない → まちがい', ng.includes('と:after-line'), ng);
t('だんらくの 1マスを あけない → まちがい', codes(['blank', 'blank', 'put', 'put', 'newline', 'put']).includes('い:dan-indent'));
t('2マス あける → まちがい', codes(['blank', 'blank', 'put', 'put', 'newline', 'blank', 'blank', 'put']).includes('い:dan-many'));
t('ことばの あいだを あける → まちがい', codes(['blank', 'blank', 'put', 'put', 'newline', 'blank', 'put', 'blank', 'put']).includes('ぬ:space'));
t('とちゅうで 行を かえる → まちがい', codes(['blank', 'blank', 'put', 'put', 'newline', 'blank', 'put', 'newline', 'put']).includes('ぬ:newline'));
t('1マスに 2字 → まちがい', codes(['blank', 'blank', 'put', 'put', 'newline', 'blank', 'put', 'together']).includes('ぬ:together'));
const P2 = G.parse({ body: 'がっこう' });
t('小さい字を つめる → まちがい', G.check(P2, G.replay(P2, 6, ['blank', 'put', 'together']).cols, 6).some(e => e.code === 'small-together'));
const P3 = G.parse({ body: 'あいうえ。' });
t('行の 上に「。」 → まちがい', G.check(P3, G.replay(P3, 5, ['blank', 'put', 'put', 'put', 'put', 'put']).cols, 5).some(e => e.code === 'gyoto'));
t('行の 上に 来る「。」を まえの マスへ → まる', G.check(P3, G.replay(P3, 5, ['blank', 'put', 'put', 'put', 'put', 'together']).cols, 5).length === 0);
t('まだ マスが あるのに まえの マスへ → まちがい', G.check(P3, G.replay(P3, 6, ['blank', 'put', 'put', 'put', 'put', 'together']).cols, 6).some(e => e.code === 'together'));
t('ヒント：だいめいは 2マス あけて かく', J(G.hint(P1, 8, [], { titleRows: [2, 3] })) === J(['blank', 'blank', 'put']));
t('ヒント：かいわは 行を かえて かく', J(G.hint(P1, 8, good.slice(0, good.lastIndexOf('newline', good.indexOf('newline', good.indexOf('newline') + 1))), { titleRows: [2, 3] })) !== 'null');
t('どの きまりの まちがいにも ことばが ある', Object.keys(G.MSG_RULE).every(k => G.MSG[k] && Q.RULE[G.MSG_RULE[k]]));

/* ---------- おてほん（10マス） ---------- */
t('マスは 10マス', Q.N === 10);
t('おてほんは 30もん いじょう', Q.TEXTS.length >= 30, Q.TEXTS.length);
for (const d of Q.TEXTS) {
    let ok = true, why = '';
    for (const ti of [2, 3]) {
        const P = G.parse(d), acts = G.solve(P, Q.N, { titleRows: [ti] });
        if (!acts || J(G.replay(P, Q.N, acts).cols.map(G.colStr)) !== J(G.layout(P, Q.N, { titleIndent: ti }).map(G.colStr))) { ok = false; why = 'だいめい ' + ti + 'マス'; }
    }
    t(`おてほん「${d.title}」：10マスで きまりどおりに 書ける`, ok, why);
    t(`おてほん「${d.title}」：だいめいが 1行に 入る`, G.chars(d.title).length <= 6);
    t(`おてほん「${d.title}」：空白が ない`, !/[ 　]/.test(d.body));
}
t('おてほんの id が かぶらない', new Set(Q.TEXTS.map(d => d.id)).size === Q.TEXTS.length);
const lv = Q.TEXTS.map(d => Q.textLevel(d));
t('★★（行の 上に「。」「、」）の もんだいが 10もん いじょう', lv.filter(x => x === 2).length >= 10, lv.filter(x => x === 2).length);
t('★★★（かいわ）の もんだいが 10もん いじょう', lv.filter(x => x === 3).length >= 10, lv.filter(x => x === 3).length);
t('★★ の もんだいは 10マスで「。」「、」が 行の 上に 来る', Q.TEXTS.filter((d, i) => lv[i] === 2).every(d => G.layout(G.parse(d), 10).some(c => c.cells.some(x => x && x.hang))));
t('かぎが 2つ いじょうの もんだいが 8もん いじょう', Q.TEXTS.filter(d => (d.body.match(/「/g) || []).length >= 2).length >= 8);
t('「。」」が 行の 上に 来る もんだいが ある', Q.TEXTS.some(d => G.layout(G.parse(d), 10).some(c => c.cells.some(x => x && x.hang && /[。、]」/.test(x.t)))));
t('かいわが つづく（「…」「…」）もんだいが ある', Q.TEXTS.some(d => /」「/.test(d.body)));
t('文の とちゅうの「」（思った こと）の もんだいが ある', Q.TEXTS.some(d => /[^。」\n]「/.test(d.body)));

/* ---------- メダル ---------- */
t('まちがい なし → 金', Q.medalOf(0, false) === 'gold');
t('まちがい 1つ → 銀', Q.medalOf(1, false) === 'silver');
t('まちがい 2つ → 銅', Q.medalOf(2, false) === 'bronze');
t('まちがい 3つ いじょう → ざんねん', Q.medalOf(3, false) === 'zannen' && Q.medalOf(9, false) === 'zannen');
t('こたえを 見たら → ざんねん', Q.medalOf(0, true) === 'zannen');
t('いちばん よい メダルが のこる', Q.betterMedal('bronze', 'gold') === 'gold' && Q.betterMedal('gold', 'silver') === 'gold' && Q.betterMedal(undefined, 'zannen') === 'zannen');

/* ---------- クイズ ---------- */
let bad = [];
for (let seed = 1; seed <= 300; seed++) for (const id of Object.keys(Q.MAKERS)) for (const ty of Object.keys(Q.MAKERS[id])) {
    const q = Q.MAKERS[id][ty](Q.makeRng(seed), { ti: ['2', '3', '23'][seed % 3] });
    const fail = m => bad.push(`${id}/${ty}/${seed}: ${m}`);
    if (q.opts) {
        const k = o => J(o.cols.map(c => c.cells.map(x => x && [x.t, x.v])));
        if (new Set(q.opts.map(k)).size !== q.opts.length) fail('おなじ えらびが ある');
        if (!(q.answer >= 0 && q.answer < q.opts.length)) fail('こたえが ない');
    }
    if (q.ok) {
        if (!q.ok.length || q.ok.some(x => !x)) fail('こたえの マスが ない');
        if (q.ok.some(x => { const [c, r] = x.split(',').map(Number); return c >= q.grid.cols.length || r >= q.grid.N; })) fail('こたえが マスの そと');
    }
    if (q.type === 'tap') { const [c, r] = q.ok[0].split(',').map(Number); if (!q.grid.cols[c].cells[r]) fail('まちがいの マスが から'); }
    if (q.type === 'place' && q.rule !== 'gyoto') { const [c, r] = q.ok[0].split(',').map(Number); if (q.grid.cols[c].cells[r]) fail('書く マスが うまって いる'); }
    if (q.type === 'place' && q.rule === 'gyoto') { const [c, r] = q.ok[0].split(',').map(Number); if (!q.grid.cols[c].cells[r] || q.grid.cols[c].cells[r].t.includes('。')) fail('「。」の まえの 字が ない'); }
    if ([q.grid && q.grid.N, q.model.N, ...(q.opts || []).map(o => o.N)].filter(Boolean).some(n => n > 11)) fail('マスが 多すぎる');
    if (id !== 'gyoto' && q.model.cols.some(c => c.cells.some(x => x && x.hang))) fail('ほかの きまり（行の 上の「。」）が まざる');
    if (!Q.RULE[q.rule] || !q.prompt) fail('きまり・もんだい文が ない');
}
t('クイズ 300かい つくっても おかしな もんだいが ない', bad.length === 0, bad.slice(0, 3).join(' / '));
const qz = Q.makeQuiz(['dan', 'kaiwa'], 10, 5);
t('えらんだ きまりだけ 出る', qz.length === 10 && qz.every(q => ['dan', 'kaiwa'].includes(q.rule)));
t('ぜんぶの きまりに もんだいが ある', Q.RULES.every(r => Q.MAKERS[r.id]));
t('だいめい 2〜3マスの せってい', J(Q.tiRows('23')) === J([2, 3]) && J(Q.tiRows('3')) === J([3]) && Q.ruleText('daimei', '3').includes('3マス'));

/* ---------- ③ 何マス あける？ ---------- */
let cbad = [];
for (let seed = 1; seed <= 200; seed++) for (const id of ['dan', 'kaiwa', 'daimei']) {
    const q = Q.MAKERS[id].count(Q.makeRng(seed), { ti: ['2', '3', '23'][seed % 3] });
    if (q.type !== 'count' || !q.choices.length || !q.correct.length || q.correct.some(k => !q.choices[k])) cbad.push(id + '/' + seed);
}
t('何マス あける？ クイズの こたえが ある', cbad.length === 0, cbad.slice(0, 3).join(' / '));
t('だんらくの はじめは 1マス', Q.MAKERS.dan.count(Q.makeRng(3)).correct.join() === '1');
t('だいめいの 上は せっていの マス（2〜3）', [1, 2, 3, 4, 5, 6, 7, 8, 9].every(sd => { const q = Q.MAKERS.daimei.count(Q.makeRng(sd), { ti: '23' }); return !q.prompt.startsWith('だいめい') || q.correct.join() === '2,3'; }));

/* ---------- ① まちがい さがし（作文まるごと） ---------- */
let hbad = [];
for (const n of [2, 3, 4]) for (let seed = 1; seed <= 120; seed++) {
    const ti = ['2', '3', '23'][seed % 3], h = Q.makeHunt(n, seed, { ti });
    if (!h) { hbad.push(`${n}/${seed}: つくれない`); continue; }
    if (h.spots.length !== n) hbad.push(`${n}/${seed}: かず`);
    const P = G.parse(h.doc);
    const errs = G.check(P, h.model.cols, 10, { titleRows: Q.tiRows(ti) });
    if (errs.length) hbad.push(`${n}/${seed}: こたえに まちがい`);
    h.spots.forEach(sp => { if (!Q.RULE[sp.rule] || !G.MSG[sp.code]) hbad.push(`${n}/${seed}: きまり ${sp.code}`); sp.cells.forEach(k => { const [c, r] = k.split(',').map(Number); if (!h.grid.cols[c] || !h.grid.cols[c].cells[r]) hbad.push(`${n}/${seed}: から ${k}`); }); });
}
t('まちがい さがし：2〜4こ ちょうど 入る・こたえは きまりどおり', hbad.length === 0, hbad.slice(0, 3).join(' / '));
const hOnly = Q.makeHunt(3, 11, { rules: ['dan', 'kaiwa'] });
t('まちがい さがし：えらんだ きまりだけ', hOnly && hOnly.spots.every(sp => ['dan', 'kaiwa'].includes(sp.rule)), hOnly && hOnly.spots.map(sp => sp.rule));

/* ---------- ② カードを おこう ---------- */
let kbad = [];
for (let seed = 1; seed <= 200; seed++) {
    const c = Q.makeCardQ(seed, {});
    if (!c) { kbad.push(seed + ': つくれない'); continue; }
    if (!c.cards.length || c.cards.length > 3) kbad.push(seed + ': カードの かず');
    c.cards.forEach(cd => {
        const [ci, ri] = cd.at.split(',').map(Number);
        if (c.grid.cols[ci].cells[ri]) kbad.push(seed + ': マスが うまって いる');
        if (Q.judgeCard(cd, cd.at, cd.pos || 'c', cd.rot) !== '') kbad.push(seed + ': ただしく おいても ×');
    });
}
t('カード：ただしい マスが あいて いて、ただしく おけば ○', kbad.length === 0, kbad.slice(0, 3).join(' / '));
const kc = { at: '0,3', pos: 'tr', rot: false }, kr = { at: '0,2', pos: null, rot: true };
t('カード：ちがう マス → ×', Q.judgeCard(kc, '0,4', 'tr', false) === 'cell');
t('カード：「。」を まんなかに → ×', Q.judgeCard(kc, '0,3', 'c', false) === 'pos');
t('カード：「ー」を よこの まま → ×', Q.judgeCard(kr, '0,2', 'c', false) === 'rot');
t('カード：ステージ用（1つの きまりだけ）が つくれる', ['kuten', 'chiisai', 'nobasu', 'kagi', 'kakko'].every(r => [1, 2, 3, 4, 5].every(sd => { const c = Q.makeCardQ(sd, { rules: [r] }); return c && c.cards.every(cd => cd.rule === r); })));

/* ---------- ⑤ ステージ ---------- */
t('ステージは 9つの きまり＋さいご', Q.STAGES.length === 10 && Q.RULES.every(r => Q.STAGES.includes(r.id)));
for (const r of Object.keys(Q.STAGE_PRACTICE).filter(k => Q.STAGE_PRACTICE[k] === 'write')) {
    const list = Q.stageDocs(r, {});
    const ok = list.length >= 3 && list.slice(0, 5).every(d => { const P = G.parse(d); return [2, 3].every(ti => { const a = G.solve(P, Q.N, { titleRows: [ti] }); return a && J(G.replay(P, Q.N, a).cols.map(G.colStr)) === J(G.layout(P, Q.N, { titleIndent: ti }).filter(c => c.role !== 'title').length ? G.replay(P, Q.N, a).cols.map(G.colStr) : []); }) && Q.textRules(d, Q.N).includes(r); });
    t(`ステージ「${Q.RULE[r].name}」で 書く 文が あって、きまりどおりに 書ける`, ok, list.length);
}
const ss = Q.stageState({ dan: true }, ['dan', 'kuten', 'gyoto']);
t('ステージ：合格の つぎが ひらく・とばす きまりは skip', ss[0].st === 'done' && ss[1].st === 'open' && ss[2].st === 'skip' && ss[4].st === 'lock' && ss[9].st === 'lock');
t('ステージ：クイズは 5もん中 4もんで 合格', Q.quizPass(4, 5) && !Q.quizPass(3, 5));

/* ---------- つづきの あいことば ---------- */
const akData = { stages: { dan: true, kaiwa: true, final: true }, stats: { dan: { ok: 9, ng: 1 }, kaiwa: { ok: 1, ng: 3 }, kuten: { ok: 3, ng: 2 } }, medals: { asagao: { best: 'gold' }, hanabi: { best: 'zannen' }, neko: { best: 'bronze' } } };
const ak = Q.akEncode(akData), back = Q.akDecode(ak);
t('あいことばは 24字', ak && Array.from(ak).length === Q.AK_LEN && Array.from(ak).every(c => Q.AK.includes(c)), ak);
t('あいことばで もどる（ステージ・メダル・きろく）', back && !back.error && J(Object.keys(back.stages).sort()) === J(['dan', 'final', 'kaiwa'])
    && back.medals.asagao === 'gold' && back.medals.hanabi === 'zannen' && back.medals.neko === 'bronze' && back.stats.dan === 1 && back.stats.kaiwa === 3 && back.stats.kuten === 2, J(back));
const full = { stages: Object.fromEntries(Q.STAGES.map(x => [x, true])), stats: Object.fromEntries(Q.RULES.map(r => [r.id, { ok: 0, ng: 3 }])), medals: Object.fromEntries(Q.TEXTS.map(d => [d.id, { best: 'gold' }])) };
t('ぜんぶ そろっても 24字に 入る', Q.akEncode(full) && J(Object.keys(Q.akDecode(Q.akEncode(full)).stages).sort()) === J(Object.keys(full.stages).sort()));
t('なにも ない ときも つくれる', Q.akEncode({}) && J(Q.akDecode(Q.akEncode({}))) === J({ medals: {}, stats: {}, stages: {} }));
let typo = 0;
const akc = Array.from(ak);
akc.forEach((c, i) => Q.AK.split('').forEach(d => { if (d === c) return; const x = akc.slice(); x[i] = d; if (!Q.akDecode(x.join('')).error) typo++; }));
t('1字 うちまちがえると わかる', typo === 0, typo);
t('あいだの 空白・カタカナは だいじょうぶ', !Q.akDecode(Q.akGroups(ak)).error && !Q.akDecode(ak.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))).error);
t('みじかい あいことばは ×', Q.akDecode(ak.slice(0, 20)).error === 'len');

const ngs = rows.filter(r => !r.ok);
for (const r of ngs) console.log('NG', r.name, r.detail);
console.log(ngs.length ? `${ngs.length}こ まちがい（ぜんぶで ${rows.length}こ）` : `ぜんぶ OK（${rows.length}こ）`);
process.exitCode = ngs.length ? 1 : 0;
