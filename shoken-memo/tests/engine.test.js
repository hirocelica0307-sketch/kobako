/* 校正エンジンのテスト（誤検出・「 」の中・直すボタン・取り込み）
 * 実行: node --test shoken-memo/tests/engine.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');
const { E } = load();

const kinds = (t, type, ctx) => E.checkText(t, type || 'shoken', ctx || { stage: '中' });
const ngs = (t, type) => kinds(t, type).filter(i => i.level !== 'info').map(i => i.ng || i.kind);
const fixOf = (t, ng) => {
  const i = kinds(t).find(x => x.ng === ng && x.fixable);
  return i ? t.slice(0, i.index) + i.ok + t.slice(i.index + i.length) : null;
};

test('正しい言葉を誤りと判定しない', () => {
  ['話し方を工夫し', '表し方を考え', '過ごし方を振り返り', '暮らし方', '増やし方',
   '学習発表会の出来事を', '作品の出来栄えを', '自分の目で見ることが', '友達と話し合い、',
   'たくさんの言葉を', '地域社会のよさ', '体育大会'].forEach(t => {
    const bad = ngs(t).filter(n => ['し方', '出来', 'て見る', '話し合い', '社会', '体育'].includes(n) || /さん/.test(n));
    assert.equal(bad.length, 0, `${t} → ${bad.join(',')}`);
  });
});

test('直したい言葉は、これまでどおり見つける', () => {
  assert.ok(ngs('計算のし方を説明し').includes('し方'));
  assert.ok(ngs('出来るようになりました。').includes('出来'));
  assert.ok(ngs('試して見る').includes('て見る'));
  assert.ok(ngs('話し合いを進め').includes('話し合い'));
  assert.ok(ngs('体育のハードル走').includes('体育'));
  assert.ok(ngs('田中さんと').some(n => /さん/.test(n)));
});

test('「直す」ボタンで文が壊れない', () => {
  assert.equal(fixOf('計算のし方を説明し', 'し方'), '計算の仕方を説明し');
  assert.equal(fixOf('出来るようになりました。', '出来'), 'できるようになりました。');
  assert.equal(fixOf('試して見る', 'て見る'), '試してみる');
  assert.equal(fixOf('話し方を工夫し', 'し方'), null);           // そもそも指摘しない
  assert.equal(fixOf('学習発表会の出来事', '出来'), null);
  /* 見つかった文字が ng と違うとき（３つ位 → 人くらい にしてしまう）は「直す」を出さない */
  const i = kinds('３つ位の').find(x => x.ng === '人位');
  assert.ok(i && !i.fixable);
});

test('「 」の中（子どもの言葉）は、表記・文末・表現を見ない', () => {
  const t = '登場人物の気持ちに寄り添い、自分ならどうするか考えることができました。' +
            '特に「規則の尊重」の学習では、きまりの大切さに気付き、' +
            '「これからは、少しぐらいいいかなと思っても、きまりを守ります。」と道徳ノートに記述していました。';
  const list = kinds(t, 'doutoku', { stage: '低' }).filter(i => i.level !== 'info' && i.kind !== '字数');
  assert.equal(list.length, 0, list.map(i => i.kind + ':' + i.ng).join(','));
  /* かっこの外なら見る */
  assert.ok(ngs('少しぐらいいいかなと思いました。').includes('いい'));
  assert.ok(kinds('きまりを守ります。').some(i => i.kind === '文末'));
});

test('「 」の中でも、氏名らしい表記は見る', () => {
  const t = '「田中さんに教えてもらった。」と書きました。';
  assert.ok(kinds(t).some(i => i.kind === '個人情報'));
});

test('道徳所見：かっこの中の「。」は文の数に入れない', () => {
  const t = '前向きな姿勢で考えることができました。特に「善悪の判断」の学習では、正しいことを行う大切さに気付き、「自分なら、正直に言う。けんかはしない。」と発言していました。';
  assert.ok(!kinds(t, 'doutoku', { stage: '中' }).some(i => i.kind === '道徳の型'));
  const t3 = '考えました。考えました。特に「礼儀」の学習では、気付きました。';
  assert.ok(kinds(t3, 'doutoku', { stage: '中' }).some(i => i.kind === '道徳の型' && /3文/.test(i.msg)));
});

test('道徳所見：内容項目の一部（自由と責任）も正式名称として認める', () => {
  const t = '考えることができました。特に「自由と責任」の学習では、きまりの大切さに気付きました。';
  assert.ok(!kinds(t, 'doutoku', { stage: '高' }).some(i => i.kind === '内容項目'));
  const bad = '考えることができました。特に「やさしさ」の学習では、気付きました。';
  assert.ok(kinds(bad, 'doutoku', { stage: '高' }).some(i => i.kind === '内容項目'));
});

test('4桁の数字の桁区切り（4,217）は読点の誤りにしない', () => {
  assert.ok(!kinds('4,217人').some(i => i.kind === '書式'));
  assert.ok(kinds('調べ,まとめ').some(i => i.kind === '書式'));
});

test('所見：教科 → 生活 の順序を見る', () => {
  const good = '国語科「ごんぎつね」の学習では、叙述をもとに考えることができました。掃除の時間には、だまって取り組みました。';
  const bad  = '掃除の時間には、だまって取り組みました。国語科「ごんぎつね」の学習では、叙述をもとに考えることができました。';
  assert.ok(!kinds(good).some(i => i.kind === '順序'));
  assert.ok(kinds(bad).some(i => i.kind === '順序'));
});

test('同じ文を2回校正すると、覚えた結果を返す', () => {
  const t = '国語科の学習で、出来るようになりました。';
  assert.equal(E.checkCached(t, 'shoken', { stage: '中' }), E.checkCached(t, 'shoken', { stage: '中' }));
});

test('取り込み：#番号・案・※ を読み分ける', () => {
  const r = E.parsePasted('#1\n1) 一つ目の案です。\n※ 工夫A\n2) 二つ目の\n案です。\n※ 工夫B\n\n＃2\n案1：ただ一つの案\n【3】\n本文だけ');
  assert.deepEqual(Object.keys(r.blocks).map(Number), [1, 2, 3]);
  assert.equal(r.blocks[1].length, 2);
  assert.equal(r.blocks[1][1].text, '二つ目の案です。');
  assert.equal(r.blocks[1][0].note, '工夫A');
  assert.equal(r.blocks[2][0].text, 'ただ一つの案');
  assert.equal(r.blocks[3][0].text, '本文だけ');
});

test('似ている所見を見つける', () => {
  const a = '国語科「ごんぎつね」の学習では、叙述をもとに登場人物の気持ちを考えることができました。';
  const d = E.findDuplicates([{ no: 1, text: a }, { no: 2, text: a.replace('ごんぎつね', 'スイミー') }, { no: 3, text: '算数科のわり算では、図を使って説明しました。' }]);
  assert.equal(d.length, 1);
  assert.deepEqual([d[0].a, d[0].b], [1, 2]);
});

/* ---------- クラス全体の書き分け ---------- */
const A1 = '国語科「ごんぎつね」の学習では、文章の言葉をもとに考えることができました。掃除の時間には、だまって床をふきました。';

test('書き分け：教科・単元・生活の話題・書き出しを見分ける', () => {
  const tp = E.topicsOf(A1, 'shoken');
  assert.deepEqual([...tp.subjects], ['国語科']);
  assert.deepEqual([...tp.units], ['ごんぎつね']);
  assert.deepEqual([...tp.life], ['掃除']);
  assert.equal(tp.opening, '〈教科〉「…」の学習では');
  /* 「科」の抜けた教科名も数える。「関係」は係活動にしない。子どもの言葉は単元にしない */
  const t2 = E.topicsOf('体育のハードル走で、関係を考え、「これからはきまりを守ります。」と書きました。', 'shoken');
  assert.deepEqual([...t2.subjects], ['体育科']);
  assert.deepEqual([...t2.units], []);
  assert.ok(!t2.life.includes('係活動'));
  /* 道徳所見は1文目を書き出しとして比べ、教科・話題は数えない */
  const keys = E.keysOf('登場人物の気持ちに寄り添い、考えることができました。特に「礼儀」の学習では、気付きました。', 'doutoku');
  assert.deepEqual([...keys], ['書き出し|登場人物の気持ちに寄り添い、考えることができました。']);
});

test('書き分け：目安の人数', () => {
  assert.equal(E.limitOf(32, 0.34), 11);
  assert.equal(E.limitOf(6, 0.25), 3);       // 下限は3人
  assert.equal(E.limitOf(32, 1), Infinity);  // 目安を使わない
});

test('書き分け：似ているメモの子をまとめる', () => {
  const g = E.groupSimilar([
    { no: 1, text: '国語科「ごんぎつね」で、ごんの気持ちを叙述をもとに考えて発表した' },
    { no: 2, text: '算数科のわり算で、図を使って説明した。給食当番を最後まで行った' },
    { no: 3, text: '国語科「ごんぎつね」で、ごんの気持ちを叙述をもとに考えた' },
    { no: 4, text: '' }
  ]);
  assert.equal(g.length, 1);
  assert.deepEqual([...g[0]], [1, 3]);
});

test('書き分け：何人にも出てくる言い回しを見つける（「 」の中は数えない）', () => {
  const r = E.repeatedPhrases([
    '最後まで粘り強く取り組むことができました。「最後まで粘り強く取り組む」',
    '算数科では、最後まで粘り強く取り組むことができました。',
    '体育科では、最後まで粘り強く取り組むことができました。'
  ], 3);
  assert.equal(r.length, 1);
  assert.equal(r[0].phrase, '最後まで粘り強く取り組むことができました');
});

test('書き分け：目安を超えた話題が減るように、案の切りかえを提案する', () => {
  const kokugo = n => `国語科「ごんぎつね」の学習では、${n}番は考えを書きました。掃除の時間には、床をふきました。`;
  const sansu = n => `算数科のわり算では、${n}番は図に表して説明しました。給食の時間には、配ぜんを手伝いました。`;
  const entries = [1, 2, 3, 4, 5, 6].map(n => ({
    no: n, text: kokugo(n), pick: 0,
    cands: [{ text: kokugo(n), usable: true }, { text: sansu(n), usable: n !== 6 }]
  }));
  const plan = E.planSwaps(entries, 'shoken', 3);
  /* 6人とも国語科・掃除。目安3人なので3人を算数科に切りかえる（#6 の案2は要修正なので選ばない） */
  assert.equal(plan.swaps.length, 3);
  assert.ok(plan.swaps.every(w => w.to === 1 && w.no !== 6));
  assert.equal(plan.counts['教科|国語科'], 3);
  assert.equal(plan.counts['教科|算数科'], 3);
  /* 目安を超えていなければ何も提案しない */
  assert.equal(E.planSwaps(entries, 'shoken', 10).swaps.length, 0);
});

test('生活・当番・係のメモに書いた内容が所見にあれば「教科以外が見あたりません」と言わない', () => {
  const t = '国語科「ごんぎつね」の学習では、叙述をもとに考えることができました。廊下を静かに右側通行することができました。';
  assert.ok(!E.checkText(t, 'shoken', { stage: '中' }).some(i => i.kind === '構成'), '廊下歩行');
  /* 一覧に無い語でも、その子の生活のメモに書いた語なら認める */
  const t2 = '国語科「ごんぎつね」の学習では、叙述をもとに考えることができました。黒板をきれいにする仕事を続けました。';
  assert.ok(E.checkText(t2, 'shoken', { stage: '中' }).some(i => i.kind === '構成'));
  const hints = E.lifeHintsOf('毎朝、黒板をきれいにしていた。国語の音読');
  assert.ok(hints.includes('黒板') && !hints.some(h => /国語/.test(h)));
  assert.ok(!E.checkText(t2, 'shoken', { stage: '中', lifeHints: hints }).some(i => i.kind === '構成'));
});

test('名簿の名前が入っていたら要修正', () => {
  const list = E.checkText('国語科では、佐藤と音読しました。', 'shoken', { names: ['佐藤', '佐藤太郎'] });
  assert.ok(list.some(i => i.kind === '個人情報' && i.ng === '佐藤' && i.level === 'error'));
});

test('書き分け：単元・生活の項目と、教科で、別々の上限を使える', () => {
  const kokugo = n => `国語科「ごんぎつね」の学習では、${n}番は考えを書きました。掃除の時間には、床をふきました。`;
  const sansu = n => `国語科「漢字の広場」の学習では、${n}番は漢字を使いました。給食の時間には、配ぜんを手伝いました。`;
  const entries = [1, 2, 3, 4, 5, 6, 7].map(n => ({
    no: n, text: kokugo(n), pick: 0, cands: [{ text: kokugo(n), usable: true }, { text: sansu(n), usable: true }]
  }));
  /* 単元・項目は5人まで、教科は上限なし → 国語科のまま、単元と生活の項目だけを5人以下にする */
  const lim = key => (key.startsWith('単元|') || key.startsWith('生活・行事|')) ? 5 : Infinity;
  const plan = E.planSwaps(entries, 'shoken', lim);
  assert.equal(plan.swaps.length, 2);
  assert.equal(plan.counts['単元|ごんぎつね'], 5);
  assert.equal(plan.counts['生活・行事|掃除'], 5);
  assert.equal(plan.counts['教科|国語科'], 7);
});

test('「確認した」の見分けは、字数が変わっても同じ', () => {
  const a = E.checkText('短い。', 'shoken', {}).find(i => i.kind === '字数');
  const b = E.checkText('もう少しだけ短い。', 'shoken', {}).find(i => i.kind === '字数');
  assert.equal(E.issueSig(a), E.issueSig(b));
});

test('所見の書き出し「〇〇科「単元名」では、」を見る', () => {
  const k = t => E.checkText(t, 'shoken', { memoUnits: ['ごんぎつね'] }).filter(i => i.kind === '書き出し');
  assert.equal(k('国語科「ごんぎつね」では、考えました。').length, 0);
  assert.equal(k('国語科「ごんぎつね」の学習では、考えました。').length, 0);
  assert.ok(!E.checkText('総合的な学習の時間「福祉」では、調べました。', 'shoken', {}).some(i => i.kind === '書き出し'));
  for (const bad of ['音読に進んで取り組み、考えました。', '国語の「ごんぎつね」では、', '国語科のごんぎつねでは、',
                     '国語科では、考えました。', '掃除の時間には、床をふきました。国語科「ごんぎつね」では、']) {
    const list = k(bad);
    assert.ok(list.length === 1 && list[0].level === 'error', bad);
  }
  /* メモの単元名と違えば知らせる（判断は先生に任せる） */
  const diff = k('国語科「スイミー」では、考えました。');
  assert.equal(diff.length, 1);
  assert.equal(diff[0].level, 'info');
  /* 道徳所見などには使わない */
  assert.ok(!E.checkText('考えることができました。', 'doutoku', {}).some(i => i.kind === '書き出し'));
});

test('所見は書き出しが決まっているので、書き出しの重なりとして数えない', () => {
  const keys = E.keysOf('国語科「ごんぎつね」では、考えました。掃除の時間には、ふきました。', 'shoken');
  assert.ok(!keys.some(x => x.startsWith('書き出し|')));
  assert.ok(keys.includes('単元|ごんぎつね'));
});

test('メモから教科と生活の材料を取り出す', () => {
  const m = E.materialsOf('国語科「ごんぎつね」で考えた。発表もした\n算数のわり算で図を使った', '掃除をだまって行った。給食当番を最後まで行った');
  assert.deepEqual([...m.subjects.map(x => x.subject + '|' + x.unit)], ['国語科|ごんぎつね', '算数科|']);
  assert.match(m.subjects[0].text, /発表もした/, '教科名の無い文は前の教科の続き');
  assert.deepEqual([...m.life.map(x => x.label)], ['掃除', '給食・当番・日直']);
  assert.deepEqual([...E.comboKeys({ s: m.subjects[0], l: m.life[1] })], ['教科|国語科', '単元|ごんぎつね', '生活・行事|給食', '生活・行事|当番・日直']);
});

test('案ごとの組み合わせ：なるべく違う組み合わせにし、上限を超えるものは避ける', () => {
  const m = E.materialsOf('国語科「ごんぎつね」で考えた。算数科「わり算」で説明した。体育科「ハードル走」で跳んだ', '掃除をした。給食の配ぜんをした。廊下を歩いた');
  const label = c => c.s.subject + '×' + c.l.label;
  const p = E.planCombos(m, 5);
  assert.equal(new Set(p.map(label)).size, 5);
  assert.ok(new Set(p.map(c => c.s.subject)).size === 3 && new Set(p.map(c => c.l.label)).size === 3);
  /* 国語科・掃除がクラスで上限に達していれば、どの案でも使わない */
  const q = E.planCombos(m, 5, { counts: { '単元|ごんぎつね': 5, '生活・行事|掃除': 5 }, limit: k => k.startsWith('教科|') ? Infinity : 5 });
  assert.ok(q.every(c => c.s.subject !== '国語科' && c.l.label !== '掃除'), q.map(label).join(','));
  /* ほかの学期に使った教科は、ほかに教科があれば使わない */
  assert.ok(E.planCombos(m, 5, { avoidSubjects: ['体育科'] }).every(c => c.s.subject !== '体育科'));
  /* 材料が1つずつなら同じ組み合わせになる */
  const one = E.planCombos(E.materialsOf('国語科「ごんぎつね」で考えた', '掃除をした'), 5);
  assert.equal(new Set(one.map(label)).size, 1);
});

test('教科での姿：1行に1教科で読み、教科名が無い行は内容から教科を見分ける', () => {
  const r = E.analyzeSubjectMemo('国語科「ごんぎつね」で考えた。発表もした\nわり算で図を使った\n「ハードル走」でリズムよく跳んだ\nリコーダーをくり返し練習した', { grade: 3 });
  assert.deepEqual([...r.items.map(i => i.subject + '|' + i.unit + '|' + i.inferred)],
    ['国語科|ごんぎつね|false', '算数科||true', '体育科|ハードル走|true', '音楽科||true']);
  assert.ok(r.notes.some(n => n.line === 2 && /内容から「算数科」/.test(n.msg)));
  assert.ok(r.notes.some(n => n.line === 2 && /単元名がありません/.test(n.msg)));
});

test('教科での姿：「科」の無い外国語・道徳・家庭・生活も教科として読む', () => {
  const kinds = (t, g) => [...E.analyzeSubjectMemo(t, { grade: g }).items.map(i => i.subject)];
  assert.deepEqual(kinds('外国語「Hello」でALTに話しかけた', 3), ['外国語活動']);
  assert.deepEqual(kinds('外国語「What do you want?」でやり取りした', 6), ['外国語科']);
  assert.deepEqual(kinds('道徳「バスの中で」で考えを書いた', 4), ['道徳科']);
  assert.deepEqual(kinds('家庭「ミシンにチャレンジ」でエプロンを作った', 5), ['家庭科']);
  assert.deepEqual(kinds('生活「あさがお」で水やりを続けた', 1), ['生活科']);
  /* 「家庭で」「生活の」は教科として読まない */
  assert.deepEqual(kinds('国語科「音読」：家庭で毎日音読した。生活のリズムも整った', 3), ['国語科']);
});

test('教科での姿：同じ行の途中で教科を切りかえるのは「〇〇科」か「 」が続くときだけ', () => {
  const r = E.analyzeSubjectMemo('体育科「ハードル走」で跳んだ。音楽に合わせてリズムよく走った', { grade: 3 });
  assert.deepEqual([...r.items.map(i => i.subject)], ['体育科']);
  const r2 = E.analyzeSubjectMemo('国語科「ごんぎつね」で考えた。算数科「わり算」で説明した。音楽「とんび」で歌った', { grade: 3 });
  assert.deepEqual([...r2.items.map(i => i.subject)], ['国語科', '算数科', '音楽科']);
  /* 続きの文がほかの教科の内容に見えるときは知らせる */
  const r3 = E.analyzeSubjectMemo('国語科「ごんぎつね」で考えた。わり算で図を使った', { grade: 3 });
  assert.equal(r3.items.length, 1);
  assert.ok(r3.notes.some(n => /算数科の内容にも見えます/.test(n.msg)));
  /* 1つの文に2教科 */
  const r4 = E.analyzeSubjectMemo('国語科「ごんぎつね」で考え、算数科「わり算」でも説明した', { grade: 3 });
  assert.ok(r4.notes.some(n => /1つの文に/.test(n.msg)));
});

test('生活：1文に2つ以上の場面があれば知らせる', () => {
  const r = E.analyzeLifeMemo('掃除や給食当番を最後まで行った\n廊下を静かに歩いた');
  assert.equal(r.items.length, 2);
  assert.ok(r.notes.some(n => n.line === 1 && /1行に1場面/.test(n.msg)));
});

test('完成版の所見で使われた生活・行事の言い方を、教科以外の記述として読む', () => {
  const life = t => E.checkText('国語科「ニャーゴ」では、登場人物の様子を想像しました。' + t, 'shoken', { stage: '低' });
  ['人権週間には、友達のよさを見付けました。', '日頃から九九の練習を重ねました。', '音楽発表会では、せりふを言いました。']
    .forEach(t => assert.ok(!life(t).some(i => i.kind === '構成'), t));
  assert.deepEqual([...E.topicsOf('音楽発表会では、せりふを言いました。', 'shoken').life], ['音楽発表会']);
  assert.deepEqual([...E.topicsOf('学習発表会で歌った。', 'shoken').life], ['学習発表会']);
  /* 「くつ屋さん」のような役名は名前にしない */
  assert.ok(!E.checkText('音楽発表会では、くつ屋さんの役で踊りました。', 'shoken', {}).some(i => i.kind === '個人情報'));
  /* 長い単元名（『 』入り）も単元として読む */
  assert.deepEqual([...E.topicsOf('図画工作科「ぎゅっとしたいわたしの『お友だち』」では、', 'shoken').units], ['ぎゅっとしたいわたしの『お友だち』']);
});

test('「ことができました」が3回以上なら知らせる', () => {
  const t = '国語科「ニャーゴ」では、想像することができました。音読することができました。掃除の時間には、ふくことができました。';
  assert.ok(E.checkText(t, 'shoken', {}).some(i => i.kind === '文末' && /3回/.test(i.msg)));
});

test('完成版で先生が直したところを、アプリの段階で見つける', () => {
  const k = t => E.checkText(t, 'shoken', { stage: '低' }).map(i => i.kind + ':' + (i.ng || ''));
  assert.ok(k('算数科「しきと計算」では、かっこを使った式で計算しました。').includes('表記:かっこ'));
  assert.ok(!k('算数科「しきと計算」では、かっこいい式を書きました。').includes('表記:かっこ'));
  assert.ok(k('国語科「話し合おう」では、あいづちを打ちました。').includes('表記:あいづち'));
  assert.ok(k('ゆっくり、はっきりと言いました。').includes('表記:ゆっくり、はっきり'));
  assert.ok(k('真剣な姿勢で参加しました。').includes('表現:真剣な姿勢'));
  assert.ok(k('自主的・意欲的に練習しました。').some(x => x.startsWith('書式:')));
  assert.ok(k('図画工作科「わたしの「お友だち」」では、作りました。').includes('表記:「「」の中の「「」'));
  assert.ok(!k('図画工作科「わたしの『お友だち』」では、作りました。').includes('表記:「「」の中の「「」'));
  /* 「読みました」で終わる文は、参考として知らせる（音読は除く） */
  assert.ok(E.checkText('線を引きながら読みました。', 'shoken', {}).some(i => i.ng === '読みました。' && i.level === 'info'));
  assert.ok(!E.checkText('声に出して音読みました。', 'shoken', {}).some(i => i.ng === '読みました。'));
  /* 「生活することができました」「学校生活」は、教科名の科抜けにしない */
  assert.ok(!k('安全に気を付けて生活することができました。学校生活に慣れました。').some(x => x === '教科名:生活'));
  /* 「取組み」は「取組」に（動詞の「取り組みました」はそのまま） */
  assert.ok(k('学級の取組みに進んで参加しました。').includes('表記:取組み'));
  assert.ok(!k('掃除に進んで取り組みました。').some(x => x.startsWith('表記:取')));
});

test('行事（運動会・音楽発表会など）は、同じ項目の人数をしぼらない', () => {
  const life = load().R.variety.life;
  const ev = life.filter(x => x.event).map(x => x.label);
  for (const l of ['運動会', '学習発表会', '音楽発表会', '音楽会', '遠足・校外学習', '避難訓練']) assert.ok(ev.includes(l), l);
  for (const l of ['掃除', '給食', 'あいさつ', '廊下歩行']) assert.ok(!ev.includes(l), l);
});

test('所見を素敵にする言葉：見つける・数える・詰め込みすぎを知らせる', () => {
  assert.deepEqual([...E.sparkleIn('最後まで粘り強く取り組み、探究心を発揮しました。')], ['探究心', '粘り強さ']);
  assert.equal(E.sparkleIn('「思いやり」という言葉を学びました。').length, 0, '「 」の中は数えない');
  const tally = E.sparkleTally([{ no: 1, text: '探究心が光りました。' }, { no: 2, text: '探究心と思いやり' }]);
  assert.deepEqual([...tally['探究心']], [1, 2]);
  const many = '算数科「長さ」では、探究心と粘り強さ、思いやりを発揮しました。';
  assert.ok(E.checkText(many, 'shoken', {}).some(i => i.kind === '言葉' && i.level === 'info'));
  assert.ok(!E.checkText('算数科「長さ」では、探究心を発揮しました。', 'shoken', {}).some(i => i.kind === '言葉'));
});

test('所見を素敵にする言葉は、どれも勤務校の表記ルールに引っかからない', () => {
  const { R } = load();
  for (const w of R.sparkle.groups.flatMap(g => g.words)) {
    const t = '算数科「長さ」では、' + w + 'を発揮して練習しました。';
    const hit = E.checkText(t, 'shoken', { stage: '低' }).filter(i => i.level !== 'info' && i.index >= 10 && i.index < 10 + w.length);
    assert.equal(hit.length, 0, w + '：' + hit.map(i => i.msg).join('／'));
  }
  const ex = E.checkText('国語科「ごんぎつね」では、' + R.sparkle.example.replace(/…/g, ''), 'shoken', {}).filter(i => i.kind === '表記');
  assert.equal(ex.length, 0, '使い方の例文も表記ルールに合っている');
});
