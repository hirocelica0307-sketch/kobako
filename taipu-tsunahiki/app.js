/* タイピング つなひき ── 画面の ながれ
   ------------------------------------------------------------------
   タイトル ─┬─ たいせん あいてを さがす → むずかしさを えらぶ → じゃんけん → たいせん → けっか
             └─ コンピューターと たいせん → つよさを えらぶ → たいせん → けっか

   ・へやばんごうは ありません。「さがす」を おした 子どうしが 2人組に なります
   ・2人とも むずかしさを えらんだら、じゃんけんを して かった 子の むずかしさで たいせん
   ・かちまけは「先に 書きこんだ ほう」で きまります（Firebase の トランザクション）
   ・あいてが きまったら、たいせんが おわるまで やめられません
     （タブを とじると まけ。つぎに ひらいた ときに まけとして かぞえます）
   ・人との たいせんの せいせき（○かち ○まけ）は あいてにも 見えます
   ------------------------------------------------------------------ */
import { connect, serverNow, myMemberId, readStore, writeStore, readLocal, writeLocal,
         findOrQueue, heartbeat, watchQueueEntry, watchAssign, leaveQueue,
         createMatch, watchMatch, markHere, chooseLevel, changeMatchOnce,
         sendProg, watchProg, leaveMatch, getMatch, getProg } from './firebase.js';
import { LEVELS, levelOf, CPU_LEVELS, cpuLevelOf, wordList } from './words.js';
import { createHiraganaKeypad } from './keypad.js';
import { startGame, stopGame, setupGameScreen } from './game.js';
import { createCpu } from './cpu.js';
import { sound, music } from './audio.js';

const $ = id => document.getElementById(id);

const GAME_MS = 60000;        // 1かいの じかん
const GOAL = 20;              // あいてより これだけ 多く 打てたら かち
const CHOOSE_MS = 20000;      // むずかしさを えらぶ じかん（すぎたら じどうで えらびます）
const ARRIVE_MS = 10000;      // あいてが 画面に こないまま これだけ たったら とりやめ
const GONE_MS = 5000;         // あいてが いなく なって これだけ たったら
const HEARTBEAT_MS = 5000;
const DECIDE_GRACE = 1500;    // じかん ぎれの あと、さいごの すすみが とどくのを まつ
const JK_ROUND = 2200;        // じゃんけん 1かい（「じゃんけん…」1びょう ＋ 手を 見せる）
const JK_SHOW = 2800;         // かった 人を 見せる じかん
const COUNTDOWN = 3000;
const NAME_MAX = 6;

const myId = myMemberId();
let myName = readLocal('tt_name') || '';
let conn = null;
let lastFoe = null;

/* ── 画面の きりかえ ─────────────────────────── */
const SCREENS = ['sTitle', 'sName', 'sSearch', 'sLevel', 'sJanken', 'sGame'];
function show(id) {
    for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
    document.body.dataset.screen = id;
    if (id === 'sGame') setupGameScreen();
}

function say(text, bad) {
    const n = $('notice');
    n.textContent = text;
    n.className = 'notice ' + (bad ? 'bad' : '');
    clearTimeout(say.t);
    say.t = setTimeout(() => n.classList.add('hidden'), 4000);
}

/* ── 万国旗 ─────────────────────────────────── */
(function bunting() {
    const svg = $('bunting');
    const colors = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00', '#8e24aa', '#ffffff', '#00acc1'];
    const NS = 'http://www.w3.org/2000/svg';
    const rope = document.createElementNS(NS, 'path');
    rope.setAttribute('d', 'M0 6 Q250 26 500 8 Q750 26 1000 6');
    rope.setAttribute('stroke', '#7a5a3a'); rope.setAttribute('stroke-width', '1.5'); rope.setAttribute('fill', 'none');
    svg.appendChild(rope);
    const yAt = x => { const u = (x % 500) / 500; return (1 - u) * (1 - u) * 6 + 2 * (1 - u) * u * 26 + u * u * 8; };
    for (let i = 0, x = 12; x < 1000; i++, x += 28) {
        const y = yAt(x);
        const f = document.createElementNS(NS, 'path');
        f.setAttribute('d', `M${x - 10} ${y} L${x + 10} ${y} L${x} ${y + 26} Z`);
        f.setAttribute('fill', colors[i % colors.length]);
        f.setAttribute('stroke', 'rgba(0,0,0,.15)');
        svg.appendChild(f);
    }
})();

/* ── おと ───────────────────────────────────── */
function paintSound() { $('soundBtn').textContent = sound.isOn() ? '🔊' : '🔇'; }
$('soundBtn').addEventListener('click', () => { sound.toggle(); paintSound(); });
paintSound();
function paintMusic() { $('musicBtn').classList.toggle('off', !music.isOn()); }
$('musicBtn').addEventListener('click', () => { music.toggle(); paintMusic(); });
paintMusic();

/* ── せいせき（この 端末に のこします）──────────────
   人との たいせん（あいてにも 見せる）と、コンピューターとの たいせんは 別に かぞえます。
   ------------------------------------------------------------------ */
const REC_VS = 'tt_rec_vs', REC_CPU = 'tt_rec_cpu';
function readRec(key) {
    let r = {};
    try { r = JSON.parse(readLocal(key) || '{}') || {}; } catch (e) { r = {}; }
    return { win: r.win || 0, lose: r.lose || 0, draw: r.draw || 0 };
}
function addRec(key, kind) {
    const r = readRec(key);
    r[kind] = (r[kind] || 0) + 1;
    writeLocal(key, JSON.stringify(r));
}
const vsRecord = () => readRec(REC_VS);
/** せいせきを ことばに します（はじめてなら「はじめての たいせん」）*/
function recText(r) {
    if (!r) return '';
    const w = r.win || 0, l = r.lose || 0, d = r.draw || 0;
    if (!w && !l && !d) return 'はじめての たいせん';
    return `${w}かち ${l}まけ` + (d ? ` ${d}ひきわけ` : '');
}
/** この たいせんの けっかを たした せいせき */
function plus(r, kind) {
    const x = { win: (r && r.win) || 0, lose: (r && r.lose) || 0, draw: (r && r.draw) || 0 };
    x[kind]++;
    return x;
}

/* ── とちゅうで やめた たいせん ─────────────────────
   たいせんが はじまったら「まだ おわっていない たいせん」として おぼえ、
   けっかが 出たら けします。タブを とじて けっかを 見なかった ときは、
   つぎに ひらいた ときに たしかめて、まけ（または ほんとうの けっか）を かぞえます。 */
const PENDING = 'tt_pending';
function pendings() {
    try { return JSON.parse(readLocal(PENDING) || '{}') || {}; } catch (e) { return {}; }
}
function setPending(mid) {
    const p = pendings();
    p[mid] = { me: myId, at: Date.now() };
    writeLocal(PENDING, JSON.stringify(p));
}
function clearPending(mid) {
    const p = pendings();
    delete p[mid];
    writeLocal(PENDING, JSON.stringify(p));
}
async function settlePendings(skipMid) {
    const ids = Object.keys(pendings()).filter(id => id !== skipMid);
    if (!ids.length) return;
    try { conn = conn || await connect(); } catch (e) { return; }
    for (const mid of ids) {
        const p = pendings()[mid];
        if (!p) continue;
        let d = null;
        try { d = (await getMatch(conn, mid)) || null; } catch (e) { continue; }
        /* まだ つづいている（べつの タブで あそんでいる）なら、あとで たしかめます */
        if (d && !d.done && Date.now() - p.at < GAME_MS + 120000) continue;
        const kind = !d || !d.done ? 'lose' : d.winner === 'draw' ? 'draw' : d.winner === p.me ? 'win' : 'lose';
        addRec(REC_VS, kind);
        clearPending(mid);
    }
    if (document.body.dataset.screen === 'sTitle') paintTitle();
}

/* ── タイトル ───────────────────────────────── */
function paintTitle() {
    $('tName').textContent = myName || '（まだ ないよ）';
    const v = vsRecord(), c = readRec(REC_CPU);
    const parts = [];
    if (v.win + v.lose + v.draw) parts.push('人と：' + recText(v));
    if (c.win + c.lose + c.draw) parts.push('コンピューターと：' + recText(c));
    $('tRecord').textContent = parts.join(' ／ ');
}
function goTitle() {
    stopGame();
    paintTitle();
    show('sTitle');
}

/* なまえが まだ なければ、さきに 入れて もらいます */
let afterName = null;
function needName(then) {
    if (myName) { then(); return; }
    afterName = then;
    openName();
}

const nameOut = $('nameOut');
const hira = createHiraganaKeypad({
    max: NAME_MAX,
    onChange(v) {
        nameOut.textContent = v;
        if (!v) nameOut.innerHTML = '<span class="placeholder">なまえ</span>';
        $('nameOk').disabled = v.length === 0;
    }
});
$('hiraSlot').appendChild(hira.el);

function openName() {
    hira.clear();
    show('sName');
}
$('tNameEdit').addEventListener('click', () => { afterName = null; openName(); });
$('nameBack').addEventListener('click', () => { afterName = null; goTitle(); });
$('nameOk').addEventListener('click', () => {
    myName = hira.getValue();
    writeLocal('tt_name', myName);
    const then = afterName;
    afterName = null;
    if (then) then(); else goTitle();
});

$('btnFind').addEventListener('click', () => needName(goSearch));
$('btnCpu').addEventListener('click', () => needName(goCpuLevel));

/* ── むずかしさの カード ──────────────────────────
   人との たいせん … ことばの むずかしさ 5つ
   コンピューター … つよさ 10（2だんに ならべます）*/
function card(n, chosen, parts, onPick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lvcard l' + n + (n === chosen ? ' on' : '');
    for (const [cls, text] of parts) {
        const el = document.createElement(cls === 'big' ? 'b' : 'span');
        if (cls !== 'big') el.className = cls;
        el.textContent = text;
        b.appendChild(el);
    }
    b.addEventListener('click', () => onPick(n));
    return b;
}

function buildLevelCards(mode, chosen, onPick) {
    const box = $('levels5');
    box.textContent = '';
    box.classList.toggle('ten', mode === 'cpu');
    if (mode === 'cpu') {
        for (const lv of CPU_LEVELS) {
            box.appendChild(card(lv.n, chosen, [
                ['lv-n', 'レベル' + lv.n],
                ['lv-icon', lv.icon],
                ['big', `${lv.perMin}もじ`],
                ['lv-note', '1ぷんに 打つ はやさ'],
                ['lv-who', 'ことば：' + levelOf(lv.words).label]
            ], onPick));
        }
        return;
    }
    for (const lv of LEVELS) {
        box.appendChild(card(lv.n, chosen, [
            ['lv-n', 'レベル' + lv.n],
            ['big', lv.label],
            ['lv-note', lv.note],
            ['lv-who', lv.who]
        ], onPick));
    }
}

/* ══ コンピューターと たいせん ══════════════════════ */
let cpuRun = null;

function goCpuLevel() {
    stopOnline();
    $('lvMe').textContent = myName;
    $('lvFoe').textContent = 'コンピューター';
    $('lvTitle').textContent = 'コンピューターの つよさを えらんでね';
    $('lvHint').textContent = 'レベルが 1つ 上がるごとに 1ぷんに 5もじ はやく なるよ';
    $('lvStatus').textContent = '';
    $('lvMeRec').textContent = '';
    $('lvFoeRec').textContent = '';
    $('lvBack').textContent = 'もどる';
    $('lvBack').classList.remove('hidden');
    $('lvBack').onclick = goTitle;
    const last = Number(readLocal('tt_cpulv')) || 1;
    buildLevelCards('cpu', last, n => { writeLocal('tt_cpulv', n); startCpu(n); });
    show('sLevel');
}

function startCpu(n) {
    stopCpu();
    const lv = cpuLevelOf(n);
    const words = wordList(lv.words, Math.floor(Math.random() * 2147483647));
    const startsAt = Date.now() + 4000;
    const run = { ended: false };
    cpuRun = run;

    const end = (won, draw, reason) => {
        if (run.ended) return;
        run.ended = true;
        run.cpu.stop();
        addRec(REC_CPU, draw ? 'draw' : won ? 'win' : 'lose');
        run.game.showResult({
            won, draw, reason, foe: run.cpu.stats(), endedAt: Date.now(),
            buttons: [
                { label: 'もういちど', cls: 'go', onClick: () => startCpu(n) },
                { label: 'レベルを かえる', onClick: goCpuLevel },
                { label: 'タイトルへ', onClick: () => { stopCpu(); goTitle(); } }
            ]
        });
    };

    show('sGame');
    run.game = startGame({
        words, goal: GOAL, startsAt, endsAt: startsAt + GAME_MS, now: () => Date.now(),
        meName: myName, foeName: 'コンピューター', levelText: `コンピューター レベル${n}（1ぷんに ${lv.perMin}もじ）`,
        onProg() {},
        onGoal: () => end(true, false, 'goal'),
        onTimeUp: () => {
            const me = run.game.myN(), foe = run.cpu.stats().n;
            end(me > foe, me === foe, 'time');
        }
    });
    run.cpu = createCpu({
        words, perMin: lv.perMin, miss: lv.miss,
        onProg(p) {
            if (run.ended) return;
            run.game.setFoe(p);
            if (p.n - run.game.myN() >= GOAL) end(false, false, 'goal');
        }
    });
    run.startTimer = setTimeout(() => { if (!run.ended) run.cpu.start(); }, startsAt - Date.now());
}

function stopCpu() {
    if (!cpuRun) return;
    cpuRun.ended = true;
    clearTimeout(cpuRun.startTimer);
    if (cpuRun.cpu) cpuRun.cpu.stop();
    cpuRun = null;
    stopGame();
}

/* ══ あいてを さがす ════════════════════════════ */
let search = null;

async function goSearch() {
    stopCpu();
    stopOnline();
    const s = { alive: true, hb: null, unAssign: null, unQueue: null, dropTimer: null, joining: false };
    search = s;
    $('searchTitle').textContent = 'あいてを さがしています…';
    $('searchTitle').classList.add('searching');
    $('searchSub').textContent = 'だれかが「たいせん あいてを さがす」を おすと はじまるよ';
    show('sSearch');
    try {
        conn = await connect();
        if (!s.alive) return;
        await joinLobby(s);
    } catch (e) {
        searchFailed(s, e);
    }
}

function searchFailed(s, e) {
    if (!s.alive) return;
    $('searchTitle').textContent = 'つうしんが できませんでした';
    $('searchSub').textContent = (e && e.message) || 'ネットに つながっているか たしかめてね。コンピューターとは たいせん できるよ';
    $('searchTitle').classList.remove('searching');
}

/** ならびを 見て、あいてが いれば 組む。いなければ ならんで まつ */
async function joinLobby(s) {
    if (!s.alive || s.joining) return;
    s.joining = true;
    try {
        const found = await findOrQueue(conn, myId, myName, lastFoe, vsRecord());
        if (!s.alive) {
            /* まっている あいだに「やめる」が おされた */
            if (!found) leaveQueue(conn, myId);
            return;
        }
        if (found) {
            stopSearch(false);
            await createMatch(conn, found.mid, {
                a: found.foe, b: myId, na: found.foeName, nb: myName,
                ra: found.foeRec, rb: vsRecord(), createdAt: serverNow(conn)
            });
            enterMatch(found.mid);
            return;
        }
        /* ならんだ。あいてが 見つけて くれるのを まちます */
        if (!s.hb) s.hb = setInterval(() => heartbeat(conn, myId), HEARTBEAT_MS);
        if (!s.unAssign) s.unAssign = watchAssign(conn, myId, a => {
            if (!s.alive || !a || !a.mid) return;
            stopSearch(false);
            leaveQueue(conn, myId);
            enterMatch(a.mid);
        });
        /* ならびから はずれたら（タブが ねむっていて「まだ いるよ」が とどかなかった など）、
           ならびなおします。組まれた ときも はずれますが、その ときは すぐ しらせが くるので
           すこし まってから たしかめます */
        if (!s.unQueue) s.unQueue = watchQueueEntry(conn, myId, inQueue => {
            clearTimeout(s.dropTimer);
            if (inQueue || !s.alive) return;
            s.dropTimer = setTimeout(() => {
                if (s.alive) joinLobby(s).catch(e => searchFailed(s, e));
            }, 2500);
        });
    } finally {
        s.joining = false;
    }
}

function stopSearch(tellServer) {
    const s = search;
    if (!s) return;
    s.alive = false;
    clearInterval(s.hb);
    clearTimeout(s.dropTimer);
    if (s.unAssign) s.unAssign();
    if (s.unQueue) s.unQueue();
    search = null;
    if (tellServer && conn) leaveQueue(conn, myId).catch(() => {});
}

$('searchCancel').addEventListener('click', () => { stopSearch(true); goTitle(); });
$('searchCpu').addEventListener('click', () => { stopSearch(true); goCpuLevel(); });

/* ══ 人との たいせん ═══════════════════════════ */
let on = null;          // いまの たいせん（人と）

function enterMatch(mid) {
    stopOnline();
    writeStore('tt_mid', mid);
    const m = {
        mid, match: null, prog: {}, unsub: [], game: null, shownResult: false,
        foeGoneSince: null, choosing: false, jkSpoken: -1, jkPon: -1, jkWinSpoken: false,
        settling: false, timeUpAt: null, cancelled: false, sawFoe: false, enteredAt: Date.now()
    };
    on = m;
    markHere(conn, mid, myId).catch(() => {});
    m.unsub.push(watchMatch(conn, mid, v => { if (on === m) { m.match = v; update(); } }));
    m.unsub.push(watchProg(conn, mid, v => {
        if (on !== m) return;
        m.prog = v;
        if (m.game) m.game.setFoe(v[foeOf(m)] || {});
        if (m.shownResult) refreshResult();
    }));
    m.timer = setInterval(update, 100);
}

function stopOnline() {
    const m = on;
    if (!m) return;
    on = null;
    clearInterval(m.timer);
    for (const off of m.unsub) { try { off(); } catch (e) {} }
    if (m.game) m.game.stop();
    writeStore('tt_mid', '');
}

const foeOf = m => (m.match ? (m.match.a === myId ? m.match.b : m.match.a) : null);
const foeNameOf = m => (m.match ? (m.match.a === myId ? m.match.nb : m.match.na) : '');
/* たいせんが はじまった ときの せいせき（じぶんは この 端末の もの、あいては たいせんに 書かれた もの）*/
const myRecOf = m => (m.match ? (m.match.a === myId ? m.match.ra : m.match.rb) : null) || vsRecord();
const foeRecOf = m => (m.match ? (m.match.a === myId ? m.match.rb : m.match.ra) : null);
const now = () => serverNow(conn);

/* あいてが いなく なった / こなかった とき */
function backToSearch(text) {
    const m = on;
    /* とりやめに なった たいせんは かちまけを かぞえません */
    if (m) { clearPending(m.mid); leaveMatch(conn, m.mid, myId); }
    stopOnline();
    say(text);
    goSearch();
}

/** たいせんの ようすに あわせて 画面を すすめます（0.1びょうごと ＋ データが かわるたび）*/
function update() {
    const m = on;
    if (!m) return;
    /* じぶんの「きたよ」の しるし（here）だけ 先に 書かれて、中身が まだ ない ことも あります */
    const d = m.match && m.match.a && m.match.b ? m.match : null;
    if (!d) {
        /* まだ とどいていない か、もう かたづけられた */
        if (m.seen) { if (!m.shownResult) backToSearch('あいてが いなく なったよ。もう一度 さがすね'); }
        /* 見つけた がわが たいせんを 作る まえに いなく なった */
        else if (Date.now() - m.enteredAt > ARRIVE_MS + 5000) backToSearch('あいてが いなく なったよ。もう一度 さがすね');
        return;
    }
    m.seen = true;
    if (d.cancel) { if (!m.cancelled) { m.cancelled = true; backToSearch('あいてが いなく なったよ。もう一度 さがすね'); } return; }

    const t = now();
    const foe = foeOf(m);
    const foeHere = !!(d.here && d.here[foe]);
    if (foeHere) m.sawFoe = true;

    /* あいてが いない */
    if (!foeHere && !d.done) {
        if (m.foeGoneSince == null) m.foeGoneSince = t;
        const waited = t - m.foeGoneSince;
        const neverCame = !m.sawFoe && t - d.createdAt > ARRIVE_MS;
        if ((m.sawFoe && waited > GONE_MS) || neverCame) {
            if (!d.startsAt || t < d.startsAt) {
                changeMatchOnce(conn, m.mid, cur => (cur.cancel || cur.done ? null : { cancel: true }));
            } else if (!m.settling) {
                m.settling = true;
                changeMatchOnce(conn, m.mid, cur => (cur.winner ? null : finish(myId, 'left')))
                    .finally(() => { m.settling = false; });
            }
        }
    } else {
        m.foeGoneSince = null;
    }

    if (!d.janken) { showChoose(m, d, t); return; }
    if (t < d.startsAt - COUNTDOWN) { showJanken(m, d, t); return; }
    showMatchGame(m, d, t);
}

const finish = (winner, reason) => ({ winner, reason, done: true, endedAt: now() });

/* ── むずかしさを えらぶ ─────────────────────────── */
function showChoose(m, d, t) {
    const mine = d.choice && d.choice[myId];
    const theirs = d.choice && d.choice[foeOf(m)];
    if (!m.choosing) {
        m.choosing = true;
        sound.matched();
        $('lvMe').textContent = myName;
        $('lvFoe').textContent = foeNameOf(m);
        $('lvTitle').textContent = 'あいてが みつかった！ どの むずかしさで たいせん したい？';
        $('lvHint').textContent = '2人が えらんだら じゃんけん！ かった 人の むずかしさで たいせん。さいごまで やめられないよ';
        $('lvMeRec').textContent = recText(myRecOf(m));
        $('lvFoeRec').textContent = recText(foeRecOf(m)) || '－';
        /* あいてが きまったら やめられません */
        $('lvBack').classList.add('hidden');
        $('lvBack').onclick = null;
        show('sLevel');
    }
    if (m.cards !== (mine || 0)) {
        m.cards = mine || 0;
        buildLevelCards('vs', mine, n => {
            if (!on || on.match.janken) return;
            writeLocal('tt_vslv', n);
            chooseLevel(conn, m.mid, myId, n);
        });
    }
    const left = Math.max(0, Math.ceil((d.createdAt + CHOOSE_MS - t) / 1000));
    $('lvStatus').textContent = (mine ? 'えらんだよ！ ' : `のこり ${left}びょう ・ `)
        + (theirs ? 'あいても えらんだよ！' : 'あいては えらんでいます…');

    /* じかんに なったら じどうで えらびます（まえに えらんだ レベル）*/
    if (!mine && t > d.createdAt + CHOOSE_MS) {
        chooseLevel(conn, m.mid, myId, Number(readLocal('tt_vslv')) || 1);
    }
    /* 2人とも えらんだら じゃんけん（先に 書いた 1回だけ が のこります）*/
    if (mine && theirs && !m.jkAsked) {
        m.jkAsked = true;
        changeMatchOnce(conn, m.mid, makeJanken).finally(() => { if (on === m) m.jkAsked = false; });
    }
}

/* じゃんけんの 手を きめます：g＝ぐー c＝ちょき p＝ぱー */
const HANDS = ['g', 'c', 'p'];
const HAND_EMOJI = { g: '✊', c: '✌️', p: '✋' };
const HAND_NAME = { g: 'ぐー', c: 'ちょき', p: 'ぱー' };
const beats = (x, y) => (x === 'g' && y === 'c') || (x === 'c' && y === 'p') || (x === 'p' && y === 'g');

function makeJanken(cur) {
    if (cur.janken || cur.cancel) return null;
    const ca = cur.choice && cur.choice[cur.a], cb = cur.choice && cur.choice[cur.b];
    if (!ca || !cb) return null;
    const rounds = [];
    let winner = null;
    while (!winner) {
        const ha = HANDS[Math.floor(Math.random() * 3)];
        let hb = HANDS[Math.floor(Math.random() * 3)];
        /* あいこは 4かいまで（ながすぎると あきるので）*/
        if (rounds.length >= 4 && ha === hb) hb = HANDS[(HANDS.indexOf(ha) + 1 + Math.floor(Math.random() * 2)) % 3];
        rounds.push([ha, hb]);
        winner = beats(ha, hb) ? cur.a : beats(hb, ha) ? cur.b : null;
    }
    const at = now() + 700;
    const startsAt = at + rounds.length * JK_ROUND + JK_SHOW + COUNTDOWN;
    return {
        janken: { rounds, winner, at },
        level: cur.choice[winner],
        seed: Math.floor(Math.random() * 2147483647),
        startsAt,
        endsAt: startsAt + GAME_MS
    };
}

/* ── じゃんけん ─────────────────────────────── */
function showJanken(m, d, t) {
    const j = d.janken;
    const iAmA = d.a === myId;
    if (document.body.dataset.screen !== 'sJanken') {
        $('jkMeName').textContent = myName;
        $('jkFoeName').textContent = foeNameOf(m);
        const lvText = id => { const lv = levelOf(d.choice[id]); return `レベル${lv.n} ${lv.label}`; };
        $('jkMeLv').textContent = lvText(myId);
        $('jkFoeLv').textContent = lvText(foeOf(m));
        $('jkMeRec').textContent = recText(myRecOf(m));
        $('jkFoeRec').textContent = recText(foeRecOf(m)) || '－';
        $('jkResult').innerHTML = '&nbsp;';
        show('sJanken');
    }
    const el = t - j.at;
    const ri = Math.floor(el / JK_ROUND);
    const hands = $('jkMe'), foeHands = $('jkFoe');
    if (el < 0) { $('jkCall').textContent = 'じゃんけんで きめよう！'; return; }
    if (ri < j.rounds.length) {
        const e = el % JK_ROUND;
        const [ha, hb] = j.rounds[ri];
        const mineH = iAmA ? ha : hb, theirH = iAmA ? hb : ha;
        if (m.jkSpoken !== ri) {
            m.jkSpoken = ri;
            sound.speak(ri === 0 ? 'じゃんけん、ぽん！' : 'あいこで、しょ！');
        }
        if (e < 1000) {
            $('jkCall').textContent = ri === 0 ? 'じゃんけん…' : 'あいこで…';
            hands.textContent = foeHands.textContent = '✊';
            hands.classList.add('shake'); foeHands.classList.add('shake');
            $('jkResult').innerHTML = '&nbsp;';
        } else {
            if (m.jkPon !== ri) { m.jkPon = ri; sound.pon(); }
            $('jkCall').textContent = ri === 0 ? 'ぽん！' : 'しょ！';
            hands.classList.remove('shake'); foeHands.classList.remove('shake');
            hands.textContent = HAND_EMOJI[mineH];
            foeHands.textContent = HAND_EMOJI[theirH];
            $('jkResult').textContent = mineH === theirH ? 'あいこ！'
                : `${HAND_NAME[mineH]} と ${HAND_NAME[theirH]}`;
        }
        return;
    }
    /* かった 人を 見せる */
    const won = j.winner === myId;
    const lv = levelOf(d.level);
    const winnerName = won ? myName : foeNameOf(m);
    $('jkCall').textContent = `${winnerName} さんの かち！`;
    $('jkResult').textContent = `レベル${lv.n}「${lv.label}」で たいせん するよ！`;
    if (!m.jkWinSpoken) {
        m.jkWinSpoken = true;
        sound.speak(`${winnerName}さんの、かち！`);
    }
}

/* ── たいせん ───────────────────────────────── */
function showMatchGame(m, d, t) {
    if (!m.game) {
        const lv = levelOf(d.level);
        const restore = m.prog[myId] || null;
        show('sGame');
        m.game = startGame({
            words: wordList(d.level, d.seed),
            goal: GOAL, startsAt: d.startsAt, endsAt: d.endsAt, now,
            meName: myName, foeName: foeNameOf(m), levelText: `レベル${lv.n} ${lv.label}`,
            meSub: recText(myRecOf(m)), foeSub: recText(foeRecOf(m)),
            restore,
            onProg: p => sendProg(conn, m.mid, myId, p),
            onGoal: () => changeMatchOnce(conn, m.mid, cur => (cur.winner ? null : finish(myId, 'goal'))),
            onTimeUp: () => {
                setTimeout(() => {
                    if (on !== m) return;
                    changeMatchOnce(conn, m.mid, cur => {
                        if (cur.winner) return null;
                        const na = cur.a === myId ? m.game.myN() : ((m.prog[cur.a] || {}).n || 0);
                        const nb = cur.b === myId ? m.game.myN() : ((m.prog[cur.b] || {}).n || 0);
                        return finish(na > nb ? cur.a : nb > na ? cur.b : 'draw', 'time');
                    });
                }, DECIDE_GRACE);
            }
        });
        m.game.setFoe(m.prog[foeOf(m)] || {});
        /* けっかを 見ないで とじたら まけに なるように おぼえておきます */
        if (!d.done) setPending(m.mid);
    }
    if (d.done && !m.shownResult) {
        m.shownResult = true;
        lastFoe = foeOf(m);
        const won = d.winner === myId, draw = d.winner === 'draw';
        const kind = draw ? 'draw' : won ? 'win' : 'lose';
        const foeKind = draw ? 'draw' : won ? 'lose' : 'win';
        /* とちゅうで いなく なった ときも かちまけを かぞえます（いなく なった ほうが まけ）*/
        addRec(REC_VS, kind);
        clearPending(m.mid);
        const leave = then => () => { leaveMatch(conn, m.mid, myId); stopOnline(); then(); };
        m.game.showResult({
            won, draw, reason: d.reason, endedAt: d.endedAt,
            foe: m.prog[foeOf(m)] || {},
            records: { me: recText(plus(myRecOf(m), kind)), foe: foeRecOf(m) ? recText(plus(foeRecOf(m), foeKind)) : '－' },
            buttons: [
                { label: 'もういちど さがす', cls: 'go', onClick: leave(goSearch) },
                { label: 'タイトルへ', onClick: leave(goTitle) }
            ]
        });
    }
}

/* けっかの あとに あいての さいごの 数が とどいたら 書きなおします */
function refreshResult() {
    const m = on;
    if (!m) return;
    const p = m.prog[foeOf(m)] || {};
    $('resN2').textContent = p.n || 0;
    $('resM2').textContent = p.miss || 0;
}

/* ── はじめる ───────────────────────────────── */
async function resume() {
    /* たいせんの とちゅうで 画面を 開きなおした ときは、つづきから */
    const mid = readStore('tt_mid');
    if (!mid || !myName) return false;
    try {
        conn = await connect();
        const d = await getMatch(conn, mid);
        if (!d || d.done || d.cancel || (d.a !== myId && d.b !== myId)) { writeStore('tt_mid', ''); return false; }
        const p = await getProg(conn, mid);
        enterMatch(mid);
        on.prog = p || {};
        return mid;
    } catch (e) {
        return false;
    }
}

/* あいてが きまってから けっかが 出るまでは、ページを はなれる 前に たしかめます
   （タブを とじる・まえの ページに もどる・ひらきなおす）*/
window.addEventListener('beforeunload', e => {
    if (on && on.match && !on.shownResult && !on.cancelled) {
        e.preventDefault();
        e.returnValue = '';
    }
});

goTitle();
resume().then(mid => settlePendings(mid || null));
