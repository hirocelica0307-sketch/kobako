/* プリント＆カード工房 ── Word・Excel・PowerPoint の ファイルを つくる
   ------------------------------------------------------------------
   がいぶの ライブラリは つかわない（zip も じぶんで つくる）。
   1まい（ページ）を「もの」の ならびで あらわした モデルを うけとり、
   .docx / .xlsx / .pptx を Uint8Array で かえす。
     doc = { title, pages: [ { w, h（mm）, items: [...] } ] }
     item:
       { t:'rect', x,y,w,h, fill:'#rrggbb'|null, stroke:'#rrggbb'|null, sw(mm), r(mm), ell:bool, dash:bool }
       { t:'line', x1,y1,x2,y2, stroke, sw, dash }
       { t:'pic',  x,y,w,h, png: Uint8Array }
       { t:'text', x,y,w,h, vert:bool, valign:'t'|'c', wrap:bool,
                   paras:[ { align:'l'|'c'|'r', runs:[ { text, size(pt), bold, color, font, spc(pt) } ] } ] }
   どれも 位置は ページの 左上からの mm。文字は「テキストボックス」に なるので、
   ダウンロードした あとで 文字を かえたり、ばしょを うごかしたり できる。
   ------------------------------------------------------------------ */
(function (root) {
    'use strict';

    /* ---------- zip（むあっしゅく） ---------- */
    const CRC = (() => {
        const t = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            t[i] = c >>> 0;
        }
        return t;
    })();
    function crc32(u8) {
        let c = 0xffffffff;
        for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
    }
    const enc = s => new TextEncoder().encode(s);

    /** files: [[なまえ, 文字列 | Uint8Array], …] → Uint8Array（.zip） */
    function zip(files) {
        const d = new Date();
        const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
        const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
        const parts = [], central = [];
        let off = 0;
        for (const [name, body] of files) {
            const data = typeof body === 'string' ? enc(body) : body;
            const nm = enc(name), crc = crc32(data);
            const h = new DataView(new ArrayBuffer(30));
            h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
            h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
            h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
            parts.push(new Uint8Array(h.buffer), nm, data);
            const c = new DataView(new ArrayBuffer(46));
            c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
            c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
            c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true);
            c.setUint32(42, off, true);
            central.push(new Uint8Array(c.buffer), nm);
            off += 30 + nm.length + data.length;
        }
        const cdSize = central.reduce((a, b) => a + b.length, 0);
        const e = new DataView(new ArrayBuffer(22));
        e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
        e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
        const all = [...parts, ...central, new Uint8Array(e.buffer)];
        const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
        let p = 0;
        for (const a of all) { out.set(a, p); p += a.length; }
        return out;
    }

    /* ---------- きょうつう ---------- */
    const X = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const emu = mm => Math.round(mm * 36000);
    const hex = c => (c || '#000000').replace('#', '').toUpperCase();
    const XMLH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
    const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const NS_PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';

    /** 線は はばの ない はこに なるので、はこの むきと はんてん（flip）を もとめる */
    function lineBox(it) {
        const x = Math.min(it.x1, it.x2), y = Math.min(it.y1, it.y2);
        return { x, y, w: Math.abs(it.x2 - it.x1), h: Math.abs(it.y2 - it.y1), flipH: it.x2 < it.x1, flipV: it.y2 < it.y1 };
    }
    const boxOf = it => it.t === 'line' ? lineBox(it) : { x: it.x, y: it.y, w: Math.max(0, it.w), h: Math.max(0, it.h) };

    function xfrm(b, off = true) {
        const fl = (b.flipH ? ' flipH="1"' : '') + (b.flipV ? ' flipV="1"' : '');
        return `<a:xfrm${fl}><a:off x="${off ? emu(b.x) : 0}" y="${off ? emu(b.y) : 0}"/><a:ext cx="${emu(b.w)}" cy="${emu(b.h)}"/></a:xfrm>`;
    }
    const solid = c => `<a:solidFill><a:srgbClr val="${hex(c)}"/></a:solidFill>`;
    function geom(it) {
        if (it.t === 'line') return '<a:prstGeom prst="line"><a:avLst/></a:prstGeom>';
        if (it.ell) return '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>';
        if (it.r > 0) {
            const adj = Math.min(50000, Math.round(it.r / Math.max(0.01, Math.min(it.w, it.h)) * 100000));
            return `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`;
        }
        return '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    }
    function lnXml(stroke, sw, dash) {
        if (!stroke || !(sw > 0)) return '<a:ln><a:noFill/></a:ln>';
        return `<a:ln w="${Math.max(1, emu(sw))}">${solid(stroke)}${dash ? '<a:prstDash val="dash"/>' : ''}</a:ln>`;
    }
    /** spPr の なかみ（xfrm つき） */
    function shapeProps(it, off = true) {
        const b = boxOf(it);
        if (it.t === 'line') return xfrm(b, off) + geom(it) + '<a:noFill/>' + lnXml(it.stroke, it.sw, it.dash);
        if (it.t === 'text') return xfrm(b, off) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln>';
        return xfrm(b, off) + geom(it) + (it.fill ? solid(it.fill) : '<a:noFill/>') + lnXml(it.stroke, it.sw, it.dash);
    }

    /* フォント：画面の Web フォントに ちかい、Windows の Office に ある 書体 */
    const FONT_DEF = 'HG丸ｺﾞｼｯｸM-PRO';
    const fontOf = r => r.font || FONT_DEF;

    function bodyPr(it, tag = 'a:bodyPr') {
        const anchor = it.valign === 't' ? 't' : 'ctr';
        return `<${tag} wrap="${it.wrap ? 'square' : 'none'}" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}" rtlCol="0"${it.vert ? ' vert="eaVert"' : ''}><a:noAutofit/></${tag}>`;
    }
    const ALGN = { l: 'l', c: 'ctr', r: 'r' };
    function aRun(r) {
        const sz = Math.max(100, Math.min(400000, Math.round(r.size * 100)));
        const f = X(fontOf(r));
        return `<a:r><a:rPr lang="ja-JP" altLang="en-US" sz="${sz}"${r.bold ? ' b="1"' : ''}${r.spc ? ` spc="${Math.round(r.spc * 100)}"` : ''} dirty="0">${solid(r.color || '#000000')}<a:latin typeface="${f}"/><a:ea typeface="${f}"/><a:cs typeface="${f}"/></a:rPr><a:t>${X(r.text)}</a:t></a:r>`;
    }
    function aParas(it) {
        return it.paras.map(p => {
            const first = p.runs[0] || { size: 10 };
            return `<a:p><a:pPr algn="${ALGN[p.align] || 'l'}"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft></a:pPr>${p.runs.map(aRun).join('')}<a:endParaRPr lang="ja-JP" altLang="en-US" sz="${Math.max(100, Math.round(first.size * 100))}" dirty="0"/></a:p>`;
        }).join('');
    }

    /** がぞうに 番号を ふる（おなじ データは 1つに まとめる） */
    function mediaTable(pages) {
        const list = [], seen = new Map();
        for (const pg of pages) for (const it of pg.items) if (it.t === 'pic') {
            if (!seen.has(it.png)) { seen.set(it.png, list.length + 1); list.push(it.png); }
            it._img = seen.get(it.png);
        }
        return list;
    }

    /* =================================================================
       PowerPoint（.pptx）： 1ページ ＝ 1スライド
       ================================================================= */
    const THEME = `${XMLH}<a:theme xmlns:a="${NS_A}" name="Office"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2><a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Office"><a:majorFont><a:latin typeface="${FONT_DEF}"/><a:ea typeface="${FONT_DEF}"/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${FONT_DEF}"/><a:ea typeface="${FONT_DEF}"/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
    const P_NS = `xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`;
    const GRP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

    function pptxShape(it, id) {
        const nm = `${it.t === 'text' ? 'TextBox' : it.t === 'pic' ? 'Picture' : 'Shape'} ${id}`;
        if (it.t === 'pic') {
            return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${nm}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rIdImg${it._img}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(boxOf(it))}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
        }
        if (it.t === 'line') {
            return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="${nm}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${shapeProps(it)}</p:spPr></p:cxnSp>`;
        }
        const tx = it.t === 'text' ? `<p:txBody>${bodyPr(it)}<a:lstStyle/>${aParas(it)}</p:txBody>` : '';
        return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${nm}"/><p:cNvSpPr${it.t === 'text' ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr><p:spPr>${shapeProps(it)}</p:spPr>${tx}</p:sp>`;
    }

    function pptx(doc) {
        const pages = doc.pages;
        const media = mediaTable(pages);
        const W = emu(pages[0].w), H = emu(pages[0].h);
        const files = [];
        const ct = [`<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
            `<Default Extension="xml" ContentType="application/xml"/>`, `<Default Extension="png" ContentType="image/png"/>`,
            `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>`,
            `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>`,
            `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>`,
            `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>`,
            `<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>`,
            `<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>`,
            `<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>`,
            `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>`,
            `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>`];
        pages.forEach((_, i) => ct.push(`<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`));
        files.push(['[Content_Types].xml', `${XMLH}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join('')}</Types>`]);
        files.push(['_rels/.rels', `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${RT}extended-properties" Target="docProps/app.xml"/></Relationships>`]);
        files.push(...docProps(doc, 'Microsoft Office PowerPoint'));
        const rels = [`<Relationship Id="rId1" Type="${RT}slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
            `<Relationship Id="rId2" Type="${RT}theme" Target="theme/theme1.xml"/>`,
            `<Relationship Id="rId3" Type="${RT}presProps" Target="presProps.xml"/>`,
            `<Relationship Id="rId4" Type="${RT}viewProps" Target="viewProps.xml"/>`,
            `<Relationship Id="rId5" Type="${RT}tableStyles" Target="tableStyles.xml"/>`];
        pages.forEach((_, i) => rels.push(`<Relationship Id="rId${10 + i}" Type="${RT}slide" Target="slides/slide${i + 1}.xml"/>`));
        files.push(['ppt/_rels/presentation.xml.rels', `${XMLH}<Relationships xmlns="${NS_PR}">${rels.join('')}</Relationships>`]);
        files.push(['ppt/presentation.xml', `${XMLH}<p:presentation ${P_NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${pages.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${10 + i}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="ja-JP"/></a:defPPr></p:defaultTextStyle></p:presentation>`]);
        files.push(['ppt/presProps.xml', `${XMLH}<p:presentationPr ${P_NS}/>`]);
        files.push(['ppt/viewProps.xml', `${XMLH}<p:viewPr ${P_NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="72008" cy="72008"/></p:viewPr>`]);
        files.push(['ppt/tableStyles.xml', `${XMLH}<a:tblStyleLst xmlns:a="${NS_A}" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`]);
        files.push(['ppt/theme/theme1.xml', THEME]);
        const clr = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
        files.push(['ppt/slideMasters/slideMaster1.xml', `${XMLH}<p:sldMaster ${P_NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${GRP}</p:spTree></p:cSld>${clr}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3200"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`]);
        files.push(['ppt/slideMasters/_rels/slideMaster1.xml.rels', `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${RT}theme" Target="../theme/theme1.xml"/></Relationships>`]);
        files.push(['ppt/slideLayouts/slideLayout1.xml', `${XMLH}<p:sldLayout ${P_NS} type="blank" preserve="1"><p:cSld name="白紙"><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`]);
        files.push(['ppt/slideLayouts/_rels/slideLayout1.xml.rels', `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`]);
        pages.forEach((pg, i) => {
            let id = 2;
            const used = new Set(pg.items.filter(it => it.t === 'pic').map(it => it._img));
            files.push([`ppt/slides/slide${i + 1}.xml`, `${XMLH}<p:sld ${P_NS}><p:cSld><p:spTree>${GRP}${pg.items.map(it => pptxShape(it, id++)).join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`]);
            files.push([`ppt/slides/_rels/slide${i + 1}.xml.rels`, `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${[...used].map(k => `<Relationship Id="rIdImg${k}" Type="${RT}image" Target="../media/image${k}.png"/>`).join('')}</Relationships>`]);
        });
        media.forEach((png, i) => files.push([`ppt/media/image${i + 1}.png`, png]));
        return zip(files);
    }

    function docProps(doc, app) {
        const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        return [
            ['docProps/core.xml', `${XMLH}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(doc.title || '')}</dc:title><dc:creator>プリント＆カード工房</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`],
            ['docProps/app.xml', `${XMLH}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${X(app)}</Application></Properties>`],
        ];
    }

    /* =================================================================
       Word（.docx）： 1ページに「うかせた」図形・テキストボックス・え を ならべる
       ================================================================= */
    const W_NS = `xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:r="${NS_R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="${NS_A}" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" mc:Ignorable="w14 wp14"`;
    const JC = { l: 'left', c: 'center', r: 'right' };

    function wRun(r) {
        const f = X(fontOf(r)), hp = Math.max(2, Math.round(r.size * 2));
        return `<w:r><w:rPr><w:rFonts w:ascii="${f}" w:eastAsia="${f}" w:hAnsi="${f}" w:cs="${f}"/>${r.bold ? '<w:b/><w:bCs/>' : ''}<w:color w:val="${hex(r.color)}"/>${r.spc ? `<w:spacing w:val="${Math.round(r.spc * 20)}"/>` : ''}<w:kern w:val="0"/><w:sz w:val="${hp}"/><w:szCs w:val="${hp}"/></w:rPr><w:t xml:space="preserve">${X(r.text)}</w:t></w:r>`;
    }
    function wParas(it) {
        return it.paras.map(p => `<w:p><w:pPr><w:snapToGrid w:val="0"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${JC[p.align] || 'left'}"/></w:pPr>${p.runs.map(wRun).join('')}</w:p>`).join('');
    }
    function docxAnchor(it, id, z) {
        const b = boxOf(it);
        const head = `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${z}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${emu(b.x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${emu(b.y)}</wp:posOffset></wp:positionV><wp:extent cx="${emu(b.w)}" cy="${emu(b.h)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>`;
        if (it.t === 'pic') {
            return `<w:r><w:drawing>${head}<wp:docPr id="${id}" name="Picture ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${it._img}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr>${xfrm(b, false)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
        }
        const isText = it.t === 'text';
        const wsp = `<wps:wsp><wps:cNvSpPr${isText ? ' txBox="1"' : ''}/><wps:spPr>${shapeProps(it, false)}</wps:spPr>${isText ? `<wps:txbx><w:txbxContent>${wParas(it)}</w:txbxContent></wps:txbx>` : ''}${isText ? bodyPr(it, 'wps:bodyPr') : '<wps:bodyPr/>'}</wps:wsp>`;
        return `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${head}<wp:docPr id="${id}" name="${isText ? 'TextBox' : 'Shape'} ${id}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape">${wsp}</a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice></mc:AlternateContent></w:r>`;
    }

    function docx(doc) {
        const pages = doc.pages;
        const media = mediaTable(pages);
        const land = pages[0].w > pages[0].h;
        let id = 1, z = 251658240;
        const body = pages.map((pg, i) => `<w:p><w:pPr>${i ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${pg.items.map(it => docxAnchor(it, id++, z++)).join('')}</w:p>`).join('');
        const pgSz = land ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>' : '<w:pgSz w:w="11906" w:h="16838"/>';
        const document = `${XMLH}<w:document ${W_NS}><w:body>${body}<w:sectPr>${pgSz}<w:pgMar w:top="284" w:right="284" w:bottom="284" w:left="284" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="425"/><w:docGrid w:linePitch="360"/></w:sectPr></w:body></w:document>`;
        const styles = `${XMLH}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT_DEF}" w:eastAsia="${FONT_DEF}" w:hAnsi="${FONT_DEF}" w:cs="${FONT_DEF}"/><w:kern w:val="0"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US" w:eastAsia="ja-JP" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="a"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`;
        const files = [
            ['[Content_Types].xml', `${XMLH}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`],
            ['_rels/.rels', `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${RT}extended-properties" Target="docProps/app.xml"/></Relationships>`],
            ...docProps(doc, 'Microsoft Office Word'),
            ['word/document.xml', document],
            ['word/styles.xml', styles],
            ['word/_rels/document.xml.rels', `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}styles" Target="styles.xml"/>${media.map((_, i) => `<Relationship Id="rIdImg${i + 1}" Type="${RT}image" Target="media/image${i + 1}.png"/>`).join('')}</Relationships>`],
            ...media.map((png, i) => [`word/media/image${i + 1}.png`, png]),
        ];
        return zip(files);
    }

    /* =================================================================
       Excel（.xlsx）： 1ページ ＝ 1シート。図形を シートの 上に うかべる
       ================================================================= */
    const COL_MM = 10, ROW_MM = 5;
    function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

    function xdrShape(it, id) {
        const b = boxOf(it);
        const pos = `<xdr:pos x="${emu(b.x)}" y="${emu(b.y)}"/><xdr:ext cx="${emu(b.w)}" cy="${emu(b.h)}"/>`;
        let inner;
        if (it.t === 'pic') {
            inner = `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="Picture ${id}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdImg${it._img}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr>${xfrm(b)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`;
        } else if (it.t === 'line') {
            inner = `<xdr:cxnSp macro=""><xdr:nvCxnSpPr><xdr:cNvPr id="${id}" name="Line ${id}"/><xdr:cNvCxnSpPr/></xdr:nvCxnSpPr><xdr:spPr>${shapeProps(it)}</xdr:spPr></xdr:cxnSp>`;
        } else {
            const tx = it.t === 'text' ? `<xdr:txBody>${bodyPr(it)}<a:lstStyle/>${aParas(it)}</xdr:txBody>` : '';
            inner = `<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="${id}" name="${it.t === 'text' ? 'TextBox' : 'Shape'} ${id}"/><xdr:cNvSpPr${it.t === 'text' ? ' txBox="1"' : ''}/></xdr:nvSpPr><xdr:spPr>${shapeProps(it)}</xdr:spPr>${tx}</xdr:sp>`;
        }
        return `<xdr:absoluteAnchor>${pos}${inner}<xdr:clientData/></xdr:absoluteAnchor>`;
    }

    function xlsx(doc) {
        const pages = doc.pages;
        const media = mediaTable(pages);
        const files = [];
        const ct = [`<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`, `<Default Extension="xml" ContentType="application/xml"/>`, `<Default Extension="png" ContentType="image/png"/>`,
            `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
            `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
            `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>`,
            `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>`];
        pages.forEach((_, i) => {
            ct.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
            ct.push(`<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
        });
        files.push(['[Content_Types].xml', `${XMLH}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join('')}</Types>`]);
        files.push(['_rels/.rels', `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${RT}extended-properties" Target="docProps/app.xml"/></Relationships>`]);
        files.push(...docProps(doc, 'Microsoft Excel'));
        const names = pages.map((_, i) => `${i + 1}まいめ`);
        const areas = pages.map((pg, i) => {
            const nc = Math.ceil(pg.w / COL_MM) + 1, nr = Math.ceil(pg.h / ROW_MM) + 4;
            return `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${names[i]}'!$A$1:$${colName(nc - 1)}$${nr}</definedName>`;
        });
        files.push(['xl/workbook.xml', `${XMLH}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="16000" windowHeight="12000"/></bookViews><sheets>${names.map((nm, i) => `<sheet name="${nm}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${areas.join('')}</definedNames></workbook>`]);
        files.push(['xl/_rels/workbook.xml.rels', `${XMLH}<Relationships xmlns="${NS_PR}">${pages.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RT}worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdS" Type="${RT}styles" Target="styles.xml"/></Relationships>`]);
        files.push(['xl/styles.xml', `${XMLH}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="游ゴシック"/><family val="3"/><charset val="128"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="標準" xfId="0" builtinId="0"/></cellStyles></styleSheet>`]);
        pages.forEach((pg, i) => {
            const nc = Math.ceil(pg.w / COL_MM) + 1, nr = Math.ceil(pg.h / ROW_MM) + 4;
            const land = pg.w > pg.h;
            /* 10mm ≒ 38px ＝ はば 4.71（もじ） ／ 5mm ≒ 14.2pt */
            files.push([`xl/worksheets/sheet${i + 1}.xml`, `${XMLH}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${colName(nc - 1)}${nr}"/><sheetViews><sheetView showGridLines="0" ${i === 0 ? 'tabSelected="1" ' : ''}zoomScale="80" zoomScaleNormal="80" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="14.2" customHeight="1"/><cols><col min="1" max="${nc}" width="4.71" customWidth="1"/></cols><sheetData>${Array.from({ length: nr }, (_, r) => `<row r="${r + 1}" ht="14.2" customHeight="1"/>`).join('')}</sheetData><printOptions horizontalCentered="1" verticalCentered="1"/><pageMargins left="0.1" right="0.1" top="0.1" bottom="0.1" header="0" footer="0"/><pageSetup paperSize="9" orientation="${land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="1"/><drawing r:id="rId1"/></worksheet>`]);
            files.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `${XMLH}<Relationships xmlns="${NS_PR}"><Relationship Id="rId1" Type="${RT}drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`]);
            let id = 2;
            const used = new Set(pg.items.filter(it => it.t === 'pic').map(it => it._img));
            files.push([`xl/drawings/drawing${i + 1}.xml`, `${XMLH}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${NS_A}" xmlns:r="${NS_R}">${pg.items.map(it => xdrShape(it, id++)).join('')}</xdr:wsDr>`]);
            files.push([`xl/drawings/_rels/drawing${i + 1}.xml.rels`, `${XMLH}<Relationships xmlns="${NS_PR}">${[...used].map(k => `<Relationship Id="rIdImg${k}" Type="${RT}image" Target="../media/image${k}.png"/>`).join('')}</Relationships>`]);
        });
        media.forEach((png, i) => files.push([`xl/media/image${i + 1}.png`, png]));
        return zip(files);
    }

    const MIME = {
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    };

    const api = { zip, crc32, docx, xlsx, pptx, MIME, FONT_DEF };
    root.PurintoOffice = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
