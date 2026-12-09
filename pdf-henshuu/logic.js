/* PDFエディタ ── 画面に たよらない 計算（座標・線・あたり判定・もどす）
 * ブラウザでは window.PdfLogic、node では require('./logic.js') で つかう。
 *
 * 座標の きまり
 *   「もとの座標」… pdf.js の viewport（scale 1・PDF に はじめから ある 回転）の 座標。
 *                   左上が 0、右と 下が ＋、1 が 1pt。書きこみは すべて この 座標で おぼえる。
 *   「画面の座標」… もとの座標を、利用者が あとから まわした 角度（rot）だけ まわし、倍率を かけた もの。
 *   「PDFの座標」 … PDF の ユーザー空間（左下が 0、上が ＋）。保存の ときに vpT（viewport.transform）の 逆で もどす。
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PdfLogic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- 行列（[a,b,c,d,e,f]：x' = a x + c y + e、y' = b x + d y + f） ---------- */
  function apply(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  function invert(m) {
    const det = m[0] * m[3] - m[1] * m[2];
    return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det,
      (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
  }
  function multiply(m1, m2) { // m1 の あとに m2
    return [m2[0] * m1[0] + m2[2] * m1[1], m2[1] * m1[0] + m2[3] * m1[1],
      m2[0] * m1[2] + m2[2] * m1[3], m2[1] * m1[2] + m2[3] * m1[3],
      m2[0] * m1[4] + m2[2] * m1[5] + m2[4], m2[1] * m1[4] + m2[3] * m1[5] + m2[5]];
  }

  function normRot(r) { return ((Math.round(r / 90) * 90) % 360 + 360) % 360; }

  /* もとの座標（幅 W・高さ H）を 時計まわりに rot 度 まわして 画面に 出す 行列（倍率 1） */
  function displayMatrix(W, H, rot) {
    switch (normRot(rot)) {
      case 90: return [0, 1, -1, 0, H, 0];
      case 180: return [-1, 0, 0, -1, W, H];
      case 270: return [0, -1, 1, 0, 0, W];
      default: return [1, 0, 0, 1, 0, 0];
    }
  }
  function displaySize(W, H, rot) { const r = normRot(rot); return (r === 90 || r === 270) ? [H, W] : [W, H]; }

  /* もとの座標 → PDFの座標 */
  function toPdfPoint(vpT, x, y) { return apply(invert(vpT), x, y); }

  /* 時計まわり（下が ＋ の 座標で）に deg 度 まわす */
  function rotVec(deg, x, y) {
    const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    return [x * c - y * s, x * s + y * c];
  }

  /* ---------- 線 ---------- */
  /* 点の ならび（[x0,y0,x1,y1,…]）を なめらかな 線の 命令に する（canvas と PDF で おなじ ものを つかう） */
  function smoothPath(pts) {
    const n = pts.length / 2;
    if (n === 0) return [];
    if (n === 1) return [['M', pts[0], pts[1]], ['L', pts[0] + 0.01, pts[1]]];
    if (n === 2) return [['M', pts[0], pts[1]], ['L', pts[2], pts[3]]];
    const cmds = [['M', pts[0], pts[1]]];
    for (let i = 1; i < n - 1; i++) {
      const x = pts[i * 2], y = pts[i * 2 + 1], nx = pts[i * 2 + 2], ny = pts[i * 2 + 3];
      cmds.push(['Q', x, y, (x + nx) / 2, (y + ny) / 2]);
    }
    cmds.push(['L', pts[n * 2 - 2], pts[n * 2 - 1]]);
    return cmds;
  }

  /* 線の 命令を、PDFの座標に うつした SVG の path に する（pdf-lib の drawSvgPath は y を さかさに するので −y） */
  function pdfSvgPath(pts, vpT) {
    const inv = invert(vpT);
    const f = v => (Math.round(v * 100) / 100).toString();
    return smoothPath(pts).map(c => {
      const out = [c[0]];
      for (let i = 1; i < c.length; i += 2) {
        const p = apply(inv, c[i], c[i + 1]);
        out.push(f(p[0]), f(-p[1]));
      }
      return out.join(' ');
    }).join(' ');
  }

  function distToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const qx = x1 + t * dx - px, qy = y1 + t * dy - py;
    return Math.sqrt(qx * qx + qy * qy);
  }

  /* マーカー：まっすぐな 線だけ。ほぼ 水平（±6度）なら 水平に そろえる */
  function snapMarker(x1, y1, x2, y2) {
    const ang = Math.abs(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI);
    if (ang < 6 || ang > 174) return [x1, y1, x2, y1];
    return [x1, y1, x2, y2];
  }

  /* ---------- 書きこみの かこみ・あたり判定・うごかす ---------- */
  /* 文字・画像の 四すみ（もとの座標）。a.x・a.y が 左上、a.w・a.h が 幅・高さ、a.angle だけ まわす */
  const isRect = a => a.type === 'text' || a.type === 'image';
  function rectCorners(a) {
    const w = a.w || 0, h = a.h || 0;
    return [[0, 0], [w, 0], [w, h], [0, h]].map(p => {
      const r = rotVec(a.angle || 0, p[0], p[1]);
      return [a.x + r[0], a.y + r[1]];
    });
  }

  function bbox(a) {
    let xs, ys, pad = 0;
    if (isRect(a)) {
      const c = rectCorners(a);
      xs = c.map(p => p[0]); ys = c.map(p => p[1]);
    } else {
      xs = []; ys = [];
      for (let i = 0; i < a.pts.length; i += 2) { xs.push(a.pts[i]); ys.push(a.pts[i + 1]); }
      pad = a.width / 2;
    }
    return { x0: Math.min.apply(null, xs) - pad, y0: Math.min.apply(null, ys) - pad,
      x1: Math.max.apply(null, xs) + pad, y1: Math.max.apply(null, ys) + pad };
  }

  function hitTest(a, x, y, tol) {
    tol = tol || 0;
    if (isRect(a)) {
      // 文字・画像の むきに もどして 四角の 中か しらべる
      const r = rotVec(-(a.angle || 0), x - a.x, y - a.y);
      return r[0] >= -tol && r[0] <= (a.w || 0) + tol && r[1] >= -tol && r[1] <= (a.h || 0) + tol;
    }
    const p = a.pts, lim = a.width / 2 + tol;
    if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= lim;
    for (let i = 0; i + 3 < p.length; i += 2) {
      if (distToSeg(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= lim) return true;
    }
    return false;
  }

  function moveAnnot(a, dx, dy) {
    const b = Object.assign({}, a);
    if (isRect(a)) { b.x = a.x + dx; b.y = a.y + dy; }
    else b.pts = a.pts.map((v, i) => v + (i % 2 ? dy : dx));
    return b;
  }

  /* 上に かいた ものから じゅんに しらべ、あたった ものの 番号（なければ −1）。文字 → ペン → 画像 → マーカー の じゅん */
  function pickAnnot(annots, x, y, tol) {
    const order = ['text', 'pen', 'image', 'marker'];
    for (const type of order) {
      for (let i = annots.length - 1; i >= 0; i--) {
        if (annots[i].type === type && hitTest(annots[i], x, y, tol)) return i;
      }
    }
    return -1;
  }

  /* ---------- 文字 ---------- */
  const TEXT_LINE = 1.3; // 行の 高さ（文字の 大きさの 何ばい）
  function measureText(text, size, measure) {
    const lines = String(text).split('\n');
    let w = 0;
    for (const l of lines) w = Math.max(w, measure(l));
    return { w: w, h: lines.length * size * TEXT_LINE, lines: lines };
  }

  /* 文字（を 画像に した もの）や 画像を 置く ときの 位置（pdf-lib の drawImage に わたす もの）
   * imgW・imgH は もとの座標での 画像の 大きさ。画像の 左下を 起点に、角度は 反時計まわり（度） */
  function rectPlacement(a, imgW, imgH, vpT) {
    const bl = rotVec(a.angle || 0, 0, imgH), br = rotVec(a.angle || 0, imgW, imgH);
    const p0 = toPdfPoint(vpT, a.x + bl[0], a.y + bl[1]);
    const p1 = toPdfPoint(vpT, a.x + br[0], a.y + br[1]);
    let deg = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180 / Math.PI;
    deg = Math.round(deg * 1000) / 1000;
    if (Object.is(deg, -0)) deg = 0;
    return { x: p0[0], y: p0[1], width: imgW, height: imgH, rotate: deg };
  }

  /* はりつけた 文字を、幅 maxW を こえない ように 行を わける（英語は できるだけ 空白で わける） */
  function wrapText(text, maxW, measure) {
    const out = [];
    for (const para of String(text).replace(/\r\n?/g, '\n').split('\n')) {
      let line = '';
      for (const ch of Array.from(para)) {
        if (line && measure(line + ch) > maxW) {
          const sp = line.lastIndexOf(' ');
          if (/\S/.test(ch) && sp > 0 && sp < line.length - 1 && /^[\x21-\x7e]+$/.test(line.slice(sp + 1))) {
            out.push(line.slice(0, sp));
            line = line.slice(sp + 1) + ch;
          } else {
            out.push(line);
            line = ch === ' ' ? '' : ch;
          }
        } else line += ch;
      }
      out.push(line);
    }
    return out.join('\n');
  }

  /* ---------- ページの ならびかえ ---------- */
  /* from 番目を、もとの ならびで to 番目の すきま（0〜length）へ うつした あたらしい 配列 */
  function moveItem(arr, from, to) {
    const out = arr.slice();
    const [x] = out.splice(from, 1);
    out.splice(to > from ? to - 1 : to, 0, x);
    return out;
  }
  /* ならんだ ものの まんなかの 位置（centers）と ゆびの 位置から、入る すきまの 番号 */
  function insertIndex(centers, pos) {
    let i = 0;
    while (i < centers.length && centers[i] < pos) i++;
    return i;
  }

  /* ---------- もどす・やり直す ---------- */
  function History(limit) { this.limit = limit || 100; this.undoStack = []; this.redoStack = []; }
  History.prototype.push = function (snapshot) {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
  };
  History.prototype.undo = function (current) {
    if (!this.undoStack.length) return null;
    this.redoStack.push(current);
    return this.undoStack.pop();
  };
  History.prototype.redo = function (current) {
    if (!this.redoStack.length) return null;
    this.undoStack.push(current);
    return this.redoStack.pop();
  };
  History.prototype.clear = function () { this.undoStack.length = 0; this.redoStack.length = 0; };
  History.prototype.canUndo = function () { return this.undoStack.length > 0; };
  History.prototype.canRedo = function () { return this.redoStack.length > 0; };

  /* ---------- 保存の ファイル名 ---------- */
  function savedName(name) {
    const base = String(name || 'document').replace(/\.pdf$/i, '');
    return base + '_編集済み.pdf';
  }

  /* 色 "#rrggbb" → [0..1, 0..1, 0..1] */
  function hexToRgb01(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }

  return {
    apply, invert, multiply, normRot, displayMatrix, displaySize, toPdfPoint, rotVec,
    smoothPath, pdfSvgPath, distToSeg, snapMarker,
    rectCorners, textCorners: rectCorners, bbox, hitTest, moveAnnot, pickAnnot,
    TEXT_LINE, measureText, wrapText, rectPlacement, textImagePlacement: rectPlacement,
    moveItem, insertIndex,
    History, savedName, hexToRgb01
  };
});
