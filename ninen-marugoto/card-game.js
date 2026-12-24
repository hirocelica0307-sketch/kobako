/* 2ねん まるごと カード：もちもの（抽選・とくべつな 条件）・デッキの きまり・たいせんの きまり・コンピュータ。
   画面を もたない ロジックだけ（Node でも 読める）。data/cards.js の あとに 読む。
   ここに ある 抽選の しかた（CARD_DRAW_*・drawRng・islandDraws）は 版1で 固定。
   かえると、あいことばから 計算する もちものが かわって しまうので、ぜったいに かえない。 */
(function (g) {
  'use strict';
  var DATA = g.MarugotoCardData || { version: 1, cards: [] };
  var CARDS = DATA.cards;
  var BY_ID = {};
  CARDS.forEach(function (c) { BY_ID[c.id] = c; });
  var RARITY_ORDER = ['normal', 'rare', 'super_rare', 'legend'];
  var RARITY_LABEL = { normal: 'ノーマル', rare: 'レア', super_rare: 'スーパーレア', legend: 'レジェンド' };

  /* ---- 抽選（版1） ----
     しまの さいごの チャレンジを クリアする たびに、その しまの プール（ノーマル・レア）から
     まだ もって いない 1まいを 出す。レアが 出る 見こみは クリア回数で 上がる。
     5回 つづけて ノーマルなら つぎは レア（てんじょう）。ぜんぶ あつめたら 出さない。
     結果は「子の 種＋しま＋何回目か」だけで きまる（どの 端末でも 同じ）。 */
  var CARD_DRAW_RARE = [0, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50];
  var CARD_DRAW_PITY = 5;
  function rareRate(k) { return k >= 10 ? 0.5 : CARD_DRAW_RARE[Math.max(0, k)]; }
  function strHash(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193) >>> 0;
    return h;
  }
  function drawRng(seed, unitId, k) {
    var s = (strHash('card-v1:' + unitId + ':' + k) ^ Math.imul(seed >>> 0, 0x9e3779b1)) >>> 0;
    return function () { /* mulberry32 */
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function poolOf(unitId) {
    return CARDS.filter(function (c) { return c.pool && c.unit === unitId; });
  }
  /* その しまで 1回目〜clears回目に 出た カード（{ k, id }。出なかった 回は 入らない） */
  function islandDraws(seed, unitId, clears) {
    var pool = poolOf(unitId), owned = {}, out = [], streak = 0;
    for (var k = 1; k <= clears; k++) {
      var normals = pool.filter(function (c) { return c.rarity === 'normal' && !owned[c.id]; });
      var rares = pool.filter(function (c) { return c.rarity === 'rare' && !owned[c.id]; });
      if (!normals.length && !rares.length) break;
      var rnd = drawRng(seed, unitId, k);
      var wantRare = streak >= CARD_DRAW_PITY || rnd() < rareRate(k);
      var list = (wantRare && rares.length) || !normals.length ? rares : normals;
      var c = list[Math.floor(rnd() * list.length)];
      streak = c.rarity === 'normal' ? streak + 1 : 0;
      owned[c.id] = true;
      out.push({ k: k, id: c.id });
    }
    return out;
  }
  function poolLeft(seed, unitId, clears) {
    return poolOf(unitId).length - islandDraws(seed, unitId, clears).length;
  }

  /* ---- とくべつな 条件（スーパーレア・レジェンド） ----
     rec = { seed, clears: { 単元ID: 回数 }, perfect: 全問正解の 回数, wins: ひとり対戦で 勝った 回数 } */
  function condProgress(cond, rec, unitIds) {
    if (cond.type === 'island') {
      var c = rec.clears[cond.unit] || 0;
      return { done: c >= cond.n, left: Math.max(0, cond.n - c), unit: 'かい' };
    }
    if (cond.type === 'all') {
      var ids = unitIds.filter(function (id) { return !cond.subject || id.indexOf(cond.subject + '-') === 0; });
      var short = ids.filter(function (id) { return (rec.clears[id] || 0) < cond.n; }).length;
      return { done: short === 0, left: short, unit: 'しま' };
    }
    var have = cond.type === 'perfect' ? rec.perfect || 0 : rec.wins || 0;
    return { done: have >= cond.n, left: Math.max(0, cond.n - have), unit: 'かい' };
  }
  /* ---- ノーマルの おまけ（まちがえても ごうかく・はじめの プレゼント） ----
     さいごの チャレンジを まちがえて ごうかく（8わり いじょう）した とき 1まい、
     はじめの プレゼントで 5まい、ノーマルだけを わたす。
     ならび G は「子の 種」だけで きまる：しまの じゅんばん（種で まぜる）に そって、
     それぞれの しまで さいごに 出る ノーマル（全問正解の クリアでは なかなか 出ない もの）から
     1まいずつ とる。もらう 数 n ＝ プレゼント（5）＋ まちがえて ごうかくした 回数。
     G の うち「全問正解の クリアで もう 出た カード」を とばして、はじめの n まいを もつ。
     → 回数が ふえても もって いた カードは へらない（記録だけから 同じに 作りなおせる）。
       全問正解の クリアで 出た カードが おまけと かさなったら、おまけが つぎの カードに うつるので、
       1回の クリア・ごうかくで かならず 新しい カードが 1まい ふえる（のこりが ある かぎり）。 */
  var GIFT_COUNT = 5;
  function islandOrder(seed, unitIds) {
    var rnd = drawRng(seed, 'bonus-order', 0);
    return unitIds.map(function (id) { return { id: id, r: rnd() }; })
      .sort(function (a, b) { return a.r - b.r; }).map(function (x) { return x.id; });
  }
  function bonusQueue(seed, unitIds) {
    var tails = {}, depth = 0;
    unitIds.forEach(function (id) {
      tails[id] = islandDraws(seed, id, 99).filter(function (d) { return BY_ID[d.id].rarity === 'normal'; })
        .map(function (d) { return d.id; }).reverse();
      depth = Math.max(depth, tails[id].length);
    });
    var order = islandOrder(seed, unitIds), out = [];
    for (var d = 0; d < depth; d++) {
      order.forEach(function (id) { if (d < tails[id].length) out.push(tails[id][d]); });
    }
    return out;
  }
  function bonusCount(rec) { return (rec.gift ? GIFT_COUNT : 0) + (rec.pass || 0); }
  /* もって いる カードの 番号（小さい じゅん）
     rec = { seed, clears, perfect, wins, pass（まちがえて ごうかくした 回数）, gift（プレゼントを もらった） } */
  function ownedIds(rec, unitIds) {
    var got = {};
    unitIds.forEach(function (id) {
      islandDraws(rec.seed, id, rec.clears[id] || 0).forEach(function (d) { got[d.id] = true; });
    });
    var n = bonusCount(rec);
    if (n > 0) {
      var q = bonusQueue(rec.seed, unitIds);
      for (var i = 0; i < q.length && n > 0; i++) {
        if (!got[q[i]]) { got[q[i]] = 'bonus'; n--; }
      }
    }
    CARDS.forEach(function (c) { if (c.cond && condProgress(c.cond, rec, unitIds).done) got[c.id] = true; });
    return Object.keys(got).map(Number).sort(function (a, b) { return a - b; });
  }

  /* ---- デッキの きまり ----
     5まい。レジェンド 1まいまで・スーパーレア 1まいまで・レア 2まいまで・
     スーパーレア＋レジェンド 2まいまで・ノーマルが 1まい いじょう。 */
  var DECK_SIZE = 5;
  function deckCount(ids) {
    var n = { normal: 0, rare: 0, super_rare: 0, legend: 0 };
    ids.forEach(function (id) { if (BY_ID[id]) n[BY_ID[id].rarity]++; });
    return n;
  }
  /* 1まい 足せるか（足せない ときは 子ども向けの 理由） */
  function canAdd(ids, id) {
    var c = BY_ID[id];
    if (!c) return 'その カードは ないよ';
    if (ids.indexOf(id) >= 0) return 'その カードは もう 入って いるよ';
    if (ids.length >= DECK_SIZE) return 'デッキは 5まいまで だよ';
    var n = deckCount(ids);
    if (c.rarity === 'legend' && n.legend >= 1) return 'レジェンドは 1まいまで だよ';
    if (c.rarity === 'super_rare' && n.super_rare >= 1) return 'スーパーレアは 1まいまで だよ';
    if (c.rarity === 'rare' && n.rare >= 2) return 'レアは 2まいまで だよ';
    if ((c.rarity === 'legend' || c.rarity === 'super_rare') && n.legend + n.super_rare >= 2) {
      return 'スーパーレアと レジェンドは あわせて 2まいまで だよ';
    }
    if (c.rarity !== 'normal' && ids.length === DECK_SIZE - 1 && n.normal === 0) return 'ノーマルを 1まい 入れてね';
    return '';
  }
  function deckProblem(ids) {
    if (!ids || ids.length !== DECK_SIZE) return 'カードを 5まい えらんでね';
    var cur = [];
    for (var i = 0; i < ids.length; i++) {
      var why = canAdd(cur, ids[i]);
      if (why) return why;
      cur.push(ids[i]);
    }
    return '';
  }

  /* ---- たいせんの きまり ----
     ばんめんは 3×3（0〜8、左上から 右へ）。マスは null か { id, owner }（owner 0＝自分・1＝あいて）。
     おいた カードの 数字が、となりの あいての カードの むかいあう 数字より 大きいと うらがえす。
     同じ 数字では うらがえらない。うらがえった カードが つづけて うらがえす ことは ない。
     数字の 上下左右は ばんめんで きまる（上＝画面の 上）。 */
  var SIDES = [
    { dr: -1, dc: 0, mine: 'up', theirs: 'down' },
    { dr: 1, dc: 0, mine: 'down', theirs: 'up' },
    { dr: 0, dc: -1, mine: 'left', theirs: 'right' },
    { dr: 0, dc: 1, mine: 'right', theirs: 'left' }
  ];
  function flipsFor(board, pos, id, owner) {
    var me = BY_ID[id], r = Math.floor(pos / 3), c = pos % 3, out = [];
    SIDES.forEach(function (s) {
      var rr = r + s.dr, cc = c + s.dc;
      if (rr < 0 || rr > 2 || cc < 0 || cc > 2) return;
      var cell = board[rr * 3 + cc];
      if (!cell || cell.owner === owner) return;
      if (me[s.mine] > BY_ID[cell.id][s.theirs]) out.push(rr * 3 + cc);
    });
    return out;
  }
  function newBattle(hand0, hand1, first) {
    return { board: [null, null, null, null, null, null, null, null, null],
      hands: [hand0.slice(), hand1.slice()], turn: first, first: first, last: null };
  }
  function placeCard(b, handIndex, pos) {
    var owner = b.turn, id = b.hands[owner][handIndex];
    if (b.board[pos] || id === undefined) return null;
    var flips = flipsFor(b.board, pos, id, owner);
    var board = b.board.slice();
    board[pos] = { id: id, owner: owner };
    flips.forEach(function (p) { board[p] = { id: board[p].id, owner: owner }; });
    var hands = [b.hands[0].slice(), b.hands[1].slice()];
    hands[owner].splice(handIndex, 1);
    return { board: board, hands: hands, turn: 1 - owner, first: b.first,
      last: { pos: pos, id: id, owner: owner, flips: flips } };
  }
  function isOver(b) { return b.board.every(function (x) { return !!x; }); }
  /* 自分の 色の カードの 数（ばんめん＋おかなかった 手札） */
  function scoreOf(b) {
    var s = [b.hands[0].length, b.hands[1].length];
    b.board.forEach(function (x) { if (x) s[x.owner]++; });
    return s;
  }
  function winnerOf(b) {
    var s = scoreOf(b);
    return s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1;
  }
  function movesOf(b) {
    var out = [];
    b.hands[b.turn].forEach(function (id, hi) {
      for (var p = 0; p < 9; p++) if (!b.board[p]) out.push({ hand: hi, pos: p, id: id });
    });
    return out;
  }

  /* ---- コンピュータ：0 よわい（でたらめ）・1 ふつう（いちばん 多く うらがえす）・2 つよい（あいての 手も 考える） ---- */
  function cpuMove(b, level, rnd) {
    var moves = movesOf(b), me = b.turn;
    if (!moves.length) return null;
    function pickBest(list, val) {
      var best = -Infinity, top = [];
      list.forEach(function (m) {
        var v = val(m);
        if (v > best + 1e-9) { best = v; top = [m]; } else if (Math.abs(v - best) <= 1e-9) top.push(m);
      });
      return top[Math.floor(rnd() * top.length)];
    }
    if (level <= 0) return moves[Math.floor(rnd() * moves.length)];
    if (level === 1) return pickBest(moves, function (m) { return flipsFor(b.board, m.pos, m.id, me).length; });
    return pickBest(moves, function (m) {
      var after = placeCard(b, m.hand, m.pos);
      var s = scoreOf(after), base = s[me] - s[1 - me];
      if (isOver(after)) return base * 10;
      var worst = Infinity;
      movesOf(after).forEach(function (r) {
        var a2 = placeCard(after, r.hand, r.pos), s2 = scoreOf(a2);
        worst = Math.min(worst, s2[me] - s2[1 - me]);
      });
      /* 弱い 数字を あいてに むけない ように、のこった 手札の 強さも 少し 見る */
      return worst * 10 + base;
    });
  }
  function cardPower(c) { return c.up + c.down + c.left + c.right; }
  /* コンピュータの デッキ：その しまの カードを 中心に、デッキの きまりを まもって 組む */
  function cpuDeck(unitId, level, rnd) {
    var mine = CARDS.filter(function (c) { return c.unit === unitId; });
    if (mine.filter(function (c) { return c.rarity === 'normal'; }).length < 3) {
      var subj = unitId.split('-')[0];
      mine = CARDS.filter(function (c) { return c.pool && c.unit.indexOf(subj + '-') === 0; });
    }
    function take(rarity, n, strongFirst) {
      var list = mine.filter(function (c) { return c.rarity === rarity; });
      list = list.map(function (c) { return { c: c, r: rnd() }; })
        .sort(function (a, b) {
          return strongFirst ? cardPower(b.c) - cardPower(a.c) || a.r - b.r : a.r - b.r;
        }).map(function (x) { return x.c.id; });
      return list.slice(0, n);
    }
    var deck;
    if (level <= 0) deck = take('normal', 5, false);
    else if (level === 1) deck = take('rare', 1, false).concat(take('normal', 4, false));
    else deck = take('super_rare', 1, true).concat(take('rare', 2, true), take('normal', 5, true));
    deck = deck.slice(0, 5);
    var fill = CARDS.filter(function (c) { return c.rarity === 'normal' && deck.indexOf(c.id) < 0; });
    while (deck.length < 5) deck.push(fill[Math.floor(rnd() * fill.length)].id);
    return deck;
  }
  /* カードの 数字の ならび方（図鑑の 説明用） */
  var PATTERN_TEXT = {
    average: 'どの むきも 同じくらいの つよさの カード',
    one_direction: '1つの むきだけが とても つよい カード',
    vertical_horizontal: 'むかいあう 2つの むきが つよい カード',
    diagonal: 'となりあう 2つの むきが つよい カード'
  };

  /* ---- カードを もらう ときの スロット（見せ方だけ。もらう カードは 先に きまって いる） ----
     窓は 3つ。左・まん中・右の じゅんに 止まり、3つとも もらう カードで そろう。
     ランプ：ノーマル・レア＝ふつう、スーパーレア＝金色、レジェンド＝金色＋赤い パトランプ。
     ランプは もらう カードの とおりに 光らせる（はずれなのに 金色に しない）。
     窓の 中を ながれるのは その しまの カード（もって いない ものは うら面）。
     もらう カードは さいごの 1まいだけで、とちゅうには 出さない（「おしい」止め方を しない）。 */
  var SLOT_STOPS = {
    normal: [1500, 2000, 2500], rare: [1500, 2000, 2500],
    super_rare: [1600, 2150, 2700], legend: [1900, 2500, 3100]
  };
  var SLOT_CELLS_PER_SEC = 10;
  function slotPlan(targetId, ownedBefore, rnd) {
    var c = BY_ID[targetId];
    if (!c) return null;
    rnd = rnd || Math.random;
    var lamp = c.rarity === 'legend' ? 'legend' : c.rarity === 'super_rare' ? 'gold' : 'normal';
    var others = CARDS.filter(function (x) {
      return x.unit === c.unit && x.id !== c.id && (x.pool || x.rarity === c.rarity);
    });
    var stops = SLOT_STOPS[c.rarity].slice();
    var reels = stops.map(function (ms) {
      var n = Math.round(ms / 1000 * SLOT_CELLS_PER_SEC), cells = [], last = -1;
      for (var i = 0; i < n; i++) {
        var x = others.length ? others[Math.floor(rnd() * others.length)] : null;
        if (x && x.id === last && others.length > 1) { i--; continue; }
        last = x ? x.id : -1;
        cells.push(x && ownedBefore && ownedBefore[x.id] ? { id: x.id, back: false } : { id: x ? x.id : 0, back: true });
      }
      cells.push({ id: c.id, back: false });
      return cells;
    });
    return { id: c.id, rarity: c.rarity, lamp: lamp, stops: stops, reels: reels };
  }

  g.MarugotoCardGame = {
    version: DATA.version, CARDS: CARDS, BY_ID: BY_ID, RARITY_ORDER: RARITY_ORDER, RARITY_LABEL: RARITY_LABEL,
    rareRate: rareRate, drawRng: drawRng, poolOf: poolOf, islandDraws: islandDraws, poolLeft: poolLeft,
    condProgress: condProgress, ownedIds: ownedIds, GIFT_COUNT: GIFT_COUNT, bonusQueue: bonusQueue,
    DECK_SIZE: DECK_SIZE, deckCount: deckCount, canAdd: canAdd, deckProblem: deckProblem,
    flipsFor: flipsFor, newBattle: newBattle, placeCard: placeCard, isOver: isOver, scoreOf: scoreOf,
    winnerOf: winnerOf, movesOf: movesOf, cpuMove: cpuMove, cpuDeck: cpuDeck, cardPower: cardPower,
    PATTERN_TEXT: PATTERN_TEXT, SLOT_STOPS: SLOT_STOPS, slotPlan: slotPlan
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
