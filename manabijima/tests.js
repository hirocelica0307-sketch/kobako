/* まなびじまの きまりの たしかめ（node tests.js で 動きます）
   mondai.js と、index.html の「// ==LOGIC==」から「// ==/LOGIC==」までを よみこんで しらべます。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const mondaiSrc = fs.readFileSync(path.join(__dirname, 'mondai.js'), 'utf8');
const logicSrc = html.split('// ==LOGIC==')[1].split('// ==/LOGIC==')[0];
const box = {};
const ctx = vm.createContext({ globalThis: box, window: undefined, module: undefined });
vm.runInContext(mondaiSrc, ctx);
vm.runInContext(logicSrc, ctx);
const MM = box.ManabiMondai, G = box.Manabi;

const rows = [];
const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
const J = x => JSON.stringify(x);

/* ---------- あいことば ---------- */
const rich = G.cleanState({ name: 5, bld: [3, 2, 1, 0, 3, 1, 0, 0, 2, 0, 0, 1], mat: [31, 17, 4], kakera: 1, units: MM.UNITS.map((u, i) => i % 4), days: 200, streak: 12, ticket: 2, last: 1023 });
t('なかみは 120ビット', G.DATA_BITS === 120, G.DATA_BITS);
const code = G.akEncode(rich, 17);
t('あいことばは 28字', code && Array.from(code).length === 28, code);
t('つかう 字は 32字の ひらがなだけ', code && Array.from(code).every(c => G.AK.includes(c)) && new Set(G.AK).size === 32);
const back = G.akDecode(code, 17);
t('あいことば → もとに もどる', back.st && J(back.st) === J(rich), J(back));
t('空白・カタカナ まじりでも よめる', J(G.akDecode(G.akGroups(code).replace(/[あ-ゆ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)), 17).st) === J(rich));
t('はじめの しまでも いろいろな 字に なる', new Set(G.akEncode(G.newState(0), 1)).size >= 10, G.akEncode(G.newState(0), 1));
t('はじめの しまも もどる', J(G.akDecode(G.akEncode(G.newState(0), 1), 1).st) === J(G.newState(0)));
let numNg = 0;
for (let n = 1; n <= G.NUM_MAX; n++) if (n !== 17 && !G.akDecode(code, n).error) numNg++;
t('ちがう しゅっせき ばんごうでは ひらけない（1〜50 ぜんぶ）', numNg === 0, numNg);
let typoOk = 0, typoAll = 0;
const cs = Array.from(code);
for (let i = 0; i < 28; i++) for (const c of G.AK) {
    if (c === cs[i]) continue;
    const x = cs.slice(); x[i] = c; typoAll++;
    if (!G.akDecode(x.join(''), 17).error) typoOk++;
}
t('1字 まちがえたら ほぼ ひらけない（8191分の1 くらい）', typoOk <= 2, `${typoOk}/${typoAll}`);
t('字の かずが ちがう → len', G.akDecode(code.slice(0, 27), 17).error === 'len');
t('ない 字 → char', G.akDecode('ん' + code.slice(1), 17).error === 'char');
const hi = G.cleanState({ name: 99, bld: Array(12).fill(9), mat: [99, -3, 40], kakera: 5, units: Array(24).fill(7), days: 999, streak: 99, ticket: 9, last: 5000 });
t('はんいの そとの 数は ととのえる', hi.name === 7 && hi.bld.every(v => v === 3) && J(hi.mat) === J([31, 0, 31]) && hi.kakera === 1 && hi.days === 255 && hi.last === 1023);
t('ととのえた ものは あいことばに できる', J(G.akDecode(G.akEncode(hi, 50), 50).st) === J(hi));
let rnd = 0; const R = MM.makeRng(42);
for (let k = 0; k < 300; k++) {
    const s = G.cleanState({ name: R.int(8), bld: Array.from({ length: 12 }, () => R.int(4)), mat: [R.int(32), R.int(32), R.int(32)], kakera: R.int(2), units: Array.from({ length: 24 }, () => R.int(4)), days: R.int(256), streak: R.int(64), ticket: R.int(3), last: R.int(1024) });
    const num = 1 + R.int(50);
    if (J(G.akDecode(G.akEncode(s, num), num).st) !== J(s)) rnd++;
}
t('ばらばらの しま 300こ、ぜんぶ もどる', rnd === 0, rnd);

/* ---------- ざいりょうと たてもの ---------- */
t('Lv1・Lv2・Lv3 は 8・16・24こ', G.cost(0, 1)[0] === 8 && G.cost(0, 2)[0] === 16 && G.cost(0, 3)[0] === 24);
t('Lv3 は ほかの 2しゅるいを 4こずつ', J(G.cost(0, 3)) === J([24, 4, 4]) && J(G.cost(4, 3)) === J([4, 24, 4]));
t('1つ ぜんぶ 大きく すると 56こ', [0, 4, 8].every(b => [1, 2, 3].reduce((a, lv) => a + G.cost(b, lv).reduce((x, y) => x + y, 0), 0) === 56));
t('いちどに もてるのは 31こまで（Lv3 の 24こが もてる）', G.MAT_MAX === 31 && G.MAT_MAX >= 24);
let s0 = G.newState(0); s0.mat = [8, 0, 0];
t('木 8こで いえが たつ', G.canBuild(s0, 0) && G.build(s0, 0).bld[0] === 1 && G.build(s0, 0).mat[0] === 0);
t('たりないと たたない', !G.canBuild(G.newState(0), 0) && G.build(G.newState(0), 0) === null);
s0 = G.newState(0); s0.bld[0] = 2; s0.mat = [31, 31, 0];
t('Lv3 には 花が いる', !G.canBuild(s0, 0));
s0.bld[0] = 3; s0.mat = [31, 31, 31];
t('Lv3 より 上は ない', !G.canBuild(s0, 0));
t('段階1で しまに 出る たてものは いえ・もり・ふんすい', J(G.BUILDINGS.filter(b => b.ready).map(b => b.id)) === J(['ie', 'mori', 'funsui']));
t('段階1の たてものは Lv2 まで 木か 石だけで たつ', G.BUILDINGS.filter(b => b.ready).every((b, i) => [1, 2].every(lv => G.cost(G.BUILDINGS.indexOf(b), lv)[2] === 0)));

/* ---------- こたえた ときの ざいりょう ---------- */
let r = G.reward(G.newState(0), 'kokugo', true, 1);
t('こくごで せいかい → 木 ＋1', r.mat === 0 && r.add === 1 && r.st.mat[0] === 1);
r = G.reward(G.newState(0), 'sansu', true, 5);
t('5もん つづけて せいかい → おまけ ＋1', r.mat === 1 && r.add === 2);
r = G.reward(G.newState(0), 'sansu', false, 0);
t('まちがい → かけら 1こ', r.add === 0 && r.st.kakera === 1);
r = G.reward(r.st, 'sansu', false, 0);
t('かけら 2こで 石 1こ', r.add === 1 && r.st.kakera === 0 && r.st.mat[1] === 1);
s0 = G.newState(0); s0.mat = [31, 0, 0];
r = G.reward(s0, 'kokugo', true, 1);
t('31こより ふえない', r.st.mat[0] === 31 && r.add === 0 && r.full);

/* ---------- 日づけと きょうの めあて ---------- */
t('2026年4月1日が 0日目', G.dayIndex(new Date(2026, 3, 1)) === 0 && G.dayIndex(new Date(2026, 11, 14)) === 257);
t('1024日で まわる', G.dayIndex(new Date(2029, 0, 20)) === (G.dayIndex(new Date(2029, 0, 20)) % 1024));
let d = G.countDay(G.newState(0), 257, 9);
t('9もんでは まだ', !d.goal && d.st.days === 0);
d = G.countDay(G.newState(0), 257, 10);
t('10もんで がんばった日 ＋1', d.goal && d.st.days === 1 && d.st.last === 257);
const d2 = G.countDay(d.st, 257, 20);
t('おなじ 日は 1回だけ', !d2.goal && d2.st.days === 1);
t('つぎの 日は また ふえる', G.countDay(d.st, 258, 10).st.days === 2);
t('0日目に クリアしても ふえる', G.countDay(G.newState(0), 0, 10).st.days === 1);

/* ---------- 10もんの あそび ---------- */
t('森は こくご（なかまの ことば）', J(G.placeUnits('mori')) === J([MM.UNITS.findIndex(u => u.id === 'nakama')]));
t('山は さんすう 7つ', G.placeUnits('yama').length === 7 && G.placeUnits('yama').every(u => MM.UNITS[u].subj === 'sansu'));
t('はたけは まだ ない', G.placeUnits('hatake').length === 0);
t('おまかせは こくごと さんすう', G.placeUnits('omakase').length === 8);
function play(place, seed, pattern) {
    let st = G.newState(0); const se = G.makeSession(place, seed), qs = [];
    let q;
    while ((q = G.nextQuestion(se, st))) { qs.push(q); st = G.answer(se, st, q, pattern(se.i, q)).st; }
    return { st, se, qs };
}
let p = play('yama', 7, () => true);
t('10もんで おわる', p.qs.length === 10 && p.se.results.length === 10);
t('ぜんぶ せいかいなら 石 12こ（10 ＋ おまけ 2）', p.st.mat[1] === 12, p.st.mat[1]);
p = play('mori', 3, () => true);
t('なかまの ことば 5もん つづけて せいかい → Lv が 上がる', p.st.units[MM.UNITS.findIndex(u => u.id === 'nakama')] === 2);
p = play('omakase', 11, i => i !== 1);
t('まちがえた もんだいは 3もん あとに もう いちど', p.qs[4].again && p.qs[4].key === p.qs[1].key, J(p.qs.map(q => q.key)));
p = play('yama', 5, () => false);
const again = p.qs.filter(q => q.again).length;
t('ぜんぶ まちがえても 10もんで おわる', p.qs.length === 10 && again >= 1 && again <= 7, again);
t('ぜんぶ まちがえたら かけらで 石 5こ', p.st.mat[1] === 5 && p.st.kakera === 0);
let dup = 0;
for (let sd = 1; sd <= 40; sd++) { const pp = play('omakase', sd, () => true); if (new Set(pp.qs.map(q => q.key)).size !== 10) dup++; }
t('1回の 中で おなじ もんだいが 出ない（せいかいの とき）', dup === 0, dup);
const st3 = G.newState(0); st3.units = st3.units.map(() => 3); const st0 = G.newState(0);
let cnt3 = 0, cnt0 = 0; const RR = MM.makeRng(9), ys = G.placeUnits('yama');
const lowFirst = G.newState(0); lowFirst.units[ys[0]] = 0; ys.slice(1).forEach(u => { lowFirst.units[u] = 3; });
for (let k = 0; k < 2000; k++) if (G.pickUnit(ys, lowFirst, RR) === ys[0]) cnt0++;
t('レベルが ひくい 単元が 出やすい', cnt0 / 2000 > 0.3, cnt0 / 2000);
for (let k = 0; k < 1000; k++) if (G.tierFor(3, RR) === 2) cnt3++;
t('Lv3 は むずかしいが 多め', cnt3 > 550 && cnt3 < 800 && G.tierFor(0, RR) === 0 && G.tierFor(2, RR) === 2, cnt3);
t('どちらが すすんで いるか くらべる', G.newer(st0, st3) === st3 && G.newer(st3, st0) === st3);

/* ---------- 自動の もんだい ---------- */
let bad = [], made = 0;
for (const u of MM.UNITS.map((x, i) => i).filter(i => MM.UNITS[i].ready)) for (let tier = 0; tier < 3; tier++) {
    const rng = MM.makeRng(1000 + u * 10 + tier);
    for (let k = 0; k < 200; k++) {
        const q = MM.makeQuestion(u, tier, rng); made++;
        const why = [];
        if (!q || !q.text || !q.key) why.push('なし');
        else if (q.kind === 'choice') {
            if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 4) why.push('えらぶ かず');
            if (new Set(q.choices).size !== q.choices.length) why.push('おなじ えらぶもの');
            if (q.choices.filter(c => c === q.answer).length !== 1) why.push('こたえが 1つでない');
            if (!MM.judge(q, q.answer) || MM.judge(q, q.choices.find(c => c !== q.answer))) why.push('judge');
        } else if (q.kind === 'num') {
            if (!/^\d+$/.test(q.answer)) why.push('こたえが 数でない');
            if (+q.answer > 99999) why.push('5けたより 大きい');
            if (!MM.judge(q, q.answer) || MM.judge(q, String(+q.answer + 1))) why.push('judge');
        } else why.push('kind');
        if (why.length) bad.push(`${MM.UNITS[u].id}/${tier}: ${q && q.text} → ${why.join(',')}`);
    }
}
t(`もんだい ${made}こ、ぜんぶ こたえが 正しい 形`, bad.length === 0, bad.slice(0, 5).join(' / '));

/* 計算の こたえを たしかめる */
const calcBad = [];
for (let tier = 0; tier < 3; tier++) {
    const rng = MM.makeRng(77 + tier), ui = MM.UNITS.findIndex(u => u.id === 'anzan'), ki = MM.UNITS.findIndex(u => u.id === 'kakezan');
    for (let k = 0; k < 300; k++) for (const u of [ui, ki]) {
        const q = MM.makeQuestion(u, tier, rng);
        const m = q.text.match(/^(\d+) ([＋−×]) (\d+) ＝ □$/);
        if (!m) continue;
        const a = +m[1], b = +m[3], v = m[2] === '＋' ? a + b : m[2] === '−' ? a - b : a * b;
        if (String(v) !== q.answer) calcBad.push(q.text + ' ' + q.answer);
    }
}
t('たし算・ひき算・かけ算の こたえが 正しい', calcBad.length === 0, calcBad.slice(0, 3));
const ni = MM.UNITS.findIndex(u => u.id === 'nakama');
const words = new Map(); let overlap = [];
for (const c of MM.NAKAMA) for (const w of c.words) { if (words.has(w)) overlap.push(w); words.set(w, c.name); }
t('なかまの ことばは 2つの なかまに 入らない', overlap.length === 0, overlap);
t('なかまは 14こ', MM.NAKAMA.length === 14);

/* ---------- 1・2年の かん字だけ ---------- */
const G1 = '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六';
const G2 = '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話';
const OK = new Set([...G1, ...G2]);
const badKanji = s => [...new Set(Array.from(s).filter(c => /\p{Script=Han}/u.test(c) && !OK.has(c)))];
const bodyText = html.split('<body>')[1].split('<script')[0].replace(/<[^>]+>/g, ' ');
t('画面の 字は 1・2年の かん字だけ', badKanji(bodyText).length === 0, badKanji(bodyText));
const uiStrings = (html.split('/* ===== 画面の うごき ===== */')[1] || '').match(/(['`])(?:(?!\1)[^\\\n]|\\.)*\1/g) || [];
const uiBad = badKanji(uiStrings.join(' '));
t('うごきの 中の ことばも 1・2年の かん字だけ', uiBad.length === 0, uiBad);
const qBad = new Set();
for (const u of MM.UNITS.map((x, i) => i).filter(i => MM.UNITS[i].ready)) for (let tier = 0; tier < 3; tier++) {
    const rng = MM.makeRng(5 + u + tier * 31);
    for (let k = 0; k < 200; k++) { const q = MM.makeQuestion(u, tier, rng); badKanji(q.text + (q.choices || []).join('') + (q.suffix || '')).forEach(c => qBad.add(c)); }
}
t('もんだいの 字も 1・2年の かん字だけ', qBad.size === 0, [...qBad]);
const names = badKanji(MM.UNITS.filter(u => u.ready).map(u => u.name).join('') + G.ISLAND_NAMES.join('') + G.BUILDINGS.map(b => b.name).join('') + G.MATS.map(m => m.name).join(''));
t('単元・しま・たてものの 名前も', names.length === 0, names);

/* ---------- ファイル ---------- */
t('そとの サイトを よまない', !/<script[^>]+src=["']https?:/i.test(html) && !/<link[^>]+href=["']https?:/i.test(html));
t('lib/qrcode.js が ある', fs.existsSync(path.join(__dirname, 'lib', 'qrcode.js')));
const emoMap = (html.match(/const EMO = \{([\s\S]*?)\};/) || [])[1] || '';
const imgNames = [...new Set([...emoMap.matchAll(/'([a-z-]+)'/g)].map(m => m[1]))];
const missImg = imgNames.filter(n => !fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.webp')));
t('つかう 絵が ぜんぶ assets/img に ある', imgNames.length >= 12 && missImg.length === 0, missImg);
const ib = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'assets', 'icons.js'), 'utf8'), { globalThis: ib, window: undefined });
const icNames = [...new Set([...html.matchAll(/data-ic="([a-z-]+)"/g), ...html.matchAll(/data-ic=\\?"\$\{sound \? '([a-z-]+)' : '([a-z-]+)'\}/g)].flatMap(m => m.slice(1)).filter(Boolean))];
const missIc = icNames.filter(n => !ib.ManabiIcons.ICONS[n]);
t('つかう アイコンが ぜんぶ icons.js に ある', icNames.length >= 8 && missIc.length === 0, missIc);
t('アプリの アイコンが ある', ['app-icon.png', 'app-icon-180.png'].every(f => fs.existsSync(path.join(__dirname, 'assets', f))));
t('素材の 一覧が ある', fs.existsSync(path.join(__dirname, 'assets', 'README.txt')));

/* ---------- けっか ---------- */
let fail = 0;
for (const row of rows) { if (!row.ok) fail++; console.log(`${row.ok ? '○' : '×'} ${row.name}${row.ok || !row.detail ? '' : '  … ' + row.detail}`); }
console.log(`\n${rows.length - fail}/${rows.length} とおった`);
process.exit(fail ? 1 : 0);
