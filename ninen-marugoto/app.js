/* 2ねん まるごと 共通部品（記録・あいことば・画面遷移・4画面の枠）。
   前半はNodeでも読めるロジック、後半はブラウザの画面。 */
(function (g) {
  'use strict';

  /* ================= ロジック ================= */
  var UNITS = (g.MarugotoKokugo || []).concat(g.MarugotoSansu || []);
  /* あいことばの記録順：国語15→算数17の32単元で固定（変更不可） */
  var UNIT_ORDER = UNITS.map(function (u) { return u.id; });

  function makeRng(seed) {
    /* 近い種（時こくなど）でも 最初の数が かたよらないように、種を かきまぜてから つかう */
    var s = seed >>> 0;
    s = Math.imul(s ^ (s >>> 16), 0x85ebca6b) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0;
    s = (s ^ (s >>> 16)) >>> 0 || 1;
    function next() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }
    return {
      next: next,
      int: function (n) { return Math.floor(next() * n); },
      range: function (a, b) { return a + Math.floor(next() * (b - a + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      shuffle: function (arr) {
        var a = arr.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(next() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
      }
    };
  }


  /* ---- ドット絵の島：32島・島の守り手・なかま・特別メダル（単元ID順＝あいことば記録順） ---- */
  var RPG = [
    ['おもちゃの しま', 'おもちゃロボ', 'ロボットの いぬ', 'animal'],
    ['えんぴつの しま', 'けしゴムかいじゅう', 'えんぴつの 木', 'plant'],
    ['どうぶつの しま', 'まよいねこ', 'しばいぬ', 'animal'],
    ['さかさまの しま', 'さかさまこうもり', 'ちょう', 'fly'],
    ['ことばの はしの しま', 'はしわたりカラス', 'とり', 'fly'],
    ['おじぎの しま', 'あいさつペンギン', 'おじぎペンギン', 'animal'],
    ['かいだんの しま', 'じゅんばんスライム', 'かいだんと 花', 'plant'],
    ['ふたごの しま', 'ふたごキツネ', 'ふたごの うさぎ', 'animal'],
    ['むかしばなしの しま', 'たぬきじいさん', 'ももの 木', 'plant'],
    ['かん字の しま', 'かん字ドラゴン', '石の とりい', 'building'],
    ['こえの しま', 'こだまクジラ', 'クジラ', 'swim'],
    ['ノートの しま', 'まちがいインクだこ', '本の 家', 'building'],
    ['はかせの しま', 'はてなフクロウ', 'みつばち', 'fly'],
    ['ものがたりの しま', 'ゆめくいバク', 'こいぬ', 'animal'],
    ['としょかんの しま', 'ほんだなゴーレム', '本の 木', 'plant'],
    ['グラフの しま', 'かぞえざる', 'さる', 'animal'],
    ['さくらんぼの しま', 'さくらんぼゴーレム', 'さくらの 木', 'plant'],
    ['とけいの しま', 'とけいカラス', 'とけい台', 'building'],
    ['ものさしの しま', 'ながいへび', 'きりん', 'animal'],
    ['ひっ算の しま', 'くり上がりゴーレム', '石の はし', 'building'],
    ['かずブロックの しま', '100の かめ', 'かめ', 'animal'],
    ['みずの しま', 'みずがめタコ', 'きんぎょの いけ', 'swim'],
    ['おおきな ひっ算の しま', 'くり上がりドラゴン', 'おしろ', 'building'],
    ['あめの しま', 'あめの あくま', 'あめの 木', 'plant'],
    ['クッキーの しま', 'くくスライム', 'クッキーやさん', 'building'],
    ['ほしの かけ算の しま', 'くくドラゴン', 'ほしの ランプ', 'thing'],
    ['さんかくの しま', 'しかくゴーレム', '三角の 家', 'building'],
    ['九九ひょうの しま', 'きまりキツネ', 'りんごの 木', 'plant'],
    ['まきじゃくの しま', 'メートルへび', '大きな 木', 'plant'],
    ['かずの 山の しま', '1000の ぞう', 'ぞう', 'animal'],
    ['はこの しま', 'はこゴーレム', 'はこの 家', 'building'],
    ['ピザの しま', 'わけわけシェフ', 'ピザやさん', 'building']
  ];
  var HERO_PATTERNS = ['男の子・けんし', '男の子・まほうつかい', '女の子・けんし', '女の子・まほうつかい'];
  var HERO_STAGE_AT = [0, 4, 10, 20, 32]; /* クリア島数で成長段階0〜4 */
  function rpgOf(unitId) {
    var i = UNIT_ORDER.indexOf(unitId);
    if (i < 0) return null;
    var r = RPG[i];
    return { index: i, island: r[0], boss: r[1], reward: r[2], kind: r[3],
      medal: r[0].replace(/の しま$/, 'の メダル') };
  }
  function clearedCount(state) {
    var st = cleanState(state), n = 0;
    UNIT_ORDER.forEach(function (id) { if (st.units[id].cleared) n++; });
    return n;
  }
  function heroStage(state) {
    var n = clearedCount(state), stage = 0;
    HERO_STAGE_AT.forEach(function (at, i) { if (n >= at) stage = i; });
    return stage;
  }
  /* れんしゅうの けっか：ぜんぶ せいかい★3・8わり以上★2・それ以外★1 */
  function sessionStars(correct, total) {
    return correct >= total ? 3 : correct >= Math.ceil(total * 0.8) ? 2 : 1;
  }
  function bossClear(correct, total) { return total > 0 && correct === total; }
  function bossLevel(level) { return Math.max(1, Math.min(3, (level | 0) + 1)); }
  /* 自分の島のコマ送り：報酬ごとに4コマ（羽・手足・しっぽ・耳・鼻・
     葉の動き＋まばたき）。シートは16列×8行、セル番号＝報酬index*4+コマ。
     コマの絵は生成画像の報酬から部分変形で作り、体の位置はずらさない
     （作り方：make-reward-frames.py）。 */
  var REWARD_FRAMES = 4;
  function rewardFramePosition(index, frame) {
    var n = index * REWARD_FRAMES + ((frame % REWARD_FRAMES) + REWARD_FRAMES) % REWARD_FRAMES;
    return (n % 16) / 15 * 100 + '% ' + Math.floor(n / 16) / 7 * 100 + '%';
  }

  /* ---- 自分の島の範囲（土台イラスト上の座標、単位は%） ----
     陸・歩ける範囲・池・海を分けて定義し、報酬の置き場所と
     生き物の経路の両方をこの範囲で判定する。建物・草木の足もとや
     陸の生き物が、海や浜辺の水際・池に出ないための決まり。
     歩ける範囲は陸より内側（草原・道・乾いた浜辺の手前まで）で、
     池のまわりを回る形にしてある。 */
  var ISLAND_LAND_POLYGON = [
    [15, 30], [18, 23], [24, 17], [33, 13.5], [43, 14], [52, 17],
    [58, 15], [66, 13], [75, 15], [82, 19], [86, 25], [88, 32],
    [86, 39], [88, 46], [90, 54], [88, 62], [84, 68], [78, 73],
    [70, 77], [61, 80], [52, 82.5], [43, 82], [35, 78], [27, 73],
    [20, 68], [14, 62], [10.5, 54], [10, 45], [11, 37]
  ];
  var ISLAND_WALK_POLYGON = [
    [17, 34], [20, 27], [26, 20], [35, 16.5], [45, 17], [53, 20],
    [56, 24], [56, 32], [58, 38], [64, 41], [74, 41], [82, 44],
    [82, 52], [82, 59], [79, 65], [74, 71], [65, 75], [55, 78],
    [46, 78.5], [37, 75], [29, 70], [22, 65], [16, 59], [15, 51],
    [15, 42]
  ];
  var ISLAND_POND = { x: 68, y: 28.5, rx: 11, ry: 7 };
  /* 報酬ごとの置き場所 [x%, 足もとのy%, 大きさ%]。
     建物・草木は足もとの左右まで陸の上、陸の生き物は歩ける範囲、
     とぶものは空、クジラは海、きんぎょは池の中に置く。 */
  var REWARD_SPOTS = [
    [73, 41, 7.8],   /* ロボットの いぬ */
    [24, 38, 8.2],   /* えんぴつの 木 */
    [38, 74, 7.8],   /* しばいぬ */
    [34, 23, 5.4],   /* ちょう */
    [57, 17, 5.8],   /* とり */
    [63, 74, 7.4],   /* おじぎペンギン */
    [44, 66, 8.2],   /* かいだんと 花 */
    [55, 36, 7.8],   /* ふたごの うさぎ */
    [35, 38, 8.2],   /* ももの 木 */
    [18, 54, 8.6],   /* 石の とりい */
    [11, 88, 10],    /* クジラ（海） */
    [56, 53, 8.6],   /* 本の 家 */
    [76, 19, 5.4],   /* みつばち */
    [56, 77, 7.8],   /* こいぬ */
    [47, 39, 8.2],   /* 本の 木 */
    [50, 52, 7.6],   /* さる */
    [26, 67, 8],     /* さくらの 木 */
    [42, 53, 8.6],   /* とけい台 */
    [63, 62, 8.6],   /* きりん */
    [69, 68, 9],     /* 石の はし */
    [26, 50, 7.4],   /* かめ */
    [68, 34, 6],     /* きんぎょの いけ（池） */
    [31, 55, 9],     /* おしろ */
    [82, 46, 8],     /* あめの 木 */
    [68, 53, 8.6],   /* クッキーやさん */
    [86, 59, 6.2],   /* ほしの ランプ */
    [55, 67, 8.6],   /* 三角の 家 */
    [34, 65, 8.2],   /* りんごの 木 */
    [60, 41, 8.6],   /* 大きな 木 */
    [16, 40, 8.6],   /* ぞう */
    [79, 55, 8.2],   /* はこの 家 */
    [78, 69, 8.6]    /* ピザやさん */
  ];
  var HERO_SPOT = [48, 79, 8.8]; /* 勇者も浜辺の水際ではなく草地に立つ */
  /* 陸の生き物の経由点。近くの経由点同士だけをつなぎ、線分全体が
     歩ける範囲の中で、建物・木・勇者の足もとを通らない経路だけを使う。 */
  var LAND_POINTS = [
    [20, 31], [27, 24], [36, 20], [46, 20], [54, 23], [54, 31],
    [50, 38], [20, 40], [24, 45], [35, 45], [49, 46], [62, 46],
    [73, 46], [78, 43], [81, 50], [23, 48], [25, 52], [36, 52],
    [48, 53], [61, 54], [73, 55], [80, 59], [21, 61], [30, 62],
    [39, 62], [50, 62], [63, 64], [73, 63], [79, 61], [29, 69],
    [39, 72], [49, 74], [59, 75], [69, 72], [58, 71]
  ];
  var SEA_POINTS = [[9, 88], [15, 91], [22, 90], [17, 86], [10, 83]];
  function pointInPolygon(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) &&
          x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function pondValue(x, y, pad) {
    var dx = (x - ISLAND_POND.x) / (ISLAND_POND.rx + (pad || 0));
    var dy = (y - ISLAND_POND.y) / (ISLAND_POND.ry + (pad || 0) * 0.6);
    return dx * dx + dy * dy;
  }
  function isIslandLandPoint(x, y) {
    return pointInPolygon(x, y, ISLAND_LAND_POLYGON) && pondValue(x, y, 0) > 1;
  }
  function isIslandWalkPoint(x, y) {
    return pointInPolygon(x, y, ISLAND_WALK_POLYGON) && pondValue(x, y, 1) > 1;
  }
  function isIslandPondPoint(x, y) { return pondValue(x, y, 0) <= 1; }
  function isIslandSeaPoint(x, y) {
    /* クジラの泳ぐ南西の海。陸と池のどちらでもない場所だけ。 */
    return x >= 4 && x <= 27 && y >= 78 && y <= 95 &&
      !pointInPolygon(x, y, ISLAND_LAND_POLYGON) && !isIslandPondPoint(x, y);
  }
  function isIslandSkyPoint(x, y) { return x >= 13 && x <= 89 && y >= 9 && y <= 33; }
  function islandStaticObstacle(x, y) {
    for (var i = 0; i < REWARD_SPOTS.length; i++) {
      if (['plant', 'building', 'thing'].indexOf(RPG[i][3]) < 0) continue;
      var s = REWARD_SPOTS[i];
      var dx = (x - s[0]) / (s[2] * 0.36), dy = (y - (s[1] - 0.5)) / 2.8;
      if (dx * dx + dy * dy < 1) return true;
    }
    var hx = (x - HERO_SPOT[0]) / 3.4, hy = (y - (HERO_SPOT[1] - 0.5)) / 2.8;
    return hx * hx + hy * hy < 1;
  }
  function islandSegmentSafe(a, b, check) {
    var steps = 60;
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      if (!check(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
    return true;
  }
  function islandWalkSegmentSafe(a, b) {
    var dx = b[0] - a[0], dy = (b[1] - a[1]) * 1.5;
    if (Math.sqrt(dx * dx + dy * dy) > 19) return false;
    return islandSegmentSafe(a, b, function (x, y) {
      return isIslandWalkPoint(x, y) && !islandStaticObstacle(x, y);
    });
  }
  var islandWalkGraph = null;
  function buildIslandWalkGraph() {
    if (islandWalkGraph) return islandWalkGraph;
    islandWalkGraph = LAND_POINTS.map(function (p, i) {
      var edges = [];
      LAND_POINTS.forEach(function (q, j) {
        if (i !== j && islandWalkSegmentSafe(p, q)) edges.push(j);
      });
      return edges;
    });
    return islandWalkGraph;
  }
  /* 現在地から経由点toIndexまでの、安全な経路（経由点の列）を返す。
     見つからなければ空の列。途中の線分もすべて歩ける範囲の中。 */
  function islandWalkPath(from, toIndex) {
    var graph = buildIslandWalkGraph();
    var dist = {}, prev = {}, done = {}, queue = [];
    LAND_POINTS.forEach(function (p, i) {
      if (Math.abs(p[0] - from[0]) < 0.01 && Math.abs(p[1] - from[1]) < 0.01) {
        dist[i] = 0; queue.push(i);
      } else if (islandWalkSegmentSafe(from, p)) {
        var dx = p[0] - from[0], dy = (p[1] - from[1]) * 1.5;
        dist[i] = Math.sqrt(dx * dx + dy * dy); prev[i] = -1; queue.push(i);
      }
    });
    while (queue.length) {
      queue.sort(function (a, b) { return dist[a] - dist[b]; });
      var cur = queue.shift();
      if (done[cur]) continue;
      done[cur] = true;
      if (cur === toIndex) break;
      graph[cur].forEach(function (next) {
        var dx = LAND_POINTS[next][0] - LAND_POINTS[cur][0];
        var dy = (LAND_POINTS[next][1] - LAND_POINTS[cur][1]) * 1.5;
        var nd = dist[cur] + Math.sqrt(dx * dx + dy * dy);
        if (dist[next] === undefined || nd < dist[next]) {
          dist[next] = nd; prev[next] = cur; queue.push(next);
        }
      });
    }
    if (dist[toIndex] === undefined) return [];
    var path = [], at = toIndex;
    while (at !== undefined && at >= 0) {
      path.unshift(LAND_POINTS[at].slice());
      at = prev[at];
    }
    return path;
  }

  /* ---- 記録 ---- */
  function newState(num) {
    var units = {};
    UNIT_ORDER.forEach(function (id) { units[id] = { level: 0, tashikame: 0, cleared: false }; });
    return { num: num || 1, hero: null, units: units };
  }
  function cleanState(st) {
    var out = newState(st && st.num ? Math.min(50, Math.max(1, st.num | 0)) : 1);
    if (st && [0, 1, 2, 3].indexOf(st.hero) >= 0) out.hero = st.hero;
    if (st && st.units) UNIT_ORDER.forEach(function (id) {
      var u = st.units[id] || {};
      var tashikame = Math.min(3, Math.max(0, u.tashikame | 0));
      out.units[id] = {
        level: Math.min(3, Math.max(0, u.level | 0)),
        tashikame: tashikame,
        /* 旧記録（たしかめ満点）はクリア済みとして引き継ぐ */
        cleared: !!u.cleared || tashikame === 3
      };
    });
    return out;
  }

  /* ---- あいことば（39字、版数2） ----
     先頭1字「ま」＝このアプリの印。残り38字×5ビット＝190ビットに
     版数4＋32単元×5ビット（レベル2＋たしかめ2＋クリア1）＋勇者3ビット
     （選択済み1＋パターン2）＋成長段階3＋照合20＝190ビットを入れる。
     出席番号は入れず、照合と混ぜる（他人のあいことばは自分の番号では開けない）。
     旧版32字（版数1）も読み込める（満点＝クリア、勇者は未選択）。 */
  var AK = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみ';
  var AK_HEAD = 'ま';
  var AK_LEN = 39;
  function hashBits(str, bits) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < str.length; i++) {
      h1 = Math.imul(h1 ^ str.charCodeAt(i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 + str.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
    }
    var out = [];
    var x = h1, y = h2;
    for (var k = 0; k < bits; k++) {
      if (k % 16 === 0) {
        x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
        x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
        y = Math.imul(y ^ (y >>> 15), 0x2c1b3c6d) >>> 0;
        y = Math.imul(y ^ (y >>> 12), 0x297a2d39) >>> 0;
      }
      out.push(((k < 16 ? x : y) >>> (31 - (k % 16))) & 1);
    }
    return out;
  }
  var scrambleKeys = {};
  function scramble(bits, num) {
    var kk = num + ':' + bits.length;
    var key = scrambleKeys[kk] || (scrambleKeys[kk] = hashBits('marugoto-key-' + num, bits.length));
    return bits.map(function (b, i) { return b ^ key[i]; });
  }
  function pushBits(bits, value, width) {
    for (var j = width - 1; j >= 0; j--) bits.push((value >> j) & 1);
  }
  function readBits(bits, offset, width) {
    var v = 0;
    for (var j = 0; j < width; j++) v = (v << 1) | bits[offset + j];
    return v;
  }
  function akEncode(state, num) {
    var st = cleanState(state);
    var bits = [0, 0, 1, 0]; /* 版数2 */
    UNIT_ORDER.forEach(function (id) {
      var u = st.units[id];
      pushBits(bits, u.level, 2);
      pushBits(bits, u.tashikame, 2);
      bits.push(u.cleared ? 1 : 0);
    });
    bits.push(st.hero === null ? 0 : 1);
    pushBits(bits, st.hero === null ? 0 : st.hero, 2);
    pushBits(bits, heroStage(st), 3);
    var check = hashBits('marugoto-check-' + num + '-' + bits.join(''), 20);
    bits = scramble(bits.concat(check), num);
    var code = AK_HEAD;
    for (var i = 0; i < 38; i++) code += AK[readBits(bits, i * 5, 5)];
    return code;
  }
  function akDecode(code, num) {
    var s = String(code || '').replace(/[\s　]/g, '')
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    var chars = Array.from(s);
    if (chars.length !== AK_LEN && chars.length !== 32) return { error: 'len' };
    if (chars[0] !== AK_HEAD) return { error: 'app' };
    var bits = [];
    for (var i = 1; i < chars.length; i++) {
      var v = AK.indexOf(chars[i]);
      if (v < 0) return { error: 'char' };
      pushBits(bits, v, 5);
    }
    bits = scramble(bits, num);
    var version = readBits(bits, 0, 4);
    var st = newState(num);
    if (version === 1 && chars.length === 32) { /* 旧版 */
      var payload1 = bits.slice(0, 132);
      if (hashBits('marugoto-check-' + num + '-' + payload1.join(''), 20).join('') !==
          bits.slice(132, 152).join('')) return { error: 'check' };
      if (bits.slice(152).join('') !== '000') return { error: 'check' };
      UNIT_ORDER.forEach(function (id, idx) {
        var o = 4 + idx * 4;
        var tashikame = readBits(payload1, o + 2, 2);
        st.units[id] = { level: readBits(payload1, o, 2), tashikame: tashikame,
          cleared: tashikame === 3 };
      });
      return { st: st };
    }
    if (version !== 2 || chars.length !== AK_LEN) return { error: 'check' };
    var payload = bits.slice(0, 170);
    if (hashBits('marugoto-check-' + num + '-' + payload.join(''), 20).join('') !==
        bits.slice(170, 190).join('')) return { error: 'check' };
    UNIT_ORDER.forEach(function (id, idx) {
      var o = 4 + idx * 5;
      st.units[id] = {
        level: readBits(payload, o, 2),
        tashikame: readBits(payload, o + 2, 2),
        cleared: payload[o + 4] === 1
      };
    });
    if (payload[164] === 1) st.hero = readBits(payload, 165, 2);
    if (readBits(payload, 167, 3) !== heroStage(st)) return { error: 'check' };
    return { st: cleanState(st) };
  }
  /* ---- あいことばの 書きまちがいを なおす ----
     子どもは ノートに 手で 書き写すので、にた 字（さ/ち・は/ほ・ぬ/め など）や、
     1字 ぬけ・1字 多い が おきる。照合（20ビット）で たしかめながら、
     1か所だけ なおして ひらける ものが 1つだけ あれば、それを つかう。 */
  var AK_SMALL = { 'ぁ': 'あ', 'ぃ': 'い', 'ぅ': 'う', 'ぇ': 'え', 'ぉ': 'お', 'っ': 'つ' };
  /* あいことばに つかわない 字で、手書きで にて いる 字 */
  var AK_LOOKALIKE = { 'め': 'ぬ', 'れ': 'ね', 'わ': 'ね', 'り': 'い', 'を': 'お' };
  function akNormalize(code) {
    var s = String(code || '').replace(/[\s　]/g, '')
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    if (s.normalize) s = s.normalize('NFD').replace(/[\u3099\u309a]/g, '').normalize('NFC');
    return Array.from(s).map(function (c) {
      return AK_SMALL[c] || AK_LOOKALIKE[c] || c;
    }).join('');
  }
  /* ASCII（QRコード用）：1字を 0-9a-v の 1字に する */
  var AK_ASCII = '0123456789abcdefghijklmnopqrstuv';
  function akToAscii(code) {
    return Array.from(code).map(function (c, i) {
      return i === 0 ? 'M' : AK_ASCII.charAt(AK.indexOf(c));
    }).join('');
  }
  function akFromAscii(s) {
    if (!/^M[0-9a-v]{38}$/i.test(s)) return null;
    return AK_HEAD + Array.from(s.slice(1).toLowerCase()).map(function (c) {
      return AK.charAt(AK_ASCII.indexOf(c));
    }).join('');
  }
  function akDecodeFix(code, num) {
    var s = akNormalize(code);
    var res = akDecode(s, num);
    if (!res.error) return { st: res.st, fixed: [], normalized: s };
    if (res.error === 'app' && Array.from(s).length !== AK_LEN - 1) return res;
    var chars = Array.from(s);
    if (chars.length === AK_LEN - 1 && chars[0] !== AK_HEAD) chars.unshift(AK_HEAD);
    if (chars[0] !== AK_HEAD) return { error: 'app' };
    var found = [];
    function tryCode(arr, fix) {
      var r = akDecode(arr.join(''), num), joined = arr.join('');
      /* 同じ 字が ならんで いる 所は、どちらを なおしても 同じ あいことばに なる */
      if (!r.error && !found.some(function (f) { return f.normalized === joined; })) {
        found.push({ st: r.st, fixed: fix, normalized: joined });
      }
      return found.length > 1;
    }
    var i, k;
    if (chars.length === AK_LEN) {
      /* 1字 ちがう：つかえない 字の 所が あれば そこだけ、なければ ぜんぶの 所 */
      var bad = [];
      for (i = 1; i < chars.length; i++) if (AK.indexOf(chars[i]) < 0) bad.push(i);
      if (bad.length > 1) return { error: 'char' };
      var spots = bad.length ? bad : chars.map(function (_, j) { return j; }).slice(1);
      for (var si = 0; si < spots.length; si++) {
        i = spots[si];
        for (k = 0; k < AK.length; k++) {
          if (AK.charAt(k) === chars[i]) continue;
          var a = chars.slice(); a[i] = AK.charAt(k);
          if (tryCode(a, [{ pos: i, from: chars[i], to: AK.charAt(k) }])) return { error: 'check' };
        }
      }
    } else if (chars.length === AK_LEN - 1) {
      /* 1字 ぬけて いる */
      for (i = 1; i <= chars.length; i++) {
        for (k = 0; k < AK.length; k++) {
          var b = chars.slice(); b.splice(i, 0, AK.charAt(k));
          if (tryCode(b, [{ pos: i, from: '', to: AK.charAt(k) }])) return { error: 'check' };
        }
      }
    } else if (chars.length === AK_LEN + 1) {
      /* 1字 多い */
      for (i = 1; i < chars.length; i++) {
        var c2 = chars.slice(); c2.splice(i, 1);
        if (tryCode(c2, [{ pos: i, from: chars[i], to: '' }])) return { error: 'check' };
      }
    } else {
      return res;
    }
    if (found.length === 1) return found[0];
    return { error: res.error === 'len' ? 'len' : res.error === 'char' ? 'char' : 'check' };
  }
  function akGroups(code) {
    return String(code).replace(/(.{4})(?=.)/g, '$1 ');
  }

  /* ---- ふりがな ----
     1) 記法 {漢字|かんじ} は そのまま ルビにする（3年いじょうの 字など）。
     2) それ以外の 2年の 漢字は、data/furigana.js の 辞書で 自動で ルビを ふる。
        辞書の キーは 漢字の つながり（数字の あとは 先頭に #）、値は
        { つづく ひらがな: 読み }（"" ふつう、"$" ひらがなが つづかない、
        "^" ひらがなの すぐ あと）。辞書に ない 字には ふらない（まちがった
        読みを 出さないため）。
     3) 国10（かん字）の 画面は 読みが 答えに なるので 自動ルビを 止める
        （autoRuby = false）。 */
  var autoRuby = true;
  var KANJI_CH = /[\u3400-\u9fff\u3005]/;
  var HIRA_CH = /[\u3041-\u3093]/;
  var PARTICLE_CH = /[をにがはのへもやとで]/;
  function htmlText(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /* 数字の あとの 読みかえ（1分→いっぷん の「ぷん」など） */
  function counterReading(key, reading, digit) {
    if (digit === null) return reading;
    if (/^#分/.test(key) && /^ふん/.test(reading) && '134680'.indexOf(digit) >= 0) {
      return 'ぷん' + reading.slice(2);
    }
    if (key === '#羽') return digit === '3' ? 'ば' : ('680'.indexOf(digit) >= 0 ? 'ぱ' : 'わ');
    return reading;
  }
  function furiganaEntry(key, next, afterHira) {
    var dict = g.MarugotoFurigana;
    var e = dict && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : null;
    if (!e) return null;
    /* ひらがなの すぐ あとの にごり（なき声・かけ算）は、つづく かなより 先に みる */
    if (afterHira && e['^']) return e['^'];
    if (next) {
      if (next.length >= 2 && e[next.slice(0, 2)]) return e[next.slice(0, 2)];
      if (e[next.charAt(0)]) return e[next.charAt(0)];
    }
    if (!next && e.$) return e.$;
    return e[''] || null;
  }
  /* 漢字の つながり run に ルビを ふった HTML を かえす */
  function rubyRun(run, next, afterHira, digit) {
    var chars = Array.from(run), out = '', i = 0;
    while (i < chars.length) {
      var found = null;
      for (var j = chars.length; j > i; j--) {
        var sub = chars.slice(i, j).join('');
        var nx = j === chars.length ? next : '';
        var ah = i === 0 ? afterHira : false;
        if (i === 0 && digit !== null) {
          var r0 = furiganaEntry('#' + sub, nx, ah);
          if (r0) { found = { len: j - i, s: sub, r: counterReading('#' + sub, r0, digit) }; break; }
        }
        var r1 = furiganaEntry(sub, nx, ah);
        if (r1) { found = { len: j - i, s: sub, r: r1 }; break; }
      }
      if (found) {
        out += '<ruby>' + found.s + '<rt>' + found.r + '</rt></ruby>';
        i += found.len;
      } else {
        out += chars[i]; i++;
      }
    }
    return out;
  }
  function autoRubyText(text) {
    var chars = Array.from(String(text)), out = '';
    for (var i = 0; i < chars.length;) {
      if (!KANJI_CH.test(chars[i])) { out += htmlText(chars[i]); i++; continue; }
      var j = i;
      while (j < chars.length && KANJI_CH.test(chars[j])) j++;
      var run = chars.slice(i, j).join('');
      var next = '';
      for (var k = j; k < j + 2 && k < chars.length && HIRA_CH.test(chars[k]); k++) next += chars[k];
      /* 「3分の1」のように「の」の あとに 数字が つづく ときは「の#」 */
      if (next.charAt(0) === 'の' && /[0-9０-９]/.test(chars[j + 1] || '')) next = 'の#';
      var prev = i > 0 ? chars[i - 1] : '';
      var digit = /[0-9]/.test(prev) ? prev : (/[０-９]/.test(prev) ? String.fromCharCode(prev.charCodeAt(0) - 0xfee0) :
        /* 「○分あと」「□時□分」の ○・□ も 数字と して 読む（ふん・じ） */
        (/[○□]/.test(prev) ? '2' : null));
      /* 「なき声」の ように ひらがなに つづく ときは にごる。ただし
         ことばの 頭の「お」「ご」（お話・ご本）と、前が 助詞の とき
         （声に・だんを声に など）は べつ */
      var afterHira = HIRA_CH.test(prev) && !PARTICLE_CH.test(prev) &&
        !(/[おご]/.test(prev) && !(i > 1 && HIRA_CH.test(chars[i - 2])));
      out += rubyRun(run, next, afterHira, digit);
      i = j;
    }
    return out;
  }
  function rubyHtml(text, auto) {
    var src = String(text), out = '', last = 0, m;
    var useAuto = auto === undefined ? autoRuby : auto;
    var re = /\{([^|{}]+)\|([^{}]+)\}/g;
    while ((m = re.exec(src))) {
      var before = src.slice(last, m.index);
      out += useAuto ? autoRubyText(before) : htmlText(before);
      out += '<ruby>' + htmlText(m[1]) + '<rt>' + htmlText(m[2]) + '</rt></ruby>';
      last = re.lastIndex;
    }
    var rest = src.slice(last);
    return out + (useAuto ? autoRubyText(rest) : htmlText(rest));
  }
  function plainText(text) { /* 漢字のまま */
    return String(text).replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1');
  }
  /* 属性・SVGの<text>・textarea など、ルビを入れられない所に使う */
  function escText(text) { return htmlText(plainText(text)); }

  var UI_TEXT = [
    '2ねん まるごと', 'こくご', 'さんすう', 'しゅっせき ばんごう', 'あいことば',
    'あいことばを 見る', 'あいことばを 入れる', 'きょうの おすすめ', '先生の がめん',
    'もどる', 'ちずへ もどる', 'わかる', 'やってみる', 'れんしゅう', 'たしかめ',
    'つぎへ', 'ヒント', 'もう いちど', 'せいかい', 'おしい', '答えは', 'おしまい',
    'じゅんびちゅう', 'はじめる', 'すすみぐあい', 'レベル', 'ごうかく', 'まんてん',
    'もう 少し', 'よく がんばりました', 'ふりがな', '音', 'とじる',
    '入れる', 'これで よいですか', 'ちがう アプリの あいことばです',
    'あいことばが ちがいます。しゅっせき ばんごうと 字を たしかめて ください。',
    '字の 数が ちがいます。39字で 入れて ください。',
    'つかえない 字が 入って います。',
    'つづきから はじめられます',
    'もんだい', 'もん中', 'もん せいかい', 'つぎの たんげんへ', 'ちずへ',
    'もっと れんしゅう する', 'もっと れんしゅうは こちら',
    'まとまり', 'ぜんぶ', 'できた', 'けす', 'もう いちど 書いて みよう',
    '音の 読み方', 'ことばの 読み方',
    'しまの ちず', '自分の しま', 'とくべつメダル', 'メダルいちらん', 'さいごの チャレンジ',
    'たんけんする 子を えらぼう', '男の子', '女の子', 'けんし', 'まほうつかい',
    '見た目を かえる', 'たんけん', 'クリア', 'ごほうび', 'しまの まもり手'
  ];

  /* ---- なぞり書きの判定 ----
     340px四方の書くわくを5pxのマス（68×68）に分け、見本の字のマス
     （glyph）と、なぞったマス（touched：線の太さの半分7pxの範囲）を
     くらべる。ぐちゃぐちゃに ぬりつぶしても合格しないように、次を
     すべて満たしたときだけ合格にする（筆順は見ない）。
       coverage … 見本のマスのうち、なぞった線から15px以内にある割合
       inside   … なぞったマスのうち、見本の線の上か5px以内にある割合
       far      … なぞったマスのうち、見本の線から20pxより遠い割合
       ink      … なぞったマスの数 ÷ 見本のマスの数（ぬりすぎ）
       strokes  … 書いた画の数（指をはなした回数）。2画以上 */
  var TRACE_SIZE = 340, TRACE_CELL = 5, TRACE_N = TRACE_SIZE / TRACE_CELL;
  var TRACE_RULE = { coverage: 0.7, inside: 0.75, far: 0.08, ink: 1.15, strokes: 2 };
  function traceDistances(mask) {
    /* mask のマスからの距離（マス数、8方向）。マスがなければ大きな数 */
    var N = TRACE_N, dist = new Array(N * N), queue = [], head = 0;
    for (var i = 0; i < N * N; i++) {
      if (mask[i]) { dist[i] = 0; queue.push(i); } else dist[i] = 9999;
    }
    while (head < queue.length) {
      var c = queue[head++], x = c % N, y = (c - x) / N;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        var n = ny * N + nx;
        if (dist[n] > dist[c] + 1) { dist[n] = dist[c] + 1; queue.push(n); }
      }
    }
    return dist;
  }
  function traceTouchedCells(strokes) {
    /* strokes: [[{x,y},…],…]（340px四方の座標）→ なぞったマス */
    var N = TRACE_N, C = TRACE_CELL, R = 7, out = new Array(N * N).fill(0);
    function mark(px, py) {
      var x0 = Math.max(0, Math.floor((px - R) / C)), x1 = Math.min(N - 1, Math.floor((px + R) / C));
      var y0 = Math.max(0, Math.floor((py - R) / C)), y1 = Math.min(N - 1, Math.floor((py + R) / C));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var cx = x * C + C / 2, cy = y * C + C / 2;
        if ((cx - px) * (cx - px) + (cy - py) * (cy - py) <= R * R) out[y * N + x] = 1;
      }
    }
    (strokes || []).forEach(function (st) {
      for (var i = 0; i < st.length; i++) {
        var a = st[i], b = st[i + 1] || st[i];
        var steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
        for (var k = 0; k <= steps; k++) mark(a.x + (b.x - a.x) * k / steps, a.y + (b.y - a.y) * k / steps);
      }
    });
    return out;
  }
  function judgeTraceCells(glyph, touched, strokeCount) {
    var N2 = TRACE_N * TRACE_N, gTotal = 0, tTotal = 0;
    for (var i = 0; i < N2; i++) { if (glyph[i]) gTotal++; if (touched[i]) tTotal++; }
    var r = { ok: false, coverage: 0, inside: 0, far: 1, ink: 0, strokes: strokeCount | 0 };
    if (!gTotal || !tTotal) return r;
    var distG = traceDistances(glyph), distT = traceDistances(touched);
    var covered = 0, inside = 0, far = 0;
    for (var j = 0; j < N2; j++) {
      if (glyph[j] && distT[j] <= 3) covered++;
      if (touched[j]) {
        if (distG[j] <= 1) inside++;
        if (distG[j] > 4) far++;
      }
    }
    r.coverage = covered / gTotal; r.inside = inside / tTotal;
    r.far = far / tTotal; r.ink = tTotal / gTotal;
    r.ok = r.coverage >= TRACE_RULE.coverage && r.inside >= TRACE_RULE.inside &&
      r.far <= TRACE_RULE.far && r.ink <= TRACE_RULE.ink && r.strokes >= TRACE_RULE.strokes;
    return r;
  }


  /* ---- 先生設定（段階5） ----
     設定はブラウザ保存のみ。あいことばの記録（単元ID順・39字）には触れない。
     数字（PIN）は設定コードに含めない。 */
  function defaultTeacher() {
    return { pin: '0000', hidden: {}, order: { kokugo: [], sansu: [] },
      renshu: 10, tashikame: 5, timeLimit: false, timeSec: 30, showLinks: true };
  }
  function cleanTeacher(t) {
    var out = defaultTeacher();
    if (!t || typeof t !== 'object') return out;
    if (/^[0-9]{4}$/.test(String(t.pin || ''))) out.pin = String(t.pin);
    if (t.hidden) UNITS.forEach(function (u) { if (t.hidden[u.id]) out.hidden[u.id] = true; });
    ['kokugo', 'sansu'].forEach(function (sub) {
      var seen = {};
      out.order[sub] = ((t.order && t.order[sub]) || []).filter(function (id) {
        var u = UNITS.filter(function (x) { return x.id === id && x.subject === sub; })[0];
        if (!u || seen[id]) return false;
        seen[id] = true; return true;
      });
    });
    if ([5, 10, 15].indexOf(t.renshu) >= 0) out.renshu = t.renshu;
    if ([5, 10].indexOf(t.tashikame) >= 0) out.tashikame = t.tashikame;
    out.timeLimit = !!t.timeLimit;
    out.timeSec = Math.min(180, Math.max(10, (t.timeSec | 0) || 30));
    out.showLinks = t.showLinks !== false;
    return out;
  }
  function orderedUnits(subject, teacher) {
    var tc = cleanTeacher(teacher);
    var base = UNITS.filter(function (u) { return u.subject === subject; });
    var byId = {};
    base.forEach(function (u) { byId[u.id] = u; });
    var out = tc.order[subject].map(function (id) { return byId[id]; }).filter(Boolean);
    base.forEach(function (u) { if (out.indexOf(u) < 0) out.push(u); });
    return out;
  }
  function isUnitOpen(u, teacher) {
    return !!(u && u.ready && !cleanTeacher(teacher).hidden[u.id]);
  }
  function sessionCount(mode, teacher, u) {
    var tc = cleanTeacher(teacher);
    if (mode === 'yatte') return 3;
    if (mode === 'renshu') return tc.renshu;
    return tc.tashikame || (u && u.tashikame && u.tashikame.count) || 5;
  }
  /* れんしゅうでまちがえた問題は、ほかの問題を3問はさんでから
     もう一度出す（すぐ出すと答えを写すだけになるため）。
     のこりの問題が足りないときは、さいごに出す。 */
  var RETRY_GAP = 3;
  function scheduleRetry(s, q) {
    s.retryLater.push({ q: q, due: s.index + RETRY_GAP + 1 });
  }
  function advanceSession(s) {
    s.index++;
    if (s.retryLater.length &&
        (s.index >= s.retryLater[0].due || s.index >= s.queue.length)) {
      s.queue.splice(s.index, 0, s.retryLater.shift().q);
    }
    return s.index < s.queue.length;
  }
  function isLastQuestion(s) {
    return s.index >= s.queue.length - 1 && !s.retryLater.length;
  }
  function passCount(total) { return Math.ceil(total * 0.8); } /* 5問→4問、10問→8問 */
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64Encode(str) { /* UTF-8文字列→Base64（ブラウザ・Node共通） */
    var bytes = unescape(encodeURIComponent(str)), out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var a = bytes.charCodeAt(i), b = bytes.charCodeAt(i + 1), c = bytes.charCodeAt(i + 2);
      out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] +
        (isNaN(b) ? '=' : B64[((b & 15) << 2) | (c >> 6)]) +
        (isNaN(c) ? '=' : B64[c & 63]);
    }
    return out;
  }
  function b64Decode(s) {
    var bytes = '', buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '=') break;
      var v = B64.indexOf(s[i]);
      if (v < 0) throw new Error('b64');
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; bytes += String.fromCharCode((buf >> bits) & 255); }
    }
    return decodeURIComponent(escape(bytes));
  }
  function teacherCodeEncode(teacher) {
    var tc = cleanTeacher(teacher);
    delete tc.pin;
    return 'MG1.' + b64Encode(JSON.stringify(tc));
  }
  function teacherCodeDecode(code, keepPin) {
    try {
      var s = String(code || '').trim();
      if (s.indexOf('MG1.') !== 0) return { error: 'format' };
      var obj = JSON.parse(b64Decode(s.slice(4)));
      var tc = cleanTeacher(obj);
      tc.pin = /^[0-9]{4}$/.test(String(keepPin || '')) ? String(keepPin) : '0000';
      return { teacher: tc };
    } catch (e) { return { error: 'format' }; }
  }
  /* クラスの進み具合：1行1人「出席番号 あいことば」。画面内処理のみ。 */
  function parseClass(text) {
    var rows = [], errors = [], seen = {};
    String(text || '').split(/\r?\n/).forEach(function (line, idx) {
      var raw = line.trim();
      if (!raw) return;
      if (/出席番号|あいことば/.test(raw) && !/[0-9]/.test(raw.replace(/32/g, ''))) return;
      var compact = raw.replace(/[\s　,、\t]/g, '').replace(/番/g, '');
      var m = compact.match(/^([0-9]{1,2})(.+)$/);
      if (!m) { errors.push({ line: idx + 1, msg: '出席番号とあいことばの形になっていません' }); return; }
      var num = parseInt(m[1], 10);
      if (num < 1 || num > 50) { errors.push({ line: idx + 1, msg: '出席番号は1〜50です' }); return; }
      if (seen[num]) { errors.push({ line: idx + 1, msg: '出席番号' + num + 'が重なっています' }); return; }
      var res = akDecodeFix(m[2], num);
      if (res.error) {
        errors.push({ line: idx + 1, msg: '出席番号' + num + 'のあいことばが開けません（番号か字のまちがい）' });
        return;
      }
      if (res.fixed && res.fixed.length) {
        var f = res.fixed[0];
        errors.push({ line: idx + 1, msg: '出席番号' + num + 'は、' + (f.pos + 1) + '字目を' +
          (f.from && f.to ? '「' + f.from + '」→「' + f.to + '」に直して' : f.to ? '補って' : '消して') +
          '開きました（正しいあいことば：' + akGroups(res.normalized) + '）', fixed: true });
      }
      seen[num] = true;
      rows.push({ num: num, state: res.st });
    });
    rows.sort(function (a, b) { return a.num - b.num; });
    return { rows: rows, errors: errors };
  }
  var TASHIKAME_LABEL = ['未実施', '不合格', '合格', '満点'];
  function classCsv(rows) {
    function cell(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }
    var head = ['出席番号', 'たんけんする子', '特別メダル数'].concat(UNITS.map(function (u) {
      return (u.subject === 'kokugo' ? '国語' : '算数') + u.order + ' ' + plainText(u.name) +
        '（' + plainText(rpgOf(u.id).island) + '）';
    }));
    var lines = [head.map(cell).join(',')];
    (rows || []).forEach(function (r) {
      var st = cleanState(r.state);
      lines.push([r.num,
        st.hero === null ? '未選択' : HERO_PATTERNS[st.hero],
        clearedCount(st)
      ].concat(UNITS.map(function (u) {
        var x = st.units[u.id];
        return 'Lv' + x.level + '・' + TASHIKAME_LABEL[x.tashikame] +
          (x.cleared ? '・特別メダル' : '');
      })).map(cell).join(','));
    });
    return lines.join('\r\n');
  }
  /* 印刷プリント用の問題。答えは問題と同じ生成結果から取る（別ページ用）。 */
  function makePrintQuestions(u, count, level, rng) {
    var out = [], seen = {}, guard = 0;
    while (out.length < count && guard++ < count * 60) {
      var q = u.mondai.make(rng, level, 'tashikame', 0);
      var key = q.text + '|' + (q.choices || []).join('|') + '|' + (q.trace ? q.trace.ch : '');
      if (seen[key]) continue;
      seen[key] = true;
      out.push({
        text: q.text, choices: q.choices || null,
        answer: q.trace ? null : q.answer,
        answerText: q.trace ? q.trace.ch : q.choices[q.answer],
        explain: q.explain, visual: q.visual || null,
        trace: q.trace ? { ch: q.trace.ch } : null
      });
    }
    return out;
  }

  g.Marugoto = {
    UNITS: UNITS, UNIT_ORDER: UNIT_ORDER, makeRng: makeRng,
    TRACE_SIZE: TRACE_SIZE, TRACE_N: TRACE_N, TRACE_RULE: TRACE_RULE,
    traceTouchedCells: traceTouchedCells, judgeTraceCells: judgeTraceCells,
    traceDistances: traceDistances,
    newState: newState, cleanState: cleanState,
    AK: AK, AK_LEN: AK_LEN, akEncode: akEncode, akDecode: akDecode, akGroups: akGroups,
    akDecodeFix: akDecodeFix, akNormalize: akNormalize, akToAscii: akToAscii, akFromAscii: akFromAscii,
    RPG: RPG, HERO_PATTERNS: HERO_PATTERNS, HERO_STAGE_AT: HERO_STAGE_AT,
    rpgOf: rpgOf, clearedCount: clearedCount, heroStage: heroStage,
    bossClear: bossClear, bossLevel: bossLevel, sessionStars: sessionStars,
    REWARD_FRAMES: REWARD_FRAMES, rewardFramePosition: rewardFramePosition,
    ISLAND_LAND_POLYGON: ISLAND_LAND_POLYGON,
    ISLAND_WALK_POLYGON: ISLAND_WALK_POLYGON, ISLAND_POND: ISLAND_POND,
    REWARD_SPOTS: REWARD_SPOTS, HERO_SPOT: HERO_SPOT,
    LAND_POINTS: LAND_POINTS, SEA_POINTS: SEA_POINTS,
    isIslandLandPoint: isIslandLandPoint, isIslandWalkPoint: isIslandWalkPoint,
    isIslandPondPoint: isIslandPondPoint, isIslandSeaPoint: isIslandSeaPoint,
    isIslandSkyPoint: isIslandSkyPoint, islandStaticObstacle: islandStaticObstacle,
    islandSegmentSafe: islandSegmentSafe, islandWalkSegmentSafe: islandWalkSegmentSafe,
    islandWalkPath: islandWalkPath,
    rubyHtml: rubyHtml, plainText: plainText, escText: escText,
    defaultTeacher: defaultTeacher, cleanTeacher: cleanTeacher,
    orderedUnits: orderedUnits, isUnitOpen: isUnitOpen,
    sessionCount: sessionCount, passCount: passCount,
    scheduleRetry: scheduleRetry, advanceSession: advanceSession, isLastQuestion: isLastQuestion,
    teacherCodeEncode: teacherCodeEncode, teacherCodeDecode: teacherCodeDecode,
    parseClass: parseClass, classCsv: classCsv, makePrintQuestions: makePrintQuestions,
    TASHIKAME_LABEL: TASHIKAME_LABEL,
    UI_TEXT: UI_TEXT
  };

  /* ================= 画面（ブラウザのみ） ================= */
  if (typeof document === 'undefined') return;

  var LS_KEY = 'ninen-marugoto-v1';
  var LS_TEACHER = 'ninen-marugoto-teacher-v1';
  var store = loadStore();
  var teacher = loadTeacher();
  var teacherUnlocked = false;
  function loadTeacher() {
    try {
      var raw = localStorage.getItem(LS_TEACHER);
      if (raw) return cleanTeacher(JSON.parse(raw));
    } catch (e) { /* 読めないときは初期設定 */ }
    return defaultTeacher();
  }
  var LS_PINLOCK = 'ninen-marugoto-pinlock-v1';
  var PIN_MAX_FAILS = 5;
  function pinLock() {
    try {
      var o = JSON.parse(localStorage.getItem(LS_PINLOCK) || '{}');
      return { fails: o.fails | 0, until: +o.until || 0 };
    } catch (e) { return { fails: 0, until: 0 }; }
  }
  function savePinLock(o) {
    try { localStorage.setItem(LS_PINLOCK, JSON.stringify(o)); } catch (e) { /* 保存できなくても続ける */ }
  }
  function saveTeacher() {
    teacher = cleanTeacher(teacher);
    try { localStorage.setItem(LS_TEACHER, JSON.stringify(teacher)); } catch (e) { /* 保存できなくても続ける */ }
  }
  function loadStore() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        return {
          state: cleanState(s.state),
          furigana: s.furigana !== false,
          sound: !!s.sound,
          practice: s.practice || {},
          /* 漢字単元：えらんだまとまりと字ごとの習熟はブラウザ保存のみ
             （あいことば39字には単元全体のレベル・たしかめだけ入る） */
          kanjiGroup: Math.min(16, Math.max(0, s.kanjiGroup | 0)),
          kanjiStats: s.kanjiStats || {}
        };
      }
    } catch (e) { /* 保存が読めないときは最初から */ }
    return { state: newState(1), furigana: true, sound: false, practice: {}, kanjiGroup: 0, kanjiStats: {} };
  }
  function saveStore() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { /* 保存できなくても続ける */ }
  }

  var app = document.getElementById('app');
  var stage = document.getElementById('stage') || document.body;
  /* 1366×768の設計サイズの画面を、表示域に合わせて縮小・拡大して
     まん中に置く（Chromebookのブラウザは高さ640px前後しかないため）。 */
  var STAGE_W = 1366, STAGE_H = 768;
  function fitStage() {
    if (stage === document.body) return;
    var s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    var x = Math.max(0, (window.innerWidth - STAGE_W * s) / 2);
    var y = Math.max(0, (window.innerHeight - STAGE_H * s) / 2);
    stage.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
  }
  window.addEventListener('resize', fitStage);
  fitStage();
  function esc(s) { return rubyHtml(s); }
  function unitById(id) { return UNITS.filter(function (u) { return u.id === id; })[0]; }
  function starRow(n) {
    var html = '';
    for (var i = 0; i < 3; i++) html += '<img class="star' + (i < n ? '' : ' off') + '" src="assets/img/star.svg" alt="">';
    return html;
  }
  function icon(name, cls) { return '<img class="ic ' + (cls || '') + '" src="assets/icons/' + name + '.svg" alt="">'; }
  function img(name, cls) { return '<img class="' + (cls || '') + '" src="assets/img/' + name + '.svg" alt="">'; }
  function sprite(sheet, index, cls) {
    var col = index % 8, row = Math.floor(index / 8);
    var file = sheet === 'islands' ? 'rpg-islands-cut.svg' : 'rpg-' + sheet + '.svg';
    return '<span class="sprite ' + (cls || '') + '" style="background-image:url(assets/img/' +
      file + ');background-position:' + (col / 7 * 100) + '% ' + (row / 3 * 100) + '%"></span>';
  }
  function rewardAnimSprite(index) {
    /* 自分の島用：4コマシート。コマ送りは startIslandLife が切り替える */
    return '<span class="sprite reward-sprite reward-anim-sprite" data-frame-index="' + index +
      '" style="background-image:url(assets/img/rpg-rewards-anim.svg);background-position:' +
      rewardFramePosition(index, 0) + '"></span>';
  }
  function heroSprite(pattern, stage, cls) {
    var p = [0, 1, 2, 3].indexOf(pattern) >= 0 ? pattern : 0;
    return '<span class="sprite hero-sprite ' + (cls || '') +
      '" style="background-image:url(assets/img/rpg-heroes.svg);background-position:' +
      (2 / 4 * 100) + '% ' + (p / 3 * 100) + '%"></span>';
  }
  function medalHtml(index, got, cls) {
    var col = index % 8, row = Math.floor(index / 8);
    return '<span class="pixel-medal' + (got ? ' got' : '') + ' ' + (cls || '') +
      '" style="background-image:url(assets/img/pixel-medals.svg);background-position:' +
      (col / 7 * 100) + '% ' + (row / 3 * 100) + '%"></span>';
  }
  /* 自分の島の置き場所・範囲は、共通ロジックの REWARD_SPOTS などを使う。 */
  var SMOKE_REWARDS = [11, 24, 26, 31]; /* 家・お店の煙突から煙が出る */
  function ownIslandScene(cls) {
    var rewards = UNITS.filter(function (u) { return store.state.units[u.id].cleared; });
    var slots = rewards.map(function (u) {
      var r = rpgOf(u.id), spot = REWARD_SPOTS[r.index];
      return '<span class="island-reward kind-' + r.kind + '" data-index="' + r.index +
        '" data-kind="' + r.kind + '" title="' + escText(r.reward) +
        '" style="left:' + spot[0] + '%;top:' + spot[1] + '%;width:' + spot[2] +
        '%;z-index:' + (10 + Math.round(spot[1])) + '">' +
        '<span class="reward-shadow"></span>' +
        (SMOKE_REWARDS.indexOf(r.index) >= 0
          ? '<span class="reward-smoke"><i></i><i></i><i></i></span>' : '') +
        '<span class="reward-move">' +
        rewardAnimSprite(r.index) + '</span></span>';
    }).join('');
    setTimeout(startIslandLife, 0);
    return '<div class="own-island ' + (cls || '') + '">' + slots +
      (store.state.hero === null ? '' :
        '<span class="island-hero" style="left:' + HERO_SPOT[0] + '%;top:' + HERO_SPOT[1] +
        '%;width:' + HERO_SPOT[2] + '%"><span class="reward-shadow hero-shadow"></span>' +
        heroSprite(store.state.hero, heroStage(store.state), 'island-hero-img') + '</span>') +
      (rewards.length ? '' : '<span class="island-empty">しまを クリアして、なかまを ふやそう！</span>') +
      '</div>';
  }

  /* 自分の島の生き物たち：島の中を自由に動き回る。
     陸の生き物は経由点（LAND_POINTS）を結ぶ安全な経路だけを歩くので、
     移動の途中でも海や池、建物・木の足もとに入らない。空は島の上空、
     クジラは南西の海の中だけ、金魚は池の中だけを動く。進む向きで
     左右が反転し、歩く小さな上下動がつく。速さは生き物ごと（亀は
     ゆっくり、犬は速め、うさぎは跳ねる、ペンギンはよちよち）。
     絵そのものも4コマ送りで、羽がパタパタし、手足・しっぽ・耳・鼻が
     動く。休んでいるときはゆっくり回して呼吸・まばたき・しっぽの
     揺れになり、草木は葉がひらひら揺れる。コマが変わるときだけ
     background-positionを書き換えるので軽い。
     30fpsに間引いて軽くし、prefers-reduced-motionでは動かさない。 */
  var WALK_SPEED = { 0: 3.0, 2: 4.4, 5: 2.2, 7: 3.4, 13: 4.4, 15: 3.6, 18: 2.4, 20: 0.9, 29: 1.6 };
  var LEFT_FACING = { 5: true, 10: true, 29: true }; /* 絵が左向きの生き物 */
  var islandLifeGen = 0;
  function startIslandLife() {
    var gen = ++islandLifeGen;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var scene = document.querySelector('.own-island');
    if (!scene) return;
    function clearOfStatics(x, y) { return !islandStaticObstacle(x, y); }
    function actorSafe(a, x, y) {
      if (a.kind === 'animal') return isIslandWalkPoint(x, y);
      if (a.kind === 'fly') return isIslandSkyPoint(x, y);
      if (a.index === 21) return isIslandPondPoint(x, y);
      return isIslandSeaPoint(x, y);
    }
    var actors = [];
    scene.querySelectorAll('.island-reward').forEach(function (el) {
      var kind = el.getAttribute('data-kind'), index = +el.getAttribute('data-index');
      if (kind === 'building' || kind === 'thing') return; /* 建物は煙・光のみ */
      var spot = REWARD_SPOTS[index];
      var a = {
        el: el, move: el.querySelector('.reward-move'),
        sprite: el.querySelector('.reward-anim-sprite'),
        shadow: el.querySelector('.reward-shadow'),
        kind: kind, index: index, x: spot[0], y: spot[1], tx: spot[0], ty: spot[1],
        path: [], face: LEFT_FACING[index] ? -1 : 1,
        wait: Math.random() * 1.5, phase: Math.random() * 6.28,
        frameClock: Math.random() * REWARD_FRAMES, frameShown: -1,
        speed: kind === 'fly' ? 7 : kind === 'swim' ? 3 : (WALK_SPEED[index] || 3)
      };
      actors.push(a);
    });
    if (!actors.length) return;
    /* コマ送りの速さ（コマ/秒）。移動中は速く、休むときはゆっくり。 */
    function frameFps(a, moving) {
      if (a.kind === 'plant') return 2.2; /* 葉がひらひら */
      if (a.kind === 'fly') return moving ? (a.index === 12 ? 14 : 10) : 6;
      if (a.kind === 'swim') return 5; /* 尾びれ */
      if (!moving) return 2.4; /* 呼吸・まばたき・しっぽ */
      if (a.index === 20) return 3.5; /* かめ */
      if (a.index === 29 || a.index === 18 || a.index === 5) return 6;
      if (a.index === 2 || a.index === 13 || a.index === 0) return 9; /* 犬 */
      return 7.5;
    }
    function advanceFrame(a, dt, moving) {
      a.frameClock += dt * frameFps(a, moving);
      var frame = Math.floor(a.frameClock) % REWARD_FRAMES;
      if (frame !== a.frameShown && a.sprite) {
        a.frameShown = frame;
        a.sprite.style.backgroundPosition = rewardFramePosition(a.index, frame);
      }
    }
    function pickTarget(a) {
      a.path = [];
      if (a.kind === 'animal') {
        for (var tries = 0; tries < 16; tries++) {
          var to = Math.floor(Math.random() * LAND_POINTS.length);
          var path = islandWalkPath([a.x, a.y], to);
          if (path.length && clearOfStatics(path[path.length - 1][0], path[path.length - 1][1])) {
            a.path = path;
            break;
          }
        }
        if (!a.path.length) { a.wait = 1; return; }
      } else if (a.kind === 'fly' && a.index === 12) { /* みつばちは巣のまわり */
        a.path = [[76 + (Math.random() * 10 - 5), 19 + (Math.random() * 7 - 3.5)]];
      } else if (a.kind === 'fly') {
        a.path = [[16 + Math.random() * 70, 11 + Math.random() * 20]];
      } else if (a.index === 21) { /* 金魚は池の中だけ */
        a.path = [[68 + (Math.random() * 8 - 4), 32 + (Math.random() * 3 - 1.5)]];
      } else { /* クジラは海の経由点だけ */
        var p = SEA_POINTS[Math.floor(Math.random() * SEA_POINTS.length)];
        a.path = [p.slice()];
      }
      a.tx = a.path[0][0]; a.ty = a.path[0][1];
    }
    actors.forEach(function (a) { if (a.kind !== 'plant') pickTarget(a); });
    var last = performance.now(), acc = 0;
    function step(dt, now) {
      actors.forEach(function (a) {
        var moving = false;
        if (a.kind === 'plant') { advanceFrame(a, dt, false); return; }
        if (a.wait > 0) {
          a.wait -= dt;
          if (a.wait <= 0) pickTarget(a);
        } else if (!a.path.length) {
          a.wait = 0.8 + Math.random() * 2.4;
        } else {
          var dx = a.tx - a.x, dy = a.ty - a.y;
          var dist = Math.sqrt(dx * dx + dy * dy * 2.2);
          if (dist < 0.45) {
            a.x = a.tx; a.y = a.ty;
            a.path.shift();
            if (a.path.length) { a.tx = a.path[0][0]; a.ty = a.path[0][1]; }
            else a.wait = 0.8 + Math.random() * 2.4;
          } else {
            var v = Math.min(a.speed * dt, dist);
            var nx = a.x + dx / dist * v;
            var ny = a.y + dy / dist * v * 0.85;
            /* 経路は安全でも、念のため次の一歩が範囲内か毎回確かめる。
               範囲外なら進まず、次の行き先を選び直す。 */
            if (actorSafe(a, nx, ny)) {
              moving = true;
              a.x = nx; a.y = ny;
              if (Math.abs(dx) > 0.4) {
                a.face = (dx > 0 ? 1 : -1) * (LEFT_FACING[a.index] ? -1 : 1);
              }
            } else {
              a.path = [];
              a.wait = 0.4;
            }
          }
        }
        advanceFrame(a, dt, moving);
        a.el.style.left = a.x + '%';
        a.el.style.top = a.y + '%';
        a.el.style.zIndex = 10 + Math.round(a.y);
        var bob = 0, tilt = 0;
        if (moving) {
          var f = a.kind === 'fly' ? 9 : a.index === 7 ? 7 : a.index === 5 ? 8 : 10;
          var amp = a.index === 7 ? 7 : a.kind === 'fly' ? 3.2 : a.index === 20 ? 0.7 : 2.2;
          bob = -Math.abs(Math.sin(now / 1000 * f + a.phase)) * amp;
          if (a.index === 5) tilt = Math.sin(now / 1000 * 8 + a.phase) * 6;
          if (a.kind === 'fly') tilt = Math.sin(now / 1000 * 3 + a.phase) * 5;
        } else if (a.kind !== 'animal') {
          bob = Math.sin(now / 1000 * 2.2 + a.phase) * 1.6;
        }
        a.move.style.transform = 'translateY(' + bob + '%) scaleX(' + a.face +
          ') rotate(' + tilt + 'deg)';
        if (a.shadow) {
          var sh = 1 + bob / 26;
          a.shadow.style.transform = 'scaleX(' + sh + ')';
          a.shadow.style.opacity = String(0.9 + bob / 30);
        }
      });
    }
    function frame(now) {
      if (gen !== islandLifeGen || !document.body.contains(scene)) return;
      acc += Math.min(0.05, (now - last) / 1000);
      last = now;
      if (acc >= 1 / 30) { step(acc, now); acc = 0; }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function topBar(leftHtml, title) {
    return '<header class="topbar">' +
      '<div class="tb-left">' + leftHtml + '</div>' +
      '<div class="tb-title">' + esc(title) + '</div>' +
      '<div class="tb-right">' +
      '<button class="tool' + (store.furigana ? ' on' : '') + '" id="btn-furigana" aria-label="ふりがな"><span class="tool-big">あ</span><span>ふりがな</span></button>' +
      '<button class="tool' + (store.sound ? ' on' : '') + '" id="btn-sound" aria-label="音">' + icon(store.sound ? 'music' : 'music-off') + '<span>音</span></button>' +
      '</div></header>';
  }
  function bindTools() {
    document.body.classList.toggle('no-furigana', !store.furigana);
    var bf = document.getElementById('btn-furigana');
    /* 画面を作り直さずに切りかえる（作り直すと、れんしゅうや
       さいごの チャレンジが はじめからに なってしまうため）。 */
    if (bf) bf.onclick = function () {
      store.furigana = !store.furigana; saveStore();
      document.body.classList.toggle('no-furigana', !store.furigana);
      bf.classList.toggle('on', store.furigana);
    };
    var bo = document.getElementById('btn-sound');
    if (bo) bo.onclick = function () {
      store.sound = !store.sound; saveStore();
      bo.classList.toggle('on', store.sound);
      var ic = bo.querySelector('img.ic');
      if (ic) ic.src = 'assets/icons/' + (store.sound ? 'music' : 'music-off') + '.svg';
    };
  }
  function beep(ok) {
    if (!store.sound) return;
    try {
      var ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
      var o = ctx.createOscillator(), gn = ctx.createGain();
      o.connect(gn); gn.connect(ctx.destination);
      o.frequency.value = ok ? 880 : 220;
      gn.gain.setValueAtTime(0.15, ctx.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      o.start(); o.stop(ctx.currentTime + 0.25);
    } catch (e) { /* 音が出なくても続ける */ }
  }

  /* ---- ホーム ---- */
  function progressOf(subject) {
    var us = UNITS.filter(function (u) { return u.subject === subject; });
    var passed = us.filter(function (u) { return store.state.units[u.id].tashikame >= 2; }).length;
    return { passed: passed, total: us.length };
  }
  function recommended() {
    var all = orderedUnits('kokugo', teacher).concat(orderedUnits('sansu', teacher))
      .filter(function (u) { return isUnitOpen(u, teacher); });
    return all.filter(function (u) { return !store.state.units[u.id].cleared; })[0] || all[0];
  }
  var heroSex = null;
  function viewHeroSelect() {
    var step = heroSex === null ? 1 : 2;
    var cards = step === 1
      ? [[0, '男の子'], [1, '女の子']].map(function (x) {
          return '<button class="hero-card" data-sex="' + x[0] + '">' +
            heroSprite(x[0] * 2, 2, 'hero-card-img') + '<span>' + x[1] + '</span></button>';
        }).join('')
      : [[0, 'けんし'], [1, 'まほうつかい']].map(function (x) {
          return '<button class="hero-card" data-job="' + x[0] + '">' +
            heroSprite(heroSex * 2 + x[0], 2, 'hero-card-img') + '<span>' + x[1] + '</span></button>';
        }).join('');
    app.innerHTML =
      topBar('', 'たんけんする 子を えらぼう') +
      '<main class="hero-select">' +
      '<div class="bubble">' + (step === 1
        ? '32の しまを たんけんする 子を えらんでね。'
        : 'けんしと まほうつかい、どちらに する？') + '</div>' +
      '<div class="hero-cards">' + cards + '</div>' +
      '<div class="home-bottom">' +
      numBox() +
      '<button class="sub-btn" id="btn-ak-in">' + icon('key-variant') + 'あいことばを 入れる</button>' +
      (step === 2 ? '<button class="sub-btn" id="btn-hero-back">もどる</button>' : '') +
      '<button class="teacher-btn" id="btn-teacher">先生の がめん</button>' +
      '</div></main>';
    bindTools();
    bindNumBox();
    app.querySelectorAll('[data-sex]').forEach(function (el) {
      el.onclick = function () { heroSex = parseInt(el.getAttribute('data-sex'), 10); viewHeroSelect(); };
    });
    app.querySelectorAll('[data-job]').forEach(function (el) {
      el.onclick = function () {
        store.state.hero = heroSex * 2 + parseInt(el.getAttribute('data-job'), 10);
        heroSex = null; saveStore(); location.hash = '#/'; render();
      };
    });
    var back = document.getElementById('btn-hero-back');
    if (back) back.onclick = function () { heroSex = null; viewHeroSelect(); };
    document.getElementById('btn-ak-in').onclick = function () { inputAikotoba(''); };
    bindTeacherButton(document.getElementById('btn-teacher'));
  }
  function viewHome() {
    if (store.state.hero === null) { viewHeroSelect(); return; }
    var rec = recommended();
    var gold = clearedCount(store.state), stage = 2;
    app.innerHTML =
      topBar('', '2ねん まるごと') +
      '<main class="home rpg-home">' +
      '<section class="home-island-panel">' + ownIslandScene('home-scene') +
      '<div class="home-island-label">自分の しま（なかま ' + gold + '）</div></section>' +
      '<section class="home-menu">' +
      '<div class="home-hero-row">' + heroSprite(store.state.hero, stage, 'home-hero-img') +
      '<div class="bubble">とくべつメダル ' + gold + '／32<br>' +
      (gold >= 32 ? 'ぜんぶの しまの メダルを あつめたね！' : 'しまを クリアすると、その しまだけの メダルが もらえるよ。') +
      '</div></div>' +
      '<button class="rpg-main-btn" id="btn-map">しまの ちずへ</button>' +
      '<div class="home-menu-row">' +
      '<button class="sub-btn" id="btn-island">自分の しま</button>' +
      '<button class="sub-btn" id="btn-medals">メダルいちらん</button>' +
      '<button class="sub-btn" id="btn-hero-change">見た目を かえる</button></div>' +
      (rec ? '<button class="rec-btn" id="btn-rec">' + sprite('islands', rpgOf(rec.id).index, 'rec-island') +
        '<span>おすすめの たんけん<br><strong>' + esc(rpgOf(rec.id).island) + '</strong>（' + esc(rec.name) + '）</span></button>' : '') +
      '</section>' +
      '<div class="home-bottom">' +
      numBox() +
      '<div class="ak-btns">' +
      '<button class="sub-btn" id="btn-ak-show">' + icon('qrcode') + 'あいことばを 見る</button>' +
      '<button class="sub-btn" id="btn-ak-in">' + icon('key-variant') + 'あいことばを 入れる</button>' +
      '</div>' +
      '<button class="teacher-btn" id="btn-teacher">先生の がめん</button>' +
      '</div></main>';
    bindTools();
    bindNumBox();
    document.getElementById('btn-map').onclick = function () { location.hash = '#/map'; };
    document.getElementById('btn-island').onclick = function () { location.hash = '#/island'; };
    document.getElementById('btn-medals').onclick = function () { location.hash = '#/medals'; };
    document.getElementById('btn-hero-change').onclick = function () {
      heroSex = null; store.state.hero = null; saveStore(); viewHeroSelect();
    };
    if (rec) document.getElementById('btn-rec').onclick = function () { location.hash = '#/unit/' + rec.id + '/wakaru'; };
    document.getElementById('btn-ak-show').onclick = showAikotoba;
    document.getElementById('btn-ak-in').onclick = function () { inputAikotoba(''); };
    bindTeacherButton(document.getElementById('btn-teacher'));
  }
  /* しゅっせき ばんごう：まちがえて かわらないよう、見せるだけに して「かえる」で たしかめる */
  function numBox() {
    return '<div class="num-box"><span>しゅっせき ばんごう</span>' +
      '<strong class="num-now">' + store.state.num + '番</strong>' +
      '<button class="sub-btn num-change" id="btn-num-change">かえる</button></div>';
  }
  function bindNumBox() {
    var b = document.getElementById('btn-num-change');
    if (b) b.onclick = changeNumber;
  }
  function changeNumber() {
    var wrap = modal('<h2 class="modal-title">しゅっせき ばんごうを かえる</h2>' +
      '<p class="modal-text">いまは ' + store.state.num + '番です。<br>' +
      'ばんごうを かえると、あいことばも かわります。<br>じぶんの ばんごうに してね。</p>' +
      '<div class="ak-form"><select id="num-select" class="num-select-big">' + numOptions() + '</select>' +
      '<button class="main-btn" id="btn-num-ok">この ばんごうに する</button></div>');
    wrap.querySelector('#btn-num-ok').onclick = function () {
      store.state.num = parseInt(wrap.querySelector('#num-select').value, 10);
      saveStore();
      wrap.remove();
      render();
    };
  }
  function numOptions() {
    var h = '';
    for (var i = 1; i <= 50; i++) h += '<option value="' + i + '"' + (store.state.num === i ? ' selected' : '') + '>' + i + '</option>';
    return h;
  }

  /* ---- 島の地図：海の上に島が浮かぶ。左が国語の海、右が算数の海、
     真ん中に自分の島。島の絵そのものがボタン。 ---- */
  var MAP_SPOTS = {
    kokugo: [
      [8, 14], [19, 12.5], [30, 14],
      [7, 32], [18.5, 30.5], [29.5, 32],
      [8, 50], [19, 48.5], [30, 50],
      [7, 68], [18.5, 66.5], [29.5, 68],
      [8, 86], [19, 84.5], [30, 86]
    ],
    sansu: [
      [70, 14], [81, 12.5], [92, 14],
      [70.5, 32], [81.5, 30.5], [93, 32],
      [70, 50], [81, 48.5], [92, 50],
      [70.5, 68], [81.5, 66.5], [93, 68],
      [70, 86], [81, 84.5], [92, 86],
      [43.5, 88], [56.5, 88]
    ]
  };
  function viewRpgMap() {
    if (store.state.hero === null) { viewHeroSelect(); return; }
    var counters = { kokugo: 0, sansu: 0 };
    var us = orderedUnits('kokugo', teacher).concat(orderedUnits('sansu', teacher));
    var islands = us.map(function (u) {
      var st = store.state.units[u.id], open = isUnitOpen(u, teacher), rp = rpgOf(u.id);
      var spot = MAP_SPOTS[u.subject][counters[u.subject]++];
      return '<button class="sea-island ' + u.subject + (open ? '' : ' not-ready') +
        (st.cleared ? ' cleared' : '') + '" data-unit="' + u.id + '"' + (open ? '' : ' disabled') +
        ' style="left:' + spot[0] + '%;top:' + spot[1] + '%" aria-label="' +
        esc(rp.island) + '（' + esc(u.name) + '）">' +
        '<span class="sea-island-bob" style="animation-delay:' + (rp.index % 8) * 0.41 + 's">' +
        sprite('islands', rp.index, 'sea-island-img') + '</span>' +
        /* とくべつメダルは 名前の よこに おく（島の 右上だと 上の 島の 名前に かさなる） */
        '<span class="sea-island-label"><span class="sea-island-name">' +
        (st.cleared ? medalHtml(rp.index, true, 'sea-medal') : '') + esc(rp.island) + '</span>' +
        '<span class="sea-island-unit">' + (open ? esc(u.name) : 'じゅんびちゅう') + '</span></span>' +
        '</button>';
    }).join('');
    app.innerHTML =
      topBar('<button class="back-btn" id="btn-back">' + icon('arrow-left') + 'もどる</button>',
        'しまの ちず（とくべつメダル ' + clearedCount(store.state) + '／32）') +
      '<main class="rpg-map"><div class="sea-map">' +
      '<span class="sea-sign sign-kokugo">こくごの うみ</span>' +
      '<span class="sea-sign sign-sansu">さんすうの うみ</span>' + islands +
      '<button class="map-own-island" id="btn-own-island">' + ownIslandScene('map-scene') +
      '<span class="map-own-label">自分の しま</span></button>' +
      '</div></main>';
    bindTools();
    document.getElementById('btn-back').onclick = function () { location.hash = '#/'; };
    document.getElementById('btn-own-island').onclick = function () { location.hash = '#/island'; };
    app.querySelectorAll('[data-unit]').forEach(function (el) {
      el.onclick = function () { location.hash = '#/unit/' + el.getAttribute('data-unit') + '/wakaru'; };
    });
  }
  function viewOwnIsland() {
    if (store.state.hero === null) { viewHeroSelect(); return; }
    var gold = clearedCount(store.state), stage = 2;
    var names = UNITS.filter(function (u) { return store.state.units[u.id].cleared; })
      .map(function (u) { return rpgOf(u.id).reward; });
    app.innerHTML =
      topBar('<button class="back-btn" id="btn-back">' + icon('arrow-left') + 'もどる</button>', '自分の しま') +
      '<main class="own-island-page">' +
      '<section class="own-island-main">' + ownIslandScene('full-scene') + '</section>' +
      '<aside class="own-island-side">' +
      heroSprite(store.state.hero, stage, 'side-hero-img') +
      '<div class="side-stat">とくべつメダル ' + gold + '／32</div>' +
      '<details class="side-names-wrap"><summary>なかまの なまえ（' + names.length + '）</summary>' +
      '<p class="side-names">' + (names.length ? esc(names.join('、')) : 'まだ なかまは いません。') + '</p></details>' +
      '<button class="rpg-main-btn" id="btn-map">しまの ちずへ</button>' +
      '<button class="sub-btn" id="btn-medals">メダルいちらん</button>' +
      '</aside></main>';
    bindTools();
    document.getElementById('btn-back').onclick = function () { location.hash = '#/'; };
    document.getElementById('btn-map').onclick = function () { location.hash = '#/map'; };
    document.getElementById('btn-medals').onclick = function () { location.hash = '#/medals'; };
  }
  function viewMedals() {
    var gold = clearedCount(store.state);
    app.innerHTML =
      topBar('<button class="back-btn" id="btn-back">' + icon('arrow-left') + 'もどる</button>',
        'メダルいちらん（とくべつメダル ' + gold + '／32）') +
      '<main class="medals-page"><div class="medals-grid">' +
      UNITS.map(function (u) {
        var rp = rpgOf(u.id), got = store.state.units[u.id].cleared;
        return '<div class="medal-card' + (got ? ' got' : '') + '">' +
          '<span class="medal-wrap">' + medalHtml(rp.index, got, 'card-medal') + '</span>' +
          '<span class="medal-name">' + esc(rp.medal) + '</span>' +
          '<span class="medal-unit-name">' + esc(u.name) + '</span></div>';
      }).join('') + '</div></main>';
    bindTools();
    document.getElementById('btn-back').onclick = function () { location.hash = '#/'; };
  }

  /* ---- 学習画面の枠 ---- */
  var MODES = [
    { id: 'wakaru', label: 'わかる' },
    { id: 'yatte', label: 'やってみる' },
    { id: 'renshu', label: 'れんしゅう' },
    { id: 'tashikame', label: 'さいごの チャレンジ' }
  ];
  function unitShell(u, mode, bodyHtml) {
    return topBar('<button class="back-btn" id="btn-map">' + icon('map-outline') + 'ちずへ もどる</button>',
      rpgOf(u.id).island + '（' + u.name + '）') +
      '<nav class="mode-tabs">' + MODES.map(function (m) {
        return '<button class="mode-tab' + (m.id === mode ? ' on' : '') + '" data-mode="' + m.id + '">' + m.label + '</button>';
      }).join('') + '</nav>' +
      '<main class="learn ' + u.subject + '">' + bodyHtml + '</main>';
  }
  function bindUnitShell(u) {
    bindTools();
    document.getElementById('btn-map').onclick = function () { location.hash = '#/map'; };
    app.querySelectorAll('[data-mode]').forEach(function (el) {
      el.onclick = function () { location.hash = '#/unit/' + u.id + '/' + el.getAttribute('data-mode'); };
    });
  }

  function visualHtml(v, anim) {
    /* anim=true は「わかる」画面だけ。問題画面は静止した最終状態を出し、
       動きの途中で答えや目もりを読みちがえないようにする。
       動きはすべて最終状態へ向かう形で、prefers-reduced-motion では
       CSSで止めて最終状態だけが見える。 */
    if (!v) return '';
    var A = !!anim;
    function dl(sec) { return A ? ' style="animation-delay:' + sec.toFixed(2) + 's"' : ''; }
    if (v.type === 'yomu') {
      /* 本文カード（国13・国14）：わかる画面では段落が順に出て、
         問い→答え／大事なことば／きもちのことばに順に色がつく。
         問題画面の本文には色を付けない（答えが分からないため）。 */
      var markNo = 0;
      function markPara(p) {
        var segs = [{ t: p, kind: null }];
        (v.marks || []).forEach(function (mk) {
          var next = [];
          segs.forEach(function (seg) {
            if (seg.kind || seg.t.indexOf(mk.text) < 0) { next.push(seg); return; }
            var rest = seg.t;
            while (rest.indexOf(mk.text) >= 0) {
              var at = rest.indexOf(mk.text);
              if (at > 0) next.push({ t: rest.slice(0, at), kind: null });
              next.push({ t: mk.text, kind: mk.kind });
              rest = rest.slice(at + mk.text.length);
              if (!mk.all) break;
            }
            if (rest) next.push({ t: rest, kind: null });
          });
          segs = next;
        });
        return segs.map(function (seg) {
          if (!seg.kind) return esc(seg.t);
          var delay = 0.45 + markNo * 0.7;
          markNo++;
          return '<span class="yomu-mark ' + seg.kind +
            (A ? ' yomu-mark-anim" style="animation-delay:' + delay.toFixed(2) + 's' : '') +
            '">' + esc(seg.t) + '</span>';
        }).join('');
      }
      return '<div class="visual yomu">' +
        '<div class="yomu-title' + (A ? ' anim-fade' : '') + '">' + esc(v.title) + '</div>' +
        v.paras.map(function (p, i) {
          return '<p class="yomu-para' + (A ? ' anim-fade' : '') + '"' +
            dl(0.15 + i * 0.35) + '>' + markPara(p) + '</p>';
        }).join('') +
        (v.legend ? '<div class="yomu-legend' + (A ? ' anim-fade' : '') + '"' +
          dl(0.45 + (v.marks || []).length * 0.7) + '>' +
          v.legend.map(function (l) {
            return '<span class="yomu-mark ' + l.kind + '">' + esc(l.label) + '</span>';
          }).join('') + '</div>' : '') +
        '</div>';
    }
    if (v.type === 'kanji') {
      /* かん字カード（国10）：字が大きく出て、音・ことばの読み方、
         ことばの例が順に出る。字形はフォントで正確に、十字の線は描画。
         筆順アニメーションは、正確な筆順データ（表記不要ライセンス）が
         ないため付けない（なぞり書きで形をおぼえる）。 */
      return '<div class="visual kanji">' +
        '<div class="kj-main">' +
        '<div class="kj-box' + (A ? ' anim-pop' : '') + '">' +
        '<span class="kj-cross kj-cross-v"></span><span class="kj-cross kj-cross-h"></span>' +
        '<span class="kj-ch">' + escText(v.ch) + '</span></div>' +
        '<div class="kj-readings">' +
        '<div class="kj-read kj-on' + (A ? ' anim-fade-up' : '') + '"' + dl(0.45) + '>' +
        '<span class="kj-read-label">音の 読み方</span><span class="kj-read-val">' + esc(v.on) + '</span></div>' +
        '<div class="kj-read kj-kun' + (A ? ' anim-fade-up' : '') + '"' + dl(0.85) + '>' +
        '<span class="kj-read-label">ことばの 読み方</span><span class="kj-read-val">' + esc(v.kun) + '</span></div>' +
        '</div></div>' +
        '<div class="kj-words">' + (v.words || []).map(function (w, i) {
          return '<span class="kj-word' + (A ? ' anim-pop' : '') + '"' + dl(1.25 + i * 0.4) + '>' +
            escText(w.w) + '<span class="kj-word-r">（' + esc(w.r) + '）</span></span>';
        }).join('') + '</div></div>';
    }
    if (v.type === 'sakuranbo') {
      var s0 = v.split[0], s1 = v.split[1];
      return '<div class="visual sakuranbo">' +
        '<div class="sk-main">' + v.a + (v.sub ? ' － ' : ' ＋ ') +
        '<span class="sk-b' + (A ? ' sk-b-pulse' : '') + '">' + v.b + '</span></div>' +
        '<svg class="sk-lines" viewBox="0 0 200 60" aria-hidden="true">' +
        '<path d="M130 5 L70 50" stroke="#888" stroke-width="4" fill="none" stroke-linecap="round"' +
        (A ? ' class="sk-line-draw" style="animation-delay:0.45s"' : '') + '/>' +
        '<path d="M130 5 L170 50" stroke="#888" stroke-width="4" fill="none" stroke-linecap="round"' +
        (A ? ' class="sk-line-draw" style="animation-delay:0.80s"' : '') + '/></svg>' +
        '<div class="sk-split"><span class="sk-circle' + (A ? ' sk-split-l' : '') + '"' + dl(0.70) + '>' +
        (s0 === null ? '□' : s0) + '</span>' +
        '<span class="sk-circle' + (A ? ' sk-split-r' : '') + '"' + dl(1.05) + '>' +
        (s1 === null ? '□' : s1) + '</span></div></div>';
    }
    if (v.type === 'group') {
      return '<div class="visual group"><div class="group-label' + (A ? ' anim-fade' : '') + '">' +
        esc(v.label) + '</div>' +
        '<div class="group-items">' + v.items.map(function (x, i) {
          return '<span class="group-item' + (A ? ' anim-pop' : '') + '"' + dl(0.25 + i * 0.30) + '>' +
            esc(x) + '</span>';
        }).join('') +
        (v.odd ? '<span class="group-item odd' + (A ? ' anim-wiggle' : '') + '"' +
          dl(0.25 + v.items.length * 0.30) + '>' + esc(v.odd) + '</span>' : '') +
        '</div></div>';
    }

    if (v.type === 'bunsetsu') {
      /* ことばのまとまり（文節）をチップで出す。わかる画面では
         じゅつ語→しゅごの順に色がつく（anim）。問題画面は静止表示。 */
      return '<div class="visual bunsetsu' + (v.anim ? ' anim' : '') + '">' +
        v.parts.map(function (p, i) {
          var role = v.roles ? v.roles[i] : '';
          var cls = 'bs-chip' + (role ? ' role-' + role : '') +
            (v.highlight === i ? ' hl' : '');
          var label = v.anim && role === 'pred' ? '<span class="bs-label">じゅつ語</span>'
            : v.anim && role === 'subj' ? '<span class="bs-label">しゅご</span>' : '';
          return '<span class="' + cls + '">' + esc(p) + label + '</span>';
        }).join('') + '</div>';
    }
    if (v.type === 'pairlink') {
      /* 反対・似た意味のペア：線がのびて2つのことばが結ばれる */
      return '<div class="visual pairlink ' + esc(v.mode || '') + '">' +
        v.pairs.map(function (pr, i) {
          return '<div class="pl-row" style="animation-delay:' + (i * 0.55) + 's">' +
            '<span class="pl-word">' + esc(pr[0]) + '</span>' +
            '<span class="pl-line" style="animation-delay:' + (i * 0.55 + 0.25) + 's"></span>' +
            '<span class="pl-word pl-b" style="animation-delay:' + (i * 0.55 + 0.55) + 's">' +
            esc(pr[1]) + '</span></div>';
        }).join('') + '</div>';
    }
    if (v.type === 'sortbox') {
      /* ことばが箱へ移る：チップが順に箱の中へ入る */
      return '<div class="visual sortbox">' + v.boxes.map(function (box, bi) {
        return '<div class="sb-box"><div class="sb-label">' + esc(box.label) + '</div>' +
          '<div class="sb-items">' + box.items.map(function (x, i) {
            return '<span class="sb-item" style="animation-delay:' +
              (bi * 0.9 + i * 0.3) + 's">' + esc(x) + '</span>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
    }

    if (v.type === 'teinei') {
      /* ふつうの言い方から、ていねいな言い方へ言葉が変わる（わかる画面）。
         問題画面では静止した最終状態（両方の言い方）を出す。 */
      return '<div class="visual teinei' + (v.long ? ' long' : '') + '">' +
        v.rows.map(function (row, i) {
          var base = i * 0.85;
          return '<div class="tn-row">' +
            (row.label ? '<span class="tn-label' + (A ? ' anim-fade' : '') + '"' +
              dl(base) + '>' + esc(row.label) + '</span>' : '') +
            '<span class="tn-word tn-before' + (A ? ' anim-pop' : '') + '"' + dl(base) + '>' +
              esc(row.before) + '</span>' +
            '<span class="tn-arrow' + (A ? ' tn-arrow-grow' : '') + '"' +
              (A ? ' style="animation-delay:' + (base + 0.35).toFixed(2) + 's"' : '') +
              ' aria-hidden="true">→</span>' +
            '<span class="tn-word tn-after' + (A ? ' tn-after-pop' : '') + '"' +
              (A ? ' style="animation-delay:' + (base + 0.60).toFixed(2) + 's"' : '') + '>' +
              esc(row.after) + '</span></div>';
        }).join('') + '</div>';
    }
    if (v.type === 'junjo') {
      /* カードが順に並び、矢印が進む（わかる画面）。
         問題画面では静止した最終状態を出す。 */
      var parts = [];
      v.steps.forEach(function (step, i) {
        /* 混ぜたカード（順番を考える問題）には矢印を付けない。
           矢印があると、その順番だと読みちがえてしまうため。 */
        if (i > 0 && !v.shuffled) {
          parts.push('<span class="jj-arrow' + (A ? ' jj-arrow-grow' : '') + '"' +
            (A ? ' style="animation-delay:' + (0.15 + i * 0.55).toFixed(2) + 's"' : '') +
            ' aria-hidden="true">' + (v.vertical ? '↓' : '→') + '</span>');
        }
        parts.push('<span class="jj-card' + (A ? ' anim-pop' : '') + '"' +
          dl(0.15 + i * 0.55) + '>' + esc(step) + '</span>');
      });
      return '<div class="visual junjo' + (v.vertical ? ' vertical' : '') +
        (v.shuffled ? ' shuffled' : '') + '">' +
        parts.join('') + '</div>';
    }

    if (v.type === 'kurabete') {
      /* 2つをならべてくらべる図（国8）。わかる画面では、同じところ
         （both）のチップに色がつき、一方だけのチップは左右から入る。
         問題画面では色分けしない（答えを読みちがえないため）。
         table:true のときは「Aだけ／どちらにも／Bだけ」のひょうにする。 */
      var colored = A || v.colored;
      function kbChip(f, i) {
        var cls = 'kb-chip' + (colored ? ' who-' + f.who : '') +
          (A ? ' kb-in-' + f.who : '');
        return '<span class="' + cls + '"' + dl(0.35 + i * 0.35) + '>' +
          esc(f.t) + '</span>';
      }
      var head = '<div class="kb-head">' +
        '<span class="kb-name kb-a' + (A ? ' kb-from-l' : '') + '">' + esc(v.a) + '</span>' +
        '<span class="kb-vs' + (A ? ' anim-fade' : '') + '"' + dl(0.25) +
        ' aria-hidden="true">と</span>' +
        '<span class="kb-name kb-b' + (A ? ' kb-from-r' : '') + '">' + esc(v.b) + '</span>' +
        '</div>';
      if (v.table) {
        var cols = [
          { who: 'a', label: v.a + 'だけ' },
          { who: 'both', label: 'どちらにも' },
          { who: 'b', label: v.b + 'だけ' }
        ];
        var ci = 0;
        return '<div class="visual kurabete table">' + head +
          '<div class="kb-table">' + cols.map(function (col) {
            var chips = v.facts.filter(function (f) { return f.who === col.who; })
              .map(function (f) { return kbChip(f, ci++); }).join('');
            if (v.blankWho === col.who) {
              chips += '<span class="kb-chip kb-blank">□</span>';
            }
            return '<div class="kb-col who-' + col.who + '">' +
              '<div class="kb-col-label">' + esc(col.label) + '</div>' +
              '<div class="kb-col-items">' + chips + '</div></div>';
          }).join('') + '</div></div>';
      }
      return '<div class="visual kurabete">' + head +
        (v.facts && v.facts.length
          ? '<div class="kb-facts">' + v.facts.map(kbChip).join('') + '</div>' : '') +
        '</div>';
    }
    if (v.type === 'kotobaasobi') {
      /* ことばあそびの図（国9）：しりとりのつながり／回文の字／ことばのカード。
         わかる画面では、ことばが順につながって出る。問題画面は静止表示。 */
      if (v.mode === 'chain') {
        var parts2 = [];
        v.words.forEach(function (w, i) {
          if (i > 0) {
            parts2.push('<span class="ka-arrow' + (A ? ' jj-arrow-grow' : '') + '"' +
              (A ? ' style="animation-delay:' + (0.15 + i * 0.55).toFixed(2) + 's"' : '') +
              ' aria-hidden="true">→</span>');
          }
          var inner;
          if (w === '□') {
            inner = '□';
          } else {
            var cs = w.split('');
            inner = cs.map(function (c, j) {
              var hl = (j === cs.length - 1 && i < v.words.length - 1) ||
                (j === 0 && i > 0);
              return hl ? '<span class="ka-hl">' + esc(c) + '</span>' : esc(c);
            }).join('');
          }
          parts2.push('<span class="ka-word' + (w === '□' ? ' ka-blank' : '') +
            (A ? ' anim-pop' : '') + '"' + dl(0.15 + i * 0.55) + '>' + inner + '</span>');
        });
        return '<div class="visual kotobaasobi chain">' + parts2.join('') + '</div>';
      }
      if (v.mode === 'kaibun') {
        var tiles = v.words[0].split('').map(function (c, i) {
          return '<span class="ka-tile' + (c === '□' ? ' ka-blank' : '') +
            (A ? ' anim-pop' : '') + '"' + dl(0.15 + i * 0.22) + '>' +
            esc(c) + '</span>';
        }).join('');
        return '<div class="visual kotobaasobi kaibun">' +
          '<div class="ka-tiles">' + tiles + '</div>' +
          (v.caption ? '<div class="visual-caption' + (A ? ' anim-fade' : '') + '"' +
            dl(0.15 + v.words[0].length * 0.22 + 0.3) + '>' +
            esc(v.caption) + '</div>' : '') + '</div>';
      }
      /* cards */
      return '<div class="visual kotobaasobi cards">' +
        v.items.map(function (x, i) {
          return '<span class="ka-card' + (A ? ' anim-pop' : '') + '"' +
            dl(0.2 + i * 0.4) + '>' + esc(x) + '</span>';
        }).join('') + '</div>';
    }

    if (v.type === 'shelf') {
      /* 本のたな（国15）：わかる画面では本が1さつずつたなに並ぶ。
         問題画面は静止した最終状態（□の本は破線）で出す。 */
      var spineColors = ['#f2a7bb', '#8fb8ec', '#a8d08d', '#f6c453',
        '#c3a6e8', '#7fc8bc', '#f49c7a'];
      var spineHeights = [168, 186, 158, 178, 164, 190, 172];
      return '<div class="visual shelf">' +
        (v.label ? '<div class="shelf-label' + (A ? ' anim-fade' : '') + '">' +
          esc(v.label) + '</div>' : '') +
        '<div class="shelf-books">' + v.books.map(function (b, i) {
          var blank = b === '□';
          return '<span class="shelf-book' + (blank ? ' shelf-blank' : '') +
            (A ? ' shelf-in' : '') + '"' +
            (A ? ' style="animation-delay:' + (0.2 + i * 0.32).toFixed(2) + 's"' : '') +
            '><span class="shelf-spine" style="background:' +
            (blank ? '#fff' : spineColors[i % spineColors.length]) +
            ';height:' + spineHeights[i % spineHeights.length] + 'px">' +
            esc(b) + '</span></span>';
        }).join('') + '</div>' +
        '<div class="shelf-board' + (A ? ' anim-fade' : '') + '"></div>' +
        (v.caption ? '<div class="visual-caption' + (A ? ' anim-fade' : '') + '"' +
          dl(0.2 + v.books.length * 0.32) + '>' + esc(v.caption) + '</div>' : '') +
        '</div>';
    }
    if (v.type === 'memo') {
      /* メモカード（国11・国12）：わかる画面ではカードが順に並び、
         チェックリストは✓が順につく。問題画面は静止表示で、
         チェックは□のまま（自分でたしかめる形）。
         shuffled（順番を考える問題）は破線にして、並びが
         そのまま答えの順番だと読みちがえないようにする。 */
      var memoTitle = v.title
        ? '<div class="memo-title' + (A ? ' anim-fade' : '') + '">' +
          esc(v.title) + '</div>' : '';
      if (v.mode === 'check') {
        return '<div class="visual memo check">' + memoTitle +
          v.items.map(function (x, i) {
            var blank = x === '□';
            var box = blank
              ? '<span class="memo-box memo-blank-box">□</span>'
              : '<span class="memo-box">' +
                (A ? '<span class="memo-check-mark"' +
                  ' style="animation-delay:' + (0.45 + i * 0.55).toFixed(2) +
                  's">✓</span>' : '□') + '</span>';
            return '<div class="memo-row' + (blank ? ' memo-blank-row' : '') +
              (A ? ' memo-in' : '') + '"' + dl(0.2 + i * 0.55) + '>' + box +
              '<span class="memo-text">' + esc(x) + '</span></div>';
          }).join('') + '</div>';
      }
      return '<div class="visual memo' + (v.shuffled ? ' shuffled' : '') + '">' +
        memoTitle +
        v.cards.map(function (c, i) {
          return '<div class="memo-row' + (A ? ' memo-in' : '') + '"' +
            dl(0.2 + i * 0.55) + '>' +
            '<span class="memo-label">' + esc(c.label) + '</span>' +
            '<span class="memo-text">' + esc(c.text) + '</span></div>';
        }).join('') + '</div>';
    }
    if (v.type === 'genkou') {
      /* 原こう用紙（国12）：たて書きで右の行から書く。
         colsは右から左の順、各行は上から下のマスで、描画位置は
         その順どおり正確。''は空きマス。2字のマスは、行の
         はじめに来る「。」を前の字と同じマスに入れた形。
         わかる画面では字が書く順（行ごと・上から下）に順に出る。 */
      var rows = Math.max.apply(null, v.cols.map(function (c) { return c.length; }));
      var cell = 44, pad = 8, labelH = v.labels ? 30 : 0;
      var W = pad * 2 + v.cols.length * cell;
      var H = pad * 2 + labelH + rows * cell;
      var svg = '';
      v.cols.forEach(function (col, ci) {
        var x = pad + (v.cols.length - 1 - ci) * cell;
        if (v.labels) {
          svg += '<text x="' + (x + cell / 2) + '" y="' + (pad + 20) +
            '" text-anchor="middle" font-size="15" font-weight="bold" ' +
            'fill="#888">' + (ci + 1) + '行目</text>';
        }
        col.forEach(function (ch, ri) {
          var y = pad + labelH + ri * cell;
          var marked = (v.markCol === ci) ||
            (v.mark && v.mark[0] === ci && v.mark[1] === ri);
          svg += '<rect x="' + x + '" y="' + y + '" width="' + cell +
            '" height="' + cell + '" fill="' + (marked ? '#ffe9a8' : '#fff') +
            '" stroke="' + (marked ? '#e0a800' : '#c9b8a3') +
            '" stroke-width="' + (marked ? 3.5 : 1.8) + '"/>';
          var delay = (ci * rows + ri) * 0.045;
          if (ch.length === 2) {
            svg += '<text x="' + (x + cell / 2 - 4) + '" y="' +
              (y + cell / 2 + 9) + '" text-anchor="middle" font-size="27" ' +
              'font-weight="bold" fill="#333"' +
              (A ? ' class="svg-fade" style="animation-delay:' +
                delay.toFixed(2) + 's"' : '') + '>' + escText(ch.charAt(0)) + '</text>' +
              '<text x="' + (x + cell - 11) + '" y="' + (y + cell - 5) +
              '" text-anchor="middle" font-size="20" font-weight="bold" ' +
              'fill="#333"' +
              (A ? ' class="svg-fade" style="animation-delay:' +
                delay.toFixed(2) + 's"' : '') + '>' + escText(ch.charAt(1)) + '</text>';
          } else if (ch) {
            svg += '<text x="' + (x + cell / 2) + '" y="' +
              (y + cell / 2 + 10) + '" text-anchor="middle" font-size="28" ' +
              'font-weight="bold" fill="#333"' +
              (A ? ' class="svg-fade" style="animation-delay:' +
                delay.toFixed(2) + 's"' : '') + '>' + escText(ch) + '</text>';
          } else if (v.mark && v.mark[0] === ci && v.mark[1] === ri) {
            svg += '<text x="' + (x + cell / 2) + '" y="' +
              (y + cell / 2 + 10) + '" text-anchor="middle" font-size="26" ' +
              'font-weight="bold" fill="#b45309">□</text>';
          }
        });
      });
      return '<div class="visual genkou"><svg viewBox="0 0 ' + W + ' ' + H +
        '" role="img" aria-label="原こう用紙">' + svg + '</svg>' +
        (v.caption ? '<div class="visual-caption' + (A ? ' anim-fade' : '') +
          '"' + dl(0.4) + '>' + esc(v.caption) + '</div>' : '') + '</div>';
    }

    if (v.type === 'clock') {
      /* 時計：針の角度は正確に描画する（短針は分の分だけ進む） */
      var cx = 110, cy = 110, R = 100;
      var hourAng = ((v.h % 12) + v.m / 60) * 30 * Math.PI / 180;
      var minAng = v.m * 6 * Math.PI / 180;
      function pt(ang, len) {
        return (cx + len * Math.sin(ang)).toFixed(1) + ',' + (cy - len * Math.cos(ang)).toFixed(1);
      }
      var ticks = '', nums = '';
      for (var i = 0; i < 60; i++) {
        var a = i * 6 * Math.PI / 180, big = i % 5 === 0;
        ticks += '<line x1="' + (cx + (R - (big ? 14 : 8)) * Math.sin(a)).toFixed(1) +
          '" y1="' + (cy - (R - (big ? 14 : 8)) * Math.cos(a)).toFixed(1) +
          '" x2="' + (cx + (R - 3) * Math.sin(a)).toFixed(1) +
          '" y2="' + (cy - (R - 3) * Math.cos(a)).toFixed(1) +
          '" stroke="#555" stroke-width="' + (big ? 3.5 : 1.6) + '"/>';
      }
      for (var n = 1; n <= 12; n++) {
        var na = n * 30 * Math.PI / 180;
        nums += '<text x="' + (cx + (R - 30) * Math.sin(na)).toFixed(1) +
          '" y="' + (cy - (R - 30) * Math.cos(na) + 9).toFixed(1) +
          '" text-anchor="middle" font-size="25" font-weight="bold" fill="#333">' + n + '</text>';
      }
      /* わかる画面で fromH/fromM があるときは、その時刻から針が回って
         最終の時刻で止まる（針の最終位置は上の角度どおり正確）。 */
      var spinMin = A && v.fromH !== undefined
        ? ' class="clock-hand hand-spin" style="--from:' +
          (-(((v.h * 60 + v.m) - (v.fromH * 60 + v.fromM)) * 6)) + 'deg"' : '';
      var spinHour = A && v.fromH !== undefined
        ? ' class="clock-hand hand-spin" style="--from:' +
          (-(((v.h * 60 + v.m) - (v.fromH * 60 + v.fromM)) * 0.5)) + 'deg"'
        : (A ? ' class="svg-fade" style="animation-delay:0.25s"' : '');
      var minCls = spinMin || (A ? ' class="svg-fade" style="animation-delay:0.75s"' : '');
      return '<div class="visual clock"><svg viewBox="0 0 220 220" role="img" aria-label="時計">' +
        '<circle cx="110" cy="110" r="104" fill="#fff" stroke="#d97706" stroke-width="7"/>' +
        ticks + nums +
        '<line x1="110" y1="110" x2="' + pt(hourAng, 52).split(',')[0] + '" y2="' + pt(hourAng, 52).split(',')[1] +
        '" stroke="#333" stroke-width="10" stroke-linecap="round"' + spinHour + '/>' +
        '<line x1="110" y1="110" x2="' + pt(minAng, 80).split(',')[0] + '" y2="' + pt(minAng, 80).split(',')[1] +
        '" stroke="#1565c0" stroke-width="6" stroke-linecap="round"' + minCls + '/>' +
        '<circle cx="110" cy="110" r="8" fill="#d97706"/></svg>' +
        (v.caption ? '<div class="visual-caption' + (A ? ' anim-fade' : '') + '"' + dl(2.0) + '>' +
          esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'ruler') {
      /* ものさし：目もりは正確に描画する（1cm=10mm、物の長さも比例） */
      var maxCm = v.maxCm || 15, x0 = 46, pxCm = 648 / maxCm;
      var startX = x0 + (v.startMm / 10) * pxCm;
      var endX = x0 + ((v.startMm + v.lenMm) / 10) * pxCm;
      var rticks = '', rnums = '';
      for (var mm = 0; mm <= maxCm * 10; mm++) {
        var x = x0 + (mm / 10) * pxCm, isCm = mm % 10 === 0, isHalf = mm % 5 === 0;
        rticks += '<line x1="' + x.toFixed(1) + '" y1="86" x2="' + x.toFixed(1) +
          '" y2="' + (86 + (isCm ? 26 : isHalf ? 18 : 11)) + '" stroke="#555" stroke-width="' + (isCm ? 2.6 : 1.3) + '"/>';
        if (isCm) rnums += '<text x="' + x.toFixed(1) + '" y="136" text-anchor="middle" font-size="21" font-weight="bold" fill="#333">' + (mm / 10) + '</text>';
      }
      return '<div class="visual ruler"><svg viewBox="0 0 740 148" role="img" aria-label="ものさし">' +
        '<rect x="' + startX.toFixed(1) + '" y="18" width="' + (endX - startX).toFixed(1) +
        '" height="34" rx="8" fill="#f28ba8" stroke="#c2185b" stroke-width="3"' +
        (A ? ' class="svg-grow-x" style="animation-delay:0.55s"' : '') + '/>' +
        '<text x="' + ((startX + endX) / 2).toFixed(1) + '" y="43" text-anchor="middle" font-size="21" font-weight="bold" fill="#6a1030"' +
        (A ? ' class="svg-fade" style="animation-delay:1.35s"' : '') + '>' + escText(v.label || '') + '</text>' +
        '<line x1="' + startX.toFixed(1) + '" y1="52" x2="' + startX.toFixed(1) + '" y2="86" stroke="#c2185b" stroke-width="3" stroke-dasharray="5 4"' +
        (A ? ' class="svg-fade" style="animation-delay:1.45s"' : '') + '/>' +
        '<line x1="' + endX.toFixed(1) + '" y1="52" x2="' + endX.toFixed(1) + '" y2="86" stroke="#c2185b" stroke-width="3" stroke-dasharray="5 4"' +
        (A ? ' class="svg-fade" style="animation-delay:1.45s"' : '') + '/>' +
        (A ? '<g class="ruler-slide">' : '<g>') +
        '<rect x="30" y="80" width="680" height="62" rx="8" fill="#ffe9b8" stroke="#d8a93c" stroke-width="3"/>' +
        rticks + rnums +
        '<text x="706" y="104" font-size="18" font-weight="bold" fill="#555">cm</text></g></svg></div>';
    }
    if (v.type === 'bars') {
      var maxMm = Math.max.apply(null, v.items.map(function (x) { return x.mm; }));
      return '<div class="visual bars">' + v.items.map(function (x, i) {
        var w = Math.round(x.mm / maxMm * 520);
        var color = x.label.indexOf('赤') >= 0 ? '#e05252' : x.label.indexOf('青') >= 0 ? '#4a90d9' : '#e8b93c';
        return '<div class="bar-row"><span class="bar-label">' + esc(x.label) + '</span>' +
          '<span class="bar' + (A ? ' anim-grow-x' : '') + '" style="width:' + w + 'px;background:' + color +
          (A ? ';animation-delay:' + (0.2 + i * 0.35).toFixed(2) + 's' : '') + '"></span></div>';
      }).join('') + '</div>';
    }
    if (v.type === 'placevalue') {
      /* 位取り表：くらい名は漢数字、数字とまとまりの形は正確に描画する。
         v.places=けた数、v.mark=目立たせるくらい（0=一のくらい） */
      var pvNames = ['万のくらい', '千のくらい', '百のくらい', '十のくらい', '一のくらい']
        .slice(5 - v.places);
      var pvDigits = String(v.n).padStart(v.places, '0').split('');
      var pvColors = ['#b5651d', '#7b5ea7', '#4a90d9', '#58a65c', '#e8a13c'].slice(5 - v.places);
      function pvBlocks(d, color, placeIdx) {
        /* まとまりの形：万=大きな四角、千=大きな四角、百=板、十=棒、一=小さい四角 */
        var shape = placeIdx >= 2 ? 'pv-plate' : placeIdx === 1 ? 'pv-stick' : 'pv-cube';
        var out = '';
        for (var i = 0; i < d; i++) out += '<span class="' + shape + '" style="background-color:' + color + '"></span>';
        return out || '<span class="pv-none">なし</span>';
      }
      return '<div class="visual placevalue" role="img" aria-label="くらい取りの表">' +
        '<div class="pv-row pv-head">' + pvNames.map(function (name, i) {
          var place = v.places - 1 - i;
          return '<span class="pv-cell' + (v.mark === place ? ' pv-mark' : '') + '">' + name + '</span>';
        }).join('') + '</div>' +
        '<div class="pv-row pv-digits">' + pvDigits.map(function (d, i) {
          var place = v.places - 1 - i;
          return '<span class="pv-cell' + (v.mark === place ? ' pv-mark' : '') +
            (A ? ' anim-pop' : '') + '" style="color:' + pvColors[i] +
            (A ? ';animation-delay:' + (0.2 + i * 0.35).toFixed(2) + 's' : '') + '">' + d + '</span>';
        }).join('') + '</div>' +
        '<div class="pv-row pv-blocks">' + pvDigits.map(function (d, i) {
          var place = v.places - 1 - i;
          return '<span class="pv-cell' + (v.mark === place ? ' pv-mark' : '') +
            (A ? ' anim-fade' : '') + '"' + dl(0.35 + i * 0.35) + '>' +
            pvBlocks(+d, pvColors[i], place) + '</span>';
        }).join('') + '</div></div>';
    }
    if (v.type === 'numberline') {
      /* 数直線：目もりは正確に描画する。v.minからv.stepずつ11目もり、
         v.markの目もりに□と矢印を出す（わかるときは v.showMark で数字も出す） */
      var nlW = 760, nlX0 = 56, nlX1 = 704, nlY = 62;
      var nlTicks = '', nlLabels = '';
      for (var ti = 0; ti <= 10; ti++) {
        var tx = nlX0 + (nlX1 - nlX0) * ti / 10;
        var isMark = ti === v.mark;
        nlTicks += '<line x1="' + tx.toFixed(1) + '" y1="' + (nlY - 12) + '" x2="' + tx.toFixed(1) +
          '" y2="' + (nlY + 12) + '" stroke="' + (isMark ? '#d97706' : '#555') +
          '" stroke-width="' + (isMark ? 5 : 3) + '"/>';
        var label = isMark && !v.showMark ? '□' : String(v.min + v.step * ti);
        nlLabels += '<text x="' + tx.toFixed(1) + '" y="' + (nlY + 44) +
          '" text-anchor="middle" font-size="' + (isMark ? 30 : 21) + '" font-weight="bold" fill="' +
          (isMark ? '#d97706' : '#333') + '">' + label + '</text>';
        if (isMark) {
          nlTicks += '<path d="M' + tx.toFixed(1) + ' ' + (nlY - 16) + ' l-11 -20 h22 z" fill="#d97706"' +
            (A ? ' class="svg-drop" style="animation-delay:0.85s"' : '') + '/>';
        }
      }
      return '<div class="visual numberline"><svg viewBox="0 0 ' + nlW + ' 124" role="img" aria-label="数直線">' +
        '<line x1="24" y1="' + nlY + '" x2="730" y2="' + nlY + '" stroke="#555" stroke-width="4"' +
        (A ? ' class="svg-grow-x"' : '') + '/>' +
        '<path d="M730 ' + nlY + ' l-18 -9 v18 z" fill="#555"/>' +
        nlTicks + nlLabels + '</svg></div>';
    }
    if (v.type === 'kasa') {
      /* ます：目もりと水の高さは かさに比例して正確に描画する。
         containers: [{label, ml, maxMl, unit:'dL'|'mL', stepMl, color}] */
      var cs = v.containers, cw = 196, kW = cw * cs.length + 16, kTop = 44, kBot = 216;
      var parts = cs.map(function (c, i) {
        var x = 8 + i * cw, boxX = x + 34, boxW = 104;
        var waterH = (kBot - kTop) * c.ml / c.maxMl;
        var ticks = '';
        for (var t = 0; t <= c.maxMl; t += c.stepMl) {
          var y = kBot - (kBot - kTop) * t / c.maxMl;
          var major = t % 500 === 0; /* dL・mL とも 500mL（5dL）ごとに 長い目もり */
          ticks += '<line x1="' + (boxX + boxW) + '" y1="' + y.toFixed(1) + '" x2="' +
            (boxX + boxW + (major ? 16 : 10)) + '" y2="' + y.toFixed(1) +
            '" stroke="#555" stroke-width="' + (major ? 3 : 2) + '"/>' +
            '<text x="' + (boxX + boxW + 20) + '" y="' + (y + 6).toFixed(1) +
            '" font-size="' + (c.unit === 'mL' ? 18 : 22) + '" font-weight="bold" fill="#333">' +
            (c.unit === 'dL' ? t / 100 : t) + '</text>';
        }
        return '<text x="' + (boxX + boxW / 2) + '" y="30" text-anchor="middle" font-size="24" font-weight="bold" fill="#333">' +
          escText(c.label) + '</text>' +
          (A ? '<rect x="' + (boxX + boxW / 2 - 4) + '" y="34" width="8" height="' +
            Math.max(8, kBot - waterH - 34).toFixed(1) +
            '" fill="#4a90d9" class="pour-stream" style="animation-delay:' + (0.25 + i * 0.5).toFixed(2) + 's"/>' : '') +
          '<rect x="' + boxX + '" y="' + (kBot - waterH).toFixed(1) + '" width="' + boxW +
          '" height="' + waterH.toFixed(1) + '" fill="' + (c.color || '#4a90d9') + '" opacity="0.75"' +
          (A ? ' class="svg-grow-y" style="animation-delay:' + (0.25 + i * 0.5).toFixed(2) + 's"' : '') + '/>' +
          '<path d="M' + boxX + ' ' + kTop + ' L' + boxX + ' ' + kBot + ' L' + (boxX + boxW) + ' ' + kBot +
          ' L' + (boxX + boxW) + ' ' + kTop + '" fill="none" stroke="#555" stroke-width="4" stroke-linejoin="round"/>' +
          ticks +
          '<text x="' + (boxX + boxW + 20) + '" y="' + (kTop - 14) + '" font-size="18" font-weight="bold" fill="#555">' +
          escText(c.unit) + '</text>';
      }).join('');
      return '<div class="visual kasa"><svg viewBox="0 0 ' + kW + ' 232" role="img" aria-label="ます">' +
        parts + '</svg></div>';
    }
    if (v.type === 'tape') {
      /* まきじゃく：目もりは正確に描画する（小さい目もり10cm、50cmごとに数字、1mごとに太く）。
         v.cm のところに印を付け、showValue のときだけ長さの数字を出す */
      var tMax = v.maxCm || 300, tx0 = 52, tx1 = 692, tY = 96;
      function tx(cm) { return tx0 + (tx1 - tx0) * cm / tMax; }
      var tticks = '', tlabels = '';
      for (var tc = 0; tc <= tMax; tc += 10) {
        var isM = tc % 100 === 0, isHalf = tc % 50 === 0;
        tticks += '<line x1="' + tx(tc).toFixed(1) + '" y1="' + tY + '" x2="' + tx(tc).toFixed(1) +
          '" y2="' + (tY + (isM ? 30 : isHalf ? 22 : 14)) + '" stroke="#555" stroke-width="' + (isM ? 3.4 : 1.8) + '"/>';
        if (isHalf) {
          var lab = tc === 0 ? '0' : isM ? (tc / 100) + 'm' : tc + 'cm';
          tlabels += '<text x="' + tx(tc).toFixed(1) + '" y="' + (tY + 54) +
            '" text-anchor="middle" font-size="19" font-weight="bold" fill="#333">' + lab + '</text>';
        }
      }
      var markX = tx(v.cm);
      var markLab = v.showValue
        ? (v.cm >= 100 ? Math.floor(v.cm / 100) + 'm' + (v.cm % 100 ? (v.cm % 100) + 'cm' : '') : v.cm + 'cm')
        : '□';
      return '<div class="visual tape"><svg viewBox="0 0 760 162" role="img" aria-label="まきじゃく">' +
        '<rect x="' + tx0 + '" y="38" width="' + (markX - tx0).toFixed(1) +
        '" height="28" rx="8" fill="#f28ba8" stroke="#c2185b" stroke-width="3"' +
        (A ? ' class="svg-grow-x" style="animation-delay:0.30s;animation-duration:1.15s"' : '') + '/>' +
        '<text x="' + ((tx0 + markX) / 2).toFixed(1) + '" y="59" text-anchor="middle" font-size="20" font-weight="bold" fill="#6a1030"' +
        (A ? ' class="svg-fade" style="animation-delay:1.30s"' : '') + '>' +
        escText(v.label || '') + '</text>' +
        '<rect x="34" y="' + (tY - 8) + '" width="692" height="46" rx="8" fill="#fff3b0" stroke="#d8a93c" stroke-width="3"/>' +
        tticks + tlabels +
        '<g' + (A ? ' class="svg-fade" style="animation-delay:1.50s"' : '') + '>' +
        '<line x1="' + markX.toFixed(1) + '" y1="30" x2="' + markX.toFixed(1) + '" y2="' + (tY + 34) +
        '" stroke="#c2185b" stroke-width="4"/>' +
        '<path d="M' + markX.toFixed(1) + ' 70 l-10 16 h20 z" fill="#c2185b"/>' +
        '<text x="' + markX.toFixed(1) + '" y="24" text-anchor="middle" font-size="28" font-weight="bold" fill="#c2185b">' +
        markLab + '</text></g></svg></div>';
    }
    if (v.type === 'obi') {
      /* 帯図：帯の長さは cmに比例して正確に描画する。parts:[{cm,label}], total:下の数字 */
      var oTotal = v.parts.reduce(function (s, p) { return s + p.cm; }, 0);
      var ox0 = 40, ow = 680, oColors = ['#4a90d9', '#e8a13c', '#58a65c'];
      var ox = ox0;
      var oparts = v.parts.map(function (p, i) {
        var w = ow * p.cm / oTotal, x = ox; ox += w;
        return '<rect x="' + x.toFixed(1) + '" y="34" width="' + w.toFixed(1) +
          '" height="46" fill="' + oColors[i % 3] + '" opacity="0.8" stroke="#555" stroke-width="3"' +
          (A ? ' class="svg-grow-x" style="animation-delay:' + (0.2 + i * 0.65).toFixed(2) +
            's;animation-duration:0.65s"' : '') + '/>' +
          '<text x="' + (x + w / 2).toFixed(1) + '" y="65" text-anchor="middle" font-size="22" font-weight="bold" fill="#fff"' +
          (A ? ' class="svg-fade" style="animation-delay:' + (0.75 + i * 0.65).toFixed(2) + 's"' : '') + '>' +
          escText(p.label) + '</text>';
      }).join('');
      return '<div class="visual obi"><svg viewBox="0 0 760 140" role="img" aria-label="帯図">' +
        oparts +
        '<path d="M' + ox0 + ' 96 v12 h' + ow + ' v-12" fill="none" stroke="#555" stroke-width="3"/>' +
        '<text x="380" y="134" text-anchor="middle" font-size="27" font-weight="bold" fill="#333"' +
        (A ? ' class="svg-pop" style="animation-delay:' + (0.6 + v.parts.length * 0.65).toFixed(2) + 's"' : '') + '>' +
        escText(v.total || '') + '</text></svg></div>';
    }
    if (v.type === 'kukutable') {
      /* 九九のひょう：左が かけられる数、上 が かける数。交わるところが答えで、
         数字はすべて正確に描画する。v.markA/markB の交わりを目立たせ、
         hideMark のときその答えを□にする。mark2A/mark2B は入れかえた交わり。
         v.row の行全体を薄く目立たせる（かける数がふえる様子）。 */
      var kk = '<div class="visual kukutable" role="img" aria-label="九九のひょう"><div class="kuku-grid">';
      kk += '<span class="kuku-cell kuku-head">×</span>';
      for (var kb = 1; kb <= 9; kb++) {
        kk += '<span class="kuku-cell kuku-head' + (kb === v.markB || kb === v.mark2B ? ' kuku-axis' : '') +
          (A && (kb === v.markB || kb === v.mark2B) ? ' kuku-anim-cell" style="animation-delay:' +
            (kb * 0.13).toFixed(2) + 's' : '') + '">' + kb + '</span>';
      }
      for (var ka = 1; ka <= 9; ka++) {
        kk += '<span class="kuku-cell kuku-head' + (ka === v.markA || ka === v.mark2A ? ' kuku-axis' : '') +
          (A && (ka === v.markA || ka === v.mark2A) ? ' kuku-anim-cell" style="animation-delay:0.10s' : '') +
          '">' + ka + '</span>';
        for (var kb2 = 1; kb2 <= 9; kb2++) {
          var isMark = (ka === v.markA && kb2 === v.markB) || (ka === v.mark2A && kb2 === v.mark2B);
          var cls = 'kuku-cell' + (isMark ? ' kuku-mark' : '') +
            (!isMark && v.row === ka ? ' kuku-row' : '') +
            (!isMark && (ka === v.markA || kb2 === v.markB) ? ' kuku-cross' : '');
          /* わかる画面：段（行）が左から順に光り、交わりが最後に出る */
          var kStyle = '';
          if (A && isMark) {
            cls += ' kuku-anim-mark';
            kStyle = ' style="animation-delay:' + (0.35 + Math.max(v.markB || 0, v.mark2B || 0) * 0.13).toFixed(2) + 's"';
          } else if (A && (ka === (v.row || v.markA) || ka === v.mark2A)) {
            cls += ' kuku-anim-cell';
            kStyle = ' style="animation-delay:' + (0.15 + kb2 * 0.13).toFixed(2) + 's"';
          }
          kk += '<span class="' + cls + '"' + kStyle + '>' + (isMark && v.hideMark ? '□' : ka * kb2) + '</span>';
        }
      }
      return kk + '</div>' + (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'array') {
      /* アレイ図：v.rows れつに v.cols こずつ、点の数は正確に描画する。
         splitCol/splitRow で分けて色を変える（分配・2けた×1けたの考え方）。
         extraRow のとき最後の1れつを目立たせる（かける数が1ふえた分）。 */
      var ar = '<div class="visual array" role="img" aria-label="点の図"><div class="array-rows">';
      for (var ri = 0; ri < v.rows; ri++) {
        ar += '<div class="array-row' + (v.splitRow && ri === v.splitRow ? ' array-split-row' : '') + '">';
        for (var ci = 0; ci < v.cols; ci++) {
          var dotCls = 'array-dot';
          if (v.extraRow && ri === v.rows - 1) dotCls += ' array-extra';
          else if ((v.splitCol && ci >= v.splitCol) || (v.splitRow && ri >= v.splitRow)) dotCls += ' array-part2';
          if (v.splitCol && ci === v.splitCol) dotCls += ' array-split-col';
          var aDelay = ri * 0.17 + ci * 0.03;
          if (v.extraRow && ri === v.rows - 1) aDelay = v.rows * 0.17 + 0.35 + ci * 0.04;
          if (v.splitCol && ci >= v.splitCol) aDelay += 0.45;
          ar += '<span class="' + dotCls + (A ? ' anim-pop' : '') + '"' +
            (A ? ' style="animation-delay:' + aDelay.toFixed(2) + 's"' : '') + '></span>';
        }
        ar += '</div>';
      }
      return ar + '</div>' + (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'dotgroups') {
      /* まとまり図：groups の数だけ点を箱に入れて正確に描画する。
         ops は箱の間の記号、bracket:[0,1] で先の箱を（　）で囲む。 */
      function dgBox(gr, gi) {
        var dots = '';
        for (var di = 0; di < gr.n; di++) dots += '<span class="dg-dot" style="background:' + (gr.color || '#4a90d9') + '"></span>';
        return '<span class="dg-box' + (A ? ' anim-pop' : '') + '"' + dl(0.15 + gi * 0.40) + '>' + dots + '</span>';
      }
      var dgParts = [];
      v.groups.forEach(function (gr, gi) {
        if (gi > 0) dgParts.push('<span class="dg-op' + (A ? ' anim-fade' : '') + '"' + dl(gi * 0.40) + '>' +
          esc(v.ops && v.ops[gi - 1] !== undefined ? v.ops[gi - 1] : '＋') + '</span>');
        dgParts.push(dgBox(gr, gi));
      });
      var dgInner;
      if (v.bracket) {
        var b0 = v.bracket[0] * 2, b1 = v.bracket[1] * 2;
        dgInner = dgParts.slice(0, b0).join('') +
          '<span class="dg-bracket' + (A ? ' dg-bracket-in' : '') + '"' + dl(1.05) +
          '><span class="dg-paren">（</span>' +
          dgParts.slice(b0, b1 + 1).join('') +
          '<span class="dg-paren">）</span></span>' +
          dgParts.slice(b1 + 1).join('');
      } else dgInner = dgParts.join('');
      return '<div class="visual dotgroups" role="img" aria-label="まとまりの図"><div class="dg-row">' +
        dgInner + '</div>' + (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'blocks') return '<div class="visual blocks' + (A ? ' anim-fade-up' : '') + '">' +
      esc(v.text) + '</div>';
    if (v.type === 'hissan') {
      /* ひっ算：位をそろえ、くり上がり・くり下がりの小さい数字も正確に描画する。
         v.answer が数なら答えを表示、null なら答えのけた数だけ□を出す。
         v.marks が true のとき小さい数字（くり上がりの1／かりたあとの数字）を出す。 */
      var add = v.op !== '－';
      var ans = add ? v.a + v.b : v.a - v.b;
      var cols = Math.max(String(v.a).length, String(v.b).length, String(ans).length);
      function digits(n) {
        var s = String(n), out = [];
        for (var i = 0; i < cols; i++) out.push(i < cols - s.length ? '' : s[i - (cols - s.length)]);
        return out;
      }
      var da = digits(v.a), db = digits(v.b);
      var marks = {};
      if (v.marks) {
        var w = [], i2;
        for (i2 = 0; i2 < cols; i2++) w.push(da[i2] === '' ? 0 : +da[i2]);
        if (add) {
          var carry = 0;
          for (i2 = cols - 1; i2 >= 0; i2--) {
            var s2 = w[i2] + (db[i2] === '' ? 0 : +db[i2]) + carry;
            carry = s2 >= 10 ? 1 : 0;
            if (carry && i2 > 0) marks[i2 - 1] = 1;
          }
        } else {
          for (i2 = cols - 1; i2 >= 0; i2--) {
            if (w[i2] < (db[i2] === '' ? 0 : +db[i2])) {
              var j = i2 - 1;
              while (j >= 0 && w[j] === 0) j--;
              if (j < 0) break;
              w[j]--; marks[j] = w[j];
              for (var k2 = j + 1; k2 < i2; k2++) { w[k2] = 9; marks[k2] = 9; }
              w[i2] += 10;
            }
          }
        }
      }
      var placeNames = ['千のくらい', '百のくらい', '十のくらい', '一のくらい'].slice(4 - cols);
      /* わかる画面の動き：一のくらいから順に計算する。くり上がりの小さい1は
         一のくらい側から十のくらいへ移り、くり下がりでは かりた10が
         左のくらいから一のくらい側へ移って消える（最終表示は静止図と同じ）。 */
      var hsBase = A && !add && Object.keys(marks).length ? 0.85 : 0.30;
      function hsDelay(i) { return hsBase + (cols - 1 - i) * 0.80; }
      function row(cells, cls) {
        return '<div class="hs-row ' + cls + '"><span class="hs-op">' + (cells.op || '') + '</span>' +
          cells.d.map(function (d, i) {
            var inner = cls === 'hs-ans' && A && d !== ''
              ? '<span class="hs-ans-digit" style="animation-delay:' + (hsDelay(i) + 0.18).toFixed(2) + 's">' + d + '</span>'
              : d;
            return '<span class="hs-cell' + (!add && marks[i] !== undefined && cls === 'hs-a' ? ' hs-lent' : '') +
              (A && d !== '' ? ' hs-col-hl" style="animation-delay:' + hsDelay(i).toFixed(2) + 's' : '') +
              '">' + inner + '</span>';
          }).join('') + '</div>';
      }
      var ansCells = v.answer === null || v.answer === undefined
        ? digits(ans).map(function (d) { return d === '' ? '' : '□'; })
        : digits(v.answer);
      return '<div class="visual hissan" role="img" aria-label="ひっ算">' +
        (v.labels ? '<div class="hs-row hs-labels"><span class="hs-op"></span>' +
          placeNames.map(function (p) { return '<span class="hs-cell">' + p + '</span>'; }).join('') + '</div>' : '') +
        '<div class="hs-row hs-marks"><span class="hs-op"></span>' +
        da.map(function (_, i) {
          var markHtml = '';
          if (marks[i] !== undefined) {
            markHtml = A
              ? '<span class="hs-small ' + (add ? 'hs-carry' : 'hs-borrow') +
                '" style="animation-delay:' +
                (add ? hsDelay(i + 1) + 0.35 : 0.30 + i * 0.25).toFixed(2) + 's">' + marks[i] + '</span>'
              : '<span class="hs-small">' + marks[i] + '</span>';
          }
          var ghost = A && !add && marks[i - 1] !== undefined
            ? '<span class="hs-ghost10" style="animation-delay:' + (0.35 + (i - 1) * 0.25).toFixed(2) + 's">10</span>'
            : '';
          return '<span class="hs-cell">' + markHtml + ghost + '</span>';
        }).join('') + '</div>' +
        row({ d: da }, 'hs-a') +
        row({ op: v.op, d: db }, 'hs-b') +
        '<div class="hs-line"></div>' +
        row({ d: ansCells }, 'hs-ans') +
        '</div>';
    }
    if (v.type === 'shape' || v.type === 'shapes') {
      /* 平面図形：頂点の座標から正確に描画する（辺の長さ・直角が図と一致）。
         items:[{pts:[[x,y],...], label, color, circle, open, curve,
                 rightMarks:'auto'|[頂点の番号], markSides:[辺の番号],
                 markVertices:[頂点の番号], vertexLabels:[...],
                 sideLabels:[...], diagonals:[[i,j]], partLabels:[{x,y,text}]}]
         並べた図形は全部同じ縮尺で描く（辺の長さの比べが正しくなる）。 */
      var sItems = v.type === 'shape' ? [v] : v.items;
      var sCols = sItems.length === 4 ? 2 : sItems.length;
      var sRows = Math.ceil(sItems.length / sCols);
      var sW = 760, sH = sRows > 1 ? 380 : sItems.length > 1 ? 196 : 248;
      var cellW = sW / sCols, cellH = sH / sRows;
      function sBBox(it) {
        if (it.circle) return { x0: -1.6, y0: -1.6, x1: 1.6, y1: 1.6 };
        var xs = it.pts.map(function (p) { return p[0]; });
        var ys = it.pts.map(function (p) { return p[1]; });
        return { x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs),
                 y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys) };
      }
      var sScale = Math.min.apply(null, sItems.map(function (it) {
        var b = sBBox(it);
        return Math.min((cellW - 110) / Math.max(0.1, b.x1 - b.x0),
                        (cellH - 104) / Math.max(0.1, b.y1 - b.y0));
      }));
      var sParts = sItems.map(function (it, ii) {
        var b = sBBox(it);
        var cx = cellW * (ii % sCols) + cellW / 2;
        var cy = cellH * Math.floor(ii / sCols) + (cellH - 30) / 2;
        function P(p) {
          return [cx + (p[0] - (b.x0 + b.x1) / 2) * sScale,
                  cy - (p[1] - (b.y0 + b.y1) / 2) * sScale];
        }
        function ptsStr(pts) {
          return pts.map(function (p) { var q = P(p); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
        }
        var out = '';
        if (it.grid) {
          var gx, gy, g0, g1;
          for (gx = Math.ceil(b.x0); gx <= Math.floor(b.x1); gx++) {
            g0 = P([gx, b.y0]); g1 = P([gx, b.y1]);
            out += '<line x1="' + g0[0].toFixed(1) + '" y1="' + g0[1].toFixed(1) + '" x2="' + g1[0].toFixed(1) +
              '" y2="' + g1[1].toFixed(1) + '" stroke="#d9e4f2" stroke-width="1.6"/>';
          }
          for (gy = Math.ceil(b.y0); gy <= Math.floor(b.y1); gy++) {
            g0 = P([b.x0, gy]); g1 = P([b.x1, gy]);
            out += '<line x1="' + g0[0].toFixed(1) + '" y1="' + g0[1].toFixed(1) + '" x2="' + g1[0].toFixed(1) +
              '" y2="' + g1[1].toFixed(1) + '" stroke="#d9e4f2" stroke-width="1.6"/>';
          }
        }
        var fill = it.color || '#bcd7f5';
        if (it.circle) {
          var cc = P([0, 0]);
          out += '<circle cx="' + cc[0].toFixed(1) + '" cy="' + cc[1].toFixed(1) + '" r="' +
            (1.6 * sScale).toFixed(1) + '" fill="' + fill + '" stroke="#333" stroke-width="4"/>';
        } else if (it.curve) {
          /* 1つの辺が曲がった形（三角形・四角形ではない例） */
          var cp = it.pts.map(P);
          var mx = (cp[0][0] + cp[1][0]) / 2, my = (cp[0][1] + cp[1][1]) / 2 - 34;
          out += '<path d="M' + cp[0][0].toFixed(1) + ' ' + cp[0][1].toFixed(1) +
            ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + cp[1][0].toFixed(1) + ' ' + cp[1][1].toFixed(1) +
            cp.slice(2).map(function (q) { return ' L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('') +
            ' Z" fill="' + fill + '" stroke="#333" stroke-width="4" stroke-linejoin="round"/>';
        } else if (it.open) {
          out += '<polyline points="' + ptsStr(it.pts) + '" fill="none" stroke="#333" stroke-width="4" ' +
            'stroke-linejoin="round" stroke-linecap="round"/>';
        } else {
          var edgeTotal = A ? it.pts.length * 0.42 + ii * 0.25 : 0;
          out += '<polygon points="' + ptsStr(it.pts) + '" fill="' + fill +
            '" stroke="#333" stroke-width="4" stroke-linejoin="round"' +
            (A ? ' class="shape-fill-in" style="animation-delay:' + edgeTotal.toFixed(2) + 's"' : '') + '/>';
          if (A) {
            /* へんを1本ずつ引く（線の長さは頂点座標から正確に計算） */
            for (var ei = 0; ei < it.pts.length; ei++) {
              var ep1 = P(it.pts[ei]), ep2 = P(it.pts[(ei + 1) % it.pts.length]);
              var elen = Math.hypot(ep2[0] - ep1[0], ep2[1] - ep1[1]);
              out += '<line x1="' + ep1[0].toFixed(1) + '" y1="' + ep1[1].toFixed(1) +
                '" x2="' + ep2[0].toFixed(1) + '" y2="' + ep2[1].toFixed(1) +
                '" stroke="#333" stroke-width="4" stroke-linecap="round" class="edge-draw" ' +
                'style="--len:' + elen.toFixed(1) + ';stroke-dasharray:' + elen.toFixed(1) +
                ';animation-delay:' + (0.15 + ii * 0.25 + ei * 0.42).toFixed(2) + 's"/>';
            }
          }
        }
        if (!it.circle && it.pts) {
          var n = it.pts.length;
          var cen = [it.pts.reduce(function (s, p) { return s + p[0]; }, 0) / n,
                     it.pts.reduce(function (s, p) { return s + p[1]; }, 0) / n];
          (it.diagonals || []).forEach(function (dg) {
            var p1 = P(it.pts[dg[0]]), p2 = P(it.pts[dg[1]]);
            out += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) +
              '" y2="' + p2[1].toFixed(1) + '" stroke="#c2185b" stroke-width="3.4" stroke-dasharray="8 6"/>';
          });
          /* 直角マーク：頂点から両隣への向きに沿って小さい四角を描く */
          var marks = it.rightMarks === 'auto'
            ? it.pts.map(function (_, i) { return i; }) : (it.rightMarks || []);
          marks.forEach(function (i) {
            var p = it.pts[i], pa = it.pts[(i + n - 1) % n], pb = it.pts[(i + 1) % n];
            var va = [pa[0] - p[0], pa[1] - p[1]], vb = [pb[0] - p[0], pb[1] - p[1]];
            var la = Math.hypot(va[0], va[1]), lb = Math.hypot(vb[0], vb[1]);
            if (Math.abs(va[0] * vb[0] + va[1] * vb[1]) > 1e-6) return; /* 直角でなければ描かない */
            var ms = Math.min(0.42, 0.34 * Math.min(la, lb));
            var ua = [va[0] / la * ms, va[1] / la * ms], ub = [vb[0] / lb * ms, vb[1] / lb * ms];
            var mp = [P([p[0] + ua[0], p[1] + ua[1]]),
                      P([p[0] + ua[0] + ub[0], p[1] + ua[1] + ub[1]]),
                      P([p[0] + ub[0], p[1] + ub[1]])];
            out += '<polyline points="' + mp.map(function (q) {
              return q[0].toFixed(1) + ',' + q[1].toFixed(1);
            }).join(' ') + '" fill="none" stroke="#c2185b" stroke-width="3.2"' +
              (A ? ' class="svg-fade" style="animation-delay:' +
                (0.3 + ii * 0.25 + n * 0.42).toFixed(2) + 's"' : '') + '/>';
          });
          (it.markSides || []).forEach(function (i) {
            var p1 = P(it.pts[i]), p2 = P(it.pts[(i + 1) % n]);
            out += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) +
              '" y2="' + p2[1].toFixed(1) + '" stroke="#e05252" stroke-width="8" stroke-linecap="round"/>';
          });
          (it.sideLabels || []).forEach(function (lab, i) {
            if (!lab) return;
            var a2 = it.pts[i], b2 = it.pts[(i + 1) % n];
            var mid = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2];
            var dir = [mid[0] - cen[0], mid[1] - cen[1]];
            var dl = Math.hypot(dir[0], dir[1]) || 1;
            var lp = P([mid[0] + dir[0] / dl * 0.62, mid[1] + dir[1] / dl * 0.62]);
            out += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 8).toFixed(1) +
              '" text-anchor="middle" font-size="23" font-weight="bold" fill="#1565c0">' + escText(lab) + '</text>';
          });
          (it.partLabels || []).forEach(function (pl) {
            var pp = P([pl.x, pl.y]);
            out += '<text x="' + pp[0].toFixed(1) + '" y="' + (pp[1] + 8).toFixed(1) +
              '" text-anchor="middle" font-size="23" font-weight="bold" fill="#333">' + escText(pl.text) + '</text>';
          });
          it.pts.forEach(function (p, i) {
            var q = P(p);
            if ((it.markVertices || []).indexOf(i) >= 0) {
              out += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) +
                '" r="9" fill="#e05252" stroke="#fff" stroke-width="3"/>';
            } else if (it.vertexDots) {
              out += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) +
                '" r="6" fill="#333"' +
                (A ? ' class="svg-pop" style="animation-delay:' +
                  (0.15 + ii * 0.25 + i * 0.42).toFixed(2) + 's"' : '') + '/>';
            }
            if (it.vertexLabels && it.vertexLabels[i]) {
              var dir2 = [p[0] - cen[0], p[1] - cen[1]];
              var dl2 = Math.hypot(dir2[0], dir2[1]) || 1;
              var lp2 = P([p[0] + dir2[0] / dl2 * 0.55, p[1] + dir2[1] / dl2 * 0.55]);
              out += '<text x="' + lp2[0].toFixed(1) + '" y="' + (lp2[1] + 9).toFixed(1) +
                '" text-anchor="middle" font-size="26" font-weight="bold" fill="#333">' +
                escText(it.vertexLabels[i]) + '</text>';
            }
          });
        }
        if (it.label) {
          out += '<text x="' + cx.toFixed(1) + '" y="' + (cellH * (Math.floor(ii / sCols) + 1) - 4) +
            '" text-anchor="middle" font-size="27" font-weight="bold" fill="#333"' +
            (A ? ' class="svg-fade" style="animation-delay:' +
              (0.5 + ii * 0.25 + (it.pts ? it.pts.length * 0.42 : 0)).toFixed(2) + 's"' : '') +
            '>' + escText(it.label) + '</text>';
        }
        return out;
      }).join('');
      return '<div class="visual shape"><svg viewBox="0 0 ' + sW + ' ' + sH +
        '" role="img" aria-label="図形">' + sParts + '</svg>' +
        (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'tile') {
      /* しきつめ：pattern 'square'|'rect'|'rtri'、cols×rows、missing:[[列,行]]。
         直角三角形は正方形の半分を2枚で1マス。missingのマスは破線＋□。 */
      var tCols = v.cols, tRows = v.rows;
      var unitW = v.pattern === 'rect' ? 2 : 1;
      var tW = 560, tH = 216;
      var ts = Math.min(tW / (tCols * unitW), tH / tRows);
      var tw = ts * tCols * unitW, th = ts * tRows;
      var tx0 = (760 - tw) / 2, ty0 = (tH - th) / 2;
      var tColors = ['#f28ba8', '#7fb3e8', '#ffd166', '#8fd0a0'];
      var missing = {};
      (v.missing || []).forEach(function (m) { missing[m[0] + ',' + m[1]] = 1; });
      var tOut = '';
      for (var tr = 0; tr < tRows; tr++) {
        for (var tc = 0; tc < tCols; tc++) {
          var x = tx0 + tc * unitW * ts, y = ty0 + (tRows - 1 - tr) * ts;
          var col = tColors[(tc + tr) % 4];
          if (missing[tc + ',' + tr]) {
            tOut += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (unitW * ts).toFixed(1) +
              '" height="' + ts.toFixed(1) + '" fill="#fff" stroke="#c2185b" stroke-width="3.4" stroke-dasharray="8 6"/>' +
              '<text x="' + (x + unitW * ts / 2).toFixed(1) + '" y="' + (y + ts / 2 + 12).toFixed(1) +
              '" text-anchor="middle" font-size="32" font-weight="bold" fill="#c2185b">□</text>';
          } else if (v.pattern === 'rtri') {
            var flip = (tc + tr) % 2 === 0;
            var TL = [x, y], TR = [x + ts, y], BR = [x + ts, y + ts], BL = [x, y + ts];
            var tri1 = flip ? [BL, BR, TR] : [TL, TR, BL];
            var tri2 = flip ? [BL, TR, TL] : [TR, BR, BL];
            function tp(p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }
            var tileDelay = (tr * tCols + tc) * 0.22;
            tOut += '<polygon points="' + tri1.map(tp).join(' ') + '" fill="' + col +
              '" stroke="#333" stroke-width="3" stroke-linejoin="round"' +
              (A ? ' class="svg-pop" style="animation-delay:' + tileDelay.toFixed(2) + 's"' : '') + '/>' +
              '<polygon points="' + tri2.map(tp).join(' ') + '" fill="' +
              tColors[(tc + tr + 2) % 4] + '" stroke="#333" stroke-width="3" stroke-linejoin="round"' +
              (A ? ' class="svg-pop" style="animation-delay:' + (tileDelay + 0.11).toFixed(2) + 's"' : '') + '/>';
          } else {
            tOut += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (unitW * ts).toFixed(1) +
              '" height="' + ts.toFixed(1) + '" fill="' + col + '" stroke="#333" stroke-width="3"' +
              (A ? ' class="svg-pop" style="animation-delay:' +
                ((tr * tCols + tc) * 0.22).toFixed(2) + 's"' : '') + '/>';
          }
        }
      }
      return '<div class="visual tiling"><svg viewBox="0 0 760 ' + tH + '" role="img" aria-label="しきつめ">' +
        tOut + '</svg>' +
        (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'box' || v.type === 'boxes') {
      /* はこの見取り図：w(よこ)×h(たて)×d(おくゆき)。おくへは右上にずらして描き、
         かくれた3つのへんは破線。markFace:'front'|'top'|'side'、markEdge:0〜11、
         markVertex:0〜7、faceLabels:{front,top,side}、dims:trueで長さ表示。 */
      var bItems = v.type === 'box' ? [v] : v.items;
      var bW = 760, bH = bItems.length > 1 ? 212 : 252;
      var bCell = bW / bItems.length;
      function projW(it) { return it.w + 0.42 * it.d; }
      function projH(it) { return it.h + 0.30 * it.d; }
      var bScale = Math.min.apply(null, bItems.map(function (it) {
        return Math.min((bCell - 76) / projW(it), (bH - 72) / projH(it));
      }));
      var bParts = bItems.map(function (it, ii) {
        var ox = bCell * ii + (bCell - projW(it) * bScale) / 2;
        var oy = (bH - 34 + projH(it) * bScale) / 2; /* 前の面の左下の画面座標 */
        function Q(x, y, z) {
          return [ox + (x + 0.42 * z) * bScale, oy - (y + 0.30 * z) * bScale];
        }
        var V = [Q(0, 0, 0), Q(it.w, 0, 0), Q(it.w, it.h, 0), Q(0, it.h, 0),
                 Q(0, 0, it.d), Q(it.w, 0, it.d), Q(it.w, it.h, it.d), Q(0, it.h, it.d)];
        var EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4],
                     [0, 4], [1, 5], [2, 6], [3, 7]];
        var HIDDEN = [4, 7, 8];
        function poly(idxs, fill, faceDelay) {
          return '<polygon points="' + idxs.map(function (i) {
            return V[i][0].toFixed(1) + ',' + V[i][1].toFixed(1);
          }).join(' ') + '" fill="' + fill + '" stroke="#333" stroke-width="3.6" stroke-linejoin="round"' +
            (A ? ' class="svg-fade" style="animation-delay:' + (ii * 0.45 + faceDelay).toFixed(2) + 's"' : '') + '/>';
        }
        function edgeLine(e, color, width, dash) {
          var a = V[EDGES[e][0]], b2 = V[EDGES[e][1]];
          return '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b2[0].toFixed(1) +
            '" y2="' + b2[1].toFixed(1) + '" stroke="' + color + '" stroke-width="' + width + '"' +
            (dash ? ' stroke-dasharray="7 6"' : '') + ' stroke-linecap="round"/>';
        }
        var faceFill = { front: '#bcd7f5', top: '#ffe1a8', side: '#bfe3c6' };
        if (it.markFace) faceFill[it.markFace] = '#f28ba8';
        var out = '';
        HIDDEN.forEach(function (e) { out += edgeLine(e, '#777', 3, true); });
        out += poly([3, 2, 6, 7], faceFill.top, 0.55);
        out += poly([1, 5, 6, 2], faceFill.side, 0.85);
        out += poly([0, 1, 2, 3], faceFill.front, 0.20);
        if (it.markEdge !== undefined && it.markEdge !== null) {
          if (A && HIDDEN.indexOf(it.markEdge) < 0) {
            var me1 = V[EDGES[it.markEdge][0]], me2 = V[EDGES[it.markEdge][1]];
            var mlen = Math.hypot(me2[0] - me1[0], me2[1] - me1[1]);
            out += '<line x1="' + me1[0].toFixed(1) + '" y1="' + me1[1].toFixed(1) +
              '" x2="' + me2[0].toFixed(1) + '" y2="' + me2[1].toFixed(1) +
              '" stroke="#e05252" stroke-width="8" stroke-linecap="round" class="edge-draw" ' +
              'style="--len:' + mlen.toFixed(1) + ';stroke-dasharray:' + mlen.toFixed(1) +
              ';animation-delay:1.15s"/>';
          } else {
            out += edgeLine(it.markEdge, '#e05252', 8, HIDDEN.indexOf(it.markEdge) >= 0);
          }
        }
        if (it.markVertex !== undefined && it.markVertex !== null) {
          var mv = V[it.markVertex];
          out += '<circle cx="' + mv[0].toFixed(1) + '" cy="' + mv[1].toFixed(1) +
            '" r="10" fill="#e05252" stroke="#fff" stroke-width="3"' +
            (A ? ' class="svg-pop" style="animation-delay:1.55s"' : '') + '/>';
        }
        if (it.vertexDots) {
          V.forEach(function (p) {
            out += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="5.5" fill="#333"/>';
          });
        }
        var centers = {
          front: Q(it.w / 2, it.h / 2, 0),
          top: Q(it.w / 2, it.h, it.d / 2),
          side: Q(it.w, it.h / 2, it.d / 2)
        };
        if (it.faceLabels) {
          Object.keys(it.faceLabels).forEach(function (f) {
            if (!it.faceLabels[f] || !centers[f]) return;
            out += '<text x="' + centers[f][0].toFixed(1) + '" y="' + (centers[f][1] + 10).toFixed(1) +
              '" text-anchor="middle" font-size="29" font-weight="bold" fill="#333">' +
              escText(it.faceLabels[f]) + '</text>';
          });
        }
        if (it.dims) {
          var db = Q(it.w / 2, 0, 0), dl = Q(0, it.h / 2, 0), dd = Q(it.w, 0, it.d / 2);
          out += '<text x="' + db[0].toFixed(1) + '" y="' + (db[1] + 30).toFixed(1) +
            '" text-anchor="middle" font-size="23" font-weight="bold" fill="#1565c0">' + it.w + 'cm</text>' +
            '<text x="' + (dl[0] - 12).toFixed(1) + '" y="' + (dl[1] + 8).toFixed(1) +
            '" text-anchor="end" font-size="23" font-weight="bold" fill="#1565c0">' + it.h + 'cm</text>' +
            '<text x="' + (dd[0] + 14).toFixed(1) + '" y="' + (dd[1] + 22).toFixed(1) +
            '" font-size="23" font-weight="bold" fill="#1565c0">' + it.d + 'cm</text>';
        }
        if (it.label) {
          out += '<text x="' + (bCell * ii + bCell / 2).toFixed(1) + '" y="' + (bH - 4) +
            '" text-anchor="middle" font-size="27" font-weight="bold" fill="#333">' + escText(it.label) + '</text>';
        }
        return out;
      }).join('');
      return '<div class="visual box"><svg viewBox="0 0 ' + bW + ' ' + bH +
        '" role="img" aria-label="はこの形">' + bParts + '</svg>' +
        (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'net' || v.type === 'nets') {
      /* てんかい図：cells:[{x,y,w,h,label,color}]（yは上向き、大きさは実際のcm比）。
         並べたてんかい図は全部同じ縮尺で描く。 */
      var nItems = v.type === 'net' ? [v] : v.items;
      var nCols = nItems.length === 4 ? 2 : nItems.length;
      var nRows = Math.ceil(nItems.length / nCols);
      var nW = 760, nH = nRows > 1 ? 380 : nItems.length > 1 ? 212 : 252;
      var nCell = nW / nCols, nCellH = nH / nRows;
      function nBBox(it) {
        return {
          x0: Math.min.apply(null, it.cells.map(function (c) { return c.x; })),
          x1: Math.max.apply(null, it.cells.map(function (c) { return c.x + c.w; })),
          y0: Math.min.apply(null, it.cells.map(function (c) { return c.y; })),
          y1: Math.max.apply(null, it.cells.map(function (c) { return c.y + c.h; }))
        };
      }
      var nScale = Math.min.apply(null, nItems.map(function (it) {
        var b = nBBox(it);
        return Math.min((nCell - 36) / (b.x1 - b.x0), (nCellH - 52) / (b.y1 - b.y0));
      }));
      var nParts = nItems.map(function (it, ii) {
        var b = nBBox(it);
        var ox = nCell * (ii % nCols) + (nCell - (b.x1 - b.x0) * nScale) / 2;
        var oy = nCellH * Math.floor(ii / nCols) + (nCellH - 30 - (b.y1 - b.y0) * nScale) / 2;
        /* わかる画面：まえのめんから外へ開くように、めんが順に出る */
        var frontCell = it.cells.filter(function (c) { return c.face === 'front'; })[0] || it.cells[0];
        var out = it.cells.map(function (c) {
          var nDelay = 0.15 + (Math.abs((c.x + c.w / 2) - (frontCell.x + frontCell.w / 2)) +
            Math.abs((c.y + c.h / 2) - (frontCell.y + frontCell.h / 2))) * 0.09;
          var x = ox + (c.x - b.x0) * nScale;
          var y = oy + (b.y1 - (c.y + c.h)) * nScale;
          var s = '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' +
            (c.w * nScale).toFixed(1) + '" height="' + (c.h * nScale).toFixed(1) +
            '" fill="' + (c.color || '#fff3d6') + '" stroke="#333" stroke-width="3.4"/>';
          if (c.label) {
            s += '<text x="' + (x + c.w * nScale / 2).toFixed(1) + '" y="' +
              (y + c.h * nScale / 2 + 10).toFixed(1) +
              '" text-anchor="middle" font-size="28" font-weight="bold" fill="#333">' + escText(c.label) + '</text>';
          }
          if (c.dims) {
            s += '<text x="' + (x + c.w * nScale / 2).toFixed(1) + '" y="' + (y - 8).toFixed(1) +
              '" text-anchor="middle" font-size="20" font-weight="bold" fill="#1565c0">' + c.w + 'cm</text>' +
              '<text x="' + (x - 8).toFixed(1) + '" y="' + (y + c.h * nScale / 2 + 7).toFixed(1) +
              '" text-anchor="end" font-size="20" font-weight="bold" fill="#1565c0">' + c.h + 'cm</text>';
          }
          return A ? '<g class="svg-pop" style="animation-delay:' + nDelay.toFixed(2) + 's">' + s + '</g>' : s;
        }).join('');
        if (it.label) {
          out += '<text x="' + (nCell * (ii % nCols) + nCell / 2).toFixed(1) + '" y="' +
            (nCellH * (Math.floor(ii / nCols) + 1) - 4) +
            '" text-anchor="middle" font-size="27" font-weight="bold" fill="#333">' + escText(it.label) + '</text>';
        }
        return out;
      }).join('');
      return '<div class="visual net"><svg viewBox="0 0 ' + nW + ' ' + nH +
        '" role="img" aria-label="てんかい図">' + nParts + '</svg>' +
        (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'classify' || v.type === 'hyou') {
      /* ひょうと○グラフ：数と○の個数は items の count と正確に一致させる。
         分類の図は order のとおりに形を並べ、個数は count と一致する。 */
      function classifySvg(items, order, x0, y0, w, h) {
        var cols = Math.ceil(Math.sqrt(order.length * (w / h)));
        if (cols < 4) cols = 4;
        var rows = Math.ceil(order.length / cols);
        var cw = w / cols, ch = h / rows, r = Math.min(cw, ch) * 0.34;
        var out = '<rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h +
          '" rx="14" fill="#fffdf4" stroke="#d8c690" stroke-width="3"/>';
        order.forEach(function (kindIx, i) {
          var it = items[kindIx];
          var cx = x0 + cw * (i % cols) + cw / 2;
          var cy = y0 + ch * Math.floor(i / cols) + ch / 2;
          var cAnim = A ? ' class="svg-pop" style="animation-delay:' + (0.15 + i * 0.14).toFixed(2) + 's"' : '';
          if (it.shape === 'circle') {
            out += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) +
              '" fill="' + it.color + '" stroke="rgba(0,0,0,0.3)" stroke-width="2.5"' + cAnim + '/>';
          } else if (it.shape === 'triangle') {
            out += '<path d="M' + cx.toFixed(1) + ' ' + (cy - r).toFixed(1) +
              ' L' + (cx + r).toFixed(1) + ' ' + (cy + r * 0.85).toFixed(1) +
              ' L' + (cx - r).toFixed(1) + ' ' + (cy + r * 0.85).toFixed(1) +
              ' Z" fill="' + it.color + '" stroke="rgba(0,0,0,0.3)" stroke-width="2.5" stroke-linejoin="round"' + cAnim + '/>';
          } else if (it.shape === 'square') {
            out += '<rect x="' + (cx - r * 0.9).toFixed(1) + '" y="' + (cy - r * 0.9).toFixed(1) +
              '" width="' + (r * 1.8).toFixed(1) + '" height="' + (r * 1.8).toFixed(1) +
              '" fill="' + it.color + '" stroke="rgba(0,0,0,0.3)" stroke-width="2.5"' + cAnim + '/>';
          } else {
            var pts = [];
            for (var s = 0; s < 10; s++) {
              var ang = -Math.PI / 2 + s * Math.PI / 5;
              var rad = s % 2 === 0 ? r * 1.1 : r * 0.48;
              pts.push((cx + rad * Math.cos(ang)).toFixed(1) + ',' + (cy + rad * Math.sin(ang)).toFixed(1));
            }
            out += '<polygon points="' + pts.join(' ') + '" fill="' + it.color +
              '" stroke="rgba(0,0,0,0.3)" stroke-width="2.5" stroke-linejoin="round"' + cAnim + '/>';
          }
        });
        return out;
      }
      function hyouTableSvg(items, unit, title, hideIdx, x0, y0, w) {
        var rowH = 46, headH = 44;
        var out = '<text x="' + (x0 + w / 2) + '" y="' + (y0 + 26) +
          '" text-anchor="middle" font-size="24" font-weight="bold" fill="#333">' + escText(title) + '</text>';
        var ty = y0 + headH;
        items.forEach(function (it, i) {
          var y = ty + i * rowH;
          out += '<rect x="' + x0 + '" y="' + y + '" width="' + (w * 0.62) + '" height="' + rowH +
            '" fill="' + (i % 2 ? '#fff' : '#fff3d6') + '" stroke="#b09a5a" stroke-width="2.5"/>' +
            '<circle cx="' + (x0 + 24) + '" cy="' + (y + rowH / 2) + '" r="11" fill="' + it.color +
            '" stroke="rgba(0,0,0,0.3)" stroke-width="2"/>' +
            '<text x="' + (x0 + 46) + '" y="' + (y + rowH / 2 + 9) +
            '" font-size="25" font-weight="bold" fill="#333">' + escText(it.label) + '</text>' +
            '<rect x="' + (x0 + w * 0.62) + '" y="' + y + '" width="' + (w * 0.38) + '" height="' + rowH +
            '" fill="#fff" stroke="#b09a5a" stroke-width="2.5"/>' +
            '<text x="' + (x0 + w * 0.81) + '" y="' + (y + rowH / 2 + 10) +
            '" text-anchor="middle" font-size="28" font-weight="bold" fill="' +
            (i === hideIdx ? '#d97706' : '#1565c0') + '"' +
            (A ? ' class="svg-pop" style="animation-delay:' + (0.25 + i * 0.35).toFixed(2) + 's"' : '') + '>' +
            (i === hideIdx ? '□' : it.count) + '</text>';
        });
        out += '<text x="' + (x0 + w) + '" y="' + (ty + items.length * rowH + 24) +
          '" text-anchor="end" font-size="19" font-weight="bold" fill="#666">（' + escText(unit) + '）</text>';
        return out;
      }
      function hyouGraphSvg(items, unit, title, hideIdx, x0, y0, w) {
        var rowH = 46, labelW = 132;
        var maxC = Math.max.apply(null, items.map(function (it) { return it.count; }));
        var step = Math.min(32, (w - labelW - 16) / Math.max(maxC, 1));
        var out = '<text x="' + (x0 + w / 2) + '" y="' + (y0 + 26) +
          '" text-anchor="middle" font-size="24" font-weight="bold" fill="#333">' + escText(title) + '</text>';
        var ty = y0 + 44;
        items.forEach(function (it, i) {
          var y = ty + i * rowH + rowH / 2;
          out += '<text x="' + (x0 + labelW - 10) + '" y="' + (y + 9) +
            '" text-anchor="end" font-size="24" font-weight="bold" fill="#333">' + escText(it.label) + '</text>' +
            '<line x1="' + (x0 + labelW) + '" y1="' + (ty + i * rowH) + '" x2="' + (x0 + labelW) +
            '" y2="' + (ty + (i + 1) * rowH) + '" stroke="#b09a5a" stroke-width="2.5"/>';
          if (i === hideIdx) {
            out += '<text x="' + (x0 + labelW + 26) + '" y="' + (y + 11) +
              '" font-size="30" font-weight="bold" fill="#d97706">□</text>';
          } else {
            for (var k = 0; k < it.count; k++) {
              out += '<circle cx="' + (x0 + labelW + step / 2 + k * step).toFixed(1) +
                '" cy="' + y + '" r="' + Math.min(13, step * 0.42).toFixed(1) +
                '" fill="' + it.color + '" stroke="rgba(0,0,0,0.35)" stroke-width="2.2"' +
                (A ? ' class="svg-pop" style="animation-delay:' + (0.2 + i * 0.45 + k * 0.09).toFixed(2) + 's"' : '') + '/>';
            }
          }
        });
        out += '<text x="' + (x0 + w) + '" y="' + (ty + items.length * rowH + 24) +
          '" text-anchor="end" font-size="19" font-weight="bold" fill="#666">○ 1つが 1' + escText(unit) + '</text>';
        return out;
      }
      var hItems = v.items, hRows = hItems.length;
      var hBody = '', hW = 680, hH = 44 + hRows * 46 + 34;
      if (v.type === 'classify') {
        hW = 620; hH = 300;
        hBody = classifySvg(hItems, v.order, 10, 10, 600, 280);
      } else if (v.mode === 'table') {
        hW = 500;
        hBody = hyouTableSvg(hItems, v.unit, v.title, v.hideIdx, 10, 4, 480);
      } else if (v.mode === 'graph') {
        hW = 680;
        hBody = hyouGraphSvg(hItems, v.unit, v.title, v.hideIdx, 6, 4, 668);
      } else if (v.mode === 'both') {
        hW = 760;
        hBody = hyouTableSvg(hItems, v.unit, v.title, v.hideIdx, 6, 4, 330) +
          hyouGraphSvg(hItems, v.unit, '○グラフ', v.hideIdx, 352, 4, 402);
      } else {
        /* classify-table / classify-graph：左に分類の図、右にひょう／グラフ */
        hW = 760; hH = Math.max(44 + hRows * 46 + 34, 300);
        hBody = classifySvg(hItems, v.order, 6, 14, 372, hH - 28) +
          (v.mode === 'classify-table'
            ? hyouTableSvg(hItems, v.unit, v.title, v.hideIdx, 392, 4, 362)
            : hyouGraphSvg(hItems, v.unit, v.title, v.hideIdx, 392, 4, 362));
      }
      return '<div class="visual ' + (v.type === 'classify' ? 'classify' : 'hyou') +
        '"><svg viewBox="0 0 ' + hW + ' ' + hH + '" role="img" aria-label="' +
        (v.type === 'classify' ? '分けて数える図' : 'ひょうとグラフ') + '">' + hBody + '</svg>' +
        (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    if (v.type === 'bunsu') {
      /* 分数：等分は正確に描画する（円は中心角、長方形・テープは幅の比）。
         parts がある図は、その比のとおりに分ける（同じ大きさでない例）。 */
      var bItems = v.items;
      var bCols = bItems.length === 4 ? 2 : bItems.length;
      var bRows = Math.ceil(bItems.length / bCols);
      var bW = bItems.length === 1 ? 560 : 720;
      var bH = bRows > 1 ? 372 : 252;
      var bCellW = bW / bCols, bCellH = bH / bRows;
      function bunsuOne(it, ox, oy, cw, ch, ix) {
        var parts = it.parts || Array.from({ length: it.denom }, function () { return 1 / it.denom; });
        var labelH = it.label ? 36 : 8;
        var out = '';
        var color = '#f28ba8', plain = '#fff8ec';
        if (it.shape === 'circle') {
          var cx = ox + cw / 2, cy = oy + (ch - labelH) / 2;
          var R = Math.min(cw, ch - labelH) / 2 - 12;
          var start = -Math.PI / 2;
          parts.forEach(function (p, i) {
            var end = start + p * Math.PI * 2;
            var x1 = cx + R * Math.cos(start), y1 = cy + R * Math.sin(start);
            var x2 = cx + R * Math.cos(end), y2 = cy + R * Math.sin(end);
            var large = p > 0.5 ? 1 : 0;
            var bAnim = A ? ' class="svg-fade" style="animation-delay:' +
              (0.2 + (ix || 0) * 0.4 + i * 0.35).toFixed(2) + 's"' : '';
            out += parts.length === 1
              ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="' +
                (i < it.numer ? color : plain) + '" stroke="#333" stroke-width="3.5"' + bAnim + '/>'
              : '<path d="M' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' L' + x1.toFixed(1) + ' ' +
                y1.toFixed(1) + ' A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + x2.toFixed(1) + ' ' +
                y2.toFixed(1) + ' Z" fill="' + (i < it.numer ? color : plain) +
                '" stroke="#333" stroke-width="3.5" stroke-linejoin="round"' + bAnim + '/>';
            start = end;
          });
        } else {
          var isTape = it.shape === 'tape';
          var isSquare = it.shape === 'square';
          var rw = isSquare ? Math.min(cw - 40, ch - labelH - 24) : cw - 44;
          var rh = isTape ? 74 : isSquare ? rw : Math.min(ch - labelH - 30, 168);
          var rx = ox + (cw - rw) / 2, ry = oy + (ch - labelH - rh) / 2;
          if (isSquare && it.denom === 4 && !it.parts) {
            /* 正方形の1/4は4つの正方形に分ける */
            for (var qi = 0; qi < 4; qi++) {
              out += '<rect x="' + (rx + (qi % 2) * rw / 2).toFixed(1) + '" y="' +
                (ry + Math.floor(qi / 2) * rh / 2).toFixed(1) + '" width="' + (rw / 2).toFixed(1) +
                '" height="' + (rh / 2).toFixed(1) + '" fill="' + (qi < it.numer ? color : plain) +
                '" stroke="#333" stroke-width="3.5"' +
                (A ? ' class="svg-fade" style="animation-delay:' +
                  (0.2 + (ix || 0) * 0.4 + qi * 0.35).toFixed(2) + 's"' : '') + '/>';
            }
          } else {
            var px = rx;
            parts.forEach(function (p, i) {
              var pw = rw * p;
              out += '<rect x="' + px.toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + pw.toFixed(1) +
                '" height="' + rh.toFixed(1) + '" fill="' + (i < it.numer ? color : plain) +
                '" stroke="#333" stroke-width="3.5"' +
                (A ? ' class="svg-fade" style="animation-delay:' +
                  (0.2 + (ix || 0) * 0.4 + i * 0.35).toFixed(2) + 's"' : '') + '/>';
              if (i === 0 && it.partLabel) {
                out += '<text x="' + (px + pw / 2).toFixed(1) + '" y="' + (ry + rh / 2 + 9).toFixed(1) +
                  '" text-anchor="middle" font-size="24" font-weight="bold" fill="#6a1030">' +
                  escText(it.partLabel) + '</text>';
              }
              px += pw;
            });
          }
        }
        if (it.label) {
          out += '<text x="' + (ox + cw / 2) + '" y="' + (oy + ch - 8) +
            '" text-anchor="middle" font-size="27" font-weight="bold" fill="#333"' +
            (A ? ' class="svg-pop" style="animation-delay:' +
              (0.35 + (ix || 0) * 0.4 + parts.length * 0.35).toFixed(2) + 's"' : '') + '>' +
            escText(it.label) + '</text>';
        }
        return out;
      }
      var bParts = bItems.map(function (it, ix) {
        return bunsuOne(it, bCellW * (ix % bCols), bCellH * Math.floor(ix / bCols), bCellW, bCellH, ix);
      }).join('');
      return '<div class="visual bunsu"><svg viewBox="0 0 ' + bW + ' ' + bH +
        '" role="img" aria-label="分けた図">' + bParts + '</svg>' +
        (v.caption ? '<div class="visual-caption">' + esc(v.caption) + '</div>' : '') + '</div>';
    }
    return '';
  }

  /* ---- かん字のまとまり選択（国10だけ。単元の地図は変えない） ---- */
  function kanjiGroupBar(u) {
    if (u.id !== 'kokugo-10' || !g.MarugotoKanji) return '';
    var cur = store.kanjiGroup || 0;
    var label = cur === 0 ? '160字 ぜんぶ' :
      cur + '：<span class="kj-group-chars">' + esc(g.MarugotoKanji.groups[cur - 1].chars) + '</span>';
    /* 17この 小さな ボタンを ならべず、1つの ボタンから えらぶ（ゆびで おしやすく） */
    return '<div class="kj-groupbar"><button class="sub-btn kj-pick" id="btn-kgroup">' +
      'かん字の まとまり　' + label + '　▼</button></div>';
  }
  function bindKanjiGroupBar(u, redraw) {
    var btn = document.getElementById('btn-kgroup');
    if (!btn) return;
    btn.onclick = function () {
      var cur = store.kanjiGroup || 0;
      var items = [{ id: 0, chars: '160字 ぜんぶ' }].concat(g.MarugotoKanji.groups);
      var wrap = modal('<h2 class="modal-title">かん字の まとまりを えらぶ</h2>' +
        '<div class="kj-pick-grid">' + items.map(function (gr) {
          return '<button class="kj-pick-item' + (gr.id === cur ? ' on' : '') + '" data-kgroup="' + gr.id + '">' +
            (gr.id === 0 ? 'ぜんぶ' : 'まとまり ' + gr.id) + '<small>' + esc(gr.chars) + '</small></button>';
        }).join('') + '</div>');
      wrap.querySelectorAll('[data-kgroup]').forEach(function (el) {
        el.onclick = function () {
          store.kanjiGroup = parseInt(el.getAttribute('data-kgroup'), 10);
          saveStore();
          wrap.remove();
          redraw();
        };
      });
    };
  }

  /* ---- わかる ---- */
  var wakaruStep = 0;
  function viewWakaru(u) {
    var steps = u.wakaru || [];
    if (wakaruStep >= steps.length) wakaruStep = 0;
    var step = steps[wakaruStep];
    app.innerHTML = unitShell(u, 'wakaru',
      kanjiGroupBar(u) +
      '<div class="wakaru">' +
      '<div class="wakaru-guide">' + img('owl', 'guide-img small') +
      '<div class="bubble"><strong>' + esc(step.title) + '</strong><br>' + esc(step.body) + '</div></div>' +
      '<div class="wakaru-visuals">' + (step.scene ? '<img class="scene-img" src="assets/img/' + step.scene + '.svg" alt="">' : '') + visualHtml(step.visual, true) + '</div>' +
      '<div class="wakaru-nav">' +
      '<div class="dots">' + steps.map(function (_, i) {
        return '<span class="dot' + (i === wakaruStep ? ' on' : '') + '"></span>';
      }).join('') + '</div>' +
      (wakaruStep < steps.length - 1
        ? '<button class="main-btn" id="btn-next-step">つぎへ</button>'
        : '<button class="main-btn" id="btn-to-yatte">やってみる へ</button>') +
      '</div></div>');
    bindUnitShell(u);
    bindKanjiGroupBar(u, function () { viewWakaru(u); });
    var bn = document.getElementById('btn-next-step');
    if (bn) bn.onclick = function () { wakaruStep++; viewWakaru(u); };
    var by = document.getElementById('btn-to-yatte');
    if (by) by.onclick = function () { wakaruStep = 0; location.hash = '#/unit/' + u.id + '/yatte'; };
  }

  /* ---- 問題ランナー（やってみる／れんしゅう／たしかめ共通） ---- */
  var session = null;
  function viewBossIntro(u) {
    var rp = rpgOf(u.id), count = sessionCount('tashikame', teacher, u);
    var cleared = store.state.units[u.id].cleared;
    app.innerHTML = unitShell(u, 'tashikame',
      '<div class="boss-intro">' +
      '<div class="boss-intro-art">' + sprite('islands', rp.index, 'boss-intro-island') +
      sprite('bosses', rp.index, 'boss-intro-boss') + '</div>' +
      '<div class="boss-intro-text">' +
      '<div class="boss-name">しまの まもり手：' + esc(rp.boss) + '</div>' +
      (u.id === 'kokugo-10' ? '<p class="boss-kanji-note">さいごの チャレンジは 160字 ぜんぶの 中から 出るよ。</p>' : '') +
      '<p>' + count + 'もん ぜんぶ せいかいしたら クリア！<br>' +
      '1もんでも まちがえたら、もう いちど ちょうせんしてね。</p>' +
      '<p class="boss-reward">' + sprite('rewards', rp.index, 'boss-reward-img') +
      '<span>クリアしたら「' + esc(rp.medal) + '」と「' + esc(rp.reward) + '」が もらえるよ。' +
      (cleared ? '<br>この しまは クリアずみ（メダルあり）。' : '') + '</span></p>' +
      '<button class="main-btn" id="btn-boss-start">さいごの チャレンジを はじめる</button>' +
      '</div></div>');
    bindUnitShell(u);
    document.getElementById('btn-boss-start').onclick = function () { startSession(u, 'tashikame'); };
  }
  function startSession(u, mode) {
    var count = sessionCount(mode, teacher, u);
    var rng = makeRng((Date.now() % 100000) + u.order * 7919);
    var level = mode === 'tashikame' ? bossLevel(store.state.units[u.id].level)
      : store.state.units[u.id].level;
    var queue = [];
    /* かん字のさいごの チャレンジは、えらんだ まとまりに かかわらず160字ぜんぶから
       出す（10字だけで「160字」のとくべつメダルが取れないように）。 */
    var group = mode === 'tashikame' ? 0 : (store.kanjiGroup || 0);
    for (var i = 0; i < count; i++) queue.push(u.mondai.make(rng, level, mode, group));
    session = {
      unit: u, mode: mode, queue: queue, index: 0, total: count,
      correct: 0, wrongOnce: {}, retryLater: [], answered: 0, timer: null,
      wasCleared: store.state.units[u.id].cleared, stageBefore: heroStage(store.state)
    };
    viewQuestion();
  }
  /* ---- 考える どうぐ（うごかせる 時計 など） ----
     問題の tool: { type, ... } を 見て、問題の 右に 出す。答えは 出さず、
     子どもが 自分で うごかして 数える ための もの。 */
  function clockFaceSvg() {
    /* 時計の 目もりと 数字（visualHtml の 時計と 同じ 形） */
    var cx = 110, cy = 110, R = 100, out = '';
    for (var i = 0; i < 60; i++) {
      var a = i * 6 * Math.PI / 180, big = i % 5 === 0;
      out += '<line x1="' + (cx + (R - (big ? 14 : 8)) * Math.sin(a)).toFixed(1) +
        '" y1="' + (cy - (R - (big ? 14 : 8)) * Math.cos(a)).toFixed(1) +
        '" x2="' + (cx + (R - 3) * Math.sin(a)).toFixed(1) +
        '" y2="' + (cy - (R - 3) * Math.cos(a)).toFixed(1) +
        '" stroke="#555" stroke-width="' + (big ? 3.5 : 1.6) + '"/>';
    }
    for (var n = 1; n <= 12; n++) {
      var na = n * 30 * Math.PI / 180;
      out += '<text x="' + (cx + (R - 30) * Math.sin(na)).toFixed(1) +
        '" y="' + (cy - (R - 30) * Math.cos(na) + 9).toFixed(1) +
        '" text-anchor="middle" font-size="25" font-weight="bold" fill="#333">' + n + '</text>';
    }
    return out;
  }
  /* うごかした 分の おうぎ形（60分より 多い ときは 1まわり ぶん） */
  function clockSweepPath(startMin, moved) {
    var cx = 110, cy = 110, r = 92;
    if (!moved) return '';
    if (Math.abs(moved) >= 60) {
      return 'M' + cx + ',' + (cy - r) + ' A' + r + ',' + r + ' 0 1,1 ' + (cx - 0.01) + ',' + (cy - r) + ' Z';
    }
    var a0 = startMin * 6 * Math.PI / 180, a1 = (startMin + moved) * 6 * Math.PI / 180;
    var x0 = cx + r * Math.sin(a0), y0 = cy - r * Math.cos(a0);
    var x1 = cx + r * Math.sin(a1), y1 = cy - r * Math.cos(a1);
    var large = Math.abs(moved) > 30 ? 1 : 0, sweep = moved > 0 ? 1 : 0;
    return 'M' + cx + ',' + cy + ' L' + x0.toFixed(1) + ',' + y0.toFixed(1) +
      ' A' + r + ',' + r + ' 0 ' + large + ',' + sweep + ' ' + x1.toFixed(1) + ',' + y1.toFixed(1) + ' Z';
  }
  var TOOLS = {
    clock: {
      html: function () {
        return '<div class="tool-panel clock-tool">' +
          '<div class="tool-title">うごかせる とけい</div>' +
          '<svg class="ct-svg" viewBox="0 0 220 220" role="img" aria-label="うごかせる 時計">' +
          '<circle cx="110" cy="110" r="104" fill="#fff" stroke="#d97706" stroke-width="7"/>' +
          '<path class="ct-sweep" d="" fill="#9fd3ff" fill-opacity="0.55"/>' +
          clockFaceSvg() +
          '<line class="ct-hour" x1="110" y1="110" x2="110" y2="58" stroke="#333" stroke-width="10" stroke-linecap="round"/>' +
          '<line class="ct-min" x1="110" y1="110" x2="110" y2="30" stroke="#1565c0" stroke-width="6" stroke-linecap="round"/>' +
          '<circle class="ct-knob" cx="110" cy="30" r="11" fill="#1565c0" fill-opacity="0.25" stroke="#1565c0" stroke-width="2"/>' +
          '<circle cx="110" cy="110" r="8" fill="#d97706"/></svg>' +
          '<div class="ct-moved" aria-live="polite"></div>' +
          '<div class="ct-btns">' +
          '<button type="button" class="ct-btn" data-d="-5">' + rubyHtml('5分') + '<br>もどす</button>' +
          '<button type="button" class="ct-btn" data-d="-1">' + rubyHtml('1分') + '<br>もどす</button>' +
          '<button type="button" class="ct-btn" data-d="1">' + rubyHtml('1分') + '<br>すすめる</button>' +
          '<button type="button" class="ct-btn" data-d="5">' + rubyHtml('5分') + '<br>すすめる</button>' +
          '</div>' +
          '<button type="button" class="ct-reset">はじめに もどす</button>' +
          '</div>';
      },
      bind: function (el, tool) {
        var start = (tool.h % 12) * 60 + tool.m, moved = 0;
        var svg = el.querySelector('.ct-svg');
        function draw() {
          var t = start + moved, mm = ((t % 60) + 60) % 60;
          var hourDeg = (((t / 60) % 12) + 12) % 12 * 30, minDeg = mm * 6;
          el.querySelector('.ct-hour').setAttribute('transform', 'rotate(' + hourDeg.toFixed(2) + ' 110 110)');
          el.querySelector('.ct-min').setAttribute('transform', 'rotate(' + minDeg + ' 110 110)');
          el.querySelector('.ct-knob').setAttribute('transform', 'rotate(' + minDeg + ' 110 110)');
          el.querySelector('.ct-sweep').setAttribute('d', clockSweepPath(start % 60, moved));
          var abs = Math.abs(moved);
          var amount = abs >= 60 ? Math.floor(abs / 60) + '時間' + (abs % 60 ? abs % 60 + '分' : '') : abs + '分';
          el.querySelector('.ct-moved').innerHTML = moved === 0 ? 'ながい はりを うごかして みよう' :
            rubyHtml(amount + (moved > 0 ? ' すすめた' : ' もどした'));
        }
        el.querySelectorAll('.ct-btn').forEach(function (b) {
          b.onclick = function () { moved += parseInt(b.getAttribute('data-d'), 10); draw(); };
        });
        el.querySelector('.ct-reset').onclick = function () { moved = 0; draw(); };
        /* ながい はりを ゆびで まわす（1分ずつ。12を こえると 時も すすむ） */
        var dragging = false, lastMin = 0;
        function minAt(ev) {
          var r = svg.getBoundingClientRect();
          var x = (ev.clientX - r.left) / r.width * 220 - 110, y = (ev.clientY - r.top) / r.height * 220 - 110;
          var ang = Math.atan2(x, -y) * 180 / Math.PI;
          return Math.round(((ang + 360) % 360) / 6) % 60;
        }
        svg.addEventListener('pointerdown', function (ev) {
          /* さわった ところへ ながい はりを もって くる（近い ほうへ まわす） */
          dragging = true; lastMin = minAt(ev);
          var handMin = (((start + moved) % 60) + 60) % 60, jump = lastMin - handMin;
          if (jump > 30) jump -= 60;
          if (jump < -30) jump += 60;
          if (jump) { moved += jump; draw(); }
          try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* なくても よい */ }
          ev.preventDefault();
        });
        svg.addEventListener('pointermove', function (ev) {
          if (!dragging) return;
          var cur = minAt(ev), diff = cur - lastMin;
          if (diff > 30) diff -= 60;
          if (diff < -30) diff += 60;
          if (diff) { moved += diff; lastMin = cur; draw(); }
        });
        ['pointerup', 'pointercancel'].forEach(function (k) {
          svg.addEventListener(k, function () { dragging = false; });
        });
        draw();
      }
    },
    /* かけ算：「1つ分の 数」×「いくつ分」の ●を ならべる。1れつ ふえる ごとの 数も 見える */
    array: {
      html: function () {
        function ctl(k, label) {
          return '<div class="at-ctl"><div class="at-lab">' + rubyHtml(label) + '</div><div class="at-row">' +
            '<button type="button" class="ct-btn at-b" data-k="' + k + '" data-d="-1" aria-label="へらす">－</button>' +
            '<span class="at-val" data-v="' + k + '"></span>' +
            '<button type="button" class="ct-btn at-b" data-k="' + k + '" data-d="1" aria-label="ふやす">＋</button></div></div>';
        }
        return '<div class="tool-panel array-tool">' +
          '<div class="tool-title">●を ならべて みよう</div>' +
          '<div class="ct-moved at-expr" aria-live="polite"></div>' +
          '<svg class="at-svg" viewBox="0 0 330 210" role="img" aria-label="●の ならび"></svg>' +
          '<div class="at-ctls">' + ctl('a', '1つ{分|ぶん}の 数') + ctl('b', 'いくつ{分|ぶん}') + '</div>' +
          '<div class="tl-foot"><button type="button" class="ct-reset at-swap">' + rubyHtml('入れかえる') + '</button>' +
          '<button type="button" class="ct-reset tl-reset">はじめに もどす</button></div>' +
          '</div>';
      },
      bind: function (el, tool) {
        var MAX = 10, a = tool.a, b = tool.b;
        function draw() {
          var cell = 20, out = '';
          for (var r = 0; r < b; r++) {
            var y = 11 + r * cell + (r >= 5 ? 6 : 0);
            for (var c = 0; c < a; c++) {
              var x = 11 + c * cell + (c >= 5 ? 6 : 0);
              out += '<circle cx="' + x + '" cy="' + y + '" r="8" fill="' + (r === b - 1 && b > 1 ? '#f08c00' : '#3b82f6') + '"/>';
            }
            out += '<text x="' + (11 + a * cell + (a > 5 ? 6 : 0) + 4) + '" y="' + (y + 6) +
              '" font-size="17" font-weight="bold" fill="' + (r === b - 1 ? '#b45309' : '#64748b') + '">' + (a * (r + 1)) + '</text>';
          }
          el.querySelector('.at-svg').innerHTML = out;
          el.querySelector('.at-expr').innerHTML = rubyHtml(a + 'こずつ ' + b + (b === 10 ? 'こ' : 'つ') + '{分|ぶん}（' + a + ' × ' + b + '）');
          el.querySelector('[data-v="a"]').textContent = a;
          el.querySelector('[data-v="b"]').textContent = b;
        }
        el.querySelectorAll('.at-b').forEach(function (btn) {
          btn.onclick = function () {
            var d = parseInt(btn.getAttribute('data-d'), 10);
            if (btn.getAttribute('data-k') === 'a') a = Math.max(1, Math.min(MAX, a + d));
            else b = Math.max(1, Math.min(MAX, b + d));
            draw();
          };
        });
        el.querySelector('.at-swap').onclick = function () { var t = a; a = b; b = t; draw(); };
        el.querySelector('.tl-reset').onclick = function () { a = tool.a; b = tool.b; draw(); };
        draw();
      }
    },
    /* 大きい 数：1000・100・10・1 の ブロックを ふやしたり へらしたり する。10こ あつまると くり上がる */
    placeblocks: {
      places: function (tool) { return tool.big ? [1000, 100, 10, 1] : [100, 10, 1]; },
      html: function (tool) {
        var ps = TOOLS.placeblocks.places(tool), cols = '';
        ps.forEach(function (p, i) {
          cols += '<div class="pb-col pb-c' + p + '">' +
            '<div class="pb-head">' + p + '</div>' +
            '<svg class="pb-svg" viewBox="0 0 76 122" role="img" aria-label="' + p + 'の ブロック"></svg>' +
            '<div class="pb-cnt" data-i="' + i + '"></div>' +
            '<button type="button" class="ct-btn pb-b" data-i="' + i + '" data-d="1" aria-label="' + p + 'を ふやす">＋</button>' +
            '<button type="button" class="ct-btn pb-b" data-i="' + i + '" data-d="-1" aria-label="' + p + 'を へらす">－</button>' +
            '</div>';
        });
        return '<div class="tool-panel placeblocks-tool">' +
          '<div class="pb-top"><div class="tool-title">' + rubyHtml('数の ブロック') + '</div>' +
          '<div class="pb-num" aria-live="polite"></div></div>' +
          '<div class="pb-cols n' + ps.length + '">' + cols + '</div>' +
          '<div class="pb-foot"><div class="pb-msg" aria-live="polite"></div>' +
          '<button type="button" class="ct-reset tl-reset">はじめに もどす</button></div>' +
          '</div>';
      },
      bind: function (el, tool) {
        var ps = TOOLS.placeblocks.places(tool), top = ps[0];
        var MAXV = top * 10 + top - 1, v = Math.max(0, Math.min(MAXV, tool.n || 0));
        function counts(val) {
          return ps.map(function (p, i) { return i === 0 ? Math.floor(val / p) : Math.floor(val / p) % 10; });
        }
        function blockSvg(p, n) {
          var out = '', k, x, y;
          if (p === 1) {
            for (k = 0; k < n; k++) {
              x = 14 + (k % 2) * 26; y = 120 - Math.floor(k / 2) * 24;
              out += '<rect x="' + x + '" y="' + (y - 20) + '" width="20" height="20" rx="3" fill="#fbbf24" stroke="#92400e" stroke-width="2"/>';
            }
          } else if (p === 10) {
            for (k = 0; k < n; k++) {
              x = 4 + (k % 5) * 14.5; y = k < 5 ? 120 : 59;
              out += '<rect x="' + x + '" y="' + (y - 57) + '" width="11" height="56" rx="2" fill="#34d399" stroke="#065f46" stroke-width="1.6"/>';
              for (var s = 1; s < 10; s++) {
                out += '<line x1="' + x + '" x2="' + (x + 11) + '" y1="' + (y - 57 + s * 5.6).toFixed(1) + '" y2="' + (y - 57 + s * 5.6).toFixed(1) + '" stroke="#065f46" stroke-width="0.7"/>';
              }
            }
          } else {
            var big = p === 1000, size = 50, step = n > 1 ? Math.min(12, (122 - size - 10) / (n - 1)) : 0;
            for (k = 0; k < n; k++) {
              x = 6; y = 122 - size - k * step - 2;
              if (big) {
                out += '<polygon points="' + x + ',' + y + ' ' + (x + 10) + ',' + (y - 8) + ' ' + (x + size + 10) + ',' + (y - 8) + ' ' + (x + size) + ',' + y + '" fill="#c4b5fd" stroke="#4c1d95" stroke-width="1.6"/>';
                out += '<polygon points="' + (x + size) + ',' + y + ' ' + (x + size + 10) + ',' + (y - 8) + ' ' + (x + size + 10) + ',' + (y + size - 8) + ' ' + (x + size) + ',' + (y + size) + '" fill="#a78bfa" stroke="#4c1d95" stroke-width="1.6"/>';
              }
              out += '<rect x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" fill="' + (big ? '#8b5cf6' : '#60a5fa') + '" stroke="' + (big ? '#4c1d95' : '#1e3a8a') + '" stroke-width="2"/>';
              if (k === n - 1) {
                for (var g = 1; g < 10; g++) {
                  var gg = (x + g * size / 10).toFixed(1), hh = (y + g * size / 10).toFixed(1);
                  out += '<line x1="' + gg + '" x2="' + gg + '" y1="' + y + '" y2="' + (y + size) + '" stroke="' + (big ? '#ddd6fe' : '#dbeafe') + '" stroke-width="0.8"/>' +
                    '<line y1="' + hh + '" y2="' + hh + '" x1="' + x + '" x2="' + (x + size) + '" stroke="' + (big ? '#ddd6fe' : '#dbeafe') + '" stroke-width="0.8"/>';
                }
              }
            }
          }
          return out;
        }
        function draw(msg) {
          var cs = counts(v), digits = '';
          String(v).split('').forEach(function (d, i, arr) {
            var place = Math.pow(10, arr.length - 1 - i), idx = ps.indexOf(place);
            if (idx < 0) idx = 0;
            digits += '<span class="pb-d pb-c' + ps[idx] + '">' + d + '</span>';
          });
          el.querySelector('.pb-num').innerHTML = digits;
          el.querySelectorAll('.pb-col').forEach(function (col, i) {
            col.querySelector('.pb-svg').innerHTML = blockSvg(ps[i], cs[i]);
            col.querySelector('.pb-cnt').textContent = cs[i] + 'こ';
          });
          el.querySelector('.pb-msg').innerHTML = msg ? rubyHtml(msg) : '';
        }
        el.querySelectorAll('.pb-b').forEach(function (btn) {
          btn.onclick = function () {
            var i = parseInt(btn.getAttribute('data-i'), 10), d = parseInt(btn.getAttribute('data-d'), 10);
            var p = ps[i], nv = v + d * p, before = counts(v), msg = '';
            if (nv < 0 || nv > MAXV) { draw(d > 0 ? 'これ いじょうは ふやせないよ' : 'これ いじょうは へらせないよ'); return; }
            v = nv;
            if (d > 0 && i > 0 && before[i] === 9) msg = p + 'が 10こ あつまって、' + (p * 10) + 'が 1こ に なったよ';
            if (d < 0 && i > 0 && before[i] === 0) msg = (p * 10) + 'を 1こ くずして、' + p + 'が 10こ に したよ';
            draw(msg);
          };
        });
        el.querySelector('.tl-reset').onclick = function () { v = Math.max(0, Math.min(MAXV, tool.n || 0)); draw(); };
        draw();
      }
    },
    /* 長さ：ものさし（cm・mm）や まきじゃく（m・cm）の 上で テープを のばしたり ちぢめたり する */
    nagasa: {
      steps: function (tool) {
        return tool.unit === 'cm'
          ? [[-100, '1m'], [-10, '10cm'], [-1, '1cm'], [1, '1cm'], [10, '10cm'], [100, '1m']]
          : [[-10, '1cm'], [-1, '1mm'], [1, '1mm'], [10, '1cm']];
      },
      fmt: function (unit, v) {
        if (unit === 'cm') {
          if (v < 100) return v + 'cm';
          return Math.floor(v / 100) + 'm' + (v % 100 ? v % 100 + 'cm' : '') + '（' + v + 'cm）';
        }
        if (v < 10) return v + 'mm';
        return Math.floor(v / 10) + 'cm' + (v % 10 ? v % 10 + 'mm' : '') + '（' + v + 'mm）';
      },
      html: function (tool) {
        var btns = '';
        TOOLS.nagasa.steps(tool).forEach(function (st) {
          btns += '<button type="button" class="ct-btn ng-b" data-d="' + st[0] + '">' + st[1] + '<br>' +
            (st[0] < 0 ? 'ちぢめる' : 'のばす') + '</button>';
        });
        return '<div class="tool-panel nagasa-tool">' +
          '<div class="tool-title">' + (tool.unit === 'cm' ? 'のばせる まきじゃく' : 'のばせる テープと ものさし') + '</div>' +
          '<div class="ct-moved ng-len" aria-live="polite"></div>' +
          '<div class="ng-sub"></div>' +
          '<svg class="ng-svg" viewBox="0 0 340 120" role="img" aria-label="' + (tool.unit === 'cm' ? 'まきじゃく' : 'ものさし') + '"></svg>' +
          '<div class="ct-btns ng-btns n' + TOOLS.nagasa.steps(tool).length + '">' + btns + '</div>' +
          '<button type="button" class="ct-reset tl-reset">はじめに もどす</button>' +
          '</div>';
      },
      bind: function (el, tool) {
        var unit = tool.unit === 'cm' ? 'cm' : 'mm';
        var W = 100, MAX = unit === 'cm' ? 1000 : 500, X0 = 22, PX = 296 / W;
        var v = Math.max(0, Math.min(MAX, tool.start || 0)), lo = 0;
        var svg = el.querySelector('.ng-svg');
        function fit() {
          if (v < lo + 8 || v > lo + W - 8) lo = Math.max(0, Math.min(MAX - W, Math.round((v - W / 2) / 10) * 10));
        }
        function xOf(u) { return X0 + (u - lo) * PX; }
        function draw() {
          var out = '<rect x="4" y="52" width="332" height="60" rx="6" fill="' + (unit === 'cm' ? '#fde68a' : '#fef3c7') + '" stroke="#b45309" stroke-width="2"/>';
          for (var u = lo; u <= lo + W; u++) {
            var big = u % 10 === 0, mid = u % 5 === 0, x = xOf(u).toFixed(1);
            out += '<line x1="' + x + '" x2="' + x + '" y1="52" y2="' + (52 + (big ? 26 : mid ? 17 : 10)) + '" stroke="#57301a" stroke-width="' + (big ? 2 : 1) + '"/>';
            if (big) {
              var lab = unit === 'cm' ? (u % 100 === 0 ? (u / 100) + 'm' : String(u % 100)) : String(u / 10);
              var strong = unit === 'mm' || u % 100 === 0;
              out += '<text x="' + x + '" y="' + (unit === 'cm' && u % 100 === 0 ? 104 : 100) + '" text-anchor="middle" font-size="' + (strong ? 17 : 13) +
                '" font-weight="' + (strong ? 'bold' : 'normal') + '" fill="' + (unit === 'cm' && u % 100 === 0 ? '#b91c1c' : '#57301a') + '">' + lab + '</text>';
            }
          }
          var x1 = Math.max(xOf(0), 0), x2 = xOf(v);
          if (v > lo) {
            out += '<rect x="' + x1.toFixed(1) + '" y="18" width="' + Math.max(0, x2 - x1).toFixed(1) + '" height="26" fill="#f472b6" stroke="#9d174d" stroke-width="2"/>';
          }
          out += '<line x1="' + x2.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y1="10" y2="58" stroke="#9d174d" stroke-width="3"/>' +
            '<circle cx="' + x2.toFixed(1) + '" cy="10" r="8" fill="#9d174d"/>';
          if (lo > 0) out += '<text x="6" y="36" font-size="16" fill="#9d174d">…</text>';
          svg.innerHTML = out;
          el.querySelector('.ng-len').innerHTML = rubyHtml(TOOLS.nagasa.fmt(unit, v));
          var d = v - (tool.start || 0), sub = '';
          if (tool.start && d) sub = 'はじめより ' + TOOLS.nagasa.fmt(unit, Math.abs(d)).replace(/（.*）/, '') + (d > 0 ? ' ながい' : ' みじかい');
          el.querySelector('.ng-sub').innerHTML = sub ? rubyHtml(sub) : '&nbsp;';
        }
        el.querySelectorAll('.ng-b').forEach(function (btn) {
          btn.onclick = function () {
            v = Math.max(0, Math.min(MAX, v + parseInt(btn.getAttribute('data-d'), 10)));
            fit(); draw();
          };
        });
        el.querySelector('.tl-reset').onclick = function () { v = Math.max(0, Math.min(MAX, tool.start || 0)); lo = 0; fit(); draw(); };
        /* ものさしの 上を さわって、テープの はしを うごかす（その あいだ ものさしは うごかない） */
        var dragging = false;
        function setAt(ev) {
          var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 340;
          v = Math.max(0, Math.min(MAX, Math.round(lo + (x - X0) / PX)));
          v = Math.max(lo, Math.min(lo + W, v));
          draw();
        }
        svg.addEventListener('pointerdown', function (ev) {
          dragging = true; setAt(ev);
          try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* なくても よい */ }
          ev.preventDefault();
        });
        svg.addEventListener('pointermove', function (ev) { if (dragging) setAt(ev); });
        ['pointerup', 'pointercancel'].forEach(function (k) {
          svg.addEventListener(k, function () { if (dragging) { dragging = false; fit(); draw(); } });
        });
        fit(); draw();
      }
    },
    /* たし算・ひき算：数直線の 上を 1や 10ずつ ジャンプする */
    numjump: {
      html: function () {
        return '<div class="tool-panel numjump-tool">' +
          '<div class="tool-title">' + rubyHtml('数直線で ジャンプ') + '</div>' +
          '<div class="ct-moved nj-now" aria-live="polite"></div>' +
          '<div class="nj-sub"></div>' +
          '<svg class="nj-svg" viewBox="0 0 340 136" role="img" aria-label="数直線"></svg>' +
          '<div class="nj-trail"></div>' +
          '<div class="ct-btns">' +
          '<button type="button" class="ct-btn nj-b" data-d="-10">10<br>もどる</button>' +
          '<button type="button" class="ct-btn nj-b" data-d="-1">1<br>もどる</button>' +
          '<button type="button" class="ct-btn nj-b" data-d="1">1<br>すすむ</button>' +
          '<button type="button" class="ct-btn nj-b" data-d="10">10<br>すすむ</button>' +
          '</div>' +
          '<button type="button" class="ct-reset tl-reset">はじめに もどす</button>' +
          '</div>';
      },
      bind: function (el, tool) {
        var W = 20, X0 = 20, PX = 300 / W, MAX = 999;
        var start = Math.max(0, Math.min(MAX, tool.start || 0)), path = [start], lo = 0;
        function cur() { return path[path.length - 1]; }
        function fit() {
          var p = cur();
          if (p < lo + 2 || p > lo + W - 2) lo = Math.max(0, Math.round((p - W / 2) / 5) * 5);
        }
        function xOf(n) { return X0 + (n - lo) * PX; }
        function draw() {
          var out = '<defs><clipPath id="nj-clip"><rect x="0" y="0" width="340" height="136"/></clipPath></defs>' +
            '<line x1="6" x2="334" y1="96" y2="96" stroke="#334155" stroke-width="3"/>';
          for (var n = lo; n <= lo + W; n++) {
            var x = xOf(n).toFixed(1), big = n % 10 === 0, mid = n % 5 === 0;
            out += '<line x1="' + x + '" x2="' + x + '" y1="' + (96 - (big ? 12 : mid ? 9 : 6)) + '" y2="' + (96 + (big ? 12 : mid ? 9 : 6)) + '" stroke="#334155" stroke-width="' + (big ? 2.5 : 1.4) + '"/>';
            if (mid) out += '<text x="' + x + '" y="128" text-anchor="middle" font-size="' + (big ? 18 : 15) + '" font-weight="' + (big ? 'bold' : 'normal') + '" fill="#1e293b">' + n + '</text>';
          }
          out += '<g clip-path="url(#nj-clip)">';
          var from = Math.max(1, path.length - 40);
          for (var i = from; i < path.length; i++) {
            var a = xOf(path[i - 1]), b = xOf(path[i]), d = Math.abs(path[i] - path[i - 1]);
            var h = d >= 10 ? 62 : 26, mx = (a + b) / 2, fwd = path[i] > path[i - 1];
            out += '<path d="M' + a.toFixed(1) + ',92 Q' + mx.toFixed(1) + ',' + (92 - h) + ' ' + b.toFixed(1) + ',92" fill="none" stroke="' + (fwd ? '#2563eb' : '#dc2626') + '" stroke-width="2.5"/>';
            if (d >= 10) out += '<text x="' + mx.toFixed(1) + '" y="' + (92 - h / 2 - 8) + '" text-anchor="middle" font-size="15" font-weight="bold" fill="' + (fwd ? '#2563eb' : '#dc2626') + '">' + (fwd ? '＋' : '－') + d + '</text>';
          }
          out += '<circle cx="' + xOf(start).toFixed(1) + '" cy="96" r="7" fill="#16a34a"/>' +
            '<circle cx="' + xOf(cur()).toFixed(1) + '" cy="96" r="9" fill="#f59e0b" stroke="#92400e" stroke-width="2"/></g>';
          el.querySelector('.nj-svg').innerHTML = out;
          var moved = cur() - start;
          el.querySelector('.nj-now').innerHTML = 'いま ' + cur();
          el.querySelector('.nj-sub').innerHTML = moved === 0 ? 'ボタンで ジャンプして みよう' :
            start + 'から ' + Math.abs(moved) + (moved > 0 ? ' すすんだ' : ' もどった');
          var shown = path.slice(-7).join(' → ');
          el.querySelector('.nj-trail').textContent = path.length < 2 ? '' : (path.length > 7 ? '… → ' : '') + shown;
        }
        el.querySelectorAll('.nj-b').forEach(function (btn) {
          btn.onclick = function () {
            var nv = cur() + parseInt(btn.getAttribute('data-d'), 10);
            if (nv < 0 || nv > MAX) return;
            path.push(nv); fit(); draw();
          };
        });
        el.querySelector('.tl-reset').onclick = function () { path = [start]; lo = 0; fit(); draw(); };
        fit(); draw();
      }
    }
  };
  function toolHtml(tool) { return TOOLS[tool.type] ? TOOLS[tool.type].html(tool) : ''; }
  function viewQuestion() {
    var s = session, u = s.unit;
    var q = s.queue[s.index];
    var useTool = !!(q.tool && s.mode !== 'tashikame' && TOOLS[q.tool.type]);
    app.innerHTML = unitShell(u, s.mode,
      (s.mode === 'tashikame' ? '' : kanjiGroupBar(u)) +
      '<div class="question' + (useTool ? ' with-tool' : '') + '">' + (useTool ? '<div class="q-main">' : '') +
      '<div class="q-progress">' +
      (s.mode === 'tashikame' ? '<span class="boss-chip">' +
        sprite('bosses', rpgOf(u.id).index, 'boss-chip-img') + esc(rpgOf(u.id).boss) + '</span>' : '') +
      (s.index + 1) + '／' + s.queue.length + ' もんだい' +
      (q._retried ? '<span class="retry-chip">もう いちど ちょうせん</span>' : '') +
      (teacher.timeLimit && s.mode !== 'yatte'
        ? '<span class="q-timer" id="q-timer">のこり ' + teacher.timeSec + 'びょう</span>' : '') +
      '<span class="q-dots">' + s.queue.map(function (_, i) {
        return '<span class="dot' + (i < s.index ? ' done' : i === s.index ? ' on' : '') + '"></span>';
      }).join('') + '</span></div>' +
      '<div class="q-text">' + esc(q.text) + '</div>' +
      /* 考える どうぐ（時計・●の ならび・数の ブロック・テープ・数直線）：やってみる・れんしゅうで
         右に 出す（さいごの チャレンジは 出さない）。同じ 絵が ある 問題は、その 絵の かわりに どうぐを 出す */
      (useTool && q.visual && (q.visual.type === q.tool.type || q.tool.hideVisual) ? '' : visualHtml(q.visual)) +
      (q.trace
        ? '<div class="trace-wrap"><canvas class="trace-canvas" id="trace-canvas" width="340" height="340"></canvas>' +
          '<div class="trace-btns"><button class="sub-btn" id="btn-trace-clear">けす</button>' +
          '<button class="main-btn" id="btn-trace-done">できた</button></div></div>'
        : '<div class="q-choices n' + q.choices.length + '">' + q.choices.map(function (c, i) {
            return '<button class="choice" data-i="' + i + '">' + esc(c) + '</button>';
          }).join('') + '</div>') +
      '<div class="q-feedback" id="q-feedback"></div>' +
      (useTool ? '</div>' + toolHtml(q.tool) : '') +
      '<div class="q-nav">' +
      (s.mode !== 'tashikame' ? '<button class="hint-btn" id="btn-hint">' + icon('lightbulb-outline') + 'ヒント</button>' : '<span></span>') +
      '<button class="main-btn" id="btn-next-q" disabled>つぎへ</button>' +
      '</div></div>');
    bindUnitShell(u);
    bindKanjiGroupBar(u, function () { startSession(u, s.mode); });
    if (useTool) TOOLS[q.tool.type].bind(app.querySelector('.tool-panel'), q.tool);
    var fb = document.getElementById('q-feedback');
    var nextBtn = document.getElementById('btn-next-q');
    var hintBtn = document.getElementById('btn-hint');
    if (hintBtn) hintBtn.onclick = function () {
      fb.innerHTML = '<div class="hint-box">' + icon('lightbulb-outline') + esc(q.hint) + '</div>';
    };
    var tries = 0, done = false;
    /* ボス戦は1問1回だけ（1問でもまちがえたら負けなので、
       「おしい、もう一度」と期待させない）。ほかは2回まで。 */
    var maxTries = s.mode === 'tashikame' ? 1 : 2;
    function lostNote() {
      if (s.mode !== 'tashikame') return '';
      var first = !s.lost;
      s.lost = true;
      return first ? '<br><span class="boss-lost-note">この さいごの チャレンジは まけです。さいごまで といて、ちからを ためそう。' +
        '（8わり できたら「ごうかく」に なります）</span>' : '';
    }
    if (s.timer) { clearInterval(s.timer); s.timer = null; }
    if (teacher.timeLimit && s.mode !== 'yatte') {
      var remain = teacher.timeSec;
      s.timer = setInterval(function () {
        remain--;
        var tel = document.getElementById('q-timer');
        if (tel) tel.textContent = 'のこり ' + Math.max(0, remain) + 'びょう';
        if (remain <= 0) {
          clearInterval(s.timer); s.timer = null;
          if (done) return;
          done = true; beep(false);
          app.querySelectorAll('.choice').forEach(function (el, i) {
            el.disabled = true;
            if (i === q.answer) el.classList.add('correct');
          });
          var ansText = q.trace ? q.trace.ch : q.choices[q.answer];
          fb.innerHTML = '<div class="ng-box"><span><strong>じかんぎれです。答えは「' +
            esc(ansText) + '」です。</strong> ' + esc(q.explain) + lostNote() + '</span></div>';
          if (s.mode === 'renshu' && !q._retried) { q._retried = true; scheduleRetry(s, q); }
          nextBtn.disabled = false;
          nextBtn.textContent = isLastQuestion(s) ? 'おしまい' : 'つぎへ';
        }
      }, 1000);
    }
    function recordKanji(ok) {
      var ch = q.trace ? q.trace.ch : (q.check && q.check.ch);
      if (!ch) return;
      var st = store.kanjiStats[ch] || { ok: 0, ng: 0 };
      if (ok) st.ok++; else st.ng++;
      store.kanjiStats[ch] = st;
      saveStore();
    }
    if (q.trace) setupTrace(q, function (ok, r) {
      if (done) return;
      if (ok) {
        done = true; beep(true);
        if (tries === 0 && !q._retried) { s.correct++; recordKanji(true); }
        fb.innerHTML = '<div class="ok-box">' + img('star', 'fb-star') + '<span><strong>せいかい！</strong> ' + esc(q.explain) + '</span></div>';
        nextBtn.disabled = false;
        nextBtn.textContent = isLastQuestion(s) ? 'おしまい' : 'つぎへ';
      } else {
        tries++; beep(false);
        if (tries === 1) recordKanji(false);
        if (tries >= maxTries) {
          done = true;
          fb.innerHTML = '<div class="ng-box"><span><strong>答えは「' + esc(q.trace.ch) + '」です。</strong> ' + esc(q.explain) + lostNote() + '</span></div>';
          if (s.mode === 'renshu' && !q._retried) {
            q._retried = true;
            scheduleRetry(s, q);
          }
          nextBtn.disabled = false;
          nextBtn.textContent = isLastQuestion(s) ? 'おしまい' : 'つぎへ';
        } else {
          fb.innerHTML = '<div class="ng-box"><span><strong>おしい。</strong> ' + esc(traceAdvice(r)) + ' もう いちど 書いて みよう。' + esc(q.hint) + '</span></div>';
        }
      }
    });
    app.querySelectorAll('.choice').forEach(function (el) {
      el.onclick = function () {
        if (done) return;
        var i = parseInt(el.getAttribute('data-i'), 10);
        if (i === q.answer) {
          done = true; beep(true);
          el.classList.add('correct');
          if (tries === 0 && !q._retried) { s.correct++; recordKanji(true); }
          fb.innerHTML = '<div class="ok-box">' + img('star', 'fb-star') + '<span><strong>せいかい！</strong> ' + esc(q.explain) + '</span></div>';
          nextBtn.disabled = false;
          nextBtn.textContent = isLastQuestion(s) ? 'おしまい' : 'つぎへ';
        } else {
          tries++; beep(false);
          if (tries === 1) recordKanji(false);
          el.classList.add('wrong'); el.disabled = true;
          var chosen = q.choices[i];
          var msg = (q.machigai && q.machigai[chosen]) || 'もう いちど 考えて みましょう。';
          if (tries >= maxTries) {
            done = true;
            app.querySelectorAll('.choice').forEach(function (c) { c.disabled = true; });
            app.querySelectorAll('.choice')[q.answer].classList.add('correct');
            fb.innerHTML = '<div class="ng-box"><span>' + esc(msg) + '<br><strong>答えは「' + esc(q.choices[q.answer]) + '」です。</strong> ' + esc(q.explain) + lostNote() + '</span></div>';
            if (s.mode === 'renshu' && !q._retried) {
              q._retried = true; /* 再出題は1問につき1回まで（無限ループ防止） */
              scheduleRetry(s, q);
            }
            nextBtn.disabled = false;
            nextBtn.textContent = isLastQuestion(s) ? 'おしまい' : 'つぎへ';
          } else {
            fb.innerHTML = '<div class="ng-box"><span><strong>おしい。</strong> ' + esc(msg) + '</span></div>';
          }
        }
      };
    });
    nextBtn.onclick = function () {
      if (s.timer) { clearInterval(s.timer); s.timer = null; }
      s.answered++;
      if (advanceSession(s)) viewQuestion(); else viewResult();
    };
  }
  /* なぞり書き：見本の字をうすく出し、ゆび（マウス）でなぞる。
     判定は judgeTraceCells（ぬりつぶし・ぐるぐる書きでは合格しない）。
     筆順は見ない。けすボタンで書き直せる。 */
  var TRACE_FONT = '"Hiragino Maru Gothic ProN", "Zen Maru Gothic", "BIZ UDPGothic", "Yu Gothic", "Noto Sans JP", sans-serif';
  function traceGlyph(ch) {
    /* 見本の字を描いたキャンバスと、字の線があるマス（68×68） */
    var S = TRACE_SIZE, C = TRACE_CELL, N = TRACE_N;
    var mask = document.createElement('canvas');
    mask.width = S; mask.height = S;
    var mctx = mask.getContext('2d');
    mctx.font = 'bold ' + Math.round(S * 0.78) + 'px ' + TRACE_FONT;
    mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
    mctx.fillText(ch, S / 2, S / 2 + S * 0.02);
    var cells = new Array(N * N).fill(0);
    try {
      var data = mctx.getImageData(0, 0, S, S).data;
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var hit = 0;
        for (var dy = 0; dy < C; dy++) for (var dx = 0; dx < C; dx++) {
          if (data[((y * C + dy) * S + x * C + dx) * 4 + 3] > 100) hit++;
        }
        if (hit >= 8) cells[y * N + x] = 1;
      }
    } catch (e) { /* 読めないときは空（不合格になる） */ }
    return { canvas: mask, cells: cells };
  }
  g.Marugoto.traceGlyph = traceGlyph;
  function traceAdvice(r) {
    if (!r || !r.strokes) return '';
    if (r.strokes < TRACE_RULE.strokes) return '1画ずつ ゆびを はなして 書こう。';
    if (r.far > TRACE_RULE.far || r.inside < TRACE_RULE.inside || r.ink > TRACE_RULE.ink) {
      return 'うすい 字の 線の 上だけを なぞろう。';
    }
    if (r.coverage < TRACE_RULE.coverage) return 'まだ 書いて いない 線が あるよ。';
    return '';
  }
  function setupTrace(q, onJudge) {
    var canvas = document.getElementById('trace-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var S = canvas.width;
    var guideAlpha = q.trace.guide === 'strong' ? 0.28 : q.trace.guide === 'light' ? 0.13 : 0;
    var points = [], drawing = false, last = null;
    /* 見本の線（判定用。guide=none でも見えないだけで同じ） */
    var glyph = traceGlyph(q.trace.ch), mask = glyph.canvas;
    function drawBase() {
      ctx.clearRect(0, 0, S, S);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = '#f0d48a'; ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, S - 2, S - 2);
      ctx.strokeStyle = '#f3e2ae'; ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S);
      ctx.moveTo(0, S / 2); ctx.lineTo(S, S / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (guideAlpha > 0) {
        ctx.globalAlpha = guideAlpha;
        ctx.drawImage(mask, 0, 0);
        ctx.globalAlpha = 1;
      }
    }
    function redraw() {
      drawBase();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 13;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      points.forEach(function (stroke) {
        if (stroke.length < 2) {
          ctx.beginPath();
          ctx.arc(stroke[0].x, stroke[0].y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#333'; ctx.fill();
          return;
        }
        ctx.beginPath();
        ctx.moveTo(stroke[0].x, stroke[0].y);
        stroke.forEach(function (p) { ctx.lineTo(p.x, p.y); });
        ctx.stroke();
      });
    }
    function pos(ev) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - rect.left) * S / rect.width,
        y: (ev.clientY - rect.top) * S / rect.height
      };
    }
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (ev) {
      drawing = true; last = pos(ev);
      points.push([last]); redraw();
      ev.preventDefault();
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!drawing) return;
      var p = pos(ev);
      points[points.length - 1].push(p);
      last = p; redraw();
      ev.preventDefault();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
      canvas.addEventListener(t, function () { drawing = false; });
    });
    document.getElementById('btn-trace-clear').onclick = function () {
      points = []; redraw();
    };
    document.getElementById('btn-trace-done').onclick = function () {
      var r = judgeTraceCells(glyph.cells, traceTouchedCells(points), points.length);
      onJudge(r.ok, r);
    };
    redraw();
  }
  function viewResult() {
    var s = session, u = s.unit, rp = rpgOf(u.id);
    var st = store.state.units[u.id];
    var msg, sub = '', bossWon = false;
    if (s.mode === 'yatte') {
      msg = 'よく がんばりました！';
      sub = 'つぎは れんしゅうに ちょうせんして みましょう。';
    } else if (s.mode === 'renshu') {
      msg = s.total + 'もん中 ' + s.correct + 'もん せいかい！';
      if (s.correct >= Math.ceil(s.total * 0.8) && st.level < 3) {
        st.level++; sub = 'レベルが ' + st.level + 'に 上がりました！';
      } else sub = 'さいごの チャレンジにも ちょうせんして みましょう。';
      store.practice[u.id] = (store.practice[u.id] || 0) + 1;
    } else {
      bossWon = bossClear(s.correct, s.total);
      var result = bossWon ? 3 : s.correct >= passCount(s.total) ? 2 : 1;
      if (result > st.tashikame) st.tashikame = result;
      if (bossWon) st.cleared = true;
      msg = bossWon ? 'しまを クリアしました！' : 'あと 少し！';
      sub = s.total + 'もん中 ' + s.correct + 'もん せいかい。' +
        (bossWon
          ? (s.wasCleared ? 'とくべつメダルは もう もらっています。'
            : '「' + rp.medal + '」と「' + rp.reward + '」を 手に 入れました！')
          : 'ぜんぶ せいかいしたら クリアです。れんしゅうして また ちょうせんしましょう。');
    }
    saveStore();
    var nextMode = s.mode === 'yatte' ? 'renshu' : s.mode === 'renshu' ? 'tashikame' : null;
    var nextLabel = s.mode === 'yatte' ? 'れんしゅうへ' : s.mode === 'renshu' ? 'さいごの チャレンジへ' : '';
    app.innerHTML = unitShell(u, s.mode,
      '<div class="result">' +
      (s.mode === 'tashikame'
        ? '<div class="result-boss-art">' + sprite('bosses', rp.index, 'result-boss-img') +
          (bossWon ? medalHtml(rp.index, true, 'result-medal') + sprite('rewards', rp.index, 'result-reward-img') : '') + '</div>'
        : img('star', 'result-img')) +
      '<div class="result-msg">' + esc(msg) + '</div>' +
      '<div class="result-sub">' + esc(sub) + '</div>' +
      (s.mode === 'renshu'
        ? '<div class="result-stars">' + starRow(sessionStars(s.correct, s.total)) + '</div>' : '') +
      (teacher.showLinks && u.links && u.links.length && s.mode === 'tashikame' && bossWon
        ? '<div class="deep-links">もっと れんしゅうは こちら：' + u.links.map(function (l) {
            return '<a href="' + l.path + '">' + esc(l.name) + '</a>';
          }).join('　') + '</div>' : '') +
      '<div class="result-btns">' +
      '<button class="sub-btn" id="btn-again">' + (s.mode === 'tashikame' ? 'もう いちど ちょうせん' : 'もう いちど') + '</button>' +
      '<button class="sub-btn" id="btn-to-map">ちずへ</button>' +
      (s.mode === 'tashikame' && bossWon
        ? '<button class="sub-btn" id="btn-to-island">自分の しまを 見る</button>' +
          '<button class="sub-btn" id="btn-to-medals">メダルいちらん</button>' : '') +
      (nextMode ? '<button class="main-btn" id="btn-next-mode">' + nextLabel + '</button>' : '') +
      '</div></div>');
    bindUnitShell(u);
    document.getElementById('btn-again').onclick = function () {
      if (s.mode === 'tashikame') viewBossIntro(u); else startSession(u, s.mode);
    };
    document.getElementById('btn-to-map').onclick = function () { location.hash = '#/map'; };
    var ti = document.getElementById('btn-to-island');
    if (ti) ti.onclick = function () { location.hash = '#/island'; };
    var tm = document.getElementById('btn-to-medals');
    if (tm) tm.onclick = function () { location.hash = '#/medals'; };
    var nm = document.getElementById('btn-next-mode');
    if (nm) nm.onclick = function () { location.hash = '#/unit/' + u.id + '/' + nextMode; };
  }

  /* ---- あいことば ---- */
  function modal(html) {
    var wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = '<div class="modal">' + html +
      '<button class="sub-btn modal-close">とじる</button></div>';
    stage.appendChild(wrap);
    wrap.querySelector('.modal-close').onclick = function () { wrap.remove(); };
    wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };
    return wrap;
  }
  function showAikotoba() {
    var code = akEncode(store.state, store.state.num);
    /* QRコードは 英数字だけの 短い 形（ひらがなの まま だと 字が 多く なり、こまかくて 読みにくい） */
    var url = location.href.split('#')[0] + '#k=' + akToAscii(code) + '.' + store.state.num;
    var qrHtml = '';
    try {
      var qr = g.qrcode(0, 'M');
      qr.addData(url); qr.make();
      qrHtml = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });
    } catch (e) { qrHtml = ''; }
    modal('<h2 class="modal-title">あいことば</h2>' +
      '<p class="modal-text">しゅっせき ばんごう ' + store.state.num + '番の あいことばです。<br>' + esc('{自由帳|じゆうちょう}などにメモをしてね。') + '</p>' +
      '<div class="ak-show"><div class="ak-code">' + akGroups(code) + '</div>' +
      (qrHtml ? '<div class="ak-qr">' + qrHtml + '</div>' : '') + '</div>');
  }
  function inputAikotoba(prefill, presetNum) {
    var wrap = modal('<h2 class="modal-title">あいことばを 入れる</h2>' +
      '<p class="modal-text">しゅっせき ばんごうと あいことばを 入れて ください。<br>' +
      '下の 字を タッチして 入れることも できます。</p>' +
      '<div class="ak-form"><div class="ak-in-row"><label class="ak-num-label">ばんごう<select id="ak-num">' +
      numOptions() + '</select></label>' +
      '<textarea id="ak-input" rows="2" placeholder="あいことば（39字）">' + escText(prefill || '') + '</textarea></div>' +
      '<div class="ak-keyboard">' + Array.from(AK).map(function (c) {
        return '<button type="button" class="ak-key" data-ak="' + c + '">' + c + '</button>';
      }).join('') +
      '<button type="button" class="ak-key ak-key-wide" id="ak-del">1字 けす</button>' +
      '<button type="button" class="ak-key ak-key-wide" id="ak-clear">ぜんぶ けす</button></div>' +
      '<div class="ak-error" id="ak-error"></div>' +
      '<button class="main-btn" id="ak-submit">入れる</button></div>');
    var input = wrap.querySelector('#ak-input');
    if (presetNum) wrap.querySelector('#ak-num').value = String(presetNum);
    wrap.querySelectorAll('[data-ak]').forEach(function (el) {
      el.onclick = function () {
        var cur = input.value.replace(/[\s　]/g, '');
        if (Array.from(cur).length < AK_LEN) input.value = akGroups(cur + el.getAttribute('data-ak'));
        input.focus();
      };
    });
    wrap.querySelector('#ak-del').onclick = function () {
      var cur = Array.from(input.value.replace(/[\s　]/g, ''));
      cur.pop(); input.value = akGroups(cur.join('')); input.focus();
    };
    wrap.querySelector('#ak-clear').onclick = function () { input.value = ''; input.focus(); };
    wrap.querySelector('#ak-submit').onclick = function () {
      var num = parseInt(wrap.querySelector('#ak-num').value, 10);
      var code = wrap.querySelector('#ak-input').value;
      var res = akDecodeFix(code, num);
      var err = wrap.querySelector('#ak-error');
      if (res.error === 'len') { err.textContent = '字の 数が ちがいます。39字で 入れて ください。'; return; }
      if (res.error === 'app') { err.textContent = 'ちがう アプリの あいことばです。'; return; }
      if (res.error === 'char') { err.textContent = 'つかえない 字が 入って います。'; return; }
      if (res.error) { err.textContent = 'あいことばが ちがいます。しゅっせき ばんごうと 字を たしかめて ください。'; return; }
      wrap.remove();
      confirmAikotoba(res, num);
    };
  }
  function hasProgress(st) {
    return st.hero !== null || UNIT_ORDER.some(function (id) {
      var u = st.units[id];
      return u && (u.level > 0 || u.tashikame > 0 || u.cleared);
    });
  }
  /* 入れた あいことばの 中みを 見せて、いまの きろくと 入れかえて よいか たしかめる */
  function confirmAikotoba(res, num) {
    var fixNote = (res.fixed || []).map(function (f) {
      return f.from && f.to ? f.pos + 1 + '字目の「' + f.from + '」を「' + f.to + '」に なおしました。'
        : f.to ? f.pos + 1 + '字目に「' + f.to + '」が ぬけて いたので 入れました。'
        : f.pos + 1 + '字目の「' + f.from + '」が 多かったので けしました。';
    }).join('');
    var cur = store.state, same = cur.num === num && akEncode(cur, cur.num) === akEncode(res.st, num);
    var wrap = modal('<h2 class="modal-title">あいことばを たしかめよう</h2>' +
      (fixNote ? '<p class="modal-text ak-fix-note">' + esc(fixNote) + '<br>' +
        esc('正しい あいことばを {自由帳|じゆうちょう}に 書きなおしてね。') + '</p>' +
        '<div class="ak-code">' + akGroups(res.normalized) + '</div>' : '') +
      '<p class="modal-text">' + num + '番　とくべつメダル ' + clearedCount(res.st) + '／32</p>' +
      (hasProgress(cur) && !same
        ? '<p class="modal-text ak-warn">いま この たんまつに ある ' + cur.num + '番の きろく（とくべつメダル ' +
          clearedCount(cur) + '／32）は、この あいことばの きろくに かわります。</p>' : '') +
      '<button class="main-btn" id="ak-ok">この きろくで つづける</button>');
    wrap.querySelector('.modal-close').textContent = 'やめる';
    wrap.querySelector('#ak-ok').onclick = function () {
      store.state = res.st;
      store.state.num = num;
      saveStore();
      wrap.remove();
      render();
      modal('<p class="modal-text">つづきから はじめられます。</p>');
    };
  }

  /* ================= 先生機能（段階5） =================
     子ども画面とは配色を変え、大人向けの漢字表記でよい。
     設定・進み具合はこの端末の中だけで処理し、サーバーへ送らない。 */
  function bindTeacherButton(btn) {
    if (!btn) return;
    btn.title = '先生用（3秒長押し）';
    var timer = null, fired = false;
    function start(ev) {
      fired = false;
      btn.classList.add('holding');
      timer = setTimeout(function () {
        fired = true;
        btn.classList.remove('holding');
        askTeacherPin();
      }, 3000);
      ev.preventDefault();
    }
    function cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
      btn.classList.remove('holding');
    }
    btn.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
      btn.addEventListener(t, cancel);
    });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function (e) { e.preventDefault(); });
  }
  function askTeacherPin() {
    var wrap = modal('<h2 class="modal-title">先生の画面</h2>' +
      '<p class="modal-text">4けたの数字を入れてください。</p>' +
      '<div class="ak-form"><input id="teacher-pin" type="password" inputmode="numeric" ' +
      'pattern="[0-9]*" maxlength="4" autocomplete="off" ' +
      'style="font-size:34px;text-align:center;letter-spacing:10px;width:220px;padding:10px;border:2px solid #7a8a99;border-radius:14px">' +
      '<div class="ak-error" id="teacher-pin-error"></div>' +
      '<button class="main-btn" id="teacher-pin-submit">入る</button></div>');
    var input = wrap.querySelector('#teacher-pin');
    var errEl = wrap.querySelector('#teacher-pin-error');
    input.focus();
    function submit() {
      var lock = pinLock();
      if (lock.until > Date.now()) {
        errEl.textContent = 'まちがいが続いたので、' + Math.ceil((lock.until - Date.now()) / 1000) +
          '秒たってから入れてください。';
        input.value = '';
        return;
      }
      if (input.value === teacher.pin) {
        savePinLock({ fails: 0, until: 0 });
        teacherUnlocked = true;
        wrap.remove();
        location.hash = '#/teacher/units';
        render();
      } else {
        /* 5回まちがえると 1分、そのあとは まちがえるたびに 長く 待つ（あてずっぽうを ふせぐ） */
        lock.fails++;
        if (lock.fails >= PIN_MAX_FAILS) {
          lock.until = Date.now() + 60000 * Math.pow(2, Math.min(4, lock.fails - PIN_MAX_FAILS));
        }
        savePinLock(lock);
        errEl.textContent = lock.until > Date.now()
          ? 'まちがいが続いたので、しばらく入れません。'
          : '数字がちがいます。';
        input.value = '';
        input.focus();
      }
    }
    wrap.querySelector('#teacher-pin-submit').onclick = submit;
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
  }
  function teacherShell(tab, bodyHtml) {
    var tabs = [
      ['units', '単元の公開・順番'], ['settings', '問題数・制限時間'],
      ['present', '提示モード'], ['class', 'クラスの進み具合'],
      ['print', '印刷プリント'], ['help', '使い方・設定コード']
    ];
    return '<header class="topbar teacher-topbar">' +
      '<div class="tb-left"><button class="back-btn" id="btn-teacher-home">子どもの画面へ</button></div>' +
      '<div class="tb-title">先生の画面</div><div class="tb-right">' +
      '<button class="sub-btn" id="btn-teacher-lock">鍵をかける</button></div></header>' +
      '<nav class="teacher-tabs">' + tabs.map(function (t) {
        return '<button class="teacher-tab' + (t[0] === tab ? ' on' : '') +
          '" data-ttab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</nav>' +
      (teacher.pin === '0000'
        ? '<div class="teacher-banner">先生の数字が初期値（0000）のままです。子どもが入れないよう、' +
          '<a href="#/teacher/settings">問題数・制限時間</a>の下で数字を変えてください。</div>' : '') +
      '<main class="teacher-main">' + bodyHtml + '</main>';
  }
  function bindTeacherShell() {
    document.getElementById('btn-teacher-home').onclick = function () { location.hash = '#/'; };
    document.getElementById('btn-teacher-lock').onclick = function () {
      teacherUnlocked = false; location.hash = '#/';
    };
    app.querySelectorAll('[data-ttab]').forEach(function (el) {
      el.onclick = function () {
        var t = el.getAttribute('data-ttab');
        location.hash = t === 'present' ? '#/teacher/present' : '#/teacher/' + t;
      };
    });
  }
  function unitLabel(u) {
    return (u.subject === 'kokugo' ? '国' : '算') + u.order + ' ' + plainText(u.name);
  }
  function viewTeacher(tab) {
    if (tab === 'settings') return viewTeacherSettings();
    if (tab === 'class') return viewTeacherClass();
    if (tab === 'print') return viewTeacherPrint();
    if (tab === 'help') return viewTeacherHelp();
    /* 単元の公開・順番 */
    function subjectBlock(subject, label) {
      var us = orderedUnits(subject, teacher);
      return '<section class="teacher-card"><h2>' + label + '</h2>' +
        '<p class="teacher-note">チェックを外した単元は、子どもの地図で薄く「じゅんびちゅう」になり、押せません。' +
        '↑↓で地図の並び順を変えられます（あいことばの記録順は変わりません）。</p>' +
        us.map(function (u, i) {
          var open = !teacher.hidden[u.id];
          return '<div class="teacher-unit-row' + (open ? '' : ' is-hidden') + '">' +
            '<label class="teacher-unit-name"><input type="checkbox" data-open="' + u.id + '"' +
            (open ? ' checked' : '') + '> ' + esc(unitLabel(u)) + '</label>' +
            '<span class="teacher-unit-state">' + (open ? '公開' : '非公開') + '</span>' +
            '<button class="teacher-mini" data-move="' + u.id + '|-1"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="teacher-mini" data-move="' + u.id + '|1"' + (i === us.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '</div>';
        }).join('') +
        '<button class="sub-btn" data-reset-order="' + subject + '">教科書順にもどす</button></section>';
    }
    app.innerHTML = teacherShell('units',
      '<div class="teacher-cols">' + subjectBlock('kokugo', '国語（15単元）') +
      subjectBlock('sansu', '算数（17単元）') + '</div>');
    bindTeacherShell();
    app.querySelectorAll('[data-open]').forEach(function (el) {
      el.onchange = function () {
        var id = el.getAttribute('data-open');
        if (el.checked) delete teacher.hidden[id]; else teacher.hidden[id] = true;
        saveTeacher(); viewTeacher('units');
      };
    });
    app.querySelectorAll('[data-move]').forEach(function (el) {
      el.onclick = function () {
        var parts = el.getAttribute('data-move').split('|');
        var u = unitById(parts[0]), dir = parseInt(parts[1], 10);
        var ids = orderedUnits(u.subject, teacher).map(function (x) { return x.id; });
        var i = ids.indexOf(u.id), j = i + dir;
        if (j < 0 || j >= ids.length) return;
        var tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
        teacher.order[u.subject] = ids;
        saveTeacher(); viewTeacher('units');
      };
    });
    app.querySelectorAll('[data-reset-order]').forEach(function (el) {
      el.onclick = function () {
        teacher.order[el.getAttribute('data-reset-order')] = [];
        saveTeacher(); viewTeacher('units');
      };
    });
  }
  function radioRow(name, value, options) {
    return options.map(function (o) {
      return '<label class="teacher-radio"><input type="radio" name="' + name + '" value="' + o[0] + '"' +
        (String(value) === String(o[0]) ? ' checked' : '') + '> ' + o[1] + '</label>';
    }).join('');
  }
  function viewTeacherSettings() {
    app.innerHTML = teacherShell('settings',
      '<section class="teacher-card"><h2>問題数・制限時間</h2>' +
      '<div class="teacher-field"><span>れんしゅうの問題数</span>' +
      radioRow('renshu', teacher.renshu, [[5, '5問'], [10, '10問'], [15, '15問']]) + '</div>' +
      '<div class="teacher-field"><span>最後のチャレンジの問題数</span>' +
      radioRow('tashikame', teacher.tashikame, [[5, '5問（全問正解でクリア）'], [10, '10問（全問正解でクリア）']]) + '</div>' +
      '<div class="teacher-field"><span>制限時間（1問ごと）</span>' +
      '<label class="teacher-radio"><input type="checkbox" id="tc-timelimit"' +
      (teacher.timeLimit ? ' checked' : '') + '> あり</label>' +
      '<label>秒数 <input type="number" id="tc-timesec" min="10" max="180" step="5" value="' +
      teacher.timeSec + '"> 秒</label></div>' +
      '<div class="teacher-field"><span>深掘り練習へのリンク</span>' +
      '<label class="teacher-radio"><input type="checkbox" id="tc-links"' +
      (teacher.showLinks ? ' checked' : '') + '> 島クリア時に表示する</label></div>' +
      '<p class="teacher-note" id="tc-saved">設定はこの端末に自動で保存されます。</p></section>' +
      '<section class="teacher-card"><h2>先生の数字（4けた）の変更</h2>' +
      '<div class="teacher-field"><span>今の数字</span>' +
      '<input type="password" id="pin-now" inputmode="numeric" maxlength="4"></div>' +
      '<div class="teacher-field"><span>新しい数字</span>' +
      '<input type="password" id="pin-new" inputmode="numeric" maxlength="4"></div>' +
      '<div class="teacher-field"><span>新しい数字（確認）</span>' +
      '<input type="password" id="pin-new2" inputmode="numeric" maxlength="4"></div>' +
      '<button class="main-btn" id="btn-pin-change">数字を変更する</button>' +
      '<p class="teacher-note" id="pin-msg"></p></section>');
    bindTeacherShell();
    function saved() {
      saveTeacher();
      document.getElementById('tc-saved').textContent = '保存しました（' +
        new Date().toLocaleTimeString('ja-JP') + '）。子どもの画面にすぐ反映されます。';
    }
    app.querySelectorAll('input[name="renshu"]').forEach(function (el) {
      el.onchange = function () { teacher.renshu = parseInt(el.value, 10); saved(); };
    });
    app.querySelectorAll('input[name="tashikame"]').forEach(function (el) {
      el.onchange = function () { teacher.tashikame = parseInt(el.value, 10); saved(); };
    });
    document.getElementById('tc-timelimit').onchange = function (e) {
      teacher.timeLimit = e.target.checked; saved();
    };
    document.getElementById('tc-timesec').onchange = function (e) {
      teacher.timeSec = parseInt(e.target.value, 10) || 30; saved();
      e.target.value = teacher.timeSec;
    };
    document.getElementById('tc-links').onchange = function (e) {
      teacher.showLinks = e.target.checked; saved();
    };
    document.getElementById('btn-pin-change').onclick = function () {
      var now = document.getElementById('pin-now').value;
      var n1 = document.getElementById('pin-new').value;
      var n2 = document.getElementById('pin-new2').value;
      var msg = document.getElementById('pin-msg');
      if (now !== teacher.pin) { msg.textContent = '今の数字がちがいます。'; return; }
      if (!/^[0-9]{4}$/.test(n1)) { msg.textContent = '新しい数字は4けたの数字にしてください。'; return; }
      if (n1 !== n2) { msg.textContent = '新しい数字と確認が合いません。'; return; }
      teacher.pin = n1; saveTeacher();
      msg.textContent = '数字を変更しました。次回から新しい数字で入ってください。';
    };
  }
  /* ---- 提示モード（テレビ表示） ---- */
  var present = null;
  function viewPresent() {
    if (!present) {
      present = { unitId: 'sansu-02', level: 1, q: null, showAnswer: false, count: 0 };
    }
    var u = unitById(present.unitId);
    if (!present.q) {
      var rng = makeRng((Date.now() % 100000) + present.count * 104729 + u.order * 7919);
      present.q = u.mondai.make(rng, present.level, 'renshu', 0);
      present.showAnswer = false;
    }
    var q = present.q;
    autoRuby = u.id !== 'kokugo-10'; /* かん字の 読みが 答えに なるので */
    app.innerHTML = teacherShell('present',
      '<div class="present-controls">' +
      '<label>単元 <select id="pr-unit">' + UNITS.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === u.id ? ' selected' : '') + '>' +
          escText(unitLabel(x)) + '</option>';
      }).join('') + '</select></label>' +
      '<label>レベル <select id="pr-level">' + [0, 1, 2, 3].map(function (l) {
        return '<option value="' + l + '"' + (l === present.level ? ' selected' : '') + '>' + l + '</option>';
      }).join('') + '</select></label>' +
      '<span class="teacher-note">' + (present.count + 1) + '問目</span></div>' +
      '<div class="present-stage">' +
      '<div class="present-q">' + esc(q.text) + '</div>' +
      '<div class="present-visual">' + visualHtml(q.visual) + '</div>' +
      (q.trace
        ? '<div class="present-trace">□に入る漢字を考えましょう</div>'
        : '<div class="present-choices">' + q.choices.map(function (c, i) {
            return '<div class="present-choice' +
              (present.showAnswer && i === q.answer ? ' is-answer' : '') + '">' +
              '①②③④'[i] + ' ' + esc(c) + '</div>';
          }).join('') + '</div>') +
      (present.showAnswer
        ? '<div class="present-answer">答え：' +
          esc(q.trace ? q.trace.ch : q.choices[q.answer]) +
          '<span class="present-explain">' + esc(q.explain) + '</span></div>'
        : '<div class="present-answer is-hidden">答えはまだ出ていません</div>') +
      '</div>' +
      '<div class="present-nav">' +
      (present.showAnswer
        ? '<button class="main-btn" id="pr-next">次の問題</button>'
        : '<button class="main-btn" id="pr-show">答えを見る</button>') +
      '</div>');
    autoRuby = false;
    fitPresent();
    bindTeacherShell();
    document.getElementById('pr-unit').onchange = function (e) {
      present.unitId = e.target.value; present.q = null; present.count = 0; viewPresent();
    };
    document.getElementById('pr-level').onchange = function (e) {
      present.level = parseInt(e.target.value, 10); present.q = null; viewPresent();
    };
    var show = document.getElementById('pr-show');
    if (show) show.onclick = function () { present.showAnswer = true; viewPresent(); };
    var next = document.getElementById('pr-next');
    if (next) next.onclick = function () {
      present.count++; present.q = null; present.showAnswer = false; viewPresent();
    };
  }
  /* 提示モード：問題が 長くて 入りきらない ときは、ぜんたいを 小さく して 画面に おさめる */
  function fitPresent() {
    var el = app.querySelector('.present-stage');
    if (!el) return;
    var z = 1;
    el.style.zoom = '';
    while (el.scrollHeight > el.clientHeight + 1 && z > 0.55) {
      z = Math.round((z - 0.05) * 100) / 100;
      el.style.zoom = z;
    }
  }
  /* ---- クラスの進み具合 ---- */
  var classRows = [];
  function viewTeacherClass() {
    app.innerHTML = teacherShell('class',
      '<section class="teacher-card"><h2>クラスの進み具合</h2>' +
      '<p class="teacher-note">子どものあいことばを、1行に1人「出席番号 あいことば」の形で貼り付けてください。' +
      'この画面の中だけで処理し、サーバーには送りません。実名は入れないでください。</p>' +
      '<textarea id="class-input" class="teacher-textarea" rows="8" ' +
      'placeholder="1 ま○○○○ ○○○○ ○○○○ ○○○○ ○○○○ ○○○○ ○○○○ ○○○○&#10;2 ま○○○○ …"></textarea>' +
      '<div class="teacher-actions"><button class="main-btn" id="btn-class-make">一覧を作る</button>' +
      '<button class="sub-btn" id="btn-class-sample">見本で試す（27人分）</button>' +
      '<button class="sub-btn" id="btn-class-csv" disabled>CSVを保存</button></div>' +
      '<div id="class-result"></div></section>');
    bindTeacherShell();
    document.getElementById('btn-class-sample').onclick = function () {
      var lines = [];
      for (var n = 1; n <= 27; n++) {
        var st = newState(n);
        st.hero = n % 4;
        UNIT_ORDER.forEach(function (id, i) {
          var t = (n * 2 + i) % 4;
          st.units[id] = { level: (n + i) % 4, tashikame: t, cleared: t === 3 };
        });
        lines.push(n + ' ' + akGroups(akEncode(st, n)));
      }
      document.getElementById('class-input').value = lines.join('\n');
    };
    document.getElementById('btn-class-make').onclick = function () {
      var res = parseClass(document.getElementById('class-input').value);
      classRows = res.rows;
      var html = '';
      if (res.errors.length) {
        html += '<div class="teacher-errors">' + res.errors.map(function (e) {
          return '<div>' + e.line + '行目：' + esc(e.msg) + '</div>';
        }).join('') + '</div>';
      }
      if (!res.rows.length) {
        html += '<p class="teacher-note">読み取れるあいことばがありませんでした。</p>';
      } else {
        html += '<p class="teacher-note">' + res.rows.length + '人分を表示しています。' +
          '記号：メ＝特別メダル（島クリア） ◎満点 ○合格 △不合格 －未実施、数字はレベルです。</p>' +
          '<div class="class-table-wrap"><table class="class-table"><thead><tr><th>番号</th><th>子</th><th>メダル</th>' +
          UNITS.map(function (u) {
            return '<th title="' + escText(unitLabel(u)) + '">' +
              (u.subject === 'kokugo' ? '国' : '算') + u.order + '</th>';
          }).join('') + '<th>合格</th></tr></thead><tbody>' +
          res.rows.map(function (r) {
            var passed = UNITS.filter(function (u) { return r.state.units[u.id].tashikame >= 2; }).length;
            return '<tr><th>' + r.num + '</th><td title="' +
              (r.state.hero === null ? '未選択' : HERO_PATTERNS[r.state.hero]) +
              '">' +
              (r.state.hero === null ? '－' : ['男剣', '男魔', '女剣', '女魔'][r.state.hero]) +
              '</td><td>' + clearedCount(r.state) + '</td>' +
              UNITS.map(function (u) {
              var st = r.state.units[u.id];
              var mark = st.cleared ? 'メ' : ['－', '△', '○', '◎'][st.tashikame];
              return '<td class="ct-' + st.tashikame + '" title="' + escText(unitLabel(u)) +
                '（' + esc(rpgOf(u.id).island) + '）レベル' + st.level + '・' +
                TASHIKAME_LABEL[st.tashikame] + (st.cleared ? '・特別メダル' : '') + '">' +
                mark + '<small>' + st.level + '</small></td>';
            }).join('') + '<td>' + passed + '/32</td></tr>';
          }).join('') +
          '</tbody><tfoot><tr><th>合格者</th><td></td><td></td>' + UNITS.map(function (u) {
            var c = res.rows.filter(function (r) { return r.state.units[u.id].tashikame >= 2; }).length;
            return '<td>' + c + '</td>';
          }).join('') + '<td></td></tr>' +
          '<tr><th>特別メダル</th><td></td><td></td>' + UNITS.map(function (u) {
            var c = res.rows.filter(function (r) { return r.state.units[u.id].cleared; }).length;
            return '<td>' + c + '</td>';
          }).join('') + '<td></td></tr></tfoot></table></div>' +
          '<p class="teacher-note">単元名は、表の見出し（国1・算1など）にマウスを合わせると表示されます。</p>';
      }
      document.getElementById('class-result').innerHTML = html;
      document.getElementById('btn-class-csv').disabled = !res.rows.length;
    };
    document.getElementById('btn-class-csv').onclick = function () {
      var blob = new Blob(['\ufeff' + classCsv(classRows)], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'marugoto-class-progress.csv';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
  }
  /* ---- 印刷プリント ---- */
  var printData = null;
  function viewTeacherPrint() {
    app.innerHTML = teacherShell('print',
      '<section class="teacher-card no-print"><h2>印刷用のたしかめプリント（A4）</h2>' +
      '<div class="teacher-field"><span>単元</span><select id="pt-unit">' +
      UNITS.map(function (u) {
        return '<option value="' + u.id + '">' + escText(unitLabel(u)) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="teacher-field"><span>問題数</span>' +
      radioRow('pt-count', 5, [[5, '5問'], [10, '10問']]) + '</div>' +
      '<div class="teacher-field"><span>レベル</span>' +
      radioRow('pt-level', 1, [[0, '0'], [1, '1'], [2, '2'], [3, '3']]) + '</div>' +
      '<div class="teacher-actions"><button class="main-btn" id="btn-print-make">プリントを作る</button>' +
      '<button class="sub-btn" id="btn-print-do" disabled>印刷する</button></div>' +
      '<p class="teacher-note">問題ページと答えページ（別ページ）が出ます。答えページは先生用です。</p></section>' +
      '<div id="print-preview"></div>');
    bindTeacherShell();
    document.getElementById('btn-print-make').onclick = function () {
      var u = unitById(document.getElementById('pt-unit').value);
      var count = parseInt(app.querySelector('input[name="pt-count"]:checked').value, 10);
      var level = parseInt(app.querySelector('input[name="pt-level"]:checked').value, 10);
      var rng = makeRng((Date.now() % 100000) + u.order * 31337);
      printData = { unit: u, level: level, questions: makePrintQuestions(u, count, level, rng) };
      document.getElementById('print-preview').innerHTML = printSheetHtml(printData);
      document.getElementById('btn-print-do').disabled = false;
    };
    document.getElementById('btn-print-do').onclick = function () { window.print(); };
  }
  function printSheetHtml(data) {
    var u = data.unit;
    autoRuby = u.id !== 'kokugo-10';
    var qHtml = data.questions.map(function (q, i) {
      return '<div class="print-q"><div class="print-q-head">（' + (i + 1) + '）' + esc(q.text) + '</div>' +
        (q.visual ? '<div class="print-visual">' + visualHtml(q.visual) + '</div>' : '') +
        (q.trace
          ? '<div class="print-trace-box"></div>'
          : '<div class="print-choices">' + q.choices.map(function (c, j) {
              return '<span>' + '①②③④'[j] + ' ' + esc(c) + '</span>';
            }).join('') + '</div>') +
        '</div>';
    }).join('');
    var aHtml = data.questions.map(function (q, i) {
      return '<div class="print-a">（' + (i + 1) + '）<strong>' + esc(q.answerText) + '</strong>' +
        '<span class="print-explain">' + esc(q.explain) + '</span></div>';
    }).join('');
    return '<div class="print-area">' +
      '<section class="print-page"><h1>たしかめプリント</h1>' +
      '<div class="print-meta">' + esc(unitLabel(u)) + '　レベル' + data.level +
      '　　出席番号（　　）　名前（　　　　　　　　　）</div>' + qHtml + '</section>' +
      '<section class="print-page print-answers"><h1>答え（先生用）</h1>' +
      '<div class="print-meta">' + esc(unitLabel(u)) + '　レベル' + data.level + '</div>' +
      aHtml + '</section></div>';
  }
  /* ---- 設定リンク（#s=MG1...）：子どもの 端末で ひらくと、先生の 設定を 入れる ---- */
  function teacherSummary(tc) {
    var open = UNITS.filter(function (u) { return isUnitOpen(u, tc); }).length;
    return '公開している単元 ' + open + '／' + UNITS.length + '、れんしゅう ' + tc.renshu + '問、さいごの チャレンジ ' +
      tc.tashikame + '問、制限時間 ' + (tc.timeLimit ? tc.timeSec + '秒' : 'なし');
  }
  function teacherLinkUrl() {
    return location.href.split('#')[0] + '#s=' + encodeURIComponent(teacherCodeEncode(teacher));
  }
  function confirmTeacherLink(code) {
    var res = teacherCodeDecode(code, teacher.pin);
    if (res.error) { modal('<p class="modal-text">先生の 設定リンクが 正しく ありません。</p>'); return; }
    var wrap = modal('<h2 class="modal-title">先生の せってい</h2>' +
      '<p class="modal-text">この たんまつに 先生の せっていを 入れますか？<br>' +
      '<small>' + escText(teacherSummary(res.teacher)) + '</small><br>' +
      '（子どもの きろくは かわりません）</p>' +
      '<button class="main-btn" id="btn-tlink-ok">入れる</button>');
    wrap.querySelector('.modal-close').textContent = 'やめる';
    wrap.querySelector('#btn-tlink-ok').onclick = function () {
      teacher = res.teacher;
      saveTeacher();
      wrap.remove();
      render();
      modal('<p class="modal-text">先生の せっていを 入れました。</p>');
    };
  }
  /* ---- 使い方・設定コード ---- */
  function viewTeacherHelp() {
    app.innerHTML = teacherShell('help',
      '<section class="teacher-card"><h2>使い方</h2><ul class="teacher-list">' +
      '<li>先生の画面へは、ホーム右下の「先生の画面」を3秒長押しして、4けたの数字を入れます（初期値 0000。最初に変えてください）。5回まちがえると、しばらく入れなくなります。</li>' +
      '<li>子どもの端末に設定を入れるときは、下の「設定リンク」のQRコードを読ませます。</li>' +
      '<li>単元の公開・順番、問題数、制限時間は、この端末のブラウザに保存され、子どもの画面にすぐ反映されます。</li>' +
      '<li>提示モードはテレビ表示用です。答えは「答えを見る」を押すまで出ません。</li>' +
      '<li>クラスの進み具合は、あいことばを貼り付けて一覧にします。実名は使わず、出席番号だけにしてください。</li>' +
      '<li>印刷プリントは問題ページと答えページが分かれています。</li>' +
      '<li>数字を忘れたときは、READMEの初期化手順（先生設定だけを消す方法）を見てください。子どもの記録は消えません。</li>' +
      '</ul></section>' +
      '<section class="teacher-card"><h2>設定コード（他の端末へ写す）</h2>' +
      '<p class="teacher-note">公開・順番・問題数・制限時間などの設定だけを写します。先生の数字は含みません。</p>' +
      '<textarea id="tc-code" class="teacher-textarea" rows="4">' + escText(teacherCodeEncode(teacher)) + '</textarea>' +
      '<div class="teacher-actions"><button class="sub-btn" id="btn-code-copy">設定コードをコピー</button>' +
      '<button class="main-btn" id="btn-code-apply">貼り付けた設定コードを反映</button></div>' +
      '<p class="teacher-note" id="tc-code-msg"></p></section>' +
      '<section class="teacher-card"><h2>設定リンク（子どもの端末へまとめて写す）</h2>' +
      '<p class="teacher-note">子どもの端末でこのQRコードを読むか、リンクを開くと、確認のあと設定が入ります。' +
      '先生の画面に入る必要はありません。先生の数字と子どもの記録は写りません。</p>' +
      '<div class="tlink-row"><div class="ak-qr" id="tlink-qr"></div>' +
      '<textarea id="tlink-url" class="teacher-textarea" rows="4" readonly></textarea></div></section>');
    bindTeacherShell();
    (function () {
      var url = teacherLinkUrl();
      document.getElementById('tlink-url').value = url;
      try {
        var qr = g.qrcode(0, 'M');
        qr.addData(url); qr.make();
        document.getElementById('tlink-qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
      } catch (e) { document.getElementById('tlink-qr').textContent = ''; }
    })();
    document.getElementById('btn-code-copy').onclick = function () {
      var ta = document.getElementById('tc-code');
      ta.value = teacherCodeEncode(teacher);
      ta.select();
      var msg = document.getElementById('tc-code-msg');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(function () {
          msg.textContent = 'コピーしました。';
        }, function () { msg.textContent = 'コピーできませんでした。手で選んでコピーしてください。'; });
      } else {
        msg.textContent = '手で選んでコピーしてください。';
      }
    };
    document.getElementById('btn-code-apply').onclick = function () {
      var res = teacherCodeDecode(document.getElementById('tc-code').value, teacher.pin);
      var msg = document.getElementById('tc-code-msg');
      if (res.error) { msg.textContent = '設定コードが正しくありません。'; return; }
      teacher = res.teacher;
      saveTeacher();
      msg.textContent = '設定を反映しました。';
    };
  }

  /* ---- 遷移 ---- */
  function render() {
    if (session && session.timer) { clearInterval(session.timer); session.timer = null; }
    document.querySelectorAll('.modal-wrap').forEach(function (el) { el.remove(); });
    var hash = location.hash || '#/';
    if (hash.indexOf('#k=') === 0) {
      var kraw = decodeURIComponent(hash.slice(3)).split('.');
      var code = akFromAscii(kraw[0]) || kraw[0];
      var knum = parseInt(kraw[1], 10);
      /* hashchangeを起こさずにURLだけ戻す（起こすと入力画面が消える） */
      history.replaceState(null, '', location.pathname + location.search + '#/');
      viewHome();
      inputAikotoba(code, knum >= 1 && knum <= 50 ? knum : null);
      return;
    }
    if (hash.indexOf('#s=') === 0) {
      var scode = decodeURIComponent(hash.slice(3));
      history.replaceState(null, '', location.pathname + location.search + '#/');
      viewHome();
      confirmTeacherLink(scode);
      return;
    }
    var parts = hash.replace(/^#\//, '').split('/');
    /* 先生の 画面は 大人むけ なので ルビを つけない（提示・印刷は その単元に あわせて つける） */
    autoRuby = parts[0] !== 'teacher';
    /* 先生の 画面では ルビを かくす（大きく 見せる・印刷する 所は のぞく：CSS） */
    document.body.classList.toggle('teacher-view', parts[0] === 'teacher');
    if (parts[0] === 'teacher') {
      /* 数字の 入力は「先生の がめん」の 長おしからだけ（URLを 打っても 出さない） */
      if (!teacherUnlocked) { history.replaceState(null, '', location.pathname + location.search + '#/'); viewHome(); return; }
      if (parts[1] === 'present') { viewPresent(); return; }
      viewTeacher(parts[1] || 'units'); return;
    }
    if (parts[0] === 'map') { viewRpgMap(); return; }
    if (parts[0] === 'island') { viewOwnIsland(); return; }
    if (parts[0] === 'medals') { viewMedals(); return; }
    if (parts[0] === 'hero') { heroSex = null; viewHeroSelect(); return; }
    if (parts[0] === 'unit') {
      var u = unitById(parts[1]);
      if (u && !isUnitOpen(u, teacher)) { viewRpgMap(); return; }
      if (u) {
        if (store.state.hero === null) { viewHeroSelect(); return; }
        autoRuby = u.id !== 'kokugo-10'; /* かん字の 学習では 読みを 自分で 考える */
        var mode = parts[2] || 'wakaru';
        if (mode === 'wakaru') { viewWakaru(u); return; }
        if (mode === 'tashikame') { viewBossIntro(u); return; }
        if (mode === 'yatte' || mode === 'renshu') { startSession(u, mode); return; }
      }
    }
    viewHome();
  }
  window.addEventListener('hashchange', function () { wakaruStep = 0; render(); });
  render();
})(typeof globalThis !== 'undefined' ? globalThis : this);
