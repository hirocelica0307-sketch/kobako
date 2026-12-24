/* けいさんクエスト ── ゲームの すすみかた
   画面の きりかえ・パネルの はんてい・仲間の 技・ボス戦・宝箱・ゴールを あつかいます。
   見た目は world3d.js、出題と きまりは logic.js、音は sound.js。 */
(async function () {
    'use strict';
    const L = window.KeisanQuestLogic, W = window.KeisanQuestWorld, SND = window.KeisanQuestSound;
    const $ = id => document.getElementById(id);
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const pic = (src, alt) => { const im = new Image(); im.src = src; im.alt = alt || ''; return im; };

    const GAP = 56;                       /* パネルと パネルの あいだ */
    const SPEED = GAP / L.GATE_SEC;       /* いつもの はやさ */
    const MAGE_AT = -GAP * 0.62, ARCHER_AT = -GAP * 0.55;   /* いつもの 技を 出す ところ */
    const GOLD_STOP = -4.2;               /* 黄金の 宝箱の 前で 止まる ところ */
    const STOP_SEC = 10;                  /* 時の魔法で 止まる びょう数 */
    const DARK_FROM = 7;                  /* この ステージから 音楽が かわる */

    const STORE = 'keisan-quest-v1';
    let saved;
    try { saved = L.sanitize(JSON.parse(localStorage.getItem(STORE))); } catch (e) { saved = L.sanitize(null); }
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) { /* のこせなくても あそべる */ } };

    /* ---------- じゅんび ---------- */
    const loading = p => { $('loadText').textContent = `じゅんび中… ${Math.round(p * 100)}%`; };
    let world;
    try {
        await W.loadBase(loading);
        world = W.createWorld($('world'), { lite: saved.lite });
    } catch (e) {
        console.error(e);
        $('loadText').textContent = location.protocol === 'file:'
            ? 'ファイルを 直接 ひらくと 動きません。インターネットの アドレスから ひらいてください。'
            : 'うまく 読みこめませんでした。もういちど ひらきなおしてください。';
        return;
    }

    /* ---------- 画面 ---------- */
    let scr = 'load';
    function setScreen(s) { scr = s; document.body.dataset.scr = s; const e = $(s); if (e && e.classList.contains('sheet')) e.scrollTop = 0; }

    const nice = s => s.replace(/-/g, '−');
    const spaced = s => nice(s).replace(/([+−×=])/g, ' $1 ');

    /* ======================================================================
       はじめの 画面
       ====================================================================== */
    let game = 'story';                   /* 'story' ／ 'free' */
    let pick1 = 'knight';                 /* ストーリーの さいしょの 1人を えらんで いる ところ */
    const story = () => saved.story;
    const heroNow = () => game === 'free' ? saved.hero : story().hero || pick1;
    const isLocked = id => game === 'story' && !!story().hero && !story().team[id];
    const lookOf = () => Object.fromEntries(L.CHARS.map(c => [c.id, { items: game === 'story' && story().team[c.id] || [], locked: isLocked(c.id) }]));
    const rateText = (c, n) => c.rate ? `${Math.round(c.rate[n] * 100)}%で 出る` : `${c.recharge[n]}問 正解で ふっかつ`;

    function refreshMenu() {
        const c = L.charById(heroNow()), st = story(), isStory = game === 'story', fresh = isStory && !st.hero;
        document.querySelectorAll('#gameSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === game));
        document.querySelectorAll('#heroTabs button').forEach(b => {
            const lock = isLocked(b.dataset.id);
            b.setAttribute('aria-pressed', b.dataset.id === c.id);
            b.disabled = lock;
            b.textContent = lock ? '？' : L.charById(b.dataset.id).name;
        });
        const items = isStory && st.team[c.id] || [];
        $('heroName').textContent = c.name;
        $('heroRate').textContent = rateText(c, items.length);
        $('heroText').textContent = c.text;
        $('heroSp').textContent = `必殺技「${c.special}」`;
        $('heroSpText').textContent = c.specialText;
        $('modeSeg').hidden = isStory;
        $('storyBtns').hidden = !isStory;
        $('keepBtn').disabled = $('bookBtn').disabled = fresh;
        document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === saved.mode));
        $('startBtn').textContent = !isStory ? 'この 子で スタート！' : fresh ? 'この 子と たびに 出る！' : 'ステージを えらぶ';
        const m = L.modeById(saved.mode), best = saved.best[m.id];
        $('bestLine').textContent = isStory
            ? fresh ? 'がいこつ大王から 黄金の 宝物を とりかえそう！' : `クリア ${st.cleared}/10　宝物 ${st.treasures.length}/20　アイテム ${Object.values(st.team).flat().length}/12`
            : '1回きりの ぼうけん。仲間も アイテムも どんどん 出るよ' + (best ? `　さいこう ${best}問` : '');
        $('liteBtn').textContent = `がめん：${saved.lite ? 'かるい' : 'ふつう'}`;
    }
    function refreshSound() {
        document.querySelectorAll('.snd').forEach(b => {
            const v = SND.on[b.dataset.snd];
            b.textContent = `${b.dataset.snd === 'bgm' ? '音楽' : '効果音'}：${v ? 'オン' : 'オフ'}`;
            b.setAttribute('aria-pressed', v);
        });
    }
    function chooseHero(id) {
        if (!id || isLocked(id)) return;
        if (game === 'free') saved.hero = id;
        else if (story().hero) story().hero = id;
        else pick1 = id;
        save();
        world.pickHero(id, true);
        SND.sfx('click');
        refreshMenu();
    }
    for (const c of L.CHARS) {
        const b = el('button', '', c.name);
        b.dataset.id = c.id; b.style.setProperty('--c', c.color);
        b.addEventListener('click', () => chooseHero(c.id));
        $('heroTabs').appendChild(b);
    }
    for (const [id, name] of [['story', 'ストーリー'], ['free', 'じゆうモード']]) {
        const b = el('button', '', name);
        b.dataset.id = id;
        b.addEventListener('click', () => { game = id; SND.sfx('click'); showLineup(); refreshMenu(); fitStage(); });
        $('gameSeg').appendChild(b);
    }
    for (const m of L.MODES) {
        const b = el('button', '', m.name);
        b.dataset.id = m.id;
        b.addEventListener('click', () => { saved.mode = m.id; save(); SND.sfx('click'); refreshMenu(); });
        $('modeSeg').appendChild(b);
    }
    document.querySelectorAll('.snd').forEach(b => b.addEventListener('click', () => {
        SND.set(b.dataset.snd, !SND.on[b.dataset.snd]);
        refreshSound();
    }));
    $('liteBtn').addEventListener('click', () => { saved.lite = !saved.lite; save(); world.setLite(saved.lite); refreshMenu(); });
    const friendsNow = () => game === 'story' ? story().friends : [];
    const showLineup = () => world.showMenu(heroNow(), lookOf(), friendsNow());
    const fitStage = () => world.setStage($('stage').getBoundingClientRect());

    function toMenu() {
        R = null;
        setScreen('menu');
        world.setTheme(0);
        showLineup();
        refreshMenu();
        fitStage();
        SND.bgm('bgm-menu');
        /* とくべつな 仲間は 読みこめたら 出て くる */
        if (story().friends.some(id => !world.friends[id])) world.loadFriends(story().friends).then(() => { if (scr === 'menu') showLineup(); }).catch(() => {});
    }

    /* ---------- ステージを えらぶ ---------- */
    const STAGE_COLOR = ['#5fb544', '#e8a33a', '#4b9fd0', '#d0782a', '#c4562e', '#8a5a94', '#34508c', '#4f6b62', '#5a4038', '#74204e'];
    const canFast = () => story().cleared >= L.STAGES.length, paceNow = () => L.paceById(canFast() ? saved.pace : 'normal');
    for (const x of L.PACES) {
        const b = el('button', '', x.name);
        b.dataset.id = x.id;
        b.addEventListener('click', () => { saved.pace = x.id; save(); SND.sfx('click'); refreshPace(); });
        $('paceSeg').append(b);
    }
    function refreshPace() {
        $('paceSeg').hidden = !canFast();
        for (const b of $('paceSeg').children) b.setAttribute('aria-pressed', b.dataset.id === paceNow().id);
        $('paceMsg').textContent = canFast() ? paceNow().text : 'ステージ10まで クリアすると「はやい モード」が ひらくよ';
    }
    function openMap(msg) {
        const st = story(), list = $('stages');
        refreshPace();
        list.textContent = '';
        $('mapMsg').textContent = msg || (st.cleared >= 10 ? 'ぜんぶ クリア！ 何回でも あそべるよ' : 'クリアした ステージは 何回でも あそべるよ');
        L.STAGES.forEach((s, i) => {
            const n = i + 1, open = n <= st.cleared + 1;
            const b = el('button', 'stage' + (n === st.cleared + 1 ? ' next' : ''));
            b.disabled = !open; b.style.setProperty('--c', STAGE_COLOR[i]);
            b.append(el('b', '', String(n)), el('span', '', open ? s.name : 'まだ 行けない'));
            const t = el('i');
            if (st.crowns.includes(n)) t.append(pic('assets/crown.png', 'ノーミス クリア'));
            for (const x of s.treasure) if (st.treasures.includes(x)) t.append(pic(`assets/treasures/${x}.png`, L.TREASURES[x]));
            if (!t.children.length) t.textContent = open ? 'ちょうせん！' : '';
            b.append(t);
            b.addEventListener('click', () => startStory(n));
            list.append(b);
        });
        setScreen('map');
        const next = list.querySelector('.next');
        if (next) next.scrollIntoView({ block: 'nearest' });
    }

    /* ---------- 図鑑 ---------- */
    function openBook() {
        const st = story(), a = $('bookT'), b = $('bookM');
        a.textContent = b.textContent = '';
        $('bookN').textContent = `${st.treasures.length}/${L.TREASURE_IDS.length}`;
        L.STAGES.forEach((s, i) => s.treasure.forEach(x => {
            const got = st.treasures.includes(x), d = el('div', got ? 'got' : '');
            d.append(got ? pic(`assets/treasures/${x}.png`) : el('b', '', '？'), el('span', '', got ? L.TREASURES[x] : `ステージ${i + 1}`));
            a.append(d);
        }));
        for (const c of L.CHARS) {
            const it = st.team[c.id], d = el('div', it ? 'got' : '');
            d.style.setProperty('--c', c.color);
            d.append(el('b', '', it ? c.name : '？？？'));
            for (const k of L.ITEM_KINDS) d.append(el('span', it && it.includes(k) ? 'has' : '', it && it.includes(k) ? c.items[k] : '？'));
            d.append(el('small', '', it ? `いつもの技：${rateText(c, it.length)}` : 'まだ 会って いない 仲間'));
            b.append(d);
        }
        for (const f of L.FRIENDS) {
            const has = st.friends.includes(f.id), d = el('div', has ? 'got' : '');
            d.style.setProperty('--c', f.color);
            d.append(el('b', '', has ? f.name : '？？？'), el('span', has ? 'has' : '', has ? f.skill : '？'), el('small', '', has ? f.text : 'はやい モードで 会えるかも…？'));
            b.append(d);
        }
        setScreen('book');
    }

    /* ---------- 合言葉 ---------- */
    const groups = (box, text) => { box.textContent = ''; for (let i = 0; i < 12; i += 4) box.append(el('span', '', (text.slice(i, i + 4) + '＿＿＿＿').slice(0, 4))); };
    let passFrom = 'menu', typed = '', found = null;
    function openPass() {
        passFrom = scr;
        groups($('passWord'), L.encodeStory(story()));
        setScreen('pass');
    }
    function openEnter() { typed = ''; refreshEnter(); setScreen('enter'); }
    function refreshEnter() {
        groups($('typed'), typed);
        found = typed.length === 12 ? L.decodeStory(typed) : null;
        const m = $('enterMsg');
        m.className = typed.length === 12 && !found ? 'ng' : '';
        m.textContent = found
            ? `クリア ${found.cleared}/10・宝物 ${found.treasures.length}こ・仲間 ${Object.keys(found.team).length + found.friends.length}人・アイテム ${Object.values(found.team).flat().length}こ。${story().hero ? '今の きろくは 入れかわるよ。' : ''}`
            : typed.length === 12 ? 'ちがう 字が あるみたい。ノートと 見くらべて みよう' : `あと ${12 - typed.length}字`;
        $('enterOk').disabled = !found;
    }
    for (const ch of L.KANA) {
        const b = el('button', '', ch);
        b.addEventListener('click', () => { if (typed.length < 12) { typed += ch; SND.sfx('click', { volume: 0.5 }); refreshEnter(); } });
        $('kana').append(b);
        if (ch === 'よ' || ch === 'ん' || ch === 'ど') for (let i = 0; i < 2; i++) $('kana').append(el('i'));
    }
    $('delBtn').addEventListener('click', () => { typed = typed.slice(0, -1); refreshEnter(); });
    $('enterOk').addEventListener('click', () => {
        if (!found) return;
        saved.story = found; save();
        SND.sfx('levelUp');
        toMenu();
    });

    $('bookBtn').addEventListener('click', openBook);
    $('keepBtn').addEventListener('click', openPass);
    $('rKeep').addEventListener('click', openPass);
    $('enterBtn').addEventListener('click', openEnter);
    $('passBack').addEventListener('click', () => passFrom === 'result' ? setScreen('result') : toMenu());
    for (const id of ['mapBack', 'bookBack', 'enterBack']) $(id).addEventListener('click', toMenu);

    /* ======================================================================
       あそぶ
       ====================================================================== */
    let R = null;
    let again = () => {};
    function begin(opts, members) {
        R = Object.assign({
            deck: L.createDeck(null, opts.stage), party: L.createParty(members, null, opts.friends), king: 0, lives: L.LIVES,
            made: 0, passed: 0, own: 0, helped: 0, combo: 0, maxCombo: 0, points: 0, chests: 0, wrongs: [], got: [],
            countN: -1, countT: 0, stepT: 0, phase: 'count', endT: 0, stopT: 0, cleared: false, bossLeft: L.BOSS_GATES, wait: 0, treasure: null,
        }, opts);
        timers = []; notes = []; noteT = 0;
        world.startRun(R.party.members, R.party.friends);
        world.setLane(-1);
        world.gates.forEach((g, i) => spawn(g, -GAP * (i + 1)));
        ['praise', 'miss', 'toast'].forEach(id => $(id).getAnimations().forEach(a => a.cancel()));
        $('hud').classList.remove('boss');
        $('stopBar').hidden = true;
        setScreen('play');
        buildTeam(); updateHud(); showQuestion();
        SND.bgm(R.stage >= DARK_FROM ? 'bgm-dark' : 'bgm-run');
    }
    function startFree() {
        again = startFree;
        world.setTheme(0);
        const mode = L.modeById(saved.mode);
        begin({ mode, stage: 0, sec: L.GATE_SEC, join: L.JOIN.free, item: L.ITEM.free, road: mode.gates }, [{ id: saved.hero }]);
    }
    let busy = false;
    async function startStory(n) {
        if (busy) return;
        busy = true;
        again = () => startStory(n);
        loading(0); setScreen('load');
        try {
            await world.loadTheme(n, loading);
            /* はやい モードでは とちゅうで 会うかも しれないので、2人とも 読みこんで おく */
            await world.loadFriends(paceNow().sec < L.GATE_SEC ? L.FRIENDS.map(f => f.id) : story().friends);
            world.setTheme(n);
        } catch (e) {
            console.error(e);
            openMap('うまく 読みこめませんでした。もういちど えらんでね');
            return;
        } finally { busy = false; }
        const st = story(), ids = [st.hero, ...Object.keys(st.team).filter(id => id !== st.hero)];
        const pace = paceNow();
        begin({ mode: null, stage: n, sec: pace.sec, join: pace.rate, item: pace.rate, special: pace.sec < L.GATE_SEC, friends: st.friends, road: L.ROAD_GATES }, ids.map(id => ({ id, items: st.team[id] })));
        world.warmUp();
        toast(`ステージ${n}　${L.STAGES[n - 1].name}${pace.sec < L.GATE_SEC ? '　' + pace.name : ''}`, 2400);
    }
    function spawn(g, z) {
        if (R.made >= R.road) {
            world.hideGate(g);
            if (R.made === R.road) { R.made++; if (!R.stage) world.placeChest(world.gold, z); }
            return;
        }
        R.made++;
        world.assignGate(g, R.deck.next(), z);
    }
    function nearest() {
        let b = null;
        for (const g of world.gates) if (g.active && !g.resolved && (!b || g.z > b.z)) b = g;
        return b;
    }

    /* ---------- 表示 ---------- */
    /** 仲間の 札（ゲージが まんたんに なると 必殺技の ボタンに なる） */
    function buildTeam() {
        const t = $('team');
        t.textContent = '';
        R.party.members.forEach((m, i) => {
            const c = L.charById(m.id), b = el('button');
            b.dataset.id = m.id; b.style.setProperty('--c', c.color);
            b.append(el('i'), el('b'), el('small'));
            b.addEventListener('click', () => useSpecial(m.id));
            t.append(b);
        });
        t.dataset.n = R.party.members.length;
    }
    function updateHud() {
        const h = $('hearts');
        if (!h.children.length) for (let i = 0; i < L.LIVES; i++) h.append(pic('assets/heart.png'));
        [...h.children].forEach((im, i) => im.classList.toggle('off', i >= R.lives));
        h.setAttribute('aria-label', `ハート ${R.lives}こ`);
        const inBoss = R.phase === 'bossIn' || R.phase === 'boss', fin = R.road !== Infinity, left = R.road - R.passed;
        $('goal').firstElementChild.style.transform = `scaleX(${inBoss ? R.bossLeft / L.BOSS_GATES : fin ? Math.min(1, R.passed / R.road) : 0})`;
        $('goal').lastElementChild.textContent = inBoss ? `ボス あと ${R.bossLeft}問`
            : !fin ? `${R.passed}問 すすんだ`
            : left > 0 ? `${R.stage ? 'ボス' : '宝物'}まで あと ${left}問` : R.stage ? 'ボスが 来る…！' : '宝物は もうすぐ！';
        $('kingBar').hidden = R.king <= 0;
        $('kingBar').textContent = `大王タイム あと${R.king}問　ゲージ 3ばい`;
        for (const b of $('team').children) {
            const c = L.charById(b.dataset.id), m = R.party.get(c.id), full = R.party.ready(c.id);
            b.classList.toggle('full', full);
            b.setAttribute('aria-disabled', !full);
            b.children[0].style.transform = `scaleX(${m.gauge / L.GAUGE_MAX})`;
            b.children[1].textContent = full ? c.special : c.name;
            b.children[2].textContent = full ? '必殺技！' : R.party.wall && c.id === 'bear' ? 'かべ はった！' : `あと${L.GAUGE_MAX - m.gauge}`;
        }
    }
    function setButton(b, text, on) {
        b.querySelector('b').textContent = nice(text);
        b.classList.toggle('long', text.length > 6);
        b.classList.toggle('on', on);
    }
    function board(cls, tag, a, b) {
        $('board').className = cls; $('tag').textContent = tag; $('q1').textContent = a; $('q2').textContent = b;
    }
    function showQuestion() {
        const g = nearest(), q = g && g.q;
        if (q) {
            const boss = R.phase === 'boss';
            board(boss ? 'bossq' : q.review ? 'review' : q.tier === 'hard' ? 'gold' : '',
                boss ? 'まちがえたら 負け！' : q.review ? 'もういちど！' : q.tier === 'hard' ? '金の 問題！ ポイント 2ばい' : '',
                spaced(q.lines[0]), spaced(q.lines[1]));
        } else if (R.phase === 'run' && !R.stage) board('gold', '', '黄金の 宝物が', '見えて きた！');
        else if (R.phase === 'run') board('bossq', '', 'なにかが', '近づいて くる…！');
        updateButtons();
    }
    function updateButtons() {
        const g = nearest(), lane = world.party.lane;
        $('ctrl').style.visibility = g ? '' : 'hidden';
        setButton($('btnL'), g ? g.q.options[0] : '', !!g && lane === 0);
        setButton($('btnR'), g ? g.q.options[1] : '', !!g && lane === 1);
    }
    function pop(text, sub) {
        const p = $('praise');
        p.firstElementChild.textContent = text; p.lastElementChild.textContent = sub || '';
        p.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.18 },
            { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(1)' }], { duration: 950, easing: 'ease-out' });
    }
    /* だいじな お知らせ（仲間・アイテム）は 1つずつ じゅんばんに。ふつうの お知らせは その あいだ 出さない */
    let notes = [], noteT = 0;
    function drawToast(text, ms, big) {
        const e = $('toast');
        e.textContent = text; e.classList.toggle('big', !!big);
        e.getAnimations().forEach(a => a.cancel());
        e.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], { duration: ms });
    }
    function toast(text, ms) { if (noteT <= 0 && !notes.length) drawToast(text, ms || 2400); }
    function note(text) { notes.push(text); }
    function tickNotes(dt) {
        if (noteT > 0) { noteT -= dt; return; }
        if (notes.length) { noteT = 3; drawToast(notes.shift(), 3000, true); }
    }
    /** 正しい 式と 答えを 見せる（まちがえた とき・仲間が 助けた とき） */
    function showAnswer(q, title, ms) {
        const e = $('miss');
        e.children[0].textContent = title;
        e.children[1].textContent = spaced(q.explain[0]);
        e.children[2].textContent = q.explain[1] ? spaced(q.explain[1]) : '';
        e.animate([{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: ms || 3200 });
    }
    const flash = (id, peak, ms) => $(id).animate([{ opacity: peak }, { opacity: 0 }], { duration: ms });

    /* ---------- うごかす ---------- */
    const canAct = () => scr === 'play' && !!R && (R.phase === 'run' || R.phase === 'boss');
    function choose(k) {
        if (!(canAct() || scr === 'play' && R && R.phase === 'count') || !nearest()) return;
        if (world.party.lane !== k) SND.sfx('click', { volume: 0.5 });
        world.setLane(k);
        updateButtons();
    }

    /* ---------- 必殺技 ---------- */
    function useSpecial(id) {
        const g = nearest();
        if (!canAct() || !g || !R.party.ready(id)) return;
        /* もう 答えが 出る とちゅう・おなじ ききめが 出て いる ときは つかわせない（むだに しない） */
        if (g.busy) return;
        if (id === 'archer' && (g.hinted || g.aimed)) return toast('まちがいは もう わかって いるよ');
        if (id === 'mage' && R.stopT > 0) return;
        if (id === 'bear' && R.party.wall) return toast('かべは もう はって あるよ');
        R.party.spend(id);
        world.skill(id);
        flash('flash', 0.8, 600);
        pop(L.charById(id).special + '！');
        if (id === 'knight') {
            g.busy = g.acted = g.cut = true;
            SND.sfx('swordHit');
            world.showSlash();
            later(0.4, () => cut(g));
        } else if (id === 'mage') {
            SND.sfx('spellCast');
            R.stopT = STOP_SEC; world.setMoving(false);
        } else if (id === 'archer') {
            g.acted = g.aimed = true;
            later(0.3, () => aim(g));
        } else {
            SND.sfx('shieldOn');
            R.party.wall = true; world.setWall(true);
        }
        updateHud();
    }
    function cut(g) {
        if (g.resolved) return;
        SND.sfx('glassBreak');
        world.breakPanel(g, 0); world.breakPanel(g, 1);
        helped(g, '剣士が 切った！ 正しくは');
    }
    /** まちがいの パネルを うちぬく */
    function aim(g) {
        SND.sfx('bowTwang');
        const bad = 1 - g.q.correct;
        world.shoot('archer', 'archer', g, bad, 0.6, () => {
            SND.sfx('arrowHit');
            if (!g.resolved) { world.breakPanel(g, bad); g.hinted = true; }
        });
    }
    function endStop() {
        if (R.stopT <= 0) return;
        R.stopT = 0; $('stopBar').hidden = true;
        if (R.phase === 'run') world.setMoving(true);
    }

    /* ---------- はんてい ---------- */
    /** 1問 おわり（正解・助けて もらった・ミスの どれでも） */
    function finishGate(g) {
        g.resolved = true;
        endStop();
        if (R.king > 0) R.king--;
        R.passed++;
        if (R.phase === 'boss') { R.bossLeft--; R.wait = 1.7; }
        world.setLane(-1);
        rollLuck();
    }
    /** 技で 問題を かたづけた */
    function helped(g, title) {
        finishGate(g);
        R.helped++;
        showAnswer(g.q, title);
        if (R.phase === 'boss') hitBoss();
        updateHud(); showQuestion();
    }
    /** 仲間と アイテムの くじ（すすんだ 問題ごとに 1回ずつ） */
    function rollLuck() {
        const id = R.party.tryJoin(R.join, R.special);
        if (id) {
            R.party.join(id);
            const sp = L.FRIENDS.find(f => f.id === id);
            if (!sp) world.setLook(id, []);
            world.addToParty(id, R.phase === 'boss' ? -10 : -24);
            if (R.stage) { if (sp) story().friends.push(id); else story().team[id] = []; save(); }
            buildTeam();
            const c = L.personById(id);
            SND.sfx('levelUp');
            R.got.push(`${c.name}が 仲間に なった`);
            note(sp ? `なんと！ ${c.name}が 仲間に なった！ 技は「${c.skill}」` : `${c.name}が 仲間に なった！ 必殺技は「${c.special}」`);
        }
        const it = R.party.tryItem(R.item);
        if (it) gotItem(it, '');
    }
    function gotItem(it, from) {
        const m = R.party.get(it.id);
        world.setLook(it.id, m.items);
        if (R.stage) { story().team[it.id] = L.ITEM_KINDS.filter(k => m.items.includes(k)); save(); }
        SND.sfx('unlock', { delay: 0.3 });
        const c = L.charById(it.id);
        R.got.push(`${c.name}の「${it.name}」`);
        note(`${from}${c.name}の「${it.name}」を 手に 入れた！ いつもの技が パワーアップ`);
    }
    /** がいこつ魔法使い・がいこつ大王の 技（つぎの 問題が 見えた すぐ あと。考えはじめる 前に） */
    function tryFriends(g) {
        if (g.met) return;
        g.met = true;
        if (R.king <= 0 && R.party.friendSkill('king')) {
            R.king = L.KING_GATES;
            world.cheer('king'); SND.sfx('levelUp');
            flash('flash', 0.8, 700);
            toast('大王「ワシに ついて こい！」 正解で ゲージ 3ばい！');
            updateHud();
        }
        /* ステージ1は もう やさしいので 出さない */
        if (R.stage > 1 && R.party.friendSkill('skmage')) {
            g.busy = g.acted = true; g.power = null;
            world.skill('skmage'); SND.sfx('spellCast', { volume: 0.7 });
            toast('がいこつ魔法使いの いたずら！ 問題が かわった！');
            later(0.25, () => {
                SND.sfx('magicMissile');
                world.shoot('mage', 'skmage', g, -1, 0.45, () => {
                    if (g.resolved) return;
                    world.assignGate(g, L.stageQuestion(Math.random, 1, true), g.z);
                    g.met = g.acted = true; g.power = null;
                    world.burst(-2, 1.6, g.z, 20, [0xc58bff, 0xffffff, 0x9c2f55], 1.1);
                    world.burst(2, 1.6, g.z, 20, [0xc58bff, 0xffffff, 0x9c2f55], 1.1);
                    SND.sfx('glassBreak', { volume: 0.5 });
                    world.setLane(-1);
                    showQuestion();
                });
            });
        }
    }
    /** 魔法使い・弓使いの いつもの 技（パネルが 来る 前） */
    function tryPower(g) {
        if (g.power === undefined && g.z >= MAGE_AT) g.power = R.party.before();
        if (g.acted) return;
        if (g.power === 'mage') {
            g.acted = g.busy = true;
            world.skill('mage'); SND.sfx('spellCast', { volume: 0.7 });
            toast('魔法使いの まほうの たま！');
            later(0.45, () => {
                SND.sfx('magicMissile');
                world.shoot('mage', 'mage', g, -1, 0.7, () => {
                    if (g.resolved) return;
                    SND.sfx('glassBreak');
                    world.breakPanel(g, 0); world.breakPanel(g, 1);
                    helped(g, '魔法使いが 答えたよ');
                });
            });
        } else if (g.power === 'archer' && g.z >= ARCHER_AT) {
            g.acted = g.aimed = true;
            world.skill('archer');
            toast('弓使いの ねらいうち！ まちがいを うちぬいた');
            later(0.35, () => aim(g));
        }
    }
    function resolve(g) {
        if (g.cut) return cut(g);         /* 一刀両断を 出した すぐ あとに パネルが 来た */
        const q = g.q, lane = world.party.lane, ok = lane === q.correct, boss = R.phase === 'boss', kingOn = R.king > 0;
        finishGate(g);
        world.markGate(g);
        if (ok) {
            SND.sfx('crateBreak', { volume: 0.55 }); SND.sfx('dingCorrect', { volume: 0.8 });
            world.burst(lane ? 2 : -2, 1.4, 0, 16, [0xf55bb5, 0xffffff, 0xffd23c], 1);
            R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo);
            pop(q.review ? 'おぼえたね！' : L.praiseOf(R.combo), R.combo >= 2 ? `${R.combo} れんぞく！` : '');
            if (R.combo % 5 === 0) flash('flash', 0.6, 500);
            /* ゲージは 弓使いの ヒントで 正解した ときも たまる（自分で えらんで いるので） */
            const r = R.party.onCorrect(kingOn ? L.KING_GAUGE : 1);
            if (r.back) { SND.sfx('heal', { volume: 0.6 }); toast('くま戦士の 守りが ふっかつ！'); }
            if (r.full.length) { SND.sfx('unlock'); toast(`必殺技が たまった！ ${r.full.map(id => L.charById(id).name).join('・')}`); }
            if (g.hinted) R.helped++;
            else {
                R.own++;
                R.points += q.tier === 'hard' ? 2 : 1;
                if (!boss && R.points >= L.CHEST_NEED && !world.chest.active) {
                    R.points -= L.CHEST_NEED;
                    world.placeChest(world.chest, -GAP * 0.45);
                }
            }
            if (boss) hitBoss();
        } else {
            const by = R.party.onMiss(!!g.acted, boss);
            const title = lane < 0 ? 'えらんで いなかったよ。正しくは' : '正しくは';
            R.deck.miss(q); R.wrongs.push(q);
            if (by) {
                R.helped++;
                showAnswer(q, title);
                if (by === 'knight') {
                    world.skill('knight'); world.showSlash(); SND.sfx('swordHit');
                    if (lane >= 0) world.breakPanel(g, lane);
                    toast('剣士が パネルを 切って つきやぶった！');
                } else {
                    world.skill('bear'); world.setWall(R.party.wall); world.showGuard(); SND.sfx('shieldOn'); SND.sfx('block', { delay: 0.05 });
                    toast(by === 'wall' ? '鉄のかべが 守った！' : 'くま戦士が 守ってくれた！');
                }
                if (boss) { R.wait = 3; hitBoss(); }
            } else {
                R.combo = 0;
                R.lives = boss ? 0 : R.lives - 1;
                SND.sfx('bonk'); world.crash(); flash('redflash', 1, 700);
                showAnswer(q, title);
                if (boss) { world.bossDo('attack'); R.bossLeft++; }
                if (R.lives <= 0) { R.lostTo = boss; R.phase = 'over'; R.endT = 3.2; SND.bgm(null); SND.jingle('game_over'); }
            }
        }
        updateHud(); showQuestion();
    }
    function takeChest() {
        world.openChest(world.chest);
        SND.sfx('chestOpen'); SND.jingle('treasure');
        const got = R.party.openChest(R.lives, !!R.stage);
        R.chests++;
        if (got.type === 'heart') { R.lives++; SND.sfx('heal', { delay: 0.3 }); toast('宝箱から ハートが 出た！ ハート +1'); }
        else if (got.type === 'gauge') { R.party.addGauge(got.n); SND.sfx('unlock', { delay: 0.3 }); toast(`宝箱の 力で 必殺技の ゲージが ${got.n}問分 たまった！`); }
        else if (got.type === 'item') gotItem(got, '宝箱から ');
        else { SND.sfx('coin', { delay: 0.3 }); toast('宝箱は キラキラの 金貨で いっぱい！'); }
        updateHud();
    }

    /* ---------- ボス戦 ---------- */
    function meetBoss() {
        R.phase = 'bossIn'; R.wait = 3;
        world.setMoving(false);
        world.placeBoss(R.stage);
        $('hud').classList.add('boss');
        SND.bgm('bgm-boss'); SND.sfx('bonk');
        const name = L.STAGES[R.stage - 1].boss;
        board('bossq', '', `${name}が`, 'あらわれた！');
        $('ctrl').style.visibility = 'hidden';
        toast('5問 正解で 勝ち！ 1回でも まちがえたら 負けだよ', 3000);
        updateHud();
    }
    function bossAsk() {
        const g = world.gates.find(x => !x.active) || world.gates.find(x => x.resolved);
        world.assignGate(g, R.deck.next(true), world.BOSS_PANEL_Z);
        g.power = null;                   /* いつもの 技は 出ない */
        world.bossDo('cast'); SND.sfx('spellCast', { volume: 0.5 });
        showQuestion();
    }
    function hitBoss() {
        if (R.bossLeft > 0) { world.bossDo('hit'); return; }
        R.phase = 'win'; R.wait = 2.6;
        world.bossDie(); SND.sfx('crateBreak'); SND.bgm(null);
        flash('flash', 1, 900);
        board('gold', '', `${L.STAGES[R.stage - 1].boss}を`, 'たおした！');
        if (R.stage === 10) world.setLight(1);        /* 大王を たおすと 空が はれる */
    }

    /* ゲームの 時計で まつ（ひとやすみ中は 止まる） */
    let timers = [];
    function later(sec, fn) { timers.push({ t: sec, fn }); }
    function tickTimers(dt) {
        const run = R;
        for (const x of timers) x.t -= dt;
        const due = timers.filter(x => x.t <= 0);
        if (due.length) { timers = timers.filter(x => x.t > 0); due.forEach(x => { if (run === R) x.fn(); }); }
    }

    /* ---------- まいフレーム ---------- */
    function countDown(dt) {
        R.countT += dt;
        const n = Math.floor(R.countT / 0.8);
        if (n !== R.countN) {
            R.countN = n;
            const c = $('count');
            c.textContent = ['3', '2', '1', 'GO!'][n] || '';
            if (n < 4) c.animate([{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.25 }, { opacity: 0 }], { duration: 780 });
            SND.sfx(n < 3 ? 'countdown' : 'countdownGo');
            if (n >= 3) R.phase = 'run';
        }
        world.step(dt, 0);
    }
    function steps(dt) {
        R.stepT += dt;
        if (R.stepT > 0.36) { R.stepT = 0; SND.sfx('stepStone', { volume: 0.28 }); }
    }
    /** 時の魔法：止まって いる あいだは true */
    function stopped(dt) {
        if (R.stopT <= 0) return false;
        R.stopT -= dt;
        if (R.stopT <= 0) { R.stopT = 0.001; endStop(); return false; }
        $('stopBar').hidden = false;
        $('stopSec').textContent = `時間が 止まって いるよ　${Math.ceil(R.stopT)}`;
        world.step(dt, 0, 0);
        return true;
    }
    function reachGold(dt) {
        if (!world.gold.active || world.gold.z < GOLD_STOP) return;
        R.phase = 'goal'; R.endT = 4.6; R.cleared = true;
        world.openChest(world.gold);
        world.finish(true);
        SND.bgm(null); SND.jingle('victory'); SND.sfx('chestOpen');
        flash('flash', 1, 1200);
        if (R.stage) {
            R.first = story().cleared < R.stage;
            R.noMiss = !R.wrongs.length;
            R.treasure = L.clearStage(story(), R.stage, R.noMiss);
            save();
            board('gold', '', R.treasure ? L.TREASURES[R.treasure] : '金貨の 山', 'を 手に 入れた！');
        } else board('gold', '', '黄金の 宝物を', '手に 入れた！');
    }
    function update(dt) {
        if (!R || scr !== 'play') { world.step(dt, 0); return; }
        if (R.phase === 'count') { countDown(dt); return; }
        tickTimers(dt); tickNotes(dt);
        if (R.phase === 'run') {
            if (stopped(dt)) return;
            world.step(dt, GAP / R.sec);
            steps(dt);
            const g = nearest();
            if (g) {
                if (R.stage) tryFriends(g);
                tryPower(g);
                if (!g.resolved && g.z >= -0.9) resolve(g);
            }
            if (R.phase !== 'run') return;
            for (const x of world.gates) if (!x.active && R.made <= R.road) {
                let min = 0;
                for (const o of world.gates) if (o.active) min = Math.min(min, o.z);
                spawn(x, min - GAP);
            }
            const c = world.chest;
            if (c.active && !c.opening && c.z >= -3.4) takeChest();
            if (R.stage && R.passed >= R.road && !nearest()) {
                R.wait += dt;
                if (R.wait > 2.2 && !(c.active && !c.opening)) meetBoss();
            }
            reachGold(dt);
            return;
        }
        if (R.phase === 'bossIn') {
            world.step(dt, 0, SPEED);
            R.wait -= dt;
            if (R.wait <= 0) { R.phase = 'boss'; bossAsk(); updateHud(); }
            return;
        }
        if (R.phase === 'boss') {
            if (stopped(dt)) return;
            const g = nearest();
            world.step(dt, 0, g ? -world.BOSS_PANEL_Z / R.sec : SPEED);
            if (g) { if (!g.resolved && g.z >= -0.9) resolve(g); }
            else if ((R.wait -= dt) <= 0) bossAsk();
            return;
        }
        if (R.phase === 'win') {
            R.wait -= dt;
            if (R.wait > 0) { world.step(dt, 0, SPEED); return; }
            if (world.boss) { world.removeBoss(); world.placeChest(world.gold, -20); world.setMoving(true); }
            world.step(dt, GAP / R.sec);
            steps(dt);
            reachGold(dt);
            return;
        }
        /* goal ／ over */
        world.step(dt, R.phase === 'over' && !R.lostTo ? SPEED * Math.max(0, Math.min(1, R.endT - 2.2)) : 0);
        const before = R.endT;
        R.endT -= dt;
        if (R.phase === 'goal' && Math.floor(before / 0.8) !== Math.floor(R.endT / 0.8)) world.burst(0, 2.2, world.gold.z, 30, [0xffd23c, 0xffe98a, 0xffffff], 1.4);
        if (R.phase === 'over' && before > 2.2 && R.endT <= 2.2) world.finish(false);
        if (R.endT <= 0) showResult();
    }

    /* ---------- おしまい ---------- */
    function showResult() {
        const n = R.stage;
        let lead, best = '';
        if (n) {
            const boss = L.STAGES[n - 1].boss;
            $('rTitle').textContent = R.cleared ? n === 10 && R.first ? '大王を たおした！' : `ステージ${n} クリア！` : R.lostTo ? 'ボスに やられた…' : 'おしまい！';
            lead = R.cleared
                ? n === 10 && R.first ? '空が はれて、黄金の 宝物が もどって きた！ 世界で いちばんの ぼうけん者だ！ ステージを えらぶ 画面に「はやい モード」が ひらいたよ！' : `${boss}に 勝った！`
                : R.lostTo ? `${boss}まで あと ${R.bossLeft}問で 勝てたよ。必殺技を ためて もういちど！` : `${R.passed}問めまで すすんだよ。もういちど ちょうせんしよう！`;
        } else {
            const old = saved.best[R.mode.id], isBest = R.own > old;
            if (isBest) { saved.best[R.mode.id] = R.own; save(); }
            $('rTitle').textContent = R.cleared ? '黄金の 宝物 ゲット！' : 'おしまい！';
            lead = R.cleared ? `${R.mode.name}コース クリア！ おめでとう！` : `${R.passed}問めまで すすんだよ。よく がんばったね！`;
            best = isBest ? 'さいこう きろく！' : old ? `さいこう ${old}問` : '';
        }
        $('rLead').textContent = lead;
        $('rOwn').textContent = R.own;
        $('rBest').textContent = best;
        const prize = $('rPrize');
        prize.textContent = '';
        if (R.treasure) prize.append(pic(`assets/treasures/${R.treasure}.png`), el('span', '', `「${L.TREASURES[R.treasure]}」が 図鑑に 入った！`));
        if (n && R.cleared && R.noMiss) prize.append(pic('assets/crown.png'), el('span', '', 'ノーミスの 王冠！'));
        prize.hidden = !prize.children.length;
        const ul = $('rStats');
        ul.textContent = '';
        /* 自由モードは たくさん 出るので 数だけ */
        const got = n || R.got.length < 4 ? R.got.map(x => `${x}！`) : [`仲間 ${R.party.members.length}人・アイテム ${R.party.members.flatMap(m => m.items).length}こに なったよ！`];
        for (const s of [...got, `仲間が 助けた ${R.helped}問・さいこう ${R.maxCombo}れんぞく`]) ul.append(el('li', '', s));
        const seen = new Set(), chips = $('rChips');
        chips.textContent = '';
        for (const q of R.wrongs) {
            if (seen.has(q.key)) continue;
            seen.add(q.key);
            for (const e of q.kind === 'compare' ? q.explain : [q.explain[0]]) chips.append(el('span', '', spaced(e)));
        }
        $('rReview').hidden = !seen.size;
        const goNext = n && R.cleared && n < 10;
        $('nextBtn').hidden = !goNext;
        $('againBtn').className = goNext ? 'sub' : 'start';
        $('rKeep').hidden = !n;
        $('menuBtn').textContent = n ? 'ステージを えらぶ' : 'はじめの 画面へ';
        resultStage = n;
        setScreen('result');
    }
    let resultStage = 0;

    /* ---------- ボタン・キー・なでる ---------- */
    $('startBtn').addEventListener('click', () => {
        if (game === 'free') return startFree();
        if (story().hero) return openMap();
        story().hero = pick1; story().team[pick1] = []; save();
        startStory(1);
    });
    $('againBtn').addEventListener('click', () => again());
    $('nextBtn').addEventListener('click', () => startStory(resultStage + 1));
    $('menuBtn').addEventListener('click', () => { const n = resultStage; toMenu(); if (n) openMap(); });
    $('quitBtn').addEventListener('click', toMenu);
    $('goBtn').addEventListener('click', endStop);
    /** ひとやすみ中は 文字の アニメーションも 止める */
    const hudAnims = () => ['praise', 'miss', 'toast', 'count'].flatMap(id => $(id).getAnimations());
    function pause() { if (scr === 'play') { setScreen('pause'); hudAnims().forEach(a => a.pause()); } }
    function resume() { if (scr === 'pause') { setScreen('play'); hudAnims().forEach(a => a.play()); } }
    $('pauseBtn').addEventListener('click', pause);
    $('resumeBtn').addEventListener('click', resume);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    /* スマホは たて画面だけ：よこに したら ひとやすみ（かくす 画面は style.css の #turn と おなじ 条件） */
    const sideways = matchMedia('(orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)');
    sideways.addEventListener('change', () => { if (sideways.matches) pause(); });
    $('btnL').addEventListener('pointerdown', () => choose(0));
    $('btnR').addEventListener('pointerdown', () => choose(1));
    $('btnL').addEventListener('click', () => choose(0));
    $('btnR').addEventListener('click', () => choose(1));
    addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'a') choose(0);
        else if (e.key === 'ArrowRight' || e.key === 'd') choose(1);
        else if (/^[1-4]$/.test(e.key) && scr === 'play' && R && !e.repeat) { const m = R.party.members[e.key - 1]; if (m) useSpecial(m.id); }
        else if (e.key === 'Escape') (scr === 'pause' ? resume : pause)();
    });
    let downX = null;
    $('world').addEventListener('pointerdown', e => {
        if (scr === 'menu') chooseHero(world.charAt(e.clientX, e.clientY));
        else if (scr === 'play') downX = e.clientX;
    });
    addEventListener('pointerup', e => {
        if (downX === null) return;
        const d = e.clientX - downX; downX = null;
        /* なでたら その むき、タップなら 画面の 左半分・右半分 */
        choose(Math.abs(d) > 24 ? (d > 0 ? 1 : 0) : (e.clientX > innerWidth / 2 ? 1 : 0));
    });
    addEventListener('resize', () => {
        if (scr === 'menu') fitStage();
        world.resize();
    });

    refreshSound();
    toMenu();
    world.warmUp();
    if (document.fonts && document.fonts.load) document.fonts.load('800 100px "M PLUS Rounded 1c"', '0123456789+−×()').then(() => {
        world.refreshGlyphs();
        if (scr === 'menu') fitStage();
    }).catch(() => {});

    let last = performance.now();
    function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (scr !== 'pause' && !sideways.matches) { update(dt); world.render(); }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    /* たしかめ用（自動プレイから つかう） */
    window.__quest = { get R() { return R; }, get scr() { return scr; }, saved, world, nearest, choose, useSpecial, startStory, startFree, toMenu, update, render: () => world.render() };
})();
