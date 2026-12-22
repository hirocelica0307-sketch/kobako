/* けいさんクエスト ── ゲームの すすみかた
   画面の きりかえ・パネルの はんてい・仲間の 力・宝箱・ゴールを あつかいます。
   見た目は world3d.js、出題と きまりは logic.js、音は sound.js。 */
(async function () {
    'use strict';
    const L = window.KeisanQuestLogic, W = window.KeisanQuestWorld, SND = window.KeisanQuestSound;
    const $ = id => document.getElementById(id);

    const GAP = 56;                       /* パネルと パネルの あいだ */
    const SPEED = GAP / L.GATE_SEC;       /* はやさ（さいごまで おなじ） */
    const MAGE_AT = -GAP * 0.62, ARCHER_AT = -GAP * 0.55;   /* 力を 出す ところ */
    const GOLD_STOP = -4.2;               /* 黄金の 宝箱の 前で 止まる ところ */

    const STORE = 'keisan-quest-v1';
    let saved;
    try { saved = L.sanitize(JSON.parse(localStorage.getItem(STORE))); } catch (e) { saved = L.sanitize(null); }
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) { /* のこせなくても あそべる */ } };

    /* ---------- じゅんび ---------- */
    let world;
    try {
        const models = await W.loadModels(p => { $('loadText').lastElementChild.textContent = Math.round(p * 100); });
        world = W.createWorld($('world'), models, { lite: saved.lite });
    } catch (e) {
        console.error(e);
        $('loadText').textContent = location.protocol === 'file:'
            ? 'ファイルを 直接 ひらくと 動きません。インターネットの アドレスから ひらいてください。'
            : 'うまく 読みこめませんでした。もういちど ひらきなおしてください。';
        return;
    }

    /* ---------- 画面 ---------- */
    let scr = 'load';
    function setScreen(s) { scr = s; document.body.dataset.scr = s; }

    const nice = s => s.replace(/-/g, '−');
    const spaced = s => nice(s).replace(/([+−×=])/g, ' $1 ');

    function refreshMenu() {
        const c = L.charById(saved.hero);
        document.querySelectorAll('#heroTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === c.id));
        $('heroName').textContent = c.name;
        $('heroSkill').textContent = `「${c.skill}」`;
        $('heroText').textContent = c.text;
        $('heroRate').textContent = c.rate ? `力が 出る わりあい ${Math.round(c.rate[0] * 100)}%　武器で パワーアップ` : `ふっかつまで ${c.recharge[0]}問　武器で パワーアップ`;
        document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === saved.mode));
        const m = L.modeById(saved.mode), best = saved.best[m.id];
        $('bestLine').textContent = (m.gates === Infinity ? 'ハートが なくなるまで つづくよ' : 'さいごまで 行くと 黄金の 宝物！') + (best ? `　さいこう ${best}問` : '');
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
        if (!id) return;
        saved.hero = id; save();
        world.pickHero(id, true);
        SND.sfx('click');
        refreshMenu();
    }
    for (const c of L.CHARS) {
        const b = document.createElement('button');
        b.dataset.id = c.id; b.textContent = c.name; b.style.setProperty('--c', c.color);
        b.addEventListener('click', () => chooseHero(c.id));
        $('heroTabs').appendChild(b);
    }
    for (const m of L.MODES) {
        const b = document.createElement('button');
        b.dataset.id = m.id; b.textContent = m.name;
        b.addEventListener('click', () => { saved.mode = m.id; save(); SND.sfx('click'); refreshMenu(); });
        $('modeSeg').appendChild(b);
    }
    document.querySelectorAll('.snd').forEach(b => b.addEventListener('click', () => {
        SND.set(b.dataset.snd, !SND.on[b.dataset.snd]);
        refreshSound();
    }));
    $('liteBtn').addEventListener('click', () => { saved.lite = !saved.lite; save(); world.setLite(saved.lite); refreshMenu(); });

    function toMenu() {
        setScreen('menu');
        world.setStage($('stage').getBoundingClientRect());
        world.showMenu(saved.hero);
        refreshMenu();
        SND.bgm('bgm-menu');
    }

    /* ======================================================================
       あそぶ
       ====================================================================== */
    let R = null;
    function startRun() {
        const mode = L.modeById(saved.mode);
        R = {
            mode, deck: L.createDeck(), party: L.createParty(saved.hero), lives: L.LIVES,
            made: 0, passed: 0, own: 0, helped: 0, combo: 0, maxCombo: 0, points: 0, chests: 0, wrongs: [],
            countT: 0, countN: -1, stepT: 0, phase: 'count', endT: 0, joining: null, cleared: false,
        };
        world.startRun(saved.hero);
        world.setLane(-1);
        world.gates.forEach((g, i) => spawn(g, -GAP * (i + 1)));
        $('praise').getAnimations().concat($('miss').getAnimations(), $('toast').getAnimations()).forEach(a => a.cancel());
        setScreen('play');
        updateHud(); showQuestion();
        SND.bgm('bgm-run');
    }
    function spawn(g, z) {
        if (R.made >= R.mode.gates) {
            world.hideGate(g);
            if (R.made === R.mode.gates) { R.made++; world.placeChest(world.gold, z); }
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
    function updateHud() {
        const h = $('hearts');
        if (!h.children.length) for (let i = 0; i < L.LIVES; i++) { const im = new Image(); im.src = 'assets/heart.png'; im.alt = ''; h.appendChild(im); }
        [...h.children].forEach((im, i) => im.classList.toggle('off', i >= R.lives));
        h.setAttribute('aria-label', `ハート ${R.lives}こ`);
        const fin = R.mode.gates !== Infinity, left = R.mode.gates - R.passed;
        $('goal').firstElementChild.style.transform = `scaleX(${fin ? R.passed / R.mode.gates : 0})`;
        $('goal').lastElementChild.textContent = fin ? (left > 0 ? `宝物まで あと ${left}問` : '宝物は もうすぐ！') : `${R.passed}問 すすんだ`;
        const t = $('team');
        t.textContent = '';
        const add = (text, cls, color) => {
            const s = document.createElement('span');
            s.textContent = text; s.className = cls || '';
            if (color) s.style.setProperty('--c', color);
            t.appendChild(s);
        };
        for (const m of R.party.members) {
            const c = L.charById(m.id);
            add(`${c.name} レベル${m.lv}${m.charge > 0 ? `（あと${m.charge}）` : ''}`, 'm' + (m.charge > 0 ? ' rest' : ''), c.color);
        }
        add(`宝箱まで ${Math.max(0, L.CHEST_NEED - R.points)}`);
    }
    function setButton(b, text, on) {
        b.querySelector('b').textContent = nice(text);
        b.classList.toggle('long', text.length > 6);
        b.classList.toggle('on', on);
    }
    function showQuestion() {
        const g = nearest(), b = $('board');
        const q = g && g.q;
        b.className = q ? (q.review ? 'review' : q.tier === 'hard' ? 'gold' : '') : 'gold';
        $('tag').textContent = q ? (q.review ? 'もういちど！' : q.tier === 'hard' ? '金の 問題！ ポイント 2ばい' : '') : '';
        $('q1').textContent = q ? spaced(q.lines[0]) : '黄金の 宝物が';
        $('q2').textContent = q ? spaced(q.lines[1]) : '見えて きた！';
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
    function toast(text, ms) {
        const el = $('toast');
        el.textContent = text;
        el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], { duration: ms || 2400 });
    }
    /** 正しい 式と 答えを 見せる（まちがえた とき・仲間が 助けた とき） */
    function showAnswer(q, title, ms) {
        const el = $('miss');
        el.children[0].textContent = title;
        el.children[1].textContent = spaced(q.explain[0]);
        el.children[2].textContent = q.explain[1] ? spaced(q.explain[1]) : '';
        el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }], { duration: ms || 3200 });
    }
    const flash = (id, peak, ms) => $(id).animate([{ opacity: peak }, { opacity: 0 }], { duration: ms });

    /* ---------- うごかす ---------- */
    function choose(k) {
        if (scr !== 'play' || !R || R.phase !== 'run' && R.phase !== 'count' || !nearest()) return;
        if (world.party.lane !== k) SND.sfx('click', { volume: 0.5 });
        world.setLane(k);
        updateButtons();
    }

    /* ---------- はんてい ---------- */
    function finishGate(g) {
        g.resolved = true;
        R.passed++;
        world.setLane(-1);
    }
    function helpedBy(id, q, title) {
        R.helped++;
        showAnswer(q, title);
    }
    /** 魔法使い・弓使いの 力（パネルが 来る 前） */
    function tryPower(g) {
        if (g.power === undefined && g.z >= MAGE_AT) g.power = R.party.before();
        if (g.acted) return;
        if (g.power === 'mage') {
            g.acted = true;
            world.skill('mage'); SND.sfx('spellCast', { volume: 0.7 });
            toast('魔法使いの まほうの たま！');
            setTimeoutGame(0.45, () => {
                SND.sfx('magicMissile');
                world.shoot('mage', 'mage', g, -1, 0.7, () => {
                    if (g.resolved) return;
                    SND.sfx('glassBreak');
                    world.breakPanel(g, 0); world.breakPanel(g, 1);
                    finishGate(g);
                    helpedBy('mage', g.q, '魔法使いが 答えたよ');
                    updateHud(); showQuestion();
                });
            });
        } else if (g.power === 'archer' && g.z >= ARCHER_AT) {
            g.acted = true;
            world.skill('archer');
            toast('弓使いの ねらいうち！ まちがいを うちぬいた');
            setTimeoutGame(0.35, () => {
                SND.sfx('bowTwang');
                const bad = 1 - g.q.correct;
                world.shoot('archer', 'archer', g, bad, 0.6, () => {
                    SND.sfx('arrowHit');
                    if (!g.resolved) { world.breakPanel(g, bad); g.hinted = true; }
                });
            });
        }
    }
    function resolve(g) {
        const q = g.q, lane = world.party.lane, ok = lane === q.correct, hinted = g.hinted;
        finishGate(g);
        world.markGate(g);
        if (ok) {
            SND.sfx('crateBreak', { volume: 0.55 }); SND.sfx('dingCorrect', { volume: 0.8 });
            world.burst(lane ? 2 : -2, 1.4, 0, 16, [0xf55bb5, 0xffffff, 0xffd23c], 1);
            R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo);
            pop(q.review ? 'おぼえたね！' : L.praiseOf(R.combo), R.combo >= 2 ? `${R.combo} れんぞく！` : '');
            if (R.combo % 5 === 0) flash('flash', 0.6, 500);
            if (R.party.onCorrect()) { SND.sfx('heal', { volume: 0.6 }); toast('くま戦士の ガードが ふっかつ！'); }
            if (hinted) R.helped++;
            else {
                R.own++;
                R.points += q.tier === 'hard' ? 2 : 1;
                afterOwn();
            }
        } else {
            const by = R.party.onMiss(!!g.acted);
            const title = lane < 0 ? 'えらんで いなかったよ。正しくは' : '正しくは';
            R.deck.miss(q); R.wrongs.push(q);
            if (by === 'knight') {
                world.skill('knight'); world.showSlash(); SND.sfx('swordHit');
                if (lane >= 0) world.breakPanel(g, lane);
                toast('剣士が パネルを 切って つきやぶった！');
                helpedBy('knight', q, title);
            } else if (by === 'bear') {
                world.skill('bear'); world.showGuard(); SND.sfx('shieldOn'); SND.sfx('block', { delay: 0.05 });
                toast('くま戦士が 守ってくれた！');
                helpedBy('bear', q, title);
            } else {
                R.combo = 0; R.lives--;
                SND.sfx('bonk'); world.crash(); flash('redflash', 1, 700);
                showAnswer(q, title);
                if (R.lives <= 0) { R.phase = 'over'; R.endT = 2.8; SND.bgm(null); SND.jingle('game_over'); }
            }
        }
        updateHud(); showQuestion();
    }
    /** 自分で 正解した あと：宝箱か 仲間 */
    function afterOwn() {
        if (R.points >= L.CHEST_NEED && !world.chest.active) {
            R.points -= L.CHEST_NEED;
            world.placeChest(world.chest, -GAP * 0.45);
            return;
        }
        const id = R.party.tryJoin(R.passed);
        if (id) {
            R.party.join(id);
            world.setGear(id, 1);
            world.addToParty(id, -24);
            SND.sfx('levelUp');
            const c = L.charById(id);
            toast(`${c.name}が 仲間に なった！「${c.skill}」`, 3200);
        }
    }
    function takeChest() {
        world.openChest(world.chest);
        SND.sfx('chestOpen'); SND.jingle('treasure');
        const got = R.party.openChest(R.lives);
        R.chests++;
        if (got.type === 'heart') { R.lives++; SND.sfx('heal', { delay: 0.3 }); toast('宝箱から ハートが 出た！ ハート +1'); }
        else if (got.type === 'weapon') {
            world.setGear(got.id, got.lv);
            SND.sfx('unlock', { delay: 0.3 });
            toast(`宝箱から「${got.name}」！ ${L.charById(got.id).name}が レベル${got.lv}に なった`, 3000);
        } else { SND.sfx('coin', { delay: 0.3 }); toast('宝箱は キラキラの 金貨で いっぱい！'); }
        updateHud();
    }

    /* ゲームの 時計で まつ（ひとやすみ中は 止まる） */
    let timers = [];
    function setTimeoutGame(sec, fn) { timers.push({ t: sec, fn, run: R }); }
    function tickTimers(dt) {
        for (const x of timers) x.t -= dt;
        const due = timers.filter(x => x.t <= 0);
        if (due.length) { timers = timers.filter(x => x.t > 0); due.forEach(x => { if (x.run === R) x.fn(); }); }
    }

    /* ---------- まいフレーム ---------- */
    function update(dt) {
        if (scr === 'menu') { world.step(dt, 0); return; }
        if (!R) return;
        if (scr === 'result') { world.step(dt, 0); return; }
        if (R.phase === 'count') {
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
            return;
        }
        if (R.phase === 'run') {
            tickTimers(dt);
            world.step(dt, SPEED);
            R.stepT += dt;
            if (R.stepT > 0.36) { R.stepT = 0; SND.sfx('stepStone', { volume: 0.28 }); }
            const g = nearest();
            if (g) {
                tryPower(g);
                if (!g.resolved && g.z >= -0.9) resolve(g);
            }
            if (R.phase === 'run') for (const x of world.gates) if (!x.active && R.made <= R.mode.gates) {
                let min = 0;
                for (const o of world.gates) if (o.active) min = Math.min(min, o.z);
                spawn(x, min - GAP);
            }
            const c = world.chest;
            if (c.active && !c.opening && c.z >= -3.4) takeChest();
            if (world.gold.active && world.gold.z >= GOLD_STOP) {
                R.phase = 'goal'; R.endT = 4.6; R.cleared = true;
                world.openChest(world.gold);
                world.finish(true);
                SND.bgm(null); SND.jingle('victory'); SND.sfx('chestOpen');
                flash('flash', 1, 1200);
                $('q1').textContent = '黄金の 宝物を'; $('q2').textContent = '手に 入れた！';
            }
            return;
        }
        /* goal ／ over */
        world.step(dt, R.phase === 'over' ? SPEED * Math.max(0, Math.min(1, (R.endT - 1.8))) : 0);
        const before = R.endT;
        R.endT -= dt;
        if (R.phase === 'goal' && Math.floor(before / 0.8) !== Math.floor(R.endT / 0.8)) world.burst(0, 2.2, world.gold.z, 30, [0xffd23c, 0xffe98a, 0xffffff], 1.4);
        if (R.phase === 'over' && before > 1.8 && R.endT <= 1.8) world.finish(false);
        if (R.endT <= 0) showResult();
    }

    /* ---------- おしまい ---------- */
    function showResult() {
        const old = saved.best[R.mode.id], isBest = R.own > old;
        if (isBest) { saved.best[R.mode.id] = R.own; save(); }
        $('rTitle').textContent = R.cleared ? '黄金の 宝物 ゲット！' : 'おしまい！';
        $('rLead').textContent = R.cleared ? `${R.mode.name}コース クリア！ おめでとう！` : `${R.passed}問めまで すすんだよ。よく がんばったね！`;
        $('rOwn').textContent = R.own;
        $('rBest').textContent = isBest ? 'さいこう きろく！' : old ? `さいこう ${old}問` : '';
        const ul = $('rStats');
        ul.textContent = '';
        const team = R.party.members.map(m => `${L.charById(m.id).name} レベル${m.lv}`).join('・');
        for (const s of [`仲間が 助けた ${R.helped}問`, `いちばん つづいた ${R.maxCombo}れんぞく`, team]) {
            const li = document.createElement('li'); li.textContent = s; ul.appendChild(li);
        }
        const seen = new Set(), chips = $('rChips');
        chips.textContent = '';
        for (const q of R.wrongs) {
            if (seen.has(q.key)) continue;
            seen.add(q.key);
            for (const e of q.kind === 'compare' ? q.explain : [q.explain[0]]) {
                const s = document.createElement('span'); s.textContent = spaced(e); chips.appendChild(s);
            }
        }
        $('rReview').hidden = !seen.size;
        setScreen('result');
        $('result').scrollTop = 0;
    }

    /* ---------- ボタン・キー・なでる ---------- */
    $('startBtn').addEventListener('click', startRun);
    $('againBtn').addEventListener('click', startRun);
    $('menuBtn').addEventListener('click', toMenu);
    $('quitBtn').addEventListener('click', toMenu);
    /** ひとやすみ中は 文字の アニメーションも 止める */
    const hudAnims = () => ['praise', 'miss', 'toast', 'count'].flatMap(id => $(id).getAnimations());
    function pause() { if (scr === 'play') { setScreen('pause'); hudAnims().forEach(a => a.pause()); } }
    function resume() { if (scr === 'pause') { setScreen('play'); hudAnims().forEach(a => a.play()); } }
    $('pauseBtn').addEventListener('click', pause);
    $('resumeBtn').addEventListener('click', resume);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    $('btnL').addEventListener('pointerdown', () => choose(0));
    $('btnR').addEventListener('pointerdown', () => choose(1));
    $('btnL').addEventListener('click', () => choose(0));
    $('btnR').addEventListener('click', () => choose(1));
    addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'a') choose(0);
        else if (e.key === 'ArrowRight' || e.key === 'd') choose(1);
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
        if (scr === 'menu') world.setStage($('stage').getBoundingClientRect());
        world.resize();
    });

    refreshSound();
    toMenu();
    world.warmUp();
    if (document.fonts && document.fonts.load) document.fonts.load('800 100px "M PLUS Rounded 1c"', '0123456789+−×()').then(() => {
        world.refreshGlyphs();
        if (scr === 'menu') world.setStage($('stage').getBoundingClientRect());
    }).catch(() => {});

    let last = performance.now();
    function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (scr !== 'pause') { update(dt); world.render(); }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    /* たしかめ用（tests 用の 自動プレイから つかう） */
    window.__quest = { get R() { return R; }, get scr() { return scr; }, world, nearest, choose, update, render: () => world.render() };
})();
