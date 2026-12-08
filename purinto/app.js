/* プリント＆カード工房 ── 画面
   ------------------------------------------------------------------
   ・えらぶ 画面（# なし）：しゅるい・学年・教科・時期・ことばで さがして、見本の 絵から えらぶ
   ・つくる 画面：
       #p=ID&seed=…&o.key=val … プリント（sheets.js）
       #c=カテゴリ&d=デザイン … めあてカード（meate/*.js）
       #a=デザイン&s=cute|cool&m=1 … 賞状メーカー（award.js）
     どれも ①えらぶ → ②なかみ → ③いんさつ・ダウンロード（Word・Excel・PowerPoint）の じゅん。
   おなじ URL を ひらけば おなじ ものが でる（なまえ など 子どもの 情報は URL に のせない）。
   ------------------------------------------------------------------ */
(function () {
    'use strict';
    const SH = window.PurintoSheets, F = window.PurintoFinder, AW = window.PurintoAward, EX = window.PurintoExport;
    const $ = id => document.getElementById(id);
    const esc = SH.esc;
    const icons = el => { if (window.PurintoIcons) window.PurintoIcons.fill(el); };
    const emojify = el => { if (window.PurintoEmoji) window.PurintoEmoji.inDom(el); };
    const noEmoji = s => window.PurintoEmoji ? window.PurintoEmoji.strip(s) : s;
    const store = {
        get(k, d, ss) { try { const v = (ss ? sessionStorage : localStorage).getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
        set(k, v, ss) { try { (ss ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) { /* なくても うごく */ } },
    };

    const ITEMS = F.build(SH.CATALOG);
    const NOW_MONTH = new Date().getMonth() + 1;
    const GRADE_NAME = { low: '低学年', mid: '中学年', high: '高学年' };
    const CAT_ICONS = { jiko: '🙋', g1: '🌸', g2: '🍁', g3: '⛄', matome: '📔', shoujou: '🏅', undo: '🏃', ongaku: '🎵', ensoku: '🚌', natsu: '🌻',
        dokusho: '📚', ganbari: '💪', nawa: '🪢', arigato: '💌', tanjoubi: '🎂', seicho: '🌱', sotsugyo: '🎓', kakari: '🧹', ichiran: '📋' };
    const newSeed = () => 1 + Math.floor(Math.random() * 999999);

    /* ================= じょうたい ================= */
    const st = {
        kind: null,                        // 'sheet' | 'card' | 'award'
        entry: SH.CATALOG[0], opt: {}, seed: newSeed(), copies: 1, answer: false,
        cat: 'g1', awDesign: AW.DESIGNS[0].id, awStyle: '', mono: false,
    };
    const aw = Object.assign(AW.defaults(), store.get('purinto-award', {}), { names: store.get('purinto-award-names', '', true) });
    const find = Object.assign({ q: '', purpose: '', subject: '', grade: '', month: '' }, store.get('purinto-find', {}), { q: '' });
    let homeScroll = 0, backTo = '';

    /* トップ画面の まとまり（finder.js の 目的を 3つに わける） */
    const TOP_GROUPS = [
        { k: 'print', icon: '📝', label: 'プリント', sub: 'もんだい・あそび・作文・パズル', ps: ['asobu', 'kuku', 'kaku', 'atama', 'e', 'bingo'] },
        { k: 'card', icon: '🌸', label: 'カード', sub: 'めあて・行事・けんてい・学級づくり', ps: ['meate', 'gyoji', 'challenge', 'gakkyu'] },
        { k: 'award', icon: '🏆', label: '賞状', sub: 'かわいい・かっこいい・カラー／白黒・なまえ入り', ps: ['shou'] },
    ];

    /* めあてカードの せってい（meate/core.js の S） */
    (function loadCardOpts() {
        const o = store.get('mokuhyou-card', {});
        const kk = o.kk || {}, ic = o.ichiran || {};
        delete o.kk; delete o.ichiran;
        if (typeof o.ruby === 'boolean') o.ruby = o.ruby ? 'auto' : 'off';
        Object.assign(S, o);
        Object.assign(S.kk, kk, { items: { ...S.kk.items, ...(kk.items || {}) } });
        Object.assign(S.ichiran, ic);
    })();
    const saveCardOpts = () => store.set('mokuhyou-card', { nen: S.nen, kumi: S.kumi, term: S.term, ruby: S.ruby, wobble: S.wobble, cat: S.cat, cur: S.cur, grade: S.grade, kk: S.kk, ichiran: S.ichiran });
    const saveAw = () => { const { names, ...rest } = aw; store.set('purinto-award', rest); store.set('purinto-award-names', names, true); };

    const rank = d => d.teacher ? 2 : d.scene ? 1 : 0;
    const cardList = (cat, grade) => DESIGNS.filter(d => d.cat === cat && (!grade || grade === 'all' || d.grade === grade)).sort((a, b) => rank(b) - rank(a));
    const awDesign = () => AW.DESIGNS.find(d => d.id === st.awDesign) || AW.DESIGNS[0];

    /* ================= URL ================= */
    function readHash() {
        const raw = location.hash.slice(1);
        const h = new URLSearchParams(raw);
        if (h.has('list')) {
            const k = h.get('list');
            find.purpose = F.purposeOf(k) ? k : '';
            return 'list';
        }
        if (h.get('p')) {
            const e = SH.CATALOG.find(c => c.id === h.get('p'));
            if (!e) return null;
            st.entry = e;
            st.seed = Math.max(1, parseInt(h.get('seed'), 10) || newSeed());
            st.copies = Math.min(40, Math.max(1, parseInt(h.get('n'), 10) || 1));
            st.answer = h.get('ans') === '1';
            st.opt = {};
            for (const [k, v] of h) if (k.startsWith('o.')) st.opt[k.slice(2)] = v;
            return 'sheet';
        }
        if (h.get('c')) {
            const cat = h.get('c');
            if (!CATS[cat]) return null;
            const d = h.get('d') && designById(h.get('d'));
            if (st.kind !== 'card' || st.cat !== cat) st.copies = 1;
            st.cat = S.cat = cat;
            if (d && d.cat === cat) S.cur = d.id;
            const cur = designById(S.cur);
            if (!cur || cur.cat !== cat) S.cur = (cardList(cat, S.grade)[0] || cardList(cat)[0]).id;
            return 'card';
        }
        if (h.get('a')) {
            if (st.kind !== 'award') st.copies = 1;
            const d = AW.DESIGNS.find(x => x.id === h.get('a'));
            if (d) st.awDesign = d.id;
            st.awStyle = ['cute', 'cool'].includes(h.get('s')) ? h.get('s') : '';
            if (h.has('m')) st.mono = h.get('m') === '1';
            return 'award';
        }
        /* まえの めあてカードの URL（meate.html#g1-L1・#g1） */
        if (raw && !raw.includes('=')) {
            const d = designById(raw);
            if (d) { history.replaceState(null, '', `#c=${d.cat}&d=${d.id}`); return readHash(); }
            if (CATS[raw]) { history.replaceState(null, '', `#c=${raw}`); return readHash(); }
        }
        return null;
    }

    function writeHash() {
        const h = new URLSearchParams();
        if (st.kind === 'sheet') {
            h.set('p', st.entry.id);
            h.set('seed', st.seed);
            if (st.copies > 1) h.set('n', st.copies);
            if (st.answer) h.set('ans', '1');
            const opt = SH.resolveOptions(st.entry, st.opt), def = SH.resolveOptions(st.entry, {});
            for (const k of Object.keys(opt)) if (opt[k] !== def[k]) h.set('o.' + k, opt[k] === true ? '1' : opt[k] === false ? '0' : opt[k]);
        } else if (st.kind === 'card') {
            h.set('c', st.cat); h.set('d', S.cur);
        } else if (st.kind === 'award') {
            h.set('a', st.awDesign);
            if (st.awStyle) h.set('s', st.awStyle);
            if (st.mono) h.set('m', '1');
        } else return;
        history.replaceState(null, '', '#' + h.toString());
    }

    /* ================= えらぶ 画面 ================= */
    const saveFind = () => store.set('purinto-find', { purpose: find.purpose, subject: find.subject, grade: find.grade, month: find.month });

    function renderPurposes() {
        const all = [{ k: '', icon: '✨', label: 'ぜんぶ', sub: '' }, ...F.PURPOSES];
        $('purposes').innerHTML = `<button type="button" class="cat cat-top" id="toTop"><span class="cat-ic">🏠</span><span class="cat-t"><b>トップへ</b></span></button>` + all.map(p => {
            const cnt = p.k ? ITEMS.filter(it => it.purpose === p.k).length : ITEMS.length;
            const on = find.purpose === p.k;
            return `<button type="button" class="cat${on ? ' on' : ''}" data-purpose="${p.k}" aria-pressed="${on}"><span class="cat-ic">${p.icon}</span><span class="cat-t"><b>${esc(p.label)}</b><small>${cnt}</small></span></button>`;
        }).join('');
        emojify($('purposes'));
        /* スマホの よこ ならびでは、えらんだ ものが 見える ように */
        const on = $('purposes').querySelector('.cat.on');
        if (on) $('purposes').scrollLeft = Math.max(0, on.offsetLeft - 12);
    }

    function renderFilters() {
        $('fGrade').innerHTML = [['', 'ぜんぶの 学年'], ...F.GRADES.map(g => [g.k, g.label])].map(([k, lb]) =>
            `<button type="button" class="${find.grade === k ? 'on' : ''}" data-grade="${k}" aria-pressed="${find.grade === k}">${esc(lb)}</button>`).join('');
        $('fSubj').innerHTML = `<option value="">教科：ぜんぶ</option>` + F.SUBJECTS.map(s => `<option value="${s.k}"${find.subject === s.k ? ' selected' : ''}>${esc(s.label)}</option>`).join('');
        $('fSubj').classList.toggle('on', !!find.subject);
        const months = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
        $('fMonth').innerHTML = `<option value="">時期：いつでも</option><option value="${NOW_MONTH}"${find.month === String(NOW_MONTH) ? ' selected' : ''}>今月（${NOW_MONTH}月）</option>`
            + months.filter(m => m !== NOW_MONTH).map(m => `<option value="${m}"${find.month === String(m) ? ' selected' : ''}>${m}月</option>`).join('');
        $('fMonth').classList.toggle('on', !!find.month);
    }

    function tile(it) {
        const gr = it.grades.length === 3 ? '<span class="tg tg-all">1〜6年</span>' : it.grades.map(g => `<span class="tg tg-${g}">${F.GRADES.find(x => x.k === g).label}</span>`).join('');
        const kindTag = it.kind === 'meate' ? '<span class="tg tg-card">カード</span>' : it.kind === 'award' ? '<span class="tg tg-award">賞状</span>' : '';
        return `<a class="ftile" href="${it.href}" data-id="${esc(it.id)}">
            <span class="thumb" data-th="${esc(it.id)}"><span class="th-ic">${it.icon}</span></span>
            <span class="tmeta"><b>${esc(noEmoji(it.title))}</b><span class="tdesc">${esc(noEmoji(it.desc))}</span><span class="ttags">${kindTag}${gr}</span></span></a>`;
    }

    function renderResults() {
        const list = F.filter(ITEMS, find);
        const narrowed = find.q || find.subject || find.grade || find.month;
        const p = F.purposeOf(find.purpose);
        $('hTitle').innerHTML = find.q ? `「${esc(find.q)}」で さがした けっか` : p ? `${p.icon} ${esc(p.label)}` : '✨ ぜんぶ';
        let html = '';
        if (narrowed || find.purpose) {
            html += `<p class="rcount">${list.length ? `${list.length}こ あります` : 'みつかりませんでした。ことばを かえるか、学年・教科・時期を「ぜんぶ」に もどして ください。'}</p>`;
            if (list.length) html += `<div class="ftiles">${list.map(tile).join('')}</div>`;
        } else {
            const rec = F.forMonth(ITEMS, NOW_MONTH);
            if (rec.length) html += `<section class="rsec rec"><h3>🌟 ${NOW_MONTH}月の おすすめ</h3><div class="ftiles">${rec.map(tile).join('')}</div></section>`;
            for (const pp of F.PURPOSES) {
                const its = list.filter(it => it.purpose === pp.k);
                if (its.length) html += `<section class="rsec"><h3><button type="button" class="rlink" data-purpose="${pp.k}">${pp.icon} ${esc(pp.label)} <small>${esc(pp.sub)}</small><span class="more">ぜんぶ みる →</span></button></h3><div class="ftiles">${its.map(tile).join('')}</div></section>`;
            }
        }
        $('results').innerHTML = html;
        emojify($('hTitle')); emojify($('results'));
        watchThumbs($('results'));
    }

    function renderHome() { renderPurposes(); renderFilters(); renderResults(); }

    /* ---------- 見本の 絵（見えた ものから じゅんに つくる） ---------- */
    const THUMB = new Map();
    const AW_SAMPLE = { ...AW.defaults(), date: AW.reiwa(), from: '' };
    function makeThumb(id) {
        const it = ITEMS.find(x => x.id === id);
        if (!it) return '';
        if (it.kind === 'sheet') {
            const e = SH.CATALOG.find(c => c.id === it.id);
            const r = SH.buildSheet(e, {}, 7);
            return `<span class="th-page">${r.page}</span>`;
        }
        if (it.kind === 'meate') {
            const ds = cardList(it.cat)[0];
            return ds ? `<span class="th-svg">${renderDesign(ds)}</span>` : '';
        }
        const d = AW.DESIGNS.find(x => x.style === it.style) || AW.DESIGNS[0];
        return `<span class="th-svg">${AW.render(d, AW_SAMPLE, 'なまえ', {})}</span>`;
    }
    function scaleThumb(el) {
        const pg = el.querySelector('.th-page > .page');
        if (!pg) return;
        const w = el.clientWidth;
        const base = pg.classList.contains('land') ? 1122.5 : 793.7;
        pg.parentElement.style.transform = `scale(${w / base})`;
    }
    function fillThumb(el) {
        const id = el.dataset.th;
        try {
            if (!THUMB.has(id)) THUMB.set(id, makeThumb(id));
            const html = THUMB.get(id);
            if (!html) return;
            el.innerHTML = html;
            el.classList.add('filled');
            emojify(el);
            scaleThumb(el);
        } catch (e) { console.warn('thumb', id, e); }
    }
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
        if (en.isIntersecting) { io.unobserve(en.target); fillThumb(en.target); }
    }), { rootMargin: '300px 0px' }) : null;
    function watchThumbs(box) {
        box.querySelectorAll('.thumb[data-th]:not(.filled)').forEach(el => io ? io.observe(el) : fillThumb(el));
    }

    /* いちらんの 目的を かえたら URL も（つくる 画面から もどった とき おなじ ところへ） */
    const listHash = () => '#list' + (find.purpose ? '=' + find.purpose : '');
    function setPurpose(k) {
        find.purpose = k;
        history.replaceState(null, '', listHash());
        backTo = location.hash;
        saveFind(); renderPurposes(); renderResults();
        window.scrollTo(0, 0);
    }

    /* ================= トップ 画面 ================= */
    function renderTop() {
        $('topGroups').innerHTML = TOP_GROUPS.map(g => {
            const cnt = ITEMS.filter(it => g.ps.includes(it.purpose)).length;
            /* 賞状は しゅるいが すくないので、それぞれを じかに ひらく */
            const btns = g.k === 'award' ? ITEMS.filter(it => it.purpose === 'shou').map(it =>
                `<a class="tpu" href="${it.href}"><span class="tpu-ic">${it.icon}</span><span class="tpu-t"><b>${esc(noEmoji(it.title))}</b><small>${esc(noEmoji(it.desc))}</small></span></a>`).join('') : g.ps.map(k => {
                const p = F.purposeOf(k), n = ITEMS.filter(it => it.purpose === k).length;
                return `<a class="tpu" href="#list=${k}"><span class="tpu-ic">${p.icon}</span><span class="tpu-t"><b>${esc(p.label)}</b><small>${esc(p.sub)}</small></span><span class="tpu-n">${n}</span></a>`;
            }).join('');
            return `<section class="tgroup tgr-${g.k}"><h3><span class="tgr-ic">${g.icon}</span>${esc(g.label)}<small>${esc(g.sub)}${g.k === 'award' ? '' : `・${cnt}しゅるい`}</small></h3><div class="tpus">${btns}</div></section>`;
        }).join('');
        const rec = F.forMonth(ITEMS, NOW_MONTH).slice(0, 6);
        $('topRec').innerHTML = rec.length ? `<h3>🌟 ${NOW_MONTH}月の おすすめ</h3><div class="ftiles">${rec.map(tile).join('')}</div>` : '';
        $('topRec').hidden = !rec.length;
        $('qTop').value = '';
        emojify($('topScr'));
        watchThumbs($('topRec'));
    }

    function initHome() {
        $('topSearch').addEventListener('submit', e => {
            e.preventDefault();
            const q = $('qTop').value.trim();
            find.q = q; $('q').value = q;
            find.purpose = '';
            location.hash = 'list';
        });
        $('purposes').addEventListener('click', e => {
            if (e.target.closest('#toTop')) { location.hash = ''; return; }
            const b = e.target.closest('[data-purpose]');
            if (b) setPurpose(b.dataset.purpose);
        });
        $('results').addEventListener('click', e => {
            const b = e.target.closest('button[data-purpose]');
            if (b) setPurpose(b.dataset.purpose);
        });
        $('fGrade').addEventListener('click', e => {
            const b = e.target.closest('[data-grade]');
            if (!b) return;
            find.grade = b.dataset.grade;
            saveFind(); renderFilters(); renderResults();
        });
        $('fSubj').addEventListener('change', () => { find.subject = $('fSubj').value; saveFind(); renderFilters(); renderResults(); });
        $('fMonth').addEventListener('change', () => { find.month = $('fMonth').value; saveFind(); renderFilters(); renderResults(); });
        $('q').addEventListener('input', () => {
            find.q = $('q').value;
            if (!$('home').hidden) renderResults();
            else if (find.q.trim()) { find.purpose = ''; location.hash = 'list'; }
        });
    }

    /* ================= つくる 画面 ================= */
    function setHead(icon, title, desc) {
        $('eIcon').textContent = icon;
        $('eTitle').textContent = noEmoji(title);
        $('eDesc').textContent = noEmoji(desc || '');
        emojify($('eIcon'));
        document.title = `${noEmoji(title)} ― プリント＆カード工房`;
    }
    function setCopies(list, unit) {
        $('copies').innerHTML = list.map(v => `<option value="${v}">${v}${unit || 'まい'}</option>`).join('');
        $('copies').value = String(st.copies);
        if (!$('copies').value) { st.copies = list[0]; $('copies').value = String(list[0]); }
    }
    function steps(hasDesign) {
        $('stepDesign').hidden = !hasDesign;
        $('noOpts').textContent = hasDesign ? '2' : '1';
        $('noOut').textContent = hasDesign ? '3' : '2';
    }

    function openEditor() {
        $('home').hidden = true;
        $('editor').hidden = false;
        if (st.kind === 'sheet') sheetPanel();
        else if (st.kind === 'card') cardPanel();
        else awardPanel();
        icons($('editor'));
        render();
    }

    /* ---------- プリント ---------- */
    function sheetPanel() {
        const e = st.entry, sheet = SH.SHEETS[e.sheet];
        setHead(e.icon, e.title, e.desc);
        steps(false);
        $('optsHead').textContent = 'なかみを きめる';
        const opt = SH.resolveOptions(e, st.opt);
        const fields = sheet.options.map(o => {
            if (o.type === 'select') return `<label class="field">${esc(o.label)}<select data-k="${o.key}">${o.choices.map(([k, lb]) =>
                `<option value="${esc(k)}"${String(opt[o.key]) === String(k) ? ' selected' : ''}>${esc(noEmoji(lb))}</option>`).join('')}</select></label>`;
            if (o.type === 'check') return `<label class="ucheck"><input type="checkbox" data-k="${o.key}"${opt[o.key] ? ' checked' : ''}> ${esc(o.label)}</label>`;
            return `<label class="field">${esc(o.label)}<input type="text" maxlength="12" data-k="${o.key}" value="${esc(opt[o.key] || '')}" placeholder="${esc(o.placeholder || '')}"></label>`;
        }).join('');
        $('opts').innerHTML = (fields || '<p class="noopt">えらぶ ことは ありません。</p>')
            + (sheet.fixed ? '' : `<button type="button" class="btn btn-new" id="btnNew"><span class="ui-ic" data-ic="dice"></span> べつの もんだいに する</button>`);
        $('opts').querySelectorAll('[data-k]').forEach(el => el.addEventListener(el.type === 'text' ? 'input' : 'change', () => {
            st.opt[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
            render();
        }));
        if ($('btnNew')) $('btnNew').onclick = () => { st.seed = newSeed(); render(); };
        setCopies([1, 2, 4, 10, 20, 30, 40]);
        $('withAnswer').checked = st.answer;
        $('ansWrap').hidden = !SH.buildSheet(e, st.opt, 1).answer;
        $('btnAll').hidden = true;
        $('hint').textContent = sheet.fixed ? '' : '「まいすう」を ふやすと、1まいずつ ちがう もんだいに なります（クラスで くばる とき べんり）。';
    }

    /* ---------- めあてカード ---------- */
    function cardPanel() {
        const c = CATS[st.cat];
        setHead(CAT_ICONS[st.cat] || '📝', c.name, `${c.when}に。白黒なので、さいごに 子どもが 色を ぬって 完成させます。`);
        steps(true);
        renderCardDesigns();
        $('optsHead').textContent = 'なかみを きめる';
        const nen = [1, 2, 3, 4, 5, 6].map(v => `<option${S.nen === String(v) ? ' selected' : ''}>${v}</option>`).join('');
        let h = `<label class="field">学年（いんさつ）<select id="optNen"><option value="">書かない（空らん）</option>${nen}</select></label>
            <label class="field">組（いんさつ）<input id="optKumi" maxlength="3" placeholder="空らん" value="${esc(S.kumi)}"></label>`;
        if (st.cat === 'shoujou') h += `<label class="field">学期<select id="optTerm"><option value="">書かない（空らん）</option>${[1, 2, 3].map(v => `<option${S.term === String(v) ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;
        h += `<label class="field">ふりがな<select id="optRuby"><option value="auto">低・中学年むけ だけ</option><option value="on">いつも つける</option><option value="off">つけない</option></select></label>
            <label class="ucheck"><input type="checkbox" id="optWobble"${S.wobble ? ' checked' : ''}> 手がき ふうの 線</label>`;
        if (st.cat === 'kakari') {
            h += `<div class="kopts">
              <label class="field">メンバーの 人数<select id="kMem">${[2, 3, 4, 5, 6].map(v => `<option${S.kk.mem === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
              ${S.kk.items.toban ? `<label class="field">当番表の かたち<select id="kToban">${K_TOBAN.map(o => `<option value="${o.k}"${S.kk.toban === o.k ? ' selected' : ''}>${esc(o.lab)}</option>`).join('')}</select></label>` : ''}
              <label class="field">係名（いんさつ）<input id="kName" maxlength="10" placeholder="空らん" value="${esc(S.kk.name)}"></label>
              <div class="kitems"><span class="klab">のせる こうもく</span>${K_ITEMS.map(it => `<label class="ucheck"><input type="checkbox" data-item="${it.k}"${S.kk.items[it.k] ? ' checked' : ''}> ${esc(it.ui)}</label>`).join('')}</div>
              <div class="kitems"><span class="klab">おすすめ</span>
                <button type="button" class="uchip" data-preset="full">当番表あり</button><button type="button" class="uchip" data-preset="notoban">当番表なし</button>
                <button type="button" class="uchip" data-preset="simple">シンプル</button><button type="button" class="uchip" data-preset="all">ぜんぶ</button></div>
            </div>`;
        }
        if (st.cat === 'ichiran') {
            h += `<label class="field">係の 数（行）<select id="iRows">${[6, 8, 10, 12, 14].map(v => `<option${S.ichiran.rows === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
              <label class="field">メンバーの らん<select id="iCols">${[3, 4, 5, 6].map(v => `<option${S.ichiran.cols === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;
        }
        $('opts').innerHTML = h;
        $('optRuby').value = S.ruby;
        const onOpt = () => {
            S.nen = $('optNen').value; S.kumi = $('optKumi').value.trim(); S.ruby = $('optRuby').value; S.wobble = $('optWobble').checked;
            if ($('optTerm')) S.term = $('optTerm').value;
            if ($('kMem')) {
                S.kk.mem = +$('kMem').value; S.kk.name = $('kName').value.trim();
                if ($('kToban')) S.kk.toban = $('kToban').value;
                const hadToban = !!S.kk.items.toban;
                document.querySelectorAll('[data-item]').forEach(cb => { S.kk.items[cb.dataset.item] = cb.checked ? 1 : 0; });
                if (hadToban !== !!S.kk.items.toban) { saveCardOpts(); cardPanel(); render(); return; }
            }
            if ($('iRows')) { S.ichiran.rows = +$('iRows').value; S.ichiran.cols = +$('iCols').value; }
            saveCardOpts(); renderCardDesigns(); render();
        };
        $('opts').onchange = onOpt;
        $('opts').oninput = e => { if (e.target.tagName === 'INPUT' && e.target.type === 'text') onOpt(); };
        $('opts').querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { S.kk.items = { ...K_PRESETS[b.dataset.preset] }; saveCardOpts(); cardPanel(); render(); });
        setCopies([1, 2, 5, 10, 20, 30, 35, 40]);
        $('ansWrap').hidden = true;
        const all = DESIGNS.filter(d => d.cat === st.cat).length;
        $('btnAll').hidden = all < 2;
        $('btnAll').innerHTML = `<span class="ui-ic" data-ic="files"></span> ${all}しゅるいを 1まいずつ いんさつ`;
        $('hint').innerHTML = '「学年」「組」を えらぶと なまえらんに いんさつ されます。いんさつ がめんで <b>よはく「なし」・倍率 100%</b> に すると ぴったり A4 に なります。';
    }
    function renderCardDesigns() {
        const hasMid = DESIGNS.some(d => d.cat === st.cat && d.grade === 'mid');
        if (!hasMid && S.grade === 'mid') S.grade = 'all';
        const segs = [['all', 'ぜんぶ'], ['low', '低学年'], ...(hasMid ? [['mid', '中学年']] : []), ['high', '高学年']];
        const list = cardList(st.cat, S.grade);
        $('designBox').innerHTML = `<div class="seg seg-s" id="cGrade">${segs.map(([k, lb]) => `<button type="button" data-g="${k}" class="${S.grade === k ? 'on' : ''}">${lb}</button>`).join('')}</div>
            <div class="dgrid">${list.map(ds => `<button type="button" class="ditem${ds.id === S.cur ? ' on' : ''}" data-id="${ds.id}" title="${esc(ds.name)}">
              <span class="dthumb">${renderDesign(ds)}</span><span class="dname"><i class="gr gr-${ds.grade}">${GRADE_NAME[ds.grade]}</i>${esc(ds.name)}</span></button>`).join('') || '<p class="noopt">この 学年むけの デザインは ありません</p>'}</div>`;
        $('cGrade').onclick = e => {
            const b = e.target.closest('[data-g]');
            if (!b) return;
            S.grade = b.dataset.g;
            const v = cardList(st.cat, S.grade);
            if (v.length && !v.some(d => d.id === S.cur)) S.cur = v[0].id;
            saveCardOpts(); renderCardDesigns(); render();
        };
        $('designBox').querySelector('.dgrid').onclick = e => {
            const b = e.target.closest('.ditem');
            if (!b) return;
            S.cur = b.dataset.id;
            $('designBox').querySelectorAll('.ditem').forEach(x => x.classList.toggle('on', x === b));
            saveCardOpts(); render();
            if (window.innerWidth <= 900) $('previewWrap').scrollIntoView({ behavior: 'smooth' });
        };
    }

    /* ---------- 賞状メーカー ---------- */
    function awardPanel() {
        setHead('🏆', '賞状メーカー', 'デザインを えらんで、ことばと なまえを 入れるだけ。なまえを 1行に 1人ずつ 入れると 1人 1まいずつ できます。');
        steps(true);
        renderAwardDesigns();
        $('optsHead').textContent = 'ことばを 入れる';
        const isPreset = AW.TITLES.includes(aw.title);
        const presetK = (AW.PRESETS.find(p => p.name && p.name === aw.award) || {}).k || 'free';
        $('opts').innerHTML = `
          <label class="field uwide">タイトル
            <span class="upair"><select id="awTitleSel">${AW.TITLES.map(t => `<option${t === aw.title ? ' selected' : ''}>${esc(t)}</option>`).join('')}<option value="__free"${isPreset ? '' : ' selected'}>じぶんで 書く…</option></select>
            <input id="awTitle" maxlength="12" value="${esc(aw.title)}"${isPreset ? ' hidden' : ''}></span></label>
          <label class="field uwide">賞の なまえ（えらぶと ぶんも 入ります）
            <span class="upair"><select id="awPreset">${AW.PRESETS.map(p => `<option value="${p.k}"${p.k === presetK ? ' selected' : ''}>${p.k === 'free' ? 'じぶんで 書く…' : esc(p.name)}</option>`).join('')}</select>
            <input id="awAward" maxlength="20" value="${esc(aw.award)}" placeholder="れい：がんばったで賞"></span></label>
          <label class="field uwide">なまえ（1行に 1人。入れないと 手書き用の 空らん）
            <textarea id="awNames" rows="4" placeholder="れい：&#10;やまだ はなこ&#10;すずき たろう">${esc(aw.names)}</textarea></label>
          <label class="field">けいしょう<select id="awHonor">${AW.HONOR.map(([k, lb]) => `<option value="${esc(k)}"${aw.honor === k ? ' selected' : ''}>${esc(lb)}</option>`).join('')}</select></label>
          <label class="field uwide">ぶん<textarea id="awBody" rows="4">${esc(aw.body)}</textarea></label>
          <label class="field uwide">日づけ
            <span class="upair"><input id="awDate" maxlength="24" value="${esc(aw.date)}">
            <button type="button" class="uchip" id="awToday">きょう</button><button type="button" class="uchip" id="awBlank">空らん</button></span></label>
          <label class="field uwide">おくる 人<input id="awFrom" maxlength="40" value="${esc(aw.from)}" placeholder="れい：○○小学校 2年1組 たんにん ○○"></label>`;
        const sync = () => {
            aw.title = $('awTitleSel').value === '__free' ? $('awTitle').value : $('awTitleSel').value;
            aw.award = $('awAward').value; aw.names = $('awNames').value; aw.honor = $('awHonor').value;
            aw.body = $('awBody').value; aw.date = $('awDate').value; aw.from = $('awFrom').value;
            saveAw(); render();
        };
        $('opts').oninput = sync;
        $('opts').onchange = e => {
            if (e.target.id === 'awTitleSel') {
                const free = $('awTitleSel').value === '__free';
                $('awTitle').hidden = !free;
                if (free) { $('awTitle').value = ''; $('awTitle').focus(); } else $('awTitle').value = $('awTitleSel').value;
            }
            if (e.target.id === 'awPreset') {
                const p = AW.PRESETS.find(x => x.k === $('awPreset').value);
                $('awAward').value = p.name; $('awBody').value = p.body;
                if (p.k === 'free') $('awAward').focus();
            }
            sync();
        };
        $('awToday').onclick = () => { $('awDate').value = AW.reiwa(); sync(); };
        $('awBlank').onclick = () => { $('awDate').value = AW.BLANK_DATE; sync(); };
        setCopies([1, 2, 3], 'まいずつ');
        $('ansWrap').hidden = true;
        $('btnAll').hidden = true;
        $('hint').textContent = 'なまえは この パソコン・タブレットの 中だけで つかいます（URL や インターネットには おくりません）。';
    }
    function renderAwardDesigns() {
        const list = AW.DESIGNS.filter(d => !st.awStyle || d.style === st.awStyle);
        const seg = (id, cur, opts) => `<div class="seg seg-s" id="${id}">${opts.map(([k, lb]) => `<button type="button" data-v="${k}" class="${cur === k ? 'on' : ''}">${lb}</button>`).join('')}</div>`;
        $('designBox').innerHTML = `<div class="segrow">${seg('awStyle', st.awStyle, [['', 'ぜんぶ'], ['cute', 'かわいい'], ['cool', 'かっこいい']])}${seg('awMono', st.mono ? '1' : '', [['', 'カラー'], ['1', '白黒']])}</div>
            <div class="dgrid">${list.map(d => `<button type="button" class="ditem${d.id === st.awDesign ? ' on' : ''}" data-id="${d.id}" title="${esc(d.name)}">
              <span class="dthumb">${AW.render(d, AW_SAMPLE, 'なまえ', { mono: st.mono })}</span><span class="dname"><i class="gr gr-${d.style}">${d.style === 'cute' ? 'かわいい' : 'かっこいい'}</i>${esc(d.name)}</span></button>`).join('')}</div>`;
        $('awStyle').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; st.awStyle = b.dataset.v; renderAwardDesigns(); writeHash(); };
        $('awMono').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; st.mono = b.dataset.v === '1'; renderAwardDesigns(); render(); };
        $('designBox').querySelector('.dgrid').onclick = e => {
            const b = e.target.closest('.ditem');
            if (!b) return;
            st.awDesign = b.dataset.id;
            $('designBox').querySelectorAll('.ditem').forEach(x => x.classList.toggle('on', x === b));
            render();
            if (window.innerWidth <= 900) $('previewWrap').scrollIntoView({ behavior: 'smooth' });
        };
    }

    /* ================= ページ（見本・いんさつ・ダウンロード） ================= */
    const sheetWrap = svg => `<div class="sheet">${svg}</div>`;

    /** mode：'view'（見本）| 'print' | 'file'（ダウンロード） */
    function pagesFor(mode) {
        if (st.kind === 'sheet') {
            const qs = [], as = [];
            for (let i = 0; i < st.copies; i++) {
                const r = SH.buildSheet(st.entry, st.opt, st.seed + i * 1013);
                qs.push(r.page);
                if (r.answer) as.push(r.answer);
            }
            return { qs, as };
        }
        if (st.kind === 'card') {
            const svg = renderDesign(designById(S.cur));
            const k = mode === 'print' ? st.copies : 1;
            return { qs: Array.from({ length: k }, () => sheetWrap(svg)), as: [] };
        }
        const d = awDesign();
        const names = AW.namesOf(aw);
        const k = mode === 'print' ? st.copies : 1;
        const list = mode === 'view' ? names.slice(0, 12) : names;
        return { qs: list.flatMap(nm => { const svg = AW.render(d, aw, nm, { mono: st.mono }); return Array.from({ length: k }, () => sheetWrap(svg)); }), as: [], more: names.length - list.length };
    }

    let timer = 0;
    function render() { clearTimeout(timer); timer = setTimeout(renderNow, 40); }
    function renderNow() {
        const { qs, as, more } = pagesFor('view');
        const withAns = st.kind === 'sheet' && st.answer && as.length;
        let html = qs.join('') + (withAns ? as.join('') : '');
        if (st.kind === 'sheet' && !withAns && as.length) html += `<div class="ans-peek no-print"><button type="button" class="btn btn-sub" id="peek"></button><div id="peekBox" hidden>${as[0]}</div></div>`;
        if (more > 0) html += `<p class="more-note">ほかに ${more}まい あります（いんさつ・ダウンロード には ぜんぶ 入ります）</p>`;
        $('pages').innerHTML = html;
        const peek = $('peek');
        if (peek) {
            const lab = () => { peek.innerHTML = $('peekBox').hidden ? '<span class="ui-ic" data-ic="eye"></span> こたえを みる' : '<span class="ui-ic" data-ic="eyeOff"></span> こたえを かくす'; icons(peek); };
            lab();
            peek.onclick = () => { $('peekBox').hidden = !$('peekBox').hidden; lab(); fit(); };
        }
        emojify($('pages'));
        writeHash();
        fit();
    }

    /** A4（210mm ≒ 794px）を よこはばに あわせて ちぢめる */
    function fit() {
        if ($('editor').hidden) return;
        const w = $('previewWrap').clientWidth - 24;
        const base = $('pages').querySelector('.page.land') ? 1140 : 800;
        $('pages').style.zoom = Math.min(1, w / base);
    }

    function imagesReady(el) {
        const srcs = [...new Set([...el.querySelectorAll('image')].map(im => im.getAttribute('href')))];
        return Promise.all([
            ...[...el.querySelectorAll('img')].map(im => im.complete ? 0 : im.decode().catch(() => 0)),
            ...srcs.map(src => new Promise(ok => { const im = new Image(); im.onload = im.onerror = ok; im.src = src; })),
        ]);
    }

    async function doPrint(pages) {
        $('print').innerHTML = pages.join('');
        emojify($('print'));
        await Promise.all([document.fonts && document.fonts.ready, imagesReady($('print'))]);
        setTimeout(() => window.print(), 60);
    }
    window.addEventListener('afterprint', () => { $('print').innerHTML = ''; });

    function fileTitle() {
        if (st.kind === 'sheet') return noEmoji(st.entry.title);
        if (st.kind === 'card') return `${CATS[st.cat].name}（${designById(S.cur).name}）`.replace(/\s+/g, '');
        return `${aw.title || '賞状'}（${awDesign().name}）`;
    }

    let busy = false;
    async function doExport(kind, btn) {
        if (busy) return;
        busy = true;
        const old = btn.innerHTML;
        btn.innerHTML = 'つくって います…';
        document.querySelectorAll('.btn-dl').forEach(b => { b.disabled = true; });
        const stage = $('stage');
        try {
            const { qs, as } = pagesFor('file');
            stage.innerHTML = qs.join('') + (st.kind === 'sheet' && st.answer ? as.join('') : '');
            emojify(stage);
            await Promise.all([document.fonts && document.fonts.ready, imagesReady(stage)]);
            const els = [...stage.children].map(c => c.classList.contains('sheet') ? c.querySelector('svg') : c).filter(Boolean);
            await EX.exportPages(els, kind, fileTitle());
            toast('ダウンロード しました');
        } catch (e) {
            console.error(e);
            toast('うまく つくれませんでした。ページを よみこみ なおして もういちど ためして ください。');
        } finally {
            stage.innerHTML = '';
            btn.innerHTML = old;
            document.querySelectorAll('.btn-dl').forEach(b => { b.disabled = false; });
            busy = false;
        }
    }

    function toast(msg) {
        const t = $('toast');
        t.textContent = msg; t.hidden = false;
        clearTimeout(toast.t);
        toast.t = setTimeout(() => { t.hidden = true; }, 2600);
    }

    /* ================= きりかえ ================= */
    /** トップ（# なし）・いちらん（#list=目的）・つくる 画面（#p= #c= #a=） */
    function route() {
        const kind = readHash();
        const view = kind === 'list' ? 'list' : kind ? 'editor' : 'top';
        const was = document.body.dataset.view;
        if (was === 'list' && view === 'editor') homeScroll = window.scrollY;
        if (view !== 'editor') backTo = location.hash;
        document.body.dataset.view = view;
        $('topScr').hidden = view !== 'top';
        $('home').hidden = view !== 'list';
        $('editor').hidden = view !== 'editor';
        if (view === 'editor') {
            st.kind = kind;
            openEditor();
            window.scrollTo(0, 0);
            return;
        }
        st.kind = null;
        document.title = 'プリント＆カード工房';
        if (view === 'list') {
            $('q').value = find.q;
            renderHome();
            window.scrollTo(0, was === 'editor' ? homeScroll : 0);
        } else {
            find.q = ''; $('q').value = '';
            renderTop();
            window.scrollTo(0, 0);
        }
    }

    function init() {
        initHome();
        $('back').onclick = () => { location.hash = backTo || ''; };
        $('logoLink').onclick = e => { e.preventDefault(); find.q = ''; $('q').value = ''; if (location.hash) location.hash = ''; else route(); };
        $('copies').onchange = () => { st.copies = +$('copies').value || 1; if (st.kind === 'sheet') render(); else writeHash(); };
        $('withAnswer').onchange = () => { st.answer = $('withAnswer').checked; render(); };
        $('btnPrint').onclick = () => {
            const { qs, as } = pagesFor('print');
            doPrint(qs.concat(st.kind === 'sheet' && st.answer ? as : []));
        };
        $('btnAll').onclick = () => doPrint(DESIGNS.filter(d => d.cat === st.cat).map(d => sheetWrap(renderDesign(d))));
        $('dl').onclick = e => { const b = e.target.closest('[data-kind]'); if (b) doExport(b.dataset.kind, b); };
        $('btnLink').onclick = async () => {
            writeHash();
            try { await navigator.clipboard.writeText(location.href); toast('URL を コピーしました'); }
            catch (e) { prompt('この URL を コピーして ください', location.href); }
        };
        let rt = 0;
        window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fit(); document.querySelectorAll('.thumb.filled').forEach(scaleThumb); }, 120); });
        window.addEventListener('hashchange', route);
        emojify(document.querySelector('.top'));
        icons(document);
        route();
        if (document.fonts) document.fonts.ready.then(() => {
            fit();
            if (typeof MC !== 'undefined') MC.clear();
            if (!$('editor').hidden && st.kind !== 'sheet') { if (st.kind === 'card') renderCardDesigns(); else renderAwardDesigns(); render(); }
        });
        fitMarks();
        if (document.fonts && document.fonts.load) document.fonts.load('600 40px "Klee One"', 'あ。、っ').then(fitMarks, () => {});
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMarks);
    }

    /* げんこうようしの プリント：句読点・小さい字を フォントに あわせて マスの 右上へ */
    function fitMarks() {
        const GK = window.PurintoGenkou;
        if (!GK) return;
        let el = document.getElementById('markCss');
        if (!el) { el = document.createElement('style'); el.id = 'markCss'; document.head.appendChild(el); }
        try { el.textContent = GK.G.markCss(getComputedStyle(document.documentElement).getPropertyValue('--page-font'), 600, .72); } catch (e) { /* むりなら CSS の ばしょの まま */ }
    }

    init();
})();
