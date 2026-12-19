/* 子どもに見せる文を ぜんぶ集める（ふりがな辞書づくり・テスト用）。
   node から require して使う。問題は乱数で作るので、たくさん作って集める。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load(extra) {
  const box = {};
  const ctx = vm.createContext({ globalThis: box, console });
  const files = ['data/youryou.js', 'data/kanji.js', 'data/furigana.js', 'data/kokugo.js', 'data/sansu.js', 'app.js'];
  files.forEach(f => {
    const p = path.join(__dirname, '..', f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
  });
  return box;
}

function walk(v, out, skipKeys) {
  if (v === null || v === undefined) return;
  if (typeof v === 'string') { out.push(v); return; }
  if (Array.isArray(v)) { v.forEach(x => walk(x, out, skipKeys)); return; }
  if (typeof v === 'object') {
    Object.keys(v).forEach(k => {
      if (skipKeys && skipKeys.indexOf(k) >= 0) return;
      if (k === 'machigai') { Object.keys(v[k]).forEach(x => out.push(x)); walk(Object.values(v[k]), out); return; }
      walk(v[k], out, skipKeys);
    });
  }
}

/* perUnit: 1単元・1レベル・1モードあたりの問題数 */
function collect(box, perUnit) {
  const M = box.Marugoto;
  const strs = [];
  const skip = ['type', 'kind', 'color', 'shape', 'id', 'mode', 'who', 'scene', 'path', 'icon', 'unit'];
  let seed = 1;
  M.UNITS.forEach(u => {
    strs.push(u.name);
    walk(u.wakaru, strs, skip);
    walk(u.tashikame, strs, skip);
    walk(u.machigaiTypes || u.machigai, strs, skip);
    ['yatte', 'renshu', 'tashikame'].forEach(mode => {
      for (let lv = 0; lv <= 3; lv++) {
        for (let k = 0; k < perUnit; k++) {
          const q = u.mondai.make(M.makeRng(seed++), lv, mode, u.id === 'kokugo-10' ? (k % 17) : 0);
          walk({ text: q.text, choices: q.choices, hint: q.hint, explain: q.explain,
            machigai: q.machigai || {}, visual: q.visual }, strs, skip);
        }
      }
    });
  });
  M.RPG.forEach(r => strs.push(r[0], r[1], r[2]));
  M.UI_TEXT.forEach(t => strs.push(t));
  return strs.filter(s => typeof s === 'string' && /[一-鿿々]/.test(s));
}

module.exports = { load, collect };
