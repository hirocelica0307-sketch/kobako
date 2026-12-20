/* カード一覧（cards/card-catalog.json）から data/cards.js を作る。
   node tools/build-cards.js
   - カード番号・数字・レアリティは カタログの まま（番号は ぜったいに かえない）。
   - island（どの しまの カードか）と obtain（入手条件の 文）を、アプリが
     判定できる 形（unit・cond）に なおす。読めない 文が あれば 止まる。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const box = {};
const ctx = vm.createContext({ globalThis: box, console });
['data/kokugo.js', 'data/sansu.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx));
const UNITS = (box.MarugotoKokugo || []).concat(box.MarugotoSansu || []);
/* カタログの しまの 名前 → 単元（名前の 書き方が 単元表と 少し ちがうので 表で きめる） */
const ISLAND = {
  'かたかなで書くことば': 'kokugo-01', 'ことばの書き方': 'kokugo-02', 'なかまになることば': 'kokugo-03',
  'はんたい・にたいみのことば': 'kokugo-04', 'しゅごとじゅつ語': 'kokugo-05', 'ていねいなことば': 'kokugo-06',
  'じゅんじょ': 'kokugo-07', 'ちがうところ・同じところ': 'kokugo-08', 'ことばあそび・むかしからの言い方': 'kokugo-09',
  'かん字（2年の160字': 'kokugo-10', '話す・聞くメモ': 'kokugo-11', '書くメモとよみかえし': 'kokugo-12',
  '読む（せつめい文': 'kokugo-13', '読む（ものがたり': 'kokugo-14', '読書のきろく': 'kokugo-15',
  'ひょうとグラフ': 'sansu-01', 'たし算とひき算': 'sansu-02', '時こくと時間': 'sansu-03', '長さ': 'sansu-04',
  'ひっ算(1)': 'sansu-05', '100をこえる数': 'sansu-06', 'かさ': 'sansu-07', 'ひっ算(2)': 'sansu-08',
  'しきと計算': 'sansu-09', 'かけ算(1)': 'sansu-10', 'かけ算(2)': 'sansu-11', '三角形と四角形': 'sansu-12',
  'かけ算のきまり': 'sansu-13', '100cmをこえる長さ': 'sansu-14', '1000をこえる数': 'sansu-15',
  'はこの形': 'sansu-16', '分数': 'sansu-17'
};
/* 「読む（せつめい文）」と 版1の「読む（せつめい文」の どちらでも 読めるように、とじかっこは 見ない */
function shortName(text) {
  return String(text).replace(/^.*／/, '').replace(/^(算数|国語)「/, '').replace(/」$/, '').replace(/）$/, '');
}
function unitOf(text) {
  const id = ISLAND[shortName(text)];
  if (!id || !UNITS.some(u => u.id === id)) throw new Error('しまの 名前が 読めない: ' + text);
  return id;
}
function condOf(c) {
  const o = c.obtain;
  let m;
  if (c.obtain_type === 'island_pool') return null;
  if (o === '32の島を全部クリア') return { type: 'all', subject: '', n: 1 };
  if ((m = o.match(/^32の島を全部(\d+)回ずつクリア$/))) return { type: 'all', subject: '', n: +m[1] };
  if (o === '算数の島を全部クリア') return { type: 'all', subject: 'sansu', n: 1 };
  if ((m = o.match(/^算数の島を全部(\d+)回ずつクリア$/))) return { type: 'all', subject: 'sansu', n: +m[1] };
  if (o === '国語の島を全部クリア') return { type: 'all', subject: 'kokugo', n: 1 };
  if ((m = o.match(/^国語の島を全部(\d+)回ずつクリア$/))) return { type: 'all', subject: 'kokugo', n: +m[1] };
  if ((m = o.match(/^さいごのチャレンジ全問正解を累計(\d+)回$/))) return { type: 'perfect', n: +m[1] };
  if ((m = o.match(/^ひとり対戦で(\d+)回勝つ$/))) return { type: 'wins', n: +m[1] };
  if ((m = o.match(/^(.*)の島を(\d+)回クリア$/))) return { type: 'island', unit: unitOf(m[1]), n: +m[2] };
  throw new Error('条件が 読めない: ' + o);
}

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'cards', 'card-catalog.json'), 'utf8'));
const cards = catalog.map((c, i) => {
  if (c.id !== i + 1) throw new Error('番号が つながって いない: ' + c.id);
  const n = c.numbers;
  return {
    id: c.id, name: c.name, reading: c.reading, series: c.series, kind: c.kind, stage: c.stage,
    rarity: c.rarity, up: n.up, right: n.right, down: n.down, left: n.left, pattern: c.pattern,
    unit: unitOf(c.island), pool: c.obtain_type === 'island_pool', cond: condOf(c)
  };
});

/* 版2：301〜320（はこの形・分数）を うしろに たし、絵・名前・数字を 新しい カタログに した。
   1〜300の 番号・レアリティ・しまの プール・抽選は 版1と 同じなので、もって いる カードの 番号は かわらない。 */
const VERSION = 2;
const out = '/* カード ' + cards.length + 'まい（cards/card-catalog.json から tools/build-cards.js で 作った もの。手で 書きかえない）\n' +
  '   版' + VERSION + '：番号・しまの プール・入手条件は かえない（かえると あいことばから 計算する\n' +
  '   もちものが かわって しまう）。ふやす ときは 版を 上げて うしろに たす。 */\n' +
  '(function (g) {\n  g.MarugotoCardData = { version: ' + VERSION + ', cards: [\n' +
  cards.map(c => '    ' + JSON.stringify(c)).join(',\n') + '\n  ] };\n' +
  '})(typeof globalThis !== \'undefined\' ? globalThis : this);\n';
fs.writeFileSync(path.join(ROOT, 'data', 'cards.js'), out);
const per = {};
cards.forEach(c => { const k = c.pool ? c.unit : 'special'; per[k] = (per[k] || 0) + 1; });
console.log('cards:', cards.length, JSON.stringify(per));
