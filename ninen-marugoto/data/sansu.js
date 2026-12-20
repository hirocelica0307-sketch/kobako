/* 算数17単元（啓林館「わくわく算数 2上・2下」教科書順）。
   単元データの形は設計書§7。idの並び順はあいことばの記録順なので変更不可。
   ready:true の単元だけ出題できる（段階3で算数17単元すべて追加）。
   問題の形：
     { text:'{漢字|かんじ}まじりの 問題文', choices:['…'], answer:正解のindex,
       hint:'ヒント', explain:'答えの説明',
       machigai:{ '選んだ選択肢の文字': 'そのまちがいへの ひと言' },
       visual:{type:'sakuranbo', a:47, b:8, split:[2,6]} （任意） }
   make(rng, level, mode) … rngは {int,range,pick,shuffle}、level 0〜3、
   modeは 'yatte'|'renshu'|'tashikame'。 */
(function (g) {
  'use strict';

  /* ---- 選択肢の 大きさの かたよりを なくす ----
     まちがいの 候補が「答え±1・±10」の ように 答えを はさむと、答えが いつも
     4つの まん中に なり、問題を 読まなくても 当てられて しまう。
     候補に 答えより 小さい ものと 大きい ものが 両方 あるときは、答えが
     4つの 中で 何番目に なるかを ランダムに し、足りない がわは 答えを
     少し ずらした ものを つくって おぎなう（「いちばん 長い」などの ように
     かたがわ だけの ときは、問題の 形 そのものなので さわらない）。 */
  var VAL_UNIT = { '時': 60, '分': 1, 'm': 1000, 'cm': 10, 'mm': 1, 'L': 1000, 'dL': 100, 'mL': 1 };
  function valueTokens(s) {
    var str = String(s);
    var t = str.match(/[0-9]+[^0-9]*/g);
    if (!t || t.join('') !== str) return null;
    return t.map(function (x) { var m = x.match(/^([0-9]+)(.*)$/); return { n: +m[1], u: m[2] }; });
  }
  function choiceValue(s) {
    var t = valueTokens(String(s).replace(/くらい$/, ''));
    if (!t) return null;
    if (t.length === 1) {
      return Object.prototype.hasOwnProperty.call(VAL_UNIT, t[0].u) ? t[0].n * VAL_UNIT[t[0].u] : t[0].n;
    }
    var v = 0;
    for (var i = 0; i < t.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(VAL_UNIT, t[i].u)) return null;
      v += t[i].n * VAL_UNIT[t[i].u];
    }
    return v;
  }
  function tokenOk(t, i) {
    var x = t[i], big = i > 0 ? t[i - 1].u : '';
    if (x.n < 1) return false;
    if (x.u === '時') return x.n <= 12 || (x.n <= 24 && t.length === 1);
    if (x.u === '分' && big === '時') return x.n <= 59;
    if (x.u === 'mm' && big === 'cm') return x.n <= 9;
    if (x.u === 'cm' && big === 'm') return x.n <= 99;
    if (x.u === 'dL' && big === 'L') return x.n <= 9;
    if (x.u === 'mL' && big) return x.n <= (big === 'dL' ? 99 : 999);
    if (x.u === 'つ') return x.n <= 9;  /* 「12つ」とは 言わない */
    return true;
  }
  /* 答えの 文字を dir（+1/-1）の 向きに k だん ずらす。できなければ null */
  function nudgeChoice(ans, dir, k) {
    if (typeof ans === 'number') {
      var steps = [1, 10, 2, 11, 3, 20, 9];
      var w = ans + dir * steps[(k - 1) % steps.length] * (k > steps.length ? 2 : 1);
      return w >= 0 ? w : null;
    }
    var t = valueTokens(ans);
    if (!t) return null;
    var last = t.length - 1, n = t[last].n;
    var step = n >= 10 && n % 10 === 0 ? 10 : (n >= 5 && n % 5 === 0 ? 5 : 1);
    var tries = [[last, dir * step * k]];
    if (step > 1) tries.push([last, dir * k]);
    if (last > 0) tries.push([0, dir * k]);
    for (var i = 0; i < tries.length; i++) {
      var c = t.map(function (x) { return { n: x.n, u: x.u }; });
      c[tries[i][0]].n += tries[i][1];
      if (c.every(function (x, j) { return tokenOk(c, j); })) {
        return c.map(function (x) { return x.n + x.u; }).join('');
      }
    }
    return null;
  }
  /* cands: [{c: 選択肢, m: ひと言}]（だいじな まちがい から じゅんに）。
     そろえられない ときは null */
  function balancedWrongs(rng, answer, cands, accept) {
    /* 「〜くらい」（見当）は 近い 数を 足すと 答えが 2つに なるので さわらない */
    if (/くらい$/.test(String(answer))) return null;
    var av = choiceValue(answer);
    if (av === null) return null;
    var low = [], high = [], seen = {};
    seen[String(answer)] = 1;
    for (var i = 0; i < cands.length; i++) {
      if (String(cands[i].c) === String(answer)) continue;
      var v = choiceValue(cands[i].c);
      if (v === null || v === av) return null; /* 書き方が ちがう・同じ 大きさ → さわらない */
      if (seen[String(cands[i].c)]) continue;
      seen[String(cands[i].c)] = 1;
      (v < av ? low : high).push(cands[i]);
    }
    if (!low.length || !high.length) return null;
    [[low, -1], [high, 1]].forEach(function (side) {
      for (var k = 1; side[0].length < 3 && k <= 12; k++) {
        var w = nudgeChoice(answer, side[1], k);
        if (w === null || seen[String(w)] || (accept && !accept(w))) continue;
        var wv = choiceValue(w);
        if (wv === null || (side[1] < 0 ? wv >= av : wv <= av)) continue;
        seen[String(w)] = 1;
        side[0].push({ c: w, m: '' });
      }
    });
    var lo = Math.max(0, 3 - high.length), hi = Math.min(3, low.length);
    var r = lo + rng.int(hi - lo + 1);
    return unHub(answer, low.slice(0, r).concat(high.slice(0, 3 - r)), accept);
  }
  /* 2つの 選択肢の 文字の かさなり（0〜1） */
  function choiceSim(a, b) {
    var A = Array.from(String(a)), B = Array.from(String(b)), cnt = {}, m = 0;
    A.forEach(function (c) { cnt[c] = (cnt[c] || 0) + 1; });
    B.forEach(function (c) { if (cnt[c] > 0) { m++; cnt[c]--; } });
    return m / Math.max(A.length, B.length);
  }
  /* 答えだけが ほかの 3つ ぜんぶに にて いる（81 と 71・91・82 など）か */
  function isHub(answer, list) {
    var all = [answer].concat(list);
    var sc = all.map(function (x, i) {
      return all.reduce(function (s, y, j) { return j === i ? s : s + choiceSim(x, y); }, 0);
    });
    var mx = Math.max.apply(null, sc);
    return sc[0] === mx && sc.filter(function (x) { return x === mx; }).length === 1;
  }
  /* 誤答が みんな「答えを 少し ずらした もの」だと、いちばん にて いる ものを
     えらぶだけで 当たって しまう。そのときは 誤答の 1つを、べつの 誤答を
     ずらした ものに かえる（大きい・小さいの がわは そのまま）。 */
  /* 文字の 選択肢の きざみ（さいごの 数が 10・5・1 の どれの まとまりか） */
  function choiceGrain(x) {
    var t = typeof x === 'number' ? null : valueTokens(x);
    if (!t) return 1;
    var n = t[t.length - 1].n;
    return n % 10 === 0 ? 10 : n % 5 === 0 ? 5 : 1;
  }
  function unHub(answer, wrongs, accept) {
    var list = wrongs.map(function (x) { return x.c; });
    if (!isHub(answer, list)) return wrongs;
    var av = choiceValue(answer), grain = Math.min(5, choiceGrain(answer));
    /* かえるのは、ひと言の ない おぎないから。なければ うしろ（だいじで ない）から */
    var order = wrongs.map(function (_, i) { return i; }).sort(function (a, b) {
      return (wrongs[a].m ? 1 : 0) - (wrongs[b].m ? 1 : 0) || b - a;
    });
    for (var oi = 0; oi < order.length; oi++) {
      var i = order[oi], side = choiceValue(wrongs[i].c) < av ? -1 : 1;
      for (var j = 0; j < wrongs.length; j++) {
        if (j === i) continue;
        for (var k = 1; k <= 4; k++) {
          for (var d = 0; d < 2; d++) {
            var c = nudgeChoice(wrongs[j].c, d === 0 ? side : -side, k);
            if (c === null || (accept && !accept(c)) || choiceGrain(c) < grain) continue;
            var cv = choiceValue(c);
            if (cv === null || cv === av || (side < 0 ? cv > av : cv < av)) continue;
            /* 書き方が ちがっても 同じ 大きさ（1L2dL と 12dL）は だめ */
            if (list.some(function (x) { return choiceValue(x) === cv; })) continue;
            var next = list.slice(); next[i] = c;
            if (!isHub(answer, next)) {
              var out = wrongs.slice(); out[i] = { c: c, m: '' };
              return out;
            }
          }
        }
      }
    }
    return wrongs;
  }

  function uniqChoices(rng, answer, wrongs, accept) {
    /* accept: おぎなう 数の 条件（例：その だんの 答えに ならない 数） */
    var seen = {}, out = [answer];
    seen[String(answer)] = 1;
    var cands = [];
    wrongs.forEach(function (w) {
      if (w === null || w === undefined) return;
      if (typeof w === 'number' && (w < 0 || w > 200)) return;
      if (!seen[String(w)]) { seen[String(w)] = 1; out.push(w); cands.push({ c: w, m: '' }); }
    });
    var bal = balancedWrongs(rng, answer, cands, accept);
    if (bal) {
      out = [answer].concat(bal.map(function (x) { return x.c; }));
    } else {
      var d = 1;
      while (out.length < 4) {
        [answer + d, answer - d, answer + 10 * d].forEach(function (w) {
          if (out.length < 4 && w >= 0 && !seen[String(w)] && (!accept || accept(w))) { seen[String(w)] = 1; out.push(w); }
        });
        d++;
      }
    }
    out = rng.shuffle(out.slice(0, 4));
    return { choices: out.map(String), answer: out.indexOf(answer) };
  }

  /* 九九の ひょうの ます目の しき：左・上・りょうほうが 1つ ずれた 3つ（2×2の ます）。
     答えだけが ほかの 3つに にて いる 形に ならない。 */
  function kukuCellWrongs(rng, a, b) {
    var da = a >= 9 ? -1 : a <= 1 ? 1 : (rng.int(2) ? 1 : -1);
    var db = b >= 9 ? -1 : b <= 1 ? 1 : (rng.int(2) ? 1 : -1);
    return [
      [a + '×' + (b + db), '上の 数は ' + b + 'です。かける数を たしかめましょう。'],
      [(a + da) + '×' + b, '左の 数は ' + a + 'です。かけられる数を たしかめましょう。'],
      [(a + da) + '×' + (b + db), '左の 数も 上の 数も ずれて います。左が ' + a + '、上が ' + b + 'です。']
    ];
  }

  /* ---- 上2 たし算と ひき算（見本単元） ---- */
  var WORDS_ADD = [
    { text: 'あめが {a}こ あります。{b}こ もらいました。あわせて 何こに なりましたか。', unit: 'こ' },
    { text: 'おりがみを {a}まい もって います。{b}まい 買いました。ぜんぶで 何まいに なりましたか。', unit: 'まい' },
    { text: 'こうえんに 子どもが {a}人 います。{b}人 きました。みんなで 何人に なりましたか。', unit: '人' }
  ];
  var WORDS_SUB = [
    { text: 'あめが {a}こ あります。{b}こ たべました。のこりは 何こですか。', unit: 'こ' },
    { text: 'シールが {a}まい あります。{b}まい つかいました。のこりは 何まいですか。', unit: 'まい' },
    { text: '本が {a}さつ あります。{b}さつ かしました。のこりは 何さつですか。', unit: 'さつ' }
  ];

  function makeSansu02(rng, level, mode) {
    var kind = rng.int(level >= 2 ? 4 : 3); /* 0計算 1さくらんぼ 2文章題 3工夫 */
    var a, b, ans, carry, q;
    if (kind === 1) {
      /* さくらんぼ計算の穴埋め：くり上がり／くり下がり */
      if (rng.int(2) === 0) {
        a = rng.range(21, 89); var ones = a % 10; if (ones === 0) a += 1, ones = 1;
        b = rng.range(11 - ones, 9); if (b < 2) b = 9;
        var need = 10 - ones, rest = b - need;
        ans = rest;
        q = uniqChoices(rng, ans, [need, b - 1, rest + 1, rest - 1]);
        return {
          text: a + ' ＋ ' + b + ' の さくらんぼ計算です。' + b + 'を ' + need + 'と □に 分けます。□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: a + 'に あと 何こ たすと きりの よい 数に なるかな。',
          explain: a + 'は あと ' + need + 'で ' + (a + need) + 'に なります。だから ' + b + 'を ' + need + 'と ' + rest + 'に 分けます。' + a + '＋' + b + '＝' + (a + b) + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [need, 'それは ' + a + 'を きりの よい 数に する 分です。□は のこりの 分ですよ。']
          ]),
          visual: { type: 'sakuranbo', a: a, b: b, split: [need, null] },
          tool: { type: 'numjump', start: a }
        };
      } else {
        a = rng.range(31, 95); var o2 = a % 10;
        b = rng.range(o2 + 1, 9); if (b <= o2) b = 9;
        var rest2 = b - o2;
        ans = rest2;
        q = uniqChoices(rng, ans, [o2, b - 1, rest2 + 1, rest2 - 1]);
        return {
          text: a + ' － ' + b + ' の さくらんぼ計算です。' + b + 'を ' + o2 + 'と □に 分けます。□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: 'まず ' + a + 'から ' + o2 + 'を ひくと きりの よい 数に なります。',
          explain: a + '－' + o2 + '＝' + (a - o2) + 'に してから、のこりの ' + rest2 + 'を ひきます。' + a + '－' + b + '＝' + (a - b) + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [o2, 'それは 先に ひく 分です。□は あとから ひく のこりの 分ですよ。']
          ]),
          visual: { type: 'sakuranbo', a: a, b: b, split: [o2, null], sub: true },
          tool: { type: 'numjump', start: a }
        };
      }
    }
    if (kind === 3) {
      /* 計算の工夫：きりのよい数に近い数を先に */
      var base = rng.pick([29, 39, 49, 59, 69, 79, 89, 98, 99]);
      b = rng.range(12, 38);
      ans = base + b;
      q = uniqChoices(rng, ans, [ans - 10, ans + 10, ans - 1, ans + 1]);
      return {
        text: base + ' ＋ ' + b + ' ＝ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: base + 'は ' + (base + (base % 10 === 9 ? 1 : 2)) + 'に 近い 数です。先に きりの よい 数で 計算して みましょう。',
        explain: base + '＋' + b + '＝' + ans + 'です。きりの よい 数に してから あとで 直すと かんたんです。',
        machigai: makeMachigai(q.choices, ans, [
          [ans - 10, '10の まとまりを 1つ わすれて いないかな。'],
          [ans + 10, '10の まとまりが 1つ 多く なって いないかな。']
        ]),
        tool: { type: 'numjump', start: base }
      };
    }
    /* 計算・文章題 */
    var add = rng.int(2) === 0;
    if (level === 0) {
      a = rng.range(12, 88);
      if (add) { b = rng.range(1, 9 - (a % 10) > 0 ? 9 - (a % 10) : 1); if ((a % 10) + b > 9) b = 1; }
      else { b = rng.range(1, Math.max(1, a % 10)); }
      carry = false;
    } else {
      a = rng.range(15, 92);
      if (add) { var o = a % 10; b = o === 0 ? rng.range(2, 9) : rng.range(Math.max(2, 11 - o), 9); carry = o + b >= 10; }
      else { var o3 = a % 10; b = rng.range(o3 + 1 > 9 ? 2 : o3 + 1, 9); if (b <= o3) b = 9; carry = b > o3; }
    }
    ans = add ? a + b : a - b;
    var wrongs = add
      ? [carry ? ans - 10 : ans + 10, ans + 1, ans - 1, a + (b + 1)]
      : [carry ? ans + 10 : ans - 10, ans + 1, ans - 1, a - (b + 1)];
    q = uniqChoices(rng, ans, wrongs);
    var machi = makeMachigai(q.choices, ans, add
      ? [[ans - 10, 'くり上がりの 10を わすれて いないかな。一の くらいが 10を こえたら、十の くらいに 1つ ふえます。'],
         [ans + 1, '1つ 多く 数えて いないかな。もう いちど ゆっくり 数えて みましょう。'],
         [ans - 1, '1つ 少なく 数えて いないかな。']]
      : [[ans + 10, 'くり下がりを わすれて いないかな。十の くらいから 1つ かりるので、十の くらいは 1つ へります。'],
         [ans + 1, '1つ 多く のこして いないかな。'],
         [ans - 1, '1つ 多く ひいて いないかな。']]);
    if (kind === 2) {
      var w = rng.pick(add ? WORDS_ADD : WORDS_SUB);
      var text = w.text.replace('{a}', a).replace('{b}', b);
      return {
        text: text,
        choices: q.choices.map(function (c) { return c + w.unit; }),
        answer: q.answer,
        hint: add ? 'あわせる ので たし算です。' + a + '＋' + b + 'を 計算しましょう。'
                  : 'のこりを きく ので ひき算です。' + a + '－' + b + 'を 計算しましょう。',
        explain: (add ? a + '＋' + b : a + '－' + b) + '＝' + ans + 'で、答えは ' + ans + w.unit + 'です。',
        machigai: remapMachigai(machi, w.unit),
        tool: { type: 'numjump', start: a }
      };
    }
    return {
      text: a + (add ? ' ＋ ' : ' － ') + b + ' ＝ □　□に 入る 数は どれですか。',
      choices: q.choices, answer: q.answer,
      hint: add ? (carry ? a + 'に あと ' + (10 - (a % 10)) + 'たすと きりの よい 数に なります。さくらんぼ計算で やって みましょう。'
                          : '十の くらいと 一の くらいに 分けて 計算して みましょう。')
                : (carry ? 'まず ' + (a % 10) + 'を ひいて きりの よい 数に してから、のこりを ひきましょう。'
                         : '十の くらいと 一の くらいに 分けて 計算して みましょう。'),
      explain: a + (add ? '＋' : '－') + b + '＝' + ans + 'です。',
      machigai: machi,
      tool: { type: 'numjump', start: a }
    };
  }
  function makeMachigai(choices, ans, pairs) {
    var m = {};
    pairs.forEach(function (p) {
      if (p[0] !== ans && choices.indexOf(String(p[0])) >= 0) m[String(p[0])] = p[1];
    });
    return m;
  }
  function remapMachigai(m, unit) {
    var out = {};
    Object.keys(m).forEach(function (k) { out[k + unit] = m[k]; });
    return out;
  }


  /* ---- 共通：文字の選択肢 ---- */
  /* 「1dL」に「1mL」（数は 同じで たんいが ちがう）が あると、答えだけが
     ほかの 選択肢と 数も たんいも にて しまう。もう1つの まちがい（2dL）にも
     同じ たんいちがい（2mL）を つけて、どれが 答えか 形で わからないように する */
  function pairUnitTwin(answer, wrongs) {
    /* twin：答えを「たんいだけ かえた」「10ばい・10分の1に した」まちがい。
       同じ かえ方を もう1つの まちがいにも して、答えだけが まん中に ならないように */
    var at = valueTokens(answer);
    if (!at || wrongs.length < 3) return wrongs;
    var units = function (t) { return t.map(function (x) { return x.u; }).join('|'); };
    var nums = function (t) { return t.map(function (x) { return x.n; }).join('|'); };
    var twin = -1, kind = null;
    wrongs.forEach(function (w, i) {
      var wt = valueTokens(w.c);
      if (twin >= 0 || !wt || wt.length !== at.length) return;
      if (nums(wt) === nums(at) && units(wt) !== units(at)) { twin = i; kind = 'unit'; }
      else if (units(wt) === units(at) && wt.length === 1) {
        if (wt[0].n === at[0].n * 10) { twin = i; kind = 'x10'; }
        else if (wt[0].n === at[0].n * 100) { twin = i; kind = 'x100'; }
        else if (wt[0].n * 10 === at[0].n) { twin = i; kind = 'd10'; }
      }
    });
    if (twin < 0) return wrongs;
    var tt = valueTokens(wrongs[twin].c), other = -1;
    wrongs.forEach(function (w, i) {
      var wt = valueTokens(w.c);
      if (other >= 0 || i === twin || !wt || wt.length !== at.length || units(wt) !== units(at)) return;
      if (kind === 'd10' && wt[0].n % 10 !== 0) return;
      other = i;
    });
    if (other < 0) return wrongs;
    var ot = valueTokens(wrongs[other].c);
    var made = ot.map(function (x, i) {
      if (kind === 'unit') return x.n + tt[i].u;
      return (kind === 'x10' ? x.n * 10 : kind === 'x100' ? x.n * 100 : x.n / 10) + x.u;
    }).join('');
    var mv = choiceValue(made);
    if (made === answer || mv === null || mv === choiceValue(answer) ||
        wrongs.some(function (w) { return w.c === made || choiceValue(w.c) === mv; })) return wrongs;
    var drop = [0, 1, 2].filter(function (i) { return i !== twin && i !== other; })[0];
    var out = wrongs.slice();
    out[drop] = { c: made, m: wrongs[twin].m };
    return out;
  }
  function uniqStrChoices(rng, answer, wrongPairs) {
    /* wrongPairs: [[選択肢, ひと言], ...]。2年では 小数を あつかわないので、
       答えが 小数で ない ときは 小数の まちがい（0.2m など）は 出さない */
    var cands = wrongPairs.filter(function (pr) {
      return pr && pr[0] && (String(answer).indexOf('.') >= 0 || String(pr[0]).indexOf('.') < 0);
    }).map(function (pr) { return { c: pr[0], m: pr[1] }; });
    var seen = {}, wrongs = [];
    seen[answer] = 1;
    var bal = balancedWrongs(rng, answer, cands);
    if (bal) wrongs = bal;
    else {
      cands.forEach(function (x) {
        if (seen[x.c] || wrongs.length >= 3) return;
        seen[x.c] = 1; wrongs.push(x);
      });
    }
    /* 3つに 足りない ときは、答えを 少し ずらした ものを たす */
    for (var k = 1; wrongs.length < 3 && k <= 12; k++) {
      [1, -1].forEach(function (dir) {
        if (wrongs.length >= 3) return;
        var w = nudgeChoice(answer, dir, k);
        if (w === null || w === answer || wrongs.some(function (x) { return x.c === w; })) return;
        wrongs.push({ c: w, m: '' });
      });
    }
    wrongs = pairUnitTwin(answer, wrongs);
    var machi = {};
    wrongs.forEach(function (x) { if (x.m) machi[x.c] = x.m; });
    var shuffled = rng.shuffle([answer].concat(wrongs.map(function (x) { return x.c; })));
    /* 図の「ア・イ・ウ・エ」を えらぶ ときは、ボタンも ア→エの じゅんに ならべる */
    if (shuffled.every(function (c) { return /^[アイウエオ]$/.test(c); })) shuffled.sort();
    return { choices: shuffled, answer: shuffled.indexOf(answer), machigai: machi };
  }
  /* 答えが もともと 2つ（3つ）しか ない 問題の 選択肢。わざと 4つに ふやさず、
     ならびも「ごぜん・ごご」「＞・＜」のように いつも 同じに する */
  function fewChoices(list, answer, machigai) {
    return { choices: list.slice(), answer: list.indexOf(answer), machigai: machigai || {} };
  }
  function machiOf() { /* machiOf(選択肢, ひと言, 選択肢, ひと言, ...) */
    var m = {};
    for (var i = 0; i + 1 < arguments.length; i += 2) m[arguments[i]] = arguments[i + 1];
    return m;
  }
  /* 考える どうぐ（画面の 右に 出す。tashikame では 出さない）を 問題に つける */
  function withTool(make, pick) {
    return function (rng, level, mode, group) {
      var q = make(rng, level, mode, group);
      var t = q && q.check ? pick(q.check, q) : null;
      if (t) q.tool = t;
      return q;
    };
  }
  /* かけ算：図の ない 問題に、●を ならべる どうぐ（読み方・きまりを ことばで えらぶ 問題には 出さない） */
  function kakeTool(c, q) {
    if (q.visual && q.visual.type !== 'blocks') return null;
    if (/^(yomi|yomi-expr|rule)$/.test(c.form || '')) return null;
    var a = c.a || c.n, b = c.b || c.m;
    if (!a || !b || a > 10 || b > 10) return null;
    var fillA = /^fill-a/.test(c.form || '');
    return { type: 'array', a: fillA ? 1 : a, b: c.form === 'fill-a' ? b : 1 };
  }
  /* かけ算の きまり：入れかえ・1ふえる・文章題で、●を ならべかえて たしかめる */
  function kake13Tool(c) {
    var a = c.a, b = c.b;
    if (!a || !b || a > 10 || b > 10) return null;
    if (c.kind === 'kake-exchange' || (c.kind === 'kake-increase' && c.form !== 'rule')) return { type: 'array', a: a, b: b };
    if (c.kind === 'kake-word') return { type: 'array', a: a, b: 1 };
    return null;
  }
  /* 大きい 数：100・10・1（1000・100・10・1）の ブロック */
  function kazuTool(big) {
    return function (c) {
      var t = { type: 'placeblocks', big: big, n: 0 };
      /* くらい取りの 表は 答えの 数字が そのまま 見えるので、ブロックで 自分で 作る */
      if (c.kind === 'kazu-compose') { t.hideVisual = true; return t; }
      if (c.kind === 'kazu-bundle') return t;
      if (c.kind === 'kazu-shift' || c.kind === 'kazu-howmany') { t.n = c.n; t.hideVisual = true; return t; }
      if (c.kind === 'kazu-calc' || c.kind === 'kazu-word') { t.n = c.a; return t; }
      return null;
    };
  }
  /* 長さ：ものさし（mm）・まきじゃく（cm）の 上で のばせる テープ */
  function lenTool(c) {
    if (c.kind === 'len-calc') return { type: 'nagasa', unit: 'mm', start: c.aMm };
    if (/^len-(mm-cm|cmmm-mm|cm-mm)$/.test(c.kind)) return { type: 'nagasa', unit: 'mm', start: 0 };
    return null;
  }
  function mTool(c) {
    if (c.kind === 'm-calc' || c.kind === 'm-word') return { type: 'nagasa', unit: 'cm', start: c.aCm };
    if (c.kind === 'm-fill') return { type: 'nagasa', unit: 'cm', start: c.cm };
    if (c.kind === 'm-convert') return { type: 'nagasa', unit: 'cm', start: 0 };
    return null;
  }
  function timeStr(h, m) { return h + '時' + (m === 0 ? '' : m + '分'); }
  function addMinutes(h, m, d) {
    var t = ((h % 12) * 60 + m + d) % 720;
    if (t < 0) t += 720;
    var hh = Math.floor(t / 60); if (hh === 0) hh = 12;
    return { h: hh, m: t % 60 };
  }

  /* ---- 上3 時こくと 時間 ---- */
  function makeSansu03(rng, level, mode) {
    var kind = rng.int(5);
    var h, m, q, ans, t;
    if (kind === 0) {
      /* 時計を読む */
      h = rng.range(1, 12);
      m = level === 0 ? rng.pick([0, 30]) :
          level === 1 ? rng.pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]) :
          rng.range(0, 59);
      ans = timeStr(h, m);
      var swapH = m === 0 ? 12 : Math.round(m / 5) || 12;
      q = uniqStrChoices(rng, ans, [
        [timeStr(swapH, (h % 12) * 5), 'はりを はんたいに 読んで いないかな。みじかい はりが 何時、ながい はりが 何分です。'],
        [timeStr(h, Math.round(m / 5)), 'ながい はりの 数字を そのまま 分に して いないかな。数字の 1つ分は 5分です。'],
        [timeStr(h === 12 ? 1 : h + 1, m), 'みじかい はりは、つぎの 数字に まだ とどいて いないよ。'],
        [timeStr(h, (m + 5) % 60), 'ながい はりは 12から 数えて 読むよ。1目もりで 1分です。'],
        [timeStr(h, (m + 55) % 60), 'ながい はりは 12から 数えて 読むよ。1目もりで 1分です。']
      ]);
      return {
        text: '時計は 何時 何分を あらわして いますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'みじかい はりが 何時、ながい はりが 何分です。ながい はりは 12から 数えます。',
        explain: 'みじかい はりは ' + h + 'の 近く、ながい はりは ' + m + '分を さして いるので、' + ans + 'です。',
        visual: { type: 'clock', h: h, m: m },
        check: { kind: 'clock-read', h: h, m: m }
      };
    }
    if (kind === 1) {
      /* ○分あと・○分まえ */
      h = rng.range(1, 11);
      m = level <= 1 ? rng.pick([0, 10, 20, 30, 40, 50]) : rng.pick([15, 25, 35, 40, 45, 50]);
      var d = rng.pick(level <= 1 ? [10, 20, 30] : [20, 30, 40, 45, 50]);
      var after = rng.int(2) === 0;
      t = addMinutes(h, m, after ? d : -d);
      ans = timeStr(t.h, t.m);
      var tWrong1 = addMinutes(h, m, after ? -d : d);
      var tWrong2 = addMinutes(h, m, after ? d + 10 : -(d + 10));
      q = uniqStrChoices(rng, ans, [
        [timeStr(tWrong1.h, tWrong1.m), (after ? 'あと' : 'まえ') + 'なので、時間は ' + (after ? 'すすみます' : 'もどります') + 'よ。'],
        [timeStr(tWrong2.h, tWrong2.m), d + '分だけ ' + (after ? 'すすめて' : 'もどして') + ' 数えましょう。60分で 1時間に なります。'],
        [timeStr(h, (m + (after ? d : -d) + 60) % 60), '分が 60を こえたら（たりなくなったら）、時も かわりますよ。'],
        [timeStr(t.h === 12 ? 1 : t.h + 1, t.m), '60分は 1時間です。分を 数えてから 時を たしかめましょう。'],
        [timeStr(t.h === 1 ? 12 : t.h - 1, t.m), '60分は 1時間です。分を 数えてから 時を たしかめましょう。']
      ]);
      return {
        text: timeStr(h, m) + 'の ' + d + '分' + (after ? 'あと' : 'まえ') + 'は 何時 何分ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'ながい はりを ' + d + '分ぶん ' + (after ? 'すすめて' : 'もどして') + ' 考えましょう。60分で 1時間です。',
        explain: timeStr(h, m) + 'から ' + d + '分' + (after ? 'すすむと' : 'もどると') + '、' + ans + 'に なります。',
        visual: { type: 'clock', h: h, m: m },
        /* うごかせる 時計（やってみる・れんしゅう）。はじめの 時こくから うごかして 考える */
        tool: { type: 'clock', h: h, m: m },
        check: { kind: 'clock-shift', h: h, m: m, d: after ? d : -d }
      };
    }
    if (kind === 2) {
      /* 時間の長さ（何分間） */
      h = rng.range(1, 10);
      m = level <= 1 ? rng.pick([0, 10, 20, 30]) : rng.pick([30, 40, 45, 50]);
      var dur = rng.pick(level <= 1 ? [20, 30, 40, 50] : [25, 30, 35, 40, 45, 50]);
      t = addMinutes(h, m, dur);
      ans = dur + '分間';
      q = uniqStrChoices(rng, ans, [
        [(60 - dur) + '分間', '時計の のこりの 分では ないよ。はじめから おわりまで 数えましょう。'],
        [(dur + 10) + '分間', 'ながい はりが すすんだ 目もりを 数えましょう。1目もりで 1分です。'],
        [(dur - 10) + '分間', 'ながい はりが すすんだ 目もりを 数えましょう。1目もりで 1分です。'],
        [(dur + 5) + '分間', '数字の 1つ分は 5分です。5ずつ 数えて たしかめましょう。']
      ]);
      return {
        text: timeStr(h, m) + 'から ' + timeStr(t.h, t.m) + 'までは 何分間ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'ながい はりが 何目もり すすんだか 数えましょう。60分で 1時間です。',
        explain: timeStr(h, m) + 'から ' + timeStr(t.h, t.m) + 'までは ' + dur + '分間です。',
        tool: { type: 'clock', h: h, m: m },
        check: { kind: 'clock-duration', h: h, m: m, h2: t.h, m2: t.m }
      };
    }
    if (kind === 3) {
      /* ごぜん・ごご、1日＝24時間 */
      var sub = rng.int(3);
      if (sub === 0) {
        h = rng.range(1, 11);
        ans = (h + 12) + '時';
        q = uniqStrChoices(rng, ans, [
          [h + '時', 'ごごは、ごぜんの 12時に 12を たして あらわす ことが あります。'],
          [(h + 10) + '時', 'ごご ' + h + '時は、12＋' + h + 'で 考えましょう。'],
          [(h + 12) + '分', '答えは 時で あらわします。']
        ]);
        return {
          text: 'ごご ' + h + '時は、0時から 数えて 何時と あらわしますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'ごぜん 12時（お昼）の あとは、12に たして 数えます。',
          explain: 'ごご ' + h + '時は 12＋' + h + '＝' + (h + 12) + 'で、' + (h + 12) + '時と あらわします。',
          check: { kind: 'clock-pm', h: h }
        };
      }
      if (sub === 1) {
        ans = '24時間';
        q = uniqStrChoices(rng, ans, [
          ['12時間', '時計の はりは 1日に 2回 まわります。ごぜんと ごごを あわせましょう。'],
          ['60時間', '60は 1時間の 分の 数です。1日は ごぜん12時間と ごご12時間です。'],
          ['10時間', 'ごぜん12時間と ごご12時間を あわせて 考えましょう。']
        ]);
        return {
          text: '1日は 何時間ですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'ごぜんは 12時間、ごごも 12時間です。',
          explain: 'ごぜん12時間＋ごご12時間＝24時間で、1日は 24時間です。',
          check: { kind: 'clock-day' }
        };
      }
      h = rng.pick([7, 8, 9, 10, 11]);
      ans = 'ごぜん ' + h + '時';
      /* ごぜんか ごごかを えらぶだけなので、選択肢は 2つ */
      q = fewChoices(['ごぜん ' + h + '時', 'ごご ' + h + '時'], ans,
        machiOf('ごご ' + h + '時', '朝の ' + h + '時は お昼より まえなので ごぜんです。'));
      return {
        text: '朝の ' + h + '時は、ごぜんと ごごの どちらですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'お昼（12時）より まえが ごぜん、あとが ごごです。',
        explain: '朝の ' + h + '時は お昼より まえなので、ごぜん ' + h + '時です。',
        check: { kind: 'clock-am', h: h }
      };
    }
    /* kind 4 生活の文章題 */
    var scenes = [
      { text: '学校を {t}に 出て、{d}分 あるいて 家に つきました。家に ついたのは 何時 何分ですか。' },
      { text: '本を {t}から {d}分間 読みました。読みおわったのは 何時 何分ですか。' },
      { text: '公園で {t}から {d}分間 あそびました。あそびおわったのは 何時 何分ですか。' }
    ];
    var sc = rng.pick(scenes);
    h = rng.range(2, 5);
    m = rng.pick(level <= 1 ? [0, 10, 20, 30] : [25, 35, 40, 45, 50]);
    var d2 = rng.pick([20, 30, 40, 50]);
    t = addMinutes(h, m, d2);
    ans = timeStr(t.h, t.m);
    var tw = addMinutes(h, m, -d2);
    q = uniqStrChoices(rng, ans, [
      [timeStr(tw.h, tw.m), '時間は すすみます。' + d2 + '分あとを 考えましょう。'],
      [timeStr(h, (m + d2) % 60), '分が 60を こえたら、時も 1つ ふえますよ。'],
      [timeStr(t.h, (t.m + 10) % 60), d2 + '分だけ すすめて 数えましょう。'],
      [timeStr(t.h === 12 ? 1 : t.h + 1, t.m), '60分は 1時間です。']
    ]);
    return {
      text: sc.text.replace('{t}', timeStr(h, m)).replace('{d}', d2),
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: timeStr(h, m) + 'の ' + d2 + '分あとを 考えましょう。60分で 1時間です。',
      explain: timeStr(h, m) + 'から ' + d2 + '分たつと、' + ans + 'に なります。',
      tool: { type: 'clock', h: h, m: m },
      check: { kind: 'clock-shift', h: h, m: m, d: d2 }
    };
  }

  /* ---- 上4 長さ ---- */
  function lenStr(mm) {
    var cm = Math.floor(mm / 10), r = mm % 10;
    if (cm === 0) return r + 'mm';
    return cm + 'cm' + (r ? r + 'mm' : '');
  }
  function makeSansu04(rng, level, mode) {
    var kind = rng.int(5);
    var q, ans, a, b;
    if (kind === 0) {
      /* ものさしを読む */
      var startCm = level >= 2 && rng.int(2) === 0 ? rng.range(1, 4) : 0;
      var lenMm = level === 0 ? rng.range(3, 12) * 10 :
                  level === 1 ? rng.range(25, 125) :
                  rng.range(35, 115);
      if (startCm * 10 + lenMm > 150) lenMm = 150 - startCm * 10;
      var endMm = startCm * 10 + lenMm;
      ans = lenStr(lenMm);
      q = uniqStrChoices(rng, ans, [
        startCm ? [lenStr(endMm), 'はしの 目もりを そのまま 読んで いないかな。はじめの 目もりの 分を ひきましょう。'] : null,
        [lenStr(lenMm + 10), 'cmの 目もりを 数えましょう。太い 線が cmです。'],
        [lenStr(Math.max(10, lenMm - 10)), 'cmの 目もりを 数えましょう。太い 線が cmです。'],
        [lenStr(lenMm + 1), '小さい 目もりは mmです。1目もりで 1mmです。'],
        [lenStr(Math.max(1, lenMm - 1)), '小さい 目もりは mmです。1目もりで 1mmです。']
      ].filter(Boolean));
      return {
        text: 'ものさしで はかった リボンの 長さは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '0の 目もりに はしが あって いるか たしかめて、cmと mmを 読みましょう。',
        explain: 'リボンの 長さは ' + ans + 'です。1cmは 10mmです。',
        visual: { type: 'ruler', startMm: startCm * 10, lenMm: lenMm, maxCm: 15, label: 'リボン' },
        check: { kind: 'len-ruler', startMm: startCm * 10, lenMm: lenMm }
      };
    }
    if (kind === 1) {
      /* 単位の換算 */
      var sub = rng.int(3);
      if (sub === 0) {
        a = rng.range(2, 15); ans = (a * 10) + 'mm';
        q = uniqStrChoices(rng, ans, [
          [a + 'mm', '1cmは 10mmです。数字は 10こ分に なります。'],
          [(a * 10 + 10) + 'mm', '1cm＝10mmで 数えましょう。'],
          [(a * 10 - 10) + 'mm', '1cm＝10mmで 数えましょう。']
        ]);
        return { text: a + 'cmは 何mmですか。', choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '1cmは 10mmです。', explain: a + 'cmは ' + a + '×10＝' + (a * 10) + 'で、' + ans + 'です。',
          check: { kind: 'len-cm-mm', cm: a } };
      }
      if (sub === 1) {
        a = rng.range(2, 14); b = rng.range(1, 9);
        ans = lenStr(a * 10 + b);
        q = uniqStrChoices(rng, ans, [
          [b + 'cm' + a + 'mm', 'cmと mmの 数字が はんたいに なって いないかな。'],
          [lenStr(a * 10 + b + 10), '10mmで 1cmに なります。'],
          [lenStr(a * 10 + b - 10), '10mmで 1cmに なります。'],
          [lenStr(a * 10 + b + 20), '10mmで 1cmに なります。']
        ]);
        return { text: (a * 10 + b) + 'mmは 何cm 何mmですか。', choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '10mmで 1cmに なります。', explain: (a * 10 + b) + 'mmは ' + ans + 'です。',
          check: { kind: 'len-mm-cm', mm: a * 10 + b } };
      }
      a = rng.range(3, 12); b = rng.range(1, 9);
      ans = (a * 10 + b) + 'mm';
      q = uniqStrChoices(rng, ans, [
        [(a + b) + 'mm', 'cmの 分は 10こ分にしてから mmを たしましょう。'],
        [(a * 10 + b + 10) + 'mm', '1cm＝10mmで 数えましょう。'],
        [(a * 10 + b - 10) + 'mm', '1cm＝10mmで 数えましょう。']
      ]);
      return { text: a + 'cm' + b + 'mmは 何mmですか。', choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: a + 'cmは ' + (a * 10) + 'mmです。あと ' + b + 'mmを たしましょう。',
        explain: a + 'cm' + b + 'mmは ' + (a * 10) + '＋' + b + '＝' + (a * 10 + b) + 'で、' + ans + 'です。',
        check: { kind: 'len-cmmm-mm', cm: a, mm: b } };
    }
    if (kind === 2) {
      /* 長さの計算 */
      var add = rng.int(2) === 0;
      if (level <= 1) {
        a = rng.range(6, 28) * 10; b = rng.range(3, 18) * 10;
        if (!add && b >= a) { var tmp = a; a = b + 40; }
      } else {
        a = rng.range(65, 285); b = rng.range(25, 165);
        if (!add && b >= a) { a = b + rng.range(30, 90); }
      }
      var res = add ? a + b : a - b;
      ans = lenStr(res);
      q = uniqStrChoices(rng, ans, [
        [lenStr(res + 10), 'cmと mmを 分けて 計算しましょう。10mmで 1cmです。'],
        [lenStr(Math.max(10, res - 10)), 'cmと mmを 分けて 計算しましょう。10mmで 1cmです。'],
        [lenStr(add ? Math.abs(a - b) : a + b), add ? 'あわせる ので たし算です。' : 'のこりや ちがいを きく ので ひき算です。'],
        [lenStr(res + 20), 'cmと mmを 分けて 計算しましょう。']
      ]);
      return {
        text: lenStr(a) + (add ? 'と ' : 'から ') + lenStr(b) + (add ? 'を あわせると' : 'を きると のこりは') + ' 何cm 何mmですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'cmは cm、mmは mmで 計算しましょう。10mmで 1cmに なります。',
        explain: lenStr(a) + (add ? '＋' : '－') + lenStr(b) + '＝' + ans + 'です。',
        check: { kind: 'len-calc', aMm: a, bMm: b, add: add }
      };
    }
    if (kind === 3) {
      /* 長さ比べ・見当 */
      if (rng.int(2) === 0) {
        var items = [
          { name: '赤い リボン', mm: 0 }, { name: '青い リボン', mm: 0 }, { name: '黄色い リボン', mm: 0 }
        ];
        var base = rng.range(60, 140);
        items[0].mm = base; items[1].mm = base + rng.pick([-30, -20, 20, 30]);
        items[2].mm = base + rng.pick([-40, 40, 50]);
        if (new Set(items.map(function (x) { return x.mm; })).size < 3) items[2].mm = base + 60;
        var longest = items.slice().sort(function (x, y) { return y.mm - x.mm; })[0];
        ans = longest.name;
        q = uniqStrChoices(rng, ans, items.filter(function (x) { return x !== longest; }).map(function (x) {
          return [x.name, 'はしの 目もりを そろえて、長さを くらべましょう。'];
        }).concat([['どれも 同じ 長さ', 'はしの 目もりを そろえて、長さを くらべましょう。']]));
        return {
          text: 'いちばん 長いのは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '左のはしを そろえて、右のはしが いちばん 先に あるものを さがしましょう。',
          explain: 'いちばん 長いのは ' + ans + '（' + lenStr(longest.mm) + '）です。',
          visual: { type: 'bars', items: items.map(function (x) { return { label: x.name, mm: x.mm }; }) },
          check: { kind: 'len-compare', items: items }
        };
      }
      var est = rng.pick([
        { thing: 'えんぴつ', ans: '15cmくらい', wrongs: ['15mmくらい', '1cmくらい', '50cmくらい'] },
        { thing: 'けしゴム', ans: '5cmくらい', wrongs: ['5mmくらい', '50cmくらい', '1cmくらい'] },
        { thing: '算数の 本の たて', ans: '25cmくらい', wrongs: ['25mmくらい', '3cmくらい', '80cmくらい'] },
        { thing: 'つくえの たて', ans: '60cmくらい', wrongs: ['6cmくらい', '60mmくらい', '6mmくらい'] }
      ]);
      ans = est.ans;
      q = uniqStrChoices(rng, ans, est.wrongs.map(function (w) {
        return [w, '1cmは ゆびの 太さくらいです。何こ{分|ぶん}かを 考えましょう。'];
      }));
      return {
        text: est.thing + 'の 長さは どれくらいですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1cmは ゆびの 太さくらいです。',
        explain: est.thing + 'の 長さは ' + ans + 'です。',
        check: { kind: 'len-estimate', thing: est.thing, ans: est.ans }
      };
    }
    /* kind 4 文章題 */
    var addW = rng.int(2) === 0;
    a = rng.range(8, 26) * 10 + (level >= 2 ? rng.range(0, 9) : 0);
    b = rng.range(4, 16) * 10 + (level >= 2 ? rng.range(0, 9) : 0);
    if (!addW && b >= a) a = b + 70;
    var resW = addW ? a + b : a - b;
    ans = lenStr(resW);
    q = uniqStrChoices(rng, ans, [
      [lenStr(resW + 10), 'cmと mmを 分けて 計算しましょう。'],
      [lenStr(Math.max(10, resW - 10)), 'cmと mmを 分けて 計算しましょう。'],
      [lenStr(addW ? Math.abs(a - b) : a + b), addW ? 'つなぐと 長く なります。たし算です。' : 'つかうと みじかく なります。ひき算です。'],
      [lenStr(resW + 20), 'cmと mmを 分けて 計算しましょう。']
    ]);
    return {
      text: addW
        ? lenStr(a) + 'の テープと ' + lenStr(b) + 'の テープを つなぎました。あわせて 何cm 何mmに なりましたか。'
        : lenStr(a) + 'の リボンから ' + lenStr(b) + 'を きって つかいました。のこりは 何cm 何mmですか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: (addW ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。') + 'cmと mmを 分けて 計算しましょう。',
      explain: lenStr(a) + (addW ? '＋' : '－') + lenStr(b) + '＝' + ans + 'です。',
      check: { kind: 'len-calc', aMm: a, bMm: b, add: addW }
    };
  }


  /* ---- 上5・上8 たし算と ひき算の ひっ算 ---- */
  function hsVisual(a, b, add, opts) {
    opts = opts || {};
    return { type: 'hissan', a: a, b: b, op: add ? '＋' : '－',
             answer: opts.answer === undefined ? null : opts.answer,
             marks: !!opts.marks, labels: !!opts.labels };
  }
  function hsCarry(a, b, add) {
    /* くり上がり・くり下がりがあるか（どのくらいでも） */
    var carry = 0, i, da, db;
    for (i = 0; i < 3; i++) {
      da = Math.floor(a / Math.pow(10, i)) % 10;
      db = Math.floor(b / Math.pow(10, i)) % 10;
      if (add) { var s = da + db + carry; carry = s >= 10 ? 1 : 0; if (carry) return true; }
      else { if (da - carry < db) return true; carry = 0; }
    }
    return false;
  }
  function hsPair(rng, level, unit8, add, wantCarry) {
    /* wantCarry: true=くり上がり/下がりあり、false=なし、null=どちらでも */
    var a, b, tries = 0;
    do {
      tries++;
      if (!unit8) {
        a = rng.range(21, 89);
        b = (level >= 2 && rng.int(3) === 0) ? rng.range(3, 9) : rng.range(12, 79);
        if (!add && b >= a) { var t = a; a = b + rng.range(5, 30); b = t; if (a > 99) a = 99; }
      } else if (add) {
        if (level >= 2 && rng.int(2) === 0) { a = rng.range(105, 289); b = rng.range(24, 98); }
        else { a = rng.range(45, 99); b = rng.range(35, 99); }
      } else {
        if (level >= 3 && rng.int(4) === 0) { a = rng.pick([100, 200, 300]); b = rng.range(28, 89); }
        else { a = rng.range(105, 320); b = rng.range(28, 99); }
      }
    } while (tries < 200 && (
      (wantCarry !== null && hsCarry(a, b, add) !== wantCarry) ||
      (unit8 && add && a + b < 100) ||
      (!add && a <= b) ||
      (add && a + b > 999)
    ));
    return { a: a, b: b };
  }
  function hsWrongs(a, b, add, ans) {
    /* よくあるまちがいの答えと ひと言 */
    var out = [];
    if (add) {
      if (hsCarry(a, b, true)) {
        out.push([ans - 10, 'くり上がりの 小さい 1を たすのを わすれて いないかな。']);
        out.push([ans - 100, '百の くらいへ くり上がる 小さい 1を わすれて いないかな。']);
      }
      out.push([ans + 10, 'くり上がりの 1を 2回 たして いないかな。小さい 1は 1回だけ たします。']);
      if (b < 10) out.push([a + b * 10, 'くらいが ずれて いないかな。' + b + 'は 一の くらいに 書きます。']);
    } else {
      if (hsCarry(a, b, false)) {
        out.push([ans + 10, 'くり下がりで かりた くらいは、1つ へります。へらすのを わすれて いないかな。']);
        var dw = 0, i;
        for (i = 0; i < 3; i++) {
          dw += Math.abs((Math.floor(a / Math.pow(10, i)) % 10) -
                         (Math.floor(b / Math.pow(10, i)) % 10)) * Math.pow(10, i);
        }
        out.push([dw, '一の くらいが ひけない ときは、十の くらいから 1つ かりましょう。大きい 数から 小さい 数を ひくのでは ありません。']);
      }
      out.push([ans - 10, 'かりた くらいを 2つ へらして いないかな。へるのは 1つだけです。']);
      if (b < 10) out.push([Math.abs(a - b * 10), 'くらいが ずれて いないかな。' + b + 'は 一の くらいに 書きます。']);
    }
    out.push([ans + 1, '一の くらいを もう いちど 計算して みましょう。']);
    out.push([ans - 1, '一の くらいを もう いちど 計算して みましょう。']);
    out.push([ans + 2, '一の くらいから じゅんに 計算して みましょう。']);
    return out.filter(function (p) { return p[0] >= 0 && p[0] !== ans; })
              .map(function (p) { return [String(p[0]), p[1]]; });
  }
  var HS_WORDS = [
    { add: 'シールが {a}まい あります。{b}まい もらいました。あわせて 何まいに なりましたか。', unit: 'まい',
      sub: 'シールが {a}まい あります。{b}まい つかいました。のこりは 何まいですか。' },
    { add: '本が {a}さつ あります。{b}さつ 買いました。ぜんぶで 何さつに なりましたか。', unit: 'さつ',
      sub: '本が {a}さつ あります。{b}さつ かしました。のこりは 何さつですか。' },
    { add: 'あめが {a}こ あります。{b}こ もらいました。あわせて 何こに なりましたか。', unit: 'こ',
      sub: 'あめが {a}こ あります。{b}こ たべました。のこりは 何こですか。' }
  ];
  function makeHissan(rng, level, unit8) {
    var kind = rng.int(5);
    var add = rng.int(2) === 0;
    var want = level === 0 ? false : level === 1 ? true : null;
    var p, a, b, ans, q;
    if (kind === 1) {
      /* くり上がり・くり下がりの判断（ひっさんモンスターの考え方） */
      p = hsPair(rng, level, unit8, add, level === 0 ? false : null);
      a = p.a; b = p.b; ans = add ? a + b : a - b;
      var sub1 = rng.int(3);
      if (sub1 === 0) {
        /* 一のくらいに書く数字 */
        var ones = ans % 10;
        var onesSum = add ? (a % 10) + (b % 10) : (a % 10) + 10 - (b % 10);
        q = uniqStrChoices(rng, String(ones), [
          [String(onesSum), '一の くらいには 1けただけ 書きます。10の 分は 小さい 1で くり上げます。'],
          [String((ones + 1) % 10), '一の くらいだけ もう いちど 計算して みましょう。'],
          [String((ones + 9) % 10), '一の くらいだけ もう いちど 計算して みましょう。'],
          [String((ones + 2) % 10), '一の くらいから 計算します。']
        ]);
        return {
          text: 'ひっ算の 一の くらいに 書く 数字は どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '一の くらいどうしを 計算しましょう。' + (a % 10) + (add ? '＋' : '－') + (b % 10) + 'です。',
          explain: '一の くらいは ' + ones + 'に なります。答えは ' + ans + 'です。',
          visual: hsVisual(a, b, add),
          check: { kind: 'hissan-ones', a: a, b: b, add: add }
        };
      }
      if (sub1 === 1 && add) {
        /* 小さい1を書くくらい */
        p = hsPair(rng, level, unit8, true, true);
        a = p.a; b = p.b; ans = a + b;
        var toHundreds = Math.floor(a / 10) % 10 + Math.floor(b / 10) % 10 +
                         ((a % 10) + (b % 10) >= 10 ? 1 : 0) >= 10;
        var place = toHundreds ? '百の くらい' : '十の くらい';
        var fromPlace = toHundreds ? '十の くらい' : '一の くらい';
        q = uniqStrChoices(rng, place, [
          ['一の くらい', '小さい 1は、つぎの くらいに くり上げて 書きます。'],
          [toHundreds ? '十の くらい' : '百の くらい',
           toHundreds ? '十の くらいが 10を こえたら、百の くらいへ くり上げます。'
                      : '一の くらいが 10を こえたら、十の くらいへ くり上げます。'],
          ['書かなくて よい', 'くり上がりの 小さい 1を 書くと、たしわすれが へります。']
        ]);
        return {
          text: fromPlace + 'から くり上がる 小さい 1は、どの くらいに 書きますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '10を こえた くらいから、つぎの くらいへ くり上げます。',
          explain: '小さい 1は ' + place + 'に 書きます。答えは ' + ans + 'です。',
          visual: hsVisual(a, b, true),
          check: { kind: 'hissan-small-place', a: a, b: b, add: true }
        };
      }
      /* くり下がりで、かりたくらいは何になるか */
      do { p = hsPair(rng, level, unit8, false, true); } while ((p.a % 10) >= (p.b % 10));
      a = p.a; b = p.b; ans = a - b;
      var tensBefore = Math.floor(a / 10) % 10;
      var tensAfter = (a % 10) < (b % 10) ? (tensBefore === 0 ? 9 : tensBefore - 1) : tensBefore;
      q = uniqStrChoices(rng, String(tensAfter), [
        [String(tensBefore), '1つ かりたので、十の くらいは 1つ へります。'],
        [String((tensAfter + 9) % 10), 'へるのは 1つだけです。'],
        [String((tensAfter + 1) % 10), '十の くらいは 1つ へります。ふえません。'],
        [String((tensAfter + 2) % 10), '十の くらいは 1つ へります。']
      ]);
      return {
        text: '一の くらいへ 1つ かりると、十の くらいは 何に なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '十の くらいから 1つ かりると、その くらいは 1つ へります。',
        explain: '十の くらいは ' + tensAfter + 'に なります。答えは ' + ans + 'です。',
        visual: hsVisual(a, b, false),
        check: { kind: 'hissan-borrow-digit', a: a, b: b, add: false }
      };
    }
    if (kind === 2) {
      /* 答えの たしかめ／まちがい直し */
      p = hsPair(rng, level, unit8, add, want);
      a = p.a; b = p.b; ans = add ? a + b : a - b;
      if (rng.int(2) === 0) {
        var eq = add ? ans + '－' + a : ans + '＋' + b;
        q = uniqStrChoices(rng, eq, [
          [add ? ans + '＋' + a : a + '＋' + b, 'たしかめは、答えから もとの 数に もどる しきです。'],
          [add ? a + '－' + b : ans + '－' + b, 'たしかめは、答えから もとの 数に もどる しきです。'],
          [add ? ans + '＋' + b : ans + '＋' + a, '答えと もう一方の 数で しきを 作りましょう。'],
          [add ? b + '－' + a : a + '－' + ans, 'たしかめは、答えから もとの 数に もどる しきです。'],
          [add ? ans + '＋' + ans : ans + '－' + ans, '答えと もう一方の 数で しきを 作りましょう。']
        ]);
        return {
          text: a + (add ? '＋' : '－') + b + '＝' + ans + 'の たしかめに なる しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: add ? 'たし算の たしかめは ひき算です。答えから ' + a + 'を ひくと ' + b + 'に なります。'
                    : 'ひき算の たしかめは たし算です。答えに ' + b + 'を たすと ' + a + 'に なります。',
          explain: eq + '＝' + (add ? b : a) + 'に なるので、答えは 正しいです。',
          visual: hsVisual(a, b, add, { answer: ans, marks: true }),
          check: { kind: 'hissan-check-eq', a: a, b: b, add: add }
        };
      }
      var wrongs = hsWrongs(a, b, add, ans);
      var shown = +wrongs[0][0];
      q = uniqStrChoices(rng, String(ans), wrongs);
      return {
        text: 'ひっ算の 答えが まちがって います。正しい 答えは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '一の くらいから じゅんに 計算し直して みましょう。',
        explain: a + (add ? '＋' : '－') + b + '＝' + ans + 'です。',
        visual: hsVisual(a, b, add, { answer: shown }),
        check: { kind: 'hissan-fix', a: a, b: b, add: add, shown: shown }
      };
    }
    if (kind === 4) {
      /* 位のそろえ方・計算の順番 */
      var sub4 = rng.int(2);
      if (sub4 === 0) {
        p = hsPair(rng, level, unit8, add, null);
        a = p.a; b = p.b; ans = add ? a + b : a - b;
        q = uniqStrChoices(rng, '一の くらいから', [
          ['十の くらいから', 'くり上がり・くり下がりが あるので、一の くらいから 計算します。'],
          ['百の くらいから', '大きい くらいから 計算すると、くり上がりで 答えが かわって しまいます。'],
          ['左から じゅんに', 'ひっ算は 右の 一の くらいから 計算します。']
        ]);
        return {
          text: 'ひっ算は、どの くらいから 計算しますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'くり上がりや くり下がりは、つぎの くらいに えいきょうします。',
          explain: 'ひっ算は 一の くらいから 計算します。この 答えは ' + ans + 'です。',
          visual: hsVisual(a, b, add),
          check: { kind: 'hissan-order', a: a, b: b, add: add }
        };
      }
      /* 1けたの数・2けたの数をどのくらいに書くか */
      a = unit8 ? rng.range(105, 289) : rng.range(24, 89);
      b = unit8 ? rng.range(24, 89) : rng.range(3, 9);
      if (!add && b >= a) add = true;
      ans = add ? a + b : a - b;
      var digit = b % 10;
      q = uniqStrChoices(rng, '一の くらい', [
        ['十の くらい', 'くらいを そろえます。' + digit + 'は 一の くらいです。'],
        ['百の くらい', 'くらいを そろえます。' + digit + 'は 一の くらいです。'],
        ['どこでも よい', 'くらいが ずれると 答えが かわります。くらいを そろえて 書きます。']
      ]);
      return {
        text: a + (add ? '＋' : '－') + b + 'の ひっ算で、' + digit + 'は どの くらいに 書きますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '十の くらいは 十の くらい、一の くらいは 一の くらいに そろえます。',
        explain: digit + 'は 一の くらいに 書きます。答えは ' + ans + 'です。',
        visual: hsVisual(a, b, add, { labels: true }),
        check: { kind: 'hissan-align', a: a, b: b, add: add }
      };
    }
    /* kind 0 ひっ算の計算、kind 3 文章題 */
    p = hsPair(rng, level, unit8, add, want);
    a = p.a; b = p.b; ans = add ? a + b : a - b;
    q = uniqStrChoices(rng, String(ans), hsWrongs(a, b, add, ans));
    var hint = add
      ? '一の くらいから 計算しましょう。10を こえたら 小さい 1を くり上げます。'
      : '一の くらいから 計算しましょう。ひけない ときは つぎの くらいから 1つ かりましょう。';
    if (kind === 3) {
      var w = rng.pick(HS_WORDS);
      var text = (add ? w.add : w.sub).replace('{a}', a).replace('{b}', b);
      var machiW = {};
      Object.keys(q.machigai).forEach(function (k) { machiW[k + w.unit] = q.machigai[k]; });
      return {
        text: text,
        choices: q.choices.map(function (c) { return c + w.unit; }),
        answer: q.answer, machigai: machiW,
        hint: (add ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。') + hint,
        explain: a + (add ? '＋' : '－') + b + '＝' + ans + 'で、答えは ' + ans + w.unit + 'です。',
        visual: hsVisual(a, b, add),
        check: { kind: 'hissan-word', a: a, b: b, add: add, unit: w.unit }
      };
    }
    return {
      text: 'ひっ算の 答えは どれですか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: hint,
      explain: a + (add ? '＋' : '－') + b + '＝' + ans + 'です。',
      visual: hsVisual(a, b, add),
      check: { kind: 'hissan-calc', a: a, b: b, add: add }
    };
  }
  function makeSansu05(rng, level, mode) { return makeHissan(rng, level, false); }
  function makeSansu08(rng, level, mode) { return makeHissan(rng, level, true); }


  /* ---- 上6 100を こえる 数／下15 1000を こえる 数 ---- */
  var PLACE_NAMES = ['一の くらい', '十の くらい', '百の くらい', '千の くらい', '万の くらい'];
  var KANJI_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function digitAt(n, p) { return Math.floor(n / Math.pow(10, p)) % 10; }
  function readNumber(n) {
    if (n === 0) return 'れい';
    var units = ['', '十', '百', '千'];
    var man = Math.floor(n / 10000), rest = n % 10000, out = '';
    if (man) out += (man === 1 ? '一' : KANJI_DIGITS[man]) + '万';
    for (var p = 3; p >= 0; p--) {
      var d = digitAt(rest, p);
      if (!d) continue;
      out += (d === 1 && p > 0 ? '' : KANJI_DIGITS[d]) + units[p];
    }
    return out;
  }
  function kazuNumber(rng, level, big) {
    /* big=false: 100〜1000、big=true: 1000〜9999（たまに10000） */
    if (big && level >= 2 && rng.int(12) === 0) return 10000;
    var lo = big ? 1000 : 100, hi = big ? 9999 : 999;
    var n = rng.range(lo, hi);
    if (level === 0) {
      /* 0の数字をなくして読みやすくする */
      var s = String(n).split('').map(function (c, i) {
        return c === '0' ? String(1 + ((n + i) % 9)) : c;
      }).join('');
      n = +s;
    } else if (level >= 1 && rng.int(3) === 0) {
      /* 0のある数を混ぜる（0の扱いの学習） */
      var places = big ? [0, 1, 2] : [0, 1];
      var p = rng.pick(places);
      n = n - digitAt(n, p) * Math.pow(10, p);
      if (n < lo) n += lo;
    }
    return n;
  }
  function kazuWrongs(n, big) {
    /* よくあるまちがいの答え（数字）と ひと言 */
    var out = [];
    var ones = digitAt(n, 0), tens = digitAt(n, 1);
    if (ones !== tens) {
      out.push([n - ones - tens * 10 + tens + ones * 10,
        '十の くらいと 一の くらいの 数字が はんたいに なって いないかな。']);
    }
    if (String(n).indexOf('0') >= 0) {
      out.push([+String(n).replace(/0/g, ''),
        '0は、その くらいに 何も ないことを あらわします。0を 書かないと ちがう 数に なりますよ。']);
    }
    out.push([n + 10, '十の くらいを たしかめましょう。10の まとまりが 1つ 多く なって いないかな。']);
    out.push([n - 10, '十の くらいを たしかめましょう。10の まとまりが 1つ 少なく なって いないかな。']);
    out.push([n + 100, '百の くらいを たしかめましょう。100の まとまりが 1つ 多く なって いないかな。']);
    out.push([n - 100, '百の くらいを たしかめましょう。100の まとまりが 1つ 少なく なって いないかな。']);
    if (big) {
      out.push([n + 1000, '千の くらいを たしかめましょう。1000の まとまりが 1つ 多く なって いないかな。']);
      out.push([n - 1000, '千の くらいを たしかめましょう。1000の まとまりが 1つ 少なく なって いないかな。']);
    }
    out.push([n + 1, '一の くらいを たしかめましょう。']);
    out.push([n - 1, '一の くらいを たしかめましょう。']);
    return out.filter(function (p) { return p[0] > 0 && p[0] !== n; })
              .map(function (p) { return [String(p[0]), p[1]]; });
  }
  var KAZU_WORDS = [
    { unit: 'まい', thing: 'シール' },
    { unit: 'こ', thing: 'あめ' },
    { unit: 'さつ', thing: '本' }
  ];
  function makeKazu(rng, level, big) {
    var kind = rng.int(6);
    var q, n, a, b, ans;
    var maxPlace = big ? 3 : 2;
    if (kind === 0) {
      /* まとまりから数を作る／数の読み方 */
      n = kazuNumber(rng, level, big);
      if (rng.int(2) === 0) {
        var counts = [];
        for (var p = maxPlace; p >= 0; p--) counts.push(digitAt(n, p));
        var parts = [];
        for (var p2 = maxPlace; p2 >= 0; p2--) {
          var d = digitAt(n, p2);
          if (d) parts.push(Math.pow(10, p2) + 'が ' + d + 'こ');
        }
        if (n === 10000) { counts = [10, 0, 0, 0]; parts = ['1000が 10こ']; }
        ans = String(n);
        q = uniqStrChoices(rng, ans, kazuWrongs(n, big));
        return {
          text: parts.join('、') + ' あつまった 数は どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '大きい くらいから じゅんに 数字を 書きましょう。何も ない くらいは 0です。',
          explain: parts.join('、') + 'で、' + n + 'です。',
          visual: { type: 'placevalue', n: n, places: Math.max(maxPlace + 1, String(n).length) },
          check: { kind: 'kazu-compose', n: n, counts: counts }
        };
      }
      ans = readNumber(n);
      var wrongReads = [n + 10, n - 10, n + 100, n - 100, n + 1, n - 1]
        .filter(function (x) { return x > 0 && x !== n; })
        .map(function (x) {
          return [readNumber(x), '大きい くらいから じゅんに 読みましょう。0の くらいは 読みません。'];
        });
      if (String(n).indexOf('0') >= 0) {
        wrongReads.unshift([readNumber(+String(n).replace(/0/g, '')),
          '0の くらいは 読みませんが、ほかの くらいの 読み方は かわりません。']);
      }
      q = uniqStrChoices(rng, ans, wrongReads);
      return {
        text: n + 'の 読み方は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '大きい くらいから じゅんに 読みましょう。0の くらいは 読みません。',
        explain: n + 'は「' + ans + '」と 読みます。',
        visual: { type: 'placevalue', n: n, places: Math.max(maxPlace + 1, String(n).length) },
        check: { kind: 'kazu-read', n: n }
      };
    }
    if (kind === 1) {
      /* 位の数字 */
      n = kazuNumber(rng, level, big);
      var place = rng.range(0, maxPlace);
      if (rng.int(2) === 0) {
        ans = String(digitAt(n, place));
        var otherDigits = [];
        for (var p3 = 0; p3 <= maxPlace; p3++) {
          if (p3 !== place) otherDigits.push([String(digitAt(n, p3)),
            'それは ' + PLACE_NAMES[p3] + 'の 数字です。右から 数えて ' + PLACE_NAMES[place] + 'を 見ましょう。']);
        }
        otherDigits.push([String((digitAt(n, place) + 1) % 10),
          '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'の じゅんに 数えましょう。']);
        otherDigits.push([String((digitAt(n, place) + 9) % 10),
          '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'の じゅんに 数えましょう。']);
        otherDigits.push([String((digitAt(n, place) + 2) % 10),
          '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'の じゅんに 数えましょう。']);
        otherDigits.push([String((digitAt(n, place) + 8) % 10),
          '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'の じゅんに 数えましょう。']);
        q = uniqStrChoices(rng, ans, otherDigits);
        return {
          text: n + 'の ' + PLACE_NAMES[place] + 'の 数字は どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'です。',
          explain: n + 'の ' + PLACE_NAMES[place] + 'の 数字は ' + ans + 'です。',
          visual: { type: 'placevalue', n: n, places: Math.max(maxPlace + 1, String(n).length), mark: place },
          check: { kind: 'kazu-digit', n: n, place: place }
        };
      }
      /* 数字がどのくらいにあるか（0でなく、ほかのくらいと重ならない数字を選ぶ） */
      var cand = [];
      for (var p4 = 0; p4 <= maxPlace; p4++) {
        var d4 = digitAt(n, p4);
        if (d4 === 0) continue;
        var dup = false;
        for (var p6 = 0; p6 <= maxPlace; p6++) if (p6 !== p4 && digitAt(n, p6) === d4) dup = true;
        if (!dup) cand.push(p4);
      }
      if (!cand.length) { /* 全部同じ数字／10000のときは聞ける数に変える */
        if (n === 10000 || digitAt(n, 0) === 0) { n = big ? 3250 : 325; cand = big ? [3, 2, 1] : [2, 1, 0]; }
        else { n = n + (digitAt(n, 0) === 9 ? -1 : 1); cand = [0]; }
      }
      place = rng.pick(cand);
      var dig = digitAt(n, place);
      ans = PLACE_NAMES[place];
      var wrongPlaces = [];
      for (var p5 = 0; p5 <= maxPlace; p5++) {
        if (p5 !== place) wrongPlaces.push([PLACE_NAMES[p5],
          '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'の じゅんに 数えましょう。']);
      }
      wrongPlaces.push([PLACE_NAMES[maxPlace + 1],
        '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'の じゅんに 数えましょう。']);
      q = uniqStrChoices(rng, ans, wrongPlaces);
      return {
        text: n + 'で、数字の ' + dig + 'は どの くらいに ありますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '右から 一の くらい、十の くらい、百の くらい' + (big ? '、千の くらい' : '') + 'です。',
        explain: n + 'の ' + dig + 'は ' + ans + 'に あります。',
        visual: { type: 'placevalue', n: n, places: Math.max(maxPlace + 1, String(n).length), mark: place },
        check: { kind: 'kazu-place', n: n, place: place, digit: dig }
      };
    }
    if (kind === 2) {
      /* まとまりで見る（10のまとまり・100のまとまり・1000のまとまり） */
      var sub = rng.int(3);
      if (sub === 0) {
        var unit = rng.pick(big ? [10, 100, 1000] : [10, 100]);
        var count = level === 0 ? 10 : rng.range(11, 39);
        if (unit === 1000) count = rng.range(2, 10);
        if (unit === 100 && !big) count = Math.min(count, 10);
        ans = String(unit * count);
        q = uniqStrChoices(rng, ans, [
          [String(unit * (count - 1)), unit + 'の まとまりを ' + count + 'こ 数えましょう。1つ 少なく なって いないかな。'],
          [String(unit * (count + 1)), unit + 'の まとまりを ' + count + 'こ 数えましょう。1つ 多く なって いないかな。'],
          [String(count), unit + 'の まとまりが ' + count + 'こです。' + unit + 'ずつ 数えましょう。'],
          [String(unit * count + unit), unit + 'ずつ ' + count + '回 数えましょう。'],
          [String(unit * count - unit), unit + 'ずつ ' + count + '回 数えましょう。']
        ]);
        return {
          text: unit + 'の まとまりが ' + count + 'こ あると、いくつに なりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: unit + 'ずつ ' + count + '回 数えましょう。',
          explain: unit + 'の まとまり ' + count + 'こで、' + ans + 'に なります。',
          visual: { type: 'blocks', text: unit + ' が ' + count + 'こ → ' + '□' },
          check: { kind: 'kazu-bundle', unit: unit, count: count }
        };
      }
      if (sub === 1) {
        /* ○○は△のまとまり何こ分 */
        var unit2 = big ? rng.pick([100, 1000]) : rng.pick([10, 100]);
        var count2 = unit2 === 1000 ? rng.range(2, 10) :
                     unit2 === 100 ? (big ? rng.range(11, 99) : rng.range(2, 10)) : rng.range(11, 99);
        n = unit2 * count2;
        ans = count2 + 'こ';
        q = uniqStrChoices(rng, ans, [
          [(count2 - 1) + 'こ', unit2 + 'ずつ 数えて ' + n + 'に なるまで 何回か 考えましょう。'],
          [(count2 + 1) + 'こ', unit2 + 'ずつ 数えて ' + n + 'に なるまで 何回か 考えましょう。'],
          [String(n).slice(0, 1) + 'こ', '大きい くらいだけでは ありません。' + unit2 + 'の まとまり ぜんぶを 数えましょう。'],
          [(count2 + 10) + 'こ', unit2 + 'ずつ 数えましょう。']
        ]);
        return {
          text: n + 'は、' + unit2 + 'の まとまりが 何こ分ですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: unit2 + 'ずつ 数えて ' + n + 'に なるまで 何回か 考えましょう。',
          explain: n + 'は ' + unit2 + 'の まとまり ' + count2 + 'こ分です。',
          visual: { type: 'placevalue', n: n, places: Math.max(maxPlace + 1, String(n).length) },
          check: { kind: 'kazu-howmany', n: n, unit: unit2 }
        };
      }
      /* 10こあつまるとつぎのくらい */
      var from = rng.pick(big ? [10, 100, 1000] : [10, 100]);
      ans = String(from * 10);
      q = uniqStrChoices(rng, ans, [
        [String(from), '10こ あつまると、つぎの 大きい まとまりに なります。'],
        [String(from * 100), '10こで つぎの まとまり1つです。100こでは ありません。'],
        [String(from + 10), from + 'が 10こです。' + from + 'ずつ 10回 数えましょう。'],
        [String(from * 10 + from), from + 'ずつ 10回 数えましょう。']
      ]);
      return {
        text: from + 'の まとまりが 10こ あつまると、いくつに なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: from + 'ずつ 10回 数えましょう。10こで つぎの まとまりに なります。',
        explain: from + 'の まとまり 10こで、' + ans + 'に なります。',
        visual: { type: 'blocks', text: from + ' が 10こ → □' },
        check: { kind: 'kazu-bundle', unit: from, count: 10 }
      };
    }
    if (kind === 3) {
      /* 大小 */
      if (rng.int(2) === 0) {
        a = kazuNumber(rng, level, big);
        b = kazuNumber(rng, level, big);
        /* ＝ を つかうのは レベル2から。それより 下では 同じ 数に しない */
        for (var guardB = 0; level < 2 && b === a && guardB < 20; guardB++) b = kazuNumber(rng, level, big);
        if (level >= 2 && rng.int(4) === 0) b = a;
        ans = a > b ? '＞' : a < b ? '＜' : '＝';
        var symHint = '口が ひらいて いる ほうが 大きい 数です。大きい くらいから くらべましょう。';
        /* しるしは ＞・＜（同じ 数が 出る レベルでは ＝ も）だけ */
        var syms = level >= 2 || ans === '＝' ? ['＞', '＜', '＝'] : ['＞', '＜'];
        var symMachi = {};
        syms.forEach(function (sy) {
          if (sy !== ans) symMachi[sy] = sy === '＝' ? '同じ 数では ありません。大きい くらいから くらべましょう。' :
            ans === '＝' ? '2つは 同じ 数です。' : symHint;
        });
        q = fewChoices(syms, ans, symMachi);
        return {
          text: a + ' □ ' + b + '　□に 入る しるしは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '大きい くらいから じゅんに くらべましょう。口が ひらいて いる ほうが 大きい 数です。',
          explain: a + ' ' + ans + ' ' + b + 'です。',
          check: { kind: 'kazu-compare', a: a, b: b }
        };
      }
      var nums = [];
      while (nums.length < 3) {
        var cand2 = kazuNumber(rng, level, big);
        if (nums.indexOf(cand2) < 0) nums.push(cand2);
      }
      var largest = Math.max.apply(null, nums);
      ans = String(largest);
      q = uniqStrChoices(rng, ans, nums.filter(function (x) { return x !== largest; }).map(function (x) {
        return [String(x), '大きい くらいから くらべましょう。' + PLACE_NAMES[maxPlace] + 'の 数字を 見ましょう。'];
      }).concat([[String(largest + (big ? 1000 : 100)), '書いて ある 数の中から えらびましょう。']]));
      return {
        text: 'いちばん 大きい 数は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '大きい くらいから じゅんに くらべましょう。',
        explain: 'いちばん 大きいのは ' + largest + 'です。',
        check: { kind: 'kazu-largest', nums: nums }
      };
    }
    if (kind === 4) {
      /* 数直線 */
      var step, min;
      if (!big) {
        step = level === 0 ? 100 : rng.pick([10, 50, 100]);
        min = step === 100 ? 0 : rng.range(1, 8) * 100;
      } else {
        step = level === 0 ? 1000 : rng.pick([100, 500, 1000]);
        min = step === 1000 ? 0 : rng.range(1, 8) * 1000;
      }
      var idx = rng.range(1, 9);
      n = min + step * idx;
      ans = String(n);
      q = uniqStrChoices(rng, ans, [
        [String(n + step), '1目もりは ' + step + 'です。目もりを 数えすぎて いないかな。'],
        [String(n - step), '1目もりは ' + step + 'です。目もりを 数えたりて いないかな。'],
        [String(n + step * 2), '1目もりは ' + step + 'です。左のはしから じゅんに 数えましょう。'],
        [String(min + idx), '1目もりは 1では なく ' + step + 'です。'],
        [String(n + step * 10), '1目もりは ' + step + 'です。']
      ]);
      return {
        text: '数直線の □に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1目もりは ' + step + 'です。左のはしから ' + step + 'ずつ 数えましょう。',
        explain: '□は ' + n + 'です。1目もりは ' + step + 'です。',
        visual: { type: 'numberline', min: min, step: step, mark: idx },
        check: { kind: 'kazu-line', min: min, step: step, index: idx }
      };
    }
    /* kind 5 計算・文章題（何百・何千の計算、10・100・1000多い少ない） */
    var sub5 = rng.int(3);
    if (sub5 === 0) {
      n = kazuNumber(rng, level, big);
      var diff = rng.pick(big ? [10, 100, 1000] : [10, 100]);
      var more = rng.int(2) === 0;
      if (!more && n - diff < (big ? 1000 : 100)) more = true;
      if (more && n + diff > (big ? 10000 : 1000)) more = false;
      ans = String(more ? n + diff : n - diff);
      q = uniqStrChoices(rng, ans, [
        [String(more ? n - diff : n + diff), (more ? '多い' : '少ない') + 'ので、数は ' + (more ? '大きく' : '小さく') + ' なります。'],
        [String(n + (diff === 10 ? 100 : 10)), diff + 'だけ ' + (more ? 'ふやし' : 'へらし') + 'ましょう。かわるのは ' +
          PLACE_NAMES[String(diff).length - 1] + 'です。'],
        [String(n - (diff === 10 ? 100 : 10)), diff + 'だけ ' + (more ? 'ふやし' : 'へらし') + 'ましょう。'],
        [String(more ? n + diff * 2 : n - diff * 2), diff + 'だけ ' + (more ? 'ふやし' : 'へらし') + 'ましょう。']
      ]);
      return {
        text: n + 'より ' + diff + ' ' + (more ? '大きい' : '小さい') + ' 数は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: diff + 'だけ ' + (more ? 'ふやす' : 'へらす') + 'と、' + PLACE_NAMES[String(diff).length - 1] + 'の 数字が かわります。',
        explain: n + 'より ' + diff + ' ' + (more ? '大きい' : '小さい') + ' 数は ' + ans + 'です。',
        visual: { type: 'placevalue', n: n, places: Math.max(maxPlace + 1, String(n).length) },
        check: { kind: 'kazu-shift', n: n, diff: more ? diff : -diff }
      };
    }
    var unit3 = big ? rng.pick([100, 1000]) : rng.pick([10, 100]);
    var ca = rng.range(2, 9), cb = rng.range(1, 9);
    var add = rng.int(2) === 0;
    if (!add && cb >= ca) { var tmp = ca; ca = cb + 1; cb = tmp; }
    a = ca * unit3; b = cb * unit3;
    var res = add ? a + b : a - b;
    if (sub5 === 1) {
      ans = String(res);
      q = uniqStrChoices(rng, ans, [
        [String(res + unit3), unit3 + 'の まとまりで 考えましょう。' + ca + (add ? '＋' : '－') + cb + 'を 計算しましょう。'],
        [String(res - unit3), unit3 + 'の まとまりで 考えましょう。' + ca + (add ? '＋' : '－') + cb + 'を 計算しましょう。'],
        [String(add ? Math.abs(a - b) : a + b), add ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。'],
        [String(res + unit3 * 10), unit3 + 'の まとまりで 考えましょう。']
      ]);
      return {
        text: a + (add ? ' ＋ ' : ' － ') + b + ' ＝ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: unit3 + 'の まとまりで 考えましょう。' + ca + (add ? '＋' : '－') + cb + 'を 計算しましょう。',
        explain: a + (add ? '＋' : '－') + b + '＝' + res + 'です。',
        check: { kind: 'kazu-calc', a: a, b: b, add: add }
      };
    }
    var w = rng.pick(KAZU_WORDS);
    ans = res + w.unit;
    q = uniqStrChoices(rng, ans, [
      [(res + unit3) + w.unit, unit3 + 'の まとまりで 考えましょう。'],
      [(res - unit3) + w.unit, unit3 + 'の まとまりで 考えましょう。'],
      [(add ? Math.abs(a - b) : a + b) + w.unit, add ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。'],
      [(res + unit3 * 10) + w.unit, unit3 + 'の まとまりで 考えましょう。']
    ]);
    return {
      text: add
        ? w.thing + 'が ' + a + w.unit + ' あります。' + b + w.unit + ' もらいました。あわせて 何' + w.unit + 'に なりましたか。'
        : w.thing + 'が ' + a + w.unit + ' あります。' + b + w.unit + ' つかいました。のこりは 何' + w.unit + 'ですか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: (add ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。') + unit3 + 'の まとまりで 考えましょう。',
      explain: a + (add ? '＋' : '－') + b + '＝' + res + 'で、答えは ' + ans + 'です。',
      check: { kind: 'kazu-word', a: a, b: b, add: add, unit: w.unit }
    };
  }
  function makeSansu06(rng, level, mode) { return makeKazu(rng, level, false); }
  function makeSansu15(rng, level, mode) { return makeKazu(rng, level, true); }


  /* ---- 上7 かさ ---- */
  function kasaStr(ml) {
    if (ml < 1000) return ml % 100 === 0 ? (ml / 100) + 'dL' : ml + 'mL';
    var L = Math.floor(ml / 1000), r = ml % 1000;
    if (!r) return L + 'L';
    return L + 'L' + (r % 100 === 0 ? (r / 100) + 'dL' : r + 'mL');
  }
  function kasaFmt(ml, fmt) {
    if (fmt === 'L') return (ml / 1000) + 'L';
    if (fmt === 'dL') return (ml / 100) + 'dL';
    if (fmt === 'mL') return ml + 'mL';
    return kasaStr(ml);
  }
  function kasaWrongs(ml, fmt, hints) {
    /* hints: [±100のひと言, 大きくちがうときのひと言] */
    var offs = [100, -100, 200, -200, 1000, -1000, 500, -500];
    return offs.filter(function (o) { return ml + o > 0; }).map(function (o) {
      return [kasaFmt(ml + o, fmt), Math.abs(o) === 100 ? hints[0] : hints[1]];
    });
  }
  function makeSansu07(rng, level, mode) {
    var kind = rng.int(6);
    var q, ans, a, b, ml;
    if (kind === 0) {
      /* ますの目もりを読む */
      var useMl = level >= 1 && rng.int(2) === 0;
      if (useMl) {
        ml = level >= 2 && rng.int(2) === 0 ? rng.range(1, 19) * 50 : rng.range(1, 9) * 100;
        ans = ml + 'mL';
        q = uniqStrChoices(rng, ans, [
          [(ml + 100) + 'mL', '目もりを 1つ 読みちがえて いないかな。水の 上の 線に あう 目もりを 見ましょう。'],
          [(ml - 100) + 'mL', '目もりを 1つ 読みちがえて いないかな。水の 上の 線に あう 目もりを 見ましょう。'],
          [(ml / 10) + 'mL', '0の 数を たしかめましょう。1dLは 100mLです。'],
          [(ml + 200) + 'mL', '水の 上の 線に あう 目もりを 見ましょう。'],
          [(ml * 10) + 'mL', '0の 数を たしかめましょう。1Lは 1000mLです。']
        ].filter(function (p) { return parseInt(p[0], 10) > 0; }));
        return {
          text: 'ますの 水の かさは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '水の 上の 線が、どの 目もりに あって いるか 見ましょう。',
          explain: '水の 上の 線は ' + ml + 'の 目もりに あって いるので、' + ans + 'です。',
          visual: { type: 'kasa', containers: [{ label: '水', ml: ml, maxMl: 1000, unit: 'mL', stepMl: 100 }] },
          check: { kind: 'kasa-masu', ml: ml, unit: 'mL' }
        };
      }
      var dl = rng.range(1, 9);
      ml = dl * 100;
      ans = dl + 'dL';
      q = uniqStrChoices(rng, ans, [
        [(dl + 1) + 'dL', '目もりを 1つ 読みちがえて いないかな。水の 上の 線に あう 目もりを 見ましょう。'],
        [(dl - 1) + 'dL', '目もりを 1つ 読みちがえて いないかな。水の 上の 線に あう 目もりを 見ましょう。'],
        [dl + 'mL', 'たんいを たしかめましょう。この ますの 目もりは dLです。1dLは 100mLです。'],
        [(dl + 2) + 'dL', '水の 上の 線に あう 目もりを 見ましょう。'],
        [dl + 'L', 'たんいを たしかめましょう。1Lは 10dLです。']
      ].filter(function (p) { return parseInt(p[0], 10) > 0; }));
      return {
        text: 'ますの 水の かさは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '水の 上の 線が、どの 目もりに あって いるか 見ましょう。',
        explain: '水の 上の 線は ' + dl + 'の 目もりに あって いるので、' + ans + 'です。',
        visual: { type: 'kasa', containers: [{ label: '水', ml: ml, maxMl: 1000, unit: 'dL', stepMl: 100 }] },
        check: { kind: 'kasa-masu', ml: ml, unit: 'dL' }
      };
    }
    if (kind === 1) {
      /* 単位の換算 */
      var subs = level === 0 ? ['L-dL', 'dL-L', 'LdL-dL', 'dL-LdL']
        : ['L-dL', 'dL-L', 'LdL-dL', 'dL-LdL', 'L-mL', 'mL-L', 'dL-mL', 'mL-dL'];
      var sub = rng.pick(subs);
      var fromText, fmt, rule;
      if (sub === 'L-dL') { a = rng.range(1, 4); ml = a * 1000; fromText = a + 'L'; fmt = 'dL'; rule = '1Lは 10dLです。'; }
      else if (sub === 'dL-L') { a = rng.range(1, 4) * 10; ml = a * 100; fromText = a + 'dL'; fmt = 'L'; rule = '10dLで 1Lに なります。'; }
      else if (sub === 'LdL-dL') { a = rng.range(1, 3); b = rng.range(1, 9); ml = a * 1000 + b * 100; fromText = a + 'L' + b + 'dL'; fmt = 'dL'; rule = '1Lは 10dLです。Lの 分を dLに してから たしましょう。'; }
      else if (sub === 'dL-LdL') { a = rng.range(11, 39); ml = a * 100; fromText = a + 'dL'; fmt = 'LdL'; rule = '10dLで 1Lに なります。'; }
      else if (sub === 'L-mL') { a = rng.range(1, 3); ml = a * 1000; fromText = a + 'L'; fmt = 'mL'; rule = '1Lは 1000mLです。'; }
      else if (sub === 'mL-L') { a = rng.range(1, 3) * 1000; ml = a; fromText = a + 'mL'; fmt = 'L'; rule = '1000mLで 1Lに なります。'; }
      else if (sub === 'dL-mL') { a = rng.range(2, 9); ml = a * 100; fromText = a + 'dL'; fmt = 'mL'; rule = '1dLは 100mLです。'; }
      else { a = rng.range(2, 9) * 100; ml = a; fromText = a + 'mL'; fmt = 'dL'; rule = '100mLで 1dLに なります。'; }
      ans = kasaFmt(ml, fmt);
      var unitName = fmt === 'LdL' ? '何L 何dL' : '何' + fmt;
      q = uniqStrChoices(rng, ans, [
        [kasaFmt(ml * 10, fmt), '0が 1つ 多く なって いないかな。' + rule],
        [kasaFmt(ml / 10, fmt), '0が 1つ 少なく なって いないかな。' + rule],
        [fromText.replace(/[0-9]+/, function (s) { return s; }) === ans ? null : ans.replace(/[0-9]+/, function (s) { return +s + 1; }),
          rule + 'もう いちど 数えましょう。'],
        [ans.replace(/[0-9]+/, function (s) { return Math.max(1, +s - 1); }), rule + 'もう いちど 数えましょう。']
      ].filter(function (p) { return p[0]; }));
      return {
        text: fromText + 'は ' + unitName + 'ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: rule,
        explain: fromText + 'は ' + ans + 'です。' + rule,
        check: { kind: 'kasa-convert', ml: ml, fmt: fmt }
      };
    }
    if (kind === 2) {
      /* 多い・少ないをくらべる */
      var most = rng.int(2) === 0;
      if (rng.int(2) === 0) {
        var names = [
          { name: '赤い ます', color: '#e05252' },
          { name: '青い ます', color: '#4a90d9' },
          { name: '黄色い ます', color: '#e8b93c' }
        ];
        var vals = [];
        while (vals.length < 3) {
          var v = rng.range(2, 9) * 100;
          if (vals.indexOf(v) < 0) vals.push(v);
        }
        var items = names.map(function (n, i) { return { name: n.name, color: n.color, ml: vals[i] }; });
        var target = items.slice().sort(function (x, y) { return most ? y.ml - x.ml : x.ml - y.ml; })[0];
        ans = target.name;
        q = uniqStrChoices(rng, ans, items.filter(function (x) { return x !== target; }).map(function (x) {
          return [x.name, '目もりを 読んで、dLの 数で くらべましょう。'];
        }).concat([['どれも 同じ かさ', '目もりを 読んで、dLの 数で くらべましょう。']]));
        return {
          text: '水が いちばん ' + (most ? '多い' : '少ない') + 'のは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'それぞれの ますの 目もりを 読んで、dLの 数で くらべましょう。',
          explain: 'いちばん ' + (most ? '多い' : '少ない') + 'のは ' + ans + '（' + kasaStr(target.ml) + '）です。',
          visual: { type: 'kasa', containers: items.map(function (x) {
            return { label: x.name, ml: x.ml, maxMl: 1000, unit: 'dL', stepMl: 100, color: x.color };
          }) },
          check: { kind: 'kasa-compare', items: items, most: most }
        };
      }
      /* 単位のちがうかさをくらべる */
      var base = rng.range(8, 18) * 100;
      var offs = rng.shuffle([-300, -100, 100, 300]).slice(0, 2);
      var mls = [base, base + offs[0], base + offs[1]];
      var labels = ['あ', 'い', 'う'];
      var shown = mls.map(function (m, i) {
        var s = i === 0 ? kasaStr(m) : i === 1 ? (m / 100) + 'dL' : m + 'mL';
        return labels[i] + ' ' + s;
      });
      var ti = mls.indexOf(most ? Math.max.apply(null, mls) : Math.min.apply(null, mls));
      ans = labels[ti];
      q = uniqStrChoices(rng, ans, labels.filter(function (l) { return l !== ans; }).map(function (l) {
        return [l, 'たんいを そろえてから くらべましょう。1Lは 10dL、1dLは 100mLです。'];
      }).concat([['どれも 同じ かさ', 'たんいを そろえてから くらべましょう。']]));
      return {
        text: shown.join('、') + '。いちばん ' + (most ? '多い' : '少ない') + 'のは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'たんいを dLに そろえてから くらべましょう。1Lは 10dLです。',
        explain: 'dLに そろえると ' + mls.map(function (m) { return (m / 100) + 'dL'; }).join('、') +
          'で、いちばん ' + (most ? '多い' : '少ない') + 'のは ' + ans + 'です。',
        check: { kind: 'kasa-compare-text', mls: mls, most: most }
      };
    }
    if (kind === 3) {
      /* かさの計算 */
      var add = rng.int(2) === 0;
      var aMl, bMl;
      if (level === 0) {
        a = rng.range(3, 8); b = rng.range(1, 9);
        if (add && a + b > 10) b = 10 - a;
        if (!add && b >= a) b = a - 1;
        aMl = a * 100; bMl = b * 100;
      } else if (rng.int(3) === 0) {
        aMl = rng.range(2, 9) * 100; bMl = rng.range(1, 9) * 100;
        if (!add && bMl >= aMl) { var t0 = aMl; aMl = bMl + 200; bMl = t0; }
      } else {
        aMl = rng.range(6, 24) * 100; bMl = rng.range(2, 12) * 100;
        if (!add && bMl >= aMl) aMl = bMl + rng.range(2, 8) * 100;
      }
      ml = add ? aMl + bMl : aMl - bMl;
      ans = kasaStr(ml);
      q = uniqStrChoices(rng, ans, kasaWrongs(ml, 'LdL', [
        '10dLで 1Lに なります。dLの 数を たしかめましょう。',
        'たんいを そろえて、dLどうしで 計算しましょう。'
      ]).concat([[kasaStr(add ? Math.abs(aMl - bMl) : aMl + bMl),
        add ? 'あわせる ので たし算です。' : 'のこりや ちがいを きく ので ひき算です。']])
        .filter(function (p) { return p[0] !== ans; }));
      return {
        text: kasaStr(aMl) + (add ? 'と ' : 'から ') + kasaStr(bMl) +
          (add ? 'を あわせると' : 'を つかうと のこりは') + ' どれだけに なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'たんいを そろえて dLで 計算しましょう。10dLで 1Lに なります。',
        explain: kasaStr(aMl) + (add ? '＋' : '－') + kasaStr(bMl) + '＝' + ans + 'です。',
        check: { kind: 'kasa-calc', aMl: aMl, bMl: bMl, add: add }
      };
    }
    if (kind === 4) {
      /* 量感（どれくらいか） */
      var est = rng.pick([
        { thing: 'コップ 1ぱいの 水', ans: '2dLくらい', wrongs: ['2mLくらい', '2Lくらい', '20Lくらい'] },
        { thing: 'ぎゅうにゅうの パック 1本', ans: '1Lくらい', wrongs: ['1dLくらい', '10Lくらい', '10mLくらい'] },
        { thing: 'ペットボトル 1本の お茶', ans: '500mLくらい', wrongs: ['5mLくらい', '5Lくらい', '50mLくらい'] },
        { thing: 'やかん 1ぱいの 水', ans: '2Lくらい', wrongs: ['2dLくらい', '20Lくらい', '20mLくらい'] },
        { thing: 'バケツ 1ぱいの 水', ans: '10Lくらい', wrongs: ['1Lくらい', '100mLくらい', '100Lくらい'] },
        { thing: 'すいとう 1本の 水', ans: '1Lくらい', wrongs: ['1dLくらい', '10Lくらい', '100mLくらい'] }
      ]);
      ans = est.ans;
      q = uniqStrChoices(rng, ans, est.wrongs.map(function (w) {
        return [w, '1Lは ぎゅうにゅうの パック 1本くらい、1dLは コップ 半分くらいです。'];
      }));
      return {
        text: est.thing + 'の かさは どれくらいですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1Lは ぎゅうにゅうの パック 1本くらいです。',
        explain: est.thing + 'の かさは ' + ans + 'です。',
        check: { kind: 'kasa-estimate', thing: est.thing, ans: est.ans }
      };
    }
    /* kind 5 文章題 */
    if (rng.int(3) === 0) {
      /* あと何dLで1L */
      a = rng.range(2, 9);
      var need = 10 - a;
      ans = need + 'dL';
      q = uniqStrChoices(rng, ans, [
        [a + 'dL', 'それは いま 入って いる 分です。1L（10dL）まで あと 何dLかを 考えましょう。'],
        [(need + 1) + 'dL', '1Lは 10dLです。10－' + a + 'を 計算しましょう。'],
        [(need - 1) + 'dL', '1Lは 10dLです。10－' + a + 'を 計算しましょう。'],
        [(need + 2) + 'dL', '1Lは 10dLです。']
      ].filter(function (p) { return parseInt(p[0], 10) > 0; }));
      return {
        text: 'ますに 水が ' + a + 'dL 入って います。あと 何dL 入れると 1Lに なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1Lは 10dLです。10－' + a + 'を 計算しましょう。',
        explain: '10－' + a + '＝' + need + 'で、あと ' + ans + 'です。',
        visual: { type: 'kasa', containers: [{ label: '水', ml: a * 100, maxMl: 1000, unit: 'dL', stepMl: 100 }] },
        check: { kind: 'kasa-fill', ml: a * 100 }
      };
    }
    var addW = rng.int(2) === 0;
    var waMl = rng.range(5, 22) * 100, wbMl = rng.range(2, 12) * 100;
    if (!addW && wbMl >= waMl) waMl = wbMl + rng.range(2, 9) * 100;
    ml = addW ? waMl + wbMl : waMl - wbMl;
    ans = kasaStr(ml);
    var scenes = addW ? [
      'ジュースが ' + kasaStr(waMl) + ' あります。' + kasaStr(wbMl) + ' 買いました。あわせて どれだけに なりましたか。',
      '水が ' + kasaStr(waMl) + ' 入った バケツに、' + kasaStr(wbMl) + ' たしました。ぜんぶで どれだけに なりましたか。'
    ] : [
      'お茶が ' + kasaStr(waMl) + ' あります。' + kasaStr(wbMl) + ' のみました。のこりは どれだけですか。',
      '水が ' + kasaStr(waMl) + ' あります。花に ' + kasaStr(wbMl) + ' やりました。のこりは どれだけですか。'
    ];
    q = uniqStrChoices(rng, ans, kasaWrongs(ml, 'LdL', [
      '10dLで 1Lに なります。dLの 数を たしかめましょう。',
      'たんいを そろえて、dLどうしで 計算しましょう。'
    ]).concat([[kasaStr(addW ? Math.abs(waMl - wbMl) : waMl + wbMl),
      addW ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。']])
      .filter(function (p) { return p[0] !== ans; }));
    return {
      text: rng.pick(scenes),
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: (addW ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。') +
        'たんいを そろえて dLで 計算しましょう。',
      explain: kasaStr(waMl) + (addW ? '＋' : '－') + kasaStr(wbMl) + '＝' + ans + 'です。',
      check: { kind: 'kasa-word', aMl: waMl, bMl: wbMl, add: addW }
    };
  }

  /* ---- 下14 100cmを こえる 長さ ---- */
  function mStr(cm) {
    if (cm < 100) return cm + 'cm';
    var m = Math.floor(cm / 100), r = cm % 100;
    return m + 'm' + (r ? r + 'cm' : '');
  }
  function mFmt(cm, fmt) {
    if (fmt === 'm') return (cm / 100) + 'm';
    if (fmt === 'cm') return cm + 'cm';
    return mStr(cm);
  }
  function mWrongs(cm, hints) {
    var offs = [10, -10, 100, -100, 20, -20, 50, -50];
    return offs.filter(function (o) { return cm + o > 0; }).map(function (o) {
      return [mStr(cm + o), Math.abs(o) === 100 ? hints[0] : hints[1]];
    });
  }
  function makeSansu14(rng, level, mode) {
    var kind = rng.int(6);
    var q, ans, a, b, cm;
    if (kind === 0) {
      /* まきじゃくを読む */
      cm = level === 0 ? rng.pick([100, 150, 200, 250, 300]) :
           level === 1 ? rng.range(11, 29) * 10 :
           level === 2 ? rng.range(21, 59) * 5 :
           rng.range(105, 295);
      ans = mStr(cm);
      var zeroDrop = cm % 100 >= 10 && cm % 100 < 100 && cm % 10 === 0
        ? Math.floor(cm / 100) + 'm' + (Math.floor((cm % 100) / 10)) + 'cm' : null;
      q = uniqStrChoices(rng, ans, [
        [mStr(cm + 10), '目もりを 1つ 読みちがえて いないかな。小さい 目もり1つは 10cmです。'],
        [mStr(cm - 10), '目もりを 1つ 読みちがえて いないかな。小さい 目もり1つは 10cmです。'],
        [cm + 'm', 'たんいを たしかめましょう。100cmで 1mに なります。'],
        zeroDrop ? [zeroDrop, '0を わすれて いないかな。' + mStr(cm) + 'は ' + cm + 'cmです。'] : null,
        [mStr(cm + 100), '1mの 目もりを 数えましょう。100cmで 1mです。'],
        [mStr(cm - 100), '1mの 目もりを 数えましょう。100cmで 1mです。']
      ].filter(Boolean).filter(function (p) { return parseInt(p[0], 10) > 0; }));
      return {
        text: 'まきじゃくで はかった 長さは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1mの 目もりから 数えましょう。小さい 目もり1つは 10cmです。',
        explain: '長さは ' + ans + '（' + cm + 'cm）です。100cmで 1mに なります。',
        visual: { type: 'tape', cm: cm, maxCm: 300, label: 'はかるもの' },
        check: { kind: 'm-tape', cm: cm }
      };
    }
    if (kind === 1) {
      /* 単位の換算 */
      var sub = rng.pick(['m-cm', 'cm-m', 'mcm-cm', 'cm-mcm']);
      var fromText, fmt, rule;
      if (sub === 'm-cm') { a = rng.range(1, 5); cm = a * 100; fromText = a + 'm'; fmt = 'cm'; rule = '1mは 100cmです。'; }
      else if (sub === 'cm-m') { a = rng.range(1, 5) * 100; cm = a; fromText = a + 'cm'; fmt = 'm'; rule = '100cmで 1mに なります。'; }
      else if (sub === 'mcm-cm') { a = rng.range(1, 3); b = rng.pick([5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]); cm = a * 100 + b; fromText = a + 'm' + b + 'cm'; fmt = 'cm'; rule = '1mは 100cmです。mの 分を cmに してから たしましょう。'; }
      else { cm = rng.range(105, 395); if (cm % 100 === 0) cm += 10; fromText = cm + 'cm'; fmt = 'mcm'; rule = '100cmで 1mに なります。'; }
      ans = mFmt(cm, fmt);
      var unitName = fmt === 'mcm' ? '何m 何cm' : '何' + fmt;
      q = uniqStrChoices(rng, ans, [
        [mFmt(cm * 10, fmt), '0が 1つ 多く なって いないかな。' + rule],
        [mFmt(cm / 10, fmt), '0が 1つ 少なく なって いないかな。' + rule],
        [ans.replace(/[0-9]+/, function (s) { return +s + 1; }), rule + 'もう いちど 数えましょう。'],
        [ans.replace(/[0-9]+/, function (s) { return Math.max(1, +s - 1); }), rule + 'もう いちど 数えましょう。']
      ]);
      return {
        text: fromText + 'は ' + unitName + 'ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: rule,
        explain: fromText + 'は ' + ans + 'です。' + rule,
        check: { kind: 'm-convert', cm: cm, fmt: fmt }
      };
    }
    if (kind === 2) {
      /* 長い・みじかいをくらべる（単位のちがう長さ） */
      var longest = rng.int(2) === 0;
      var base = rng.range(90, 260);
      var offs = rng.shuffle([-40, -20, 20, 40, 60]).slice(0, 2);
      var cms = [base, base + offs[0], base + offs[1]];
      var labels = ['あ', 'い', 'う'];
      var shown = cms.map(function (c, i) {
        var s = i === 0 ? mStr(c) : i === 1 ? c + 'cm' : mStr(c);
        return labels[i] + ' ' + s;
      });
      var ti = cms.indexOf(longest ? Math.max.apply(null, cms) : Math.min.apply(null, cms));
      ans = labels[ti];
      q = uniqStrChoices(rng, ans, labels.filter(function (l) { return l !== ans; }).map(function (l) {
        return [l, 'たんいを cmに そろえてから くらべましょう。1mは 100cmです。'];
      }).concat([['どれも 同じ 長さ', 'たんいを cmに そろえてから くらべましょう。']]));
      return {
        text: shown.join('、') + '。いちばん ' + (longest ? '長い' : 'みじかい') + 'のは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'たんいを cmに そろえてから くらべましょう。1mは 100cmです。',
        explain: 'cmに そろえると ' + cms.map(function (c) { return c + 'cm'; }).join('、') +
          'で、いちばん ' + (longest ? '長い' : 'みじかい') + 'のは ' + ans + 'です。',
        check: { kind: 'm-compare', cms: cms, longest: longest }
      };
    }
    if (kind === 3) {
      /* 長さの計算 */
      var add = rng.int(2) === 0;
      var aCm, bCm;
      if (level === 0) {
        aCm = rng.range(1, 2) * 100 + rng.pick([0, 20, 30, 50, 50]);
        bCm = rng.pick([20, 30, 40, 50, 50, 100]);
        if (!add && bCm >= aCm) bCm = 20;
      } else {
        aCm = rng.range(6, 28) * 10; bCm = rng.range(2, 15) * 10;
        if (!add && bCm >= aCm) aCm = bCm + rng.range(3, 12) * 10;
      }
      cm = add ? aCm + bCm : aCm - bCm;
      ans = mStr(cm);
      q = uniqStrChoices(rng, ans, mWrongs(cm, [
        '100cmで 1mに なります。くり上がり・くり下がりを たしかめましょう。',
        'mは m、cmは cmで 計算しましょう。'
      ]).concat([[mStr(add ? Math.abs(aCm - bCm) : aCm + bCm),
        add ? 'あわせる ので たし算です。' : 'のこりや ちがいを きく ので ひき算です。']])
        .filter(function (p) { return p[0] !== ans; }));
      return {
        text: mStr(aCm) + (add ? 'と ' : 'から ') + mStr(bCm) +
          (add ? 'を あわせると' : 'を きると のこりは') + ' どれだけに なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'mは m、cmは cmで 計算しましょう。100cmで 1mに なります。',
        explain: mStr(aCm) + (add ? '＋' : '－') + mStr(bCm) + '＝' + ans + 'です。',
        visual: add
          ? { type: 'obi', parts: [{ cm: aCm, label: mStr(aCm) }, { cm: bCm, label: mStr(bCm) }], total: '□' }
          : { type: 'obi', parts: [{ cm: cm, label: '□' }, { cm: bCm, label: mStr(bCm) }], total: mStr(aCm) },
        check: { kind: 'm-calc', aCm: aCm, bCm: bCm, add: add }
      };
    }
    if (kind === 4) {
      /* 見当（何mくらいか） */
      var est = rng.pick([
        { thing: 'ドアの 高さ', ans: '2mくらい', wrongs: ['2cmくらい', '20mくらい', '20cmくらい'] },
        { thing: 'こくばんの よこの 長さ', ans: '4mくらい', wrongs: ['4cmくらい', '40mくらい', '40cmくらい'] },
        { thing: 'きょうしつの よこの 長さ', ans: '8mくらい', wrongs: ['8cmくらい', '80mくらい', '80cmくらい'] },
        { thing: '2年生の からだの 高さ', ans: '1m20cmくらい', wrongs: ['12mくらい', '20cmくらい', '12cmくらい'] },
        { thing: 'バスの 長さ', ans: '10mくらい', wrongs: ['1mくらい', '100cmくらい', '100mくらい'] },
        { thing: 'りょう手を ひろげた 長さ', ans: '1m20cmくらい', wrongs: ['12mくらい', '20cmくらい', '12cmくらい'] }
      ]);
      ans = est.ans;
      q = uniqStrChoices(rng, ans, est.wrongs.map(function (w) {
        return [w, '1mは ドアの 半分より 高いくらい、りょう手を ひろげた 長さに 近いです。'];
      }));
      return {
        text: est.thing + 'は どれくらいですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1mは、りょう手を ひろげた 長さに 近いです。何m{分|ぶん}か 考えましょう。',
        explain: est.thing + 'は ' + ans + 'です。',
        check: { kind: 'm-estimate', thing: est.thing, ans: est.ans }
      };
    }
    /* kind 5 文章題 */
    if (rng.int(3) === 0) {
      /* あと何cmで○m */
      var goalM = rng.range(2, 3);
      var have = goalM * 100 - rng.pick([10, 20, 30, 40, 50, 60, 70, 80]);
      var need = goalM * 100 - have;
      ans = need + 'cm';
      q = uniqStrChoices(rng, ans, [
        [(need + 10) + 'cm', goalM + 'mは ' + (goalM * 100) + 'cmです。' + (goalM * 100) + '－' + have + 'を 計算しましょう。'],
        [(need - 10) + 'cm', goalM + 'mは ' + (goalM * 100) + 'cmです。' + (goalM * 100) + '－' + have + 'を 計算しましょう。'],
        [have + 'cm', 'それは いまの 長さです。あと 何cmかを 考えましょう。'],
        [(need + 100) + 'cm', '100cmで 1mに なります。']
      ].filter(function (p) { return parseInt(p[0], 10) > 0; }));
      return {
        text: mStr(have) + 'の テープが あります。あと 何cm あると ' + goalM + 'mに なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: goalM + 'mは ' + (goalM * 100) + 'cmです。' + (goalM * 100) + '－' + have + 'を 計算しましょう。',
        explain: (goalM * 100) + '－' + have + '＝' + need + 'で、あと ' + ans + 'です。',
        visual: { type: 'tape', cm: have, maxCm: goalM * 100, label: 'テープ' },
        check: { kind: 'm-fill', cm: have, goalM: goalM }
      };
    }
    var addW = rng.int(2) === 0;
    var waCm = rng.range(8, 26) * 10, wbCm = rng.range(3, 14) * 10;
    if (!addW && wbCm >= waCm) waCm = wbCm + rng.range(4, 12) * 10;
    /* レベル2からは「1m35cm」のような 10の まとまりでない 長さも 出す */
    if (level >= 2 && rng.int(2) === 0) { waCm += rng.range(1, 9); wbCm += rng.range(1, 9); }
    cm = addW ? waCm + wbCm : waCm - wbCm;
    ans = mStr(cm);
    var scenes = addW ? [
      mStr(waCm) + 'の ひもと ' + mStr(wbCm) + 'の ひもを つなぎました。あわせて どれだけに なりましたか。',
      'テープを ' + mStr(waCm) + 'と ' + mStr(wbCm) + ' つかいました。あわせて どれだけ つかいましたか。'
    ] : [
      mStr(waCm) + 'の テープから ' + mStr(wbCm) + 'を きって つかいました。のこりは どれだけですか。',
      mStr(waCm) + 'の ロープから ' + mStr(wbCm) + 'を きりました。のこりは どれだけですか。'
    ];
    q = uniqStrChoices(rng, ans, mWrongs(cm, [
      '100cmで 1mに なります。くり上がり・くり下がりを たしかめましょう。',
      'mは m、cmは cmで 計算しましょう。'
    ]).concat([[mStr(addW ? Math.abs(waCm - wbCm) : waCm + wbCm),
      addW ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。']])
      .filter(function (p) { return p[0] !== ans; }));
    return {
      text: rng.pick(scenes),
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: (addW ? 'あわせる ので たし算です。' : 'のこりを きく ので ひき算です。') +
        'mは m、cmは cmで 計算しましょう。',
      explain: mStr(waCm) + (addW ? '＋' : '－') + mStr(wbCm) + '＝' + ans + 'です。',
      check: { kind: 'm-word', aCm: waCm, bCm: wbCm, add: addW }
    };
  }


  /* ---- 上9 しきと 計算 ---- */
  function makeSansu09(rng, level, mode) {
    var kind = rng.int(6);
    var q, ans, a, b, c, s;
    var hi = level === 0 ? 30 : level === 1 ? 60 : 99;
    if (kind === 0) {
      /* （　）を使った式の計算 */
      var sub = rng.int(level >= 2 ? 4 : 3);
      var expr, value, ignore, firstText;
      if (sub === 0) {
        a = rng.range(6, hi - 10); b = rng.range(4, 30); c = rng.range(3, a + b - 3);
        expr = '（' + a + '＋' + b + '）－' + c; value = a + b - c; ignore = a + (b - c);
        firstText = a + '＋' + b + '＝' + (a + b);
      } else if (sub === 1) {
        b = rng.range(6, 35); c = rng.range(4, 30); a = b + c + rng.range(4, 40);
        expr = a + '－（' + b + '＋' + c + '）'; value = a - (b + c); ignore = a - b + c;
        firstText = b + '＋' + c + '＝' + (b + c);
      } else if (sub === 2) {
        b = rng.range(9, 45); c = rng.range(3, b - 3); a = rng.range(5, 45);
        expr = a + '＋（' + b + '－' + c + '）'; value = a + (b - c); ignore = a + b - c;
        firstText = b + '－' + c + '＝' + (b - c);
      } else {
        b = rng.range(12, 45); c = rng.range(3, b - 5); a = rng.range(b - c + 5, 95);
        expr = a + '－（' + b + '－' + c + '）'; value = a - (b - c); ignore = a - b - c;
        firstText = b + '－' + c + '＝' + (b - c);
      }
      ans = value;
      q = uniqChoices(rng, ans, [ignore, ans + 10, ans - 10, ans + 1, ans - 1]);
      return {
        text: expr + ' ＝ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: '（　）の中を 先に 計算します。まず ' + firstText + 'です。',
        explain: '（　）の中を 先に 計算して ' + firstText + '、つぎに 計算すると ' + expr + '＝' + value + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [ignore, '（　）の中を 先に 計算しましょう。左から じゅんに 計算して いないかな。'],
          [ans + 10, '十の くらいを たしかめましょう。（　）の中は ' + firstText + 'です。'],
          [ans - 10, '十の くらいを たしかめましょう。（　）の中は ' + firstText + 'です。']
        ]),
        visual: (sub === 0 && a <= 15 && b <= 12 && c <= 12)
          ? { type: 'dotgroups', groups: [{ n: a, color: '#e05252' }, { n: b, color: '#4a90d9' }, { n: c, color: '#999999' }],
              ops: ['＋', '－'], bracket: [0, 1], caption: expr }
          : undefined,
        check: { kind: 'shiki-paren', expr: expr, value: value }
      };
    }
    if (kind === 1) {
      /* 場めんに合う式を選ぶ・作る */
      var sub1 = rng.int(4);
      var scene, correct, wrongs;
      if (sub1 === 0) {
        a = rng.range(15, 60); b = rng.range(6, 30); c = rng.range(3, a + b - 5); if (c === b) c += 2;
        scene = 'あめが ' + a + 'こ あります。' + b + 'こ 買って、あわせた 中から ' + c + 'こ たべました。のこりは 何こですか。';
        correct = '（' + a + '＋' + b + '）－' + c;
        wrongs = [
          [a + '＋' + b + '＋' + c, 'たべた 分は ひきます。あわせてから ひく しきに しましょう。'],
          [a + '－（' + b + '＋' + c + '）', '買った 分は たします。まず ' + a + '＋' + b + 'を 計算する しきです。'],
          ['（' + a + '－' + b + '）＋' + c, '買うと ふえるので たし算、たべると へるので ひき算です。']
        ];
      } else if (sub1 === 1) {
        b = rng.range(5, 30); c = rng.range(4, 30); if (c === b) c += 3;
        a = b + rng.range(8, 45);
        scene = 'シールが ' + a + 'まい あります。' + b + 'まい あげて、' + c + 'まい もらいました。いま 何まい ありますか。';
        correct = a + '－' + b + '＋' + c;
        wrongs = [
          [a + '＋' + b + '－' + c, 'あげると へるので ひき算、もらうと ふえるので たし算です。'],
          [a + '－（' + b + '＋' + c + '）', 'もらった 分は たします。' + c + 'の 前は ＋に なります。'],
          [a + '＋' + b + '＋' + c, 'あげた 分は ひきます。' + b + 'の 前は －に なります。']
        ];
      } else if (sub1 === 2) {
        b = rng.range(5, 28); c = rng.range(4, 28); a = b + c + rng.range(6, 40);
        scene = 'あめを ' + b + 'こと ' + c + 'こ 買ったら、ぜんぶで ' + a + 'こに なりました。はじめに 何こ ありましたか。';
        correct = a + '－（' + b + '＋' + c + '）';
        wrongs = [
          [a + '＋' + b + '＋' + c, 'はじめの 数は、ぜんぶの 数から 買った 分を ひいて もとめます。'],
          [a + '－' + b + '＋' + c, '買った 分は ' + b + 'こも ' + c + 'こも ひきます。（　）で まとめて ひきましょう。'],
          [a + '－（' + b + '－' + c + '）', '買った 分は あわせて ひきます。（　）の中は たし算です。']
        ];
      } else {
        a = rng.range(8, 45); b = rng.range(6, 40); c = rng.range(5, 35);
        scene = '赤い 花が ' + a + '本、青い 花が ' + b + '本、黄色い 花が ' + c + '本 あります。ぜんぶで 何本ですか。';
        correct = a + '＋' + b + '＋' + c;
        wrongs = [
          [a + '＋' + b + '－' + c, 'ぜんぶの 数なので、黄色い 花の 分も たします。'],
          [a + '－' + b + '＋' + c, 'ぜんぶの 数なので、青い 花の 分も たします。'],
          ['（' + a + '＋' + b + '）－' + c, 'へる 分は ありません。3つの 数を ぜんぶ たします。']
        ];
      }
      q = uniqStrChoices(rng, correct, wrongs);
      return {
        text: scene + '答えを もとめる しきは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'ふえる 分は たし算、へる 分は ひき算です。先に まとめる ところは（　）で かこみます。',
        explain: 'しきは ' + correct + 'です。',
        check: { kind: 'shiki-expr-choice', expr: correct, a: a, b: b, c: c, sub: sub1 }
      };
    }
    if (kind === 2) {
      /* たし算のきまり（入れかえ・まとまり） */
      var sub2 = rng.int(4);
      if (sub2 === 0) {
        a = rng.range(7, hi); b = rng.range(6, hi); if (b === a) b += 4;
        ans = a;
        q = uniqChoices(rng, ans, [b, a + b, a + 1, a - 1, b + 10]);
        return {
          text: a + ' ＋ ' + b + ' ＝ ' + b + ' ＋ □　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: 'たし算は、数を 入れかえても 答えは 同じです。',
          explain: a + '＋' + b + 'と ' + b + '＋' + a + 'は、入れかえただけなので 答えは 同じです。□は ' + a + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [b, 'それは もう 1つの 数です。入れかえると、□には ' + a + 'が 入ります。'],
            [a + b, 'それは たし算の 答えです。□には 入れかえた 数が 入ります。']
          ]),
          check: { kind: 'shiki-law-fill', form: 'exchange', a: a, b: b, c: 0 }
        };
      }
      if (sub2 === 1) {
        a = rng.range(6, 60); b = rng.range(5, 50); c = rng.range(4, 45);
        if (b === c) b += 3;
        ans = b;
        q = uniqChoices(rng, ans, [c, a, b + 10, b - 1, a + b]);
        return {
          text: '（' + a + ' ＋ ' + b + '）＋ ' + c + ' ＝ ' + a + ' ＋（□ ＋ ' + c + '）　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: '3つの 数の たし算は、どこを 先に たしても 答えは 同じです。',
          explain: '先に たす ところが かわっただけなので、□は ' + b + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [c, c + 'は もう 書いて あります。3つの 数は ' + a + 'と ' + b + 'と ' + c + 'です。'],
            [a, a + 'は もう 書いて あります。3つの 数は ' + a + 'と ' + b + 'と ' + c + 'です。']
          ]),
          check: { kind: 'shiki-law-fill', form: 'assoc', a: a, b: b, c: c }
        };
      }
      if (sub2 === 2) {
        a = rng.range(9, 55); b = rng.range(7, 45); c = rng.range(5, 40);
        var correct2 = c + '＋' + a + '＋' + b;
        q = uniqStrChoices(rng, correct2, [
          [a + '＋' + b + '－' + c, 'ひき算に なると 答えが かわります。たし算の まま 入れかえましょう。'],
          [(a + 10) + '＋' + b + '＋' + c, '数が 10 大きく なって います。同じ 3つの 数で 入れかえましょう。'],
          [a + '－' + b + '＋' + c, 'ひき算に なると 答えが かわります。']
        ]);
        return {
          text: a + '＋' + b + '＋' + c + 'と 答えが 同じに なる しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'たし算は、数を 入れかえても 答えは 同じです。',
          explain: correct2 + 'は、同じ 3つの 数を 入れかえただけなので 答えは 同じです。',
          check: { kind: 'shiki-law-equal', expr: correct2, a: a, b: b, c: c }
        };
      }
      /* 100を先に作る組を見つける */
      a = rng.pick([24, 27, 32, 36, 38, 43, 47, 52, 58, 64, 67, 73, 76, 82]);
      c = 100 - a;
      b = rng.range(15, 65);
      if (a + b === 100 || b + c === 100) b += 7;
      var correct3 = '（' + a + '＋' + c + '）＋' + b;
      q = uniqStrChoices(rng, correct3, [
        ['（' + a + '＋' + b + '）＋' + c, 'その 2つを たしても 100に なりません。あわせて 100に なる 組を さがしましょう。'],
        ['（' + b + '＋' + c + '）＋' + a, 'その 2つを たしても 100に なりません。あわせて 100に なる 組を さがしましょう。'],
        ['（' + a + '＋' + (c + 10) + '）＋' + b, '数が かわって います。同じ 3つの 数で 100を 作りましょう。']
      ]);
      return {
        text: a + '＋' + b + '＋' + c + 'を 計算します。100を 先に 作る しきは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'あわせて 100に なる 2つの 数を さがしましょう。たし算は 入れかえても 答えは 同じです。',
        explain: a + '＋' + c + '＝100なので、' + correct3 + 'と すると 100＋' + b + '＝' + (100 + b) + 'と かんたんです。',
        check: { kind: 'shiki-make100', a: a, b: b, c: c }
      };
    }
    if (kind === 3) {
      /* たし算とひき算の関係 */
      a = rng.range(12, 75); b = rng.range(9, 65); if (b === a) b += 3; s = a + b;
      var sub3 = rng.int(6);
      if (sub3 === 5) {
        var correct4 = s + '－' + a + '＝' + b;
        q = uniqStrChoices(rng, correct4, [
          [s + '＋' + a + '＝' + (s + a), 'たしかめは、答えから 1つの 数を ひきます。'],
          a > b ? [a + '－' + b + '＝' + (a - b), 'たしかめは、答えの ' + s + 'から ひく しきです。']
                : [s + '＋' + b + '＝' + (s + b), 'たしかめは、答えから 1つの 数を ひきます。'],
          [b + '＋' + s + '＝' + (b + s), 'たしかめは、答えから 1つの 数を ひきます。']
        ]);
        return {
          text: a + '＋' + b + '＝' + s + 'の たしかめに なる しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'たし算の 答えから 1つの 数を ひくと、もう 1つの 数に なります。',
          explain: s + '－' + a + '＝' + b + 'で、もう 1つの 数に なるので たしかめに なります。',
          visual: { type: 'blocks', text: a + ' ＋ ' + b + ' ＝ ' + s },
          check: { kind: 'shiki-check-eq', a: a, b: b, s: s }
        };
      }
      var forms = [
        { text: a + ' ＋ ' + b + ' ＝ ' + s + 'です。' + s + ' － ' + a + ' ＝ □', ans: b, form: 's-a' },
        { text: a + ' ＋ ' + b + ' ＝ ' + s + 'です。' + s + ' － ' + b + ' ＝ □', ans: a, form: 's-b' },
        { text: '□ ＋ ' + b + ' ＝ ' + s + '　□に 入る 数は どれですか。', ans: a, form: 'plus-b' },
        { text: a + ' ＋ □ ＝ ' + s + '　□に 入る 数は どれですか。', ans: b, form: 'a-plus' },
        { text: '□ － ' + a + ' ＝ ' + b + '　□に 入る 数は どれですか。', ans: s, form: 'minus-a' }
      ];
      var f = forms[sub3];
      ans = f.ans;
      q = uniqChoices(rng, ans, [s, a, b, ans + 10, ans - 10, ans + 1]);
      return {
        text: f.text + (f.text.indexOf('□に') >= 0 ? '' : '　□に 入る 数は どれですか。'),
        choices: q.choices, answer: q.answer,
        hint: (sub3 <= 1 ? a + '＋' + b + '＝' + s + 'を つかいます。' : '') +
          '答えから 1つの 数を ひくと、もう 1つの 数に なります。',
        explain: a + '＋' + b + '＝' + s + 'なので、□は ' + ans + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [s, 'それは たし算の 答えです。' + s + 'から ひいて 考えましょう。'],
          [ans + 10, '十の くらいを たしかめましょう。' + a + '＋' + b + '＝' + s + 'です。'],
          [ans - 10, '十の くらいを たしかめましょう。' + a + '＋' + b + '＝' + s + 'です。']
        ]),
        /* □の ある しき（plus-b・a-plus・minus-a）に 答えの 入った しきを 見せない */
        visual: sub3 <= 1 ? { type: 'blocks', text: a + ' ＋ ' + b + ' ＝ ' + s } : undefined,
        tool: { type: 'numjump', start: f.form === 's-a' || f.form === 's-b' ? s : f.form === 'plus-b' ? b : a },
        check: { kind: 'shiki-relation', form: f.form, a: a, b: b, s: s }
      };
    }
    if (kind === 4) {
      /* 工夫した計算 */
      var sub4 = rng.int(level >= 1 ? 4 : 2);
      var expr4, value4, explain4, hint4, ignore4;
      if (sub4 === 0) {
        a = rng.pick([24, 27, 32, 36, 38, 43, 47, 52, 58, 64, 67, 73, 76, 82]);
        c = 100 - a; b = rng.range(16, 68);
        if (a + b === 100 || b + c === 100) b += 6;
        expr4 = a + '＋' + b + '＋' + c; value4 = 100 + b; ignore4 = value4 - 10;
        hint4 = a + 'と ' + c + 'を 先に たすと 100に なります。';
        explain4 = a + '＋' + c + '＝100を 先に 作ると、100＋' + b + '＝' + value4 + 'です。';
      } else if (sub4 === 1) {
        a = rng.range(23, 78); if (a % 10 === 0) a += 3;
        c = (10 - (a % 10)) + rng.pick([10, 20, 30, 40]);
        b = rng.range(14, 55);
        expr4 = a + '＋' + b + '＋' + c; value4 = a + b + c; ignore4 = value4 + 10;
        hint4 = a + 'と ' + c + 'を 先に たすと、きりの よい 数に なります。';
        explain4 = a + '＋' + c + '＝' + (a + c) + 'を 先に 作ると、' + (a + c) + '＋' + b + '＝' + value4 + 'です。';
      } else if (sub4 === 2) {
        b = rng.range(13, 48); if (b % 10 === 0) b += 3;
        c = (10 - (b % 10)) + rng.pick([0, 10, 20]);
        a = b + c + rng.range(15, 55);
        expr4 = a + '－' + b + '－' + c; value4 = a - b - c; ignore4 = a - b + c;
        hint4 = 'ひく 分を あわせると ' + b + '＋' + c + '＝' + (b + c) + 'です。' + a + 'から まとめて ひきましょう。';
        explain4 = a + '－（' + b + '＋' + c + '）＝' + a + '－' + (b + c) + '＝' + value4 + 'です。';
      } else {
        a = rng.pick([98, 99, 97, 89, 79, 69]);
        b = rng.range(18, 65);
        expr4 = a + '＋' + b; value4 = a + b; ignore4 = value4 + (a % 10 === 9 ? 1 : 2);
        var round = a + (a % 10 === 9 ? 1 : 2);
        hint4 = a + 'は ' + round + 'に 近い 数です。' + round + '＋' + b + 'を 計算してから 直しましょう。';
        explain4 = round + '＋' + b + '＝' + (round + b) + 'から ' + (round - a) + 'を ひいて、' + value4 + 'です。';
      }
      ans = value4;
      q = uniqChoices(rng, ans, [ignore4, ans + 10, ans - 10, ans + 1, ans - 1]);
      return {
        text: expr4 + ' ＝ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: hint4,
        explain: explain4,
        machigai: makeMachigai(q.choices, ans, [
          [ignore4, sub4 === 2 ? 'ひく 分は どちらも ひきます。あわせて まとめて ひきましょう。'
                                : 'くふうの あと、数を 直す ところを たしかめましょう。' + hint4],
          [ans + 10, '十の くらいを たしかめましょう。' + hint4],
          [ans - 10, '十の くらいを たしかめましょう。' + hint4]
        ]),
        check: { kind: 'shiki-clever', expr: expr4, value: value4, sub: sub4 }
      };
    }
    /* kind 5 文章題（2つの計算・はじめの数） */
    var sub5 = rng.int(4);
    var text5, ans5, unit5, wrongs5, explain5, hint5;
    if (sub5 === 0) {
      a = rng.range(18, 65); b = rng.range(7, 35); c = rng.range(4, a + b - 6);
      ans5 = a + b - c; unit5 = 'こ';
      text5 = 'おりがみが ' + a + 'まい あります。' + b + 'まい 買って、' + c + 'まい つかいました。のこりは 何まいですか。';
      unit5 = 'まい';
      wrongs5 = [[a + b + c, 'つかった 分は ひきます。'], [a - b + c, '買った 分は たして、つかった 分は ひきます。'],
                 [ans5 + 10, '十の くらいを たしかめましょう。'], [ans5 - 10, '十の くらいを たしかめましょう。']];
      explain5 = '（' + a + '＋' + b + '）－' + c + '＝' + ans5 + 'で、答えは ' + ans5 + 'まいです。';
      hint5 = 'まず あわせた 数を もとめてから、つかった 分を ひきましょう。';
    } else if (sub5 === 1) {
      b = rng.range(7, 45); a = rng.range(12, 60); s = a + b;
      ans5 = a; unit5 = 'こ';
      text5 = 'あめが 何こか あります。' + b + 'こ もらったら、ぜんぶで ' + s + 'こに なりました。はじめに 何こ ありましたか。';
      wrongs5 = [[s + b, 'はじめの 数は、ぜんぶの 数から もらった 分を ひいて もとめます。'],
                 [b, 'それは もらった 分です。' + s + '－' + b + 'を 計算しましょう。'],
                 [s, 'それは ぜんぶの 数です。もらった 分を ひきましょう。'],
                 [ans5 + 10, '十の くらいを たしかめましょう。']];
      explain5 = s + '－' + b + '＝' + ans5 + 'で、はじめは ' + ans5 + 'こです。';
      hint5 = '□＋' + b + '＝' + s + 'の □を もとめます。' + s + 'から ' + b + 'を ひきましょう。';
    } else if (sub5 === 2) {
      b = rng.range(7, 45); c = rng.range(9, 55); a = b + c;
      ans5 = a; unit5 = 'まい';
      text5 = 'シールが 何まいか あります。' + b + 'まい あげたら、' + c + 'まい のこりました。はじめに 何まい ありましたか。';
      wrongs5 = [[Math.abs(c - b), 'はじめの 数は、あげた 分と のこりを あわせて もとめます。'],
                 [c, 'それは のこりです。あげた 分も あわせましょう。'],
                 [b, 'それは あげた 分です。のこりも あわせましょう。'],
                 [ans5 - 10, '十の くらいを たしかめましょう。']];
      explain5 = c + '＋' + b + '＝' + ans5 + 'で、はじめは ' + ans5 + 'まいです。';
      hint5 = '□－' + b + '＝' + c + 'の □を もとめます。のこりと あげた 分を あわせましょう。';
    } else {
      a = rng.range(15, 70); s = a + rng.range(8, 45); b = s - a; c = 0;
      ans5 = b; unit5 = '人';
      text5 = '子どもが ぜんぶで ' + s + '人 います。男の子が ' + a + '人 います。女の子は 何人ですか。';
      wrongs5 = [[s + a, '女の子の 数は、ぜんぶの 数から 男の子の 数を ひいて もとめます。'],
                 [a, 'それは 男の子の 数です。' + s + '－' + a + 'を 計算しましょう。'],
                 [s, 'それは ぜんぶの 数です。男の子の 数を ひきましょう。'],
                 [ans5 + 10, '十の くらいを たしかめましょう。']];
      explain5 = s + '－' + a + '＝' + ans5 + 'で、女の子は ' + ans5 + '人です。';
      hint5 = a + '＋□＝' + s + 'の □を もとめます。' + s + 'から ' + a + 'を ひきましょう。';
    }
    ans = ans5 + unit5;
    q = uniqStrChoices(rng, ans, wrongs5.filter(function (p) { return p[0] > 0; })
      .map(function (p) { return [p[0] + unit5, p[1]]; })
      .concat([[Math.max(1, ans5 - 1) + unit5, 'もう いちど ゆっくり 計算して みましょう。'],
               [(ans5 + 1) + unit5, 'もう いちど ゆっくり 計算して みましょう。']]));
    return {
      text: text5,
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: hint5,
      explain: explain5,
      check: { kind: 'shiki-word', sub: sub5, a: a, b: b, c: c, s: s, unit: unit5 }
    };
  }

  /* ---- 下13 かけ算の きまり ---- */
  function makeSansu13(rng, level, mode) {
    var kind = rng.int(6);
    var q, ans, a, b;
    var lo = level === 0 ? 2 : level === 1 ? 3 : level === 2 ? 4 : 5;
    function dan() { return rng.range(lo, 9); }
    if (kind === 0) {
      /* 九九のひょうを読む */
      a = dan(); b = dan();
      var sub = rng.int(3);
      if (sub === 0) {
        ans = a * b;
        q = uniqChoices(rng, ans, [a * (b + 1), a * (b - 1), (a + 1) * b, a + b, ans + 1]);
        return {
          text: '九九の ひょうの □に 入る 数は どれですか。左の ' + a + 'と 上の ' + b + 'が 交わる ところです。',
          choices: q.choices, answer: q.answer,
          hint: '左の ' + a + 'の れつと、上の ' + b + 'の れつが 交わる ところを 見ましょう。' + a + '×' + b + 'です。',
          explain: a + '×' + b + '＝' + ans + 'なので、□は ' + ans + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [a * (b + 1), 'それは かける数が 1つ 大きい ところです。上の ' + b + 'の れつを 見ましょう。'],
            [a * (b - 1), 'それは かける数が 1つ 小さい ところです。上の ' + b + 'の れつを 見ましょう。'],
            [a + b, 'かけ算の 答えです。' + a + '×' + b + 'を 計算しましょう。']
          ]),
          visual: { type: 'kukutable', markA: a, markB: b, hideMark: true, caption: a + '×' + b + '＝□' },
          check: { kind: 'kake-table', form: 'cell', a: a, b: b }
        };
      }
      if (sub === 1) {
        var correct = a + '×' + b;
        q = uniqStrChoices(rng, correct, kukuCellWrongs(rng, a, b));
        return {
          text: '九九の ひょうで、左の ' + a + 'と 上の ' + b + 'が 交わる ところの しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '左の 数×上の 数です。',
          explain: '左の ' + a + 'と 上の ' + b + 'が 交わる ところは ' + correct + '＝' + (a * b) + 'です。',
          visual: { type: 'kukutable', markA: a, markB: b, hideMark: true, caption: '□の しきは？' },
          check: { kind: 'kake-table', form: 'expr', a: a, b: b }
        };
      }
      ans = b;
      q = uniqChoices(rng, ans, [b + 1, b - 1, a, b + 2, a + 1]);
      return {
        text: a + 'の だんで、答えが ' + (a * b) + 'に なるのは ' + a + '×□です。□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: '九九の ひょうで ' + a + 'の れつを 見て、' + (a * b) + 'の 上の 数を 読みましょう。',
        explain: a + '×' + b + '＝' + (a * b) + 'なので、□は ' + b + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [b + 1, a + '×' + (b + 1) + '＝' + (a * (b + 1)) + 'です。ひょうで ' + (a * b) + 'の ところを さがしましょう。'],
          [b - 1, a + '×' + (b - 1) + '＝' + (a * (b - 1)) + 'です。ひょうで ' + (a * b) + 'の ところを さがしましょう。']
        ]),
        visual: { type: 'kukutable', markA: a, markB: b, row: a, caption: a + '×□＝' + (a * b) },
        check: { kind: 'kake-table', form: 'find-b', a: a, b: b }
      };
    }
    if (kind === 1) {
      /* かける数が1ふえる・1へると */
      a = dan(); b = rng.range(Math.max(lo, 3), 8); if (b === a) b = b === 8 ? 7 : b + 1;
      var sub1 = rng.int(4);
      if (sub1 === 0) {
        ans = a;
        q = uniqChoices(rng, ans, [1, b, a + 1, a - 1, b + 1]);
        return {
          text: a + '×' + b + '＝' + (a * b) + 'です。かける数が 1ふえて ' + a + '×' + (b + 1) +
            'に なると、答えは いくつ ふえますか。',
          choices: q.choices, answer: q.answer,
          hint: '1れつ分、つまり ' + a + 'こ分 ふえます。',
          explain: a + '×' + (b + 1) + '＝' + (a * (b + 1)) + 'で、答えは ' + a + 'ふえます。',
          machigai: makeMachigai(q.choices, ans, [
            [1, 'かける数が 1ふえると、答えは かけられる数の ' + a + 'だけ ふえます。'],
            [b, 'ふえる 分は かけられる数の ' + a + 'です。1れつ分を 考えましょう。']
          ]),
          visual: { type: 'array', rows: b + 1, cols: a, extraRow: true,
            caption: a + '×' + (b + 1) + '（赤い 1れつが ふえた分）' },
          check: { kind: 'kake-increase', form: 'diff', a: a, b: b }
        };
      }
      if (sub1 === 3) {
        var correct1 = a + 'ふえる';
        q = uniqStrChoices(rng, correct1, [
          ['1ふえる', 'かける数が 1ふえると、答えは かけられる数の ' + a + 'だけ ふえます。'],
          [b + 'ふえる', 'ふえる 分は かけられる数の ' + a + 'です。'],
          [a + 'へる', 'かける数が ふえると、答えも ふえます。']
        ]);
        return {
          text: a + 'の だんで、かける数が 1ふえると 答えは どう なりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: a + '×' + b + '＝' + (a * b) + '、' + a + '×' + (b + 1) + '＝' + (a * (b + 1)) + 'と くらべて みましょう。',
          explain: 'かける数が 1ふえると、答えは ' + a + 'ふえます。',
          visual: { type: 'kukutable', markA: a, markB: b + 1, row: a,
            caption: a + 'の だん（右へ 1つで ' + a + 'ふえる）' },
          check: { kind: 'kake-increase', form: 'rule', a: a, b: b }
        };
      }
      var up = sub1 === 1;
      ans = up ? a * (b + 1) : a * (b - 1);
      q = uniqChoices(rng, ans, [a * b + 1, a * b - 1, up ? a * b - a : a * b + a, a * b + b, ans + a]);
      return {
        text: a + '×' + b + '＝' + (a * b) + 'です。' + a + '×' + (up ? b + 1 : b - 1) + ' ＝ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: 'かける数が 1' + (up ? 'ふえると、答えは ' + a + 'ふえます。' : 'へると、答えは ' + a + 'へります。'),
        explain: a + '×' + (up ? b + 1 : b - 1) + 'は ' + (a * b) + (up ? '＋' : '－') + a + '＝' + ans + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [a * b + 1, '答えは 1ではなく、' + a + 'だけ ' + (up ? 'ふえます' : 'へります') + '。'],
          [a * b - 1, '答えは 1ではなく、' + a + 'だけ ' + (up ? 'ふえます' : 'へります') + '。'],
          [up ? a * b - a : a * b + a, 'かける数が 1' + (up ? 'ふえた' : 'へった') + 'ので、答えも ' +
            (up ? 'ふえます' : 'へります') + '。']
        ]),
        visual: up
          ? { type: 'array', rows: b + 1, cols: a, extraRow: true, caption: a + '×' + (b + 1) + '（赤い 1れつが ふえた分）' }
          : { type: 'kukutable', markA: a, markB: b - 1, row: a, caption: a + '×' + (b - 1) + '＝□' },
        check: { kind: 'kake-increase', form: up ? 'next' : 'prev', a: a, b: b }
      };
    }
    if (kind === 2) {
      /* かけ算の入れかえ（交換） */
      a = dan(); b = dan(); if (b === a) b = b === 9 ? 8 : b + 1;
      var sub2 = rng.int(3);
      if (sub2 === 0) {
        ans = a;
        q = uniqChoices(rng, ans, [b, a + b, a + 1, a - 1, b + 1]);
        return {
          text: a + '×' + b + ' ＝ ' + b + '×□　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: 'かけ算は、数を 入れかえても 答えは 同じです。九九の ひょうでも たしかめられます。',
          explain: a + '×' + b + 'と ' + b + '×' + a + 'は 入れかえただけなので、□は ' + a + 'です。どちらも ' + (a * b) + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [b, 'それは もう 1つの 数です。入れかえると □には ' + a + 'が 入ります。'],
            [a + b, 'それは たし算の 答えです。□には 入れかえた 数が 入ります。']
          ]),
          visual: { type: 'kukutable', markA: a, markB: b, mark2A: b, mark2B: a, hideMark: true,
            caption: a + '×' + b + ' と ' + b + '×' + a },
          check: { kind: 'kake-exchange', form: 'fill', a: a, b: b }
        };
      }
      if (sub2 === 1) {
        var correct2 = b + '×' + a;
        q = uniqStrChoices(rng, correct2, [
          [a + '×' + (b + 1), 'かける数が 1ふえると 答えが かわります。入れかえただけの しきを さがしましょう。'],
          [(a + 1) + '×' + b, 'かけられる数が 1ふえると 答えが かわります。'],
          [a + '＋' + b, 'かけ算の 答えと 同じに なる しきを さがしましょう。']
        ]);
        return {
          text: a + '×' + b + 'と 答えが 同じに なる しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'かけ算は、数を 入れかえても 答えは 同じです。',
          explain: correct2 + 'は 入れかえただけなので、答えは ' + a + '×' + b + 'と 同じ ' + (a * b) + 'です。',
          visual: { type: 'kukutable', markA: a, markB: b, mark2A: b, mark2B: a,
            caption: 'ひょうの 2つの ところは 同じ 数' },
          check: { kind: 'kake-exchange', form: 'equal', a: a, b: b }
        };
      }
      var correct3 = 'どちらも 同じ 数に なる';
      /* こたえは「aの ほうが 多い・bの ほうが 多い・同じ」の 3つだけ */
      var exMsg = 'しきは ' + a + '×' + b + 'と ' + b + '×' + a + 'で、入れかえただけです。';
      q = fewChoices([a + 'こずつの ほうが 多い', b + 'こずつの ほうが 多い', correct3], correct3,
        machiOf(a + 'こずつの ほうが 多い', exMsg, b + 'こずつの ほうが 多い', exMsg));
      return {
        text: 'あめを 1れつに ' + a + 'こずつ ' + b + 'れつ ならべた 数と、1れつに ' + b +
          'こずつ ' + a + 'れつ ならべた 数を くらべると、どう なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'しきに すると ' + a + '×' + b + 'と ' + b + '×' + a + 'です。',
        explain: a + '×' + b + '＝' + b + '×' + a + '＝' + (a * b) + 'で、どちらも 同じ 数に なります。',
        visual: { type: 'array', rows: b, cols: a, caption: a + 'こずつ ' + b + 'れつ（' + a + '×' + b + '）' },
        check: { kind: 'kake-exchange', form: 'scene', a: a, b: b }
      };
    }
    if (kind === 3) {
      /* 分けて計算する（分配の考え方） */
      var sub3 = rng.int(4);
      if (sub3 === 0) {
        a = dan(); b = rng.range(7, 9);
        var b1 = 5, b2 = b - 5;
        var correct = a + '×' + b1 + '＋' + a + '×' + b2;
        q = uniqStrChoices(rng, correct, [
          [a + '×' + b1 + '＋' + b2, 'あとの 分も ' + a + '×' + b2 + 'です。' + a + 'こずつ ' + b2 + 'れつ分を たしましょう。'],
          [a + '×' + b1 + '＋' + a, a + 'こずつ あと ' + b2 + 'れつ分なので、' + a + '×' + b2 + 'を たします。'],
          [(a + b1) + '×' + b, '分けるのは かける数の ' + b + 'です。' + b + 'を ' + b1 + 'と ' + b2 + 'に 分けましょう。'],
          [a + '×' + (b + 1), 'かける数は ' + b + 'です。' + b + 'を ' + b1 + 'と ' + b2 + 'に 分けましょう。'],
          [a + '×' + (b + 1), 'かける数は ' + b + 'です。' + b + 'を ' + b1 + 'と ' + b2 + 'に 分けましょう。']
        ]);
        return {
          text: a + '×' + b + 'を、かける数の ' + b + 'を ' + b1 + 'と ' + b2 + 'に 分けて 計算する しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: a + 'こずつ ' + b1 + 'れつ分と、' + a + 'こずつ ' + b2 + 'れつ分に 分けます。',
          explain: correct + '＝' + (a * b1) + '＋' + (a * b2) + '＝' + (a * b) + 'で、' + a + '×' + b + 'と 同じです。',
          visual: { type: 'array', rows: b, cols: a, splitRow: b1,
            caption: a + '×' + b + '＝' + a + '×' + b1 + '＋' + a + '×' + b2 },
          check: { kind: 'kake-split', form: 'split-b', a: a, b: b, split: b1 }
        };
      }
      if (sub3 === 1) {
        a = dan(); b = rng.range(7, 9);
        ans = b - 5;
        q = uniqChoices(rng, ans, [5, b, ans + 1, ans + 2, a]);
        return {
          text: a + '×' + b + ' ＝ ' + a + '×5 ＋ ' + a + '×□　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: 'かける数の ' + b + 'を、5と いくつに 分けたか 考えましょう。',
          explain: b + 'は 5と ' + ans + 'に 分けられるので、□は ' + ans + 'です。' +
            a + '×5＋' + a + '×' + ans + '＝' + (a * b) + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [5, '5は もう 書いて あります。' + b + 'を 5と いくつに 分けたか 考えましょう。'],
            [b, 'かける数の ' + b + 'を 分けた のこりが □に 入ります。']
          ]),
          visual: { type: 'array', rows: b, cols: a, splitRow: 5, caption: a + '×' + b + 'を 分けて 見る' },
          check: { kind: 'kake-split', form: 'fill-b', a: a, b: b, split: 5 }
        };
      }
      if (sub3 === 2) {
        b = dan();
        var correct9 = '10×' + b + '－' + b;
        q = uniqStrChoices(rng, correct9, [
          ['10×' + b + '－1', '9れつは 10れつより 1れつ分、つまり ' + b + 'こ 少ないです。'],
          ['10×' + b + '＋' + b, '9×' + b + 'は 10×' + b + 'より 小さいです。1れつ分を ひきましょう。'],
          ['10×' + (b - 1), '分けるのは 9の ほうです。10れつ{分|ぶん}から 1れつ分を ひきましょう。']
        ]);
        return {
          text: '9×' + b + 'を、10×' + b + 'を つかって 計算する しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '9れつは、10れつから 1れつ分を ひいた 数です。1れつ分は ' + b + 'こです。',
          explain: correct9 + '＝' + (10 * b) + '－' + b + '＝' + (9 * b) + 'で、9×' + b + 'と 同じです。',
          visual: { type: 'array', rows: 9, cols: b, caption: '9×' + b + '（あと 1れつで 10×' + b + '）' },
          check: { kind: 'kake-split', form: 'nine', a: 9, b: b, split: 10 }
        };
      }
      a = rng.range(7, 9); b = dan();
      var a1 = 5, a2 = a - 5;
      var correctA = a1 + '×' + b + '＋' + a2 + '×' + b;
      q = uniqStrChoices(rng, correctA, [
        [a1 + '×' + b + '＋' + a2, 'あとの 分も ' + a2 + '×' + b + 'です。'],
        [a1 + '×' + b + '＋' + b, a2 + 'こずつ ' + b + 'れつ分なので、' + a2 + '×' + b + 'を たします。'],
        [a + '×' + b + '＋' + a2 + '×' + b, '分けるのは かけられる数の ' + a + 'です。' + a + 'を ' + a1 + 'と ' + a2 + 'に 分けましょう。'],
        [(a + 1) + '×' + b, 'かけられる数は ' + a + 'です。' + a + 'を ' + a1 + 'と ' + a2 + 'に 分けましょう。']
      ]);
      return {
        text: a + '×' + b + 'を、かけられる数の ' + a + 'を ' + a1 + 'と ' + a2 + 'に 分けて 計算する しきは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1れつの ' + a + 'こを、' + a1 + 'こと ' + a2 + 'こに 分けます。',
        explain: correctA + '＝' + (a1 * b) + '＋' + (a2 * b) + '＝' + (a * b) + 'で、' + a + '×' + b + 'と 同じです。',
        visual: { type: 'array', rows: b, cols: a, splitCol: a1,
          caption: a + '×' + b + '＝' + a1 + '×' + b + '＋' + a2 + '×' + b },
        check: { kind: 'kake-split', form: 'split-a', a: a, b: b, split: a1 }
      };
    }
    if (kind === 4) {
      /* 2けた×1けたの考え方 */
      var tens = level >= 2 && rng.int(2) === 0 ? 20 : 10;
      var ones = rng.range(2, 9);
      var n = tens + ones;
      var m = rng.range(2, level === 0 ? 4 : 6);
      var sub4 = rng.int(3);
      if (sub4 === 0) {
        ans = n * m;
        q = uniqChoices(rng, ans, [tens * m + ones, ones * m + tens, ans + m, ans - m, ans + 10]);
        return {
          text: n + '×' + m + ' ＝ □　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: n + 'を ' + tens + 'と ' + ones + 'に 分けます。' + tens + '×' + m + 'と ' + ones + '×' + m + 'を たしましょう。',
          explain: tens + '×' + m + '＝' + (tens * m) + '、' + ones + '×' + m + '＝' + (ones * m) +
            'で、あわせて ' + ans + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [tens * m + ones, ones + 'の 分も ' + m + 'を かけます。' + ones + '×' + m + 'を たしましょう。'],
            [ones * m + tens, tens + 'の 分も ' + m + 'を かけます。' + tens + '×' + m + 'を たしましょう。'],
            [ans + m, '1れつ分 多く 数えて いないかな。' + tens + 'と ' + ones + 'に 分けて たしかめましょう。']
          ]),
          visual: { type: 'array', rows: m, cols: n, splitCol: tens,
            caption: n + '×' + m + '＝' + tens + '×' + m + '＋' + ones + '×' + m },
          check: { kind: 'kake-twodigit', form: 'calc', n: n, m: m }
        };
      }
      if (sub4 === 1) {
        var correct4 = tens + '×' + m + '＋' + ones + '×' + m;
        q = uniqStrChoices(rng, correct4, [
          [tens + '×' + m + '＋' + ones, ones + 'の 分も ' + m + 'を かけます。'],
          [(tens / 10) + '×' + m + '＋' + ones + '×' + m, tens + 'の 分は ' + tens + '×' + m + 'です。0を わすれないで ください。'],
          [tens + '＋' + ones + '×' + m, tens + 'の 分も ' + m + 'を かけます。']
        ]);
        return {
          text: n + '×' + m + 'を、' + n + 'を ' + tens + 'と ' + ones + 'に 分けて 計算する しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: tens + 'こずつ ' + m + 'れつ分と、' + ones + 'こずつ ' + m + 'れつ分に 分けます。',
          explain: correct4 + '＝' + (tens * m) + '＋' + (ones * m) + '＝' + (n * m) + 'です。',
          visual: { type: 'array', rows: m, cols: n, splitCol: tens, caption: n + '×' + m + 'を 分けて 見る' },
          check: { kind: 'kake-twodigit', form: 'expr', n: n, m: m }
        };
      }
      ans = ones;
      q = uniqChoices(rng, ans, [tens, n, ones + 1, m, ones + 2]);
      return {
        text: n + '×' + m + ' ＝ ' + tens + '×' + m + ' ＋ □×' + m + '　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: n + 'を ' + tens + 'と いくつに 分けたか 考えましょう。',
        explain: n + 'は ' + tens + 'と ' + ones + 'に 分けられるので、□は ' + ones + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [tens, tens + 'は もう 書いて あります。のこりの 分が □に 入ります。'],
          [n, n + 'を ' + tens + 'と いくつに 分けたか 考えましょう。']
        ]),
        visual: { type: 'array', rows: m, cols: n, splitCol: tens, caption: n + '×' + m + 'を 分けて 見る' },
        check: { kind: 'kake-twodigit', form: 'fill', n: n, m: m }
      };
    }
    /* kind 5 文章題 */
    var sub5 = rng.int(4);
    var text5, ans5, unit5, wrongs5, explain5, hint5, visual5;
    if (sub5 === 0) {
      var n5 = rng.range(11, 19), m5 = rng.range(3, 6);
      a = n5; b = m5;
      ans5 = n5 * m5; unit5 = 'こ';
      text5 = 'あめが 1はこに ' + n5 + 'こ 入って います。' + m5 + 'はこでは、ぜんぶで 何こに なりますか。';
      wrongs5 = [[n5 + m5, 'かけ算で もとめます。' + n5 + '×' + m5 + 'です。'],
                 [10 * m5 + (n5 - 10), (n5 - 10) + 'の 分も ' + m5 + 'を かけます。'],
                 [ans5 + m5, '1はこ分 多く 数えて いないかな。'],
                 [ans5 - 10, '十の くらいを たしかめましょう。10×' + m5 + 'と ' + (n5 - 10) + '×' + m5 + 'に 分けます。']];
      explain5 = n5 + '×' + m5 + '＝10×' + m5 + '＋' + (n5 - 10) + '×' + m5 + '＝' + ans5 + 'で、答えは ' + ans5 + 'こです。';
      hint5 = n5 + 'を 10と ' + (n5 - 10) + 'に 分けて 計算しましょう。';
      visual5 = { type: 'array', rows: m5, cols: n5, splitCol: 10, caption: n5 + '×' + m5 };
    } else if (sub5 === 1) {
      a = dan(); b = rng.range(3, 8);
      ans5 = a * (b + 1); unit5 = 'こ';
      text5 = 'クッキーが 1れつに ' + a + 'こずつ ' + b + 'れつ ならんで います。もう 1れつ ふえると、ぜんぶで 何こに なりますか。';
      wrongs5 = [[a * b, 'それは ふえる 前の 数です。1れつ分、' + a + 'こ たしましょう。'],
                 [a * b + 1, 'ふえる 分は 1こではなく、1れつ分の ' + a + 'こです。'],
                 [ans5 + a, 'ふえるのは 1れつ分だけです。'],
                 [a + b + 1, 'かけ算で もとめます。' + a + '×' + (b + 1) + 'です。']];
      explain5 = a + '×' + (b + 1) + '＝' + (a * b) + '＋' + a + '＝' + ans5 + 'で、答えは ' + ans5 + 'こです。';
      hint5 = 'かける数が 1ふえると、答えは ' + a + 'ふえます。';
      visual5 = { type: 'array', rows: b + 1, cols: a, extraRow: true, caption: a + '×' + (b + 1) + '（赤い 1れつが ふえた分）' };
    } else if (sub5 === 2) {
      a = dan(); b = dan(); if (b === a) b = b === 9 ? 8 : b + 1;
      ans5 = a * b; unit5 = 'まい';
      text5 = 'おりがみを ' + b + '人に ' + a + 'まいずつ くばります。ぜんぶで 何まい いりますか。';
      wrongs5 = [[a + b, 'かけ算で もとめます。' + a + '×' + b + 'です。'],
                 [a * (b + 1), '人数は ' + b + '人です。かける数を たしかめましょう。'],
                 [a * (b - 1), '人数は ' + b + '人です。かける数を たしかめましょう。'],
                 [ans5 + 1, '九九の ひょうで ' + a + '×' + b + 'を たしかめましょう。']];
      explain5 = a + '×' + b + '＝' + ans5 + 'で、答えは ' + ans5 + 'まいです。入れかえて ' + b + '×' + a + 'でも 同じです。';
      hint5 = a + 'まいずつ ' + b + '人分なので ' + a + '×' + b + 'です。九九の ひょうで たしかめられます。';
      visual5 = { type: 'kukutable', markA: a, markB: b, hideMark: true, caption: a + '×' + b + '＝□' };
    } else {
      a = dan(); b = rng.range(4, 9);
      var c5 = rng.range(2, a * b - 5);
      ans5 = a * b - c5; unit5 = 'こ';
      text5 = 'あめが 1ふくろに ' + a + 'こずつ ' + b + 'ふくろ あります。' + c5 + 'こ たべました。のこりは 何こですか。';
      wrongs5 = [[a * b + c5, 'たべた 分は ひきます。'],
                 [a * b, 'それは たべる 前の 数です。' + c5 + 'こ ひきましょう。'],
                 [ans5 + 10, '十の くらいを たしかめましょう。まず ' + a + '×' + b + '＝' + (a * b) + 'です。'],
                 [ans5 - 1, 'もう いちど ゆっくり 計算して みましょう。']];
      explain5 = a + '×' + b + '－' + c5 + '＝' + (a * b) + '－' + c5 + '＝' + ans5 + 'で、答えは ' + ans5 + 'こです。';
      hint5 = 'まず ぜんぶの 数を ' + a + '×' + b + 'で もとめてから、たべた 分を ひきましょう。';
      visual5 = { type: 'array', rows: b, cols: a, caption: a + '×' + b + '＝' + (a * b) };
      return {
        text: text5,
        choices: (q = uniqStrChoices(rng, ans5 + unit5,
          wrongs5.filter(function (p) { return p[0] > 0; })
            .map(function (p) { return [p[0] + unit5, p[1]]; })
            .concat([[(ans5 + 1) + unit5, 'もう いちど ゆっくり 計算して みましょう。']]))).choices,
        answer: q.answer, machigai: q.machigai,
        hint: hint5, explain: explain5, visual: visual5,
        check: { kind: 'kake-word', sub: sub5, a: a, b: b, c: c5, unit: unit5 }
      };
    }
    ans = ans5 + unit5;
    q = uniqStrChoices(rng, ans, wrongs5.filter(function (p) { return p[0] > 0; })
      .map(function (p) { return [p[0] + unit5, p[1]]; })
      .concat([[(ans5 + 1) + unit5, 'もう いちど ゆっくり 計算して みましょう。'],
               [Math.max(1, ans5 - 1) + unit5, 'もう いちど ゆっくり 計算して みましょう。']]));
    return {
      text: text5,
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: hint5, explain: explain5, visual: visual5,
      check: { kind: 'kake-word', sub: sub5, a: a, b: b, c: 0, unit: unit5 }
    };
  }

  /* ---- 下10・下11 かけ算(1)(2) ----
     九九の読み方は、漢字の学年制限に当たらないよう仮名で書く
     （例「ににんがし」「さざんがく」）。読み上げ機能は付けない。 */
  var KUKU_YOMI = {
    1: ['いんいちがいち', 'いんにがに', 'いんさんがさん', 'いんしがし', 'いんごがご',
        'いんろくがろく', 'いんしちがしち', 'いんはちがはち', 'いんくがく'],
    2: ['にいちがに', 'ににんがし', 'にさんがろく', 'にしがはち', 'にごじゅう',
        'にろくじゅうに', 'にしちじゅうし', 'にはちじゅうろく', 'にくじゅうはち'],
    3: ['さんいちがさん', 'さんにがろく', 'さざんがく', 'さんしじゅうに', 'さんごじゅうご',
        'さぶろくじゅうはち', 'さんしちにじゅういち', 'さんぱにじゅうし', 'さんくにじゅうしち'],
    4: ['しいちがし', 'しにがはち', 'しさんじゅうに', 'ししじゅうろく', 'しごにじゅう',
        'しろくにじゅうし', 'ししちにじゅうはち', 'しはさんじゅうに', 'しくさんじゅうろく'],
    5: ['ごいちがご', 'ごにじゅう', 'ごさんじゅうご', 'ごしにじゅう', 'ごごにじゅうご',
        'ごろくさんじゅう', 'ごしちさんじゅうご', 'ごはしじゅう', 'ごくしじゅうご'],
    6: ['ろくいちがろく', 'ろくにじゅうに', 'ろくさんじゅうはち', 'ろくしにじゅうし', 'ろくごさんじゅう',
        'ろくろくさんじゅうろく', 'ろくしちしじゅうに', 'ろくはしじゅうはち', 'ろっくごじゅうし'],
    7: ['しちいちがしち', 'しちにじゅうし', 'しちさんにじゅういち', 'しちしにじゅうはち', 'しちごさんじゅうご',
        'しちろくしじゅうに', 'しちしちしじゅうく', 'しちはごじゅうろく', 'しちくろくじゅうさん'],
    8: ['はちいちがはち', 'はちにじゅうろく', 'はちさんにじゅうし', 'はちしさんじゅうに', 'はちごしじゅう',
        'はちろくしじゅうはち', 'はちしちごじゅうろく', 'はっぱろくじゅうし', 'はっくしちじゅうに'],
    9: ['くいちがく', 'くにじゅうはち', 'くさんにじゅうしち', 'くしさんじゅうろく', 'くごしじゅうご',
        'くろくごじゅうし', 'くしちろくじゅうさん', 'くはしちじゅうに', 'くくはちじゅういち']
  };
  function kukuYomi(a, b) { return KUKU_YOMI[a][b - 1]; }
  function kakeBMax(level) { return level === 0 ? 5 : level === 1 ? 7 : 9; }
  /* かけ算の答えの選択肢と、まちがいの型ごとのひと言 */
  function kakeAnsChoices(rng, a, b) {
    var ans = a * b;
    var q = uniqChoices(rng, ans, [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b,
      a + b, ans + 1, ans - 1, ans + a, ans - a]);
    return {
      choices: q.choices, answer: q.answer,
      machigai: makeMachigai(q.choices, ans, [
        [a * (b + 1), 'それは かける数が 1つ 大きい ときの 答えです。' + a + '×' + b + 'を たしかめましょう。'],
        [a * (b - 1), 'それは かける数が 1つ 小さい ときの 答えです。' + a + '×' + b + 'を たしかめましょう。'],
        [(a + 1) * b, 'それは ' + (a + 1) + 'の だんの 答えです。' + a + 'の だんで たしかめましょう。'],
        [(a - 1) * b, 'それは ' + (a - 1) + 'の だんの 答えです。' + a + 'の だんで たしかめましょう。'],
        [a + b, 'それは たし算の 答えです。かけ算は、' + a + 'を ' + b + '回 たした 数です。'],
        [ans + 1, '1つ 多く 数えて いないかな。' + a + 'の だんを 声に 出して たしかめましょう。'],
        [ans - 1, '1つ 少なく 数えて いないかな。' + a + 'の だんを 声に 出して たしかめましょう。']
      ])
    };
  }
  function kakeYomiWrongs(a, b) {
    var out = [];
    if (b < 9) out.push([kukuYomi(a, b + 1), 'それは ' + a + '×' + (b + 1) + 'の 読み方です。かける数は ' + b + 'です。']);
    if (b > 1) out.push([kukuYomi(a, b - 1), 'それは ' + a + '×' + (b - 1) + 'の 読み方です。かける数は ' + b + 'です。']);
    if (a < 9) out.push([kukuYomi(a + 1, b), 'それは ' + (a + 1) + 'の だんの 読み方です。' + a + 'の だんですよ。']);
    if (a > 1) out.push([kukuYomi(a - 1, b), 'それは ' + (a - 1) + 'の だんの 読み方です。' + a + 'の だんですよ。']);
    if (b !== a) out.push([kukuYomi(b, a), 'それは ' + b + '×' + a + 'の 読み方です。じゅんばんを たしかめましょう。']);
    var b2 = b <= 7 ? b + 2 : b - 2, a2 = a <= 7 ? a + 2 : a - 2;
    out.push([kukuYomi(a, b2), 'それは ' + a + '×' + b2 + 'の 読み方です。かける数は ' + b + 'です。']);
    out.push([kukuYomi(a2, b), 'それは ' + a2 + 'の だんの 読み方です。' + a + 'の だんですよ。']);
    return out;
  }
  var KAKE_WORDS = [
    function (a, b) { return { unit: 'こ', text: 'あめが 1ふくろに ' + a + 'こずつ 入って います。' + b + 'ふくろでは、ぜんぶで 何こに なりますか。' }; },
    function (a, b) { return { unit: 'こ', text: 'クッキーが 1はこに ' + a + 'こずつ 入って います。' + b + 'はこでは、ぜんぶで 何こに なりますか。' }; },
    function (a, b) { return { unit: 'まい', text: 'おりがみを ' + b + '人に ' + a + 'まいずつ くばります。ぜんぶで 何まい いりますか。' }; },
    function (a, b) { return { unit: '本', text: '花が 1たばに ' + a + '本ずつ あります。' + b + 'たばでは、ぜんぶで 何本に なりますか。' }; },
    function (a, b) { return { unit: '人', text: '子どもが ' + a + '人ずつ ' + b + '組 います。みんなで 何人 いますか。' }; },
    function (a, b) { return { unit: 'さつ', text: '本が 1たなに ' + a + 'さつずつ あります。' + b + 'たなでは、ぜんぶで 何さつに なりますか。' }; },
    function (a, b) { return { unit: 'こ', text: 'みかんが 1ふくろに ' + a + 'こずつ 入って います。' + b + 'ふくろでは、ぜんぶで 何こに なりますか。' }; },
    function (a, b) { return { unit: 'まい', text: 'シールが 1まいに ' + a + 'こずつ ついて います。' + b + 'まいでは、ぜんぶで 何こに なりますか。', unitFix: 'こ' }; }
  ];
  function kakeWordQ(rng, a, b, kindName) {
    var w = rng.pick(KAKE_WORDS)(a, b);
    var unit = w.unitFix || w.unit;
    var ans = a * b;
    var sub = rng.int(3);
    if (sub === 2) {
      /* 文章題から式を選ぶ */
      var correct = a + '×' + b;
      var q2 = uniqStrChoices(rng, correct, [
        [b + '×' + a, '1つ分は ' + a + '、いくつ分は ' + b + 'です。1つ分×いくつ分の じゅんに 書きましょう。'],
        [a + '＋' + b, 'たし算では ありません。' + a + 'ずつ ' + b + 'つ分なので かけ算です。'],
        [a + '×' + (b + 1), 'いくつ分は ' + b + 'です。数を たしかめましょう。'],
        [(a + 1) + '×' + b, '1つ分は ' + a + 'です。数を たしかめましょう。']
      ]);
      return {
        text: w.text.replace(/ぜんぶで 何[^に]*に なりますか。|みんなで 何人 いますか。|ぜんぶで 何まい いりますか。/,
          '答えを もとめる しきは どれですか。'),
        choices: q2.choices, answer: q2.answer, machigai: q2.machigai,
        hint: '1つ分は ' + a + '、いくつ分は ' + b + 'です。1つ分×いくつ分です。',
        explain: a + 'ずつ ' + b + 'つ分なので、しきは ' + correct + '＝' + ans + 'です。',
        visual: b <= 9 ? { type: 'array', rows: b, cols: a, caption: a + 'ずつ ' + b + 'つ分' } : undefined,
        check: { kind: kindName, form: 'expr', a: a, b: b, unit: unit }
      };
    }
    var q = kakeAnsChoices(rng, a, b);
    return {
      text: w.text,
      choices: q.choices.map(function (c) { return c + unit; }), answer: q.answer,
      machigai: remapMachigai(q.machigai, unit),
      hint: a + 'ずつ ' + b + 'つ分なので、' + a + '×' + b + 'です。',
      explain: a + '×' + b + '＝' + ans + 'で、答えは ' + ans + unit + 'です。',
      visual: sub === 1 ? { type: 'array', rows: b, cols: a, caption: a + 'ずつ ' + b + 'つ分' } : undefined,
      check: { kind: kindName, form: 'ans', a: a, b: b, unit: unit }
    };
  }
  function kakeCalcQ(rng, a, b, kindName) {
    var sub = rng.int(4);
    var ans = a * b, q;
    if (sub === 0) {
      q = kakeAnsChoices(rng, a, b);
      return {
        text: a + ' × ' + b + ' ＝ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: a + 'の だんを 声に 出して みましょう。「' + kukuYomi(a, b) + '」です。',
        explain: a + '×' + b + '＝' + ans + 'です。「' + kukuYomi(a, b) + '」と 読みます。',
        check: { kind: kindName, form: 'calc', a: a, b: b }
      };
    }
    if (sub === 1) {
      q = uniqChoices(rng, b, [b + 1, b - 1, a, b + 2, a + 1]);
      return {
        text: a + ' × □ ＝ ' + ans + '　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: a + 'の だんで、答えが ' + ans + 'に なる ところを さがしましょう。',
        explain: a + '×' + b + '＝' + ans + 'なので、□は ' + b + 'です。',
        machigai: makeMachigai(q.choices, b, [
          [b + 1, a + '×' + (b + 1) + '＝' + (a * (b + 1)) + 'です。答えは ' + ans + 'ですよ。'],
          [b - 1, a + '×' + (b - 1) + '＝' + (a * (b - 1)) + 'です。答えは ' + ans + 'ですよ。'],
          [a, 'それは かけられる数です。□は かける数です。']
        ]),
        check: { kind: kindName, form: 'fill-b', a: a, b: b }
      };
    }
    if (sub === 2) {
      q = uniqChoices(rng, a, [a + 1, a - 1, b, a + 2, b + 1]);
      return {
        text: '□ × ' + b + ' ＝ ' + ans + '　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: '答えが ' + ans + 'に なる だんを さがしましょう。かける数は ' + b + 'です。',
        explain: a + '×' + b + '＝' + ans + 'なので、□は ' + a + 'です。',
        machigai: makeMachigai(q.choices, a, [
          [a + 1, (a + 1) + '×' + b + '＝' + ((a + 1) * b) + 'です。答えは ' + ans + 'ですよ。'],
          [a - 1, (a - 1) + '×' + b + '＝' + ((a - 1) * b) + 'です。答えは ' + ans + 'ですよ。'],
          [b, 'それは かける数です。□は かけられる数です。']
        ]),
        check: { kind: kindName, form: 'fill-a', a: a, b: b }
      };
    }
    /* だんの答えのならび */
    var s = rng.range(1, 6);
    var mid = a * (s + 2);
    q = uniqChoices(rng, mid, [mid + a, mid - a, mid + 1, mid - 1, a * (s + 4)]);
    return {
      text: a + 'の だんの 答えです。' + (a * s) + '、' + (a * (s + 1)) + '、□、' +
        (a * (s + 3)) + '　□に 入る 数は どれですか。',
      choices: q.choices, answer: q.answer,
      hint: a + 'の だんは、答えが ' + a + 'ずつ ふえます。',
      explain: a + '×' + (s + 2) + '＝' + mid + 'なので、□は ' + mid + 'です。',
      machigai: makeMachigai(q.choices, mid, [
        [mid + a, 'それは つぎの 答えです。□は ' + (a * (s + 1)) + 'の つぎです。'],
        [mid - a, 'それは 前の 答えです。□は ' + (a * (s + 3)) + 'の 前です。'],
        [mid + 1, a + 'の だんの 答えは ' + a + 'ずつ ふえます。']
      ]),
      check: { kind: kindName, form: 'sequence', a: a, b: s + 2 }
    };
  }
  function kakeYomiQ(rng, a, b, kindName) {
    var sub = rng.int(3);
    var yomi = kukuYomi(a, b), ans = a * b, q;
    if (sub === 0) {
      q = uniqStrChoices(rng, yomi, kakeYomiWrongs(a, b));
      return {
        text: a + '×' + b + 'の 読み方は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: a + 'の だんを、はじめから 声に 出して みましょう。',
        explain: a + '×' + b + 'は「' + yomi + '」と 読みます。答えは ' + ans + 'です。',
        visual: { type: 'blocks', text: a + ' × ' + b },
        check: { kind: kindName, form: 'yomi', a: a, b: b }
      };
    }
    if (sub === 1) {
      var correct = a + '×' + b;
      q = uniqStrChoices(rng, correct, [
        [a + '×' + (b + 1), 'かける数は ' + b + 'です。読み方を たしかめましょう。'],
        b > 1 ? [a + '×' + (b - 1), 'かける数は ' + b + 'です。読み方を たしかめましょう。'] : null,
        [(a + 1) + '×' + b, 'かけられる数は ' + a + 'です。' + a + 'の だんですよ。'],
        b !== a ? [b + '×' + a, 'じゅんばんが ちがいます。' + a + '×' + b + 'です。'] : null,
        [a + '＋' + b, '九九は かけ算の 読み方です。']
      ].filter(Boolean));
      return {
        text: '「' + yomi + '」は、どの しきの 読み方ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'はじめの 音が かけられる数、つぎの 音が かける数です。',
        explain: '「' + yomi + '」は ' + correct + '＝' + ans + 'の 読み方です。',
        visual: { type: 'blocks', text: '「' + yomi + '」' },
        check: { kind: kindName, form: 'yomi-expr', a: a, b: b }
      };
    }
    q = kakeAnsChoices(rng, a, b);
    return {
      text: '「' + yomi + '」の 答えは いくつですか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: '「' + yomi + '」は ' + a + '×' + b + 'です。',
      explain: a + '×' + b + '＝' + ans + 'で、答えは ' + ans + 'です。',
      visual: { type: 'blocks', text: '「' + yomi + '」' },
      check: { kind: kindName, form: 'yomi-ans', a: a, b: b }
    };
  }
  function kakeApplyQ(rng, dans, level, kindName, withWord2) {
    var sub = rng.int(withWord2 ? 5 : 4);
    var a = rng.pick(dans), b, q, ans;
    if (sub === 0) {
      /* 大きいしき */
      b = rng.range(2, 8);
      var c = b + rng.range(1, 9 - b);
      if (rng.int(2) === 0) { var t = b; b = c; c = t; }
      var big = Math.max(b, c), small = Math.min(b, c);
      var correct = a + '×' + big;
      /* 2つの しきの どちらかを えらぶので、選択肢は 2つ（もんだいの じゅんに ならべる） */
      q = fewChoices([a + '×' + b, a + '×' + c], correct,
        machiOf(a + '×' + small, 'かける数が 大きい ほうが、答えも 大きく なります。'));
      return {
        text: a + '×' + b + 'と ' + a + '×' + c + 'では、答えが 大きい しきは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '同じ ' + a + 'の だんでは、かける数が 大きい ほうが 答えも 大きく なります。',
        explain: correct + '＝' + (a * big) + '、' + a + '×' + small + '＝' + (a * small) +
          'で、' + correct + 'の ほうが 大きいです。',
        check: { kind: kindName, form: 'compare', a: a, b: b, c: c }
      };
    }
    if (sub === 1) {
      /* だんの答えになる数 */
      b = rng.range(2, 9); ans = a * b;
      q = uniqChoices(rng, ans, [ans + 1, ans - 1, ans + a + 1, ans - a + 1],
        function (w) { return w > 0 && w % a !== 0; });
      return {
        text: a + 'の だんの 答えに なる 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: a + 'の だんの 答えは、' + a + 'ずつ 数えた 数です。',
        explain: a + '×' + b + '＝' + ans + 'なので、' + ans + 'が ' + a + 'の だんの 答えです。',
        machigai: makeMachigai(q.choices, ans, [
          [ans + 1, a + 'の だんの 答えは ' + a + 'ずつ ふえます。その 数は 答えに なりません。'],
          [ans - 1, a + 'の だんの 答えは ' + a + 'ずつ ふえます。その 数は 答えに なりません。']
        ]),
        check: { kind: kindName, form: 'dan-ans', a: a, b: b }
      };
    }
    if (sub === 2) {
      /* つぎの答え（1つ分ふえる） */
      b = rng.range(2, 8); ans = b + 1;
      q = uniqChoices(rng, ans, [b, b + 2, a, 1, ans + 2]);
      return {
        text: a + '×' + b + ' ＋ ' + a + ' ＝ ' + a + '×□　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: a + 'を 1回 多く たすので、かける数が 1ふえます。',
        explain: a + '×' + b + '＋' + a + '＝' + a + '×' + ans + '＝' + (a * ans) + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [b, a + 'を 1回 多く たしたので、かける数は 1ふえます。'],
          [b + 2, 'ふえるのは 1回分だけです。']
        ]),
        visual: { type: 'array', rows: b + 1, cols: a, extraRow: true,
          caption: a + '×' + b + 'と、ふえた 赤い 1れつ（' + a + 'こ）' },
        check: { kind: kindName, form: 'next-fill', a: a, b: b }
      };
    }
    if (sub === 3) {
      /* まちがい直し */
      b = rng.range(2, 9); ans = a * b;
      var shown = a * (b + 1);
      q = uniqChoices(rng, ans, [shown, a * (b - 1), a + b, ans + 1]);
      return {
        text: a + '×' + b + '＝' + shown + 'と 書きました。正しい 答えは どれですか。',
        choices: q.choices, answer: q.answer,
        hint: a + 'の だんを 声に 出して たしかめましょう。「' + kukuYomi(a, b) + '」です。',
        explain: a + '×' + b + '＝' + ans + 'です。' + shown + 'は ' + a + '×' + (b + 1) + 'の 答えです。',
        machigai: makeMachigai(q.choices, ans, [
          [shown, 'それは かける数が 1つ 大きい ときの 答えです。'],
          [a * (b - 1), 'それは かける数が 1つ 小さい ときの 答えです。'],
          [a + b, 'それは たし算の 答えです。']
        ]),
        check: { kind: kindName, form: 'fix', a: a, b: b, shown: shown }
      };
    }
    /* 文章題（かけ算と たし算・ひき算） */
    b = rng.range(3, 9);
    var addW = rng.int(2) === 0;
    var c2 = rng.range(2, addW ? 20 : a * b - 3);
    ans = addW ? a * b + c2 : a * b - c2;
    q = uniqChoices(rng, ans, [a * b, addW ? a * b - c2 : a * b + c2, ans + a, ans - 1, ans + 10]);
    return {
      text: 'あめが 1ふくろに ' + a + 'こずつ ' + b + 'ふくろ あります。' +
        (addW ? 'ばらで ' + c2 + 'こ もらいました。ぜんぶで 何こに なりますか。'
              : c2 + 'こ たべました。のこりは 何こですか。'),
      choices: q.choices.map(function (x) { return x + 'こ'; }), answer: q.answer,
      machigai: remapMachigai(makeMachigai(q.choices, ans, [
        [a * b, 'それは ふくろの 中の 数だけです。' + (addW ? 'もらった 分も たしましょう。' : 'たべた 分を ひきましょう。')],
        [addW ? a * b - c2 : a * b + c2, addW ? 'もらった 分は たします。' : 'たべた 分は ひきます。']
      ]), 'こ'),
      hint: 'まず ふくろの 中の 数を ' + a + '×' + b + 'で もとめましょう。',
      explain: a + '×' + b + (addW ? '＋' : '－') + c2 + '＝' + (a * b) +
        (addW ? '＋' : '－') + c2 + '＝' + ans + 'で、答えは ' + ans + 'こです。',
      visual: { type: 'array', rows: b, cols: a, caption: a + '×' + b + '＝' + (a * b) },
      check: { kind: kindName, form: 'word2', a: a, b: b, c: addW ? c2 : -c2, unit: 'こ' }
    };
  }

  /* ---- 下10 かけ算(1)：意味と 2・5・3・4の段 ---- */
  var DANS10 = [2, 5, 3, 4];
  function makeSansu10(rng, level, mode) {
    var kind = rng.int(6);
    var a = rng.pick(DANS10);
    var b = rng.range(2, kakeBMax(level));
    var q, ans;
    if (kind === 0) {
      /* かけ算の意味（1つ分×いくつ分） */
      if (b === a) b = b === 9 ? 8 : b + 1;
      var sub = rng.int(4);
      if (sub === 0) {
        var correct = a + '×' + b;
        q = uniqStrChoices(rng, correct, [
          [b + '×' + a, '1つ分は ' + a + 'こ、いくつ分は ' + b + 'つ分です。1つ分×いくつ分の じゅんに 書きましょう。'],
          [a + '＋' + b, 'たし算では ありません。同じ 数ずつ ある ときは かけ算です。'],
          [a + '×' + (b + 1), 'いくつ分は ' + b + 'つ分です。れつの 数を 数えましょう。'],
          [(a + 1) + '×' + b, '1つ分は ' + a + 'こです。1れつの 数を 数えましょう。']
        ]);
        return {
          text: '図の ●の 数を もとめる しきは どれですか。1れつに ' + a + 'こずつ ' + b + 'れつ あります。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '1つ分は ' + a + 'こ、いくつ分は ' + b + 'つ分です。',
          explain: a + 'こずつ ' + b + 'つ分なので、しきは ' + correct + '＝' + (a * b) + 'です。',
          visual: { type: 'array', rows: b, cols: a, caption: a + 'こずつ ' + b + 'れつ' },
          check: { kind: 'kake10-imi', form: 'array-expr', a: a, b: b }
        };
      }
      if (sub === 1) {
        var bb = Math.min(b, 5);
        if (bb === a) bb = bb === 5 ? 4 : bb + 1;
        var correct1 = a + '×' + bb;
        q = uniqStrChoices(rng, correct1, [
          [bb + '×' + a, '1つ分は ' + a + 'こ、いくつ分は ' + bb + 'つ分です。じゅんばんを たしかめましょう。'],
          [a + '＋' + bb, 'たし算では ありません。同じ 数ずつの まとまりは かけ算です。'],
          [a + '×' + (bb + 1), 'まとまりは ' + bb + 'つです。はこの 数を 数えましょう。'],
          [(a + 1) + '×' + bb, '1つの はこには ' + a + 'こ 入って います。']
        ]);
        var groups = [];
        for (var gi = 0; gi < bb; gi++) groups.push({ n: a, color: '#e05252' });
        return {
          text: '1つの はこに ●が ' + a + 'こずつ 入って います。はこは ' + bb + 'つ あります。●の 数を もとめる しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '1つ分は ' + a + 'こ、いくつ分は ' + bb + 'つ分です。',
          explain: a + 'こずつ ' + bb + 'つ分なので、しきは ' + correct1 + '＝' + (a * bb) + 'です。',
          visual: { type: 'dotgroups', groups: groups, ops: groups.map(function () { return ''; }).slice(1),
            caption: a + 'こずつ ' + bb + 'つ分' },
          check: { kind: 'kake10-imi', form: 'group-expr', a: a, b: bb }
        };
      }
      if (sub === 2) {
        var correct2 = a + 'こずつ ' + b + 'つ分';
        q = uniqStrChoices(rng, correct2, [
          [b + 'こずつ ' + a + 'つ分', '1つ分は ' + a + 'こ、いくつ分は ' + b + 'つ分です。'],
          [a + 'こと ' + b + 'こを あわせた 数', 'それは たし算の いみです。かけ算は 同じ 数ずつの まとまりです。'],
          [a + 'こから ' + b + 'こを ひいた 数', 'それは ひき算の いみです。']
        ]);
        return {
          text: a + '×' + b + 'は、どんな 数を あらわして いますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'かけ算は 1つ分×いくつ分です。',
          explain: a + '×' + b + 'は、' + correct2 + 'の 数で、答えは ' + (a * b) + 'です。',
          visual: { type: 'array', rows: b, cols: a, caption: a + '×' + b },
          check: { kind: 'kake10-imi', form: 'meaning', a: a, b: b }
        };
      }
      var askOne = rng.int(2) === 0;
      ans = askOne ? a : b;
      q = uniqChoices(rng, ans, [askOne ? b : a, a + b, ans + 1, ans - 1]);
      return {
        text: 'クッキーが 1はこに ' + a + 'こずつ、' + b + 'はこ あります。' +
          (askOne ? '1つ分は 何こですか。' : 'いくつ分は いくつですか。'),
        choices: q.choices.map(function (x) { return askOne ? x + 'こ' : x + 'つ分'; }),
        answer: q.answer,
        machigai: remapMachigai(makeMachigai(q.choices, ans, [
          [askOne ? b : a, askOne ? 'それは いくつ分です。1つ分は 1はこの 中の 数です。'
                                   : 'それは 1つ分です。いくつ分は はこの 数です。']
        ]), askOne ? 'こ' : 'つ分'),
        hint: '1つ分は 1はこの 中の 数、いくつ分は はこの 数です。',
        explain: (askOne ? '1つ分は ' + a + 'こです。' : 'いくつ分は ' + b + 'つ分です。') +
          'しきは ' + a + '×' + b + '＝' + (a * b) + 'です。',
        visual: { type: 'array', rows: b, cols: a, caption: a + 'こずつ ' + b + 'はこ分' },
        check: { kind: 'kake10-imi', form: askOne ? 'one' : 'howmany', a: a, b: b, unit: askOne ? 'こ' : 'つ分' }
      };
    }
    if (kind === 1) return kakeCalcQ(rng, a, b, 'kake10-calc');
    if (kind === 2) return kakeYomiQ(rng, a, b, 'kake10-yomi');
    if (kind === 3) {
      /* 累加との関係 */
      var sub3 = rng.int(4);
      ans = a * b;
      function rep(n, times) {
        var parts = [];
        for (var i = 0; i < times; i++) parts.push(n);
        return parts.join('＋');
      }
      if (sub3 === 0) {
        var correct3 = rep(a, b);
        q = uniqStrChoices(rng, correct3, [
          [rep(a, b - 1), a + 'を たす 回数は ' + b + '回です。1回 足りません。'],
          [rep(a, b + 1), a + 'を たす 回数は ' + b + '回です。1回 多いです。'],
          [a + '＋' + b, 'かけ算は、同じ 数を 何回も たした 数です。'],
          [rep(a + 1, b), '1つ分は ' + a + 'です。' + a + 'を ' + b + '回 たしましょう。']
        ]);
        return {
          text: a + '×' + b + 'を、たし算で あらわした しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: a + '×' + b + 'は、' + a + 'を ' + b + '回 たした 数です。',
          explain: correct3 + '＝' + ans + 'で、' + a + '×' + b + 'と 同じです。',
          visual: { type: 'array', rows: b, cols: a, caption: a + '×' + b },
          check: { kind: 'kake10-ruika', form: 'to-add', a: a, b: b }
        };
      }
      if (sub3 === 1) {
        q = uniqChoices(rng, b, [a, b + 1, b - 1, ans]);
        return {
          text: rep(a, b) + ' ＝ ' + a + '×□　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: a + 'を 何回 たしたか 数えましょう。',
          explain: a + 'を ' + b + '回 たしたので、□は ' + b + 'です。答えは ' + ans + 'です。',
          machigai: makeMachigai(q.choices, b, [
            [a, 'それは 1つ分の 数です。□は たした 回数です。'],
            [b + 1, a + 'を たした 回数を もう いちど 数えましょう。'],
            [b - 1, a + 'を たした 回数を もう いちど 数えましょう。']
          ]),
          check: { kind: 'kake10-ruika', form: 'from-add', a: a, b: b }
        };
      }
      if (sub3 === 2) {
        q = uniqChoices(rng, b, [a, ans, b + 1, b - 1]);
        return {
          text: a + '×' + b + 'は、' + a + 'を 何回 たした 数ですか。',
          choices: q.choices.map(function (x) { return x + '回'; }), answer: q.answer,
          machigai: remapMachigai(makeMachigai(q.choices, b, [
            [a, 'それは 1つ分の 数です。たす 回数は かける数です。'],
            [ans, 'それは かけ算の 答えです。たす 回数は かける数です。']
          ]), '回'),
          hint: 'かける数が、たす 回数を あらわして います。',
          explain: a + '×' + b + 'は ' + a + 'を ' + b + '回 たした 数で、答えは ' + ans + 'です。',
          visual: { type: 'blocks', text: a + ' × ' + b },
          check: { kind: 'kake10-ruika', form: 'times', a: a, b: b, unit: '回' }
        };
      }
      if (b < 3) { b = 3; ans = a * b; }
      q = uniqChoices(rng, a, [b, 1, a + b, a + 1]);
      return {
        text: a + '×' + b + ' ＝ ' + a + '×' + (b - 1) + ' ＋ □　□に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: a + '×' + b + 'は、' + a + '×' + (b - 1) + 'より ' + a + 'だけ 大きい 数です。',
        explain: a + '×' + (b - 1) + '＝' + (a * (b - 1)) + 'に ' + a + 'を たすと ' + ans + 'です。□は ' + a + 'です。',
        machigai: makeMachigai(q.choices, a, [
          [b, 'たす 分は 1つ分の ' + a + 'です。'],
          [1, 'かける数が 1ふえると、答えは ' + a + 'ふえます。']
        ]),
        visual: { type: 'array', rows: b, cols: a, extraRow: true,
          caption: a + '×' + b + '（赤い 1れつが ふえた分）' },
        check: { kind: 'kake10-ruika', form: 'plus-one', a: a, b: b }
      };
    }
    if (kind === 4) return kakeWordQ(rng, a, b, 'kake10-word');
    return kakeApplyQ(rng, DANS10, level, 'kake10-apply', false);
  }

  /* ---- 下11 かけ算(2)：6・7・8・9・1の段と九九のひょう ---- */
  var DANS11 = [6, 7, 8, 9, 6, 7, 8, 9, 1];
  function makeSansu11(rng, level, mode) {
    var kind = rng.int(6);
    var a = rng.pick(DANS11);
    var b = a === 1 ? rng.range(1, 9) : rng.range(2, kakeBMax(level));
    var q, ans;
    if (kind === 0) return kakeCalcQ(rng, a, b, 'kake11-calc');
    if (kind === 1) return kakeYomiQ(rng, a, b, 'kake11-yomi');
    if (kind === 2) {
      /* 九九のひょう */
      var sub = rng.int(4);
      ans = a * b;
      if (sub === 0) {
        q = kakeAnsChoices(rng, a, b);
        return {
          text: '九九の ひょうの □に 入る 数は どれですか。左の ' + a + 'と 上の ' + b + 'が 交わる ところです。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '左の ' + a + 'の れつと、上の ' + b + 'の れつが 交わる ところを 見ましょう。',
          explain: a + '×' + b + '＝' + ans + 'なので、□は ' + ans + 'です。',
          visual: { type: 'kukutable', markA: a, markB: b, hideMark: true, caption: a + '×' + b + '＝□' },
          check: { kind: 'kake11-table', form: 'cell', a: a, b: b }
        };
      }
      if (sub === 1) {
        var correct = a + '×' + b;
        q = uniqStrChoices(rng, correct, kukuCellWrongs(rng, a, b));
        return {
          text: '九九の ひょうで、左の ' + a + 'と 上の ' + b + 'が 交わる ところの しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '左の 数×上の 数です。',
          explain: '左の ' + a + 'と 上の ' + b + 'が 交わる ところは ' + correct + '＝' + ans + 'です。',
          visual: { type: 'kukutable', markA: a, markB: b, hideMark: true, caption: '□の しきは？' },
          check: { kind: 'kake11-table', form: 'expr', a: a, b: b }
        };
      }
      if (sub === 2) {
        q = uniqChoices(rng, b, [b + 1, b - 1, a, b + 2, a + 1]);
        return {
          text: '九九の ひょうの ' + a + 'の だんで、答えが ' + ans + 'に なるのは ' + a + '×□です。□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: 'ひょうで ' + a + 'の れつを 見て、' + ans + 'の 上の 数を 読みましょう。',
          explain: a + '×' + b + '＝' + ans + 'なので、□は ' + b + 'です。',
          machigai: makeMachigai(q.choices, b, [
            [b + 1, a + '×' + (b + 1) + '＝' + (a * (b + 1)) + 'です。ひょうで ' + ans + 'の ところを さがしましょう。'],
            [b - 1, a + '×' + (b - 1) + '＝' + (a * (b - 1)) + 'です。ひょうで ' + ans + 'の ところを さがしましょう。']
          ]),
          visual: { type: 'kukutable', markA: a, markB: b, row: a, caption: a + '×□＝' + ans },
          check: { kind: 'kake11-table', form: 'find-b', a: a, b: b }
        };
      }
      var correct3 = a + '×' + b;
      q = uniqStrChoices(rng, correct3, [
        [a + '×' + (b + 1), a + '×' + (b + 1) + '＝' + (a * (b + 1)) + 'です。答えは ' + ans + 'ですよ。'],
        [(a + 1) + '×' + b, (a + 1) + '×' + b + '＝' + ((a + 1) * b) + 'です。答えは ' + ans + 'ですよ。'],
        b > 1 ? [a + '×' + (b - 1), a + '×' + (b - 1) + '＝' + (a * (b - 1)) + 'です。答えは ' + ans + 'ですよ。']
              : [a + '＋' + b, '九九の ひょうは かけ算の 答えが ならんで います。']
      ]);
      return {
        text: '九九の ひょうで、答えが ' + ans + 'に なる しきは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'ひょうの中で ' + ans + 'を さがして、左の 数と 上の 数を 読みましょう。',
        explain: correct3 + '＝' + ans + 'です。ひょうの 左の ' + a + 'と 上の ' + b + 'が 交わる ところです。',
        visual: { type: 'kukutable', row: a, caption: a + 'の だん' },
        check: { kind: 'kake11-table', form: 'find-expr', a: a, b: b }
      };
    }
    if (kind === 3) return kakeWordQ(rng, a, b, 'kake11-word');
    if (kind === 4) {
      /* 1の段・かける数が1 */
      var n = rng.range(2, 9);
      var sub4 = rng.int(5);
      if (sub4 === 0) {
        q = uniqChoices(rng, n, [1, 0, n + 1, n - 1, n + n]);
        return {
          text: n + ' × 1 ＝ □　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: n + 'こずつ 1つ分です。1つ分だけなので、そのままです。',
          explain: n + '×1＝' + n + 'です。どんな 数に 1を かけても、答えは その 数に なります。',
          machigai: makeMachigai(q.choices, n, [
            [1, '1を かけても、答えは その 数の ままです。'],
            [0, '0には なりません。' + n + 'こずつ 1つ分は ' + n + 'こです。'],
            [n + 1, '1を かけても、数は ふえません。']
          ]),
          visual: { type: 'array', rows: 1, cols: n, caption: n + 'こずつ 1つ分' },
          check: { kind: 'kake11-one', form: 'times-one', a: n, b: 1 }
        };
      }
      if (sub4 === 1) {
        q = uniqChoices(rng, n, [1, 0, n + 1, n - 1]);
        return {
          text: '1 × ' + n + ' ＝ □　□に 入る 数は どれですか。',
          choices: q.choices, answer: q.answer,
          hint: '1こずつ ' + n + 'つ分です。1の だんの 答えは、かける数と 同じに なります。',
          explain: '1×' + n + '＝' + n + 'です。「' + kukuYomi(1, n) + '」と 読みます。',
          machigai: makeMachigai(q.choices, n, [
            [1, '1こずつ ' + n + 'つ分なので、答えは ' + n + 'です。'],
            [0, '0には なりません。1こずつ ' + n + 'つ分は ' + n + 'こです。']
          ]),
          visual: { type: 'array', rows: n, cols: 1, caption: '1こずつ ' + n + 'つ分' },
          check: { kind: 'kake11-one', form: 'one-times', a: 1, b: n }
        };
      }
      if (sub4 === 2) {
        var oneGroup = rng.int(2) === 0;
        var correct4 = oneGroup ? n + '×1' : '1×' + n;
        q = uniqStrChoices(rng, correct4, [
          [oneGroup ? '1×' + n : n + '×1', '1つ分と いくつ分の じゅんばんを たしかめましょう。'],
          [n + '＋1', 'たし算では ありません。同じ 数ずつの まとまりは かけ算です。'],
          [n + '×' + n, 'いくつ分を たしかめましょう。']
        ]);
        return {
          text: oneGroup
            ? 'あめが 1ふくろに ' + n + 'こ 入って います。ふくろは 1つだけです。あめの 数を もとめる しきは どれですか。'
            : 'あめが 1ふくろに 1こずつ 入って います。ふくろは ' + n + 'つ あります。あめの 数を もとめる しきは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: oneGroup ? '1つ分は ' + n + 'こ、いくつ分は 1つ分です。'
                         : '1つ分は 1こ、いくつ分は ' + n + 'つ分です。',
          explain: 'しきは ' + correct4 + '＝' + n + 'で、あめは ' + n + 'こです。',
          visual: oneGroup ? { type: 'array', rows: 1, cols: n, caption: n + 'こずつ 1つ分' }
                           : { type: 'array', rows: n, cols: 1, caption: '1こずつ ' + n + 'つ分' },
          check: { kind: 'kake11-one', form: oneGroup ? 'scene-one-group' : 'scene-one-each', a: oneGroup ? n : 1, b: oneGroup ? 1 : n }
        };
      }
      if (sub4 === 3) {
        var correct5 = '答えは その 数に なります';
        q = uniqStrChoices(rng, correct5, [
          ['答えは 1に なります', n + '×1＝' + n + 'です。答えは その 数の ままです。'],
          ['答えは 0に なります', n + 'こずつ 1つ分は ' + n + 'こです。0には なりません。'],
          ['答えは 1つ 大きく なります', '1を かけても、数は ふえません。']
        ]);
        return {
          text: 'どんな 数に 1を かけると、答えは どう なりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: n + '×1＝' + n + 'です。ほかの 数でも 同じです。',
          explain: 'どんな 数に 1を かけても、答えは その 数に なります。',
          visual: { type: 'blocks', text: n + ' × 1 ＝ ' + n },
          check: { kind: 'kake11-one', form: 'rule', a: n, b: 1 }
        };
      }
      var form5 = rng.int(3);
      ans = form5 === 1 ? n : form5 === 2 ? n : 1;
      q = uniqChoices(rng, ans, [1, n, ans + 1, ans - 1, 0]);
      var text5 = form5 === 0 ? n + ' × □ ＝ ' + n + '　□に 入る 数は どれですか。'
        : form5 === 1 ? '1 × □ ＝ ' + n + '　□に 入る 数は どれですか。'
        : '□ × 1 ＝ ' + n + '　□に 入る 数は どれですか。';
      return {
        text: text5,
        choices: q.choices, answer: q.answer,
        hint: form5 === 0 ? '1を かけると、答えは その 数に なります。'
          : form5 === 1 ? '1の だんの 答えは、かける数と 同じに なります。'
          : '1を かけると、答えは その 数に なります。',
        explain: (form5 === 0 ? n + '×1＝' + n : form5 === 1 ? '1×' + n + '＝' + n : n + '×1＝' + n) +
          'なので、□は ' + ans + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [0, '0を かけたのでは ありません。'],
          [ans + 1, 'もう いちど、1を かけた ときの 答えを たしかめましょう。']
        ]),
        check: { kind: 'kake11-one', form: ['fill-one', 'fill-one-dan', 'fill-a-one'][form5],
          a: form5 === 1 ? 1 : n, b: form5 === 0 ? 1 : n }
      };
    }
    return kakeApplyQ(rng, [6, 7, 8, 9], level, 'kake11-apply', true);
  }


  /* ---- 下12 三角形と四角形 ----
     図形は頂点の座標データから描画する。へんの長さ・直角の数は座標から
     計算するので、図と答えがずれない。子ども向け文では「辺・頂点」を
     1・2年の漢字ではないため「へん・ちょうてん」と書く。 */
  var SHAPE_COLORS = ['#bcd7f5', '#f9c6d3', '#ffe1a8', '#bfe3c6'];
  var SHAPES = {
    triA: [[0, 0], [4, 0], [1.5, 3]],
    triAcute: [[0, 0], [4, 0], [2, 3]],
    triObtuse: [[0, 0], [4, 0], [1, 1.2]],
    triSkinny: [[0, 0], [5, 0], [4, 1.5]],
    rtriA: [[0, 0], [4, 0], [0, 3]],
    rtriB: [[0, 0], [3, 0], [3, 4]],
    rtriC: [[0, 3], [4, 3], [4, 0]],
    rtriIso: [[0, 0], [3, 0], [0, 3]],
    rtriTilt: [[2, 0], [4, 1], [1, 2]],
    squareA: [[0, 0], [3, 0], [3, 3], [0, 3]],
    squareB: [[0, 0], [4, 0], [4, 4], [0, 4]],
    squareTilt: [[1, 0], [4, 1], [3, 4], [0, 3]],
    squareDia: [[2, 0], [4, 2], [2, 4], [0, 2]],
    rectA: [[0, 0], [5, 0], [5, 3], [0, 3]],
    rectV: [[0, 0], [3, 0], [3, 5], [0, 5]],
    rectTilt: [[1, 0], [5, 2], [4, 4], [0, 2]],
    para: [[1, 0], [5, 0], [6, 3], [2, 3]],
    trap: [[1, 0], [5, 0], [4, 3], [2, 3]],
    quadGen: [[0, 0], [5, 0], [4, 3], [1, 4]],
    quad1r: [[0, 0], [5, 0], [4, 2], [0, 3]],
    quad2r: [[0, 0], [5, 0], [4, 3], [0, 3]],
    penta: [[2, 4], [4, 2.5], [3.2, 0], [0.8, 0], [0, 2.5]],
    hexa: [[1, 0], [3, 0], [4, 1.7], [3, 3.4], [1, 3.4], [0, 1.7]]
  };
  function shapeSides(pts) {
    return pts.map(function (p, i) {
      var q = pts[(i + 1) % pts.length];
      return Math.hypot(q[0] - p[0], q[1] - p[1]);
    });
  }
  function shapeRightAt(pts) {
    var n = pts.length, out = [];
    for (var i = 0; i < n; i++) {
      var p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      var dot = (a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1]);
      if (Math.abs(dot) < 1e-6) out.push(i);
    }
    return out;
  }
  function shapeName(pts) {
    var n = pts.length, rights = shapeRightAt(pts).length, sides = shapeSides(pts);
    if (n === 3) return rights === 1 ? '直角三角形' : '三角形';
    if (n === 4) {
      var allSame = sides.every(function (s) { return Math.abs(s - sides[0]) < 1e-6; });
      if (rights === 4 && allSame) return '正方形';
      if (rights === 4) return '長方形';
      return '四角形';
    }
    if (n === 5) return '五角形';
    if (n === 6) return '六角形';
    return '形';
  }
  function shapeItem(id, label, extra) {
    var it = { pts: SHAPES[id], label: label };
    if (extra) Object.keys(extra).forEach(function (k) { it[k] = extra[k]; });
    return it;
  }
  function shapeCheckItem(it) {
    return { pts: it.pts || null, circle: !!it.circle, open: !!it.open, curve: !!it.curve };
  }
  var KANA4 = ['ア', 'イ', 'ウ', 'エ'];

  function makeSansu12(rng, level, mode) {
    var kind = rng.int(8);
    var q, ans, i;

    if (kind === 0) {
      /* 形を分ける：4つの形から、言われた形をえらぶ */
      var targets = level === 0
        ? ['三角形', '四角形', '正方形', '長方形']
        : ['三角形', '四角形', '正方形', '長方形', '直角三角形'];
      var target = rng.pick(targets);
      function isTarget(id) {
        if (id === 'circle' || id === 'open' || id === 'curve') return false;
        var pts = SHAPES[id], nm = shapeName(pts);
        if (target === '三角形') return pts.length === 3;
        if (target === '四角形') return pts.length === 4;
        return nm === target;
      }
      var allIds = Object.keys(SHAPES).concat(['circle', 'open', 'curve']);
      if (level === 0) {
        allIds = allIds.filter(function (id) {
          return ['squareTilt', 'squareDia', 'rectTilt', 'rtriTilt', 'penta', 'hexa'].indexOf(id) < 0;
        });
      }
      var good = rng.pick(allIds.filter(isTarget));
      var bads = rng.shuffle(allIds.filter(function (id) { return !isTarget(id); })).slice(0, 3);
      var ids = rng.shuffle([good].concat(bads));
      var items = ids.map(function (id, ix) {
        var it;
        if (id === 'circle') it = { circle: true, label: KANA4[ix] };
        else if (id === 'open') it = { pts: [[0, 0], [4, 0], [2, 3], [0.7, 1]], open: true, label: KANA4[ix] };
        else if (id === 'curve') it = { pts: [[0, 0], [4, 0], [2, 3]], curve: true, label: KANA4[ix] };
        else it = shapeItem(id, KANA4[ix]);
        it.color = SHAPE_COLORS[ix];
        return it;
      });
      ans = KANA4[ids.indexOf(good)];
      function whyNot(id) {
        if (id === 'circle') return 'まるい 形は、直線で かこまれて いないので ' + target + 'では ありません。';
        if (id === 'open') return '線が とじて いない 形は ' + target + 'では ありません。';
        if (id === 'curve') return 'まがった 線が ある 形は ' + target + 'では ありません。直線だけで できて いる 形を さがしましょう。';
        var nm = shapeName(SHAPES[id]);
        if (target === '長方形' && nm === '正方形') {
          return 'それは へんの 長さが ぜんぶ 同じなので 正方形です。長方形は、むかいあう へんの 長さが 同じ 形です。';
        }
        if (target === '正方形' && nm === '長方形') {
          return 'それは 長方形です。正方形は、へんの 長さが ぜんぶ 同じです。';
        }
        if (target === '直角三角形' && SHAPES[id].length === 3) {
          return 'それは 三角形ですが、直角が ありません。直角三角形は、直角が 1つ ある 三角形です。';
        }
        return 'それは ' + nm + 'です。' + target + 'を さがしましょう。';
      }
      q = uniqStrChoices(rng, ans, ids.filter(function (id) { return id !== good; })
        .map(function (id) { return [KANA4[ids.indexOf(id)], whyNot(id)]; }));
      var goodName = shapeName(SHAPES[good]);
      return {
        text: target + 'は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: target === '三角形' ? '直線で かこまれた、へんが 3つの 形を さがしましょう。'
          : target === '四角形' ? '直線で かこまれた、へんが 4つの 形を さがしましょう。'
          : target === '正方形' ? 'かどが ぜんぶ 直角で、へんの 長さが ぜんぶ 同じ 形です。'
          : target === '長方形' ? 'かどが ぜんぶ 直角で、むかいあう へんの 長さが 同じ 形です。'
          : '直角が 1つ ある 三角形を さがしましょう。',
        explain: ans + 'は ' + goodName + 'です。' +
          (target === '三角形' && goodName === '直角三角形' ? '直角三角形も 三角形の なかまです。' : '') +
          (target === '四角形' && (goodName === '正方形' || goodName === '長方形')
            ? goodName + 'も 四角形の なかまです。' : ''),
        visual: { type: 'shapes', items: items },
        check: { kind: 'shape12-classify', target: target,
          items: items.map(shapeCheckItem), answerLabel: ans }
      };
    }

    if (kind === 1) {
      /* 形の名前・きまり */
      var sub1 = rng.int(3);
      if (sub1 === 0) {
        var pool1 = level === 0
          ? ['triA', 'rtriA', 'squareA', 'rectA', 'para', 'trap']
          : ['triA', 'triObtuse', 'rtriA', 'rtriTilt', 'squareA', 'squareTilt', 'squareDia',
             'rectA', 'rectTilt', 'para', 'trap', 'quadGen', 'penta'];
        var id1 = rng.pick(pool1);
        ans = shapeName(SHAPES[id1]);
        var choiceSets = {
          '三角形': ['三角形', '四角形', '正方形', '長方形'],
          '直角三角形': ['直角三角形', '正方形', '長方形', '四角形'],
          '正方形': ['正方形', '長方形', '直角三角形', '三角形'],
          '長方形': ['長方形', '正方形', '三角形', '直角三角形'],
          '四角形': ['四角形', '三角形', '正方形', '長方形'],
          '五角形': ['五角形', '四角形', '三角形', '正方形']
        };
        var wrongs1 = choiceSets[ans].filter(function (c) { return c !== ans; })
          .map(function (c) {
            return [c, ans === '正方形' && c === '長方形'
              ? 'かどは ぜんぶ 直角ですが、へんの 長さが ぜんぶ 同じなので 正方形です。'
              : ans === '長方形' && c === '正方形'
              ? 'へんの 長さが ぜんぶ 同じでは ないので、正方形では ありません。'
              : 'へんの 数と、かどが 直角か どうかを たしかめましょう。'];
          });
        q = uniqStrChoices(rng, ans, wrongs1);
        return {
          text: 'この 形の 名前は 何ですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'へんの 数を 数えて、かどが 直角か どうかを 見ましょう。',
          explain: 'へんは ' + SHAPES[id1].length + 'つ、直角は ' +
            shapeRightAt(SHAPES[id1]).length + 'つ あるので、' + ans + 'です。',
          visual: { type: 'shape', pts: SHAPES[id1], color: '#bcd7f5',
            rightMarks: level >= 2 ? 'auto' : null },
          check: { kind: 'shape12-name', form: 'name', pts: SHAPES[id1] }
        };
      }
      if (sub1 === 1) {
        var defs = [
          ['4つの かどが ぜんぶ 直角で、へんの 長さが ぜんぶ 同じ 四角形', '正方形'],
          ['4つの かどが ぜんぶ 直角で、むかいあう へんの 長さが 同じ 四角形', '長方形'],
          ['直角が 1つ ある 三角形', '直角三角形'],
          ['3つの 直線で かこまれた 形', '三角形'],
          ['4つの 直線で かこまれた 形', '四角形']
        ];
        var def = rng.pick(defs);
        ans = def[1];
        q = uniqStrChoices(rng, ans,
          ['三角形', '四角形', '正方形', '長方形', '直角三角形']
            .filter(function (c) { return c !== ans; })
            .map(function (c) { return [c, 'へんの 数、直角の 数、へんの 長さを 1つずつ たしかめましょう。']; }));
        return {
          text: def[0] + 'を 何と いいますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'まず へんの 数で、三角形か 四角形かを 考えましょう。',
          explain: def[0] + 'は ' + ans + 'です。',
          check: { kind: 'shape12-name', form: 'def', def: def[0] }
        };
      }
      var trues = [
        ['正方形は、へんの 長さが ぜんぶ 同じです。', true],
        ['長方形は、むかいあう へんの 長さが 同じです。', true],
        ['直角三角形には、直角が 1つ あります。', true],
        ['三角形の へんは 3つ、ちょうてんも 3つです。', true],
        ['四角形の へんは 4つ、ちょうてんも 4つです。', true],
        ['正方形の かどは、ぜんぶ 直角です。', true],
        ['長方形の かどは、ぜんぶ 直角です。', true],
        ['正方形は、へんの 長さが 2つだけ 同じです。', false, '正方形は、へんの 長さが ぜんぶ 同じです。'],
        ['直角三角形には、直角が 2つ あります。', false, '直角三角形の 直角は 1つだけです。'],
        ['三角形の へんは 4つです。', false, '三角形の へんは 3つです。'],
        ['四角形の ちょうてんは 3つです。', false, '四角形の ちょうてんは 4つです。'],
        ['長方形の かどは、直角では ありません。', false, '長方形の かどは、ぜんぶ 直角です。'],
        ['まるい 形も 三角形です。', false, '三角形は、3つの 直線で かこまれた 形です。']
      ];
      var okSt = rng.pick(trues.filter(function (s) { return s[1]; }));
      var ngSt = rng.shuffle(trues.filter(function (s) { return !s[1]; })).slice(0, 3);
      ans = okSt[0];
      q = uniqStrChoices(rng, ans, ngSt.map(function (s) { return [s[0], s[2]]; }));
      return {
        text: '正しい 文は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'へんの 数、直角の 数、へんの 長さを 思い出しましょう。',
        explain: '「' + ans + '」が 正しいです。',
        check: { kind: 'shape12-name', form: 'true', statement: ans }
      };
    }

    if (kind === 2) {
      /* へん・ちょうてんの数 */
      var pool2 = level === 0 ? ['triA', 'rtriA', 'squareA', 'rectA', 'para']
        : level === 1 ? ['triA', 'rtriTilt', 'squareTilt', 'rectA', 'para', 'trap', 'penta']
        : ['triObtuse', 'rtriTilt', 'squareDia', 'rectTilt', 'quadGen', 'penta', 'hexa'];
      var id2 = rng.pick(pool2);
      var n2 = SHAPES[id2].length;
      var sub2 = rng.int(3);
      var vis2 = { type: 'shape', pts: SHAPES[id2], color: '#ffe1a8', vertexDots: true };
      if (sub2 === 2) {
        ans = 'へん ' + n2 + 'つ、ちょうてん ' + n2 + 'つ';
        q = uniqStrChoices(rng, ans, [
          ['へん ' + (n2 + 1) + 'つ、ちょうてん ' + n2 + 'つ', 'へんは、ちょうてんと ちょうてんを つなぐ 直線です。1つずつ 数えましょう。'],
          ['へん ' + n2 + 'つ、ちょうてん ' + (n2 - 1) + 'つ', 'ちょうてんは、へんと へんが 出あう かどの 点です。'],
          ['へん ' + (n2 - 1) + 'つ、ちょうてん ' + (n2 - 1) + 'つ', 'まわりを ぐるっと 数えて みましょう。'],
          ['へん ' + (n2 + 1) + 'つ、ちょうてん ' + (n2 + 1) + 'つ', 'まわりを ぐるっと 数えて みましょう。']
        ]);
        return {
          text: 'この 形の へんと ちょうてんの 数は、どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'へんは 直線、ちょうてんは かどの 点です。',
          explain: 'この 形は ' + shapeName(SHAPES[id2]) + 'で、へんも ちょうてんも ' + n2 + 'つです。',
          visual: vis2,
          check: { kind: 'shape12-count', form: 'pair', pts: SHAPES[id2] }
        };
      }
      var askVertex = sub2 === 1;
      ans = n2 + 'つ';
      q = uniqStrChoices(rng, ans, [n2 + 1, n2 - 1, n2 + 2, n2 - 2]
        .filter(function (x) { return x > 0; })
        .map(function (x) {
          return [x + 'つ', askVertex
            ? 'ちょうてんは、へんと へんが 出あう かどの 点です。'
            : 'へんは、ちょうてんと ちょうてんを つなぐ 直線です。'];
        }));
      return {
        text: 'この 形の ' + (askVertex ? 'ちょうてん' : 'へん') + 'は 何こ ありますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: askVertex ? 'かどの 点を 1つずつ 数えましょう。' : 'まわりの 直線を 1つずつ 数えましょう。',
        explain: 'この 形は ' + shapeName(SHAPES[id2]) + 'で、' +
          (askVertex ? 'ちょうてん' : 'へん') + 'は ' + n2 + 'つです。',
        visual: vis2,
        check: { kind: 'shape12-count', form: askVertex ? 'vertex' : 'side', pts: SHAPES[id2] }
      };
    }

    if (kind === 3) {
      /* 直角さがし */
      var sub3 = rng.int(3);
      if (sub3 === 0) {
        var pool3 = ['triA', 'triObtuse', 'rtriA', 'rtriB', 'squareA', 'rectA',
                     'para', 'trap', 'quad1r', 'quad2r', 'quadGen'];
        if (level >= 2) pool3 = pool3.concat(['rtriTilt', 'squareTilt', 'rectTilt']);
        var id3 = rng.pick(pool3);
        var rc = shapeRightAt(SHAPES[id3]).length;
        var showMarks = rng.int(2) === 0;
        ans = rc + 'つ';
        q = uniqStrChoices(rng, ans, [0, 1, 2, 3, 4]
          .filter(function (x) { return x !== rc; })
          .map(function (x) {
            return [x + 'つ', showMarks
              ? '直角の しるし（小さい 四角）を 数えましょう。'
              : 'かどに 三角じょうぎの 直角を あてた つもりで 見ましょう。'];
          }));
        return {
          text: 'この 形に 直角は 何こ ありますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: showMarks ? '小さい 四角の しるしが 直角の しるしです。'
            : '直角は、三角じょうぎの かどと 同じ 大きさの かどです。',
          explain: 'この 形は ' + shapeName(SHAPES[id3]) + 'で、直角は ' + rc + 'つです。',
          visual: { type: 'shape', pts: SHAPES[id3], color: '#bfe3c6',
            rightMarks: showMarks ? 'auto' : null },
          check: { kind: 'shape12-right', form: 'count', pts: SHAPES[id3], marks: showMarks }
        };
      }
      if (sub3 === 1) {
        var id3b = rng.pick(level >= 2 ? ['quad1r', 'rtriTilt', 'rtriA'] : ['quad1r', 'rtriA', 'rtriB']);
        var pts3 = SHAPES[id3b];
        var rightIdx = shapeRightAt(pts3)[0];
        var vlabels = pts3.map(function (_, ix) { return KANA4[ix]; });
        ans = KANA4[rightIdx];
        var wrongs3 = vlabels.filter(function (c) { return c !== ans; })
          .map(function (c) { return [c, 'その かどは、三角じょうぎの 直角と 大きさが ちがいます。']; });
        if (pts3.length === 3) wrongs3.push(['直角は ない', '直角が 1つ あります。かどを よく 見ましょう。']);
        q = uniqStrChoices(rng, ans, wrongs3);
        return {
          text: '直角に なって いる かどは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '三角じょうぎの 直角を あてた つもりで、かどを 見ましょう。',
          explain: ans + 'の かどが 直角です。この 形は ' + shapeName(pts3) + 'です。',
          visual: { type: 'shape', pts: pts3, color: '#f9c6d3', vertexLabels: vlabels },
          check: { kind: 'shape12-right', form: 'vertex', pts: pts3, answerLabel: ans }
        };
      }
      /* 直角がある／4つある／ない形をえらぶ */
      var form3 = rng.pick(['has', 'four', 'none']);
      function rightCountOf(id) { return shapeRightAt(SHAPES[id]).length; }
      function fit3(id) {
        var rc2 = rightCountOf(id);
        return form3 === 'has' ? rc2 >= 1 : form3 === 'four' ? rc2 === 4 : rc2 === 0;
      }
      var pool3c = ['triA', 'triObtuse', 'rtriA', 'squareA', 'rectA', 'para', 'trap', 'quad1r', 'quad2r'];
      if (level >= 2) pool3c = pool3c.concat(['rtriTilt', 'squareDia', 'rectTilt']);
      var good3 = rng.pick(pool3c.filter(fit3));
      var bads3 = rng.shuffle(pool3c.filter(function (id) { return !fit3(id); })).slice(0, 3);
      var ids3 = rng.shuffle([good3].concat(bads3));
      var items3 = ids3.map(function (id, ix) {
        var it = shapeItem(id, KANA4[ix]); it.color = SHAPE_COLORS[ix]; return it;
      });
      ans = KANA4[ids3.indexOf(good3)];
      q = uniqStrChoices(rng, ans, ids3.filter(function (id) { return id !== good3; })
        .map(function (id) {
          return [KANA4[ids3.indexOf(id)],
            'それは ' + shapeName(SHAPES[id]) + 'で、直角は ' + rightCountOf(id) + 'つです。'];
        }));
      return {
        text: form3 === 'has' ? '直角が ある 形は どれですか。'
          : form3 === 'four' ? '直角が 4つ ある 形は どれですか。'
          : '直角が ない 形は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'かどに 三角じょうぎの 直角を あてた つもりで 見ましょう。',
        explain: ans + 'は ' + shapeName(SHAPES[good3]) + 'で、直角は ' + rightCountOf(good3) + 'つです。',
        visual: { type: 'shapes', items: items3 },
        check: { kind: 'shape12-right', form: form3,
          items: items3.map(shapeCheckItem), answerLabel: ans }
      };
    }

    if (kind === 4) {
      /* へんの長さ */
      var sub4 = rng.int(4);
      if (sub4 === 0) {
        var s4 = rng.range(3, 9);
        var start4 = rng.int(4), ask4 = (start4 + rng.pick([1, 2, 3])) % 4;
        var labels4 = [null, null, null, null];
        labels4[start4] = s4 + 'cm'; labels4[ask4] = '□';
        ans = s4 + 'cm';
        q = uniqStrChoices(rng, ans, [s4 + 1, s4 - 1, s4 + 2, s4 * 2]
          .map(function (x) { return [x + 'cm', '正方形は、へんの 長さが ぜんぶ 同じです。']; }));
        return {
          text: '正方形の 1つの へんは ' + s4 + 'cmです。□の へんの 長さは 何cmですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '正方形の へんは、ぜんぶ 同じ 長さです。',
          explain: '正方形は へんの 長さが ぜんぶ 同じなので、□も ' + s4 + 'cmです。',
          visual: { type: 'shape', pts: [[0, 0], [4, 0], [4, 4], [0, 4]],
            color: '#bcd7f5', rightMarks: 'auto', sideLabels: labels4 },
          check: { kind: 'shape12-side', form: 'square-side', s: s4 }
        };
      }
      if (sub4 === 1) {
        var w4 = rng.range(5, 9), h4 = rng.range(2, 4);
        var askTop = rng.int(2) === 0;
        var labels4b = [w4 + 'cm', h4 + 'cm', askTop ? '□' : null, askTop ? null : '□'];
        var ansN = askTop ? w4 : h4;
        ans = ansN + 'cm';
        q = uniqStrChoices(rng, ans, [askTop ? h4 : w4, ansN + 1, ansN - 1, w4 + h4]
          .filter(function (x) { return x > 0; })
          .map(function (x) {
            return [x + 'cm', '長方形は、むかいあう へんの 長さが 同じです。□と むかいあう へんを 見ましょう。'];
          }));
        return {
          text: '長方形の □の へんの 長さは 何cmですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '□と むかいあう へんの 長さを 見ましょう。',
          explain: '長方形は むかいあう へんの 長さが 同じなので、□は ' + ansN + 'cmです。',
          visual: { type: 'shape', pts: [[0, 0], [w4, 0], [w4, h4], [0, h4]],
            color: '#ffe1a8', rightMarks: 'auto', sideLabels: labels4b },
          check: { kind: 'shape12-side', form: 'rect-side', w: w4, h: h4, askTop: askTop }
        };
      }
      if (sub4 === 2) {
        var form4 = rng.int(3), total4, text4, vis4, expl4;
        if (form4 === 0) {
          var s4c = rng.range(2, 8); total4 = s4c * 4;
          text4 = '1つの へんが ' + s4c + 'cmの 正方形です。まわりの へんの 長さを ぜんぶ たすと 何cmですか。';
          vis4 = { type: 'shape', pts: [[0, 0], [4, 0], [4, 4], [0, 4]], color: '#bfe3c6',
            sideLabels: [s4c + 'cm', null, null, null] };
          expl4 = s4c + '＋' + s4c + '＋' + s4c + '＋' + s4c + '＝' + total4 + 'で、' + total4 + 'cmです。';
          q = uniqStrChoices(rng, total4 + 'cm', [s4c * 2, s4c * 3, total4 + s4c, total4 - 1]
            .map(function (x) { return [x + 'cm', 'へんは 4つ あります。4つの へんを たしましょう。']; }));
          return { text: text4, choices: q.choices, answer: q.answer, machigai: q.machigai,
            hint: 'へんは 4つとも ' + s4c + 'cmです。', explain: expl4, visual: vis4,
            check: { kind: 'shape12-side', form: 'around-square', s: s4c } };
        }
        if (form4 === 1) {
          var w4d = rng.range(4, 8), h4d = rng.range(2, 3);
          total4 = (w4d + h4d) * 2;
          text4 = 'たて ' + h4d + 'cm、よこ ' + w4d + 'cmの 長方形です。まわりの へんの 長さを ぜんぶ たすと 何cmですか。';
          vis4 = { type: 'shape', pts: [[0, 0], [w4d, 0], [w4d, h4d], [0, h4d]], color: '#f9c6d3',
            sideLabels: [w4d + 'cm', h4d + 'cm', null, null] };
          expl4 = w4d + '＋' + h4d + '＋' + w4d + '＋' + h4d + '＝' + total4 + 'で、' + total4 + 'cmです。';
          q = uniqStrChoices(rng, total4 + 'cm', [w4d + h4d, total4 + 2, total4 - 2, w4d * h4d]
            .map(function (x) { return [x + 'cm', 'へんは 4つ あります。むかいあう へんも たしましょう。']; }));
          return { text: text4, choices: q.choices, answer: q.answer, machigai: q.machigai,
            hint: 'へんは ' + w4d + 'cm、' + h4d + 'cm、' + w4d + 'cm、' + h4d + 'cmです。',
            explain: expl4, visual: vis4,
            check: { kind: 'shape12-side', form: 'around-rect', w: w4d, h: h4d } };
        }
        var triSides = rng.pick([[3, 4, 5], [5, 5, 6], [4, 6, 7], [6, 6, 8], [5, 7, 8]]);
        total4 = triSides[0] + triSides[1] + triSides[2];
        text4 = '三角形の へんの 長さは ' + triSides.join('cm、') +
          'cmです。まわりの へんの 長さを ぜんぶ たすと 何cmですか。';
        var triCx = (triSides[0] * triSides[0] + triSides[2] * triSides[2] -
                     triSides[1] * triSides[1]) / (2 * triSides[0]);
        var triCy = Math.sqrt(Math.max(0.1, triSides[2] * triSides[2] - triCx * triCx));
        vis4 = { type: 'shape', pts: [[0, 0], [triSides[0], 0], [triCx, triCy]], color: '#bcd7f5',
          sideLabels: triSides.map(function (x) { return x + 'cm'; }) };
        expl4 = triSides.join('＋') + '＝' + total4 + 'で、' + total4 + 'cmです。';
        q = uniqStrChoices(rng, total4 + 'cm', [total4 - triSides[0], total4 + 1, total4 - 1, total4 + 2]
          .map(function (x) { return [x + 'cm', '3つの へんを ぜんぶ たしましょう。']; }));
        return { text: text4, choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '3つの へんの 長さを たしましょう。', explain: expl4, visual: vis4,
          check: { kind: 'shape12-side', form: 'around-tri', sides: triSides } };
      }
      /* 同じ長さのへんをさがす */
      var isSquare4 = rng.int(2) === 0;
      var baseSide = rng.int(4);
      var oppSide = (baseSide + 2) % 4;
      var sideLabels4 = KANA4.slice();
      ans = KANA4[oppSide];
      /* 聞いて いる へんは 選択肢に 入れない（ア〜エの うち 3つ） */
      var sideMachi = {};
      KANA4.forEach(function (c) {
        if (c !== ans && c !== KANA4[baseSide]) {
          sideMachi[c] = isSquare4 ? '正方形は、へんの 長さが ぜんぶ 同じです。むかいあう へんは ' + ans + 'です。'
            : '長方形で 同じ 長さなのは、むかいあう へんです。';
        }
      });
      q = fewChoices(KANA4.filter(function (c) { return c !== KANA4[baseSide]; }), ans, sideMachi);
      if (isSquare4) {
        /* 正方形は全部同じなので、むかいあうへんを聞く形にする */
        return {
          text: '正方形の ' + KANA4[baseSide] + 'の へんと むかいあう へんは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'むかいあう へんは、はなれて むかいあって いる へんです。',
          explain: KANA4[baseSide] + 'と むかいあう へんは ' + ans + 'です。正方形の へんは ぜんぶ 同じ 長さです。',
          visual: { type: 'shape', pts: [[0, 0], [4, 0], [4, 4], [0, 4]],
            color: '#ffe1a8', sideLabels: sideLabels4 },
          check: { kind: 'shape12-side', form: 'opposite-side', square: true, base: baseSide }
        };
      }
      return {
        text: '長方形の ' + KANA4[baseSide] + 'の へんと 同じ 長さの へんは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '長方形は、むかいあう へんの 長さが 同じです。',
        explain: KANA4[baseSide] + 'と むかいあう ' + ans + 'が 同じ 長さです。',
        visual: { type: 'shape', pts: [[0, 0], [5, 0], [5, 3], [0, 3]],
          color: '#bfe3c6', sideLabels: sideLabels4 },
        check: { kind: 'shape12-side', form: 'opposite-side', square: false, base: baseSide }
      };
    }

    if (kind === 5) {
      /* しきつめ */
      var pattern5 = rng.pick(level === 0 ? ['square', 'rect'] : ['square', 'rect', 'rtri']);
      var cols5 = rng.range(2, 4), rows5 = rng.range(2, 3);
      var per5 = pattern5 === 'rtri' ? 2 : 1;
      var shapeName5 = pattern5 === 'square' ? '正方形' : pattern5 === 'rect' ? '長方形' : '直角三角形';
      var sub5 = rng.int(3);
      if (sub5 === 2) {
        ans = shapeName5;
        q = uniqStrChoices(rng, ans, ['正方形', '長方形', '直角三角形', '三角形', '四角形']
          .filter(function (c) { return c !== ans; })
          .map(function (c) { return [c, 'しきつめた 1まいの 形を 見ましょう。へんの 数と 直角を たしかめます。']; }));
        return {
          text: 'すきまなく しきつめた 形です。1まいは どんな 形ですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '1まいの へんの 数と、かどが 直角か 見ましょう。',
          explain: '1まいは ' + ans + 'です。' + ans + 'は すきまなく しきつめられます。',
          visual: { type: 'tile', pattern: pattern5, cols: cols5, rows: rows5 },
          check: { kind: 'shape12-tile', form: 'piece', pattern: pattern5, cols: cols5, rows: rows5 }
        };
      }
      if (sub5 === 1) {
        var missN = rng.range(1, 3);
        var cells5 = [];
        for (i = 0; i < cols5; i++) for (var j5 = 0; j5 < rows5; j5++) cells5.push([i, j5]);
        var missing5 = rng.shuffle(cells5).slice(0, missN);
        var need5 = missN * per5;
        ans = need5 + 'まい';
        q = uniqStrChoices(rng, ans, [need5 + per5, need5 - per5, cols5 * rows5 * per5, need5 + 1, need5 + 2, need5 + 3, cols5 * rows5 * per5 + per5]
          .filter(function (x) { return x > 0; })
          .map(function (x) {
            return [x + 'まい', pattern5 === 'rtri'
              ? '□の ところは、直角三角形 2まいで うまります。'
              : '□の ところだけ 数えましょう。'];
          }));
        return {
          text: '□の ところに ' + shapeName5 + 'を 入れて しきつめます。あと 何まい いりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: pattern5 === 'rtri' ? '□1つに、直角三角形が 2まい 入ります。' : '□の 数を 数えましょう。',
          explain: '□は ' + missN + 'つ あるので、' + shapeName5 + 'は あと ' + need5 + 'まい いります。',
          visual: { type: 'tile', pattern: pattern5, cols: cols5, rows: rows5, missing: missing5 },
          check: { kind: 'shape12-tile', form: 'missing', pattern: pattern5,
            cols: cols5, rows: rows5, missing: missing5 }
        };
      }
      var total5 = cols5 * rows5 * per5;
      ans = total5 + 'まい';
      q = uniqStrChoices(rng, ans, [total5 + per5, total5 - per5, cols5 + rows5, total5 + 2, total5 + 3, total5 - 2]
        .filter(function (x) { return x > 0; })
        .map(function (x) {
          return [x + 'まい', pattern5 === 'rtri'
            ? '直角三角形は、正方形の ところに 2まいずつ 入って います。'
            : 'たてに ' + rows5 + 'まい、よこに ' + cols5 + 'まい ならんで います。'];
        }));
      return {
        text: shapeName5 + 'を すきまなく しきつめました。ぜんぶで 何まい ありますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: pattern5 === 'rtri'
          ? '正方形の ところ 1つに、直角三角形が 2まい あります。'
          : '1れつに ' + cols5 + 'まいずつ、' + rows5 + 'れつ あります。',
        explain: pattern5 === 'rtri'
          ? '正方形の ところは ' + (cols5 * rows5) + 'つで、1つに 2まいずつ なので ' + total5 + 'まいです。'
          : cols5 + 'まいずつ ' + rows5 + 'れつで、' + total5 + 'まいです。',
        visual: { type: 'tile', pattern: pattern5, cols: cols5, rows: rows5 },
        check: { kind: 'shape12-tile', form: 'count', pattern: pattern5, cols: cols5, rows: rows5 }
      };
    }

    if (kind === 6) {
      /* 分ける・合わせる */
      var sub6 = rng.int(4);
      if (sub6 === 0 || sub6 === 1) {
        var isSquare6 = sub6 === 0;
        ans = '直角三角形';
        q = uniqStrChoices(rng, ans, [
          ['三角形', 'できた 三角形には 直角が あるので、直角三角形です。'],
          ['正方形', 'へんは 3つに なります。'],
          ['長方形', 'へんは 3つに なります。']
        ]);
        return {
          text: (isSquare6 ? '正方形' : '長方形') +
            'を、むかいあう ちょうてんを つなぐ 線で 2つに 分けました。どんな 形が 2つ できますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '分けた 形の へんの 数と、直角が あるか 見ましょう。',
          explain: '直角が 1つ ある 三角形、つまり 直角三角形が 2つ できます。',
          visual: { type: 'shape',
            pts: isSquare6 ? [[0, 0], [4, 0], [4, 4], [0, 4]] : [[0, 0], [5, 0], [5, 3], [0, 3]],
            color: '#bcd7f5', diagonals: [[0, 2]] },
          check: { kind: 'shape12-split', form: isSquare6 ? 'square-diag' : 'rect-diag' }
        };
      }
      if (sub6 === 2) {
        ans = '三角形';
        q = uniqStrChoices(rng, ans, [
          ['直角三角形', 'できた 三角形に 直角は ありません。'],
          ['四角形', 'へんは 3つに なります。'],
          ['正方形', 'へんは 3つに なります。']
        ]);
        return {
          text: '四角形を、むかいあう ちょうてんを つなぐ 線で 2つに 分けました。どんな 形が 2つ できますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '分けた 形の へんの 数を 数えましょう。',
          explain: 'へんが 3つの 三角形が 2つ できます。',
          visual: { type: 'shape', pts: SHAPES.quadGen, color: '#ffe1a8', diagonals: [[0, 2]] },
          check: { kind: 'shape12-split', form: 'quad-diag', pts: SHAPES.quadGen }
        };
      }
      var combine6 = rng.int(3);
      if (combine6 === 0) {
        ans = '長方形';
        q = uniqStrChoices(rng, ans, [
          ['正方形', 'よこが たての 2つ分に なるので、正方形では ありません。'],
          ['三角形', 'へんは 4つ あります。'],
          ['直角三角形', 'へんは 4つ あります。']
        ]);
        return {
          text: '同じ 正方形を 2つ、へんを あわせて ならべました。どんな 形に なりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'かどは ぜんぶ 直角です。へんの 長さは ぜんぶ 同じですか。',
          explain: 'かどが ぜんぶ 直角で、むかいあう へんが 同じ 長さの 長方形に なります。',
          visual: { type: 'tile', pattern: 'square', cols: 2, rows: 1 },
          check: { kind: 'shape12-split', form: 'two-squares' }
        };
      }
      var iso6 = combine6 === 1;
      ans = iso6 ? '正方形' : '長方形';
      q = uniqStrChoices(rng, ans, [
        [iso6 ? '長方形' : '正方形', iso6
          ? 'へんの 長さが ぜんぶ 同じに なるので 正方形です。'
          : 'へんの 長さが ぜんぶ 同じでは ないので、正方形では ありません。'],
        ['三角形', 'へんは 4つ あります。'],
        ['直角三角形', 'へんは 4つ あります。']
      ]);
      return {
        text: '同じ 直角三角形を 2つ、長い へんどうしを あわせて ならべました。どんな 形に なりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'かどは ぜんぶ 直角に なります。へんの 長さを 見ましょう。',
        explain: iso6 ? 'へんの 長さが ぜんぶ 同じ 正方形に なります。'
          : 'むかいあう へんが 同じ 長さの 長方形に なります。',
        visual: { type: 'shape',
          pts: iso6 ? [[0, 0], [4, 0], [4, 4], [0, 4]] : [[0, 0], [5, 0], [5, 3], [0, 3]],
          color: '#bfe3c6', diagonals: [[0, 2]] },
        check: { kind: 'shape12-split', form: iso6 ? 'two-rtri-iso' : 'two-rtri' }
      };
    }

    /* 文章題的な場めんの問題 */
    var sub7 = rng.int(5);
    if (sub7 === 0) {
      var diag7 = rng.int(2) === 0;
      ans = diag7 ? '直角三角形' : '長方形';
      q = uniqStrChoices(rng, ans, [
        [diag7 ? '長方形' : '直角三角形', diag7
          ? 'ななめに 切ると、へんは 3つに なります。'
          : 'まん中を まっすぐ 切ると、へんは 4つの ままです。'],
        ['正方形', '切った 形の へんの 長さは、ぜんぶ 同じでは ありません。'],
        ['四角形', diag7 ? 'へんは 3つに なります。' : 'もっと くわしい 名前が あります。かどは ぜんぶ 直角です。']
      ]);
      return {
        text: '正方形の おりがみを、' + (diag7 ? 'むかいあう かどを つなぐ 線で ななめに' : 'まん中を まっすぐ') +
          ' 切って 2つに 分けました。1つは どんな 形ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '切った 形の へんの 数と、直角が あるか 考えましょう。',
        explain: diag7 ? '直角が 1つ ある 直角三角形に なります。'
          : 'かどが ぜんぶ 直角で、むかいあう へんが 同じ 長さの 長方形に なります。',
        visual: diag7
          ? { type: 'shape', pts: [[0, 0], [4, 0], [4, 4], [0, 4]], color: '#f9c6d3', diagonals: [[0, 2]] }
          : { type: 'tile', pattern: 'rect', cols: 1, rows: 2 },
        check: { kind: 'shape12-word', form: diag7 ? 'origami-diag' : 'origami-half' }
      };
    }
    if (sub7 === 1) {
      var things7 = [
        ['三角じょうぎ', '直角三角形'],
        ['おりがみ', '正方形'],
        ['ノート', '長方形'],
        ['きょうしつの まど', '長方形'],
        ['ハンカチ', '正方形']
      ];
      var th7 = rng.pick(things7);
      ans = th7[1];
      q = uniqStrChoices(rng, ans, ['三角形', '四角形', '正方形', '長方形', '直角三角形']
        .filter(function (c) { return c !== ans; })
        .map(function (c) { return [c, th7[0] + 'の へんの 数と、かどが 直角か 思い出しましょう。']; }));
      return {
        text: th7[0] + 'の 形は、どれに いちばん 近いですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'へんの 数と、かどが 直角か 考えましょう。',
        explain: th7[0] + 'は ' + ans + 'に 近い 形です。',
        check: { kind: 'shape12-word', form: 'thing', thing: th7[0] }
      };
    }
    if (sub7 === 2) {
      var cols7 = rng.range(3, 5), rows7 = rng.range(2, 3);
      var total7 = cols7 * rows7;
      ans = total7 + 'まい';
      q = uniqStrChoices(rng, ans, [total7 + cols7, total7 - cols7, cols7 + rows7, total7 + 1, total7 + 2, total7 - 1]
        .filter(function (x) { return x > 0; })
        .map(function (x) { return [x + 'まい', '1れつに ' + cols7 + 'まいずつ、' + rows7 + 'れつ あります。']; }));
      return {
        text: '色紙を すきまなく しきつめて、大きな 長方形を 作りました。色紙は ぜんぶで 何まい つかいましたか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1れつの 数と、れつの 数を 数えましょう。',
        explain: cols7 + 'まいずつ ' + rows7 + 'れつで、' + total7 + 'まいです。',
        visual: { type: 'tile', pattern: 'square', cols: cols7, rows: rows7 },
        check: { kind: 'shape12-word', form: 'irogami', cols: cols7, rows: rows7 }
      };
    }
    if (sub7 === 3) {
      var s7 = rng.range(4, 9);
      var total7b = s7 * 4;
      ans = total7b + 'cm';
      q = uniqStrChoices(rng, ans, [s7 * 2, s7 * 3, total7b + s7, total7b - 2]
        .map(function (x) { return [x + 'cm', 'テープは 4つの へん ぜんぶに はります。']; }));
      return {
        text: '1つの へんが ' + s7 + 'cmの 正方形の カードの まわりに、テープを はります。テープは 何cm いりますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'へんは 4つとも ' + s7 + 'cmです。',
        explain: s7 + '＋' + s7 + '＋' + s7 + '＋' + s7 + '＝' + total7b + 'で、' + total7b + 'cm いります。',
        visual: { type: 'shape', pts: [[0, 0], [4, 0], [4, 4], [0, 4]], color: '#ffe1a8',
          sideLabels: [s7 + 'cm', null, null, null] },
        check: { kind: 'shape12-word', form: 'tape', s: s7 }
      };
    }
    var pts7 = rng.pick([3, 4]);
    ans = pts7 === 3 ? '三角形' : '四角形';
    q = uniqStrChoices(rng, ans, [
      [pts7 === 3 ? '四角形' : '三角形', '点の 数と へんの 数は 同じに なります。'],
      ['正方形', 'へんの 長さが ぜんぶ 同じとは かぎりません。'],
      ['長方形', 'かどが ぜんぶ 直角とは かぎりません。']
    ]);
    return {
      text: pts7 + 'つの 点を、じゅんに 直線で つないで、はじめの 点に もどりました。どんな 形に なりますか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: '直線の 数は、点の 数と 同じに なります。',
      explain: '直線が ' + pts7 + 'つ できるので、' + ans + 'に なります。',
      visual: { type: 'shape', pts: pts7 === 3 ? SHAPES.triA : SHAPES.quadGen,
        color: '#bfe3c6', vertexDots: true },
      check: { kind: 'shape12-word', form: 'dots', n: pts7 }
    };
  }


  /* ---- 下16 はこの形 ----
     見取り図は w×h×d の寸法から描画し、かくれたへんは点線。
     てんかい図はめんの実際の大きさ（cm比）で描く。
     「辺・頂点・展開図」は「へん・ちょうてん・てんかい図」と書く。 */
  var BOX_COLORS = [
    { name: '赤', code: '#f28ba8' }, { name: '青', code: '#7fb3e8' },
    { name: '黄', code: '#ffd166' }, { name: 'みどり', code: '#8fd0a0' },
    { name: 'むらさき', code: '#c3a6e8' }, { name: 'オレンジ', code: '#f5a65b' }
  ];
  /* はこのめん：front/back=w×h、top/bottom=w×d、side（右・左）=d×h */
  function boxFaceShape(w, h, d, face) {
    var a = face === 'front' || face === 'back' ? w : face === 'top' || face === 'bottom' ? w : d;
    var b = face === 'front' || face === 'back' ? h : face === 'top' || face === 'bottom' ? d : h;
    return a === b ? '正方形' : '長方形';
  }
  function boxFaceCounts(w, h, d) {
    var faces = ['front', 'back', 'top', 'bottom', 'right', 'left'];
    var sq = faces.filter(function (f) { return boxFaceShape(w, h, d, f) === '正方形'; }).length;
    return { square: sq, rect: 6 - sq };
  }
  /* てんかい図の型：まん中が前のめん、上に上のめんと後ろのめん、下に下のめん、左右に横のめん。
     むかいあうめんは front-back / top-bottom / left-right。 */
  function boxNetCells(w, h, d, faceProps) {
    /* たて長・よこ長の2つの型から、画面に大きく入るほうを選ぶ。
       どちらもむかいあうめんは1つとんだところにある。 */
    var defsV = [
      { face: 'front', x: d, y: d, w: w, h: h },
      { face: 'top', x: d, y: d + h, w: w, h: d },
      { face: 'back', x: d, y: d + h + d, w: w, h: h },
      { face: 'bottom', x: d, y: 0, w: w, h: d },
      { face: 'left', x: 0, y: d, w: d, h: h },
      { face: 'right', x: d + w, y: d, w: d, h: h }
    ];
    var defsH = [
      { face: 'left', x: 0, y: d, w: d, h: h },
      { face: 'front', x: d, y: d, w: w, h: h },
      { face: 'right', x: d + w, y: d, w: d, h: h },
      { face: 'back', x: d + w + d, y: d, w: w, h: h },
      { face: 'top', x: d, y: d + h, w: w, h: d },
      { face: 'bottom', x: d, y: 0, w: w, h: d }
    ];
    function netScale(defs) {
      var bw = Math.max.apply(null, defs.map(function (c) { return c.x + c.w; }));
      var bh = Math.max.apply(null, defs.map(function (c) { return c.y + c.h; }));
      return Math.min(760 / bw, 252 / bh);
    }
    var defs = netScale(defsH) > netScale(defsV) ? defsH : defsV;
    return defs.map(function (c) {
      var p = (faceProps && faceProps[c.face]) || {};
      return { face: c.face, x: c.x, y: c.y, w: c.w, h: c.h,
               label: p.label || null, color: p.color || null };
    });
  }
  var BOX_OPPOSITE = { front: 'back', back: 'front', top: 'bottom',
                       bottom: 'top', left: 'right', right: 'left' };
  var BOX_FACE_JA = { front: '前の めん', back: 'うしろの めん', top: '上の めん',
                      bottom: '下の めん', right: '右の めん', left: '左の めん' };
  /* 正方形6まいのてんかい図：組めるものと組めないもの（折って確かめた型） */
  var CUBE_NETS_OK = [
    [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 0]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
    [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]],
    [[0, 2], [0, 1], [1, 1], [2, 1], [3, 1], [3, 0]],
    [[1, 2], [0, 1], [1, 1], [2, 1], [2, 0], [3, 0]]
  ];
  var CUBE_NETS_NG = [
    [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]],
    [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [1, 1]]
  ];
  function cubeNetItem(cells, label) {
    return { label: label, cells: cells.map(function (c, ix) {
      return { x: c[0], y: c[1], w: 1, h: 1, color: SHAPE_COLORS[ix % 4] };
    }) };
  }
  function pickBoxDims(rng, level) {
    var form = rng.int(level === 0 ? 2 : 3);
    if (form === 0) { var s = rng.range(3, 6); return { w: s, h: s, d: s, form: 'cube' }; }
    if (form === 1) {
      var a = rng.range(3, 5), b = a + rng.range(2, 4);
      return rng.int(2) === 0
        ? { w: a, h: b, d: a, form: 'square-prism' }
        : { w: a, h: a, d: b, form: 'square-prism' };
    }
    var dims = rng.shuffle([3, 4, 5, 6, 7]).slice(0, 3);
    return { w: dims[0], h: dims[1], d: dims[2], form: 'cuboid' };
  }

  function makeSansu16(rng, level, mode) {
    var kind = rng.int(8);
    var q, ans, i;
    var dims = pickBoxDims(rng, level);
    var boxVis = { type: 'box', w: dims.w, h: dims.h, d: dims.d };

    if (kind === 0) {
      /* めん・へん・ちょうてんの数 */
      var sub0 = rng.int(level >= 2 ? 5 : 4);
      if (sub0 === 4) {
        ans = 'めん 6・へん 12・ちょうてん 8';
        q = uniqStrChoices(rng, ans, [
          ['めん 6・へん 8・ちょうてん 12', 'へんと ちょうてんの 数が はんたいに なって いませんか。'],
          ['めん 4・へん 12・ちょうてん 8', '見える めんは 3つですが、かくれた めんも あります。めんは 6つです。'],
          ['めん 6・へん 10・ちょうてん 8', 'かくれた へん（点線）も 数えましょう。へんは 12本です。']
        ]);
        return {
          text: 'はこの めん、へん、ちょうてんの 数は、どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '見える ところと、かくれた ところを あわせて 数えましょう。',
          explain: 'はこは、めんが 6つ、へんが 12本、ちょうてんが 8つ あります。',
          visual: boxVis,
          check: { kind: 'box16-count', form: 'all', w: dims.w, h: dims.h, d: dims.d }
        };
      }
      var asks0 = [
        { form: 'faces', text: 'はこの めんは 何こ ありますか。', ans: '6つ',
          hint: '上と 下、前と うしろ、右と 左を 数えましょう。',
          explain: '上・下・前・うしろ・右・左で、めんは 6つです。',
          wrongs: [['3つ', '見える めんは 3つですが、かくれた めんも あります。'],
                   ['4つ', '上と 下の めんも 数えましょう。'],
                   ['8つ', '8つは ちょうてんの 数です。']] },
        { form: 'edges', text: 'はこの へんは 何本 ありますか。', ans: '12本',
          hint: '点線の かくれた へんも 数えましょう。',
          explain: '上の まわりに 4本、下の まわりに 4本、たてに 4本で、へんは 12本です。',
          wrongs: [['9本', '見える へんは 9本ですが、点線の かくれた へんが 3本 あります。'],
                   ['8本', '8つは ちょうてんの 数です。'],
                   ['6本', '6つは めんの 数です。']] },
        { form: 'vertices', text: 'はこの ちょうてんは 何こ ありますか。', ans: '8こ',
          hint: '上の かどと 下の かどを 数えましょう。',
          explain: '上に 4こ、下に 4こで、ちょうてんは 8こです。',
          wrongs: [['6こ', '6は めんの 数です。'],
                   ['4こ', '下の かども 数えましょう。'],
                   ['12こ', '12は へんの 数です。']] },
        { form: 'visible', text: 'この 図で、見える めんは 何こ ありますか。', ans: '3つ',
          hint: '色が ついて 見える めんを 数えましょう。',
          explain: '前と 上と 右の 3つの めんが 見えます。のこりの 3つは かくれて います。',
          wrongs: [['6つ', 'めんは ぜんぶで 6つですが、見えるのは その うちの いくつかです。'],
                   ['2つ', '上・前・右の めんが 見えます。'],
                   ['4つ', '見える めんは 前・上・右の 3つです。']] }
      ];
      var ask0 = asks0[sub0];
      ans = ask0.ans;
      q = uniqStrChoices(rng, ans, ask0.wrongs);
      return {
        text: ask0.text, choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: ask0.hint, explain: ask0.explain, visual: boxVis,
        check: { kind: 'box16-count', form: ask0.form, w: dims.w, h: dims.h, d: dims.d }
      };
    }

    if (kind === 1) {
      /* めんの形 */
      var sub1 = rng.int(3);
      if (sub1 === 0) {
        var face1 = rng.pick(['front', 'top', 'side']);
        var faceKey = face1 === 'side' ? 'right' : face1;
        ans = boxFaceShape(dims.w, dims.h, dims.d, faceKey);
        q = uniqStrChoices(rng, ans, [
          [ans === '正方形' ? '長方形' : '正方形',
            '赤い めんの たてと よこの 長さを、数字で たしかめましょう。'],
          ['三角形', 'はこの めんの へんは 4つです。'],
          ['直角三角形', 'はこの めんの へんは 4つです。']
        ]);
        return {
          text: '赤い めんは どんな 形ですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'めんの たてと よこの 長さが 同じなら 正方形、ちがえば 長方形です。',
          explain: '赤い めんは ' + ans + 'です。むかいあう めんも 同じ 形・同じ 大きさです。',
          visual: { type: 'box', w: dims.w, h: dims.h, d: dims.d, markFace: face1, dims: true },
          check: { kind: 'box16-face', form: 'marked', w: dims.w, h: dims.h, d: dims.d, face: faceKey }
        };
      }
      var counts1 = boxFaceCounts(dims.w, dims.h, dims.d);
      var askSquare = sub1 === 1;
      var ansN1 = askSquare ? counts1.square : counts1.rect;
      ans = ansN1 + 'つ';
      q = uniqStrChoices(rng, ans, [0, 2, 4, 6]
        .filter(function (x) { return x !== ansN1; })
        .map(function (x) {
          return [x + 'つ', 'むかいあう めんは 同じ 形です。前・上・右の めんと、その むかいあう めんを 数えましょう。'];
        }));
      return {
        text: 'この はこの ' + (askSquare ? '正方形' : '長方形') + 'の めんは 何こ ありますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '前の めん、上の めん、右の めんの 形を 見て、むかいあう めんも 数えましょう。',
        explain: 'この はこは、正方形の めんが ' + counts1.square + 'つ、長方形の めんが ' +
          counts1.rect + 'つ あります。',
        visual: { type: 'box', w: dims.w, h: dims.h, d: dims.d, dims: true },
        check: { kind: 'box16-face', form: askSquare ? 'square-count' : 'rect-count',
          w: dims.w, h: dims.h, d: dims.d }
      };
    }

    if (kind === 2) {
      /* むかいあうめん */
      var sub2 = rng.int(3);
      if (sub2 === 0) {
        var face2 = rng.pick(['front', 'top', 'side']);
        var faceKey2 = face2 === 'side' ? 'right' : face2;
        var opp2 = BOX_OPPOSITE[faceKey2];
        ans = BOX_FACE_JA[opp2];
        q = uniqStrChoices(rng, ans,
          ['front', 'back', 'top', 'bottom', 'right', 'left']
            .filter(function (f) { return f !== opp2 && f !== faceKey2; })
            .map(function (f) {
              return [BOX_FACE_JA[f], 'むかいあう めんは、さわらないで むきあって いる めんです。'];
            }));
        return {
          text: '赤い めんと むかいあう めんは、どの めんですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'はこを 頭の 中で まわして、赤い めんの うらがわを 考えましょう。',
          explain: '赤い めんと むかいあうのは ' + ans + 'で、同じ 形・同じ 大きさです。',
          visual: { type: 'box', w: dims.w, h: dims.h, d: dims.d, markFace: face2 },
          check: { kind: 'box16-opposite', form: 'box', face: faceKey2 }
        };
      }
      /* てんかい図で、むかいあうめんの色 */
      var colors2 = rng.shuffle(BOX_COLORS.slice());
      var faces2 = ['front', 'back', 'top', 'bottom', 'left', 'right'];
      var props2 = {};
      faces2.forEach(function (f, ix) { props2[f] = { color: colors2[ix].code }; });
      var askFace2 = rng.pick(faces2);
      var oppFace2 = BOX_OPPOSITE[askFace2];
      var askColor2 = colors2[faces2.indexOf(askFace2)];
      var oppColor2 = colors2[faces2.indexOf(oppFace2)];
      ans = oppColor2.name + 'の めん';
      q = uniqStrChoices(rng, ans, faces2
        .filter(function (f) { return f !== oppFace2 && f !== askFace2; })
        .map(function (f) {
          return [colors2[faces2.indexOf(f)].name + 'の めん',
            'その めんは ' + askColor2.name + 'の めんと となりあって います。むかいあう めんは、1つ とんだ ところに あります。'];
        }));
      return {
        text: 'てんかい図を 組み立てた とき、' + askColor2.name +
          'の めんと むかいあう めんは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'てんかい図では、むかいあう めんは 1つ とんだ ところに あります。',
        explain: askColor2.name + 'の めんと むかいあうのは ' + ans + 'です。同じ 形・同じ 大きさです。',
        visual: { type: 'net', cells: boxNetCells(dims.w, dims.h, dims.d, props2) },
        check: { kind: 'box16-opposite', form: 'net-color', w: dims.w, h: dims.h, d: dims.d,
          face: askFace2, colors: faces2.map(function (f) {
            return { face: f, color: colors2[faces2.indexOf(f)].name };
          }) }
      };
    }

    if (kind === 3) {
      /* てんかい図 */
      var sub3 = rng.int(3);
      if (sub3 === 0) {
        /* 組めるてんかい図をえらぶ */
        var okNet = rng.pick(CUBE_NETS_OK);
        var ngNets = rng.shuffle(CUBE_NETS_NG.slice()).slice(0, 3);
        var nets3 = rng.shuffle([okNet].concat(ngNets));
        var items3 = nets3.map(function (cells, ix) { return cubeNetItem(cells, KANA4[ix]); });
        ans = KANA4[nets3.indexOf(okNet)];
        q = uniqStrChoices(rng, ans, nets3
          .filter(function (cells) { return cells !== okNet; })
          .map(function (cells) {
            return [KANA4[nets3.indexOf(cells)],
              'それは おると めんが かさなって しまうので、はこに なりません。'];
          }));
        return {
          text: '正方形 6まいの 紙です。はこに 組み立てられる てんかい図は どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '頭の 中で おって みましょう。めんが かさなる ものは はこに なりません。',
          explain: ans + 'は、めんが かさならずに はこに 組み立てられます。',
          visual: { type: 'nets', items: items3 },
          check: { kind: 'box16-net', form: 'foldable',
            nets: nets3, answerLabel: ans }
        };
      }
      if (sub3 === 1) {
        ans = '6つ';
        q = uniqStrChoices(rng, ans, [
          ['4つ', 'てんかい図の めんは、はこの めんと 同じ 数です。'],
          ['5つ', 'てんかい図の めんは、はこの めんと 同じ 数です。'],
          ['8つ', '8つは ちょうてんの 数です。']
        ]);
        var props3 = {};
        ['front', 'back', 'top', 'bottom', 'left', 'right'].forEach(function (f, ix) {
          props3[f] = { color: SHAPE_COLORS[ix % 4] };
        });
        return {
          text: 'この てんかい図の めんは 何こ ありますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '四角い ところを 1つずつ 数えましょう。',
          explain: 'てんかい図の めんは、はこの めんと 同じ 6つです。',
          visual: { type: 'net', cells: boxNetCells(dims.w, dims.h, dims.d, props3) },
          check: { kind: 'box16-net', form: 'face-count', w: dims.w, h: dims.h, d: dims.d }
        };
      }
      /* たりないめんの大きさ */
      var missFace = rng.pick(['left', 'bottom']); /* 真ん中のめんを欠くと図がばらばらになる */
      var oppProps3 = {};
      oppProps3[BOX_OPPOSITE[missFace]] = { color: '#f28ba8' };
      var cells3 = boxNetCells(dims.w, dims.h, dims.d, oppProps3)
        .filter(function (c) { return c.face !== missFace; });
      var missCell = boxNetCells(dims.w, dims.h, dims.d, null)
        .filter(function (c) { return c.face === missFace; })[0];
      cells3.forEach(function (c) {
        if (c.face === BOX_OPPOSITE[missFace]) c.label = c.w + '×' + c.h;
      });
      var missDims = [missCell.w, missCell.h].sort(function (a, b) { return a - b; });
      ans = 'たて ' + missDims[0] + 'cm、よこ ' + missDims[1] + 'cmの ' +
        (missDims[0] === missDims[1] ? '正方形' : '長方形');
      var otherDims = [[dims.w, dims.h], [dims.w, dims.d], [dims.d, dims.h],
                       [dims.w, dims.w], [dims.h, dims.h], [dims.d, dims.d]]
        .map(function (p) { return p.slice().sort(function (a, b) { return a - b; }); })
        .filter(function (p, ix, arr) {
          return !(p[0] === missDims[0] && p[1] === missDims[1]) &&
            arr.findIndex(function (x) { return x[0] === p[0] && x[1] === p[1]; }) === ix;
        });
      [[missDims[0] + 1, missDims[1]], [missDims[0], missDims[1] + 2],
       [missDims[0] + 2, missDims[1] + 2], [missDims[0] + 1, missDims[1] + 1]]
        .forEach(function (p) {
          var s2 = p.slice().sort(function (a, b) { return a - b; });
          if (!otherDims.some(function (x) { return x[0] === s2[0] && x[1] === s2[1]; }) &&
              !(s2[0] === missDims[0] && s2[1] === missDims[1])) otherDims.push(s2);
        });
      q = uniqStrChoices(rng, ans, otherDims.map(function (p) {
        return ['たて ' + p[0] + 'cm、よこ ' + p[1] + 'cmの ' + (p[0] === p[1] ? '正方形' : '長方形'),
          'たりない めんは、むかいあう めんと 同じ 形・同じ 大きさです。'];
      }));
      return {
        text: 'てんかい図の めんが 1つ たりません。たりない めんは、色の ついた めんと むかいあう めんです。どんな 形ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '色の ついた めんの たてと よこの 長さを 見ましょう。むかいあう めんは 同じ 形・同じ 大きさです。',
        explain: 'たりない めんは ' + ans + 'です。',
        visual: { type: 'net', cells: cells3 },
        check: { kind: 'box16-net', form: 'missing-face', w: dims.w, h: dims.h, d: dims.d,
          face: missFace }
      };
    }

    if (kind === 4) {
      /* 組み立てクイズ：紙のまい数 */
      var counts4 = boxFaceCounts(dims.w, dims.h, dims.d);
      var sub4 = rng.int(3);
      if (sub4 === 0) {
        ans = counts4.square === 6 ? '正方形 6まい'
          : counts4.rect === 6 ? '長方形 6まい'
          : '正方形 ' + counts4.square + 'まい、長方形 ' + counts4.rect + 'まい';
        q = uniqStrChoices(rng, ans, [
          ['正方形 ' + counts4.rect + 'まい、長方形 ' + counts4.square + 'まい',
            '正方形と 長方形の まい{数|すう}が はんたいに なって いませんか。'],
          ['正方形 6まい', 'めんの 形を 1つずつ たしかめましょう。'],
          ['長方形 6まい', 'めんの 形を 1つずつ たしかめましょう。'],
          ['正方形 3まい、長方形 3まい', 'むかいあう めんは 同じ 形なので、まい{数|すう}は 2まいずつの 組に なります。']
        ]);
        return {
          text: 'この はこを 紙で 作ります。どんな 紙が 何まい いりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '前・上・右の めんの 形を見て、むかいあう めんも 数えましょう。',
          explain: 'めんは 6つで、' + ans + ' いります。',
          visual: { type: 'box', w: dims.w, h: dims.h, d: dims.d, dims: true },
          check: { kind: 'box16-build', form: 'papers', w: dims.w, h: dims.h, d: dims.d }
        };
      }
      if (sub4 === 1) {
        ans = '2まいずつ';
        q = uniqStrChoices(rng, ans, [
          ['1まいずつ', 'むかいあう めんが 同じ 大きさなので、同じ 紙が もう 1まい いります。'],
          ['3まいずつ', 'めんは 6つで、むかいあう 組は 3組です。'],
          ['6まいとも 同じ', 'めんの 大きさは、むかいあう 組ごとに ちがいます。']
        ]);
        return {
          text: 'はこを 紙で 作る とき、同じ 大きさの 紙は 何まいずつ いりますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: 'むかいあう めんは 同じ 形・同じ 大きさです。',
          explain: 'むかいあう めんが 同じ 大きさなので、同じ 紙が 2まいずつ、3組 いります。',
          visual: boxVis,
          check: { kind: 'box16-build', form: 'pairs', w: dims.w, h: dims.h, d: dims.d }
        };
      }
      /* てんかい図の色のめんととなりあうめんの数 */
      ans = '4つ';
      q = uniqStrChoices(rng, ans, [
        ['3つ', 'となりあう めんは、まわりの 4つの めんです。'],
        ['5つ', 'むかいあう めんとは となりあいません。'],
        ['2つ', 'まわりの めんを ぜんぶ 数えましょう。']
      ]);
      var props4 = { front: { color: '#f28ba8' } };
      return {
        text: 'てんかい図を 組み立てた とき、赤い めんと となりあう めんは 何こ ありますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'めんは 6つです。赤い めんと、その むかいあう めんを のぞいて 数えましょう。',
        explain: '赤い めんの まわりの 4つの めんと となりあいます。むかいあう めんとは となりあいません。',
        visual: { type: 'net', cells: boxNetCells(dims.w, dims.h, dims.d, props4) },
        check: { kind: 'box16-build', form: 'neighbors', w: dims.w, h: dims.h, d: dims.d }
      };
    }

    if (kind === 5) {
      /* 赤い部分の名前・あつまる数 */
      var sub5 = rng.int(4);
      if (sub5 === 3) {
        var vertex5 = rng.pick([1, 2, 6]);
        ans = '3本';
        q = uniqStrChoices(rng, ans, [
          ['2本', 'ちょうてんには、たて・よこ・おくゆきの へんが あつまります。'],
          ['4本', 'ちょうてんに あつまる へんを 数えましょう。'],
          ['6本', '6つは めんの 数です。']
        ]);
        return {
          text: '赤い ちょうてんに あつまる へんは 何本 ありますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '赤い 点から 出て いる 線を 数えましょう。',
          explain: 'ちょうてんには、へんが 3本 あつまります。めんも 3つ あつまります。',
          visual: { type: 'box', w: dims.w, h: dims.h, d: dims.d, markVertex: vertex5 },
          check: { kind: 'box16-part', form: 'vertex-edges', vertex: vertex5 }
        };
      }
      var part5 = ['face', 'edge', 'vertex'][sub5];
      ans = part5 === 'face' ? 'めん' : part5 === 'edge' ? 'へん' : 'ちょうてん';
      var vis5 = { type: 'box', w: dims.w, h: dims.h, d: dims.d };
      if (part5 === 'face') vis5.markFace = rng.pick(['front', 'top', 'side']);
      if (part5 === 'edge') vis5.markEdge = rng.pick([0, 1, 2, 5, 6, 9, 10, 11]);
      if (part5 === 'vertex') vis5.markVertex = rng.pick([0, 1, 2, 3, 6]);
      q = uniqStrChoices(rng, ans, ['めん', 'へん', 'ちょうてん', '直角']
        .filter(function (c) { return c !== ans; })
        .map(function (c) {
          return [c, 'めんは たいらな ところ、へんは めんと めんが 出あう 線、ちょうてんは かどの 点です。'];
        }));
      return {
        text: '赤い ところは 何と いいますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'めんは たいらな ところ、へんは 線、ちょうてんは 点です。',
        explain: '赤い ところは ' + ans + 'です。はこには めんが 6つ、へんが 12本、ちょうてんが 8つ あります。',
        visual: vis5,
        check: { kind: 'box16-part', form: 'name', part: part5 }
      };
    }

    if (kind === 6) {
      /* 正しい文 */
      var trues6 = [
        ['はこの めんは 6つです。', true],
        ['はこの へんは 12本です。', true],
        ['はこの ちょうてんは 8つです。', true],
        ['むかいあう めんは、同じ 形・同じ 大きさです。', true],
        ['てんかい図の めんは 6つです。', true],
        ['ちょうてんには、へんが 3本 あつまります。', true],
        ['はこの めんは 4つです。', false, 'はこの めんは 6つです。'],
        ['はこの へんは 8本です。', false, 'はこの へんは 12本です。8つは ちょうてんの 数です。'],
        ['むかいあう めんの 大きさは、ちがいます。', false, 'むかいあう めんは、同じ 形・同じ 大きさです。'],
        ['てんかい図の めんは 5つです。', false, 'てんかい図の めんは、はこの めんと 同じ 6つです。'],
        ['見える めんだけが、はこの めんです。', false, 'かくれた めんも あわせて 6つ あります。']
      ];
      var ok6 = rng.pick(trues6.filter(function (s) { return s[1]; }));
      var ng6 = rng.shuffle(trues6.filter(function (s) { return !s[1]; })).slice(0, 3);
      ans = ok6[0];
      q = uniqStrChoices(rng, ans, ng6.map(function (s) { return [s[0], s[2]]; }));
      return {
        text: '正しい 文は どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'めん・へん・ちょうてんの 数を 思い出しましょう。',
        explain: '「' + ans + '」が 正しいです。',
        visual: boxVis,
        check: { kind: 'box16-true', statement: ans }
      };
    }

    /* 文章題的な場めんの問題 */
    var sub7 = rng.int(5);
    if (sub7 === 0) {
      ans = '正方形';
      q = uniqStrChoices(rng, ans, [
        ['長方形', 'さいころの めんは、たてと よこが 同じ 長さです。'],
        ['三角形', 'めんの へんは 4つです。'],
        ['直角三角形', 'めんの へんは 4つです。']
      ]);
      var s7 = rng.range(3, 5);
      return {
        text: 'さいころの めんは どんな 形ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'さいころは、どの めんも 同じ 大きさの 正方形です。',
        explain: 'さいころの めんは、ぜんぶ 正方形です。めんは 6つ あります。',
        visual: { type: 'box', w: s7, h: s7, d: s7 },
        check: { kind: 'box16-word', form: 'dice' }
      };
    }
    if (sub7 === 1) {
      ans = '6つ';
      q = uniqStrChoices(rng, ans, [
        ['5つ', '下の めんにも 紙を はります。'],
        ['4つ', '上と 下の めんも 数えましょう。'],
        ['3つ', '見える めんは 3つですが、かくれた めんにも はります。']
      ]);
      return {
        text: 'プレゼントの はこの まわりに 紙を はります。紙を はる めんは 何こ ありますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'はこの めんは ぜんぶで 何こでしたか。',
        explain: 'はこの めんは 6つ ぜんぶに 紙を はります。',
        visual: boxVis,
        check: { kind: 'box16-word', form: 'wrap' }
      };
    }
    if (sub7 === 2) {
      ans = '長方形';
      q = uniqStrChoices(rng, ans, [
        ['正方形', 'ティッシュの はこの めんは、たてと よこの 長さが ちがいます。'],
        ['三角形', 'めんの へんは 4つです。'],
        ['直角三角形', 'めんの へんは 4つです。']
      ]);
      return {
        text: 'ティッシュの はこの めんは、どれに いちばん 近い 形ですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: 'たてと よこの 長さが 同じかどうか 考えましょう。',
        explain: 'ティッシュの はこの めんは 長方形に 近い 形です。',
        visual: { type: 'box', w: 7, h: 3, d: 4 },
        check: { kind: 'box16-word', form: 'tissue' }
      };
    }
    if (sub7 === 3) {
      var total7 = dims.w + dims.h + dims.d;
      ans = total7 + 'cm';
      q = uniqStrChoices(rng, ans, [total7 + 2, total7 - 2, dims.w * 2 + dims.h, total7 + 1]
        .map(function (x) { return [x + 'cm', 'ちょうてんに あつまる 3つの へんの 長さを たしましょう。']; }));
      return {
        text: 'はこの 1つの ちょうてんに あつまる へんの 長さは、' +
          dims.w + 'cm、' + dims.h + 'cm、' + dims.d +
          'cmです。3つの へんの 長さを たすと 何cmですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '3つの 数を たしましょう。',
        explain: dims.w + '＋' + dims.h + '＋' + dims.d + '＝' + total7 + 'で、' + total7 + 'cmです。',
        visual: { type: 'box', w: dims.w, h: dims.h, d: dims.d, markVertex: 1, dims: true },
        check: { kind: 'box16-word', form: 'vertex-sum', w: dims.w, h: dims.h, d: dims.d }
      };
    }
    ans = '6つ';
    q = uniqStrChoices(rng, ans, [
      ['5つ', 'ひらいても めんの 数は かわりません。'],
      ['4つ', 'ひらいても めんの 数は かわりません。'],
      ['8つ', '8つは ちょうてんの 数です。']
    ]);
    var props7 = {};
    ['front', 'back', 'top', 'bottom', 'left', 'right'].forEach(function (f, ix) {
      props7[f] = { color: SHAPE_COLORS[ix % 4] };
    });
    return {
      text: 'はこを ひらいて てんかい図に しました。めんは 何こ ありますか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: 'ひらいても めんの 数は かわりません。',
      explain: 'はこの めんは 6つで、ひらいても 6つの ままです。',
      visual: { type: 'net', cells: boxNetCells(dims.w, dims.h, dims.d, props7) },
      check: { kind: 'box16-word', form: 'open-net', w: dims.w, h: dims.h, d: dims.d }
    };
  }

  /* ---- 上1 ひょうとグラフ ----
     ひょうの数と○グラフの○の数は、items の count からそのまま描画する。
     「表」は3年の漢字なので、子ども向け文は「ひょう」と書く。 */
  var HYOU_COLORS = ['#e05252', '#4a90d9', '#e8b93c', '#58a65c'];
  var HYOU_SETS = [
    { title: 'すきな くだもの', unit: '人', labels: ['りんご', 'みかん', 'ぶどう', 'もも'] },
    { title: 'すきな どうぶつ', unit: '人', labels: ['犬', 'ねこ', 'うさぎ', '鳥'] },
    { title: 'すきな 色', unit: '人', labels: ['赤', '青', '黄', 'みどり'] },
    { title: 'すきな あそび', unit: '人', labels: ['ボール', 'なわとび', 'ブランコ', 'すべり台'] },
    { title: 'くだものの 数', unit: 'こ', labels: ['りんご', 'みかん', 'ぶどう', 'もも'] },
    { title: 'どうぶつの 数', unit: 'ひき', labels: ['犬', 'ねこ', 'うさぎ', '馬'] }
  ];
  function pickHyou(rng, level) {
    var set = rng.pick(HYOU_SETS);
    var nCat = level === 0 ? 3 : rng.range(3, 4);
    var lo = [2, 3, 4, 5][level], hi = [8, 10, 13, 15][level];
    var pool = [];
    for (var i = lo; i <= hi; i++) pool.push(i);
    var counts = rng.shuffle(pool).slice(0, nCat);
    var items = [];
    for (var j = 0; j < nCat; j++) {
      items.push({ label: set.labels[j], count: counts[j], color: HYOU_COLORS[j] });
    }
    return { title: set.title, unit: set.unit, items: items };
  }
  var CLASSIFY_KINDS = [
    { label: '赤い まる', shape: 'circle', color: '#e05252' },
    { label: '青い 三角', shape: 'triangle', color: '#4a90d9' },
    { label: '黄色い 四角', shape: 'square', color: '#e8b93c' },
    { label: 'みどりの ほし', shape: 'star', color: '#58a65c' }
  ];
  function pickClassify(rng, level, forceCat) {
    var nCat = forceCat || (level === 0 ? 3 : rng.range(3, 4));
    var hi = [7, 8, 9, 10][level];
    var pool = [];
    for (var i = 2; i <= hi; i++) pool.push(i);
    var counts = rng.shuffle(pool).slice(0, nCat);
    var items = [], order = [];
    for (var j = 0; j < nCat; j++) {
      items.push({ label: CLASSIFY_KINDS[j].label, shape: CLASSIFY_KINDS[j].shape,
                   color: CLASSIFY_KINDS[j].color, count: counts[j] });
      for (var k = 0; k < counts[j]; k++) order.push(j);
    }
    return { items: items, order: rng.shuffle(order) };
  }
  function hyouMaxIdx(items) {
    var m = 0;
    items.forEach(function (it, i) { if (it.count > items[m].count) m = i; });
    return m;
  }
  function hyouMinIdx(items) {
    var m = 0;
    items.forEach(function (it, i) { if (it.count < items[m].count) m = i; });
    return m;
  }
  function hyouTotal(items) {
    return items.reduce(function (s, it) { return s + it.count; }, 0);
  }
  function hyouLabelChoices(rng, items, ansIdx, machiText) {
    var wrongs = items.map(function (it, i) {
      return i === ansIdx ? null : [it.label, machiText(it)];
    }).filter(Boolean);
    while (wrongs.length < 3) wrongs.push(['どれも 同じ', '数は どれも ちがいます。ひょうや グラフを よく 見ましょう。']);
    return uniqStrChoices(rng, items[ansIdx].label, wrongs);
  }

  function makeSansu01(rng, level, mode) {
    var kind = rng.int(8);
    var q, ans, sub, i;

    if (kind === 0) {
      /* 分類して数える */
      var cl = pickClassify(rng, level);
      sub = rng.int(4);
      var vis0 = { type: 'classify', items: cl.items, order: cl.order,
                   caption: '色と 形で 分けて 数えよう' };
      if (sub === 2 || sub === 3) {
        var idx0 = sub === 2 ? hyouMaxIdx(cl.items) : hyouMinIdx(cl.items);
        q = hyouLabelChoices(rng, cl.items, idx0, function (it) {
          return it.label + 'は ' + it.count + 'こです。数を くらべて みましょう。';
        });
        return {
          text: 'いちばん ' + (sub === 2 ? '多い' : '少ない') + 'のは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '色と 形ごとに 数えて、数を くらべましょう。',
          explain: cl.items.map(function (it) { return it.label + 'は ' + it.count + 'こ'; }).join('、') +
            'です。いちばん ' + (sub === 2 ? '多い' : '少ない') + 'のは ' + cl.items[idx0].label + 'です。',
          visual: vis0,
          check: { kind: 'hyou01-classify', form: sub === 2 ? 'most' : 'least', items: cl.items, order: cl.order }
        };
      }
      var ask0 = rng.int(cl.items.length);
      ans = sub === 0 ? cl.items[ask0].count : hyouTotal(cl.items);
      q = uniqChoices(rng, ans, [ans + 1, ans - 1, ans + 2,
        sub === 0 ? hyouTotal(cl.items) : cl.items[ask0].count]);
      return {
        text: sub === 0 ? cl.items[ask0].label + 'は 何こ ありますか。'
                        : 'ぜんぶで 何こ ありますか。',
        choices: q.choices, answer: q.answer,
        hint: '同じ 色・同じ 形の ものを、1つずつ 数えましょう。',
        explain: cl.items.map(function (it) { return it.label + 'は ' + it.count + 'こ'; }).join('、') +
          'です。' + (sub === 0 ? '' : 'ぜんぶで ' + ans + 'こです。'),
        machigai: makeMachigai(q.choices, ans, [
          [ans + 1, '1つ 多く 数えて いないかな。数えた ものに しるしを つける つもりで 数えましょう。'],
          [ans - 1, '1つ 数えわすれて いないかな。はしから じゅんに 数えましょう。'],
          [hyouTotal(cl.items), 'それは ぜんぶの 数です。聞かれて いる ものだけ 数えましょう。']
        ]),
        visual: vis0,
        check: { kind: 'hyou01-classify', form: sub === 0 ? 'count' : 'total',
                 items: cl.items, order: cl.order, askIdx: ask0 }
      };
    }

    if (kind === 1 || kind === 2) {
      /* ひょう／○グラフを読む */
      var h = pickHyou(rng, level);
      var isTable = kind === 1;
      sub = rng.int(3);
      var vis1 = { type: 'hyou', mode: isTable ? 'table' : 'graph',
                   title: h.title, unit: h.unit, items: h.items };
      var srcName = isTable ? 'ひょう' : 'グラフ';
      if (sub === 0) {
        var ask1 = rng.int(h.items.length);
        ans = h.items[ask1].count;
        var other1 = h.items[(ask1 + 1) % h.items.length].count;
        q = uniqChoices(rng, ans, [ans + 1, ans - 1, other1, ans + 2]);
        return {
          text: srcName + 'で、' + h.items[ask1].label + 'は 何' + h.unit + 'ですか。',
          choices: q.choices, answer: q.answer,
          hint: isTable ? h.items[ask1].label + 'の ところの 数を 読みましょう。'
                        : h.items[ask1].label + 'の ○の 数を 数えましょう。',
          explain: h.items[ask1].label + 'は ' + ans + h.unit + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [other1, 'それは べつの ところの 数です。' + h.items[ask1].label + 'の ところを 見ましょう。'],
            [ans + 1, '1つ 多く 読んで いないかな。'],
            [ans - 1, '1つ 少なく 読んで いないかな。']
          ]),
          visual: vis1,
          check: { kind: isTable ? 'hyou01-table' : 'hyou01-graph', form: 'count',
                   items: h.items, unit: h.unit, askIdx: ask1 }
        };
      }
      var idx1 = sub === 1 ? hyouMaxIdx(h.items) : hyouMinIdx(h.items);
      q = hyouLabelChoices(rng, h.items, idx1, function (it) {
        return it.label + 'は ' + it.count + h.unit + 'です。数を くらべて みましょう。';
      });
      return {
        text: srcName + 'で、いちばん ' + (sub === 1 ? '多い' : '少ない') + 'のは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: isTable ? '数を くらべて、いちばん ' + (sub === 1 ? '大きい' : '小さい') + ' 数を さがしましょう。'
                      : '○の れつが いちばん ' + (sub === 1 ? '長い' : 'みじかい') + ' ところを さがしましょう。',
        explain: h.items.map(function (it) { return it.label + 'は ' + it.count + h.unit; }).join('、') +
          'です。いちばん ' + (sub === 1 ? '多い' : '少ない') + 'のは ' + h.items[idx1].label + 'です。',
        visual: vis1,
        check: { kind: isTable ? 'hyou01-table' : 'hyou01-graph',
                 form: sub === 1 ? 'most' : 'least', items: h.items, unit: h.unit }
      };
    }

    if (kind === 3) {
      /* 数えて、ひょう／グラフの□に入れる */
      var cl3 = pickClassify(rng, level);
      var hide3 = rng.int(cl3.items.length);
      var toGraph = rng.int(2) === 0;
      ans = cl3.items[hide3].count;
      var other3 = cl3.items[(hide3 + 1) % cl3.items.length].count;
      q = uniqChoices(rng, ans, [ans + 1, ans - 1, other3, ans + 2]);
      return {
        text: '数えて ' + (toGraph ? 'グラフ' : 'ひょう') + 'に しました。' +
          cl3.items[hide3].label + 'の □に 入る 数は どれですか。',
        choices: q.choices, answer: q.answer,
        hint: cl3.items[hide3].label + 'だけを、1つずつ 数えましょう。',
        explain: cl3.items[hide3].label + 'は ' + ans + 'こなので、□には ' + ans + 'が 入ります。' +
          (toGraph ? '○も ' + ans + 'こ かきます。' : ''),
        machigai: makeMachigai(q.choices, ans, [
          [other3, 'それは べつの ものの 数です。' + cl3.items[hide3].label + 'を 数えましょう。'],
          [ans + 1, '1つ 多く 数えて いないかな。'],
          [ans - 1, '1つ 数えわすれて いないかな。']
        ]),
        visual: { type: 'hyou', mode: toGraph ? 'classify-graph' : 'classify-table',
                  title: '形の 数', unit: 'こ', items: cl3.items, order: cl3.order, hideIdx: hide3 },
        check: { kind: 'hyou01-fill', form: toGraph ? 'graph' : 'table',
                 items: cl3.items, order: cl3.order, hideIdx: hide3 }
      };
    }

    if (kind === 4) {
      /* 多い・少ないのちがい、合わせた数、追いつく数 */
      var h4 = pickHyou(rng, level);
      var a4 = rng.int(h4.items.length), b4 = rng.int(h4.items.length);
      if (b4 === a4) b4 = (b4 + 1) % h4.items.length;
      sub = rng.int(3);
      var vis4 = { type: 'hyou', mode: rng.int(2) === 0 ? 'table' : 'graph',
                   title: h4.title, unit: h4.unit, items: h4.items };
      var ca = h4.items[a4].count, cb = h4.items[b4].count;
      if (sub === 1) {
        ans = ca + cb;
        q = uniqChoices(rng, ans, [Math.abs(ca - cb), ans + 1, ans - 1, hyouTotal(h4.items)]);
        return {
          text: h4.items[a4].label + 'と ' + h4.items[b4].label + 'を あわせると 何' + h4.unit + 'ですか。',
          choices: q.choices, answer: q.answer,
          hint: h4.items[a4].label + 'は ' + ca + h4.unit + '、' + h4.items[b4].label + 'は ' + cb + h4.unit + 'です。たし算を しましょう。',
          explain: ca + '＋' + cb + '＝' + ans + 'で、' + ans + h4.unit + 'です。',
          machigai: makeMachigai(q.choices, ans, [
            [Math.abs(ca - cb), 'それは ちがいの 数です。あわせるときは たし算です。'],
            [hyouTotal(h4.items), 'それは ぜんぶの 数です。2つだけ あわせましょう。']
          ]),
          visual: vis4,
          check: { kind: 'hyou01-compare', form: 'sum', items: h4.items, unit: h4.unit, askIdx: a4, idx2: b4 }
        };
      }
      var big4 = ca > cb ? a4 : b4, small4 = ca > cb ? b4 : a4;
      ans = Math.abs(ca - cb);
      q = uniqChoices(rng, ans, [ca + cb, ans + 1, ans - 1 > 0 ? ans - 1 : ans + 2, Math.max(ca, cb)]);
      return {
        text: sub === 0
          ? h4.items[big4].label + 'は、' + h4.items[small4].label + 'より 何' + h4.unit + ' 多いですか。'
          : h4.items[small4].label + 'が ' + h4.items[big4].label + 'と 同じ 数に なるには、あと 何' + h4.unit + ' ふえると よいですか。',
        choices: q.choices, answer: q.answer,
        hint: h4.items[big4].label + 'は ' + h4.items[big4].count + h4.unit + '、' +
          h4.items[small4].label + 'は ' + h4.items[small4].count + h4.unit + 'です。ひき算を しましょう。',
        explain: h4.items[big4].count + '－' + h4.items[small4].count + '＝' + ans + 'で、' + ans + h4.unit + 'です。',
        machigai: makeMachigai(q.choices, ans, [
          [ca + cb, 'それは あわせた 数です。ちがいは ひき算で もとめます。'],
          [Math.max(ca, cb), 'それは 多い ほうの 数です。少ない ほうの 数を ひきましょう。']
        ]),
        visual: vis4,
        check: { kind: 'hyou01-compare', form: sub === 0 ? 'diff' : 'catchup',
                 items: h4.items, unit: h4.unit, askIdx: big4, idx2: small4 }
      };
    }

    if (kind === 5) {
      /* ひょう・グラフに正しく表したものを選ぶ */
      var cl5 = pickClassify(rng, level, 3);
      var graphForm = rng.int(2) === 0;
      function rep(items) {
        return items.map(function (it) {
          var short = it.label.split(' ').pop();
          return graphForm ? short + ' ' + '○'.repeat(it.count)
                           : short + ' ' + it.count + 'こ';
        }).join('／');
      }
      var correct5 = rep(cl5.items);
      var swap5 = cl5.items.slice();
      var t5 = swap5[0]; swap5[0] = swap5[1]; swap5[1] = t5;
      /* ラベルは元の順のまま、数だけ入れかえた形にする */
      var swapped5 = cl5.items.map(function (it, ix) {
        var c = ix === 0 ? cl5.items[1].count : ix === 1 ? cl5.items[0].count : it.count;
        return { label: it.label, count: c };
      });
      var plus5 = cl5.items.map(function (it, ix) {
        return { label: it.label, count: it.count + (ix === 0 ? 1 : 0) };
      });
      var minus5 = cl5.items.map(function (it, ix) {
        return { label: it.label, count: it.count - (ix === cl5.items.length - 1 ? 1 : 0) };
      });
      q = uniqStrChoices(rng, correct5, [
        [rep(swapped5), cl5.items[0].label + 'と ' + cl5.items[1].label + 'の 数が 入れかわって いませんか。'],
        [rep(plus5), cl5.items[0].label + 'の 数が 1つ 多く なって いませんか。もう いちど 数えましょう。'],
        [rep(minus5), cl5.items[cl5.items.length - 1].label + 'の 数が 1つ 少なく なって いませんか。']
      ]);
      return {
        text: '数えた ものを ' + (graphForm ? '○グラフ' : 'ひょう') + 'に しました。正しいのは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '1つずつ 数えて、' + (graphForm ? '○の 数' : '数') + 'と くらべましょう。',
        explain: cl5.items.map(function (it) { return it.label + 'は ' + it.count + 'こ'; }).join('、') + 'です。',
        visual: { type: 'classify', items: cl5.items, order: cl5.order },
        check: { kind: 'hyou01-represent', form: graphForm ? 'graph' : 'table',
                 items: cl5.items, order: cl5.order }
      };
    }

    if (kind === 6) {
      /* 文章題：調べた結果から、合計・のこり・追いつく数 */
      var h6 = pickHyou(rng, level);
      sub = rng.int(3);
      var total6 = hyouTotal(h6.items);
      var vis6 = { type: 'hyou', mode: 'table', title: h6.title, unit: h6.unit, items: h6.items };
      if (sub === 0) {
        ans = total6;
        q = uniqChoices(rng, ans, [ans - h6.items[0].count, ans + 1, ans - 1, h6.items[hyouMaxIdx(h6.items)].count]);
        return {
          text: 'クラスで「' + h6.title + '」を しらべました。しらべた 人は ぜんぶで 何人ですか。',
          choices: q.choices, answer: q.answer,
          hint: 'ひょうの 数を ぜんぶ たしましょう。',
          explain: h6.items.map(function (it) { return it.count; }).join('＋') + '＝' + ans + 'で、' + ans + '人です。',
          machigai: makeMachigai(q.choices, ans, [
            [ans - h6.items[0].count, h6.items[0].label + 'の 数を たしわすれて いないかな。'],
            [h6.items[hyouMaxIdx(h6.items)].count, 'それは いちばん 多い 数だけです。ぜんぶ たしましょう。']
          ]),
          visual: vis6,
          check: { kind: 'hyou01-word', form: 'total', items: h6.items, unit: h6.unit }
        };
      }
      if (sub === 1) {
        var hide6 = rng.int(h6.items.length);
        ans = h6.items[hide6].count;
        var known6 = total6 - ans;
        q = uniqChoices(rng, ans, [total6, ans + 1, ans - 1, known6]);
        return {
          text: 'クラス ' + total6 + '人で「' + h6.title + '」を しらべました。' +
            h6.items[hide6].label + 'と 答えた 人は 何人ですか。',
          choices: q.choices, answer: q.answer,
          hint: 'ぜんぶの ' + total6 + '人から、分かって いる 人の 数を ひきましょう。',
          explain: total6 + '－' + known6 + '＝' + ans + 'で、' + ans + '人です。',
          machigai: makeMachigai(q.choices, ans, [
            [total6, 'それは ぜんぶの 人の 数です。分かって いる 分を ひきましょう。'],
            [known6, 'それは 分かって いる 人の 数です。']
          ]),
          visual: { type: 'hyou', mode: 'table', title: h6.title, unit: h6.unit,
                    items: h6.items, hideIdx: hide6 },
          check: { kind: 'hyou01-word', form: 'rest', items: h6.items, unit: h6.unit, hideIdx: hide6 }
        };
      }
      var big6 = hyouMaxIdx(h6.items), small6 = hyouMinIdx(h6.items);
      ans = h6.items[big6].count - h6.items[small6].count;
      q = uniqChoices(rng, ans, [h6.items[big6].count + h6.items[small6].count, ans + 1, ans - 1, h6.items[big6].count]);
      return {
        text: h6.items[small6].label + 'が いちばん 多い ' + h6.items[big6].label +
          'に おいつくには、あと 何人 ふえると よいですか。',
        choices: q.choices, answer: q.answer,
        hint: 'いちばん 多い 数から、いちばん 少ない 数を ひきましょう。',
        explain: h6.items[big6].count + '－' + h6.items[small6].count + '＝' + ans + 'で、あと ' + ans + '人です。',
        machigai: makeMachigai(q.choices, ans, [
          [h6.items[big6].count + h6.items[small6].count, 'おいつく 数は、たし算では なく ひき算で もとめます。']
        ]),
        visual: { type: 'hyou', mode: 'graph', title: h6.title, unit: h6.unit, items: h6.items },
        check: { kind: 'hyou01-word', form: 'catchup', items: h6.items, unit: h6.unit,
                 askIdx: big6, idx2: small6 }
      };
    }

    /* kind === 7：正しい文を選ぶ */
    var h7 = pickHyou(rng, level);
    var big7 = hyouMaxIdx(h7.items), small7 = hyouMinIdx(h7.items);
    var mid7 = h7.items.findIndex(function (_, ix) { return ix !== big7 && ix !== small7; });
    var diff7 = h7.items[big7].count - h7.items[small7].count;
    var correct7 = rng.int(2) === 0
      ? h7.items[big7].label + 'が いちばん 多い'
      : h7.items[big7].label + 'は ' + h7.items[small7].label + 'より ' + diff7 + h7.unit + ' 多い';
    q = uniqStrChoices(rng, correct7, [
      [h7.items[small7].label + 'が いちばん 多い',
       h7.items[small7].label + 'は いちばん 少ないです。数を くらべましょう。'],
      [h7.items[mid7].label + 'が いちばん 多い',
       'いちばん 多いのは ' + h7.items[big7].label + 'です。'],
      [h7.items[big7].label + 'は ' + h7.items[small7].label + 'より ' + (diff7 + 1) + h7.unit + ' 多い',
       'ちがいは ' + h7.items[big7].count + '－' + h7.items[small7].count + '＝' + diff7 + 'です。']
    ]);
    return {
      text: 'グラフを 見て、正しい 文は どれですか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: '○の 数を 数えて、くらべましょう。',
      explain: h7.items.map(function (it) { return it.label + 'は ' + it.count + h7.unit; }).join('、') +
        'です。だから「' + correct7 + '」が 正しいです。',
      visual: { type: 'hyou', mode: 'graph', title: h7.title, unit: h7.unit, items: h7.items },
      check: { kind: 'hyou01-true', form: 'statement', items: h7.items, unit: h7.unit,
               statement: correct7 }
    };
  }

  /* ---- 下17 分数 ----
     分けた図は等分を正確に描画し、色の部分と分数を一致させる。
     分母は2・3・4を中心にする（2年の範囲）。 */
  var BUNSU_SHAPES = ['circle', 'rect', 'tape', 'square'];
  var BUNSU_SHAPE_JA = { circle: 'まるい ケーキ', rect: '長方形の 紙', tape: 'テープ', square: '正方形の 紙' };
  function fracStr(n, d) { return n + '/' + d; }
  function fracYomi(n, d) {
    var kan = { 1: 'いち', 2: 'に', 3: 'さん', 4: 'よん' };
    return kan[d] + 'ぶんの' + kan[n];
  }
  function bunsuItem(shape, denom, numer, label) {
    return { shape: shape, denom: denom, numer: numer, label: label || null };
  }
  /* 2年で書き表すのは 1/2・1/3・1/4・1/8 のような「1つ分」の分数だけ。
     2/4・3/4 などは3年で学ぶので、「1/4の 2つ分」のように ことばで 言う。 */
  function fracWord(n, d) { return n === 1 ? fracStr(1, d) : fracStr(1, d) + 'の ' + n + 'つ分'; }
  function fracChoices(rng, d) {
    var near = [d + 1, d - 1, d === 4 ? 8 : 4, 2, 3, 8].filter(function (x, i, a) {
      return [2, 3, 4, 8].indexOf(x) >= 0 && x !== d && a.indexOf(x) === i;
    });
    var wrongs = near.map(function (x) {
      return [fracStr(1, x), x === 8 && d !== 8
        ? '1/8は、同じ 大きさに 8つに 分けた 1つ分です。ぜんぶで ' + d + 'つに 分けて います。'
        : '分けた 数を 数えまちがえて いないかな。ぜんぶで ' + d + 'つに 分けて います。'];
    });
    return uniqStrChoices(rng, fracStr(1, d), wrongs);
  }

  function makeSansu17(rng, level, mode) {
    var kind = rng.int(8);
    var q, ans, sub;
    var denoms = level === 0 ? [2, 4] : [2, 3, 4];

    if (kind === 0) {
      /* 分けた図から分数を読む */
      var d0 = rng.pick(denoms);
      var n0 = 1;
      var shape0 = rng.pick(BUNSU_SHAPES);
      q = fracChoices(rng, d0);
      return {
        text: BUNSU_SHAPE_JA[shape0] + 'を 同じ 大きさに ' + d0 + 'つに 分けました。色の ついた 分は、もとの 大きさの どれだけですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '同じ 大きさに ' + d0 + 'つに 分けた うちの ' + n0 + 'つ分です。',
        explain: '同じ 大きさに ' + d0 + 'つに 分けた ' + n0 + 'つ分なので、' + fracStr(n0, d0) +
          '（' + fracYomi(n0, d0) + '）です。',
        visual: { type: 'bunsu', items: [bunsuItem(shape0, d0, n0)] },
        check: { kind: 'bunsu17-read', form: 'figure', shape: shape0, denom: d0, numer: n0 }
      };
    }

    if (kind === 1) {
      /* 分数に合う図を選ぶ */
      var d1 = rng.pick(denoms);
      var n1 = 1;
      var shape1 = rng.pick(BUNSU_SHAPES);
      var specs1 = [[d1, n1]];
      [[2, 1], [3, 1], [4, 1], [8, 1]].forEach(function (p) {
        if (specs1.length < 4 && p[1] * d1 !== n1 * p[0] &&
            !specs1.some(function (s) { return s[0] === p[0] && s[1] === p[1]; })) specs1.push(p);
      });
      specs1 = rng.shuffle(specs1);
      var labels1 = ['ア', 'イ', 'ウ', 'エ'];
      var items1 = specs1.map(function (p, ix) { return bunsuItem(shape1, p[0], p[1], labels1[ix]); });
      var ansIx1 = specs1.findIndex(function (p) { return p[0] === d1 && p[1] === n1; });
      q = uniqStrChoices(rng, labels1[ansIx1], labels1.filter(function (_, ix) { return ix !== ansIx1; })
        .map(function (lb) {
          var p = specs1[labels1.indexOf(lb)];
          return [lb, 'それは ' + fracStr(p[1], p[0]) + 'です。' + fracStr(n1, d1) +
            'は、同じ 大きさに ' + d1 + 'つに 分けた ' + n1 + 'つ分です。'];
        }));
      return {
        text: '色の ついた 分が ' + fracStr(n1, d1) + 'に なって いるのは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '同じ 大きさに ' + d1 + 'つに 分けて、' + n1 + 'つ分に 色が ついて いる 図を さがしましょう。',
        explain: fracStr(n1, d1) + 'は、同じ 大きさに ' + d1 + 'つに 分けた ' + n1 + 'つ分です。' +
          labels1[ansIx1] + 'が そうです。',
        visual: { type: 'bunsu', items: items1 },
        check: { kind: 'bunsu17-choose', form: 'figure', shape: shape1, denom: d1, numer: n1, items: items1 }
      };
    }

    if (kind === 2) {
      /* 同じ大きさに分けている図を選ぶ／言えるか */
      var d2 = rng.pick([2, 3, 4]);
      var shape2 = rng.pick(BUNSU_SHAPES);
      sub = rng.int(2);
      if (sub === 0) {
        var unequal2 = d2 === 2 ? [[0.7, 0.3], [0.35, 0.65], [0.6, 0.4]]
          : d2 === 3 ? [[0.5, 0.25, 0.25], [0.2, 0.3, 0.5], [0.45, 0.45, 0.1]]
          : [[0.4, 0.2, 0.2, 0.2], [0.1, 0.3, 0.3, 0.3], [0.25, 0.25, 0.4, 0.1]];
        var specs2 = [{ parts: null }].concat(unequal2.map(function (p) { return { parts: p }; }));
        specs2 = rng.shuffle(specs2);
        var labels2 = ['ア', 'イ', 'ウ', 'エ'];
        var items2 = specs2.map(function (s, ix) {
          var it = bunsuItem(shape2, d2, 1, labels2[ix]);
          if (s.parts) it.parts = s.parts;
          return it;
        });
        var ansIx2 = specs2.findIndex(function (s) { return !s.parts; });
        q = uniqStrChoices(rng, labels2[ansIx2], labels2.filter(function (_, ix) { return ix !== ansIx2; })
          .map(function (lb) {
            return [lb, 'それは 分けた 大きさが 同じでは ありません。' + fracStr(1, d2) +
              'と いえるのは、同じ 大きさに ' + d2 + 'つに 分けた ときだけです。'];
          }));
        return {
          text: '色の ついた 分が ' + fracStr(1, d2) + 'と いえるのは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: fracStr(1, d2) + 'は、同じ 大きさに ' + d2 + 'つに 分けた 1つ分です。分けた 大きさが そろって いるか 見ましょう。',
          explain: '同じ 大きさに ' + d2 + 'つに 分けて いるのは ' + labels2[ansIx2] + 'だけです。',
          visual: { type: 'bunsu', items: items2 },
          check: { kind: 'bunsu17-equal', form: 'choose', shape: shape2, denom: d2, items: items2 }
        };
      }
      /* 同じ 大きさに 分けて いるか いないかを 見きわめる。答えは「いえる・いえない」の 2つ */
      var eq2 = rng.int(2) === 0;
      var it2 = bunsuItem(shape2, d2, 1);
      if (!eq2) it2.parts = d2 === 2 ? [0.7, 0.3] : d2 === 3 ? [0.5, 0.25, 0.25] : [0.4, 0.2, 0.2, 0.2];
      var sayYes = '同じ 大きさに 分けて いるので、' + fracStr(1, d2) + 'と いえる';
      var sayNo = '同じ 大きさに 分けて いないので、' + fracStr(1, d2) + 'とは いえない';
      var correct2 = eq2 ? sayYes : sayNo;
      q = fewChoices([sayYes, sayNo], correct2, eq2
        ? machiOf(sayNo, 'よく 見ると、どれも 同じ 大きさです。')
        : machiOf(sayYes, '分けた 数が ' + d2 + 'つでも、大きさが 同じで ないと ' + fracStr(1, d2) + 'とは いえません。'));
      return {
        text: BUNSU_SHAPE_JA[shape2] + 'を ' + d2 + 'つに 分けて、1つに 色を つけました。正しいのは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '分けた 大きさが 同じか、よく 見ましょう。',
        explain: eq2 ? '同じ 大きさに ' + d2 + 'つに 分けた 1つ分なので、' + fracStr(1, d2) + 'です。'
          : '分けた 大きさが 同じでは ないので、色の 分を ' + fracStr(1, d2) + 'とは いえません。',
        visual: { type: 'bunsu', items: [it2] },
        check: { kind: 'bunsu17-equal', form: 'statement', shape: shape2, denom: d2, items: [it2],
                 statement: correct2, equal: eq2 }
      };
    }

    if (kind === 3) {
      /* 同じ大きさ（1/2と2/4）・大きい小さい比べ */
      sub = rng.int(3);
      var shape3 = rng.pick(BUNSU_SHAPES);
      var labels3 = ['ア', 'イ', 'ウ', 'エ'];
      if (sub === 0) {
        var specs3 = rng.shuffle([[4, 2], [4, 1], [3, 1], [4, 3]]);
        var items3 = specs3.map(function (p, ix) { return bunsuItem(shape3, p[0], p[1], labels3[ix]); });
        var ansIx3 = specs3.findIndex(function (p) { return p[0] === 4 && p[1] === 2; });
        q = uniqStrChoices(rng, labels3[ansIx3], labels3.filter(function (_, ix) { return ix !== ansIx3; })
          .map(function (lb) {
            var p = specs3[labels3.indexOf(lb)];
            return [lb, 'それは ' + fracWord(p[1], p[0]) + 'です。1/2と 同じ 大きさなのは、1/4の 2つ分です。'];
          }));
        return {
          text: '色の ついた 分が 1/2と 同じ 大きさなのは どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '1/2は、同じ 大きさに 4つに 分けると 2つ分に なります。',
          explain: '1/4の 2つ分は 1/2と 同じ 大きさです。だから ' + labels3[ansIx3] + 'です。',
          visual: { type: 'bunsu', items: items3 },
          check: { kind: 'bunsu17-same', form: 'half', shape: shape3, items: items3 }
        };
      }
      var specs3b = rng.shuffle([[2, 1], [3, 1], [4, 1]]);
      var items3b = specs3b.map(function (p, ix) { return bunsuItem(shape3, p[0], p[1], labels3[ix]); });
      var wantBig = sub === 1;
      var ansIx3b = specs3b.findIndex(function (p) { return p[0] === (wantBig ? 2 : 4); });
      q = uniqStrChoices(rng, labels3[ansIx3b],
        labels3.slice(0, 3).filter(function (_, ix) { return ix !== ansIx3b; }).map(function (lb) {
          var p = specs3b[labels3.indexOf(lb)];
          return [lb, 'それは ' + fracStr(p[1], p[0]) + 'です。分ける 数が 多いほど、1つ分は 小さく なります。'];
        }).concat([['ぜんぶ 同じ 大きさ', '分ける 数が ちがうので、1つ分の 大きさも ちがいます。']]));
      return {
        text: '同じ 大きさの ' + BUNSU_SHAPE_JA[shape3] + 'を 分けました。色の ついた 分が いちばん ' +
          (wantBig ? '大きい' : '小さい') + 'のは どれですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '同じ 大きさに 分ける 数が 少ないほど、1つ分は 大きく なります。',
        explain: '1/2、1/3、1/4の うち、いちばん 大きいのは 1/2、いちばん 小さいのは 1/4です。' +
          'だから ' + labels3[ansIx3b] + 'です。',
        visual: { type: 'bunsu', items: items3b },
        check: { kind: 'bunsu17-same', form: wantBig ? 'biggest' : 'smallest', shape: shape3, items: items3b }
      };
    }

    if (kind === 4) {
      /* もとの大きさ・1つ分の大きさ */
      var d4 = rng.pick(denoms);
      sub = rng.int(4);
      var part4 = rng.range(2, 6);
      var whole4 = part4 * d4;
      var isLen = sub < 2;
      var unit4 = isLen ? 'cm' : 'こ';
      var askWhole = sub % 2 === 0;
      ans = askWhole ? whole4 : part4;
      var it4 = bunsuItem(isLen ? 'tape' : 'rect', d4, 1);
      it4.partLabel = part4 + unit4;
      q = uniqChoices(rng, ans, [askWhole ? part4 + d4 : whole4, askWhole ? part4 * (d4 + 1) : part4 + 1,
        ans + d4, ans - 1]);
      var text4 = isLen
        ? (askWhole
          ? 'テープの ' + fracStr(1, d4) + 'の 長さは ' + part4 + 'cmです。もとの テープの 長さは 何cmですか。'
          : whole4 + 'cmの テープの ' + fracStr(1, d4) + 'の 長さは 何cmですか。')
        : (askWhole
          ? 'あめの ' + fracStr(1, d4) + 'は ' + part4 + 'こです。あめは ぜんぶで 何こ ありますか。'
          : 'あめが ' + whole4 + 'こ あります。その ' + fracStr(1, d4) + 'は 何こですか。');
      return {
        text: text4,
        choices: q.choices.map(function (c) { return c + unit4; }), answer: q.answer,
        hint: askWhole ? fracStr(1, d4) + 'が ' + part4 + unit4 + 'なので、もとは ' + part4 + unit4 +
              'が ' + d4 + 'つ分です。'
            : '同じ 大きさに ' + d4 + 'つに 分けた 1つ分を 考えましょう。',
        explain: askWhole ? part4 + '×' + d4 + '＝' + whole4 + 'で、もとは ' + whole4 + unit4 + 'です。'
            : whole4 + unit4 + 'を 同じ 大きさに ' + d4 + 'つに 分けると、1つ分は ' + part4 + unit4 + 'です。',
        machigai: remapMachigai(makeMachigai(q.choices, ans, [
          [part4 + d4, 'たし算では ありません。' + part4 + unit4 + 'が ' + d4 + 'つ分 あります。'],
          [whole4, 'それは もとの 大きさです。聞かれて いるのは 1つ分です。']
        ]), unit4),
        visual: { type: 'bunsu', items: [it4],
                  caption: fracStr(1, d4) + 'が ' + part4 + unit4 },
        check: { kind: 'bunsu17-whole', form: (isLen ? 'len-' : 'count-') + (askWhole ? 'whole' : 'part'),
                 denom: d4, part: part4, whole: whole4, unit: unit4 }
      };
    }

    if (kind === 5) {
      /* 文章題：分ける場面 */
      var d5 = rng.pick(denoms);
      sub = rng.int(3);
      if (sub === 2) {
        var part5 = rng.range(3, 6), whole5 = part5 * d5;
        ans = part5;
        q = uniqChoices(rng, ans, [whole5, part5 + 1, part5 - 1, d5]);
        return {
          text: whole5 + 'cmの リボンを、同じ 長さに ' + d5 + 'つに 分けました。1つ分は 何cmですか。',
          choices: q.choices.map(function (c) { return c + 'cm'; }), answer: q.answer,
          hint: whole5 + 'cmを 同じ 長さに ' + d5 + 'つに 分けた 1つ分です。',
          explain: whole5 + 'cmの ' + fracStr(1, d5) + 'は ' + part5 + 'cmです。',
          machigai: remapMachigai(makeMachigai(q.choices, ans, [
            [whole5, 'それは もとの 長さです。1つ分は もっと みじかいです。'],
            [d5, 'それは 分けた 数です。長さを 考えましょう。']
          ]), 'cm'),
          visual: { type: 'bunsu', items: [bunsuItem('tape', d5, 1)],
                    caption: 'もとは ' + whole5 + 'cm' },
          check: { kind: 'bunsu17-word', form: 'ribbon', denom: d5, part: part5, whole: whole5 }
        };
      }
      var thing5 = sub === 0 ? 'まるい ケーキ' : '長方形の 紙';
      q = fracChoices(rng, d5);
      return {
        text: sub === 0
          ? thing5 + 'を ' + d5 + '人で 同じ 大きさに 分けました。1人分は、もとの 大きさの どれだけですか。'
          : thing5 + 'を 同じ 大きさに ' + d5 + 'つに 分けて、1つに 色を つけました。色の 分は、もとの 大きさの どれだけですか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '同じ 大きさに ' + d5 + 'つに 分けた 1つ分です。',
        explain: '同じ 大きさに ' + d5 + 'つに 分けた 1つ分なので、' + fracStr(1, d5) +
          '（' + fracYomi(1, d5) + '）です。',
        visual: { type: 'bunsu', items: [bunsuItem(sub === 0 ? 'circle' : 'rect', d5, 1)] },
        check: { kind: 'bunsu17-word', form: sub === 0 ? 'share' : 'paper', denom: d5, numer: 1 }
      };
    }

    if (kind === 6) {
      /* 読み方・書き方・数のいみ */
      var d6 = rng.pick([2, 3, 4]);
      sub = rng.int(4);
      if (sub === 0) {
        q = uniqStrChoices(rng, fracYomi(1, d6), [2, 3, 4].filter(function (d) { return d !== d6; })
          .map(function (d) {
            return [fracYomi(1, d), '下の 数は ' + d6 + 'です。' + fracYomi(1, d6) + 'と 読みます。'];
          }).concat([['いちぶんの' + ({ 2: 'に', 3: 'さん', 4: 'よん' })[d6],
            '分数は 下の 数から 読みます。']]));
        return {
          text: fracStr(1, d6) + 'は、どのように 読みますか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '分数は、下の 数から 読みます。',
          explain: fracStr(1, d6) + 'は「' + fracYomi(1, d6) + '」と 読みます。',
          visual: { type: 'bunsu', items: [bunsuItem('rect', d6, 1)] },
          check: { kind: 'bunsu17-notation', form: 'read', denom: d6, numer: 1 }
        };
      }
      if (sub === 1) {
        q = fracChoices(rng, d6);
        return {
          text: '「' + fracYomi(1, d6) + '」と 書く 分数は どれですか。',
          choices: q.choices, answer: q.answer, machigai: q.machigai,
          hint: '「' + fracYomi(1, d6) + '」は、同じ 大きさに ' + d6 + 'つに 分けた 1つ分です。',
          explain: '「' + fracYomi(1, d6) + '」は ' + fracStr(1, d6) + 'と 書きます。',
          visual: { type: 'bunsu', items: [bunsuItem('circle', d6, 1)] },
          check: { kind: 'bunsu17-notation', form: 'write', denom: d6, numer: 1 }
        };
      }
      var askLower = sub === 2;
      var correct6 = askLower ? '同じ 大きさに ' + d6 + 'つに 分けた こと'
                              : '分けた うちの 1つ分で あること';
      q = uniqStrChoices(rng, correct6, [
        [askLower ? '分けた うちの 1つ分で あること' : '同じ 大きさに ' + d6 + 'つに 分けた こと',
         '上の 数と 下の 数の いみが はんたいに なって いないかな。'],
        ['ぜんぶで ' + (askLower ? d6 : 1) + 'こ あること',
         '分数の 数は、ものの 数では なく、分けた 数と その うちの 分を あらわします。'],
        ['もとの 大きさが ' + (askLower ? d6 : 1) + 'cmで あること',
         '分数だけでは、もとの 長さは 分かりません。']
      ]);
      return {
        text: fracStr(1, d6) + 'の ' + (askLower ? '下' : '上') + 'の 数 ' + (askLower ? d6 : 1) +
          'は、何を あらわして いますか。',
        choices: q.choices, answer: q.answer, machigai: q.machigai,
        hint: '下の 数は 分けた 数、上の 数は その うちの いくつ{分|ぶん}かを あらわします。',
        explain: fracStr(1, d6) + 'は、同じ 大きさに ' + d6 + 'つに 分けた 1つ分です。',
        visual: { type: 'bunsu', items: [bunsuItem('tape', d6, 1)] },
        check: { kind: 'bunsu17-notation', form: askLower ? 'lower' : 'upper', denom: d6, numer: 1,
                 statement: correct6 }
      };
    }

    /* kind === 7：あわせる・のこり・正しい文 */
    var d7 = rng.pick([2, 3, 4]);
    sub = rng.int(3);
    if (sub === 0) {
      ans = d7;
      q = uniqChoices(rng, ans, [d7 + 1, d7 - 1 > 0 ? d7 - 1 : d7 + 2, 1, d7 * 2]);
      return {
        text: fracStr(1, d7) + 'が 何こ あると、もとの 大きさに なりますか。',
        choices: q.choices.map(function (c) { return c + 'こ'; }), answer: q.answer,
        hint: '同じ 大きさに ' + d7 + 'つに 分けた ものを、ぜんぶ あわせて みましょう。',
        explain: fracStr(1, d7) + 'が ' + d7 + 'こ あつまると、もとの 大きさに なります。',
        machigai: remapMachigai(makeMachigai(q.choices, ans, [
          [1, fracStr(1, d7) + 'は、もとの 大きさの ' + d7 + 'つに 分けた 1つ分です。'],
          [d7 * 2, 'それでは もとの 大きさの 2つ分に なって しまいます。']
        ]), 'こ'),
        visual: { type: 'bunsu', items: [bunsuItem('rect', d7, d7)] },
        check: { kind: 'bunsu17-combine', form: 'make-whole', denom: d7 }
      };
    }
    if (sub === 1 && d7 >= 3) {
      ans = d7 - 1;
      q = uniqChoices(rng, ans, [d7, 1, d7 + 1, d7 - 2], function (w) { return w >= 1; });
      return {
        text: '同じ 大きさに ' + d7 + 'つに 分けて、1つに 色を つけました。色の ついて いない 分は、' +
          fracStr(1, d7) + 'の いくつ分ですか。',
        choices: q.choices.map(function (c) { return c + 'つ分'; }), answer: q.answer,
        machigai: remapMachigai(makeMachigai(q.choices, ans, [
          [d7, d7 + 'つ分は、色の ついた 分も 入れた もとの 大きさです。'],
          [1, '1つ分は、色の ついた 分です。']
        ]), 'つ分'),
        hint: '色の ついて いない 分は、' + d7 + 'つに 分けた うちの いくつかを 数えましょう。',
        explain: '色の ついて いない 分は、' + fracStr(1, d7) + 'の ' + (d7 - 1) + 'つ分です。',
        visual: { type: 'bunsu', items: [bunsuItem('circle', d7, 1)] },
        check: { kind: 'bunsu17-combine', form: 'rest', denom: d7, numer: d7 - 1 }
      };
    }
    var correct7 = '1/4と 1/4を あわせると、1/2と 同じ 大きさに なる';
    q = uniqStrChoices(rng, correct7, [
      ['1/4と 1/4を あわせると、もとの 大きさに なる',
       '4つに 分けた 2つ分なので、もとの 大きさの 半分です。'],
      ['1/2は 1/4より 小さい',
       '分ける 数が 少ないほど、1つ分は 大きく なります。1/2の ほうが 大きいです。'],
      ['同じ 大きさに 分けなくても、1/2と いえる',
       '1/2と いえるのは、同じ 大きさに 2つに 分けた ときだけです。']
    ]);
    return {
      text: '分数に ついて、正しい 文は どれですか。',
      choices: q.choices, answer: q.answer, machigai: q.machigai,
      hint: '図を 見て、大きさを くらべましょう。',
      explain: '1/4の 2つ分は、1/2と 同じ 大きさです。',
      visual: { type: 'bunsu', items: [bunsuItem('rect', 4, 2, '1/4が 2つ分'),
                                       bunsuItem('rect', 2, 1, '1/2')] },
      check: { kind: 'bunsu17-combine', form: 'true', statement: correct7 }
    };
  }


  var UNITS = [
    { id: 'sansu-01', subject: 'sansu', order: 1, name: 'ひょうと グラフ', ready: true,
      youryou: ['算D⑴ア（ア）', '算D⑴イ（ア）', '算A⑴ア（ア）', '算A⑴ア（オ）', '算A⑴イ（ア）'],
      learn: '分けて 数える、ひょうと ○グラフに あらわす・読む',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: '分けて 数える',
          body: 'ものは、色や 形などの なかまで 分けて 数えると 分かりやすく なります。数えた ものに しるしを つける つもりで、1つずつ 数えましょう。',
          scene: 'scene-hyou',
          visual: { type: 'classify',
            items: [
              { label: '赤い まる', shape: 'circle', color: '#e05252', count: 5 },
              { label: '青い 三角', shape: 'triangle', color: '#4a90d9', count: 3 },
              { label: '黄色い 四角', shape: 'square', color: '#e8b93c', count: 4 }
            ],
            order: [0, 1, 2, 0, 2, 1, 0, 2, 0, 1, 2, 0],
            caption: '赤い まる 5こ、青い 三角 3こ、黄色い 四角 4こ' } },
        { title: 'ひょうに あらわす',
          body: '数えた ことを ひょうに 書くと、どれが 何こか 一目で 分かります。りんごが 8人、みかんが 6人、ぶどうが 5人、ももが 3人です。',
          visual: { type: 'hyou', mode: 'table', title: 'すきな くだもの', unit: '人',
            items: [
              { label: 'りんご', count: 8, color: '#e05252' },
              { label: 'みかん', count: 6, color: '#4a90d9' },
              { label: 'ぶどう', count: 5, color: '#e8b93c' },
              { label: 'もも', count: 3, color: '#58a65c' }
            ] } },
        { title: '○グラフで くらべる',
          body: '○グラフでは、○1つが 1人を あらわします。○の れつが 長いほど 多く、りんごは ももより 8－3＝5人 多いです。',
          visual: { type: 'hyou', mode: 'graph', title: 'すきな くだもの', unit: '人',
            items: [
              { label: 'りんご', count: 8, color: '#e05252' },
              { label: 'みかん', count: 6, color: '#4a90d9' },
              { label: 'ぶどう', count: 5, color: '#e8b93c' },
              { label: 'もも', count: 3, color: '#58a65c' }
            ],
            caption: 'いちばん 多いのは りんご、いちばん 少ないのは もも' } }
      ],
      mondai: { make: makeSansu01 },
      machigai: [
        { id: 'kazoemachigai', when: '分類して数えるときに数えまちがえる', hint: '同じ なかまの ものを、1つずつ 数えましょう。' },
        { id: 'hyou-yomi', when: 'ひょう・グラフの行を読みちがえる', hint: '聞かれて いる ところの 数や ○を 見ましょう。' },
        { id: 'chigai-tashizan', when: 'ちがいをたし算で求める', hint: 'ちがいは ひき算で もとめます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-02', subject: 'sansu', order: 2, name: 'たし算と ひき算', ready: true,
      youryou: ['算A⑵ア（ア）', '算A⑵イ（ア）'],
      learn: '2けたの 数と 1けたの 数の たし算・ひき算の 暗算、計算の 工夫',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: 'さくらんぼ計算（たし算）',
          body: '47＋8は、8を 3と 5に 分けます。47＋3＝50に してから、50＋5＝55です。',
          scene: 'scene-sakuranbo', visual: { type: 'sakuranbo', a: 47, b: 8, split: [3, 5] } },
        { title: 'さくらんぼ計算（ひき算）',
          body: '53－9は、9を 3と 6に 分けます。53－3＝50に してから、50－6＝44です。',
          visual: { type: 'sakuranbo', a: 53, b: 9, split: [3, 6], sub: true } },
        { title: 'きりの よい 数に する くふう',
          body: '99＋25は、100＋25＝125と 考えて、1を ひいて 124です。きりの よい 数に 近い ときに つかえます。',
          visual: { type: 'blocks', text: '99 ＋ 25 → 100 ＋ 25 ＝ 125 → 125 － 1 ＝ 124' } }
      ],
      mondai: { make: makeSansu02 },
      machigai: [
        { id: 'kuriagari-wasure', when: '答えが10小さい', hint: 'くり上がりの10をわすれていないかな。' },
        { id: 'kurisagari-wasure', when: '答えが10大きい', hint: 'くり下がりで十のくらいが1つへることをわすれていないかな。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'ひっさんモンスター', path: '../hissan-monster/' }]
    },
    { id: 'sansu-03', subject: 'sansu', order: 3, name: '時こくと 時間', ready: true,
      youryou: ['算C⑵ア（ア）', '算C⑵イ（ア）'],
      learn: '時計を 読む、○分あと・○分まえ、1日＝24時間、ごぜん・ごご',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: 'みじかい はりと ながい はり',
          body: 'みじかい はりは 何時、ながい はりは 何分を あらわします。ながい はりが 1目もり すすむと 1分です。',
          scene: 'scene-clock', visual: { type: 'clock', h: 3, m: 20 } },
        { title: 'ながい はりの 読み方',
          body: 'ながい はりは 12から 数えます。数字の 1つ分は 5分です。4の ところは 20分、7の ところは 35分です。',
          visual: { type: 'clock', h: 7, m: 35 } },
        { title: '○分あとと 1日の 時間',
          body: '9時40分の 30分あとは 10時10分です。60分で 1時間、1日は 24時間です。お昼より まえが ごぜん、あとが ごごです。',
          visual: { type: 'clock', h: 10, m: 10, fromH: 9, fromM: 40, caption: '9時40分 → 30分あと → 10時10分' } }
      ],
      mondai: { make: makeSansu03 },
      machigai: [
        { id: 'hari-gyaku', when: '長針と短針をはんたいに読む', hint: 'みじかい はりが 何時、ながい はりが 何分です。' },
        { id: 'suji-sono-mama', when: '長針の数字をそのまま分にする', hint: '数字の1つ分は5分です。' },
        { id: 'ji-kawaranai', when: '分が60をこえても時を変えない', hint: '60分で1時間になります。' }
      ],
      tashikame: { count: 5, goukaku: 4 }
    },
    { id: 'sansu-04', subject: 'sansu', order: 4, name: '長さ', ready: true,
      youryou: ['算C⑴ア（ア）', '算C⑴ア（イ）', '算C⑴イ（ア）'],
      learn: 'cm・mm、ものさしで はかる、直線、長さの 計算',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: 'ものさしで はかる',
          body: 'ものさしの 0の 目もりに、はかるものの はしを あわせます。太い 線の 目もりが cmです。',
          scene: 'scene-ruler', visual: { type: 'ruler', startMm: 0, lenMm: 80, maxCm: 15, label: 'リボン' } },
        { title: 'cmと mm',
          body: '1cmは 10mmです。小さい 目もり1つが 1mmです。7cm3mmは 73mmと 同じ 長さです。',
          visual: { type: 'ruler', startMm: 0, lenMm: 73, maxCm: 15, label: 'リボン' } },
        { title: '直線と 長さの 計算',
          body: '2つの 点を つなぐ まっすぐな 線を 直線と いいます。長さは cmは cm、mmは mmで 計算します。',
          visual: { type: 'blocks', text: '12cm5mm ＋ 8cm ＝ 20cm5mm' } }
      ],
      mondai: { make: withTool(makeSansu04, lenTool) },
      machigai: [
        { id: 'hashi-yomu', when: 'はしの目もりをそのまま読む', hint: 'はじめの目もりの分をひきましょう。' },
        { id: 'tani-henkan', when: 'cmとmmの換算で10倍をわすれる', hint: '1cmは10mmです。' },
        { id: 'tani-majiri', when: 'たんいをそろえずに計算する', hint: 'cmはcm、mmはmmで計算しましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 }
    },
    { id: 'sansu-05', subject: 'sansu', order: 5, name: 'たし算と ひき算の ひっ算(1)', ready: true,
      youryou: ['算A⑵ア（ア）'],
      learn: '2けたの ひっ算、くり上がり・くり下がり、答えの たしかめ',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: 'くらいを そろえて 書く',
          body: '十の くらいは 十の くらい、一の くらいは 一の くらいに そろえて 書きます。計算は 一の くらいから します。',
          scene: 'scene-hissan1', visual: { type: 'hissan', a: 34, b: 25, op: '＋', answer: 59, labels: true } },
        { title: 'くり上がりの ひっ算',
          body: '47＋38は、一の くらいが 7＋8＝15です。5を 書いて、小さい 1を 十の くらいに くり上げます。十の くらいは 4＋3＋1＝8で、答えは 85です。',
          visual: { type: 'hissan', a: 47, b: 38, op: '＋', answer: 85, marks: true } },
        { title: 'くり下がりの ひっ算と たしかめ',
          body: '72－38は、2から 8は ひけないので、十の くらいから 1つ かりて 12－8＝4です。十の くらいは 7が 6に なって 6－3＝3、答えは 34です。たしかめは 34＋38＝72です。',
          visual: { type: 'hissan', a: 72, b: 38, op: '－', answer: 34, marks: true } }
      ],
      mondai: { make: makeSansu05 },
      machigai: [
        { id: 'kuriagari-wasure', when: 'くり上がりの小さい1をたしわすれる', hint: '小さい1を十のくらいにたしましょう。' },
        { id: 'kurisagari-herashi-wasure', when: 'かりたくらいをへらしわすれる', hint: 'かりたくらいは1つへります。' },
        { id: 'kurai-zure', when: 'くらいがずれる', hint: 'くらいをそろえて書きましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'ひっさんモンスター', path: '../hissan-monster/' }] },
    { id: 'sansu-06', subject: 'sansu', order: 6, name: '100を こえる 数', ready: true,
      youryou: ['算A⑴ア（イ）', '算A⑴ア（ウ）'],
      learn: '1000までの 数、くらい取り、10・100の まとまり、大小',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: '100の まとまり',
          body: '10が 10こ あつまると 100に なります。325は、100が 3こ、10が 2こ、1が 5こ あつまった 数です。',
          scene: 'scene-kazu100', visual: { type: 'placevalue', n: 325, places: 3 } },
        { title: 'くらいと 数字',
          body: '右から 一の くらい、十の くらい、百の くらいです。305の 0は、十の くらいに 何も ないことを あらわします。',
          visual: { type: 'placevalue', n: 305, places: 3, mark: 1 } },
        { title: '数直線と 大小',
          body: '数直線は 右へ 行くほど 大きく なります。大小は 大きい くらいから くらべます。472は 427より 大きい 数です。',
          visual: { type: 'numberline', min: 0, step: 100, mark: 6, showMark: true } }
      ],
      mondai: { make: withTool(makeSansu06, kazuTool(false)) },
      machigai: [
        { id: 'zero-wasure', when: '0を書かない', hint: '0はそのくらいに何もないことをあらわします。' },
        { id: 'kurai-yomi', when: 'くらいを読みまちがえる', hint: '右から一のくらい、十のくらい、百のくらいです。' },
        { id: 'matomari-kazoemachigai', when: '10・100のまとまりを数えまちがえる', hint: 'まとまりずつ数えましょう。' },
        { id: 'fugou-muki', when: '大小のしるしの向きをまちがえる', hint: '口がひらいているほうが大きい数です。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-07', subject: 'sansu', order: 7, name: 'かさ', ready: true,
      youryou: ['算C⑴ア（ア）', '算C⑴ア（イ）', '算C⑴イ（ア）'],
      learn: 'L・dL・mL、たんいの かえ方、かさの 計算、多い・少ない',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: 'Lと dL',
          body: 'かさは Lや dLで あらわします。1Lは 10dLです。ますの 目もりは、水の 上の 線に あう ところを 読みます。',
          scene: 'scene-kasa', visual: { type: 'kasa', containers: [{ label: '水', ml: 700, maxMl: 1000, unit: 'dL', stepMl: 100 }] } },
        { title: 'mLも あるよ',
          body: '1Lは 1000mL、1dLは 100mLです。ペットボトル 1本は 500mLくらい、コップ 1ぱいは 2dLくらいです。',
          visual: { type: 'kasa', containers: [{ label: '水', ml: 500, maxMl: 1000, unit: 'mL', stepMl: 100 }] } },
        { title: 'かさの 計算',
          body: 'かさの 計算は、たんいを そろえて します。8dL＋5dL＝13dLで、10dLは 1Lなので 1L3dLです。',
          visual: { type: 'blocks', text: '8dL ＋ 5dL ＝ 13dL ＝ 1L3dL' } }
      ],
      mondai: { make: makeSansu07 },
      machigai: [
        { id: 'memori-yomi', when: 'ますの目もりを1つ読みちがえる', hint: '水の上の線にあう目もりを見ましょう。' },
        { id: 'tani-henkan', when: 'L・dL・mLの換算で0の数をまちがえる', hint: '1Lは10dL、1dLは100mLです。' },
        { id: 'tani-majiri', when: 'たんいをそろえずに計算する', hint: 'たんいをそろえてdLどうしで計算しましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'かさ はかせ', path: '../mizu-kasa/' }] },
    { id: 'sansu-08', subject: 'sansu', order: 8, name: 'たし算と ひき算の ひっ算(2)', ready: true,
      youryou: ['算A⑵ア（イ）'],
      learn: '3けたに なる ひっ算、百の くらいへの くり上がり',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: '答えが 3けたに なる たし算',
          body: '86＋57は、一の くらいが 6＋7＝13で 小さい 1を くり上げます。十の くらいは 8＋5＋1＝14で、4を 書いて 小さい 1を 百の くらいへ くり上げます。答えは 143です。',
          scene: 'scene-hissan2', visual: { type: 'hissan', a: 86, b: 57, op: '＋', answer: 143, marks: true } },
        { title: '3けたと 2けたの くらいそろえ',
          body: '135＋48では、48の 4は 十の くらい、8は 一の くらいに 書きます。百の くらい、十の くらい、一の くらいを そろえるのが 大切です。',
          visual: { type: 'hissan', a: 135, b: 48, op: '＋', answer: 183, marks: true, labels: true } },
        { title: '0から かりる ひき算と たしかめ',
          body: '100－58は、一の くらいも 十の くらいも 0なので、百の くらいから かりて きます。10－8＝2、9－5＝4で、答えは 42です。たしかめは 42＋58＝100です。',
          visual: { type: 'hissan', a: 100, b: 58, op: '－', answer: 42, marks: true } }
      ],
      mondai: { make: makeSansu08 },
      machigai: [
        { id: 'hyaku-kuriagari-wasure', when: '百のくらいへのくり上がりをわすれる', hint: '十のくらいが10をこえたら小さい1を百のくらいへくり上げます。' },
        { id: 'kurisagari-herashi-wasure', when: 'かりたくらいをへらしわすれる', hint: 'かりたくらいは1つへります。' },
        { id: 'kurai-zure', when: 'くらいがずれる', hint: 'くらいをそろえて書きましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'ひっさんモンスター', path: '../hissan-monster/' }] },
    { id: 'sansu-09', subject: 'sansu', order: 9, name: 'しきと 計算', ready: true,
      youryou: ['算A⑵ア（ウ）', '算A⑵ア（エ）'],
      learn: '（　）を つかった しき、たし算の きまり、たし算と ひき算の かんけい',
      kyoukasho: { name: 'わくわく算数 2上', page: null },
      wakaru: [
        { title: '（　）の中を 先に 計算',
          body: '（5＋3）＋2は、まず（　）の中の 5＋3＝8を 計算して、8＋2＝10です。50－（20＋10）も、まず 20＋10＝30を 計算して、50－30＝20です。',
          scene: 'scene-shiki',
          visual: { type: 'dotgroups', groups: [{ n: 5, color: '#e05252' }, { n: 3, color: '#4a90d9' }, { n: 2, color: '#58a65c' }],
            ops: ['＋', '＋'], bracket: [0, 1], caption: '（5＋3）＋2＝10' } },
        { title: 'たし算の きまりと くふう',
          body: 'たし算は、数を 入れかえても、どこを 先に たしても 答えは 同じです。47＋38＋53は、47＋53＝100を 先に 作ると、100＋38＝138と かんたんに 計算できます。',
          visual: { type: 'blocks', text: '47 ＋ 38 ＋ 53 →（47 ＋ 53）＋ 38 ＝ 138' } },
        { title: 'たし算と ひき算の かんけい',
          body: '38＋25＝63と 分かると、63－38＝25、63－25＝38も 分かります。たし算の 答えから 1つの 数を ひくと、もう 1つの 数に なります。',
          visual: { type: 'blocks', text: '38 ＋ 25 ＝ 63 → 63 － 38 ＝ 25' } }
      ],
      mondai: { make: makeSansu09 },
      machigai: [
        { id: 'kakko-ato', when: '（　）の中を後で計算する', hint: '（　）の中を先に計算しましょう。' },
        { id: 'irekae-dekinai', when: '入れかえると答えが変わると思う', hint: 'たし算は入れかえても答えは同じです。' },
        { id: 'gyaku-keisan', when: 'はじめの数を求めるときに足してしまう', hint: '答えから、ふえた分をひいて考えましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-10', subject: 'sansu', order: 10, name: 'かけ算(1)', ready: true,
      youryou: ['算A⑶ア（ア）', '算A⑶ア（イ）', '算A⑶ア（エ）', '算A⑶イ（イ）'],
      learn: 'かけ算の いみ（1つ分×いくつ分）、2・5・3・4の だん、読み方',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '1つ分×いくつ分',
          body: 'クッキーが 1はこに 3こずつ、4はこ あります。1つ分は 3こ、いくつ分は 4つ分です。ぜんぶの 数は 3×4と 書いて、「3かける4」と 読みます。',
          scene: 'scene-kakezan1',
          visual: { type: 'dotgroups',
            groups: [{ n: 3, color: '#e05252' }, { n: 3, color: '#e05252' },
                     { n: 3, color: '#e05252' }, { n: 3, color: '#e05252' }],
            ops: ['', '', ''], caption: '3こずつ 4つ分 → 3×4＝12' } },
        { title: '2・5・3・4の だん',
          body: '2の だんは 2ずつ、5の だんは 5ずつ ふえます。3の だんと 4の だんも、同じ 数ずつ ふえます。',
          visual: { type: 'kukutable', markA: 5, markB: 4, row: 5, caption: '5×4＝20' } },
        { title: '読み方と たし算との かんけい',
          body: '3×4は「さんしじゅうに」と 読みます。3×4は、3を 4回 たした 数で、3＋3＋3＋3＝12です。九九は、声に 出して おぼえましょう。',
          visual: { type: 'blocks', text: '3×4＝3＋3＋3＋3＝12' } }
      ],
      mondai: { make: withTool(makeSansu10, kakeTool) },
      machigai: [
        { id: 'junban-gyaku', when: '1つ分といくつ分の順を逆にする', hint: '1つ分×いくつ分のじゅんに書きましょう。' },
        { id: 'tashizan-ni-suru', when: 'かけ算をたし算にする', hint: '同じ数ずつのまとまりはかけ算です。' },
        { id: 'dan-1zureru', when: '九九の答えが1つ分ずれる', hint: 'だんを声に出してたしかめましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-11', subject: 'sansu', order: 11, name: 'かけ算(2)', ready: true,
      youryou: ['算A⑶ア（エ）'],
      learn: '6・7・8・9・1の だん、九九の ひょう、かける数が 1の とき',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '6・7・8・9の だん',
          body: '6の だんは 6ずつ、7の だんは 7ずつ ふえます。8の だん、9の だんも 同じです。答えは 九九の ひょうでも たしかめられます。',
          scene: 'scene-kakezan2',
          visual: { type: 'array', rows: 4, cols: 7, caption: '7こずつ 4つ分 → 7×4＝28' } },
        { title: '九九の ひょう',
          body: '左の 数と 上の 数が 交わる ところが 答えです。8×7は、左の 8と 上の 7が 交わる ところで 56です。',
          visual: { type: 'kukutable', markA: 8, markB: 7, caption: '8×7＝56' } },
        { title: '1の だんと かける数が 1',
          body: '1×6＝6、6×1＝6です。どんな 数に 1を かけても、答えは その 数に なります。',
          visual: { type: 'kukutable', markA: 1, markB: 6, mark2A: 6, mark2B: 1, row: 1,
            caption: '1×6＝6、6×1＝6' } }
      ],
      mondai: { make: withTool(makeSansu11, kakeTool) },
      machigai: [
        { id: 'dan-1zureru', when: '九九の答えが1つ分ずれる', hint: 'だんを声に出してたしかめましょう。' },
        { id: 'hyou-yomi', when: '九九のひょうの行と列を読みちがえる', hint: '左の数と上の数が交わるところを見ましょう。' },
        { id: 'ichi-kakeru', when: '1をかけると答えが1や0になると思う', hint: '1をかけても答えはその数になります。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-12', subject: 'sansu', order: 12, name: '三角形と 四角形', ready: true,
      youryou: ['算B⑴ア（ア）', '算B⑴ア（イ）', '算B⑴イ（ア）'],
      learn: 'へん・ちょうてん・直角、正方形・長方形・直角三角形、しきつめ',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '三角形と 四角形',
          body: '3つの 直線で かこまれた 形を 三角形、4つの 直線で かこまれた 形を 四角形と いいます。直線を へん、かどの 点を ちょうてんと いいます。',
          scene: 'scene-sankaku',
          visual: { type: 'shapes', items: [
            { pts: [[0, 0], [4, 0], [1.5, 3]], label: '三角形', color: '#bcd7f5', vertexDots: true },
            { pts: [[0, 0], [5, 0], [4, 3], [1, 4]], label: '四角形', color: '#ffe1a8', vertexDots: true }
          ], caption: 'へんと ちょうてんは、三角形が 3つずつ、四角形が 4つずつ' } },
        { title: '直角と、正方形・長方形・直角三角形',
          body: '三角じょうぎの かどと 同じ 大きさの かどを 直角と いいます。正方形は かどが ぜんぶ 直角で へんの 長さが ぜんぶ 同じ、長方形は かどが ぜんぶ 直角で むかいあう へんが 同じ 長さです。直角が 1つ ある 三角形を 直角三角形と いいます。',
          visual: { type: 'shapes', items: [
            { pts: [[0, 0], [3.4, 0], [3.4, 3.4], [0, 3.4]], label: '正方形', color: '#bcd7f5', rightMarks: 'auto' },
            { pts: [[0, 0], [5, 0], [5, 3], [0, 3]], label: '長方形', color: '#ffe1a8', rightMarks: 'auto' },
            { pts: [[0, 0], [4, 0], [0, 3]], label: '直角三角形', color: '#bfe3c6', rightMarks: 'auto' }
          ], caption: '小さい 四角の しるしが 直角の しるし' } },
        { title: 'しきつめと 分ける',
          body: '正方形や 長方形、直角三角形は、すきまなく しきつめられます。長方形を ななめに 分けると、直角三角形が 2つ できます。',
          visual: { type: 'tile', pattern: 'rtri', cols: 3, rows: 2,
            caption: '直角三角形を しきつめた ところ' } }
      ],
      mondai: { make: makeSansu12 },
      machigai: [
        { id: 'hen-kazoemachigai', when: 'へんやちょうてんを数えまちがえる', hint: 'まわりをぐるっと数えましょう。' },
        { id: 'chokkaku-mitsuke', when: '直角でないかどを直角と思う', hint: '三角じょうぎの直角をあてたつもりで見ましょう。' },
        { id: 'seihoukei-chouhoukei', when: '正方形と長方形を取りちがえる', hint: 'へんの長さがぜんぶ同じなら正方形です。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-13', subject: 'sansu', order: 13, name: 'かけ算の きまり', ready: true,
      youryou: ['算A⑶ア（ウ）', '算A⑶ア（オ）', '算A⑶イ（ア）'],
      learn: '九九の ひょう、かける数が 1ふえると、入れかえ、2けた×1けたの 考え方',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '九九の ひょう',
          body: '九九の ひょうには、かけ算の 答えが ならんで います。6×7は、左の 6と 上の 7が 交わる ところを 見て、42です。',
          scene: 'scene-kakezan-kimari',
          visual: { type: 'kukutable', markA: 6, markB: 7, caption: '6×7＝42' } },
        { title: 'かける数が 1ふえると',
          body: '6×7＝42、6×8＝48です。かける数が 1ふえると、答えは 6ふえます。1へると、答えは 6へります。',
          visual: { type: 'array', rows: 8, cols: 6, extraRow: true,
            caption: '6×8＝48（赤い 1れつが ふえた分）' } },
        { title: '入れかえと 分けて 計算',
          body: 'かけ算は、数を 入れかえても 答えは 同じです。6×7＝7×6です。12×3は 10×3と 2×3に 分けて、30＋6＝36と 計算できます。',
          visual: { type: 'array', rows: 3, cols: 12, splitCol: 10,
            caption: '12×3＝10×3＋2×3＝36' } }
      ],
      mondai: { make: withTool(makeSansu13, kake13Tool) },
      machigai: [
        { id: 'hyou-yomi', when: '九九のひょうの行と列を読みちがえる', hint: '左の数と上の数が交わるところを見ましょう。' },
        { id: 'fueru-1', when: 'かける数が1ふえると答えも1ふえると思う', hint: '答えはかけられる数の分だけふえます。' },
        { id: 'wakete-kakewasure', when: '分けたあとの分にかけ忘れる', hint: '分けた分にも、どちらにもかけましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-14', subject: 'sansu', order: 14, name: '100cmを こえる 長さ', ready: true,
      youryou: ['算C⑴ア（ア）', '算C⑴ア（イ）', '算C⑴イ（ア）'],
      learn: 'm、1m＝100cm、長さの 計算、長さの 見当',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '100cmは 1m',
          body: '100cmを 1mと いいます。長い ものは まきじゃくで はかります。ドアの 高さは 2mくらいです。',
          scene: 'scene-nagasa-m', visual: { type: 'tape', cm: 180, maxCm: 300, label: 'はかるもの', showValue: true } },
        { title: 'mと cmの かえ方',
          body: '1m25cmは 125cmです。125cmは 1m25cmと 同じ 長さです。100cmで 1mに なります。',
          visual: { type: 'tape', cm: 125, maxCm: 300, label: 'テープ', showValue: true } },
        { title: '長さの 計算と 見当',
          body: '長さの 計算は mは m、cmは cmで します。1m80cm＋50cmは 2m30cmです。1mは りょう手を ひろげた 長さに 近いです。',
          visual: { type: 'obi', parts: [{ cm: 180, label: '1m80cm' }, { cm: 50, label: '50cm' }], total: '2m30cm' } }
      ],
      mondai: { make: withTool(makeSansu14, mTool) },
      machigai: [
        { id: 'memori-yomi', when: 'まきじゃくの目もりを読みちがえる', hint: '1mの目もりから数えましょう。小さい目もり1つは10cmです。' },
        { id: 'tani-henkan', when: 'mとcmの換算で0の数をまちがえる', hint: '1mは100cmです。' },
        { id: 'tani-majiri', when: 'たんいをそろえずに計算する', hint: 'mはm、cmはcmで計算しましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-15', subject: 'sansu', order: 15, name: '1000を こえる 数', ready: true,
      youryou: ['算A⑴ア（イ）', '算A⑴ア（ウ）', '算A⑴ア（エ）'],
      learn: '4けたの 数、10000、数直線、100の まとまり',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '千の くらい',
          body: '100が 10こ あつまると 1000に なります。3250は、1000が 3こ、100が 2こ、10が 5こ あつまった 数です。',
          scene: 'scene-kazu1000', visual: { type: 'placevalue', n: 3250, places: 4 } },
        { title: '100の まとまりで 見る',
          body: '2500は 100の まとまりが 25こ分です。1000が 10こ あつまると 10000に なり、「一万」と 読みます。',
          visual: { type: 'placevalue', n: 10000, places: 5 } },
        { title: '数直線と 大小',
          body: '数直線は 右へ 行くほど 大きく なります。大小は 千の くらいから くらべます。4720は 4270より 大きい 数です。',
          visual: { type: 'numberline', min: 0, step: 1000, mark: 7, showMark: true } }
      ],
      mondai: { make: withTool(makeSansu15, kazuTool(true)) },
      machigai: [
        { id: 'zero-wasure', when: '0を書かない', hint: '0はそのくらいに何もないことをあらわします。' },
        { id: 'kurai-yomi', when: 'くらいを読みまちがえる', hint: '右から一のくらい、十のくらい、百のくらい、千のくらいです。' },
        { id: 'matomari-kazoemachigai', when: '100・1000のまとまりを数えまちがえる', hint: 'まとまりずつ数えましょう。' },
        { id: 'fugou-muki', when: '大小のしるしの向きをまちがえる', hint: '口がひらいているほうが大きい数です。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-16', subject: 'sansu', order: 16, name: 'はこの 形', ready: true,
      youryou: ['算B⑴ア（ウ）', '算B⑴イ（ア）'],
      learn: 'めん・へん・ちょうてんの 数、むかいあうめん、てんかい図と 組み立て',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: 'めん・へん・ちょうてん',
          body: 'はこの たいらな ところを めん、めんと めんが 出あう 線を へん、かどの 点を ちょうてんと いいます。はこには めんが 6つ、へんが 12本、ちょうてんが 8つ あります。',
          scene: 'scene-hako',
          visual: { type: 'box', w: 5, h: 4, d: 3, markFace: 'front', markEdge: 1, markVertex: 2,
            caption: '赤い めん・赤い へん・赤い ちょうてん。点線は かくれた へん' } },
        { title: 'むかいあう めんと めんの 形',
          body: 'むかいあう めんは、同じ 形・同じ 大きさです。さいころの ような はこは めんが ぜんぶ 正方形で、ながい はこは 長方形の めんが あります。',
          visual: { type: 'boxes', items: [
            { w: 4, h: 4, d: 4, label: 'めんは ぜんぶ 正方形' },
            { w: 6, h: 3, d: 4, label: 'めんは 長方形' }
          ], caption: 'むかいあう めんは 同じ 形・同じ 大きさ' } },
        { title: 'てんかい図',
          body: 'はこを ひらいて たいらに した 図を てんかい図と いいます。てんかい図では、むかいあう めんは 1つ とんだ ところに あります。',
          visual: { type: 'net', cells: boxNetCells(4, 3, 3, {
              front: { color: '#f28ba8' }, back: { color: '#f28ba8' },
              top: { color: '#7fb3e8' }, bottom: { color: '#7fb3e8' },
              left: { color: '#ffd166' }, right: { color: '#ffd166' }
            }), caption: '同じ 色どうしが むかいあう めん' } }
      ],
      mondai: { make: makeSansu16 },
      machigai: [
        { id: 'mieru-dake', when: '見えるめん・へんだけ数える', hint: 'かくれためんや点線のへんも数えましょう。' },
        { id: 'mukaiau-men', when: 'むかいあうめんを取りちがえる', hint: 'むかいあうめんは同じ形・同じ大きさです。' },
        { id: 'tenkai-kasanaru', when: 'めんがかさなるてんかい図をえらぶ', hint: '頭の中でおって、めんがかさならないか見ましょう。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'sansu-17', subject: 'sansu', order: 17, name: '分数', ready: true,
      youryou: ['算A⑴ア（カ）'],
      learn: '1/2・1/4・1/3、同じ 大きさに 分ける、もとの 大きさ',
      kyoukasho: { name: 'わくわく算数 2下', page: null },
      wakaru: [
        { title: '同じ 大きさに 2つに 分ける',
          body: 'まるい ケーキを 同じ 大きさに 2つに 分けた 1つ分を、1/2（にぶんのいち）と いいます。同じ 大きさに 分ける ことが 大切です。',
          scene: 'scene-bunsu',
          visual: { type: 'bunsu', items: [{ shape: 'circle', denom: 2, numer: 1, label: '1/2' }] } },
        { title: '1/3と 1/4',
          body: '同じ 大きさに 3つに 分けた 1つ分が 1/3、4つに 分けた 1つ分が 1/4です。下の 数は 分けた 数、上の 数は その うちの いくつ{分|ぶん}かを あらわします。',
          visual: { type: 'bunsu', items: [
            { shape: 'rect', denom: 3, numer: 1, label: '1/3' },
            { shape: 'rect', denom: 4, numer: 1, label: '1/4' }
          ] } },
        { title: '同じ 大きさと もとの 大きさ',
          body: '1/4の 2つ分は 1/2と 同じ 大きさです。テープの 1/3が 4cmなら、もとの 長さは 4cmが 3つ分で 12cmです。',
          visual: { type: 'bunsu', items: [
            { shape: 'rect', denom: 4, numer: 2, label: '1/4の 2つ分' },
            { shape: 'rect', denom: 2, numer: 1, label: '1/2' }
          ], caption: '1/4の 2つ分と 1/2は 同じ 大きさ' } }
      ],
      mondai: { make: makeSansu17 },
      machigai: [
        { id: 'tou-bun-de-nai', when: '同じ大きさに分けていないのに分数と言う', hint: '分数と いえるのは、同じ 大きさに 分けた ときだけです。' },
        { id: 'ue-shita-gyaku', when: '上の数と下の数を逆にする', hint: '下の 数は 分けた 数、上の 数は その うちの いくつ{分|ぶん}かです。' },
        { id: 'moto-wasure', when: 'もとの大きさを求めるときに1つ分だけ答える', hint: 'もとは、1つ分が 分けた 数だけ あつまった 大きさです。' }
      ],
      tashikame: { count: 5, goukaku: 4 } }
  ];
  UNITS.forEach(function (u) {
    if (!u.tashikame) u.tashikame = { count: 5, goukaku: 4 };
    if (!u.machigai) u.machigai = [];
    if (!u.links) u.links = [];
  });
  g.MarugotoSansu = UNITS;
  /* 国語の 数の 選択肢でも 使う */
  g.MarugotoChoice = { balancedWrongs: balancedWrongs, choiceValue: choiceValue, isHub: isHub,
    uniqChoices: uniqChoices, uniqStrChoices: uniqStrChoices };
})(typeof globalThis !== 'undefined' ? globalThis : this);
