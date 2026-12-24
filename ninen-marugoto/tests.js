/* 2ねん まるごと の きまりの たしかめ（node tests.js で 動きます） */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const box = {};
const ctx = vm.createContext({ globalThis: box, console });
['data/youryou.js', 'data/kanji.js', 'data/furigana.js', 'data/kokugo.js', 'data/sansu.js', 'data/cards.js', 'card-game.js', 'app.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx, { filename: f });
});
const M = box.Marugoto, Y = box.MarugotoYouryou, K = box.MarugotoKanji;
const UNITS = M.UNITS;

const rows = [];
const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
const J = x => JSON.stringify(x);
/* 選択肢が「答え＋データの誤答」か。誤答は、2つの誤答の かえた ところを
   かさねた もの（答えだけが 目立たないように する しくみ）でも よい */
const editOfT = (c, w) => {
  let p = 0, s = 0;
  while (p < c.length && p < w.length && c[p] === w[p]) p++;
  while (s < c.length - p && s < w.length - p && c[c.length - 1 - s] === w[w.length - 1 - s]) s++;
  return { p, del: c.length - p - s, ins: w.slice(p, w.length - s) };
};
const combineT = (c, w1, w2) => {
  const e1 = editOfT(c, w1), e2 = editOfT(c, w2);
  const f = e1.p <= e2.p ? e1 : e2, g2 = f === e1 ? e2 : e1;
  if (f.p + f.del > g2.p || f.p === g2.p) return null;
  let out = c.slice(0, g2.p) + g2.ins + c.slice(g2.p + g2.del);
  return out.slice(0, f.p) + f.ins + out.slice(f.p + f.del);
};
const choicesFromData = (choices, ans, wrongs) => {
  if (choices.length !== 1 + wrongs.length || new Set(choices).size !== choices.length) return false;
  if (choices.filter(c => c === ans).length !== 1) return false;
  return choices.every(c => c === ans || wrongs.includes(c) ||
    wrongs.some((a, i) => wrongs.some((b, j) => i !== j && combineT(ans, a, b) === c)));
};

/* ---------- 単元の表と網羅 ---------- */
t('単元は32（国語15＋算数17）', UNITS.length === 32 &&
  UNITS.filter(u => u.subject === 'kokugo').length === 15 &&
  UNITS.filter(u => u.subject === 'sansu').length === 17, UNITS.length);
t('単元IDに重なりがない', new Set(UNITS.map(u => u.id)).size === 32);
t('単元IDの並び順が固定（あいことば互換）',
  J(M.UNIT_ORDER) === J([
    ...Array.from({ length: 15 }, (_, i) => 'kokugo-' + String(i + 1).padStart(2, '0')),
    ...Array.from({ length: 17 }, (_, i) => 'sansu-' + String(i + 1).padStart(2, '0'))
  ]), M.UNIT_ORDER.join(','));
t('全単元に指導要領IDが1つ以上ある', UNITS.every(u => u.youryou && u.youryou.length >= 1));
const youryouIds = new Set(Y.all.map(y => y.id));
const unknownIds = UNITS.flatMap(u => u.youryou).filter(id => !youryouIds.has(id));
t('単元の指導要領IDはすべて一覧にある', unknownIds.length === 0, unknownIds);
const covered = new Set(UNITS.flatMap(u => u.youryou));
const missing = Y.all.filter(y => !covered.has(y.id));
t('指導要領の全項目が1つ以上の単元で扱われる（網羅）', missing.length === 0,
  missing.map(y => y.id + ' ' + y.name));
const explainOnly = Y.all.filter(y => y.explainOnly).map(y => y.id);
t('「説明のみ」項目は国知⑴ア・国知⑶ウだけ', J(explainOnly) === J(['国知⑴ア', '国知⑶ウ']), explainOnly);
t('ready単元（国語01〜15・算数01〜17すべて32単元）',
  J(UNITS.filter(u => u.ready).map(u => u.id)) ===
  J(['kokugo-01', 'kokugo-02', 'kokugo-03', 'kokugo-04', 'kokugo-05', 'kokugo-06', 'kokugo-07',
     'kokugo-08', 'kokugo-09', 'kokugo-10', 'kokugo-11', 'kokugo-12', 'kokugo-13', 'kokugo-14', 'kokugo-15',
     ...Array.from({ length: 17 }, (_, i) => 'sansu-' + String(i + 1).padStart(2, '0'))]));

/* ---------- 漢字の学年 ---------- */
t('1年漢字80字・2年漢字160字、重なりなし',
  [...K.g1].length === 80 && [...K.g2].length === 160 &&
  new Set([...K.ok]).size === 240, `${[...K.g1].length}/${[...K.g2].length}`);
const OK = new Set([...K.ok]);
const badKanji = s => [...new Set(Array.from(M.plainText(String(s)))
  .filter(c => /\p{Script=Han}/u.test(c) && !OK.has(c)))];

const childStrings = [];
UNITS.forEach(u => {
  childStrings.push(u.name);
  (u.wakaru || []).forEach(w => childStrings.push(w.title, w.body,
    w.visual && w.visual.label, w.visual && w.visual.text,
    ...((w.visual && w.visual.items) || []), w.visual && w.visual.odd,
    ...(((w.visual && w.visual.pairs) || []).flat()),
    ...(((w.visual && w.visual.boxes) || []).flatMap(b => [b.label, ...b.items])),
    ...((Array.isArray(w.visual && w.visual.rows) ? w.visual.rows : []).flatMap(r => [r.label, r.before, r.after])),
    ...((Array.isArray(w.visual && w.visual.steps) ? w.visual.steps : [])),
    ...((w.visual && w.visual.parts) || []),
    w.visual && w.visual.a, w.visual && w.visual.b, w.visual && w.visual.caption,
    ...(((w.visual && w.visual.facts) || []).map(f => f.t)),
    ...((w.visual && w.visual.words) || []),
    ...((w.visual && w.visual.items) || []),
    w.visual && w.visual.title,
    ...(((w.visual && w.visual.cards) || []).flatMap(c => [c.label, c.text])),
    ...((w.visual && w.visual.paras) || []),
    ...((Array.isArray(w.visual && w.visual.marks) ? w.visual.marks : []).map(m => m.text)),
    ...((Array.isArray(w.visual && w.visual.legend) ? w.visual.legend : []).map(l => l.label)),
    ...((Array.isArray(w.visual && w.visual.cols) ? w.visual.cols : []).flat())));
  (u.machigai || []).forEach(m => childStrings.push(m.hint));
});
childStrings.push(...M.UI_TEXT);
M.RPG.forEach(r => childStrings.push(r[0], r[1], M.rpgOf(M.UNIT_ORDER[M.RPG.indexOf(r)]).medal));
const bad1 = [...new Set(childStrings.filter(Boolean).flatMap(badKanji))];
t('単元名・説明・画面の言葉は1・2年の漢字だけ', bad1.length === 0, bad1);

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
t('ページタイトルも1・2年の漢字だけ', badKanji(title).length === 0, title);
t('外のサイトを読まない（オフライン可）',
  !/<script[^>]+src=["']https?:/i.test(html) && !/<link[^>]+href=["']https?:/i.test(html));

/* ---------- 見本単元の問題 ---------- */
function checkUnit(u, label) {
  let bad = [], badK = new Set(), kinds = new Set();
  for (let level = 0; level <= 3; level++) {
    for (const mode of ['yatte', 'renshu', 'tashikame']) {
      const rng = M.makeRng(1000 + level * 131 + mode.length * 17 + u.order);
      for (let k = 0; k < 400; k++) {
        const q = u.mondai.make(rng, level, mode);
        kinds.add(q.text.replace(/[0-9]+/g, '#').slice(0, 14));
        if (q.trace) {
          if (!q.text || !q.trace.ch || !q.hint || !q.explain) bad.push(['なぞりの形', q]);
        } else if (!q.text || !Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 4) bad.push(['形', q]);
        else if (new Set(q.choices).size !== q.choices.length) bad.push(['選択肢の重なり', q]);
        else if (!(q.answer >= 0 && q.answer < q.choices.length)) bad.push(['答えの位置', q]);
        else if (!q.hint || !q.explain) bad.push(['ヒント・説明なし', q]);
        [q.text, q.hint, q.explain, ...(q.choices || []),
         ...Object.values(q.machigai || {})].forEach(s => badKanji(s).forEach(c => badK.add(c)));
        /* まちがいのひと言は、答え以外の選択肢にだけ付く */
        Object.keys(q.machigai || {}).forEach(c => {
          if (!q.trace && (c === q.choices[q.answer] || !q.choices.includes(c))) bad.push(['まちがい対応の宛先', q]);
        });
      }
    }
  }
  t(label + '：問題の形・選択肢・答えが正しい（4800問）', bad.length === 0, J(bad.slice(0, 2)));
  t(label + '：問題文の漢字は1・2年だけ', badK.size === 0, [...badK]);
  return kinds;
}
const sansu02 = UNITS.find(u => u.id === 'sansu-02');
const sansu03 = UNITS.find(u => u.id === 'sansu-03');
const sansu04 = UNITS.find(u => u.id === 'sansu-04');
const sansu05 = UNITS.find(u => u.id === 'sansu-05');
const sansu06 = UNITS.find(u => u.id === 'sansu-06');
const sansu07 = UNITS.find(u => u.id === 'sansu-07');
const sansu14 = UNITS.find(u => u.id === 'sansu-14');
const sansu08 = UNITS.find(u => u.id === 'sansu-08');
const sansu15 = UNITS.find(u => u.id === 'sansu-15');
const sansu09 = UNITS.find(u => u.id === 'sansu-09');
const sansu13 = UNITS.find(u => u.id === 'sansu-13');
const sansu10 = UNITS.find(u => u.id === 'sansu-10');
const sansu11 = UNITS.find(u => u.id === 'sansu-11');
const sansu12 = UNITS.find(u => u.id === 'sansu-12');
const sansu16 = UNITS.find(u => u.id === 'sansu-16');
const sansu01 = UNITS.find(u => u.id === 'sansu-01');
const sansu17 = UNITS.find(u => u.id === 'sansu-17');
const kokugo01 = UNITS.find(u => u.id === 'kokugo-01');
const kokugo02 = UNITS.find(u => u.id === 'kokugo-02');
const kokugo03 = UNITS.find(u => u.id === 'kokugo-03');
const kokugo04 = UNITS.find(u => u.id === 'kokugo-04');
const kokugo05 = UNITS.find(u => u.id === 'kokugo-05');
const kokugo06 = UNITS.find(u => u.id === 'kokugo-06');
const kokugo07 = UNITS.find(u => u.id === 'kokugo-07');
const kokugo08 = UNITS.find(u => u.id === 'kokugo-08');
const kokugo09 = UNITS.find(u => u.id === 'kokugo-09');
const kokugo10 = UNITS.find(u => u.id === 'kokugo-10');
const kokugo11 = UNITS.find(u => u.id === 'kokugo-11');
const kokugo12 = UNITS.find(u => u.id === 'kokugo-12');
const kokugo13 = UNITS.find(u => u.id === 'kokugo-13');
const kokugo14 = UNITS.find(u => u.id === 'kokugo-14');
const kokugo15 = UNITS.find(u => u.id === 'kokugo-15');
checkUnit(sansu02, '算数「たし算とひき算」');
checkUnit(sansu03, '算数「時こくと時間」');
checkUnit(sansu04, '算数「長さ」');
checkUnit(sansu05, '算数「ひっ算(1)」');
checkUnit(sansu06, '算数「100をこえる数」');
checkUnit(sansu07, '算数「かさ」');
checkUnit(sansu14, '算数「100cmをこえる長さ」');
checkUnit(sansu08, '算数「ひっ算(2)」');
checkUnit(sansu15, '算数「1000をこえる数」');
checkUnit(sansu09, '算数「しきと計算」');
checkUnit(sansu13, '算数「かけ算のきまり」');
checkUnit(sansu10, '算数「かけ算(1)」');
checkUnit(sansu11, '算数「かけ算(2)」');
checkUnit(sansu12, '算数「三角形と四角形」');
checkUnit(sansu16, '算数「はこの形」');
checkUnit(sansu01, '算数「ひょうとグラフ」');
checkUnit(sansu17, '算数「分数」');
checkUnit(kokugo01, '国語「かたかなで書くことば」');
checkUnit(kokugo02, '国語「ことばの書き方」');
checkUnit(kokugo03, '国語「なかまになることば」');
checkUnit(kokugo04, '国語「はんたい・にたいみのことば」');
checkUnit(kokugo05, '国語「しゅごとじゅつ語」');
checkUnit(kokugo06, '国語「ていねいなことば」');
checkUnit(kokugo07, '国語「じゅんじょ」');
checkUnit(kokugo08, '国語「ちがうところ・同じところ」');
checkUnit(kokugo09, '国語「ことばあそび・むかしからの言い方」');
checkUnit(kokugo10, '国語「かん字（2年の160字）」');
checkUnit(kokugo11, '国語「話す・聞くメモ」');
checkUnit(kokugo12, '国語「書くメモとよみかえし」');
checkUnit(kokugo13, '国語「読む（せつめい文）」');
checkUnit(kokugo14, '国語「読む（ものがたり）」');
checkUnit(kokugo15, '国語「読書のきろく」');

/* 答えの正しさを独立に検算（算数） */
{
  const rng = M.makeRng(777);
  let ng = 0, checked = 0;
  for (let k = 0; k < 3000; k++) {
    const q = sansu02.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer];
    let m;
    if ((m = q.text.match(/^(\d+) ＋ (\d+) ＝/))) { checked++; if (+ans !== +m[1] + +m[2]) ng++; }
    else if ((m = q.text.match(/^(\d+) － (\d+) ＝/))) { checked++; if (+ans !== +m[1] - +m[2]) ng++; }
    else if ((m = q.text.match(/(\d+) ＋ (\d+) の さくらんぼ.*(\d+)を (\d+)と □/))) {
      checked++; if (+m[4] + +ans !== +m[2]) ng++;
    } else if ((m = q.text.match(/(\d+) － (\d+) の さくらんぼ.*(\d+)を (\d+)と □/))) {
      checked++; if (+m[4] + +ans !== +m[2]) ng++;
    }
  }
  t('算数：式の答えが検算と合う', ng === 0 && checked > 1500, `${checked}問中 ${ng}問ちがい`);
}
/* 答えの正しさを独立に検算（国語） */
{
  const cats = box.MarugotoNakamaCats;
  const catOf = w => cats.find(c => c.words.includes(w));
  const rng = M.makeRng(888);
  let ng = 0, checked = 0;
  for (let k = 0; k < 3000; k++) {
    const q = kokugo03.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer];
    let m;
    if ((m = q.text.match(/^「(.+)」と なかま/))) {
      checked++; if (!catOf(m[1]) || catOf(ans) !== catOf(m[1])) ng++;
    } else if (q.text.startsWith('なかまはずれ')) {
      checked++;
      const rest = q.choices.filter(c => c !== ans);
      if (!rest.every(c => catOf(c) === catOf(rest[0])) || catOf(ans) === catOf(rest[0])) ng++;
    } else if ((m = q.text.match(/^「(.+)」「(.+)」「(.+)」は、なんの なかま/))) {
      checked++; if (ans !== catOf(m[1]).name) ng++;
    }
  }
  t('国語：なかまの答えが検算と合う', ng === 0 && checked === 3000, `${checked}問中 ${ng}問ちがい`);
  const words = cats.flatMap(c => c.words);
  t('国語：なかまの言葉が2つのなかまに入らない', new Set(words).size === words.length);
}


/* 答えの正しさを独立に検算（時こくと時間・長さ） */
{
  const timeStr = (h, m) => h + '時' + (m === 0 ? '' : m + '分');
  const shift = (h, m, d) => {
    let t = ((h % 12) * 60 + m + d) % 720; if (t < 0) t += 720;
    const hh = Math.floor(t / 60) || 12;
    return timeStr(hh, t % 60);
  };
  const lenStr = mm => {
    const cm = Math.floor(mm / 10), r = mm % 10;
    return cm === 0 ? r + 'mm' : cm + 'cm' + (r ? r + 'mm' : '');
  };
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const rng = M.makeRng(999);
  for (let k = 0; k < 6000; k++) {
    const u = k % 2 === 0 ? sansu03 : sansu04;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    let expect = null;
    if (c.kind === 'clock-read') {
      expect = timeStr(c.h, c.m);
      if (!q.visual || q.visual.type !== 'clock' || q.visual.h !== c.h || q.visual.m !== c.m) ng++;
    }
    else if (c.kind === 'clock-shift') expect = shift(c.h, c.m, c.d);
    else if (c.kind === 'clock-duration') {
      let d = ((c.h2 % 12) * 60 + c.m2) - ((c.h % 12) * 60 + c.m);
      if (d <= 0) d += 720;
      expect = d + '分間';
    }
    else if (c.kind === 'clock-pm') expect = (c.h + 12) + '時';
    else if (c.kind === 'clock-day') expect = '24時間';
    else if (c.kind === 'clock-am') expect = 'ごぜん ' + c.h + '時';
    else if (c.kind === 'len-ruler') {
      expect = lenStr(c.lenMm);
      if (!q.visual || q.visual.type !== 'ruler' || q.visual.lenMm !== c.lenMm ||
          q.visual.startMm !== c.startMm || c.startMm + c.lenMm > 150) ng++;
    }
    else if (c.kind === 'len-cm-mm') expect = (c.cm * 10) + 'mm';
    else if (c.kind === 'len-mm-cm') expect = lenStr(c.mm);
    else if (c.kind === 'len-cmmm-mm') expect = (c.cm * 10 + c.mm) + 'mm';
    else if (c.kind === 'len-calc') expect = lenStr(c.add ? c.aMm + c.bMm : c.aMm - c.bMm);
    else if (c.kind === 'len-compare') {
      expect = c.items.slice().sort((x, y) => y.mm - x.mm)[0].name;
      if (new Set(c.items.map(x => x.mm)).size !== c.items.length) ng++;
    }
    else if (c.kind === 'len-estimate') expect = c.ans;
    checked++;
    if (expect === null || ans !== expect) { ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect); }
  }
  t('時こく・長さ：答えが検算と合う（6000問）', ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('時こく・長さ：問題の種類がそろっている',
    ['clock-read','clock-shift','clock-duration','clock-pm','len-ruler','len-cm-mm',
     'len-mm-cm','len-calc','len-compare','len-estimate'].every(k => kindsSeen.has(k)),
    [...kindsSeen]);
  /* 指導要領項目：上3・上4の項目が単元に付いている */
  t('上3・上4に指導要領IDが付いている',
    J(sansu03.youryou) === J(['算C⑵ア（ア）', '算C⑵イ（ア）']) &&
    J(sansu04.youryou) === J(['算C⑴ア（ア）', '算C⑴ア（イ）', '算C⑴イ（ア）']));
  t('上3・上4の場面絵がある',
    ['scene-clock', 'scene-ruler'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
}

/* 答えの正しさを独立に検算（ひっ算(1)(2)） */
{
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const rng = M.makeRng(555);
  const carryOf = (a, b, add) => {
    let carry = 0;
    for (let i = 0; i < 3; i++) {
      const da = Math.floor(a / 10 ** i) % 10, db = Math.floor(b / 10 ** i) % 10;
      if (add) { const s = da + db + carry; carry = s >= 10 ? 1 : 0; if (carry) return true; }
      else if (da - carry < db) return true;
    }
    return false;
  };
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu05 : sansu08;
    const level = k % 4;
    const q = u.mondai.make(rng, level, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    const res = c.add ? c.a + c.b : c.a - c.b;
    let expect = null;
    if (!q.visual || q.visual.type !== 'hissan' || q.visual.a !== c.a ||
        q.visual.b !== c.b || q.visual.op !== (c.add ? '＋' : '－')) ng++;
    if (c.kind === 'hissan-calc') expect = String(res);
    else if (c.kind === 'hissan-word') expect = res + c.unit;
    else if (c.kind === 'hissan-ones') expect = String(res % 10);
    else if (c.kind === 'hissan-small-place') {
      const toH = Math.floor(c.a / 10) % 10 + Math.floor(c.b / 10) % 10 +
                  ((c.a % 10) + (c.b % 10) >= 10 ? 1 : 0) >= 10;
      expect = toH ? '百の くらい' : '十の くらい';
      if (!carryOf(c.a, c.b, true)) ng++;
    }
    else if (c.kind === 'hissan-borrow-digit') {
      const t = Math.floor(c.a / 10) % 10;
      expect = String((c.a % 10) < (c.b % 10) ? (t === 0 ? 9 : t - 1) : t);
      if (!carryOf(c.a, c.b, false) || (c.a % 10) >= (c.b % 10)) ng++;
    }
    else if (c.kind === 'hissan-check-eq') expect = c.add ? res + '－' + c.a : res + '＋' + c.b;
    else if (c.kind === 'hissan-fix') {
      expect = String(res);
      if (c.shown === res || !q.visual || q.visual.answer !== c.shown) ng++;
    }
    else if (c.kind === 'hissan-order') expect = '一の くらいから';
    else if (c.kind === 'hissan-align') expect = '一の くらい';
    /* レベルと単元の範囲 */
    if (u.id === 'sansu-05' && (c.a > 99 || c.b > 99 || res > 198)) ng++;
    if (u.id === 'sansu-08' && c.add && res < 100) ng++;
    if (level === 0 && (c.kind === 'hissan-calc' || c.kind === 'hissan-word') &&
        carryOf(c.a, c.b, c.add)) ng++;
    checked++;
    if (expect === null || ans !== expect) { ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c); }
  }
  t('ひっ算：答えが検算と合う（8000問）', ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('ひっ算：問題の種類がそろっている',
    ['hissan-calc', 'hissan-word', 'hissan-ones', 'hissan-small-place',
     'hissan-borrow-digit', 'hissan-check-eq', 'hissan-fix', 'hissan-order',
     'hissan-align'].every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('上5・上8に指導要領IDが付いている',
    J(sansu05.youryou) === J(['算A⑵ア（ア）']) &&
    J(sansu08.youryou) === J(['算A⑵ア（イ）']));
  t('上5・上8の場面絵がある',
    ['scene-hissan1', 'scene-hissan2'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
}

/* 答えの正しさを独立に検算（100をこえる数・1000をこえる数） */
{
  const PLACE = ['一の くらい', '十の くらい', '百の くらい', '千の くらい', '万の くらい'];
  const KD = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const readNum = n => {
    if (n === 0) return 'れい';
    const units = ['', '十', '百', '千'];
    const man = Math.floor(n / 10000), rest = n % 10000;
    let out = man ? (man === 1 ? '一' : KD[man]) + '万' : '';
    for (let p = 3; p >= 0; p--) {
      const d = Math.floor(rest / 10 ** p) % 10;
      if (d) out += (d === 1 && p > 0 ? '' : KD[d]) + units[p];
    }
    return out;
  };
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const rng = M.makeRng(606);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu06 : sansu15;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    let expect = null;
    if (c.kind === 'kazu-compose') {
      expect = String(c.n);
      /* counts（大きいくらいから）から組み立て直して一致するか */
      const rebuilt = c.counts.reduce((s, d, i) => s + d * 10 ** (c.counts.length - 1 - i), 0);
      if (rebuilt !== c.n) ng++;
      if (!q.visual || q.visual.type !== 'placevalue' || q.visual.n !== c.n) ng++;
    }
    else if (c.kind === 'kazu-read') expect = readNum(c.n);
    else if (c.kind === 'kazu-digit') expect = String(Math.floor(c.n / 10 ** c.place) % 10);
    else if (c.kind === 'kazu-place') {
      expect = PLACE[c.place];
      if (Math.floor(c.n / 10 ** c.place) % 10 !== c.digit || c.digit === 0) ng++;
    }
    else if (c.kind === 'kazu-bundle') expect = String(c.unit * c.count);
    else if (c.kind === 'kazu-howmany') {
      expect = (c.n / c.unit) + 'こ';
      if (c.n % c.unit !== 0) ng++;
    }
    else if (c.kind === 'kazu-compare') expect = c.a > c.b ? '＞' : c.a < c.b ? '＜' : '＝';
    else if (c.kind === 'kazu-largest') {
      expect = String(Math.max(...c.nums));
      if (new Set(c.nums).size !== c.nums.length) ng++;
    }
    else if (c.kind === 'kazu-line') {
      expect = String(c.min + c.step * c.index);
      if (!q.visual || q.visual.type !== 'numberline' || q.visual.min !== c.min ||
          q.visual.step !== c.step || q.visual.mark !== c.index) ng++;
    }
    else if (c.kind === 'kazu-shift') expect = String(c.n + c.diff);
    else if (c.kind === 'kazu-calc') expect = String(c.add ? c.a + c.b : c.a - c.b);
    else if (c.kind === 'kazu-word') expect = (c.add ? c.a + c.b : c.a - c.b) + c.unit;
    /* 単元の範囲：上6は1000まで、下15は1000以上10000まで */
    const mainN = c.n !== undefined ? c.n : null;
    if (mainN !== null && u.id === 'sansu-06' && (mainN < 100 || mainN > 1000)) ng++;
    if (mainN !== null && u.id === 'sansu-15' && (mainN < 1000 || mainN > 10000)) ng++;
    checked++;
    if (expect === null || ans !== expect) { ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c); }
  }
  t('100・1000をこえる数：答えが検算と合う（8000問）', ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('100・1000をこえる数：問題の種類がそろっている',
    ['kazu-compose', 'kazu-read', 'kazu-digit', 'kazu-place', 'kazu-bundle',
     'kazu-howmany', 'kazu-compare', 'kazu-largest', 'kazu-line', 'kazu-shift',
     'kazu-calc', 'kazu-word'].every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('上6・下15に指導要領IDが付いている',
    J(sansu06.youryou) === J(['算A⑴ア（イ）', '算A⑴ア（ウ）']) &&
    J(sansu15.youryou) === J(['算A⑴ア（イ）', '算A⑴ア（ウ）', '算A⑴ア（エ）']));
  t('上6・下15の場面絵がある',
    ['scene-kazu100', 'scene-kazu1000'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  /* 位の表記は漢数字（千のくらい・万のくらいを含む） */
  const appSrc2 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('位ラベルは千のくらい・万のくらいも漢数字',
    appSrc2.includes("'万のくらい', '千のくらい', '百のくらい', '十のくらい', '一のくらい'") &&
    appSrc2.includes("'千のくらい', '百のくらい', '十のくらい', '一のくらい'"));
}

/* 答えの正しさを独立に検算（かさ・100cmをこえる長さ） */
{
  const kasaStr = ml => {
    if (ml < 1000) return ml % 100 === 0 ? (ml / 100) + 'dL' : ml + 'mL';
    const L = Math.floor(ml / 1000), r = ml % 1000;
    return !r ? L + 'L' : L + 'L' + (r % 100 === 0 ? (r / 100) + 'dL' : r + 'mL');
  };
  const kasaFmt = (ml, fmt) => fmt === 'L' ? (ml / 1000) + 'L'
    : fmt === 'dL' ? (ml / 100) + 'dL' : fmt === 'mL' ? ml + 'mL' : kasaStr(ml);
  const mStr = cm => cm < 100 ? cm + 'cm'
    : Math.floor(cm / 100) + 'm' + (cm % 100 ? (cm % 100) + 'cm' : '');
  const mFmt = (cm, fmt) => fmt === 'm' ? (cm / 100) + 'm'
    : fmt === 'cm' ? cm + 'cm' : mStr(cm);
  /* 選択肢の文字列を量に戻して、答えと等しい量の選択肢が2つないか確かめる */
  const kasaMl = s => {
    let m;
    if ((m = s.match(/^(\d+)L(\d+)dL$/))) return +m[1] * 1000 + +m[2] * 100;
    if ((m = s.match(/^(\d+)L(\d+)mL$/))) return +m[1] * 1000 + +m[2];
    if ((m = s.match(/^(\d+)L$/))) return +m[1] * 1000;
    if ((m = s.match(/^(\d+)dL$/))) return +m[1] * 100;
    if ((m = s.match(/^(\d+)mL$/))) return +m[1];
    return null;
  };
  const mCm = s => {
    let m;
    if ((m = s.match(/^(\d+)m(\d+)cm$/))) return +m[1] * 100 + +m[2];
    if ((m = s.match(/^(\d+)m$/))) return +m[1] * 100;
    if ((m = s.match(/^(\d+)cm$/))) return +m[1];
    return null;
  };
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const rng = M.makeRng(714);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu07 : sansu14;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    let expect = null;
    if (c.kind === 'kasa-masu') {
      expect = c.unit === 'dL' ? (c.ml / 100) + 'dL' : c.ml + 'mL';
      const v = q.visual;
      if (!v || v.type !== 'kasa' || v.containers.length !== 1 ||
          v.containers[0].ml !== c.ml || v.containers[0].unit !== c.unit ||
          c.ml <= 0 || c.ml > v.containers[0].maxMl) ng++;
    }
    else if (c.kind === 'kasa-convert') expect = kasaFmt(c.ml, c.fmt);
    else if (c.kind === 'kasa-compare') {
      expect = c.items.slice().sort((x, y) => c.most ? y.ml - x.ml : x.ml - y.ml)[0].name;
      if (new Set(c.items.map(x => x.ml)).size !== c.items.length) ng++;
      const v = q.visual;
      if (!v || v.type !== 'kasa' || v.containers.length !== 3 ||
          v.containers.some((ct, i) => ct.ml !== c.items[i].ml || ct.label !== c.items[i].name)) ng++;
    }
    else if (c.kind === 'kasa-compare-text') {
      const labels = ['あ', 'い', 'う'];
      expect = labels[c.mls.indexOf(c.most ? Math.max(...c.mls) : Math.min(...c.mls))];
      if (new Set(c.mls).size !== c.mls.length) ng++;
    }
    else if (c.kind === 'kasa-calc' || c.kind === 'kasa-word')
      expect = kasaStr(c.add ? c.aMl + c.bMl : c.aMl - c.bMl);
    else if (c.kind === 'kasa-fill') expect = ((1000 - c.ml) / 100) + 'dL';
    else if (c.kind === 'kasa-estimate') expect = c.ans;
    else if (c.kind === 'm-tape') {
      expect = mStr(c.cm);
      if (!q.visual || q.visual.type !== 'tape' || q.visual.cm !== c.cm ||
          c.cm > q.visual.maxCm || c.cm < 100) ng++;
    }
    else if (c.kind === 'm-convert') expect = mFmt(c.cm, c.fmt);
    else if (c.kind === 'm-compare') {
      const labels = ['あ', 'い', 'う'];
      expect = labels[c.cms.indexOf(c.longest ? Math.max(...c.cms) : Math.min(...c.cms))];
      if (new Set(c.cms).size !== c.cms.length) ng++;
    }
    else if (c.kind === 'm-calc' || c.kind === 'm-word') {
      expect = mStr(c.add ? c.aCm + c.bCm : c.aCm - c.bCm);
      if (c.kind === 'm-calc') {
        const v = q.visual;
        if (!v || v.type !== 'obi' ||
            v.parts.reduce((s, p) => s + p.cm, 0) !== (c.add ? c.aCm + c.bCm : c.aCm)) ng++;
      }
    }
    else if (c.kind === 'm-fill') expect = (c.goalM * 100 - c.cm) + 'cm';
    else if (c.kind === 'm-estimate') expect = c.ans;
    /* 量を表す選択肢どうしで、同じ量が重なっていないか */
    const amounts = q.choices.map(s => u.id === 'sansu-07' ? kasaMl(s) : mCm(s))
      .filter(x => x !== null);
    if (amounts.length >= 2 && new Set(amounts).size !== amounts.length) ng++;
    checked++;
    if (expect === null || ans !== expect) { ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c); }
  }
  t('かさ・100cmをこえる長さ：答えが検算と合う（8000問）', ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('かさ・100cmをこえる長さ：問題の種類がそろっている',
    ['kasa-masu', 'kasa-convert', 'kasa-compare', 'kasa-compare-text', 'kasa-calc',
     'kasa-estimate', 'kasa-word', 'kasa-fill',
     'm-tape', 'm-convert', 'm-compare', 'm-calc', 'm-estimate', 'm-word', 'm-fill']
      .every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('上7・下14に指導要領IDが付いている',
    J(sansu07.youryou) === J(['算C⑴ア（ア）', '算C⑴ア（イ）', '算C⑴イ（ア）']) &&
    J(sansu14.youryou) === J(['算C⑴ア（ア）', '算C⑴ア（イ）', '算C⑴イ（ア）']));
  t('上7・下14の場面絵がある',
    ['scene-kasa', 'scene-nagasa-m'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('上7・下14はわかる3ステップ・たしかめ5問合格4問',
    [sansu07, sansu14].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
}

/* 答えの正しさを独立に検算（しきと計算・かけ算のきまり） */
{
  /* 式の文字列をそのまま計算して確かめる（生成側の計算を信用しない） */
  const evalExpr = s => {
    if (!/^[0-9＋－×（）]+$/.test(s)) return null;
    return Function('"use strict";return (' +
      s.replace(/＋/g, '+').replace(/－/g, '-').replace(/×/g, '*')
       .replace(/（/g, '(').replace(/）/g, ')') + ')')();
  };
  const countEq = (choices, target) =>
    choices.filter(ch => evalExpr(ch) === target).length;
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const rng = M.makeRng(913);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu09 : sansu13;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    let expect = null;
    if (c.kind === 'shiki-paren' || c.kind === 'shiki-clever') {
      expect = String(evalExpr(c.expr));
      if (c.value !== evalExpr(c.expr)) ng++;
      if (c.kind === 'shiki-paren' && !c.expr.includes('（')) ng++;
    }
    else if (c.kind === 'shiki-expr-choice') {
      const target = [ (c.a + c.b) - c.c, c.a - c.b + c.c,
                       c.a - (c.b + c.c), c.a + c.b + c.c ][c.sub];
      expect = c.expr;
      if (evalExpr(c.expr) !== target || countEq(q.choices, target) !== 1) ng++;
    }
    else if (c.kind === 'shiki-law-fill') {
      expect = String(c.form === 'exchange' ? c.a : c.b);
      const holds = c.form === 'exchange'
        ? c.a + c.b === c.b + +ans
        : (c.a + c.b) + c.c === c.a + (+ans + c.c);
      if (!holds) ng++;
    }
    else if (c.kind === 'shiki-law-equal') {
      expect = c.expr;
      if (countEq(q.choices, c.a + c.b + c.c) !== 1) ng++;
    }
    else if (c.kind === 'shiki-make100') {
      const pair = s => { const m = s.match(/（(\d+)＋(\d+)）/); return m ? +m[1] + +m[2] : null; };
      expect = ans;
      const nums = (ans.match(/\d+/g) || []).map(Number).sort((x, y) => x - y);
      if (pair(ans) !== 100) ng++;
      if (J(nums) !== J([c.a, c.b, c.c].sort((x, y) => x - y))) ng++;
      if (q.choices.some((ch, i) => i !== q.answer && pair(ch) === 100)) ng++;
      if (evalExpr(ans) !== c.a + c.b + c.c) ng++;
    }
    else if (c.kind === 'shiki-relation') {
      if (c.a + c.b !== c.s) ng++;
      expect = String({ 's-a': c.s - c.a, 's-b': c.s - c.b, 'plus-b': c.s - c.b,
                        'a-plus': c.s - c.a, 'minus-a': c.a + c.b }[c.form]);
    }
    else if (c.kind === 'shiki-check-eq') {
      const isCheck = s => s === c.s + '－' + c.a + '＝' + c.b ||
                           s === c.s + '－' + c.b + '＝' + c.a;
      expect = ans;
      if (!isCheck(ans)) ng++;
      if (q.choices.some((ch, i) => i !== q.answer && isCheck(ch))) ng++;
      q.choices.forEach(ch => {
        const parts = ch.split('＝');
        if (evalExpr(parts[0]) !== +parts[1]) ng++;
      });
    }
    else if (c.kind === 'shiki-word') {
      if (c.sub === 0) expect = (c.a + c.b - c.c) + 'まい';
      else if (c.sub === 1) { expect = c.a + 'こ'; if (c.s !== c.a + c.b) ng++; }
      else if (c.sub === 2) { expect = c.a + 'まい'; if (c.a !== c.b + c.c) ng++; }
      else { expect = c.b + '人'; if (c.s !== c.a + c.b) ng++; }
    }
    else if (c.kind === 'kake-table') {
      const v = q.visual;
      if (!v || v.type !== 'kukutable' || v.markA !== c.a || v.markB !== c.b) ng++;
      if (c.form === 'cell') { expect = String(c.a * c.b); if (!v.hideMark) ng++; }
      else if (c.form === 'expr') expect = c.a + '×' + c.b;
      else { expect = String(c.b); if (v.row !== c.a) ng++; }
    }
    else if (c.kind === 'kake-increase') {
      expect = c.form === 'diff' ? String(c.a)
        : c.form === 'rule' ? c.a + 'ふえる'
        : c.form === 'next' ? String(c.a * (c.b + 1))
        : String(c.a * (c.b - 1));
      if (c.form === 'next' && c.a * (c.b + 1) - c.a * c.b !== c.a) ng++;
    }
    else if (c.kind === 'kake-exchange') {
      if (c.a === c.b) ng++;
      if (c.form === 'fill') {
        expect = String(c.a);
        const v = q.visual;
        if (!v || v.type !== 'kukutable' || v.mark2A !== c.b || v.mark2B !== c.a) ng++;
      } else if (c.form === 'equal') {
        expect = c.b + '×' + c.a;
        if (countEq(q.choices, c.a * c.b) !== 1) ng++;
      } else expect = 'どちらも 同じ 数に なる';
    }
    else if (c.kind === 'kake-split') {
      if (c.form === 'fill-b') {
        expect = String(c.b - c.split);
        if (c.a * c.b !== c.a * c.split + c.a * +ans) ng++;
      } else {
        expect = ans;
        if (evalExpr(ans) !== c.a * c.b || countEq(q.choices, c.a * c.b) !== 1) ng++;
      }
      const v = q.visual;
      if (!v || v.type !== 'array' || v.rows * v.cols !== c.a * c.b) ng++;
    }
    else if (c.kind === 'kake-twodigit') {
      const ones = c.n % 10, tens = c.n - ones;
      if (c.form === 'calc') expect = String(c.n * c.m);
      else if (c.form === 'fill') {
        expect = String(ones);
        if (c.n * c.m !== tens * c.m + +ans * c.m) ng++;
      } else {
        expect = ans;
        if (evalExpr(ans) !== c.n * c.m || countEq(q.choices, c.n * c.m) !== 1) ng++;
      }
      const v = q.visual;
      if (!v || v.type !== 'array' || v.rows !== c.m || v.cols !== c.n ||
          v.splitCol !== tens) ng++;
    }
    else if (c.kind === 'kake-word') {
      expect = (c.sub === 0 ? c.a * c.b + 'こ'
        : c.sub === 1 ? c.a * (c.b + 1) + 'こ'
        : c.sub === 2 ? c.a * c.b + 'まい'
        : (c.a * c.b - c.c) + 'こ');
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('しきと計算・かけ算のきまり：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('しきと計算・かけ算のきまり：問題の種類がそろっている',
    ['shiki-paren', 'shiki-expr-choice', 'shiki-law-fill', 'shiki-law-equal',
     'shiki-make100', 'shiki-relation', 'shiki-check-eq', 'shiki-clever',
     'shiki-word', 'kake-table', 'kake-increase', 'kake-exchange', 'kake-split',
     'kake-twodigit', 'kake-word'].every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('上9・下13に指導要領IDが付いている',
    J(sansu09.youryou) === J(['算A⑵ア（ウ）', '算A⑵ア（エ）']) &&
    J(sansu13.youryou) === J(['算A⑶ア（ウ）', '算A⑶ア（オ）', '算A⑶イ（ア）']));
  t('上9・下13の場面絵がある',
    ['scene-shiki', 'scene-kakezan-kimari'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('上9・下13はわかる3ステップ・たしかめ5問合格4問',
    [sansu09, sansu13].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
}

/* 答えの正しさを独立に検算（かけ算(1)(2)） */
{
  const evalExpr = s => {
    if (!/^[0-9＋－×（）]+$/.test(s)) return null;
    return Function('"use strict";return (' +
      s.replace(/＋/g, '+').replace(/－/g, '-').replace(/×/g, '*')
       .replace(/（/g, '(').replace(/）/g, ')') + ')')();
  };
  /* 九九の読み方（仮名）。生成側とは別に書き、突き合わせる */
  const YOMI = {
    1: ['いんいちがいち','いんにがに','いんさんがさん','いんしがし','いんごがご','いんろくがろく','いんしちがしち','いんはちがはち','いんくがく'],
    2: ['にいちがに','ににんがし','にさんがろく','にしがはち','にごじゅう','にろくじゅうに','にしちじゅうし','にはちじゅうろく','にくじゅうはち'],
    3: ['さんいちがさん','さんにがろく','さざんがく','さんしじゅうに','さんごじゅうご','さぶろくじゅうはち','さんしちにじゅういち','さんぱにじゅうし','さんくにじゅうしち'],
    4: ['しいちがし','しにがはち','しさんじゅうに','ししじゅうろく','しごにじゅう','しろくにじゅうし','ししちにじゅうはち','しはさんじゅうに','しくさんじゅうろく'],
    5: ['ごいちがご','ごにじゅう','ごさんじゅうご','ごしにじゅう','ごごにじゅうご','ごろくさんじゅう','ごしちさんじゅうご','ごはしじゅう','ごくしじゅうご'],
    6: ['ろくいちがろく','ろくにじゅうに','ろくさんじゅうはち','ろくしにじゅうし','ろくごさんじゅう','ろくろくさんじゅうろく','ろくしちしじゅうに','ろくはしじゅうはち','ろっくごじゅうし'],
    7: ['しちいちがしち','しちにじゅうし','しちさんにじゅういち','しちしにじゅうはち','しちごさんじゅうご','しちろくしじゅうに','しちしちしじゅうく','しちはごじゅうろく','しちくろくじゅうさん'],
    8: ['はちいちがはち','はちにじゅうろく','はちさんにじゅうし','はちしさんじゅうに','はちごしじゅう','はちろくしじゅうはち','はちしちごじゅうろく','はっぱろくじゅうし','はっくしちじゅうに'],
    9: ['くいちがく','くにじゅうはち','くさんにじゅうしち','くしさんじゅうろく','くごしじゅうご','くろくごじゅうし','くしちろくじゅうさん','くはしちじゅうに','くくはちじゅういち']
  };
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const dans10 = new Set(), dans11 = new Set(), forms11one = new Set();
  const rng = M.makeRng(1011);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu10 : sansu11;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    (u.id === 'sansu-10' ? dans10 : dans11).add(c.a);
    if (c.kind === 'kake11-one') forms11one.add(c.form);
    let expect = null;
    const exprOrder = s => { const m = s.match(/^(\d+)×(\d+)$/); return m && +m[1] === c.a && +m[2] === c.b; };
    if (c.kind === 'kake10-imi') {
      if (c.form === 'array-expr' || c.form === 'group-expr') {
        expect = c.a + '×' + c.b;
        if (!exprOrder(ans)) ng++;
        const v = q.visual;
        if (c.form === 'array-expr' && (!v || v.type !== 'array' || v.rows !== c.b || v.cols !== c.a)) ng++;
        if (c.form === 'group-expr' && (!v || v.type !== 'dotgroups' ||
            v.groups.length !== c.b || v.groups.some(g => g.n !== c.a))) ng++;
      }
      else if (c.form === 'meaning') expect = c.a + 'こずつ ' + c.b + 'つ分';
      else if (c.form === 'one') expect = c.a + 'こ';
      else if (c.form === 'howmany') expect = c.b + 'つ分';
      if (![2, 3, 4, 5].includes(c.a) || c.b < 2 || c.b > 9) ng++;
    }
    else if (c.kind === 'kake10-calc' || c.kind === 'kake11-calc') {
      expect = String(c.form === 'fill-b' ? c.b : c.form === 'fill-a' ? c.a : c.a * c.b);
      if (c.form === 'sequence' && evalExpr(c.a + '×' + c.b) !== +ans) ng++;
    }
    else if (c.kind === 'kake10-yomi' || c.kind === 'kake11-yomi') {
      const yomi = YOMI[c.a][c.b - 1];
      if (c.form === 'yomi') {
        expect = yomi;
        if (!q.choices.every(ch => /^[ぁ-ん]+$/.test(ch))) ng++;
      }
      else if (c.form === 'yomi-expr') {
        expect = c.a + '×' + c.b;
        if (!q.text.includes('「' + yomi + '」')) ng++;
      }
      else expect = String(c.a * c.b);
    }
    else if (c.kind === 'kake10-ruika') {
      if (c.form === 'to-add') {
        expect = ans;
        const parts = ans.split('＋').map(Number);
        if (parts.length !== c.b || parts.some(p => p !== c.a) || evalExpr(ans) !== c.a * c.b) ng++;
        if (q.choices.some((ch, i) => i !== q.answer && evalExpr(ch) === c.a * c.b)) ng++;
      }
      else if (c.form === 'from-add') expect = String(c.b);
      else if (c.form === 'times') expect = c.b + '回';
      else if (c.form === 'plus-one') {
        expect = String(c.a);
        if (c.a * c.b !== c.a * (c.b - 1) + +ans || c.b < 3) ng++;
      }
    }
    else if (c.kind === 'kake10-word' || c.kind === 'kake11-word') {
      expect = c.form === 'expr' ? c.a + '×' + c.b : (c.a * c.b) + c.unit;
      if (c.form === 'expr' && !exprOrder(ans)) ng++;
      if (q.visual && q.visual.type === 'array' &&
          (q.visual.rows !== c.b || q.visual.cols !== c.a)) ng++;
    }
    else if (c.kind === 'kake10-apply' || c.kind === 'kake11-apply') {
      if (c.form === 'compare') {
        expect = c.a + '×' + Math.max(c.b, c.c);
        if (c.b === c.c) ng++;
      }
      else if (c.form === 'dan-ans') {
        expect = String(c.a * c.b);
        if (+ans % c.a !== 0 ||
            q.choices.some((ch, i) => i !== q.answer && +ch % c.a === 0)) ng++;
      }
      else if (c.form === 'next-fill') {
        expect = String(c.b + 1);
        if (c.a * c.b + c.a !== c.a * +ans) ng++;
      }
      else if (c.form === 'fix') {
        expect = String(c.a * c.b);
        if (c.shown === c.a * c.b) ng++;
      }
      else if (c.form === 'word2') expect = (c.a * c.b + c.c) + c.unit;
    }
    else if (c.kind === 'kake11-table') {
      const v = q.visual;
      if (!v || v.type !== 'kukutable') ng++;
      if (c.form === 'cell') {
        expect = String(c.a * c.b);
        if (v.markA !== c.a || v.markB !== c.b || !v.hideMark) ng++;
      }
      else if (c.form === 'expr') expect = c.a + '×' + c.b;
      else if (c.form === 'find-b') {
        expect = String(c.b);
        if (v.row !== c.a) ng++;
      }
      else if (c.form === 'find-expr') {
        expect = c.a + '×' + c.b;
        if (q.choices.filter(ch => evalExpr(ch) === c.a * c.b).length !== 1) ng++;
      }
    }
    else if (c.kind === 'kake11-one') {
      if (c.form === 'times-one') { expect = String(c.a); if (c.b !== 1) ng++; }
      else if (c.form === 'one-times') { expect = String(c.b); if (c.a !== 1) ng++; }
      else if (c.form === 'scene-one-group' || c.form === 'scene-one-each') {
        expect = c.a + '×' + c.b;
        if (c.a * c.b !== Math.max(c.a, c.b)) ng++;
      }
      else if (c.form === 'rule') expect = '答えは その 数に なります';
      else if (c.form === 'fill-one') expect = '1';
      else if (c.form === 'fill-one-dan') expect = String(c.b);
      else if (c.form === 'fill-a-one') expect = String(c.a);
    }
    /* 段の範囲：下10は2・5・3・4の段、下11は6・7・8・9・1の段 */
    if (u.id === 'sansu-10' && ![2, 3, 4, 5].includes(c.a)) ng++;
    /* かける数が1（kake11-one）は、どの段の数でもよい */
    if (u.id === 'sansu-11' && c.kind !== 'kake11-one' && ![1, 6, 7, 8, 9].includes(c.a)) ng++;
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('かけ算(1)(2)：答えが検算と合う（8000問）', ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('かけ算(1)(2)：問題の種類がそろっている',
    ['kake10-imi', 'kake10-calc', 'kake10-yomi', 'kake10-ruika', 'kake10-word',
     'kake10-apply', 'kake11-calc', 'kake11-yomi', 'kake11-table', 'kake11-word',
     'kake11-one', 'kake11-apply'].every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('かけ算(1)は2・5・3・4の段、かけ算(2)は6・7・8・9・1の段が全部出る',
    [2, 3, 4, 5].every(d => dans10.has(d)) && [1, 6, 7, 8, 9].every(d => dans11.has(d)),
    [...dans10] + ' / ' + [...dans11]);
  t('かけ算(2)：1の段・かける数が1の形がそろっている',
    ['times-one', 'one-times', 'scene-one-group', 'scene-one-each', 'rule',
     'fill-one', 'fill-one-dan', 'fill-a-one'].every(f => forms11one.has(f)),
    [...forms11one]);
  t('下10・下11に指導要領IDが付いている',
    J(sansu10.youryou) === J(['算A⑶ア（ア）', '算A⑶ア（イ）', '算A⑶ア（エ）', '算A⑶イ（イ）']) &&
    J(sansu11.youryou) === J(['算A⑶ア（エ）']));
  t('下10・下11の場面絵がある',
    ['scene-kakezan1', 'scene-kakezan2'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('下10・下11はわかる3ステップ・たしかめ5問合格4問',
    [sansu10, sansu11].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
}


/* 答えの正しさを独立に検算（三角形と四角形・はこの形） */
{
  /* 図形の性質は、生成側の名前付けを使わず頂点座標から計算し直す */
  const sidesOf = pts => pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const rightsOf = pts => pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    return Math.abs((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) < 1e-6;
  });
  const nameOf = pts => {
    const n = pts.length, r = rightsOf(pts).filter(Boolean).length, s = sidesOf(pts);
    if (n === 3) return r === 1 ? '直角三角形' : '三角形';
    if (n === 4) {
      if (r === 4 && s.every(x => Math.abs(x - s[0]) < 1e-6)) return '正方形';
      if (r === 4) return '長方形';
      return '四角形';
    }
    return n === 5 ? '五角形' : n === 6 ? '六角形' : '形';
  };
  const isShape = (item, target) => {
    if (!item.pts || item.open || item.curve || item.circle) return false;
    if (target === '三角形') return item.pts.length === 3;
    if (target === '四角形') return item.pts.length === 4;
    return nameOf(item.pts) === target;
  };
  /* はこのめんの大きさ（生成側とは別に書く） */
  const faceDims = (w, h, d, face) =>
    face === 'front' || face === 'back' ? [w, h] :
    face === 'top' || face === 'bottom' ? [w, d] : [d, h];
  const FACES6 = ['front', 'back', 'top', 'bottom', 'left', 'right'];
  const OPP = { front: 'back', back: 'front', top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  const faceCounts = (w, h, d) => {
    const sq = FACES6.filter(f => { const s = faceDims(w, h, d, f); return s[0] === s[1]; }).length;
    return { square: sq, rect: 6 - sq };
  };
  /* てんかい図を折る：めんの向き（法線）が6つともちがえば、はこになる */
  const foldable = cells => {
    const set = new Set(cells.map(c => c[0] + ',' + c[1]));
    if (set.size !== 6) return false;
    const start = cells[0];
    const seen = new Map([[start.join(','), { n: [0, 0, 1], u: [0, 1, 0] }]]);
    const stack = [start];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const neg = a => a.map(x => -x);
    while (stack.length) {
      const c = stack.pop(), { n, u } = seen.get(c.join(','));
      const r = cross(u, n);
      for (const [dx, dy, nn, uu] of [[1, 0, r, u], [-1, 0, neg(r), u], [0, 1, u, neg(n)], [0, -1, neg(u), n]]) {
        const nb = [c[0] + dx, c[1] + dy], key = nb.join(',');
        if (set.has(key) && !seen.has(key)) { seen.set(key, { n: nn, u: uu }); stack.push(nb); }
      }
    }
    return seen.size === 6 && new Set([...seen.values()].map(v => v.n.join(','))).size === 6;
  };
  const TRUE12 = new Set([
    '正方形は、へんの 長さが ぜんぶ 同じです。', '長方形は、むかいあう へんの 長さが 同じです。',
    '直角三角形には、直角が 1つ あります。', '三角形の へんは 3つ、ちょうてんも 3つです。',
    '四角形の へんは 4つ、ちょうてんも 4つです。', '正方形の かどは、ぜんぶ 直角です。',
    '長方形の かどは、ぜんぶ 直角です。']);
  const TRUE16 = new Set([
    'はこの めんは 6つです。', 'はこの へんは 12本です。', 'はこの ちょうてんは 8つです。',
    'むかいあう めんは、同じ 形・同じ 大きさです。', 'てんかい図の めんは 6つです。',
    'ちょうてんには、へんが 3本 あつまります。']);
  const DEF12 = {
    '4つの かどが ぜんぶ 直角で、へんの 長さが ぜんぶ 同じ 四角形': '正方形',
    '4つの かどが ぜんぶ 直角で、むかいあう へんの 長さが 同じ 四角形': '長方形',
    '直角が 1つ ある 三角形': '直角三角形',
    '3つの 直線で かこまれた 形': '三角形',
    '4つの 直線で かこまれた 形': '四角形'
  };
  let ng = 0, checked = 0; const kindsSeen = new Set();
  const rng = M.makeRng(1216);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu12 : sansu16;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const ans = q.choices[q.answer], c = q.check || {};
    kindsSeen.add(c.kind);
    let expect = null;
    const v = q.visual || {};
    /* 図の寸法と問題の寸法が合っているか */
    if (v.type === 'box' && c.w !== undefined &&
        (v.w !== c.w || v.h !== c.h || v.d !== c.d)) ng++;
    if (v.type === 'net' && c.w !== undefined) {
      for (const cell of v.cells) {
        const fd = faceDims(c.w, c.h, c.d, cell.face);
        if (cell.w !== fd[0] || cell.h !== fd[1]) ng++;
      }
      /* めんどうしが重ならず、つながっているか */
      const rects = v.cells;
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) ng++;
      }
    }
    if (c.kind === 'shape12-classify') {
      expect = c.answerLabel;
      const hits = c.items.map((it, i) => isShape(it, c.target) ? 'アイウエ'[i] : null).filter(Boolean);
      if (hits.length !== 1 || hits[0] !== ans) ng++;
      if (J(v.items.map(it => ({ pts: it.pts || null, circle: !!it.circle, open: !!it.open, curve: !!it.curve }))) !== J(c.items)) ng++;
    }
    else if (c.kind === 'shape12-name') {
      if (c.form === 'name') {
        expect = nameOf(c.pts);
        if (J(v.pts) !== J(c.pts)) ng++;
      } else if (c.form === 'def') expect = DEF12[c.def];
      else { expect = c.statement; if (!TRUE12.has(ans)) ng++; }
    }
    else if (c.kind === 'shape12-count') {
      const n = c.pts.length;
      expect = c.form === 'pair' ? `へん ${n}つ、ちょうてん ${n}つ` : n + 'つ';
      if (J(v.pts) !== J(c.pts)) ng++;
    }
    else if (c.kind === 'shape12-right') {
      if (c.form === 'count') {
        expect = rightsOf(c.pts).filter(Boolean).length + 'つ';
        if (J(v.pts) !== J(c.pts)) ng++;
        if (c.marks && v.rightMarks !== 'auto') ng++;
      } else if (c.form === 'vertex') {
        expect = c.answerLabel;
        const idx = 'アイウエ'.indexOf(ans);
        if (!rightsOf(c.pts)[idx] || rightsOf(c.pts).filter(Boolean).length !== 1) ng++;
      } else {
        expect = c.answerLabel;
        const hits = c.items.map((it, i) => {
          const rc = rightsOf(it.pts).filter(Boolean).length;
          return (c.form === 'has' ? rc >= 1 : c.form === 'four' ? rc === 4 : rc === 0)
            ? 'アイウエ'[i] : null;
        }).filter(Boolean);
        if (hits.length !== 1 || hits[0] !== ans) ng++;
      }
    }
    else if (c.kind === 'shape12-side') {
      if (c.form === 'square-side') {
        expect = c.s + 'cm';
        const s = sidesOf(v.pts);
        if (!s.every(x => Math.abs(x - s[0]) < 1e-6) || rightsOf(v.pts).filter(Boolean).length !== 4) ng++;
      } else if (c.form === 'rect-side') {
        expect = (c.askTop ? c.w : c.h) + 'cm';
        const s = sidesOf(v.pts);
        if (Math.abs(s[0] - c.w) > 1e-6 || Math.abs(s[1] - c.h) > 1e-6) ng++;
      } else if (c.form === 'around-square') expect = (c.s * 4) + 'cm';
      else if (c.form === 'around-rect') {
        expect = ((c.w + c.h) * 2) + 'cm';
        const s = sidesOf(v.pts);
        if (Math.abs(s[0] - c.w) > 1e-6 || Math.abs(s[1] - c.h) > 1e-6) ng++;
      } else if (c.form === 'around-tri') {
        expect = (c.sides[0] + c.sides[1] + c.sides[2]) + 'cm';
        const s = sidesOf(v.pts);
        if (s.some((x, i) => Math.abs(x - c.sides[i]) > 1e-6)) ng++;
      } else if (c.form === 'opposite-side') {
        expect = 'アイウエ'[(c.base + 2) % 4];
        if (nameOf(v.pts) !== (c.square ? '正方形' : '長方形')) ng++;
      }
    }
    else if (c.kind === 'shape12-tile') {
      const per = c.pattern === 'rtri' ? 2 : 1;
      if (c.form === 'count') expect = (c.cols * c.rows * per) + 'まい';
      else if (c.form === 'missing') expect = (c.missing.length * per) + 'まい';
      else expect = c.pattern === 'square' ? '正方形' : c.pattern === 'rect' ? '長方形' : '直角三角形';
      if (v.pattern !== c.pattern || v.cols !== c.cols || v.rows !== c.rows) ng++;
    }
    else if (c.kind === 'shape12-split') {
      expect = { 'square-diag': '直角三角形', 'rect-diag': '直角三角形', 'quad-diag': '三角形',
                 'two-squares': '長方形', 'two-rtri-iso': '正方形', 'two-rtri': '長方形' }[c.form];
      if (c.form === 'quad-diag') {
        const p = c.pts;
        if (nameOf([p[0], p[1], p[2]]) !== '三角形' || nameOf([p[0], p[2], p[3]]) !== '三角形') ng++;
      }
      if (c.form === 'square-diag' && nameOf(v.pts) !== '正方形') ng++;
      if (c.form === 'rect-diag' && nameOf(v.pts) !== '長方形') ng++;
    }
    else if (c.kind === 'shape12-word') {
      if (c.form === 'origami-diag') expect = '直角三角形';
      else if (c.form === 'origami-half') expect = '長方形';
      else if (c.form === 'thing') {
        expect = { '三角じょうぎ': '直角三角形', 'おりがみ': '正方形', 'ノート': '長方形',
                   'きょうしつの まど': '長方形', 'ハンカチ': '正方形' }[c.thing];
      }
      else if (c.form === 'irogami') expect = (c.cols * c.rows) + 'まい';
      else if (c.form === 'tape') expect = (c.s * 4) + 'cm';
      else if (c.form === 'dots') expect = c.n === 3 ? '三角形' : '四角形';
    }
    else if (c.kind === 'box16-count') {
      expect = { faces: '6つ', edges: '12本', vertices: '8こ', visible: '3つ',
                 all: 'めん 6・へん 12・ちょうてん 8' }[c.form];
    }
    else if (c.kind === 'box16-face') {
      const counts = faceCounts(c.w, c.h, c.d);
      if (c.form === 'marked') {
        const fd = faceDims(c.w, c.h, c.d, c.face);
        expect = fd[0] === fd[1] ? '正方形' : '長方形';
        const markFace = c.face === 'right' ? 'side' : c.face;
        if (v.markFace !== markFace || !v.dims) ng++;
      } else expect = (c.form === 'square-count' ? counts.square : counts.rect) + 'つ';
    }
    else if (c.kind === 'box16-opposite') {
      if (c.form === 'box') {
        expect = { front: 'うしろの めん', back: '前の めん', top: '下の めん',
                   bottom: '上の めん', right: '左の めん', left: '右の めん' }[c.face];
      } else {
        const opp = OPP[c.face];
        expect = c.colors.find(x => x.face === opp).color + 'の めん';
        if (v.cells.length !== 6) ng++;
      }
    }
    else if (c.kind === 'box16-net') {
      if (c.form === 'foldable') {
        expect = c.answerLabel;
        const hits = c.nets.map((cells, i) => foldable(cells) ? 'アイウエ'[i] : null).filter(Boolean);
        if (hits.length !== 1 || hits[0] !== ans) ng++;
        if (v.items.length !== 4 || v.items.some(it => it.cells.length !== 6)) ng++;
      } else if (c.form === 'face-count') {
        expect = '6つ';
        if (v.cells.length !== 6) ng++;
      } else if (c.form === 'missing-face') {
        const fd = faceDims(c.w, c.h, c.d, c.face).slice().sort((a, b) => a - b);
        expect = `たて ${fd[0]}cm、よこ ${fd[1]}cmの ${fd[0] === fd[1] ? '正方形' : '長方形'}`;
        if (v.cells.length !== 5 || v.cells.some(cell => cell.face === c.face)) ng++;
        const oppCell = v.cells.find(cell => cell.face === OPP[c.face]);
        if (!oppCell || oppCell.label !== oppCell.w + '×' + oppCell.h) ng++;
      }
    }
    else if (c.kind === 'box16-build') {
      if (c.form === 'papers') {
        const counts = faceCounts(c.w, c.h, c.d);
        expect = counts.square === 6 ? '正方形 6まい' : counts.rect === 6 ? '長方形 6まい'
          : `正方形 ${counts.square}まい、長方形 ${counts.rect}まい`;
      } else if (c.form === 'pairs') expect = '2まいずつ';
      else if (c.form === 'neighbors') expect = '4つ';
    }
    else if (c.kind === 'box16-part') {
      if (c.form === 'name') {
        expect = { face: 'めん', edge: 'へん', vertex: 'ちょうてん' }[c.part];
        if (c.part === 'face' && !v.markFace) ng++;
        if (c.part === 'edge' && v.markEdge === undefined) ng++;
        if (c.part === 'vertex' && v.markVertex === undefined) ng++;
      } else expect = '3本';
    }
    else if (c.kind === 'box16-true') {
      expect = c.statement;
      if (!TRUE16.has(ans)) ng++;
    }
    else if (c.kind === 'box16-word') {
      if (c.form === 'dice') { expect = '正方形'; if (!(v.w === v.h && v.h === v.d)) ng++; }
      else if (c.form === 'wrap' || c.form === 'open-net') expect = '6つ';
      else if (c.form === 'tissue') expect = '長方形';
      else if (c.form === 'vertex-sum') expect = (c.w + c.h + c.d) + 'cm';
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('三角形と四角形・はこの形：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('三角形と四角形・はこの形：問題の種類がそろっている',
    ['shape12-classify', 'shape12-name', 'shape12-count', 'shape12-right', 'shape12-side',
     'shape12-tile', 'shape12-split', 'shape12-word',
     'box16-count', 'box16-face', 'box16-opposite', 'box16-net', 'box16-build',
     'box16-part', 'box16-true', 'box16-word'].every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('下12・下16に指導要領IDが付いている',
    J(sansu12.youryou) === J(['算B⑴ア（ア）', '算B⑴ア（イ）', '算B⑴イ（ア）']) &&
    J(sansu16.youryou) === J(['算B⑴ア（ウ）', '算B⑴イ（ア）']));
  t('下12・下16の場面絵がある',
    ['scene-sankaku', 'scene-hako'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('下12・下16はわかる3ステップ・たしかめ5問合格4問',
    [sansu12, sansu16].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
}


/* 上1「ひょうとグラフ」・下17「分数」の答えを独立に検算 */
{
  const rng = M.makeRng(20261219);
  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const maxIx = items => items.indexOf(items.reduce((a, b) => (b.count > a.count ? b : a)));
  const minIx = items => items.indexOf(items.reduce((a, b) => (b.count < a.count ? b : a)));
  const totalOf = items => items.reduce((s, it) => s + it.count, 0);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? sansu01 : sansu17;
    const q = u.mondai.make(rng, k % 4, 'renshu');
    const c = q.check, v = q.visual, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    let expect = null;
    if (u === sansu01) {
      const items = c.items;
      /* 図の数と問題の数が一致し、数は全部ちがう */
      if (!v || J(v.items.map(it => [it.label, it.count])) !==
          J(items.map(it => [it.label, it.count]))) ng++;
      if (new Set(items.map(it => it.count)).size !== items.length) ng++;
      if (c.order) {
        const per = items.map((_, ix) => c.order.filter(o => o === ix).length);
        if (J(per) !== J(items.map(it => it.count))) ng++;
      }
      if (c.kind === 'hyou01-classify' || c.kind === 'hyou01-table' || c.kind === 'hyou01-graph') {
        if (c.form === 'count') expect = String(items[c.askIdx].count);
        else if (c.form === 'total') expect = String(totalOf(items));
        else if (c.form === 'most') expect = items[maxIx(items)].label;
        else if (c.form === 'least') expect = items[minIx(items)].label;
      } else if (c.kind === 'hyou01-fill') {
        expect = String(items[c.hideIdx].count);
        if (v.hideIdx !== c.hideIdx) ng++;
      } else if (c.kind === 'hyou01-compare') {
        if (c.form === 'sum') expect = String(items[c.askIdx].count + items[c.idx2].count);
        else expect = String(items[c.askIdx].count - items[c.idx2].count);
        if (c.form !== 'sum' && items[c.askIdx].count <= items[c.idx2].count) ng++;
      } else if (c.kind === 'hyou01-represent') {
        /* 選択肢の数・○の個数を読み取り、正しい表し方が1つだけか */
        const hits = q.choices.filter(choice => {
          const segs = choice.split('／');
          return segs.length === items.length && segs.every((seg, ix) => {
            const m = seg.match(/^(.*) (○+|\d+こ)$/);
            if (!m || m[1] !== items[ix].label.split(' ').pop()) return false;
            const n = m[2].startsWith('○') ? [...m[2]].length : parseInt(m[2], 10);
            return n === items[ix].count;
          });
        });
        if (hits.length !== 1 || hits[0] !== ans) ng++;
        expect = ans;
      } else if (c.kind === 'hyou01-word') {
        if (c.form === 'total') expect = String(totalOf(items));
        else if (c.form === 'rest') expect = String(items[c.hideIdx].count);
        else expect = String(items[c.askIdx].count - items[c.idx2].count);
      } else if (c.kind === 'hyou01-true') {
        /* 選択肢の文を全部評価し、正しい文が1つだけか */
        const truth = choice => {
          let m = choice.match(/^(.*)が いちばん 多い$/);
          if (m) return items[maxIx(items)].label === m[1];
          m = choice.match(/^(.*)は (.*)より (\d+).* 多い$/);
          if (m) {
            const a = items.find(it => it.label === m[1]);
            const b = items.find(it => it.label === m[2]);
            return a && b && a.count - b.count === +m[3];
          }
          return false;
        };
        const hits = q.choices.filter(truth);
        if (hits.length !== 1 || hits[0] !== ans) ng++;
        expect = ans;
      }
    } else {
      /* 分けた図：部分の合計は1、等分なら分母どおり、分母は2・3・4・8 */
      (v.items || []).forEach(it => {
        if (![2, 3, 4, 8].includes(it.denom)) ng++;
        if (!(it.numer >= 1 && it.numer <= it.denom)) ng++;
        if (it.parts) {
          if (it.parts.length !== it.denom) ng++;
          if (Math.abs(it.parts.reduce((s, p) => s + p, 0) - 1) > 1e-9) ng++;
        }
      });
      const value = it => it.numer / it.denom;
      const isEqual = it => !it.parts ||
        it.parts.every(p => Math.abs(p - 1 / it.denom) < 1e-9);
      if (c.kind === 'bunsu17-read' || c.kind === 'bunsu17-word' && c.form !== 'ribbon' ||
          c.kind === 'bunsu17-notation' && (c.form === 'write')) {
        expect = c.numer + '/' + c.denom;
        if (v.items[0].denom !== c.denom || v.items[0].numer !== c.numer) ng++;
      } else if (c.kind === 'bunsu17-choose') {
        const hits = v.items.filter(it => isEqual(it) && Math.abs(value(it) - c.numer / c.denom) < 1e-9);
        if (hits.length !== 1 || hits[0].label !== ans) ng++;
        expect = ans;
      } else if (c.kind === 'bunsu17-equal' && c.form === 'choose') {
        const hits = v.items.filter(isEqual);
        if (hits.length !== 1 || hits[0].label !== ans) ng++;
        if (v.items.some(it => it.denom !== c.denom)) ng++;
        expect = ans;
      } else if (c.kind === 'bunsu17-equal' || c.kind === 'bunsu17-notation' ||
                 c.kind === 'bunsu17-combine' && c.form === 'true') {
        if (c.form === 'read') {
          const kan = { 2: 'に', 3: 'さん', 4: 'よん' };
          expect = kan[c.denom] + 'ぶんのいち';
        } else expect = c.statement;
        if (c.kind === 'bunsu17-equal' && isEqual(v.items[0]) !== !!c.equal) ng++;
      } else if (c.kind === 'bunsu17-same') {
        if (c.form === 'half') {
          const hits = v.items.filter(it => Math.abs(value(it) - 0.5) < 1e-9);
          if (hits.length !== 1 || hits[0].label !== ans) ng++;
        } else {
          const vals = v.items.map(value);
          const target = c.form === 'biggest' ? Math.max(...vals) : Math.min(...vals);
          const hits = v.items.filter(it => value(it) === target);
          if (hits.length !== 1 || hits[0].label !== ans) ng++;
          /* もとの大きさは同じ（同じ形・同じ大きさの図） */
          if (new Set(v.items.map(it => it.shape)).size !== 1) ng++;
        }
        expect = ans;
      } else if (c.kind === 'bunsu17-whole') {
        if (c.part * c.denom !== c.whole) ng++;
        expect = (c.form.endsWith('whole') ? c.whole : c.part) + c.unit;
      } else if (c.kind === 'bunsu17-word' && c.form === 'ribbon') {
        if (c.part * c.denom !== c.whole) ng++;
        expect = c.part + 'cm';
      } else if (c.kind === 'bunsu17-combine' && c.form === 'make-whole') {
        expect = c.denom + 'こ';
        if (v.items[0].numer !== v.items[0].denom) ng++;
      } else if (c.kind === 'bunsu17-combine' && c.form === 'rest') {
        expect = c.numer + 'つ分';
        if (c.numer !== c.denom - 1) ng++;
      }
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++;
      if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('ひょうとグラフ・分数：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('ひょうとグラフ・分数：問題の種類がそろっている',
    ['hyou01-classify', 'hyou01-table', 'hyou01-graph', 'hyou01-fill',
     'hyou01-compare', 'hyou01-represent', 'hyou01-word', 'hyou01-true',
     'bunsu17-read', 'bunsu17-choose', 'bunsu17-equal', 'bunsu17-same',
     'bunsu17-whole', 'bunsu17-word', 'bunsu17-notation', 'bunsu17-combine']
      .every(k => kindsSeen.has(k)), [...kindsSeen]);
  t('上1・下17に指導要領IDが付いている',
    J(sansu01.youryou) === J(['算D⑴ア（ア）', '算D⑴イ（ア）', '算A⑴ア（ア）', '算A⑴ア（オ）', '算A⑴イ（ア）']) &&
    J(sansu17.youryou) === J(['算A⑴ア（カ）']));
  t('上1・下17の場面絵がある',
    ['scene-hyou', 'scene-bunsu'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('上1・下17はわかる3ステップ・たしかめ5問合格4問',
    [sansu01, sansu17].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
  t('算数は17単元すべて遊べる',
    UNITS.filter(u => u.subject === 'sansu').every(u => u.ready));
}

/* 国1「かたかなで書くことば」・国2「ことばの書き方」の答えを独立に検算。
   表記が一意に決まることを、語彙表と読みの変換で確かめる：
   読み書きの誤答は読みが正解とちがい、正しい語彙表にも入っていないこと、
   なかま分けは当てはまる選択肢が1つだけであること、助詞・句読点・かぎは
   文の形から答えが1つに決まることを見る。 */
{
  const KT = box.MarugotoKatakana, KK = box.MarugotoKakikata;
  const toHira = s => String(s).replace(/[ァ-ヶ]/g,
    c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const toKata = s => String(s).replace(/[ぁ-ゖ]/g,
    c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const catOf = w => KT.cats.find(c => c.words.includes(w));
  const kataVocab = new Set([...KT.cats.flatMap(c => c.words), ...KT.words.map(x => x.w)]);
  const kakiCorrect = new Set([
    ...Object.values(KK.words).flatMap(items => items.map(x => x.w)),
    ...KK.onWords
  ]);
  const mora = w => [...w].filter(c => !'ゃゅょぁぃぅぇぉ'.includes(c)).length;

  /* 語彙表そのものの整合 */
  let vocabNg = 0;
  const catWords = KT.cats.flatMap(c => c.words);
  if (new Set(catWords).size !== catWords.length) vocabNg++; /* 語が2つのなかまに入らない */
  if (KT.cats.length !== 4 || KT.cats.some(c => c.words.length < 10)) vocabNg++;
  KT.words.forEach(x => {
    if (![1, 2, 3].includes(x.d) || x.wrongs.length !== 3) vocabNg++;
    const ws = x.wrongs.map(y => y[0]);
    if (new Set(ws).size !== 3 || ws.includes(x.w)) vocabNg++;
    ws.forEach(w => {
      if (kataVocab.has(w)) vocabNg++; /* 誤答が別の正しい語になっていない */
      if (toHira(w) === toHira(x.w)) vocabNg++; /* 誤答の読みが正解とちがう */
    });
  });
  for (let lv = 0; lv <= 3; lv++) {
    if (KT.words.filter(x => x.d <= lv + 1).length < 10) vocabNg++;
  }
  KT.sentences.forEach(s => {
    if (!s.text.includes(s.target) || toHira(s.kata) !== s.target) vocabNg++;
    s.others.forEach(o => {
      if (!s.text.includes(o) || o === s.target) vocabNg++;
      if (kataVocab.has(toKata(o))) vocabNg++; /* ほかの語はかたかなで書く語でない */
    });
  });
  [...KT.rules, ...KK.rules].forEach(r => {
    if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
    if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
        r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
  });
  const atKana = { choon: 'あいうえお', youon: 'ゃゅょ', sokuon: 'っ', hatsuon: 'ん' };
  Object.entries(KK.words).forEach(([feature, items]) => {
    if (items.length < 10) vocabNg++;
    items.forEach(x => {
      if (!atKana[feature].includes(x.w[x.at])) vocabNg++;
      if ((x.s.match(/□/g) || []).length !== 1) vocabNg++;
    });
  });
  if (new Set([...kakiCorrect]).size !== kakiCorrect.size) vocabNg++;
  KK.joshi.forEach(j => {
    if (!KK.joshiSets[j.set] || !KK.joshiSets[j.set].includes(j.ans)) vocabNg++;
    if ((j.s.match(/□/g) || []).length !== 1) vocabNg++;
  });
  KK.kutouten.forEach(([a, b]) => { if (/[、。]/.test(a + b)) vocabNg++; });
  KK.kagi.speech.forEach(s => { if (/[「」。、]/.test(s)) vocabNg++; });
  KK.fix.forEach(f => {
    if (!f.text.includes(f.wrong) || !f.text.includes('、')) vocabNg++;
    if (new Set([f.wrong, f.correct, f.alt]).size !== 3) vocabNg++;
    f.others.forEach(o => { if (!f.text.includes(o)) vocabNg++; });
  });
  KK.onWords.forEach(w => { if (mora(w) < 2) vocabNg++; });
  t('国1・国2：語彙表・文・きまりの整合（誤答が別の正しい語にならない）', vocabNg === 0, vocabNg);

  let ng = 0, checked = 0;
  const kindsSeen = new Set(), formsSeen = new Set();
  const rng = M.makeRng(20261220);
  const markHas = {
    choon: w => w.includes('ー'),
    sokuon: w => w.includes('ッ'),
    youon: w => /[ャュョ]/.test(w),
    small: w => /[ァィゥェォ]/.test(w)
  };
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? kokugo01 : kokugo02;
    const q = u.mondai.make(rng, Math.floor(k / 2) % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    if (c.form) formsSeen.add(c.kind + ':' + c.form);
    if (q.visual && q.visual.text && badKanji(q.visual.text).length) ng++;
    let expect = null;

    if (c.kind === 'kata-write') {
      expect = c.word;
      if (!q.text.includes('「' + toHira(c.word) + '」')) ng++;
      /* 読みが合う選択肢は答えだけ */
      if (q.choices.filter(ch => toHira(ch) === toHira(c.word)).length !== 1) ng++;
    } else if (c.kind === 'kata-read') {
      expect = toHira(c.word);
      if (!q.text.includes('「' + c.word + '」')) ng++;
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      q.choices.forEach(ch => { if (/[ァ-ヶ]/.test(ch)) ng++; });
    } else if (c.kind === 'kata-nakama') {
      const cat = KT.cats.find(x => x.id === c.cat);
      if (c.form === 'same') {
        if (!cat.words.includes(c.word) || !cat.words.includes(ans)) ng++;
        if (q.choices.filter(ch => cat.words.includes(ch)).length !== 1) ng++;
        expect = ans;
      } else if (c.form === 'odd') {
        if (q.choices.filter(ch => cat.words.includes(ch)).length !== 3) ng++;
        if (cat.words.includes(ans) || catOf(ans).id !== c.oddCat) ng++;
        expect = ans;
      } else {
        if (!c.words.every(w => cat.words.includes(w))) ng++;
        if (J(q.choices.slice().sort()) !== J(KT.cats.map(x => x.name).sort())) ng++;
        expect = cat.name;
      }
    } else if (c.kind === 'kata-mark') {
      const hits = q.choices.filter(ch => markHas[c.mark](ch) !== c.negative);
      if (hits.length !== 1 || hits[0] !== ans) ng++;
      expect = ans;
    } else if (c.kind === 'kata-sentence') {
      expect = c.target;
      if (!q.visual || q.visual.text !== c.text || !c.text.includes(c.target)) ng++;
      if (toHira(c.kata) !== c.target) ng++;
    } else if (c.kind === 'kata-rule' || c.kind === 'kaki-rule') {
      const rule = (c.kind === 'kata-rule' ? KT.rules : KK.rules)[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || J(q.choices.slice().sort()) !== J(rule.choices.slice().sort())) ng++;
      expect = rule && rule.choices[rule.answer];
    } else if (KK.words[c.feature] && c.kind === 'kaki-' + c.feature) {
      expect = c.word;
      const item = KK.words[c.feature].find(x => x.w === c.word && x.s === c.sentence);
      if (!item || !q.visual || q.visual.text !== c.sentence) ng++;
      q.choices.forEach((ch, i) => {
        if (i !== q.answer && kakiCorrect.has(ch)) ng++; /* 誤答が正しい語でない */
      });
    } else if (c.kind === 'kaki-joshi') {
      expect = c.ans;
      const entry = KK.joshi.find(j => j.s === c.sentence);
      if (!entry || entry.ans !== c.ans || entry.set !== c.set) ng++;
      if (J(q.choices.slice().sort()) !== J(KK.joshiSets[c.set].slice().sort())) ng++;
      if (!q.visual || q.visual.text !== c.sentence) ng++;
    } else if (c.kind === 'kaki-kutouten') {
      if (c.form === 'sentence') {
        expect = c.a + '、' + c.b + '。';
        /* 「、」と「。」の形に合う選択肢は1つだけ */
        if (q.choices.filter(ch => /^[^、。]+、[^、。]+。$/.test(ch)).length !== 1) ng++;
      } else {
        expect = c.ans;
        if (J(q.choices.slice().sort()) !== J(['、', '。', '「', '」'].sort())) ng++;
        if (c.form === 'fill-comma' && c.ans !== '、') ng++;
        if (c.form === 'fill-period' && c.ans !== '。') ng++;
        if (!q.visual || !q.visual.text.includes('□')) ng++;
      }
    } else if (c.kind === 'kaki-kagi') {
      const sent = c.who + 'が「' + c.speech + '」と ' + c.verb + '。';
      if (c.form === 'sentence') {
        expect = sent;
        if (q.choices.filter(ch => ch.includes('「' + c.speech + '」と')).length !== 1) ng++;
      } else {
        expect = c.speech;
        if (!q.visual || q.visual.text !== sent) ng++;
        q.choices.forEach((ch, i) => {
          if (i !== q.answer && sent.includes(ch)) ng++;
        });
      }
    } else if (c.kind === 'kaki-on') {
      expect = mora(c.word) + '音';
      if (c.n !== mora(c.word)) ng++;
      const nums = q.choices.map(ch => parseInt(ch, 10)).sort((a, b) => a - b);
      if (new Set(nums).size !== 4 || nums.some(x => !(x >= 1)) || !nums.includes(c.n)) ng++;
    } else if (c.kind === 'kaki-fix') {
      const entry = KK.fix.find(f => f.text === c.text);
      if (!entry || entry.wrong !== c.wrong || entry.correct !== c.correct) ng++;
      if (c.form === 'find') {
        expect = c.wrong;
        if (!q.visual || q.visual.text !== c.text) ng++;
      } else {
        expect = c.text.replace(c.wrong, c.correct);
        if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
        /* まちがいの 字を ふくむ 選択肢は、もとの 文か、もとの 文に べつの
           まちがいを かさねた もの（どちらも 正しくは ない）だけ */
        if (q.choices.some(ch => ch.includes(c.wrong) && ch !== c.text &&
            ch.replace(c.wrong, c.correct) === expect)) ng++;
      }
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('かたかな・ことばの書き方：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('かたかな・ことばの書き方：問題の種類がそろっている',
    ['kata-write', 'kata-read', 'kata-nakama', 'kata-mark', 'kata-sentence', 'kata-rule',
     'kaki-choon', 'kaki-youon', 'kaki-sokuon', 'kaki-hatsuon', 'kaki-joshi',
     'kaki-kutouten', 'kaki-kagi', 'kaki-on', 'kaki-fix', 'kaki-rule']
      .every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('かたかな・ことばの書き方：問題の形（なかま分け・句読点・かぎ・まちがい直し）がそろっている',
    ['kata-nakama:same', 'kata-nakama:odd', 'kata-nakama:name',
     'kaki-kutouten:sentence', 'kaki-kutouten:fill-comma', 'kaki-kutouten:fill-period',
     'kaki-kagi:sentence', 'kaki-kagi:inside', 'kaki-fix:find', 'kaki-fix:sentence']
      .every(f => formsSeen.has(f)), [...formsSeen]);
  t('国1・国2に指導要領IDが付いている',
    J(kokugo01.youryou) === J(['国知⑴ウ']) &&
    J(kokugo02.youryou) === J(['国知⑴イ', '国知⑴ウ']));
  t('国1・国2の場面絵がある',
    ['scene-katakana', 'scene-kakikata'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('国1・国2はわかる3ステップ・たしかめ5問合格4問',
    [kokugo01, kokugo02].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
}

/* 国4「はんたい・にたいみのことば」・国5「しゅごとじゅつ語」の答えを独立に検算。
   国4：1つのことばが反対・似た組を通して1組にだけ出ること（判定の一意性）、
   選択肢の中で関係に合うものが1つだけであること、分類の語彙が重ならないこと。
   国5：主語・述語が文ごとに1つずつ決まること（省略・曖昧な文なし）、
   選択肢の中で主語／述語に当たるものが1つだけであること。 */
{
  const HT = box.MarugotoHantai, SG = box.MarugotoShugo;
  const partner = (pairs, w) => {
    const p = pairs.find(x => x.a === w || x.b === w);
    return p ? (p.a === w ? p.b : p.a) : null;
  };

  /* 語彙表そのものの整合 */
  let vocabNg = 0;
  const allPairWords = [...HT.antonyms, ...HT.similars].flatMap(p => [p.a, p.b]);
  if (new Set(allPairWords).size !== allPairWords.length) vocabNg++; /* 語が2組に出ない */
  if (HT.antonyms.length < 30 || HT.similars.length < 15) vocabNg++;
  [...HT.antonyms, ...HT.similars].forEach(p => {
    if (p.a === p.b || !['youusu', 'ugoki', 'mono'].includes(p.cat)) vocabNg++;
  });
  ['youusu', 'ugoki', 'mono'].forEach(c => {
    if (!HT.antonyms.some(p => p.cat === c)) vocabNg++;
  });
  const youusuSet = new Set(HT.youusu), actionSet = new Set(HT.actions);
  if (HT.youusu.some(w => actionSet.has(w))) vocabNg++; /* 様子と動作が重ならない */
  if (new Set(HT.youusu).size !== HT.youusu.length) vocabNg++;
  if (new Set(HT.actions).size !== HT.actions.length) vocabNg++;
  HT.hantaiSentences.forEach(s => {
    if (partner(HT.antonyms, s.cue) !== s.ans) vocabNg++;
    if (!s.text.includes('□')) vocabNg++;
    s.wrongs.forEach(w => { if (partner(HT.antonyms, s.cue) === w) vocabNg++; });
    if (new Set([s.ans, ...s.wrongs]).size !== 4) vocabNg++;
  });
  HT.nitaSentences.forEach(s => {
    if (partner(HT.similars, s.cue) !== s.ans) vocabNg++;
    if (!s.text.includes('□')) vocabNg++;
    s.wrongs.forEach(w => { if (partner(HT.similars, s.cue) === w) vocabNg++; });
    if (new Set([s.ans, ...s.wrongs]).size !== 4) vocabNg++;
  });
  [...HT.rules, ...SG.rules].forEach(r => {
    if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
    if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
        r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
  });
  /* 国5の文：4まとまり、主語1つ・述語は文の終わり、主語は「は・が」で終わる */
  SG.sentences.forEach(s => {
    /* 「何だ」の文は「2年生です」のように です までで1まとまりなので 3まとまりもよい */
    const nParts = s.type === 'mono' ? [3, 4] : [4];
    if (!nParts.includes(s.parts.length) || s.roles.length !== s.parts.length) vocabNg++;
    if (s.roles.filter(r => r === 'pred').length !== 1) vocabNg++;
    if (s.parts.includes('です')) vocabNg++;
    if (s.roles.filter(r => r === 'subj').length !== 1) vocabNg++;
    if (s.roles[s.roles.length - 1] !== 'pred') vocabNg++;
    const subj = s.parts[s.roles.indexOf('subj')];
    if (!/[はが]$/.test(subj)) vocabNg++;
    if (new Set(s.parts).size !== s.parts.length) vocabNg++;
  });
  ['ugoki', 'youusu', 'mono'].forEach(ty => {
    if (SG.sentences.filter(s => s.type === ty).length < 4) vocabNg++;
  });
  SG.complete.forEach(c => {
    if (!c.parts.some(p => p.includes('□'))) vocabNg++;
    if (new Set([c.ans, ...c.wrongs]).size !== 4) vocabNg++;
    if (!['subj', 'pred'].includes(c.role)) vocabNg++;
  });
  SG.make.forEach(mk => {
    if (new Set([mk.ans, ...mk.wrongs]).size !== 4) vocabNg++;
  });
  t('国4・国5：語彙表・文の整合（語が2組に出ない／主語・述語が1つに決まる）',
    vocabNg === 0, vocabNg);

  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const rng = M.makeRng(20261221);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? kokugo04 : kokugo05;
    const q = u.mondai.make(rng, Math.floor(k / 2) % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    if (q.visual && q.visual.text && badKanji(q.visual.text).length) ng++;
    if (q.visual && q.visual.parts) {
      q.visual.parts.forEach(p => { if (badKanji(p).length) ng++; });
    }
    let expect = null;

    if (c.kind === 'hantai-pair' || c.kind === 'nita-pair') {
      const pairs = c.kind === 'hantai-pair' ? HT.antonyms : HT.similars;
      expect = partner(pairs, c.word);
      /* 関係に合う選択肢は答えだけ */
      if (q.choices.filter(ch => partner(pairs, c.word) === ch).length !== 1) ng++;
    } else if (c.kind === 'hantai-pair-both' || c.kind === 'nita-pair-both') {
      const pairs = c.kind === 'hantai-pair-both' ? HT.antonyms : HT.similars;
      expect = c.a + ' ― ' + c.b;
      if (partner(pairs, c.a) !== c.b) ng++;
      const hits = q.choices.filter(ch => {
        const [x, y] = ch.split(' ― ');
        return partner(pairs, x) === y;
      });
      if (hits.length !== 1 || hits[0] !== ans) ng++;
    } else if (c.kind === 'classify') {
      expect = c.ans;
      const target = c.askYouusu ? youusuSet : actionSet;
      if (q.choices.filter(ch => target.has(ch)).length !== 1) ng++;
    } else if (c.kind === 'hantai-sentence' || c.kind === 'nita-sentence') {
      const pairs = c.kind === 'hantai-sentence' ? HT.antonyms : HT.similars;
      expect = partner(pairs, c.cue);
      if (c.ans !== expect) ng++;
      if (!q.visual || q.visual.text !== c.text || !c.text.includes('□')) ng++;
      if (q.choices.filter(ch => partner(pairs, c.cue) === ch).length !== 1) ng++;
    } else if (c.kind === 'hantai-rule' || c.kind === 'shugo-rule') {
      const rule = (c.kind === 'hantai-rule' ? HT.rules : SG.rules)[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || J(q.choices.slice().sort()) !== J(rule.choices.slice().sort())) ng++;
      expect = rule && rule.choices[rule.answer];
    } else if (c.kind === 'shugo-find-pred' || c.kind === 'shugo-find-subj') {
      const sent = SG.sentences.find(s => J(s.parts) === J(c.parts));
      if (!sent || J(sent.roles) !== J(c.roles)) ng++;
      const subj = c.parts[c.roles.indexOf('subj')];
      const pred = c.parts.filter((_, i) => c.roles[i] === 'pred').join('');
      expect = c.kind === 'shugo-find-pred' ? pred : subj;
      /* 選択肢の中で主語／述語に当たるものは1つだけ */
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      if (!q.visual || q.visual.type !== 'bunsetsu' || J(q.visual.parts) !== J(c.parts)) ng++;
      if (c.kind === 'shugo-find-subj' &&
          q.visual.highlight !== c.roles.indexOf('pred')) ng++; /* 述語→主語の順 */
    } else if (c.kind === 'shugo-pair') {
      const subj = c.parts[c.roles.indexOf('subj')];
      const pred = c.parts.filter((_, i) => c.roles[i] === 'pred').join('');
      expect = subj + ' ― ' + pred;
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
    } else if (c.kind === 'shugo-complete') {
      const entry = SG.complete.find(x => x.ans === c.ans && x.role === c.role &&
        J(x.parts.filter(p => p !== '')) === J(c.parts));
      if (!entry) ng++;
      expect = c.ans;
    } else if (c.kind === 'shugo-make') {
      const entry = SG.make.find(x => x.ans === c.ans);
      if (!entry) ng++;
      expect = c.ans;
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('はんたい・にたいみ／しゅごとじゅつ語：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('はんたい・にたいみ／しゅごとじゅつ語：問題の種類がそろっている',
    ['hantai-pair', 'nita-pair', 'hantai-pair-both', 'nita-pair-both', 'classify',
     'hantai-sentence', 'nita-sentence', 'hantai-rule',
     'shugo-find-pred', 'shugo-find-subj', 'shugo-pair', 'shugo-complete',
     'shugo-make', 'shugo-rule'].every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('国4・国5に指導要領IDが付いている',
    J(kokugo04.youryou) === J(['国知⑴オ']) &&
    J(kokugo05.youryou) === J(['国知⑴カ']));
  t('国4・国5の場面絵がある',
    ['scene-hantai', 'scene-shugo'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('国4・国5はわかる3ステップ・たしかめ5問合格4問',
    [kokugo04, kokugo05].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
  /* 動きの演出：わかる画面のアニメーションと reduced-motion 対応 */
  const htmlSrc = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appSrc2 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('動きの演出（ペア結び・箱入れ・述語→主語の色付け）がある',
    ['pairlink', 'sortbox', 'bunsetsu'].every(n => appSrc2.includes(n)) &&
    ['pl-grow', 'sb-drop', 'bs-pred', 'bs-subj', 'choice-pop']
      .every(n => htmlSrc.includes('@keyframes ' + n)));
  t('prefers-reduced-motionで動きを止める',
    /@media \(prefers-reduced-motion: reduce\)/.test(htmlSrc));
  t('国4・国5のわかる画面に動きのある図がある',
    kokugo04.wakaru.some(w => w.visual && w.visual.type === 'pairlink') &&
    kokugo04.wakaru.some(w => w.visual && w.visual.type === 'sortbox') &&
    kokugo05.wakaru.every(w => w.visual && w.visual.type === 'bunsetsu' && w.visual.anim));
  /* 後付けの動き：全単元のわかる画面（問題画面は静止した最終状態） */
  t('動きはわかる画面だけ（問題画面の図は静止）',
    appSrc2.includes('visualHtml(step.visual, true)') &&
    appSrc2.includes('visualHtml(q.visual)') &&
    !appSrc2.includes('visualHtml(q.visual, true)'));
  t('後付けの動きの型がそろっている（筆算・さくらんぼ・時計・ものさし・水・九九・図形・展開図）',
    ['hs-carry', 'hs-borrow', 'hs-ghost10', 'hs-digit', 'sk-split-l', 'sk-split-r',
     'hand-spin', 'ruler-slide', 'pour-stream', 'svg-grow-y', 'kuku-cell',
     'kuku-mark', 'edge-draw', 'shape-fill-in', 'dg-bracket-in']
      .every(n => htmlSrc.includes('@keyframes ' + n)));
  const animTypes = new Set(['sakuranbo', 'group', 'bunsetsu', 'pairlink', 'sortbox',
    'teinei', 'junjo', 'kurabete', 'kotobaasobi', 'memo', 'genkou', 'yomu',
    'clock', 'ruler', 'bars', 'placevalue', 'numberline', 'kasa', 'tape', 'obi',
    'kukutable', 'array', 'dotgroups', 'blocks', 'hissan', 'shape', 'shapes',
    'tile', 'box', 'boxes', 'net', 'nets', 'classify', 'hyou', 'bunsu', 'shelf', 'kanji']);
  const wakaruTypes = UNITS.filter(u => u.ready)
    .flatMap(u => (u.wakaru || []).map(w => w.visual && w.visual.type));
  t('遊べる32単元のわかる図はすべて動き対応の型',
    wakaruTypes.length === 96 && wakaruTypes.every(ty => animTypes.has(ty)),
    [...new Set(wakaruTypes)]);
  const clockStep = UNITS.find(u => u.id === 'sansu-03').wakaru[2].visual;
  t('時計の動きは9時40分から30分回って10時10分で止まる',
    clockStep.type === 'clock' && clockStep.h === 10 && clockStep.m === 10 &&
    clockStep.fromH === 9 && clockStep.fromM === 40 &&
    (clockStep.h * 60 + clockStep.m) - (clockStep.fromH * 60 + clockStep.fromM) === 30);
  t('reduced-motionでは遅延なしで最終状態になる',
    /animation-duration: 0\.01ms !important; animation-delay: 0s !important/.test(htmlSrc));
  t('動きに外部ライブラリ・動画ファイルを使っていない',
    !/<script src="https?:/.test(htmlSrc) && !/\.(mp4|webm|mov)[\"'\)]/.test(htmlSrc + appSrc2));
}


/* 国6「ていねいなことば」・国7「じゅんじょ」の答えを独立に検算。
   国6：ふつう／ていねいの組が1対1であること、選択肢の中で
   条件（ていねいさ＋意味）に合うものが1つだけであること。
   国7：順序の言葉の位置（はじめ／そのあと／おわり）が同じ言葉を
   選択肢に並べないこと、手順の順番が文と一致すること。 */
{
  const TN = box.MarugotoTeinei, JJ = box.MarugotoJunjo;

  /* 語彙表そのものの整合 */
  let vocabNg = 0;
  const plains = TN.pairs.map(p => p.plain), polites = TN.pairs.map(p => p.polite);
  if (new Set(plains).size !== plains.length) vocabNg++; /* ふつうの言い方が重ならない */
  if (new Set(polites).size !== polites.length) vocabNg++; /* ていねいな言い方が重ならない */
  if (plains.some(w => polites.includes(w))) vocabNg++; /* 同じ言い方が両方に出ない */
  if (TN.pairs.length < 30) vocabNg++;
  ['aisatsu', 'tanomu', 'ugoki', 'mono', 'shitsumon'].forEach(c => {
    if (!TN.pairs.some(p => p.cat === c)) vocabNg++;
  });
  TN.pairs.forEach(p => { if (p.plain === p.polite) vocabNg++; });
  [...TN.scenes, ...TN.fill].forEach(x => {
    if (x.wrongs.length !== 3) vocabNg++;
    if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
    x.wrongs.forEach(w => { if (!w[1]) vocabNg++; });
  });
  TN.fill.forEach(x => { if (!x.text.includes('□')) vocabNg++; });
  [...TN.rules, ...JJ.rules].forEach(r => {
    if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
    if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
        r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
  });
  /* 国7の言葉：位置ごとに言葉があり、言葉が重ならない */
  if (new Set(JJ.words.map(x => x.w)).size !== JJ.words.length) vocabNg++;
  ['first', 'next', 'last'].forEach(pos => {
    if (!JJ.words.some(x => x.pos === pos)) vocabNg++;
    if (!JJ.pos[pos]) vocabNg++;
  });
  const wordPos = w => (JJ.words.find(x => x.w === w) || {}).pos;
  /* 国7の文：はじめ→そのあと→さいごの順で、短い言い方が重ならない */
  if (JJ.passages.length < 12) vocabNg++;
  JJ.passages.forEach(p => {
    const poss = p.steps.map(s => wordPos(s[0]));
    if (poss[0] !== 'first' || poss[poss.length - 1] !== 'last') vocabNg++;
    if (poss.slice(1, -1).some(x => x !== 'next')) vocabNg++;
    if (p.steps.length < 3 || p.steps.length > 4) vocabNg++;
    const shorts = p.steps.map(s => s[2]);
    if (new Set(shorts).size !== shorts.length) vocabNg++;
    p.steps.forEach(s => { if (!s[1].endsWith('。') || !s[2]) vocabNg++; });
  });
  t('国6・国7：語彙表・文の整合（組が1対1／順序の言葉の位置）',
    vocabNg === 0, vocabNg);

  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const rng = M.makeRng(20261222);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? kokugo06 : kokugo07;
    const q = u.mondai.make(rng, Math.floor(k / 2) % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    if (q.visual) {
      const vs = q.visual.text ? [q.visual.text] : (q.visual.steps || []);
      vs.forEach(x => { if (badKanji(x).length) ng++; });
    }
    let expect = null;

    if (c.kind === 'teinei-to-polite' || c.kind === 'teinei-to-plain' ||
        c.kind === 'teinei-which-polite') {
      const pair = TN.pairs.find(p => p.plain === c.plain);
      if (!pair || pair.polite !== c.polite) ng++;
      expect = c.kind === 'teinei-to-plain' ? c.plain : c.polite;
      /* 条件に合う選択肢は答えだけ（ていねいな言い方は表に1つだけ） */
      const hits = c.kind === 'teinei-to-plain'
        ? q.choices.filter(ch => plains.includes(ch) && ch === c.plain)
        : q.choices.filter(ch => polites.includes(ch) &&
            (c.kind === 'teinei-which-polite' || ch === c.polite));
      if (hits.length !== 1 || hits[0] !== ans) ng++;
    } else if (c.kind === 'teinei-scene') {
      const sc = TN.scenes[c.sceneIndex];
      if (!sc || sc.ans !== c.ans) ng++;
      if (!q.text.includes(sc.scene)) ng++;
      expect = sc && sc.ans;
      if (!choicesFromData(q.choices, sc.ans, sc.wrongs.map(w => w[0]))) ng++;
    } else if (c.kind === 'teinei-fill') {
      const f = TN.fill[c.fillIndex];
      if (!f || f.ans !== c.ans || f.text !== c.text) ng++;
      if (!q.visual || q.visual.text !== c.text || !c.text.includes('□')) ng++;
      expect = f && f.ans;
    } else if (c.kind === 'teinei-pair-both') {
      expect = c.plain + ' ― ' + c.polite;
      const hits = q.choices.filter(ch => {
        const [x, y] = ch.split(' ― ');
        return TN.pairs.some(p => p.plain === x && p.polite === y);
      });
      if (hits.length !== 1 || hits[0] !== ans) ng++;
    } else if (c.kind === 'teinei-rule' || c.kind === 'junjo-rule') {
      const rule = (c.kind === 'teinei-rule' ? TN.rules : JJ.rules)[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || J(q.choices.slice().sort()) !== J(rule.choices.slice().sort())) ng++;
      expect = rule && rule.choices[rule.answer];
    } else if (c.kind === 'junjo-first-last' || c.kind === 'junjo-next' ||
               c.kind === 'junjo-passage') {
      const p = JJ.passages[c.passageIndex];
      expect = p && p.steps[c.stepIndex][2];
      if (c.ans !== expect) ng++;
      /* 選択肢の中で、その位置の手順は答えだけ */
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      if (c.kind === 'junjo-passage') {
        const sents = p.steps.map(s => s[0] + '、' + s[1]);
        if (!q.visual || J(q.visual.steps) !== J(sents)) ng++;
        if (!q.text.includes(p.steps[c.stepIndex][0])) ng++;
      } else {
        /* 図のカードは手順を混ぜたもの（同じものがそろっている） */
        if (!q.visual || J(q.visual.steps.slice().sort()) !==
            J(p.steps.map(s => s[2]).sort())) ng++;
        if (c.kind === 'junjo-next' && c.stepIndex !== 1) ng++;
        if (c.kind === 'junjo-first-last' &&
            c.stepIndex !== 0 && c.stepIndex !== p.steps.length - 1) ng++;
      }
    } else if (c.kind === 'junjo-fill' || c.kind === 'junjo-mark') {
      const p = JJ.passages[c.passageIndex];
      expect = p && p.steps[c.stepIndex][0];
      if (c.ans !== expect) ng++;
      /* 同じ位置の言葉が選択肢に並んでいない（答えが一意） */
      const poss = q.choices.map(ch => wordPos(ch));
      if (poss.some(x => !x)) ng++;
      if (poss.filter(x => x === wordPos(expect)).length !== 1) ng++;
      const sents = p.steps.map((s, i) =>
        c.kind === 'junjo-fill' && i === c.stepIndex ? '□、' + s[1] : s[0] + '、' + s[1]);
      if (!q.visual || J(q.visual.steps) !== J(sents)) ng++;
    } else if (c.kind === 'junjo-word-meaning') {
      if (wordPos(c.word) !== c.pos) ng++;
      expect = JJ.pos[c.pos];
      if (c.ans !== expect) ng++;
      /* 位置の説明は選択肢の中で1つだけ */
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
    } else if (c.kind === 'junjo-sequence') {
      const p = JJ.passages[c.passageIndex];
      expect = p && p.steps.map(s => s[2]).join(' → ');
      if (c.ans !== expect) ng++;
      /* 正しい順番の選択肢は1つだけ、ほかの選択肢も同じ手順の並べかえ */
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      q.choices.forEach(ch => {
        if (J(ch.split(' → ').sort()) !== J(p.steps.map(s => s[2]).sort())) ng++;
      });
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('ていねいなことば／じゅんじょ：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('ていねいなことば／じゅんじょ：問題の種類がそろっている',
    ['teinei-to-polite', 'teinei-which-polite', 'teinei-to-plain', 'teinei-scene',
     'teinei-fill', 'teinei-pair-both', 'teinei-rule',
     'junjo-first-last', 'junjo-word-meaning', 'junjo-next', 'junjo-fill',
     'junjo-passage', 'junjo-mark', 'junjo-sequence', 'junjo-rule']
      .every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('国6・国7に指導要領IDが付いている',
    J(kokugo06.youryou) === J(['国知⑴キ']) &&
    J(kokugo07.youryou) === J(['国知⑵ア', '国C⑴ア']));
  t('国6・国7の場面絵がある',
    ['scene-teinei', 'scene-junjo'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('国6・国7はわかる3ステップ・たしかめ5問合格4問',
    [kokugo06, kokugo07].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
  /* 動きの演出：言葉がていねいに変わる／カードが順に並ぶ */
  const htmlSrc67 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appSrc67 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('動きの演出（ていねいに変わる・カードが順に並ぶ）がある',
    ['teinei', 'junjo'].every(n => appSrc67.includes("v.type === '" + n + "'")) &&
    ['tn-arrow-grow', 'tn-after-pop', 'jj-arrow-grow']
      .every(n => htmlSrc67.includes('@keyframes ' + n)));
  t('国6・国7のわかる画面に動きのある図がある',
    kokugo06.wakaru.every(w => w.visual && w.visual.type === 'teinei') &&
    kokugo07.wakaru.every(w => w.visual && w.visual.type === 'junjo'));
}

/* 国8「ちがうところ・同じところ」・国9「ことばあそび・むかしからの言い方」
   の答えを独立に検算。
   国8：事実の分け方（どちらにも／Aだけ／Bだけ／どちらにも当てはまらない）
   が選択肢の中で1つだけ正しいこと、ひょう・数える問題の図と問題の一致。
   国9：しりとりのつながりと「ん」終わり、回文がさかさに読んでも同じこと、
   ことわざ・かんようく・むかしばなし・だじゃれの答えが表と一致すること。 */
{
  const KB = box.MarugotoKurabete, KA = box.MarugotoKotobaasobi;

  /* 語彙表そのものの整合 */
  let vocabNg = 0;
  if (KB.pairs.length < 10) vocabNg++;
  KB.pairs.forEach(p => {
    const counts = { both: 0, a: 0, b: 0, none: 0 };
    const texts = p.facts.map(f => f[0]);
    if (new Set(texts).size !== texts.length) vocabNg++;
    p.facts.forEach(f => {
      if (!(f[1] in counts)) vocabNg++; else counts[f[1]]++;
    });
    if (counts.both < 2 || counts.a < 2 || counts.b < 2 || counts.none < 2) vocabNg++;
    if (p.a === p.b) vocabNg++;
  });
  /* しりとりの語：小さい字・「ー」で終わらない、「ん」終わりのわなが十分ある */
  const smallEnd = /[ゃゅょっぁぃぅぇぉー]$/;
  KA.shiritori.forEach(w => { if (smallEnd.test(w) || w.length < 2) vocabNg++; });
  if (new Set(KA.shiritori).size !== KA.shiritori.length) vocabNg++;
  if (KA.shiritori.filter(w => /[んン]$/.test(w)).length < 8) vocabNg++;
  if (KA.shiritori.length < 50) vocabNg++;
  /* 回文はさかさに読んでも同じ、まちがいの語は回文でない */
  const isKaibun = w => w === w.split('').reverse().join('');
  KA.kaibun.forEach(w => { if (!isKaibun(w)) vocabNg++; });
  KA.kaibunWrongs.forEach(w => { if (isKaibun(w)) vocabNg++; });
  if (KA.kaibun.length < 5) vocabNg++;
  /* ことわざ・かんようく：いみが重ならない、□入れの答えがことわざと合う */
  [KA.kotowaza, KA.kanyouku].forEach(list => {
    const meanings = list.map(x => x.meaning);
    if (new Set(meanings).size !== meanings.length) vocabNg++;
    list.forEach(x => {
      if (!x.text || !x.meaning || !x.literal) vocabNg++;
      if (x.meaning === x.literal) vocabNg++;
    });
  });
  KA.kotowaza.forEach(x => {
    if (!x.fill[0].includes('□')) vocabNg++;
    if (x.fill[0].replace('□', x.fill[1]).replace(/ /g, '') !==
        x.text.replace(/ /g, '')) vocabNg++;
    if (new Set([x.fill[1], ...x.fill[2]]).size !== 4) vocabNg++;
  });
  /* むかしばなし：題名が重ならない、あらすじと答えがある */
  if (new Set(KA.mukashi.map(x => x.title)).size !== KA.mukashi.length) vocabNg++;
  if (KA.mukashi.length < 6) vocabNg++;
  KA.mukashi.forEach(x => {
    if (!x.summary || !x.q || !x.ans || x.wrongs.length !== 3) vocabNg++;
    if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
  });
  /* だじゃれと、だじゃれでない文が重ならない */
  const punTexts = KA.dajare.map(x => x.text);
  if (punTexts.some(t => KA.dajarePlain.includes(t))) vocabNg++;
  [...KB.rules, ...KA.rules].forEach(r => {
    if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
    if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
        r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
  });
  t('国8・国9：語彙表・文の整合（分け方／しりとり／回文／ことわざ）',
    vocabNg === 0, vocabNg);

  const whoOf = (pair, fact) => {
    const f = pair.facts.find(x => x[0] === fact);
    return f && f[1];
  };
  const whoLabel = (pair, who) =>
    who === 'both' ? pair.a + 'にも ' + pair.b + 'にも あてはまる'
    : who === 'a' ? pair.a + 'だけに あてはまる'
    : who === 'b' ? pair.b + 'だけに あてはまる'
    : 'どちらにも あてはまらない';

  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const rng = M.makeRng(20261223);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? kokugo08 : kokugo09;
    const q = u.mondai.make(rng, Math.floor(k / 2) % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    if (q.visual) {
      const vs = [q.visual.text, q.visual.a, q.visual.b,
        ...(q.visual.facts || []).map(f => f.t),
        ...(q.visual.words || []), ...(q.visual.items || [])].filter(Boolean);
      vs.forEach(x => { if (badKanji(x).length) ng++; });
      /* 問題画面の図は色分けしない（答えが色で分からない） */
      if (q.visual.type === 'kurabete' && q.visual.colored) ng++;
    }
    let expect = null;

    if (c.kind === 'kurabete-same' || c.kind === 'kurabete-diff' ||
        c.kind === 'kurabete-not' || c.kind === 'kurabete-table') {
      const pair = KB.pairs[c.pairIndex];
      expect = c.ans;
      if (whoOf(pair, ans) !== c.who) ng++;
      /* 条件に合う選択肢は答えだけ */
      const hits = q.choices.filter(ch => {
        const w = whoOf(pair, ch);
        if (c.kind === 'kurabete-same') return w === 'both';
        if (c.kind === 'kurabete-diff') return w === 'a' || w === 'b';
        if (c.kind === 'kurabete-not') return w === 'none';
        return w === c.who;
      });
      if (hits.length !== 1 || hits[0] !== ans) ng++;
      if (c.kind === 'kurabete-table') {
        if (!q.visual || q.visual.type !== 'kurabete' || !q.visual.table ||
            q.visual.blankWho !== c.who) ng++;
        /* ひょうに出ている事実は、その列の分け方と合っている */
        (q.visual.facts || []).forEach(f => {
          if (whoOf(pair, f.t) !== f.who) ng++;
        });
        if (q.visual.facts.some(f => f.t === ans)) ng++;
      } else if (!q.visual || q.visual.a !== pair.a || q.visual.b !== pair.b) ng++;
    } else if (c.kind === 'kurabete-classify') {
      const pair = KB.pairs[c.pairIndex];
      expect = whoLabel(pair, whoOf(pair, c.fact));
      if (c.who !== whoOf(pair, c.fact) || c.ans !== expect) ng++;
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      if (!q.text.includes(c.fact)) ng++;
    } else if (c.kind === 'kurabete-which') {
      const pair = KB.pairs[c.pairIndex];
      expect = pair.a + 'と ' + pair.b;
      if (c.ans !== expect || whoOf(pair, c.fact) !== c.who || c.who === 'none') ng++;
      /* その事実が出てくる組は1つだけ（答えが一意） */
      const owners = KB.pairs.filter(p => p.facts.some(f => f[0] === c.fact));
      if (owners.length !== 1 || owners[0] !== pair) ng++;
      q.choices.forEach(ch => {
        const p2 = KB.pairs.find(p => p.a + 'と ' + p.b === ch);
        if (!p2) ng++;
        else if (ch !== expect && p2.facts.some(f => f[0] === c.fact)) ng++;
      });
    } else if (c.kind === 'kurabete-count') {
      const pair = KB.pairs[c.pairIndex];
      const n = c.facts.filter(f => whoOf(pair, f) === 'both').length;
      expect = n + 'つ';
      if (c.count !== n || c.ans !== expect) ng++;
      if (!q.visual || J(q.visual.facts.map(f => f.t).sort()) !==
          J(c.facts.slice().sort())) ng++;
      q.visual.facts.forEach(f => { if (whoOf(pair, f.t) !== f.who) ng++; });
    } else if (c.kind === 'kurabete-rule' || c.kind === 'kotoba-rule') {
      const rule = (c.kind === 'kurabete-rule' ? KB.rules : KA.rules)[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || J(q.choices.slice().sort()) !== J(rule.choices.slice().sort())) ng++;
      expect = rule && rule.choices[rule.answer];
    } else if (c.kind === 'kotoba-shiritori') {
      expect = c.ans;
      const hira = w => w.replace(/[ァ-ヶ]/g, ch =>
        String.fromCharCode(ch.charCodeAt(0) - 0x60));
      const need = hira(c.start).charAt(c.start.length - 1);
      /* 答えだけが、つながって「ん」で終わらない */
      const hits = q.choices.filter(ch =>
        hira(ch).charAt(0) === need && !hira(ch).endsWith('ん'));
      if (hits.length !== 1 || hits[0] !== ans) ng++;
      if (!KA.shiritori.includes(c.start) || !KA.shiritori.includes(ans)) ng++;
      if (!q.visual || J(q.visual.words) !== J([c.start, '□'])) ng++;
    } else if (c.kind === 'kotoba-shiritori-ng') {
      expect = c.ans;
      const hits = q.choices.filter(ch => /[んン]$/.test(ch));
      if (hits.length !== 1 || hits[0] !== ans) ng++;
    } else if (c.kind === 'kotoba-kaibun') {
      expect = c.ans;
      const hits = q.choices.filter(ch => isKaibun(ch));
      if (hits.length !== 1 || hits[0] !== ans) ng++;
      if (!KA.kaibun.includes(ans)) ng++;
    } else if (c.kind === 'kotoba-kaibun-fill') {
      expect = c.word.charAt(c.pos);
      if (c.ans !== expect || !isKaibun(c.word)) ng++;
      if (c.shown.replace('□', ans) !== c.word) ng++;
      /* ほかの字を入れると回文にならない */
      q.choices.forEach(ch => {
        if (ch !== ans && isKaibun(c.shown.replace('□', ch))) ng++;
      });
      if (!q.visual || q.visual.words[0] !== c.shown) ng++;
    } else if (c.kind === 'kotoba-kotowaza' || c.kind === 'kotoba-kanyouku') {
      const list = c.kind === 'kotoba-kotowaza' ? KA.kotowaza : KA.kanyouku;
      const item = list.find(x => x.text === c.text);
      expect = item && item.meaning;
      if (!item || c.ans !== expect) ng++;
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      if (!q.visual || q.visual.text !== c.text) ng++;
    } else if (c.kind === 'kotoba-kotowaza-fill') {
      const item = KA.kotowaza.find(x => x.text === c.text);
      expect = item && item.fill[1];
      if (!item || c.ans !== expect || c.shown !== item.fill[0]) ng++;
      if (c.shown.replace('□', ans).replace(/ /g, '') !==
          c.text.replace(/ /g, '')) ng++;
      if (!q.visual || q.visual.text !== c.shown) ng++;
    } else if (c.kind === 'kotoba-mukashi-title' || c.kind === 'kotoba-mukashi') {
      const tale = KA.mukashi[c.taleIndex];
      expect = c.kind === 'kotoba-mukashi-title' ? tale.title : tale.ans;
      if (!tale || c.ans !== expect) ng++;
      if (!q.visual || q.visual.text !== tale.summary) ng++;
      if (c.kind === 'kotoba-mukashi-title') {
        q.choices.forEach(ch => {
          if (!KA.mukashi.some(x => x.title === ch)) ng++;
        });
      }
    } else if (c.kind === 'kotoba-dajare') {
      expect = c.ans;
      const hits = q.choices.filter(ch => punTexts.includes(ch));
      if (hits.length !== 1 || hits[0] !== ans) ng++;
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('ちがうところ・同じところ／ことばあそび：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('ちがうところ・同じところ／ことばあそび：問題の種類がそろっている',
    ['kurabete-same', 'kurabete-diff', 'kurabete-classify', 'kurabete-table',
     'kurabete-which', 'kurabete-count', 'kurabete-not', 'kurabete-rule',
     'kotoba-shiritori', 'kotoba-shiritori-ng', 'kotoba-kaibun',
     'kotoba-kaibun-fill', 'kotoba-kotowaza', 'kotoba-kotowaza-fill',
     'kotoba-kanyouku', 'kotoba-mukashi-title', 'kotoba-mukashi',
     'kotoba-dajare', 'kotoba-rule'].every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('国8・国9に指導要領IDが付いている',
    J(kokugo08.youryou) === J(['国知⑵ア']) &&
    J(kokugo09.youryou) === J(['国知⑶ア', '国知⑶イ']));
  t('国8・国9の場面絵がある',
    ['scene-kurabete', 'scene-kotobaasobi'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('国8・国9はわかる3ステップ・たしかめ5問合格4問',
    [kokugo08, kokugo09].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
  /* 動きの演出：2つが並んで同じところに色／しりとりのことばがつながる */
  const htmlSrc89 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appSrc89 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('動きの演出（同じところの色・左右から入る・しりとりのつながり）がある',
    ['kurabete', 'kotobaasobi'].every(n => appSrc89.includes("v.type === '" + n + "'")) &&
    ['kb-same', 'kb-from-l', 'kb-from-r'].every(n =>
      htmlSrc89.includes('@keyframes ' + n)));
  t('国8・国9のわかる画面に動きのある図がある',
    kokugo08.wakaru.every(w => w.visual && w.visual.type === 'kurabete') &&
    kokugo09.wakaru.every(w => w.visual && w.visual.type === 'kotobaasobi'));
  /* わかる画面のしりとりは正しくつながり、回文はさかさでも同じ */
  const chain = kokugo09.wakaru[0].visual.words;
  t('わかる画面のしりとりが正しくつながる',
    chain.every((w, i) => i === 0 ||
      w.charAt(0) === chain[i - 1].charAt(chain[i - 1].length - 1)) &&
    chain.every(w => !w.endsWith('ん')));
  t('わかる画面の回文がさかさに読んでも同じ',
    isKaibun(kokugo09.wakaru[1].visual.words[0]));
}


/* 国11「話す・聞くメモ」・国12「書くメモとよみかえし」の答えを独立に検算。
   話す・書くことそのものは自動採点せず、メモの組み立て順・
   チェック項目・聞き取りメモ・原こう用紙のきまりなど、
   答えが1つに決まる部分だけを問題にしていることを確かめる。
   原こう用紙は、図のマス目と問題・答えが一致すること
   （だい名は1行目、名前は2行目の下の方、本文とだんらくの
   はじめは1マス空き、1マスに1字、行のはじめに「。」が来ない）。 */
{
  const HK = box.MarugotoHanasukiku, KM = box.MarugotoKakumemo;

  /* 語彙表・場面表そのものの整合 */
  let vocabNg = 0;
  [HK.talks, KM.orders].forEach(list => {
    if (list.length < 8) vocabNg++;
    list.forEach(set => {
      if (set.parts.length !== 3 || new Set(set.parts).size !== 3) vocabNg++;
      if (!set.extra || set.parts.includes(set.extra)) vocabNg++;
    });
  });
  [HK.topics, HK.voice, HK.tsunagu, KM.finds].forEach(list => {
    if (list.length < 6) vocabNg++;
    list.forEach(x => {
      if (!x.scene || !x.ans || x.wrongs.length !== 3) vocabNg++;
      if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
      x.wrongs.forEach(w => { if (!w[1]) vocabNg++; });
    });
  });
  if (HK.kiku.length < 6) vocabNg++;
  HK.kiku.forEach(x => {
    if (!x.who || !x.text || !x.ans || x.wrongs.length !== 3) vocabNg++;
    if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
    /* □入れの答えは、聞いた話の中に出てくる数・曜日である */
    if (!x.fill[0].includes('□') || !x.text.includes(x.fill[1])) vocabNg++;
    if (new Set([x.fill[1], ...x.fill[2]]).size !== 4) vocabNg++;
  });
  [HK.checks, KM.memos, KM.checks].forEach(list => {
    if (list.length < 6) vocabNg++;
    list.forEach(x => {
      if (!x.title || !x.items.length || !x.ans || x.wrongs.length !== 3) vocabNg++;
      if (x.items.includes(x.ans) || x.items.includes('□')) vocabNg++;
      if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
    });
  });
  if (KM.fixes.length < 8) vocabNg++;
  KM.fixes.forEach(x => {
    if (!x.wrong || !x.ans || x.wrong === x.ans || x.wrongs.length !== 3) vocabNg++;
    if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
    if (x.wrongs.some(w => w[0] === x.wrong)) vocabNg++;
  });
  [HK.rules, KM.rules].forEach(list => {
    if (list.length !== 8) vocabNg++;
    list.forEach(r => {
      if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
      if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
          r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
    });
  });
  /* 原こう用紙の見本：だい名は1行目、名前は2行目の下の方、
     本文（3行目）とだんらく（5行目）のはじめは1マス空き */
  const ex = KM.genkouExample;
  if (ex.length !== 6 || ex.some(c => c.length !== 8)) vocabNg++;
  if (ex[0].join('') !== 'あさがお') vocabNg++;
  if (ex[1][5] + ex[1][6] !== 'はな' || ex[1][7] !== '') vocabNg++;
  if (ex[2][0] !== '' || ex[4][0] !== '') vocabNg++;
  if (ex[2].join('') !== 'あさがおの花が' || ex[3].join('') !== 'さきました。') vocabNg++;
  KM.genkouSentences.forEach(text => {
    if (text.length < 8 || text.includes(' ')) vocabNg++;
  });
  KM.genkouRules.forEach(r => {
    if (!r.q || !r.ans || r.wrongs.length !== 3) vocabNg++;
    if (new Set([r.ans, ...r.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
  });
  t('国11・国12：場面表・メモ・原こう用紙見本の整合', vocabNg === 0, vocabNg);

  const visualStrings = v => {
    if (!v) return [];
    const out = [];
    const walk = x => {
      if (typeof x === 'string') out.push(x);
      else if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') Object.values(x).forEach(walk);
    };
    walk(v);
    return out;
  };
  const sameSet = (a, b) => J(a.slice().sort()) === J(b.slice().sort());

  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const rng = M.makeRng(20261224);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? kokugo11 : kokugo12;
    const q = u.mondai.make(rng, Math.floor(k / 2) % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    visualStrings(q.visual).forEach(x => { if (badKanji(x).length) ng++; });
    let expect = null;

    if (c.kind === 'hanasu-order' || c.kind === 'kaku-order') {
      const set = (c.kind === 'hanasu-order' ? HK.talks : KM.orders)[c.index];
      if (!set) ng++;
      else if (c.form === 'order') {
        expect = set.parts.join(' → ');
        /* 選択肢はすべて3つの部分の並べかえで、正しい順は1つだけ */
        q.choices.forEach(ch => {
          if (!sameSet(ch.split(' → '), set.parts)) ng++;
        });
        if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      } else {
        expect = set.parts[c.pos];
        if (!sameSet(q.choices, [...set.parts, set.extra])) ng++;
      }
      /* 混ぜたカードは破線表示で、部分が全部入っている */
      if (!q.visual || q.visual.type !== 'memo' || !q.visual.shuffled ||
          !sameSet(q.visual.cards.map(x => x.text), set.parts)) ng++;
    } else if (['hanasu-topic', 'hanasu-voice', 'hanasu-tsunagu', 'kaku-find']
        .includes(c.kind)) {
      const list = { 'hanasu-topic': HK.topics, 'hanasu-voice': HK.voice,
                     'hanasu-tsunagu': HK.tsunagu, 'kaku-find': KM.finds }[c.kind];
      const x = list[c.index];
      expect = x && x.ans;
      if (!x || !choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      if (!visualStrings(q.visual).some(s => s.includes(x.scene))) ng++;
    } else if (c.kind === 'kiku-memo') {
      const x = HK.kiku[c.index];
      if (!x) ng++;
      else if (c.form === 'memo') {
        expect = x.ans;
        if (!choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
        if (!q.visual || q.visual.text !== '「' + x.text + '」') ng++;
      } else {
        expect = x.fill[1];
        if (c.shown !== x.fill[0] || !x.text.includes(ans)) ng++;
        /* 数の □ は 答えが まん中に かたよらないよう ずらした 数で おぎなう ことが ある */
        if (!(sameSet(q.choices, [x.fill[1], ...x.fill[2]]) ||
              (/^[0-9]+$/.test(x.fill[1]) && new Set(q.choices).size === 4 &&
               q.choices.filter(ch => ch === x.fill[1]).length === 1 &&
               q.choices.every(ch => /^[0-9]+$/.test(ch) && +ch > 0)))) ng++;
        if (!q.visual || q.visual.type !== 'memo' ||
            q.visual.cards[1].text !== x.fill[0]) ng++;
      }
    } else if (['hanasu-check', 'kaku-memo', 'kaku-check'].includes(c.kind)) {
      const list = { 'hanasu-check': HK.checks, 'kaku-memo': KM.memos,
                     'kaku-check': KM.checks }[c.kind];
      const x = list[c.index];
      expect = x && x.ans;
      if (!x || !choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      /* チェックリストは□のままで、答えが図に出ていない（自己チェック） */
      if (!q.visual || q.visual.type !== 'memo' || q.visual.mode !== 'check' ||
          J(q.visual.items) !== J([...x.items, '□'])) ng++;
    } else if (c.kind === 'kaku-fix') {
      const x = KM.fixes[c.index];
      expect = x && x.ans;
      if (!x || !choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      if (!q.visual || q.visual.text !== x.wrong || ans === x.wrong) ng++;
    } else if (c.kind === 'genkou') {
      if (!q.visual || q.visual.type !== 'genkou') ng++;
      const cols = (q.visual && q.visual.cols) || [];
      if (c.form === 'place') {
        expect = ['だい名', '名前', '本文'][c.col];
        if (q.visual.markCol !== c.col || J(cols) !== J(ex)) ng++;
      } else if (c.form === 'blank') {
        expect = '空けて おく';
        if (J(cols) !== J(ex)) ng++;
        /* □は本文（3行目）かだんらく（5行目）のはじめの空きマス */
        if (J(c.mark) !== J(c.para ? [4, 0] : [2, 0])) ng++;
        if (cols[c.mark[0]][c.mark[1]] !== '') ng++;
        if (J(q.visual.mark) !== J(c.mark)) ng++;
      } else if (c.form === 'count') {
        const text = KM.genkouSentences[c.sentenceIndex];
        expect = text.length + 'マス';
        if (c.count !== text.length) ng++;
        /* 図の字を右の行から読むと、もとの文になる（1マスに1字） */
        const flat = cols.flat().filter(ch => ch !== '');
        if (flat.join('') !== text || flat.some(ch => ch.length !== 1)) ng++;
        if (!q.text.includes(text)) ng++;
      } else if (c.form === 'rule') {
        const r = KM.genkouRules[c.ruleIndex];
        expect = r && r.ans;
        if (!r || r.form !== c.ruleForm ||
            !choicesFromData(q.choices, r.ans, r.wrongs.map(w => w[0]))) ng++;
        const flat = cols.flat().filter(ch => ch !== '');
        if (r.form === 'gyoutou') {
          /* 行のはじめに「。」がなく、前の字と同じマスの形がある */
          if (cols.some(col => col[0] === '。' || col[0] === '、')) ng++;
          if (!flat.some(ch => ch.length === 2 && ch.endsWith('。'))) ng++;
        } else if (flat.join('') !== r.text) ng++;
      }
    } else if (c.kind === 'hanasu-rule' || c.kind === 'kaku-rule') {
      const rule = (c.kind === 'hanasu-rule' ? HK.rules : KM.rules)[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || !sameSet(q.choices, rule.choices)) ng++;
      expect = rule && rule.choices[rule.answer];
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('話す・聞くメモ／書くメモとよみかえし：答えが検算と合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('話す・聞くメモ／書くメモとよみかえし：問題の種類がそろっている',
    ['hanasu-order', 'hanasu-topic', 'kiku-memo', 'hanasu-voice',
     'hanasu-tsunagu', 'hanasu-check', 'hanasu-rule',
     'kaku-find', 'kaku-order', 'kaku-memo', 'genkou', 'kaku-fix',
     'kaku-check', 'kaku-rule'].every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('国11・国12に指導要領IDが付いている',
    J(kokugo11.youryou) === J(['国A⑴ア', '国A⑴イ', '国A⑴ウ', '国A⑴エ', '国A⑴オ', '国A⑵ア', '国A⑵イ']) &&
    J(kokugo12.youryou) === J(['国B⑴ア', '国B⑴イ', '国B⑴ウ', '国B⑴エ', '国B⑴オ', '国B⑵ア', '国B⑵イ', '国B⑵ウ']));
  t('国11・国12の場面絵がある',
    ['scene-hanasukiku', 'scene-kakumemo'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('国11・国12はわかる3ステップ・たしかめ5問合格4問',
    [kokugo11, kokugo12].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
  /* 動きの演出：メモカードが順に並ぶ／チェックが順につく／原こう用紙の字 */
  const htmlSrc1112 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appSrc1112 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('動きの演出（メモカード・チェック・原こう用紙）がある',
    ['memo', 'genkou'].every(n => appSrc1112.includes("v.type === '" + n + "'")) &&
    ['memo-in', 'memo-check'].every(n =>
      htmlSrc1112.includes('@keyframes ' + n)));
  t('国11・国12のわかる画面に動きのある図がある',
    kokugo11.wakaru.every(w => w.visual && w.visual.type === 'memo') &&
    kokugo11.wakaru[2].visual.mode === 'check' &&
    J(kokugo12.wakaru.map(w => w.visual.type)) === J(['memo', 'genkou', 'memo']) &&
    kokugo12.wakaru[2].visual.mode === 'check');
  /* わかる画面の原こう用紙は見本と一致し、メモの順番が正しい */
  t('わかる画面の原こう用紙が見本どおり',
    J(kokugo12.wakaru[1].visual.cols) === J(ex));
  t('わかる画面のメモの順番が正しい',
    J(kokugo11.wakaru[0].visual.cards.map(c => c.label)) ===
      J(['はじめ', 'つぎ', 'さいご']));
}


/* 国13「読む（せつめい文）」・国14「読む（ものがたり）」の答えを独立に検算。
   本文はオリジナル。答えが本文から一意に決まること
   （問いの文は1つだけ／大事なことばは出現回数で決まる／
   きもちの根拠のことばが本文にある／選択肢の中で条件に
   合うものが1つだけ）を確かめる。感想・音読は自己チェック形式。 */
{
  const ST = box.MarugotoSetsumei, MN = box.MarugotoMonogatari;
  const countIn = (text, word) => text.paras.join('').split(word).length - 1;
  const sentencesOf = text => text.paras.flatMap(p =>
    p.split('。').filter(Boolean).map(s => s + '。'));
  const isToi = s => /でしょうか。$|ですか。$/.test(s);

  /* 本文表そのものの整合 */
  let vocabNg = 0;
  [ST.texts, MN.texts].forEach(list => {
    if (list.length < 8) vocabNg++;
    if (new Set(list.map(x => x.title)).size !== list.length) vocabNg++;
    list.forEach(text => {
      if (text.paras.length !== 3) vocabNg++;
      if (text.paras.join('').length > 210) vocabNg++; /* 1366x768に収まる長さ */
      text.paras.forEach(p => { if (!/。(」)?$/.test(p)) vocabNg++; });
      text.paras.forEach(p => { if (badKanji(p).length) vocabNg++; });
      if (badKanji(text.title).length) vocabNg++;
    });
  });
  ST.texts.forEach(text => {
    /* 問いの文は本文に1つだけ */
    if (sentencesOf(text).filter(isToi).length !== 1) vocabNg++;
    /* 大事なことばは3回以上、まちがいのことばは1回以下 */
    if (countIn(text, text.daiji.word) < 3) vocabNg++;
    text.daiji.wrongs.forEach(w => {
      if (countIn(text, w) > 1 || w === text.daiji.word) vocabNg++;
    });
    [text.kotae, text.detail].forEach(x => {
      if (!x.ans || x.wrongs.length !== 3) vocabNg++;
      if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
      x.wrongs.forEach(w => { if (!w[1]) vocabNg++; });
    });
    if (text.order.parts.length !== 3 ||
        new Set(text.order.parts).size !== 3 ||
        text.order.parts.includes(text.order.extra)) vocabNg++;
  });
  MN.texts.forEach(text => {
    const joined = text.paras.join('');
    /* きもちの根拠のことば・答えのことば・まちがいのことばは本文にある */
    if (!joined.includes(text.kimochi.evidence)) vocabNg++;
    if (!joined.includes(text.kotoba.ans)) vocabNg++;
    text.kotoba.wrongs.forEach(w => { if (!joined.includes(w[0])) vocabNg++; });
    [text.kimochi, text.kotoba, text.detail].forEach(x => {
      if (!x.q || !x.ans || x.wrongs.length !== 3) vocabNg++;
      if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
      x.wrongs.forEach(w => { if (!w[1]) vocabNg++; });
    });
    if (text.scenes.parts.length !== 3 ||
        new Set(text.scenes.parts).size !== 3 ||
        text.scenes.parts.includes(text.scenes.extra)) vocabNg++;
  });
  MN.checks.forEach(x => {
    if (!x.title || x.items.length !== 2 || !x.ans || x.wrongs.length !== 3) vocabNg++;
    if (x.items.includes(x.ans) || x.items.includes('□')) vocabNg++;
    if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
  });
  [ST.rules, MN.rules].forEach(list => {
    if (list.length !== 8) vocabNg++;
    list.forEach(r => {
      if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
      if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
          r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
    });
  });
  t('国13・国14：本文表の整合（問い1つ／大事なことばの回数／きもちの根拠）',
    vocabNg === 0, vocabNg);

  const visualStrings13 = v => {
    if (!v) return [];
    const out = [];
    const walk = x => {
      if (typeof x === 'string') out.push(x);
      else if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') Object.values(x).forEach(walk);
    };
    walk(v);
    return out;
  };
  const sameSet13 = (a, b) => J(a.slice().sort()) === J(b.slice().sort());

  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const rng = M.makeRng(20261225);
  for (let k = 0; k < 8000; k++) {
    const u = k % 2 === 0 ? kokugo13 : kokugo14;
    const q = u.mondai.make(rng, Math.floor(k / 2) % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    visualStrings13(q.visual).forEach(x => { if (badKanji(x).length) ng++; });
    let expect = null;

    if (c.kind === 'setsumei-rule' || c.kind === 'mono-rule') {
      const rule = (c.kind === 'setsumei-rule' ? ST.rules : MN.rules)[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || !sameSet13(q.choices, rule.choices)) ng++;
      expect = rule && rule.choices[rule.answer];
    } else if (c.kind === 'mono-check') {
      const x = MN.checks[c.index];
      expect = x && x.ans;
      if (!x || !choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      /* チェックリストは□のままで、答えが図に出ていない（自己チェック） */
      if (!q.visual || q.visual.type !== 'memo' || q.visual.mode !== 'check' ||
          J(q.visual.items) !== J([...x.items, '□'])) ng++;
    } else {
      const text = (u === kokugo13 ? ST.texts : MN.texts)[c.index];
      if (!text) ng++;
      /* 問題画面の本文は表の本文と一致し、色付け（marks）はない */
      if (!q.visual || q.visual.type !== 'yomu' ||
          q.visual.title !== text.title ||
          J(q.visual.paras) !== J(text.paras) || q.visual.marks) ng++;
      if (c.kind === 'setsumei-toi') {
        const tois = sentencesOf(text).filter(isToi);
        expect = tois[0];
        /* 選択肢はすべて本文の文で、問いの文は1つだけ */
        q.choices.forEach(ch => { if (!sentencesOf(text).includes(ch)) ng++; });
        if (q.choices.filter(isToi).length !== 1) ng++;
      } else if (c.kind === 'setsumei-kotae' || c.kind === 'setsumei-detail') {
        const x = c.kind === 'setsumei-kotae' ? text.kotae : text.detail;
        expect = x.ans;
        if (!choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      } else if (c.kind === 'setsumei-daiji') {
        expect = text.daiji.word;
        /* 出現回数がいちばん多い選択肢は答えだけ */
        const counts = q.choices.map(ch => countIn(text, ch));
        if (Math.max(...counts) !== countIn(text, ans) ||
            counts.filter(n => n === Math.max(...counts)).length !== 1) ng++;
      } else if (c.kind === 'setsumei-order' || c.kind === 'mono-order') {
        const set = c.kind === 'setsumei-order' ? text.order : text.scenes;
        if (c.form === 'order') {
          expect = set.parts.join(' → ');
          q.choices.forEach(ch => {
            if (!sameSet13(ch.split(' → '), set.parts)) ng++;
          });
          if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
        } else {
          expect = set.parts[c.pos];
          if (!sameSet13(q.choices, [...set.parts, set.extra])) ng++;
        }
      } else if (['mono-kimochi', 'mono-kotoba', 'mono-detail'].includes(c.kind)) {
        const x = { 'mono-kimochi': text.kimochi, 'mono-kotoba': text.kotoba,
                    'mono-detail': text.detail }[c.kind];
        expect = x.ans;
        if (!choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
        if (c.kind === 'mono-kimochi' &&
            !text.paras.join('').includes(text.kimochi.evidence)) ng++;
        if (c.kind === 'mono-kotoba' &&
            q.choices.some(ch => !text.paras.join('').includes(ch))) ng++;
      }
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('読む（せつめい文）／読む（ものがたり）：答えが本文と検算に合う（8000問）',
    ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('読む（せつめい文）／読む（ものがたり）：問題の種類がそろっている',
    ['setsumei-toi', 'setsumei-kotae', 'setsumei-daiji', 'setsumei-order',
     'setsumei-detail', 'setsumei-rule',
     'mono-order', 'mono-kimochi', 'mono-kotoba', 'mono-detail',
     'mono-check', 'mono-rule'].every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('国13・国14に指導要領IDが付いている',
    J(kokugo13.youryou) === J(['国C⑴ア', '国C⑴ウ', '国C⑴オ', '国C⑴カ', '国C⑵ア', '国C⑵ウ']) &&
    J(kokugo14.youryou) === J(['国C⑴イ', '国C⑴エ', '国C⑴オ', '国C⑴カ', '国C⑵イ', '国知⑴ク']));
  t('国13・国14の場面絵がある',
    ['scene-setsumei', 'scene-monogatari'].every(n =>
      fs.existsSync(path.join(__dirname, 'assets', 'img', n + '.svg'))));
  t('国13・国14はわかる3ステップ・たしかめ5問合格4問',
    [kokugo13, kokugo14].every(u => u.wakaru && u.wakaru.length === 3 &&
      u.wakaru[0].scene && u.tashikame.count === 5 && u.tashikame.goukaku === 4));
  /* 教科書教材名は参考表示のみで、ページは表示しない（未照合） */
  t('国13・国14の教科書ページは未照合のため表示しない',
    [kokugo13, kokugo14].every(u => u.kyoukasho.page === null && u.kyoukasho.note));
  /* 動きの演出：問い→答えに順に色／場面カードが順に並ぶ */
  const htmlSrc1314 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appSrc1314 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('動きの演出（本文カード・問いと答えの色付け）がある',
    appSrc1314.includes("v.type === 'yomu'") &&
    htmlSrc1314.includes('@keyframes yomu-mark') &&
    ['.yomu-mark.toi', '.yomu-mark.kotae', '.yomu-mark.daiji', '.yomu-mark.kimochi']
      .every(n => htmlSrc1314.includes(n)));
  t('国13・国14のわかる画面に動きのある図がある',
    J(kokugo13.wakaru.map(w => w.visual.type)) === J(['yomu', 'yomu', 'junjo']) &&
    J(kokugo14.wakaru.map(w => w.visual.type)) === J(['yomu', 'junjo', 'memo']) &&
    kokugo14.wakaru[2].visual.mode === 'check');
  /* わかる画面の色付けは本文の中のことばで、問い→答えの順 */
  t('わかる画面の問いと答えの色付けが本文と合う',
    J(kokugo13.wakaru[0].visual.marks.map(m => m.kind)) === J(['toi', 'kotae']) &&
    kokugo13.wakaru[0].visual.marks.every(m =>
      kokugo13.wakaru[0].visual.paras.join('').includes(m.text)) &&
    kokugo13.wakaru[1].visual.marks.every(m =>
      kokugo13.wakaru[1].visual.paras.join('').split(m.text).length - 1 >= 3) &&
    kokugo14.wakaru[0].visual.marks.every(m =>
      kokugo14.wakaru[0].visual.paras.join('').includes(m.text)));
  /* わかる画面の場面カードの順番が本文の順番と合う */
  t('わかる画面の場面カードの順番が正しい',
    J(kokugo14.wakaru[1].visual.steps) === J(MN.texts[0].scenes.parts));
}



/* 国15「読書のきろく」の答えを独立に検算。
   設計は「読んだ本の記録カード（自己申告、記録のみ）」のため、
   自分の本の題名や名前を入力・保存する形にはしない。答えが
   1つに決まる部分（本のえらび方・きろくカードに書くこと・
   たなのなかま分け・しょうかいのじゅんじょ・図書室のつかい方）
   だけを問題にし、自分の読書の見直しは自己チェック形式。
   あいことばは39字（下のあいことば検査）。 */
{
  const DK = box.MarugotoDokusho;

  /* 表そのものの整合 */
  let vocabNg = 0;
  [DK.erabu, DK.card, DK.nakama, DK.shoukai, DK.toshoshitsu, DK.checks]
    .forEach(list => { if (list.length < 8) vocabNg++; });
  [DK.erabu, DK.card, DK.nakama, DK.toshoshitsu].forEach(list => {
    list.forEach(x => {
      if (!x.ans || x.wrongs.length !== 3) vocabNg++;
      if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
      x.wrongs.forEach(w => { if (!w[1] || w[0] === x.ans) vocabNg++; });
      if (!x.hint || !x.explain) vocabNg++;
    });
  });
  DK.card.forEach(x => {
    if (!x.book || !x.ask) vocabNg++;
    /* だい名を問うとき、答えは本の題名そのもの */
    if (x.ask === 'だい名' && x.book !== '「' + x.ans + '」') vocabNg++;
  });
  DK.nakama.forEach(x => {
    if (x.shelf.length !== 3 || new Set(x.shelf).size !== 3) vocabNg++;
    if (x.shelf.includes(x.ans)) vocabNg++; /* 答えはたなにまだない本 */
    x.wrongs.forEach(w => { if (x.shelf.includes(w[0])) vocabNg++; });
    if (!x.cat) vocabNg++;
  });
  DK.shoukai.forEach(x => {
    if (x.parts.length !== 3 || new Set(x.parts).size !== 3) vocabNg++;
    if (x.parts.includes(x.extra)) vocabNg++;
    /* しょうかいは「だい名→おもしろかったところ→わけ」の順 */
    if (!x.parts[0].startsWith('だい名は')) vocabNg++;
  });
  DK.checks.forEach(x => {
    if (!x.title || x.items.length !== 2 || !x.ans || x.wrongs.length !== 3) vocabNg++;
    if (x.items.includes(x.ans) || x.items.includes('□')) vocabNg++;
    if (new Set([x.ans, ...x.wrongs.map(w => w[0])]).size !== 4) vocabNg++;
  });
  if (DK.rules.length !== 8) vocabNg++;
  DK.rules.forEach(r => {
    if (r.choices.length < 2 || new Set(r.choices).size !== r.choices.length || !(r.answer >= 0 && r.answer < r.choices.length)) vocabNg++;
    if (r.machigai.length !== r.choices.length || r.machigai[r.answer] !== '' ||
        r.machigai.some((m, i) => i !== r.answer && !m)) vocabNg++;
  });
  /* 個人情報を記録に残さない：自分の名前を書く欄・入力の指示がない */
  const dokushoText = J([DK, kokugo15.wakaru, kokugo15.machigai]);
  if (dokushoText.includes('自分の 名前') || dokushoText.includes('名前を 入力')) vocabNg++;
  if (kokugo15.wakaru[1].visual.cards.some(c => c.label === '名前')) vocabNg++;
  t('国15：場面表・きろくカード・たな・しょうかいの整合（個人情報なし）',
    vocabNg === 0, vocabNg);

  const visualStrings15 = v => {
    if (!v) return [];
    const out = [];
    const walk = x => {
      if (typeof x === 'string') out.push(x);
      else if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') Object.values(x).forEach(walk);
    };
    walk(v);
    return out;
  };
  const sameSet15 = (a, b) => J(a.slice().sort()) === J(b.slice().sort());
  const lists15 = {
    'dokusho-erabu': DK.erabu, 'dokusho-card': DK.card,
    'dokusho-nakama': DK.nakama, 'dokusho-toshoshitsu': DK.toshoshitsu
  };

  let ng = 0, checked = 0;
  const kindsSeen = new Set();
  const rng = M.makeRng(20261226);
  for (let k = 0; k < 8000; k++) {
    const q = kokugo15.mondai.make(rng, k % 4, 'renshu');
    const c = q.check || {}, ans = q.choices[q.answer];
    kindsSeen.add(c.kind);
    visualStrings15(q.visual).forEach(x => { if (badKanji(x).length) ng++; });
    let expect = null;

    if (c.kind === 'dokusho-rule') {
      const rule = DK.rules[c.ruleIndex];
      if (!rule || rule.q !== c.q) ng++;
      if (!rule || !sameSet15(q.choices, rule.choices)) ng++;
      expect = rule && rule.choices[rule.answer];
    } else if (c.kind === 'dokusho-check') {
      const x = DK.checks[c.index];
      expect = x && x.ans;
      if (!x || !choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      /* チェックリストは□のままで、答えが図に出ていない（自己チェック） */
      if (!q.visual || q.visual.type !== 'memo' || q.visual.mode !== 'check' ||
          J(q.visual.items) !== J([...x.items, '□'])) ng++;
    } else if (c.kind === 'dokusho-shoukai') {
      const set = DK.shoukai[c.index];
      if (!set) ng++;
      /* 混ぜたカードは破線で、そのまま正しい順には並んでいない */
      if (!q.visual || q.visual.type !== 'memo' || !q.visual.shuffled ||
          !sameSet15(q.visual.cards.map(cd => cd.text), set.parts) ||
          J(q.visual.cards.map(cd => cd.text)) === J(set.parts)) ng++;
      if (c.form === 'order') {
        expect = set.parts.join(' → ');
        q.choices.forEach(ch => {
          if (!sameSet15(ch.split(' → '), set.parts)) ng++;
        });
        if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      } else {
        expect = set.parts[c.pos];
        if (!sameSet15(q.choices, [...set.parts, set.extra])) ng++;
      }
    } else if (lists15[c.kind]) {
      const x = lists15[c.kind][c.index];
      expect = x && x.ans;
      if (!x || !choicesFromData(q.choices, x.ans, x.wrongs.map(w => w[0]))) ng++;
      if (q.choices.filter(ch => ch === expect).length !== 1) ng++;
      if (c.kind === 'dokusho-card') {
        /* きろくカードの図は、だい名と□の欄だけ（答えは出ていない） */
        if (!q.visual || q.visual.type !== 'memo' ||
            J(q.visual.cards) !== J([
              { label: 'だい名', text: x.book },
              { label: x.ask, text: '□' }])) ng++;
        if (visualStrings15(q.visual).includes(x.ans) && x.ask !== 'だい名') ng++;
      } else if (c.kind === 'dokusho-nakama') {
        /* たなの図は、ならんだ本と□だけ（答えの本は出ていない） */
        if (!q.visual || q.visual.type !== 'shelf' ||
            J(q.visual.books) !== J([...x.shelf, '□'])) ng++;
        if (visualStrings15(q.visual).includes(x.ans)) ng++;
      } else {
        if (!q.visual || q.visual.type !== 'blocks' ||
            q.visual.text !== x.scene) ng++;
      }
    }
    checked++;
    if (expect === null || ans !== expect) {
      ng++; if (ng <= 3) console.log('  検算ちがい', q.text, ans, expect, c);
    }
  }
  t('読書のきろく：答えが検算に合う（8000問）', ng === 0,
    `${checked}問中 ${ng}問ちがい`);
  t('読書のきろく：問題の種類がそろっている',
    ['dokusho-erabu', 'dokusho-card', 'dokusho-shoukai', 'dokusho-toshoshitsu',
     'dokusho-nakama', 'dokusho-check', 'dokusho-rule']
      .every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  t('国15に指導要領IDが付いている',
    J(kokugo15.youryou) === J(['国知⑶エ']));
  t('国15の場面絵がある',
    fs.existsSync(path.join(__dirname, 'assets', 'img', 'scene-dokusho.svg')));
  t('国15はわかる3ステップ・たしかめ5問合格4問',
    kokugo15.wakaru && kokugo15.wakaru.length === 3 &&
    kokugo15.wakaru[0].scene === 'scene-dokusho' &&
    kokugo15.tashikame.count === 5 && kokugo15.tashikame.goukaku === 4);
  t('国15の教科書ページは未照合のため表示しない',
    kokugo15.kyoukasho.page === null && !!kokugo15.kyoukasho.note);
  /* 漢字160字（国10）を含め32単元すべて遊べる */
  t('32単元すべてready（漢字160字を含む）',
    UNITS.filter(u => u.ready).length === 32);
  /* 動きの演出：本がたなに並ぶ／きろくカードが順に埋まる／しょうかいの順 */
  const htmlSrc15 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appSrc15 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('動きの演出（本のたな・きろくカード）がある',
    appSrc15.includes("v.type === 'shelf'") &&
    htmlSrc15.includes('@keyframes shelf-in') &&
    htmlSrc15.includes('.shelf-in'));
  t('国15のわかる画面に動きのある図がある',
    J(kokugo15.wakaru.map(w => w.visual.type)) === J(['shelf', 'memo', 'junjo']) &&
    kokugo15.wakaru[0].visual.books.length >= 5 &&
    J(kokugo15.wakaru[1].visual.cards.map(cd => cd.label)) ===
      J(['だい名', '書いた人', 'おもしろかったところ', '思ったこと']));
}



/* ---------- 国10 かん字（2年の160字） ---------- */
{
  const kata2hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  t('漢字：160字がもれなく・重なりなく入っている',
    K.entries.length === 160 &&
    J(K.entries.map(e => e.ch).sort()) === J([...K.g2].sort()) &&
    new Set(K.entries.map(e => e.ch)).size === 160);
  t('漢字：まとまりは10字×16組で160字を分ける（学期の目安50・60・50字）',
    K.groups.length === 16 &&
    K.groups.every(gr => [...gr.chars].length === 10) &&
    K.groups.map(gr => gr.chars).join('') === K.g2 &&
    [1, 2, 3].map(term => K.groups.filter(gr => gr.term === term)
      .reduce((a, gr) => a + [...gr.chars].length, 0)).join(',') === '50,60,50');
  const exTotal = K.entries.reduce((a, e) => a + e.ex.length, 0);
  t('漢字：例文は499文、各字3文以上',
    exTotal === 499 && K.entries.every(e => e.ex.length >= 3), exTotal);
  const g1set = new Set([...K.g1]);
  let exBad = [];
  K.entries.forEach(e => e.ex.forEach(x => {
    const sent = x.a + x.w + x.b;
    badKanji(sent).forEach(c => exBad.push(e.ch + ':' + sent + ':' + c));
    if (!x.w.includes(e.ch)) exBad.push(e.ch + ':対象なし ' + x.w);
    [...(x.a + x.b)].forEach(c => {
      if (/\p{Script=Han}/u.test(c) && !g1set.has(c)) exBad.push(e.ch + ':外に2年漢字 ' + sent);
    });
  }));
  t('漢字：例文に3年以上の漢字がなく、対象の字を含み、外は1年漢字だけ',
    exBad.length === 0, exBad.slice(0, 5));
  t('漢字：すべての字に音読みか訓読みがある',
    K.entries.every(e => e.on.length + e.kun.length >= 1));
  /* 例文の読みが音訓表と合うか（連濁・促音・特別な読みを許す） */
  const SPECIAL_WORDS = ['明日', '今日', '時計', '兄さん', '姉さん', '父さん', '母さん', '合図'];
  const variants = r => {
    const v = [r];
    const dak = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
    const han = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };
    if (dak[r[0]]) v.push(dak[r[0]] + r.slice(1));
    if (han[r[0]]) v.push(han[r[0]] + r.slice(1));
    Object.keys(dak).forEach(k => { if (dak[k] === r[0]) v.push(k + r.slice(1)); });
    Object.keys(han).forEach(k => { if (han[k] === r[0]) v.push(k + r.slice(1)); });
    if (r.length > 1 && 'つちくき'.includes(r[r.length - 1])) v.push(r.slice(0, -1) + 'っ');
    return v;
  };
  const segOf = (e, x) => {
    const plain = x.r.replace(/・/g, '');
    const kanjis = [...x.w].filter(c => /\p{Script=Han}/u.test(c));
    const parts = x.r.split('・');
    if (parts.length === kanjis.length && kanjis.length > 1) return parts[kanjis.indexOf(e.ch)];
    const m = x.w.match(/^(\p{Script=Han})([ぁ-ん]+)$/u);
    if (m && m[1] === e.ch && plain.endsWith(m[2])) return plain.slice(0, plain.length - m[2].length);
    if (x.w === e.ch) return plain;
    return null;
  };
  const hasReadingT = (e, seg, loose) => {
    if (!seg) return false;
    const vars = variants(seg);
    return e.on.map(kata2hira).some(r => vars.includes(r)) ||
      e.kun.some(r => vars.some(v => r === v || r.startsWith(v) ||
        /* 連用形（思う→思い出のおもい等）は例文の読み検算だけ許す */
        (loose && v.length >= 2 && r.startsWith(v.slice(0, -1)))));
  };
  let readBad = [];
  K.entries.forEach(e => e.ex.forEach(x => {
    if (SPECIAL_WORDS.includes(x.w)) return;
    const seg = segOf(e, x);
    if (!seg || !hasReadingT(e, seg, true)) readBad.push(e.ch + ' ' + x.w + '=' + x.r);
  }));
  t('漢字：例文の読みが音訓表と合う（特別な読み8語を除く）',
    readBad.length === 0, readBad.slice(0, 8));

  /* 問題の答えを独立に検算（8000問） */
  const rng = M.makeRng(20261219);
  const kindsSeen = new Set();
  let ng = 0, checked = 0;
  for (let k = 0; k < 8000; k++) {
    const level = k % 4, mode = ['yatte', 'renshu', 'tashikame'][k % 3];
    const group = k % 17; /* 0=ぜんぶ、1〜16=まとまり */
    const q = kokugo10.mondai.make(rng, level, mode, group);
    const c = q.check;
    kindsSeen.add(c.kind);
    checked++;
    const e = K.byChar[c.ch];
    if (!e) { ng++; continue; }
    if (group >= 1 && !K.groups[group - 1].chars.includes(c.ch)) ng++;
    if (c.kind === 'trace') {
      if (!q.trace || q.trace.ch !== c.ch) ng++;
      if (mode === 'tashikame' && level >= 2 && q.trace.guide !== 'none') ng++;
      if (mode === 'yatte' && q.trace.guide !== 'strong') ng++;
      continue;
    }
    const ans = q.choices[q.answer];
    if (c.kind === 'yomi-bun' || c.kind === 'jukugo-yomi') {
      if (ans !== c.reading) ng++;
      if (!e.ex.some(x => x.w === c.word && x.r.replace(/・/g, '') === c.reading)) ng++;
    } else if (c.kind === 'kanji-erabu' || c.kind === 'jukugo-kanji') {
      if (ans !== c.ch) ng++;
      q.choices.forEach(ch => {
        if (ch !== c.ch && hasReadingT(K.byChar[ch], c.seg)) ng++;
      });
    } else if (c.kind === 'okurigana') {
      if (ans !== c.word) ng++;
      if (!e.kun.includes(c.reading)) ng++;
      q.choices.forEach(w => {
        if (w !== c.word && e.kun.includes(c.reading) && w === c.word) ng++;
      });
    } else if (c.kind === 'on-kun') {
      const valid = c.askOn ? e.on.map(kata2hira) : e.kun;
      const other = c.askOn ? e.kun : e.on.map(kata2hira);
      if (!valid.includes(ans)) ng++;
      q.choices.forEach(r => { if (r !== ans && valid.includes(r)) ng++; });
      if (other.includes(ans) && !valid.includes(ans)) ng++;
    }
  }
  t('漢字：読み・送りがな・熟語・音訓・なぞりの答えが検算に合う（8000問）',
    ng === 0, `${checked}問中 ${ng}問ちがい`);
  t('漢字：問題の種類がそろっている',
    ['yomi-bun', 'kanji-erabu', 'okurigana', 'jukugo-yomi', 'jukugo-kanji', 'on-kun', 'trace']
      .every(k2 => kindsSeen.has(k2)), [...kindsSeen]);
  {
    /* 「十」の形の字で、なぞり判定をためす */
    const N = M.TRACE_N, glyph = new Array(N * N).fill(0);
    for (let y = 8; y <= 60; y++) for (let x = 32; x <= 35; x++) glyph[y * N + x] = 1;
    for (let x = 8; x <= 60; x++) for (let y = 32; y <= 35; y++) glyph[y * N + x] = 1;
    const line = (x0, y0, x1, y1) => { const a = []; for (let k = 0; k <= 40; k++) a.push({ x: x0 + (x1 - x0) * k / 40, y: y0 + (y1 - y0) * k / 40 }); return a; };
    const judge = st => M.judgeTraceCells(glyph, M.traceTouchedCells(st), st.length);
    const good = judge([line(45, 170, 300, 170), line(170, 45, 170, 300)]);
    const shifted = judge([line(45, 176, 300, 176), line(176, 45, 176, 300)]);
    const half = judge([line(45, 170, 300, 170)]);
    const zig = []; for (let y = 20; y < 330; y += 25) zig.push(line(10, y, 330, y + 12));
    const zigzag = judge(zig);
    const fill = []; for (let y = 20; y < 330; y += 8) fill.push(line(10, y, 330, y));
    t('漢字：なぞり判定（字の上を2画なぞると合格・少しずれても合格）', good.ok && shifted.ok, JSON.stringify([good, shifted]));
    t('漢字：なぞり判定（半分だけ・ぐるぐる・ぬりつぶしは不合格）',
      !half.ok && !judge(zig).ok && !judge(fill).ok && !zigzag.ok, JSON.stringify([half, zigzag]));
  }
  t('国10に指導要領IDが付いている',
    J(kokugo10.youryou) === J(['国知⑴エ', '国知⑶ウ', '国知⑴ア']));
  t('国10の場面絵がある',
    fs.existsSync(path.join(__dirname, 'assets', 'img', 'scene-kanji.svg')));
  t('国10はわかる3ステップ・たしかめ5問合格4問',
    kokugo10.wakaru && kokugo10.wakaru.length === 3 &&
    kokugo10.wakaru[0].scene === 'scene-kanji' &&
    kokugo10.wakaru.every(w => w.visual && w.visual.type === 'kanji') &&
    kokugo10.tashikame.count === 5 && kokugo10.tashikame.goukaku === 4);
  /* あいことば：漢字単元の クリア回数も 1単元分として往復する（39字） */
  const stK = M.newState(3);
  stK.units['kokugo-10'] = { level: 3, tashikame: 3, clears: 7, cleared: true };
  const codeK = M.akEncode(stK, 3);
  t('漢字：あいことば39字で漢字単元のクリア回数が往復する',
    Array.from(codeK).length === 39 &&
    M.akDecode(codeK, 3).st.units['kokugo-10'].clears === 7);
}


/* ---------- あいことば ---------- */
{
  /* あいことばに 入るのは、たね・32の しまの クリア回数・2つの 回数だけ
     （レベル・たしかめ・デッキは この たんまつだけ） */
  const recOf = st => J({ seed: st.seed, clears: M.UNIT_ORDER.map(id => st.units[id].clears),
    perfect: st.perfect, wins: st.wins, pass: st.pass, gift: st.gift });
  const rich = M.newState(17);
  rich.seed = 0xabcde;
  M.UNIT_ORDER.forEach((id, i) => {
    const clears = i % 16;
    rich.units[id] = { level: i % 4, tashikame: clears ? 3 : 0, clears, cleared: clears > 0 };
  });
  rich.perfect = 31; rich.wins = 17; rich.pass = 127; rich.gift = true;
  const code = M.akEncode(rich, 17);
  t('あいことばは39字', Array.from(code).length === 39 && M.AK_LEN === 39, M.akGroups(code));
  t('あいことばの先頭は「ま」（アプリの印）', code[0] === 'ま');
  t('使う字は32字のひらがなだけ',
    Array.from(code).every(c => M.AK.includes(c)) && new Set(M.AK).size === 32);
  const back = M.akDecode(code, 17);
  t('あいことば→もとに戻る（たね・クリア回数・回数・まちがえて ごうかく・プレゼント）', !back.error && recOf(back.st) === recOf(rich) && !back.old);
  const plain = M.newState(4); plain.pass = 5;
  const backP = M.akDecode(M.akEncode(plain, 4), 4);
  t('あいことば：プレゼント なし・ごうかく5回も もとに 戻る', !backP.error && backP.st.pass === 5 && backP.st.gift === false);
  /* 旧版38字（版数3）：まちがえて ごうかくは 0回・プレゼント なし。カードは そのまま */
  const old3 = M.akDecode('ませとはすせあせほくいそこいきとおほまぬしきとちうつのつぬおはえてきすつほな', 9);
  t('あいことば：旧版38字（版数3）も 読めて、もって いた カードが かわらない',
    !old3.error && !old3.old && old3.st.seed === 0x12345 && old3.st.units['kokugo-03'].clears === 2 &&
    old3.st.perfect === 3 && old3.st.wins === 4 && old3.st.pass === 0 && old3.st.gift === false &&
    J(M.ownedCards(old3.st)) === J([9, 12, 291, 292]) &&
    !!M.akDecode('ませとはすせあせほくいそこいきとおほまぬしきとちうつのつぬおはえてきすつほな', 10).error, J(old3));
  t('あいことば：旧版38字の 1字 まちがいも なおして 読む',
    !M.akDecodeFix('ませとはすせあせほくいそこいきとおほまぬしきとちうつのつぬおはえてきすつほか', 9).error ||
    !M.akDecodeFix('ませとはすせあせほくいそこいきとおほまぬしきとちうつのつぬおはえてきすつほ', 9).error);
  t('あいことばには レベルを 入れない（この たんまつだけ）',
    M.UNIT_ORDER.every(id => back.st.units[id].level === 0));
  t('空白・カタカナまじりでも読める',
    recOf(M.akDecode(M.akGroups(code).replace(/[あ-み]/g,
      c => String.fromCharCode(c.charCodeAt(0) + 0x60)), 17).st) === recOf(rich));
  let numNg = 0;
  for (let n = 1; n <= 50; n++) if (n !== 17 && !M.akDecode(code, n).error) numNg++;
  t('ちがう出席番号では開けない（1〜50全部）', numNg === 0, numNg);
  let typoOk = 0, typoAll = 0;
  const cs = Array.from(code);
  for (let i = 1; i < 38; i++) for (const c of M.AK) {
    if (c === cs[i]) continue;
    const x = cs.slice(); x[i] = c; typoAll++;
    if (!M.akDecode(x.join(''), 17).error) typoOk++;
  }
  t('1字まちがえたらほぼ開けない', typoOk === 0, `${typoOk}/${typoAll}`);
  t('まなびじま等のあいことば（先頭ちがい）→ app',
    M.akDecode('あ' + code.slice(1), 17).error === 'app');
  t('字の数がちがう → len', M.akDecode(code.slice(0, 30), 17).error === 'len');
  t('ない字 → char', M.akDecode(code.slice(0, 5) + 'ん' + code.slice(6), 17).error === 'char');
  const rng = M.makeRng(42);
  let rnd = 0;
  for (let k = 0; k < 300; k++) {
    const st = M.newState(1 + rng.int(50));
    M.UNIT_ORDER.forEach(id => {
      const clears = rng.int(3) === 0 ? rng.int(16) : 0;
      st.units[id] = { level: rng.int(4), tashikame: clears ? 3 : rng.int(3), clears, cleared: clears > 0 };
    });
    st.perfect = rng.int(32); st.wins = rng.int(32);
    if (recOf(M.akDecode(M.akEncode(st, st.num), st.num).st) !== recOf(st)) rnd++;
  }
  t('ばらばらの記録300こ、全部戻る', rnd === 0, rnd);
  const fresh = M.newState(1);
  t('はじめの記録も戻る', recOf(M.akDecode(M.akEncode(fresh, 1), 1).st) === recOf(fresh));
  t('クリア回数は15・回数は31で とまる',
    M.CLEAR_MAX === 15 && M.COUNTER_MAX === 31 &&
    M.akDecode(M.akEncode(Object.assign(M.newState(2), { perfect: 99, wins: 40 }), 2), 2).st.perfect === 31);
}

/* ---------- 素材・ファイル ---------- */
{
  const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const allSrc = ['app.js', 'index.html', 'data/kokugo.js', 'data/sansu.js']
    .map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  /* コードから 読みこむ 絵・アイコンの 名前を 集める */
  const usedImg = new Set([
    ...[...allSrc.matchAll(/img\('([a-z0-9-]+)'/g)].map(m => m[1]),
    ...[...allSrc.matchAll(/scene:\s*'([a-z0-9-]+)'/g)].map(m => m[1]),
    ...[...allSrc.matchAll(/assets\/img\/([a-z0-9-]+)\.svg/g)].map(m => m[1]),
    ...[...allSrc.matchAll(/sprite\('([a-z]+)'/g)].map(m => m[1] === 'islands' ? 'rpg-islands-cut' : 'rpg-' + m[1])
  ]);
  const usedIc = new Set([
    ...[...appSrc.matchAll(/icon\('([a-z-]+)'/g)].map(m => m[1]),
    ...[...appSrc.matchAll(/'(music(?:-off)?)'/g)].map(m => m[1])
  ]);
  const haveImg = fs.readdirSync(path.join(__dirname, 'assets', 'img')).map(f => f.replace(/\.svg$/, ''));
  const haveIc = fs.readdirSync(path.join(__dirname, 'assets', 'icons')).map(f => f.replace(/\.svg$/, ''));
  const miss = [...usedImg].filter(n => !haveImg.includes(n));
  t('使う絵が全部 assets/img にある', miss.length === 0, miss);
  const missIc = [...usedIc].filter(n => !haveIc.includes(n));
  t('使うアイコンが全部 assets/icons にある', missIc.length === 0, missIc);
  const extra = haveImg.filter(n => !usedImg.has(n)).concat(haveIc.filter(n => !usedIc.has(n)));
  t('つかわない 素材ファイルを のこさない', extra.length === 0, extra);
  const readme = fs.readFileSync(path.join(__dirname, 'assets', 'README.txt'), 'utf8');
  const notListed = haveImg.concat(haveIc).filter(n => !readme.includes(n));
  t('assets の ファイルは 全部 README.txt に 出典を 書く', notListed.length === 0, notListed);
  const ghost = [...readme.matchAll(/\b([a-z0-9-]+)\.svg/g)].map(m => m[1])
    .filter(n => !haveImg.includes(n) && !haveIc.includes(n));
  t('README.txt に ない ファイルを 書かない', ghost.length === 0, ghost);
  t('lib/qrcode.js がある', fs.existsSync(path.join(__dirname, 'lib', 'qrcode.js')));
  t('assets/README.txt がある', fs.existsSync(path.join(__dirname, 'assets', 'README.txt')));
}

/* ---------- 位の表記・筆算の横線（2026-12-19 指摘） ---------- */
{
  const src = ['data/sansu.js', 'data/kokugo.js', 'app.js']
    .map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  t('位は漢数字で書く（1のくらい等がない）', !/(^|[^0-9])(100|10|1)の ?くらい/.test(src));
  t('位ラベルは百のくらい・十のくらい・一のくらい',
    src.includes("'百のくらい', '十のくらい', '一のくらい'"));
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  t('筆算の横線は演算記号の下まで引く（左余白なし）',
    /\.hs-line \{[^}]*margin: 2px 0 4px 0;/.test(html) &&
    /\.question \.hs-line \{ margin-left: 0; \}/.test(html));
}

/* ---------- 先生機能は とりはずした（ほかの アプリへの リンクも 出さない） ---------- */
{
  const appSrc2 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const html2 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const dataSrc2 = ['data/kokugo.js', 'data/sansu.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('');
  t('先生機能：先生の がめん・数字・設定コード・提示・印刷・クラス一覧は 入っていない',
    !/teacher|先生の がめん|askTeacherPin|#s=|viewPresent|printSheetHtml|parseClass|classCsv/.test(appSrc2.replace(/localStorage\.removeItem\('ninen-marugoto-teacher-v1'\)/, '')) &&
    !/teacher|present-|print-|@media print/.test(html2) &&
    M.defaultTeacher === undefined && M.parseClass === undefined && M.makePrintQuestions === undefined);
  t('先生機能：のこって いた 先生の 設定は けす（この 端末に のこさない）',
    appSrc2.includes("localStorage.removeItem('ninen-marugoto-teacher-v1')") &&
    appSrc2.includes("localStorage.removeItem('ninen-marugoto-pinlock-v1')"));
  t('リンク：ほかの アプリへ うつる リンクは 1つも ない',
    !/<a\s|href=|window\.open|location\.assign|location\.href\s*=[^=]/.test(appSrc2) &&
    !/<a\s|href=/.test(html2.replace(/<link [^>]*>/g, '')) &&
    !/links:|path: '\.\.\//.test(dataSrc2) && UNITS.every(u => u.links === undefined));
  t('単元：32単元 ぜんぶ ひらいて いて、地図の ならびは きまった 順',
    UNITS.every(u => M.isUnitOpen(u)) &&
    M.orderedUnits('sansu').map(u => u.id).join() === UNITS.filter(u => u.subject === 'sansu').map(u => u.id).join() &&
    M.orderedUnits('kokugo').length === 15 && M.orderedUnits('sansu').length === 17);
  t('問題数：やってみる3・れんしゅう10・さいごの チャレンジ5',
    M.sessionCount('yatte') === 3 && M.sessionCount('renshu') === 10 && M.sessionCount('tashikame') === 5);
  t('合格ラインは8割（5問→4問、10問→8問）',
    M.passCount(5) === 4 && M.passCount(10) === 8);
  t('あいことばの 記録順は 32単元の ままで かわらない',
    M.UNIT_ORDER[15] === 'sansu-01' && M.UNIT_ORDER.length === 32);
  t('時間の 制限は ない', !/q-timer|timeLimit/.test(appSrc2));
  t('読み上げ機能は入っていない', !/speechSynthesis/.test(appSrc2));
}


/* ---------- ドット絵の島（島・守り手・特別メダル） ---------- */
{
  t('島：32島・32ボスがそろい、名前が重ならない',
    M.RPG.length === 32 &&
    [0, 1].every(col => new Set(M.RPG.map(r => r[col])).size === 32) &&
    M.UNIT_ORDER.every(id => M.rpgOf(id) && M.rpgOf(id).island && M.rpgOf(id).boss));
  t('島：スプライトシート（島・まもり手）がある',
    ['rpg-islands-cut.svg', 'rpg-bosses.svg']
      .every(f => fs.existsSync(path.join(__dirname, 'assets', 'img', f))));
  t('島：ボス戦は全問正解だけクリア（1問まちがえたら失敗）',
    M.bossClear(5, 5) && M.bossClear(10, 10) &&
    !M.bossClear(4, 5) && !M.bossClear(9, 10) && !M.bossClear(0, 5));
  t('島：ボス戦は少し難しめ（レベル+1、上限3・下限1）',
    M.bossLevel(0) === 1 && M.bossLevel(1) === 2 && M.bossLevel(2) === 3 && M.bossLevel(3) === 3);
  /* 旧版32字（版数1）の読み込み：満点＝1回 クリア */
  const old = M.akDecode('まこうまおこぬうみにとなそとままきはおへぬにうたひにきあへてねく', 7);
  t('島：旧あいことば32字も読める（満点は 1回 クリア）',
    !old.error && old.old === 1 &&
    J(old.st.units['kokugo-01']) === J({ level: 2, tashikame: 3, clears: 1, cleared: true }) &&
    J(old.st.units['sansu-17']) === J({ level: 1, tashikame: 2, clears: 0, cleared: false }) &&
    M.clearedCount(old.st) === 1);
  /* 旧版39字（版数2・勇者つき）の読み込み：クリアした しまは 1回 クリア */
  const old2 = M.akDecode('まえけひしほあへせはのすこそはのくそいほちほけうたはうせへひすのこへひけちなつ', 12);
  t('島：旧あいことば39字も読める（クリアした しまは 1回 クリア・勇者は つかわない）',
    !old2.error && old2.old === 2 && M.clearedCount(old2.st) === 11 &&
    old2.st.units['kokugo-01'].clears === 1 && old2.st.units['kokugo-02'].clears === 0 &&
    !('hero' in old2.st) && Array.from(M.akEncode(old2.st, 12)).length === 39);
  t('島：旧あいことば39字は ちがう 番号では 開けない',
    !!M.akDecode('まえけひしほあへせはのすこそはのくそいほちほけうたはうせへひすのこへひけちなつ', 13).error);
  const appSrc3 = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const html3 = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  t('島：メダルは島ごとに違う特別メダル32種（名前が重ならない）',
    new Set(M.UNIT_ORDER.map(id => M.rpgOf(id).medal)).size === 32 &&
    M.UNIT_ORDER.every(id => /の メダル$/.test(M.rpgOf(id).medal)) &&
    fs.existsSync(path.join(__dirname, 'assets', 'img', 'pixel-medals.svg')) &&
    appSrc3.includes('pixel-medals.svg') && !appSrc3.includes('金メダル'));
  t('島：RPG風の言い方（勇者・成長・装備・ボス戦）は子ども画面にない',
    !/ゆうしゃ|せいちょう|そうび|ボスせん/.test(appSrc3));
  t('島：勇者・自分の島（見た目の育成）は なくした',
    !/function (viewHeroSelect|viewOwnIsland|startIslandLife|heroSprite)\b/.test(appSrc3) &&
    !appSrc3.includes("'#/island'") && !html3.includes('.own-island') &&
    !fs.existsSync(path.join(__dirname, 'assets', 'img', 'rpg-heroes.svg')) &&
    !fs.existsSync(path.join(__dirname, 'assets', 'img', 'rpg-own-island-base.svg')));
  t('ドット絵：全画像が小さいドット絵素材で、pixelated表示する',
    html3.includes('image-rendering: pixelated') &&
    fs.readdirSync(path.join(__dirname, 'assets', 'img'))
      .filter(f => f.endsWith('.svg')).every(f => {
        const head = fs.readFileSync(path.join(__dirname, 'assets', 'img', f), 'utf8').slice(0, 160);
        const m = head.match(/width="(\d+)"/);
        return m && +m[1] <= 512;
      }));
  t('島：あいことば表示に「自由帳などにメモをしてね」がある',
    M.plainText(appSrc3).includes('自由帳などにメモをしてね'));
  t('島：あいことば入力はタッチキーボードつき',
    appSrc3.includes('ak-keyboard') && appSrc3.includes('data-ak') &&
    html3.includes('.ak-keyboard'));
  t('島：地図・メダル一覧・ボス戦の画面がある',
    ['viewRpgMap', 'viewMedals', 'viewBossIntro']
      .every(f => appSrc3.includes('function ' + f)));
  t('島：地図は海の絵の上に島が浮かぶ（タイルなし・国語/算数の海・まん中は カードの ひろば）',
    ['rpg-sea.svg', 'rpg-islands-cut.svg']
      .every(f => fs.existsSync(path.join(__dirname, 'assets', 'img', f))) &&
    html3.includes('rpg-sea.svg') && appSrc3.includes('map-plaza') &&
    appSrc3.includes('sea-island') && appSrc3.includes('こくごの うみ') &&
    appSrc3.includes('さんすうの うみ') && !appSrc3.includes('island-tile'));
  t('島：地図の島の置き場所は国語15・算数17',
    (appSrc3.match(/\[\d+(\.\d+)?, \d+(\.\d+)?\]/g) || []).length >= 32 &&
    appSrc3.includes('MAP_SPOTS'));
  /* 段階6仕上げ：あいことば表示のふりがなとモーダルの重なり */
  t('仕上げ：あいことば表示の「自由帳」はふりがな付きで出る（記法がそのまま出ない）',
    appSrc3.includes("esc('{自由帳|じゆうちょう}などにメモをしてね。')") &&
    M.rubyHtml('{自由帳|じゆうちょう}などにメモをしてね。')
      .includes('<ruby>自由帳<rt>じゆうちょう</rt></ruby>'));
  t('仕上げ：モーダルは 画面の いちばん 前に 出る',
    /\.modal-wrap \{[^}]*z-index: 200/.test(html3));
  t('仕上げ：QRの#k=で開いてもあいことば入力画面が消えない',
    appSrc3.includes("history.replaceState(null, '', location.pathname + location.search + '#/')"));
  t('仕上げ：網羅表COVERAGE.mdがあり、全項目が載っている',
    fs.existsSync(path.join(__dirname, 'COVERAGE.md')) &&
    (() => { const cov = fs.readFileSync(path.join(__dirname, 'COVERAGE.md'), 'utf8');
      return Y.all.every(y => cov.includes(y.id)); })());
}

/* ---------- 見直し（ふりがな・やり直し） ---------- */
{
  const R = x => M.rubyHtml(x, true);
  t('ふりがな：2年の漢字に自動でルビがつく',
    R('公園で 3時20分から 50分間 あそびました。').includes('<ruby>公園<rt>こうえん</rt></ruby>') &&
    R('3時20分').includes('<ruby>分<rt>ぷん</rt></ruby>') &&
    R('3分の1').includes('<ruby>分<rt>ぶん</rt></ruby>') &&
    R('なき声').includes('<rt>ごえ</rt>') && R('お話').includes('<rt>はなし</rt>') &&
    R('右の 行から').includes('<rt>ぎょう</rt>') && R('学校へ 行きました').includes('<rt>い</rt>'),
    [R('3時20分'), R('3分の1'), R('なき声')].join(' '));
  t('ふりがな：記法 {漢字|かんじ} はそのまま、属性用は文字だけ',
    R('{自由帳|じゆうちょう}と 名前').includes('<ruby>自由帳<rt>じゆうちょう</rt></ruby>') &&
    M.escText('{自由帳|じゆうちょう}<"') === '自由帳&lt;&quot;');
  t('ふりがな：自動ルビを止められる（国10の問題用）',
    !M.rubyHtml('「夏」の 読み方', false).includes('<ruby>'));
  /* 子どもが読む文の 2年の漢字に ルビが ついているか（国10は除く） */
  const G2 = new Set(K.g2.split(''));
  let miss = 0, seen = 0;
  UNITS.filter(u => u.id !== 'kokugo-10').forEach(u => {
    const rng = M.makeRng(7);
    for (let i = 0; i < 40; i++) {
      const q = u.mondai.make(rng, i % 4, 'renshu', 0);
      [q.text, q.explain].concat(q.choices || []).forEach(x => {
        const bare = R(x).replace(/<ruby>.*?<\/ruby>/g, '');
        [...bare].forEach(c => { if (G2.has(c)) miss++; });
        [...M.plainText(x)].forEach(c => { if (G2.has(c)) seen++; });
      });
    }
  });
  t('ふりがな：問題文・選択肢・説明の2年の漢字すべてにルビがある', seen > 1000 && miss === 0, `${seen}字中 ${miss}字なし`);
  t('ふりがな：辞書を読みこむ（index.html）',
    fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').includes('<script src="data/furigana.js"></script>'));

  /* やり直し：まちがえた問題は 3問あとに もう一度。最後でも 出る */
  const s = { index: 0, queue: ['a', 'b', 'c', 'd', 'e'], retryLater: [] };
  M.scheduleRetry(s, 'a');
  const order = ['a'];
  while (M.advanceSession(s)) order.push(s.queue[s.index]);
  t('やり直し：まちがえた問題は3問あとに出る', J(order) === J(['a', 'b', 'c', 'd', 'a', 'e']), J(order));
  const s2 = { index: 4, queue: ['a', 'b', 'c', 'd', 'e'], retryLater: [] };
  M.scheduleRetry(s2, 'e');
  t('やり直し：最後の問題でまちがえても、おしまいに ならず もう一度出る',
    !M.isLastQuestion(s2) && M.advanceSession(s2) && s2.queue[s2.index] === 'e' && M.isLastQuestion(s2));
  const appSrcA = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('やり直し：やり直しの問題は せいかい数に 入れない（二重に数えない）',
    (appSrcA.match(/if \(tries === 0 && !q\._retried\) \{ s\.correct\+\+/g) || []).length === 2);
  t('ボスせん：国10のボスは160字ぜんぶから出る',
    appSrcA.includes("var group = mode === 'tashikame' ? 0 : (store.kanjiGroup || 0);"));
}

/* ---------- 見直し（あいことば・先生の運用） ---------- */
{
  const mk = seed => {
    const r = M.makeRng(seed), st = M.newState(r.range(1, 40));
    M.UNIT_ORDER.forEach(id => {
      const clears = r.int(3) ? 0 : r.int(16);
      st.units[id] = { level: r.int(4), tashikame: clears ? 3 : r.int(3), clears, cleared: clears > 0 };
    });
    st.perfect = r.int(32); st.wins = r.int(32);
    /* たねも きめうちに する（newState の たねは でたらめなので、まれに なおし方が 2とおり できて テストが ゆれる） */
    st.seed = r.int(1 << 20);
    return st;
  };
  let sub = 0, miss = 0, extra = 0, wrongState = 0;
  for (let i = 0; i < 60; i++) {
    const st = mk(i + 1), code = M.akEncode(st, st.num), ch = Array.from(code), r = M.makeRng(i + 99);
    const pos = 1 + r.int(37);
    const a = ch.slice(); a[pos] = M.AK[(M.AK.indexOf(a[pos]) + 1 + r.int(31)) % 32];
    const b = ch.slice(); b.splice(pos, 1);
    const c = ch.slice(); c.splice(pos, 0, M.AK[r.int(32)]);
    [[a, () => sub++], [b, () => miss++], [c, () => extra++]].forEach(([arr, ok]) => {
      const res = M.akDecodeFix(arr.join(''), st.num);
      if (!res.error) {
        if (M.akEncode(res.st, st.num) === code && res.normalized === code) ok(); else wrongState++;
      }
    });
  }
  t('あいことば：1字ちがい・1字ぬけ・1字多いは、なおして ひらける（60回ずつ）',
    sub === 60 && miss === 60 && extra === 60 && wrongState === 0, J({ sub, miss, extra, wrongState }));
  const st5 = mk(5), code5 = M.akEncode(st5, st5.num);
  const looks = code5.replace(/ぬ/g, 'め').replace(/ね/g, 'れ').replace(/か/g, 'が').replace(/つ/g, 'っ');
  const rl = M.akDecodeFix(looks, st5.num);
  t('あいことば：め→ぬ・れ→ね・だく点・小さい字は なおして 読む',
    !rl.error && M.akEncode(rl.st, st5.num) === code5);
  const two = Array.from(code5); two[3] = two[3] === 'あ' ? 'い' : 'あ'; two[30] = two[30] === 'あ' ? 'い' : 'あ';
  t('あいことば：2字 ちがう ときは ひらかない（べつの 人の きろくに ならない）',
    !!M.akDecodeFix(two.join(''), st5.num).error);
  t('あいことば：QRコード用の 英数字に して もどせる',
    M.akFromAscii(M.akToAscii(code5)) === code5 && /^M[0-9a-v]{38}$/.test(M.akToAscii(code5)) &&
    M.akFromAscii('xyz') === null);
  const appSrcC = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('しゅっせき ばんごう：かえる ときは たしかめの 画面を 出す',
    appSrcC.includes('function changeNumber') && !appSrcC.includes("getElementById('num-select').onchange"));
  t('あいことば：入れる 前に いまの きろくと くらべて たしかめる',
    appSrcC.includes('function confirmAikotoba') && appSrcC.includes('confirmAikotoba(res, num)'));
}

/* ---------- 見直し（問題の質） ---------- */
{
  const C = box.MarugotoChoice;
  const P = x => M.plainText(String(x));
  /* 数の選択肢：答えが いつも まん中に ならない（4つの どの順位にも 来る） */
  const rank = [0, 0, 0, 0];
  for (let i = 0; i < 2000; i++) {
    const rng = M.makeRng(i + 1);
    const ans = rng.range(20, 80);
    const q = C.uniqChoices(rng, ans, [ans - 1, ans + 1, ans + 10]);
    const sorted = q.choices.map(Number).slice().sort((a, b) => a - b);
    rank[sorted.indexOf(ans)]++;
  }
  t('選択肢：数の答えは 小さい順の どの位置にも 来る（まん中に かたよらない）',
    rank.every(n => n > 2000 * 0.15), J(rank));
  const bw = C.balancedWrongs(M.makeRng(7), '1m20cm',
    [{ c: '1m10cm', m: '' }, { c: '1m30cm', m: '' }, { c: '2m20cm', m: '' }]);
  t('選択肢：長さの答えも 大きさで ならべて かたよらない', bw && bw.length === 3 &&
    bw.every(x => C.choiceValue(x.c) !== C.choiceValue('1m20cm')), J(bw));
  t('選択肢：「くらい」の 見つもりは そのまま（ならべかえない）',
    C.balancedWrongs(M.makeRng(1), '10mくらい', [{ c: '1mくらい' }, { c: '100cmくらい' }, { c: '100mくらい' }]) === null);

  /* 「ほかの 3つに いちばん にて いる 選択肢」を えらぶだけで 当たらない */
  const hubBad = [];
  UNITS.forEach(u => {
    let tot = 0, hub = 0;
    for (let i = 0; i < 600; i++) {
      const q = u.mondai.make(M.makeRng(i * 101 + 9), i % 4, 'renshu', 0);
      if (!q.choices || q.choices.length !== 4) continue;
      const cs = q.choices.map(P);
      tot++;
      if (C.isHub(cs[q.answer], cs.filter((_, j) => j !== q.answer))) hub++;
    }
    if (tot && hub / tot > 0.35) hubBad.push(u.id + ':' + Math.round(100 * hub / tot) + '%');
  });
  t('選択肢：いちばん にて いる ものを えらぶだけでは 当たらない（どの単元も35%以下）',
    hubBad.length === 0, hubBad.join(' '));

  /* 2年の分数は 1/2・1/3・1/4・1/8 だけ（2/4・3/4 などの 書き方は 3年） */
  const u17 = UNITS.find(u => u.id === 'sansu-17');
  let nonUnit = 0, labelOrder = 0;
  for (let i = 0; i < 3000; i++) {
    const q = u17.mondai.make(M.makeRng(i * 7 + 3), i % 4, 'renshu', 0);
    const strs = [q.text, q.explain, q.hint, ...(q.choices || []), ...Object.values(q.machigai || {})].map(P);
    if (strs.some(x => /(^|[^0-9])[2-9]\/[0-9]/.test(x))) nonUnit++;
    if ((q.choices || []).every(c => /^[アイウエ]$/.test(c)) &&
        J(q.choices) !== J(q.choices.slice().sort())) labelOrder++;
  }
  t('分数：2/4・3/4 のような 2年で ならわない 書き方は 出ない', nonUnit === 0, nonUnit);
  t('図を えらぶ 問題：ア・イ・ウ・エの ボタンは じゅんばんに ならぶ', labelOrder === 0, labelOrder);
  const wakaru17 = J(u17.wakaru || u17);
  t('分数：わかるの せつめいにも 2/4 を 書かない', !/2\/4/.test(wakaru17));

  /* はこの形：ちょうてんは「12つ」のような 数え方を しない */
  const u16 = UNITS.find(u => u.id === 'sansu-16');
  let badCount = 0;
  for (let i = 0; i < 3000; i++) {
    const q = u16.mondai.make(M.makeRng(i * 13 + 5), i % 4, 'renshu', 0);
    if ((q.choices || []).some(c => /(1[0-9]|[2-9][0-9])つ/.test(P(c)))) badCount++;
  }
  t('はこの形：「12つ」のような 数え方は 出ない', badCount === 0, badCount);

  /* しゅごと じゅつ語：「です」だけを 1まとまりに しない */
  const u05 = UNITS.find(u => u.id === 'kokugo-05');
  let desu = 0;
  for (let i = 0; i < 2000; i++) {
    const q = u05.mondai.make(M.makeRng(i * 17 + 1), 3, 'renshu', 0);
    if ((q.choices || []).some(c => P(c) === 'です') ||
        (q.visual && (q.visual.parts || []).includes('です'))) desu++;
  }
  t('しゅごと じゅつ語：「です」は 前の ことばと 1まとまり', desu === 0, desu);

  /* れんしゅうの ほし：その回の できで きまる */
  t('れんしゅうの ほし：ぜんぶ★3・8わり★2・それ以外★1',
    M.sessionStars(10, 10) === 3 && M.sessionStars(8, 10) === 2 && M.sessionStars(7, 10) === 1 &&
    M.sessionStars(0, 10) === 1);

  /* なかま：ことばが 2つの なかまに 入らない（はな＝花・鼻、うみ＝海） */
  const kokugo03 = fs.readFileSync(path.join(__dirname, 'data/kokugo.js'), 'utf8');
  const catsSrc = kokugo03.slice(kokugo03.indexOf('var CATS = ['), kokugo03.indexOf('function makeKokugo03'));
  t('なかま：からだに「はな」、きせつに「うみ・ゆき」を 入れない（花・海・雪と まぎれる）',
    !/'はな'|'うみ'|'ゆき'/.test(catsSrc));
}

/* ---------- 見直し（画面・操作） ---------- */
{
  const cssD = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const appD = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  /* 子どもが さわる ボタンは 64px 以上 */
  const small = [];
  cssD.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
    const m = /min-height:\s*(\d+)px/.exec(body);
    if (m && +m[1] < 64 && /\.(choice|tool|back-btn|sub-btn|mode-tab|ak-key|rpg-main-btn|kj-pick-item|zk-chip|bm-level|card-big-btn|zk-select)\b/.test(sel)) small.push(sel.trim() + ' ' + m[1]);
    return all;
  });
  t('ボタン：子どもが おす ボタンは 高さ 64px 以上', small.length === 0, small.join(' / '));
  t('かん字の まとまり：小さな チップを ならべず、1つの ボタンから えらぶ',
    /btn-kgroup/.test(appD) && /data-kgroup/.test(appD) && !/kj-chip/.test(cssD));
  t('しまの ちず：メダルは 島の なまえの 中に 入れて 重ならない',
    /class="sea-island-name"[^\n]*sea-medal|sea-medal[^\n]*sea-island-name/.test(appD) || /sea-island-name[\s\S]{0,300}sea-medal/.test(appD));

}

/* ---------- 説明書き（README・網羅表） ---------- */
{
  const readmeF = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');
  const covF = fs.readFileSync(path.join(__dirname, 'COVERAGE.md'), 'utf8');
  const sansuNames = UNITS.filter(u => u.subject === 'sansu').map(u => u.name.replace(/\s/g, ''));
  const flat = readmeF.replace(/\s/g, '');
  const missU = sansuNames.filter(n => !flat.includes('「' + n + '」'));
  t('README：算数17単元を ぜんぶ のせる', missU.length === 0, missU);
  t('README：リポジトリの 外の ファイル（~/…）を 参照しない', !/~\/workspace/.test(readmeF));
  t('README：あいことばの 直し方を 書き、先生機能・ほかの アプリへの リンクは のせない',
    /写しまちがい/.test(readmeF) && !/#s=|5回続けて|先生機能の使い方/.test(readmeF) && /先生機能はない/.test(readmeF));
  t('COVERAGE：分数は 1/2・1/3・1/4・1/8', /算17 分数 \| 1\/2・1\/3・1\/4・1\/8/.test(covF));
  const appF = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('コード：どちらも 同じに なる 三項演算子を のこさない',
    !/\?\s*([^:;]+?)\s*:\s*\1\s*;/.test(appF.replace(/\/\*[\s\S]*?\*\//g, '')));
}

/* ---------- ふりがなの 読み（2026-12-20 指摘：何時間 → なんじ あいだ） ---------- */
{
  const R = s => M.rubyHtml(s, true).replace(/<ruby>(.*?)<rt>(.*?)<\/rt><\/ruby>/g, '$1($2)');
  const cases = [
    ['1日は 何時間ですか。', '何時間(なんじかん)'],
    ['午前7時から 午後3時までは 何時間ですか。', '何時間(なんじかん)'],
    ['2時30分から 3時までは 何分間ですか。', '何分間(なんぷんかん)'],
    ['○分あとと 1日の 時間', '○分(ふん)あと'],
    ['□時□分', '□分(ふん)'],
    ['3分の1', '分(ぶん)の1'],
    ['下の 数は 分けた 数、上の 数は その うちの いくつ{分|ぶん}かを', 'いくつ分(ぶん)か'],
    ['なかま分け', '分(わ)け'],
    ['よく 分かる', '分(わ)かる'],
    ['だんを声に出して', '声(こえ)に'],
    ['なき声', '声(ごえ)'],
    ['かけ算です', '算(ざん)'],
    ['たし算と ひき算', 'ひき算(ざん)'],
    ['むかし話', '話(ばなし)'],
    ['お話', '話(はなし)'],
    ['今週は、あおいが せわを する 当番です。', '今週(こんしゅう)'],
    ['今週は、あおいが せわを する 当番です。', '当番(とうばん)'],
    ['それは 六角形です。', '六角形(ろっかっけい)'],
    ['この 形は 五角形で', '五角形(ごかっけい)'],
    ['川原で たこを あげました。', '川原(かわら)'],
    ['2行目は 名前の 行です。', '行(ぎょう)です'],
    ['さいごの 行では ありません。', '行(ぎょう)では'],
    ['公園へ 行って', '行(い)って'],
    ['名前は 2行目の 下の方です。', '方(ほう)'],
    ['先生に 教わった とおり', '教(おそ)わった'],
    ['「。」が 来そうな とき', '来(き)そう'],
    ['公園を 一回り しました', '一回(ひとまわ)り'],
    ['もう 一回 ペダルを', '一回(いっかい)'],
    ['「何色の くつなの。」', '何色(なにいろ)'],
    ['たて{書|が}きで', '書(が)き'],
    ['6時間目', '時間目(じかんめ)'],
    ['時こくと 時間', '時(じ)こく']
  ];
  const bad = cases.filter(([s, want]) => !R(s).includes(want)).map(([s, want]) => want + ' ← ' + R(s));
  t('ふりがな：まちがえやすい 読みを 正しく ふる（何時間・○分・いくつ分か・声に・当番 など）', bad.length === 0, bad.join(' / '));

  /* 子どもに 見せる 文の 2年の 漢字の つながりは、辞書に まるごと ある
     （ない と 1字ずつ に 分かれて「なんじ＋あいだ」の ような まちがいに なる） */
  const F = box.MarugotoFurigana, G2 = new Set([...box.MarugotoKanji.g2]);
  const walkS = (v, out) => {
    if (v == null) return;
    if (typeof v === 'string') { out.push(v); return; }
    if (Array.isArray(v)) { v.forEach(x => walkS(x, out)); return; }
    if (typeof v === 'object') Object.keys(v).forEach(k => {
      if (['type', 'kind', 'color', 'shape', 'id', 'mode', 'who', 'scene', 'path', 'icon', 'unit'].includes(k)) return;
      walkS(v[k], out);
    });
  };
  const strsF = [];
  let seedF = 700001;
  UNITS.forEach(u => {
    if (u.id === 'kokugo-10') return; /* かん字の 単元は 読みが 答えなので ふりがなを 出さない */
    walkS(u.wakaru, strsF);
    ['yatte', 'renshu', 'tashikame'].forEach(mode => {
      for (let lv = 0; lv <= 3; lv++) for (let k = 0; k < 12; k++) {
        const q = u.mondai.make(M.makeRng(seedF++), lv, mode, 0);
        walkS([q.text, q.choices, q.hint, q.explain, q.machigai, q.visual], strsF);
      }
    });
  });
  const split = new Set();
  strsF.forEach(s0 => {
    const s = String(s0).replace(/\{[^|{}]+\|[^{}]+\}/g, ' ');
    for (const m of s.matchAll(/([0-9○□]?)([一-鿿々]+)/g)) {
      const run = m[2];
      if (![...run].some(c => G2.has(c))) continue;
      if (F[run] || (m[1] && F['#' + run])) continue;
      if (/^一万[一二三四五六七八九十]+$/.test(run)) continue; /* 数の 読み（一万 だけ ふる） */
      split.add((m[1] ? '#' : '') + run);
    }
  });
  t('ふりがな：2年の 漢字の ことばは 辞書に まるごと ある（1字ずつに 分けて 読まない）', split.size === 0, [...split].join(' '));
}

/* ---------- 2択で よい 問題は 2択（2026-12-20 指摘：ごぜん・ごご） ---------- */
{
  const P = s => M.plainText(String(s));
  const want = []; let eqSeen = 0, neqSeen = 0;
  const unitOf = id => UNITS.find(u => u.id === id);
  const rules = [
    ['sansu-03', c => c.kind === 'clock-am', q => q.choices.length === 2 && q.choices.every(x => /^ご(ぜん|ご) \d+時$/.test(x))],
    ['sansu-06', c => c.kind === 'kazu-compare', (q, lv) => q.choices.join('') === (lv >= 2 ? '＞＜＝' : '＞＜') || (lv < 2 && q.choices.join('') === '＞＜＝' && q.check.a === q.check.b)],
    ['sansu-15', c => c.kind === 'kazu-compare', (q, lv) => q.choices.join('') === (lv >= 2 ? '＞＜＝' : '＞＜') || (lv < 2 && q.choices.join('') === '＞＜＝' && q.check.a === q.check.b)],
    ['sansu-10', c => c.form === 'compare', q => q.choices.length === 2 && q.choices.every(x => /^\d+×\d+$/.test(x))],
    ['sansu-11', c => c.form === 'compare', q => q.choices.length === 2 && q.choices.every(x => /^\d+×\d+$/.test(x))],
    ['sansu-13', c => c.kind === 'kake-exchange' && c.form === 'scene', q => q.choices.length === 3 && !q.choices.some(x => /分からない/.test(x))],
    ['sansu-12', c => c.form === 'opposite-side', q => q.choices.length === 3 && !q.choices.includes(['ア', 'イ', 'ウ', 'エ'][q.check.base])],
    ['sansu-17', c => c.kind === 'bunsu17-equal' && c.form === 'statement', q => {
      if (q.check.equal) eqSeen++; else neqSeen++;
      return q.choices.length === 2 && q.choices.some(x => /いえない$/.test(x)) && q.choices.some(x => /いえる$/.test(x));
    }]
  ];
  rules.forEach(([id, pick, ok]) => {
    const u = unitOf(id); let n = 0, ng = 0;
    for (let i = 0; i < 6000 && n < 60; i++) {
      const lv = i % 4, q = u.mondai.make(M.makeRng(31000 + i), lv, ['yatte', 'renshu', 'tashikame'][i % 3], 0);
      if (!q.check || !pick(q.check)) continue;
      n++; if (!ok(q, lv)) ng++;
    }
    if (!n || ng) want.push(id + ' ' + n + '問中' + ng);
  });
  t('2択・3択：ごぜん/ごご、＞/＜（/＝）、どちらの しきが 大きいか などは 選択肢を ふやさない',
    want.length === 0 && eqSeen > 0 && neqSeen > 0, want.join(' / ') + ' eq' + eqSeen + ' neq' + neqSeen);

  /* 国語：答えが 2つしか ない 問い */
  const twoQ = ['「きょう」の「ょ」は、どう 書きますか。', '「ー」は、どう 書きますか。',
    '「犬にも ねこにも 耳が ある」は、どれに あてはまりますか。', '「犬は ワンワンと なく。ねこは ニャーと なく」は、どれですか。',
    '「鳥にも 魚にも 羽が ある」は、正しいですか。', '文に 書いて いない ことは、どうしますか。',
    '同じ 本を もう 一回 読んでも よいですか。'];
  const seen2 = {};
  UNITS.filter(u => u.subject === 'kokugo' && u.id !== 'kokugo-10').forEach(u => {
    for (let i = 0; i < 3000; i++) {
      const q = u.mondai.make(M.makeRng(52000 + i), i % 4, ['yatte', 'renshu', 'tashikame'][i % 3], 0);
      const tx = P(q.text), hit = twoQ.find(x => tx.endsWith(x));
      if (hit) { seen2[hit] = seen2[hit] || new Set(); seen2[hit].add(q.choices.length); }
    }
  });
  const ng2 = twoQ.filter(x => !seen2[x] || seen2[x].size !== 1 || !seen2[x].has(2));
  t('2択：国語の「同じ／ちがう」「正しい／正しくない」「小さく／大きく」などは 2つ', ng2.length === 0, ng2.join(' / '));
}

/* ---------- うごかせる 時計（2026-12-20 要望） ---------- */
{
  const u03 = UNITS.find(u => u.id === 'sansu-03');
  let withTool = 0, badTool = 0, readTool = 0;
  for (let i = 0; i < 3000; i++) {
    const q = u03.mondai.make(M.makeRng(61000 + i), i % 4, 'renshu', 0);
    const c = q.check || {};
    if (c.kind === 'clock-shift' || c.kind === 'clock-duration') {
      withTool++;
      if (!q.tool || q.tool.type !== 'clock' || q.tool.h !== c.h || q.tool.m !== c.m) badTool++;
    } else if (q.tool) readTool++;
  }
  t('うごかせる 時計：○分あと・まえ、何分間、文章題には はじめの 時こくの 時計を つける',
    withTool > 0 && badTool === 0 && readTool === 0, withTool + ' ' + badTool + ' ' + readTool);
  const appT = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('うごかせる 時計：さいごの チャレンジでは 出さない',
    /useTool = !!\(q\.tool && s\.mode !== 'tashikame'/.test(appT));
}

/* ---------- 考える どうぐ 4つ（2026-12-20 要望：●の ならび・数の ブロック・テープ・数直線） ---------- */
{
  const appT = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  t('どうぐ：TOOLS に clock・array・placeblocks・nagasa・numjump が ある',
    ['clock', 'array', 'placeblocks', 'nagasa', 'numjump'].every(k => new RegExp('\\n    ' + k + ': \\{').test(appT)));
  const ng = [];
  const cnt = {};
  const firstNum = s => { const m = M.plainText(s).match(/\d+/); return m ? +m[0] : null; };
  UNITS.filter(u => u.ready).forEach(u => {
    for (let i = 0; i < 1500; i++) {
      const q = u.mondai.make(M.makeRng(62000 + i * 7), i % 4, i % 3 ? 'renshu' : 'yatte', 0);
      const c = q.check || {}, tl = q.tool;
      const bad = why => ng.push(u.id + ' ' + (c.kind || '') + '/' + (c.form || '') + ' ' + why);
      if (tl) cnt[u.id + ':' + tl.type] = (cnt[u.id + ':' + tl.type] || 0) + 1;
      if (u.id === 'sansu-02') {
        if (!tl || tl.type !== 'numjump' || tl.start !== firstNum(q.text)) bad('数直線の はじめが しきの 数と ちがう');
      } else if (u.id === 'sansu-09') {
        if (c.kind === 'shiki-relation') {
          const want = c.form === 's-a' || c.form === 's-b' ? c.s : c.form === 'plus-b' ? c.b : c.a;
          if (!tl || tl.type !== 'numjump' || tl.start !== want) bad('数直線が ない／はじめが ちがう');
          if (!/^s-/.test(c.form) && q.visual) bad('□の ある しきに 答えの 入った 図');
        } else if (tl) bad('ほかの 問題に どうぐ');
      } else if (u.id === 'sansu-10' || u.id === 'sansu-11') {
        const canHave = (!q.visual || q.visual.type === 'blocks') && !/^(yomi|yomi-expr|rule)$/.test(c.form || '');
        if (/^(calc|fill-a|fill-b|sequence)$/.test(c.form || '') && !tl) bad('計算・□の 問題に ●の ならびが ない');
        if (tl) {
          if (!canHave) bad('図の ある 問題に ●の ならび');
          if (tl.type !== 'array' || tl.a < 1 || tl.a > 10 || tl.b < 1 || tl.b > 10) bad('●の 数が はんいの 外');
          if (c.form === 'fill-a' && (tl.a !== 1 || tl.b !== c.b)) bad('□×b は 1つ分を 1から');
          if (c.form === 'calc' && (tl.a !== c.a || tl.b !== 1)) bad('a×b は a こずつ 1つ分から');
        }
      } else if (u.id === 'sansu-13') {
        const need = c.a <= 10 && c.b <= 10 && (c.kind === 'kake-exchange' || (c.kind === 'kake-increase' && c.form !== 'rule') || c.kind === 'kake-word');
        if (need !== !!tl) bad('入れかえ・1ふえる・文章題だけに ●の ならび');
        if (tl && (tl.a !== c.a || tl.b !== (c.kind === 'kake-word' ? 1 : c.b))) bad('●の はじめが ちがう');
      } else if (u.id === 'sansu-06' || u.id === 'sansu-15') {
        const big = u.id === 'sansu-15', top = big ? 1000 : 100;
        const kinds = ['kazu-compose', 'kazu-bundle', 'kazu-shift', 'kazu-howmany', 'kazu-calc', 'kazu-word'];
        if (kinds.indexOf(c.kind) >= 0 !== !!tl) bad('ブロックの つけ方');
        if (tl && (tl.type !== 'placeblocks' || tl.big !== big || tl.n < 0 || tl.n > top * 10 + top - 1)) bad('ブロックで あらわせない 数 ' + (tl && tl.n));
        if (c.kind === 'kazu-compose' && tl && !tl.hideVisual) bad('くらい取りの 表で 答えが 見える');
      } else if (u.id === 'sansu-04') {
        if (/^len-(calc|mm-cm|cmmm-mm|cm-mm)$/.test(c.kind) !== !!tl) bad('テープの つけ方');
        if (tl && (tl.type !== 'nagasa' || tl.unit !== 'mm' || tl.start < 0 || tl.start > 500 || (c.kind === 'len-calc' ? tl.start !== c.aMm : tl.start !== 0))) bad('テープの はじめが ちがう');
      } else if (u.id === 'sansu-14') {
        if (/^m-(calc|word|fill|convert)$/.test(c.kind) !== !!tl) bad('まきじゃくの つけ方');
        if (tl && (tl.type !== 'nagasa' || tl.unit !== 'cm' || tl.start < 0 || tl.start > 1000)) bad('まきじゃくの はじめが ちがう');
      } else if (u.id === 'sansu-03') {
        if (tl && tl.type !== 'clock') bad('時計 いがいの どうぐ');
      } else if (tl) bad('どうぐの ない 単元に どうぐ');
    }
  });
  t('どうぐ：単元ごとに きまった 問題にだけ、正しい はじめの ようすで つく', ng.length === 0, [...new Set(ng)].slice(0, 6).join(' / '));
  const needUnits = ['sansu-02:numjump', 'sansu-09:numjump', 'sansu-10:array', 'sansu-11:array', 'sansu-13:array',
    'sansu-06:placeblocks', 'sansu-15:placeblocks', 'sansu-04:nagasa', 'sansu-14:nagasa', 'sansu-03:clock'];
  t('どうぐ：かけ算・大きい 数・長さ・たし算ひき算・時こくに どうぐが 出る', needUnits.every(k => cnt[k] > 0),
    needUnits.filter(k => !cnt[k]).join(' '));
  t('どうぐ：問題の 右に まとめて 出す（q-main と ならべる）',
    /'<div class="question' \+ \(useTool \? ' with-tool' : ''\)/.test(appT) && /\(useTool \? '<\/div>' \+ toolHtml\(q\.tool\) : ''\)/.test(appT));
}

/* ---------- □の 答えが 図や 図の 説明に 書いて ないか ---------- */
{
  const leak = [];
  UNITS.filter(u => u.ready && u.subject === 'sansu').forEach(u => {
    for (let i = 0; i < 1500; i++) {
      ['renshu', 'tashikame'].forEach(mode => {
        const q = u.mondai.make(M.makeRng(63000 + i * 11), i % 4, mode, 0);
        if (!q.visual) return;
        const txt = M.plainText(q.text);
        if (txt.indexOf('□') < 0) return;
        const num = M.plainText(q.choices[q.answer]).replace(/[^0-9]/g, '');
        if (!num) return;
        const strs = (JSON.stringify(q.visual).match(/"(text|caption)":"[^"]*"/g) || []).join(' ');
        const re = new RegExp('(^|[^0-9])' + num + '([^0-9]|$)');
        if (re.test(strs) && !re.test(txt)) leak.push(u.id + ' ' + ((q.check || {}).kind || '') + '/' + ((q.check || {}).form || '') + ' ' + txt.slice(0, 30));
      });
    }
  });
  t('図：□に 入る 答えが 図の 中の しきや 説明に 書いて いない', leak.length === 0, [...new Set(leak)].slice(0, 5).join(' / '));
}

/* ---------- カード（2026-12-20：カード集め・3×3の たいせん） ---------- */
{
  const CG = box.MarugotoCardGame, C = CG.CARDS;
  const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'cards', 'card-catalog.json'), 'utf8'));
  const cnt = r => C.filter(c => c.rarity === r).length;
  t('カード：320まい（ノーマル192・レア84・スーパーレア30・レジェンド14）、番号は1〜320、版2',
    C.length === 320 && cnt('normal') === 192 && cnt('rare') === 84 && cnt('super_rare') === 30 &&
    cnt('legend') === 14 && C.every((c, i) => c.id === i + 1) && CG.version === 2);
  /* 版1（300まい）の 番号・しま・プール・レア度・条件は かえない（もって いる カードが かわらない） */
  const v1 = JSON.stringify(C.slice(0, 300).map(c => [c.id, c.unit, c.pool, c.rarity, c.cond]));
  let v1h = 0x811c9dc5;
  for (let i = 0; i < v1.length; i++) v1h = Math.imul(v1h ^ v1.charCodeAt(i), 0x01000193) >>> 0;
  t('カード：1〜300の しま・プール・レア度・入手条件は 版1と 同じ（もちものが かわらない）', v1h === 4040625025, v1h);
  const catNg = catalog.filter(k => {
    const c = CG.BY_ID[k.id];
    return !c || c.name !== k.name || c.rarity !== k.rarity || c.up !== k.numbers.up ||
      c.down !== k.numbers.down || c.left !== k.numbers.left || c.right !== k.numbers.right ||
      c.pattern !== k.pattern || c.pool !== (k.obtain_type === 'island_pool');
  }).map(k => k.id);
  t('カード：数字・名前・レア度・入手方法は カタログ（card-catalog.json）と 同じ', catalog.length === 320 && catNg.length === 0, catNg);
  t('カード：数字は 1〜9 と A（10）', C.every(c => ['up', 'down', 'left', 'right'].every(s => c[s] >= 1 && c[s] <= 10)));
  t('カード：画像 cards/card-001〜320.svg が ぜんぶ ある',
    C.every(c => fs.existsSync(path.join(__dirname, 'cards', 'card-' + String(c.id).padStart(3, '0') + '.svg'))));
  t('カード：しまで 出るのは ノーマルと レアだけ、スーパーレアと レジェンドは とくべつな 条件',
    C.every(c => c.pool ? (c.rarity === 'normal' || c.rarity === 'rare') && !c.cond
      : !!c.cond && (c.rarity === 'super_rare' || c.rarity === 'legend' || c.rarity === 'rare')));
  t('カード：はこの形（算16）は 301〜308、分数（算17）は 311〜318、どの しまにも 8まい いじょう',
    J(CG.poolOf('sansu-16').map(c => c.id)) === J([301, 302, 303, 304, 305, 306, 307, 308]) &&
    J(CG.poolOf('sansu-17').map(c => c.id)) === J([311, 312, 313, 314, 315, 316, 317, 318]) &&
    M.UNIT_ORDER.every(id => CG.poolOf(id).length >= 8));
  t('たたかいコード：301〜320の カードも 行き来できる',
    J(M.bcDecode(M.bcEncode([310, 319, 301, 312, 318])).ids) === J([310, 319, 301, 312, 318]) &&
    M.bcDecode(M.bcEncode([310, 320, 301, 302, 303])).error === 'deck');
  /* スロット（見せ方だけ。止まるのは もらう カード） */
  {
    const rnd = M.makeRng(42).next;
    const own = { 301: true, 302: true };
    const plans = [306, 309, 310, 9, 190].map(id => CG.slotPlan(id, own, rnd));
    t('スロット：3つの 窓が ぜんぶ もらう カードで 止まり、とちゅうには 出ない',
      plans.every(p => p.reels.length === 3 && p.reels.every(r => r[r.length - 1].id === p.id && !r[r.length - 1].back &&
        r.slice(0, -1).every(x => x.id !== p.id))));
    t('スロット：ランプは ノーマル・レア＝ふつう、スーパーレア＝金、レジェンド＝パトランプ',
      J(plans.map(p => p.lamp)) === J(['normal', 'gold', 'legend', 'gold', 'legend']) &&
      CG.slotPlan(307, own, rnd).lamp === 'normal');
    t('スロット：左・まん中・右の じゅんに 止まる（レジェンドは 少し 長い）',
      plans.every(p => p.stops[0] < p.stops[1] && p.stops[1] < p.stops[2]) &&
      plans[2].stops[2] > plans[0].stops[2] && plans[0].stops[2] <= 2500);
    t('スロット：もって いない カードは うら面、もって いる カードは 絵で ながれる',
      plans[0].reels.every(r => r.slice(0, -1).every(x => x.back === !own[x.id])));
    t('スロット：画面（自動で 回る・タップで すぐ 見る・動きを へらす 設定・素材は assets/slot）',
      (src => src.includes('function playSlot') && src.includes("matchMedia('(prefers-reduced-motion: reduce)')") &&
        src.includes('var fresh = newIsland.concat(newBonus, newSpecial);') && src.includes('celebrateCards(fresh, false)'))(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8')) &&
      ['slot-machine', 'card-back', 'lamp-normal', 'lamp-gold', 'patlamp-red', 'hit-normal', 'hit-rare', 'hit-super', 'hit-legend']
        .every(f => fs.existsSync(path.join(__dirname, 'assets', 'slot', f + '.svg'))));
  }
  /* ---- まちがえて ごうかく・はじめの プレゼント（ノーマルだけ） ---- */
  {
    const units = M.UNIT_ORDER;
    const recOf = (seed, clears, pass, gift) => ({ seed, clears, perfect: 0, wins: 0, pass, gift });
    const R = M.makeRng(20261224);
    let monoNg = 0, passNg = 0, perfNg = 0, giftNg = 0, trials = 0;
    for (let t1 = 0; t1 < 120; t1++) {
      const seed = 1 + R.int(0xfffff);
      const clears = {}; units.forEach(id => { clears[id] = 0; });
      let pass = 0, gift = false;
      let owned = new Set(CG.ownedIds(recOf(seed, clears, pass, gift), units));
      for (let step = 0; step < 60; step++) {
        const kind = gift ? 1 + R.int(2) : R.int(3);
        const before = owned;
        if (kind === 0) gift = true;
        else if (kind === 1) pass = Math.min(127, pass + 1);
        else { const id = units[R.int(units.length)]; clears[id] = Math.min(15, clears[id] + 1); }
        owned = new Set(CG.ownedIds(recOf(seed, clears, pass, gift), units));
        const added = [...owned].filter(x => !before.has(x));
        trials++;
        if ([...before].some(x => !owned.has(x))) monoNg++;
        if (kind === 1 && (added.length !== 1 || C[added[0] - 1].rarity !== 'normal')) passNg++;
        if (kind === 0 && (added.length !== 5 || added.some(x => C[x - 1].rarity !== 'normal'))) giftNg++;
        /* 全問正解の クリア：とくべつな カード（条件）を のぞいて 1まいまで */
        if (kind === 2 && added.filter(x => !C[x - 1].cond).length > 1) perfNg++;
      }
    }
    t('おまけ：回数が ふえても もって いた カードは へらない（120人×60回）', monoNg === 0, monoNg);
    t('おまけ：まちがえて ごうかく 1回で ノーマルが かならず 1まい ふえる', passNg === 0, passNg);
    t('おまけ：プレゼントは ノーマル 5まい', giftNg === 0, giftNg);
    t('おまけ：全問正解の クリアで ふえるのは 1まいまで', perfNg === 0, perfNg);
    /* 全問正解の クリアと おまけが かさなっても、クリアで 1まい ふえる（のこりが ある かぎり） */
    let overlapNg = 0, overlapSeen = 0;
    for (let t2 = 0; t2 < 60; t2++) {
      const seed = 1 + R.int(0xfffff);
      const clears = {}; units.forEach(id => { clears[id] = 0; });
      const pass = 40 + R.int(80);
      const id = units[R.int(units.length)];
      for (let k = 1; k <= 12; k++) {
        const plainIds = r => CG.ownedIds(r, units).filter(x => !C[x - 1].cond);
        const a = plainIds(recOf(seed, clears, pass, true));
        clears[id] = k;
        const b = plainIds(recOf(seed, clears, pass, true));
        const isl = CG.islandDraws(seed, id, k);
        const islPrev = CG.islandDraws(seed, id, k - 1);
        if (isl.length > islPrev.length) {
          if (a.includes(isl[isl.length - 1].id)) overlapSeen++;
          if (b.length !== a.length + 1) overlapNg++;
        }
      }
    }
    t('おまけ：クリアで 出る カードを おまけで もって いても、クリアで 1まい ふえる', overlapNg === 0 && overlapSeen > 0, [overlapNg, overlapSeen]);
    const q = CG.bonusQueue(12345, units);
    t('おまけ：おまけの ならびは ノーマルだけ・192まい・かさならない・はじめの 5まいは ちがう しま',
      q.length === 192 && new Set(q).size === 192 && q.every(x => C[x - 1].rarity === 'normal') &&
      new Set(q.slice(0, 5).map(x => C[x - 1].unit)).size === 5);
    const zero = {}; units.forEach(id => { zero[id] = 0; });
    t('おまけ：プレゼントも ごうかくも ない ときは、いままでと 同じ カード',
      J(CG.ownedIds(recOf(777, Object.assign({}, zero, { 'sansu-01': 3 }), 0, false), units)) ===
      J(CG.islandDraws(777, 'sansu-01', 3).map(d => d.id).sort((a, b) => a - b)));
    const appG = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
    t('おまけ：画面（ごうかくで ノーマル1まい・プレゼントは 5まい いかの 人に 1回だけ）',
      appG.includes('store.state.pass = Math.min(PASS_MAX, store.state.pass + 1)') &&
      appG.includes('if (store.state.gift || ownedCards(store.state).length > 5) return false;') &&
      appG.includes("'ごうかく！'"));
  }
  t('カード：309・310・319・320は はこの形・分数を 5回／10回 クリア',
    J([309, 310, 319, 320].map(id => [CG.BY_ID[id].cond.unit, CG.BY_ID[id].cond.n])) ===
    J([['sansu-16', 5], ['sansu-16', 10], ['sansu-17', 5], ['sansu-17', 10]]));
  t('カード：数字の きまり（ノーマル7まで・レア8まで・スーパーレア9まで・Aは レジェンドに 1つだけ）',
    C.every(c => { const v = [c.up, c.down, c.left, c.right], mx = Math.max(...v), a = v.filter(x => x === 10).length;
      return c.rarity === 'legend' ? a === 1 : a === 0 && mx <= { normal: 7, rare: 8, super_rare: 9 }[c.rarity]; }));
  t('カード：レアの 出やすさ 5〜50％（10回目から 50％）',
    J([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15].map(k => Math.round(CG.rareRate(k) * 100))) ===
    J([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 50, 50]));

  /* 引き方：たね＋しま＋クリア回数で きまる */
  let sameNg = 0, dupNg = 0, pityNg = 0, poolNg = 0, stopNg = 0, diff = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const s = seed * 2654 + 7;
    M.UNIT_ORDER.forEach(id => {
      const pool = CG.poolOf(id), d = CG.islandDraws(s, id, 15), d2 = CG.islandDraws(s, id, 15);
      if (J(d) !== J(d2)) sameNg++;
      if (new Set(d.map(x => x.id)).size !== d.length) dupNg++;
      if (d.length !== pool.length) stopNg++;
      if (d.some(x => !pool.some(c => c.id === x.id))) poolNg++;
      if (J(CG.islandDraws(s, id, 4)) !== J(d.slice(0, Math.min(4, d.length)))) sameNg++;
      /* ノーマルが 5回 つづいたら、レアが のこって いれば つぎは かならず レア */
      let run = 0;
      d.forEach(x => {
        const c = CG.BY_ID[x.id];
        if (run >= 5) {
          const raresLeft = pool.filter(p => p.rarity === 'rare' && !d.slice(0, d.indexOf(x)).some(y => y.id === p.id)).length;
          if (raresLeft && c.rarity !== 'rare') pityNg++;
        }
        run = c.rarity === 'normal' ? run + 1 : 0;
      });
    });
    if (J(CG.islandDraws(s, 'sansu-03', 3)) !== J(CG.islandDraws(s + 1, 'sansu-03', 3))) diff++;
  }
  t('引き方：同じ たね・同じ しま・同じ 回数なら いつも 同じ カード（400人×32島）', sameNg === 0, sameNg);
  t('引き方：同じ カードは 2まい 出ない', dupNg === 0, dupNg);
  t('引き方：その しまの カードだけが 出る', poolNg === 0, poolNg);
  t('引き方：ぜんぶ あつめたら もう 出ない（クリア回数が 多くても しまの まい数まで）', stopNg === 0, stopNg);
  t('引き方：ノーマルが 5回 つづいたら つぎは レア（てんじょう）', pityNg === 0, pityNg);
  t('引き方：たねが ちがうと 出る カードも かわる', diff > 300, diff);
  t('引き方：クリア 0回なら 1まいも 出ない', CG.islandDraws(123, 'sansu-01', 0).length === 0);

  /* とくべつな 条件 */
  const rec = (clears, perfect, wins) => {
    const c = {};
    M.UNIT_ORDER.forEach((id, i) => { c[id] = typeof clears === 'function' ? clears(id, i) : clears; });
    return { seed: 99, clears: c, perfect: perfect || 0, wins: wins || 0 };
  };
  const owned = r => new Set(CG.ownedIds(r, M.UNIT_ORDER));
  const has = (r, id) => owned(r).has(id);
  const allOnce = rec(1, 32);
  t('とくべつ：32の しまを ぜんぶ クリアで レジェンド No.190、1つ のこると まだ',
    has(allOnce, 190) && !has(rec((id, i) => i === 31 ? 0 : 1, 31), 190));
  t('とくべつ：はこの形・分数の クリアも 条件に かぞえる（カードは なくても）',
    !has(rec((id) => id === 'sansu-16' ? 0 : 1), 190));
  t('とくべつ：32の しまを ぜんぶ 5回で レジェンド No.250、2・3・4・6回の じょうけんも ある',
    has(rec(5), 250) && !has(rec(4), 250) &&
    [209, 239, 269, 299].every(id => CG.BY_ID[id].cond.type === 'all' && !CG.BY_ID[id].cond.subject) &&
    J([209, 239, 269, 299].map(id => CG.BY_ID[id].cond.n)) === J([2, 3, 4, 6]));
  t('とくべつ：ひとりで たいせんして 5回 かつと No.10', has(rec(0, 0, 5), 10) && !has(rec(0, 0, 4), 10));
  t('とくべつ：さいごの チャレンジ 3回 クリアで No.9', has(rec(0, 3, 0), 9) && !has(rec(0, 2, 0), 9));
  const isl = C.filter(c => c.cond && c.cond.type === 'island');
  t('とくべつ：しまを 10回（はこの形・分数の スーパーレアは 5回）クリアで その しまの カード',
    isl.length >= 14 && isl.every(c => c.cond.n === ([309, 319].indexOf(c.id) >= 0 ? 5 : 10) &&
      has(rec(id => id === c.cond.unit ? c.cond.n : 0), c.id) && !has(rec(id => id === c.cond.unit ? c.cond.n - 1 : 0), c.id)));
  t('とくべつ：のこりの 数が わかる（あと 3つの しま／あと 2回）',
    (() => { const p = CG.condProgress({ type: 'all', subject: '', n: 1 }, rec((id, i) => i < 29 ? 1 : 0), M.UNIT_ORDER);
      const q = CG.condProgress({ type: 'wins', n: 5 }, rec(0, 0, 3), M.UNIT_ORDER);
      return !p.done && p.left === 3 && p.unit === 'しま' && !q.done && q.left === 2 && q.unit === 'かい'; })());
  t('カード：あいことばから 同じ カードが そろう（ownedCardsは 記録から 作りなおす）',
    (() => { const st = M.newState(4); st.units['sansu-03'].clears = 6; st.units['kokugo-01'].clears = 2; st.wins = 5;
      const back = M.akDecode(M.akEncode(st, 4), 4).st;
      return J(M.ownedCards(back)) === J(M.ownedCards(st)) && M.ownedCards(st).length === 9; })(),
    J(M.ownedCards((() => { const st = M.newState(4); st.units['sansu-03'].clears = 6; st.units['kokugo-01'].clears = 2; st.wins = 5; return st; })())));

  /* デッキの きまり */
  const pick = (r, n, skip) => C.filter(c => c.rarity === r).slice(skip || 0, (skip || 0) + n).map(c => c.id);
  const [N1, N2, N3, N4, N5] = pick('normal', 5), [R1, R2, R3] = pick('rare', 3),
    [S1, S2] = pick('super_rare', 2), [L1, L2] = pick('legend', 2);
  t('デッキ：レジェンド1・スーパーレア1・レア2・ノーマル1 は OK',
    CG.deckProblem([L1, S1, R1, R2, N1]) === '');
  t('デッキ：レジェンドは 1まいまで', CG.canAdd([L1], L2) === 'レジェンドは 1まいまで だよ' && !!CG.deckProblem([L1, L2, N1, N2, N3]));
  t('デッキ：スーパーレアは 1まいまで', /スーパーレアは 1まい/.test(CG.canAdd([S1], S2)));
  t('デッキ：レアは 2まいまで', /レアは 2まい/.test(CG.canAdd([R1, R2], R3)));
  t('デッキ：ノーマルが 1まいも ない デッキは つくれない',
    !!CG.deckProblem([L1, S1, R1, R2, R3]) && !!CG.deckProblem([L1, S1, S2, R1, R2]) && !!CG.canAdd([L1, S1, R1, R2], R3));
  t('デッキ：5まい ちょうど・同じ カードは だめ',
    !!CG.deckProblem([N1, N2, N3, N4]) && !!CG.deckProblem([N1, N1, N2, N3, N4]) && CG.deckProblem([N1, N2, N3, N4, N5]) === '');
  t('カード：たくさん クリアすると 100まい いじょう あつまる',
    (() => { const st = M.newState(2); st.units['sansu-03'].clears = 15; st.units['kokugo-02'].clears = 15; st.wins = 31; st.perfect = 31;
      M.UNIT_ORDER.forEach(id => { st.units[id].clears = Math.max(st.units[id].clears, 10); });
      return M.ownedCards(st).length > 100; })());

  /* たいせんの きまり：仮の カードで たしかめる */
  const fake = (id, up, right, down, left) => { CG.BY_ID[id] = { id, up, right, down, left, rarity: 'normal' }; return id; };
  const X = fake(901, 5, 5, 5, 5), LOW = fake(902, 1, 1, 1, 1), HI = fake(903, 9, 9, 9, 9), EQ = fake(904, 5, 5, 5, 5);
  const A = fake(905, 10, 1, 1, 1);
  const board = cells => cells.map(c => c ? { id: c[0], owner: c[1] } : null);
  t('たいせん：上下左右 4つの むきで、大きい 数なら うらがえす',
    J(CG.flipsFor(board([null, [LOW, 1], null, [LOW, 1], null, [LOW, 1], null, [LOW, 1], null]), 4, X, 0).sort()) === J([1, 3, 5, 7]));
  t('たいせん：むかいあう 数を くらべる（上の カードの 下の 数）',
    CG.flipsFor(board([null, [fake(906, 9, 9, 4, 9), 1], null, null, null, null, null, null, null]), 4, X, 0).length === 1 &&
    CG.flipsFor(board([null, [fake(907, 1, 1, 6, 1), 1], null, null, null, null, null, null, null]), 4, X, 0).length === 0);
  t('たいせん：同じ 数では うらがえらない', CG.flipsFor(board([null, [EQ, 1], null, null, null, null, null, null, null]), 4, X, 0).length === 0);
  t('たいせん：A（10）は 9に かつ', CG.flipsFor(board([null, [HI, 1], null, null, null, null, null, null, null]), 4, A, 0).length === 1);
  t('たいせん：じぶんの カードは うらがえさない', CG.flipsFor(board([null, [LOW, 0], null, null, null, null, null, null, null]), 4, X, 0).length === 0);
  /* つづけて うらがえらない：0に 弱い カード、1に それに まける カード → 2に 強い カードを おいても 0は かわらない */
  const chainB = CG.placeCard({ board: board([[LOW, 1], [X, 1], null, null, null, null, null, null, null]), hands: [[HI], [LOW]], turn: 0, first: 0, last: null }, 0, 2);
  t('たいせん：うらがえった カードが つづけて うらがえす ことは ない',
    chainB.board[1].owner === 0 && chainB.board[0].owner === 1 && J(chainB.last.flips) === J([1]));
  const multi = CG.placeCard({ board: board([null, [LOW, 1], null, [LOW, 1], null, [HI, 1], null, null, null]), hands: [[X], []], turn: 0, first: 0, last: null }, 0, 4);
  t('たいせん：いちどに いくつも うらがえる（つよい カードは そのまま）',
    multi.board[1].owner === 0 && multi.board[3].owner === 0 && multi.board[5].owner === 1 && multi.turn === 1 && multi.hands[0].length === 0);
  t('たいせん：おいてある マスには おけない', CG.placeCard(multi, 0, 4) === null);
  /* さいごまで：先の人 5まい・後の人 5まい、9マス うまったら おわり。のこった 1まいも かぞえる */
  let b = CG.newBattle([LOW, LOW, LOW, LOW, LOW], [LOW, LOW, LOW, LOW, LOW], 0);
  for (let pos = 0; pos < 9; pos++) b = CG.placeCard(b, 0, pos);
  t('たいせん：9マス うまると おわり、後の人は 4まい おいて 1まい のこる',
    CG.isOver(b) && b.hands[0].length === 0 && b.hands[1].length === 1);
  t('たいせん：かずは ばんめん＋のこった 手ふだ（同じなら ひきわけ）',
    J(CG.scoreOf(b)) === J([5, 5]) && CG.winnerOf(b) === -1);
  let b2 = CG.newBattle([HI, HI, HI, HI, HI], [LOW, LOW, LOW, LOW, LOW], 1);
  for (let pos = 0; pos < 9; pos++) b2 = CG.placeCard(b2, 0, pos);
  t('たいせん：かちまけが きまる（後の 人の のこりの 1まいも 点）',
    CG.isOver(b2) && CG.scoreOf(b2)[0] + CG.scoreOf(b2)[1] === 10 && CG.winnerOf(b2) === 0, J(CG.scoreOf(b2)));
  /* コンピュータ */
  const tb = CG.newBattle([LOW], [X, LOW], 1);
  tb.board = board([null, [LOW, 0], null, [LOW, 0], null, [LOW, 0], null, null, null]);
  const mv = CG.cpuMove(tb, 1, M.makeRng(3).next);
  t('コンピュータ（ふつう）：いちばん 多く うらがえせる 所に おく', mv.pos === 4 && tb.hands[1][mv.hand] === X, J(mv));
  [901, 902, 903, 904, 905, 906, 907].forEach(id => { delete CG.BY_ID[id]; });
  let deckNg = 0;
  M.UNIT_ORDER.forEach(id => [0, 1, 2].forEach(lv => {
    const d = CG.cpuDeck(id, lv, M.makeRng(lv + 5).next);
    if (CG.deckProblem(d) || d.some(x => !CG.BY_ID[x])) deckNg++;
  }));
  t('コンピュータ：32しま×3つの つよさ、どの デッキも きまりを まもる', deckNg === 0, deckNg);
  t('コンピュータ：その しまの カードが 中心', CG.cpuDeck('sansu-03', 1, M.makeRng(1).next).filter(id => CG.BY_ID[id].unit === 'sansu-03').length >= 4);
  let strong = 0, weak = 0;
  const rr = M.makeRng(77).next;
  for (let g = 0; g < 60; g++) {
    let bb = CG.newBattle(CG.cpuDeck('sansu-05', 1, rr), CG.cpuDeck('sansu-05', 1, rr), g % 2);
    while (!CG.isOver(bb)) { const m = CG.cpuMove(bb, bb.turn === 0 ? 2 : 0, rr); bb = CG.placeCard(bb, m.hand, m.pos); }
    const w = CG.winnerOf(bb); if (w === 0) strong++; if (w === 1) weak++;
  }
  t('コンピュータ：つよいは よわいに だいたい かつ（同じ デッキで 60回）', strong > weak * 3, J({ strong, weak }));

  /* たたかいコード 13字 */
  const deck = [L1, S1, R1, R2, N1];
  const bc = M.bcEncode(deck);
  t('たたかいコード：13字で「た」から はじまり、5まいが もどる',
    Array.from(bc).length === 13 && bc[0] === 'た' && J(M.bcDecode(bc).ids) === J(deck) && M.BC_LEN === 13, bc);
  let bcNg = 0;
  for (let k = 0; k < 200; k++) {
    const r = M.makeRng(k + 1), ids = [];
    while (ids.length < 5) { const id = 1 + r.int(180); const c = C.filter(x => x.rarity === 'normal')[id - 1].id; if (!ids.includes(c)) ids.push(c); }
    if (J(M.bcDecode(M.akGroups(M.bcEncode(ids))).ids) !== J(ids)) bcNg++;
  }
  t('たたかいコード：ばらばらの デッキ200こ、ぜんぶ もどる（空白まじりでも）', bcNg === 0, bcNg);
  const bch = Array.from(bc); bch[5] = bch[5] === 'あ' ? 'い' : 'あ';
  t('たたかいコード：1字 ちがう・字の 数 ちがい・あいことばは うけつけない',
    !!M.bcDecode(bch.join('')).error && M.bcDecode(bc.slice(0, 12)).error === 'len' &&
    M.bcDecode('ま' + bc.slice(1)).error === 'app');
  /* きまりに あわない デッキの コード（作り方は 同じ）は 読みこまない */
  const badDeck = M.bcEncode([L1, L2, N1, N2, N3]);
  t('たたかいコード：きまりに あわない デッキは「deck」で ことわる', M.bcDecode(badDeck).error === 'deck' && /レジェンド/.test(M.bcDecode(badDeck).why));

  /* 画面 */
  const appC = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const htmlC = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  t('画面：ずかん・デッキ・たいせん・ともだち・おいわいの 画面が ある',
    ['viewZukan', 'viewDeck', 'viewBattleMenu', 'viewFriendSetup', 'viewPlay', 'celebrateCards', 'showCardDetail', 'showBattleCode']
      .every(f => appC.includes('function ' + f)));
  t('画面：カードの 読みこみは data/cards.js → card-game.js → app.js の じゅん',
    htmlC.indexOf('data/cards.js') > 0 && htmlC.indexOf('data/cards.js') < htmlC.indexOf('card-game.js') &&
    htmlC.indexOf('card-game.js') < htmlC.indexOf('src="app.js"'));
  t('画面：ともだちと たいせんでは 上の 人の 手ふだを 180ど まわす（ばんめんは べつに 回す）',
    /\.bt-area\.turned[^{]*\{[^}]*rotate\(180deg\)/.test(htmlC) && appC.includes("top-hand' + (friend ? ' turned' : '')") &&
    !/bt-area center[^']*turned/.test(appC));
  t('画面：ともだちと たいせんでは ばんめんを ばんの 人の ほうへ 回す（ルールは かわらない・回る あいだは おせない）',
    /\.bt-board\.face1 \{ transform: rotate\(180deg\); \}/.test(htmlC) &&
    /@keyframes bt-spin-1/.test(htmlC) && /@keyframes bt-spin-0/.test(htmlC) &&
    appC.includes("var face = battle.kind === 'friend' ? battle.facing || 0 : 0;") &&
    appC.includes('battle.turning = needsTurn();') && appC.includes('&& !battle.turning;') &&
    appC.includes('facing: first') && /\.bt-board\.spin \{ animation: none !important; \}/.test(htmlC));
  t('画面：2人は「あお」「あか」で よぶ（色と 字の 両方。○△・上下の よび名は つかわない）',
    htmlC.includes('.bt-cell.own0') && htmlC.includes('.bt-cell.own1') && htmlC.includes('.bt-tag.t0') &&
    appC.includes("var TEAM = ['あお', 'あか'];") && appC.includes("teamTag(x.owner, 'bt-cell-tag')") &&
    appC.includes("friend: ['あおの 人', 'あかの 人']") && appC.includes('あなたは <b class="bt-team c') &&
    !/'○' : '△'|下の 人の かち|上の 人の かち|下の 人が さき|上の 人が さき/.test(appC));
  t('画面：「何まい かえせるか」は いつも 出す',
    appC.includes('CG.flipsFor(b.board, pos, selId, b.turn).length') && appC.includes('bt-preview'));
  t('画面：光の 動きは 動きを へらす 設定で とまり、ばんめんでは 出さない',
    /prefers-reduced-motion: reduce\)\s*\{\s*\.card-fx/.test(htmlC) && appC.includes("cls: 'board-card', fx: false"));
  t('画面：光は 数字の まると 名前の 帯を よけた 絵の 所だけ',
    /\.card-fx \{[^}]*left: 15%; right: 15%; top: 11%; height: 52%/.test(htmlC));
  t('画面：カードに わくを 足さない（.card に border を つけない）',
    !/\.card(-img)? \{[^}]*border:/.test(htmlC));
  t('画面：答えの あとの 説明は 下の ならび（ヒント｜説明｜つぎへ）の まん中に 出し、ボタンに かさならない',
    /'<div class="q-nav">' \+[\s\S]{0,260}'<div class="q-feedback" id="q-feedback"><\/div>' \+\s*'<button class="main-btn" id="btn-next-q"/.test(appC) &&
    /\.q-feedback \{ flex: 1; min-width: 0; height: 104px;/.test(htmlC) && /\.q-feedback > \* \{ max-height: 104px; overflow-y: auto;/.test(htmlC));
  t('ちず：しまの 絵の わくは 正方形（8×4 の 絵の シートと ずれない）', (function () {
    var m = /\.sea-island-img \{[^}]*\}/.exec(htmlC);
    var svg = fs.readFileSync(path.join(__dirname, 'assets/img/rpg-islands-cut.svg'), 'utf8');
    return !!m && /aspect-ratio: 1;/.test(m[0]) && /width="400" height="200"/.test(svg) &&
      /\.sprite \{[^}]*background-size: 800% 400%/.test(htmlC);
  })());
  t('ちず：32の しまの 場所は ぜんぶ 画面の 中で、かさならない ならび', (function () {
    var b = appC.slice(appC.indexOf('var MAP_SPOTS'), appC.indexOf('function viewRpgMap'));
    var pts = (b.match(/\[\d+(\.\d+)?, \d+(\.\d+)?\]/g) || []).map(function (x) { return JSON.parse(x); });
    var ok = pts.length === 32;
    pts.forEach(function (a, i) {
      if (a[0] < 6 || a[0] > 94 || a[1] < 14 || a[1] > 89) ok = false;
      pts.forEach(function (c, j) {
        if (i < j && Math.abs(a[0] - c[0]) < 10 && Math.abs(a[1] - c[1]) < 17) ok = false;
      });
    });
    return ok;
  })());
  t('たいせん：カードが 5まい そろうまでは たいせん できない（カードを かさない）',
    appC.includes('function viewBattleLocked') && appC.includes('if (!deckReady()) { viewBattleLocked(); return; }') &&
    (appC.match(/if \(!deckReady\(\)\)/g) || []).length >= 4 && !appC.includes('LOAN_ORDER'));
  t('画面：ぜんぶ あつめた しまは「ぜんぶ あつめたよ」', appC.includes('この しまの カードは ぜんぶ あつめたよ'));
  t('画面：カードの 数は 320まい（300の 書きこみが ない）',
    appC.includes('CG.CARDS.length') && !/\/300|300枚/.test(appC));
}

/* ---------- 結果 ---------- */
let fail = 0;
rows.forEach(r => {
  console.log((r.ok ? 'OK  ' : 'NG  ') + r.name + (r.ok || !r.detail ? '' : '  → ' + r.detail));
  if (!r.ok) fail++;
});
console.log(`\n${rows.length - fail}/${rows.length} 通過`);
process.exit(fail ? 1 : 0);
