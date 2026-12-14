/* 評価ノート：画面(index.html)のテスト。本物のブラウザ(Chromium)で動かす
 * 実行: NODE_PATH=$(npm root -g) node --test hyoka-note/tests/ui.test.js
 * google.script.run を、Node の上で動かした Code.gs(gas-mock.js)につなぐ。 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createWorld, loadServer, loadFixture } = require('./gas-mock');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const CODE = path.join(ROOT, 'Code.gs');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const OLD = require('./fixtures/old-v2.json');
const SHOTS = process.env.HN_SHOTS || '';     // 画面写真を保存するフォルダ(空なら保存しない)
const URL = 'https://hyoka.test/';

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));

// GAS の HtmlService と同じように、index.html を body に入れて開く
async function openApp(world, opt) {
  opt = opt || {};
  const srv = loadServer(world, CODE);
  const ctx = await browser.newContext({ viewport: opt.viewport || { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  ctx.on('page', p => p.close());   // 別タブ(ダウンロード・開く)は閉じる
  await page.exposeFunction('__gas', async json => { await sleep(opt.latency == null ? 25 : opt.latency); return srv.api(json); });
  await page.addInitScript(() => {
    window.google = { script: { get run() {
      const h = {};
      const r = {
        withSuccessHandler(f) { h.ok = f; return r; },
        withFailureHandler(f) { h.ng = f; return r; },
        api(j) { window.__gas(j).then(x => h.ok && h.ok(x), e => h.ng && h.ng(e)); }
      };
      return r;
    } } };
    window.print = () => { window.__printed = (window.__printed || 0) + 1; };
  });
  await page.route(URL + '**', r => r.fulfill({ contentType: 'text/html; charset=utf-8',
    body: '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>評価ノート</title></head><body>' + HTML + '</body></html>' }));
  await page.goto(URL);
  return { page, srv, errors, ctx };
}
async function idle(page) {
  await page.waitForFunction(() => document.getElementById('ovl').style.display !== 'flex', null, { timeout: 15000 });
}
async function saved(page) {
  await page.waitForFunction(() => {
    const c = document.getElementById('saveChip');
    return c && c.textContent === '保存済み';
  }, null, { timeout: 15000 });
}
async function typePin(page, pin) {
  for (const d of pin) await page.keyboard.press(d);
  await page.keyboard.press('Enter');
}
async function shot(page, name, view) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !view });
}
function btn(page, name) { return page.getByRole('button', { name, exact: true }); }
async function noHScroll(page) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(w[0] <= w[1] + 1, '横にはみ出している: ' + w.join(' > '));
}
function recRows(world) {
  return world.active.getSheetByName('記録').dump().slice(1).filter(r => r[0] !== '');
}

/* ------------------------------------------------------------------ */
test('はじめて使う:合言葉 → クラス → 名簿 → 単元とテスト → 入力', async () => {
  const world = createWorld();
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を決めてください').waitFor();
  await typePin(page, '2580');
  await page.getByText('もう一度入力してください').waitFor();
  await typePin(page, '2580');
  await idle(page);
  await page.getByText('ようこそ、評価ノートへ').waitFor();
  await shot(page, '01-start');

  await btn(page, 'クラスを作る').click();
  await page.fill('#sfName', '2年1組');
  await btn(page, '作成する').click();
  await idle(page);
  await page.getByText('はじめにやること').waitFor();
  await shot(page, '02-home-empty');

  await btn(page, '名簿を登録').click();
  await page.fill('#bulkRoster', '青山はると\n井上さくら\n上田そうた\n7 江口ゆい\n大野りく');
  await btn(page, 'まとめて追加').click();
  await idle(page);
  await page.getByText('名簿(5人)').waitFor();
  assert.equal(await page.inputValue('#rn_' + (await page.evaluate(() => S.b.students.find(s => s['名前'] === '江口ゆい')['児童ID']))), '7');
  await page.getByText('名簿ができました').waitFor();
  await btn(page, 'ホームへ').click();

  await btn(page, 'まとめて作る').click();
  await page.getByText('単元とテストをまとめて作る').first().waitFor();
  await page.fill('input[aria-label="単元1の名前"]', 'たし算');
  // 満点(思判表 / 知技)を 50 に
  const maxes = page.locator('#modalwrap input[type=number]:not([disabled])');
  assert.equal(await maxes.count(), 2);
  await maxes.nth(0).fill('50'); await maxes.nth(1).fill('50');
  await btn(page, 'まとめて保存').click();
  await idle(page);
  await page.locator('.unitbox').filter({ hasText: 'たし算' }).waitFor();
  await shot(page, '03-home-unit');

  await page.locator('.oppline').filter({ hasText: '単元テスト' }).click();
  await page.locator('#padCol .padname').waitFor();
  await shot(page, '04-entry');
  // はじめは「横に進む(1人ずつ)」。ここでは縦に切りかえて、全員の思判表を先に入れる
  assert.match(await btn(page, '横に進む(1人ずつ)').getAttribute('class'), /on/);
  await btn(page, '縦に進む').click();
  // パッドの 50 を押す → 1番の思判表に入り、次の子へ
  await page.locator('#padCol .numgrid .nbtn', { hasText: /^50$/ }).click();
  await page.waitForFunction(() => document.querySelector('.cell.on').dataset.cell === '1_0');
  // キーボードで 45 → Enter
  await page.keyboard.type('45'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.cell.on').dataset.cell === '2_0');
  await btn(page, '欠席').click();
  await btn(page, '除外する').click();
  await btn(page, '取消').click();   // 除外を取り消す
  assert.equal(await page.locator('[data-cell="3_0"]').textContent(), 'ー');
  // 範囲外はエラーの知らせ
  await page.keyboard.type('80'); await page.keyboard.press('Enter');
  await page.getByText('0〜50点の範囲で入力してください').waitFor();
  // 全員に同じ点(未入力の子だけ)
  await btn(page, '全員に同じ点').click();
  await page.fill('#faVal', '30');
  await btn(page, '入力する').click();
  await page.getByText(/2人に 30点 を入力しました/).waitFor();
  await saved(page);
  let rows = recRows(world);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map(r => r[5] || r[8]).sort(), ['30', '30', '45', '50', '欠'].sort());
  // まとめて取消
  await btn(page, '取消').click();
  await page.getByText('2件まとめて取り消しました').waitFor();
  await saved(page);
  rows = recRows(world);
  assert.equal(rows.length, 3);

  // 横に進む・1人ずつ入力
  await btn(page, '横に進む(1人ずつ)').click();
  await btn(page, '答案の順に1人ずつ').click();
  await page.locator('.numtile').first().click();
  await page.locator('#padCol .numgrid .nbtn', { hasText: /^40$/ }).click();
  await saved(page);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('これまでのデータ(元の版)で、すべての画面がエラーなく開く', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '0000');
  await page.getByText(/合言葉がちがいます/).waitFor();
  await typePin(page, '1234');
  await idle(page);
  // 新しい版に切りかえる前に、自動でバックアップを取ってある(はじめにやることはぜんぶ終わり)
  await page.locator('.navgrid').waitFor();
  assert.equal(await page.getByText('はじめにやること').count(), 0);
  assert.equal(Object.values(world.books).filter(b => /_移行前$/.test(b.name)).length, 1);
  await shot(page, '10-old-home');

  // 算数を選ぶ
  await page.locator('.chip', { hasText: '算数' }).click();
  await page.locator('.unitbox').filter({ hasText: 'たし算' }).waitFor();
  // 成績一覧の4つのタブ
  await page.locator('.navbtn', { hasText: '成績一覧' }).click();
  await page.locator('table.gridtbl').waitFor();
  await shot(page, '11-list-kai');
  await page.selectOption('select.subjsel', { label: '算数' });
  await page.locator('.kaicell').first().waitFor();
  // 3段の見出しが、スクロールしても重ならない位置に固定されている
  const tops = await page.evaluate(() => [...document.querySelector('table.gridtbl').rows].slice(0, 3)
    .map(tr => [parseFloat(tr.querySelector('th:not(.stickL)').style.top || '0'), tr.getBoundingClientRect().height]));
  assert.equal(tops[0][0], 0);
  assert.ok(Math.abs(tops[1][0] - tops[0][1]) < 1 && Math.abs(tops[2][0] - (tops[0][1] + tops[1][1])) < 1, JSON.stringify(tops));
  // テストは点数・得点率・換算がそれぞれ出る(点数はそのまま)
  assert.ok(await page.locator('.kaicell .pt', { hasText: '48/50' }).count() >= 1);
  await btn(page, '日々の記録').click();
  await page.locator('.kaicell').first().waitFor();
  await btn(page, '評価').click();
  await page.locator('.finbtns').first().waitFor();
  await btn(page, 'テスト').click();
  await btn(page, '観点別評価').click();
  for (const m of ['内訳(日々・テスト)', '最終評価だけ', '平均と評価']) await btn(page, m).click();
  await shot(page, '12-list-kanten');
  // 算数を受けない子(大野りく)は「—」
  const row = page.locator('tr', { hasText: '大野りく' });
  assert.ok((await row.locator('td.nores[title="この教科の対象外です"]').count()) >= 1);
  await btn(page, '要見直し').click();
  await page.getByText(/要見直し\(\d+件\)/).waitFor();
  await btn(page, '未実施').click();
  await btn(page, '児童から見る').click();
  await btn(page, 'テストから見る').click();
  for (const t of ['1学期', '2学期', '3学期', '年間']) await page.locator('.seg button', { hasText: t }).first().click();

  // 最終評価を手で決める(仮の評価と変えるときも、メモはなくてよい)
  await btn(page, '観点別評価').click();
  await page.locator('tr', { hasText: '青山はると' }).locator('td.kcell').first().click();
  await page.getByText('の評価の内訳です').waitFor();
  const prov = await page.evaluate(() => { const st = S.b.students.find(x => x['名前'] === '青山はると'); const sj = subjectsWithOpps()[0]; return calcStu(st['児童ID'], sj['教科ID'], '年間')['知'].grade; });
  const other = prov === 'C' ? 'B' : 'C';
  await page.locator('#modalwrap .stepbtn.' + other).click();
  await page.fill('#dcReason', '単元末の作品で確かめたため');
  await btn(page, 'この最終評価で保存').click();
  await page.getByText('最終評価を ' + other + ' にしました').waitFor();
  await saved(page);
  const ov1 = await page.evaluate(() => { const st = S.b.students.find(x => x['名前'] === '青山はると'); return getOv(st['児童ID'], subjectsWithOpps()[0]['教科ID'], '知', '年間'); });
  assert.deepEqual([ov1.grade, ov1.reason], [other, '単元末の作品で確かめたため']);

  // Excel出力(観点別・教科ごと)
  await page.getByRole('button', { name: /Excel出力/ }).click();
  await idle(page);
  await page.getByText('Excelファイルの準備ができました').waitFor();
  await btn(page, '閉じる').click();
  await btn(page, '教科ごと').click();
  await page.getByRole('button', { name: /Excel出力/ }).click();
  await idle(page);
  await page.getByText('Excelファイルの準備ができました').waitFor();
  await btn(page, '閉じる').click();
  const out = world.active.sheets.filter(s => s.name.indexOf('出力_') === 0);
  assert.equal(out.length, 2);

  // 個人シート
  await page.locator('.jump', { hasText: '江口ゆい' }).first().click();   // 「=」で始まる名前
  await page.getByText('教科ごとの記録').waitFor();
  await btn(page, 'すべて開く').click();
  await btn(page, '懇談会用').click();
  await btn(page, '先生用').click();
  await page.fill('#memoBox', '計算が速くなった');
  await btn(page, 'メモを保存').click();
  await idle(page);
  await page.getByRole('button', { name: /Excel出力/ }).click();
  await idle(page);
  await page.getByText('Excelファイルの準備ができました').waitFor();
  await btn(page, '閉じる').click();
  await btn(page, '次の子 ›').click();
  await btn(page, '載せる項目').click();
  await btn(page, '保存').click();
  await idle(page);
  await shot(page, '13-person');
  // 個人シートの出力で「8/10」のような点が文字のまま
  const kojin = world.active.sheets.find(s => s.name.indexOf('出力_個人シート') === 0);
  const cells = [].concat(...kojin.dump());
  assert.ok(cells.some(v => typeof v === 'string' && /^\d+(\.\d+)?\/\d+$/.test(v)), '点/満点 が文字のまま');
  assert.ok(!cells.some(v => v instanceof Date), '日付に化けていない');

  // 全員印刷・使い方
  await page.goto(URL);   // 同じタブの再読み込み → 合言葉を聞かずに開く
  await page.locator('.navgrid').waitFor();
  await page.locator('.navbtn', { hasText: '成績一覧' }).click();
  await btn(page, '観点別評価').click();
  await page.getByRole('button', { name: /全員印刷/ }).click();
  await page.getByText('個人シート 一括印刷').waitFor();
  await page.getByRole('button', { name: /人分を印刷/ }).click();
  assert.equal(await page.evaluate(() => window.__printed), 1);
  await page.evaluate(() => go('guide'));
  await btn(page, 'すべて開く').click();
  await shot(page, '14-guide');

  // 設定のタブ
  await page.locator('#gearBtn').click();
  for (const t of ['名簿', '教科', '評価のルール', 'データ', '合言葉']) {
    await page.locator('.seg button', { hasText: t }).click();
    await page.waitForTimeout(50);
  }
  await shot(page, '15-settings-pin');
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('入力中に通行証が切れても、点は消えずに元の画面へ戻って保存される', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('.chip', { hasText: '算数' }).click();
  await page.locator('.unitbox').filter({ hasText: 'ひき算' }).locator('.oppline').first().click();
  await page.locator('#padCol .padname').waitFor();
  const before = recRows(world).length;
  // 通行証を消す(6時間たった・キャッシュから消えた のと同じ)
  Object.keys(world.cache).forEach(k => delete world.cache[k]);
  await page.locator('[data-cell="0_0"]').click();
  await page.keyboard.type('77'); await page.keyboard.press('Enter');
  await page.getByText('しばらく使わなかったので、もう一度入力してください').waitFor({ timeout: 8000 });
  await page.getByText('保存していない点・評価が 1件 あります').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('#padCol .padname').waitFor();   // 入力画面に戻る
  assert.equal(await page.locator('[data-cell="0_0"]').textContent(), '77');
  await saved(page);
  const r = recRows(world).find(x => x[5] === '77');
  assert.ok(r, '77点が保存されている');
  assert.equal(recRows(world).length, before);   // 既にあった記録の上書き
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('表も裏も同じ観点のテスト:面を足す・面を外すと確認が出る', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('.chip', { hasText: '算数' }).click();
  const line = page.locator('.unitbox').filter({ hasText: 'たし算' }).locator('.oppline', { hasText: '単元テスト' });
  await line.getByRole('button', { name: /を編集/ }).click();
  await page.getByText('面(答案の表・裏)ごとの観点と満点').waitFor();
  await btn(page, '＋ 面を追加').click();
  await page.selectOption('select[aria-label="3枚目の観点"]', '知');
  await page.fill('input[aria-label="3枚目の満点"]', '20');
  await btn(page, '保存').click();
  await idle(page);
  const kanten = JSON.parse(world.active.getSheetByName('評価機会').dump().find(r => r[4] === '単元テスト' && r[6] === '1学期')[8]);
  assert.deepEqual(kanten.map(f => f.id || f.k), ['知', '思', '知2']);
  // 入力画面で3枚目に入れる
  await line.click();
  await page.locator('th', { hasText: '3枚目' }).click();
  await page.locator('#padCol .numgrid .nbtn', { hasText: /^20$/ }).click();
  await saved(page);
  assert.ok(recRows(world).some(r => /\|知2$/.test(r[0]) && r[5] === '20'));
  await shot(page, '20-entry-3faces');
  // 単元ごとの一覧で、同じ観点の面が名前つきで並ぶ
  await page.evaluate(() => { LV.tab = 'kai'; go('list'); });
  await page.selectOption('select.subjsel', { label: '算数' });
  await page.locator('.kaicell .fn', { hasText: '3枚目' }).first().waitFor();
  // 2枚目(思)を外す → 確認 → 記録が消える
  await page.evaluate(() => go('home'));
  await line.getByRole('button', { name: /を編集/ }).click();
  await page.locator('button[aria-label="2枚目を外す"]').click();
  await btn(page, '保存').click();
  await page.getByText('外す面の記録が消えます').waitFor();
  await btn(page, '消して保存').click();
  await idle(page);
  const opp = world.active.getSheetByName('評価機会').dump().find(r => r[4] === '単元テスト' && r[6] === '1学期');
  assert.equal(recRows(world).filter(r => r[2] === opp[0] && r[4] === '思').length, 0);
  assert.ok(recRows(world).filter(r => r[2] === opp[0] && r[4] === '知').length > 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('スマホの幅でも横にはみ出さない', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world, { viewport: { width: 390, height: 844 } });
  await page.getByText('合言葉を入力してください').waitFor();
  await noHScroll(page);
  await shot(page, '30-sp-lock');
  await page.locator('.keypad', { hasText: /^1$/ }).click();
  await page.locator('.keypad', { hasText: /^2$/ }).click();
  await page.locator('.keypad', { hasText: /^3$/ }).click();
  await page.locator('.keypad', { hasText: /^4$/ }).click();
  await btn(page, '決定').click();
  await idle(page);
  await page.locator('.navgrid').waitFor();
  await noHScroll(page);
  await shot(page, '31-sp-home');
  await page.locator('.chip', { hasText: '算数' }).click();
  await page.locator('.oppline', { hasText: '単元テスト' }).first().click();
  await page.locator('#padCol .padname').waitFor();
  await noHScroll(page);
  await page.locator('#padCol .numgrid .nbtn', { hasText: /^45$/ }).click();
  await shot(page, '32-sp-entry', true);   // 見えている範囲だけ(パッドに表が隠れていないか)
  // 選んでいるマスが、パッドの上に見えている
  const vis = await page.evaluate(() => {
    const c = document.querySelector('.cell.on').getBoundingClientRect();
    const p = document.getElementById('padCol').getBoundingClientRect();
    return c.bottom <= p.top + 1 && c.top >= 56;
  });
  assert.ok(vis, '選んでいるマスがパッドに隠れている');
  await page.evaluate(() => go('list'));
  await noHScroll(page);
  await shot(page, '33-sp-list');
  await page.evaluate(() => go('settings', 'roster'));
  await noHScroll(page);
  await shot(page, '34-sp-settings');
  await page.evaluate(() => go('person', S.b.students[0]['児童ID']));
  await noHScroll(page);
  await page.evaluate(() => openOppForm(S.b.opps[0]['機会ID']));
  await shot(page, '35-sp-oppform');
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('持ち主でない人が最初に開くと、合言葉は決められず説明が出る', async () => {
  const world = createWorld({ activeUser: '' });
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉がまだ決まっていません').waitFor();
  await page.getByText('allowPinSetup').waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('バックアップ → 読み込みが画面から行える', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('#gearBtn').click();
  await page.locator('.seg button', { hasText: 'データ' }).click();
  await btn(page, 'バックアップを作成する').click();
  await idle(page);
  await page.getByText('バックアップができました').waitFor();
  await btn(page, '閉じる').click();
  const bk = Object.values(world.books).find(b => /バックアップ_[\d-]+_\d{4}$/.test(b.name));
  assert.ok(bk, '自分で作ったバックアップ');
  await page.fill('#rsUrl', bk.getUrl());
  await btn(page, 'このバックアップを読み込む').click();
  await btn(page, '読み込む').click();
  await idle(page);
  await page.getByText(/行を読み込みました/).waitFor();
  await page.getByText(/読み込み前/).waitFor();
  await btn(page, 'OK').click();
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
// 画面のあちこちをでたらめに押して、エラーが出ないことを確かめる(シードを変えて何回か)
// HN_MONKEY=回数 で、シードの数をふやして長く回せる
const SEEDS = process.env.HN_MONKEY ? Array.from({ length: +process.env.HN_MONKEY }, (_, i) => 101 + i * 7) : [11, 23, 37];
const STEPS = process.env.HN_MONKEY ? 300 : 160;
for (const seed of SEEDS) {
  test('でたらめ操作でもエラーが出ない(seed ' + seed + ')', async () => {
    const world = createWorld();
    loadFixture(world, OLD);
    const { page, errors, ctx } = await openApp(world, { latency: 5 });
    await page.getByText('合言葉を入力してください').waitFor();
    await typePin(page, '1234');
    await idle(page);
    let s = seed;
    const rnd = n => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
    for (let i = 0; i < STEPS; i++) {
      // 危ない操作(すべて消す・名簿の削除など)も含めて押すが、確認の小窓では半分は「キャンセル」
      const handles = await page.$$('#dlgwrap[style*="flex"] button, #modalwrap[style*="flex"] button, #modalwrap[style*="flex"] .numtile');
      let pool = handles;
      if (!pool.length) pool = await page.$$('#app button:not([disabled]), #app .oppline, #app .cell, #app .jump, #app .numtile, #app .headcell, #app td.kcell, #app .abcpad .stepbtn, #hdr .brand, #gearBtn');
      if (!pool.length) break;
      const el = pool[rnd(pool.length)];
      try { if (await el.isVisible()) await el.click({ timeout: 1500 }); } catch (e) {}
      if (rnd(5) === 0) await page.keyboard.press(String(rnd(10)));
      if (rnd(9) === 0) await page.keyboard.press('Enter');
      await page.waitForTimeout(15);
    }
    await page.waitForTimeout(1500);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

/* ------------------------------------------------------------------ */
function koRows(world, name) {
  return world.active.getSheetByName(name).dump().slice(1).filter(r => r[0] !== '');
}
test('行動の記録:一覧で○をつけ外し、メモを何人かまとめて書き、書き直し・消し、項目の説明とExcel出力が使える', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world, { viewport: { width: 1024, height: 768 } });
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('.navbtn', { hasText: '行動の記録' }).click();
  await page.locator('table.kotbl').waitFor();
  // 12項目が、様式の順(安全〜約束・きまり)で並ぶ
  const heads = await page.locator('table.kotbl th.kohd').allTextContents();
  assert.equal(heads.length, 13);
  assert.equal(heads[0], '1安全'); assert.equal(heads[11], '12約束・きまり'); assert.equal(heads[12], '○の数');
  await btn(page, '1学期').click();
  await noHScroll(page);
  await shot(page, '80-ko-list', true);
  // ○をつける → 保存される。もう一度押すと外れる
  const sts = await page.evaluate(() => allStudents().map(s => s['児童ID']));
  const cell = (r, c) => page.locator('table.kotbl tr').nth(r + 1).locator('td.kocell').nth(c);
  await cell(0, 0).locator('.kobtn').click();
  await cell(1, 0).locator('.kobtn').click();
  await cell(0, 11).locator('.kobtn').click();
  assert.equal(await cell(0, 0).locator('.kobtn').textContent(), '○');
  await saved(page);
  assert.deepEqual(koRows(world, '行動の記録').map(r => r[0]).sort(), [sts[0] + '|k01|1学期', sts[1] + '|k01|1学期', sts[0] + '|k12|1学期'].sort());
  assert.equal(await page.locator('table.kotbl tr.cntrow td.kosum').first().textContent(), '2');
  assert.equal(await page.locator('table.kotbl tr').nth(1).locator('td.kosum').textContent(), '2');
  await cell(1, 0).locator('.kobtn').click();
  await saved(page);
  assert.equal(koRows(world, '行動の記録').length, 2);
  // 読み込み直しても残る。ほかの学期には出ない
  await page.evaluate(() => reloadBundle().then(render));
  assert.equal(await cell(0, 0).locator('.kobtn').textContent(), '○');
  await btn(page, '2学期').click();
  assert.equal(await cell(0, 0).locator('.kobtn').textContent(), '');
  await btn(page, '年間').click();
  assert.equal(await cell(0, 0).locator('.koterms').textContent(), '1');   // 年間では、○をつけた学期が小さく出る
  await btn(page, '1学期').click();
  // 項目名を押すと、趣旨と具体的な姿の例
  await page.locator('table.kotbl th.kohd').nth(0).click();
  await page.locator('#modalwrap').getByText('安全に気を付け，時間を守り，物を大切にし', { exact: false }).waitFor();
  assert.ok(await page.locator('#modalwrap .koul li').count() >= 5);
  await shot(page, '81-ko-item', true);
  await btn(page, '閉じる').click();

  // メモを書く:日付から学期が決まる。項目・子どもを選んでも、書きかけのメモは消えない
  await page.locator('.seg button', { hasText: 'メモを書く' }).click();
  await page.fill('#kwDate', '2026-10-05');
  await page.locator('#kwDate').dispatchEvent('change');
  assert.equal(await page.inputValue('#kwTerm'), '2学期');
  await page.fill('#kwText', '<b>休み時間</b>に "友達" を誘った');
  await page.locator('.kochips .chip', { hasText: '8. 仲よく' }).click();
  assert.equal(await page.inputValue('#kwText'), '<b>休み時間</b>に "友達" を誘った');
  await page.locator('.kochips.stu .chip').nth(0).click();
  await page.locator('.kochips.stu .chip').nth(2).click();
  await page.locator('.kochips.stu .chip').nth(3).click();
  await page.locator('.kochips.stu .chip').nth(3).click();   // 押し直すと外れる
  await btn(page, '2人に保存').waitFor();
  await page.locator('.koexbtn').first().click();             // 例を押すとメモに足される
  const txt = await page.inputValue('#kwText');
  assert.ok(txt.startsWith('<b>休み時間</b>に "友達" を誘った。困っている友達に'), txt);
  await shot(page, '82-ko-write', true);
  await btn(page, '2人に保存').click();
  await idle(page);
  await page.getByText('2人にメモを保存しました').waitFor();
  let memos = koRows(world, '行動メモ');
  assert.equal(memos.length, 2);
  assert.deepEqual(memos.map(r => r[2]).sort(), [sts[0], sts[2]].sort());
  assert.ok(memos.every(r => r[3] === 'k08' && r[4] === '2学期' && r[5] === '2026-10-05' && r[6] === txt));
  assert.equal(await page.inputValue('#kwText'), '');
  assert.equal(await page.inputValue('#kwDate'), '2026-10-05');          // 日付はそのまま(続けて書ける)
  assert.equal(await page.locator('.kochips.stu .chip.on').count(), 0);
  // 最近のメモ:文字はそのまま出る(タグとして解釈されない)
  assert.equal(await page.locator('.komemo .kotext b').count(), 0);
  await page.locator('.komemo .kotext', { hasText: '<b>休み時間</b>' }).first().waitFor();
  // 子を選ばない・空のメモは保存しない
  await btn(page, '保存').click();
  await page.getByText('見つけた子を選んでください').waitFor();

  // 一覧(2学期):メモの数 → その子のページ(項目の説明が開いている)
  await page.locator('.seg button', { hasText: '一覧と○' }).click();
  await btn(page, '2学期').click();
  await cell(0, 7).locator('.kocnt', { hasText: 'メモ1' }).click();
  await page.locator('.kostu').waitFor();
  await page.locator('.kocard').nth(7).locator('.koshushi', { hasText: '身近にいる人々に温かい心で接し' }).waitFor();
  await shot(page, '83-ko-stu');
  // 児童ごと:年間の○もつけられる
  await page.locator('.kocard').nth(7).locator('.kobtn', { hasText: '年' }).click();
  await saved(page);
  assert.ok(koRows(world, '行動の記録').some(r => r[0] === sts[0] + '|k08|年間'));
  // メモを書き直す・消す
  await page.locator('.kocard').nth(7).getByRole('button', { name: '直す' }).click();
  await page.fill('#kmText', 'けんかのあと自分から謝った');
  await btn(page, '書き直す').click();
  await idle(page);
  memos = koRows(world, '行動メモ');
  assert.equal(memos.find(r => r[2] === sts[0])[6], 'けんかのあと自分から謝った');
  await page.locator('.kocard').nth(7).getByText('けんかのあと自分から謝った').waitFor();
  await page.locator('.kocard').nth(7).getByRole('button', { name: '直す' }).click();
  await btn(page, 'このメモを消す').click();
  await btn(page, '消す').click();
  await idle(page);
  assert.equal(koRows(world, '行動メモ').length, 1);
  // 小窓から新しく書く(学期はいま見ている学期)
  await page.locator('.kocard').nth(1).getByRole('button', { name: '＋ メモを書く' }).click();
  await page.fill('#kmText', '自分から先にあいさつした');
  await btn(page, '保存').click();
  await idle(page);
  memos = koRows(world, '行動メモ');
  assert.equal(memos.length, 2);
  assert.deepEqual(memos.find(r => r[6] === '自分から先にあいさつした').slice(2, 5), [sts[0], 'k02', '2学期']);
  // 次の子へ
  await btn(page, '次の子 ›').click();
  assert.equal(await page.evaluate(() => KV.stu), sts[1]);
  await btn(page, '‹ 前の子').click();
  assert.equal(await page.evaluate(() => KV.stu), sts[0]);

  // 項目の説明:12項目すべて
  await page.locator('.seg button', { hasText: '項目の説明' }).click();
  assert.equal(await page.locator('.kogrid .koitem').count(), 12);
  await page.getByText('約束やきまりを守って生活し，みんなが使うものを大切にする。').waitFor();
  await page.getByText('十分満足できる状況にあると判断されるとき', { exact: false }).waitFor();
  await shot(page, '84-ko-items');

  // Excel出力
  await page.locator('.seg button', { hasText: '一覧と○' }).click();
  await btn(page, '1学期').click();
  await btn(page, 'Excel出力').click();
  await idle(page);
  await page.getByText('Excelファイルの準備ができました').waitFor();
  await btn(page, '閉じる').click();
  const out = world.active.sheets.find(s => s.name.indexOf('出力_行動の記録') === 0).dump();
  const flat = out.map(r => r.join('|')).join('\n');
  assert.match(flat, /行動の記録\(1学期\)/);
  assert.match(flat, /1\. 安全\|2\. あいさつ/);
  const first = await page.evaluate(() => allStudents()[0]['名前']);
  const row = out.find(r => r[1] === first);
  assert.equal(row[2], '○'); assert.equal(row[13], '○'); assert.equal(row[14], 2);

  // 開き直しても○とメモは残っている
  await page.reload();
  await idle(page);
  await page.locator('.navbtn', { hasText: '行動の記録' }).click();
  await btn(page, '1学期').click();
  assert.equal(await cell(0, 0).locator('.kobtn').textContent(), '○');
  await btn(page, '2学期').click();
  assert.equal(await cell(0, 1).locator('.kocnt').textContent(), 'メモ1');
  assert.deepEqual(errors, []);

  // スマホの幅:どのタブも横にはみ出さない
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => go('koudou'));
  for (const tab of ['list', 'write', 'items', 'stu']) {
    await page.evaluate(t => { KV.stu = allStudents()[0]['児童ID']; koTab(t); }, tab);
    await noHScroll(page);
    await shot(page, '85-ko-sp-' + tab, tab === 'list');
  }
  await page.evaluate(() => openKoMemo(allStudents()[0]['児童ID'], 'k05'));
  await noHScroll(page);
  await shot(page, '86-ko-sp-modal', true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('GAS の外(GitHub など)で開くと、使いかたの案内が出る', async () => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(URL + '**', r => r.fulfill({ contentType: 'text/html; charset=utf-8',
    body: '<!doctype html><html><head><meta charset="utf-8"></head><body>' + HTML + '</body></html>' }));
  await page.goto(URL);
  await page.getByText('Apps Script に貼り付けて使います').waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('日々の記録:A・B・C で付け、重み・判断基準を使い、観点別評価に平均と仮の評価が出る', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('.chip', { hasText: '算数' }).click();
  // 前の版の見取り(青山90・井上70・上田100・江口40点、算数は A85%/B55%)は A・B・A・C に直っている。
  // 大野りくは算数を受けないので出ず、加藤みおは除外のまま
  const note = page.locator('.unitbox').filter({ hasText: 'たし算' }).locator('.oppline', { hasText: 'ノート' });
  await note.click();
  await page.locator('#padCol .abcpad').waitFor();
  const cells = await page.$$eval('.entrytbl td.cell', tds => tds.map(td => td.textContent.trim()));
  assert.deepEqual(cells.slice(0, 5), ['A', 'B', 'A', 'C', '除外']);
  // 新しく日々の記録を作る(判断基準・重み2・種類)
  await page.evaluate(() => go('home'));
  await page.locator('.unitbox').filter({ hasText: 'ひき算' }).getByRole('button', { name: /日々の記録を追加/ }).click();
  await page.locator('#ofType button', { hasText: '日々の記録' }).click();
  await page.fill('#ofName', 'ワークシート');
  await page.selectOption('#ofKind', 'ワークシート');
  await page.fill('#ofWeight', '2');
  await page.selectOption('select[aria-label="1枚目の観点"]', '思');
  await page.fill('input[aria-label="1枚目の判断基準"]', 'Bは、理由を1つ書けていればよい');
  await btn(page, '追加').click();
  await idle(page);
  const ws = page.locator('.unitbox').filter({ hasText: 'ひき算' }).locator('.oppline', { hasText: 'ワークシート' });
  await ws.click();
  await page.locator('.critbox', { hasText: 'Bは、理由を1つ書けていればよい' }).waitFor();
  await shot(page, '40-daily-entry');
  // ボタンで A、キーボードで b → Enter、3 → Enter
  await page.locator('#padCol .abcpad .stepbtn.A').click();
  await page.keyboard.type('b'); await page.keyboard.press('Enter');
  await page.keyboard.type('3'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.cell.on').dataset.cell === '3_0');
  // 2番の子だけ重み3
  await page.locator('[data-cell="1_0"]').click();
  await page.locator('.wrow .nbtn', { hasText: '×3' }).click();
  await saved(page);
  const opp = world.active.getSheetByName('評価機会').dump().find(r => r[4] === 'ワークシート');
  assert.deepEqual([opp[5], opp[10], opp[11], JSON.parse(opp[8])[0].max], ['見取り', '2', 'ワークシート', 3]);
  const rows = recRows(world).filter(r => r[2] === opp[0]);
  assert.deepEqual(rows.map(r => r[5]).sort(), ['2', '3', '3']);
  assert.equal(rows.find(r => r[5] === '2')[11], '3');
  // 観点別評価:件数・平均・仮の評価が出て、要見直しには色が付く
  await page.evaluate(() => { LV.tab = 'kanten'; LV.show = 'eval'; go('list'); });
  await page.locator('td.kcell .kc1').first().waitFor();
  await shot(page, '41-kanten-eval');
  const cell = await page.evaluate(() => {
    const st = S.b.students.find(x => x['名前'] === '井上さくら');
    const sj = S.b.subjects.find(x => x['教科名'] === '算数');
    const x = calcStu(st['児童ID'], sj['教科ID'], '年間')['思'];
    return { avg: x.avg, n: x.n, grade: x.grade, basis: x.basis, review: x.review, mix: HyokaCalc.evaluate({ kan: '思', daily: x.dItems.map(d => ({ v: d.v, w: d.w })), tests: x.tItems.filter(t => t.v != null).map(t => ({ v: t.v, w: t.opp['重み'] ? +t.opp['重み'] : null, raw: t.t.raw, max: t.t.max })) }, HyokaCalc.rules({ method: 'mix', v: 2 })) };
  });
  // 井上さくら 算数・思(方式3):テストの合計 45/50 = 90% → A。境目から5ポイント以内なので要見直し。
  // 日々の記録 B(2) は 1.5 未満ではないので下げない
  assert.equal(cell.basis, 'pct'); assert.ok(Math.abs(cell.avg - 90) < 1e-9); assert.equal(cell.grade, 'A'); assert.equal(cell.review, true);
  // 方式1なら (3×2 + 2×3)÷5 = 2.4 → B
  assert.ok(Math.abs(cell.mix.avg - 2.4) < 1e-9); assert.equal(cell.mix.grade, 'B');
  assert.ok(await page.locator('td.kcell.rev').count() >= 1);
  // マスを押すと内訳(日々の記録・テスト・平均・仮の評価)
  await page.locator('tr', { hasText: '井上さくら' }).locator('td.kcell.rev').first().click();
  await page.getByText('の評価の内訳です').waitFor();
  await page.locator('#modalwrap .decsum', { hasText: 'テストの合計得点率 → A' }).waitFor();
  await page.locator('#modalwrap .decsum', { hasText: '90%' }).waitFor();
  await shot(page, '43-decide', true);
  await btn(page, '閉じる').click();
  await btn(page, '要見直し').click();
  await page.locator('.oppline', { hasText: '井上さくら' }).first().waitFor();
  await page.evaluate(() => go('person', S.b.students.find(x => x['名前'] === '井上さくら')['児童ID']));
  await btn(page, 'すべて開く').click();
  await shot(page, '44-person');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => go('entry', S.b.opps.find(o => o['機会名'] === 'ワークシート')['機会ID']));
  await page.locator('#padCol .abcpad').waitFor();
  await noHScroll(page);
  await shot(page, '45-sp-daily', true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('評価のルール:方式2に切りかえて保存すると、すべての画面に反映される。おかしな値は保存しない', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.evaluate(() => go('settings', 'rule'));
  await page.getByText('1. 集計のしかた').waitFor();
  await shot(page, '42-rule');
  await page.fill('#rGradeA', '1.2');
  await btn(page, '保存').click();
  await page.getByText(/判定は「Aの基準 > Bの基準」/).waitFor();
  await page.fill('#rGradeA', '2.5');
  await page.locator('input[name="rMethod"][value="split"]').check();
  await page.locator('#rRuleOn').check();
  await btn(page, '保存').click();
  await idle(page);
  await page.getByText('評価のルールを保存しました').waitFor();
  const saved = JSON.parse(world.active.getSheetByName('設定').dump().find(r => r[1] === '評価ルール')[2]);
  assert.equal(saved.method, 'split'); assert.equal(saved.ruleOn, true);
  await page.evaluate(() => { LV.tab = 'kanten'; go('list'); });
  await page.getByText('方式2(分けて合成) ・ テスト基準ルールON').waitFor();
  await page.evaluate(() => go('settings', 'rule'));
  await btn(page, 'はじめの値に戻す').click();
  await btn(page, 'OK').click();
  await idle(page);
  assert.equal(await page.evaluate(() => rulesNow().method), 'test');
  // 方式3の値を変えて保存
  await page.fill('#rAdjMargin', '8'); await page.fill('#rAdjUp', '1.2');
  await btn(page, '保存').click();
  await page.getByText(/「上げる値」>「下げる値」/).waitFor();
  await page.fill('#rAdjUp', '2.6');
  await btn(page, '保存').click();
  await page.getByText('評価のルールを保存しました').waitFor();
  await idle(page);
  const s3 = JSON.parse(world.active.getSheetByName('設定').dump().find(r => r[1] === '評価ルール')[2]);
  assert.deepEqual([s3.method, s3.adjMargin, s3.adjUp, s3.v], ['test', 8, 2.6, 2]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('教材のテストから入れる:3学期の国語・算数のテストと主体の補助簿の列が、配点どおりに入る', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.getByText('3学期のテスト').waitFor();
  await btn(page, '入れる内容を見る').click();
  await page.getByText('教材のテストから入れる').first().waitFor();
  // はじめは3学期のものだけにチェック(国語6・算数6)
  assert.equal(await page.locator('.catrow input:checked').count(), 12);
  await shot(page, '50-catalog', true);
  await btn(page, '入れる').click();
  await idle(page);
  await page.getByText('12単元を入れました').waitFor();
  assert.equal(await page.getByText('3学期のテスト').count(), 0);   // 案内は消える
  const opps = world.active.getSheetByName('評価機会').dump().slice(1);
  const units = world.active.getSheetByName('単元').dump().slice(1);
  const subj = n => world.active.getSheetByName('教科').dump().find(r => r[2] === n)[0];
  const unitId = (s, n) => units.find(u => u[2] === subj(s) && u[3] === n)[0];
  const test = (s, n) => JSON.parse(opps.find(o => o[3] === unitId(s, n) && o[5] === 'テスト')[8]);
  const sum = (s, k, kimatsu) => ['国語', '算数'].indexOf(s) < 0 ? 0 :
    units.filter(u => u[2] === subj(s) && u[4] === '3学期').reduce((a, u) => {
      const o = opps.find(x => x[3] === u[0] && x[5] === 'テスト'); if (!o) return a;
      if (!kimatsu && /まとめテスト/.test(o[4])) return a;
      return a + JSON.parse(o[8]).filter(f => f.k === k).reduce((b, f) => b + f.max, 0);
    }, 0);
  // 国語:3学期制 期末あり 知技500・思判表500 / 期末なし 400・400(テストの構成表と同じ)
  assert.deepEqual([sum('国語', '知', true), sum('国語', '思', true), sum('国語', '知', false), sum('国語', '思', false)], [500, 500, 400, 400]);
  assert.deepEqual(test('国語', 'あなのやくわり'), [{ k: '思', max: 100, label: '表' }, { k: '知', max: 100, label: '裏' }]);
  assert.deepEqual(test('算数', 'はこの形').map(f => f.k + f.max), ['知50', '思50']);
  assert.deepEqual(test('算数', '分数').map(f => f.k + f.max), ['知50']);
  // 主体の補助簿の列
  const shutai = (s, n) => opps.find(o => o[3] === unitId(s, n) && o[5] === '見取り');
  const s1 = JSON.parse(shutai('算数', 'かけ算のきまり')[8]);
  assert.deepEqual(s1.map(f => f.label), ['学習意欲', '粘り強さ', '協働', '自己調整', '活用', 'テストコラム']);
  assert.deepEqual(s1.map(f => f.id || f.k), ['主', '主2', '主3', '主4', '主5', '主6']);
  assert.match(JSON.parse(shutai('国語', 'お手紙')[8])[0].crit, /場面の様子に着目して、登場人物の行動や思いを想像しようとしている/);
  assert.equal(shutai('国語', '二年の漢字のまとめ'), undefined);
  // もう一度開くと「入れてあります」で、重ねて入らない
  await page.locator('.unitbox').first().waitFor();
  await btn(page, '教材のテストから入れる').click();
  assert.equal(await page.locator('.catrow input:checked').count(), 0);
  assert.ok(await page.getByText('入れてあります').count() >= 12);
  await btn(page, 'キャンセル').click();
  // 算数の主体(補助簿)に入力:6列のうち付けたものだけで平均
  await page.locator('.chip', { hasText: '算数' }).click();
  await page.locator('.unitbox').filter({ hasText: 'かけ算のきまり' }).locator('.oppline', { hasText: '主体(補助簿)' }).click();
  await page.locator('th', { hasText: '粘り強さ' }).waitFor();
  await page.locator('.critbox', { hasText: '自分の考えを持ち' }).waitFor();
  await shot(page, '51-shutai-entry');
  await btn(page, '横に進む(1人ずつ)').click();
  await page.locator('#padCol .abcpad .stepbtn.A').click();   // 学習意欲 A
  await page.locator('#padCol .abcpad .stepbtn.B').click();   // 粘り強さ B
  await saved(page);
  const x = await page.evaluate(() => {
    const st = allStudents()[0], sj = S.b.subjects.find(s => s['教科名'] === '算数');
    return calcStu(st['児童ID'], sj['教科ID'], '3学期')['主'];
  });
  assert.equal(x.nDaily, 2); assert.ok(Math.abs(x.avg - 2.5) < 1e-9);
  // 補助簿の文言を、判断基準に選んで入れられる
  await page.evaluate(() => go('home'));
  await page.locator('.unitbox').filter({ hasText: 'かけ算のきまり' }).getByRole('button', { name: /日々の記録を追加/ }).click();
  await page.locator('#ofType button', { hasText: '日々の記録' }).click();
  await page.fill('#ofName', 'ノート');
  await page.selectOption('select[aria-label="1枚目に補助簿の文言を入れる"]', '算数|1');
  assert.equal(await page.inputValue('input[aria-label="1枚目の判断基準"]'), '課題に対し、粘り強く取り組んでいたか。');
  await btn(page, 'キャンセル').click();
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('転入生:来る前のテストを対象外にでき、入力は1人ずつ横に進み、除外のマスは飛ばす', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.evaluate(() => go('settings', 'roster'));
  await page.fill('#bulkRoster', '新井ひなた');
  await btn(page, 'まとめて追加').click();
  await page.getByText('途中から来た子ですか?').waitFor();
  await btn(page, '対象外を選ぶ').click();
  await page.getByText('途中から来た子:新井ひなたさん').waitFor();
  await shot(page, '60-transfer', true);
  const info = await page.evaluate(() => {
    const st = S.b.students.find(s => s['名前'] === '新井ひなた');
    const done = S.b.opps.filter(o => takes(st['児童ID'], o['教科ID']) && shownSubjects().some(s => s['教科ID'] === o['教科ID']) && faces(o).length && oppDone(o, st['児童ID']));
    return { id: st['児童ID'], done: done.map(o => o['機会ID']) };
  });
  assert.ok(info.done.length >= 2);
  assert.equal(await page.locator('#trList input:checked').count(), info.done.length);
  await btn(page, 'これで決める').click();
  await page.getByText(info.done.length + '件を対象外にしました').waitFor();
  await saved(page);
  const exc = recRows(world).filter(r => r[3] === info.id);
  assert.ok(exc.length >= info.done.length);
  assert.ok(exc.every(r => r[8] === '除' && r[5] === ''));
  // 名簿のボタンに件数が出る
  await page.locator('button', { hasText: '(' + info.done.length + '件 対象外)' }).waitFor();
  // 入力画面:新井さんのマスは「除外」。進み具合の分母にも入らない
  const opp = await page.evaluate(id => {
    const o = S.b.opps.find(x => x['機会ID'] === id && x['種別'] === 'テスト' && faces(x).length >= 2) || S.b.opps.find(x => x['機会ID'] === id);
    return o['機会ID'];
  }, info.done.find(id => true));
  await page.evaluate(id => go('entry', id), opp);
  await page.locator('#padCol .padname').waitFor();
  const st = await page.evaluate(() => { const o = curOpp(); const sts = rosterOf(o['教科ID']); return { n: sts.length, f: faces(o).length, last: sts.length - 1, prog: oppProgress(o) }; });
  assert.ok(st.prog.exc >= st.f);
  const lastCells = await page.$$eval(`.entrytbl tr:last-child td.cell`, tds => tds.map(t => t.textContent.trim()));
  assert.ok(lastCells.every(t => t === '除外'));
  // 横に進む:1人の全部の面 → 次の子。最後の子(除外)は飛ばす
  await page.locator(`[data-cell="${st.last - 1}_${st.f - 1}"]`).click();
  await page.evaluate(() => putVal(curOpp()['種別'] === 'テスト' ? 0 : 'B'));
  await page.getByText('最後のマスです').waitFor();
  assert.equal(await page.evaluate(() => document.querySelector('.cell.on').dataset.cell), `${st.last - 1}_${st.f - 1}`);
  await page.locator('[data-cell="0_0"]').click();
  if (st.f > 1) {
    await page.evaluate(() => putVal(curOpp()['種別'] === 'テスト' ? 1 : 'A'));
    assert.equal(await page.evaluate(() => document.querySelector('.cell.on').dataset.cell), '0_1');
  }
  // チェックを外すと対象にもどる
  await page.evaluate(id => go('settings', 'roster'), null);
  await page.locator('button', { hasText: '途中から' }).last().click();
  await btn(page, 'すべて外す').click();
  await btn(page, 'これで決める').click();
  await page.getByText(info.done.length + '件を対象にもどしました').waitFor();
  await saved(page);
  assert.equal(recRows(world).filter(r => r[3] === info.id).length, 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('AIへの依頼文:名前・番号・クラス名を入れずに作ってコピーでき、AIには送らない', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const names = world.active.getSheetByName('名簿').dump().slice(1).map(r => r[3]).filter(x => x);
  const clsName = world.active.getSheetByName('クラス').dump()[1][1];
  const { page, errors, ctx } = await openApp(world);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  const stuId = await page.evaluate(() => allStudents()[0]['児童ID']);
  // メモに名前を書いておく(「メモも入れる」を選んだときだけ、伏せて入る)
  await page.evaluate(([id, n]) => { S.sho[id + '|年間'] = n + 'さんと協力して発表した'; }, [stuId, names[1]]);
  await page.evaluate(id => go('person', id), stuId);
  await btn(page, 'AIへの依頼文を作る').click();
  await page.getByText('このアプリからAIには送りません。', { exact: false }).first().waitFor();
  let sent = await page.inputValue('#aiSend');
  assert.match(sent, /【記録】小学生1人/);
  assert.match(sent, /■ 算数/);
  assert.match(sent, /成果\(よくできていること\)/);
  assert.ok(!sent.includes('先生のメモ'));
  for (const n of names.concat([clsName])) assert.ok(!sent.includes(n), '依頼文に ' + n + ' が入っている');
  await page.check('#aiMemo');
  sent = await page.inputValue('#aiSend');
  assert.match(sent, /〇〇さんと協力して発表した/);
  for (const n of names.concat([clsName])) assert.ok(!sent.includes(n), '依頼文に ' + n + ' が入っている');
  await shot(page, '61-ai', true);
  await btn(page, '依頼文をコピー').click();
  await page.getByText('コピーしました', { exact: false }).first().waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), sent);
  assert.equal(await btn(page, 'AIに書いてもらう').count(), 0);
  assert.equal(world.fetches.length, 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* ------------------------------------------------------------------ */
test('成績一覧(教科ごと)の評価タブ:テストの合計得点率・日々の記録の平均・仮の評価の横で、最終評価を A・B・C ボタンで決める(メモ不要)。テストのない教科も決められる', async () => {
  const world = createWorld();
  loadFixture(world, OLD);
  const { page, errors, ctx } = await openApp(world);
  await page.getByText('合言葉を入力してください').waitFor();
  await typePin(page, '1234');
  await idle(page);
  // テスト・日々の記録・評価 の3つのタブ
  await page.evaluate(() => { const s = S.b.subjects.find(x => x['教科名'] === '算数'); LV.tab = 'kai'; LV.term = '年間'; LV.subj = s['教科ID']; go('list'); });
  for (const t of ['テスト', '日々の記録', '評価']) await page.locator('.kindtabs button', { hasText: t }).waitFor();
  await page.locator('.kindtabs button', { hasText: 'テスト' }).click();
  await page.locator('.kaicell').first().waitFor();
  assert.equal(await page.locator('.finbtns').count(), 0);   // テストのタブには最終評価を出さない
  await page.locator('.kindtabs button', { hasText: '評価' }).click();
  await page.locator('.finbtns').first().waitFor();
  await shot(page, '70-eval');
  // 画面の数字と、記録から自分で数えた数字が合う
  const exp = await page.evaluate(() => {
    // 最終評価をまだ手で決めていない、仮の評価のある子を使う
    const sts = rosterOf(LV.subj);
    const i = sts.findIndex(st => !getOv(st['児童ID'], LV.subj, '知', '年間') && calcStu(st['児童ID'], LV.subj, '年間')['知'].grade);
    const id = sts[i]['児童ID'];
    const tests = oppsOfSubject(LV.subj, '年間', 'テスト');
    const by = k => { let raw = 0, max = 0; tests.forEach(x => faces(x.o).filter(f => f.k === k).forEach(f => { const r = faceResult(x.o, f, id); if (r && r.pct != null) { raw += r.raw; max += r.max; } })); return { raw, max }; };
    const cols = evalCols().cols.map(c => c.k + (c.t ? 't' : ''));
    const x = calcStu(id, LV.subj, '年間');
    return { i, id, chi: by('知'), cols, dChi: x['知'].dailyAvg, prov: x['知'].grade };
  });
  assert.equal(exp.cols[0], '知t');
  assert.deepEqual(exp.cols.filter(c => c[0] === '主'), exp.cols.indexOf('主') >= 0 ? ['主'] : []);   // 主体はテストの欄を出さない
  const row = page.locator('table.evtbl tr').nth(2 + exp.i);
  // 1つの観点は2マス:[テストの合計得点率・日々の記録の平均] [仮 │ 最終評価]
  const cells = await row.locator('td.evcell').allTextContents();
  const pct = o => (Math.round(o.raw / o.max * 1000) / 10) + '%';
  assert.ok(cells[0].includes(pct(exp.chi)), cells[0]);
  assert.match(await row.locator('td.evmat').first().locator('.evl').first().getAttribute('title'), new RegExp(`${exp.chi.raw}/${exp.chi.max}点`));
  if (exp.dChi != null) assert.ok(cells[0].includes((Math.round(exp.dChi * 100) / 100).toFixed(2)), cells[0]);
  // 1人の3つの観点が、横にスクロールしなくても見える(1280・1024・縦向きのタブレット)
  for (const [w, h] of [[1280, 860], [1024, 768], [820, 1180]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(250);
    const o = await page.evaluate(() => { const wr = document.querySelector('#app .tblwrap'); return [wr.scrollWidth, wr.clientWidth, parseFloat(wr.style.maxHeight), innerHeight - wr.getBoundingClientRect().top]; });
    assert.ok(o[0] <= o[1], `${w}px:横にはみ出す ${o}`);
    assert.ok(Math.abs(o[2] - Math.max(320, o[3] - 10)) < 2, `${w}px:表の高さが画面の下まで ${o}`);
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  // 最終評価:仮と違うものを押すと、メモなしでそのまま保存
  const other = exp.prov === 'A' ? 'B' : 'A';
  const fin = () => page.locator('table.evtbl tr').nth(2 + exp.i).locator('.finbtns').first();
  await fin().locator('.finbtn', { hasText: other }).click();
  // 画面はすぐに切りかわり、「保存中…」の幕は出ない(保存はうしろで)
  assert.equal(await page.evaluate(() => document.getElementById('ovl').style.display), 'none');
  await page.getByText(`最終評価を ${other} にしました`).waitFor();
  assert.equal(await fin().locator('.finbtn.on').textContent(), other);
  await saved(page);
  const ov = () => world.active.getSheetByName('確定評価').dump().find(r => r[2] === exp.id && r[4] === '知' && r[5] === '年間');
  assert.deepEqual([ov()[6], ov()[7]], [other, '']);
  assert.equal(await fin().locator('.finbtn.on').textContent(), other);
  // 同じものをもう一度押すと仮の評価に戻る
  await fin().locator('.finbtn', { hasText: other }).click();
  await page.getByText('仮の評価に戻しました').waitFor();
  await saved(page);
  assert.equal(ov(), undefined);
  assert.equal(await fin().locator('.finbtn.on').count(), 0);
  assert.equal(await fin().locator('.finbtn.prov').textContent(), exp.prov);
  // 仮と同じものを押しても何も保存しない
  await fin().locator('.finbtn', { hasText: exp.prov }).click();
  await page.getByText(`仮の評価(${exp.prov})がそのまま最終評価になっています`).waitFor();
  // 内訳の画面からも、メモなしで変えられる
  await page.locator('table.evtbl tr').nth(2 + exp.i).locator('.evprov').first().click();
  await page.getByText('の評価の内訳です').waitFor();
  await page.locator('#modalwrap .stepbtn.' + other).click();
  await btn(page, 'この最終評価で保存').click();
  await page.getByText(`最終評価を ${other} にしました`).waitFor();
  await saved(page);
  assert.deepEqual([ov()[6], ov()[7]], [other, '']);
  // 続けて何度も押しても、最後に押したものが保存される(ほかの子も続けて押せる)
  const fin2 = () => page.locator('table.evtbl tr').nth(2 + exp.i).locator('.finbtns').nth(1);
  for (const g of ['C', 'A', 'C']) await fin().locator('.finbtn', { hasText: g }).click();
  await fin2().locator('.finbtn', { hasText: 'C' }).click();
  await saved(page);
  assert.equal(ov()[6], 'C');
  const ov2 = world.active.getSheetByName('確定評価').dump().find(r => r[2] === exp.id && r[4] === '思' && r[5] === '年間');
  const prov2 = await page.evaluate(id => calcStu(id, LV.subj, '年間')['思'].grade, exp.id);
  if (prov2 === 'C') assert.ok(!ov2); else assert.equal(ov2[6], 'C');
  // 保存の途中で通行証が切れても、合言葉を入れ直せば消えずに保存される
  Object.keys(world.cache).forEach(k => delete world.cache[k]);
  await fin().locator('.finbtn', { hasText: other }).click();   // 仮と違う評価(いまは C)
  await page.getByText('しばらく使わなかったので、もう一度入力してください').waitFor({ timeout: 8000 });
  await page.getByText('保存していない点・評価が 1件 あります').waitFor();
  await typePin(page, '1234');
  await idle(page);
  await page.locator('table.evtbl').waitFor();   // 評価タブに戻る
  assert.equal(await fin().locator('.finbtn.on').textContent(), other);
  await saved(page);
  assert.equal(ov()[6], other);
  // 要見直しの子だけにしぼる
  await page.getByLabel(/要見直しの子だけ/).check();
  const nRev = await page.evaluate(() => rosterOf(LV.subj).filter(st => evalCols().cols.some(c => calcStu(st['児童ID'], LV.subj, '年間')[c.k].review)).length);
  assert.equal(await page.locator('table.evtbl tr:has(.finbtns)').count(), nRev);
  await page.getByLabel(/要見直しの子だけ/).uncheck();
  // 換算の基準をこの画面で変える(おかしな値は保存しない)
  await page.fill('#cvA', '40'); await page.fill('#cvB', '60');
  await btn(page, '基準を保存').click();
  await page.getByText('換算の基準は', { exact: false }).first().waitFor();
  await page.fill('#cvA', '80'); await page.fill('#cvB', '40');
  await btn(page, '基準を保存').click();
  await page.getByText('換算の基準を A 80%以上・B 40%以上 にしました').waitFor();
  const rules = JSON.parse(world.active.getSheetByName('設定').dump().find(r => r[1] === '評価ルール')[2]);
  assert.deepEqual([rules.convA, rules.convB], [80, 40]);
  // Excel 出力(評価タブ)
  await btn(page, 'Excel出力').click();
  await idle(page);
  await page.getByText('Excelファイルの準備ができました').waitFor();
  await btn(page, '閉じる').click();
  const out = world.active.sheets.find(s => s.name.indexOf('出力_テスト別一覧') === 0).dump();
  const flat = out.map(r => r.join('|')).join('\n');
  assert.match(flat, /評価\(年間\)/); assert.match(flat, /テスト得点率%/); assert.match(flat, /日々の平均/); assert.match(flat, /最終評価/);
  // 表を大きく:上のメニューと説明をしまう。この端末で覚えておく
  const topBefore = await page.evaluate(() => document.querySelector('#app .tblwrap').getBoundingClientRect().top);
  await btn(page, '表を大きく').click();
  assert.equal(await btn(page, '観点別評価').count(), 0);
  assert.equal(await page.locator('#cvA').count(), 0);
  const topBig = await page.evaluate(() => document.querySelector('#app .tblwrap').getBoundingClientRect().top);
  assert.ok(topBig < topBefore - 60, `${topBefore} → ${topBig}`);
  await page.selectOption('select.termsel', '1学期');
  assert.equal(await page.evaluate(() => LV.term), '1学期');
  await page.selectOption('select.termsel', '年間');
  await page.getByLabel(/要見直しの子だけ/).check();
  await page.getByLabel(/要見直しの子だけ/).uncheck();
  assert.equal(await page.evaluate(() => localStorage.getItem('hn_big')), '1');
  await btn(page, '元の表示に戻す').click();
  await btn(page, '観点別評価').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('hn_big')), '0');
  // 最終評価をコピー:教科が選ばれた状態で開く
  await btn(page, '最終評価をコピー').click();
  assert.equal(await page.inputValue('#pcSubj'), await page.evaluate(() => LV.subj));
  await btn(page, '閉じる').click();

  // テストのない教科(体育):日々の記録だけで評価タブが使える
  await page.evaluate(async () => {
    const sj = S.b.subjects.find(x => x['教科名'] === '体育');
    await call('saveUnit', { subjectId: sj['教科ID'], name: 'とびばこ', term: '1学期', order: '1' });
    await reloadBundle();
    const u = unitsOf(sj['教科ID'])[0];
    await call('saveOpp', { subjectId: sj['教科ID'], unitId: u['単元ID'], name: 'とびばこの記録', type: '見取り', term: '1学期', date: '',
      kanten: JSON.stringify([{ k: '知', max: 3 }, { k: '主', max: 3 }]), order: '1', weight: '', kind: '' });
    await reloadBundle();
    const o = S.b.opps.find(x => x['機会名'] === 'とびばこの記録');
    go('entry', o['機会ID']);
  });
  await page.locator('#padCol .abcpad').waitFor();
  await page.locator('[data-cell="0_0"]').click();
  for (const k of ['a', 'b', 'b', 'c']) { await page.keyboard.type(k); await page.keyboard.press('Enter'); }
  await saved(page);
  await page.evaluate(() => { const s = S.b.subjects.find(x => x['教科名'] === '体育'); LV.tab = 'kai'; LV.kind = 'テスト'; LV.term = '年間'; LV.subj = s['教科ID']; go('list'); });
  await page.getByText('テストのない教科は「評価」タブで', { exact: false }).waitFor();   // テストのタブはそのまま
  await page.locator('.kindtabs button', { hasText: '評価' }).click();
  await page.getByText('テストがないので、日々の記録の平均から', { exact: false }).waitFor();
  await shot(page, '71-eval-notest');
  assert.equal(await page.locator('table.evtbl th', { hasText: 'テストの合計' }).count(), 0);
  assert.equal(await page.locator('#cvA').count(), 0);
  const r0 = await page.locator('table.evtbl tr').nth(2).locator('td.evcell').allTextContents();
  assert.ok(r0[0].includes('3.00'), r0[0]);           // 知:A → 3.00
  assert.ok(r0[2].includes('2.00'), r0[2]);           // 主:B → 2.00
  const tFin = page.locator('table.evtbl tr').nth(2).locator('.finbtns').first();
  assert.equal(await tFin.locator('.finbtn.prov').textContent(), 'A');
  await tFin.locator('.finbtn', { hasText: 'B' }).click();
  await page.getByText('最終評価を B にしました').waitFor();
  await saved(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await noHScroll(page);
  assert.deepEqual(errors, []);
  await ctx.close();
});
