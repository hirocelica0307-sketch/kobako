/* ==========================================================================
   所見メモ作成 ─ 校正エンジン
   --------------------------------------------------------------------------
   画面（index.html）とテスト（tests/*.test.js）の両方から使う、画面に依存しない部分。
     ・字数の数え方と範囲
     ・校正（checkText）とハイライト
     ・クラス内の似ている所見さがし
     ・Claude の出力の読み取り
   ルールは rules/shoken-rules.js、学習指導要領は rules/course-of-study.js にあります。

   使い方：  const E = ShokenEngine.create(window.SHOKEN_RULES, window.COURSE_OF_STUDY);
   ========================================================================== */
(function (root) {
  'use strict';

  /* 「 」の中身を伏せるときに使う文字（どのルールにも当たらない私用領域の文字） */
  var MASK = '';

  function create(R, CS) {
    var reCache = new Map();

    function reOf(src) {
      if (reCache.has(src)) { var c = reCache.get(src); c.lastIndex = 0; return c; }
      var re = null;
      try { re = new RegExp(src, 'g'); } catch (e) { re = null; }  // 後読み未対応ブラウザ向けの保険
      reCache.set(src, re);
      return re;
    }
    function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

    function scan(text, pattern, make) {
      var re = reOf(pattern);
      if (!re) return [];
      re.lastIndex = 0;
      var out = [], m, guard = 0;
      while ((m = re.exec(text)) && guard++ < 500) {
        if (m[0] === '') { re.lastIndex++; continue; }
        out.push(Object.assign({ index: m.index, length: m[0].length, hit: m[0] }, make(m)));
      }
      return out;
    }

    /* ---------- 字数 ---------- */
    function countChars(t) { return Array.from((t || '').replace(/\r?\n/g, '').trim()).length; }
    function lenRange(typeKey) {
      var t = R.types[typeKey];
      var tol = t.tolerance != null ? t.tolerance : 0.12;
      return {
        min: (typeof t.min === 'number') ? t.min : Math.round(t.target * (1 - tol)),
        max: (typeof t.max === 'number') ? t.max : Math.round(t.target * (1 + tol)),
        target: t.target
      };
    }

    /* ---------- 「 」の中を伏せる ----------
       長さは変えないので、伏せた文で見つけた位置はそのまま元の文の位置になる。
       かっこ自体は残す。入れ子（「…『…』…」）にも対応する。 */
    function maskQuotes(text) {
      var Q = R.quote || { open: '「『', close: '」』' };
      var out = '', depth = 0;
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (Q.open.indexOf(ch) >= 0) { depth++; out += ch; continue; }
        if (Q.close.indexOf(ch) >= 0 && depth > 0) { depth--; out += ch; continue; }
        out += depth > 0 ? MASK : ch;
      }
      return out;
    }
    function skipInQuote(kind) {
      var s = (R.quote && R.quote.skip) || [];
      return s.indexOf(kind) >= 0;
    }

    /* 所見の書き出し「〇〇科「単元名」では、」を見分ける。2番目の（ ）が単元名 */
    var openingRe = null;
    if (R.shokenOpening) {
      var subjAlt = R.subjects.list.slice().sort(function (a, b) { return b.length - a.length; }).map(escRe).join('|');
      var afterAlt = (R.shokenOpening.after || ['では、']).slice().sort(function (a, b) { return b.length - a.length; }).map(escRe).join('|');
      openingRe = new RegExp('^(' + subjAlt + ')「([^「」]{1,30})」(?:' + afterAlt + ')');
    }

    /* ---------- 学年段階 ---------- */
    function stageOf(grade) { return CS ? (CS.stageOf[String(grade)] || '中') : '中'; }

    /* ======================================================================
       校正
       1つの指摘 = {level, kind, msg, ng, ok, index, length, hit, fixable}
       ctx = { stage:'低'|'中'|'高', others:[{label, text}],
               lifeHints:[その子の生活・行事のメモに出てくる語], names:[名簿の名前],
               memoUnits:[その子の教科のメモにある単元名] }
       ====================================================================== */
    function checkText(text, typeKey, ctx) {
      ctx = ctx || {};
      var issues = [];
      if (!text || !text.trim()) return issues;
      var masked = maskQuotes(text);
      var src = function (kind) { return skipInQuote(kind) ? masked : text; };

      /* --- 字数 --- */
      var n = countChars(text), rg = lenRange(typeKey);
      if (n > rg.max) issues.push({ level: 'error', kind: '字数', msg: n + '字です。' + R.types[typeKey].label + 'は' + rg.target + '字程度（' + rg.min + '〜' + rg.max + '字）に収めます。' });
      else if (n < rg.min) issues.push({ level: 'warn', kind: '字数', msg: n + '字です。' + rg.target + '字程度（' + rg.min + '〜' + rg.max + '字）まで書き足します。' });

      /* --- 個人情報：氏名らしい表記（かっこの中も見る） --- */
      var pv = R.privacy;
      scan(text, pv.honorific.re, function (m) { return { level: 'error', kind: '個人情報', msg: pv.honorific.msg, ng: m[0], ok: '（削る）' }; })
        .filter(function (i) {
          /* 「〜さん」の部分が許可語（たくさん・お父さん など）で終わっていれば OK */
          var end = i.index + i.length;
          return !pv.honorific.allow.some(function (a) {
            return end - a.length >= 0 && text.slice(end - a.length, end) === a;
          });
        })
        .forEach(function (i) { issues.push(i); });

      /* --- 個人情報：名簿に入れた名前 --- */
      (ctx.names || []).forEach(function (nm) {
        scan(text, escRe(nm), function () { return { level: 'error', kind: '個人情報', msg: pv.nameMsg || '名簿の名前が入っています。', ng: nm, ok: '（削る）' }; })
          .forEach(function (i) { issues.push(i); });
      });

      /* --- 個人情報：知らないカタカナ語（固有名詞の疑い） --- */
      scan(src('katakana'), '[ァ-ヴー]{2,}', function (m) {
        return { level: 'info', kind: '固有名詞', msg: '固有名詞（人名・大会名・商品名など）ではありませんか。所見には書きません。', ng: m[0], ok: '（一般的な言葉に）' };
      })
        .filter(function (i) { return !pv.katakanaAllow.some(function (w) { return w.indexOf(i.hit) >= 0 || i.hit.indexOf(w) >= 0; }); })
        .forEach(function (i) { issues.push(i); });

      /* --- 性格の記述 --- */
      R.personality.words.forEach(function (w) {
        scan(src('personality'), escRe(w), function () { return { level: R.personality.level, kind: '性格', msg: R.personality.msg, ng: w, ok: '（行動の事実で書く）' }; })
          .forEach(function (i) { issues.push(i); });
      });

      /* --- 曖昧・主観表現 --- */
      R.vague.forEach(function (v) {
        scan(src('vague'), v.re || escRe(v.ng), function () {
          return { level: v.level || 'warn', kind: '表現', msg: v.msg || ('「' + v.ng + '」は避けます。'), ng: v.ng, ok: v.ok };
        }).forEach(function (i) { issues.push(i); });
      });

      /* --- 教科名の「科」 --- */
      R.subjects.checks.forEach(function (c) {
        scan(src('subject'), c.re || escRe(c.ng), function () {
          return { level: c.level, kind: '教科名', msg: '教科名は「〜〜科」と表します。', ng: c.ng, ok: c.ok };
        }).forEach(function (i) { issues.push(i); });
      });

      /* --- 表記ルール --- */
      R.hyoki.forEach(function (h) {
        scan(src('hyoki'), h.re || escRe(h.ng), function () {
          return { level: h.level || 'warn', kind: '表記',
            msg: h.note ? ('「' + h.ok + '」と書きます。' + h.note) : ('「' + h.ok + '」と書きます。'),
            ng: h.ng, ok: h.ok };
        }).forEach(function (i) { issues.push(i); });
      });

      /* --- 文末（現在形 → 過去形） --- */
      for (var p = 0; p < R.sentenceEnd.patterns.length; p++) {
        var pat = R.sentenceEnd.patterns[p];
        var hits = scan(src('sentenceEnd'), escRe(pat.re), function () {
          return { level: R.sentenceEnd.level, kind: '文末', msg: R.sentenceEnd.msg, ng: pat.re, ok: pat.ok };
        });
        if (hits.length) { hits.forEach(function (i) { issues.push(i); }); break; }  // 最も具体的な1種だけ出す
      }

      /* --- 句読点・書式 --- */
      R.format.forEach(function (f) {
        scan(text, f.re, function (m) {
          return { level: f.level, kind: '書式', msg: f.msg, ng: m[0] === '　' ? '全角スペース' : (m[0].trim() || '先頭の空白'), ok: '' };
        }).forEach(function (i) { issues.push(i); });
      });

      /* --- かっこの中のかっこは『 』（完成版で直した表記） --- */
      (function () {
        var depth = 0;
        for (var qi = 0; qi < text.length; qi++) {
          var ch = text[qi];
          if (ch === '「') {
            if (depth >= 1) issues.push({ level: 'warn', kind: '表記', index: qi, length: 1, ng: '「「」の中の「「」',
              ok: '『』', msg: 'かっこの中のかっこは『 』にします（例：「ぎゅっとしたいわたしの『お友だち』」）。' });
            depth++;
          } else if (ch === '」' && depth > 0) depth--;
        }
      })();

      /* --- 数字表記 --- */
      R.numberFormat.rules.forEach(function (f) {
        scan(text, f.re, function (m) { return { level: f.level, kind: '数字', msg: f.msg, ng: m[0], ok: '' }; })
          .forEach(function (i) { issues.push(i); });
      });

      /* --- 所見の書き出しの形：「〇〇科「単元名」では、」 --- */
      if (typeKey === 'shoken' && R.shokenOpening && openingRe) {
        var SO = R.shokenOpening;
        var head = text.replace(/^[\s　]+/, '');
        var mo = head.match(openingRe);
        if (!mo) {
          var cut = head.search(/[、。]/);
          issues.push({ level: SO.level, kind: '書き出し', msg: SO.msg, index: text.length - head.length,
            length: cut > 0 ? cut : Math.min(head.length, 10) });
        } else if (ctx.memoUnits && ctx.memoUnits.length && ctx.memoUnits.indexOf(mo[2]) < 0) {
          issues.push({ level: 'info', kind: '書き出し', msg: SO.unitMsg.replace('{unit}', ctx.memoUnits.map(function (u) { return '「' + u + '」'; }).join('・')),
            index: text.indexOf('「'), length: mo[2].length + 2 });
        }
      }

      /* --- 文末が「ことができました」ばかりになっていないか（完成版では1つの所見で1〜2回） --- */
      if (typeKey === 'shoken') {
        var kd = (maskQuotes(text).match(/ことができました/g) || []).length;
        if (kd >= 3) issues.push({ level: 'info', kind: '文末', msg: '「ことができました」が' + kd + '回あります。1〜2回にして、ほかは「〜しました。」「〜身に付けました。」などで結ぶと読みやすくなります。' });
      }

      /* --- 素敵な言葉を詰め込みすぎていないか --- */
      if (typeKey === 'shoken' && R.sparkle) {
        var sw = sparkleIn(text);
        if (sw.length > (R.sparkle.perText || 2)) issues.push({ level: 'info', kind: '言葉', msg: '素敵な言葉（' + sw.join('・') + '）が' + sw.length + 'つ入っています。1つの所見では' + (R.sparkle.perText || 2) + 'つまでにすると、それぞれの言葉が生きます。' });
      }

      /* --- 構成：教科の所見1つ＋教科以外1つ／順序 --- */
      if (typeKey === 'shoken') {
        var has = function (w) { return masked.indexOf(w) >= 0; };
        /* 「体育」のように「科」が抜けている場合も、教科の記述はあるものとして数える
           （「科」を付ける指摘は教科名チェックが別に出しているので、二重に言わない） */
        var subjNames = R.subjects.list.concat(R.subjects.checks.filter(function (c) { return c.level === 'error'; }).map(function (c) { return c.ng; }));
        var hasSubject = subjNames.some(has);
        /* 教科以外の記述があるか：生活の語・生活や行事の項目・その子の生活のメモの語のどれか */
        var hasOut = (R.structure ? R.structure.lifeWords : []).some(has) ||
          lifeRes.some(function (x) { return x.re.test(masked); }) ||
          (ctx.lifeHints || []).some(has);
        if (!hasSubject) issues.push({ level: 'warn', kind: '構成', msg: '教科に関する所見が見あたりません。教科名（〜〜科）を挙げて1つ書きます。' });
        if (!hasOut) issues.push({ level: 'warn', kind: '構成', msg: '教科以外（生活・行事など）の所見が見あたりません。原則として1つ書きます。' });

        if (hasSubject && hasOut && R.structure) {
          var firstOf = function (words) {
            return words.map(function (w) { return masked.indexOf(w); })
              .filter(function (i) { return i >= 0; })
              .reduce(function (a, b) { return Math.min(a, b); }, Infinity);
          };
          var iSubject = firstOf(subjNames);
          var iLife = firstOf(R.structure.lifeWords);
          if (iSubject !== Infinity && iLife !== Infinity && iLife < iSubject) {
            issues.push({ level: R.structure.level, kind: '順序', msg: R.structure.msg, index: iLife, length: 1 });
          }
        }
      }

      /* --- 道徳所見の型（2文構成・2文目は「特に「内容項目」の学習では、」） --- */
      if (typeKey === 'doutoku' && R.doutokuFormat) {
        var DF = R.doutokuFormat;
        var at = text.indexOf('特に「');
        if (at < 0) {
          issues.push({ level: 'error', kind: '道徳の型',
            msg: '2文目は「特に「内容項目」の学習では、」で始めます。この形が無いと要録に使えません。' });
        } else {
          var mm = text.slice(at).match(/^特に「([^」]{1,24})」の学習/);
          if (!mm) {
            issues.push({ level: 'error', kind: '道徳の型', index: at, length: 3,
              msg: '「特に「内容項目」の学習では、」の形にします。（例：特に「規則の尊重」の学習では、）' });
          } else {
            var st = ctx.stage || '中';
            var list = DF.contentItems[st] || DF.contentItems['中'];
            /* 「友情・信頼」のような中黒表記も、正式名称に照らして拾う。
               「自由と責任」のように、正式名称の一部（、で区切られた語）でもよい */
            var norm = function (s) { return s.replace(/[・､、\s]/g, ''); };
            var name = norm(mm[1]);
            var ok = list.some(function (x) {
              if (norm(x) === name || norm(x).indexOf(name) === 0) return true;
              return x.split('、').some(function (part) { return norm(part) === name; });
            });
            if (!ok) {
              issues.push({ level: 'warn', kind: '内容項目', index: at + 3, length: mm[1].length,
                ng: mm[1], ok: '（学習指導要領の内容項目名）',
                msg: '学習指導要領の内容項目名と一致しません。' + (CS ? CS.stageLabel[st] : '') + 'で使えるのは：' +
                  list.slice(0, 8).join('／') + ' など。' });
            }
          }
          /* 1文目が無い（いきなり「特に」で始まる） */
          if (at === 0) issues.push({ level: 'error', kind: '道徳の型', msg: '1文目（道徳全体の評価）がありません。2文で書きます。' });
        }
        /* 文の数は、かっこの中の「。」を数えない */
        var sentences = masked.split('。').filter(function (s) { return s.trim(); }).length;
        if (sentences > 2) issues.push({ level: 'warn', kind: '道徳の型', msg: sentences + '文あります。道徳所見は2文で書きます。' });
      }

      /* --- 他の学期と同じ教科になっていないか --- */
      if (typeKey === 'shoken' && ctx.others && ctx.others.length) {
        var mine = R.subjects.list.filter(function (s) { return masked.indexOf(s) >= 0; });
        ctx.others.forEach(function (o) {
          var same = mine.filter(function (s) { return o.text.indexOf(s) >= 0; });
          if (same.length) issues.push({ level: 'error', kind: '同一教科',
            msg: o.label + 'の所見と同じ教科（' + same.join('・') + '）です。学期ごとに違う教科にします。' });
        });
      }

      /* 「直す」ボタンを出せるか。
         置き換え先が1つに定まり、見つかった文字が ng そのもののときだけ。
         （「正確に／分かりやすく」のような選択肢や「（削る）」は先生が判断する） */
      issues.forEach(function (i) {
        i.fixable = !!(i.ng && i.ok && i.index != null && i.hit === i.ng && !/[（(／\/〜～]/.test(i.ok));
      });

      /* 重複した指摘を1つにまとめ、重い順に並べる */
      var seen = new Set(), uniq = [];
      var order = { error: 0, warn: 1, info: 2 };
      issues.sort(function (a, b) {
        return (order[a.level] - order[b.level]) || ((a.index != null ? a.index : 1e9) - (b.index != null ? b.index : 1e9));
      });
      issues.forEach(function (i) {
        var k = i.kind + '|' + (i.ng || '') + '|' + i.msg;
        if (seen.has(k)) return;
        seen.add(k); uniq.push(i);
      });
      return uniq;
    }

    /* 同じ文を何度も校正しないように覚えておく（入力のたびに全員分を数えるため） */
    var memo = new Map();
    function checkCached(text, typeKey, ctx) {
      ctx = ctx || {};
      var key = typeKey + '\u0001' + (ctx.stage || '') + '\u0001' +
        (ctx.others || []).map(function (o) { return o.label + '\u0002' + o.text; }).join('\u0003') + '\u0001' +
        (ctx.lifeHints || []).join('\u0002') + '\u0001' + (ctx.names || []).join('\u0002') + '\u0001' +
        (ctx.memoUnits || []).join('\u0002') + '\u0001' + text;
      var hit = memo.get(key);
      if (hit) return hit;
      var res = checkText(text, typeKey, ctx);
      if (memo.size > 4000) memo.clear();
      memo.set(key, res);
      return res;
    }

    function worst(issues) {
      if (issues.some(function (i) { return i.level === 'error'; })) return 'error';
      if (issues.some(function (i) { return i.level === 'warn'; })) return 'warn';
      return 'ok';
    }

    /* ---------- ハイライト表示 ---------- */
    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function highlight(text, issues) {
      var spans = issues.filter(function (i) { return i.index != null; })
        .map(function (i) { return { s: i.index, e: i.index + i.length, lv: i.level }; })
        .sort(function (a, b) { return a.s - b.s || b.e - a.e; });
      var kept = [], end = -1;
      spans.forEach(function (sp) { if (sp.s >= end) { kept.push(sp); end = sp.e; } });
      var out = '', p = 0;
      kept.forEach(function (sp) {
        out += esc(text.slice(p, sp.s)) + '<mark class="' + sp.lv + '">' + esc(text.slice(sp.s, sp.e)) + '</mark>';
        p = sp.e;
      });
      return out + esc(text.slice(p));
    }

    /* ---------- クラス内の重複 ---------- */
    function bigrams(t) {
      var s = (t || '').replace(/[、。「」\s]/g, '');
      var g = new Set();
      for (var i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2));
      return g;
    }
    function jaccard(a, b) {
      if (!a.size || !b.size) return 0;
      var inter = 0;
      a.forEach(function (x) { if (b.has(x)) inter++; });
      return inter / (a.size + b.size - inter);
    }
    /* list = [{no, text}] */
    function findDuplicates(list) {
      var g = list.filter(function (x) { return (x.text || '').trim(); })
        .map(function (x) { return { no: x.no, g: bigrams(x.text) }; });
      var out = [];
      for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) {
        var sim = jaccard(g[i].g, g[j].g);
        if (sim >= R.duplication.warnThreshold) out.push({ a: g[i].no, b: g[j].no, sim: sim });
      }
      return out.sort(function (x, y) { return y.sim - x.sim; });
    }

    /* ======================================================================
       Claude の出力の読み取り
         児童の区切り  #12 / ＃12 / 【12】（見出しだけの行）
         案の区切り    1) 2) … / 案1 / [案1] / 1．
         工夫した点    ※ で始まる行
       案の区切りが1つも無ければ、その児童の本文全体を1案として扱う。
       ====================================================================== */
    var RE_HEAD_HASH = /^\s*(?:[#＃]+|【|\[)\s*(\d{1,2})\s*(?:番)?\s*(?:】|\])?\s*[:：.．]?\s*$/;
    var RE_HEAD_BARE = /^\s*(\d{1,2})\s*番?\s*[:：.．]?\s*$/;
    var RE_CAND = /^\s*(?:\[?\s*案\s*)?([1-5１-５])\s*(?:案)?\s*[).）．.:：\]、]\s*(.*)$/;
    var RE_NOTE = /^\s*[※＊*]\s*(.+)$/;

    function splitCandidates(block) {
      var out = [], cur = null, sawMarker = false;
      block.forEach(function (ln) {
        var mc = ln.match(RE_CAND);
        if (mc) { sawMarker = true; cur = { text: (mc[2] || '').trim(), note: '' }; out.push(cur); return; }
        var mn = ln.match(RE_NOTE);
        if (mn) { if (cur) cur.note = (cur.note ? cur.note + ' ' : '') + mn[1].trim(); return; }
        if (cur) cur.text += ln.trim();
        else if (!sawMarker && ln.trim()) { cur = { text: ln.trim(), note: '' }; out.push(cur); }
      });
      return out.filter(function (c) { return c.text.trim(); })
        .map(function (c) { return { text: c.text.trim(), note: c.note.trim() }; });
    }

    /* 戻り値 { blocks: {番号: [{text, note}, …]}, order: [番号…] } */
    function parsePasted(raw) {
      var lines = String(raw || '').replace(/\r/g, '').split('\n');
      /* #付きの見出しが1つでもあれば、裸の数字は本文の一部として扱う（案の番号と紛れないため） */
      var hasHash = lines.some(function (l) { return RE_HEAD_HASH.test(l); });
      var raws = {}, order = [], curNo = null, buf = [];
      var flush = function () {
        if (curNo != null && buf.length) raws[curNo] = (raws[curNo] || []).concat(buf);
        buf = [];
      };
      lines.forEach(function (ln) {
        var m = ln.match(RE_HEAD_HASH);
        if (!m && !hasHash) m = ln.match(RE_HEAD_BARE);
        if (m) { flush(); curNo = +m[1]; if (order.indexOf(curNo) < 0) order.push(curNo); return; }
        if (curNo != null) buf.push(ln);
      });
      flush();
      var blocks = {};
      order.forEach(function (no) {
        var list = splitCandidates(raws[no] || []);
        if (list.length) blocks[no] = list;
      });
      return { blocks: blocks, order: order.filter(function (no) { return blocks[no]; }) };
    }

    /* ======================================================================
       クラス全体の書き分け
       ====================================================================== */
    var V = R.variety || { life: [], defaultShare: 1, minLimit: 3, memoSimilarity: 0.35, unitMaxLength: 15, phraseRepeat: 3 };
    var lifeRes = (V.life || []).map(function (t) {
      return { label: t.label, re: t.re ? new RegExp(t.re) : new RegExp((t.words || []).map(escRe).join('|')) };
    });
    var subjChecks = R.subjects.checks.filter(function (c) { return c.level === 'error'; });

    /* 文の中の教科・単元・生活の話題・書き出しを見分ける */
    function topicsOf(text, typeKey) {
      var t = String(text || '');
      var masked = maskQuotes(t);
      var subjects = [];
      R.subjects.list.forEach(function (sname) { if (masked.indexOf(sname) >= 0) subjects.push(sname); });
      subjChecks.forEach(function (c) {
        var re = reOf(c.re || escRe(c.ng));
        if (re && subjects.indexOf(c.ok) < 0) { re.lastIndex = 0; if (re.test(masked)) subjects.push(c.ok); }
      });
      var units = [];
      var ur = /「([^「」]+)」/g, m;
      while ((m = ur.exec(t))) {
        var u = m[1].trim();
        if (u && u.length <= (V.unitMaxLength || 15) && u.indexOf('。') < 0 && units.indexOf(u) < 0) units.push(u);
      }
      var life = lifeRes.filter(function (x) { return x.re.test(masked); }).map(function (x) { return x.label; });
      return { subjects: subjects, units: units, life: life, opening: openingOf(t, typeKey) };
    }

    /* 書き出しの型。所見は最初の読点まで、道徳所見は1文目を、教科名と単元名を伏せて比べる */
    function openingOf(text, typeKey) {
      var t = String(text || '').trim();
      if (!t) return '';
      var masked = maskQuotes(t);
      var end = typeKey === 'doutoku' ? masked.indexOf('。') : masked.search(/[、。]/);
      var head = end >= 0 ? t.slice(0, end + (typeKey === 'doutoku' ? 1 : 0)) : t;
      if (typeKey !== 'doutoku' && head.length > 30) head = head.slice(0, 30);
      head = head.replace(/「[^「」]*」/g, '「…」');
      R.subjects.list.concat(subjChecks.map(function (c) { return c.ng; }))
        .sort(function (a, b) { return b.length - a.length; })
        .forEach(function (sname) { head = head.split(sname).join('〈教科〉'); });
      return head.replace(/〈教科〉科/g, '〈教科〉');
    }

    /* 配分を数えるときの「鍵」。所見だけ、教科・単元・生活の話題も数える */
    function keysOf(text, typeKey) {
      var tp = topicsOf(text, typeKey), keys = [];
      if (typeKey === 'shoken') {
        tp.subjects.forEach(function (x) { keys.push('教科|' + x); });
        tp.units.forEach(function (x) { keys.push('単元|' + x); });
        tp.life.forEach(function (x) { keys.push('生活・行事|' + x); });
        /* 所見の書き出しは「〇〇科「単元名」では、」に決まっているので、重なりとして数えない */
        return keys;
      }
      if (tp.opening) keys.push('書き出し|' + tp.opening);
      return keys;
    }

    /* 目安の人数。share が 1 以上なら目安を使わない */
    function limitOf(count, share) {
      if (!share || share >= 1) return Infinity;
      return Math.max(V.minLimit || 3, Math.ceil(count * share));
    }

    /* entries = [{no, text}] → { 鍵: [番号…] } */
    function tallyKeys(entries, typeKey) {
      var out = {};
      entries.forEach(function (e) {
        if (!(e.text || '').trim()) return;
        keysOf(e.text, typeKey).forEach(function (k) { (out[k] = out[k] || []).push(e.no); });
      });
      return out;
    }

    /* 似ているもの同士をまとめる。list = [{no, text}] → [[番号…], …]（2人以上のまとまりだけ） */
    function groupSimilar(list, threshold) {
      var th = threshold == null ? V.memoSimilarity : threshold;
      var items = list.filter(function (x) { return (x.text || '').trim(); })
        .map(function (x) { return { no: x.no, g: bigrams(x.text) }; });
      var parent = {};
      items.forEach(function (x) { parent[x.no] = x.no; });
      var find = function (a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
      for (var i = 0; i < items.length; i++) for (var j = i + 1; j < items.length; j++) {
        if (jaccard(items[i].g, items[j].g) >= th) parent[find(items[i].no)] = find(items[j].no);
      }
      var groups = {};
      items.forEach(function (x) { var r = find(x.no); (groups[r] = groups[r] || []).push(x.no); });
      return Object.keys(groups).map(function (k) { return groups[k].sort(function (a, b) { return a - b; }); })
        .filter(function (g) { return g.length > 1; })
        .sort(function (a, b) { return a[0] - b[0]; });
    }

    /* 何人もの所見に出てくる、まったく同じ言い回し（読点・句点で区切ったひとまとまり） */
    function repeatedPhrases(texts, minCount) {
      var min = minCount || V.phraseRepeat || 3, cnt = {};
      texts.forEach(function (t) {
        var seen = {};
        maskQuotes(String(t || '')).split(/[、。]/).forEach(function (p) {
          p = p.trim();
          if (Array.from(p).length < 6 || p.indexOf(MASK) >= 0 || seen[p]) return;
          seen[p] = 1; cnt[p] = (cnt[p] || 0) + 1;
        });
      });
      return Object.keys(cnt).filter(function (p) { return cnt[p] >= min; })
        .map(function (p) { return { phrase: p, count: cnt[p] }; })
        .sort(function (a, b) { return b.count - a.count; });
    }

    /* 所見を素敵にする言葉（R.sparkle）：本文に入っている言葉を見つける。
       「粘り強さ」→「粘り強く」のように、語尾の「さ」が変わったものも数える（残りが3文字以上のとき）。 */
    var SP = R.sparkle || { groups: [] };
    var SPARKLE = [];
    (SP.groups || []).forEach(function (g) {
      g.words.forEach(function (w) {
        var stem = (w.slice(-1) === 'さ' && Array.from(w).length >= 4) ? w.slice(0, -1) : w;
        SPARKLE.push({ word: w, stem: stem, group: g.title });
      });
    });
    function sparkleIn(text) {
      var t = maskQuotes(String(text || ''));
      return SPARKLE.filter(function (s) { return t.indexOf(s.stem) >= 0; }).map(function (s) { return s.word; });
    }
    /* entries = [{no, text}] → { 言葉: [番号…] } */
    function sparkleTally(entries) {
      var out = {};
      entries.forEach(function (e) {
        sparkleIn(e.text).forEach(function (w) { (out[w] = out[w] || []).push(e.no); });
      });
      return out;
    }

    /* 案の切りかえの提案
       entries = [{no, pick, text, cands:[{text, usable}]}]
       目安を超えている鍵が減るように、1人ずつ「いちばん偏りが減る案」を選ぶ。
       usable が false の案（要修正など）は選ばない。 */
    function planSwaps(entries, typeKey, limits) {
      var lim = typeof limits === 'function' ? limits : function () { return limits; };
      var counts = {};
      var keyCache = new Map();
      var kOf = function (t) { if (!keyCache.has(t)) keyCache.set(t, keysOf(t, typeKey)); return keyCache.get(t); };
      entries.forEach(function (e) { if (e.text) kOf(e.text).forEach(function (k) { counts[k] = (counts[k] || 0) + 1; }); });
      var over = function (c) { var s = 0; for (var k in c) if (c[k] > lim(k)) s += c[k] - lim(k); return s; };
      var out = [];
      var order = entries.filter(function (e) { return e.text && e.cands && e.cands.length > 1; })
        .map(function (e) { return { e: e, n: kOf(e.text).filter(function (k) { return counts[k] > lim(k); }).length }; })
        .filter(function (x) { return x.n > 0; })
        .sort(function (a, b) { return b.n - a.n || a.e.no - b.e.no; });
      order.forEach(function (x) {
        var e = x.e;
        var curKeys = kOf(e.text);
        if (!curKeys.some(function (k) { return counts[k] > lim(k); })) return;
        var base = over(counts), best = null;
        e.cands.forEach(function (c, i) {
          if (i === e.pick || !c.usable || !c.text) return;
          var next = Object.assign({}, counts);
          curKeys.forEach(function (k) { next[k]--; });
          kOf(c.text).forEach(function (k) { next[k] = (next[k] || 0) + 1; });
          var sc = over(next);
          if (sc < base && (!best || sc < best.score)) best = { i: i, score: sc, counts: next };
        });
        if (best) {
          out.push({ no: e.no, from: e.pick, to: best.i,
            fromKeys: curKeys, toKeys: kOf(e.cands[best.i].text) });
          counts = best.counts;
        }
      });
      return { swaps: out, counts: counts };
    }

    /* ======================================================================
       案ごとの組み合わせ（教科の材料 × 生活の材料）
       ====================================================================== */
    function sentencesOf(t) {
      return String(t || '').split(/[。\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    }

    /* ---------- 「教科での姿」の読み取り ---------- */
    /* 文の中の教科名。「科」の無い言い方（国語・外国語・道徳・家庭・生活 など）も読む。
       戻り値 [{name, at}]（出てくる順） */
    var memoAliasRes = ((R.subjects && R.subjects.memoAliases) || []).map(function (a) { return { re: new RegExp(a.re, 'g'), ok: a.ok }; });
    function foreignName(grade) { return (+grade >= 5) ? '外国語科' : '外国語活動'; }
    function subjectsIn(sen, grade) {
      var hits = [];
      var add = function (name, at) {
        if (name === '外国語') name = foreignName(grade);
        if (!hits.some(function (h) { return h.name === name; })) hits.push({ name: name, at: at });
        else hits.forEach(function (h) { if (h.name === name && at < h.at) h.at = at; });
      };
      var masked = maskQuotes(sen);
      R.subjects.list.forEach(function (sname) { var at = masked.indexOf(sname); if (at >= 0) add(sname, at); });
      var covered = function (at, len) { return hits.some(function (h) { return at >= h.at && at < h.at + h.name.length; }); };
      subjChecks.concat(memoAliasRes.map(function (a) { return { re: a.re, ok: a.ok, alias: true }; })).forEach(function (c) {
        var re = c.alias ? c.re : reOf(c.re || escRe(c.ng));
        if (!re) return;
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(masked))) {
          if (!covered(m.index)) add(c.ok, m.index);
          if (m[0] === '') re.lastIndex++;
        }
      });
      return hits.sort(function (a, b) { return a.at - b.at; });
    }
    /* 文の始めが教科名か（「・」「-」などの記号や空白は飛ばす） */
    function leadSubject(sen, grade) {
      var lead = (String(sen).match(/^[\s　・\-－*＊●○◎]*/) || [''])[0].length;
      var hits = subjectsIn(sen, grade).filter(function (h) { return h.at === lead; });
      return hits.length ? hits[0].name : null;
    }
    /* 同じ行の途中で教科を切りかえるのは、「〇〇科」と書いたときか、「音楽「…」」のように単元名が続くときだけ */
    function strictLead(sen, grade) {
      var name = leadSubject(sen, grade);
      if (!name) return null;
      var t = String(sen).replace(/^[\s　・\-－*＊●○◎]*/, '');
      if (R.subjects.list.some(function (n) { return t.indexOf(n) === 0; })) return name;
      var q = t.indexOf('「');
      return (q > 0 && q <= 8 && !/[をにでがはと、]/.test(t.slice(0, q))) ? name : null;
    }
    /* 教科名が無いときに、学習指導要領の手がかり語から教科を見分ける。
       2文字以上の手がかり語の文字数を足して、いちばん多い教科（同点なら決めない） */
    function inferSubject(text, grade) {
      if (!CS) return null;
      var stage = stageOf(grade || 3);
      /* 「 」の中（単元名）も手がかりにする */
      var masked = String(text || '');
      var best = null, second = 0;
      Object.keys(CS.subjects).forEach(function (key) {
        if (key === 'tokkatsu') return;
        var sub = CS.subjects[key];
        if (sub.stages && sub.stages.indexOf(stage) < 0) return;
        var sc = 0;
        (sub.match || []).forEach(function (w) { if (Array.from(w).length >= 2 && masked.indexOf(w) >= 0) sc += Array.from(w).length; });
        if (!sc) return;
        var name = key === 'gaikokugo' ? foreignName(grade) : sub.label;
        if (!best || sc > best.sc) { second = best ? best.sc : 0; best = { name: name, sc: sc }; }
        else if (sc > second) second = sc;
      });
      return best && best.sc > second ? best.name : null;
    }
    function unitIn(text) {
      var ur = /「([^「」]+)」/g, m;
      while ((m = ur.exec(String(text || '')))) {
        var u = m[1].trim();
        if (u && Array.from(u).length <= (V.unitMaxLength || 15) && u.indexOf('。') < 0) return u;
      }
      return '';
    }
    /* 「教科での姿」を1行ずつ読む。
         1行に1教科。行の始めに教科名（無ければ内容から見分ける）。
         同じ行で「。」のあとが教科名で始まっていれば、そこから別の教科。
       戻り値 { items:[{subject, unit, text, line, inferred}], notes:[{line, level, msg}] } */
    function analyzeSubjectMemo(text, opt) {
      opt = opt || {};
      var grade = opt.grade || 3;
      var items = [], notes = [];
      var note = function (line, level, msg) { notes.push({ line: line, level: level, msg: msg }); };
      String(text || '').split('\n').forEach(function (raw, li) {
        var line = li + 1;
        var sens = raw.split('。').map(function (x) { return x.trim(); }).filter(Boolean);
        if (!sens.length) return;
        var cur = null;
        sens.forEach(function (sen, si) {
          var head = si === 0 ? leadSubject(sen, grade) : strictLead(sen, grade);
          var inSen = subjectsIn(sen, grade);
          var start = function (name, inferred) {
            cur = { subject: name, unit: unitIn(sen), text: sen, line: line, inferred: !!inferred };
            items.push(cur);
          };
          if (si === 0) {
            if (inSen.length) {
              start(inSen[0].name, false);
              if (inSen.length > 1) note(line, 'warn', '1つの文に、' + inSen.map(function (h) { return h.name; }).join('と') + 'が入っています。教科ごとに行を分けると、案ごとに別の教科を取り上げられます。');
            } else {
              var guess = inferSubject(sen + '。' + sens.slice(1).join('。'), grade);
              if (guess) {
                start(guess, true);
                note(line, 'info', '教科名が無いので、内容から「' + guess + '」と読みました。違うときは、行の始めに教科名を書いてください。');
              } else if (items.length) {
                var prev = items[items.length - 1];
                prev.text += '。' + sen; cur = prev;
                note(line, 'warn', '教科名が無く、内容からも教科が分からないので、前の行（' + prev.subject + '）の続きとして読んでいます。別の教科なら、行の始めに教科名を書いてください。');
              } else {
                note(line, 'warn', '教科が分かりません。行の始めに教科名を書いてください（例：国語科「ごんぎつね」：…）。');
              }
            }
          } else if (head) {
            start(head, false);
          } else if (cur) {
            cur.text += '。' + sen;
            if (!cur.unit) cur.unit = unitIn(sen);
            var other = inferSubject(sen, grade);
            if (other && other !== cur.subject && !subjectsIn(sen, grade).length) {
              note(line, 'info', '「' + Array.from(sen).slice(0, 12).join('') + '…」は' + other + 'の内容にも見えます。別の教科なら、改行して教科名から書いてください。');
            }
          }
        });
        items.filter(function (it) { return it.line === line && !it.unit; }).forEach(function (it) {
          note(line, 'warn', it.subject + 'の単元名がありません。教科名のすぐ後に、単元名を「 」で囲んで書いてください（例：' + it.subject + '「〇〇」）。');
        });
      });
      return { items: items, notes: notes };
    }
    /* 「生活・当番・係」「行事」を1文ずつ読む。戻り値 { items:[{label, labels, text, line}], notes } */
    function analyzeLifeMemo(text) {
      var items = [], notes = [];
      String(text || '').split('\n').forEach(function (raw, li) {
        raw.split('。').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (sen) {
          var labels = topicsOf(sen, 'shoken').life;
          var label = labels.length ? labels.join('・') : Array.from(sen).slice(0, 14).join('');
          items.push({ label: label, labels: labels, text: sen, line: li + 1 });
          if (labels.length >= 2 && /[やと、]/.test(sen)) {
            notes.push({ line: li + 1, level: 'info', msg: '1つの文に、' + labels.join('・') + 'が入っています。1行に1場面にすると、案ごとの組み合わせが増えます。' });
          }
        });
      });
      return { items: items, notes: notes };
    }
    /* メモから材料を取り出す。
       subjectMemo … 「教科での姿」 / lifeMemo … 「生活・当番・係」「行事」 / opt.grade … 学年
       戻り値 { subjects:[{subject, unit, text}], life:[{label, labels, text}] }
       生活の材料は1文で1つ（「給食当番」なら labels は 給食・当番・日直 の2つ） */
    function materialsOf(subjectMemo, lifeMemo, opt) {
      var subjects = [], life = [];
      analyzeSubjectMemo(subjectMemo, opt).items.forEach(function (it) {
        var same = subjects.filter(function (m) { return m.subject === it.subject && m.unit === it.unit; })[0];
        if (same) { same.text += '。' + it.text; return; }
        subjects.push({ subject: it.subject, unit: it.unit, text: it.text, inferred: it.inferred });
      });
      analyzeLifeMemo(lifeMemo).items.forEach(function (it) {
        var same = life.filter(function (m) { return m.label === it.label; })[0];
        if (same) { if (same.text.indexOf(it.text) < 0) same.text += '。' + it.text; return; }
        life.push({ label: it.label, labels: it.labels, text: it.text });
      });
      return { subjects: subjects, life: life };
    }
    function comboKeys(c) {
      var k = [];
      if (c.s) { k.push('教科|' + c.s.subject); if (c.s.unit) k.push('単元|' + c.s.unit); }
      if (c.l) (c.l.labels && c.l.labels.length ? c.l.labels : [c.l.label]).forEach(function (x) { k.push('生活・行事|' + x); });
      return k;
    }
    /* 案ごとの組み合わせを決める。
       n        … 案の数
       opt.counts … クラスですでに使われている数 { 鍵: 人数 }（案1を決めるのに使う）
       opt.limit  … 鍵 → 上限 の関数
       opt.avoidSubjects … ほかの学期に使った教科（ほかに教科があれば使わない）
       案1は、クラスの配分がいちばん偏らない組み合わせ。案2〜は、まだ使っていない
       教科・生活の材料を優先して、なるべく違う組み合わせにする。 */
    function planCombos(mat, n, opt) {
      opt = opt || {};
      var counts = opt.counts || {}, lim = opt.limit || function () { return Infinity; };
      var subs = mat.subjects.slice();
      var avoid = opt.avoidSubjects || [];
      var fresh = subs.filter(function (m) { return avoid.indexOf(m.subject) < 0; });
      if (fresh.length) subs = fresh;
      var lifes = mat.life.slice();
      var S = subs.length ? subs : [null], L = lifes.length ? lifes : [null];
      var pairs = [];
      S.forEach(function (sm, i) { L.forEach(function (lm, j) { pairs.push({ s: sm, l: lm, i: i, j: j }); }); });
      /* 案1：クラスの数と上限から、いちばん余裕のある組み合わせ */
      var hasUnit = S.some(function (m) { return m && m.unit; });
      /* 教科側（教科・単元）と生活側で、それぞれいちばん多い項目の割合を足す。
         「給食当番」のように2つの項目に当たる材料が、鍵の数だけ不利にならないように */
      var classScore = function (p) {
        var side = { s: 0, l: 0 }, over = 0;
        comboKeys(p).forEach(function (k) {
          var c = (counts[k] || 0) + 1, l = lim(k);
          if (c > l) over += 1000;
          var r = l === Infinity ? 0 : c / l, g = k.indexOf('生活・行事|') === 0 ? 'l' : 's';
          if (r > side[g]) side[g] = r;
        });
        var sc = over + side.s + side.l;
        /* 書き出しに「単元名」が要るので、単元名のある材料を少し優先する */
        if (hasUnit && p.s && !p.s.unit) sc += 0.3;
        return sc;
      };
      var out = [], useS = {}, useL = {}, usePair = {};
      var take = function (p) {
        out.push({ s: p.s, l: p.l });
        useS[p.i] = (useS[p.i] || 0) + 1; useL[p.j] = (useL[p.j] || 0) + 1;
        usePair[p.i + ',' + p.j] = (usePair[p.i + ',' + p.j] || 0) + 1;
      };
      take(pairs.slice().sort(function (a, b) { return classScore(a) - classScore(b) || a.i - b.i || a.j - b.j; })[0]);
      while (out.length < n) {
        var best = pairs.slice().sort(function (a, b) {
          var ka = (usePair[a.i + ',' + a.j] || 0) * 100 + (useS[a.i] || 0) * 10 + (useL[a.j] || 0) * 10 + classScore(a);
          var kb = (usePair[b.i + ',' + b.j] || 0) * 100 + (useS[b.i] || 0) * 10 + (useL[b.j] || 0) * 10 + classScore(b);
          return ka - kb || a.i - b.i || a.j - b.j;
        })[0];
        take(best);
      }
      return out;
    }

    /* その子の「生活・当番・係」「行事」のメモから、所見に出てきそうな語を取り出す。
       ここにある語が所見に入っていれば「教科以外の記述がある」とみなす */
    var HINT_STOP = ['時間', '学習', '自分', '友達', '毎日', '学期', '最後', '様子', '活動', '一緒', '全員', '学校', '教室', '仕事'];
    function lifeHintsOf(memo) {
      var out = [];
      var subj = R.subjects.list.concat(subjChecks.map(function (c) { return c.ng; }));
      (String(memo || '').match(/[一-龥々ァ-ヴー]{2,}/g) || []).forEach(function (w) {
        if (HINT_STOP.indexOf(w) >= 0 || out.indexOf(w) >= 0) return;
        if (subj.some(function (x) { return w.indexOf(x) >= 0 || x.indexOf(w) >= 0; })) return;
        out.push(w);
      });
      return out;
    }

    /* text といちばん似ている文。list = [{no, text}] → {no, sim}（なければ null） */
    function mostSimilar(text, list) {
      var g = bigrams(text), best = null;
      list.forEach(function (x) {
        if (!(x.text || '').trim()) return;
        var sim = jaccard(g, bigrams(x.text));
        if (!best || sim > best.sim) best = { no: x.no, sim: sim };
      });
      return best;
    }

    /* 指摘の見分け（先生が「確認した」にしたものを覚えておくため）。字数は数が変わっても同じ指摘とみなす */
    function issueSig(i) { return i.kind + '|' + (i.ng || '') + '|' + (i.kind === '字数' ? i.level : i.msg); }

    return {
      MASK: MASK,
      lifeHintsOf: lifeHintsOf, mostSimilar: mostSimilar, issueSig: issueSig,
      materialsOf: materialsOf, planCombos: planCombos, comboKeys: comboKeys,
      analyzeSubjectMemo: analyzeSubjectMemo, analyzeLifeMemo: analyzeLifeMemo, inferSubject: inferSubject, subjectsIn: subjectsIn,
      topicsOf: topicsOf, openingOf: openingOf, keysOf: keysOf, limitOf: limitOf, tallyKeys: tallyKeys,
      sparkleIn: sparkleIn, sparkleTally: sparkleTally,
      groupSimilar: groupSimilar, repeatedPhrases: repeatedPhrases, planSwaps: planSwaps,
      countChars: countChars, lenRange: lenRange, stageOf: stageOf,
      maskQuotes: maskQuotes, checkText: checkText, checkCached: checkCached, worst: worst,
      highlight: highlight, esc: esc,
      bigrams: bigrams, jaccard: jaccard, findDuplicates: findDuplicates,
      splitCandidates: splitCandidates, parsePasted: parsePasted
    };
  }

  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ShokenEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
