/* PDFエディタ ── 画面と うごき
 * 表示は pdf.js、保存は pdf-lib。ファイルは ブラウザの 中だけで あつかい、どこにも 送らない。 */
import * as pdfjsLib from './lib/pdf.min.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.js';
const L = window.PdfLogic;
const PDFLib = window.PDFLib;
window.PdfIcons.fill();

const $ = id => document.getElementById(id);
const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI","Yu Gothic",Meiryo,sans-serif';

/* ---------- 色・太さ ---------- */
const PALETTES = {
  text: [['黒', '#111827'], ['赤', '#dc2626'], ['青', '#2563eb']],
  marker: [['黄色', '#ffe600'], ['緑', '#5be37a'], ['ピンク', '#ff8fc8']],
  pen: [['黒', '#111827'], ['赤', '#dc2626'], ['青', '#2563eb'], ['緑', '#16a34a']]
};
const SIZES = {
  text: [['12', 12], ['16', 16], ['20', 20], ['24', 24]],
  marker: [['細', 8], ['中', 14], ['太', 22]],
  pen: [['細', 1.2], ['中', 2.5], ['太', 5]]
};
const MARKER_ALPHA = 0.5;
const HINTS = {
  select: '書き込みをクリックで選択・ドラッグで移動・Deleteキーで削除',
  text: 'ページをクリックした位置に文字を入力',
  marker: 'なぞった所に色を塗る（まっすぐ引くと直線になります）',
  pen: 'マウス・タッチペン・指で書き込み（2本指でスクロール）',
  eraser: 'なぞった書き込みを消す（元のPDFの文字は消えません）'
};
const settings = {
  text: { color: '#dc2626', size: 16 },
  marker: { color: '#ffe600', size: 14 },
  pen: { color: '#dc2626', size: 2.5 }
};
const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
const MAX_CANVAS_PX = 16e6;

/* ---------- 状態 ---------- */
let pdfDoc = null;      // pdf.js の 文書
let srcBytes = null;    // もとの PDF（保存で つかう）
let fileName = '';
let srcInfo = [];       // もとの ページごと：{W, H, vpT, page}
let pages = [];         // いまの ページ：{id, src, rot, annots}
let nextId = 1;
let zoom = 1, fitMode = true;
let tool = 'pen';
let sel = null;         // {pageId, index}
let editing = null;     // 文字の 入力中
let gesture = null;     // ペン・消しゴム・うごかす・スクロール の とちゅう
let dirty = false;
let curPageId = null;
const hist = new L.History(100);
const views = new Map();   // pageId → {id, el, cPdf, cMark, cInk, shown, renderedKey, task}
const thumbViews = new Map();
const thumbBase = new Map(); // `${src}:${rot}` → canvas（サムネイルの もと）
const touches = new Map();

const clone = v => JSON.parse(JSON.stringify(v));
const pageById = id => pages.find(p => p.id === id);
const dpr = () => Math.min(window.devicePixelRatio || 1, 3);

/* ================================================================ ファイルを ひらく */
async function openFile(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    toast('PDFファイル（.pdf）を選んでください');
    return;
  }
  if (dirty && !confirm('保存していない変更があります。破棄して別のPDFを開きますか？')) return;
  busy('読み込み中…');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let check;
    try { check = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }); }
    catch (e) { throw new Error('このファイルはPDFとして読み込めませんでした。'); }
    if (check.isEncrypted) throw new Error('パスワードや保護がかかったPDFは編集できません。');
    const task = pdfjsLib.getDocument({ data: bytes.slice(), cMapUrl: './lib/cmaps/', cMapPacked: true, isEvalSupported: false });
    task.onPassword = () => { task.destroy(); };
    const doc = await task.promise;
    const info = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      info.push({ W: vp.width, H: vp.height, vpT: vp.transform.slice(), page: page });
    }
    if (pdfDoc) pdfDoc.destroy();
    pdfDoc = doc; srcBytes = bytes; fileName = file.name; srcInfo = info;
    pages = info.map((_, i) => ({ id: nextId++, src: i, rot: 0, annots: [] }));
    thumbBase.clear(); hist.clear(); dirty = false; sel = null; editing = null; gesture = null;
    $('fname-text').textContent = fileName;
    $('start').hidden = true; $('editor').hidden = false;
    fitMode = true;
    buildViews();
    $('scroller').scrollTop = 0;
    updateUi();
  } catch (e) {
    console.error(e);
    toast(e && e.message && /[ぁ-ん]/.test(e.message) ? e.message : 'PDFを開けませんでした。ファイルが壊れていないか確かめてください。');
  } finally {
    busy(null);
  }
}

/* ================================================================ ページの 表示 */
function buildViews() {
  for (const v of views.values()) if (v.task) v.task.cancel();
  views.clear(); thumbViews.clear();
  const wrap = $('pages'), tw = $('thumbs');
  wrap.textContent = ''; tw.textContent = '';
  pages.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'page'; el.dataset.id = p.id;
    const cPdf = document.createElement('canvas'); cPdf.className = 'c-pdf';
    const cMark = document.createElement('canvas'); cMark.className = 'c-mark';
    const cInk = document.createElement('canvas'); cInk.className = 'c-ink';
    cInk.setAttribute('aria-label', (i + 1) + 'ページ目');
    el.append(cPdf, cMark, cInk);
    wrap.append(el);
    const v = { id: p.id, el, cPdf, cMark, cInk, shown: false, renderedKey: '', task: null };
    views.set(p.id, v);
    cInk.addEventListener('pointerdown', e => onDown(e, v));
    cInk.addEventListener('pointermove', e => onMove(e, v));
    cInk.addEventListener('pointerup', e => onUp(e, v));
    cInk.addEventListener('pointercancel', e => onUp(e, v, true));
    cInk.addEventListener('dblclick', e => onDbl(e, v));

    const t = document.createElement('div');
    t.className = 'thumb'; t.dataset.id = p.id;
    t.innerHTML = '<button type="button" class="thumb-pic"><canvas></canvas></button>' +
      '<div class="thumb-row"><span class="thumb-num"></span>' +
      '<button type="button" class="icbtn rot" title="右に回転"><span class="ic" data-ic="arrow-clockwise"></span></button>' +
      '<button type="button" class="icbtn del" title="このページを削除"><span class="ic" data-ic="trash"></span></button></div>';
    window.PdfIcons.fill(t);
    t.querySelector('.thumb-num').textContent = i + 1;
    t.querySelector('.thumb-pic').setAttribute('aria-label', (i + 1) + 'ページ目を表示');
    t.querySelector('.rot').setAttribute('aria-label', (i + 1) + 'ページ目を右に回転');
    t.querySelector('.del').setAttribute('aria-label', (i + 1) + 'ページ目を削除');
    t.querySelector('.thumb-pic').addEventListener('click', () => scrollToPage(p.id));
    t.querySelector('.rot').addEventListener('click', () => rotatePage(p.id));
    t.querySelector('.del').addEventListener('click', () => deletePage(p.id));
    tw.append(t);
    const tv = { id: p.id, el: t, canvas: t.querySelector('canvas'), shown: false, key: '' };
    thumbViews.set(p.id, tv);
  });
  if (fitMode) zoom = fitZoom();
  layout();
  pageObserver.disconnect(); thumbObserver.disconnect();
  for (const v of views.values()) pageObserver.observe(v.el);
  for (const t of thumbViews.values()) thumbObserver.observe(t.el);
  $('page-total').textContent = '全' + pages.length + 'ページ';
  updateCurrent();
}

function dispSize(p) {
  const s = srcInfo[p.src];
  return L.displaySize(s.W, s.H, p.rot);
}

function layout() {
  for (const p of pages) {
    const v = views.get(p.id); if (!v) continue;
    const [w, h] = dispSize(p);
    v.el.style.width = (w * zoom) + 'px';
    v.el.style.height = (h * zoom) + 'px';
    for (const c of [v.cPdf, v.cMark, v.cInk]) { c.style.width = (w * zoom) + 'px'; c.style.height = (h * zoom) + 'px'; }
    if (v.shown) { renderPage(v); drawAnnots(v); }
  }
  $('zoom-val').textContent = Math.round(zoom * 100) + '%';
  positionOverlays();
}

/* 画面に ちかい ページだけ えがく（はなれたら けして メモリを あける） */
const pageObserver = new IntersectionObserver(entries => {
  for (const en of entries) {
    const v = views.get(Number(en.target.dataset.id)); if (!v) continue;
    v.shown = en.isIntersecting;
    if (v.shown) { renderPage(v); drawAnnots(v); }
    else {
      if (v.task) { v.task.cancel(); v.task = null; }
      v.renderedKey = '';
      for (const c of [v.cPdf, v.cMark, v.cInk]) { c.width = 0; c.height = 0; }
    }
  }
}, { root: $('scroller'), rootMargin: '800px 200px' });

function pixelScale(p) {
  const [w, h] = dispSize(p);
  let k = zoom * dpr();
  const px = w * h * k * k;
  if (px > MAX_CANVAS_PX) k *= Math.sqrt(MAX_CANVAS_PX / px);
  return k;
}

async function renderPage(v) {
  const p = pageById(v.id); if (!p) return;
  const k = pixelScale(p);
  const key = k.toFixed(4) + ':' + p.rot;
  if (v.renderedKey === key) return;
  v.renderedKey = key;
  if (v.task) { v.task.cancel(); v.task = null; }
  const s = srcInfo[p.src];
  const viewport = s.page.getViewport({ scale: k, rotation: (s.page.rotate + p.rot) % 360 });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(viewport.width));
  c.height = Math.max(1, Math.floor(viewport.height));
  const task = s.page.render({ canvas: c, viewport: viewport });
  v.task = task;
  try {
    await task.promise;
  } catch (e) {
    if (e && e.name !== 'RenderingCancelledException') console.error(e);
    return;
  }
  if (v.task !== task) return;
  v.task = null;
  c.className = 'c-pdf';
  c.style.width = v.cPdf.style.width; c.style.height = v.cPdf.style.height;
  v.cPdf.replaceWith(c);
  v.cPdf = c;
}

/* ================================================================ 書きこみを えがく */
function measureFn(size) {
  const ctx = measureFn.ctx || (measureFn.ctx = document.createElement('canvas').getContext('2d'));
  ctx.font = size + 'px ' + FONT;
  return s => ctx.measureText(s).width;
}
function fitText(a) {
  const m = L.measureText(a.text, a.size, measureFn(a.size));
  a.w = Math.max(m.w, a.size * 0.5); a.h = m.h;
  return a;
}

function strokePath(ctx, pts) {
  ctx.beginPath();
  for (const c of L.smoothPath(pts)) {
    if (c[0] === 'M') ctx.moveTo(c[1], c[2]);
    else if (c[0] === 'Q') ctx.quadraticCurveTo(c[1], c[2], c[3], c[4]);
    else ctx.lineTo(c[1], c[2]);
  }
}
function drawStroke(ctx, a) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = a.type === 'marker' ? 'butt' : 'round';
  ctx.lineWidth = a.width;
  ctx.strokeStyle = a.color;
  ctx.globalAlpha = a.type === 'marker' ? MARKER_ALPHA : 1;
  strokePath(ctx, a.pts);
  ctx.stroke();
  ctx.restore();
}
function drawText(ctx, a, ox, oy) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate((a.angle || 0) * Math.PI / 180);
  ctx.font = a.size + 'px ' + FONT;
  ctx.fillStyle = a.color;
  ctx.textBaseline = 'middle';
  const lh = a.size * L.TEXT_LINE;
  String(a.text).split('\n').forEach((line, i) => ctx.fillText(line, ox || 0, (oy || 0) + (i + 0.5) * lh));
  ctx.restore();
}
function drawSelection(ctx, a, unit) {
  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.5 * unit;
  ctx.setLineDash([5 * unit, 4 * unit]);
  const pad = 4 * unit;
  if (a.type === 'text') {
    ctx.translate(a.x, a.y);
    ctx.rotate((a.angle || 0) * Math.PI / 180);
    ctx.strokeRect(-pad, -pad, a.w + pad * 2, a.h + pad * 2);
  } else {
    const b = L.bbox(a);
    ctx.strokeRect(b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2);
  }
  ctx.restore();
}

function sizeCanvas(c, w, h) {
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
}

function drawAnnots(v) {
  if (!v.shown) return;
  const p = pageById(v.id); if (!p) return;
  const s = srcInfo[p.src];
  const [w, h] = dispSize(p);
  const k = pixelScale(p);
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  sizeCanvas(v.cMark, cw, ch); sizeCanvas(v.cInk, cw, ch);
  const m = L.multiply(L.displayMatrix(s.W, s.H, p.rot), [cw / w, 0, 0, ch / h, 0, 0]);
  const mk = v.cMark.getContext('2d'), ik = v.cInk.getContext('2d');
  for (const ctx of [mk, ik]) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  }
  p.annots.forEach((a, i) => {
    if (editing && editing.pageId === p.id && editing.index === i) return;
    if (a.type === 'marker') drawStroke(mk, a);
  });
  p.annots.forEach((a, i) => {
    if (editing && editing.pageId === p.id && editing.index === i) return;
    if (a.type === 'pen') drawStroke(ik, a);
    else if (a.type === 'text') drawText(ik, a);
  });
  if (gesture && gesture.mode === 'draw' && gesture.pageId === p.id) {
    drawStroke(gesture.stroke.type === 'marker' ? mk : ik, gesture.stroke);
  }
  if (sel && sel.pageId === p.id && p.annots[sel.index]) drawSelection(ik, p.annots[sel.index], 1 / zoom);
}

function redraw(pageId) {
  const v = views.get(pageId);
  if (v) drawAnnots(v);
  scheduleThumb(pageId);
  positionOverlays();
}

/* ================================================================ サムネイル */
const thumbObserver = new IntersectionObserver(entries => {
  for (const en of entries) {
    const t = thumbViews.get(Number(en.target.dataset.id)); if (!t) continue;
    t.shown = en.isIntersecting;
    if (t.shown) scheduleThumb(t.id, 0);
  }
}, { root: $('thumbs'), rootMargin: '300px' });

const thumbTimers = new Map();
function scheduleThumb(id, delay) {
  clearTimeout(thumbTimers.get(id));
  thumbTimers.set(id, setTimeout(() => { thumbQueue = thumbQueue.then(() => drawThumb(id)).catch(console.error); }, delay === undefined ? 250 : delay));
}
let thumbQueue = Promise.resolve();

async function drawThumb(id) {
  const t = thumbViews.get(id), p = pageById(id);
  if (!t || !p || !t.shown) return;
  const s = srcInfo[p.src];
  const [w, h] = dispSize(p);
  const k = 140 * dpr() / Math.max(w, h);
  const key = s.page.pageNumber + ':' + p.rot + ':' + k.toFixed(4);
  let base = thumbBase.get(key);
  if (!base) {
    const viewport = s.page.getViewport({ scale: k, rotation: (s.page.rotate + p.rot) % 360 });
    base = document.createElement('canvas');
    base.width = Math.max(1, Math.floor(viewport.width)); base.height = Math.max(1, Math.floor(viewport.height));
    await s.page.render({ canvas: base, viewport: viewport }).promise;
    thumbBase.set(key, base);
  }
  const c = t.canvas;
  sizeCanvas(c, base.width, base.height);
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(base, 0, 0);
  const m = L.multiply(L.displayMatrix(s.W, s.H, p.rot), [base.width / w, 0, 0, base.height / h, 0, 0]);
  ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
  ctx.globalCompositeOperation = 'multiply';
  for (const a of p.annots) if (a.type === 'marker') drawStroke(ctx, a);
  ctx.globalCompositeOperation = 'source-over';
  for (const a of p.annots) {
    if (a.type === 'pen') drawStroke(ctx, a);
    else if (a.type === 'text') drawText(ctx, a);
  }
}

/* ================================================================ 座標 */
function toBase(v, e) {
  const p = pageById(v.id), s = srcInfo[p.src];
  const r = v.el.getBoundingClientRect();
  const inv = L.invert(L.displayMatrix(s.W, s.H, p.rot));
  return L.apply(inv, (e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);
}
/* もとの座標 → スクロールの 中の 座標（px） */
function toScroller(v, x, y) {
  const p = pageById(v.id), s = srcInfo[p.src];
  const d = L.apply(L.displayMatrix(s.W, s.H, p.rot), x, y);
  return [v.el.offsetLeft + d[0] * zoom, v.el.offsetTop + d[1] * zoom];
}

/* ================================================================ ゆび・ペン・マウス */
function onDown(e, v) {
  e.preventDefault();
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size >= 2) {
      cancelGesture();
      gesture = { mode: 'pan2', last: centroid() };
      return;
    }
  }
  if (gesture) return;
  if (editing) { commitText(); return; }
  if (e.button !== undefined && e.button > 0 && e.pointerType === 'mouse') return;
  try { v.cInk.setPointerCapture(e.pointerId); } catch (_) { /* なにもしない */ }
  const p = pageById(v.id);
  const pt = toBase(v, e);
  const tol = 6 / zoom;

  if (tool === 'pen' || tool === 'marker') {
    if (sel) { sel = null; updateUi(); }
    const st = settings[tool];
    gesture = { mode: 'draw', pageId: p.id, pointerId: e.pointerId,
      stroke: { type: tool, color: st.color, width: st.size, pts: [round2(pt[0]), round2(pt[1])] } };
    drawAnnots(v);
  } else if (tool === 'eraser') {
    gesture = { mode: 'erase', pageId: p.id, pointerId: e.pointerId, before: clone(pages), removed: false };
    eraseAt(v, pt);
  } else if (tool === 'text') {
    const idx = pickText(p, pt, tol);
    if (idx >= 0) startEditText(v, idx);
    else startEditText(v, -1, pt);
  } else if (tool === 'select') {
    const idx = L.pickAnnot(p.annots, pt[0], pt[1], tol);
    if (idx >= 0) {
      const prevPage = sel && sel.pageId;
      sel = { pageId: p.id, index: idx };
      gesture = { mode: 'move', pageId: p.id, pointerId: e.pointerId, index: idx, start: pt,
        orig: p.annots[idx], before: clone(pages), moved: false };
      v.cInk.classList.add('cur-move');
      if (prevPage && prevPage !== p.id) redraw(prevPage);
      redraw(p.id); updateUi();
    } else {
      if (sel) { const old = sel.pageId; sel = null; redraw(old); updateUi(); }
      const sc = $('scroller');
      gesture = { mode: 'pan', pointerId: e.pointerId, cx: e.clientX, cy: e.clientY, sl: sc.scrollLeft, st: sc.scrollTop };
      v.cInk.classList.add('cur-grab');
    }
  }
}

function onMove(e, v) {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (!gesture) return;
  if (gesture.mode === 'pan2') {
    if (!touches.has(e.pointerId)) return;
    const c = centroid();
    $('scroller').scrollBy(gesture.last[0] - c[0], gesture.last[1] - c[1]);
    gesture.last = c;
    return;
  }
  if (gesture.pointerId !== e.pointerId) return;
  e.preventDefault();
  if (gesture.mode === 'pan') {
    const sc = $('scroller');
    sc.scrollLeft = gesture.sl - (e.clientX - gesture.cx);
    sc.scrollTop = gesture.st - (e.clientY - gesture.cy);
    return;
  }
  const tv = views.get(gesture.pageId); if (!tv) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  if (gesture.mode === 'draw') {
    const pts = gesture.stroke.pts, minD = 0.6 / zoom;
    for (const ev of (evs.length ? evs : [e])) {
      const pt = toBase(tv, ev);
      const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
      if (Math.hypot(pt[0] - lx, pt[1] - ly) >= minD) pts.push(round2(pt[0]), round2(pt[1]));
    }
    drawAnnots(tv);
  } else if (gesture.mode === 'erase') {
    for (const ev of (evs.length ? evs : [e])) eraseAt(tv, toBase(tv, ev));
  } else if (gesture.mode === 'move') {
    const pt = toBase(tv, e);
    const dx = pt[0] - gesture.start[0], dy = pt[1] - gesture.start[1];
    if (!gesture.moved && Math.hypot(dx, dy) * zoom < 3) return;
    gesture.moved = true;
    const p = pageById(gesture.pageId);
    p.annots[gesture.index] = L.moveAnnot(gesture.orig, round2(dx), round2(dy));
    drawAnnots(tv); positionOverlays();
  }
}

function onUp(e, v, cancelled) {
  if (e.pointerType === 'touch') touches.delete(e.pointerId);
  if (!gesture) return;
  if (gesture.mode === 'pan2') { if (touches.size < 2) gesture = null; return; }
  if (gesture.pointerId !== e.pointerId) return;
  if (cancelled && gesture.mode === 'draw') { cancelGesture(); return; }
  finishGesture();
}

function finishGesture() {
  const g = gesture; gesture = null;
  if (!g) return;
  for (const vv of views.values()) vv.cInk.classList.remove('cur-move', 'cur-grab');
  if (g.mode === 'draw') {
    const a = g.stroke;
    if (a.type === 'marker') {
      a.pts = L.straighten(a.pts, a.width);
      if (a.pts.length < 4) { redraw(g.pageId); return; }
    }
    const p = pageById(g.pageId);
    hist.push(clone(pages));
    p.annots.push(a);
    changed(g.pageId);
  } else if (g.mode === 'erase') {
    if (g.removed) { hist.push(g.before); changed(g.pageId); }
  } else if (g.mode === 'move') {
    if (g.moved) { hist.push(g.before); changed(g.pageId); }
  }
}

function cancelGesture() {
  if (!gesture) return;
  if (gesture.mode === 'draw') {
    const id = gesture.pageId; gesture = null; redraw(id);
  } else finishGesture();
  gesture = null;
}

function centroid() {
  let x = 0, y = 0;
  for (const p of touches.values()) { x += p[0]; y += p[1]; }
  return [x / touches.size, y / touches.size];
}
const round2 = v => Math.round(v * 100) / 100;

function eraseAt(v, pt) {
  const p = pageById(v.id);
  const tol = 8 / zoom;
  let hit = false;
  for (let i = p.annots.length - 1; i >= 0; i--) {
    if (L.hitTest(p.annots[i], pt[0], pt[1], tol)) { p.annots.splice(i, 1); hit = true; }
  }
  if (hit) { gesture.removed = true; drawAnnots(v); }
}

function pickText(p, pt, tol) {
  for (let i = p.annots.length - 1; i >= 0; i--) {
    if (p.annots[i].type === 'text' && L.hitTest(p.annots[i], pt[0], pt[1], tol)) return i;
  }
  return -1;
}

function onDbl(e, v) {
  if (tool !== 'select') return;
  const p = pageById(v.id);
  const pt = toBase(v, e);
  const idx = pickText(p, pt, 6 / zoom);
  if (idx >= 0) startEditText(v, idx);
}

/* ================================================================ 文字の 入力 */
function startEditText(v, index, pt) {
  const p = pageById(v.id);
  if (index >= 0) {
    const a = p.annots[index];
    editing = { pageId: p.id, index, x: a.x, y: a.y, angle: a.angle || 0, size: a.size, color: a.color, text: a.text };
  } else {
    const st = settings.text;
    // ページを まわして いても、いま 見て いる むきで 横書きに なる ように
    const angle = (360 - p.rot) % 360;
    const off = L.rotVec(angle, 0, -st.size * L.TEXT_LINE / 2);
    editing = { pageId: p.id, index: -1, x: round2(pt[0] + off[0]), y: round2(pt[1] + off[1]), angle, size: st.size, color: st.color, text: '' };
  }
  const old = sel && sel.pageId; sel = null;
  if (old && old !== p.id) redraw(old);
  drawAnnots(v);
  const ta = $('texted');
  ta.value = editing.text;
  ta.hidden = false;
  placeTextarea();
  updateUi();
  // すぐに 打ちはじめても 1文字目が きえない ように、その場で フォーカスする
  const focus = () => { if (editing && document.activeElement !== ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } };
  focus();
  setTimeout(focus, 0);
}

function placeTextarea() {
  if (!editing) return;
  const v = views.get(editing.pageId), p = pageById(editing.pageId);
  if (!v || !p) return;
  const ta = $('texted');
  const pos = toScroller(v, editing.x, editing.y);
  const m = L.measureText(ta.value || ' ', editing.size, measureFn(editing.size));
  const total = (p.rot + editing.angle) % 360;
  ta.style.left = pos[0] + 'px';
  ta.style.top = pos[1] + 'px';
  ta.style.fontSize = (editing.size * zoom) + 'px';
  ta.style.color = editing.color;
  ta.style.width = ((m.w + editing.size * 1.5) * zoom) + 'px';
  ta.style.height = (m.h * zoom) + 'px';
  ta.style.transform = total ? 'rotate(' + total + 'deg)' : '';
}

function commitText() {
  if (!editing) return;
  const ed = editing; editing = null;
  const ta = $('texted');
  const text = ta.value.replace(/\s+$/, '');
  ta.hidden = true;
  const p = pageById(ed.pageId);
  if (!p) return;
  if (ed.index >= 0) {
    const a = p.annots[ed.index];
    if (!text) {
      hist.push(clone(pages)); p.annots.splice(ed.index, 1); changed(p.id);
    } else if (text !== a.text) {
      hist.push(clone(pages));
      p.annots[ed.index] = fitText(Object.assign({}, a, { text }));
      sel = { pageId: p.id, index: ed.index };
      changed(p.id);
    } else {
      sel = { pageId: p.id, index: ed.index };
      redraw(p.id);
    }
  } else if (text) {
    hist.push(clone(pages));
    p.annots.push(fitText({ type: 'text', x: ed.x, y: ed.y, angle: ed.angle, size: ed.size, color: ed.color, text }));
    sel = { pageId: p.id, index: p.annots.length - 1 };
    changed(p.id);
  } else {
    redraw(p.id);
  }
  updateUi();
}

$('texted').addEventListener('input', placeTextarea);
$('texted').addEventListener('blur', () => commitText());
$('texted').addEventListener('keydown', e => {
  if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); $('texted').blur(); }
  e.stopPropagation();
});

/* ================================================================ えらんだ ものの メニュー */
function positionOverlays() {
  placeTextarea();
  const bar = $('selbar');
  const p = sel && pageById(sel.pageId), a = p && p.annots[sel.index];
  const v = p && views.get(p.id);
  if (!a || !v || editing) { bar.hidden = true; return; }
  const b = L.bbox(a);
  const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(q => toScroller(v, q[0], q[1]));
  const x0 = Math.min.apply(null, pts.map(q => q[0])), y0 = Math.min.apply(null, pts.map(q => q[1]));
  const y1 = Math.max.apply(null, pts.map(q => q[1]));
  $('b-sel-edit').hidden = a.type !== 'text';
  bar.hidden = false;
  const top = y0 - bar.offsetHeight - 12;
  bar.style.left = Math.max(4, x0) + 'px';
  bar.style.top = (top < v.el.offsetTop - 40 ? y1 + 12 : top) + 'px';
}

function deleteSelected() {
  if (!sel) return;
  const p = pageById(sel.pageId);
  if (!p || !p.annots[sel.index]) { sel = null; return; }
  hist.push(clone(pages));
  p.annots.splice(sel.index, 1);
  sel = null;
  changed(p.id);
  updateUi();
}

$('b-sel-del').addEventListener('click', deleteSelected);
$('b-sel-edit').addEventListener('click', () => {
  if (!sel) return;
  const v = views.get(sel.pageId);
  if (v) startEditText(v, sel.index);
});

/* ================================================================ ページの 回転・削除 */
function rotatePage(id) {
  commitText();
  const p = pageById(id); if (!p) return;
  hist.push(clone(pages));
  p.rot = (p.rot + 90) % 360;
  dirty = true;
  if (fitMode) zoom = fitZoom();
  layout();
  scheduleThumb(id, 0);
  updateUi();
}

function deletePage(id) {
  commitText();
  if (pages.length <= 1) { toast('最後の1ページは削除できません'); return; }
  const i = pages.findIndex(p => p.id === id); if (i < 0) return;
  hist.push(clone(pages));
  pages.splice(i, 1);
  if (sel && sel.pageId === id) sel = null;
  dirty = true;
  const keep = $('scroller').scrollTop;
  buildViews();
  $('scroller').scrollTop = keep;
  updateUi();
  toast((i + 1) + 'ページ目を削除しました', '元に戻す', undo);
}

function scrollToPage(id) {
  const v = views.get(id); if (!v) return;
  $('scroller').scrollTo({ top: v.el.offsetTop - 20, behavior: 'smooth' });
}

/* ================================================================ もどす・やり直す */
function changed(pageId) {
  dirty = true;
  redraw(pageId);
  updateUi();
}

function restore(state) {
  const structure = s => s.map(p => p.id + ':' + p.rot).join(',');
  const same = structure(state) === structure(pages);
  pages = state;
  sel = null;
  dirty = true;
  if (same) {
    for (const p of pages) redraw(p.id);
  } else {
    const keep = $('scroller').scrollTop;
    if (fitMode) zoom = fitZoom();
    buildViews();
    $('scroller').scrollTop = keep;
  }
  updateUi();
}
function undo() {
  commitText(); cancelGesture();
  const s = hist.undo(clone(pages));
  if (s) restore(s);
}
function redo() {
  commitText(); cancelGesture();
  const s = hist.redo(clone(pages));
  if (s) restore(s);
}

/* ================================================================ ズーム */
function fitZoom() {
  const sc = $('scroller');
  // 一番 おおい ページの 幅に あわせる（横向きの ページが 1まい まじっても 小さく ならない ように）
  const count = new Map();
  for (const p of pages) { const w = Math.round(dispSize(p)[0]); count.set(w, (count.get(w) || 0) + 1); }
  let bestW = 1, best = 0;
  for (const [w, n] of count) if (n > best || (n === best && w > bestW)) { bestW = w; best = n; }
  const avail = Math.max(200, sc.clientWidth - 48);
  return Math.max(0.25, Math.min(2, avail / bestW));
}
function setZoom(z, fit) {
  const sc = $('scroller');
  const ry = sc.scrollHeight ? (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight : 0;
  const rx = sc.scrollWidth ? (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth : 0;
  fitMode = !!fit;
  zoom = Math.max(0.25, Math.min(4, z));
  layout();
  sc.scrollTop = ry * sc.scrollHeight - sc.clientHeight / 2;
  sc.scrollLeft = rx * sc.scrollWidth - sc.clientWidth / 2;
}
function zoomStep(dir) {
  const z = dir > 0 ? ZOOMS.find(v => v > zoom + 1e-3) : ZOOMS.slice().reverse().find(v => v < zoom - 1e-3);
  if (z) setZoom(z);
}
$('b-zin').addEventListener('click', () => zoomStep(1));
$('b-zout').addEventListener('click', () => zoomStep(-1));
$('b-zfit').addEventListener('click', () => setZoom(fitZoom(), true));
$('scroller').addEventListener('wheel', e => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  zoomStep(e.deltaY < 0 ? 1 : -1);
}, { passive: false });
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (pages.length && fitMode) setZoom(fitZoom(), true); else positionOverlays(); }, 150);
});

/* いま 見て いる ページ */
let scrollRaf = 0;
$('scroller').addEventListener('scroll', () => {
  if (scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateCurrent(); });
});
function updateCurrent() {
  const sc = $('scroller');
  const mid = sc.scrollTop + sc.clientHeight / 3;
  let cur = pages.length ? pages[0].id : null, pos = 1;
  pages.forEach((p, i) => {
    const v = views.get(p.id);
    if (v && v.el.offsetTop <= mid) { cur = p.id; pos = i + 1; }
  });
  $('page-pos').textContent = pages.length ? pos + ' / ' + pages.length + ' ページ' : '';
  if (cur !== curPageId) {
    curPageId = cur;
    for (const t of thumbViews.values()) t.el.classList.toggle('cur', t.id === cur);
    const t = thumbViews.get(cur);
    if (t) t.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

/* ================================================================ ツールと 色・太さ */
function setTool(t) {
  commitText();
  tool = t;
  if (sel) { const old = sel.pageId; sel = null; redraw(old); }
  updateUi();
}
document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

function optContext() {
  const p = sel && pageById(sel.pageId), a = p && p.annots[sel.index];
  if (a) return { type: a.type, annot: a };
  if (PALETTES[tool]) return { type: tool, annot: null };
  return null;
}

function applyToSelection(key, value) {
  const p = sel && pageById(sel.pageId), a = p && p.annots[sel.index];
  if (!a) return;
  const field = key === 'size' ? (a.type === 'text' ? 'size' : 'width') : 'color';
  if (a[field] === value) return;
  hist.push(clone(pages));
  const b = Object.assign({}, a, { [field]: value });
  p.annots[sel.index] = b.type === 'text' ? fitText(b) : b;
  changed(p.id);
}

function updateUi() {
  document.querySelectorAll('.tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  const ctx = optContext();
  const sw = $('swatches'), sz = $('sizes');
  sw.textContent = ''; sz.textContent = '';
  $('lbl-color').hidden = $('lbl-size').hidden = !ctx;
  if (ctx) {
    const cur = ctx.annot ? ctx.annot.color : settings[ctx.type].color;
    const curSize = ctx.annot ? (ctx.type === 'text' ? ctx.annot.size : ctx.annot.width) : settings[ctx.type].size;
    for (const [label, color] of PALETTES[ctx.type]) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sw'; b.title = label;
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', String(cur === color));
      b.style.background = color;
      b.addEventListener('click', () => { settings[ctx.type].color = color; applyToSelection('color', color); updateUi(); });
      sw.append(b);
    }
    $('lbl-size').textContent = ctx.type === 'text' ? '文字サイズ' : '太さ';
    for (const [label, size] of SIZES[ctx.type]) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sz'; b.textContent = label;
      b.setAttribute('aria-pressed', String(curSize === size));
      b.addEventListener('click', () => { settings[ctx.type].size = size; applyToSelection('size', size); updateUi(); });
      sz.append(b);
    }
  }
  sw.hidden = sz.hidden = !ctx;
  $('hint').textContent = sel ? '選んだ書き込みの色・大きさを変えられます' : HINTS[tool];
  $('b-undo').disabled = !hist.canUndo();
  $('b-redo').disabled = !hist.canRedo();
  for (const v of views.values()) {
    v.cInk.classList.toggle('cur-text', tool === 'text');
    v.cInk.classList.toggle('cur-select', tool === 'select');
    v.cInk.classList.toggle('cur-eraser', tool === 'eraser');
  }
  positionOverlays();
}

$('b-undo').addEventListener('click', undo);
$('b-redo').addEventListener('click', redo);

/* ================================================================ 保存 */
function canvasToPng(c) {
  return new Promise((res, rej) => c.toBlob(b => b ? b.arrayBuffer().then(res, rej) : rej(new Error('png')), 'image/png'));
}

async function textPng(a) {
  const S = 4; // 1pt あたりの 画素
  const pad = a.size * 0.2;
  const w = a.w + pad * 2, h = a.h + pad * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
  const ctx = c.getContext('2d');
  ctx.scale(S, S);
  drawText(ctx, { text: a.text, size: a.size, color: a.color, x: 0, y: 0, angle: 0 }, pad, pad);
  return { bytes: await canvasToPng(c), w: c.width / S, h: c.height / S, pad };
}

async function save() {
  if (!srcBytes) return;
  commitText(); cancelGesture();
  busy('保存中…');
  try {
    const { PDFDocument, degrees, rgb, LineCapStyle, LineJoinStyle, BlendMode, setLineJoin, pushGraphicsState, popGraphicsState } = PDFLib;
    const doc = await PDFDocument.load(srcBytes, { updateMetadata: false });
    const keep = new Set(pages.map(p => p.src));
    for (let i = doc.getPageCount() - 1; i >= 0; i--) if (!keep.has(i)) doc.removePage(i);
    const docPages = doc.getPages();
    for (let j = 0; j < pages.length; j++) {
      const p = pages[j], pg = docPages[j], info = srcInfo[p.src];
      if (p.rot) pg.setRotation(degrees(L.normRot(pg.getRotation().angle + p.rot)));
      if (!p.annots.length) continue;
      pg.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
      const strokes = p.annots.filter(a => a.type === 'marker').concat(p.annots.filter(a => a.type === 'pen'));
      for (const a of strokes) {
        const c = L.hexToRgb01(a.color);
        const opt = { x: 0, y: 0, borderColor: rgb(c[0], c[1], c[2]), borderWidth: a.width,
          borderLineCap: a.type === 'marker' ? LineCapStyle.Butt : LineCapStyle.Round };
        if (a.type === 'marker') { opt.borderOpacity = MARKER_ALPHA; opt.blendMode = BlendMode.Multiply; }
        pg.drawSvgPath(L.pdfSvgPath(a.pts, info.vpT), opt);
      }
      for (const a of p.annots.filter(x => x.type === 'text')) {
        const img = await textPng(a);
        const png = await doc.embedPng(img.bytes);
        const o = L.rotVec(a.angle || 0, -img.pad, -img.pad);
        const pl = L.textImagePlacement(Object.assign({}, a, { x: a.x + o[0], y: a.y + o[1] }), img.w, img.h, info.vpT);
        pg.drawImage(png, { x: pl.x, y: pl.y, width: pl.width, height: pl.height, rotate: degrees(pl.rotate) });
      }
      pg.pushOperators(popGraphicsState());
    }
    const out = await doc.save();
    const blob = new Blob([out], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = L.savedName(fileName);
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    dirty = false;
    toast('「' + link.download + '」を保存しました');
  } catch (e) {
    console.error(e);
    toast('保存できませんでした。このPDFには対応していない可能性があります。');
  } finally {
    busy(null);
  }
}
$('b-save').addEventListener('click', save);

/* ================================================================ ファイルの えらび方 */
$('b-pick').addEventListener('click', () => $('file').click());
$('b-open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; openFile(f); });

let dragDepth = 0;
const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
document.addEventListener('dragenter', e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); dragDepth++;
  if ($('start').hidden) $('dropcover').hidden = false; else $('drop').classList.add('over');
});
document.addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
document.addEventListener('dragleave', e => {
  if (!hasFiles(e)) return;
  if (--dragDepth <= 0) { dragDepth = 0; $('dropcover').hidden = true; $('drop').classList.remove('over'); }
});
document.addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); dragDepth = 0;
  $('dropcover').hidden = true; $('drop').classList.remove('over');
  openFile(e.dataTransfer.files[0]);
});

window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* ================================================================ キーボード */
document.addEventListener('keydown', e => {
  if ($('editor').hidden) return;
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 's') { e.preventDefault(); save(); return; }
  if (mod || e.altKey) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); deleteSelected(); return; }
  if (e.key === 'Escape' && sel) { const old = sel.pageId; sel = null; redraw(old); updateUi(); return; }
  const map = { v: 'select', t: 'text', m: 'marker', p: 'pen', e: 'eraser' };
  if (map[k]) { e.preventDefault(); setTool(map[k]); }
});

/* ================================================================ おしらせ */
let toastTimer = 0;
function toast(msg, btnLabel, onBtn) {
  const el = $('toast'), btn = $('toast-btn');
  $('toast-text').textContent = msg;
  btn.hidden = !btnLabel;
  btn.textContent = btnLabel || '';
  btn.onclick = btnLabel ? () => { el.hidden = true; onBtn(); } : null;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, btnLabel ? 6000 : 3500);
}
function busy(msg) {
  $('busy').hidden = !msg;
  if (msg) $('busy-text').textContent = msg;
}

updateUi();
