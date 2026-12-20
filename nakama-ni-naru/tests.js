/* きまりの たしかめ（node tests.js で 動きます）
   index.html の「// ==LOGIC==」から「// ==/LOGIC==」までの ぶぶんを とりだして しらべます。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const src = html.split('// ==LOGIC==')[1].split('// ==/LOGIC==')[0];
const box = {};
vm.runInNewContext(src, { globalThis: box });
const L = box.NakamaLogic;

const rows = [];
const t = (name, ok, detail) => rows.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });

/* 1年・2年で ならう 漢字（学習指導要領の 学年別漢字配当表） */
const G1 = '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六';
const G2 = '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話';
const OK_KANJI = new Set([...G1, ...G2]);
t('配当表は 1年80字・2年160字', new Set(G1).size === 80 && new Set(G2).size === 160);

/* 画面に 出る 文（<body> から スクリプトの 正規表現を のぞく）に 3年生 いじょうの 漢字が ない */
const body = html.slice(html.indexOf('<body>')).replace(/\/\(\[[^\]]*\]\+\)/g, '');
const bad = [...new Set([...body].filter(c => /[一-鿿]/.test(c) && !OK_KANJI.has(c)))];
t('2年生までの 漢字だけ', bad.length === 0, bad.join(''));

/* データ */
const P = L.PLAIN;
const allWords = L.G.flatMap(g => g.w.map(P));
t('なかまは 27', L.G.length === 27, L.G.length);
t('教科書の なかまは 5', L.MAIN.length === 5);
t('id に だぶりが ない', new Set(L.G.map(g => g.id)).size === L.G.length);
t('なかまの 名前に だぶりが ない', new Set(L.G.map(g => P(g.n))).size === L.G.length);
t('ことばに だぶりが ない（ちがう なかまにも 同じ ことばが ない）', new Set(allWords).size === allWords.length,
  allWords.filter((w, i) => allWords.indexOf(w) !== i).join('・'));
t('どの なかまも ことばが 4つ いじょう', L.G.every(g => g.w.length >= 4), L.G.filter(g => g.w.length < 4).map(g => g.id));
t('どの なかまにも せつめいが ある', L.G.every(g => g.p && g.p.length > 4));
t('まぎらわしい 組み合わせの id は ぜんぶ ある', L.CFL.flat().every(id => L.byId[id]));
t('ふりがなの 書きかたが 正しい（[ ] の 前が 漢字）', L.G.every(g => [g.n, ...g.w].every(s => !/(^|[^一-鿿々])\[/.test(s))));

/* あてはまる ことば */
t('あてはまる ことばは 40もん いじょう', L.F.length >= 40, L.F.length);
L.F.forEach((f, i) => {
  const ch = [f[1], ...f[2]].map(P);
  t(`あてはまる ${i + 1}：こたえ 1つ・えらぶ ことば 4つ・だぶり なし`, f[2].length === 3 && new Set(ch).size === 4 && f[0].includes('＿'), f[0]);
  t(`あてはまる ${i + 1}：なかまの id が ある`, !!L.byId[f[4]], f[4]);
});

/* 読み方 */
t('読み方は 50もん いじょう', L.Y.length >= 50, L.Y.length);
L.Y.forEach(y => {
  t(`読み方 ${y[0]}：えらぶ 読み 4つ・だぶり なし`, new Set(y.slice(1, 5)).size === 4, y.slice(1, 5).join('・'));
  t(`読み方 ${y[0]}：なかまの id が ある`, !!L.byId[y[5]], y[5]);
  t(`読み方 ${y[0]}：読みは ひらがな`, y.slice(1, 5).every(s => /^[ぁ-ん]+$/.test(s)));
});
const yk = L.Y.map(y => y[0]);
t('読み方の 漢字に だぶりが ない', new Set(yk).size === yk.length);

/* もんだいを たくさん つくって しらべる */
const groupOf = w => L.G.find(g => g.w.some(x => P(x) === P(w)));
const N = 1500;
const types = ['odd', 'find', 'name', 'multi', 'sort', 'fill', 'yomi'];
for (const ty of types) {
  let bad = '';
  for (let i = 0; i < N && !bad; i++) {
    const g = L.G[i % L.G.length];
    const q = L.mk[ty](g, null);
    if (!q) { bad = 'null'; break; }
    if (ty === 'sort') {
      const a = q.ws.filter(o => o.z === 'a'), b = q.ws.filter(o => o.z === 'b');
      if (a.length !== 3 || b.length !== 3) bad = 'sort 3+3 でない';
      else if (!a.every(o => groupOf(o.s) === q.a) || !b.every(o => groupOf(o.s) === q.b)) bad = 'sort はこが ちがう ' + q.key;
      else if (L.conf(q.a, q.b)) bad = 'sort まぎらわしい ' + q.key;
      continue;
    }
    const ch = q.ch.map(o => P(o.s));
    const nOk = q.ch.filter(o => o.ok).length;
    if (new Set(ch).size !== ch.length) bad = 'えらぶ ことばに だぶり ' + ch.join('・');
    else if (nOk !== (ty === 'multi' ? 3 : 1)) bad = 'こたえの 数 ' + nOk;
    else if (q.ch.length !== (ty === 'multi' ? 6 : 4)) bad = 'えらぶ ことばの 数 ' + q.ch.length;
    else if (ty === 'odd' || ty === 'find' || ty === 'multi') {
      const base = L.byId[q.g];
      for (const o of q.ch) {
        const h = groupOf(o.s);
        const shouldBeIn = ty === 'odd' ? !o.ok : !!o.ok;
        if (shouldBeIn && h !== base) bad = `${o.s} は ${base.id} では ない`;
        if (!shouldBeIn && (h === base || L.conf(base, h))) bad = `${o.s} が ${base.id} と まぎらわしい`;
      }
    } else if (ty === 'name') {
      const base = L.byId[q.g];
      if (!q.words.every(w => groupOf(w) === base)) bad = 'name ことばが ちがう';
      for (const o of q.ch) { const h = L.G.find(x => x.n === o.s); if (!h) bad = 'name しらない なかま'; else if (!o.ok && L.conf(base, h)) bad = `name ${h.id} が まぎらわしい`; }
    }
  }
  t(`${ty}：${N}もん つくって まちがいが ない`, !bad, bad);
}

/* 10もんの セット */
for (const [ty] of L.TY) {
  const qs = L.build(ty, null);
  t(`セット ${ty}：10もん・だぶり なし`, qs.length === 10 && new Set(qs.map(q => q.key)).size === 10, qs.length);
}
for (const g of L.G) {
  const qs = L.build('all', g.id);
  t(`この なかまで れんしゅう ${g.id}：10もん つくれて ぜんぶ その なかま`, qs.length === 10 && qs.every(q => q.g === g.id), qs.length);
}

/* けっか */
const ng = rows.filter(r => !r.ok);
for (const r of ng) console.log('✗', r.name, r.detail);
console.log(`${rows.length - ng.length} / ${rows.length} こ OK`);
process.exit(ng.length ? 1 : 0);
