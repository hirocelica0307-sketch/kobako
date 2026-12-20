/* プリント＆カード工房 ── 画面の ページを Word・Excel・PowerPoint に する
   ------------------------------------------------------------------
   ブラウザで じっさいに ならべた ページ（HTML の .page または SVG）を しらべて、
     ・文字      → テキストボックス（あとで 文字を かえたり うごかしたり できる）
     ・わく・線・ぬり → 図形（四角・まる・線）
     ・え（がぞう）・SVG の 絵 → PNG の がぞう
   に わけた モデルを つくり、office.js で ファイルに する。
   ------------------------------------------------------------------ */
(function (root) {
    'use strict';
    const O = root.PurintoOffice;
    const MM_PER_PT = 25.4 / 72;
    const PX_PER_MM = 8;              // がぞうの こまかさ（8px/mm ≒ 200dpi）

    /* 画面の Web フォント → Windows の Office に ある 書体 */
    function mapFont(fam) {
        fam = fam || '';
        if (/Mochiy/i.test(fam)) return 'HGP創英角ﾎﾟｯﾌﾟ体';
        if (/Dela Gothic/i.test(fam)) return 'HGP創英角ｺﾞｼｯｸUB';
        if (/Old Mincho|Mincho|明朝|serif-formal/i.test(fam)) return 'HG正楷書体-PRO';
        if (/Klee|教科書/i.test(fam)) return 'UD デジタル 教科書体 N-R';
        return 'HG丸ｺﾞｼｯｸM-PRO';
    }

    /* ---------- いろ ---------- */
    function parseColor(c) {
        if (!c || c === 'none' || c === 'transparent') return null;
        let m = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
        if (m) {
            let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
            return { r: +m[1], g: +m[2], b: +m[3], a };
        }
        m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
        if (m) {
            let h = m[1];
            if (h.length === 3) h = h.replace(/./g, x => x + x);
            return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
        }
        return null;
    }
    /** しろの 上に かさねた いろ（とうめい を なくす） */
    function toHex(c, minA = 0.02) {
        if (!c || c.a < minA) return null;
        const f = v => Math.round(255 - (255 - v) * c.a).toString(16).padStart(2, '0');
        return '#' + f(c.r) + f(c.g) + f(c.b);
    }
    const hexOf = s => toHex(parseColor(s));
    const isWhite = h => !h || /^#f[a-f0-9]f[a-f0-9]f[a-f0-9]$/i.test(h) && parseInt(h.slice(1, 3), 16) > 248 && parseInt(h.slice(3, 5), 16) > 248 && parseInt(h.slice(5, 7), 16) > 248;

    /* ---------- がぞう ---------- */
    const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer());
    const canvasPng = cv => new Promise((ok, ng) => {
        try { cv.toBlob(b => b ? bytesOf(b).then(ok, ng) : ng(new Error('toBlob')), 'image/png'); } catch (e) { ng(e); }
    });
    function loadImg(src) {
        return new Promise((ok, ng) => {
            const im = new Image();
            im.onload = () => ok(im);
            im.onerror = () => ng(new Error('image: ' + String(src).slice(0, 80)));
            im.src = src;
        });
    }
    const imgCache = new Map();
    async function imgToPng(el) {
        const src = el.currentSrc || el.src;
        if (imgCache.has(src)) return imgCache.get(src);
        const p = (async () => {
            const im = el.complete && el.naturalWidth ? el : await loadImg(src);
            const s = Math.min(1, 512 / Math.max(im.naturalWidth, im.naturalHeight));
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(im.naturalWidth * s)); cv.height = Math.max(1, Math.round(im.naturalHeight * s));
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            return canvasPng(cv);
        })();
        imgCache.set(src, p);
        return p;
    }
    const dataCache = new Map();
    function toDataUrl(href) {
        if (/^data:/.test(href)) return Promise.resolve(href);
        const abs = new URL(href, document.baseURI).href;
        if (!dataCache.has(abs)) {
            dataCache.set(abs, fetch(abs).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => new Promise((ok, ng) => {
                const fr = new FileReader();
                fr.onload = () => ok(fr.result); fr.onerror = ng;
                fr.readAsDataURL(b);
            })));
        }
        return dataCache.get(abs);
    }

    /* ---------- 文字 ---------- */
    const SKIP_SVG = 'defs,clipPath,mask,pattern,symbol,marker';

    function makeText(r, runs, o) {
        return { t: 'text', x: r.x, y: r.y, w: r.w, h: r.h, vert: !!o.vert, valign: 'c', wrap: false, paras: o.paras || [{ align: o.align || 'l', runs }] };
    }
    /** 文字の はこを すこし 広げる（Office の 書体の ほうが 字はばが ひろい ことが ある） */
    function padBox(r, align, sizeMm, vert) {
        if (vert) {
            const pad = sizeMm * 0.6;
            return { x: r.x - sizeMm * 0.1, y: align === 'c' ? r.y - pad / 2 : align === 'r' ? r.y - pad : r.y, w: r.w + sizeMm * 0.2, h: r.h + pad };
        }
        const pad = Math.max(1.5, r.w * 0.15 + sizeMm * 1.0);
        const x = align === 'c' ? r.x - pad / 2 : align === 'r' ? r.x - pad : r.x;
        return { x, y: r.y - sizeMm * 0.05, w: r.w + pad, h: r.h + sizeMm * 0.1 };
    }

    /* =================================================================
       SVG（めあてカード・賞状・プリントの なかの 図）
       ================================================================= */
    const STYLE_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'display', 'visibility', 'font-family', 'font-size', 'font-weight', 'color', 'stop-color', 'stop-opacity'];

    /** SVG の なかの 文字を テキストボックスに。もどりは [items, 文字に した <text>] */
    function svgTexts(svg, org, k) {
        const out = [], taken = new Set();
        const frags = [];
        for (const t of svg.querySelectorAll('text')) {
            if (t.closest(SKIP_SVG) || t.querySelector('textPath')) continue;
            const cs = getComputedStyle(t);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const m = t.getScreenCTM();
            if (!m || Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3) continue;   // ななめの 字は 絵の まま
            const s = (t.textContent || '').replace(/ /g, ' ');
            if (!s.trim()) { taken.add(t); continue; }
            const br = t.getBoundingClientRect();
            if (!br.width && !br.height) continue;
            const scale = Math.hypot(m.a, m.b);
            const fsMm = parseFloat(cs.fontSize) * scale * k;
            let fill = hexOf(cs.fill);
            const stroke = hexOf(cs.stroke);
            if ((!fill || isWhite(fill)) && stroke && parseFloat(cs.strokeWidth) > 0) fill = stroke;
            if (t.getAttribute('data-oxc')) fill = t.getAttribute('data-oxc');
            const anchor = cs.textAnchor === 'middle' ? 'c' : cs.textAnchor === 'end' ? 'r' : 'l';
            const vert = /^(vertical|tb)/.test(cs.writingMode);
            const ls = parseFloat(cs.letterSpacing) || 0;
            frags.push({
                el: t, grp: t.closest('[data-oxg]'),
                r: { x: (br.left - org.left) * k, y: (br.top - org.top) * k, w: br.width * k, h: br.height * k },
                text: s, sizeMm: fsMm, anchor, vert,
                run: { text: s, size: fsMm / MM_PER_PT, bold: (parseInt(cs.fontWeight, 10) || 400) >= 600, color: fill || '#000000', font: mapFont(cs.fontFamily), spc: ls ? ls * scale * k / MM_PER_PT : 0 },
            });
            taken.add(t);
        }
        /* まとまり（data-oxg）は 1つの はこに。ほかは おなじ 行で となりあう 字を つなぐ */
        const groups = new Map();
        const singles = [];
        for (const f of frags) {
            if (f.grp) { if (!groups.has(f.grp)) groups.set(f.grp, []); groups.get(f.grp).push(f); } else singles.push(f);
        }
        for (const list of groups.values()) {
            const lines = [];
            for (const f of list) {
                const L = lines.find(l => Math.abs((l.r.y + l.r.h) - (f.r.y + f.r.h)) < f.sizeMm * 0.35);
                if (L) { L.fs.push(f); L.r = union(L.r, f.r); } else lines.push({ fs: [f], r: { ...f.r } });
            }
            lines.sort((a, b) => a.r.y - b.r.y);
            lines.forEach(l => l.fs.sort((a, b) => a.r.x - b.r.x));
            const all = lines.reduce((a, l) => union(a, l.r), lines[0].r);
            const align = list[0].grp.dataset.oxg === 'c' ? 'c' : list[0].anchor;
            const big = Math.max(...list.map(f => f.sizeMm));
            const box = padBox(all, align, big, false);
            const it = makeText(box, null, { paras: lines.map(l => ({ align, runs: l.fs.map(f => f.run) })) });
            it.valign = 'c';
            out.push(it);
        }
        let cur = null;
        const flush = () => {
            if (!cur) return;
            const align = cur.fs.length === 1 ? cur.fs[0].anchor : cur.fs[0].anchor === 'c' ? 'c' : cur.fs[0].anchor;
            const big = Math.max(...cur.fs.map(f => f.sizeMm));
            out.push(makeText(padBox(cur.r, align, big, cur.fs[0].vert), cur.fs.map(f => f.run), { align, vert: cur.fs[0].vert }));
            cur = null;
        };
        for (const f of singles) {
            if (cur && !f.vert && !cur.fs[0].vert && Math.abs(f.sizeMm - cur.fs[0].sizeMm) < 0.2
                && Math.abs((cur.r.y + cur.r.h) - (f.r.y + f.r.h)) < f.sizeMm * 0.3
                && f.r.x - (cur.r.x + cur.r.w) < f.sizeMm * 0.45 && f.r.x - (cur.r.x + cur.r.w) > -f.sizeMm * 0.3) {
                cur.fs.push(f); cur.r = union(cur.r, f.r);
            } else { flush(); cur = { fs: [f], r: { ...f.r } }; }
        }
        flush();
        return { items: out, taken };
    }
    function union(a, b) {
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
    }

    /** SVG を（文字を のぞいて）PNG に */
    async function svgPng(svg, taken, wMm, hMm) {
        const clone = svg.cloneNode(true);
        const src = [svg, ...svg.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
        const drop = [];
        for (let i = 0; i < src.length; i++) {
            const a = src[i], b = dst[i];
            if (taken.has(a)) { drop.push(b); continue; }
            if (a === svg || a.closest('text')) continue;
            const cs = getComputedStyle(a);
            let st = '';
            for (const p of STYLE_PROPS) {
                const v = cs.getPropertyValue(p);
                if (v && !(p === 'display' && v !== 'none') && !(p === 'visibility' && v === 'visible')) st += `${p}:${v};`;
            }
            b.setAttribute('style', st + (b.getAttribute('style') || ''));
        }
        drop.forEach(e => e.remove());
        const W = Math.max(1, Math.round(wMm * PX_PER_MM)), H = Math.max(1, Math.round(hMm * PX_PER_MM));
        clone.setAttribute('width', W); clone.setAttribute('height', H);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        if (!clone.getAttribute('viewBox')) {
            const r = svg.getBoundingClientRect();
            clone.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
        }
        const imgs = [...clone.querySelectorAll('image')];
        await Promise.all(imgs.map(async im => {
            const href = im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
            if (!href) return;
            try { im.setAttribute('href', await toDataUrl(href)); } catch (e) { im.remove(); }
        }));
        const xml = new XMLSerializer().serializeToString(clone);
        const draw = async (text) => {
            const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml;charset=utf-8' }));
            try {
                const im = await loadImg(url);
                const cv = document.createElement('canvas');
                cv.width = W; cv.height = H;
                const cx = cv.getContext('2d');
                cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
                cx.drawImage(im, 0, 0, W, H);
                return { cv, cx };
            } finally { URL.revokeObjectURL(url); }
        };
        try {
            const { cv } = await draw(xml);
            return await canvasPng(cv);
        } catch (e) {
            /* Safari など：がぞう いりの SVG を canvas に かけない とき → 絵を べつに かさねる */
            const bare = clone.cloneNode(true);
            bare.querySelectorAll('image').forEach(x => x.remove());
            const { cv, cx } = await draw(new XMLSerializer().serializeToString(bare));
            const so = svg.getBoundingClientRect(), sx = W / so.width, sy = H / so.height;
            const origImgs = [...svg.querySelectorAll('image')];
            for (const oi of origImgs) {
                const r = oi.getBoundingClientRect();
                try {
                    const im = await loadImg(new URL(oi.getAttribute('href'), document.baseURI).href);
                    const gray = oi.closest('[data-gray]');
                    cx.save();
                    if (gray && 'filter' in cx) cx.filter = 'grayscale(1)';
                    cx.drawImage(im, (r.left - so.left) * sx, (r.top - so.top) * sy, r.width * sx, r.height * sy);
                    cx.restore();
                } catch (e2) { /* その 絵は なし */ }
            }
            return canvasPng(cv);
        }
    }

    async function svgItems(svg, org, k) {
        const r = svg.getBoundingClientRect();
        const box = { x: (r.left - org.left) * k, y: (r.top - org.top) * k, w: r.width * k, h: r.height * k };
        if (box.w < 0.5 || box.h < 0.5) return [];
        const { items, taken } = svgTexts(svg, org, k);
        const png = await svgPng(svg, taken, box.w, box.h);
        return [{ t: 'pic', ...box, png }, ...items];
    }

    /* =================================================================
       HTML の ページ（プリント）
       ================================================================= */
    /** ::before / ::after を ほんものの 要素に して しらべられる ように する */
    function materialize(rootEl) {
        const todo = [];
        for (const e of [rootEl, ...rootEl.querySelectorAll('*')]) {
            if (e.closest('svg')) continue;
            for (const ps of ['::before', '::after']) {
                const cs = getComputedStyle(e, ps);
                const c = cs.content;
                if (!c || c === 'none' || c === 'normal') continue;
                const span = document.createElement('span');
                for (let i = 0; i < cs.length; i++) span.style.setProperty(cs[i], cs.getPropertyValue(cs[i]));
                span.style.content = 'normal';
                const m = c.match(/^"([\s\S]*)"$/);
                span.textContent = m ? m[1].replace(/\\([0-9a-f]{1,6}) ?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1') : '';
                todo.push([e, ps, span]);
            }
        }
        for (const [e, ps, span] of todo) {
            if (ps === '::before') e.insertBefore(span, e.firstChild); else e.appendChild(span);
            e.classList.add('ox-nopseudo');
        }
    }

    function splitTop(s) {
        const out = [];
        let d = 0, cur = '';
        for (const ch of s) {
            if (ch === '(') d++;
            if (ch === ')') d--;
            if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }
    const lenOf = (v, full) => /%$/.test(v) ? parseFloat(v) / 100 * full : parseFloat(v);

    /** CSS の グラデーション（線の かわりに つかって いる もの）を 図形に */
    function gradientItems(cs, R, k) {
        const out = [];
        const imgs = splitTop(cs.backgroundImage), sizes = splitTop(cs.backgroundSize), poss = splitTop(cs.backgroundPosition);
        imgs.forEach((g, i) => {
            if (!/gradient\(/.test(g)) return;
            const cols = (g.match(/rgba?\([^)]*\)|#[0-9a-f]{3,6}\b/gi) || []).map(parseColor).filter(Boolean);
            if (!cols.length) return;
            const same = cols.every(c => c.r === cols[0].r && c.g === cols[0].g && c.b === cols[0].b && c.a === cols[0].a);
            if (/repeating/.test(g) || !same) {
                const avg = { r: (cols[0].r + cols[cols.length - 1].r) / 2, g: (cols[0].g + cols[cols.length - 1].g) / 2, b: (cols[0].b + cols[cols.length - 1].b) / 2, a: (cols[0].a + cols[cols.length - 1].a) / 2 };
                const h = toHex(avg);
                if (h) out.push({ t: 'rect', x: R.x * k, y: R.y * k, w: R.w * k, h: R.h * k, fill: h, stroke: null, sw: 0, r: 0 });
                return;
            }
            const sz = (sizes[i] || sizes[0] || 'auto').split(/\s+/);
            const bw = sz[0] === 'auto' || sz[0] === 'cover' ? R.w : lenOf(sz[0], R.w);
            const bh = !sz[1] || sz[1] === 'auto' ? (sz[0] === 'auto' || sz[0] === 'cover' ? R.h : bw) : lenOf(sz[1], R.h);
            const ps = (poss[i] || poss[0] || '0% 0%').split(/\s+/);
            const px = /%$/.test(ps[0]) ? (R.w - bw) * parseFloat(ps[0]) / 100 : parseFloat(ps[0]) || 0;
            const py = /%$/.test(ps[1] || '0%') ? (R.h - bh) * parseFloat(ps[1] || 0) / 100 : parseFloat(ps[1]) || 0;
            out.push({ t: 'rect', x: (R.x + px) * k, y: (R.y + py) * k, w: bw * k, h: bh * k, fill: toHex(cols[0]), stroke: null, sw: 0, r: 0 });
        });
        return out;
    }

    function boxItems(e, cs, org, k, isRoot) {
        const out = [];
        const b = e.getBoundingClientRect();
        if (b.width < 0.5 || b.height < 0.5) return out;
        const R = { x: b.left - org.left, y: b.top - org.top, w: b.width, h: b.height };
        const side = s => {
            const w = parseFloat(cs[`border${s}Width`]) || 0, st = cs[`border${s}Style`];
            return { w: st === 'none' || st === 'hidden' ? 0 : w, st, c: hexOf(cs[`border${s}Color`]) };
        };
        const T = side('Top'), Rr = side('Right'), B = side('Bottom'), L = side('Left');
        let fill = hexOf(cs.backgroundColor);
        if (isRoot && fill && isWhite(fill)) fill = null;
        let rad = cs.borderTopLeftRadius;
        rad = /%/.test(rad) ? parseFloat(rad) / 100 * Math.min(R.w, R.h) : parseFloat(rad) || 0;
        const ell = rad >= Math.min(R.w, R.h) / 2 - 0.5 && Math.abs(R.w - R.h) < 1;
        const same = [Rr, B, L].every(s => s.w === T.w && s.c === T.c && s.st === T.st);
        const dash = st => st === 'dashed' || st === 'dotted';
        if (same && T.w > 0 && T.c) {
            const i = T.w / 2;
            out.push({ t: 'rect', x: (R.x + i) * k, y: (R.y + i) * k, w: (R.w - T.w) * k, h: (R.h - T.w) * k, fill, stroke: T.c, sw: T.w * k, r: ell ? 0 : Math.max(0, rad - i) * k, ell, dash: dash(T.st) });
        } else {
            if (fill) out.push({ t: 'rect', x: R.x * k, y: R.y * k, w: R.w * k, h: R.h * k, fill, stroke: null, sw: 0, r: ell ? 0 : rad * k, ell });
            const ln = (x1, y1, x2, y2, s) => { if (s.w > 0 && s.c) out.push({ t: 'line', x1: x1 * k, y1: y1 * k, x2: x2 * k, y2: y2 * k, stroke: s.c, sw: s.w * k, dash: dash(s.st) }); };
            ln(R.x, R.y + T.w / 2, R.x + R.w, R.y + T.w / 2, T);
            ln(R.x, R.y + R.h - B.w / 2, R.x + R.w, R.y + R.h - B.w / 2, B);
            ln(R.x + L.w / 2, R.y, R.x + L.w / 2, R.y + R.h, L);
            ln(R.x + R.w - Rr.w / 2, R.y, R.x + R.w - Rr.w / 2, R.y + R.h, Rr);
        }
        if (cs.backgroundImage && cs.backgroundImage !== 'none') out.splice(fill ? 1 : 0, 0, ...gradientItems(cs, R, k));
        return out;
    }

    const INLINE = new Set(['inline', 'ruby', 'ruby-base', 'ruby-base-container', 'contents']);
    function blockOf(el) {
        let e = el;
        while (e && e.parentElement && INLINE.has(getComputedStyle(e).display)) e = e.parentElement;
        return e;
    }

    /** 文字の かけら（1行ぶん）を あつめる */
    function textFrags(rootEl, org, k) {
        const frags = [];
        const tw = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
            acceptNode(nd) {
                if (!nd.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                const p = nd.parentElement;
                if (!p || p.closest('svg,script,style')) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            },
        });
        const rg = document.createRange();
        for (let nd = tw.nextNode(); nd; nd = tw.nextNode()) {
            const p = nd.parentElement, cs = getComputedStyle(p);
            if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
            const vert = /vertical/.test(cs.writingMode);
            let color = hexOf(cs.color);
            const tsw = parseFloat(cs.webkitTextStrokeWidth) || 0;
            if ((!color || isWhite(color)) && tsw > 0) color = hexOf(cs.webkitTextStrokeColor) || color;
            if (!color) continue;
            const sizePx = parseFloat(cs.fontSize);
            const style = { size: sizePx * k / MM_PER_PT, bold: (parseInt(cs.fontWeight, 10) || 400) >= 600, color, font: mapFont(cs.fontFamily), spc: (parseFloat(cs.letterSpacing) || 0) * k / MM_PER_PT };
            const block = blockOf(p);
            const s = nd.nodeValue;
            let cur = null;
            for (let i = 0; i < s.length;) {
                const cp = s.codePointAt(i), len = cp > 0xffff ? 2 : 1;
                let ch = s.slice(i, i + len);
                rg.setStart(nd, i); rg.setEnd(nd, i + len);
                i += len;
                const rs = rg.getClientRects();
                const r = rs.length ? rs[rs.length - 1] : null;
                if (!r || (r.width < 0.01 && r.height < 0.01)) continue;
                if (/\s/.test(ch)) { if (r.width < 0.5 && !vert) continue; ch = ' '; }
                const R = { x: r.left - org.left, y: r.top - org.top, w: r.width, h: r.height };
                const same = cur && (vert ? Math.abs(R.x - cur.lx) < R.w * 0.5 : Math.abs(R.y - cur.ly) < R.h * 0.5);
                if (same) { cur.text += ch; cur.r = union(cur.r, R); cur.lx = R.x; cur.ly = R.y; } else {
                    if (cur) frags.push(cur);
                    cur = { text: ch, r: R, lx: R.x, ly: R.y, vert, block, style, sizePx };
                }
            }
            if (cur) frags.push(cur);
        }
        return frags.filter(f => f.text.trim());
    }

    function alignIn(f, block, org) {
        const b = block.getBoundingClientRect(), cs = getComputedStyle(block);
        const pl = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), pr = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
        const bx = b.left - org.left + pl, bw = b.width - pl - pr;
        if (bw <= 0) return 'l';
        const cx = f.r.x + f.r.w / 2;
        const tol = Math.max(1.2, f.sizePx * 0.25);
        if (f.r.w < bw - 2 && Math.abs(cx - (bx + bw / 2)) < tol) return 'c';
        if (Math.abs(f.r.x + f.r.w - (bx + bw)) < tol && f.r.x - bx > tol * 2) return 'r';
        return 'l';
    }

    function htmlTexts(rootEl, org, k) {
        const frags = textFrags(rootEl, org, k);
        const boxes = [];
        let cur = null;
        const flush = () => {
            if (!cur) return;
            const f0 = cur.fs[0];
            const all = { ...cur.fs[0], r: cur.r, text: cur.fs.map(f => f.text).join('') };
            const align = f0.vert ? 'l' : alignIn(all, f0.block, org);
            const runs = [];
            cur.fs.forEach((f, i) => {
                let text = f.text;
                if (i === 0) text = text.replace(/^\s+/, '');
                if (i === cur.fs.length - 1) text = text.replace(/\s+$/, '');
                const last = runs[runs.length - 1];
                if (last && last.size === f.style.size && last.bold === f.style.bold && last.color === f.style.color && last.font === f.style.font) last.text += text;
                else runs.push({ ...f.style, text });
            });
            const rMm = { x: cur.r.x * k, y: cur.r.y * k, w: cur.r.w * k, h: cur.r.h * k };
            const big = Math.max(...cur.fs.map(f => f.sizePx)) * k;
            boxes.push(makeText(padBox(rMm, align, big, f0.vert), runs, { align, vert: f0.vert }));
            cur = null;
        };
        for (const f of frags) {
            if (cur) {
                const l = cur.fs[cur.fs.length - 1];
                const sameLine = f.vert === l.vert && (f.vert ? Math.abs(f.r.x - l.r.x) < f.r.w * 0.5 : Math.abs((f.r.y + f.r.h / 2) - (l.r.y + l.r.h / 2)) < Math.max(f.r.h, l.r.h) * 0.4);
                const gap = f.vert ? f.r.y - (l.r.y + l.r.h) : f.r.x - (l.r.x + l.r.w);
                if (f.block === l.block && sameLine && gap < f.sizePx * 0.6 && gap > -f.sizePx * 0.5) {
                    if (gap > f.sizePx * 0.2) f.text = ' ' + f.text;
                    cur.fs.push(f); cur.r = union(cur.r, f.r);
                    continue;
                }
            }
            flush();
            cur = { fs: [f], r: { ...f.r } };
        }
        flush();
        return boxes;
    }

    async function htmlPage(pg, wMm, hMm) {
        materialize(pg);
        const org = pg.getBoundingClientRect();
        const k = wMm / org.width;
        const items = [];
        const walk = async (e, isRoot) => {
            const cs = getComputedStyle(e);
            if (cs.display === 'none' || parseFloat(cs.opacity) === 0) return;
            const tag = e.tagName.toLowerCase();
            if (tag === 'svg') { if (cs.visibility !== 'hidden') items.push(...await svgItems(e, org, k)); return; }
            if (tag === 'img') {
                const r = e.getBoundingClientRect();
                if (cs.visibility !== 'hidden' && r.width > 0.5) {
                    try { items.push({ t: 'pic', x: (r.left - org.left) * k, y: (r.top - org.top) * k, w: r.width * k, h: r.height * k, png: await imgToPng(e) }); } catch (er) { /* よめない 絵は とばす */ }
                }
                return;
            }
            if (cs.visibility !== 'hidden') items.push(...boxItems(e, cs, org, k, isRoot));
            for (const c of e.children) await walk(c, false);
        };
        await walk(pg, true);
        items.push(...htmlTexts(pg, org, k));
        return { w: wMm, h: hMm, items: clip(items, wMm, hMm) };
    }

    /** ページの そとに はみだす ものを けす・ちぢめる */
    function clip(items, W, H) {
        return items.filter(it => {
            if (it.t === 'line') return Math.max(it.x1, it.x2) > -1 && Math.min(it.x1, it.x2) < W + 1 && Math.max(it.y1, it.y2) > -1 && Math.min(it.y1, it.y2) < H + 1;
            return it.x + it.w > -1 && it.x < W + 1 && it.y + it.h > -1 && it.y < H + 1 && it.w > 0.05 && it.h > 0.05 || it.t === 'line';
        });
    }

    async function svgPage(svg) {
        const vb = svg.viewBox && svg.viewBox.baseVal;
        const wMm = vb && vb.width ? vb.width : 210, hMm = vb && vb.height ? vb.height : 297;
        const org = svg.getBoundingClientRect();
        const k = wMm / org.width;
        return { w: wMm, h: hMm, items: await svgItems(svg, org, k) };
    }

    /**
     * pageEls：ステージに ならべた ページ（.page または svg）
     * → { title, pages }
     */
    async function toDoc(pageEls, title) {
        const pages = [];
        for (const pg of pageEls) {
            if (pg.tagName.toLowerCase() === 'svg') pages.push(await svgPage(pg));
            else {
                const land = pg.classList.contains('land');
                pages.push(await htmlPage(pg, land ? 297 : 210, land ? 210 : 297));
            }
        }
        return { title, pages };
    }

    function download(bytes, name, mime) {
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        const a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    /** kind：'docx' | 'xlsx' | 'pptx' */
    async function exportPages(pageEls, kind, title) {
        const doc = await toDoc(pageEls, title);
        const bytes = O[kind](doc);
        const safe = String(title || 'プリント').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'プリント';
        download(bytes, `${safe}.${kind}`, O.MIME[kind]);
        return doc;
    }

    root.PurintoExport = { toDoc, exportPages, mapFont, parseColor, toHex };
})(window);
