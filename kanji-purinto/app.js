/* 漢字プリ＆テスト作成支援：画面 */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mm = v => v.toFixed(2) + 'mm';
const abs = (cls, x, y, w, h) => { const e = el('div', 'ab ' + (cls || '')); e.style.left = mm(x); e.style.top = mm(y); if (w !== undefined) e.style.width = mm(w); if (h !== undefined) e.style.height = mm(h); return e; };
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';


/* ---------- 保存 ---------- */
const LS_KEY = 'kanji-purinto:v1';
const DEF = {
  tab: 'test', bank: '', units: '', hidden: [], saved: [], bw: true,
  test: { title: '二年 かんじテスト', count: 10, kind: 'kaki', yomi: 5, range: 'kanji', terms: [1], units: [], kanji: [],
          src: { app: true, mine: true }, cross: true, date: true, answers: true, seed: 1, questions: null },
  note: { title: '二年 かんじノート', size: 84, paper: 'B5', words: '', kanji: [], per: 2, date: true, trace: 'dark' },
};
const clone = o => JSON.parse(JSON.stringify(o));
function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { s = null; }
  const st = clone(DEF);
  if (s && typeof s === 'object') {
    ['tab', 'bank', 'units'].forEach(k => { if (typeof s[k] === 'string') st[k] = s[k]; });
    if (typeof s.bw === 'boolean') st.bw = s.bw;
    ['hidden', 'saved'].forEach(k => { if (Array.isArray(s[k])) st[k] = s[k]; });
    if (s.test) Object.assign(st.test, s.test);
    st.test.src = Object.assign({ app: true, mine: true }, st.test.src);
    if (s.note) Object.assign(st.note, s.note);
  }
  return st;
}
let st = load();
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(st)); } catch (e) { /* 保存できない ときも うごかす */ } }, 200);
}

let toastTimer = 0;
function toast(msg, ms) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms || 2600);
}

/* ---------- データ ---------- */
let bankItems = [], unitData = { units: [], errors: [] };
const appItems = KP.parseBank(window.KP_BUILTIN || '').filter(p => !p.error);   // アプリに 入って いる 例文（data.js）
const appLines = new Set(appItems.map(p => p.line));
function parseData() {
  bankItems = KP.parseBank(st.bank);
  unitData = KP.parseUnits(st.units);
}
const mineOk = () => bankItems.filter(p => !p.error);
/* テストに つかう 例文（えらんだ もと・「出さない」を のぞく） */
const pool = () => KP.mergeBanks(st.test.src.mine ? mineOk() : [], st.test.src.app ? appItems : [], st.hidden);
/* ノートの ことばに つかう 例文（自分の ＋ アプリの） */
const wordPool = () => KP.mergeBanks(mineOk(), appItems, st.hidden);
function curRange() {
  const t = st.test;
  const sel = t.range === 'term' ? t.terms : t.range === 'unit' ? t.units : t.kanji;
  return KP.rangeOf(unitData.units, t.range, sel);
}
function kinds() {
  const t = st.test, n = t.count;
  if (t.kind === 'yomi') return { yomi: n, kaki: 0 };
  if (t.kind === 'kaki') return { yomi: 0, kaki: n };
  const y = Math.max(0, Math.min(n, t.yomi));
  return { yomi: y, kaki: n - y };
}
let lastShort = 0;
function regen(newSeed) {
  if (newSeed) st.test.seed = Math.floor(Math.random() * 1e9);
  const res = KP.pickQuestions(pool(), curRange(), kinds(), st.test.seed);
  st.test.questions = res.questions;
  lastShort = res.short;
  save();
}

/* ================================================================
   テストの 紙
   ================================================================ */
function sentenceTokens(p, kind, c, answer, cross) {
  const b = KP.BOX * c, sw = KP.SIDE * c;
  const out = [];
  const tk = (h) => { const t = el('div', 'tk'); t.style.width = mm(b + sw); if (h) { t.style.height = mm(h); t.style.margin = `${mm(KP.ROOM * c)} 0`; } const m = el('div', 'tm'); m.style.width = mm(b); const s = el('div', 'ts'); s.style.width = mm(sw); t.append(m, s); return { t, m, s }; };
  const plain = (text) => {
    if (!text.trim()) return;
    const { t, m } = tk();
    const d = el('div', 'ptxt', text.trim());
    d.style.fontSize = mm(c * 0.92); d.style.lineHeight = mm(b);
    m.append(d); out.push(t);
  };
  const T = p.target;
  plain(p.before);
  if (kind === 'kaki') {
    const n = T.chars.length;
    if (!T.kana) {
      // 漢字 1字に □ 1つ。読みがなは その □の 右に、□の 高さに あわせて 入れる
      const gap = KP.GAP * c, H = n * b + (n - 1) * gap;
      const { t, m, s } = tk(H);
      m.style.justifyContent = 'flex-start'; m.style.gap = mm(gap);
      T.chars.forEach(ch => {
        const k = el('div', 'kbox' + (cross ? ' cross' : '')); k.style.width = mm(b); k.style.height = mm(b);
        if (answer) { const a = el('span', 'ansk', ch); a.style.fontSize = mm(c * 1.05); k.append(a); }
        m.append(k);
      });
      T.spans.forEach(sp => sideReading(s, sp.reading, sp.start * (b + gap), sp.len * b + (sp.len - 1) * gap, c));
      out.push(t);
    } else {
      // 送りがな つき：（ ）の 中を 1字ずつの 高さ b に わけて、読みも その 字の となりに
      const pad = KP.BRK * c, H = n * b + pad * 2;
      const { t, m, s } = tk(H);
      const k = el('div', 'brk'); k.style.width = mm(b); k.style.height = mm(H); k.style.setProperty('--pad', mm(pad));
      if (answer) T.chars.forEach((ch, i) => {
        const a = el('span', 'ansk', ch); a.style.fontSize = mm(c * 1.05);
        a.style.top = mm(pad + i * b); a.style.height = mm(b); k.append(a);
      });
      m.append(k);
      T.spans.forEach(sp => sideReading(s, sp.reading, pad + sp.start * b, sp.len * b, c));
      out.push(t);
    }
  } else {
    // 読み：漢字の かたまりごとに、右に 読みを 書く わく。かなは そのまま
    KP.yomiGroups(T).forEach(gp => {
      const txt = T.chars.slice(gp.start, gp.start + gp.len).join('');
      if (gp.kana) { plain(txt); return; }
      const rl = [...gp.reading].length;
      const H = (Math.max(gp.len, rl * KP.YK) + 0.3) * c;
      const { t, m, s } = tk(H);
      const d = el('div', 'ptxt', txt); d.style.fontSize = mm(c * 0.92); d.style.lineHeight = mm(b);
      m.append(d);
      const box = el('div', 'ybox'); box.style.width = mm(sw - 1);
      if (answer) { const a = el('span', 'ansk', gp.reading); a.style.fontSize = mm(Math.min(c * 0.6, (H - 1) / rl * 0.95, (sw - 1.6) * 0.95)); box.append(a); }
      s.append(box);
      out.push(t);
    });
    plain(p.after);
    return out;
  }
  plain(p.after);
  return out;
}
/* 読みがなを、右の らんの top から 高さ H の ところに、まんなか そろえで 1字ずつ ならべる */
function sideReading(s, reading, top, H, c) {
  const chars = [...reading], n = chars.length;
  const fs = Math.min(c * 0.42, H / n * 0.92);
  const r = el('div', 'side-yomi');
  r.style.top = mm(top); r.style.height = mm(H); r.style.fontSize = mm(fs);
  r.style.gap = mm(Math.max(0, Math.min(fs * 0.25, (H - n * fs) / (n + 1))));
  chars.forEach(ch => r.append(el('span', '', ch)));
  s.append(r);
}

function testSheet(questions, answer) {
  const t = st.test, g = KP.testGeometry(t.count);
  const sheet = el('div', 'sheet p-' + g.paper + (st.bw ? ' bw' : ''));
  sheet.style.width = mm(g.w); sheet.style.height = mm(g.h - 0.4);
  const innerH = g.h - g.m * 2;

  // だい名・名前（右はし）
  const headX = g.w - g.m - g.headW;
  const head = abs('t-head', headX, g.m, g.headW, innerH);
  const title = el('div', 'vt t-title', t.title || '');
  if (answer) title.append(el('span', 'ans-mark', '　こたえ'));
  head.append(title);
  if (t.date) head.append(el('div', 'vt t-date', '月　　日'));
  head.append(el('div', 'vt t-name', 'なまえ'), el('div', 't-namebox'));
  sheet.append(head);

  // もんだい
  const qx = headX - g.qW;
  sheet.append(abs('t-qarea', qx, g.m, g.qW, innerH));
  for (let r = 1; r < g.rows; r++) sheet.append(abs('q-row-sep', qx, g.m + r * g.rowH, g.qW, 0));
  for (let i = 0; i < t.count; i++) {
    const row = Math.floor(i / g.perRow), col = i % g.perRow;
    const q = abs('q' + (col === g.perRow - 1 ? ' first-col' : ''), headX - (col + 1) * g.colW, g.m + row * g.rowH, g.colW, g.rowH);
    const item = questions[i];
    const p = item && KP.parseSentence(item.line);
    if (p && !p.error) {
      const c = KP.charSize(p, item.kind, g);
      const qi = el('div', 'qi');
      const num = el('div', 'tk'); num.style.width = mm((KP.BOX + KP.SIDE) * c); num.style.height = mm(KP.NUM_H);
      const nm = el('div', 'tm qn', CIRCLED[i] || String(i + 1)); nm.style.width = mm(KP.BOX * c); nm.style.fontSize = mm(g.rows === 1 ? 6 : 5);
      num.append(nm);
      qi.append(num, ...sentenceTokens(p, item.kind, c, answer, t.cross));
      q.append(qi);
      if (!answer) q.append(qTools(i));
    } else if (!answer) {
      q.append(el('div', 'q-empty', '（例文が たりません）'));
    }
    sheet.append(q);
  }

  // れんしゅうの マス（左はし。よこ2れつ・たて10マス）
  const py = g.m + (innerH - g.sq * 10) / 2;
  const pr = abs('practice', g.m, py, g.practiceW, g.sq * 10);
  for (let i = 0; i < 20; i++) { const d = el('div'); d.style.height = mm(g.sq); pr.append(d); }
  sheet.append(pr);
  const lb = abs('vt p-label', g.m + g.practiceW + 1, py, g.labelW, undefined);
  lb.textContent = 'れんしゅう';
  sheet.append(lb);
  return sheet;
}

function qTools(i) {
  const box = el('div', 'qtools');
  const mk = (label, title, fn) => { const b = el('button', '', label); b.title = title; b.addEventListener('click', e => { e.stopPropagation(); fn(i); }); box.append(b); };
  mk('⇄ 別の文', 'この 漢字が 入った 別の 文に 入れかえる', swapQ);
  mk('直す', 'この 例文を 直す', editQ);
  mk('出さない', 'この 例文を もう 出さない', hideQ);
  return box;
}
function swapQ(i) {
  const qs = st.test.questions;
  const nq = KP.swapSameKanji(qs, i, pool(), curRange(), Math.floor(Math.random() * 1e9));
  if (!nq) {
    const p = KP.parseSentence(qs[i].line);
    toast(`「${p.error ? '' : p.target.kanji.join('・')}」が 入った 別の 文は もう ありません（「例文・単元」で ふやせます）`, 3600);
    return;
  }
  qs[i] = { line: nq.line, kind: nq.kind }; save(); renderAll();
}
function editQ(i) {
  const q = st.test.questions[i];
  const v = prompt('例文を 直します（[ ] と ( ) の 書き方は そのまま）', q.line);
  if (v === null) return;
  const p = KP.parseSentence(v);
  if (p.error) { alert(p.error); return; }
  let found = false;
  st.bank = st.bank.split(/\r?\n/).map(l => { if (!found && KP.normalize(l) === q.line) { found = true; return p.line; } return l; }).join('\n');
  if (!found) {
    // アプリの 文は、直した 文を 自分の 例文に たして、もとの 文は 出さない ことに する
    st.bank = (st.bank.trim() ? st.bank.replace(/\s*$/, '\n') : '') + p.line;
    if (appLines.has(q.line) && q.line !== p.line && !st.hidden.includes(q.line)) st.hidden.push(q.line);
    st.test.src.mine = true;
  }
  q.line = p.line;
  parseData(); save(); renderAll(); renderData();
  toast('例文を 直しました');
}
function hideQ(i) {
  const qs = st.test.questions;
  if (!st.hidden.includes(qs[i].line)) st.hidden.push(qs[i].line);
  const nq = KP.swapSameKanji(qs, i, pool(), curRange(), Math.floor(Math.random() * 1e9)) ||
             KP.replaceOne(qs, i, pool(), curRange(), Math.floor(Math.random() * 1e9));
  if (nq) qs[i] = { line: nq.line, kind: nq.kind }; else qs.splice(i, 1);
  save(); renderAll(); renderData();
  toast('もう 出しません（「例文・単元」で もどせます）', 3200);
}

/* ================================================================
   ノートの 紙
   ================================================================ */
const SVGNS = 'http://www.w3.org/2000/svg';
function noteSheet(cols, g) {
  const t = st.note;
  const sheet = el('div', 'sheet p-' + g.paper + (st.bw ? ' bw' : '') + ' tr-' + (t.trace || 'dark'));
  sheet.style.width = mm(g.pw); sheet.style.height = mm(g.ph - 0.4);

  const head = abs('n-head', g.left, g.top - g.headH, g.gridW, g.headH - 2);
  const name = el('span', 'n-name');
  head.append(el('span', 'n-title', t.title || ''));
  if (t.date) head.append(el('span', '', '　　月　　日　　曜日'));
  head.append(el('span', '', 'なまえ'), name);
  sheet.append(head);

  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('width', mm(g.pw)); svg.setAttribute('height', mm(g.ph));
  svg.setAttribute('viewBox', `0 0 ${g.pw} ${g.ph}`);
  svg.style.position = 'absolute'; svg.style.left = 0; svg.style.top = 0;
  const line = (x1, y1, x2, y2, w, color, dash) => {
    const l = document.createElementNS(SVGNS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('stroke', color); l.setAttribute('stroke-width', w);
    if (dash) l.setAttribute('stroke-dasharray', dash);
    svg.append(l);
  };
  const L = g.left, T = g.top, R = g.left + g.gridW, B = g.top + g.gridH, step = g.w + g.rubyW;
  // 白黒：うすい 色は 印刷で 点々に なって 消えやすいので、黒〜こい グレーの 線を すこし ふとく
  const P = st.bw
    ? { main: '#000', cell: '#333', cross: '#6b6b6b', wMain: 0.45, wCol: 0.35, wCell: 0.25, wCross: 0.22, dash: '1.1 0.9' }
    : { main: '#5f9fcf', cell: '#5f9fcf', cross: '#a8cbe6', wMain: 0.45, wCol: 0.35, wCell: 0.2, wCross: 0.18, dash: '0.9 0.9' };
  for (let i = 0; i < g.cols; i++) {
    const xr = R - i * step, xm = xr - g.rubyW, xl = xm - g.w;
    line(xm, T, xm, B, P.wCell, P.cell);                                    // マスと 読みがなの さかい
    line(xl, T, xl, B, P.wCol, P.main);                                     // 行の さかい
    line(xl + g.w / 2, T, xl + g.w / 2, B, P.wCross, P.cross, P.dash);      // 十字（たて）
    for (let r = 0; r < g.rows; r++) line(xl, T + (r + 0.5) * g.h, xm, T + (r + 0.5) * g.h, P.wCross, P.cross, P.dash); // 十字（よこ）
  }
  for (let r = 1; r < g.rows; r++) line(L, T + r * g.h, R, T + r * g.h, P.wCell, P.cell);
  line(L, T, R, T, P.wMain, P.main); line(L, B, R, B, P.wMain, P.main); line(L, T, L, B, P.wMain, P.main); line(R, T, R, B, P.wMain, P.main);
  sheet.append(svg);

  const fs = Math.min(g.w, g.h) * 0.8;
  cols.forEach((col, i) => {
    const xr = R - i * step, xm = xr - g.rubyW, xl = xm - g.w;
    col.cells.forEach((ch, r) => {
      const d = abs('n-cell', xl, T + r * g.h, g.w, g.h);
      const s = el('span', '', ch); s.style.fontSize = mm(fs);
      d.append(s); sheet.append(d);
    });
    col.rubies.forEach(rb => {
      const H = rb.len * g.h, n = [...rb.reading].length;
      const d = abs('n-ruby', xm, T + rb.start * g.h, g.rubyW, H, rb.reading);
      d.textContent = rb.reading;
      d.style.fontSize = mm(Math.min(g.rubyW * 0.8, g.h * 0.32, H / n * 0.92));
      sheet.append(d);
    });
  });
  return sheet;
}

/* ================================================================
   画面を かく
   ================================================================ */
/* プリントの 字の 書体を しらべる（その 端末に 入って いる 教科書体） */
const FONTS = [
  ['UD Digi Kyokasho NK-R', 'UDデジタル教科書体'], ['UD デジタル 教科書体 NK-R', 'UDデジタル教科書体'],
  ['UD Digi Kyokasho NK', 'UDデジタル教科書体'], ['UD デジタル 教科書体 NK', 'UDデジタル教科書体'],
  ['UD Digi Kyokasho N-R', 'UDデジタル教科書体'], ['UD デジタル 教科書体 N-R', 'UDデジタル教科書体'],
  ['YuKyokasho', '游教科書体'], ['游教科書体', '游教科書体'], ['Yu Kyokasho', '游教科書体'],
];
let fontName = '';
function detectFont() {
  try {
    const cv = document.createElement('canvas').getContext('2d');
    const w = f => { cv.font = `40px ${f}`; return cv.measureText('永あ漢字のれんしゅう、。').width; };
    const base = [w('monospace'), w('serif'), w('sans-serif')];
    const hit = FONTS.find(([f]) => { const x = [w(`"${f}", monospace`), w(`"${f}", serif`), w(`"${f}", sans-serif`)]; return x.every((v, i) => v !== base[i]); });
    fontName = hit ? hit[1] : (document.fonts && document.fonts.check('600 40px "Klee One"') ? 'Klee One' : '');
  } catch (e) { fontName = ''; }
}
function fontNote() {
  if (!fontName) return '';
  return fontName === 'Klee One'
    ? '字：Klee One（教科書体に にた 字。この 端末には 教科書体が ありません）・'
    : `字：${fontName}（この 端末に 入って います）・`;
}

const zooms = [];
function wrap(sheet, skip) {
  const z = el('div', 'zoom' + (skip ? ' skip' : ''));
  z.append(sheet); zooms.push(z);
  return z;
}
function fitZoom() {
  const box = $('#sheets');
  const avail = box.clientWidth - 4;
  zooms.forEach(z => {
    const w = parseFloat(z.firstChild.style.width) * 96 / 25.4;
    z.style.zoom = Math.min(1, avail / w).toFixed(4);
  });
}
function markLast() {
  const list = zooms.filter(z => !z.classList.contains('skip'));
  zooms.forEach(z => z.classList.remove('last'));
  if (list.length) list[list.length - 1].classList.add('last');
}

function renderAll() {
  document.body.classList.toggle('tab-test', st.tab === 'test');
  document.body.classList.toggle('tab-note', st.tab === 'note');
  document.body.classList.toggle('tab-data', st.tab === 'data');
  $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === st.tab));
  $$('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === st.tab));
  renderSide();
  const box = $('#sheets');
  box.textContent = ''; zooms.length = 0;
  if (st.tab === 'test') renderTestSheets(box);
  else if (st.tab === 'note') renderNoteSheets(box);
  markLast();
  fitZoom();
}

function renderTestSheets(box) {
  const t = st.test;
  if (!Array.isArray(t.questions)) regen(false);
  const g = KP.testGeometry(t.count);
  const qs = t.questions;
  const lab1 = el('p', 'sheet-label', '問題');
  box.append(lab1, wrap(testSheet(qs, false)));
  const lab2 = el('p', 'sheet-label ans', '答え');
  if (!t.answers) lab2.append(el('span', 'off', '（印刷しない）'));
  box.append(lab2, wrap(testSheet(qs, true), !t.answers));

  const n = $('#notice'); n.textContent = '';
  const k = kinds();
  n.append(`${fontNote()}用紙：${KP.PAPERS[g.paper].label}（印刷は 倍率「100%（実際の サイズ）」で）・読み ${k.yomi}問／書き ${k.kaki}問・使える 例文 ${pool().filter(p => KP.eligible(p, curRange())).length}こ。問題に マウスを のせると「⇄ 別の文（同じ 漢字の 別の 文に する）・直す・出さない」が 出ます。`);
  const long = qs.map((q, i) => { const p = KP.parseSentence(q.line); return !p.error && KP.tooLong(p, q.kind, g) ? CIRCLED[i] : ''; }).filter(Boolean);
  if (long.length) n.append(el('span', 'warn', `　${long.join('')}の 文が ながくて 入りきりません（「直す」で みじかく して ください）。`));
  const short = t.count - qs.length;
  if (!pool().length) n.append(el('span', 'warn', '　つかえる 例文が ありません。「例文の もと」を たしかめて ください。'));
  else if (t.range === 'kanji' && !t.kanji.length) n.append(el('span', 'warn', '　漢字を えらんで「えらんだ 漢字で 文を 自動で 入れる」を おして ください。'));
  else if (short > 0) n.append(el('span', 'warn', `　例文が ${short}こ たりません（はんいを ひろげるか、例文を ふやして ください）。`));
}

function renderNoteSheets(box) {
  const t = st.note;
  const g = KP.noteGeometry(t.size, t.paper);
  const res = KP.layoutNote(t.words, t.size);
  res.pages.forEach((cols, i) => {
    if (res.pages.length > 1) box.append(el('p', 'sheet-label', `${i + 1}まいめ`));
    box.append(wrap(noteSheet(cols, g)));
  });
  const errs = $('#n-errs'); errs.textContent = '';
  res.errors.forEach(e => { const li = el('li'); li.append(`${e.lineNo}行目：`, el('code', '', e.line), `　${e.error}`); errs.append(li); });
  const P = KP.PAPERS[g.paper];
  const sz = KP.noteSize(t.size);
  $('#notice').textContent = `${fontNote()}用紙：${g.paper}（${P.w}×${P.h}mm）・${sz.id}字（${sz.rows}字×${sz.cols}行、マス ${sizeLabel(sz)}）・${res.pages.length}まい。印刷は 倍率「100%（実際の サイズ）」で。`;
}
const sizeLabel = s => (s.w === s.h ? `${s.w}mm` : `${s.w}×${s.h}mm`);

/* ---------- 左の 設定 ---------- */
function setSeg(id, v) { $$(id + ' button').forEach(b => b.classList.toggle('on', b.dataset.v === String(v))); }
function renderSide() {
  const t = st.test;
  $('#t-title').value = t.title;
  setSeg('#t-count', t.count);
  setSeg('#t-kind', t.kind);
  setSeg('#t-range', t.range);
  setSeg('#t-cross', t.cross ? 1 : 0);
  setSeg('#t-date', t.date ? 1 : 0);
  $$('[data-bw] button').forEach(b => b.classList.toggle('on', b.dataset.v === (st.bw ? '1' : '0')));
  $('#t-mix').classList.toggle('on', t.kind === 'mix');
  const k = kinds();
  $('#t-yomi').textContent = k.yomi; $('#t-kaki').textContent = k.kaki;
  $('#b-ans').checked = !!t.answers;
  $$('#t-src button').forEach(b => b.classList.toggle('on', !!t.src[b.dataset.v]));
  $('#t-src-app').textContent = `${appItems.length}文`;
  $('#t-src-mine').textContent = `${mineOk().length}文`;
  renderRange();
  renderSaved();

  const n = st.note;
  $('#n-title').value = n.title;
  setSeg('#n-size', n.size);
  setSeg('#n-paper', n.paper);
  setSeg('#n-date', n.date ? 1 : 0);
  setSeg('#n-trace', n.trace || 'dark');
  if ($('#n-words').value !== n.words) $('#n-words').value = n.words;
  setSeg('#n-per', n.per);
  const wc = new Map();
  wordPool().forEach(p => p.target.kanji.forEach(c => wc.set(c, (wc.get(c) || 0) + 1)));
  const pk = $('#n-pick'); pk.textContent = '';
  pk.append(kanjiPicker(n.kanji, wc, v => { n.kanji = v; save(); renderSide(); }));
  $('#n-auto').disabled = !n.kanji.length;
}

function countByKanji() {
  const m = new Map();
  pool().forEach(p => p.target.kanji.forEach(c => m.set(c, (m.get(c) || 0) + 1)));
  return m;
}
function renderRange() {
  const t = st.test, body = $('#t-range-body');
  body.textContent = '';
  const goData = () => { const p = el('p', 'empty'); p.append('単元が まだ ありません。'); const a = el('a', '', '「例文・単元」'); a.addEventListener('click', () => setTab('data')); p.append(a, 'で 入れて ください。'); return p; };
  if (t.range === 'term') {
    if (!unitData.units.length) body.append(goData());
    else {
      const chips = el('div', 'chips');
      [1, 2, 3].forEach(n => {
        const b = el('button', t.terms.includes(n) ? 'on' : '', `${n}学期`);
        b.addEventListener('click', () => { t.terms = toggle(t.terms, n).sort(); changed(); });
        chips.append(b);
      });
      body.append(chips);
    }
  } else if (t.range === 'unit') {
    if (!unitData.units.length) body.append(goData());
    else {
      const ul = el('ul', 'ulist');
      unitData.units.forEach((u, i) => {
        const li = el('li'), lb = el('label'), cb = el('input');
        cb.type = 'checkbox'; cb.checked = t.units.includes(i);
        cb.addEventListener('change', () => { t.units = toggle(t.units, i).sort((a, b) => a - b); changed(); });
        lb.append(cb, el('span', '', `${u.term}学期　${u.name}`), el('span', 'k', u.kanji.join('')));
        li.append(lb); ul.append(li);
      });
      body.append(ul);
    }
  } else {
    // 漢字を えらぶ だけでは 作り直さない。ボタンで 文を 自動で 入れる
    body.append(kanjiPicker(t.kanji, countByKanji(), v => { t.kanji = v; save(); renderAll(); }));
    const go = el('button', 'btn main-btn wide auto-btn', 'えらんだ 漢字で 文を 自動で 入れる');
    go.disabled = !t.kanji.length;
    go.addEventListener('click', () => {
      regen(true); renderAll();
      const n = st.test.questions.length;
      toast(n ? `${n}問 入れました（問題の「⇄ 別の文」で 文を かえられます）` : 'えらんだ 漢字の 文が ありません', 3200);
    });
    body.append(go);
  }
  const R = curRange();
  $('#t-range-info').textContent = `出す 漢字 ${R.R.size}字・使える 例文 ${pool().filter(p => KP.eligible(p, R)).length}こ。習う 漢字から、かたよりなく 出します。`;
}
const toggle = (arr, v) => (arr.includes(v) ? arr.filter(x => x !== v) : arr.concat([v]));

/* 2年の 160字を えらぶ（テスト・ノート どちらでも つかう）。数字は 文の 数 */
function kanjiPicker(sel, cnt, onChange) {
  const box = el('div');
  const grid = el('div', 'kgrid');
  [...KP.KANJI2].forEach(c => {
    const n = cnt.get(c) || 0;
    const b = el('button', (sel.includes(c) ? 'on' : '') + (n ? '' : ' zero'));
    b.append(c, el('i', '', n));
    b.title = `${c}：文 ${n}こ`;
    b.addEventListener('click', () => onChange(toggle(sel, c)));
    grid.append(b);
  });
  const row = el('div', 'row-btns');
  const all = el('button', 'btn', 'ぜんぶ'), none = el('button', 'btn', 'なし');
  all.addEventListener('click', () => onChange([...KP.KANJI2]));
  none.addEventListener('click', () => onChange([]));
  row.append(all, none, el('span', 'picked', `${sel.length}字 えらんで います`));
  box.append(grid, row);
  return box;
}

function renderSaved() {
  const ul = $('#t-saved'); ul.textContent = '';
  st.saved.forEach((s, i) => {
    const li = el('li');
    const d = new Date(s.at);
    li.append(el('span', '', s.name), el('small', '', `${d.getMonth() + 1}/${d.getDate()}`));
    const open = el('button', '', 'ひらく'), del = el('button', '', 'けす');
    open.addEventListener('click', () => { st.test = Object.assign(clone(DEF.test), clone(s.test)); save(); renderAll(); toast(`「${s.name}」を ひらきました`); });
    del.addEventListener('click', () => { if (confirm(`「${s.name}」を けしますか？`)) { st.saved.splice(i, 1); save(); renderSaved(); } });
    li.append(open, del); ul.append(li);
  });
}

/* ---------- 例文・単元 ---------- */
function renderData() {
  if ($('#d-bank').value !== st.bank) $('#d-bank').value = st.bank;
  if ($('#d-units').value !== st.units) $('#d-units').value = st.units;
  const ok = bankItems.filter(p => !p.error);
  $('#d-bank-count').textContent = `（${mineOk().length}文${st.hidden.length ? `・「出さない」 ${st.hidden.length}文` : ''}）`;
  const errs = $('#d-bank-errs'); errs.textContent = '';
  bankItems.forEach(p => {
    if (p.error) { const li = el('li'); li.append(`${p.lineNo}行目：`, el('code', '', p.line), `　${p.error}`); errs.append(li); }
    else if (p.unknown && p.unknown.length) { const li = el('li', 'warn'); li.append(`${p.lineNo}行目：`, el('code', '', p.line), `　1・2年で 習わない 漢字（${p.unknown.join('・')}）が あります`); errs.append(li); }
  });
  const cnt = countByKanji();
  const grid = $('#d-cover'); grid.textContent = '';
  [...KP.KANJI2].forEach(c => { const n = cnt.get(c) || 0; const s = el('span', n ? '' : 'zero'); s.append(c, el('i', '', n)); grid.append(s); });
  const hul = $('#d-hidden'); hul.textContent = '';
  $('#d-hidden-wrap').style.display = st.hidden.length ? '' : 'none';
  st.hidden.forEach((line, i) => {
    const li = el('li'); li.append(el('span', '', line));
    const b = el('button', '', 'もどす');
    b.addEventListener('click', () => { st.hidden.splice(i, 1); dataChanged(); });
    li.append(b); hul.append(li);
  });

  $('#d-unit-count').textContent = `（${unitData.units.length}単元・${new Set(unitData.units.flatMap(u => u.kanji)).size}字）`;
  const ue = $('#d-unit-errs'); ue.textContent = '';
  unitData.errors.forEach(e => { const li = el('li'); li.append(`${e.lineNo}行目：`, el('code', '', e.line), `　${e.error}`); ue.append(li); });
  const tb = $('#d-unit-table'); tb.textContent = '';
  if (unitData.units.length) {
    const h = el('tr'); ['学期', '単元', '漢字', '例文'].forEach(x => h.append(el('th', '', x))); tb.append(h);
    unitData.units.forEach(u => {
      const tr = el('tr');
      const n = pool().filter(p => p.target.kanji.some(c => u.kanji.includes(c))).length;
      tr.append(el('td', '', `${u.term}学期`), el('td', '', u.name), el('td', 'k', u.kanji.join('')), el('td', '', `${n}こ`));
      tb.append(tr);
    });
  }
}
let dataTimer = 0;
function dataChanged() {
  parseData();
  st.test.questions = null;                           // つぎに テストを ひらいた ときに 作り直す
  save(); renderData();
}

/* ---------- 入力 ---------- */
function changed() { regen(false); renderAll(); }
function setTab(tab) { st.tab = tab; save(); renderAll(); if (tab === 'data') renderData(); window.scrollTo(0, 0); }

function bind() {
  $$('.tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#t-title').addEventListener('input', e => { st.test.title = e.target.value; save(); renderAllSoon(); });
  $$('#t-count button').forEach(b => b.addEventListener('click', () => {
    const t = st.test; const old = t.count; t.count = +b.dataset.v;
    t.yomi = Math.round(t.yomi * t.count / old); changed();
  }));
  $$('#t-kind button').forEach(b => b.addEventListener('click', () => { st.test.kind = b.dataset.v; changed(); }));
  $$('#t-mix .step').forEach(b => b.addEventListener('click', () => { const t = st.test; t.yomi = Math.max(0, Math.min(t.count, kinds().yomi + +b.dataset.d)); changed(); }));
  $$('#t-range button').forEach(b => b.addEventListener('click', () => { st.test.range = b.dataset.v; changed(); }));
  $$('#t-src button').forEach(b => b.addEventListener('click', () => {
    const src = st.test.src; src[b.dataset.v] = !src[b.dataset.v];
    if (!src.app && !src.mine) src[b.dataset.v === 'app' ? 'mine' : 'app'] = true;   // どちらかは のこす
    changed();
  }));
  $$('#t-cross button').forEach(b => b.addEventListener('click', () => { st.test.cross = b.dataset.v === '1'; save(); renderAll(); }));
  $('#b-ans').addEventListener('change', e => { st.test.answers = e.target.checked; save(); renderAll(); });
  $('#b-remake').addEventListener('click', () => { regen(true); renderAll(); toast('ちがう 問題で 作り直しました'); });
  $('#b-print').addEventListener('click', doPrint);
  $('#b-pdf').addEventListener('click', () => { toast('印刷の 画面で「送り先」を「PDFに 保存」に して ください', 4000); setTimeout(doPrint, 600); });
  $('#t-save').addEventListener('click', () => {
    const name = $('#t-save-name').value.trim() || `${st.test.title}（${new Date().toLocaleDateString('ja-JP')}）`;
    st.saved.unshift({ name, at: Date.now(), test: clone(st.test) });
    $('#t-save-name').value = ''; save(); renderSaved(); toast('保存しました');
  });

  const sizes = $('#n-size');
  KP.NOTE_SIZES.forEach(s => { const b = el('button'); b.dataset.v = s.id; b.append(el('b', '', `${s.id}字`), el('span', '', sizeLabel(s))); sizes.append(b); });
  $$('#n-size button').forEach(b => b.addEventListener('click', () => { st.note.size = +b.dataset.v; save(); renderAll(); }));
  $$('#t-date button').forEach(b => b.addEventListener('click', () => { st.test.date = b.dataset.v === '1'; save(); renderAll(); }));
  $$('#n-trace button').forEach(b => b.addEventListener('click', () => { st.note.trace = b.dataset.v; save(); renderAll(); }));
  $$('#n-date button').forEach(b => b.addEventListener('click', () => { st.note.date = b.dataset.v === '1'; save(); renderAll(); }));
  $$('[data-bw] button').forEach(b => b.addEventListener('click', () => { st.bw = b.dataset.v === '1'; save(); renderAll(); }));
  $$('#n-paper button').forEach(b => b.addEventListener('click', () => { st.note.paper = b.dataset.v; save(); renderAll(); }));
  $('#n-title').addEventListener('input', e => { st.note.title = e.target.value; save(); renderAllSoon(); });
  $$('#n-per button').forEach(b => b.addEventListener('click', () => { st.note.per = +b.dataset.v; save(); renderSide(); }));
  $('#n-auto').addEventListener('click', () => {
    const n = st.note;
    const order = [...KP.KANJI2].filter(c => n.kanji.includes(c));
    const words = KP.noteWords(wordPool(), order, n.per);
    if (n.words.trim() && !confirm('いまの ことばを、えらんだ 漢字の ことばに 入れかえます。よいですか？')) return;
    n.words = words.join('\n');
    save(); renderAll();
    const pages = KP.layoutNote(n.words, n.size).pages.length;
    toast(`${words.length}この ことばを 入れました（${pages}まい）`);
  });
  $('#n-words').addEventListener('input', e => { st.note.words = e.target.value; save(); renderAllSoon(); });

  $('#d-bank').addEventListener('input', e => { st.bank = e.target.value; clearTimeout(dataTimer); dataTimer = setTimeout(dataChanged, 300); });
  $('#d-units').addEventListener('input', e => { st.units = e.target.value; clearTimeout(dataTimer); dataTimer = setTimeout(dataChanged, 300); });
  $('#d-copy').addEventListener('click', () => {
    const have = new Set(st.bank.split(/\r?\n/).map(KP.normalize));
    const add = window.KP_BUILTIN.split(/\r?\n/).filter(l => l.trim() && !have.has(KP.normalize(l)));
    if (!add.some(l => !l.startsWith('#'))) { toast('アプリの 文は もう 入って います'); return; }
    if (!confirm(`アプリの 文（${appItems.length}文）を、下の らんに コピーします。よいですか？`)) return;
    st.bank = (st.bank.trim() ? st.bank.replace(/\s*$/, '\n') : '') + add.join('\n');
    dataChanged(); toast('コピーしました。直したら、テストの「例文の もと」で「アプリの 文」を はずして ください', 5000);
  });
  $('#d-export').addEventListener('click', () => {
    const data = { app: 'kanji-purinto', version: 1, bank: st.bank, units: st.units, hidden: st.hidden, saved: st.saved };
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    const d = new Date();
    a.download = `kanji-purinto-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#d-import').addEventListener('change', e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    f.text().then(txt => {
      let d;
      try { d = JSON.parse(txt); } catch (err) { d = null; }
      if (!d || d.app !== 'kanji-purinto') { alert('漢字プリ＆テスト作成支援の ファイルでは ありません'); return; }
      if (!confirm('いまの 例文・単元・保存した 問題を、ファイルの なかみに 入れかえます。よいですか？')) return;
      st.bank = String(d.bank || ''); st.units = String(d.units || '');
      st.hidden = Array.isArray(d.hidden) ? d.hidden : []; st.saved = Array.isArray(d.saved) ? d.saved : [];
      dataChanged(); renderSide(); toast('よみこみました');
    });
  });

  window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitZoom, 100); });
}
let fitTimer = 0, renderTimer = 0;
function renderAllSoon() { clearTimeout(renderTimer); renderTimer = setTimeout(renderAll, 150); }

function doPrint() {
  const go = () => window.print();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
}

parseData();
bind();
detectFont();
renderAll();
if (document.fonts) {
  const again = () => { const before = fontName; detectFont(); if (fontName !== before) renderAll(); };
  if (document.fonts.ready) document.fonts.ready.then(again);
  document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', again);
}
if (st.tab === 'data') renderData();
})();
