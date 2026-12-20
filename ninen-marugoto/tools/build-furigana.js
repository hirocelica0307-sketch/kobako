/* ふりがな辞書（data/furigana.js）を作る道具。
   使い方（ninen-marugoto フォルダで）:
     npm install --no-save kuromoji@0.1.2   （形態素解析。アプリには入れない）
     node tools/build-furigana.js
   子どもに見せる文をぜんぶ集め、2年の漢字をふくむ「漢字のつながり」ごとに
   読みを調べて、後ろにつづくかな（1〜2字）で読みを分けた表を作る。
   数字のあとの「分・羽」などの読みかわり（いっぷん・さんば）は app.js の
   きまりで直す。手で直した読みは OVERRIDE に書く（作り直しても残る）。 */
'use strict';
const fs = require('fs');
const path = require('path');
const { load, collect } = require('./collect-strings');

let kuromoji;
try { kuromoji = require('kuromoji'); } catch (e) {
  console.error('kuromoji がありません。npm install --no-save kuromoji@0.1.2 を先に。');
  process.exit(1);
}
const OVERRIDE = require('./furigana-override.json');

const kata2hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const isKanji = c => /[一-鿿々]/.test(c);
const PER_UNIT = +(process.argv[2] || 400);

const box = load();
const K = box.MarugotoKanji;
const G2 = new Set([...K.g2]);
const strs = [...new Set(collect(box, PER_UNIT).map(s =>
  box.Marugoto.plainText(s).replace(/[0-9０-９]+/g, '2')))];
console.error('文の数', strs.length);

kuromoji.builder({ dicPath: path.dirname(require.resolve('kuromoji')) + '/../dict' }).build((err, tk) => {
  if (err) throw err;
  const table = {};          /* run -> next -> reading -> count */
  const examples = {};
  strs.forEach(str => {
    const toks = tk.tokenize(str);
    /* 文字ごとに、その字をふくむトークンの読みを割りあてる */
    const chars = Array.from(str);
    const charReading = new Array(chars.length).fill(null);
    let pos = 0;
    toks.forEach(t => {
      const surf = Array.from(t.surface_form);
      const reading = t.reading && t.reading !== '*' ? kata2hira(t.reading) : null;
      const start = pos; pos += surf.length;
      if (!surf.some(isKanji) || !reading) return;
      /* かなの部分をそのまま、漢字のつながりを (.+?) にして読みと合わせ、
         漢字のつながりごとの読みを出す（例：書き方＝かきかた → 書=か、方=かた） */
      const parts = [];
      surf.forEach((c, k) => {
        const kj = isKanji(c);
        if (parts.length && parts[parts.length - 1].kj === kj) parts[parts.length - 1].s += c;
        else parts.push({ kj, s: c, at: start + k });
      });
      const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('^' + parts.map(pt => pt.kj ? '(.+?)' : esc(kata2hira(pt.s))).join('') + '$');
      const m = reading.match(re);
      if (!m) return;
      let gi = 1;
      parts.forEach(pt => {
        if (!pt.kj) return;
        charReading[pt.at] = { len: Array.from(pt.s).length, r: m[gi++] };
      });
    });
    /* 漢字のつながり（run）ごとに読みを組み立てる */
    for (let i = 0; i < chars.length;) {
      if (!isKanji(chars[i])) { i++; continue; }
      let j = i; while (j < chars.length && isKanji(chars[j])) j++;
      const run = chars.slice(i, j).join('');
      /* 「毎」のように かぎかっこで 1字だけ かこんだものは 漢字そのものの 話なので 数えない */
      const lone = j - i === 1 && chars[i - 1] === '「' && chars[j] === '」';
      if (!lone && [...run].some(c => G2.has(c))) {
        let reading = '', ok = true;
        for (let k = i; k < j;) {
          const cr = charReading[k];
          if (!cr || k + cr.len > j) { ok = false; break; }
          reading += cr.r; k += cr.len;
        }
        if (ok && reading) {
          const next = chars.slice(j, j + 2).join('').replace(/[^ぁ-んァ-ヶー].*$/, '') || '$';
          const prevDigit = i > 0 && /[0-9]/.test(chars[i - 1]) ? '#' : '';
          const key = prevDigit + run;
          table[key] = table[key] || {};
          table[key][next] = table[key][next] || {};
          table[key][next][reading] = (table[key][next][reading] || 0) + 1;
          if (!examples[key]) examples[key] = str.slice(0, 40);
        } else {
          (examples.__fail = examples.__fail || []).push(run + '｜' + str.slice(0, 30));
        }
      }
      i = j;
    }
  });
  /* 表を小さくする：つづくかなで読みが変わらないものは1つにまとめる */
  const out = {}, review = [];
  Object.keys(table).sort().forEach(key => {
    const byNext = table[key];
    const total = {};
    Object.values(byNext).forEach(m => Object.entries(m).forEach(([r, c]) => { total[r] = (total[r] || 0) + c; }));
    const best = Object.entries(total).sort((x, y) => y[1] - x[1])[0][0];
    const entry = { '': best };
    Object.entries(byNext).forEach(([next, m]) => {
      const b = Object.entries(m).sort((x, y) => y[1] - x[1])[0][0];
      if (b !== best) {
        entry[next] = b; /* つづくかな（$はかながつづかない）で読みがかわる */
      }
      if (Object.keys(m).length > 1) review.push(key + ' +' + next + ' ' + JSON.stringify(m));
    });
    out[key] = entry;
  });
  Object.entries(OVERRIDE).forEach(([key, v]) => {
    if (key.charAt(0) === '_') return; /* _ で始まるキーは説明 */
    if (v === null) delete out[key];
    else out[key] = typeof v === 'string' ? { '': v } : v;
  });
  const js = '/* ふりがな辞書（tools/build-furigana.js で自動生成。手で直すときは\n' +
    '   tools/furigana-override.json に書いてから作り直す）。\n' +
    '   キー＝2年の漢字をふくむ漢字のつながり（先頭の # は数字のあと）、\n' +
    '   値＝{ 後ろにつづくかな: 読み }（"" はふつうの読み、"$" はかながつづかないとき）。 */\n' +
    '(function (g) {\n  g.MarugotoFurigana = ' + JSON.stringify(out, null, 0).replace(/\},"/g, '},\n    "') + ';\n' +
    '})(typeof globalThis !== \'undefined\' ? globalThis : this);\n';
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'furigana.js'), js);
  fs.writeFileSync(path.join(__dirname, 'furigana-review.txt'),
    review.join('\n') + '\n\n--- 読めなかったもの ---\n' + [...new Set(examples.__fail || [])].join('\n'));
  console.error('語の数', Object.keys(out).length, '要確認', review.length, '読めない', (examples.__fail || []).length);
});
