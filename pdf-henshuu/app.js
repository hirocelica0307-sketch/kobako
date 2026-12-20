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
  select: '書き込みをクリックで選択・ドラッグで移動・Deleteキーで削除・Ctrl+C／Ctrl+Vでコピーと貼り付け',
  text: 'ページをクリックした位置に文字を入力',
  marker: 'ドラッグでまっすぐな線を引く（ほぼ横なら水平にそろいます）',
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
const MAX_IMAGE_PX = 2400;            // はりつける 画像の 長い 辺の 上限
const COPY_TOKEN = '［PDFエディタの書き込み］';

/* ---------- 状態 ---------- */
let sources = [];       // よみこんだ PDF：{name, bytes, doc, pages:[{W, H, vpT, page}]}
let pages = [];         // いまの ページ：{id, src:{d, i} または null（白紙）, W, H（白紙だけ）, rot, annots}
let nextId = 1;
const images = new Map(); // 画像の 番号 → {draw（canvas か ImageBitmap）, bytes, kind:'png'|'jpg'}
let nextImg = 1;
let zoom = 1, fitMode = true;
let tool = 'pen';
let sel = null;         // {pageId, index}
let editing = null;     // 文字の 入力中
let gesture = null;     // ペン・消しゴム・うごかす・スクロール の とちゅう
let dirty = false;
let curPageId = null;
let appClip = null;     // コピーした 書き込み：{annot, pageId, token, count}
const hist = new L.History(100);
const views = new Map();   // pageId → {id, el, cPdf, cMark, cInk, shown, renderedKey, task}
const thumbViews = new Map();
const thumbBase = new Map(); // サムネイルの もとの 絵
const touches = new Map();

const clone = v => JSON.parse(JSON.stringify(v));
const pageById = id => pages.find(p => p.id === id);
const pageIndex = id => pages.findIndex(p => p.id === id);
const dpr = () => Math.min(window.devicePixelRatio || 1, 3);
const isPdfFile = f => f && (/\.pdf$/i.test(f.name || '') || f.type === 'application/pdf');
const isImageFile = f => f && /^image\//.test(f.type || '');
const round2 = v => Math.round(v * 100) / 100;

/* ページの もとの 大きさ・座標・pdf.js の ページ（白紙は page が null） */
function info(p) {
  if (!p.src) return { W: p.W, H: p.H, vpT: [1, 0, 0, -1, 0, p.H], page: null };
  return sources[p.src.d].pages[p.src.i];
}
function dispSize(p) {
  const s = info(p);
  return L.displaySize(s.W, s.H, p.rot);
}

/* ================================================================ PDF を よみこむ */
async function loadSource(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let check;
  try { check = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }); }
  catch (e) { throw new Error('「' + file.name + '」はPDFとして読み込めませんでした。'); }
  if (check.isEncrypted) throw new Error('「' + file.name + '」はパスワードや保護がかかっているため使えません。');
  const task = pdfjsLib.getDocument({ data: bytes.slice(), cMapUrl: './lib/cmaps/', cMapPacked: true, isEvalSupported: false });
  task.onPassword = () => { task.destroy(); };
  const doc = await task.promise;
  const list = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    list.push({ W: vp.width, H: vp.height, vpT: vp.transform.slice(), page: page });
  }
  return { name: file.name, bytes, doc, pages: list };
}

function errText(e, fallback) {
  return e && e.message && /[ぁ-ん]/.test(e.message) ? e.message : fallback;
}

async function openFile(file, more) {
  if (!file) return;
  if (!isPdfFile(file)) { toast('PDFファイル（.pdf）を選んでください'); return; }
  if (dirty && !confirm('保存していない変更があります。破棄して別のPDFを開きますか？')) return;
  busy('読み込み中…');
  try {
    const src = await loadSource(file);
    for (const s of sources) s.doc.destroy();
    sources = [src];
    pages = src.pages.map((_, i) => ({ id: nextId++, src: { d: 0, i }, rot: 0, annots: [] }));
    thumbBase.clear(); hist.clear(); dirty = false; sel = null; editing = null; gesture = null;
    $('fname-text').textContent = src.name;
    $('start').hidden = true; $('editor').hidden = false;
    fitMode = true;
    buildViews();
    $('scroller').scrollTop = 0;
    updateUi();
  } catch (e) {
    console.error(e);
    toast(errText(e, 'PDFを開けませんでした。ファイルが壊れていないか確かめてください。'));
    return;
  } finally {
    busy(null);
  }
  if (more && more.length) await addPdfFiles(more);
}

/* 別の PDF の ページを 最後に たす */
async function addPdfFiles(files) {
  files = Array.from(files || []).filter(isPdfFile);
  if (!files.length) return;
  commitText(); cancelGesture();
  busy('読み込み中…');
  const before = clone(pages);
  const added = [];
  const errors = [];
  for (const f of files) {
    try {
      const src = await loadSource(f);
      const d = sources.push(src) - 1;
      src.pages.forEach((_, i) => { const p = { id: nextId++, src: { d, i }, rot: 0, annots: [] }; pages.push(p); added.push(p); });
    } catch (e) {
      console.error(e);
      errors.push(errText(e, '「' + f.name + '」を読み込めませんでした。'));
    }
  }
  busy(null);
  if (added.length) {
    hist.push(before);
    dirty = true; sel = null;
    buildViews();
    scrollToPage(added[0].id, true);
    updateUi();
  }
  if (errors.length) toast(errors[0]);
  else if (added.length) toast(added.length + 'ページを最後に追加しました', '元に戻す', undo);
}

/* いま 見て いる ページの うしろに 白紙を たす（大きさ・向きは そのページと おなじ） */
function addBlankPage() {
  if (!pages.length) return;
  commitText(); cancelGesture();
  const i = Math.max(0, pageIndex(curPageId));
  const [W, H] = dispSize(pages[i]);
  hist.push(clone(pages));
  const p = { id: nextId++, src: null, W: round2(W), H: round2(H), rot: 0, annots: [] };
  pages.splice(i + 1, 0, p);
  dirty = true; sel = null;
  buildViews();
  scrollToPage(p.id, true);
  updateUi();
  toast((i + 2) + 'ページ目に白紙ページを追加しました', '元に戻す', undo);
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
    const pic = t.querySelector('.thumb-pic');
    t.querySelector('.thumb-num').textContent = i + 1;
    pic.setAttribute('aria-label', (i + 1) + 'ページ目を表示（Alt＋矢印キーで並べ替え）');
    t.querySelector('.rot').setAttribute('aria-label', (i + 1) + 'ページ目を右に回転');
    t.querySelector('.del').setAttribute('aria-label', (i + 1) + 'ページ目を削除');
    pic.addEventListener('click', () => { if (suppressClick) { suppressClick = false; return; } scrollToPage(p.id); });
    pic.addEventListener('pointerdown', e => thumbDown(e, p.id));
    pic.addEventListener('keydown', e => thumbKey(e, p.id));
    t.querySelector('.rot').addEventListener('click', () => rotatePage(p.id));
    t.querySelector('.del').addEventListener('click', () => deletePage(p.id));
    tw.append(t);
    thumbViews.set(p.id, { id: p.id, el: t, canvas: t.querySelector('canvas'), shown: false });
  });
  if (fitMode) zoom = fitZoom();
  layout();
  pageObserver.disconnect(); thumbObserver.disconnect();
  for (const v of views.values()) pageObserver.observe(v.el);
  for (const t of thumbViews.values()) thumbObserver.observe(t.el);
  $('page-total').textContent = '全' + pages.length + 'ページ';
  curPageId = null;
  updateCurrent();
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

/* pdf.js で ページを 絵に する（白紙は 白く ぬる） */
function pdfCanvas(p, k) {
  const s = info(p);
  const c = document.createElement('canvas');
  if (!s.page) {
    const [w, h] = dispSize(p);
    c.width = Math.max(1, Math.floor(w * k)); c.height = Math.max(1, Math.floor(h * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    return { canvas: c, task: null };
  }
  const viewport = s.page.getViewport({ scale: k, rotation: (s.page.rotate + p.rot) % 360 });
  c.width = Math.max(1, Math.floor(viewport.width));
  c.height = Math.max(1, Math.floor(viewport.height));
  return { canvas: c, task: s.page.render({ canvas: c, viewport: viewport }) };
}

async function renderPage(v) {
  const p = pageById(v.id); if (!p) return;
  const k = pixelScale(p);
  const key = k.toFixed(4) + ':' + p.rot;
  if (v.renderedKey === key) return;
  v.renderedKey = key;
  if (v.task) { v.task.cancel(); v.task = null; }
  const { canvas: c, task } = pdfCanvas(p, k);
  if (task) {
    v.task = task;
    try {
      await task.promise;
    } catch (e) {
      if (e && e.name !== 'RenderingCancelledException') console.error(e);
      return;
    }
    if (v.task !== task) return;
    v.task = null;
  }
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
function drawImageAnnot(ctx, a) {
  const im = images.get(a.img);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate((a.angle || 0) * Math.PI / 180);
  if (im) ctx.drawImage(im.draw, 0, 0, a.w, a.h);
  else { ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, 0, a.w, a.h); }
  ctx.restore();
}
function drawSelection(ctx, a, unit) {
  ctx.save();
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.5 * unit;
  ctx.setLineDash([5 * unit, 4 * unit]);
  const pad = 4 * unit;
  if (a.type === 'text' || a.type === 'image') {
    ctx.translate(a.x, a.y);
    ctx.rotate((a.angle || 0) * Math.PI / 180);
    ctx.strokeRect(-pad, -pad, a.w + pad * 2, a.h + pad * 2);
    if (a.type === 'image') {
      // 右下の □ を ドラッグで 大きさを かえる
      const hs = 12 * unit;
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff';
      ctx.fillRect(a.w - hs / 2, a.h - hs / 2, hs, hs);
      ctx.strokeRect(a.w - hs / 2, a.h - hs / 2, hs, hs);
    }
  } else {
    const b = L.bbox(a);
    ctx.strokeRect(b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2);
  }
  ctx.restore();
}

/* マーカーは 下の 層、画像 → ペン → 文字 の じゅんに 上の 層へ */
function paintAnnots(mk, ik, p, skipIndex) {
  const list = p.annots.map((a, i) => i === skipIndex ? null : a);
  for (const a of list) if (a && a.type === 'marker') drawStroke(mk, a);
  for (const a of list) if (a && a.type === 'image') drawImageAnnot(ik, a);
  for (const a of list) if (a && a.type === 'pen') drawStroke(ik, a);
  for (const a of list) if (a && a.type === 'text') drawText(ik, a);
}

function sizeCanvas(c, w, h) {
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
}

function drawAnnots(v) {
  if (!v.shown) return;
  const p = pageById(v.id); if (!p) return;
  const s = info(p);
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
  paintAnnots(mk, ik, p, editing && editing.pageId === p.id ? editing.index : -1);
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
let thumbQueue = Promise.resolve();
function scheduleThumb(id, delay) {
  clearTimeout(thumbTimers.get(id));
  thumbTimers.set(id, setTimeout(() => { thumbQueue = thumbQueue.then(() => drawThumb(id)).catch(console.error); }, delay === undefined ? 250 : delay));
}

async function drawThumb(id) {
  const t = thumbViews.get(id), p = pageById(id);
  if (!t || !p || !t.shown) return;
  const s = info(p);
  const [w, h] = dispSize(p);
  const k = 140 * dpr() / Math.max(w, h);
  const key = (p.src ? p.src.d + ':' + p.src.i : 'blank:' + p.W + 'x' + p.H) + ':' + p.rot + ':' + k.toFixed(4);
  let base = thumbBase.get(key);
  if (!base) {
    const r = pdfCanvas(p, k);
    if (r.task) await r.task.promise;
    base = r.canvas;
    thumbBase.set(key, base);
  }
  if (!thumbViews.has(id)) return;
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
  // マーカーは もう かいたので、のこりを おなじ canvas に
  paintAnnots(ctx, ctx, Object.assign({}, p, { annots: p.annots.filter(a => a.type !== 'marker') }), -1);
}

/* ---------- サムネイルの ならびかえ（ドラッグ・タッチは 長おし） ---------- */
let tdrag = null;
let suppressClick = false;

function thumbDown(e, id) {
  if (e.button !== undefined && e.button > 0) return;
  if (tdrag) endThumbDrag(false);
  tdrag = { id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, active: false, touch: e.pointerType === 'touch', timer: 0, lastX: e.clientX, lastY: e.clientY };
  if (tdrag.touch) tdrag.timer = setTimeout(() => { if (tdrag && !tdrag.active) startThumbDrag(); }, 380);
}

function startThumbDrag() {
  const t = thumbViews.get(tdrag.id); if (!t) { tdrag = null; return; }
  commitText(); cancelGesture();
  tdrag.active = true;
  t.el.classList.add('dragging');
  const g = document.createElement('canvas');
  const src = t.canvas, sc = 90 / Math.max(src.width, src.height, 1);
  g.width = Math.max(1, Math.round(src.width * sc * dpr())); g.height = Math.max(1, Math.round(src.height * sc * dpr()));
  g.style.width = (src.width * sc) + 'px'; g.style.height = (src.height * sc) + 'px';
  g.getContext('2d').drawImage(src, 0, 0, g.width, g.height);
  g.className = 'drag-ghost';
  document.body.append(g);
  tdrag.ghost = g;
  const bar = document.createElement('div');
  bar.className = 'drop-bar';
  $('thumbs').append(bar);
  tdrag.bar = bar;
  if (navigator.vibrate && tdrag.touch) navigator.vibrate(15);
  moveThumbDrag(tdrag.lastX, tdrag.lastY);
}

function thumbsHorizontal() { return getComputedStyle($('thumbs')).flexDirection === 'row'; }

function moveThumbDrag(x, y) {
  const d = tdrag;
  d.ghost.style.left = x + 'px'; d.ghost.style.top = y + 'px';
  const tw = $('thumbs'), hor = thumbsHorizontal();
  const els = pages.map(p => thumbViews.get(p.id).el);
  const centers = els.map(el => { const r = el.getBoundingClientRect(); return hor ? r.left + r.width / 2 : r.top + r.height / 2; });
  d.to = L.insertIndex(centers, hor ? x : y);
  const gap = 12;
  let pos;
  if (d.to < els.length) pos = (hor ? els[d.to].offsetLeft : els[d.to].offsetTop) - gap / 2;
  else { const last = els[els.length - 1]; pos = (hor ? last.offsetLeft + last.offsetWidth : last.offsetTop + last.offsetHeight) + gap / 2; }
  Object.assign(d.bar.style, hor
    ? { left: (pos - 1.5) + 'px', top: '6px', width: '3px', height: (tw.scrollHeight - 12) + 'px' }
    : { top: (pos - 1.5) + 'px', left: '12px', height: '3px', width: (tw.clientWidth - 24) + 'px' });
  // はしに ちかづいたら スクロール
  const r = tw.getBoundingClientRect(), edge = 36;
  if (hor) { if (x < r.left + edge) tw.scrollLeft -= 10; else if (x > r.right - edge) tw.scrollLeft += 10; }
  else { if (y < r.top + edge) tw.scrollTop -= 10; else if (y > r.bottom - edge) tw.scrollTop += 10; }
}

function endThumbDrag(drop) {
  const d = tdrag; tdrag = null;
  if (!d) return;
  clearTimeout(d.timer);
  if (!d.active) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 400);
  d.ghost.remove(); d.bar.remove();
  const t = thumbViews.get(d.id); if (t) t.el.classList.remove('dragging');
  if (drop) movePage(d.id, d.to);
}

window.addEventListener('pointermove', e => {
  if (!tdrag || e.pointerId !== tdrag.pointerId) return;
  tdrag.lastX = e.clientX; tdrag.lastY = e.clientY;
  if (!tdrag.active) {
    const dist = Math.hypot(e.clientX - tdrag.x, e.clientY - tdrag.y);
    if (tdrag.touch) { if (dist > 10) { clearTimeout(tdrag.timer); tdrag = null; } }
    else if (dist > 6) startThumbDrag();
    return;
  }
  e.preventDefault();
  moveThumbDrag(e.clientX, e.clientY);
});
window.addEventListener('pointerup', e => { if (tdrag && e.pointerId === tdrag.pointerId) endThumbDrag(true); });
window.addEventListener('pointercancel', e => { if (tdrag && e.pointerId === tdrag.pointerId) endThumbDrag(false); });
// 長おしで ドラッグを はじめたら、指で 一覧が スクロール しない ように
$('thumbs').addEventListener('touchmove', e => { if (tdrag && tdrag.active) e.preventDefault(); }, { passive: false });
$('thumbs').addEventListener('contextmenu', e => { if (tdrag) e.preventDefault(); });

function thumbKey(e, id) {
  if (!e.altKey) return;
  const i = pageIndex(id);
  let to = null;
  if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') to = i - 1;
  else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') to = i + 2;
  if (to === null) return;
  e.preventDefault();
  if (to < 0 || to > pages.length) return;
  movePage(id, to);
  const t = thumbViews.get(id);
  if (t) t.el.querySelector('.thumb-pic').focus();
}

/* to は もとの ならびでの すきまの 番号（0〜ページ数） */
function movePage(id, to) {
  const from = pageIndex(id);
  if (from < 0 || to === from || to === from + 1) return;
  commitText();
  hist.push(clone(pages));
  pages = L.moveItem(pages, from, to);
  dirty = true;
  buildViews();
  scrollToPage(id, true);
  updateUi();
  toast((pageIndex(id) + 1) + 'ページ目に移動しました', '元に戻す', undo);
}

/* ================================================================ 座標 */
function toBase(v, e) {
  const p = pageById(v.id), s = info(p);
  const r = v.el.getBoundingClientRect();
  const inv = L.invert(L.displayMatrix(s.W, s.H, p.rot));
  return L.apply(inv, (e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);
}
/* もとの座標 → スクロールの 中の 座標（px） */
function toScroller(v, x, y) {
  const p = pageById(v.id), s = info(p);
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
  curPageId = p.id; markCurrentThumb();

  if (tool === 'pen' || tool === 'marker') {
    if (sel) { const old = sel.pageId; sel = null; redraw(old); updateUi(); }
    const st = settings[tool];
    const x = round2(pt[0]), y = round2(pt[1]);
    gesture = { mode: 'draw', pageId: p.id, pointerId: e.pointerId,
      stroke: { type: tool, color: st.color, width: st.size, pts: tool === 'marker' ? [x, y, x, y] : [x, y] } };
    drawAnnots(v);
  } else if (tool === 'eraser') {
    gesture = { mode: 'erase', pageId: p.id, pointerId: e.pointerId, before: clone(pages), removed: false };
    eraseAt(v, pt);
  } else if (tool === 'text') {
    const idx = pickText(p, pt, tol);
    if (idx >= 0) startEditText(v, idx);
    else startEditText(v, -1, pt);
  } else if (tool === 'select') {
    // えらんで いる 画像の 右下の □ → 大きさを かえる
    const cur = sel && sel.pageId === p.id ? p.annots[sel.index] : null;
    if (cur && cur.type === 'image' && onResizeHandle(cur, pt)) {
      gesture = { mode: 'resize', pageId: p.id, pointerId: e.pointerId, index: sel.index, orig: cur, before: clone(pages), moved: false };
      return;
    }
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

function onResizeHandle(a, pt) {
  const local = L.rotVec(-(a.angle || 0), pt[0] - a.x, pt[1] - a.y);
  const r = 12 / zoom;
  return Math.abs(local[0] - a.w) <= r && Math.abs(local[1] - a.h) <= r;
}

function onMove(e, v) {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (!gesture) {
    // 画像の 右下の □ の 上では カーソルを かえる
    if (tool === 'select' && sel && sel.pageId === v.id && e.pointerType === 'mouse') {
      const a = pageById(v.id).annots[sel.index];
      v.cInk.classList.toggle('cur-resize', !!(a && a.type === 'image' && onResizeHandle(a, toBase(v, e))));
    }
    return;
  }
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
    const pts = gesture.stroke.pts;
    if (gesture.stroke.type === 'marker') {
      // マーカーは まっすぐな 線だけ
      const pt = toBase(tv, e);
      gesture.stroke.pts = L.snapMarker(pts[0], pts[1], round2(pt[0]), round2(pt[1]));
    } else {
      const minD = 0.6 / zoom;
      for (const ev of (evs.length ? evs : [e])) {
        const pt = toBase(tv, ev);
        const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
        if (Math.hypot(pt[0] - lx, pt[1] - ly) >= minD) pts.push(round2(pt[0]), round2(pt[1]));
      }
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
  } else if (gesture.mode === 'resize') {
    const o = gesture.orig;
    const local = L.rotVec(-(o.angle || 0), toBase(tv, e)[0] - o.x, toBase(tv, e)[1] - o.y);
    let s = Math.max(local[0] / o.w, local[1] / o.h);
    s = Math.max(s, 8 / Math.min(o.w, o.h));
    gesture.moved = true;
    pageById(gesture.pageId).annots[gesture.index] = Object.assign({}, o, { w: round2(o.w * s), h: round2(o.h * s) });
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
    if (a.type === 'marker' && Math.hypot(a.pts[2] - a.pts[0], a.pts[3] - a.pts[1]) < 2) { redraw(g.pageId); return; }
    const p = pageById(g.pageId);
    hist.push(clone(pages));
    p.annots.push(a);
    changed(g.pageId);
  } else if (g.mode === 'erase') {
    if (g.removed) { hist.push(g.before); changed(g.pageId); }
  } else if (g.mode === 'move' || g.mode === 'resize') {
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

/* ================================================================ コピー・貼り付け */
/* 貼り付ける ページと、そのページの 見えて いる ところの まんなか（もとの座標） */
function pasteTarget() {
  const id = curPageId != null && pageById(curPageId) ? curPageId : pages[0].id;
  const v = views.get(id), p = pageById(id);
  const sr = $('scroller').getBoundingClientRect(), pr = v.el.getBoundingClientRect();
  const cx = Math.min(Math.max(sr.left + sr.width / 2, pr.left + pr.width * 0.1), pr.right - pr.width * 0.1);
  const cy = Math.min(Math.max(sr.top + sr.height / 2, pr.top + pr.height * 0.1), pr.bottom - pr.height * 0.1);
  return { v, p, pt: toBase(v, { clientX: cx, clientY: cy }) };
}

/* 中心を c に した 四角の 左上（angle だけ まわした 四角） */
function topLeftFor(c, w, h, angle) {
  const o = L.rotVec(angle, w / 2, h / 2);
  return [round2(c[0] - o[0]), round2(c[1] - o[1])];
}

/* 書き込みが ページから はみ出さない ように ずらす */
function keepInside(p, a) {
  const s = info(p), b = L.bbox(a);
  let dx = 0, dy = 0;
  if (b.x1 - b.x0 <= s.W) { if (b.x0 < 0) dx = -b.x0; else if (b.x1 > s.W) dx = s.W - b.x1; } else dx = -b.x0;
  if (b.y1 - b.y0 <= s.H) { if (b.y0 < 0) dy = -b.y0; else if (b.y1 > s.H) dy = s.H - b.y1; } else dy = -b.y0;
  return dx || dy ? L.moveAnnot(a, round2(dx), round2(dy)) : a;
}

function addAnnot(p, a) {
  a = keepInside(p, a);
  hist.push(clone(pages));
  p.annots.push(a);
  tool = 'select'; // はりつけた あとは すぐ 動かせる ように
  sel = { pageId: p.id, index: p.annots.length - 1 };
  changed(p.id);
}

function pasteText(text) {
  const { p, pt } = pasteTarget();
  const st = settings.text;
  const angle = (360 - p.rot) % 360;
  const maxW = dispSize(p)[0] * 0.85;
  const body = L.wrapText(String(text).replace(/\t/g, '    ').replace(/\s+$/, ''), maxW, measureFn(st.size));
  if (!body) return false;
  const a = fitText({ type: 'text', x: 0, y: 0, angle, size: st.size, color: st.color, text: body });
  [a.x, a.y] = topLeftFor(pt, a.w, a.h, angle);
  addAnnot(p, a);
  return true;
}

/* 画像を よみこんで、大きすぎれば ちぢめる（JPEG は 向きを 正しく する ため 描きなおす） */
async function loadImage(blob) {
  let bmp;
  try { bmp = await createImageBitmap(blob); }
  catch (e) { throw new Error('画像を読み込めませんでした。'); }
  const nw = bmp.width, nh = bmp.height;
  const sc = Math.min(1, MAX_IMAGE_PX / Math.max(nw, nh));
  const isPng = blob.type === 'image/png', isJpg = blob.type === 'image/jpeg';
  let draw = bmp, bytes, kind;
  if (isPng && sc === 1) {
    bytes = new Uint8Array(await blob.arrayBuffer()); kind = 'png';
  } else {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(nw * sc)); c.height = Math.max(1, Math.round(nh * sc));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    kind = isJpg ? 'jpg' : 'png';
    const out = await new Promise(res => c.toBlob(res, isJpg ? 'image/jpeg' : 'image/png', 0.92));
    bytes = new Uint8Array(await out.arrayBuffer());
    draw = c;
  }
  const id = nextImg++;
  images.set(id, { draw, bytes, kind });
  return { id, nw, nh };
}

async function pasteImage(blob) {
  const im = await loadImage(blob);
  const { p, pt } = pasteTarget();
  const [dw, dh] = dispSize(p);
  // 画面の 1px を 0.75pt と して、ページの 6わりに おさまる 大きさ
  let w = im.nw * 0.75, h = im.nh * 0.75;
  const s = Math.min(1, dw * 0.6 / w, dh * 0.6 / h);
  w = round2(w * s); h = round2(h * s);
  const angle = (360 - p.rot) % 360;
  const [x, y] = topLeftFor(pt, w, h, angle);
  addAnnot(p, { type: 'image', img: im.id, x, y, w, h, angle });
}

function pasteInternal() {
  const c = appClip;
  const { p, pt } = pasteTarget();
  const a = clone(c.annot);
  if (p.id === c.pageId) {
    c.count++;
    const d = 12 * c.count;
    Object.assign(a, L.moveAnnot(a, d, d));
  } else {
    // ちがう ページでは 見えて いる まんなかへ
    const b = L.bbox(a);
    Object.assign(a, L.moveAnnot(a, round2(pt[0] - (b.x0 + b.x1) / 2), round2(pt[1] - (b.y0 + b.y1) / 2)));
  }
  addAnnot(p, a);
}

function copySelection() {
  const p = sel && pageById(sel.pageId), a = p && p.annots[sel.index];
  if (!a) return null;
  const token = a.type === 'text' ? a.text : COPY_TOKEN;
  appClip = { annot: clone(a), pageId: p.id, token, count: 0 };
  return token;
}

/* 貼り付ける もの：PDF（最後に 追加）・画像・文字・この アプリで コピーした 書き込み */
async function pasteData(files, text) {
  if (!pages.length) return;
  commitText(); cancelGesture();
  const pdfs = files.filter(isPdfFile), imgs = files.filter(isImageFile);
  try {
    if (pdfs.length) { await addPdfFiles(pdfs); return; }
    if (text && appClip && text === appClip.token) { pasteInternal(); return; }
    // Excel や Word からは 文字と 画像が いっしょに くるので、文字が あれば 文字を つかう
    if (text && text.trim()) { pasteText(text); return; }
    if (imgs.length) {
      busy('貼り付け中…');
      for (const f of imgs) await pasteImage(f);
      return;
    }
    toast('貼り付けられるもの（文字・画像・PDF）がありません');
  } catch (e) {
    console.error(e);
    toast(errText(e, '貼り付けできませんでした。'));
  } finally {
    busy(null);
    updateUi();
  }
}

document.addEventListener('copy', e => {
  if ($('editor').hidden || editing) return;
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
  const token = copySelection();
  if (token === null) return;
  e.preventDefault();
  e.clipboardData.setData('text/plain', token);
  toast('書き込みをコピーしました（Ctrl+Vで貼り付け）');
});
document.addEventListener('cut', e => {
  if ($('editor').hidden || editing) return;
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
  const token = copySelection();
  if (token === null) return;
  e.preventDefault();
  e.clipboardData.setData('text/plain', token);
  deleteSelected();
});
document.addEventListener('paste', e => {
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
  const cd = e.clipboardData; if (!cd) return;
  const files = Array.from(cd.files || []);
  if ($('editor').hidden) {
    const pdf = files.find(isPdfFile);
    if (pdf) { e.preventDefault(); openFile(pdf, files.filter(f => f !== pdf && isPdfFile(f))); }
    return;
  }
  e.preventDefault();
  pasteData(files, cd.getData('text/plain'));
});

/* 貼り付け ボタン（ブラウザが ゆるす ときは クリップボードを よむ） */
$('b-paste').addEventListener('click', async () => {
  if (!navigator.clipboard || !navigator.clipboard.read) {
    if (appClip) { commitText(); pasteInternal(); updateUi(); return; }
    toast('Ctrl+V（Macは ⌘+V）で貼り付けてください');
    return;
  }
  try {
    const items = await navigator.clipboard.read();
    const files = []; let text = '';
    for (const item of items) {
      for (const type of item.types) {
        if (type.startsWith('image/') && !files.length) {
          const b = await item.getType(type);
          files.push(new File([b], 'clipboard', { type }));
        } else if (type === 'text/plain' && !text) {
          text = await (await item.getType(type)).text();
        }
      }
    }
    await pasteData(files, text);
  } catch (e) {
    console.error(e);
    if (appClip) { commitText(); pasteInternal(); updateUi(); return; }
    toast('ブラウザが貼り付けを許可しませんでした。Ctrl+V（Macは ⌘+V）で貼り付けてください');
  }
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
$('b-sel-copy').addEventListener('click', () => {
  const token = copySelection();
  if (token === null) return;
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(token).catch(() => {});
  toast('書き込みをコピーしました（貼り付けボタンかCtrl+Vで貼り付け）');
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
  const i = pageIndex(id); if (i < 0) return;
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

function scrollToPage(id, instant) {
  const v = views.get(id); if (!v) return;
  $('scroller').scrollTo({ top: v.el.offsetTop - 20, behavior: instant ? 'auto' : 'smooth' });
  const t = thumbViews.get(id);
  if (t) t.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
  let z = Math.min(1.5, avail / bestW);
  // いちばん 広い ページも 入るなら そちらに あわせる（あまり 小さく ならない ときだけ）
  let maxW = 1;
  for (const p of pages) maxW = Math.max(maxW, dispSize(p)[0]);
  if (maxW * z > avail && avail / maxW >= z * 0.7) z = avail / maxW;
  return Math.max(0.25, z);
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
    markCurrentThumb();
    const t = thumbViews.get(cur);
    if (t && !tdrag) t.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
function markCurrentThumb() {
  for (const t of thumbViews.values()) t.el.classList.toggle('cur', t.id === curPageId);
}

/* ================================================================ ツールと 色・太さ */
function setTool(t) {
  commitText();
  tool = t;
  if (sel) { const old = sel.pageId; sel = null; redraw(old); }
  updateUi();
}
document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

function selectedAnnot() {
  const p = sel && pageById(sel.pageId);
  return p ? p.annots[sel.index] : null;
}

function optContext() {
  const a = selectedAnnot();
  if (a) return PALETTES[a.type] ? { type: a.type, annot: a } : null;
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
  const a = selectedAnnot();
  $('hint').textContent = a ? (a.type === 'image' ? 'ドラッグで移動・右下の□で大きさを変えられます' : '選んだ書き込みの色・大きさを変えられます') : HINTS[tool];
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
$('b-blank').addEventListener('click', addBlankPage);
$('b-addpdf').addEventListener('click', () => $('file-add').click());
$('file-add').addEventListener('change', e => { const fs = Array.from(e.target.files); e.target.value = ''; addPdfFiles(fs); });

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

/* ページを あたらしい PDF に ならべる（おなじ PDF の ページは まとめて コピーして 中身を 共有する） */
async function buildDoc() {
  const { PDFDocument } = PDFLib;
  const out = await PDFDocument.create();
  const libDocs = new Map();
  const copied = new Map(); // `${d}:${i}` → PDFPage
  for (const [d, src] of sources.entries()) {
    const idx = [...new Set(pages.filter(p => p.src && p.src.d === d).map(p => p.src.i))];
    if (!idx.length) continue;
    const lib = await PDFDocument.load(src.bytes, { updateMetadata: false });
    libDocs.set(d, lib);
    if (d === 0 || !out.getTitle()) { const tt = lib.getTitle(); if (tt) out.setTitle(tt); }
    const cps = await out.copyPages(lib, idx);
    idx.forEach((i, k) => copied.set(d + ':' + i, cps[k]));
  }
  const used = new Set();
  const result = [];
  for (const p of pages) {
    let pg;
    if (!p.src) pg = out.addPage([p.W, p.H]);
    else {
      const key = p.src.d + ':' + p.src.i;
      if (used.has(key)) [pg] = await out.copyPages(libDocs.get(p.src.d), [p.src.i]);
      else pg = copied.get(key);
      used.add(key);
      out.addPage(pg);
    }
    result.push(pg);
  }
  return { out, docPages: result };
}

async function save() {
  if (!sources.length) return;
  commitText(); cancelGesture();
  const { degrees, rgb, LineCapStyle, LineJoinStyle, BlendMode, setLineJoin, pushGraphicsState, popGraphicsState } = PDFLib;
  busy('保存中…');
  try {
    const { out: doc, docPages } = await buildDoc();
    const embedded = new Map();
    for (let j = 0; j < pages.length; j++) {
      const p = pages[j], pg = docPages[j], vpT = info(p).vpT;
      if (p.rot) pg.setRotation(degrees(L.normRot(pg.getRotation().angle + p.rot)));
      if (!p.annots.length) continue;
      pg.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
      for (const a of p.annots.filter(x => x.type === 'marker')) drawStrokePdf(pg, a, vpT);
      for (const a of p.annots.filter(x => x.type === 'image')) {
        const im = images.get(a.img); if (!im) continue;
        let emb = embedded.get(a.img);
        if (!emb) { emb = im.kind === 'jpg' ? await doc.embedJpg(im.bytes) : await doc.embedPng(im.bytes); embedded.set(a.img, emb); }
        const pl = L.rectPlacement(a, a.w, a.h, vpT);
        pg.drawImage(emb, { x: pl.x, y: pl.y, width: pl.width, height: pl.height, rotate: degrees(pl.rotate) });
      }
      for (const a of p.annots.filter(x => x.type === 'pen')) drawStrokePdf(pg, a, vpT);
      for (const a of p.annots.filter(x => x.type === 'text')) {
        const img = await textPng(a);
        const png = await doc.embedPng(img.bytes);
        const o = L.rotVec(a.angle || 0, -img.pad, -img.pad);
        const pl = L.rectPlacement(Object.assign({}, a, { x: a.x + o[0], y: a.y + o[1] }), img.w, img.h, vpT);
        pg.drawImage(png, { x: pl.x, y: pl.y, width: pl.width, height: pl.height, rotate: degrees(pl.rotate) });
      }
      pg.pushOperators(popGraphicsState());
    }
    const bytes = await doc.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = L.savedName(sources[0].name);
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

  function drawStrokePdf(pg, a, vpT) {
    const c = L.hexToRgb01(a.color);
    const opt = { x: 0, y: 0, borderColor: rgb(c[0], c[1], c[2]), borderWidth: a.width,
      borderLineCap: a.type === 'marker' ? LineCapStyle.Butt : LineCapStyle.Round };
    if (a.type === 'marker') { opt.borderOpacity = MARKER_ALPHA; opt.blendMode = BlendMode.Multiply; }
    pg.drawSvgPath(L.pdfSvgPath(a.pts, vpT), opt);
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
  const files = Array.from(e.dataTransfer.files);
  if ($('start').hidden) {
    // 編集中：PDF は 最後に 追加、画像は いまの ページに 貼り付け
    pasteData(files.filter(f => isPdfFile(f) || isImageFile(f)), '');
  } else {
    const pdfs = files.filter(isPdfFile);
    if (pdfs.length) openFile(pdfs[0], pdfs.slice(1));
    else toast('PDFファイル（.pdf）を選んでください');
  }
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
