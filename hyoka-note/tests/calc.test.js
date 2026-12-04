/* 評価ノート：観点別評価の計算のテスト
 * 実行: node --test hyoka-note/tests/calc.test.js
 * index.html の CALC-BEGIN 〜 CALC-END(画面のことを知らない計算の部品)だけを取り出して動かす。 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = html.match(/\/\* CALC-BEGIN[\s\S]*?\/\* CALC-END \*\//);
if (!m) throw new Error('index.html に CALC-BEGIN 〜 CALC-END がありません');
const ctx = vm.createContext({});
vm.runInContext(m[0] + '\nthis.HyokaCalc = HyokaCalc;', ctx);
const C = ctx.HyokaCalc;

const R0 = C.rules({ method: 'mix', v: 2 });            // 方式1
const R2 = C.rules({ method: 'split', v: 2 });          // 方式2
const RON = C.rules({ method: 'mix', v: 2, ruleOn: true }); // 方式1 + テスト基準ルール ON
const R3 = C.rules();                                   // 初期値(方式3)
const daily = vs => vs.map(v => ({ v, w: 1 }));
// テスト1回ぶん。得点率から換算した値を v に入れる
const tst = (raw, max, R, w) => ({ raw, max, v: C.testValue(raw / max * 100, R || R0), w });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);

/* ---------------- ご指定の確認 ---------------- */
test('日々の記録 3・3・2・2 → 平均2.5 → A', () => {
  const r = C.evaluate({ kan: '思', daily: daily([3, 3, 2, 2]) }, R0);
  near(r.avg, 2.5); assert.equal(r.grade, 'A');
});

test('日々の記録 3・2・2・2 → 平均2.25 → B', () => {
  const r = C.evaluate({ kan: '思', daily: daily([3, 2, 2, 2]) }, R0);
  near(r.avg, 2.25); assert.equal(r.grade, 'B');
});

test('日々の記録 2・2・1・1 → 平均1.5 → B', () => {
  const r = C.evaluate({ kan: '思', daily: daily([2, 2, 1, 1]) }, R0);
  near(r.avg, 1.5); assert.equal(r.grade, 'B');
});

test('方式1:日々 2・3・2 + テスト3(重み2) → 13÷5=2.6 → A', () => {
  const r = C.evaluate({ kan: '思', daily: daily([2, 3, 2]), tests: [tst(95, 100)] }, R0);
  near(r.avg, 13 / 5); assert.equal(r.grade, 'A');
  assert.equal(r.n, 4);
});

test('方式2:日々 2・3・2(平均2.33)とテスト3を 1:1 で合成 → 2.67 → A', () => {
  const r = C.evaluate({ kan: '思', daily: daily([2, 3, 2]), tests: [tst(95, 100, R2)] }, R2);
  near(r.dailyAvg, 7 / 3); near(r.testAvg, 3);
  near(r.avg, (7 / 3 + 3) / 2); assert.equal(Math.round(r.avg * 100) / 100, 2.67);
  assert.equal(r.grade, 'A');
});

test('空欄(未提出・欠席・未評価)は平均に入らない', () => {
  const r = C.evaluate({ kan: '思', daily: [{ v: 3, w: 1 }, { v: null, w: 1 }, { v: 2, w: 1 }, { v: null, w: 2 }] }, R0);
  near(r.avg, 2.5); assert.equal(r.nDaily, 2);
  // 0 や 1 として数えていれば 1.25 や 1.75 になる
  const t = C.evaluate({ kan: '知', daily: daily([3]), tests: [{ v: null, raw: 0, max: 100 }] }, R0);
  near(t.avg, 3); assert.equal(t.nTest, 0); assert.equal(t.testPct, null);
  // 平均を出す部品そのものも、空欄を数えない
  near(C.weightedAvg([{ v: 3, w: 1 }, { v: null, w: 1 }, { v: 1, w: 1 }]), 2);
  assert.equal(C.weightedAvg([{ v: null, w: 1 }]), null);
});

test('テスト基準ルールON:テスト88%・日々の平均3.0 → 仮の評価B + 要見直し', () => {
  const r = C.evaluate({ kan: '知', daily: daily([3, 3, 3]), tests: [tst(88, 100, RON)] }, RON);
  near(r.dailyAvg, 3); near(r.testPct, 88);
  assert.equal(r.grade, 'B');
  assert.equal(r.review, true);
});

/* ---------------- そのほかの確認 ---------------- */
test('テスト基準ルールON:平均がAでも、知技のテストが90%未満なら最大B(ずれが小さければ要見直しなし)', () => {
  const r = C.evaluate({ kan: '知', daily: daily([3, 3, 3, 3, 3, 3]), tests: [tst(70, 100, RON)] }, RON);
  near(r.avg, (18 + 2 * 2) / 8);              // 2.75 → 本来A
  assert.equal(r.grade, 'B'); assert.equal(r.capped, true);
  assert.equal(r.review, false);              // 70% はルールの「わずかに届かない」(85%以上)ではない
});

test('テスト基準ルールON:テストは90%以上なのに日々の平均が1.5未満 → 要見直し', () => {
  const r = C.evaluate({ kan: '知', daily: daily([1, 1, 2]), tests: [tst(92, 100, RON)] }, RON);
  assert.equal(r.review, true);
  assert.ok(r.reasons.some(x => /日々の記録が低い/.test(x)));
});

test('テスト基準ルールは知識・技能だけ。OFFのときは何もしない', () => {
  const think = C.evaluate({ kan: '思', daily: daily([3, 3, 3, 3, 3, 3]), tests: [tst(70, 100, RON)] }, RON);
  assert.equal(think.grade, 'A');
  const off = C.evaluate({ kan: '知', daily: daily([3, 3, 3, 3, 3, 3]), tests: [tst(70, 100)] }, R0);
  assert.equal(off.grade, 'A'); assert.equal(off.capped, false);
});

test('テスト基準ルールの得点率は、その学期の知技のテストの合計点÷合計満点', () => {
  // 50/50(100%) と 30/50(60%) → 80/100 = 80%
  const r = C.evaluate({ kan: '知', daily: daily([3, 3, 3, 3]), tests: [tst(50, 50, RON), tst(30, 50, RON)] }, RON);
  near(r.testPct, 80);
  near(r.testAvg, 2.5);                        // 換算値 3 と 2 の平均
});

test('主体的に学習に取り組む態度は、テストを入れず日々の記録だけで出す', () => {
  const r = C.evaluate({ kan: '主', daily: daily([2, 2]), tests: [tst(100, 100)] }, R0);
  near(r.avg, 2); assert.equal(r.nTest, 0); assert.equal(r.testPct, null);
});

test('境目の幅(±0.1)に入ると要見直し。2.4・2.6・1.4・1.6 ちょうども入る', () => {
  const ev = vs => C.evaluate({ kan: '思', daily: daily(vs) }, R0);
  // 2.4 = 3,2,2,3,2 / 2.6 = 3,3,2,3,2 / 1.4 = 2,1,1,2,1 / 1.6 = 2,2,1,2,1
  [[3, 2, 2, 3, 2], [3, 3, 2, 3, 2], [2, 1, 1, 2, 1], [2, 2, 1, 2, 1], [3, 3, 2, 2]].forEach(vs => {
    assert.equal(ev(vs).review, true, vs.join(','));
  });
  // 2.33・2.75・2.0 は境目から遠い
  [[3, 2, 2], [3, 3, 3, 2], [2, 2]].forEach(vs => assert.equal(ev(vs).review, false, vs.join(',')));
});

test('テストの換算:90%以上=3、50%以上90%未満=2、50%未満=1(設定で変えられる)', () => {
  assert.equal(C.testValue(90, R0), 3);
  assert.equal(C.testValue(89.99, R0), 2);
  assert.equal(C.testValue(50, R0), 2);
  assert.equal(C.testValue(49.9, R0), 1);
  assert.equal(C.testValue(45 / 50 * 100, R0), 3);   // 45/50 = 90%
  assert.equal(C.testValue(null, R0), null);
  const R = C.rules({ convA: 80, convB: 60 });
  assert.equal(C.testValue(80, R), 3); assert.equal(C.testValue(59, R), 1);
});

test('A・B・C の文字も 3・2・1 として読める', () => {
  assert.equal(C.valueOf('A'), 3); assert.equal(C.valueOf('b'), 2); assert.equal(C.valueOf('Ｃ'), 1);
  assert.equal(C.valueOf('３'), 3); assert.equal(C.valueOf('2'), 2);
  assert.equal(C.valueOf(''), null); assert.equal(C.valueOf('0'), null); assert.equal(C.valueOf('欠'), null);
  assert.equal(C.letterOf(3), 'A'); assert.equal(C.letterOf(1), 'C'); assert.equal(C.letterOf(null), '');
});

test('これまでの見取りの点は、教科の A閾値・B閾値で 3・2・1 に直る', () => {
  // 初期値(A 90% / B 60%)なら、段階ボタンの A=100/95/90 → 3、B=80/70/60 → 2、C=55/50/45 → 1
  [100, 95, 90].forEach(v => assert.equal(C.fromOldScore(v, 100, 90, 60), 3));
  [80, 70, 60].forEach(v => assert.equal(C.fromOldScore(v, 100, 90, 60), 2));
  [55, 50, 45, 0].forEach(v => assert.equal(C.fromOldScore(v, 100, 90, 60), 1));
  assert.equal(C.fromOldScore('', 100, 90, 60), null);
  assert.equal(C.fromOldScore(9, 10, 85, 55), 3);
});

test('重み:単元の後半の記録を2にすると、その分だけ重く数える', () => {
  const r = C.evaluate({ kan: '思', daily: [{ v: 2, w: 1 }, { v: 2, w: 1 }, { v: 3, w: 2 }] }, R0);
  near(r.avg, 10 / 4);
  // 重みを書いていない日々の記録は 1、テストは方式1の初期値 2
  const s = C.evaluate({ kan: '思', daily: [{ v: 1 }], tests: [{ v: 3, raw: 9, max: 10 }] }, R0);
  near(s.avg, (1 + 6) / 3);
  // テストごとに重みを変えたらそれを使う
  const t = C.evaluate({ kan: '思', daily: [{ v: 1 }], tests: [{ v: 3, raw: 9, max: 10, w: 1 }] }, R0);
  near(t.avg, 2);
});

test('方式2:片方しかないときは、あるほうの平均をそのまま使う。比率も変えられる', () => {
  near(C.evaluate({ kan: '思', daily: daily([2, 3]) }, R2).avg, 2.5);
  near(C.evaluate({ kan: '知', tests: [tst(95, 100, R2), tst(60, 100, R2)] }, R2).avg, 2.5);
  const R = C.rules({ method: 'split', ratioDaily: 2, ratioTest: 1, v: 2 });
  near(C.evaluate({ kan: '思', daily: daily([3, 3]), tests: [tst(40, 100, R)] }, R).avg, (3 * 2 + 1) / 3);
});

test('記録が1件もなければ、平均も仮の評価も出さない', () => {
  const r = C.evaluate({ kan: '思', daily: [{ v: null }], tests: [] }, R0);
  assert.equal(r.avg, null); assert.equal(r.grade, null); assert.equal(r.n, 0); assert.equal(r.review, false);
});

test('設定の読みこみ:おかしな値は初期値のまま', () => {
  const R = C.rules({ gradeA: 'abc', band: '0.2', ruleOn: '1', method: 'なにか', testWeight: '', v: 2 });
  assert.equal(R.gradeA, 2.5); assert.equal(R.band, 0.2); assert.equal(R.ruleOn, true);
  assert.equal(R.method, 'test'); assert.equal(R.testWeight, 2);
  // 方式3を入れる前に保存した設定(v なし)は、方式だけはじめの値(方式3)になる。ほかの数はそのまま
  const old = C.rules({ method: 'mix', convA: 85 });
  assert.equal(old.method, 'test'); assert.equal(old.convA, 85);
  assert.equal(C.rules({ method: 'split', v: 2 }).method, 'split');
});

/* ---------------- 方式3:テストの合計得点率 + 日々の記録 ---------------- */
test('方式3:テストの合計得点率が80%台なら、日々の記録がAばかりでも境目から遠ければB(Aにならない)', () => {
  // 95/100(換算3)と 70/100(換算2)→ 合計 165/200 = 82.5%。方式1だと日々のAに引っぱられて A になっていた
  const inp = { kan: '思', daily: daily([3, 3, 3]), tests: [tst(95, 100, R3), tst(70, 100, R3)] };
  assert.equal(C.evaluate(inp, R0).grade, 'A');
  const r = C.evaluate(inp, R3);
  near(r.testPct, 82.5); assert.equal(r.basis, 'pct'); assert.equal(r.base, 'B');
  assert.equal(r.grade, 'B'); assert.equal(r.adj, 0); assert.equal(r.review, false);
});

test('方式3:合計得点率 → A・B・C(90%以上=A、50%以上=B)。日々の記録がなければそのまま', () => {
  const g = (raw, max) => C.evaluate({ kan: '知', tests: [tst(raw, max, R3)] }, R3).grade;
  assert.equal(g(90, 100), 'A'); assert.equal(g(89.9, 100), 'B'); assert.equal(g(50, 100), 'B'); assert.equal(g(49, 100), 'C');
  // 合計で見る:45/50 と 40/50 → 85/100 = 85% → B(1回ずつなら A と B)
  const r = C.evaluate({ kan: '知', tests: [tst(45, 50, R3), tst(40, 50, R3)] }, R3);
  near(r.testPct, 85); assert.equal(r.grade, 'B');
  // 満点のちがうテストは、点数の合計で重みがつく:100点満点の 95点 と 50点満点の 25点 → 120/150 = 80%
  near(C.evaluate({ kan: '知', tests: [tst(95, 100, R3), tst(25, 50, R3)] }, R3).testPct, 80);
});

test('方式3:境目から5ポイント以内なら、日々の記録の平均で1段階上げ下げする', () => {
  const ev = (raw, ds) => C.evaluate({ kan: '思', daily: daily(ds), tests: [tst(raw, 100, R3)] }, R3);
  let r = ev(87, [3, 3, 2]);                  // 87% → B、日々 2.67 → A に上げる
  assert.equal(r.base, 'B'); assert.equal(r.grade, 'A'); assert.equal(r.adj, 1); assert.equal(r.review, true);
  r = ev(85, [3, 3, 2]);                      // 85% ちょうども候補
  assert.equal(r.grade, 'A');
  r = ev(84.9, [3, 3, 3]);                    // 5ポイントより遠い → B のまま
  assert.equal(r.grade, 'B'); assert.equal(r.adj, 0);
  r = ev(87, [2, 2, 3]);                      // 日々 2.33 は 2.5 未満 → B のまま(境目に近いので要見直し)
  assert.equal(r.grade, 'B'); assert.equal(r.review, true);
  r = ev(92, [1, 1, 2]);                      // 92% → A、日々 1.33 → B に下げる
  assert.equal(r.grade, 'B'); assert.equal(r.adj, -1);
  r = ev(96, [1, 1, 1]);                      // 境目から遠い → A のまま。ただしずれが大きいので要見直し
  assert.equal(r.grade, 'A'); assert.equal(r.review, true);
  assert.ok(r.reasons.some(x => /日々の記録が低い/.test(x)));
  r = ev(47, [3, 3]);                         // 47% → C、日々 3 → B に上げる
  assert.equal(r.grade, 'B');
  r = ev(52, [1, 1]);                         // 52% → B、日々 1 → C に下げる
  assert.equal(r.grade, 'C');
});

test('方式3:上げ下げを止めたり、幅や日々の値を変えられる', () => {
  const inp = { kan: '思', daily: daily([3, 3, 3]), tests: [tst(80, 100, R3)] };
  assert.equal(C.evaluate(inp, R3).grade, 'B');
  assert.equal(C.evaluate(inp, C.rules({ adjMargin: 10 })).grade, 'A');
  assert.equal(C.evaluate({ kan: '思', daily: daily([3, 3, 3]), tests: [tst(88, 100, R3)] }, C.rules({ adjOn: false })).grade, 'B');
  assert.equal(C.evaluate({ kan: '思', daily: daily([3, 2]), tests: [tst(88, 100, R3)] }, C.rules({ adjUp: 2.5 })).grade, 'A');
  assert.equal(C.evaluate({ kan: '思', daily: daily([3, 2]), tests: [tst(88, 100, R3)] }, C.rules({ adjUp: 2.8 })).grade, 'B');
  // 換算の基準を 80% に変えると、80% で A
  assert.equal(C.evaluate({ kan: '知', tests: [tst(80, 100)] }, C.rules({ convA: 80 })).grade, 'A');
});

test('方式3:テストのない観点(主体)・教科は、日々の記録の平均で決める。テストの主体の面は使わない', () => {
  const r = C.evaluate({ kan: '主', daily: daily([3, 2, 3]), tests: [tst(20, 100, R3)] }, R3);
  near(r.avg, 8 / 3); assert.equal(r.basis, 'avg'); assert.equal(r.grade, 'A');
  const t = C.evaluate({ kan: '思', daily: daily([2, 2, 1]) }, R3);
  assert.equal(t.basis, 'avg'); assert.equal(t.grade, 'B');
  assert.equal(C.evaluate({ kan: '思', daily: [{ v: null }] }, R3).grade, null);
});
