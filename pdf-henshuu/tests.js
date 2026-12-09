/* PDFエディタ の 計算の たしかめ（node tests.js で 動きます） */
'use strict';
const L = require('./logic.js');

const rows = [];
const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
const J = x => JSON.stringify(x);
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const nearP = (p, q, e) => near(p[0], q[0], e) && near(p[1], q[1], e);

/* ---------- 行列 ---------- */
const m = [2, 0.5, -1, 3, 10, 20];
const back = L.apply(L.invert(m), ...L.apply(m, 7, -4));
t('逆行列で もとに もどる', nearP(back, [7, -4]), J(back));
const mm = L.multiply([1, 0, 0, 1, 5, 0], [2, 0, 0, 2, 0, 0]);
t('かける じゅん：うごかして から 2ばい', nearP(L.apply(mm, 1, 1), [12, 2]), J(L.apply(mm, 1, 1)));

/* ---------- 画面の 回転（W=100・H=200） ---------- */
t('0度：そのまま', nearP(L.apply(L.displayMatrix(100, 200, 0), 10, 20), [10, 20]));
t('90度：左上が 右上に', nearP(L.apply(L.displayMatrix(100, 200, 90), 0, 0), [200, 0]));
t('90度：右上が 右下に', nearP(L.apply(L.displayMatrix(100, 200, 90), 100, 0), [200, 100]));
t('180度：左上が 右下に', nearP(L.apply(L.displayMatrix(100, 200, 180), 0, 0), [100, 200]));
t('270度：左上が 左下に', nearP(L.apply(L.displayMatrix(100, 200, 270), 0, 0), [0, 100]));
t('90度・270度は たてよこ いれかわる', J(L.displaySize(100, 200, 90)) === '[200,100]' && J(L.displaySize(100, 200, 270)) === '[200,100]');
t('角度を そろえる', L.normRot(-90) === 270 && L.normRot(450) === 90 && L.normRot(360) === 0);
for (const r of [0, 90, 180, 270]) {
  const [w, h] = L.displaySize(100, 200, r), dm = L.displayMatrix(100, 200, r);
  const corners = [[0, 0], [100, 0], [0, 200], [100, 200]].map(p => L.apply(dm, p[0], p[1]));
  const okBox = corners.every(p => p[0] >= -1e-9 && p[0] <= w + 1e-9 && p[1] >= -1e-9 && p[1] <= h + 1e-9);
  t(r + '度：ページの 四すみが 画面の 中', okBox, J(corners));
}

/* ---------- PDFの 座標（pdf.js の viewport.transform：A4 縦・回転なし は [1,0,0,-1,0,842]） ---------- */
const vpA4 = [1, 0, 0, -1, 0, 842];
t('左上 → PDF では 左の 一番上', nearP(L.toPdfPoint(vpA4, 0, 0), [0, 842]));
t('下へ 100 → PDF では y が 742', nearP(L.toPdfPoint(vpA4, 50, 100), [50, 742]));
// /Rotate 90 の ページ（pdf.js：[0,1,1,0,0,0]）
const vp90 = [0, 1, 1, 0, 0, 0];
t('Rotate 90 の ページも もどせる', nearP(L.toPdfPoint(vp90, 30, 40), [40, 30]));
// MediaBox が 0 から はじまらない ページ（[1,0,0,-1,-10,810]：左下が (10,20)、高さ 790）
t('ずれた MediaBox も もどせる', nearP(L.toPdfPoint([1, 0, 0, -1, -10, 810], 0, 0), [10, 810]));

/* ---------- 線 ---------- */
t('1点は 小さな 点に', J(L.smoothPath([5, 5]).map(c => c[0])) === '["M","L"]');
const sp = L.smoothPath([0, 0, 10, 0, 20, 10, 30, 10]);
t('なめらかな 線：M Q Q L', J(sp.map(c => c[0])) === '["M","Q","Q","L"]', J(sp));
t('Q の おわりは 点と 点の まんなか', near(sp[1][3], 15) && near(sp[1][4], 5));
const svg = L.pdfSvgPath([0, 0, 100, 0], vpA4);
t('PDF の 線：y は さかさ（−842）', svg === 'M 0 -842 L 100 -842', svg);

const wob = [0, 100, 20, 101.5, 40, 99, 60, 100.8, 80, 100];
t('ほぼ 水平の マーカーは 水平な 直線に', J(L.straighten(wob, 14)) === '[0,100,80,100]', J(L.straighten(wob, 14)));
const diag = [0, 0, 25, 26, 50, 49, 75, 76, 100, 100];
t('ななめの まっすぐは 2点の 直線に', J(L.straighten(diag, 14)) === '[0,0,100,100]');
const curve = [0, 0, 50, 60, 100, 0];
t('まがった 線は そのまま', J(L.straighten(curve, 14)) === J(curve));
t('みじかい 線は そのまま', L.straighten([0, 0, 2, 1, 4, 0], 14).length === 6);

/* ---------- あたり判定・かこみ ---------- */
const pen = { type: 'pen', width: 4, pts: [0, 0, 100, 0] };
t('線の 上は あたる', L.hitTest(pen, 50, 1, 0));
t('線から はなれると あたらない', !L.hitTest(pen, 50, 10, 2));
t('ゆとりで あたる', L.hitTest(pen, 50, 5, 4));
const bb = L.bbox(pen);
t('線の かこみは 太さの 半分 ひろい', near(bb.x0, -2) && near(bb.y1, 2), J(bb));
const tx = { type: 'text', x: 100, y: 50, w: 80, h: 20, angle: 0, text: 'あ', size: 16 };
t('文字の 中は あたる', L.hitTest(tx, 150, 60, 0));
t('文字の 外は あたらない', !L.hitTest(tx, 190, 60, 0));
const tx90 = Object.assign({}, tx, { angle: 90 });
t('90度 まわした 文字：下へ のびる', L.hitTest(tx90, 90, 120, 0) && !L.hitTest(tx90, 150, 60, 0));
const bb90 = L.bbox(tx90);
t('90度 まわした 文字の かこみ', near(bb90.x0, 80) && near(bb90.x1, 100) && near(bb90.y0, 50) && near(bb90.y1, 130), J(bb90));
const moved = L.moveAnnot(pen, 5, 7);
t('線を うごかす', J(moved.pts) === '[5,7,105,7]' && J(pen.pts) === '[0,0,100,0]');
t('文字を うごかす', L.moveAnnot(tx, -10, 3).x === 90 && L.moveAnnot(tx, -10, 3).y === 53);
const mk = { type: 'marker', width: 14, pts: [0, 60, 200, 60] };
t('かさなる ときは 文字を さきに えらぶ', L.pickAnnot([tx, mk], 150, 60, 0) === 0);
t('マーカーだけ なら マーカー', L.pickAnnot([tx, mk], 10, 60, 0) === 1);
t('なにも ない ところ', L.pickAnnot([tx, mk], 10, 300, 0) === -1);

/* ---------- 文字 ---------- */
const ms = L.measureText('あい\nうえおか', 10, s => s.length * 10);
t('文字の 幅は 一番 ながい 行', ms.w === 40 && near(ms.h, 26) && ms.lines.length === 2, J(ms));
const pl = L.textImagePlacement({ x: 100, y: 100, angle: 0 }, 50, 20, vpA4);
t('文字の 画像：左下を PDF の 座標で', near(pl.x, 100) && near(pl.y, 722) && pl.rotate === 0, J(pl));
const pl90 = L.textImagePlacement({ x: 100, y: 100, angle: 90 }, 50, 20, vpA4);
t('90度 まわした 文字の 画像は −90度', near(pl90.x, 80) && near(pl90.y, 742) && near(pl90.rotate, -90), J(pl90));
const plR = L.textImagePlacement({ x: 30, y: 40, angle: 0 }, 50, 20, vp90);
t('Rotate 90 の ページでは 画像も 90度', near(plR.rotate, 90) && near(plR.x, 60) && near(plR.y, 30), J(plR));

/* ---------- もどす・やり直す ---------- */
const H = new L.History(3);
t('はじめは もどせない', !H.canUndo() && !H.canRedo() && H.undo('x') === null);
H.push('a'); H.push('b');
let cur = 'c';
cur = H.undo(cur);
t('もどす', cur === 'b' && H.canRedo());
cur = H.redo(cur);
t('やり直す', cur === 'c' && !H.canRedo());
H.undo(cur); H.push('z');
t('あたらしく かくと やり直しは きえる', !H.canRedo());
H.push('1'); H.push('2'); H.push('3');
t('おぼえる 数には 上限', H.undoStack.length === 3 && H.undoStack[0] === '1');

/* ---------- そのほか ---------- */
t('保存の 名前', L.savedName('会議資料.pdf') === '会議資料_編集済み.pdf' && L.savedName('a.PDF') === 'a_編集済み.pdf');
t('色の へんかん', J(L.hexToRgb01('#ff0000')) === '[1,0,0]');

/* ---------- 結果 ---------- */
let ng = 0;
for (const r of rows) { if (!r.ok) ng++; console.log((r.ok ? 'OK  ' : 'NG  ') + r.name + (r.ok || !r.detail ? '' : '  … ' + r.detail)); }
console.log('\n' + (rows.length - ng) + ' / ' + rows.length + ' OK');
process.exit(ng ? 1 : 0);
