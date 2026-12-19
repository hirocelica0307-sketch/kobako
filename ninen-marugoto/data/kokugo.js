/* 国語15単元（東京書籍「新しい国語 二上・二下」対応、10領域を分割）。
   単元データの形は設計書§7。idの並び順はあいことばの記録順なので変更不可。
   ready:true の単元だけ出題できる（段階2は見本の国3のみ）。 */
(function (g) {
  'use strict';

  /* ---- 共通の小道具 ---- */
  function kataToHira(s) {
    return String(s).replace(/[ァ-ヶ]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x60);
    });
  }
  function choiceSet(rng, correct, wrongs, keep) {
    /* wrongs: [{w, msg}]。選択肢を混ぜ、まちがいの型ごとのひと言を付ける。
       数の 選択肢（10マス・2つ など）は、答えが いつも まん中に ならないよう
       算数と 同じ しくみ（data/sansu.js の balancedWrongs）で そろえる */
    var C = g.MarugotoChoice;
    var bal = C && !keep && wrongs.length >= 3 && C.balancedWrongs(rng, correct, wrongs.map(function (x) {
      return { c: x.w, m: x.msg };
    }));
    if (bal) {
      var fillMsg = (wrongs[0] && wrongs[0].msg) || '';
      wrongs = bal.map(function (x) { return { w: x.c, msg: x.m || fillMsg }; });
    } else if (C && C.isHub && !keep && wrongs.length === 3 && correct.indexOf(' ― ') < 0 &&
               C.isHub(correct, wrongs.map(function (x) { return x.w; }))) {
      /* 誤答が どれも 答えを 1か所だけ かえた ものだと、ほかの 3つに いちばん
         にて いる ものが 答えに なって しまう。誤答の かえた ところを かさねて ふせぐ */
      var st = stackWrongs(rng, correct, wrongs, true, true);
      var stw = st.map(function (x) { return x.w; });
      if (stw.indexOf(correct) < 0 && new Set(stw).size === 3 && !C.isHub(correct, stw)) wrongs = st;
    }
    /* 同じ 選択肢が 2つ ならばないように、重なりは のぞく */
    wrongs = wrongs.filter(function (x, i) {
      return x.w !== correct && !wrongs.slice(0, i).some(function (y) { return y.w === x.w; });
    });
    var choices = rng.shuffle([correct].concat(wrongs.map(function (x) { return x.w; })));
    var machigai = {};
    wrongs.forEach(function (x) { machigai[x.w] = x.msg; });
    return { choices: choices, answer: choices.indexOf(correct), machigai: machigai };
  }

  /* ---- 国1 かたかなで 書く ことば ----
     なかまは4つ：外国から来たことば／どうぶつのなき声／ものの音／外国の国や人の名前。
     語彙・文は自作。かたかなで書くかどうかが一意に決まる語だけを入れる
     （イヌ・ネコのような、ひらがなでも書く語は入れない）。 */
  var KATA_CATS = [
    { id: 'gaikoku', name: '外国から 来た ことば', words: [
      'バナナ', 'パン', 'ケーキ', 'ジュース', 'バス', 'ピアノ', 'テレビ', 'カメラ',
      'ノート', 'コップ', 'スプーン', 'フォーク', 'シャツ', 'ズボン', 'ドア', 'ベッド',
      'ソファー', 'テーブル', 'プール', 'サッカー', 'テニス', 'ギター', 'クレヨン',
      'トマト', 'レモン', 'メロン', 'チーズ', 'バター', 'サラダ', 'スープ', 'カレー',
      'ピザ', 'クッキー', 'ガム', 'ロボット', 'パソコン', 'ゲーム', 'カード', 'ボール',
      'スキー', 'スケート', 'トラック', 'タクシー', 'ホテル', 'レストラン', 'スーパー',
      'エアコン', 'シャワー', 'タオル', 'ハンカチ', 'リボン', 'ボタン', 'ポケット',
      'スカート', 'コート', 'セーター', 'マフラー', 'パジャマ', 'サンダル', 'ブーツ',
      'ベルト', 'ドラム', 'ハーモニカ', 'リコーダー', 'ポスター', 'シール', 'テープ',
      'クリップ', 'プリント', 'テスト', 'クイズ', 'パズル', 'ブロック', 'トランプ',
      'パンダ', 'ライオン', 'キリン', 'カンガルー', 'コアラ', 'ペンギン', 'ゴリラ',
      'チーター', 'フラミンゴ', 'バイオリン', 'トランペット', 'サンドイッチ',
      'ハンバーガー', 'アイスクリーム', 'チョコレート', 'キャンディー', 'ヘリコプター',
      'エレベーター', 'デパート', 'ヨット', 'バイク', 'ビル', 'オルガン', 'パレット',
      'ホッチキス', 'カレンダー', 'ファイル', 'グローブ', 'バット', 'カップ',
      'ティッシュ', 'チェック', 'フィルム', 'パーティー', 'ジェット'
    ] },
    { id: 'nakigoe', name: 'どうぶつの なき声', words: [
      'ワンワン', 'ニャーニャー', 'モーモー', 'メーメー', 'コケコッコー', 'ピヨピヨ',
      'ガーガー', 'ケロケロ', 'チュンチュン', 'ホーホー', 'ヒヒーン', 'クークー',
      'カーカー', 'チーチー', 'ガオー'
    ] },
    { id: 'oto', name: 'ものの 音', words: [
      'ザーザー', 'ピンポーン', 'リンリン', 'ドンドン', 'カンカン', 'ブーン', 'ゴロゴロ',
      'パラパラ', 'シャーシャー', 'トントン', 'ガタガタ', 'バタバタ', 'パチパチ',
      'チリンチリン', 'カサカサ', 'ドカーン', 'バーン', 'ピーピー', 'パカパカ',
      'ジャブジャブ', 'ボチャン', 'ドボン', 'ピチャピチャ', 'ガシャン', 'コツコツ'
    ] },
    { id: 'kuni', name: '外国の 国や 人の 名前', words: [
      'アメリカ', 'イギリス', 'フランス', 'ドイツ', 'イタリア', 'スペイン', 'カナダ',
      'ブラジル', 'オーストラリア', 'インド', 'タイ', 'ベトナム', 'ロシア', 'エジプト',
      'ケニア', 'メキシコ', 'ペルー', 'チリ', 'スイス', 'オランダ', 'フィンランド',
      'ノルウェー', 'デンマーク', 'ギリシャ', 'トルコ', 'イラン', 'パキスタン',
      'ネパール', 'モンゴル', 'ハワイ', 'パリ', 'ロンドン', 'ニューヨーク', 'ローマ',
      'シドニー', 'スミスさん', 'ブラウンさん', 'ジョンさん', 'メアリーさん', 'トムさん',
      'アンナさん', 'ピーターさん', 'サラさん'
    ] }
  ];

  /* 読み書きの問題に使う語。wrongs は [まちがいの書き方, 型]。
     型ごとにひと言を変える（ーの付け忘れ／小さい字／にた字／点々など）。 */
  var KATA_WORDS = [
    { w: 'バナナ', d: 1, wrongs: [['バナーナ', 'choon-add'], ['パナナ', 'voicing'], ['バナマ', 'similar']] },
    { w: 'パン', d: 1, wrongs: [['バン', 'voicing'], ['パーン', 'choon-add'], ['ハン', 'voicing']] },
    { w: 'バス', d: 1, wrongs: [['バスー', 'choon-add'], ['パス', 'voicing'], ['バズ', 'voicing']] },
    { w: 'ケーキ', d: 1, wrongs: [['ケキ', 'choon-drop'], ['ケーキー', 'choon-add'], ['ゲーキ', 'voicing']] },
    { w: 'ジュース', d: 1, wrongs: [['ジュス', 'choon-drop'], ['シュース', 'voicing'], ['ジュースー', 'choon-add']] },
    { w: 'ピアノ', d: 1, wrongs: [['ピアーノ', 'choon-add'], ['ビアノ', 'voicing'], ['ピアヌ', 'vowel']] },
    { w: 'テレビ', d: 1, wrongs: [['テレピ', 'voicing'], ['テレビー', 'choon-add'], ['テレヒ', 'voicing']] },
    { w: 'カメラ', d: 1, wrongs: [['ガメラ', 'voicing'], ['カメラー', 'choon-add'], ['カメャ', 'small-add']] },
    { w: 'ノート', d: 1, wrongs: [['ノト', 'choon-drop'], ['ノートー', 'choon-add'], ['ノード', 'voicing']] },
    { w: 'コップ', d: 1, wrongs: [['コツプ', 'sokuon-big'], ['コプ', 'sokuon-drop'], ['ゴップ', 'voicing']] },
    { w: 'トマト', d: 1, wrongs: [['トマトー', 'choon-add'], ['ドマト', 'voicing'], ['トマド', 'voicing']] },
    { w: 'レモン', d: 1, wrongs: [['レモーン', 'choon-add'], ['レボン', 'similar'], ['レモソ', 'similar']] },
    { w: 'メロン', d: 1, wrongs: [['メローン', 'choon-add'], ['メロソ', 'similar'], ['メボン', 'similar']] },
    { w: 'プール', d: 1, wrongs: [['プル', 'choon-drop'], ['プールー', 'choon-add'], ['ブール', 'voicing']] },
    { w: 'ドア', d: 1, wrongs: [['ドアー', 'choon-add'], ['トア', 'voicing'], ['ドァ', 'small-add']] },
    { w: 'シャツ', d: 1, wrongs: [['シヤツ', 'youon-big'], ['シャツー', 'choon-add'], ['ジャツ', 'voicing']] },
    { w: 'ズボン', d: 1, wrongs: [['ズボーン', 'choon-add'], ['スボン', 'voicing'], ['ズボソ', 'similar']] },
    { w: 'ボール', d: 1, wrongs: [['ボル', 'choon-drop'], ['ボールー', 'choon-add'], ['ポール', 'voicing']] },
    { w: 'カード', d: 1, wrongs: [['カド', 'choon-drop'], ['カードー', 'choon-add'], ['ガード', 'voicing']] },
    { w: 'ゲーム', d: 1, wrongs: [['ゲム', 'choon-drop'], ['ゲームー', 'choon-add'], ['ケーム', 'voicing']] },
    { w: 'スプーン', d: 2, wrongs: [['スプン', 'choon-drop'], ['スブーン', 'voicing'], ['スプーンー', 'choon-add']] },
    { w: 'フォーク', d: 2, wrongs: [['フオーク', 'small-big'], ['フォク', 'choon-drop'], ['ボーク', 'similar']] },
    { w: 'チーズ', d: 2, wrongs: [['チズ', 'choon-drop'], ['チーズー', 'choon-add'], ['ヂーズ', 'voicing']] },
    { w: 'サラダ', d: 2, wrongs: [['サラダー', 'choon-add'], ['ザラダ', 'voicing'], ['サラタ', 'voicing']] },
    { w: 'スープ', d: 2, wrongs: [['スプ', 'choon-drop'], ['スープー', 'choon-add'], ['ズープ', 'voicing']] },
    { w: 'カレー', d: 2, wrongs: [['カレ', 'choon-drop'], ['ガレー', 'voicing'], ['カレェ', 'small-add']] },
    { w: 'ピザ', d: 2, wrongs: [['ピザー', 'choon-add'], ['ビザ', 'voicing'], ['ピサ', 'voicing']] },
    { w: 'クッキー', d: 2, wrongs: [['クツキー', 'sokuon-big'], ['クキー', 'sokuon-drop'], ['グッキー', 'voicing']] },
    { w: 'ロボット', d: 2, wrongs: [['ロボツト', 'sokuon-big'], ['ロボト', 'sokuon-drop'], ['ロポット', 'voicing']] },
    { w: 'パソコン', d: 2, wrongs: [['パソコーン', 'choon-add'], ['バソコン', 'voicing'], ['パソコソ', 'similar']] },
    { w: 'サッカー', d: 2, wrongs: [['サツカー', 'sokuon-big'], ['サカー', 'sokuon-drop'], ['ザッカー', 'voicing']] },
    { w: 'テニス', d: 2, wrongs: [['テニース', 'choon-add'], ['デニス', 'voicing'], ['テニズ', 'voicing']] },
    { w: 'ギター', d: 2, wrongs: [['ギタ', 'choon-drop'], ['キター', 'voicing'], ['ギダー', 'voicing']] },
    { w: 'クレヨン', d: 2, wrongs: [['クレヨーン', 'choon-add'], ['グレヨン', 'voicing'], ['クレヨソ', 'similar']] },
    { w: 'スキー', d: 2, wrongs: [['スキ', 'choon-drop'], ['ズキー', 'voicing'], ['スギー', 'voicing']] },
    { w: 'スケート', d: 2, wrongs: [['スケト', 'choon-drop'], ['スケートー', 'choon-add'], ['ズケート', 'voicing']] },
    { w: 'トラック', d: 2, wrongs: [['トラツク', 'sokuon-big'], ['トラク', 'sokuon-drop'], ['ドラック', 'voicing']] },
    { w: 'タクシー', d: 2, wrongs: [['タクシ', 'choon-drop'], ['ダクシー', 'voicing'], ['タグシー', 'voicing']] },
    { w: 'ホテル', d: 2, wrongs: [['ホテール', 'choon-add'], ['ボテル', 'similar'], ['ホデル', 'voicing']] },
    { w: 'シャワー', d: 2, wrongs: [['シヤワー', 'youon-big'], ['シャワ', 'choon-drop'], ['ジャワー', 'voicing']] },
    { w: 'タオル', d: 2, wrongs: [['タオール', 'choon-add'], ['ダオル', 'voicing'], ['タォル', 'small-add']] },
    { w: 'ハンカチ', d: 2, wrongs: [['ハンカーチ', 'choon-add'], ['ハンガチ', 'voicing'], ['ハンカヂ', 'voicing']] },
    { w: 'リボン', d: 2, wrongs: [['リボーン', 'choon-add'], ['リポン', 'voicing'], ['リボソ', 'similar']] },
    { w: 'ボタン', d: 2, wrongs: [['ボターン', 'choon-add'], ['ポタン', 'voicing'], ['ボダン', 'voicing']] },
    { w: 'ポケット', d: 2, wrongs: [['ポケツト', 'sokuon-big'], ['ポゲット', 'voicing'], ['ボケット', 'voicing']] },
    { w: 'スカート', d: 2, wrongs: [['スカト', 'choon-drop'], ['スカートー', 'choon-add'], ['ズカート', 'voicing']] },
    { w: 'コート', d: 2, wrongs: [['コト', 'choon-drop'], ['コートー', 'choon-add'], ['ゴート', 'voicing']] },
    { w: 'セーター', d: 2, wrongs: [['セター', 'choon-drop'], ['セーターー', 'choon-add'], ['ゼーター', 'voicing']] },
    { w: 'マフラー', d: 2, wrongs: [['マフラ', 'choon-drop'], ['マブラー', 'voicing'], ['マフラァ', 'small-add']] },
    { w: 'パジャマ', d: 2, wrongs: [['パジヤマ', 'youon-big'], ['バジャマ', 'voicing'], ['パジャマー', 'choon-add']] },
    { w: 'サンダル', d: 2, wrongs: [['サンダール', 'choon-add'], ['ザンダル', 'voicing'], ['サンタル', 'voicing']] },
    { w: 'ブーツ', d: 2, wrongs: [['ブツ', 'choon-drop'], ['ブーツー', 'choon-add'], ['プーツ', 'voicing']] },
    { w: 'ベルト', d: 2, wrongs: [['ベルート', 'choon-add'], ['ペルト', 'voicing'], ['ベルド', 'voicing']] },
    { w: 'ドラム', d: 2, wrongs: [['ドラーム', 'choon-add'], ['ドラゥム', 'small-add'], ['トラム', 'voicing']] },
    { w: 'ハーモニカ', d: 2, wrongs: [['ハモニカ', 'choon-drop'], ['ハーモニカー', 'choon-add'], ['バーモニカ', 'voicing']] },
    { w: 'リコーダー', d: 2, wrongs: [['リコダー', 'choon-drop'], ['リゴーダー', 'voicing'], ['リコーダァ', 'small-add']] },
    { w: 'ポスター', d: 2, wrongs: [['ポスタ', 'choon-drop'], ['ボスター', 'voicing'], ['ポズター', 'voicing']] },
    { w: 'シール', d: 2, wrongs: [['シル', 'choon-drop'], ['シールー', 'choon-add'], ['ジール', 'voicing']] },
    { w: 'テープ', d: 2, wrongs: [['テプ', 'choon-drop'], ['テープー', 'choon-add'], ['デープ', 'voicing']] },
    { w: 'クリップ', d: 2, wrongs: [['クリツプ', 'sokuon-big'], ['クリプ', 'sokuon-drop'], ['グリップ', 'voicing']] },
    { w: 'プリント', d: 2, wrongs: [['プリントー', 'choon-add'], ['ブリント', 'voicing'], ['プリンド', 'voicing']] },
    { w: 'テスト', d: 2, wrongs: [['テストー', 'choon-add'], ['デスト', 'voicing'], ['テズト', 'voicing']] },
    { w: 'クイズ', d: 2, wrongs: [['クイズー', 'choon-add'], ['グイズ', 'voicing'], ['クイス', 'voicing']] },
    { w: 'パズル', d: 2, wrongs: [['パズール', 'choon-add'], ['バズル', 'voicing'], ['パスル', 'voicing']] },
    { w: 'ブロック', d: 2, wrongs: [['ブロツク', 'sokuon-big'], ['ブロク', 'sokuon-drop'], ['プロック', 'voicing']] },
    { w: 'トランプ', d: 2, wrongs: [['トランプー', 'choon-add'], ['ドランプ', 'voicing'], ['トランブ', 'voicing']] },
    { w: 'パンダ', d: 2, wrongs: [['パンダー', 'choon-add'], ['バンダ', 'voicing'], ['パンタ', 'voicing']] },
    { w: 'ライオン', d: 2, wrongs: [['ライオーン', 'choon-add'], ['ライホン', 'similar'], ['ラィオン', 'small-add']] },
    { w: 'キリン', d: 2, wrongs: [['キリーン', 'choon-add'], ['ギリン', 'voicing'], ['キリソ', 'similar']] },
    { w: 'コアラ', d: 2, wrongs: [['コアラー', 'choon-add'], ['ゴアラ', 'voicing'], ['コアラァ', 'small-add']] },
    { w: 'ペンギン', d: 2, wrongs: [['ペンギーン', 'choon-add'], ['ベンギン', 'voicing'], ['ペンキン', 'voicing']] },
    { w: 'ゴリラ', d: 2, wrongs: [['ゴリラー', 'choon-add'], ['コリラ', 'voicing'], ['ゴリラァ', 'small-add']] },
    { w: 'チーター', d: 2, wrongs: [['チター', 'choon-drop'], ['ヂーター', 'voicing'], ['チーダー', 'voicing']] },
    { w: 'バイオリン', d: 2, wrongs: [['バイオリーン', 'choon-add'], ['パイオリン', 'voicing'], ['バイオリソ', 'similar']] },
    { w: 'トランペット', d: 2, wrongs: [['トランペツト', 'sokuon-big'], ['トランペト', 'sokuon-drop'], ['ドランペット', 'voicing']] },
    { w: 'ソファー', d: 2, wrongs: [['ソフアー', 'small-big'], ['ソファ', 'choon-drop'], ['ゾファー', 'voicing']] },
    { w: 'テーブル', d: 2, wrongs: [['テブル', 'choon-drop'], ['テーブルー', 'choon-add'], ['デーブル', 'voicing']] },
    { w: 'サンドイッチ', d: 3, wrongs: [['サンドイツチ', 'sokuon-big'], ['サンドイチ', 'sokuon-drop'], ['ザンドイッチ', 'voicing']] },
    { w: 'ハンバーガー', d: 3, wrongs: [['ハンバーガ', 'choon-drop'], ['パンバーガー', 'voicing'], ['ハンバーカー', 'voicing']] },
    { w: 'アイスクリーム', d: 3, wrongs: [['アイスクリム', 'choon-drop'], ['アイスグリーム', 'voicing'], ['アィスクリーム', 'small-add']] },
    { w: 'チョコレート', d: 3, wrongs: [['チヨコレート', 'youon-big'], ['チョコレット', 'sokuon-add'], ['ヂョコレート', 'voicing']] },
    { w: 'キャンディー', d: 3, wrongs: [['キヤンディー', 'youon-big'], ['キャンディ', 'choon-drop'], ['ギャンディー', 'voicing']] },
    { w: 'ヘリコプター', d: 3, wrongs: [['ヘリコプタ', 'choon-drop'], ['ベリコプター', 'similar'], ['ヘリゴプター', 'voicing']] },
    { w: 'エレベーター', d: 3, wrongs: [['エレベター', 'choon-drop'], ['エレベーダー', 'voicing'], ['エレペーター', 'voicing']] },
    { w: 'デパート', d: 3, wrongs: [['デパト', 'choon-drop'], ['デパートー', 'choon-add'], ['テパート', 'voicing']] },
    { w: 'レストラン', d: 3, wrongs: [['レストラーン', 'choon-add'], ['レズトラン', 'voicing'], ['レストラァン', 'small-add']] },
    { w: 'スーパー', d: 3, wrongs: [['スパー', 'choon-drop'], ['ズーパー', 'voicing'], ['スバー', 'voicing']] },
    { w: 'エアコン', d: 3, wrongs: [['エアコーン', 'choon-add'], ['エアゴン', 'voicing'], ['エアコソ', 'similar']] },
    { w: 'カンガルー', d: 3, wrongs: [['カンガル', 'choon-drop'], ['ガンガルー', 'voicing'], ['カンカルー', 'voicing']] },
    { w: 'フラミンゴ', d: 3, wrongs: [['フラミンゴー', 'choon-add'], ['ブラミンゴ', 'voicing'], ['フラミンコ', 'voicing']] },
    { w: 'オーストラリア', d: 3, wrongs: [['オストラリア', 'choon-drop'], ['オーストラリアー', 'choon-add'], ['オーストラリャ', 'small-add']] },
    { w: 'アメリカ', d: 3, wrongs: [['アメリカー', 'choon-add'], ['アメリガ', 'voicing'], ['アメリカァ', 'small-add']] },
    { w: 'イギリス', d: 3, wrongs: [['イギリース', 'choon-add'], ['イキリス', 'voicing'], ['イギリズ', 'voicing']] },
    { w: 'フランス', d: 3, wrongs: [['フランスー', 'choon-add'], ['ブランス', 'voicing'], ['フランズ', 'voicing']] },
    { w: 'ドイツ', d: 3, wrongs: [['ドイツー', 'choon-add'], ['トイツ', 'voicing'], ['ドイヅ', 'voicing']] },
    { w: 'イタリア', d: 3, wrongs: [['イタリヤ', 'youon-big'], ['イタリアー', 'choon-add'], ['イダリア', 'voicing']] },
    { w: 'カナダ', d: 3, wrongs: [['カナダー', 'choon-add'], ['ガナダ', 'voicing'], ['カナタ', 'voicing']] },
    { w: 'ブラジル', d: 3, wrongs: [['ブラジール', 'choon-add'], ['プラジル', 'voicing'], ['ブラシル', 'voicing']] },
    { w: 'ニューヨーク', d: 3, wrongs: [['ニユーヨーク', 'youon-big'], ['ニューヨク', 'choon-drop'], ['ニューヨーグ', 'voicing']] },
    { w: 'ワンワン', d: 3, wrongs: [['ワンワーン', 'choon-add'], ['ワンワソ', 'similar'], ['ワソワン', 'similar']] },
    { w: 'ニャーニャー', d: 3, wrongs: [['ニヤーニヤー', 'youon-big'], ['ニャニャ', 'choon-drop'], ['ニャーニャァ', 'small-add']] },
    { w: 'モーモー', d: 3, wrongs: [['モモ', 'choon-drop'], ['モーモォ', 'small-add'], ['ボーボー', 'voicing']] },
    { w: 'コケコッコー', d: 3, wrongs: [['コケコツコー', 'sokuon-big'], ['コケコッコ', 'choon-drop'], ['ゴケコッコー', 'voicing']] },
    { w: 'ピヨピヨ', d: 3, wrongs: [['ピヨピヨー', 'choon-add'], ['ビヨビヨ', 'voicing'], ['ピヨピョ', 'small-add']] },
    { w: 'ケロケロ', d: 3, wrongs: [['ケロケロー', 'choon-add'], ['ゲロゲロ', 'voicing'], ['ケロケョ', 'small-add']] },
    { w: 'チュンチュン', d: 3, wrongs: [['チユンチユン', 'youon-big'], ['チュンチューン', 'choon-add'], ['チュンチュソ', 'similar']] },
    { w: 'ザーザー', d: 3, wrongs: [['ザザ', 'choon-drop'], ['サーサー', 'voicing'], ['ザーザァ', 'small-add']] },
    { w: 'ピンポーン', d: 3, wrongs: [['ピンポン', 'choon-drop'], ['ビンポーン', 'voicing'], ['ピンボーン', 'voicing']] },
    { w: 'リンリン', d: 3, wrongs: [['リンリーン', 'choon-add'], ['リンリソ', 'similar'], ['リソリン', 'similar']] },
    { w: 'ドンドン', d: 3, wrongs: [['ドンドーン', 'choon-add'], ['ドンドソ', 'similar'], ['ドォンドン', 'small-add']] },
    { w: 'ゴロゴロ', d: 3, wrongs: [['ゴロゴロー', 'choon-add'], ['ゴロゴョ', 'small-add'], ['ロゴロゴ', 'order']] },
    { w: 'パラパラ', d: 3, wrongs: [['パラパラー', 'choon-add'], ['パラパャ', 'small-add'], ['パパララ', 'order']] },
    { w: 'トントン', d: 3, wrongs: [['トントーン', 'choon-add'], ['トントソ', 'similar'], ['トォントン', 'small-add']] },
    { w: 'パチパチ', d: 3, wrongs: [['パチパチー', 'choon-add'], ['パチパヂ', 'voicing'], ['ハチハチ', 'voicing']] },
    { w: 'ブーン', d: 3, wrongs: [['ブン', 'choon-drop'], ['プーン', 'voicing'], ['ブーソ', 'similar']] }
  ];
  var KATA_WRONG_MSG = {
    'choon-drop': '「ー」が ぬけて います。のばす 音には「ー」を つけます。',
    'choon-add': 'のばさない 音に「ー」が ついて います。声に 出して 読んで みます。',
    'sokuon-big': 'つまる 音の「ッ」は、小さく 書きます。',
    'sokuon-drop': 'つまる 音の 小さい「ッ」が ぬけて います。',
    'sokuon-add': 'つまらない 音に、小さい「ッ」が ついて います。',
    'youon-big': '「ャ・ュ・ョ」は 小さく 書きます。',
    'small-big': '「ァ・ィ・ゥ・ェ・ォ」は 小さく 書きます。',
    'small-add': '小さく しない 字が、小さく なって います。',
    'similar': '形が にて いる 字と まちがえて います。線の むきを よく 見ます。',
    'voicing': 'てんてん（゛）が つくか どうか、よく たしかめます。',
    'vowel': '音が ちがう 字に なって います。声に 出して 読んで みます。',
    'order': '字の じゅんばんが ちがいます。'
  };

  /* 文の中で かたかなで 書く ことばを さがす問題（自作文）。
     target は文の中のひらがな書き、others は文の中の、かたかなで書かないことば。 */
  var KATA_SENTENCES = [
    { text: '犬が わんわんと ないて います。', target: 'わんわん', kata: 'ワンワン', others: ['犬', 'ないて', 'います'] },
    { text: 'あさ、ぱんと たまごを たべました。', target: 'ぱん', kata: 'パン', others: ['あさ', 'たまご', 'たべました'] },
    { text: '弟は ぴあのを ひいて います。', target: 'ぴあの', kata: 'ピアノ', others: ['弟', 'ひいて', 'います'] },
    { text: '雨が ざーざーと ふって います。', target: 'ざーざー', kata: 'ザーザー', others: ['雨', 'ふって', 'います'] },
    { text: 'わたしは あめりかへ ひこうきで 行きたいです。', target: 'あめりか', kata: 'アメリカ', others: ['わたし', 'ひこうき', '行きたいです'] },
    { text: 'へやの 外で、ねこが にゃーにゃーと ないて います。', target: 'にゃーにゃー', kata: 'ニャーニャー', others: ['へや', '外', 'ないて'] },
    { text: '学校で 友だちと さっかーを しました。', target: 'さっかー', kata: 'サッカー', others: ['学校', '友だち', 'しました'] },
    { text: 'おかあさんが、いちごの けーきを 作りました。', target: 'けーき', kata: 'ケーキ', others: ['おかあさん', 'いちご', '作りました'] },
    { text: 'ばすに のって、えきへ 行きます。', target: 'ばす', kata: 'バス', others: ['のって', 'えき', '行きます'] },
    { text: '弟の しゃしんを かめらで とりました。', target: 'かめら', kata: 'カメラ', others: ['弟', 'しゃしん', 'とりました'] },
    { text: 'あさ、すみすさんが 学校へ 来ました。', target: 'すみすさん', kata: 'スミスさん', others: ['あさ', '学校', '来ました'] },
    { text: 'へやの どあを あけて ください。', target: 'どあ', kata: 'ドア', others: ['へや', 'あけて', 'ください'] },
    { text: '夜、てれびで うたを 聞きました。', target: 'てれび', kata: 'テレビ', others: ['夜', 'うた', '聞きました'] },
    { text: '牛が もーもーと ないて います。', target: 'もーもー', kata: 'モーモー', others: ['牛', 'ないて', 'います'] },
    { text: 'げんかんで ぴんぽーんと 音が しました。', target: 'ぴんぽーん', kata: 'ピンポーン', others: ['げんかん', '音', 'しました'] },
    { text: '夏に 友だちと ぷーるで およぎました。', target: 'ぷーる', kata: 'プール', others: ['夏', '友だち', 'およぎました'] },
    { text: '夏休みに ふらんすへ りょこうに 行きます。', target: 'ふらんす', kata: 'フランス', others: ['夏休み', 'りょこう', '行きます'] },
    { text: 'へやで ろぼっとが うごいて います。', target: 'ろぼっと', kata: 'ロボット', others: ['へや', 'うごいて', 'います'] }
  ];

  /* きまりの問題。machigai は choices と同じ並び（答えのところは空文字）。 */
  var KATA_RULES = [
    { q: 'かたかなで 書く ことばは、どれですか。',
      choices: ['外国から 来た ことば', '自分の 名前', '学校の 名前', 'ひらがなの ことば ぜんぶ'],
      answer: 0, hint: '「バナナ」や「ピアノ」のような ことばを 考えます。',
      explain: '外国から 来た ことばは、かたかなで 書きます。',
      machigai: ['', '自分の 名前は、かたかなでは 書きません。', '学校の 名前は、かたかなでは 書きません。', 'ひらがなの ことばを、ぜんぶ かたかなには しません。'] },
    { q: 'どうぶつの なき声は、どう 書きますか。',
      choices: ['かたかなで 書く', 'ひらがなで 書く', 'かん字で 書く', '書かない'],
      answer: 0, hint: '犬の「ワンワン」を 思い出します。',
      explain: 'どうぶつの なき声は、かたかなで 書きます。',
      machigai: ['', 'なき声は ひらがなでは なく、かたかなで 書きます。', 'なき声は かん字では 書きません。', 'なき声も、かたかなで 書く ことが できます。'] },
    { q: '外国の 国の 名前は、どう 書きますか。',
      choices: ['かたかなで 書く', 'ひらがなで 書く', 'かん字で 書く', '書かない'],
      answer: 0, hint: '「アメリカ」や「フランス」を 思い出します。',
      explain: '外国の 国や 人の 名前は、かたかなで 書きます。',
      machigai: ['', '外国の 国の 名前は、かたかなで 書きます。', '外国の 国の 名前は、かたかなで 書きます。', '外国の 国の 名前も、かたかなで 書く ことが できます。'] },
    { q: '「ケーキ」の「ー」は、何を あらわしますか。',
      choices: ['前の 音を のばす', 'つまる 音', 'はねる 音', '小さい 音'],
      answer: 0, hint: '「ケー」と、声を のばして 読んで みます。',
      explain: 'かたかなの「ー」は、前の 音を のばす しるしです。',
      machigai: ['', 'つまる 音は、小さい「ッ」で 書きます。', 'はねる 音は「ン」で 書きます。', '小さい 音では ありません。のばす 音です。'] },
    { q: 'たて書きで「ー」は、どう 書きますか。',
      choices: ['たてに 書く', 'よこに 書く', 'ななめに 書く', '書かない'],
      answer: 0, hint: '字が たてに ならぶ ときは、「ー」も たてに します。',
      explain: 'たて書きでは「ー」も たてに 書きます。',
      machigai: ['', 'よこ書きでは よこに 書きますが、たて書きでは たてに 書きます。', 'ななめには 書きません。たてに 書きます。', 'たて書きでも「ー」は 書きます。'] },
    { q: '小さく 書く かたかなは、どれですか。',
      choices: ['ャ・ュ・ョ・ッ', 'ヤ・ユ・ヨ・ツ', 'ン', 'ー'],
      answer: 0, hint: '「シャツ」の「ャ」、「コップ」の「ッ」を 思い出します。',
      explain: '「ャ・ュ・ョ・ッ」は 小さく 書きます。',
      machigai: ['', '「ヤ・ユ・ヨ・ツ」は 大きい 字です。小さい 字は「ャ・ュ・ョ・ッ」です。', '「ン」は 小さくは 書きません。', '「ー」は のばす しるしで、小さい 字では ありません。'] },
    { q: '「コップ」の 小さい「ッ」は、何の 音ですか。',
      choices: ['つまる 音', 'のばす 音', 'はねる 音', '大きい 音'],
      answer: 0, hint: '「コッ」と、音が つまって います。',
      explain: '小さい「ッ」は、つまる 音を あらわします。',
      machigai: ['', 'のばす 音は「ー」で 書きます。', 'はねる 音は「ン」で 書きます。', '大きい 音では ありません。つまる 音です。'] },
    { q: 'ものの 音は、どう 書きますか。',
      choices: ['かたかなで 書く', 'ひらがなで 書く', 'かん字で 書く', '書かない'],
      answer: 0, hint: '雨の 音「ザーザー」を 思い出します。',
      explain: 'ものの 音も、かたかなで 書きます。',
      machigai: ['', 'ものの 音は、かたかなで 書きます。', 'ものの 音は かん字では 書きません。', 'ものの 音も、かたかなで 書く ことが できます。'] },
    { q: '形が にて いて、気をつけたい 字の 組は、どれですか。',
      choices: ['「シ」と「ツ」', '「ア」と「カ」', '「ハ」と「マ」', '「ト」と「コ」'],
      answer: 0, hint: '線の むきを よく 見ます。',
      explain: '「シ」と「ツ」は 形が にて いるので、気をつけて 書きます。',
      machigai: ['', '「ア」と「カ」は、形が あまり にて いません。', '「ハ」と「マ」は、形が あまり にて いません。', '「ト」と「コ」は、形が あまり にて いません。'] },
    { q: '形が にて いて、気をつけたい 字の 組は、どれですか。',
      choices: ['「ソ」と「ン」', '「イ」と「キ」', '「ウ」と「エ」', '「サ」と「モ」'],
      answer: 0, hint: '線の むきを よく 見ます。',
      explain: '「ソ」と「ン」は 形が にて いるので、気をつけて 書きます。',
      machigai: ['', '「イ」と「キ」は、形が あまり にて いません。', '「ウ」と「エ」は、形が あまり にて いません。', '「サ」と「モ」は、形が あまり にて いません。'] }
  ];

  function kataCatOf(word) {
    for (var i = 0; i < KATA_CATS.length; i++) {
      if (KATA_CATS[i].words.indexOf(word) >= 0) return KATA_CATS[i];
    }
    return null;
  }
  function kataAllWords() {
    var out = [];
    KATA_CATS.forEach(function (c) { out = out.concat(c.words); });
    return out;
  }

  /* まちがいの 字を 2つ かさねた ものを つくる（ケキ＋ゲーキ→ゲキ）。
     まちがいが ぜんぶ「答えを 1か所 かえた もの」だと、答えだけが ほかの
     どれとも にて いて、読まなくても 当てられて しまう。1つの まちがいを
     もとに かさねた ものを 入れると、まん中に くるのが まちがいに なる。 */
  function editOf(c, w) {
    var p = 0, s = 0;
    while (p < c.length && p < w.length && c.charAt(p) === w.charAt(p)) p++;
    while (s < c.length - p && s < w.length - p &&
           c.charAt(c.length - 1 - s) === w.charAt(w.length - 1 - s)) s++;
    return { p: p, del: c.length - p - s, ins: w.slice(p, w.length - s) };
  }
  /* かえた ところを、空白・「、」「。」で くぎられた ことば まるごとに ひろげる
     （ことばの とちゅうで かさねると「買っます」のような ことばに なるため） */
  var WORD_SEP = /[ 　、。！？「」]/;
  function wordEdit(c, w, e) {
    var p = e.p, end = e.p + e.del;
    while (p > 0 && !WORD_SEP.test(c.charAt(p - 1))) p--;
    while (end < c.length && !WORD_SEP.test(c.charAt(end))) end++;
    var tail = c.length - end;
    if (w.length - tail < p) return null;
    return { p: p, del: end - p, ins: w.slice(p, w.length - tail) };
  }
  function combineEdits(c, w1, w2, byWord) {
    var e1 = editOf(c, w1), e2 = editOf(c, w2);
    if (byWord) {
      e1 = wordEdit(c, w1, e1); e2 = wordEdit(c, w2, e2);
      if (!e1 || !e2) return null;
    }
    var first = e1.p <= e2.p ? e1 : e2, second = first === e1 ? e2 : e1;
    if (first.p + first.del > second.p || (first.p === second.p)) return null;
    if (byWord && first.p + first.del === second.p) return null;
    var out = c.slice(0, second.p) + second.ins + c.slice(second.p + second.del);
    out = out.slice(0, first.p) + first.ins + out.slice(first.p + first.del);
    return out === c || out === w1 || out === w2 ? null : out;
  }
  function stackWrongs(rng, correct, wrongs, always, byWord) {
    /* wrongs: [{w, msg}] 3つ。3/4 の かくりつで [e1, e1+e2, e1+e3] に する */
    if (wrongs.length < 3 || (!always && rng.int(4) === 0)) return wrongs;
    var bases = rng.shuffle([0, 1, 2]);
    for (var i = 0; i < 3; i++) {
      var b = bases[i], o = [0, 1, 2].filter(function (j) { return j !== b; });
      var base = wrongs[b];
      var c1 = combineEdits(correct, base.w, wrongs[o[0]].w, byWord);
      var c2 = combineEdits(correct, base.w, wrongs[o[1]].w, byWord);
      if (c1 && c2 && c1 !== c2) {
        return [base, { w: c1, msg: wrongs[o[0]].msg }, { w: c2, msg: wrongs[o[1]].msg }];
      }
      /* 1つしか かさねられない ときは [e1, e1+e2, e3] */
      if (c1 || c2) {
        return c1 ? [base, { w: c1, msg: wrongs[o[0]].msg }, wrongs[o[1]]]
                  : [base, wrongs[o[0]], { w: c2, msg: wrongs[o[1]].msg }];
      }
    }
    return wrongs;
  }

  function makeKokugo01(rng, level, mode) {
    var kinds = ['kata-write', 'kata-read', 'kata-nakama', 'kata-mark'];
    if (level >= 1) kinds.push('kata-sentence');
    if (level >= 2) kinds.push('kata-rule');
    var kind = rng.pick(kinds);

    if (kind === 'kata-write' || kind === 'kata-read') {
      var pool = KATA_WORDS.filter(function (x) { return x.d <= level + 1; });
      var item = rng.pick(pool);
      var write = kind === 'kata-write';
      var correct = write ? item.w : kataToHira(item.w);
      var wrongs = item.wrongs.map(function (x) {
        return {
          w: write ? x[0] : kataToHira(x[0]),
          msg: KATA_WRONG_MSG[x[1]].replace('{w}', correct)
        };
      });
      var cs = choiceSet(rng, correct, stackWrongs(rng, correct, wrongs));
      return {
        text: write
          ? '「' + kataToHira(item.w) + '」を かたかなで 書くと、どれですか。'
          : '「' + item.w + '」を ひらがなで 書くと、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '声に 出して 読んで、のばす 音や 小さい 字が あるか たしかめます。',
        explain: '「' + item.w + '」と 書きます。',
        check: { kind: kind, word: item.w }
      };
    }

    if (kind === 'kata-nakama') {
      var form = rng.pick(['same', 'odd', 'name']);
      var cat = rng.pick(KATA_CATS);
      var others = KATA_CATS.filter(function (c) { return c !== cat; });
      if (form === 'name') {
        var three = rng.shuffle(cat.words.slice()).slice(0, 3);
        var cs2 = choiceSet(rng, cat.name, others.map(function (c) {
          return { w: c.name, msg: '「' + three[0] + '」は ' + c.name + 'では ありません。' };
        }));
        return {
          text: '「' + three.join('」「') + '」は、なんの なかまですか。',
          choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
          hint: '外国から 来た ことば、なき声、ものの 音、外国の 名前。どれかな。',
          explain: '3つとも ' + cat.name + 'です。',
          check: { kind: kind, form: form, cat: cat.id, words: three }
        };
      }
      if (form === 'same') {
        var w = rng.pick(cat.words);
        var same = rng.pick(cat.words.filter(function (x) { return x !== w; }));
        var wrongCats = rng.shuffle(others.slice()).slice(0, 3);
        var cs3 = choiceSet(rng, same, wrongCats.map(function (c) {
          var x = rng.pick(c.words);
          return { w: x, msg: '「' + x + '」は ' + c.name + 'です。「' + w + '」は ' + cat.name + 'ですよ。' };
        }));
        return {
          text: '「' + w + '」と 同じ なかまの ことばは、どれですか。',
          choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
          hint: '「' + w + '」は ' + cat.name + 'です。同じ なかまを さがします。',
          explain: '「' + w + '」も「' + same + '」も ' + cat.name + 'です。',
          check: { kind: kind, form: form, cat: cat.id, word: w }
        };
      }
      var three2 = rng.shuffle(cat.words.slice()).slice(0, 3);
      var oc = rng.pick(others);
      var odd = rng.pick(oc.words);
      var cs4 = choiceSet(rng, odd, three2.map(function (x) {
        return { w: x, msg: '「' + x + '」は ' + cat.name + 'です。ほかの ことばと くらべて みます。' };
      }));
      return {
        text: 'なかまはずれの ことばは、どれですか。',
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: '3つは 同じ なかまです。1つだけ ちがう なかまが まじって います。',
        explain: '「' + three2.join('」「') + '」は ' + cat.name + 'で、「' + odd + '」は ' + oc.name + 'です。',
        check: { kind: kind, form: form, cat: cat.id, oddCat: oc.id }
      };
    }

    if (kind === 'kata-mark') {
      var marks = [
        { id: 'choon', label: '「ー」を つかう', has: function (w) { return w.indexOf('ー') >= 0; },
          note: 'のばす 音には「ー」を つけます。' },
        { id: 'sokuon', label: '小さい「ッ」を つかう', has: function (w) { return w.indexOf('ッ') >= 0; },
          note: 'つまる 音は、小さい「ッ」で 書きます。' },
        { id: 'youon', label: '小さい「ャ・ュ・ョ」を つかう',
          has: function (w) { return /[ャュョ]/.test(w); },
          note: '「ャ・ュ・ョ」は 小さく 書きます。' },
        { id: 'small', label: '小さい「ァ・ィ・ゥ・ェ・ォ」を つかう',
          has: function (w) { return /[ァィゥェォ]/.test(w); },
          note: '「ァ・ィ・ゥ・ェ・ォ」は 小さく 書きます。' }
      ];
      var mark = rng.pick(marks);
      var all = kataAllWords();
      var withMark = all.filter(mark.has);
      var without = all.filter(function (w) { return !mark.has(w); });
      var negative = rng.int(2) === 0;
      var correctW, wrongWords;
      if (negative) {
        correctW = rng.pick(without);
        wrongWords = rng.shuffle(withMark.slice()).slice(0, 3);
      } else {
        correctW = rng.pick(withMark);
        wrongWords = rng.shuffle(without.slice()).slice(0, 3);
      }
      var cs5 = choiceSet(rng, correctW, wrongWords.map(function (x) {
        return {
          w: x,
          msg: negative
            ? '「' + x + '」は ' + mark.label + ' ことばです。'
            : '「' + x + '」は ' + mark.label + ' ことばでは ありません。'
        };
      }));
      return {
        text: 'つぎの 中で、' + mark.label + ' ことば' + (negative ? 'では ないのは' : 'は') + '、どれですか。',
        choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
        hint: mark.note + '1つずつ 読んで たしかめます。',
        explain: '「' + correctW + '」です。' + mark.note,
        check: { kind: kind, mark: mark.id, negative: negative }
      };
    }

    if (kind === 'kata-sentence') {
      var s = rng.pick(KATA_SENTENCES);
      var cs6 = choiceSet(rng, s.target, s.others.map(function (x) {
        return { w: x, msg: '「' + x + '」は、かたかなでは 書きません。' };
      }));
      return {
        text: 'かたかなで 書く ことばは、どれですか。',
        visual: { type: 'blocks', text: s.text },
        choices: cs6.choices, answer: cs6.answer, machigai: cs6.machigai,
        hint: '外国から 来た ことば、なき声、ものの 音、外国の 名前を さがします。',
        explain: '「' + s.target + '」は「' + s.kata + '」と かたかなで 書きます。',
        check: { kind: kind, target: s.target, kata: s.kata, text: s.text }
      };
    }

    /* kata-rule */
    var ri = rng.int(KATA_RULES.length);
    var r = KATA_RULES[ri];
    var cs7 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs7.choices, answer: cs7.answer, machigai: cs7.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国2 ことばの 書き方 ----
     長音・拗音・促音・撥音、助詞は・へ・を、句読点、かぎ。
     表記が一意に決まる問題だけにする：書き方の問題は文の□に入れる形で
     意味を固定し、まちがいの書き方が別の正しい語にならないようにする。
     助詞の問題は、ほかの助詞を入れると文が成り立たない文だけを使う
     （「本は読みます」のような、成り立つ文は出さない）。語彙・文は自作。 */
  var KAKI_WORDS = {
    choon: [
      { w: 'おとうさん', s: 'わたしの □は、やさしいです。', at: 2 },
      { w: 'おかあさん', s: '□が、ごはんを 作りました。', at: 2 },
      { w: 'おにいさん', s: '□と 公園で あそびました。', at: 2 },
      { w: 'おねえさん', s: '□は、うたが 上手です。', at: 2 },
      { w: 'せんせい', s: '□に、本を 見せました。', at: 3 },
      { w: 'とけい', s: 'へやの □が、3時を さして います。', at: 2 },
      { w: 'えいご', s: '□の うたを 聞きました。', at: 1 },
      { w: 'くうき', s: '山の □は、おいしいです。', at: 1 },
      { w: 'すうじ', s: 'ノートに □を 書きました。', at: 1 },
      { w: 'どうぶつ', s: '□が、たくさん います。', at: 1 },
      { w: 'こうえん', s: '□で、友だちと あそびました。', at: 1 },
      { w: 'ひこうき', s: '□が、空を とんで います。', at: 2 },
      { w: 'おうさま', s: '□の おしろが、見えます。', at: 1 },
      { w: 'そうじ', s: 'へやの □を しました。', at: 1 },
      { w: 'たいよう', s: '□が、まぶしく 光って います。', at: 3 },
      { w: 'えいが', s: '□を 見に 行きました。', at: 1 },
      { w: 'かいだん', s: '□を のぼって、2かいに 行きました。', at: 1 },
      { w: 'さいふ', s: '□に、お金が 入って います。', at: 1 },
      { w: 'おおきい', s: '□ 犬が、走って います。', at: 1 },
      { w: 'こおり', s: 'コップに □を 入れました。', at: 1 }
    ],
    youon: [
      { w: 'でんしゃ', s: '□に のって、えきへ 行きました。', at: 3 },
      { w: 'きょうしつ', s: '□で、うたを うたいました。', at: 1 },
      { w: 'りょうり', s: 'おかあさんの □は、おいしいです。', at: 1 },
      { w: 'びょういん', s: '□へ、くすりを もらいに 行きました。', at: 1 },
      { w: 'きゅうり', s: 'サラダに □を 入れました。', at: 1 },
      { w: 'りゅう', s: '□が、空を とんで います。', at: 1 },
      { w: 'しゅくだい', s: '家で □を しました。', at: 1 },
      { w: 'ちゃわん', s: '□に、ごはんを よそいました。', at: 1 },
      { w: 'きんぎょ', s: '□が、水の 中で およいで います。', at: 3 },
      { w: 'にんぎょう', s: '□に、きれいな ふくを きせました。', at: 3 },
      { w: 'しゃしん', s: '弟の □を とりました。', at: 1 },
      { w: 'ちょうちょ', s: '花の まわりを □が とんで います。', at: 1 },
      { w: 'じゃがいも', s: '□を ゆでて たべました。', at: 1 },
      { w: 'りょこう', s: '夏休みに □へ 行きます。', at: 1 },
      { w: 'きょうだい', s: 'わたしは、3人の □の いちばん 上です。', at: 1 },
      { w: 'びょうき', s: '□で、学校を 休みました。', at: 1 },
      { w: 'ちゅうい', s: '車に □して、道を わたります。', at: 1 },
      { w: 'じゅんばん', s: '□を まもって、ならびます。', at: 1 }
    ],
    sokuon: [
      { w: 'がっこう', s: '□へ、歩いて 行きます。', at: 1 },
      { w: 'きって', s: '手紙に □を はりました。', at: 1 },
      { w: 'ずっと', s: '弟は □、本を 読んで います。', at: 1 },
      { w: 'しっかり', s: '□、手に もって ください。', at: 1 },
      { w: 'びっくり', s: '大きな 音に □しました。', at: 1 },
      { w: 'やっぱり', s: '□、雨が ふって きました。', at: 1 },
      { w: 'もっと', s: '□、大きな 声で 読んで ください。', at: 1 },
      { w: 'きっぷ', s: 'えきで □を 買いました。', at: 1 },
      { w: 'ざっし', s: '□を 読んで います。', at: 1 },
      { w: 'いっぱい', s: 'コップに 水が □入って います。', at: 1 },
      { w: 'まっすぐ', s: '道を □、歩いて 行きます。', at: 1 },
      { w: 'ゆっくり', s: '□、歩いて ください。', at: 1 },
      { w: 'こっそり', s: '□、へやを 出ました。', at: 1 },
      { w: 'がっき', s: '□を ひいて、うたを うたいました。', at: 1 },
      { w: 'にっき', s: '□に、きょうの ことを 書きました。', at: 1 },
      { w: 'さっき', s: '□、友だちが 来ました。', at: 1 },
      { w: 'いっしょ', s: '弟と □、公園へ 行きました。', at: 1 },
      { w: 'はっぴょう', s: 'みんなの 前で □しました。', at: 1 }
    ],
    hatsuon: [
      { w: 'しんぶん', s: 'おとうさんは □を 読んで います。', at: 1 },
      { w: 'でんわ', s: '□が、なって います。', at: 1 },
      { w: 'てんき', s: 'きょうは、いい □です。', at: 1 },
      { w: 'さんぽ', s: '犬と □に 行きました。', at: 1 },
      { w: 'りんご', s: '□を、1つ たべました。', at: 1 },
      { w: 'かんじ', s: '□を、ノートに 書きました。', at: 1 },
      { w: 'ほんや', s: '□で、本を 買いました。', at: 1 },
      { w: 'しんごう', s: '□が 青に なりました。', at: 1 },
      { w: 'しんぱい', s: '弟が かえらなくて、□しました。', at: 1 },
      { w: 'げんき', s: '□に、あいさつを しました。', at: 1 },
      { w: 'さんかく', s: '紙を □に おります。', at: 1 },
      { w: 'しんかんせん', s: '□に のって、遠くへ 行きました。', at: 1 },
      { w: 'でんち', s: '□を 入れると、光が つきます。', at: 1 },
      { w: 'かんづめ', s: '□を あけて、たべました。', at: 1 },
      { w: 'ごはん', s: '□を たべて、学校へ 行きます。', at: 2 },
      { w: 'みかん', s: '□の かわを むきました。', at: 2 },
      { w: 'きりん', s: '□は、首が 長いです。', at: 2 }
    ]
  };
  var KAKI_FEATURE = {
    choon: { hint: 'のばす 音は、ひらがなでは「う」や「い」を 書きます。',
             note: 'のばす 音は「う」や「い」で 書きます。' },
    youon: { hint: '「ゃ・ゅ・ょ」は 小さく 書いて、前の 字と 合わせて 1つの 音です。',
             note: '「ゃ・ゅ・ょ」は 小さく 書きます。' },
    sokuon: { hint: 'つまる 音は、小さい「っ」で 書きます。',
              note: 'つまる 音は、小さい「っ」で 書きます。' },
    hatsuon: { hint: 'はねる 音は「ん」で 書きます。',
               note: 'はねる 音は「ん」で 書きます。' }
  };
  function kakiWrongs(feature, item) {
    var w = item.w, at = item.at;
    function rep(ch) { return w.slice(0, at) + ch + w.slice(at + 1); }
    function drop() { return w.slice(0, at) + w.slice(at + 1); }
    if (feature === 'choon') {
      var vowelWrong = { 'う': 'お', 'い': 'え', 'あ': 'お', 'え': 'い', 'お': 'う' }[w[at]];
      return [
        { w: rep(vowelWrong), msg: 'のばす 音の 字が ちがいます。のばす 音は「う」や「い」で 書きます。' },
        { w: rep('ー'), msg: 'ひらがなでは「ー」を つかいません。「う」や「い」を 書きます。' },
        { w: drop(), msg: 'のばす 音が ぬけて います。声に 出して 読んで みます。' }
      ];
    }
    if (feature === 'youon') {
      var big = { 'ゃ': 'や', 'ゅ': 'ゆ', 'ょ': 'よ' }[w[at]];
      var other = { 'ゃ': 'ゅ', 'ゅ': 'ょ', 'ょ': 'ゃ' }[w[at]];
      return [
        { w: rep(big), msg: '「ゃ・ゅ・ょ」は 小さく 書きます。' },
        { w: drop(), msg: '小さい 字が ぬけて います。' },
        { w: rep(other), msg: '小さい 字が ちがいます。声に 出して 読んで みます。' }
      ];
    }
    if (feature === 'sokuon') {
      return [
        { w: rep('つ'), msg: 'つまる 音の「っ」は、小さく 書きます。' },
        { w: drop(), msg: 'つまる 音の 小さい「っ」が ぬけて います。' },
        { w: rep('ー'), msg: 'つまる 音は「ー」では なく、小さい「っ」で 書きます。' }
      ];
    }
    return [
      { w: drop(), msg: 'はねる 音の「ん」が ぬけて います。' },
      { w: rep('む'), msg: 'はねる 音は「む」では なく「ん」と 書きます。' },
      { w: rep('っ'), msg: 'はねる 音は「ん」、つまる 音は小さい「っ」です。' }
    ];
  }

  /* 助詞は・へ・を。set は選択肢の組（成り立つ文が1つだけになる組だけ使う）。 */
  var KAKI_JOSHI = [
    { s: 'わたし□ 2年生です。', ans: 'は', set: 'ha' },
    { s: 'きょう□ いい 天気です。', ans: 'は', set: 'ha' },
    { s: 'ぞう□ はなが 長いです。', ans: 'は', set: 'ha' },
    { s: '本□ つくえの 上に あります。', ans: 'は', set: 'ha' },
    { s: 'わたしの 家□ 学校の 近くです。', ans: 'は', set: 'ha' },
    { s: 'あした□ 遠足です。', ans: 'は', set: 'ha' },
    { s: '弟□ サッカーが 上手です。', ans: 'は', set: 'ha' },
    { s: 'この 花□ 赤いです。', ans: 'は', set: 'ha' },
    { s: '学校□ 行きます。', ans: 'へ', set: 'he' },
    { s: '公園□ 行って、あそびます。', ans: 'へ', set: 'he' },
    { s: 'えき□ 歩いて 行きます。', ans: 'へ', set: 'he' },
    { s: '家□ かえります。', ans: 'へ', set: 'he' },
    { s: '海□ 行きます。', ans: 'へ', set: 'he' },
    { s: '山□ のぼります。', ans: 'へ', set: 'he' },
    { s: '友だちの 家□ あそびに 行きます。', ans: 'へ', set: 'he' },
    { s: '図書室□ 本を かりに 行きます。', ans: 'へ', set: 'he' },
    { s: '何□ 買いましたか。', ans: 'を', set: 'wo-ha' },
    { s: 'だれ□ よびましたか。', ans: 'を', set: 'wo-ha' },
    { s: 'ドア□ あけて ください。', ans: 'を', set: 'wo' },
    { s: '水□ ください。', ans: 'を', set: 'wo' },
    { s: 'まど□ あけて ください。', ans: 'を', set: 'wo' },
    { s: 'くつ□ はいて ください。', ans: 'を', set: 'wo' },
    { s: '手□ あらって ください。', ans: 'を', set: 'wo' },
    { s: '名前□ 書いて ください。', ans: 'を', set: 'wo' }
  ];
  var KAKI_JOSHI_SETS = {
    'ha': ['は', 'わ', 'を', 'へ'],
    'he': ['へ', 'え', 'を', 'が'],
    'wo': ['を', 'お', 'へ', 'が'],
    'wo-ha': ['を', 'お', 'は', 'へ']
  };
  var KAKI_JOSHI_MSG = {
    'わ': '「わ」と 読む じょしは、読み方と ちがう 書き方を します。',
    'え': '「え」と 読む じょしは、読み方と ちがう 書き方を します。',
    'お': '「お」と 読む じょしは、読み方と ちがう 書き方を します。',
    'は': 'ここは「は」では ありません。文を 読んで たしかめます。',
    'へ': 'ここは「へ」では ありません。文を 読んで たしかめます。',
    'を': 'ここは「を」では ありません。文を 読んで たしかめます。',
    'が': 'ここは「が」では ありません。文を 読んで たしかめます。'
  };

  /* 句読点：A（文の前半）、B（文の後半）。正しくは A、B。 */
  var KAKI_KUTOUTEN = [
    ['わたしは', '学校へ 行きました'],
    ['きょうは', 'いい 天気です'],
    ['あさ', 'パンを たべました'],
    ['弟は', '公園で あそびました'],
    ['雨が ふって', '道が ぬれました'],
    ['本を 読んで', 'ねむく なりました'],
    ['友だちと', 'サッカーを しました'],
    ['おかあさんは', 'ごはんを 作りました'],
    ['犬が ないて', 'ねこが おどろきました'],
    ['春に なると', 'さくらが さきます'],
    ['学校から かえって', 'しゅくだいを しました'],
    ['みんなで うたを うたって', 'たのしかったです'],
    ['海へ 行って', '貝を ひろいました'],
    ['雪が ふって', '山が 白く なりました']
  ];

  /* かぎ「」：人が話したことばをかこむ。かぎの中に「。」は入れない形でそろえる
     （「。」を入れるかどうかで答えが分かれる問題にしないため）。 */
  var KAKI_KAGI = {
    who: ['先生', '弟', '妹', '友だち', 'おかあさん', 'おとうさん', 'わたし'],
    speech: ['おはよう', 'ありがとう', 'がんばろう', '行ってきます', 'ただいま',
             'おかえり', 'すごいね', 'あしたね', 'まって', '見て見て', 'おいしいね',
             'たのしいね', 'やったあ', 'おやすみ'],
    verb: ['言いました', 'こたえました', 'よびました', 'さけびました']
  };

  /* まちがい直し：文の中のまちがいのことばをさがす／正しく直した文を選ぶ。 */
  var KAKI_FIX = [
    { text: 'わたしの おとおさんは、学校の 先生です。', wrong: 'おとおさん', correct: 'おとうさん', alt: 'おとーさん', others: ['わたし', '学校', '先生'] },
    { text: 'あさ、わたしは がつこうへ 行きます。', wrong: 'がつこう', correct: 'がっこう', alt: 'がこう', others: ['あさ', 'わたし', '行きます'] },
    { text: 'きのう、弟と でんしやに のりました。', wrong: 'でんしや', correct: 'でんしゃ', alt: 'でんしあ', others: ['きのう', '弟', 'のりました'] },
    { text: 'あさ、おとうさんは しぶんを 読みました。', wrong: 'しぶん', correct: 'しんぶん', alt: 'しむぶん', others: ['あさ', 'おとうさん', '読みました'] },
    { text: '弟と わたしわ、学校の 2年生です。', wrong: 'わたしわ', correct: 'わたしは', alt: 'わたしへ', others: ['弟', '学校', '2年生'] },
    { text: 'あさ、学校え 行きます。', wrong: '学校え', correct: '学校へ', alt: '学校を', others: ['あさ', '学校', '行きます'] },
    { text: '夜、本お 読みます。', wrong: '本お', correct: '本を', alt: '本が', others: ['夜', '本', '読みます'] },
    { text: '弟は わからなくて、せんせえに 聞きました。', wrong: 'せんせえ', correct: 'せんせい', alt: 'せんせー', others: ['弟', 'わからなくて', '聞きました'] },
    { text: 'あさ、手紙に はる きてを 買いました。', wrong: 'きて', correct: 'きって', alt: 'きつて', others: ['手紙', 'はる', '買いました'] },
    { text: 'あさ、パンと りごを たべました。', wrong: 'りご', correct: 'りんご', alt: 'りむご', others: ['あさ', 'パン', 'たべました'] },
    { text: 'きようしつで、みんなで うたを うたいました。', wrong: 'きようしつ', correct: 'きょうしつ', alt: 'きょーしつ', others: ['みんな', 'うた', 'うたいました'] },
    { text: 'へやの とけえが、3時を さして います。', wrong: 'とけえ', correct: 'とけい', alt: 'とけー', others: ['へや', '3時', 'さして'] }
  ];

  var KAKI_RULES = [
    { q: 'じょしの「は」は、何と 読みますか。',
      choices: ['わ', 'は', 'ば', 'ぱ'], answer: 0,
      hint: '「わたしは」の「は」を 声に 出して 読みます。',
      explain: 'じょしの「は」は「わ」と 読みます。',
      machigai: ['', '「は」と 書きますが、じょしの ときは「わ」と 読みます。', '「ば」とは 読みません。「わ」です。', '「ぱ」とは 読みません。「わ」です。'] },
    { q: 'じょしの「へ」は、何と 読みますか。',
      choices: ['え', 'へ', 'べ', 'ぺ'], answer: 0,
      hint: '「学校へ」の「へ」を 声に 出して 読みます。',
      explain: 'じょしの「へ」は「え」と 読みます。',
      machigai: ['', '「へ」と 書きますが、じょしの ときは「え」と 読みます。', '「べ」とは 読みません。「え」です。', '「ぺ」とは 読みません。「え」です。'] },
    { q: 'じょしの「を」は、何と 読みますか。',
      choices: ['お', 'を', 'う', 'あ'], answer: 0,
      hint: '「本を」の「を」を 声に 出して 読みます。',
      explain: 'じょしの「を」は「お」と 読みます。',
      machigai: ['', '「を」と 書きますが、「お」と 読みます。', '「う」とは 読みません。「お」です。', '「あ」とは 読みません。「お」です。'] },
    { q: 'ひらがなで のばす 音は、どう 書きますか。',
      choices: ['「う」や「い」を 書く', '「ー」を 書く', '小さく 書く', '書かない'],
      answer: 0, hint: '「おとうさん」「せんせい」を 思い出します。',
      explain: 'ひらがなでは、のばす 音を「う」や「い」で 書きます。',
      machigai: ['', '「ー」は かたかなで つかいます。ひらがなでは「う」や「い」を 書きます。', 'のばす 音は、小さくは 書きません。', 'のばす 音も、字で 書きます。'] },
    { q: '小さく 書く ひらがなは、どれですか。',
      choices: ['ゃ・ゅ・ょ・っ', 'や・ゆ・よ・つ', 'ん', 'う・い'],
      answer: 0, hint: '「でんしゃ」の「ゃ」、「がっこう」の「っ」を 思い出します。',
      explain: '「ゃ・ゅ・ょ・っ」は 小さく 書きます。',
      machigai: ['', '「や・ゆ・よ・つ」は 大きい 字です。小さい 字は「ゃ・ゅ・ょ・っ」です。', '「ん」は 小さくは 書きません。', '「う・い」は 小さくは 書きません。'] },
    { q: '「がっこう」の 小さい「っ」は、何の 音ですか。',
      choices: ['つまる 音', 'のばす 音', 'はねる 音', '大きい 音'],
      answer: 0, hint: '「がっ」と、音が つまって います。',
      explain: '小さい「っ」は、つまる 音を あらわします。',
      machigai: ['', 'のばす 音は「う」や「い」で 書きます。', 'はねる 音は「ん」で 書きます。', '大きい 音では ありません。つまる 音です。'] },
    { q: '「しんぶん」の「ん」は、何の 音ですか。',
      choices: ['はねる 音', 'つまる 音', 'のばす 音', '小さい 音'],
      answer: 0, hint: '「しん」と、音が はねて います。',
      explain: '「ん」は、はねる 音を あらわします。',
      machigai: ['', 'つまる 音は、小さい「っ」で 書きます。', 'のばす 音は「う」や「い」で 書きます。', '「ん」は 小さい 字では ありません。はねる 音です。'] },
    { q: '「。」は、文の どこに つけますか。',
      choices: ['文の おわり', '文の とちゅう', '文の はじめ', 'ことばと ことばの 間'],
      answer: 0, hint: '文が おわった しるしです。',
      explain: '「。」は、文の おわりに つけます。',
      machigai: ['', '文の とちゅうの きれ目には「、」を つけます。', '文の はじめには つけません。おわりに つけます。', 'ことばの 間では なく、文の おわりに つけます。'] },
    { q: '「、」は、文の どこに つけますか。',
      choices: ['文の とちゅうの きれ目', '文の おわり', '文の はじめ', '字の 上'],
      answer: 0, hint: '文が まだ つづく ところで、少し きれる しるしです。',
      explain: '「、」は、文の とちゅうの きれ目に つけます。',
      machigai: ['', '文の おわりには「。」を つけます。', '文の はじめには つけません。', '字の 上には つけません。文の とちゅうの きれ目です。'] },
    { q: 'かぎ「」は、どんな ときに つかいますか。',
      choices: ['人が 話した ことばを 書く とき', 'たいせつな ことば ぜんぶ', '外国の ことば', 'どうぶつの 名前'],
      answer: 0, hint: '先生が「おはよう」と 言いました、の「」を 思い出します。',
      explain: 'かぎ「」は、人が 話した ことばを かこんで 書く ときに つかいます。',
      machigai: ['', 'たいせつな ことば ぜんぶに つけるのでは ありません。話した ことばに つかいます。', '外国の ことばは、かたかなで 書きます。', 'どうぶつの 名前には つかいません。'] },
    { q: '「きょう」の「ょ」は、どう 書きますか。',
      choices: ['小さく 書く', '大きく 書く', '書かない', '「ー」に する'],
      answer: 0, hint: '「きょ」は 合わせて 1つの 音です。',
      explain: '「ゃ・ゅ・ょ」は 小さく 書いて、前の 字と 合わせて 1つの 音に なります。',
      machigai: ['', '大きく 書くと「きよう」に なって、読み方が かわります。', '小さい 字も 書きます。', '「ー」は かたかなで つかいます。'] },
    { q: 'じょしの「は・へ・を」は、読み方と 書き方が どう なって いますか。',
      choices: ['読む 音と 書き方が ちがう', '読む とおりに 書く', '書かない', 'かたかなで 書く'],
      answer: 0, hint: '「は」は「わ」、「へ」は「え」、「を」は「お」と 読みます。',
      explain: 'じょしの「は・へ・を」は、読む 音と 書き方が ちがいます。',
      machigai: ['', '「は」は「わ」と 読むので、読む とおりでは ありません。', 'じょしも 字で 書きます。', 'じょしは ひらがなで 書きます。'] }
  ];

  /* 音の数（モーラ）を数える問題に使う語。小さいゃゅょは前の字と合わせて1音、
     っ・ん・のばす音も1音。 */
  var KAKI_ON_WORDS = [
    'きょう', 'きって', 'でんしゃ', 'しんぶん', 'おとうさん', 'がっこう', 'りゅう',
    'ちゃわん', 'せんせい', 'ひこうき', 'きんぎょ', 'ずっと', 'りんご', 'しゅくだい',
    'びょういん', 'にんぎょう', 'いっしょ', 'まっすぐ', 'さんぽ', 'てんき', 'どうぶつ',
    'こうえん', 'さくら', 'はな', 'やま', 'かわ', 'そら', 'うみ', 'ほし', 'つき', 'ゆき',
    'あめ', 'かぜ', 'もり', 'しま', 'まち', 'みち', 'はし', 'ふね', 'ともだち', 'くるま'
  ];
  function moraSplit(w) {
    var out = [];
    for (var i = 0; i < w.length; i++) {
      if ('ゃゅょぁぃぅぇぉ'.indexOf(w[i]) >= 0 && out.length) out[out.length - 1] += w[i];
      else out.push(w[i]);
    }
    return out;
  }

  function makeKokugo02(rng, level, mode) {
    var kinds = ['kaki-choon', 'kaki-youon', 'kaki-sokuon', 'kaki-hatsuon', 'kaki-joshi'];
    if (level >= 1) kinds.push('kaki-kutouten', 'kaki-kagi', 'kaki-on');
    if (level >= 2) kinds.push('kaki-fix', 'kaki-rule');
    var kind = rng.pick(kinds);

    if (kind.indexOf('kaki-') === 0 && KAKI_WORDS[kind.slice(5)]) {
      var feature = kind.slice(5);
      var item = rng.pick(KAKI_WORDS[feature]);
      var cs = choiceSet(rng, item.w, kakiWrongs(feature, item));
      return {
        text: '□に 入る ことばは、どれですか。',
        visual: { type: 'blocks', text: item.s },
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: KAKI_FEATURE[feature].hint,
        explain: '「' + item.w + '」と 書きます。' + KAKI_FEATURE[feature].note,
        check: { kind: kind, feature: feature, word: item.w, sentence: item.s }
      };
    }

    if (kind === 'kaki-joshi') {
      var j = rng.pick(KAKI_JOSHI);
      var set = KAKI_JOSHI_SETS[j.set];
      var cs2 = choiceSet(rng, j.ans,
        set.filter(function (x) { return x !== j.ans; }).map(function (x) {
          return { w: x, msg: KAKI_JOSHI_MSG[x] };
        }));
      return {
        text: '□に 入る じょしは、どれですか。',
        visual: { type: 'blocks', text: j.s },
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: '「は」は「わ」、「へ」は「え」、「を」は「お」と 読みます。文に 入れて 読んで みます。',
        explain: '「' + j.s.replace('□', j.ans) + '」と 書きます。',
        check: { kind: kind, sentence: j.s, ans: j.ans, set: j.set }
      };
    }

    if (kind === 'kaki-kutouten') {
      var pair = rng.pick(KAKI_KUTOUTEN);
      var form = rng.pick(['sentence', 'fill-comma', 'fill-period']);
      if (form === 'sentence') {
        var correct = pair[0] + '、' + pair[1] + '。';
        var cs3 = choiceSet(rng, correct, [
          { w: pair[0] + ' ' + pair[1] + '。', msg: '文の とちゅうの きれ目に「、」が ぬけて います。' },
          { w: pair[0] + '。' + pair[1] + '、', msg: '「。」は 文の おわり、「、」は とちゅうの きれ目です。' },
          { w: pair[0] + '、' + pair[1] + '、', msg: '文の おわりは「、」では なく「。」です。' }
        ]);
        return {
          text: '「、」と「。」を 正しく つけた 文は、どれですか。',
          choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
          hint: '文の おわりは「。」、とちゅうの きれ目は「、」です。',
          explain: '「' + correct + '」と 書きます。',
          check: { kind: kind, form: form, a: pair[0], b: pair[1] }
        };
      }
      var isComma = form === 'fill-comma';
      var sent = isComma ? pair[0] + '□' + pair[1] + '。' : pair[0] + '、' + pair[1] + '□';
      var ans = isComma ? '、' : '。';
      var cs4 = choiceSet(rng, ans,
        ['、', '。', '「', '」'].filter(function (x) { return x !== ans; }).map(function (x) {
          return {
            w: x,
            msg: x === '、' ? '「、」は 文の とちゅうの きれ目に つけます。ここは どこかな。'
              : x === '。' ? '「。」は 文の おわりに つけます。ここは どこかな。'
              : 'かぎ「」は、人が 話した ことばに つかいます。'
          };
        }));
      return {
        text: '□に 入るのは、どれですか。',
        visual: { type: 'blocks', text: sent },
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: '文の おわりは「。」、とちゅうの きれ目は「、」です。',
        explain: '「' + sent.replace('□', ans) + '」と 書きます。',
        check: { kind: kind, form: form, a: pair[0], b: pair[1], ans: ans }
      };
    }

    if (kind === 'kaki-kagi') {
      var who = rng.pick(KAKI_KAGI.who);
      var speech = rng.pick(KAKI_KAGI.speech);
      var verb = rng.pick(KAKI_KAGI.verb);
      var form2 = rng.pick(['sentence', 'inside']);
      var correctSent = who + 'が「' + speech + '」と ' + verb + '。';
      if (form2 === 'sentence') {
        var cs5 = choiceSet(rng, correctSent, [
          { w: '「' + who + 'が' + speech + '」と ' + verb + '。',
            msg: 'かぎ「」は、人が 話した ことばだけを かこみます。' },
          { w: who + 'が「' + speech + 'と」' + verb + '。',
            msg: '「と」は 話した ことばでは ないので、かぎ「」の 外に 書きます。' },
          { w: who + 'が ' + speech + 'と「' + verb + '」。',
            msg: 'かぎ「」は、話した ことば「' + speech + '」を かこみます。' }
        ]);
        return {
          text: 'かぎ「」を 正しく つけた 文は、どれですか。',
          choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
          hint: '人が 話した ことばだけを、かぎ「」で かこみます。',
          explain: '「' + correctSent + '」と 書きます。',
          check: { kind: kind, form: form2, who: who, speech: speech, verb: verb }
        };
      }
      var otherSpeech = rng.shuffle(KAKI_KAGI.speech.filter(function (x) {
        return x !== speech;
      }).slice()).slice(0, 3);
      var cs6 = choiceSet(rng, speech, otherSpeech.map(function (x) {
        return { w: x, msg: '「' + x + '」は、この 文の かぎ「」の 中には ありません。' };
      }));
      return {
        text: 'かぎ「」の 中の ことばは、どれですか。',
        visual: { type: 'blocks', text: correctSent },
        choices: cs6.choices, answer: cs6.answer, machigai: cs6.machigai,
        hint: '「」で かこまれた ところを 読みます。',
        explain: 'かぎ「」の 中は「' + speech + '」です。',
        check: { kind: kind, form: form2, who: who, speech: speech, verb: verb }
      };
    }

    if (kind === 'kaki-on') {
      var w = rng.pick(KAKI_ON_WORDS);
      var parts = moraSplit(w);
      var n = parts.length;
      var nums = [n - 1, n, n + 1, n + 2];
      var cs7 = choiceSet(rng, n + '音',
        nums.filter(function (x) { return x !== n; }).map(function (x) {
          return {
            w: x + '音',
            msg: x < n
              ? '小さい「っ」や「ん」、のばす 音も 1音に 数えます。'
              : '小さい「ゃ・ゅ・ょ」は、前の 字と 合わせて 1音です。'
          };
        }));
      return {
        text: '「' + w + '」は、何音ですか。',
        choices: cs7.choices, answer: cs7.answer, machigai: cs7.machigai,
        hint: '小さい「ゃ・ゅ・ょ」は 前の 字と 合わせて 1音。「っ」「ん」、のばす 音も 1音です。',
        explain: '「' + parts.join('・') + '」で、' + n + '音です。',
        check: { kind: kind, word: w, n: n }
      };
    }

    if (kind === 'kaki-fix') {
      var f = rng.pick(KAKI_FIX);
      var form3 = rng.pick(['find', 'sentence']);
      if (form3 === 'find') {
        var cs8 = choiceSet(rng, f.wrong, f.others.map(function (x) {
          return { w: x, msg: '「' + x + '」は まちがって いません。ほかの ことばを 見ます。' };
        }));
        return {
          text: 'まちがって いる ことばは、どれですか。',
          visual: { type: 'blocks', text: f.text },
          choices: cs8.choices, answer: cs8.answer, machigai: cs8.machigai,
          hint: '1つずつ 声に 出して 読んで、書き方を たしかめます。',
          explain: '「' + f.wrong + '」は「' + f.correct + '」と 書きます。',
          check: { kind: kind, form: form3, text: f.text, wrong: f.wrong, correct: f.correct }
        };
      }
      var correctSent2 = f.text.replace(f.wrong, f.correct);
      var cs9 = choiceSet(rng, correctSent2, [
        { w: f.text, msg: 'まちがいの 書き方が のこって います。1つずつ たしかめます。' },
        { w: f.text.replace(f.wrong, f.alt), msg: '「' + f.alt + '」も まちがいの 書き方です。' },
        { w: correctSent2.replace('、', ''), msg: '文の とちゅうの きれ目の「、」が ぬけて います。' }
      ]);
      return {
        text: '正しく 書いた 文は、どれですか。',
        choices: cs9.choices, answer: cs9.answer, machigai: cs9.machigai,
        hint: 'のばす 音、小さい 字、「ん」、じょしの 書き方を たしかめます。',
        explain: '「' + correctSent2 + '」と 書きます。',
        check: { kind: kind, form: form3, text: f.text, wrong: f.wrong, correct: f.correct, alt: f.alt }
      };
    }

    /* kaki-rule */
    var ri = rng.int(KAKI_RULES.length);
    var r = KAKI_RULES[ri];
    var cs10 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs10.choices, answer: cs10.answer, machigai: cs10.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国3 なかまに なる ことば（見本単元） ---- */
  var CATS = [
    { name: 'どうぶつ', words: ['犬', 'ねこ', 'うさぎ', '馬', '鳥', '魚', 'さる', 'くま'] },
    { name: 'たべもの', words: ['りんご', 'バナナ', 'パン', 'おにぎり', 'たまご', 'にんじん', 'トマト', 'みかん'] },
    { name: 'のりもの', words: ['車', '電車', 'バス', 'ひこうき', 'ふね', 'じてんしゃ', 'トラック', 'ヘリコプター'] },
    { name: 'いろ', words: ['赤', '青', '黄色', 'みどり', '白', '黒', 'ピンク', 'むらさき'] },
    { name: 'がっこうの もの', words: ['えんぴつ', 'けしゴム', 'ノート', 'ものさし', 'はさみ', 'ランドセル', 'きょうかしょ', 'クレヨン'] },
    { name: 'からだ', words: ['目', '耳', '口', '手', '足', 'あたま', 'おなか', 'かた'] },
    { name: 'きせつの ことば', words: ['さくら', 'ゆきだるま', 'なつやすみ', 'もみじ', 'はなび', 'かきごおり', 'こいのぼり', 'クリスマス'] },
    { name: 'しぜん', words: ['山', '川', '森', '海', '空', '星', '月', '雨'] }
  ];

  function makeKokugo03(rng, level, mode) {
    var kind = rng.int(3); /* 0なかま選び 1なかまはずれ 2なかまの名前 */
    var ci = rng.int(CATS.length);
    var cat = CATS[ci];
    var others = CATS.filter(function (_, i) { return i !== ci; });
    if (kind === 0) {
      var w = rng.pick(cat.words);
      var same = rng.pick(cat.words.filter(function (x) { return x !== w; }));
      var wrongCats = rng.shuffle(others.slice()).slice(0, 3);
      var wrongs = wrongCats.map(function (c) { return rng.pick(c.words); });
      var choices = rng.shuffle([same].concat(wrongs));
      var machigai = {};
      wrongs.forEach(function (x, i) {
        machigai[x] = '「' + x + '」は ' + wrongCats[i].name + 'の なかまです。「' + w + '」は ' + cat.name + 'の なかまですよ。';
      });
      return {
        text: '「' + w + '」と なかまに なる ことばは どれですか。',
        choices: choices, answer: choices.indexOf(same),
        hint: '「' + w + '」は ' + cat.name + 'の なかまです。同じ なかまを さがしましょう。',
        explain: '「' + w + '」も「' + same + '」も ' + cat.name + 'の なかまです。',
        machigai: machigai
      };
    }
    if (kind === 1) {
      var three = rng.shuffle(cat.words.slice()).slice(0, 3);
      var oc = rng.pick(others);
      var odd = rng.pick(oc.words);
      var ch2 = rng.shuffle(three.concat([odd]));
      var m2 = {};
      three.forEach(function (x) {
        m2[x] = '「' + x + '」は ' + cat.name + 'の なかまです。ほかの ことばと くらべて みましょう。';
      });
      return {
        text: 'なかまはずれの ことばは どれですか。',
        choices: ch2, answer: ch2.indexOf(odd),
        hint: '3つは 同じ なかまです。1つだけ ちがう なかまが まじって います。',
        explain: '「' + three.join('」「') + '」は ' + cat.name + 'の なかまで、「' + odd + '」は ' + oc.name + 'の なかまです。',
        machigai: m2
      };
    }
    var ws = rng.shuffle(cat.words.slice()).slice(0, 3);
    var wrongNames = rng.shuffle(others.slice()).slice(0, 3).map(function (c) { return c.name; });
    var ch3 = rng.shuffle([cat.name].concat(wrongNames));
    var m3 = {};
    wrongNames.forEach(function (n) {
      m3[n] = '「' + ws[0] + '」は ' + n + 'の なかまでは ありません。';
    });
    return {
      text: '「' + ws.join('」「') + '」は、なんの なかまですか。',
      choices: ch3, answer: ch3.indexOf(cat.name),
      hint: '3つの ことばに 同じ ところを 考えましょう。',
      explain: '3つとも ' + cat.name + 'の なかまです。',
      machigai: m3
    };
  }

  /* ---- 国4 はんたい・にた いみの ことば ----
     反対・似た意味の判定が一意になる語彙だけを使う：
     1つのことばは、反対の組と似た組を通して1つの組にだけ出る
     （「高い＝値段」のような多義で答えが分かれる組・選択肢は入れない。
     例：高いの反対を問うとき「やすい」は選択肢に出さない）。
     様子のことば（ようす）と、人がすることをあらわすことば（うごき）も扱う。
     語彙・文は自作。 */
  var HANTAI_PAIRS = [
    /* ようす */
    { a: '大きい', b: '小さい', cat: 'youusu', dim: '大きさ' },
    { a: '長い', b: 'みじかい', cat: 'youusu', dim: '長さ' },
    { a: '高い', b: 'ひくい', cat: 'youusu', dim: '高さ' },
    { a: '明るい', b: 'くらい', cat: 'youusu', dim: '明るさ' },
    { a: '強い', b: '弱い', cat: 'youusu', dim: '力の 強さ' },
    { a: 'はやい', b: 'おそい', cat: 'youusu', dim: 'はやさ' },
    { a: '近い', b: '遠い', cat: 'youusu', dim: 'きょり' },
    { a: '広い', b: 'せまい', cat: 'youusu', dim: '広さ' },
    { a: '太い', b: 'ほそい', cat: 'youusu', dim: '太さ' },
    { a: '多い', b: '少ない', cat: 'youusu', dim: '数' },
    { a: 'おもい', b: 'かるい', cat: 'youusu', dim: 'おもさ' },
    { a: 'かたい', b: 'やわらかい', cat: 'youusu', dim: 'かたさ' },
    { a: 'うれしい', b: 'かなしい', cat: 'youusu', dim: '気もち' },
    { a: '新しい', b: '古い', cat: 'youusu', dim: 'あたらしさ' },
    { a: 'きれい', b: 'きたない', cat: 'youusu', dim: 'ようす' },
    { a: 'にぎやか', b: 'しずか', cat: 'youusu', dim: 'ようす' },
    { a: 'ひま', b: 'いそがしい', cat: 'youusu', dim: 'ようす' },
    { a: '上手', b: '下手', cat: 'youusu', dim: 'うまさ' },
    /* うごき（人がすること） */
    { a: '行く', b: '来る', cat: 'ugoki', dim: 'うごき' },
    { a: '上がる', b: '下がる', cat: 'ugoki', dim: 'うごき' },
    { a: '入る', b: '出る', cat: 'ugoki', dim: 'うごき' },
    { a: 'あける', b: 'しめる', cat: 'ugoki', dim: 'うごき' },
    { a: 'はじまる', b: 'おわる', cat: 'ugoki', dim: 'うごき' },
    { a: 'ふえる', b: 'へる', cat: 'ugoki', dim: 'うごき' },
    { a: 'わらう', b: 'なく', cat: 'ugoki', dim: 'うごき' },
    { a: 'ねる', b: 'おきる', cat: 'ugoki', dim: 'うごき' },
    { a: 'すわる', b: '立つ', cat: 'ugoki', dim: 'うごき' },
    { a: '買う', b: '売る', cat: 'ugoki', dim: 'うごき' },
    { a: 'かす', b: 'かりる', cat: 'ugoki', dim: 'うごき' },
    { a: 'おす', b: '引く', cat: 'ugoki', dim: 'うごき' },
    { a: 'のる', b: 'おりる', cat: 'ugoki', dim: 'うごき' },
    { a: 'つける', b: 'けす', cat: 'ugoki', dim: 'うごき' },
    /* もの・ばしょ・時 */
    { a: '上', b: '下', cat: 'mono', dim: 'ばしょ' },
    { a: '右', b: '左', cat: 'mono', dim: 'むき' },
    { a: '前', b: 'うしろ', cat: 'mono', dim: 'ばしょ' },
    { a: '中', b: '外', cat: 'mono', dim: 'ばしょ' },
    { a: '朝', b: '夜', cat: 'mono', dim: '時' },
    { a: '東', b: '西', cat: 'mono', dim: 'むき' },
    { a: '南', b: '北', cat: 'mono', dim: 'むき' },
    { a: 'はじめ', b: 'おわり', cat: 'mono', dim: 'じゅんばん' },
    { a: '男', b: '女', cat: 'mono', dim: 'なかま' },
    { a: '夏', b: '冬', cat: 'mono', dim: 'きせつ' },
    { a: '春', b: '秋', cat: 'mono', dim: 'きせつ' }
  ];
  var NITA_PAIRS = [
    { a: 'すぐに', b: 'さっそく', cat: 'youusu' },
    { a: 'たくさん', b: 'いっぱい', cat: 'youusu' },
    { a: 'ゆっくり', b: 'のんびり', cat: 'youusu' },
    { a: 'しっかり', b: 'きちんと', cat: 'youusu' },
    { a: 'だんだん', b: 'すこしずつ', cat: 'youusu' },
    { a: 'とても', b: 'すごく', cat: 'youusu' },
    { a: 'やっぱり', b: 'やはり', cat: 'youusu' },
    { a: 'すてき', b: 'すばらしい', cat: 'youusu' },
    { a: 'かわいい', b: 'あいらしい', cat: 'youusu' },
    { a: '力強い', b: 'たくましい', cat: 'youusu' },
    { a: 'うきうき', b: 'わくわく', cat: 'youusu' },
    { a: 'ぴかぴか', b: 'きらきら', cat: 'youusu' },
    { a: 'すこし', b: 'ちょっと', cat: 'youusu' },
    { a: 'ぜんぶ', b: 'すべて', cat: 'youusu' },
    { a: 'たまに', b: 'ときどき', cat: 'youusu' },
    { a: 'だいじ', b: 'たいせつ', cat: 'youusu' },
    { a: 'こわい', b: 'おそろしい', cat: 'youusu' },
    { a: '見る', b: 'ながめる', cat: 'ugoki' },
    { a: '言う', b: '話す', cat: 'ugoki' },
    { a: '作る', b: 'こしらえる', cat: 'ugoki' },
    { a: 'あそぶ', b: 'たのしむ', cat: 'ugoki' },
    { a: '思う', b: '考える', cat: 'ugoki' },
    { a: '知る', b: '分かる', cat: 'ugoki' },
    { a: 'つかれる', b: 'くたびれる', cat: 'ugoki' },
    { a: '家', b: 'うち', cat: 'mono' }
  ];
  /* ようす／人がすること の分類に使うことば（組のことばと重ならないものも入れる） */
  var YOUUSU_WORDS = ['大きい', '小さい', '明るい', '強い', '近い', '広い', 'うれしい',
    '新しい', 'きれい', 'しずか', '赤い', '青い', '丸い', 'あまい', 'すっぱい', 'にがい',
    'まるい', 'しかくい', 'あたたかい', 'すずしい', '元気', '親切', 'おいしい', 'たのしい'];
  var ACTION_WORDS = ['走る', '読む', '書く', '歌う', '聞く', '話す', '歩く', 'およぐ',
    '作る', '食べる', 'のむ', 'あそぶ', 'はたらく', '教える', 'ならう', '数える',
    'えがく', 'おどる', 'わらう', 'ねる', '買う', '行く', '見る', '言う'];
  /* 文に合うことば（反対）：cue の反対が答え。誤答は cue の反対でないことを検算する */
  var HANTAI_SENTENCES = [
    { text: 'ぞうは 大きいです。ねずみは □です。', cue: '大きい', ans: '小さい', wrongs: ['大きい', '明るい', '強い'] },
    { text: 'この ひもは 長いです。あの ひもは □です。', cue: '長い', ans: 'みじかい', wrongs: ['長い', '広い', 'おもい'] },
    { text: '山は 高いです。川の 近くの おかは □です。', cue: '高い', ans: 'ひくい', wrongs: ['高い', '明るい', 'うれしい'] },
    { text: '昼の へやは 明るいです。夜の へやは □です。', cue: '明るい', ans: 'くらい', wrongs: ['明るい', '広い', 'しずか'] },
    { text: '兄は 力が 強いです。弟は まだ □です。', cue: '強い', ans: '弱い', wrongs: ['強い', '大きい', '上手'] },
    { text: '学校は 家から 近いです。海は 家から □です。', cue: '近い', ans: '遠い', wrongs: ['近い', '広い', '明るい'] },
    { text: '学校の にわは 広いです。へやは □です。', cue: '広い', ans: 'せまい', wrongs: ['広い', '明るい', 'きれい'] },
    { text: 'この はこは おもいです。あの はこは □です。', cue: 'おもい', ans: 'かるい', wrongs: ['おもい', '大きい', 'かたい'] },
    { text: '石は かたいです。わたは □です。', cue: 'かたい', ans: 'やわらかい', wrongs: ['かたい', 'おもい', '丸い'] },
    { text: 'プレゼントを もらって うれしいです。友だちと わかれて □です。', cue: 'うれしい', ans: 'かなしい', wrongs: ['うれしい', '元気', '明るい'] },
    { text: 'この くつは 新しいです。あの くつは □です。', cue: '新しい', ans: '古い', wrongs: ['新しい', '大きい', 'きれい'] },
    { text: 'そうじを して へやが きれいです。ごみが あると □です。', cue: 'きれい', ans: 'きたない', wrongs: ['きれい', '広い', '明るい'] },
    { text: '休み時間は にぎやかです。じゅぎょう中は □です。', cue: 'にぎやか', ans: 'しずか', wrongs: ['にぎやか', '明るい', '広い'] },
    { text: '弟は ピアノが 上手です。わたしは まだ □です。', cue: '上手', ans: '下手', wrongs: ['上手', '元気', '強い'] },
    { text: 'あさ、学校へ 行きます。夕方、家へ □。', cue: '行く', ans: '来る', wrongs: ['行く', '走る', '歩く'] },
    { text: 'ドアを あけます。あとで ドアを □。', cue: 'あける', ans: 'しめる', wrongs: ['あける', '見る', 'おす'] },
    { text: '赤ちゃんは よく わらいます。おなかが すくと □。', cue: 'わらう', ans: 'なく', wrongs: ['わらう', 'ねる', 'あそぶ'] },
    { text: '本を 買います。古い 本を □。', cue: '買う', ans: '売る', wrongs: ['買う', '読む', '作る'] }
  ];
  /* 文に合うことば（似た意味）：cue と似た意味が答え */
  var NITA_SENTENCES = [
    { text: '□ 学校へ 行きました。', cue: 'すぐに', ans: 'さっそく', wrongs: ['ゆっくり', 'たくさん', 'たまに'] },
    { text: 'かごに りんごが □ 入って います。', cue: 'たくさん', ans: 'いっぱい', wrongs: ['すこし', 'すぐに', 'ゆっくり'] },
    { text: '公園を □ 歩きました。', cue: 'ゆっくり', ans: 'のんびり', wrongs: ['すぐに', 'たくさん', 'とても'] },
    { text: 'くつを □ ならべました。', cue: 'しっかり', ans: 'きちんと', wrongs: ['ゆっくり', 'たまに', 'すこし'] },
    { text: '雪が □ とけて いきます。', cue: 'だんだん', ans: 'すこしずつ', wrongs: ['すぐに', 'ぜんぶ', 'とても'] },
    { text: 'この ケーキは □ おいしいです。', cue: 'とても', ans: 'すごく', wrongs: ['すこし', 'たまに', 'ゆっくり'] },
    { text: '□ 雨が ふって きました。', cue: 'やっぱり', ans: 'やはり', wrongs: ['すぐに', 'たくさん', 'すこし'] },
    { text: '水を □ のみました。', cue: 'すこし', ans: 'ちょっと', wrongs: ['たくさん', 'ぜんぶ', 'すぐに'] },
    { text: 'しゅくだいを □ おわらせました。', cue: 'ぜんぶ', ans: 'すべて', wrongs: ['すこし', 'たまに', 'ゆっくり'] },
    { text: '□ 図書室へ 行きます。', cue: 'たまに', ans: 'ときどき', wrongs: ['すぐに', 'たくさん', 'しっかり'] },
    { text: 'この 本は、わたしの □な 本です。', cue: 'だいじ', ans: 'たいせつ', wrongs: ['すてき', 'こわい', 'かわいい'] },
    { text: '夜の 森は □です。', cue: 'こわい', ans: 'おそろしい', wrongs: ['すてき', 'かわいい', 'だいじ'] },
    { text: '花を □ います。', cue: '見る', ans: 'ながめる', wrongs: ['作る', '言う', 'あそぶ'] },
    { text: '友だちに 名前を □。', cue: '言う', ans: '話す', wrongs: ['見る', '作る', '知る'] },
    { text: '紙で ひこうきを □。', cue: '作る', ans: 'こしらえる', wrongs: ['見る', '言う', '知る'] },
    { text: '公園で □ います。', cue: 'あそぶ', ans: 'たのしむ', wrongs: ['見る', '言う', '作る'] }
  ];
  var HANTAI_RULES = [
    { q: '「大きい」と「小さい」は、どんな ことばの 組ですか。',
      choices: ['はんたいの いみの 組', 'にた いみの 組', '同じ ことばの 組', 'なかまの 名前の 組'],
      answer: 0, hint: '大きさが ぎゃくに なって います。',
      explain: '「大きい」と「小さい」は、はんたいの いみの 組です。',
      machigai: ['', 'にた いみでは ありません。ぎゃくの いみです。', '同じ ことばでは ありません。', 'なかまの 名前では ありません。'] },
    { q: '「すぐに」と「さっそく」は、どんな ことばの 組ですか。',
      choices: ['にた いみの 組', 'はんたいの いみの 組', '同じ ことばの 組', 'なかまの 名前の 組'],
      answer: 0, hint: 'どちらも、またないで する ようすです。',
      explain: '「すぐに」と「さっそく」は、にた いみの 組です。',
      machigai: ['', 'はんたいの いみでは ありません。', '同じ ことばでは ありません。', 'なかまの 名前では ありません。'] },
    { q: 'ようすを あらわす ことばは、どれですか。',
      choices: ['明るい', '走る', '読む', '歌う'],
      answer: 0, hint: '「どんな ようすか」を あらわす ことばを さがします。',
      explain: '「明るい」は、ようすを あらわす ことばです。',
      machigai: ['', '「走る」は、人が することを あらわす ことばです。', '「読む」は、人が することを あらわす ことばです。', '「歌う」は、人が することを あらわす ことばです。'] },
    { q: '人が することを あらわす ことばは、どれですか。',
      choices: ['およぐ', '大きい', '赤い', 'しずか'],
      answer: 0, hint: '「何を するか」を あらわす ことばを さがします。',
      explain: '「およぐ」は、人が することを あらわす ことばです。',
      machigai: ['', '「大きい」は、ようすを あらわす ことばです。', '「赤い」は、ようすを あらわす ことばです。', '「しずか」は、ようすを あらわす ことばです。'] },
    { q: 'はんたいの いみの ことばを さがす とき、大切なのは どれですか。',
      choices: ['同じ ことの ぎゃくを 考える', '音が にて いる ことばを 考える', '字の 数が 同じ ことばを 考える', 'なかまの 名前を 考える'],
      answer: 0, hint: '「大きい」は 大きさ、「長い」は 長さの ことばです。',
      explain: 'はんたいの ことばは、同じ ことの ぎゃくを 考えます。',
      machigai: ['', '音が にて いても、はんたいの いみとは かぎりません。', '字の 数は、はんたいの いみと かんけいが ありません。', 'なかまの 名前では ありません。'] },
    { q: '「行く」の はんたいの いみは、どれですか。',
      choices: ['来る', '走る', '歩く', '見る'],
      answer: 0, hint: 'むこうへ 行くのと、こちらへ 来るのとを くらべます。',
      explain: '「行く」の はんたいは「来る」です。',
      machigai: ['', '「走る」は うごきの ことばですが、「行く」の はんたいでは ありません。', '「歩く」は うごきの ことばですが、「行く」の はんたいでは ありません。', '「見る」は、「行く」の はんたいでは ありません。'] },
    { q: 'にた いみの ことばに 言いかえると、文の いみは どう なりますか。',
      choices: ['ほとんど 同じに なる', 'ぎゃくに なる', 'なくなる', '長く なる'],
      answer: 0, hint: '「すぐに」を「さっそく」に かえて 読んで みます。',
      explain: 'にた いみの ことばに 言いかえても、文の いみは ほとんど 同じです。',
      machigai: ['', 'ぎゃくに なるのは、はんたいの ことばに かえた ときです。', '文の いみは なくなりません。', '文の 長さは かんけいが ありません。'] },
    { q: '「上」と「下」は、どんな ことばの 組ですか。',
      choices: ['はんたいの いみの 組', 'にた いみの 組', 'ようすの ことばの 組', '人が する ことの 組'],
      answer: 0, hint: 'ばしょが ぎゃくに なって います。',
      explain: '「上」と「下」は、はんたいの いみの 組です。',
      machigai: ['', 'にた いみでは ありません。ぎゃくの いみです。', 'ようすの ことばでは ありません。', '人が する ことでは ありません。'] }
  ];

  function pairPartner(pairs, w) {
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i].a === w) return pairs[i].b;
      if (pairs[i].b === w) return pairs[i].a;
    }
    return null;
  }
  function pairDistractors(rng, pairs, pair, word, relation) {
    /* 誤答3つ：同じことば／同じなかまの別の組のことば／ちがうなかまのことば。
       組のことばが全体で重ならないので、誤答が答えになることはない。 */
    var sameCat = pairs.filter(function (p) { return p !== pair && p.cat === pair.cat; });
    if (!sameCat.length) sameCat = pairs.filter(function (p) { return p !== pair; });
    var p1 = rng.pick(sameCat);
    /* なかまが 1組しか ない ときは p1 も ちがう なかまなので、同じ 組を 2回 えらばない */
    var diffCat = pairs.filter(function (p) { return p.cat !== pair.cat && p !== p1; });
    var p2 = rng.pick(diffCat);
    var w1 = rng.int(2) === 0 ? p1.a : p1.b;
    var w2 = rng.int(2) === 0 ? p2.a : p2.b;
    var rel = relation === 'hantai' ? 'はんたいの いみ' : 'にた いみ';
    return [
      { w: word, msg: 'それは 同じ ことばです。' + rel + 'の ことばを さがします。' },
      { w: w1, msg: '「' + w1 + '」は「' + word + '」の ' + rel + 'では ありません。' +
          (pair.dim ? pair.dim + 'の ぎゃくを 考えます。' : 'いみを くらべて みます。') },
      { w: w2, msg: '「' + w2 + '」は「' + word + '」の ' + rel + 'では ありません。' }
    ];
  }

  function makeKokugo04(rng, level, mode) {
    var kinds = ['hantai-pair', 'classify'];
    if (level >= 1) kinds.push('nita-pair', 'hantai-sentence');
    if (level >= 2) kinds.push('hantai-pair-both', 'nita-pair-both', 'nita-sentence');
    if (level >= 3) kinds.push('hantai-rule');
    var kind = rng.pick(kinds);

    if (kind === 'hantai-pair' || kind === 'nita-pair') {
      var pairs = kind === 'hantai-pair' ? HANTAI_PAIRS : NITA_PAIRS;
      var pair = rng.pick(pairs);
      var flip = rng.int(2) === 0;
      var word = flip ? pair.a : pair.b;
      var ans = flip ? pair.b : pair.a;
      var cs = choiceSet(rng, ans, pairDistractors(rng, pairs, pair, word,
        kind === 'hantai-pair' ? 'hantai' : 'nita'));
      var relName = kind === 'hantai-pair' ? 'はんたいの いみ' : 'にた いみ';
      return {
        text: '「' + word + '」と ' + relName + 'の ことばは、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: kind === 'hantai-pair'
          ? (pair.dim ? pair.dim + 'の ぎゃくを 考えます。' : 'ぎゃくの いみを 考えます。')
          : '「' + word + '」と いみが にて いる ことばを 考えます。',
        explain: '「' + word + '」と ' + relName + 'の ことばは「' + ans + '」です。',
        check: { kind: kind, word: word, ans: ans }
      };
    }

    if (kind === 'hantai-pair-both' || kind === 'nita-pair-both') {
      var isH = kind === 'hantai-pair-both';
      var main = isH ? HANTAI_PAIRS : NITA_PAIRS;
      var other = isH ? NITA_PAIRS : HANTAI_PAIRS;
      var pair2 = rng.pick(main);
      var correctPair = pair2.a + ' ― ' + pair2.b;
      var op = rng.pick(other);
      var sameCat2 = main.filter(function (p) { return p !== pair2 && p.cat === pair2.cat; });
      if (!sameCat2.length) sameCat2 = main.filter(function (p) { return p !== pair2; });
      var mp = rng.pick(sameCat2);
      var relName2 = isH ? 'はんたいの いみ' : 'にた いみ';
      var otherName = isH ? 'にた いみ' : 'はんたいの いみ';
      var cs2 = choiceSet(rng, correctPair, [
        { w: op.a + ' ― ' + op.b, msg: 'それは ' + otherName + 'の 組です。' + relName2 + 'の 組を さがします。' },
        { w: pair2.a + ' ― ' + mp.a, msg: '「' + pair2.a + '」と「' + mp.a + '」は ' + relName2 + 'では ありません。' },
        { w: pair2.a + ' ― ' + pair2.a, msg: '同じ ことばどうしは、' + relName2 + 'の 組では ありません。' }
      ]);
      return {
        text: relName2 + 'の ことばの 組は、どれですか。',
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: '2つの ことばの いみを くらべて みます。',
        explain: '「' + pair2.a + '」と「' + pair2.b + '」は ' + relName2 + 'の 組です。',
        check: { kind: kind, a: pair2.a, b: pair2.b }
      };
    }

    if (kind === 'classify') {
      var askYouusu = rng.int(2) === 0;
      var target = askYouusu ? YOUUSU_WORDS : ACTION_WORDS;
      var others = askYouusu ? ACTION_WORDS : YOUUSU_WORDS;
      var correctW = rng.pick(target);
      var wrongWords = rng.shuffle(others.filter(function (w) { return w !== correctW; }).slice()).slice(0, 3);
      var cs3 = choiceSet(rng, correctW, wrongWords.map(function (w) {
        return { w: w, msg: askYouusu
          ? '「' + w + '」は、人が することを あらわす ことばです。'
          : '「' + w + '」は、ようすを あらわす ことばです。' };
      }));
      return {
        text: askYouusu ? 'ようすを あらわす ことばは、どれですか。'
                        : '人が することを あらわす ことばは、どれですか。',
        choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
        hint: askYouusu ? '「どんな ようすか」を あらわす ことばを さがします。'
                        : '「何を するか」を あらわす ことばを さがします。',
        explain: '「' + correctW + '」は、' + (askYouusu ? 'ようす' : '人が すること') +
          'を あらわす ことばです。',
        check: { kind: kind, askYouusu: askYouusu, ans: correctW }
      };
    }

    if (kind === 'hantai-sentence' || kind === 'nita-sentence') {
      var isH2 = kind === 'hantai-sentence';
      var s = rng.pick(isH2 ? HANTAI_SENTENCES : NITA_SENTENCES);
      var cs4 = choiceSet(rng, s.ans, s.wrongs.map(function (w) {
        return { w: w, msg: w === s.cue
          ? 'それは 文に ある ことばと 同じです。' + (isH2 ? 'ぎゃくの いみ' : 'にた いみ') + 'を 考えます。'
          : '「' + w + '」は、この 文に 合いません。' +
            (isH2 ? '「' + s.cue + '」の ぎゃくを 考えます。' : '「' + s.cue + '」と にた いみを 考えます。') };
      }));
      return {
        text: isH2 ? '□に 入る ことばは、どれですか。'
                   : '「' + s.cue + '」と にた いみの ことばを □に 入れます。どれですか。',
        visual: { type: 'blocks', text: s.text },
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: isH2 ? '文の 前の ことばの ぎゃくを 考えます。'
                   : '「' + s.cue + '」と いみが にて いる ことばを 考えます。',
        explain: '□には「' + s.ans + '」が 入ります。「' + s.cue + '」と ' +
          (isH2 ? 'はんたいの いみ' : 'にた いみ') + 'の ことばです。',
        check: { kind: kind, cue: s.cue, ans: s.ans, text: s.text }
      };
    }

    /* hantai-rule */
    var ri = rng.int(HANTAI_RULES.length);
    var r = HANTAI_RULES[ri];
    var cs5 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国5 しゅごと じゅつ語 ----
     主語が省略された文・「〜が好き／上手」のような主語が分かれる文は使わない。
     文はことばのまとまり（文節）4つで作り、役割（しゅご／じゅつ語／
     〜を／ばしょ・時／かざることば）を付けて、答えが一意になるようにする。
     述語を先に見つけてから主語を探す順番を大切にする。文は自作。 */
  var SHUGO_SENTENCES = [
    { parts: ['犬が', '公園を', '元気に', '走ります'], roles: ['subj', 'obj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['鳥が', '高い', '空を', 'とびます'], roles: ['subj', 'mod', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['弟が', '教室で', '本を', '読みます'], roles: ['subj', 'place', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['わたしは', '朝', 'ごはんを', '食べます'], roles: ['subj', 'time', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['雨が', '山に', 'たくさん', 'ふります'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['花が', 'にわに', 'きれいに', 'さきます'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['車が', '広い', '道を', '走ります'], roles: ['subj', 'mod', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['魚が', '水の 中で', 'すいすい', 'およぎます'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['妹が', '大きな', '声で', '歌います'], roles: ['subj', 'mod', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['友だちが', '学校へ', '歩いて', '行きます'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['子どもたちが', '公園で', '元気に', 'あそびます'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['おかあさんが', 'だいどころで', 'ごはんを', '作ります'], roles: ['subj', 'place', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['馬が', '野原を', 'はやく', '走ります'], roles: ['subj', 'obj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['船が', '広い', '海を', 'すすみます'], roles: ['subj', 'mod', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['電車が', 'えきに', 'ゆっくり', 'つきます'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['星が', '夜の', '空で', '光ります'], roles: ['subj', 'mod', 'place', 'pred'], type: 'ugoki' },
    { parts: ['うさぎが', 'にんじんを', 'おいしく', '食べます'], roles: ['subj', 'obj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['さるが', '高い', '木に', 'のぼります'], roles: ['subj', 'mod', 'place', 'pred'], type: 'ugoki' },
    { parts: ['女の子が', 'ピアノを', '上手に', 'ひきます'], roles: ['subj', 'obj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['男の子が', 'ボールを', '力強く', 'けります'], roles: ['subj', 'obj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['先生が', '教室で', '話を', 'します'], roles: ['subj', 'place', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['みんなが', '教室で', '一生けんめい', 'べんきょうします'], roles: ['subj', 'place', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['公園で', '弟が', '本を', '読みます'], roles: ['place', 'subj', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['朝', '鳥が', '空を', 'とびます'], roles: ['time', 'subj', 'obj', 'pred'], type: 'ugoki' },
    { parts: ['昼の', '空が', 'とても', '青いです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['にわの', '花が', 'とても', '赤いです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['あの', '山は', 'とても', '高いです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['この', '本は', 'とても', 'おもしろいです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['かごの', 'りんごが', 'とても', 'あまいです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['コップの', '水が', 'とても', 'つめたいです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['わたしの', 'へやは', 'とても', '明るいです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['あの', '犬は', 'とても', '大きいです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['春の', '風が', 'とても', '強いです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['この', '道は', 'とても', '長いです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['図書室は', 'いつも', 'とても', 'しずかです'], roles: ['subj', 'time', 'adv', 'pred'], type: 'youusu' },
    { parts: ['休みの', '公園は', 'とても', 'にぎやかです'], roles: ['mod', 'subj', 'adv', 'pred'], type: 'youusu' },
    { parts: ['わたしの', '弟は', 'いつも', '元気です'], roles: ['mod', 'subj', 'time', 'pred'], type: 'youusu' },
    { parts: ['わたしは', '今年', '2年生です'], roles: ['subj', 'time', 'pred'], type: 'mono' },
    { parts: ['弟は', '来年', '小学生です'], roles: ['subj', 'time', 'pred'], type: 'mono' },
    { parts: ['今日は', '学校の', '遠足の 日です'], roles: ['subj', 'mod', 'pred'], type: 'mono' },
    { parts: ['明日は', '月曜日の', 'つぎの 日です'], roles: ['subj', 'mod', 'pred'], type: 'mono' },
    { parts: ['わたしの 父は', '学校の', '先生です'], roles: ['subj', 'mod', 'pred'], type: 'mono' },
    { parts: ['この 犬は', 'わたしの', '友だちです'], roles: ['subj', 'mod', 'pred'], type: 'mono' },
    { parts: ['つくえの 上に', '本が', '1さつ', 'あります'], roles: ['place', 'subj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['公園に', '子どもたちが', 'たくさん', 'います'], roles: ['place', 'subj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['へやに', 'ねこが', 'まるく なって', 'います'], roles: ['place', 'subj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['木の 下に', '犬が', '1ぴき', 'います'], roles: ['place', 'subj', 'adv', 'pred'], type: 'ugoki' },
    { parts: ['かばんの 中に', 'ノートが', '2さつ', 'あります'], roles: ['place', 'subj', 'adv', 'pred'], type: 'ugoki' }
  ];
  /* 文を完成させる問題：□に入る主語／述語は1つだけになるように誤答を選んである */
  var SHUGO_COMPLETE = [
    { role: 'subj', parts: ['□が', '教室で', '本を', '読みます'], ans: 'わたし', wrongs: ['犬', 'ねこ', '鳥'] },
    { role: 'subj', parts: ['□が', '友だちに', '手紙を', '書きます'], ans: '弟', wrongs: ['魚', '馬', '犬'] },
    { role: 'subj', parts: ['□が', 'にわで', '花に', '水を やります'], ans: 'おかあさん', wrongs: ['車', '本', '石'] },
    { role: 'subj', parts: ['□が', 'とても', 'あまいです', ''], ans: 'りんご', wrongs: ['石', 'つくえ', '本'], short: true },
    { role: 'subj', parts: ['□が', 'とても', 'つめたいです', ''], ans: '水', wrongs: ['火', '石', '木'], short: true },
    { role: 'subj', parts: ['□が', '空を', '高く', 'とびます'], ans: '鳥', wrongs: ['魚', '犬', '馬'] },
    { role: 'subj', parts: ['□が', '水の 中で', 'すいすい', 'およぎます'], ans: '魚', wrongs: ['鳥', 'ねこ', 'うさぎ'] },
    { role: 'subj', parts: ['□が', '夜の 空で', 'きらきら', '光ります'], ans: '星', wrongs: ['石', '本', 'くつ'] },
    { role: 'pred', parts: ['犬が', '公園を', '元気に', '□'], ans: '走ります', wrongs: ['読みます', '歌います', '書きます'] },
    { role: 'pred', parts: ['弟が', '教室で', '本を', '□'], ans: '読みます', wrongs: ['走ります', 'およぎます', 'とびます'] },
    { role: 'pred', parts: ['妹が', '大きな', '声で', '□'], ans: '歌います', wrongs: ['読みます', 'およぎます', '走ります'] },
    { role: 'pred', parts: ['魚が', '水の 中で', 'すいすい', '□'], ans: 'およぎます', wrongs: ['とびます', '読みます', '歌います'] },
    { role: 'pred', parts: ['鳥が', '高い', '空を', '□'], ans: 'とびます', wrongs: ['およぎます', '読みます', '書きます'] },
    { role: 'pred', parts: ['空が', '昼に', 'とても', '□'], ans: '青いです', wrongs: ['走ります', '読みます', 'あまいです'] },
    { role: 'pred', parts: ['りんごが', 'かごの 中で', 'とても', '□'], ans: 'あまいです', wrongs: ['青いです', '走ります', '読みます'] },
    { role: 'pred', parts: ['わたしは', '今年', '□'], ans: '2年生です', wrongs: ['走ります', '青いです', 'およぎます'] }
  ];
  /* 文になる組（主語―述語）：意味が合う組は1つだけ */
  var SHUGO_MAKE = [
    { ans: '犬が ― 走ります', wrongs: ['本が ― およぎます', '空が ― 読みます', '花が ― 歌います'] },
    { ans: '鳥が ― とびます', wrongs: ['魚が ― とびます', '石が ― 歌います', '本が ― 走ります'] },
    { ans: '魚が ― およぎます', wrongs: ['鳥が ― およぎます', 'くつが ― 読みます', '山が ― 歌います'] },
    { ans: '弟が ― 本を 読みます', wrongs: ['犬が ― 本を 読みます', 'ねこが ― 手紙を 書きます', '鳥が ― ごはんを 作ります'] },
    { ans: '空が ― 青いです', wrongs: ['りんごが ― 青いです', '犬が ― あまいです', '本が ― つめたいです'] },
    { ans: 'りんごが ― あまいです', wrongs: ['石が ― あまいです', '空が ― あまいです', 'くつが ― あまいです'] },
    { ans: '雨が ― ふります', wrongs: ['花が ― ふります', '本が ― ふります', '犬が ― さきます'] },
    { ans: '花が ― さきます', wrongs: ['雨が ― さきます', '車が ― さきます', '星が ― およぎます'] }
  ];
  var SHUGO_RULES = [
    { q: 'しゅごは、文の 何を あらわしますか。',
      choices: ['だれが・何が', 'どうする', 'どんな ようすか', 'いつ・どこで'],
      answer: 0, hint: '「犬が 走ります」の「犬が」を 考えます。',
      explain: 'しゅごは「だれが・何が」を あらわします。',
      machigai: ['', '「どうする」は、じゅつ語が あらわします。', '「どんな ようすか」は、じゅつ語が あらわす ことが あります。', '「いつ・どこで」は、しゅごでは ありません。'] },
    { q: 'じゅつ語は、文の 何を あらわしますか。',
      choices: ['どうする・どんなだ・何だ', 'だれが・何が', 'いつ・どこで', '何を'],
      answer: 0, hint: '「走ります」「青いです」「2年生です」を 考えます。',
      explain: 'じゅつ語は「どうする・どんなだ・何だ」を あらわします。',
      machigai: ['', '「だれが・何が」は、しゅごが あらわします。', '「いつ・どこで」は、じゅつ語では ありません。', '「何を」は、じゅつ語では ありません。'] },
    { q: 'しゅごと じゅつ語を さがす とき、まず 見つけると よいのは どれですか。',
      choices: ['文の おわりの じゅつ語', '文の はじめの ことば', '「を」の ついた ことば', 'いちばん 長い ことば'],
      answer: 0, hint: 'じゅつ語は、文の おわりに ある ことが 多いです。',
      explain: 'まず 文の おわりで じゅつ語を 見つけて、「だれが・何が」と 聞くと しゅごが 分かります。',
      machigai: ['', '文の はじめが いつも しゅごとは かぎりません。', '「を」の ついた ことばは、しゅごでは ありません。', 'ことばの 長さは かんけいが ありません。'] },
    { q: '「鳥が 空を とびます」の しゅごは、どれですか。',
      choices: ['鳥が', '空を', 'とびます', '空'],
      answer: 0, hint: '「とびます」のは、だれですか。',
      explain: '「とびます」のは「鳥が」なので、しゅごは「鳥が」です。',
      machigai: ['', '「空を」は「何を」を あらわします。しゅごでは ありません。', '「とびます」は じゅつ語です。', '「空」だけでは、ことばの まとまりに なって いません。'] },
    { q: '「空が 青いです」の じゅつ語は、どれですか。',
      choices: ['青いです', '空が', '空', '青い'],
      answer: 0, hint: '空が「どんなだ」かを あらわす ことばを さがします。',
      explain: '「青いです」は、空が どんなだかを あらわす じゅつ語です。',
      machigai: ['', '「空が」は しゅごです。', '「空」だけでは、ことばの まとまりに なって いません。', '「青いです」までが 1つの まとまりです。'] },
    { q: '「わたしは 2年生です」の じゅつ語は、どれですか。',
      choices: ['2年生です', 'わたしは', 'わたし', '2年生'],
      answer: 0, hint: 'わたしが「何だ」かを あらわす ことばを さがします。',
      explain: '「2年生です」は、わたしが 何だかを あらわす じゅつ語です。',
      machigai: ['', '「わたしは」は しゅごです。', '「わたし」だけでは、ことばの まとまりに なって いません。', '「2年生です」までが 1つの まとまりです。'] },
    { q: 'しゅごに つく ことが 多い ことばは、どれですか。',
      choices: ['「は」や「が」', '「を」', '「へ」', '「で」'],
      answer: 0, hint: '「犬が」「わたしは」を 思い出します。',
      explain: 'しゅごには「は」や「が」が つく ことが 多いです。',
      machigai: ['', '「を」は「何を」を あらわす ことばに つきます。', '「へ」は、行く ところを あらわす ことばに つきます。', '「で」は、ばしょを あらわす ことばに つきます。'] },
    { q: '「弟が 本を 読みます」で、「本を」は 何を あらわしますか。',
      choices: ['何を', 'だれが', 'どうする', 'いつ'],
      answer: 0, hint: '弟が 読むのは 何ですか。',
      explain: '「本を」は「何を」を あらわします。しゅごは「弟が」、じゅつ語は「読みます」です。',
      machigai: ['', '「だれが」は「弟が」です。', '「どうする」は「読みます」です。', '「いつ」は あらわして いません。'] }
  ];

  function shugoRoleMsg(role, ask) {
    if (ask === 'pred') {
      if (role === 'subj') return 'それは しゅごです。じゅつ語は、文の おわりに あります。';
      if (role === 'obj') return 'それは「何を」を あらわす ことばです。じゅつ語では ありません。';
      if (role === 'place' || role === 'time') return 'それは ばしょや 時を あらわす ことばです。じゅつ語では ありません。';
      if (role === 'mod') return 'それは、うしろの ことばを かざる ことばです。じゅつ語では ありません。';
      return 'それは ようすを くわしく する ことばです。じゅつ語は、文の おわりに あります。';
    }
    if (role === 'pred') return 'それは じゅつ語です。「だれが・何が」を さがします。';
    if (role === 'obj') return 'それは「何を」を あらわす ことばです。しゅごでは ありません。';
    if (role === 'place' || role === 'time') return 'それは ばしょや 時を あらわす ことばです。しゅごでは ありません。';
    if (role === 'mod') return 'それは、うしろの ことばを かざる ことばです。しゅごでは ありません。';
    return 'それは ようすを くわしく する ことばです。しゅごでは ありません。';
  }
  function shugoSubjIndex(s) { return s.roles.indexOf('subj'); }
  function shugoPredText(s) {
    return s.parts.filter(function (_, i) { return s.roles[i] === 'pred'; }).join('');
  }
  function shugoPredIndex(s) { return s.roles.indexOf('pred'); }

  function makeKokugo05(rng, level, mode) {
    var kinds = ['shugo-find-pred', 'shugo-find-subj'];
    if (level >= 1) kinds.push('shugo-pair', 'shugo-complete');
    if (level >= 2) kinds.push('shugo-make');
    if (level >= 3) kinds.push('shugo-rule');
    var kind = rng.pick(kinds);

    if (kind === 'shugo-find-pred' || kind === 'shugo-find-subj') {
      var s = rng.pick(SHUGO_SENTENCES);
      var askPred = kind === 'shugo-find-pred';
      var subjText = s.parts[shugoSubjIndex(s)];
      var predText = shugoPredText(s);
      /* 述語が2まとまり（2年生／です）の文は、述語を1つにまとめて選択肢にする */
      var items = [];
      s.parts.forEach(function (p, i) {
        if (s.roles[i] === 'pred') {
          if (!items.some(function (x) { return x.role === 'pred'; })) {
            items.push({ w: predText, role: 'pred' });
          }
        } else items.push({ w: p, role: s.roles[i] });
      });
      while (items.length < 4) {
        items.push({ w: askPred ? subjText.replace(/[はが]$/, '') : predText.replace(/です$/, ''),
                     role: 'part' });
      }
      var correctItem = items.filter(function (x) {
        return x.role === (askPred ? 'pred' : 'subj');
      })[0];
      var cs = choiceSet(rng, correctItem.w,
        items.filter(function (x) { return x !== correctItem; }).map(function (x) {
          return { w: x.w, msg: x.role === 'part'
            ? 'ことばの まとまりの とちゅうです。まとまり ぜんぶを 見ます。'
            : shugoRoleMsg(x.role, askPred ? 'pred' : 'subj') };
        }));
      return {
        text: askPred ? 'じゅつ語は、どれですか。'
                      : 'じゅつ語は「' + predText + '」です。しゅごは、どれですか。',
        visual: { type: 'bunsetsu', parts: s.parts,
                  highlight: askPred ? -1 : shugoPredIndex(s) },
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: askPred
          ? 'じゅつ語は、文の おわりに あります。「どうする・どんなだ・何だ」を あらわします。'
          : '「' + predText + '」のは、だれですか・何ですか。',
        explain: 'しゅごは「' + subjText + '」、じゅつ語は「' + predText + '」です。',
        check: { kind: kind, parts: s.parts, roles: s.roles, ans: correctItem.w }
      };
    }

    if (kind === 'shugo-pair') {
      var s2 = rng.pick(SHUGO_SENTENCES.filter(function (x) { return x.type !== 'mono'; }));
      var subj2 = s2.parts[shugoSubjIndex(s2)];
      var pred2 = shugoPredText(s2);
      var others2 = s2.parts.filter(function (_, i) {
        return s2.roles[i] !== 'subj' && s2.roles[i] !== 'pred';
      });
      var cs2 = choiceSet(rng, subj2 + ' ― ' + pred2, [
        { w: subj2 + ' ― ' + others2[0],
          msg: '「' + others2[0] + '」は じゅつ語では ありません。文の おわりを 見ます。' },
        { w: others2[0] + ' ― ' + pred2,
          msg: '「' + others2[0] + '」は しゅごでは ありません。「だれが・何が」を 考えます。' },
        { w: pred2 + ' ― ' + subj2,
          msg: 'しゅごと じゅつ語が ぎゃくに なって います。' }
      ]);
      return {
        text: 'しゅごと じゅつ語の 組は、どれですか。',
        visual: { type: 'bunsetsu', parts: s2.parts, highlight: -1 },
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: 'まず 文の おわりで じゅつ語を 見つけて、「だれが・何が」と 聞きます。',
        explain: 'しゅごは「' + subj2 + '」、じゅつ語は「' + pred2 + '」です。',
        check: { kind: kind, parts: s2.parts, roles: s2.roles, ans: subj2 + ' ― ' + pred2 }
      };
    }

    if (kind === 'shugo-complete') {
      var c = rng.pick(SHUGO_COMPLETE);
      var cs3 = choiceSet(rng, c.ans, c.wrongs.map(function (w) {
        return { w: w, msg: c.role === 'subj'
          ? '「' + w + '」では、この 文の いみが 合いません。じゅつ語を 見て 考えます。'
          : '「' + w + '」では、この 文の いみが 合いません。しゅごを 見て 考えます。' };
      }));
      var dispParts = c.parts.filter(function (p) { return p !== ''; });
      return {
        text: c.role === 'subj' ? '□に 入る しゅごは、どれですか。'
                                : '□に 入る じゅつ語は、どれですか。',
        visual: { type: 'bunsetsu', parts: dispParts, highlight: -1 },
        choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
        hint: c.role === 'subj' ? 'じゅつ語を 見て、「だれが・何が」を 考えます。'
                                : 'しゅごを 見て、「どうする・どんなだ」を 考えます。',
        explain: '□には「' + c.ans + '」が 入ります。',
        check: { kind: kind, role: c.role, parts: dispParts, ans: c.ans }
      };
    }

    if (kind === 'shugo-make') {
      var mk = rng.pick(SHUGO_MAKE);
      var cs4 = choiceSet(rng, mk.ans, mk.wrongs.map(function (w) {
        return { w: w, msg: 'その 組では、文の いみが 合いません。しゅごと じゅつ語の いみを くらべます。' };
      }));
      return {
        text: '文に なる しゅごと じゅつ語の 組は、どれですか。',
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: 'しゅごが「どうする・どんなだ」かを 考えます。',
        explain: '「' + mk.ans.replace(' ― ', '') + '」と いう 文に なります。',
        check: { kind: kind, ans: mk.ans }
      };
    }

    /* shugo-rule */
    var ri = rng.int(SHUGO_RULES.length);
    var r = SHUGO_RULES[ri];
    var cs5 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国6 ていねいな ことば ----
     丁寧・敬体・普通・相手・場面は1・2年の漢字ではないので
     「ていねい・けいたい・ふつう・あいて」と書く。
     言い換えは、ふつうの言い方とていねいな言い方が1対1に決まる組だけを使い、
     場面の問題は、ていねいでも意味のちがう言い方を誤答にして答えを一意にする。
     友だちへの言い方は、ていねいでもまちがいとは言えないので、
     「ふつうのことばはどれか」としてだけ問う。語彙・文は自作。 */
  var TEINEI_PAIRS = [
    { plain: 'ありがとう', polite: 'ありがとう ございます', cat: 'aisatsu' },
    { plain: 'おはよう', polite: 'おはよう ございます', cat: 'aisatsu' },
    { plain: 'ごめんね', polite: 'ごめんなさい', cat: 'aisatsu' },
    { plain: 'おやすみ', polite: 'おやすみなさい', cat: 'aisatsu' },
    { plain: 'いくら？', polite: 'いくらですか。', cat: 'shitsumon' },
    { plain: 'かして', polite: 'かして ください', cat: 'tanomu' },
    { plain: 'まって', polite: 'まって ください', cat: 'tanomu' },
    { plain: '教えて', polite: '教えて ください', cat: 'tanomu' },
    { plain: '見せて', polite: '見せて ください', cat: 'tanomu' },
    { plain: '聞いて', polite: '聞いて ください', cat: 'tanomu' },
    { plain: 'あけて', polite: 'あけて ください', cat: 'tanomu' },
    { plain: 'しめて', polite: 'しめて ください', cat: 'tanomu' },
    { plain: 'とって', polite: 'とって ください', cat: 'tanomu' },
    { plain: '読んで', polite: '読んで ください', cat: 'tanomu' },
    { plain: 'たすけて', polite: 'たすけて ください', cat: 'tanomu' },
    { plain: '行くよ', polite: '行きます', cat: 'ugoki' },
    { plain: '来るよ', polite: '来ます', cat: 'ugoki' },
    { plain: '食べるよ', polite: '食べます', cat: 'ugoki' },
    { plain: '読むよ', polite: '読みます', cat: 'ugoki' },
    { plain: '見るよ', polite: '見ます', cat: 'ugoki' },
    { plain: '買うよ', polite: '買います', cat: 'ugoki' },
    { plain: 'あそぶよ', polite: 'あそびます', cat: 'ugoki' },
    { plain: '帰るよ', polite: '帰ります', cat: 'ugoki' },
    { plain: '書くよ', polite: '書きます', cat: 'ugoki' },
    { plain: '話すよ', polite: '話します', cat: 'ugoki' },
    { plain: '走るよ', polite: '走ります', cat: 'ugoki' },
    { plain: '歩くよ', polite: '歩きます', cat: 'ugoki' },
    { plain: '歌うよ', polite: '歌います', cat: 'ugoki' },
    { plain: '作るよ', polite: '作ります', cat: 'ugoki' },
    { plain: '会うよ', polite: '会います', cat: 'ugoki' },
    { plain: 'わかった', polite: '分かりました', cat: 'ugoki' },
    { plain: 'できた', polite: 'できました', cat: 'ugoki' },
    { plain: 'おわった', polite: 'おわりました', cat: 'ugoki' },
    { plain: '知ってるよ', polite: '知っています', cat: 'ugoki' },
    { plain: '犬だよ', polite: '犬です', cat: 'mono' },
    { plain: '2年生だよ', polite: '2年生です', cat: 'mono' },
    { plain: '元気だよ', polite: '元気です', cat: 'mono' },
    { plain: '大きいよ', polite: '大きいです', cat: 'mono' },
    { plain: '青いよ', polite: '青いです', cat: 'mono' },
    { plain: 'たのしいよ', polite: 'たのしいです', cat: 'mono' },
    { plain: 'おいしいよ', polite: 'おいしいです', cat: 'mono' },
    { plain: 'きれいだよ', polite: 'きれいです', cat: 'mono' },
    { plain: 'しずかだよ', polite: 'しずかです', cat: 'mono' },
    { plain: 'どこへ 行くの？', polite: 'どこへ 行きますか。', cat: 'shitsumon' },
    { plain: '何を してるの？', polite: '何を していますか。', cat: 'shitsumon' },
    { plain: 'だれ？', polite: 'だれですか。', cat: 'shitsumon' },
    { plain: 'いつ 来るの？', polite: 'いつ 来ますか。', cat: 'shitsumon' }
  ];
  /* 場面に合う言い方：誤答は「ふつうの言い方」と「ていねいでも意味がちがう言い方」 */
  var TEINEI_SCENES = [
    { scene: '先生に、本を かして ほしい とき', ans: '本を かして ください。',
      wrongs: [['本を かして。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['本を かします。', 'ていねいですが、「かして ほしい」とは いみが ちがいます。'],
               ['本を 買って ください。', 'ていねいですが、「かして」とは いみが ちがいます。']],
      hint: '先生に おねがいする ときは、「〜て ください」と 言います。' },
    { scene: '先生に、分からない ところを 聞く とき', ans: '教えて ください。',
      wrongs: [['教えて。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['教えます。', 'ていねいですが、自分が 教える いみに なります。'],
               ['教えて くださいました。', 'もう おわった ことの 言い方です。']],
      hint: '先生に おねがいする ときは、「〜て ください」と 言います。' },
    { scene: 'お店で、ねだんを 聞く とき', ans: 'いくらですか。',
      wrongs: [['いくら？', 'それは ふつうの 言い方です。お店の 人には ていねいに 言います。'],
               ['いくらだよ。', 'それは ふつうの 言い方です。'],
               ['何を 買いますか。', 'ていねいですが、ねだんを 聞く 言い方では ありません。']],
      hint: '聞く ときは、「ですか」と 言います。' },
    { scene: '朝、先生に 会った とき', ans: 'おはよう ございます。',
      wrongs: [['おはよう。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['おやすみなさい。', 'ていねいですが、夜に わかれる ときの 言い方です。'],
               ['ありがとう ございます。', 'ていねいですが、おれいの 言い方です。']],
      hint: '朝の あいさつを、ていねいに 言います。' },
    { scene: '先生に、たすけて もらった あと', ans: 'ありがとう ございます。',
      wrongs: [['ありがとう。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['ごめんなさい。', 'ていねいですが、あやまる ときの 言い方です。'],
               ['おはよう ございます。', 'ていねいですが、朝の あいさつです。']],
      hint: 'おれいを、ていねいに 言います。' },
    { scene: '先生に、おくれた ことを あやまる とき', ans: 'おくれて ごめんなさい。',
      wrongs: [['おくれて ごめんね。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['ありがとう ございます。', 'ていねいですが、おれいの 言い方です。'],
               ['おくれます。', 'ていねいですが、あやまる 言い方では ありません。']],
      hint: 'あやまる ときは、「ごめんなさい」と 言います。' },
    { scene: '友だちの お母さんに、名前を 聞く とき', ans: 'お名前を 教えて ください。',
      wrongs: [['名前を 教えて。', 'それは ふつうの 言い方です。ていねいに 言います。'],
               ['わたしの 名前は たろうです。', 'ていねいですが、自分の 名前を 言って います。'],
               ['名前を 教えます。', 'ていねいですが、自分が 教える いみに なります。']],
      hint: 'おねがいする ときは、「〜て ください」と 言います。' },
    { scene: '先生に、もう 一かい 言って ほしい とき', ans: 'もう 一かい 言って ください。',
      wrongs: [['もう 一かい 言って。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['もう 一かい 言います。', 'ていねいですが、自分が 言う いみに なります。'],
               ['もう 一かい 聞いて ください。', 'ていねいですが、「言って」とは いみが ちがいます。']],
      hint: 'おねがいする ときは、「〜て ください」と 言います。' },
    { scene: '図書室で、本を かえす とき', ans: 'ありがとう ございました。',
      wrongs: [['ありがとう。', 'それは ふつうの 言い方です。ていねいに 言います。'],
               ['おはよう ございます。', 'ていねいですが、朝の あいさつです。'],
               ['本を かして ください。', 'ていねいですが、本を かりる ときの 言い方です。']],
      hint: 'かりた 本を かえす ときは、おれいを 言います。' },
    { scene: 'おきゃくさんが 家に 来た とき', ans: 'こんにちは。',
      wrongs: [['やあ。', 'それは ふつうの 言い方です。おきゃくさんには ていねいに 言います。'],
               ['さようなら。', 'わかれる ときの 言い方です。'],
               ['おやすみなさい。', '夜に わかれる ときの 言い方です。']],
      hint: '昼に 会った ときの あいさつです。' },
    { scene: '先生に、明日の ことを 聞く とき', ans: '明日も 学校が ありますか。',
      wrongs: [['明日も 学校が あるの？', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['明日も 学校が ありました。', 'ていねいですが、もう おわった ことの 言い方です。'],
               ['明日、学校へ 行きます。', 'ていねいですが、聞く 言い方では ありません。']],
      hint: '聞く ときは、「ますか」と 言います。' },
    { scene: 'お店の 人に、見せて ほしい とき', ans: 'あれを 見せて ください。',
      wrongs: [['あれを 見せて。', 'それは ふつうの 言い方です。お店の 人には ていねいに 言います。'],
               ['あれを 見ます。', 'ていねいですが、自分が 見る いみに なります。'],
               ['あれを 買って ください。', 'ていねいですが、「見せて」とは いみが ちがいます。']],
      hint: 'おねがいする ときは、「〜て ください」と 言います。' },
    { scene: '先生に、少し まって ほしい とき', ans: '少し まって ください。',
      wrongs: [['少し まって。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['少し まちます。', 'ていねいですが、自分が まつ いみに なります。'],
               ['少し 走って ください。', 'ていねいですが、「まって」とは いみが ちがいます。']],
      hint: 'おねがいする ときは、「〜て ください」と 言います。' },
    { scene: '近くの おばあさんに、道を 聞く とき', ans: '学校は どこですか。',
      wrongs: [['学校は どこ？', 'それは ふつうの 言い方です。ていねいに 言います。'],
               ['学校は ここです。', 'ていねいですが、聞く 言い方では ありません。'],
               ['学校へ 行きます。', 'ていねいですが、道を 聞く 言い方では ありません。']],
      hint: '聞く ときは、「ですか」と 言います。' },
    { scene: '先生に、できた ことを つたえる とき', ans: 'できました。',
      wrongs: [['できたよ。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['できます。', 'ていねいですが、これからの ことの 言い方です。'],
               ['できて ください。', 'おねがいする 言い方に なって います。']],
      hint: 'もう おわった ことは、「ました」と 言います。' },
    { scene: 'お店を 出る とき', ans: 'ありがとう ございました。',
      wrongs: [['ありがとう。', 'それは ふつうの 言い方です。お店の 人には ていねいに 言います。'],
               ['おはよう ございます。', 'ていねいですが、朝の あいさつです。'],
               ['いくらですか。', 'ていねいですが、ねだんを 聞く 言い方です。']],
      hint: 'お店を 出る ときは、おれいを 言います。' },
    { scene: '先生に、ドアを あけて ほしい とき', ans: 'ドアを あけて ください。',
      wrongs: [['ドアを あけて。', 'それは ふつうの 言い方です。先生には ていねいに 言います。'],
               ['ドアを あけます。', 'ていねいですが、自分が あける いみに なります。'],
               ['ドアを しめて ください。', 'ていねいですが、「あけて」とは ぎゃくの いみです。']],
      hint: 'おねがいする ときは、「〜て ください」と 言います。' }
  ];
  /* 文の□に、ていねいなことばを入れる。誤答は「ふつうの言い方」
     「ていねいでも時がちがう言い方」「言いつける言い方」などで分ける。 */
  var TEINEI_FILL = [
    { text: '明日、学校へ □。', ans: '行きます',
      wrongs: [['行くよ', 'それは ふつうの 言い方です。'],
               ['行きました', 'ていねいですが、もう おわった ことの 言い方です。'],
               ['行け', '言いつける 言い方です。ていねいでは ありません。']] },
    { text: 'わたしは 2年生□。', ans: 'です',
      wrongs: [['だよ', 'それは ふつうの 言い方です。'],
               ['だ', 'それは ふつうの 言い方です。'],
               ['である', 'それは ふつうの 言い方です。ていねいな 文では「です」と 書きます。']] },
    { text: '今、空が 青い□。', ans: 'です',
      wrongs: [['よ', 'それは ふつうの 言い方です。'],
               ['だよ', '「青い」に「だよ」は つけません。ていねいな 文では「です」と 書きます。'],
               ['かったです', 'ていねいですが、まえの ことの 言い方です。']] },
    { text: '今、雨が □。', ans: 'ふって います',
      wrongs: [['ふって いるよ', 'それは ふつうの 言い方です。'],
               ['ふって いました', 'ていねいですが、まえの ことの 言い方です。'],
               ['ふれ', '言いつける 言い方です。ていねいでは ありません。']] },
    { text: '先生、もう 一かい 言って □。', ans: 'ください',
      wrongs: [['くれ', 'それは ふつうの 言い方です。'],
               ['ちょうだい', 'それは ふつうの 言い方です。'],
               ['いただきます', 'ていねいですが、おねがいする 言い方では ありません。']] },
    { text: '本を かして □。', ans: 'ください',
      wrongs: [['くれる？', 'それは ふつうの 言い方です。'],
               ['ちょうだい', 'それは ふつうの 言い方です。'],
               ['かします', 'ていねいですが、自分が かす いみに なります。']] },
    { text: 'ありがとう □。', ans: 'ございます',
      wrongs: [['だよ', '「ありがとう」に「だよ」は つけません。'],
               ['か', '聞く 言い方に なって しまいます。'],
               ['ね', 'それは ふつうの 言い方です。']] },
    { text: 'おはよう □。', ans: 'ございます',
      wrongs: [['だよ', '「おはよう」に「だよ」は つけません。'],
               ['か', '聞く 言い方に なって しまいます。'],
               ['ね', 'それは ふつうの 言い方です。']] },
    { text: 'わたしは 犬が □。', ans: 'すきです',
      wrongs: [['すきだよ', 'それは ふつうの 言い方です。'],
               ['すきだった', 'まえの ことの 言い方です。'],
               ['すきですか', '聞く 言い方に なって います。']] },
    { text: 'きのう、公園へ □。', ans: '行きました',
      wrongs: [['行くよ', 'それは ふつうの 言い方で、時の 言い方も ちがいます。'],
               ['行きます', 'ていねいですが、これからの ことの 言い方です。'],
               ['行け', '言いつける 言い方です。ていねいでは ありません。']] },
    { text: '明日、友だちに □。', ans: '会います',
      wrongs: [['会うよ', 'それは ふつうの 言い方です。'],
               ['会いました', 'ていねいですが、もう おわった ことの 言い方です。'],
               ['会え', '言いつける 言い方です。ていねいでは ありません。']] },
    { text: 'これは わたしの 本□。', ans: 'です',
      wrongs: [['だよ', 'それは ふつうの 言い方です。'],
               ['だ', 'それは ふつうの 言い方です。'],
               ['でした', 'ていねいですが、まえの ことの 言い方です。']] },
    { text: 'へやが しずか□。', ans: 'です',
      wrongs: [['だよ', 'それは ふつうの 言い方です。'],
               ['だ', 'それは ふつうの 言い方です。'],
               ['でした', 'ていねいですが、まえの ことの 言い方です。']] },
    { text: 'わたしは 毎朝、顔を □。', ans: 'あらいます',
      wrongs: [['あらうよ', 'それは ふつうの 言い方です。'],
               ['あらいました', 'ていねいですが、もう おわった ことの 言い方です。'],
               ['あらえ', '言いつける 言い方です。ていねいでは ありません。']] },
    { text: '明日、先生に 手紙を □。', ans: 'わたします',
      wrongs: [['わたすよ', 'それは ふつうの 言い方です。'],
               ['わたしました', 'ていねいですが、もう おわった ことの 言い方です。'],
               ['わたせ', '言いつける 言い方です。ていねいでは ありません。']] },
    { text: '今、何を □か。', ans: 'しています',
      wrongs: [['してる', 'それは ふつうの 言い方です。'],
               ['していました', 'ていねいですが、まえの ことを 聞く 言い方です。'],
               ['しよう', 'それは ふつうの 言い方です。']] },
    { text: '明日、どこへ □か。', ans: '行きます',
      wrongs: [['行く', 'それは ふつうの 言い方です。'],
               ['行きました', 'ていねいですが、もう おわった ことを 聞く 言い方です。'],
               ['行け', '言いつける 言い方です。ていねいでは ありません。']] }
  ];
  var TEINEI_RULES = [
    { q: '先生に 言う ときの、ていねいな 言い方は どれですか。',
      choices: ['ありがとう ございます。', 'ありがとう。', 'ありがとうね。', 'ありがと。'],
      answer: 0, hint: '「ございます」を つけると、ていねいに なります。',
      explain: '先生には「ありがとう ございます」と 言います。',
      machigai: ['', 'それは ふつうの 言い方です。', 'それは ふつうの 言い方です。', 'それは ふつうの 言い方です。'] },
    { q: '「です・ます」で 書く 文を、何と 言いますか。',
      choices: ['けいたい', 'ふつうの ことば', 'はんたいの ことば', 'にた いみの ことば'],
      answer: 0, hint: '文の おわりが「です・ます」に なります。',
      explain: '「です・ます」で 書く 文を「けいたい」と 言います。',
      machigai: ['', 'ふつうの ことばは「だよ・行くよ」のような 言い方です。', 'はんたいの ことばは、いみが ぎゃくの 組です。', 'にた いみの ことばは、いみが にて いる 組です。'] },
    { q: '先生や お店の 人には、どんな ことばを つかいますか。',
      choices: ['ていねいな ことば', 'ふつうの ことばだけ', '何も 言わない', '大きな 声だけ'],
      answer: 0, hint: 'あいてに 合わせて、ことばを かえます。',
      explain: '先生や お店の 人には、ていねいな ことばを つかいます。',
      machigai: ['', 'ふつうの ことばだけでは、ていねいに なりません。', 'あいさつや おねがいは、ことばで つたえます。', '声の 大きさだけでは、ていねいに なりません。'] },
    { q: 'ていねいな 文を 書く とき、大切なのは どれですか。',
      choices: ['はじめから おわりまで ていねいな ことばで そろえる',
                'はじめの 文だけ ていねいに する',
                'おわりの 文だけ ていねいに する',
                'ていねいな ことばと ふつうの ことばを まぜて 書く'],
      answer: 0, hint: '文の おわりの「です・ます」を、ぜんぶ たしかめます。',
      explain: 'ていねいな 文は、はじめから おわりまで そろえて 書きます。',
      machigai: ['', 'はじめだけでは、文が そろいません。', 'おわりだけでは、文が そろいません。', 'まぜて 書くと、文が そろいません。'] },
    { q: '「行くよ」を ていねいな 言い方に すると、どれですか。',
      choices: ['行きます', '行け', '行ったよ', '行くね'],
      answer: 0, hint: '文の おわりを「ます」に します。',
      explain: '「行くよ」は、ていねいに すると「行きます」です。',
      machigai: ['', '「行け」は 言いつける 言い方です。', '「行ったよ」は ふつうの 言い方で、時も ちがいます。', '「行くね」は ふつうの 言い方です。'] },
    { q: 'おねがいする ときの、ていねいな 言い方は どれですか。',
      choices: ['〜て ください', '〜て くれ', '〜て ちょうだい', '〜ろ'],
      answer: 0, hint: '「かして ください」のような 言い方です。',
      explain: 'おねがいする ときは、「〜て ください」と 言います。',
      machigai: ['', 'それは ふつうの 言い方です。', 'それは ふつうの 言い方です。', '言いつける 言い方です。'] },
    { q: 'ていねいな 文は、どれですか。',
      choices: ['わたしは 2年生です。', 'わたしは 2年生だよ。', 'わたしは 2年生だ。', 'わたしは 2年生。'],
      answer: 0, hint: '文の おわりを 見ます。',
      explain: '「わたしは 2年生です」は、ていねいな 文です。',
      machigai: ['', 'それは ふつうの 言い方です。', 'それは ふつうの 言い方です。', '文の おわりが ないので、ていねいな 文では ありません。'] },
    { q: '友だちと 話す ときは、どうですか。',
      choices: ['ふつうの ことばも つかえる', 'ていねいな ことばしか つかえない',
                '何も 話しては いけない', '先生の ことばしか つかえない'],
      answer: 0, hint: 'あいてに 合わせて、ことばを かえます。',
      explain: '友だちと 話す ときは、ふつうの ことばも つかえます。',
      machigai: ['', '友だちには、ふつうの ことばも つかえます。', '友だちと 話して よいのです。', '自分の ことばで 話します。'] }
  ];

  function teineiOther(rng, pair) {
    var others = TEINEI_PAIRS.filter(function (p) { return p !== pair; });
    var same = others.filter(function (p) { return p.cat === pair.cat; });
    return rng.pick(same.length ? same : others);
  }
  function makeKokugo06(rng, level, mode) {
    var kinds = ['teinei-to-polite', 'teinei-which-polite'];
    if (level >= 1) kinds.push('teinei-to-plain', 'teinei-scene');
    if (level >= 2) kinds.push('teinei-fill', 'teinei-pair-both');
    if (level >= 3) kinds.push('teinei-rule');
    var kind = rng.pick(kinds);

    if (kind === 'teinei-to-polite' || kind === 'teinei-to-plain') {
      var pair = rng.pick(TEINEI_PAIRS);
      var other = teineiOther(rng, pair);
      var toPolite = kind === 'teinei-to-polite';
      var ans = toPolite ? pair.polite : pair.plain;
      var cs = choiceSet(rng, ans, [
        { w: toPolite ? pair.plain : pair.polite,
          msg: toPolite ? 'それは ふつうの 言い方です。ていねいに 言いかえます。'
                        : 'それは ていねいな 言い方です。ふつうの 言い方に 言いかえます。' },
        { w: toPolite ? other.polite : other.plain,
          msg: 'ていねいさは 合って いますが、いみが ちがう ことばです。' },
        { w: toPolite ? other.plain : other.polite,
          msg: 'いみも ていねいさも ちがう ことばです。' }
      ]);
      return {
        text: toPolite
          ? '「' + pair.plain + '」を ていねいな 言い方に すると、どれですか。'
          : '「' + pair.polite + '」を ふつうの 言い方に すると、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: toPolite
          ? '文の おわりを「です・ます・ございます・ください」に します。'
          : '「です・ます・ございます・ください」を、ふつうの 言い方に かえます。',
        explain: '「' + pair.plain + '」は、ていねいに すると「' + pair.polite + '」です。',
        check: { kind: kind, plain: pair.plain, polite: pair.polite, ans: ans }
      };
    }

    if (kind === 'teinei-which-polite') {
      var pair2 = rng.pick(TEINEI_PAIRS);
      var plains = rng.shuffle(TEINEI_PAIRS.filter(function (p) { return p !== pair2; }).slice())
        .slice(0, 3);
      var cs2 = choiceSet(rng, pair2.polite, plains.map(function (p) {
        return { w: p.plain, msg: '「' + p.plain + '」は ふつうの 言い方です。' };
      }));
      return {
        text: 'ていねいな 言い方は、どれですか。',
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: '文の おわりが「です・ます・ございます・ください」の ものを さがします。',
        explain: '「' + pair2.polite + '」が ていねいな 言い方です。',
        check: { kind: kind, plain: pair2.plain, polite: pair2.polite, ans: pair2.polite }
      };
    }

    if (kind === 'teinei-scene') {
      var si = rng.int(TEINEI_SCENES.length);
      var sc = TEINEI_SCENES[si];
      var cs3 = choiceSet(rng, sc.ans, sc.wrongs.map(function (w) {
        return { w: w[0], msg: w[1] };
      }));
      return {
        text: sc.scene + '、何と 言いますか。',
        choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
        hint: sc.hint,
        explain: sc.scene + 'は、「' + sc.ans + '」と 言います。',
        check: { kind: kind, sceneIndex: si, ans: sc.ans }
      };
    }

    if (kind === 'teinei-fill') {
      var fi = rng.int(TEINEI_FILL.length);
      var f = TEINEI_FILL[fi];
      var cs4 = choiceSet(rng, f.ans, f.wrongs.map(function (w) {
        return { w: w[0], msg: w[1] };
      }));
      return {
        text: 'ていねいな 文に なるように、□に 入る ことばを えらびましょう。',
        visual: { type: 'blocks', text: f.text },
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: '文の おわりが「です・ます」に なるか、時が 合って いるかを たしかめます。',
        explain: '□には「' + f.ans + '」が 入ります。',
        check: { kind: kind, fillIndex: fi, text: f.text, ans: f.ans }
      };
    }

    if (kind === 'teinei-pair-both') {
      var pair3 = rng.pick(TEINEI_PAIRS);
      var other3 = teineiOther(rng, pair3);
      var correctPair = pair3.plain + ' ― ' + pair3.polite;
      var cs5 = choiceSet(rng, correctPair, [
        { w: pair3.plain + ' ― ' + other3.polite,
          msg: '「' + other3.polite + '」は、いみが ちがう ことばの ていねいな 言い方です。' },
        { w: other3.plain + ' ― ' + pair3.polite,
          msg: '「' + other3.plain + '」と「' + pair3.polite + '」は、いみが ちがいます。' },
        { w: pair3.plain + ' ― ' + pair3.plain,
          msg: '同じ 言い方どうしでは、ていねいに 言いかえた 組に なりません。' }
      ]);
      return {
        text: 'ふつうの 言い方と ていねいな 言い方の 組は、どれですか。',
        choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
        hint: '2つの 言い方の いみが 同じか、たしかめます。',
        explain: '「' + pair3.plain + '」は、ていねいに すると「' + pair3.polite + '」です。',
        check: { kind: kind, plain: pair3.plain, polite: pair3.polite, ans: correctPair }
      };
    }

    /* teinei-rule */
    var ri = rng.int(TEINEI_RULES.length);
    var r = TEINEI_RULES[ri];
    var cs6 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs6.choices, answer: cs6.answer, machigai: cs6.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国7 じゅんじょ ----
     順序・説明・手順・最後・次は1・2年の漢字ではないので
     「じゅんじょ・せつめい・さいごに・つぎに」と書く。
     「はじめに／まず」「つぎに／それから／そのあと」は同じ位置をあらわすので、
     位置を問う問題では同じ位置のことばどうしを選択肢に並べない（答えを一意にする）。
     手順・出来事は、順番が入れかえられないものだけを使う。文は自作。 */
  var JUNJO_WORDS = [
    { w: 'はじめに', pos: 'first' },
    { w: 'まず', pos: 'first' },
    { w: 'つぎに', pos: 'next' },
    { w: 'それから', pos: 'next' },
    { w: 'そのあと', pos: 'next' },
    { w: 'さいごに', pos: 'last' }
  ];
  var JUNJO_POS = {
    first: 'いちばん はじめに すること',
    next: 'その あとに すること',
    last: 'いちばん おわりに すること'
  };
  /* steps: [じゅんじょのことば, 文, 短い言い方] */
  var JUNJO_PASSAGES = [
    { title: '花の そだち方', steps: [
      ['はじめに', 'たねを まきます。', 'たねを まく'],
      ['つぎに', 'めが 出ます。', 'めが 出る'],
      ['それから', 'くきが のびます。', 'くきが のびる'],
      ['さいごに', '花が さきます。', '花が さく'] ] },
    { title: '手の あらい方', steps: [
      ['はじめに', '水で 手を ぬらします。', '水で 手を ぬらす'],
      ['つぎに', 'せっけんで あらいます。', 'せっけんで あらう'],
      ['それから', '水で ながします。', '水で ながす'],
      ['さいごに', 'タオルで ふきます。', 'タオルで ふく'] ] },
    { title: '手紙の 出し方', steps: [
      ['はじめに', '手紙を 書きます。', '手紙を 書く'],
      ['つぎに', 'ふうとうに 入れます。', 'ふうとうに 入れる'],
      ['それから', 'きってを はります。', 'きってを はる'],
      ['さいごに', 'ポストに 入れます。', 'ポストに 入れる'] ] },
    { title: 'ごはんの たき方', steps: [
      ['はじめに', '米を あらいます。', '米を あらう'],
      ['つぎに', '水を 入れます。', '水を 入れる'],
      ['それから', 'すいはんきで たきます。', 'すいはんきで たく'],
      ['さいごに', 'たけたら まぜます。', 'たけたら まぜる'] ] },
    { title: '朝の したく', steps: [
      ['はじめに', 'おきます。', 'おきる'],
      ['つぎに', '顔を あらいます。', '顔を あらう'],
      ['それから', '朝ごはんを 食べます。', '朝ごはんを 食べる'],
      ['さいごに', '学校へ 行きます。', '学校へ 行く'] ] },
    { title: '紙ひこうきの 作り方', steps: [
      ['はじめに', '紙を はんぶんに おります。', '紙を おる'],
      ['つぎに', '左右を おります。', '左右を おる'],
      ['それから', 'つばさを 作ります。', 'つばさを 作る'],
      ['さいごに', 'そらへ とばします。', 'とばす'] ] },
    { title: '本の かり方', steps: [
      ['はじめに', '本を えらびます。', '本を えらぶ'],
      ['つぎに', '本を かります。', '本を かりる'],
      ['それから', '本を 読みます。', '本を 読む'],
      ['さいごに', '本を かえします。', '本を かえす'] ] },
    { title: 'こおりの 作り方', steps: [
      ['はじめに', '水を コップに 入れます。', '水を コップに 入れる'],
      ['つぎに', 'れいぞうこに 入れます。', 'れいぞうこに 入れる'],
      ['さいごに', 'こおりに なります。', 'こおりに なる'] ] },
    { title: 'サンドイッチの 作り方', steps: [
      ['はじめに', 'パンに バターを ぬります。', 'バターを ぬる'],
      ['つぎに', 'ハムを のせます。', 'ハムを のせる'],
      ['それから', 'パンを かさねます。', 'パンを かさねる'],
      ['さいごに', '半分に 切ります。', '半分に 切る'] ] },
    { title: 'おふろの 入り方', steps: [
      ['はじめに', '体を あらいます。', '体を あらう'],
      ['つぎに', 'ゆに 入ります。', 'ゆに 入る'],
      ['それから', '体を ふきます。', '体を ふく'],
      ['さいごに', 'パジャマを きます。', 'パジャマを きる'] ] },
    { title: 'ケーキの 作り方', steps: [
      ['はじめに', 'たまごを わります。', 'たまごを わる'],
      ['つぎに', 'こなと まぜます。', 'こなと まぜる'],
      ['それから', 'やきます。', 'やく'],
      ['さいごに', 'クリームを ぬります。', 'クリームを ぬる'] ] },
    { title: 'きゅうしょくの 時間', steps: [
      ['はじめに', '手を あらいます。', '手を あらう'],
      ['つぎに', 'きゅうしょくを もらいます。', 'きゅうしょくを もらう'],
      ['それから', '食べます。', '食べる'],
      ['さいごに', 'おさらを かたづけます。', 'おさらを かたづける'] ] },
    { title: '雪だるまの 作り方', steps: [
      ['はじめに', '大きい 雪玉を 作ります。', '大きい 雪玉を 作る'],
      ['つぎに', '小さい 雪玉を のせます。', '小さい 雪玉を のせる'],
      ['さいごに', '目と 口を つけます。', '目と 口を つける'] ] },
    { title: 'かえるの そだち方', steps: [
      ['はじめに', 'たまごから おたまじゃくしが 出ます。', 'たまごから 出る'],
      ['つぎに', 'あしが 出ます。', 'あしが 出る'],
      ['さいごに', 'かえるに なります。', 'かえるに なる'] ] },
    { title: 'はの みがき方', steps: [
      ['はじめに', 'はブラシに はみがきこを つけます。', 'はみがきこを つける'],
      ['つぎに', 'はを みがきます。', 'はを みがく'],
      ['さいごに', '口を すすぎます。', '口を すすぐ'] ] },
    { title: 'おつかい', steps: [
      ['はじめに', 'お店へ 行きます。', 'お店へ 行く'],
      ['つぎに', 'パンを 買います。', 'パンを 買う'],
      ['さいごに', '家へ 帰ります。', '家へ 帰る'] ] }
  ];
  var JUNJO_RULES = [
    { q: 'じゅんじょを あらわす ことばは、どれですか。',
      choices: ['はじめに', '大きい', '赤い', '元気'],
      answer: 0, hint: 'することの じゅんばんを あらわす ことばを さがします。',
      explain: '「はじめに」は、じゅんじょを あらわす ことばです。',
      machigai: ['', '「大きい」は ようすを あらわす ことばです。', '「赤い」は ようすを あらわす ことばです。', '「元気」は ようすを あらわす ことばです。'] },
    { q: '「さいごに」は、どんな ことを あらわしますか。',
      choices: ['いちばん おわりに すること', 'いちばん はじめに すること',
                'その あとに すること', 'いつも すること'],
      answer: 0, hint: '「さいご」は、おわりの ことです。',
      explain: '「さいごに」は、いちばん おわりに することを あらわします。',
      machigai: ['', 'いちばん はじめは「はじめに」です。', 'その あとは「つぎに」です。', '「さいごに」は、いつも することでは ありません。'] },
    { q: '「つぎに」と 同じ じゅんばんを あらわす ことばは、どれですか。',
      choices: ['それから', 'はじめに', 'さいごに', 'まず'],
      answer: 0, hint: 'はじめの あとに することです。',
      explain: '「つぎに」と「それから」は、どちらも その あとに することを あらわします。',
      machigai: ['', '「はじめに」は、いちばん はじめです。', '「さいごに」は、いちばん おわりです。', '「まず」は、いちばん はじめです。'] },
    { q: '作り方を 書く とき、じゅんじょの ことばを つかうと、どう なりますか。',
      choices: ['することの じゅんばんが 分かりやすく なる',
                '文が 長く なるだけ',
                'じゅんばんが 分からなく なる',
                '作る ものが 大きく なる'],
      answer: 0, hint: '「はじめに・つぎに・さいごに」と 書いて みます。',
      explain: 'じゅんじょの ことばを つかうと、することの じゅんばんが 分かりやすく なります。',
      machigai: ['', '長く なるだけでは ありません。じゅんばんが 分かります。', 'じゅんばんは 分かりやすく なります。', '作る ものの 大きさは かわりません。'] },
    { q: 'せつめい文を 読む とき、じゅんじょの ことばは 何の 手がかりに なりますか。',
      choices: ['ことがらの じゅんばん', '字の 大きさ', '絵の いろ', '文の 長さ'],
      answer: 0, hint: '「はじめに・つぎに・さいごに」を さがして 読んで みます。',
      explain: 'じゅんじょの ことばは、ことがらの じゅんばんの 手がかりに なります。',
      machigai: ['', '字の 大きさの 手がかりでは ありません。', '絵の いろの 手がかりでは ありません。', '文の 長さの 手がかりでは ありません。'] },
    { q: '「まず」は、どんな ことを あらわしますか。',
      choices: ['いちばん はじめに すること', 'その あとに すること',
                'いちばん おわりに すること', 'いつも すること'],
      answer: 0, hint: '「まず」は「はじめに」と 同じ じゅんばんです。',
      explain: '「まず」は、いちばん はじめに することを あらわします。',
      machigai: ['', 'その あとは「つぎに」です。', 'いちばん おわりは「さいごに」です。', '「まず」は、いつも することでは ありません。'] },
    { q: 'じゅんばんどおりに ならんで いるのは、どれですか。',
      choices: ['はじめに ― つぎに ― さいごに',
                'つぎに ― はじめに ― さいごに',
                'さいごに ― つぎに ― はじめに',
                'はじめに ― さいごに ― つぎに'],
      answer: 0, hint: 'はじめ、その あと、おわりの じゅんばんです。',
      explain: '「はじめに ― つぎに ― さいごに」の じゅんばんです。',
      machigai: ['', '「はじめに」が いちばん はじめです。', '「さいごに」は いちばん おわりです。', '「さいごに」は いちばん おわりです。'] },
    { q: 'することの じゅんばんを かえると、どう なる ことが ありますか。',
      choices: ['うまく できない ことが ある', 'いつも 同じに できる',
                'はやく おわるだけ', '何も かわらない'],
      answer: 0, hint: 'たねを まく まえに、花は さきません。',
      explain: 'じゅんばんを かえると、うまく できない ことが あります。',
      machigai: ['', 'いつも 同じに できるとは かぎりません。', 'はやく おわるだけでは ありません。', 'じゅんばんが 大切な ことが あります。'] }
  ];

  function junjoSentences(p) {
    return p.steps.map(function (s) { return s[0] + '、' + s[1]; });
  }
  function junjoShorts(p) {
    return p.steps.map(function (s) { return s[2]; });
  }
  function junjoStepChoices(rng, p, ansIndex) {
    /* 選択肢は手順の短い言い方。3つの手順のときは、ほかの手順から1つ足す */
    var shorts = junjoShorts(p);
    var wrongs = shorts.filter(function (_, i) { return i !== ansIndex; }).map(function (w) {
      return { w: w, msg: '「' + w + '」は、この じゅんばんでは ありません。' +
        'じゅんじょの ことばを 手がかりに します。' };
    });
    if (wrongs.length < 3) {
      var others = [];
      JUNJO_PASSAGES.forEach(function (q) {
        if (q !== p) junjoShorts(q).forEach(function (w) {
          if (shorts.indexOf(w) < 0) others.push(w);
        });
      });
      wrongs.push({ w: rng.pick(others),
        msg: 'それは、この 文に 書いて ある ことでは ありません。' });
    }
    return choiceSet(rng, shorts[ansIndex], wrongs);
  }
  function junjoWordChoices(rng, word) {
    /* 同じ位置のことばは並べない：誤答はちがう位置のことばだけ */
    var pos = JUNJO_WORDS.filter(function (x) { return x.w === word; })[0].pos;
    var others = rng.shuffle(JUNJO_WORDS.filter(function (x) { return x.pos !== pos; }).slice())
      .slice(0, 3);
    return choiceSet(rng, word, others.map(function (x) {
      return { w: x.w, msg: '「' + x.w + '」は、' + JUNJO_POS[x.pos] + 'を あらわす ことばです。' };
    }));
  }
  function makeKokugo07(rng, level, mode) {
    var kinds = ['junjo-first-last', 'junjo-word-meaning'];
    if (level >= 1) kinds.push('junjo-next', 'junjo-fill', 'junjo-passage');
    if (level >= 2) kinds.push('junjo-mark', 'junjo-sequence');
    if (level >= 3) kinds.push('junjo-rule');
    var kind = rng.pick(kinds);
    var pi = rng.int(JUNJO_PASSAGES.length);
    var p = JUNJO_PASSAGES[pi];
    var n = p.steps.length;

    if (kind === 'junjo-first-last' || kind === 'junjo-next') {
      var askLast = kind === 'junjo-first-last' && rng.int(2) === 0;
      var idx = kind === 'junjo-next' ? 1 : (askLast ? n - 1 : 0);
      var cs = junjoStepChoices(rng, p, idx);
      var shuffled = rng.shuffle(junjoShorts(p).slice());
      return {
        text: '「' + p.title + '」で、' +
          (kind === 'junjo-next' ? 'はじめの つぎに する こと'
            : askLast ? 'いちばん さいごに する こと' : 'いちばん はじめに する こと') +
          'は、どれですか。',
        visual: { type: 'junjo', steps: shuffled, shuffled: true },
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: 'することの じゅんばんを 考えます。たねを まく まえに、花は さきません。',
        explain: (kind === 'junjo-next' ? 'はじめの つぎは'
          : askLast ? 'いちばん さいごは' : 'いちばん はじめは') +
          '「' + p.steps[idx][2] + '」です。',
        check: { kind: kind, passageIndex: pi, stepIndex: idx, ans: p.steps[idx][2],
                 visualSteps: shuffled }
      };
    }

    if (kind === 'junjo-word-meaning') {
      var word = rng.pick(JUNJO_WORDS);
      var posNames = ['first', 'next', 'last'];
      var wrongPos = posNames.filter(function (x) { return x !== word.pos; });
      var cs2 = choiceSet(rng, JUNJO_POS[word.pos],
        wrongPos.map(function (x) {
          return { w: JUNJO_POS[x],
            msg: 'それは「' + JUNJO_WORDS.filter(function (y) { return y.pos === x; })[0].w +
              '」の いみです。' };
        }).concat([{ w: 'いつも すること',
          msg: '「' + word.w + '」は、じゅんばんを あらわす ことばです。' }]));
      return {
        text: '「' + word.w + '」は、どんな ことを あらわしますか。',
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: '「はじめに ― つぎに ― さいごに」の どこに あるか 考えます。',
        explain: '「' + word.w + '」は、' + JUNJO_POS[word.pos] + 'を あらわします。',
        check: { kind: kind, word: word.w, pos: word.pos, ans: JUNJO_POS[word.pos] }
      };
    }

    if (kind === 'junjo-fill' || kind === 'junjo-mark') {
      var idx2 = rng.int(n);
      var word2 = p.steps[idx2][0];
      var cs3 = junjoWordChoices(rng, word2);
      var sents = junjoSentences(p);
      if (kind === 'junjo-fill') {
        sents = sents.slice();
        sents[idx2] = '□、' + p.steps[idx2][1];
      }
      return {
        text: kind === 'junjo-fill'
          ? '□に 入る、じゅんじょを あらわす ことばは、どれですか。'
          : (idx2 + 1) + 'つ目の 文で、じゅんじょを あらわす ことばは、どれですか。',
        visual: { type: 'junjo', steps: sents, vertical: true },
        choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
        hint: '文が、はじめ・その あと・おわりの どこに あるか 考えます。',
        explain: (idx2 + 1) + 'つ目の 文の じゅんじょの ことばは「' + word2 + '」です。',
        check: { kind: kind, passageIndex: pi, stepIndex: idx2, ans: word2,
                 visualSteps: sents }
      };
    }

    if (kind === 'junjo-passage') {
      var idx3 = rng.int(n);
      var cs4 = junjoStepChoices(rng, p, idx3);
      return {
        text: 'この 文で、「' + p.steps[idx3][0] + '」に 書いて ある ことは、どれですか。',
        visual: { type: 'junjo', steps: junjoSentences(p), vertical: true },
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: '「' + p.steps[idx3][0] + '」の 文を さがして 読みます。',
        explain: '「' + p.steps[idx3][0] + '」は「' + p.steps[idx3][2] + '」です。',
        check: { kind: kind, passageIndex: pi, stepIndex: idx3, ans: p.steps[idx3][2],
                 visualSteps: junjoSentences(p) }
      };
    }

    if (kind === 'junjo-sequence') {
      var shorts = junjoShorts(p);
      var correct = shorts.join(' → ');
      var perms = [];
      var rev = shorts.slice().reverse();
      perms.push({ s: rev, msg: 'じゅんばんが ぎゃくに なって います。' });
      if (n === 3) {
        /* 3つのときは、ぎゃく順と両はしの入れかえが同じになるので、ずらした順にする */
        perms.push({ s: [shorts[1], shorts[2], shorts[0]],
          msg: 'いちばん はじめに することが、さいごに なって います。' });
        perms.push({ s: [shorts[2], shorts[0], shorts[1]],
          msg: 'いちばん さいごに することが、はじめに なって います。' });
      } else {
        var swapEnds = shorts.slice();
        swapEnds[0] = shorts[n - 1]; swapEnds[n - 1] = shorts[0];
        perms.push({ s: swapEnds, msg: 'はじめと さいごが 入れかわって います。' });
        var swapMid = shorts.slice();
        swapMid[1] = shorts[2]; swapMid[2] = shorts[1];
        perms.push({ s: swapMid, msg: 'とちゅうの じゅんばんが 入れかわって います。' });
      }
      var cs5 = choiceSet(rng, correct, perms.map(function (x) {
        return { w: x.s.join(' → '), msg: x.msg };
      }));
      return {
        text: '「' + p.title + '」の、正しい じゅんばんは、どれですか。',
        choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
        hint: 'いちばん はじめに することから 考えます。',
        explain: '正しい じゅんばんは「' + correct + '」です。',
        check: { kind: kind, passageIndex: pi, ans: correct }
      };
    }

    /* junjo-rule */
    var ri = rng.int(JUNJO_RULES.length);
    var r = JUNJO_RULES[ri];
    var cs6 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs6.choices, answer: cs6.answer, machigai: cs6.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国8 ちがう ところ・同じ ところ ----
     共通・相違は1・2年の漢字ではないので「同じ ところ・ちがう ところ」と書く。
     2つをくらべて、事実が確かなものだけを使う。who は
     both（どちらにも）／a（Aだけ）／b（Bだけ）／none（どちらにも当てはまらない）。
     「多い・とくい」のような、人によって分かれる言い方は入れない。 */
  var KURABETE_PAIRS = [
    { a: '犬', b: 'ねこ', facts: [
      ['耳が ある', 'both'], ['足が 4本 ある', 'both'], ['しっぽが ある', 'both'],
      ['毛が ある', 'both'],
      ['ワンワンと なく', 'a'], ['ほえる', 'a'],
      ['ニャーと なく', 'b'], ['のどを ゴロゴロ ならす', 'b'],
      ['羽が ある', 'none'], ['水の 中に すむ', 'none'] ] },
    { a: '鳥', b: '魚', facts: [
      ['目が ある', 'both'], ['口が ある', 'both'], ['生きもので ある', 'both'],
      ['羽が ある', 'a'], ['空を とぶ', 'a'], ['くちばしが ある', 'a'],
      ['水の 中を およぐ', 'b'], ['ひれが ある', 'b'], ['えらで いきを する', 'b'],
      ['足が 4本 ある', 'none'], ['花が さく', 'none'] ] },
    { a: '車', b: '電車', facts: [
      ['人を のせて はこぶ', 'both'], ['まどが ある', 'both'],
      ['うんてんする 人が いる', 'both'],
      ['道を はしる', 'a'], ['ハンドルが ある', 'a'],
      ['線ろの 上を はしる', 'b'], ['いくつもの 車が つながって いる', 'b'],
      ['空を とぶ', 'none'], ['水の 上を すすむ', 'none'] ] },
    { a: 'じてんしゃ', b: 'バス', facts: [
      ['タイヤが ある', 'both'], ['人が のる', 'both'], ['道を はしる', 'both'],
      ['ペダルを こいで すすむ', 'a'], ['タイヤが 2つ ある', 'a'],
      ['大ぜいの 人を のせて はしる', 'b'],
      ['きまった ところで とまって 人が のりおりする', 'b'],
      ['線ろの 上を はしる', 'none'], ['空を とぶ', 'none'] ] },
    { a: 'パン', b: 'おにぎり', facts: [
      ['食べもので ある', 'both'], ['手に もって 食べられる', 'both'],
      ['朝ごはんに 食べる ことが ある', 'both'],
      ['こむぎこで 作る', 'a'], ['やいて 作る', 'a'],
      ['米を たいて 作る', 'b'], ['のりで まく ことが ある', 'b'],
      ['木に なる', 'none'], ['水の 中に すむ', 'none'] ] },
    { a: '夏', b: '冬', facts: [
      ['きせつの 名前で ある', 'both'], ['1年に 1回 来る', 'both'],
      ['あつい 日が 多い', 'a'], ['セミが なく', 'a'], ['海で およぐ 人が 多い', 'a'],
      ['さむい 日が 多い', 'b'], ['雪が ふる ことが ある', 'b'],
      ['さくらの 花が さく', 'none'], ['もみじが 赤く なる', 'none'] ] },
    { a: 'さくら', b: 'ひまわり', facts: [
      ['花が さく', 'both'], ['たねが できる', 'both'], ['水を やると そだつ', 'both'],
      ['木に 花が さく', 'a'], ['春に 花が さく', 'a'],
      ['夏に 花が さく', 'b'], ['大きな 黄色い 花が さく', 'b'],
      ['空を とぶ', 'none'], ['雪の 中で 花が さく', 'none'] ] },
    { a: 'えんぴつ', b: 'けしゴム', facts: [
      ['学校で つかう', 'both'], ['ふでばこの 中に 入れる', 'both'],
      ['字を 書く ときに つかう', 'both'],
      ['字や 絵を 書く', 'a'], ['しんが へる', 'a'],
      ['字を けす', 'b'], ['つかうと 小さく なる', 'b'],
      ['音が 出る', 'none'], ['水を 入れる', 'none'] ] },
    { a: '本', b: 'ノート', facts: [
      ['紙で できて いる', 'both'], ['ページが ある', 'both'],
      ['学校や 家で つかう', 'both'],
      ['はじめから 字や 絵が 書いて ある', 'a'], ['お話が 書いて ある ことが ある', 'a'],
      ['自分で 字を 書く', 'b'], ['線が 引いて ある ことが 多い', 'b'],
      ['電気で うごく', 'none'], ['食べられる', 'none'] ] },
    { a: 'うさぎ', b: 'かめ', facts: [
      ['どうぶつで ある', 'both'], ['足が 4本 ある', 'both'], ['目が ある', 'both'],
      ['耳が 長い', 'a'], ['ぴょんぴょん はねる', 'a'],
      ['こうらが ある', 'b'], ['ゆっくり 歩く', 'b'],
      ['羽が ある', 'none'], ['花が さく', 'none'] ] },
    { a: 'たいよう', b: '月', facts: [
      ['空に 見える', 'both'], ['まるい 形に 見える ことが ある', 'both'],
      ['光って 見える', 'both'],
      ['自分で 光を 出して いる', 'a'], ['とても あつい', 'a'],
      ['日に よって 形が かわって 見える', 'b'],
      ['夜に 明るく 見える ことが 多い', 'b'],
      ['雨を ふらせる', 'none'], ['木に なる', 'none'] ] },
    { a: '雨', b: '雪', facts: [
      ['空から ふる', 'both'], ['水で できて いる', 'both'], ['雲から ふる', 'both'],
      ['水の つぶが ふる', 'a'], ['じめんを ぬらす', 'a'],
      ['白くて つめたい', 'b'], ['つもる ことが ある', 'b'],
      ['空を とぶ 生きもので ある', 'none'], ['音を 出す どうぐで ある', 'none'] ] },
    { a: 'ひこうき', b: 'ふね', facts: [
      ['人を のせて はこぶ', 'both'], ['遠くへ 行ける', 'both'],
      ['うんてんする 人が いる', 'both'],
      ['空を とぶ', 'a'], ['つばさが ある', 'a'],
      ['水の 上を すすむ', 'b'], ['みなとに とまる', 'b'],
      ['線ろの 上を はしる', 'none'], ['ペダルを こいで すすむ', 'none'] ] }
  ];
  var KURABETE_RULES = [
    { q: '2つを くらべた とき、2つともに あてはまる ことを 何と 言いますか。',
      choices: ['同じ ところ', 'ちがう ところ', 'はんたいの ことば', 'なかまの 名前'],
      answer: 0, hint: '「どちらにも」と 言える ことだよ。',
      explain: '2つともに あてはまる ことは「同じ ところ」です。',
      machigai: ['', 'ちがう ところは、一方だけに あてはまる ことです。',
        'はんたいの ことばは、いみが ぎゃくの 組です。',
        'なかまの 名前は、まとまりの 名前です。'] },
    { q: '2つを くらべた とき、一方だけに あてはまる ことを 何と 言いますか。',
      choices: ['ちがう ところ', '同じ ところ', 'にた いみの ことば', 'じゅんじょの ことば'],
      answer: 0, hint: '「〜だけ」と 言える ことだよ。',
      explain: '一方だけに あてはまる ことは「ちがう ところ」です。',
      machigai: ['', '同じ ところは、2つともに あてはまる ことです。',
        'にた いみの ことばは、いみが にて いる 組です。',
        'じゅんじょの ことばは、じゅんばんを あらわします。'] },
    { q: '2つを くらべる とき、大切なのは どれですか。',
      choices: ['同じ ところも ちがう ところも 見る',
        '同じ ところだけを 見る', 'ちがう ところだけを 見る',
        '大きい ほうだけを 見る'],
      answer: 0, hint: '同じ ところも、ちがう ところも あるよ。',
      explain: '同じ ところも ちがう ところも 見ると、よく 分かります。',
      machigai: ['', '同じ ところだけでは、ちがいが 分かりません。',
        'ちがう ところだけでは、同じ ところが 分かりません。',
        '大きさだけでは、くらべた ことに なりません。'] },
    { q: 'くらべた ことを ひょうに 分けて 書くと、どう なりますか。',
      choices: ['同じ ところと ちがう ところが 見やすく なる',
        '字が 大きく なる', '絵が ふえる', '答えが なくなる'],
      answer: 0, hint: '分けて 書くと、見つけやすく なるよ。',
      explain: 'ひょうに 分けると、同じ ところと ちがう ところが 見やすく なります。',
      machigai: ['', '字の 大きさは かわりません。', '絵は ふえません。',
        '答えは なくなりません。'] },
    { q: '「犬にも ねこにも 耳が ある」は、どれに あてはまりますか。',
      choices: ['同じ ところ', 'ちがう ところ', 'どちらにも あてはまらない',
        '犬だけに あてはまる'],
      answer: 0, hint: '「どちらにも」と 言って いるよ。',
      explain: '犬にも ねこにも あてはまるので、同じ ところです。',
      machigai: ['', '2つともに あてはまるので、ちがう ところでは ありません。',
        '犬にも ねこにも 耳が あります。', 'ねこにも 耳が あります。'] },
    { q: '「犬は ワンワンと なく。ねこは ニャーと なく」は、どれですか。',
      choices: ['ちがう ところ', '同じ ところ', 'どちらにも あてはまらない',
        'ねこだけに あてはまる'],
      answer: 0, hint: 'なき声が ちがうね。',
      explain: 'なき声が ちがうので、ちがう ところです。',
      machigai: ['', 'なき声が ちがうので、同じ ところでは ありません。',
        '犬にも ねこにも なき声が あります。',
        '犬の なき声も 書いて あります。'] },
    { q: 'くらべる とき、まず することは どれですか。',
      choices: ['2つを ならべて よく 見る', '1つだけを 見る',
        '目を つぶる', 'はやく 答える'],
      answer: 0, hint: '2つを ならべると、くらべやすいよ。',
      explain: '2つを ならべて よく 見ると、同じ ところと ちがう ところが 分かります。',
      machigai: ['', '1つだけでは くらべられません。',
        '目を つぶると 見えません。', 'はやさより、よく 見る ことが 大切です。'] },
    { q: '「鳥にも 魚にも 羽が ある」は、正しいですか。',
      choices: ['正しくない。羽が あるのは 鳥だけ',
        '正しい。2つともに 羽が ある', '正しい。魚にも 羽が ある',
        '正しくない。鳥にも 羽が ない'],
      answer: 0, hint: '魚の からだを 思い出して みよう。',
      explain: '羽が あるのは 鳥だけです。魚には ひれが あります。',
      machigai: ['', '魚には 羽では なく、ひれが あります。',
        '魚には 羽では なく、ひれが あります。', '鳥には 羽が あります。'] }
  ];
  function kurabeteFacts(pair, who) {
    return pair.facts.filter(function (f) { return f[1] === who; })
      .map(function (f) { return f[0]; });
  }
  function kurabeteWhoName(pair, who) {
    if (who === 'both') return pair.a + 'にも ' + pair.b + 'にも あてはまる';
    if (who === 'a') return pair.a + 'だけに あてはまる';
    if (who === 'b') return pair.b + 'だけに あてはまる';
    return 'どちらにも あてはまらない';
  }
  function makeKokugo08(rng, level, mode) {
    var kinds = ['kurabete-same', 'kurabete-diff'];
    if (level >= 1) kinds.push('kurabete-classify', 'kurabete-table');
    if (level >= 2) kinds.push('kurabete-which', 'kurabete-count', 'kurabete-not');
    if (level >= 3) kinds.push('kurabete-rule');
    var kind = rng.pick(kinds);
    var pi = rng.int(KURABETE_PAIRS.length);
    var pair = KURABETE_PAIRS[pi];
    var both = kurabeteFacts(pair, 'both'), fa = kurabeteFacts(pair, 'a'),
        fb = kurabeteFacts(pair, 'b'), none = kurabeteFacts(pair, 'none');
    var names = { type: 'kurabete', a: pair.a, b: pair.b, facts: [] };

    if (kind === 'kurabete-same' || kind === 'kurabete-diff' || kind === 'kurabete-not') {
      var ansWho = kind === 'kurabete-same' ? 'both'
        : kind === 'kurabete-not' ? 'none' : (rng.int(2) === 0 ? 'a' : 'b');
      var ans = rng.pick(kurabeteFacts(pair, ansWho));
      var wrongPool = [];
      ['both', 'a', 'b', 'none'].forEach(function (who) {
        if (who === ansWho) return;
        if (kind === 'kurabete-diff' && (who === 'a' || who === 'b')) return;
        kurabeteFacts(pair, who).forEach(function (t) {
          wrongPool.push({ w: t, who: who });
        });
      });
      var wrongs = rng.shuffle(wrongPool.slice()).slice(0, 3).map(function (x) {
        return { w: x.w, msg: '「' + x.w + '」は、' + kurabeteWhoName(pair, x.who) +
          ' ことです。' };
      });
      var cs = choiceSet(rng, ans, wrongs);
      return {
        text: kind === 'kurabete-same'
          ? pair.a + 'と ' + pair.b + 'の 同じ ところは、どれですか。'
          : kind === 'kurabete-diff'
          ? pair.a + 'と ' + pair.b + 'の ちがう ところは、どれですか。'
          : pair.a + 'にも ' + pair.b + 'にも あてはまらない ものは、どれですか。',
        visual: names,
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: kind === 'kurabete-same'
          ? 'どちらにも あてはまる ことを さがします。'
          : kind === 'kurabete-diff'
          ? '一方だけに あてはまる ことを さがします。'
          : 'どちらにも あてはまらない ことを さがします。',
        explain: '「' + ans + '」は、' + kurabeteWhoName(pair, ansWho) + ' ことです。',
        check: { kind: kind, pairIndex: pi, ans: ans, who: ansWho }
      };
    }

    if (kind === 'kurabete-classify') {
      var fact = rng.pick(pair.facts);
      var labels = ['both', 'a', 'b', 'none'].map(function (who) {
        return kurabeteWhoName(pair, who);
      });
      var ansLabel = kurabeteWhoName(pair, fact[1]);
      var cs2 = choiceSet(rng, ansLabel,
        labels.filter(function (l) { return l !== ansLabel; }).map(function (l) {
          return { w: l, msg: '「' + fact[0] + '」は、その分け方では ありません。' +
            pair.a + 'と ' + pair.b + 'の 2つともを 考えます。' };
        }));
      return {
        text: '「' + fact[0] + '」のは、どちらですか。',
        visual: names,
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: pair.a + 'だけか、' + pair.b + 'だけか、2つともか、どちらでも ないかを 考えます。',
        explain: '「' + fact[0] + '」は、' + ansLabel + ' ことです。',
        check: { kind: kind, pairIndex: pi, ans: ansLabel, fact: fact[0], who: fact[1] }
      };
    }

    if (kind === 'kurabete-table') {
      var blankWho = rng.pick(['both', 'a', 'b']);
      var shown = ['both', 'a', 'b'].filter(function (who) { return who !== blankWho; })
        .map(function (who) {
          return { t: rng.pick(kurabeteFacts(pair, who)), who: who };
        });
      var ansT = rng.pick(kurabeteFacts(pair, blankWho));
      var wrongPoolT = [];
      ['both', 'a', 'b', 'none'].forEach(function (who) {
        if (who === blankWho) return;
        kurabeteFacts(pair, who).forEach(function (t) {
          if (shown.some(function (s) { return s.t === t; })) return;
          wrongPoolT.push({ w: t, who: who });
        });
      });
      var cs3 = choiceSet(rng, ansT,
        rng.shuffle(wrongPoolT.slice()).slice(0, 3).map(function (x) {
          return { w: x.w, msg: '「' + x.w + '」は、' + kurabeteWhoName(pair, x.who) +
            ' ことです。□の ところでは ありません。' };
        }));
      return {
        text: 'ひょうの □に 入る ものは、どれですか。',
        visual: { type: 'kurabete', a: pair.a, b: pair.b, table: true,
                  facts: shown, blankWho: blankWho },
        choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
        hint: '□の 上に 書いて ある 分け方を 見ます。',
        explain: '□は「' + kurabeteWhoName(pair, blankWho) + '」ところなので、' +
          '「' + ansT + '」が 入ります。',
        check: { kind: kind, pairIndex: pi, ans: ansT, who: blankWho,
                 shown: shown.map(function (s) { return s.t; }) }
      };
    }

    if (kind === 'kurabete-which') {
      /* ほかの組に出てこない事実だけを使う（答えが1つに決まる） */
      var factCount = {};
      KURABETE_PAIRS.forEach(function (p) {
        p.facts.forEach(function (f) { factCount[f[0]] = (factCount[f[0]] || 0) + 1; });
      });
      var cands = [];
      KURABETE_PAIRS.forEach(function (p, i) {
        p.facts.forEach(function (f) {
          if (f[1] !== 'none' && factCount[f[0]] === 1) {
            cands.push({ pairIndex: i, fact: f[0], who: f[1] });
          }
        });
      });
      var cand = rng.pick(cands);
      var cp = KURABETE_PAIRS[cand.pairIndex];
      var otherPairs = rng.shuffle(KURABETE_PAIRS.map(function (p, i) { return i; })
        .filter(function (i) { return i !== cand.pairIndex; })).slice(0, 3);
      var pairName = function (p) { return p.a + 'と ' + p.b; };
      var cs4 = choiceSet(rng, pairName(cp), otherPairs.map(function (i) {
        return { w: pairName(KURABETE_PAIRS[i]),
          msg: 'その組では「' + cand.fact + '」と 言えません。' };
      }));
      return {
        text: '「' + cand.fact + '」と 言える 組は、どれですか。',
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: 'どの組なら、そのことが 言えるか 考えます。',
        explain: '「' + cand.fact + '」は、' + pairName(cp) + 'の 組で 言えます。',
        check: { kind: kind, pairIndex: cand.pairIndex, ans: pairName(cp),
                 fact: cand.fact, who: cand.who }
      };
    }

    if (kind === 'kurabete-count') {
      /* 0〜3つ（答えが いつも 1か2に ならないように） */
      var nBoth = Math.min(both.length, rng.int(4));
      var picked = rng.shuffle(both.slice()).slice(0, nBoth)
        .map(function (t) { return { t: t, who: 'both' }; });
      var restPool = [];
      ['a', 'b', 'none'].forEach(function (who) {
        kurabeteFacts(pair, who).forEach(function (t) {
          restPool.push({ t: t, who: who });
        });
      });
      picked = picked.concat(rng.shuffle(restPool.slice()).slice(0, 4 - nBoth));
      var shownFacts = rng.shuffle(picked.slice());
      var cs5 = choiceSet(rng, nBoth + 'つ',
        [0, 1, 2, 3].filter(function (n) { return n !== nBoth; }).map(function (n) {
          return { w: n + 'つ',
            msg: 'どちらにも あてはまる ものだけを 数えます。' };
        }), true); /* 0〜3つ の 4つで 固定（答えは 0〜3 から ランダム） */
      return {
        text: pair.a + 'と ' + pair.b + 'の どちらにも あてはまる ものは、' +
          'いくつ ありますか。',
        visual: { type: 'kurabete', a: pair.a, b: pair.b, facts: shownFacts },
        choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
        hint: '1つずつ、どちらにも あてはまるか たしかめます。',
        explain: 'どちらにも あてはまる ものは ' + nBoth + 'つ あります。',
        check: { kind: kind, pairIndex: pi, ans: nBoth + 'つ', count: nBoth,
                 facts: shownFacts.map(function (f) { return f.t; }) }
      };
    }

    /* kurabete-rule */
    var ri = rng.int(KURABETE_RULES.length);
    var r = KURABETE_RULES[ri];
    var cs6 = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs6.choices, answer: cs6.answer, machigai: cs6.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* ---- 国9 ことばあそび・むかしからの 言い方 ----
     遊・昔・慣用句・諺は1・2年の漢字ではないので
     「ことばあそび・むかしばなし・かんようく・ことわざ」と書く。
     しりとりは「ん」で終わることばを わなとして入れる。
     回文は、さかさに読んでも同じになることを検算する。
     むかしばなしのあらすじは自作で、教科書の文は写さない。 */
  var SHIRITORI_WORDS = [
    'りんご', 'ごま', 'まり', 'りす', 'すいか', 'かめ', 'めがね', 'ねこ', 'こま',
    'まくら', 'らくだ', 'だるま', 'まめ', 'めだか', 'かさ', 'さる', 'いぬ', 'ほし',
    'しか', 'かえる', 'あめ', 'かぜ', 'いちご', 'はな', 'なす', 'すし', 'ばら',
    'ラッパ', 'ぼうし', 'しま', 'まど', 'どんぐり', 'うさぎ', 'きつね', 'ねずみ',
    'つき', 'きのこ', 'こおり', 'リボン', 'ボタン', 'たんぽぽ', 'とまと', 'とけい',
    'いす', 'すずめ', 'メロン', 'ろうそく', 'くつ', 'つくえ', 'えき', 'えほん',
    'ごはん', 'かばん', 'だいこん', 'みかん', 'にんじん', 'じかん', 'ふとん',
    'きりん', 'パン', 'ペン', 'たまご', 'たこ', 'おにぎり', 'おかし', 'はし',
    'せみ', 'くま', 'わに', 'にわ', 'ぬの', 'のり', 'みず', 'みち', 'ちず',
    'ズボン', 'あひる', 'るす', 'すず', 'ずかん', 
    'ゴリラ', 'らくだ', 'だいく', 'くじら', 'ラッパ', 'パンダ', 'だんご',
    'ごぼう', 'うみ', 'みそ', 'そら', 'らくだ', 'だちょう', 'うちわ', 'わた',
    'たぬき', 'しゃしん', 'しんぶん', 'ぶどう', 'うどん', 'どらやき',
    'ぎん', 'ん'
  ].filter(function (w, i, arr) { return w.length > 1 && arr.indexOf(w) === i; });
  var KAIBUN = ['しんぶんし', 'とまと', 'きつつき', 'たいやきやいた',
    'たけやぶやけた', 'なつまでまつな', 'いかたべたかい'];
  var KAIBUN_WRONGS = ['りんご', 'さくら', 'ねこ', 'いぬ', 'すいか', 'かめ',
    'ほし', 'つき', 'はな', 'ゆき', 'あめ', 'そら', 'うみ', 'やま', 'かわ',
    'もり', 'しま', 'とり', 'さかな', 'でんしゃ'];
  var KOTOWAZA = [
    { text: 'いしの 上にも 三年',
      meaning: 'がまんして つづければ、いつか よい ことが ある',
      literal: '石の 上に 三年 すわる こと',
      fill: ['いしの 上にも □年', '三', ['一', '二', '十']] },
    { text: 'ちりも つもれば 山と なる',
      meaning: '小さい ことも、つづけると 大きく なる',
      literal: 'ちりが 山に なる こと',
      fill: ['ちりも つもれば □と なる', '山', ['海', '川', '空']] },
    { text: 'いそがば まわれ',
      meaning: 'いそぐ ときほど、あんぜんな 道を えらぶ ほうが よい',
      literal: 'はやく はしって まわる こと',
      fill: ['いそがば □', 'まわれ', ['はしれ', 'とまれ', 'およげ']] },
    { text: 'さるも 木から おちる',
      meaning: '上手な 人でも、ときどき まちがえる',
      literal: 'さるは 木から おちて ばかり いる',
      fill: ['さるも □から おちる', '木', ['山', '家', '空']] },
    { text: 'はなより だんご',
      meaning: 'きれいな ものより、食べものなど やくに たつ ものが よい',
      literal: '花と だんごを くらべる こと',
      fill: ['はなより □', 'だんご', ['さくら', 'もち', 'あめ']] },
    { text: 'ななころび やおき',
      meaning: '何回 たおれても、また 立ち上がる こと',
      literal: '七回 ころんで 八回 おきる あそび',
      fill: ['□ころび やおき', 'なな', ['さん', 'ご', 'じゅう']] },
    { text: 'たなから ぼたもち',
      meaning: '思わなかった よい ことが ある こと',
      literal: 'たなから ぼたもちが おちて くる こと',
      fill: ['たなから □', 'ぼたもち', ['りんご', 'ほん', 'かさ']] },
    { text: 'ねこの 手も かりたい',
      meaning: 'とても いそがしくて、だれの 手でも かりたい こと',
      literal: 'ねこの 手を かりて あそぶ こと',
      fill: ['ねこの □も かりたい', '手', ['足', '耳', 'しっぽ']] },
    { text: 'おもいたったが きちじつ',
      meaning: 'しようと 思ったら、すぐに はじめる ほうが よい',
      literal: 'よい 日を えらんで まつ こと',
      fill: ['おもいたったが □', 'きちじつ', ['あした', 'きのう', 'まいにち']] }
  ];
  var KANYOUKU = [
    { text: 'めが まわる', meaning: 'とても いそがしい',
      literal: '目が ぐるぐる 回る こと' },
    { text: 'てを かす', meaning: 'たすける',
      literal: '自分の 手を 人に わたす こと' },
    { text: 'くちが おもい', meaning: 'あまり 話さない',
      literal: '口が おもくて あかない こと' },
    { text: 'はなが たかい', meaning: 'じまんに 思う',
      literal: 'はなが 高い 顔の こと' },
    { text: 'かおが ひろい', meaning: '知って いる 人が 多い',
      literal: '顔が 大きい こと' },
    { text: 'はらが たつ', meaning: 'おこる',
      literal: 'おなかが 立つ こと' },
    { text: 'きが あう', meaning: 'なかが よい',
      literal: '気が 同じ 大きさで ある こと' },
    { text: 'あたまが あがらない', meaning: 'かなわないと 思って いる',
      literal: '頭が 下がって 上がらない こと' },
    { text: 'みみを すます', meaning: 'よく 聞こうと する',
      literal: '耳を きれいに する こと' }
  ];
  var MUKASHI = [
    { title: 'ももたろう',
      summary: '大きな ももから 生まれた 男の子が、犬と さると きじを つれて、' +
        'わるい おにを こらしに 行きました。',
      q: 'つれて 行ったのは、どれと どれと どれですか。',
      ans: '犬と さると きじ',
      wrongs: [['犬と ねこと うさぎ', 'ねこと うさぎは 出て きません。'],
        ['さると かめと とり', 'かめは 出て きません。'],
        ['うさぎと かめと きじ', 'うさぎと かめは 出て きません。']] },
    { title: 'うさぎと かめ',
      summary: '足の はやい うさぎと、ゆっくり 歩く かめが、かけっこを しました。' +
        'うさぎは とちゅうで ねて しまい、かめが 先に ゴールしました。',
      q: '先に ゴールしたのは、だれですか。',
      ans: 'かめ',
      wrongs: [['うさぎ', 'うさぎは とちゅうで ねて しまいました。'],
        ['犬', '犬は 出て きません。'], ['さる', 'さるは 出て きません。']] },
    { title: 'さるかに がっせん',
      summary: 'かにが さるに いじめられました。かにの 子どもたちは、' +
        'くりや はちや うすの なかまと いっしょに、さるを こらしめました。',
      q: 'かにの 子どもを たすけたのは、どれですか。',
      ans: 'くりと はちと うす',
      wrongs: [['犬と さると きじ', 'それは「ももたろう」の なかまです。'],
        ['うさぎと かめ', 'それは「うさぎと かめ」の お話です。'],
        ['つると かめ', 'つるは 出て きません。']] },
    { title: 'かさじぞう',
      summary: '雪の 日に、おじいさんは 自分の かさを、雪を かぶった ' +
        'おじぞうさまに かけて あげました。夜に、おじぞうさまが ' +
        'おれいの 食べものを もって 来ました。',
      q: 'おじいさんが かけて あげたのは、何ですか。',
      ans: 'かさ',
      wrongs: [['ぼうし', 'ぼうしでは ありません。'],
        ['てぶくろ', 'てぶくろでは ありません。'],
        ['マフラー', 'マフラーでは ありません。']] },
    { title: 'つるの おんがえし',
      summary: 'たすけられた つるが、女の 人の すがたで 来て、はたを おって ' +
        'おれいを しました。やくそくを やぶって のぞくと、つるは 空へ ' +
        'かえって 行きました。',
      q: 'はたを おって いたのは、ほんとうは だれですか。',
      ans: 'つる',
      wrongs: [['きじ', 'きじでは ありません。'], ['さる', 'さるでは ありません。'],
        ['かに', 'かにでは ありません。']] },
    { title: 'うらしまたろう',
      summary: '海で たすけた かめに つれられて、うらしまたろうは 海の 中の ' +
        'おしろへ 行きました。もらった たまてばこを あけると、' +
        'おじいさんに なって しまいました。',
      q: 'あけて は いけなかった はこは、何ですか。',
      ans: 'たまてばこ',
      wrongs: [['たからばこ', 'たからばこでは ありません。'],
        ['おかしばこ', 'おかしばこでは ありません。'],
        ['どうぐばこ', 'どうぐばこでは ありません。']] },
    { title: 'はなさか じいさん',
      summary: '正直な おじいさんが はいを まくと、かれた 木に 花が さきました。',
      q: 'おじいさんが まいたのは、何ですか。',
      ans: 'はい',
      wrongs: [['たね', 'たねでは ありません。'], ['水', '水では ありません。'],
        ['雪', '雪では ありません。']] },
    { title: 'きんたろう',
      summary: '山で そだった 力の 強い 男の子が、くまや さると すもうを して、' +
        'あそびました。',
      q: 'すもうを した あいては、どれですか。',
      ans: 'くまと さる',
      wrongs: [['犬と きじ', '犬と きじでは ありません。'],
        ['うさぎと かめ', 'うさぎと かめでは ありません。'],
        ['かにと はち', 'かにと はちでは ありません。']] }
  ];
  var DAJARE = [
    { text: 'ふとんが ふっとんだ', note: '「ふとん」と「ふっとんだ」の 音が にて いるね。' },
    { text: 'ねこが ねころんだ', note: '「ねこ」と「ねころんだ」の 音が にて いるね。' },
    { text: 'かえるが かえる', note: '「かえる」と「かえる」が 同じ 音だね。' },
    { text: 'いるかは いるか', note: '「いるか」と「いるか」が 同じ 音だね。' },
    { text: 'アルミかんの 上に ある みかん',
      note: '「アルミかん」と「ある みかん」の 音が にて いるね。' },
    { text: 'ぼうしを かぶって ぼうっと する',
      note: '「ぼうし」と「ぼうっと」の 音が にて いるね。' }
  ];
  var DAJARE_PLAIN = ['犬が 公園を 走る', '鳥が 空を とぶ', '雨が ふって いる',
    '本を 読んで いる', '花が さいて いる', '魚が およいで いる',
    '車が 道を はしる', 'ねこが ねむって いる'];
  var KOTOBA_RULES = [
    { q: 'しりとりで、「ん」で おわる ことばを 言ったら、どう なりますか。',
      choices: ['まけに なる', 'かちに なる', 'もう 1回 言える', '点が ふえる'],
      answer: 0, hint: '「ん」から はじまる ことばは、ないね。',
      explain: '「ん」で おわる ことばを 言ったら、まけに なります。',
      machigai: ['', 'かちには なりません。', 'もう 1回は 言えません。',
        '点は ふえません。'] },
    { q: 'しりとりは、どうやって つなげますか。',
      choices: ['前の ことばの さいごの 音から はじまる ことばを 言う',
        '前の ことばと 同じ ことばを 言う',
        'すきな ことばを 言う', '前の ことばの はじめの 音から はじまる ことばを 言う'],
      answer: 0, hint: '「りんご」の つぎは「ご」から はじまる ことばだよ。',
      explain: '前の ことばの さいごの 音から はじまる ことばを 言います。',
      machigai: ['', '同じ ことばでは つながりません。',
        'すきな ことばでは つながりません。',
        'はじめの 音では なく、さいごの 音です。'] },
    { q: '回文とは、どんな ことばですか。',
      choices: ['さかさに 読んでも 同じに なる ことば',
        '長く 読む ことば', 'はやく 読む ことば', '大きな 声で 読む ことば'],
      answer: 0, hint: '「しんぶんし」を さかさに 読んで みよう。',
      explain: '回文は、さかさに 読んでも 同じに なる ことばです。',
      machigai: ['', '長さは かんけいが ありません。',
        'はやく 読むのは はやくちことばです。',
        '声の 大きさは かんけいが ありません。'] },
    { q: 'ことわざとは、どんな ことばですか。',
      choices: ['むかしから つたえられて きた、ためになる 言い方',
        '外国の ことば', 'かたかなで 書く ことば', 'どうぶつの なき声'],
      answer: 0, hint: '「いしの 上にも 三年」のような 言い方だよ。',
      explain: 'ことわざは、むかしから つたえられて きた、ためになる 言い方です。',
      machigai: ['', '外国の ことばでは ありません。',
        'かたかなで 書くとは かぎりません。',
        'どうぶつの なき声では ありません。'] },
    { q: 'かんようくとは、どんな 言い方ですか。',
      choices: ['ことばを 合わせて、とくべつな いみに なる 言い方',
        '字を 大きく 書く 言い方', '音を まねる 言い方',
        'はんたいの いみの 言い方'],
      answer: 0, hint: '「めが まわる」は、本当に 目が 回る わけでは ないね。',
      explain: 'かんようくは、ことばを 合わせて とくべつな いみに なる 言い方です。',
      machigai: ['', '字の 大きさは かんけいが ありません。',
        '音を まねるのは、なき声や ものの 音です。',
        'はんたいの いみでは ありません。'] },
    { q: 'むかしばなしとは、どんな お話ですか。',
      choices: ['むかしから 人から 人へ つたえられて きた お話',
        'きのう あった ことの お話', '外国の ニュース',
        '算数の もんだいの お話'],
      answer: 0, hint: '「ももたろう」や「うさぎと かめ」が そうだね。',
      explain: 'むかしばなしは、むかしから つたえられて きた お話です。',
      machigai: ['', 'きのうの ことでは ありません。',
        'ニュースでは ありません。', '算数の もんだいでは ありません。'] },
    { q: 'だじゃれとは、どんな あそびですか。',
      choices: ['音が にて いる ことばで わらわせる あそび',
        '字を はやく 書く あそび', '絵を かく あそび',
        '数を 数える あそび'],
      answer: 0, hint: '「ふとんが ふっとんだ」のような 言い方だよ。',
      explain: 'だじゃれは、音が にて いる ことばで わらわせる あそびです。',
      machigai: ['', '字を 書く あそびでは ありません。',
        '絵を かく あそびでは ありません。',
        '数を 数える あそびでは ありません。'] },
    { q: 'はやくちことばとは、どんな あそびですか。',
      choices: ['言いにくい ことばを はやく 言う あそび',
        '字を 大きく 書く あそび', '音を 大きく 出す あそび',
        'ことばを さかさに 読む あそび'],
      answer: 0, hint: '「なまむぎ なまごめ なまたまご」のような ことばだよ。',
      explain: 'はやくちことばは、言いにくい ことばを はやく 言う あそびです。',
      machigai: ['', '字の 大きさは かんけいが ありません。',
        '声の 大きさでは ありません。',
        'さかさに 読むのは 回文です。'] }
  ];
  function shiritoriFirst(w) { return kataToHira(w).charAt(0); }
  function shiritoriLast(w) { var h = kataToHira(w); return h.charAt(h.length - 1); }
  function makeKokugo09(rng, level, mode) {
    var kinds = ['kotoba-shiritori', 'kotoba-kaibun'];
    if (level >= 1) kinds.push('kotoba-shiritori-ng', 'kotoba-kotowaza',
      'kotoba-mukashi-title');
    if (level >= 2) kinds.push('kotoba-kaibun-fill', 'kotoba-kotowaza-fill',
      'kotoba-kanyouku', 'kotoba-mukashi', 'kotoba-dajare');
    if (level >= 3) kinds.push('kotoba-rule');
    var kind = rng.pick(kinds);

    if (kind === 'kotoba-shiritori') {
      var starts = SHIRITORI_WORDS.filter(function (w) {
        if (shiritoriLast(w) === 'ん') return false;
        return SHIRITORI_WORDS.some(function (x) {
          return x !== w && shiritoriFirst(x) === shiritoriLast(w) &&
            shiritoriLast(x) !== 'ん';
        });
      });
      var start = rng.pick(starts);
      var need = shiritoriLast(start);
      var cands = SHIRITORI_WORDS.filter(function (x) {
        return x !== start && shiritoriFirst(x) === need &&
          shiritoriLast(x) !== 'ん';
      });
      var ans = rng.pick(cands);
      var traps = SHIRITORI_WORDS.filter(function (x) {
        return shiritoriFirst(x) === need && shiritoriLast(x) === 'ん';
      });
      var others = rng.shuffle(SHIRITORI_WORDS.filter(function (x) {
        return x !== start && x !== ans && shiritoriFirst(x) !== need;
      }).slice());
      var wrongs = [];
      if (traps.length && rng.int(2) === 0) {
        wrongs.push({ w: rng.pick(traps),
          msg: 'そのことばは「ん」で おわるので、しりとりでは まけに なります。' });
      }
      others.slice(0, 3 - wrongs.length).forEach(function (x) {
        wrongs.push({ w: x, msg: '「' + start + '」の さいごは「' + need +
          '」です。「' + need + '」から はじまる ことばを さがします。' });
      });
      var cs = choiceSet(rng, ans, wrongs);
      return {
        text: 'しりとりで、「' + start + '」の つぎに つづく ことばは、どれですか。',
        visual: { type: 'kotobaasobi', mode: 'chain', words: [start, '□'] },
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「' + start + '」の さいごの 音は「' + need + '」です。' +
          '「ん」で おわる ことばは つかえません。',
        explain: '「' + start + '」の つぎは「' + ans + '」です。「' + need +
          '」から はじまって います。',
        check: { kind: kind, start: start, ans: ans }
      };
    }

    if (kind === 'kotoba-shiritori-ng') {
      var ngWords = SHIRITORI_WORDS.filter(function (w) {
        return shiritoriLast(w) === 'ん';
      });
      var okWords = SHIRITORI_WORDS.filter(function (w) {
        return shiritoriLast(w) !== 'ん';
      });
      var ansNg = rng.pick(ngWords);
      var csNg = choiceSet(rng, ansNg,
        rng.shuffle(okWords.slice()).slice(0, 3).map(function (x) {
          return { w: x, msg: '「' + x + '」は「ん」で おわらないので、' +
            'しりとりで つかえます。' };
        }));
      return {
        text: 'しりとりで つかうと まけに なる ことばは、どれですか。',
        choices: csNg.choices, answer: csNg.answer, machigai: csNg.machigai,
        hint: '「ん」で おわる ことばを さがします。',
        explain: '「' + ansNg + '」は「ん」で おわるので、まけに なります。',
        check: { kind: kind, ans: ansNg }
      };
    }

    if (kind === 'kotoba-kaibun') {
      var ansK = rng.pick(KAIBUN);
      var csK = choiceSet(rng, ansK,
        rng.shuffle(KAIBUN_WRONGS.slice()).slice(0, 3).map(function (x) {
          return { w: x, msg: '「' + x + '」は、さかさに 読むと 同じに なりません。' };
        }));
      return {
        text: '回文は、どれですか。',
        choices: csK.choices, answer: csK.answer, machigai: csK.machigai,
        hint: 'さかさに 読んでも 同じに なる ことばを さがします。',
        explain: '「' + ansK + '」は、さかさに 読んでも「' + ansK + '」です。',
        check: { kind: kind, ans: ansK }
      };
    }

    if (kind === 'kotoba-kaibun-fill') {
      var word = rng.pick(KAIBUN);
      var chars = word.split('');
      var positions = chars.map(function (_, i) { return i; })
        .filter(function (i) { return i !== chars.length - 1 - i; });
      var pos = rng.pick(positions);
      var ansC = chars[pos];
      var kanaPool = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
        .split('').filter(function (c) {
          if (c === ansC) return false;
          var trial = chars.slice(); trial[pos] = c;
          return trial.join('') !== trial.slice().reverse().join('');
        });
      var shown = chars.slice(); shown[pos] = '□';
      var csF = choiceSet(rng, ansC,
        rng.shuffle(kanaPool.slice()).slice(0, 3).map(function (x) {
          return { w: x, msg: 'その字を 入れると、さかさに 読んだ とき 同じに なりません。' };
        }));
      return {
        text: '□に 字を 入れて 回文に します。入る 字は、どれですか。',
        visual: { type: 'kotobaasobi', mode: 'kaibun', words: [shown.join('')] },
        choices: csF.choices, answer: csF.answer, machigai: csF.machigai,
        hint: '□と むかいあう 字と 同じ 字が 入ります。',
        explain: '□には「' + ansC + '」が 入って「' + word + '」に なります。',
        check: { kind: kind, word: word, pos: pos, ans: ansC, shown: shown.join('') }
      };
    }

    if (kind === 'kotoba-kotowaza' || kind === 'kotoba-kanyouku') {
      var list = kind === 'kotoba-kotowaza' ? KOTOWAZA : KANYOUKU;
      var item = rng.pick(list);
      var otherMeanings = rng.shuffle(list.filter(function (x) { return x !== item; })
        .slice()).slice(0, 2);
      var wrongsM = [{ w: item.literal,
        msg: 'それは、ことばの ままの いみです。' +
          (kind === 'kotoba-kotowaza' ? 'ことわざ' : 'かんようく') +
          'の いみを 考えます。' }]
        .concat(otherMeanings.map(function (x) {
          return { w: x.meaning, msg: 'それは「' + x.text + '」の いみです。' };
        }));
      var csM = choiceSet(rng, item.meaning, wrongsM);
      return {
        text: (kind === 'kotoba-kotowaza' ? 'ことわざ' : 'かんようく') + '「' +
          item.text + '」の いみは、どれですか。',
        visual: { type: 'blocks', text: item.text },
        choices: csM.choices, answer: csM.answer, machigai: csM.machigai,
        hint: 'ことばの ままの いみでは ありません。',
        explain: '「' + item.text + '」は「' + item.meaning + '」と いう いみです。',
        check: { kind: kind, text: item.text, ans: item.meaning }
      };
    }

    if (kind === 'kotoba-kotowaza-fill') {
      var itemF = rng.pick(KOTOWAZA);
      var csKF = choiceSet(rng, itemF.fill[1], itemF.fill[2].map(function (x) {
        return { w: x, msg: 'そのことばでは、ことわざに なりません。' };
      }));
      return {
        text: 'ことわざの □に 入る ことばは、どれですか。',
        visual: { type: 'blocks', text: itemF.fill[0] },
        choices: csKF.choices, answer: csKF.answer, machigai: csKF.machigai,
        hint: '知って いる ことわざを 思い出して みよう。',
        explain: 'ことわざは「' + itemF.text + '」です。',
        check: { kind: kind, text: itemF.text, shown: itemF.fill[0], ans: itemF.fill[1] }
      };
    }

    if (kind === 'kotoba-mukashi-title' || kind === 'kotoba-mukashi') {
      var tale = rng.pick(MUKASHI);
      var ti = MUKASHI.indexOf(tale);
      if (kind === 'kotoba-mukashi-title') {
        var csT = choiceSet(rng, tale.title,
          rng.shuffle(MUKASHI.filter(function (x) { return x !== tale; }).slice())
            .slice(0, 3).map(function (x) {
              return { w: x.title, msg: '「' + x.title + '」は、ちがう お話です。' };
            }));
        return {
          text: 'この お話の 名前は、どれですか。',
          visual: { type: 'blocks', text: tale.summary },
          choices: csT.choices, answer: csT.answer, machigai: csT.machigai,
          hint: 'だれが 出て くる お話か 考えます。',
          explain: 'この お話は「' + tale.title + '」です。',
          check: { kind: kind, taleIndex: ti, ans: tale.title }
        };
      }
      var csMu = choiceSet(rng, tale.ans, tale.wrongs.map(function (w) {
        return { w: w[0], msg: w[1] };
      }));
      return {
        text: '「' + tale.title + '」の お話で、' + tale.q,
        visual: { type: 'blocks', text: tale.summary },
        choices: csMu.choices, answer: csMu.answer, machigai: csMu.machigai,
        hint: 'お話の 文を よく 読みます。',
        explain: '答えは「' + tale.ans + '」です。',
        check: { kind: kind, taleIndex: ti, ans: tale.ans }
      };
    }

    if (kind === 'kotoba-dajare') {
      var pun = rng.pick(DAJARE);
      var csD = choiceSet(rng, pun.text,
        rng.shuffle(DAJARE_PLAIN.slice()).slice(0, 3).map(function (x) {
          return { w: x, msg: 'その文は、音が にて いる ことばの あそびでは ありません。' };
        }));
      return {
        text: 'だじゃれは、どれですか。',
        choices: csD.choices, answer: csD.answer, machigai: csD.machigai,
        hint: '音が にて いる ことばが 入って いる 文を さがします。',
        explain: '「' + pun.text + '」が だじゃれです。' + pun.note,
        check: { kind: kind, ans: pun.text }
      };
    }

    /* kotoba-rule */
    var ri2 = rng.int(KOTOBA_RULES.length);
    var r2 = KOTOBA_RULES[ri2];
    var csR = choiceSet(rng, r2.choices[r2.answer],
      r2.choices.filter(function (_, i) { return i !== r2.answer; }).map(function (x) {
        return { w: x, msg: r2.machigai[r2.choices.indexOf(x)] };
      }));
    return {
      text: r2.q, choices: csR.choices, answer: csR.answer, machigai: csR.machigai,
      hint: r2.hint, explain: r2.explain,
      check: { kind: kind, q: r2.q, ruleIndex: ri2 }
    };
  }

  /* ---- 国11 話す・聞く メモ／国12 書く メモと よみかえし ----
     話す・聞く／書くは自動採点しない方針（設計書§2-2）。
     自由に話す・書くことそのものは採点せず、型に沿ったメモの
     組み立て順・チェック項目選び・聞きとりメモ・原こう用紙の
     きまりなど、答えが1つに決まる部分だけを問題にする。
     自分の話・文の見直しは、チェックリストの自己チェック形式。
     「話題・順序・質問・相手・発表・観察・記録・感想・題名・段落・
     原稿・構成・読み返し」は1・2年の漢字ではないので
     「話す こと・じゅんじょ・しつもん・あいて・はっぴょう・
     かんさつ・きろく・かんそう・だい名・だんらく・原こう・
     くみ立て・よみかえし」と書く。文・場面は自作。 */
  function sceneQuestion(rng, list, kind, text, visualOf) {
    var i = rng.int(list.length), x = list[i];
    var cs = choiceSet(rng, x.ans, x.wrongs.map(function (w) {
      return { w: w[0], msg: w[1] };
    }));
    return {
      text: text(x), visual: visualOf ? visualOf(x) : undefined,
      choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
      hint: x.hint, explain: x.explain,
      check: { kind: kind, index: i, ans: x.ans }
    };
  }
  function orderQuestion(rng, list, kind, titleOf, textOf, verb) {
    verb = verb || '言う';
    var i = rng.int(list.length), set = list[i];
    var p = set.parts;
    /* 混ぜたカードが、偶然そのまま正しい順に並ばないようにする */
    var mixed = rng.shuffle(p.slice());
    if (mixed.join('') === p.join('')) mixed = [p[1], p[2], p[0]];
    if (rng.int(2) === 0) {
      /* 組み立ての順番を選ぶ */
      var seq = function (a) { return a.join(' → '); };
      var cs = choiceSet(rng, seq(p), [
        { w: seq([p[2], p[1], p[0]]), msg: 'ぎゃくの じゅんじょに なって います。はじめに ' + verb + ' ことから 考えます。' },
        { w: seq([p[1], p[0], p[2]]), msg: 'はじめと つぎが 入れかわって います。' },
        { w: seq([p[0], p[2], p[1]]), msg: 'つぎと さいごが 入れかわって います。' }
      ]);
      return {
        text: textOf(set, 'order'),
        visual: { type: 'memo', title: titleOf(set), shuffled: true,
                  cards: mixed.map(function (t) {
                    return { label: '？', text: t };
                  }) },
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「はじめに ― つぎに ― さいごに」の じゅんじょで 考えます。',
        explain: 'はじめ・つぎ・さいごの じゅんじょです。',
        check: { kind: kind, index: i, form: 'order', ans: seq(p) }
      };
    }
    /* はじめ／つぎ／さいごに入るものを選ぶ */
    var pos = rng.int(3);
    var labels = ['はじめ', 'つぎ', 'さいご'];
    var cs2 = choiceSet(rng, p[pos],
      p.filter(function (_, j) { return j !== pos; }).map(function (t, j) {
        return { w: t, msg: 'それは「' + labels[p.indexOf(t)] + '」に ' + verb + ' ことです。' };
      }).concat([{ w: set.extra,
        msg: 'それは、この 話とは かんけいの ない ことです。' }]));
    return {
      text: textOf(set, labels[pos]),
      visual: { type: 'memo', title: titleOf(set), shuffled: true,
                cards: mixed.map(function (t) {
                  return { label: '？', text: t };
                }) },
      choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
      hint: 'メモの 3つを「はじめに ― つぎに ― さいごに」と ならべて みます。',
      explain: '「' + labels[pos] + '」に ' + verb + 'のは「' + p[pos] + '」です。',
      check: { kind: kind, index: i, form: 'part', pos: pos, ans: p[pos] }
    };
  }
  function checkQuestion(rng, list, kind, textOf) {
    var i = rng.int(list.length), x = list[i];
    var cs = choiceSet(rng, x.ans, x.wrongs.map(function (w) {
      return { w: w[0], msg: w[1] };
    }));
    return {
      text: textOf(x),
      visual: { type: 'memo', mode: 'check', title: x.title,
                items: x.items.concat(['□']) },
      choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
      hint: x.hint, explain: x.explain,
      check: { kind: kind, index: i, ans: x.ans }
    };
  }
  function ruleQuestion(rng, list, kind) {
    var ri = rng.int(list.length), r = list[ri];
    var cs = choiceSet(rng, r.choices[r.answer],
      r.choices.filter(function (_, i) { return i !== r.answer; }).map(function (x) {
        return { w: x, msg: r.machigai[r.choices.indexOf(x)] };
      }));
    return {
      text: r.q, choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
      hint: r.hint, explain: r.explain,
      check: { kind: kind, q: r.q, ruleIndex: ri }
    };
  }

  /* 国11：組み立てメモ（はじめ・つぎ・さいご） */
  var HANASU_TALKS = [
    { title: 'すきな あそびの しょうかい',
      parts: ['おにごっこが すき', 'みんなで 走れるから', 'いっしょに あそぼう'],
      extra: 'となりの クラスで はやって いる あそび' },
    { title: 'すきな 本の しょうかい',
      parts: ['「うみの たんけん」が すき', 'さかなの 絵が 多い', '海に 行きたく なる'],
      extra: '図書室の 本の 数' },
    { title: 'かって いる ねこの 話',
      parts: ['ねこを かって います', '名前は ミケです', 'ねこと あそぶのが たのしい'],
      extra: 'となりの 家の 犬の 名前' },
    { title: 'あさがおの かんさつ',
      parts: ['あさがおの めが 出ました', 'はっぱは 2まいです', '大きく なるのが たのしみ'],
      extra: 'ひまわりの たねを まきました' },
    { title: '休みの 日の 話',
      parts: ['公園へ 行きました', 'ブランコに のりました', 'また 行きたいです'],
      extra: 'あしたの 学校の よてい' },
    { title: 'すきな きゅうしょくの 話',
      parts: ['カレーが すきです', 'やさいが 多いです', 'おかわりを しました'],
      extra: 'きゅうしょく当番の じゅんばん' },
    { title: '工作の 話',
      parts: ['ひこうきを 作りました', '羽を まげました', 'にわで とばしました'],
      extra: 'となりの 人の 工作の 色' },
    { title: 'サッカーの 話',
      parts: ['サッカーが すきです', 'ボールを ける れんしゅう', '友だちと しあいが したい'],
      extra: 'やきゅうの ルール' },
    { title: 'おばあちゃんの 家の 話',
      parts: ['おばあちゃんの 家へ 行きました', 'いっしょに おもちを 食べました', 'また 会いたいです'],
      extra: 'おじいちゃんの 車の 色' },
    { title: '図書室の しょうかい',
      parts: ['図書室が すきです', 'しずかに 本が 読めます', 'みんなも 行って みて ください'],
      extra: 'たいいくかんの 広さ' }
  ];
  /* 国11：話すことを決める（メモに書くこと） */
  var HANASU_TOPICS = [
    { scene: 'クラスの みんなに、すきな 本を しょうかいします。',
      ans: '本の 名前と すきな ところ',
      wrongs: [['本の 名前だけ', 'すきな ところも 言うと、聞く 人に よさが つたわります。'],
        ['本の ページの 数', 'しょうかいで いちばん つたえたい ことでは ありません。'],
        ['本を かった 店の 名前', 'しょうかいで いちばん つたえたい ことでは ありません。']],
      hint: '何を しょうかいするのかを 考えます。',
      explain: '本の 名前と すきな ところを メモすると、しょうかいしやすく なります。' },
    { scene: 'パンやさんで はたらく 人に 話を 聞きます。',
      ans: 'パンを 作る 時間と、たいへんな こと',
      wrongs: [['店の 名前だけ', 'はたらく 人の ことを 聞くと、くわしく 分かります。'],
        ['自分の すきな パン', '聞くのは パンやさんの ことです。自分の ことでは ありません。'],
        ['店に ある パンの ねだん ぜんぶ', 'はたらく 人の ようすを 聞く ことが 大切です。']],
      hint: 'パンやさんに 聞きたい ことを 考えます。',
      explain: '作る 時間や たいへんな ことを 聞くと、はたらく 人の ことが 分かります。' },
    { scene: '友だちを あそびに さそいます。',
      ans: 'あそぶ 日と ばしょ',
      wrongs: [['あそぶ 日だけ', 'ばしょも つたえないと、友だちが こまります。'],
        ['きのうの 天気', 'あそぶ 日と ばしょが 大切です。'],
        ['きのう あそんだ こと', 'さそう ときに つたえる ことでは ありません。']],
      hint: '友だちが 来られるように、つたえる ことを 考えます。',
      explain: 'あそぶ 日と ばしょを つたえると、友だちが 来やすく なります。' },
    { scene: '先生に わすれものの ことを 言います。',
      ans: 'わすれた ものと、わすれた ばしょ',
      wrongs: [['わすれた ものだけ', 'ばしょも 言うと、見つけやすく なります。'],
        ['友だちの 名前', 'わすれた ものと ばしょが 大切です。'],
        ['あしたの 天気', 'わすれものとは かんけいが ありません。']],
      hint: '先生に 知って ほしい ことを 考えます。',
      explain: 'わすれた ものと ばしょを 言えば、見つけやすく なります。' },
    { scene: 'みんなで かかりを きめる 話し合いを します。',
      ans: 'したい かかりと、その わけ',
      wrongs: [['したい かかりだけ', 'わけも 言うと、みんなに 分かって もらえます。'],
        ['いまの かかりの 名前', 'これから したい かかりを 言います。'],
        ['友だちが したい かかり', '自分が したい かかりを 言います。']],
      hint: '話し合いで 言いたい ことを 考えます。',
      explain: 'したい かかりと わけを 言えば、みんなに 分かって もらえます。' },
    { scene: '家の 人に 学校の ことを 話します。',
      ans: 'きょう 学校で した こと',
      wrongs: [['あしたの 時間わり', 'きょう 学校で した ことを 話します。'],
        ['きのう 家で した こと', '学校の 話では ありません。'],
        ['友だちの 家の ばしょ', 'きょう 学校で した ことを 話します。']],
      hint: '学校で あった ことを 考えます。',
      explain: 'きょう 学校で した ことを 話すと、家の 人に つたわります。' },
    { scene: '図書室の 人に、本を さがして もらいます。',
      ans: '読みたい 本の 名前',
      wrongs: [['読みたい 本の 色だけ', '色だけでは さがせません。本の 名前を 言います。'],
        ['自分の 名前だけ', '本の ことを 言わないと、さがせません。'],
        ['きのう 読んだ 本の 名前', 'これから 読みたい 本の 名前を 言います。']],
      hint: 'さがして ほしい 本の ことを 考えます。',
      explain: '読みたい 本の 名前を 言えば、さがして もらえます。' },
    { scene: '友だちに、紙ひこうきの 作り方を 教えます。',
      ans: '作る ものと、作る じゅんじょ',
      wrongs: [['作る ものだけ', 'じゅんじょも 言わないと、友だちが 作れません。'],
        ['自分の すきな 色', '作り方とは かんけいが ありません。'],
        ['きのう とばした 回数', '作り方では ありません。']],
      hint: '友だちが 作れるように、つたえる ことを 考えます。',
      explain: '作る ものと じゅんじょを 言えば、友だちも 作れます。' }
  ];
  /* 国11：聞きとりメモ（先生や友達の話を聞いてメモする） */
  var KIKU_MEMOS = [
    { who: '先生', text: 'あしたは 図書室で 本を かります。としょカードを もって 来て ください。時間は 2時間目です。',
      ans: 'あした 2時間目、としょカードを もって 図書室',
      wrongs: [['あした 3時間目、としょカードを もって 図書室', '時間は 2時間目でした。'],
        ['あした 2時間目、えんぴつを もって 教室', 'もって 行くのは としょカード、ばしょは 図書室です。'],
        ['きょう 2時間目、としょカードを もって 図書室', '日は あしたです。']],
      fill: ['あした □時間目に 図書室へ 行く', '2', ['1', '3', '4']],
      hint: 'いつ・どこへ・何を もって 行くかを 聞きます。',
      explain: 'あした 2時間目に、としょカードを もって 図書室へ 行きます。' },
    { who: '先生', text: '金曜日の 図工では、紙を 切って はります。のりと はさみを もって 来て ください。',
      ans: '金曜日の 図工、のりと はさみを もって 行く',
      wrongs: [['木曜日の 図工、のりと はさみを もって 行く', '曜日は 金曜日です。'],
        ['金曜日の 音楽、のりと はさみを もって 行く', '図工の 時間です。'],
        ['金曜日の 図工、クレヨンと ノートを もって 行く', 'もって 行くのは のりと はさみです。']],
      fill: ['□曜日の 図工に のりと はさみを もって 行く', '金', ['月', '水', '土']],
      hint: '曜日と、もって 行く ものを 聞きます。',
      explain: '金曜日の 図工に、のりと はさみを もって 行きます。' },
    { who: '友だち', text: '日曜日の 10時に、公園で サッカーを しよう。ボールを もって 来てね。',
      ans: '日曜日 10時、ボールを もって 公園',
      wrongs: [['土曜日 10時、ボールを もって 公園', '曜日は 日曜日です。'],
        ['日曜日 11時、ボールを もって 公園', '時間は 10時です。'],
        ['日曜日 10時、グローブを もって 学校', 'もって 行くのは ボール、ばしょは 公園です。']],
      fill: ['日曜日の □時に 公園で サッカーを する', '10', ['9', '11', '12']],
      hint: '曜日・時間・ばしょ・もって 行く ものを 聞きます。',
      explain: '日曜日の 10時に、ボールを もって 公園へ 行きます。' },
    { who: '先生', text: 'あしたから、きゅうしょく当番は 3はんです。エプロンと マスクを もって 来て ください。',
      ans: 'あしたから 3はん、エプロンと マスクを もって 行く',
      wrongs: [['あしたから 2はん、エプロンと マスクを もって 行く', '当番は 3はんです。'],
        ['きょうから 3はん、エプロンと マスクを もって 行く', 'あしたからです。'],
        ['あしたから 3はん、タオルと くつを もって 行く', 'もって 行くのは エプロンと マスクです。']],
      fill: ['きゅうしょく当番は □はん', '3', ['1', '2', '4']],
      hint: '何はんが 当番か、もって 行く ものを 聞きます。',
      explain: 'あしたから 3はんが 当番で、エプロンと マスクが いります。' },
    { who: 'パンやさん', text: 'パンは 朝の 5時から 作ります。1日に 100こ 作ります。',
      ans: '朝 5時から、1日に 100こ 作る',
      wrongs: [['朝 6時から、1日に 100こ 作る', '作りはじめるのは 5時です。'],
        ['朝 5時から、1日に 50こ 作る', '作る 数は 100こです。'],
        ['夜の 5時から、1日に 100こ 作る', '朝の 5時です。']],
      fill: ['パンは 朝の □時から 作る', '5', ['4', '6', '7']],
      hint: '時間と 数を 聞きます。',
      explain: 'パンは 朝の 5時から、1日に 100こ 作ります。' },
    { who: '先生', text: '遠足は 木曜日です。雨の ときは 金曜日に なります。おべんとうを もって 来て ください。',
      ans: '遠足は 木曜日、雨なら 金曜日、おべんとうを もって 行く',
      wrongs: [['遠足は 水曜日、雨なら 金曜日、おべんとうを もって 行く', '遠足は 木曜日です。'],
        ['遠足は 木曜日、雨なら 土曜日、おべんとうを もって 行く', '雨の ときは 金曜日です。'],
        ['遠足は 木曜日、雨でも 木曜日、おべんとうは いらない', '雨なら 金曜日で、おべんとうが いります。']],
      fill: ['遠足は □曜日、雨なら 金曜日', '木', ['火', '水', '土']],
      hint: '曜日と、雨の ときの ことを 聞きます。',
      explain: '遠足は 木曜日で、雨なら 金曜日に なります。' },
    { who: '友だち', text: 'うちの 犬の 名前は ポチです。3さいで、白い 犬です。',
      ans: '犬の 名前は ポチ、3さい、白い 犬',
      wrongs: [['犬の 名前は ハチ、3さい、白い 犬', '名前は ポチです。'],
        ['犬の 名前は ポチ、2さい、白い 犬', '3さいです。'],
        ['犬の 名前は ポチ、3さい、黒い 犬', '白い 犬です。']],
      fill: ['犬の 名前は ポチ、□さい', '3', ['2', '4', '5']],
      hint: '名前と 年を 聞きます。',
      explain: '犬の 名前は ポチで、3さいの 白い 犬です。' },
    { who: '先生', text: '火曜日に プールに 入ります。みずぎと タオルを もって 来て ください。',
      ans: '火曜日に プール、みずぎと タオルを もって 行く',
      wrongs: [['水曜日に プール、みずぎと タオルを もって 行く', '曜日は 火曜日です。'],
        ['火曜日に プール、みずぎだけ もって 行く', 'タオルも いります。'],
        ['火曜日に 図書室、みずぎと タオルを もって 行く', 'プールに 入ります。']],
      fill: ['□曜日に プールに 入る', '火', ['月', '木', '金']],
      hint: '曜日と、もって 行く ものを 聞きます。',
      explain: '火曜日に プールに 入るので、みずぎと タオルが いります。' }
  ];
  /* 国11：声の大きさ・速さ */
  var HANASU_VOICE = [
    { scene: 'クラスの みんなの 前で はっぴょうします。',
      ans: 'みんなに 聞こえる 大きさの 声で、ゆっくり 話す',
      wrongs: [['小さな 声で ぼそぼそ 話す', 'みんなに 聞こえません。'],
        ['はやく 一気に 話す', 'はやすぎると 聞きとれません。'],
        ['大きな 声で さけぶ', 'さけぶと 聞きとりにくく なります。']],
      hint: '聞く 人は クラスの みんなです。',
      explain: 'みんなに 聞こえる 大きさで、ゆっくり 話します。' },
    { scene: 'じゅぎょう中、となりの 友だちに 話します。',
      ans: 'となりの 人にだけ 聞こえる 小さな 声で 話す',
      wrongs: [['大きな 声で さけぶ', 'まわりの 人の じゃまに なります。'],
        ['みんなに 聞こえる 大きな 声で 話す', 'となりの 人にだけ 聞こえる 声が よいです。'],
        ['歌いながら 話す', 'じゅぎょう中は しずかに 話します。']],
      hint: '聞く 人は となりの 友だちだけです。',
      explain: 'となりの 人にだけ 聞こえる 小さな 声で 話します。' },
    { scene: '図書室で 友だちに 話します。',
      ans: '小さな 声で しずかに 話す',
      wrongs: [['大きな 声で 話す', '本を 読む 人の じゃまに なります。'],
        ['大きな 声で わらう', '図書室では しずかに します。'],
        ['はやく 大きな 声で 話す', '図書室では 小さな 声で 話します。']],
      hint: '図書室は 本を 読む ばしょです。',
      explain: '図書室では 小さな 声で しずかに 話します。' },
    { scene: '広い たいいくかんで、みんなに 話します。',
      ans: '大きな 声で はっきり 話す',
      wrongs: [['小さな 声で 話す', '広い ばしょでは 聞こえません。'],
        ['口を あけずに 話す', '声が 聞こえません。'],
        ['下を むいて 小さく 話す', 'みんなに 聞こえるように 話します。']],
      hint: '広い ばしょでは、声が とどきにくいです。',
      explain: '広い ばしょでは 大きな 声で はっきり 話します。' },
    { scene: 'お店の 人に しつもんを します。',
      ans: 'はっきり 聞こえる 声で、ゆっくり 話す',
      wrongs: [['小さな 声で ぼそぼそ 話す', 'お店の 人に 聞こえません。'],
        ['はやく 一気に 話す', 'はやすぎると 分かりません。'],
        ['大きな 声で さけぶ', 'さけぶと 聞きとりにくく なります。']],
      hint: 'あいてに 聞こえる 声を 考えます。',
      explain: 'はっきり 聞こえる 声で、ゆっくり 話します。' },
    { scene: '電話で 友だちの 家の 人と 話します。',
      ans: 'はじめに 名前を 言って、はっきり 話す',
      wrongs: [['名前を 言わずに 話しはじめる', 'だれか 分かりません。'],
        ['小さな 声で ぼそぼそ 話す', '電話では 聞こえません。'],
        ['はやく 一気に 話す', 'はやすぎると 分かりません。']],
      hint: '電話では 顔が 見えません。',
      explain: '電話では はじめに 名前を 言って、はっきり 話します。' },
    { scene: '校の にわの むこうに いる 友だちを よびます。',
      ans: '大きな 声で 名前を よぶ',
      wrongs: [['小さな 声で よぶ', 'むこうまで 聞こえません。'],
        ['口を うごかさずに よぶ', '声が 出ません。'],
        ['下を むいて よぶ', '声が とどきません。']],
      hint: '友だちは 遠くに います。',
      explain: '遠くの 人には 大きな 声で 名前を よびます。' },
    { scene: '朝、先生に あいさつを します。',
      ans: '元気な 声で「おはようございます」と 言う',
      wrongs: [['小さな 声で ぼそぼそ 言う', '先生に 聞こえません。'],
        ['下を むいて 言う', '先生の 顔を 見て 言います。'],
        ['何も 言わずに 通る', 'あいさつを します。']],
      hint: 'あいさつは あいてに とどく 声で 言います。',
      explain: '元気な 声で あいさつを します。' }
  ];
  /* 国11：話をつなぐ */
  var HANASU_TSUNAGU = [
    { scene: '「きのう、犬と 公園へ 行ったよ。」',
      ans: '「いいな。何を して あそんだの。」',
      wrongs: [['「わたしは きのう テレビを 見た。」', '自分の 話だけに なって います。'],
        ['「公園って 広いよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「ふーん。」', '話が つづきません。']],
      hint: '友だちの 話に つなげて、聞いて みます。',
      explain: 'しつもんを すると、話が つながります。' },
    { scene: '「あさがおの 花が さいたよ。」',
      ans: '「何色の 花が さいたの。」',
      wrongs: [['「わたしは パンを 食べた。」', '自分の 話だけに なって います。'],
        ['「あさがおは 夏の 花だよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「へえ。」', '話が つづきません。']],
      hint: '花の ことを もっと 聞いて みます。',
      explain: 'しつもんを すると、話が つながります。' },
    { scene: '「本を 読んだら、ねむく なった。」',
      ans: '「どんな 本を 読んだの。」',
      wrongs: [['「わたしは ジュースを のんだ。」', '自分の 話だけに なって います。'],
        ['「ねむい ときは ねると いいよ。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「そう。」', '話が つづきません。']],
      hint: '本の ことを もっと 聞いて みます。',
      explain: 'しつもんを すると、話が つながります。' },
    { scene: '「サッカーで ゴールを きめたよ。」',
      ans: '「すごいね。どうやって きめたの。」',
      wrongs: [['「わたしは ねこが すき。」', '自分の 話だけに なって います。'],
        ['「サッカーボールって まるいよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「ふーん。」', '話が つづきません。']],
      hint: 'サッカーの ことを もっと 聞いて みます。',
      explain: 'かんそうと しつもんを 言えば、話が つながります。' },
    { scene: '「おばあちゃんの 家で おもちを 食べた。」',
      ans: '「おいしかった？ 何こ 食べたの。」',
      wrongs: [['「わたしは 本を 読んだ。」', '自分の 話だけに なって います。'],
        ['「おもちは お正月に 食べるよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「へえ。」', '話が つづきません。']],
      hint: 'おもちの ことを もっと 聞いて みます。',
      explain: 'しつもんを すると、話が つながります。' },
    { scene: '「ピアノの れんしゅうが たいへん。」',
      ans: '「どの きょくを れんしゅうして いるの。」',
      wrongs: [['「わたしは 犬が すき。」', '自分の 話だけに なって います。'],
        ['「ピアノって 大きいよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「そう。」', '話が つづきません。']],
      hint: 'ピアノの ことを もっと 聞いて みます。',
      explain: 'しつもんを すると、話が つながります。' },
    { scene: '「雨で 遠足が 中止に なった。」',
      ans: '「ざんねんだね。いつに かわったの。」',
      wrongs: [['「わたしは パンが すき。」', '自分の 話だけに なって います。'],
        ['「雨の 日は かさが いるよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「ふーん。」', '話が つづきません。']],
      hint: '遠足の ことを もっと 聞いて みます。',
      explain: 'きもちと しつもんを 言えば、話が つながります。' },
    { scene: '「新しい くつを 買ったよ。」',
      ans: '「何色の くつなの。」',
      wrongs: [['「わたしは さかなが すき。」', '自分の 話だけに なって います。'],
        ['「くつは 毎日 はくよね。」', 'ことばは つながって いても、友だちの 話から はなれて しまいます。'],
        ['「へえ。」', '話が つづきません。']],
      hint: 'くつの ことを もっと 聞いて みます。',
      explain: 'しつもんを すると、話が つながります。' }
  ];
  /* 国11：自己チェック（チェックリストの□に入れる） */
  var HANASU_CHECKS = [
    { title: '話す 前の チェック', items: ['話す ことが きまって いる', 'じゅんじょが きまって いる'],
      ans: 'みんなに 聞こえる 声で 話す',
      wrongs: [['できるだけ はやく 話す', 'はやすぎると 聞きとれません。ゆっくり 話します。'],
        ['下を むいて 話す', '聞く 人の ほうを 見て 話します。'],
        ['小さな 声で ささやく', 'みんなに 聞こえる 声で 話します。']],
      hint: '話す ときの ことを たしかめます。',
      explain: '声の 大きさも、話す 前に たしかめます。' },
    { title: '聞く ときの チェック', items: ['話す 人を 見て いる', 'しずかに 聞いて いる'],
      ans: '大切な ことを メモする',
      wrongs: [['話の とちゅうで しゃべる', 'さいごまで しずかに 聞きます。'],
        ['聞いた ことを すぐ わすれる', 'メモを すると わすれません。'],
        ['分からなくても だまって いる', 'あとで しつもんしても よいです。']],
      hint: '聞いた ことを わすれないように します。',
      explain: '大切な ことを メモすると、わすれません。' },
    { title: '話し合いの チェック', items: ['友だちの 話を さいごまで 聞く', '自分の 考えを 言える'],
      ans: '友だちの 話に つなげて 話す',
      wrongs: [['自分の 考えだけ 言いつづける', '友だちの 話にも つなげます。'],
        ['友だちの 考えを わらう', 'どの 考えも 大切に 聞きます。'],
        ['だれも 話さない', 'みんなで 考えを 出し合います。']],
      hint: 'みんなで 話す ときの ことを たしかめます。',
      explain: '友だちの 話に つなげて 話すと、話し合いに なります。' },
    { title: 'しつもんの チェック', items: ['聞きたい ことが ある', '手を あげて まつ'],
      ans: '聞きたい ことを メモして いる',
      wrongs: [['友だちが 話して いる とちゅうで 聞く', '話が おわってから 聞きます。'],
        ['何を 聞くか きめないで 手を あげる', '聞きたい ことを きめて おきます。'],
        ['ほかの 人と 同じ ことを 聞く', 'まだ 出て いない ことを 聞きます。']],
      hint: '聞きたい ことを わすれないように します。',
      explain: '聞きたい ことを メモして おくと、わすれません。' },
    { title: 'はっぴょうの チェック', items: ['はじめの ことばが ある', 'つぎに 言う ことが ある'],
      ans: 'さいごの ことばが ある',
      wrongs: [['はじめの ことばを 2回 言う', '同じ ことを くりかえさなくて よいです。'],
        ['さいごは 何も 言わない', 'さいごの ことばで しめくくります。'],
        ['つぎに 言う ことを 先に 言う', 'じゅんじょを まもります。']],
      hint: 'はじめ・つぎ・さいごを たしかめます。',
      explain: 'さいごの ことばまで きめて おきます。' },
    { title: '電話の チェック', items: ['はっきり 話せる', 'ゆっくり 話せる'],
      ans: 'はじめに 名前を 言う',
      wrongs: [['名前は 言わない', '電話では 顔が 見えないので 名前を 言います。'],
        ['ようけんを さいごまで 言わない', 'ようけんを はっきり つたえます。'],
        ['大きな 声で さけぶ', 'ふつうの 声で はっきり 話します。']],
      hint: '電話では 顔が 見えません。',
      explain: '電話では はじめに 名前を 言います。' },
    { title: 'お店で 聞く チェック', items: ['あいさつが できる', 'はっきり 話せる'],
      ans: '聞きたい ことを きめて いる',
      wrongs: [['店の 人が いそがしい ときに 大声で よぶ', 'あいさつを して、じゅんばんを まちます。'],
        ['聞く ことを その場で 考える', '聞きたい ことを 先に きめます。'],
        ['聞いた ことを メモしない', 'メモを すると わすれません。']],
      hint: '聞きたい ことを 先に きめます。',
      explain: '聞きたい ことを きめて おくと、聞きやすく なります。' },
    { title: '友だちと 話す チェック', items: ['友だちの 話を 聞ける', 'しつもんが できる'],
      ans: 'あいての 目を 見て 話す',
      wrongs: [['よそを 見ながら 話す', 'あいてを 見て 話します。'],
        ['自分の 話だけを する', '友だちの 話も 聞きます。'],
        ['友だちの 話を とちゅうで とめる', 'さいごまで 聞きます。']],
      hint: 'あいてを 見て 話します。',
      explain: 'あいての 目を 見て 話すと、話が つたわります。' }
  ];
  var HANASU_RULES = [
    { q: '話す 前に、まず きめる ことは 何ですか。',
      choices: ['何に ついて 話すか', 'さいごの あいさつの ことば', '話す ときの 立つ ばしょ', '話す 時間の 長さ'],
      answer: 0, hint: '話す ことを 先に きめます。',
      explain: '話す 前に、何に ついて 話すかを きめます。',
      machigai: ['', 'あいさつは、話す ことが きまってから 考えます。', '立つ ばしょより 先に、話す ことを きめます。',
        '時間より 先に、何を 話すかを きめます。'] },
    { q: '話す ときの じゅんじょは、どれが よいですか。',
      choices: ['はじめに ― つぎに ― さいごに', 'さいごに ― はじめに ― つぎに',
        'つぎに ― さいごに ― はじめに', '思った じゅんに 話す'],
      answer: 0, hint: 'じゅんじょの ことばを 思い出して みよう。',
      explain: '「はじめに ― つぎに ― さいごに」の じゅんじょで 話します。',
      machigai: ['', 'さいごが 先では 分かりにくいです。',
        'はじめが さいごでは 分かりにくいです。', 'じゅんじょを きめて 話します。'] },
    { q: 'みんなの 前で 話す とき、声は どうしますか。',
      choices: ['みんなに 聞こえる 大きさで ゆっくり 話す', '小さな 声で ぼそぼそ 話す',
        'はやく 一気に 話す', '大きな 声で さけぶ'],
      answer: 0, hint: '聞く 人に とどく 声を 考えます。',
      explain: 'みんなに 聞こえる 大きさで、ゆっくり 話します。',
      machigai: ['', '小さな 声では 聞こえません。', 'はやすぎると 聞きとれません。',
        'さけぶと 聞きとりにくく なります。'] },
    { q: '人の 話を 聞く とき、よい ようすは どれですか。',
      choices: ['話す 人を 見て、しずかに 聞く', 'よそを 見て 聞く',
        '友だちと 話しながら 聞く', '手あそびを しながら 聞く'],
      answer: 0, hint: 'よく 聞く ようすを 考えます。',
      explain: '話す 人を 見て、しずかに 聞きます。',
      machigai: ['', 'よそを 見ると 聞きのがします。', '話しながらでは 聞けません。',
        '手あそびを すると、話を 聞きのがします。'] },
    { q: '聞きとりメモには、どう 書きますか。',
      choices: ['大切な ことを みじかく 書く', '聞いた ことを ぜんぶ 書く',
        '絵だけを かく', '何も 書かない'],
      answer: 0, hint: 'メモは みじかく 書きます。',
      explain: 'メモには 大切な ことを みじかく 書きます。',
      machigai: ['', 'ぜんぶ 書くと まにあいません。', '絵だけでは 分かりません。',
        '書かないと わすれて しまいます。'] },
    { q: '友だちの 話に つなげて 話すには、どうしますか。',
      choices: ['友だちの 話の ことを 聞いたり、思った ことを 言ったり する',
        '自分の 話だけを する', '何も 言わない', 'ちがう 話を はじめる'],
      answer: 0, hint: '友だちの 話を 聞いて から 話します。',
      explain: 'しつもんや 思った ことを 言えば、話が つながります。',
      machigai: ['', '自分の 話だけでは つながりません。', '何も 言わないと 話が とまります。',
        'ちがう 話では つながりません。'] },
    { q: '話が 分からない ときは、どうしますか。',
      choices: ['しつもんを して 聞く', '分かった ふりを する',
        'あとで 自分で そうぞうする', 'となりの 友だちに 小声で 聞く'],
      answer: 0, hint: '分からない ときは 聞いて みます。',
      explain: '分からない ときは、しつもんを して 聞きます。',
      machigai: ['', '分かった ふりを すると、そのままに なります。',
        'そうぞうでは、まちがえて おぼえる ことが あります。', '話して いる 人に しつもんを します。'] },
    { q: '話し合いで 大切な ことは、どれですか。',
      choices: ['友だちの 話を さいごまで 聞いて、自分の 考えを 言う',
        '大きな 声で 自分の 考えだけを 言う', '友だちの 話を 聞かない',
        '何も 言わない'],
      answer: 0, hint: 'みんなで 話す ときの ことを 考えます。',
      explain: '友だちの 話を 聞いて、自分の 考えも 言います。',
      machigai: ['', '自分の 考えだけでは 話し合いに なりません。',
        '聞かないと 話し合いに なりません。', '何も 言わないと 考えが つたわりません。'] }
  ];
  function makeKokugo11(rng, level, mode) {
    var kinds = ['hanasu-order', 'hanasu-topic'];
    if (level >= 1) kinds.push('kiku-memo', 'hanasu-voice');
    if (level >= 2) kinds.push('hanasu-tsunagu', 'hanasu-check');
    if (level >= 3) kinds.push('hanasu-rule');
    var kind = rng.pick(kinds);

    if (kind === 'hanasu-order') {
      return orderQuestion(rng, HANASU_TALKS, kind,
        function (s) { return s.title + 'の メモ'; },
        function (s, form) {
          return form === 'order'
            ? '「' + s.title + '」の メモを、話す じゅんじょに ならべた ものは、どれですか。'
            : '「' + s.title + '」の メモで、「' + form + '」に 言うのは、どれですか。';
        });
    }
    if (kind === 'hanasu-topic') {
      return sceneQuestion(rng, HANASU_TOPICS, kind,
        function (x) { return x.scene + 'メモに 書く ことは、どれですか。'; },
        function (x) { return { type: 'blocks', text: x.scene }; });
    }
    if (kind === 'kiku-memo') {
      var i = rng.int(KIKU_MEMOS.length), x = KIKU_MEMOS[i];
      if (rng.int(2) === 0) {
        var cs = choiceSet(rng, x.ans, x.wrongs.map(function (w) {
          return { w: w[0], msg: w[1] };
        }));
        return {
          text: x.who + 'の 話を 聞いて、メモに 書く ことは、どれですか。',
          visual: { type: 'blocks', text: '「' + x.text + '」' },
          choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
          hint: x.hint, explain: x.explain,
          check: { kind: kind, index: i, form: 'memo', ans: x.ans }
        };
      }
      var cs2 = choiceSet(rng, x.fill[1], x.fill[2].map(function (w) {
        return { w: w, msg: '話の 中では、ちがう 数や 曜日でした。よく 聞いて みます。' };
      }));
      return {
        text: x.who + 'の 話を 聞いて、メモの □に 入る ものは、どれですか。',
        visual: { type: 'memo', title: '聞きとりメモ',
                  cards: [{ label: '話', text: '「' + x.text + '」' },
                          { label: 'メモ', text: x.fill[0] }] },
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: x.hint, explain: x.explain,
        check: { kind: kind, index: i, form: 'fill', ans: x.fill[1],
                 shown: x.fill[0] }
      };
    }
    if (kind === 'hanasu-voice') {
      return sceneQuestion(rng, HANASU_VOICE, kind,
        function (x) { return x.scene + '声は どうしますか。'; },
        function (x) { return { type: 'blocks', text: x.scene }; });
    }
    if (kind === 'hanasu-tsunagu') {
      return sceneQuestion(rng, HANASU_TSUNAGU, kind,
        function () { return '友だちの 話に つなげる へんじは、どれですか。'; },
        function (x) {
          return { type: 'memo', title: '友だちとの 話',
                   cards: [{ label: '友だち', text: x.scene }] };
        });
    }
    if (kind === 'hanasu-check') {
      return checkQuestion(rng, HANASU_CHECKS, kind,
        function (x) {
          return '自分で たしかめる チェックリストです。□に 入れる ものは、どれですか。';
        });
    }
    return ruleQuestion(rng, HANASU_RULES, kind);
  }

  /* 国12：書くことを見つける */
  var KAKU_FINDS = [
    { scene: 'かんさつした ことを 書きます。',
      ans: 'あさがおの はっぱの 大きさと 色',
      wrongs: [['あさがおが すきか きらいか', 'すき・きらいは かんさつした ことでは ありません。見て 分かった ことを 書きます。'],
        ['あさがおの たねを 買った 店', 'かんさつして 分かった ことでは ありません。'],
        ['図かんに 書いて あった こと だけ', '自分の 目で 見た ことを 書きます。']],
      hint: '見て 分かった ことを 書きます。',
      explain: 'はっぱの 大きさや 色を 書くと、かんさつした ことが つたわります。' },
    { scene: '日記を 書きます。',
      ans: 'きょう 公園で あそんだ ことと 思った こと',
      wrongs: [['あしたの よてい だけ', '日記には その日に した ことを 書きます。'],
        ['公園で あそんだ ことだけ', '思った ことも 書くと、日記に なります。'],
        ['友だちが きのう した こと', '自分の 1日の ことを 書きます。']],
      hint: '自分の 1日の ことを 書きます。',
      explain: 'した ことと 思った ことを 書くと、日記に なります。' },
    { scene: '先生に 手紙を 書きます。',
      ans: 'ありがとうの きもちと、その わけ',
      wrongs: [['「ありがとう」の ことばだけ', 'わけも 書くと、きもちが よく つたわります。'],
        ['自分の すきな 食べもの', '先生に つたえたい ことでは ありません。'],
        ['きのうの 天気だけ', 'ありがとうの きもちを つたえます。']],
      hint: 'あいてに つたえたい きもちを 考えます。',
      explain: 'ありがとうの きもちと わけを 書くと、つたわります。' },
    { scene: 'ものがたりを 書きます。',
      ans: 'ねこが 海へ 行く お話',
      wrongs: [['ねこの からだの しくみ', 'それは せつめいです。ものがたりでは ありません。'],
        ['きょう 学校で した こと', 'それは 日記です。ものがたりでは ありません。'],
        ['時計の 見方の こと', 'それは せつめいです。ものがたりでは ありません。']],
      hint: 'だれが 何を する お話かを 考えます。',
      explain: 'ねこが 海へ 行く お話を 書けば、ものがたりに なります。' },
    { scene: 'しらべた ことを ほうこくに 書きます。',
      ans: 'しらべた ことと、分かった こと',
      wrongs: [['しらべた ことだけ', '分かった ことも 書くと、ほうこくに なります。'],
        ['しらべる 前に そうぞうした ことだけ', 'しらべて 分かった ことを 書きます。'],
        ['しらべるのが すきな わけ', 'しらべて 分かった ことを 書きます。']],
      hint: 'しらべて 分かった ことを 書きます。',
      explain: 'しらべた ことと 分かった ことを 書くと、ほうこくに なります。' },
    { scene: 'すきな 本の しょうかい文を 書きます。',
      ans: '本の 名前と すきな ところ',
      wrongs: [['本の 名前だけ', 'すきな ところも 書くと、読みたく なります。'],
        ['本の ねだん', '本の よさを つたえる ことでは ありません。'],
        ['本を 読んだ ばしょ', '本の よさを つたえる ことでは ありません。']],
      hint: '本の ことを 書きます。',
      explain: '本の 名前と すきな ところを 書くと、しょうかいに なります。' },
    { scene: '本を 読んだ かんそうを 書きます。',
      ans: '本を 読んで 思った こと',
      wrongs: [['本の ページの 数だけ', '思った ことを 書きます。'],
        ['本の はじめの 文を そのまま', 'うつすのでは なく、自分が 思った ことを 書きます。'],
        ['本を かりた 日', '本の かんそうでは ありません。']],
      hint: '読んで 思った ことを 書きます。',
      explain: '思った ことを 書くと、かんそう文に なります。' },
    { scene: 'クラスの みんなに お知らせを 書きます。',
      ans: 'あしたの もちもの',
      wrongs: [['きのう わすれた もの', 'これから みんなに 知って ほしい ことを 書きます。'],
        ['自分の すきな もちもの', 'みんなに ひつような ことを 書きます。'],
        ['あしたの 天気だけ', 'もちものを 書かないと、こまります。']],
      hint: 'みんなに 知って ほしい ことを 書きます。',
      explain: 'あしたの もちものを 書くと、お知らせに なります。' }
  ];
  /* 国12：順序の構成（はじめ・つぎ・さいご） */
  var KAKU_ORDERS = [
    { title: 'あさがおの かんさつ文',
      parts: ['たねを まいた', 'めが 出た', '花が さいた'],
      extra: 'ひまわりの せが のびた' },
    { title: '公園の 日記',
      parts: ['公園へ 行った', 'ブランコに のった', 'たのしかった'],
      extra: 'あしたの よてい' },
    { title: '先生への 手紙',
      parts: ['あいさつ', 'つたえたい こと', 'おわりの ことば'],
      extra: '友だちへの へんじ' },
    { title: 'ねこの ものがたり',
      parts: ['ねこが 家を 出た', '海で さかなに 会った', '家へ 帰った'],
      extra: 'ねこの からだの しくみ' },
    { title: 'しらべた ことの ほうこく',
      parts: ['しらべた こと', '分かった こと', '思った こと'],
      extra: 'となりの 人が しらべた こと' },
    { title: '紙ひこうきの 作り方',
      parts: ['紙を 切る', 'のりで はる', '色を ぬる'],
      extra: 'すきな 紙の 色' },
    { title: '遠足の 日記',
      parts: ['バスに のった', 'どうぶつを 見た', 'おべんとうを 食べた'],
      extra: 'つぎの 遠足の よてい' },
    { title: 'あさがおの せわの 文',
      parts: ['水を やった', 'つるが のびた', '花が さいた'],
      extra: 'あさがおの たねを 買った 店' },
    { title: '本の しょうかい文',
      parts: ['本の 名前', 'すきな ところ', '読んで ほしい わけ'],
      extra: '本の ねだん' },
    { title: '海の 日記',
      parts: ['海へ 行った', 'すなで 山を 作った', '夕方に 帰った'],
      extra: 'あしたの 天気' }
  ];
  /* 国12：型メモ（チェックリストの□に入れる） */
  var KAKU_MEMOS = [
    { title: 'かんさつメモ', items: ['見た 日', '大きさや 色'],
      ans: '思った こと',
      wrongs: [['だれに 書くか', 'それは 手紙の メモに 書く ことです。'],
        ['作る じゅんじょ', 'それは 作り方の メモに 書く ことです。'],
        ['お話に 出てくる 人', 'それは ものがたりの メモに 書く ことです。']],
      hint: '見た ことと 思った ことを メモします。',
      explain: 'かんさつメモには 思った ことも 書きます。' },
    { title: '日記の メモ', items: ['いつ', 'どこで'],
      ans: '何を したか',
      wrongs: [['だれに 書くか', 'それは 手紙の メモに 書く ことです。'],
        ['よういする もの', 'それは 作り方の メモに 書く ことです。'],
        ['しらべた 本の 名前', 'それは ほうこくの メモに 書く ことです。']],
      hint: '自分の 1日の ことを メモします。',
      explain: '日記の メモには 何を したかを 書きます。' },
    { title: '手紙の メモ', items: ['だれに', 'あいさつ'],
      ans: 'つたえたい こと',
      wrongs: [['作る じゅんじょ', 'それは 作り方の メモに 書く ことです。'],
        ['しらべた 本の 名前', 'それは ほうこくの メモに 書く ことです。'],
        ['お話に 出てくる 人', 'それは ものがたりの メモに 書く ことです。']],
      hint: 'あいてに つたえる ことを メモします。',
      explain: '手紙の メモには つたえたい ことを 書きます。' },
    { title: 'ものがたりの メモ', items: ['だれが', 'どこで'],
      ans: '何が おこったか',
      wrongs: [['だれに 書くか', 'それは 手紙の メモに 書く ことです。'],
        ['作る じゅんじょ', 'それは 作り方の メモに 書く ことです。'],
        ['しらべた 本の 名前', 'それは ほうこくの メモに 書く ことです。']],
      hint: 'お話の できごとを メモします。',
      explain: 'ものがたりの メモには 何が おこったかを 書きます。' },
    { title: 'ほうこくの メモ', items: ['しらべた こと'],
      ans: '分かった こと',
      wrongs: [['だれに 書くか', 'それは 手紙の メモに 書く ことです。'],
        ['お話に 出てくる 人', 'それは ものがたりの メモに 書く ことです。'],
        ['よういする もの', 'それは 作り方の メモに 書く ことです。']],
      hint: 'しらべて 分かった ことを メモします。',
      explain: 'ほうこくの メモには 分かった ことを 書きます。' },
    { title: 'しょうかいの メモ', items: ['本の 名前'],
      ans: 'すきな ところ',
      wrongs: [['作る じゅんじょ', 'それは 作り方の メモに 書く ことです。'],
        ['見た 日', 'それは かんさつメモに 書く ことです。'],
        ['だれに 書くか', 'それは 手紙の メモに 書く ことです。']],
      hint: '本の ことを メモします。',
      explain: 'しょうかいの メモには すきな ところを 書きます。' },
    { title: 'かんそうの メモ', items: ['読んだ 本'],
      ans: '思った こと',
      wrongs: [['本の ページの 数だけ', '思った ことを メモします。'],
        ['作る じゅんじょ', 'それは 作り方の メモに 書く ことです。'],
        ['見た 日', 'それは かんさつメモに 書く ことです。']],
      hint: '読んで 思った ことを メモします。',
      explain: 'かんそうの メモには 思った ことを 書きます。' },
    { title: '作り方の メモ', items: ['作る もの', 'よういする もの'],
      ans: '作る じゅんじょ',
      wrongs: [['だれに 書くか', 'それは 手紙の メモに 書く ことです。'],
        ['お話に 出てくる 人', 'それは ものがたりの メモに 書く ことです。'],
        ['しらべた 本の 名前', 'それは ほうこくの メモに 書く ことです。']],
      hint: '作る ときの ことを メモします。',
      explain: '作り方の メモには 作る じゅんじょを 書きます。' }
  ];
  /* 国12：読み返して直す（正しく直した文を選ぶ） */
  var KAKU_FIXES = [
    { wrong: 'わたしは 公園に 行きました、たのしかったです。',
      ans: 'わたしは 公園に 行きました。たのしかったです。',
      wrongs: [['わたしは 公園に 行きましたたのしかったです。', '文の きれ目が ありません。'],
        ['わたしは 公園に 行きました、たのしかったです', '文の おわりに「。」が ありません。'],
        ['わたしは 公園に 行きました。たのしかったです、', 'さいごは「。」です。']],
      note: '文の おわりは「。」で くぎります。' },
    { wrong: 'ぼくは 本を 読みました きのう。',
      ans: 'きのう、ぼくは 本を 読みました。',
      wrongs: [['ぼくは きのう 本を 読みました きのう。', '「きのう」が 2つ あります。'],
        ['本を ぼくは 読みました きのう。', 'ことばの じゅんじょが おかしいです。'],
        ['きのう ぼくは 本を 読みました きのう。', '「きのう」が 2つ あります。']],
      note: '「いつ」の ことばは 文の はじめに 書くと 分かりやすいです。' },
    { wrong: 'たろうが おはようと 言いました。',
      ans: 'たろうが「おはよう」と 言いました。',
      wrongs: [['たろうが おはよう」と 言いました。', 'はじめの かぎが ありません。'],
        ['たろうが「おはようと 言いました。', 'おわりの かぎが ありません。'],
        ['「たろうが おはよう」と 言いました。', 'かぎの 中は 話した ことばだけです。']],
      note: '話した ことばは かぎ「」で かこみます。' },
    { wrong: 'わたしは 学校で 行きました。',
      ans: 'わたしは 学校へ 行きました。',
      wrongs: [['わたしは 学校を 行きました。', '「を」では 文が おかしいです。'],
        ['わたしは 学校に 行きましたで。', '文の おわりが おかしいです。'],
        ['わたしは 学校へ 行きましたで。', '文の おわりが おかしいです。']],
      note: '行く ばしょには「へ」を つかいます。' },
    { wrong: 'あさがおが さいた',
      ans: 'あさがおが さいた。',
      wrongs: [['あさがおが さいた、', '文の おわりは「。」です。'],
        ['あさがおが さいた「', '文の おわりは「。」です。'],
        ['あさがおが さいた」', '文の おわりは「。」です。']],
      note: '文の おわりには「。」を 書きます。' },
    { wrong: 'がくこうへ 行きました。',
      ans: 'がっこうへ 行きました。',
      wrongs: [['がつこうへ 行きました。', '小さい「っ」です。'],
        ['がっこへ 行きました。', '「う」が ありません。'],
        ['かっこうへ 行きました。', '「が」です。']],
      note: 'つまる 音は 小さい「っ」で 書きます。' },
    { wrong: 'わたしの すきな 食べものは りんごを 食べます。',
      ans: 'わたしの すきな 食べものは りんごです。',
      wrongs: [['わたしの すきな 食べものは りんごを です。', '文が おかしいです。'],
        ['わたしは すきな 食べものは りんごです。', '文が おかしいです。'],
        ['わたしの すきな 食べものは りんごを 食べました。', '文が おかしいです。']],
      note: '文の はじめと おわりを 合わせます。' },
    { wrong: 'おとおさんが 来ました。',
      ans: 'おとうさんが 来ました。',
      wrongs: [['おとさんが 来ました。', 'のばす 音の「う」が ありません。'],
        ['おとうざんが 来ました。', '「さ」です。'],
        ['おとうさんが きました来。', 'ことばの じゅんじょが おかしいです。']],
      note: 'のばす 音は「う」で 書きます。' },
    { wrong: 'でんしやに のりました。',
      ans: 'でんしゃに のりました。',
      wrongs: [['でんしやに のりましだ。', '小さい「ゃ」と「た」です。'],
        ['てんしゃに のりました。', '「で」です。'],
        ['でんしゃに のりましたか。', '文の おわりが かわって います。']],
      note: '小さい「ゃ」で 書きます。' },
    { wrong: 'ねこは さかなに 食べました。',
      ans: 'ねこは さかなを 食べました。',
      wrongs: [['ねこは さかなが 食べました。', '「が」では 文が おかしいです。'],
        ['ねこは さかなへ 食べました。', '「へ」では 文が おかしいです。'],
        ['ねこは さかなを 食べましたで。', '文の おわりが おかしいです。']],
      note: '食べる ものには「を」を つかいます。' }
  ];
  /* 国12：読み返しチェック（自己チェック） */
  var KAKU_CHECKS = [
    { title: '文の よみかえしチェック', items: ['文の おわりに「。」が ある', '字が 読める'],
      ans: 'まちがえた 字が ないか',
      wrongs: [['字の 大きさが ぜんぶ 同じか', '字の 大きさより、まちがいが ないかを たしかめます。'],
        ['ページの いちばん 下まで 書いたか', '長さより、正しく 書けて いるかを たしかめます。'],
        ['色えんぴつで 書いたか', '書く 道ぐの チェックでは ありません。']],
      hint: '書いた 文を 見直します。',
      explain: 'まちがえた 字が ないか たしかめます。' },
    { title: '手紙の よみかえしチェック', items: ['あいさつが 書いて ある', 'つたえたい ことが 書いて ある'],
      ans: 'あいての 名前が 書いて ある',
      wrongs: [['自分の すきな 食べものが 書いて ある', '手紙に かならず 書く ことでは ありません。'],
        ['ふうとうの 色を きめた', '手紙の 文の チェックでは ありません。'],
        ['字を 小さく 書いた', '読みやすい 大きさで 書きます。']],
      hint: '手紙に 書く ことを たしかめます。',
      explain: 'あいての 名前が あるか たしかめます。' },
    { title: 'かんさつ文の チェック', items: ['見た 日が 書いて ある', '大きさや 色が 書いて ある'],
      ans: '思った ことが 書いて ある',
      wrongs: [['図かんの 文を うつして ある', '自分で 見た ことを 書きます。'],
        ['あさがおが すきだと だけ 書いて ある', '見た ことと 思った ことを 書きます。'],
        ['友だちの かんさつが 書いて ある', '自分が かんさつした ことを 書きます。']],
      hint: 'かんさつした ことを たしかめます。',
      explain: '思った ことが あるか たしかめます。' },
    { title: 'ものがたりの チェック', items: ['だれが 出て くるか 書いて ある', 'できごとが 書いて ある'],
      ans: 'はじめと おわりが ある',
      wrongs: [['書いた 日が 書いて ある', 'それは 日記の チェックです。'],
        ['しらべた 本の 名前が 書いて ある', 'それは ほうこくの チェックです。'],
        ['あいての 名前が 書いて ある', 'それは 手紙の チェックです。']],
      hint: 'お話の くみ立てを たしかめます。',
      explain: 'はじめと おわりが あるか たしかめます。' },
    { title: '日記の チェック', items: ['いつ・どこでが 書いて ある', 'した ことが 書いて ある'],
      ans: '思った ことが 書いて ある',
      wrongs: [['あいての 名前が 書いて ある', 'それは 手紙の チェックです。'],
        ['作る じゅんじょが 書いて ある', 'それは 作り方の チェックです。'],
        ['しらべた 本の 名前が 書いて ある', 'それは ほうこくの チェックです。']],
      hint: '日記に 書く ことを たしかめます。',
      explain: '思った ことが あるか たしかめます。' },
    { title: '友だちの 文を 読む チェック', items: ['友だちの 文を 読んだ', 'よい ところを 見つけた'],
      ans: 'よかった ところを つたえる',
      wrongs: [['まちがいを 大きな 声で 言う', 'よい ところを つたえます。'],
        ['自分の 文と くらべて じまんする', 'よい ところを つたえます。'],
        ['読まずに かえす', 'よく 読んで、よい ところを つたえます。']],
      hint: '読んだ かんそうを つたえます。',
      explain: 'よかった ところを つたえると、友だちも うれしいです。' },
    { title: '原こう用紙の チェック', items: ['1マスに 1字 書いて ある', 'だい名が 1行目に ある'],
      ans: 'だんらくの はじめは 1マス 空いて いる',
      wrongs: [['だい名を 3行目に 書いた', 'だい名は 1行目です。'],
        ['「。」を 行の はじめの マスに 書いた', '行の はじめに「。」は 書きません。'],
        ['1マスに 2字 書いた', '1マスに 1字です。']],
      hint: '原こう用紙の きまりを たしかめます。',
      explain: 'だんらくの はじめは 1マス 空けます。' },
    { title: 'しょうかい文の チェック', items: ['本の 名前が 書いて ある'],
      ans: 'すきな ところが 書いて ある',
      wrongs: [['本の ねだんが 書いて ある', 'しょうかい文に かならず 書く ことでは ありません。'],
        ['お話の おわりが ぜんぶ 書いて ある', 'おわりを 書くと、読む たのしみが なくなります。'],
        ['本を かりた 日が 書いて ある', 'しょうかい文に 書く ことでは ありません。']],
      hint: 'しょうかいする ことを たしかめます。',
      explain: 'すきな ところが あるか たしかめます。' }
  ];
  /* 国12：原こう用紙（たて書き。右の行から書く。
     colsは右から左の順で、各行は上から下のマス。
     ''は空きマス、2字のマスは行のはじめに来る「。」を
     前の字と同じマスに入れた形） */
  var GENKOU_EXAMPLE = [
    ['', '', 'あ', 'さ', 'が', 'お', '', ''],
    ['', '', '', '', '', 'は', 'な', ''],
    ['', 'あ', 'さ', 'が', 'お', 'の', '花', 'が'],
    ['さ', 'き', 'ま', 'し', 'た', '。', '', ''],
    ['', '水', 'を', 'や', 'る', 'と', '大', 'き'],
    ['く', 'な', 'り', 'ま', 'し', 'た', '。', '']
  ];
  var GENKOU_SENTENCES = [
    'きょうは、いい天気です。',
    'がっこうへ行きました。',
    '「おはよう」と言いました。',
    'あさがおがさいたよ。',
    'ねこがさかなを食べた。',
    'きしゃがはしります。'
  ];
  function genkouCols(text, rows) {
    var chars = text.replace(/ /g, '').split('');
    var cols = [];
    for (var i = 0; i < chars.length; i += rows) {
      var col = chars.slice(i, i + rows);
      while (col.length < rows) col.push('');
      cols.push(col);
    }
    return cols;
  }
  var GENKOU_RULES_Q = [
    { form: 'kutouten', text: 'きょうは、いい天気です。',
      q: '原こう用紙で、「、」や「。」は どう 書きますか。',
      ans: '1マスに 1つ 書く',
      wrongs: [['字と 同じ マスに 書く', '行の はじめに 来る ときだけ、前の 字と 同じ マスに 入れます。'],
        ['書かない', '「、」や「。」も 書きます。'],
        ['大きく 書く', 'マスの 中に 小さく 書きます。']],
      hint: '図の マスを 見て みよう。',
      explain: '「、」や「。」も 1マスに 1つ 書きます。' },
    { form: 'small', text: 'がっこうへ行きました。',
      q: '原こう用紙で、小さい「っ」は どう 書きますか。',
      ans: '小さい 字も 1マスに 1つ 書く',
      wrongs: [['前の 字と 同じ マスに 書く', '小さい 字も 1マス つかいます。'],
        ['大きく 書く', '小さい 字は 小さく 書きます。'],
        ['書かない', '小さい 字も 書きます。']],
      hint: '図の「っ」の マスを 見て みよう。',
      explain: '小さい 字も 1マスに 1つ 書きます。' },
    { form: 'kagi', text: '「おはよう」と言いました。',
      q: '原こう用紙で、かぎ「」は どう 書きますか。',
      ans: 'かぎも 1マスに 1つ 書く',
      wrongs: [['ことばと 同じ マスに 書く', 'かぎも 1マス つかいます。'],
        ['書かない', 'かぎも 書きます。'],
        ['大きく 書く', 'マスの 中に 書きます。']],
      hint: '図の かぎの マスを 見て みよう。',
      explain: 'かぎも 1マスに 1つ 書きます。' },
    { form: 'gyoutou', text: null,
      q: '行の はじめに「。」が 来そうな ときは、どうしますか。',
      ans: '前の 行の さいごの 字と 同じ マスに 入れる',
      wrongs: [['行の はじめの マスに 書く', '行の はじめに「。」は 書きません。'],
        ['「。」を 書かない', '「。」は 書きます。'],
        ['つぎの 行の まん中に 書く', '前の 字と 同じ マスに 入れます。']],
      hint: '行の はじめに「。」は 来ません。',
      explain: '前の 行の さいごの 字と 同じ マスに「。」を 入れます。' }
  ];
  var KAKU_RULES = [
    { q: '書く 前に、まず することは 何ですか。',
      choices: ['書く ことを 見つけて、メモを 作る', 'すぐに 原こう用紙に 書きはじめる',
        'さいごの 文から 書く', 'だい名だけ 書いて おわる'],
      answer: 0, hint: '書く ことを 先に きめます。',
      explain: '書く ことを 見つけて、メモを 作ってから 書きます。',
      machigai: ['', '書く ことを きめないと、とちゅうで こまります。', 'はじめから じゅんに 書きます。',
        'だい名の あとに 文を 書きます。'] },
    { q: '文を 書く ときの じゅんじょは、どれが よいですか。',
      choices: ['はじめ ― つぎ ― さいご', 'さいご ― はじめ ― つぎ',
        'つぎ ― さいご ― はじめ', '思った じゅんに 書く'],
      answer: 0, hint: 'じゅんじょを 考えて 書きます。',
      explain: '「はじめ ― つぎ ― さいご」の じゅんじょで 書きます。',
      machigai: ['', 'さいごが 先では 分かりにくいです。',
        'はじめが さいごでは 分かりにくいです。', 'じゅんじょを 考えて 書きます。'] },
    { q: '文を 書いた あとは、何を しますか。',
      choices: ['よみかえして、まちがいを 直す', 'すぐに すてる',
        '読まずに しまう', '絵だけを かく'],
      answer: 0, hint: '書いた 文を 見直します。',
      explain: 'よみかえして、まちがいが あれば 直します。',
      machigai: ['', 'すてては いけません。', '読まずに しまうと まちがいに 気が つきません。',
        '絵だけでは 文に なりません。'] },
    { q: '原こう用紙の 1マスには、何字 書きますか。',
      choices: ['1字', '2字', '3字', '何字でも よい'],
      answer: 0, hint: 'マス目に 書く きまりを 思い出して みよう。',
      explain: '原こう用紙は 1マスに 1字 書きます。' ,
      machigai: ['', '2字では ありません。', '3字では ありません。',
        '1マスに 1字です。'] },
    { q: 'だんらくの はじめは、どう 書きますか。',
      choices: ['1マス 空けて 書きはじめる', 'マスの 外に 書く',
        '大きく 書く', '色を かえて 書く'],
      answer: 0, hint: 'だんらくの きまりを 思い出して みよう。',
      explain: 'だんらくの はじめは 1マス 空けて 書きはじめます。',
      machigai: ['', 'マスの 中に 書きます。', '字の 大きさは かえません。',
        '色は かえません。'] },
    { q: '原こう用紙で、だい名は どの 行に 書きますか。',
      choices: ['1行目（右はし）', '2行目', 'さいごの 行', 'まん中の 行'],
      answer: 0, hint: '右の 行から 書きます。',
      explain: 'だい名は 1行目（右はし）に 書きます。',
      machigai: ['', '2行目は 名前の 行です。', 'さいごの 行では ありません。',
        'まん中の 行では ありません。'] },
    { q: '原こう用紙で、名前は どこに 書きますか。',
      choices: ['2行目の 下の方', '1行目の 上の方', 'さいごの 行の 上の方', 'マスの 外'],
      answer: 0, hint: 'だい名の つぎの 行です。',
      explain: '名前は 2行目の 下の方に 書きます。',
      machigai: ['', '1行目は だい名の 行です。', 'さいごの 行では ありません。',
        'マスの 中に 書きます。'] },
    { q: '友だちの 文を 読んだら、どうしますか。',
      choices: ['よかった ところを つたえる', '何も 言わない',
        'わらう', 'すぐに すてる'],
      answer: 0, hint: '読んだ かんそうを つたえます。',
      explain: 'よかった ところを つたえると、友だちも うれしいです。',
      machigai: ['', '何も 言わないと つたわりません。', 'わらっては いけません。',
        'すてては いけません。'] }
  ];
  function makeKokugo12(rng, level, mode) {
    var kinds = ['kaku-find', 'kaku-order'];
    if (level >= 1) kinds.push('kaku-memo', 'genkou');
    if (level >= 2) kinds.push('kaku-fix', 'kaku-check');
    if (level >= 3) kinds.push('kaku-rule');
    var kind = rng.pick(kinds);

    if (kind === 'kaku-find') {
      return sceneQuestion(rng, KAKU_FINDS, kind,
        function (x) { return x.scene + '書く ことは、どれですか。'; },
        function (x) { return { type: 'blocks', text: x.scene }; });
    }
    if (kind === 'kaku-order') {
      return orderQuestion(rng, KAKU_ORDERS, kind,
        function (s) { return s.title + 'の メモ'; },
        function (s, form) {
          return form === 'order'
            ? '「' + s.title + '」の メモを、書く じゅんじょに ならべた ものは、どれですか。'
            : '「' + s.title + '」の メモで、「' + form + '」に 書くのは、どれですか。';
        }, '書く');
    }
    if (kind === 'kaku-memo') {
      return checkQuestion(rng, KAKU_MEMOS, kind,
        function () { return 'メモです。□に 入れる ものは、どれですか。'; });
    }
    if (kind === 'genkou') {
      var form = rng.pick(['place', 'blank', 'count', 'rule']);
      if (form === 'place') {
        var col = rng.int(3);
        var names = ['だい名', '名前', '本文'];
        var cs = choiceSet(rng, names[col],
          names.filter(function (_, j) { return j !== col; }).map(function (w) {
            return { w: w, msg: '色の ついた 行は「' + names[col] + '」の 行です。' };
          }).concat([{ w: '絵', msg: '原こう用紙には 文を 書きます。' }]));
        return {
          text: '原こう用紙です。色の ついた 行に 書くのは、何ですか。',
          visual: { type: 'genkou', cols: GENKOU_EXAMPLE, markCol: col,
                    labels: true, caption: '右の 行から 書きます' },
          choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
          hint: '1行目が だい名、2行目が 名前、3行目から 本文です。',
          explain: '色の ついた 行は「' + names[col] + '」の 行です。',
          check: { kind: kind, form: form, col: col, ans: names[col] }
        };
      }
      if (form === 'blank') {
        var para = rng.int(2) === 0;
        var mark = para ? [4, 0] : [2, 0];
        var cs2 = choiceSet(rng, '空けて おく', [
          { w: '字を 書く', msg: (para ? 'だんらく' : '本文') + 'の はじめは 1マス 空けます。' },
          { w: '絵を かく', msg: '原こう用紙には 文を 書きます。' },
          { w: '色を ぬる', msg: '色は ぬりません。' }
        ]);
        return {
          text: '原こう用紙の □の マスは、どうしますか。',
          visual: { type: 'genkou', cols: GENKOU_EXAMPLE, mark: mark,
                    labels: true, caption: '右の 行から 書きます' },
          choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
          hint: (para ? 'だんらく' : '本文') + 'の はじめの マスです。',
          explain: (para ? 'だんらく' : '本文') + 'の はじめは 1マス 空けて 書きはじめます。',
          check: { kind: kind, form: form, para: para, mark: mark, ans: '空けて おく' }
        };
      }
      if (form === 'count') {
        var si = rng.int(GENKOU_SENTENCES.length);
        var text = GENKOU_SENTENCES[si];
        var cols = genkouCols(text, 6);
        var n = text.replace(/ /g, '').length;
        var cs3 = choiceSet(rng, n + 'マス',
          [n - 1, n + 1, n + 2].map(function (m) {
            return { w: m + 'マス',
              msg: '「、」「。」や 小さい 字、かぎも 1マスに 数えます。' };
          }));
        return {
          text: '「' + text + '」を 原こう用紙に 書くと、何マス つかいますか。',
          visual: { type: 'genkou', cols: cols, caption: '右の 行から 書きます' },
          choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
          hint: '1マスに 1字です。字の 数を 数えます。',
          explain: '字は ' + n + '字 あるので、' + n + 'マス つかいます。',
          check: { kind: kind, form: form, sentenceIndex: si, ans: n + 'マス', count: n }
        };
      }
      var ri = rng.int(GENKOU_RULES_Q.length), r = GENKOU_RULES_Q[ri];
      var cols2 = r.form === 'gyoutou'
        ? [['あ', 'さ', 'が', 'お', 'が', 'さ'],
           ['い', 'た', '。', '', '', ''],
           ['', '水', 'を', 'や', 'り', 'ま'],
           ['し', 'た。', '', '', '', '']]
        : genkouCols(r.text, 6);
      /* 行頭禁則の例：2行目のさいごの「。」は、そのまま1マス。
         4行目の「た。」は、行のはじめに「。」が来ないよう
         前の字と同じマスに入れた形。 */
      var cs4 = choiceSet(rng, r.ans, r.wrongs.map(function (w) {
        return { w: w[0], msg: w[1] };
      }));
      return {
        text: r.q,
        visual: { type: 'genkou', cols: cols2, caption: '右の 行から 書きます' },
        choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
        hint: r.hint, explain: r.explain,
        check: { kind: kind, form: 'rule', ruleForm: r.form, ruleIndex: ri, ans: r.ans }
      };
    }
    if (kind === 'kaku-fix') {
      var i = rng.int(KAKU_FIXES.length), x = KAKU_FIXES[i];
      var cs5 = choiceSet(rng, x.ans, x.wrongs.map(function (w) {
        return { w: w[0], msg: w[1] };
      }));
      return {
        text: 'よみかえして 直します。正しく 直した 文は、どれですか。',
        visual: { type: 'blocks', text: x.wrong },
        choices: cs5.choices, answer: cs5.answer, machigai: cs5.machigai,
        hint: '文を よく 読んで、まちがいを さがします。',
        explain: x.note,
        check: { kind: kind, index: i, ans: x.ans }
      };
    }
    if (kind === 'kaku-check') {
      return checkQuestion(rng, KAKU_CHECKS, kind,
        function () {
          return '自分で たしかめる チェックリストです。□に 入れる ものは、どれですか。';
        });
    }
    return ruleQuestion(rng, KAKU_RULES, kind);
  }

  /* ---- 国13 読む（せつめい文）／国14 読む（ものがたり） ----
     本文はすべてオリジナル（教科書の本文・問題文は写していない）。
     教科書教材名は kyoukasho.note の参考表示のみで、ページは
     未照合のため表示しない（設計書§0・§2-2）。
     国13：事実が確かな内容だけを使い、答えが本文から一意に
     決まる問題だけを出す。といの文は本文に1つだけ置く。
     たいせつなことばは「くりかえし出てくることば」として数で決める。
     国14：気持ちの判定は、本文に根拠のことばがあるものだけ。
     感想・音読は自動採点せず、自己チェックの形にする。
     「説明・順序・重要・気持ち・登場・感想・題名・物語」は
     1・2年の漢字ではないので、かなで書く。 */
  var SETSUMEI_TEXTS = [
    { title: 'かたつむりの から',
      paras: [
        'かたつむりは、せなかに からを しょって います。からが あるのは、どうしてでしょうか。',
        'からは、かたつむりの 体を まもります。あつい 日には、からの中に 入って、体が かわくのを ふせぎます。',
        'てきが 近づいた ときも、からの中に かくれます。かたつむりに とって、からは 大切な 家なのです。'],
      kotae: { ans: '体を まもり、かわくのを ふせぐ ため',
        wrongs: [['はやく あるく ため', 'あるく ためでは ありません。'],
          ['食べものを 入れる ため', '食べものを 入れる ためでは ありません。'],
          ['音を 出す ため', '音を 出す ためでは ありません。']],
        hint: '2つ目と 3つ目の 文を 読みます。',
        explain: 'からは、体を まもり、かわくのを ふせぎます。' },
      daiji: { word: 'から', wrongs: ['せなか', 'あつい', 'てき'] },
      order: { parts: ['からを しょって いる', 'あつい 日に 中に 入る', 'てきから かくれる'],
        extra: '空を とぶ' },
      detail: { q: 'この 文では、あつい 日に かたつむりは どうしますか。',
        ans: 'からの中に 入る',
        wrongs: [['水の中に 入る', '水の中では ありません。'],
          ['木に のぼる', '木に のぼるとは 書いて いません。'],
          ['土を ほる', '土を ほるとは 書いて いません。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'あつい 日には、からの中に 入ります。' } },
    { title: 'たんぽぽの わた毛',
      paras: [
        '春に、たんぽぽの 黄色い 花が さきます。花が おわると、白い わた毛が できます。わた毛は、どうして できるのでしょうか。',
        'わた毛の 下には、小さい たねが ついて います。風が ふくと、わた毛は たねと いっしょに とんで 行きます。',
        'とおくへ とんだ たねは、新しい ばしょで めを 出します。わた毛は、たねを とおくへ はこぶ ために あるのです。'],
      kotae: { ans: 'たねを とおくへ はこぶ ため',
        wrongs: [['花を 大きく する ため', '花を 大きく する ためでは ありません。'],
          ['虫を よぶ ため', '虫を よぶ ためでは ありません。'],
          ['雨を ふせぐ ため', '雨を ふせぐ ためでは ありません。']],
        hint: 'さいごの 文を 読みます。',
        explain: 'わた毛は、たねを とおくへ はこぶ ために あります。' },
      daiji: { word: 'わた毛', wrongs: ['春', '黄色い', '風'] },
      order: { parts: ['黄色い 花が さく', '白い わた毛が できる', 'たねが とんで 行く'],
        extra: '木に のぼる' },
      detail: { q: 'この 文では、風が ふくと どうなりますか。',
        ans: 'わた毛が たねと いっしょに とぶ',
        wrongs: [['花が さく', '花が さくのは 春です。'],
          ['めが 出る', 'めが 出るのは、とんだ あとです。'],
          ['雨が ふる', '雨の ことは 書いて いません。']],
        hint: '2つ目の 文を 読みます。',
        explain: '風が ふくと、わた毛は たねと とんで 行きます。' } },
    { title: 'みつばちの しごと',
      paras: [
        'みつばちは、花から 花へ とんで 行きます。みつばちは、花の 何を あつめて いるのでしょうか。',
        'みつばちは、花の みつを すって、おなかに ためます。足には、花の こなが つきます。',
        'すに もどった みつばちは、みつを すの中に ためます。花の こなが ほかの 花に つくと、たねが できやすく なります。'],
      kotae: { ans: '花の みつ',
        wrongs: [['花の はっぱ', 'はっぱでは ありません。'],
          ['花の たね', 'たねでは ありません。'],
          ['花の 色', '色では ありません。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'みつばちは、花の みつを あつめて います。' },
      daiji: { word: 'みつばち', wrongs: ['おなか', '足', 'たね'] },
      order: { parts: ['花へ とんで 行く', 'みつを すう', 'すに もどる'],
        extra: '水の中で ねむる' },
      detail: { q: 'この 文では、みつばちの 足に つくのは 何ですか。',
        ans: '花の こな',
        wrongs: [['たね', '足に つくのは たねでは ありません。'],
          ['みつ', 'みつは おなかに ためます。'],
          ['土', '土とは 書いて いません。']],
        hint: '2つ目の 文を 読みます。',
        explain: '足には、花の こなが つきます。' } },
    { title: 'あさがおの つる',
      paras: [
        'あさがおは、つるを のばして 大きく なります。つるは、どうして まわりの ものに まきつくのでしょうか。',
        'つるが ぼうに まきつくと、くきが たおれずに、のびて 行けます。はっぱに 日の光が 当たりやすく なります。',
        'つるの さきは、まわりを さがすように うごきます。さわれる ものが あると、そこに まきついて 上へ のびます。'],
      kotae: { ans: 'たおれずに のびて、光が 当たる ため',
        wrongs: [['花の 色を かえる ため', '色を かえる ためでは ありません。'],
          ['水を あつめる ため', '水を あつめる ためでは ありません。'],
          ['虫を まもる ため', '虫を まもる ためでは ありません。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'つるは、たおれずに のびる ために まきつきます。' },
      daiji: { word: 'つる', wrongs: ['ぼう', 'くき', 'さき'] },
      order: { parts: ['つるを のばす', 'ぼうに まきつく', '上へ のびる'],
        extra: '土の中へ かくれる' },
      detail: { q: 'この 文では、つるの さきは どう うごきますか。',
        ans: 'まわりを さがすように うごく',
        wrongs: [['下へ さがる', '下へ さがるとは 書いて いません。'],
          ['とまったままに なる', 'とまるとは 書いて いません。'],
          ['花を さかせる', 'さきが 花を さかせるとは 書いて いません。']],
        hint: '3つ目の 文を 読みます。',
        explain: 'つるの さきは、まわりを さがすように うごきます。' } },
    { title: 'ぼうしの つば',
      paras: [
        '夏の 日、ぼうしを かぶると、すずしく かんじます。ぼうしの つばは、どんな やくわりを して いるのでしょうか。',
        'つばは、日ざしを さえぎって、顔に かげを 作ります。目に 日の光が 入りにくく なります。',
        '雨の 日には、つばが 雨を 顔から そらします。つばは、日ざしと 雨から 顔を まもる ために あるのです。'],
      kotae: { ans: '日ざしと 雨から 顔を まもる',
        wrongs: [['あたまを 大きく 見せる', '大きく 見せる ためでは ありません。'],
          ['風を あつめる', '風を あつめる ためでは ありません。'],
          ['音を 聞きやすく する', '音の ことは 書いて いません。']],
        hint: 'さいごの 文を 読みます。',
        explain: 'つばは、日ざしと 雨から 顔を まもります。' },
      daiji: { word: 'つば', wrongs: ['夏', 'かげ', '目'] },
      order: { parts: ['ぼうしを かぶる', 'つばが かげを 作る', '雨を そらす'],
        extra: 'くつを はく' },
      detail: { q: 'この 文では、雨の 日に つばは どうしますか。',
        ans: '雨を 顔から そらす',
        wrongs: [['かげを 作る', 'かげは 日ざしの ときです。'],
          ['風を ふせぐ', '風の ことは 書いて いません。'],
          ['音を 出す', '音の ことは 書いて いません。']],
        hint: '3つ目の 文を 読みます。',
        explain: '雨の 日には、つばが 雨を 顔から そらします。' } },
    { title: 'ぺんぎんの 羽',
      paras: [
        'ぺんぎんは、鳥の なかまですが、空を とびません。ぺんぎんの 羽は、何の ために あるのでしょうか。',
        '羽は、水の中で およぐ ときに つかいます。羽を うごかすと、水を かいて、はやく すすめます。',
        'こおりの 上では、羽を ひろげて、体の バランスを とります。ぺんぎんの 羽は、およぐ ための 羽なのです。'],
      kotae: { ans: '水の中で およぐ ため',
        wrongs: [['空を とぶ ため', '空は とびません。'],
          ['たまごを あたためる ため', 'たまごの ことは 書いて いません。'],
          ['音を 出す ため', '音を 出す ためでは ありません。']],
        hint: '2つ目と さいごの 文を 読みます。',
        explain: 'ぺんぎんの 羽は、およぐ ために あります。' },
      daiji: { word: '羽', wrongs: ['鳥', 'こおり', 'バランス'] },
      order: { parts: ['空を とばない 鳥', '羽で 水を かく', 'こおりの 上で バランスを とる'],
        extra: '木の上に すを 作る' },
      detail: { q: 'この 文では、こおりの 上で 羽を どうしますか。',
        ans: 'ひろげて バランスを とる',
        wrongs: [['水を かく', '水を かくのは 水の中です。'],
          ['空を とぶ', '空は とびません。'],
          ['かくして しまう', 'かくすとは 書いて いません。']],
        hint: '3つ目の 文を 読みます。',
        explain: 'こおりの 上では、羽を ひろげて バランスを とります。' } },
    { title: 'どんぐりの ぼうし',
      paras: [
        '秋に なると、木の下に どんぐりが おちます。どんぐりの 上に ある ぼうしのような ものは、何でしょうか。',
        'ぼうしのような ものは、どんぐりを まもる かくです。どんぐりが 大きく なるまで、みを まもります。',
        'どんぐりが じゅくすと、かくから はなれて おちます。土の 上で、めを 出す ことが あります。'],
      kotae: { ans: 'どんぐりを まもる かく',
        wrongs: [['花の はっぱ', 'はっぱでは ありません。'],
          ['鳥の す', '鳥の すでは ありません。'],
          ['木の ねっこ', 'ねっこでは ありません。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'ぼうしのような ものは、どんぐりを まもる かくです。' },
      daiji: { word: 'どんぐり', wrongs: ['秋', '木', '土'] },
      order: { parts: ['どんぐりが 大きく なる', 'かくが みを まもる', 'かくから はなれて おちる'],
        extra: '川を およぐ' },
      detail: { q: 'この 文では、どんぐりが じゅくすと どうなりますか。',
        ans: 'かくから はなれて おちる',
        wrongs: [['花が さく', '花の ことは 書いて いません。'],
          ['鳥が 食べる', '鳥の ことは 書いて いません。'],
          ['水に うかぶ', '水の ことは 書いて いません。']],
        hint: '3つ目の 文を 読みます。',
        explain: 'じゅくすと、かくから はなれて おちます。' } },
    { title: 'せっけんの あわ',
      paras: [
        '手を あらう とき、せっけんを つけると、あわが たくさん 出ます。あわは、どんな はたらきを して いるのでしょうか。',
        'あわは、手の よごれを つつんで、水と いっしょに ながして くれます。よごれが 手から はなれやすく なります。',
        'あわが たくさん あると、手の すみずみまで せっけんが とどきます。だから、せっけんで あらうと、手が きれいに なります。'],
      kotae: { ans: 'よごれを つつんで ながす',
        wrongs: [['手を 大きく する', '大きく する はたらきでは ありません。'],
          ['水を あたためる', '水を あたためるとは 書いて いません。'],
          ['いい においだけを つける', '文では、よごれの ことを 書いて います。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'あわは、よごれを つつんで ながして くれます。' },
      daiji: { word: 'せっけん', wrongs: ['すみずみ', 'きれい', '水'] },
      order: { parts: ['せっけんを つける', 'あわが 出る', 'よごれが ながれる'],
        extra: 'くつを あらう' },
      detail: { q: 'この 文では、あわが たくさん あると どうなりますか。',
        ans: 'すみずみまで せっけんが とどく',
        wrongs: [['手が 大きく なる', '大きく なるとは 書いて いません。'],
          ['水が あたたかく なる', 'あたたかく なるとは 書いて いません。'],
          ['よごれが ふえる', 'よごれは ながれて いきます。']],
        hint: '3つ目の 文を 読みます。',
        explain: 'あわが あると、すみずみまで せっけんが とどきます。' } },
    { title: 'ありの 道',
      paras: [
        'ありは、えさを 見つけると、何びきも ならんで 同じ 道を 歩きます。ありは、どうして 同じ 道を 歩けるのでしょうか。',
        'えさを 見つけた ありは、すに 帰る とちゅう、土の 上に においを つけて いきます。',
        'なかまの ありは、その においを たどって 歩きます。だから、ありは まよわずに えさまで 行けるのです。'],
      kotae: { ans: '土の 上に つけた においを たどるから',
        wrongs: [['目が とても よいから', '書いて いません。'],
          ['道に しるしの 石を おくから', '書いて いません。'],
          ['ほかの 虫に 聞くから', '書いて いません。']],
        hint: '2つ目と 3つ目の まとまりを 読みます。',
        explain: 'ありは、土の 上に つけた においを たどって 歩きます。' },
      daiji: { word: 'あり', wrongs: ['とちゅう', '土', 'なかま'] },
      order: { parts: ['えさを 見つける', 'においを つけて 帰る', 'なかまが においを たどる'],
        extra: 'えさを 土に うめる' },
      detail: { q: 'この 文では、ありは 帰る とちゅうに 何を つけて いきますか。',
        ans: 'におい',
        wrongs: [['水', '書いて いません。'],
          ['しるしの 石', '書いて いません。'],
          ['花びら', '書いて いません。']],
        hint: '2つ目の まとまりを 読みます。',
        explain: 'ありは、土の 上に においを つけて いきます。' } },
    { title: 'くもの す',
      paras: [
        'くもは、糸で すを 作ります。くもの すは、何の ために あるのでしょうか。',
        'すの 糸には、ねばねばする ところが あります。とんで きた 虫は、そこに くっついて、うごけなく なります。',
        'くもは、つかまえた 虫を 食べます。すは、くもが 食べものを とる ための あみなのです。'],
      kotae: { ans: '虫を つかまえて 食べる ため',
        wrongs: [['雨を よける ため', '書いて いません。'],
          ['ねる ための ベッドに する ため', '書いて いません。'],
          ['たまごを かくす ため', '書いて いません。']],
        hint: '2つ目と 3つ目の まとまりを 読みます。',
        explain: 'すは、虫を つかまえて 食べる ための あみです。' },
      daiji: { word: 'くも', wrongs: ['ねばねば', 'あみ', 'うごけなく'] },
      order: { parts: ['糸で すを 作る', '虫が すに くっつく', 'つかまえた 虫を 食べる'],
        extra: 'すを 水で あらう' },
      detail: { q: 'この 文では、すの 糸には どんな ところが ありますか。',
        ans: 'ねばねばする ところ',
        wrongs: [['かたい ところ', '書いて いません。'],
          ['光る ところ', '書いて いません。'],
          ['あまい ところ', '書いて いません。']],
        hint: '2つ目の まとまりを 読みます。',
        explain: 'すの 糸には、ねばねばする ところが あります。' } },
    { title: 'ほたるの 光',
      paras: [
        'ほたるは、夜に おしりを 光らせて とびます。ほたるは、何の ために 光るのでしょうか。',
        'ほたるは、光を 合図に して、なかまを 見つけます。光り方は、ほたるの なかまに よって ちがいます。',
        'くらい ところでも、光が あれば 自分の いる ばしょを つたえられます。光は、ほたるの 大切な ことばなのです。'],
      kotae: { ans: 'なかまを 見つけ、いる ばしょを つたえる ため',
        wrongs: [['えさを あつめる ため', '書いて いません。'],
          ['体を あたためる ため', '書いて いません。'],
          ['てきを おどかす ため', '書いて いません。']],
        hint: '2つ目と 3つ目の まとまりを 読みます。',
        explain: '光を 合図に して なかまを 見つけ、自分の いる ばしょを つたえます。' },
      daiji: { word: '光', wrongs: ['おしり', '合図', 'ことば'] },
      order: { parts: ['夜に 光って とぶ', '光で なかまを 見つける', 'いる ばしょを つたえる'],
        extra: '昼に 花の みつを すう' },
      detail: { q: 'この 文では、光り方は どう なって いますか。',
        ans: 'なかまに よって ちがう',
        wrongs: [['どの ほたるも 同じ', '「ちがいます」と 書いて あります。'],
          ['昼だけ 光る', '書いて いません。'],
          ['雨の 日だけ 光る', '書いて いません。']],
        hint: '2つ目の まとまりを 読みます。',
        explain: '光り方は、ほたるの なかまに よって ちがいます。' } }
  ];
  var SETSUMEI_RULES = [
    { q: 'せつめい文の「とい」の 文は、どれですか。',
      choices: ['どうしてでしょうか。', '花が さきます。', '雨が ふります。', '鳥が とびます。'],
      answer: 0, hint: 'たずねて いる 文を さがします。',
      explain: '「どうしてでしょうか。」が といの 文です。',
      machigai: ['', 'たずねて いる 文では ありません。',
        'たずねて いる 文では ありません。', 'たずねて いる 文では ありません。'] },
    { q: 'といの 答えを さがすには、どうしますか。',
      choices: ['といの あとの 文を 読む', '文を 読まない', '絵だけを 見る', 'さいごの 字だけを 読む'],
      answer: 0, hint: '答えは 文の中に あります。',
      explain: 'といの あとの 文を 読むと、答えが 分かります。',
      machigai: ['', '文を 読まないと 分かりません。',
        '絵だけでは 答えは 分かりません。', '字だけでは 分かりません。'] },
    { q: 'たいせつな ことばは、どのように 出て きますか。',
      choices: ['何回も 出て くる', '1回も 出て こない', '文の 外に 書いて ある', '小さい 字で 書いて ある'],
      answer: 0, hint: 'くりかえしに 目を つけます。',
      explain: 'たいせつな ことばは、何回も 出て きます。',
      machigai: ['', '出て こない ことばでは ありません。',
        '文の中に あります。', '字の 大きさでは ありません。'] },
    { q: '文の じゅんじょを 読む とき、大切なのは どれですか。',
      choices: ['はじめ・つぎ・さいごを たしかめる', 'さいごだけを 読む',
        'まん中だけを 読む', '文を ぎゃくに 読む'],
      answer: 0, hint: 'じゅんばんを 考えます。',
      explain: 'はじめ・つぎ・さいごを たしかめて 読みます。',
      machigai: ['', 'さいごだけでは じゅんじょが 分かりません。',
        'まん中だけでは 分かりません。', 'ぎゃくに 読むと 分かりにくく なります。'] },
    { q: '「だから」の あとには、何が 書いて ありますか。',
      choices: ['まとめの 文', 'といの 文', '絵の 名前', '人の 名前'],
      answer: 0, hint: '文の さいごの 方を 考えます。',
      explain: '「だから」の あとには、まとめの 文が あります。',
      machigai: ['', 'といは はじめの 方に あります。',
        '絵の 名前では ありません。', '人の 名前では ありません。'] },
    { q: 'せつめい文を 読む とき、よい 読み方は どれですか。',
      choices: ['といと 答えを 見つけて 読む', 'はやく 読んで おわる',
        '分からない ことばを とばす', '1文だけを 読む'],
      answer: 0, hint: 'といと 答えに 目を つけます。',
      explain: 'といと 答えを 見つけて 読むと、よく 分かります。',
      machigai: ['', 'はやいだけでは 分かりません。',
        'とばすと 分からなく なります。', '1文だけでは 分かりません。'] },
    { q: '文に 書いて いない ことは、どうしますか。',
      choices: ['答えに しない', '答えに する', '自分で 作って 答える', '友だちの 答えを うつす'],
      answer: 0, hint: '答えは 文の中に あります。',
      explain: '文に 書いて いない ことは、答えに しません。',
      machigai: ['', '書いて いない ことは 答えでは ありません。',
        '自分で 作った ことは 答えでは ありません。', 'うつしても 分かりません。'] },
    { q: '「何でしょうか。」の 文は、何の 文ですか。',
      choices: ['といの 文', '答えの 文', 'まとめの 文', 'あいさつの 文'],
      answer: 0, hint: 'たずねて いる 文です。',
      explain: '「何でしょうか。」は といの 文です。',
      machigai: ['', '答えは あとの 文に あります。',
        'まとめでは ありません。', 'あいさつでは ありません。'] }
  ];

  var MONOGATARI_TEXTS = [
    { title: 'あめの日の かさ',
      paras: [
        'あめの 朝、ゆうは 学校へ 行く とちゅうで、小さい ねこが ないて いるのを 見ました。ねこは、木の下で ぬれて ふるえて いました。',
        'ゆうは、自分の かさを ねこに かけて あげました。「ぼくは 走れば へいきだよ。」ゆうは、そう 言って 学校へ 走りました。',
        'つぎの 日、ねこは ゆうを 見ると、うれしそうに 近づいて 来ました。ゆうは、にこにこして ねこの あたまを なでました。'],
      scenes: { parts: ['ねこを 見つける', 'かさを かけて あげる', 'ねこが 近づいて 来る'],
        extra: '学校で べんきょうする' },
      kimochi: { q: 'つぎの 日の ゆうの きもちは、どれですか。', ans: 'うれしい',
        wrongs: [['かなしい', 'にこにこして いるので、かなしくは ありません。'],
          ['こわい', 'こわがって いる ようすは ありません。'],
          ['おこって いる', 'おこって いる ようすは ありません。']],
        evidence: 'にこにこして',
        hint: 'ゆうの ようすを あらわす ことばを さがします。',
        explain: '「にこにこして」と あるので、ゆうは うれしいのです。' },
      kotoba: { q: 'ゆうの きもちが 分かる ことばは、どれですか。', ans: 'にこにこして',
        wrongs: [['木の下で', 'ばしょを あらわす ことばです。'],
          ['学校へ 走りました', 'した ことを あらわす ことばです。'],
          ['かけて あげました', 'した ことを あらわす ことばです。']],
        hint: 'ゆうの ようすを あらわす ことばです。',
        explain: '「にこにこして」が、うれしい きもちを あらわします。' },
      detail: { q: 'ねこは、どこに いましたか。', ans: '木の下',
        wrongs: [['家の中', '家の中では ありません。'],
          ['学校', '学校では ありません。'],
          ['川の そば', '川の そばでは ありません。']],
        hint: '1つ目の 文を 読みます。',
        explain: 'ねこは、木の下に いました。' } },
    { title: 'ほしの ランプ',
      paras: [
        '夜、はなの 弟の けんは、くらい へやが こわくて、ねむれませんでした。「おねえちゃん、こわいよ。」けんは、小さい 声で 言いました。',
        'はなは、小さい ランプを つけて、けんの へやに おきました。「これが あれば、へいきだよ。」はなは、やさしく 言いました。',
        'けんは、ランプの 明かりを 見て、あんしんして 目を とじました。はなは、けんが ねむるまで、そばに いました。'],
      scenes: { parts: ['けんが こわがる', 'ランプを おく', 'けんが ねむる'],
        extra: '朝ごはんを 食べる' },
      kimochi: { q: 'ランプを 見た あとの けんの きもちは、どれですか。', ans: 'あんしんした',
        wrongs: [['こわく なった', '目を とじて ねむろうと して います。'],
          ['おこった', 'おこって いる ようすは ありません。'],
          ['さびしく なった', 'さびしがって いる ようすは ありません。']],
        evidence: 'あんしんして',
        hint: 'けんの ようすを あらわす ことばを さがします。',
        explain: '「あんしんして」と あるので、けんは あんしんしたのです。' },
      kotoba: { q: 'けんの きもちが 分かる ことばは、どれですか。', ans: 'あんしんして',
        wrongs: [['へやに おきました', 'した ことを あらわす ことばです。'],
          ['ランプの 明かりを 見て', 'した ことを あらわす ことばです。'],
          ['そばに いました', 'はなの した ことです。']],
        hint: 'けんの きもちを あらわす ことばです。',
        explain: '「あんしんして」が、けんの きもちを あらわします。' },
      detail: { q: 'はなは、けんの へやに 何を おきましたか。', ans: '小さい ランプ',
        wrongs: [['本', '本では ありません。'],
          ['時計', '時計では ありません。'],
          ['かばん', 'かばんでは ありません。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'はなは、小さい ランプを おきました。' } },
    { title: 'まよいの 子犬',
      paras: [
        '公園で、たろうは 子犬が きゅうきゅう ないて いるのを 聞きました。子犬は、ベンチの 下で ふるえて いました。',
        'たろうは、子犬を だいて、公園の 人に 聞きました。「この 子犬の 家を 知って いますか。」',
        'やがて、女の子が 走って 来て、「ポチ！」と よびました。子犬は、しっぽを ふって 女の子に とびつきました。たろうは、ほっと しました。'],
      scenes: { parts: ['子犬の 声を 聞く', '公園の 人に 聞く', '女の子が 来る'],
        extra: '子犬と サッカーを する' },
      kimochi: { q: 'さいごの たろうの きもちは、どれですか。', ans: 'あんしんした',
        wrongs: [['こわかった', 'こわがって いる ようすは ありません。'],
          ['おこった', 'おこって いる ようすは ありません。'],
          ['かなしかった', 'かなしがって いる ようすは ありません。']],
        evidence: 'ほっと しました',
        hint: 'たろうの ようすを あらわす ことばを さがします。',
        explain: '「ほっと しました」と あるので、たろうは あんしんしたのです。' },
      kotoba: { q: 'たろうの きもちが 分かる ことばは、どれですか。', ans: 'ほっと しました',
        wrongs: [['ベンチの 下で', 'ばしょを あらわす ことばです。'],
          ['走って 来て', '女の子の した ことです。'],
          ['しっぽを ふって', '子犬の ようすです。']],
        hint: 'たろうの きもちを あらわす ことばです。',
        explain: '「ほっと しました」が、たろうの きもちを あらわします。' },
      detail: { q: '子犬は、どこに いましたか。', ans: 'ベンチの 下',
        wrongs: [['木の上', '木の上では ありません。'],
          ['家の中', '家の中では ありません。'],
          ['川の中', '川の中では ありません。']],
        hint: '1つ目の 文を 読みます。',
        explain: '子犬は、ベンチの 下に いました。' } },
    { title: '大きな かぼちゃ',
      paras: [
        'みおは、春に かぼちゃの たねを まきました。毎日、水を やって、大切に そだてました。',
        '夏に なると、黄色い 花が さき、小さい かぼちゃが できました。みおは、楽しみに して いました。',
        '秋には、大きな かぼちゃに なりました。みおは、2つの 手で だいて、「やったあ。」と 大きな 声で 言いました。'],
      scenes: { parts: ['たねを まく', '花が さく', '大きな かぼちゃに なる'],
        extra: '雪だるまを 作る' },
      kimochi: { q: '秋の みおの きもちは、どれですか。', ans: 'うれしい',
        wrongs: [['かなしい', '「やったあ。」と 言って います。'],
          ['こわい', 'こわがって いる ようすは ありません。'],
          ['さびしい', 'さびしがって いる ようすは ありません。']],
        evidence: 'やったあ',
        hint: 'みおの 言った ことばを さがします。',
        explain: '「やったあ。」と 言ったので、みおは うれしいのです。' },
      kotoba: { q: 'みおの きもちが 分かる ことばは、どれですか。', ans: 'やったあ',
        wrongs: [['毎日、水を やって', 'した ことを あらわす ことばです。'],
          ['黄色い 花が さき', '花の ようすです。'],
          ['大きな かぼちゃ', 'かぼちゃの ようすです。']],
        hint: 'みおの 言った ことばです。',
        explain: '「やったあ」が、うれしい きもちを あらわします。' },
      detail: { q: 'みおは、毎日 何を しましたか。', ans: '水を やった',
        wrongs: [['たねを まいた', 'たねを まいたのは 春です。'],
          ['花を 切った', '花を 切ったとは 書いて いません。'],
          ['かぼちゃを だいた', 'だいたのは 秋です。']],
        hint: '1つ目の 文を 読みます。',
        explain: 'みおは、毎日 水を やりました。' } },
    { title: 'かぜの 手紙',
      paras: [
        'りすの ポンは、友だちの うさぎに 手紙を 書きました。でも、川の むこうに いる うさぎに、どうやって わたそうか こまりました。',
        'その とき、風が ふいて、手紙が ふわりと とびました。手紙は、川を こえて、うさぎの 前に おちました。',
        'うさぎは、手紙を 読んで、にっこり わらいました。ポンは、川の むこうで 手を ふって、うれしそうに して いました。'],
      scenes: { parts: ['手紙を 書く', '風で 手紙が とぶ', 'うさぎが 手紙を 読む'],
        extra: 'うさぎと およぐ' },
      kimochi: { q: '手紙を 読んだ うさぎの きもちは、どれですか。', ans: 'うれしい',
        wrongs: [['かなしい', 'にっこり わらって います。'],
          ['おこって いる', 'おこって いる ようすは ありません。'],
          ['こわい', 'こわがって いる ようすは ありません。']],
        evidence: 'にっこり わらいました',
        hint: 'うさぎの ようすを あらわす ことばを さがします。',
        explain: '「にっこり わらいました」と あるので、うさぎは うれしいのです。' },
      kotoba: { q: 'うさぎの きもちが 分かる ことばは、どれですか。', ans: 'にっこり わらいました',
        wrongs: [['手紙を 書きました', 'ポンの した ことです。'],
          ['川を こえて', '手紙の うごきです。'],
          ['前に おちました', '手紙の うごきです。']],
        hint: 'うさぎの ようすを あらわす ことばです。',
        explain: '「にっこり わらいました」が、うれしい きもちを あらわします。' },
      detail: { q: '手紙は、どうやって うさぎに とどきましたか。', ans: '風で とんで 川を こえた',
        wrongs: [['ポンが およいで わたした', 'およいだとは 書いて いません。'],
          ['鳥が はこんだ', '鳥の ことは 書いて いません。'],
          ['船で はこんだ', '船の ことは 書いて いません。']],
        hint: '2つ目の 文を 読みます。',
        explain: '手紙は、風で とんで 川を こえました。' } },
    { title: 'ゆきの日の やくそく',
      paras: [
        'そらと かいは、雪が ふったら 公園で あそぶ やくそくを しました。そらは、雪が ふるのを 楽しみに して いました。',
        '朝、目を さますと、外は 白い 雪で いっぱいでした。そらは、わくわくして 公園へ 走って 行きました。',
        '公園には、かいが 先に 来て いました。2人は、大きな 雪だるまを 作って、わらいながら あそびました。'],
      scenes: { parts: ['やくそくを する', '雪が ふる', '雪だるまを 作る'],
        extra: '海で およぐ' },
      kimochi: { q: '雪を 見た そらの きもちは、どれですか。', ans: 'わくわくした',
        wrongs: [['かなしかった', '走って 公園へ 行って います。'],
          ['こわかった', 'こわがって いる ようすは ありません。'],
          ['おこった', 'おこって いる ようすは ありません。']],
        evidence: 'わくわくして',
        hint: 'そらの ようすを あらわす ことばを さがします。',
        explain: '「わくわくして」と あるので、そらは わくわくしたのです。' },
      kotoba: { q: 'そらの きもちが 分かる ことばは、どれですか。', ans: 'わくわくして',
        wrongs: [['白い 雪で', '雪の ようすです。'],
          ['先に 来て いました', 'かいの した ことです。'],
          ['大きな 雪だるま', '雪だるまの ようすです。']],
        hint: 'そらの きもちを あらわす ことばです。',
        explain: '「わくわくして」が、そらの きもちを あらわします。' },
      detail: { q: '公園に 先に 来て いたのは、だれですか。', ans: 'かい',
        wrongs: [['そら', 'そらは あとから 行きました。'],
          ['先生', '先生の ことは 書いて いません。'],
          ['弟', '弟の ことは 書いて いません。']],
        hint: '3つ目の 文を 読みます。',
        explain: '公園には、かいが 先に 来て いました。' } },
    { title: 'こわれた ふね',
      paras: [
        'ぼくの 木の ふねは、いけで ひっくりかえって、こわれて しまいました。ぼくは、がっかりして、ふねを 見て いました。',
        'おじいちゃんは、「いっしょに 直そう。」と 言いました。2人は、木を けずって、ふねを 直しました。',
        '直った ふねは、水の 上を すいすい すすみました。ぼくは、うれしくて、おじいちゃんに 「ありがとう。」と 言いました。'],
      scenes: { parts: ['ふねが こわれる', 'おじいちゃんと 直す', 'ふねが すすむ'],
        extra: 'ふねで 海へ 行く' },
      kimochi: { q: 'はじめの ぼくの きもちは、どれですか。', ans: 'がっかりした',
        wrongs: [['うれしかった', 'ふねが こわれて しまいました。'],
          ['あんしんした', 'あんしんして いる ようすは ありません。'],
          ['わくわくした', 'わくわくして いる ようすは ありません。']],
        evidence: 'がっかりして',
        hint: 'ぼくの ようすを あらわす ことばを さがします。',
        explain: '「がっかりして」と あるので、ぼくは がっかりしたのです。' },
      kotoba: { q: 'ぼくの きもちが 分かる ことばは、どれですか。', ans: 'がっかりして',
        wrongs: [['木の ふね', 'ふねの ようすです。'],
          ['水の 上を', 'ばしょを あらわす ことばです。'],
          ['すいすい すすみました', 'ふねの うごきです。']],
        hint: 'ぼくの きもちを あらわす ことばです。',
        explain: '「がっかりして」が、ぼくの きもちを あらわします。' },
      detail: { q: 'ぼくは、だれと いっしょに ふねを 直しましたか。', ans: 'おじいちゃん',
        wrongs: [['友だち', '友だちの ことは 書いて いません。'],
          ['先生', '先生の ことは 書いて いません。'],
          ['弟', '弟の ことは 書いて いません。']],
        hint: '2つ目の 文を 読みます。',
        explain: 'ぼくは、おじいちゃんと ふねを 直しました。' } },
    { title: 'はじめての おつかい',
      paras: [
        'ゆきは、はじめて 1人で パンを 買いに 行きました。店の 前で、ゆきは どきどきして、なかなか 入れませんでした。',
        'ゆきは、大きな 声で 「パンを ください。」と 言いました。店の 人は、にこにこして パンを わたして くれました。',
        '家に 帰ると、お母さんが 「よく できたね。」と 言いました。ゆきは、にっこりして パンを 見せました。'],
      scenes: { parts: ['パンを 買いに 行く', '店で パンを 買う', '家に 帰る'],
        extra: '公園で あそぶ' },
      kimochi: { q: '店の 前での ゆきの きもちは、どれですか。', ans: 'どきどきした',
        wrongs: [['あんしんした', 'なかなか 入れませんでした。'],
          ['うれしかった', 'うれしがって いる ようすは ありません。'],
          ['おこった', 'おこって いる ようすは ありません。']],
        evidence: 'どきどきして',
        hint: 'ゆきの ようすを あらわす ことばを さがします。',
        explain: '「どきどきして」と あるので、ゆきは どきどきしたのです。' },
      kotoba: { q: 'ゆきの きもちが 分かる ことばは、どれですか。', ans: 'どきどきして',
        wrongs: [['1人で', '人数を あらわす ことばです。'],
          ['大きな 声で', '声の 大きさです。'],
          ['家に 帰ると', 'した ことを あらわす ことばです。']],
        hint: 'ゆきの きもちを あらわす ことばです。',
        explain: '「どきどきして」が、ゆきの きもちを あらわします。' },
      detail: { q: 'ゆきは、何を 買いに 行きましたか。', ans: 'パン',
        wrongs: [['牛にゅう', '牛にゅうでは ありません。'],
          ['本', '本では ありません。'],
          ['花', '花では ありません。']],
        hint: '1つ目の 文を 読みます。',
        explain: 'ゆきは、パンを 買いに 行きました。' } },
    { title: 'はじめての じてんしゃ',
      paras: [
        'ひろしは、じてんしゃの れんしゅうを して いました。なんども ころびました。「もう やめたいな。」ひろしは、下を むいて 言いました。',
        'お父さんは、じてんしゃの うしろを もって、「前を 見て こいで ごらん。」と 言いました。ひろしは、もう 一回 ペダルを こぎました。',
        '気が つくと、お父さんの 手は はなれて いました。ひろしは、ひとりで 公園を 一回り しました。「やった！」ひろしは、むねを はって 言いました。'],
      scenes: { parts: ['なんども ころぶ', 'お父さんが うしろを もつ', 'ひとりで 公園を 一回りする'],
        extra: '雨で れんしゅうを 休む' },
      kimochi: { q: 'さいごの ひろしの きもちは、どれですか。', ans: 'うれしくて とくいな きもち',
        wrongs: [['もう やめたい きもち', 'それは、ころんで いた ころの きもちです。'],
          ['こわい きもち', 'こわがって いる ようすは ありません。'],
          ['さびしい きもち', 'さびしがって いる ようすは ありません。']],
        evidence: 'むねを はって',
        hint: 'ひろしの ようすを あらわす ことばを さがします。',
        explain: '「やった！」と 言って「むねを はって」いるので、うれしくて とくいなのです。' },
      kotoba: { q: 'さいごの ひろしの きもちが 分かる ことばは、どれですか。', ans: 'むねを はって',
        wrongs: [['下を むいて', 'それは、やめたいと 思って いた ときの ようすです。'],
          ['ペダルを こぎました', 'した ことを あらわす ことばです。'],
          ['公園を 一回り しました', 'した ことを あらわす ことばです。']],
        hint: 'さいごの ばめんの ひろしの ようすです。',
        explain: '「むねを はって」が、とくいな きもちを あらわします。' },
      detail: { q: 'お父さんは、じてんしゃの どこを もって いましたか。', ans: 'うしろ',
        wrongs: [['ハンドル', '「うしろを もって」と 書いて あります。'],
          ['ペダル', '「うしろを もって」と 書いて あります。'],
          ['前の かご', '「うしろを もって」と 書いて あります。']],
        hint: '2つ目の まとまりを 読みます。',
        explain: 'お父さんは、じてんしゃの うしろを もって いました。' } },
    { title: 'なくした 赤い 手ぶくろ',
      paras: [
        '冬の 帰り道、みかは 赤い 手ぶくろを かたほう なくしました。お母さんが あんで くれた 手ぶくろです。みかは、なきそうな 顔で 道を さがしました。',
        'すると、となりの 家の おばあさんが、「これ、あなたのでしょう。」と 言って、手ぶくろを 見せて くれました。門の 前に おちて いたのです。',
        'みかは、「ありがとうございます。」と 言って、手ぶくろを ぎゅっと にぎりました。みかの 顔に えがおが もどりました。'],
      scenes: { parts: ['手ぶくろを なくす', 'おばあさんが 見せて くれる', 'えがおが もどる'],
        extra: '手ぶくろを 買いに 行く' },
      kimochi: { q: '手ぶくろが 見つかった ときの みかの きもちは、どれですか。', ans: 'ほっとして うれしい',
        wrongs: [['かなしい', 'それは、なくした ときの きもちです。'],
          ['おこって いる', 'おこって いる ようすは ありません。'],
          ['こまって いる', '手ぶくろは もう 見つかりました。']],
        evidence: 'えがおが もどりました',
        hint: 'さいごの ばめんの みかの ようすを さがします。',
        explain: '「えがおが もどりました」と あるので、ほっとして うれしいのです。' },
      kotoba: { q: '手ぶくろが 見つかった ときの みかの きもちが 分かる ことばは、どれですか。', ans: 'えがおが もどりました',
        wrongs: [['なきそうな 顔で', 'それは、なくした ときの ようすです。'],
          ['道を さがしました', 'した ことを あらわす ことばです。'],
          ['手ぶくろを 見せて', 'おばあさんが した ことです。']],
        hint: 'さいごの ばめんの ことばです。',
        explain: '「えがおが もどりました」が、うれしい きもちを あらわします。' },
      detail: { q: '手ぶくろは、どこに おちて いましたか。', ans: '門の 前',
        wrongs: [['公園', '「門の 前に おちて いた」と 書いて あります。'],
          ['学校の 前', '「門の 前に おちて いた」と 書いて あります。'],
          ['みかの 家の 中', '「門の 前に おちて いた」と 書いて あります。']],
        hint: '2つ目の まとまりを 読みます。',
        explain: '手ぶくろは、門の 前に おちて いました。' } },
    { title: '高く 上がれ',
      paras: [
        'ゆいと 兄の そうたは、川原で たこを あげました。風が 弱くて、ゆいの たこは なかなか 上がりません。ゆいは、くちびるを とがらせました。',
        '兄は、「風が ふいた ときに、糸を 引いて 走るんだよ。」と 教えて くれました。ゆいは、風を まって、いっしょうけんめい 走りました。',
        'ゆいの たこは、ぐんぐん 高く 上がりました。「見て！あんなに 高いよ。」ゆいは、目を かがやかせて 空を 見上げました。'],
      scenes: { parts: ['たこが 上がらない', '兄が 教えて くれる', 'たこが 高く 上がる'],
        extra: 'たこを 買いに 行く' },
      kimochi: { q: 'たこが 高く 上がった ときの ゆいの きもちは、どれですか。', ans: 'わくわくして うれしい',
        wrongs: [['つまらない', 'それは、たこが 上がらなかった ときの きもちです。'],
          ['こわい', 'こわがって いる ようすは ありません。'],
          ['さびしい', 'さびしがって いる ようすは ありません。']],
        evidence: '目を かがやかせて',
        hint: 'さいごの ばめんの ゆいの ようすを さがします。',
        explain: '「目を かがやかせて」と あるので、わくわくして うれしいのです。' },
      kotoba: { q: 'たこが 上がった ときの ゆいの きもちが 分かる ことばは、どれですか。', ans: '目を かがやかせて',
        wrongs: [['くちびるを とがらせました', 'それは、たこが 上がらない ときの ようすです。'],
          ['いっしょうけんめい 走りました', 'した ことを あらわす ことばです。'],
          ['空を 見上げました', 'した ことを あらわす ことばです。']],
        hint: 'さいごの ばめんの ことばです。',
        explain: '「目を かがやかせて」が、わくわくする きもちを あらわします。' },
      detail: { q: '兄は、いつ 糸を 引いて 走ると 教えましたか。', ans: '風が ふいた とき',
        wrongs: [['風が やんだ とき', '「風が ふいた ときに」と 言って います。'],
          ['たこが おちた とき', '「風が ふいた ときに」と 言って います。'],
          ['朝 おきた とき', '「風が ふいた ときに」と 言って います。']],
        hint: '兄の ことばを 読みます。',
        explain: '兄は「風が ふいた ときに、糸を 引いて 走るんだよ。」と 教えました。' } },
    { title: 'うさぎの 当番',
      paras: [
        '二年生の 教室では、うさぎの ミミを かって います。今週は、あおいが せわを する 当番です。でも、あおいは うさぎに さわるのが 少し こわいのです。',
        'あおいは、先生に 教わった とおり、そっと 草を さし出しました。ミミは、はなを ひくひく させて、草を 食べはじめました。',
        'ミミは、あおいの 手に 顔を すりよせて きました。あおいは、ミミの せなかを なでながら、「かわいいね。」と ほほえみました。'],
      scenes: { parts: ['当番に なって こわがる', 'そっと 草を さし出す', 'ミミが 顔を すりよせる'],
        extra: 'ミミと 公園へ 行く' },
      kimochi: { q: 'さいごの あおいの きもちは、どれですか。', ans: 'やさしい きもちで うれしい',
        wrongs: [['こわい', 'こわかったのは、はじめの ころです。'],
          ['おこって いる', 'おこって いる ようすは ありません。'],
          ['かなしい', 'かなしんで いる ようすは ありません。']],
        evidence: 'ほほえみました',
        hint: 'さいごの ばめんの あおいの ようすを さがします。',
        explain: '「かわいいね。」と 言って「ほほえみました」と あるので、うれしいのです。' },
      kotoba: { q: 'さいごの あおいの きもちが 分かる ことばは、どれですか。', ans: 'ほほえみました',
        wrongs: [['少し こわいのです', 'それは、はじめの きもちです。'],
          ['草を さし出しました', 'した ことを あらわす ことばです。'],
          ['せなかを なでながら', 'した ことを あらわす ことばです。']],
        hint: 'さいごの ばめんの ことばです。',
        explain: '「ほほえみました」が、うれしい きもちを あらわします。' },
      detail: { q: 'あおいは、ミミに 何を さし出しましたか。', ans: '草',
        wrongs: [['にんじん', '「草を さし出しました」と 書いて あります。'],
          ['水', '「草を さし出しました」と 書いて あります。'],
          ['パン', '「草を さし出しました」と 書いて あります。']],
        hint: '2つ目の まとまりを 読みます。',
        explain: 'あおいは、ミミに 草を さし出しました。' } }
  ];
  /* 感想・音読は自動採点しない。自分でたしかめるチェックリストの
     □に入れる形で、答えが1つに決まる部分だけを問題にする。 */
  var MONOGATARI_CHECKS = [
    { title: '声に 出して 読む チェック',
      items: ['文の きれ目で、少し とまる', '「。」で、少し とまる'],
      ans: '人に 聞こえる 声で 読む',
      wrongs: [['とても 小さな 声で 読む', '人に 聞こえる 声で 読みます。'],
        ['できるだけ はやく 読む', 'はやすぎると 聞きとれません。'],
        ['ことばを 1つずつ くぎって 読む', '文の きれ目で とまります。ことばごとには くぎりません。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「人に 聞こえる 声で 読む」が 入ります。' },
    { title: '声に 出して 読む チェック',
      items: ['ことばを まちがえずに 読む', '人の 言う ことを まねる'],
      ans: 'きもちを こめて 読む',
      wrongs: [['ずっと 同じ ちょうしで 読む', 'ばめんや きもちを 思って 読みます。'],
        ['字を とばして 読む', 'とばすと 分からなく なります。'],
        ['本を とじて 読む', 'とじると 読めません。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「きもちを こめて 読む」が 入ります。' },
    { title: '声に 出して 読む チェック',
      items: ['「」の ことばは、言う 人らしく 読む', 'はやく 読むより、はっきり 読む'],
      ans: 'さいごまで 読む',
      wrongs: [['まん中で やめる', 'さいごまで 読みます。'],
        ['ぎゃくから 読む', 'はじめから 読みます。'],
        ['絵だけを 見る', '文も 読みます。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「さいごまで 読む」が 入ります。' },
    { title: '声に 出して 読む チェック',
      items: ['読む 前に、だい名を 読む', '出て くる 人を たしかめる'],
      ans: 'ばめんを 思って 読む',
      wrongs: [['だい名だけ 読んで おわる', 'お話を さいごまで 読みます。'],
        ['出て くる 人を とばして 読む', '出て くる 人を たしかめながら 読みます。'],
        ['ばめんが かわっても 同じ ちょうしで 読む', 'ばめんを 思いうかべて 読みます。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「ばめんを 思って 読む」が 入ります。' },
    { title: 'かんそうを 言う チェック',
      items: ['心に のこった ところを 言う', 'その わけを 言う'],
      ans: 'すきな ばめんを 言う',
      wrongs: [['本の ねだんを 言う', 'かんそうでは ありません。'],
        ['だい名だけを 言う', 'どこが すきかも 言います。'],
        ['何も 言わない', '思った ことを 言います。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「すきな ばめんを 言う」が 入ります。' },
    { title: 'かんそうを 言う チェック',
      items: ['出て くる 人の きもちを 言う', '自分の 思った ことを 言う'],
      ans: '友だちの かんそうも 聞く',
      wrongs: [['友だちの 話を 聞かない', '友だちの かんそうも 聞きます。'],
        ['大きな 声で さけぶ', 'さけぶと 聞きとりにくく なります。'],
        ['友だちの かんそうに すぐ「ちがう」と 言う', 'まず さいごまで 聞きます。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「友だちの かんそうも 聞く」が 入ります。' },
    { title: 'かんそうを 言う チェック',
      items: ['おもしろかった ところを 言う', 'びっくりした ところを 言う'],
      ans: 'どうして そう 思ったか 言う',
      wrongs: [['本の ねだんを 言う', 'かんそうでは ありません。'],
        ['ページの 数だけを 言う', 'かんそうでは ありません。'],
        ['友だちの かんそうを わらう', 'わらっては いけません。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「どうして そう 思ったか 言う」が 入ります。' },
    { title: 'かんそうを 言う チェック',
      items: ['自分だったら どうするか 考える', 'つぎは どうなるか 考える'],
      ans: '思った ことを ことばに する',
      wrongs: [['思った ことを かくす', 'ことばに して 言います。'],
        ['ちがう 話を はじめる', 'お話の かんそうを 言います。'],
        ['だい名だけを 言う', '思った ことを ことばに します。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「思った ことを ことばに する」が 入ります。' }
  ];
  var MONOGATARI_RULES = [
    { q: 'ものがたりを 読む とき、まず たしかめる ことは どれですか。',
      choices: ['だれが 出て くるか', '本の ページの 数', '本の ねだん', 'さいごの ページの 絵だけ'],
      answer: 0, hint: '出て くる 人に 目を つけます。',
      explain: 'まず、だれが 出て くるかを たしかめます。',
      machigai: ['', 'ページの 数では お話が 分かりません。',
        'ねだんでは お話が 分かりません。', 'さいごの 絵だけでは お話が 分かりません。'] },
    { q: 'ばめんの じゅんじょは、どのように 読みますか。',
      choices: ['はじめ・つぎ・さいごの じゅんに 読む', 'さいごだけを 読む',
        'まん中だけを 読む', 'ぎゃくに 読む'],
      answer: 0, hint: 'じゅんばんを 考えます。',
      explain: 'はじめ・つぎ・さいごの じゅんに 読みます。',
      machigai: ['', 'さいごだけでは 分かりません。',
        'まん中だけでは 分かりません。', 'ぎゃくに 読むと 分かりにくく なります。'] },
    { q: '出て くる 人の きもちは、どこから 分かりますか。',
      choices: ['言った ことばや ようすから', '本の 色から', 'ページの 数から', '書いた 人の 名前から'],
      answer: 0, hint: 'ことばや ようすを さがします。',
      explain: '言った ことばや ようすから、きもちが 分かります。',
      machigai: ['', '本の 色では 分かりません。',
        'ページの 数では 分かりません。', '書いた 人の 名前では 分かりません。'] },
    { q: '「にこにこして」は、どんな きもちを あらわしますか。',
      choices: ['うれしい きもち', 'かなしい きもち', 'こわい きもち', 'おこった きもち'],
      answer: 0, hint: 'わらって いる ようすです。',
      explain: '「にこにこして」は、うれしい きもちを あらわします。',
      machigai: ['', 'かなしい ようすでは ありません。',
        'こわい ようすでは ありません。', 'おこった ようすでは ありません。'] },
    { q: 'かんそうを 言う とき、大切なのは どれですか。',
      choices: ['心に のこった ところと、その わけを 言う', '何も 言わない',
        '友だちの かんそうを わらう', '本の ねだんを 言う'],
      answer: 0, hint: '思った ことと わけを 言います。',
      explain: '心に のこった ところと、その わけを 言います。',
      machigai: ['', '思った ことを 言います。',
        'わらっては いけません。', 'ねだんは かんそうでは ありません。'] },
    { q: '声に 出して 読む とき、よい 読み方は どれですか。',
      choices: ['文の きれ目で 少し とまって 読む', '字を とばして 読む',
        'ずっと 同じ 高さの 声で つづけて 読む', 'ぎゃくから 読む'],
      answer: 0, hint: '聞く 人に 分かりやすく 読みます。',
      explain: '文の きれ目で 少し とまって 読むと、分かりやすく なります。',
      machigai: ['', 'とばすと 分からなく なります。',
        'きれ目で とまらないと、分かりにくく なります。', 'はじめから 読みます。'] },
    { q: '「」の中の ことばは、何ですか。',
      choices: ['出て くる 人の 言った ことば', '絵の 名前', 'だい名', 'ページの 数'],
      answer: 0, hint: '言う ときの ことばです。',
      explain: '「」の中は、出て くる 人の 言った ことばです。',
      machigai: ['', '絵の 名前では ありません。',
        'だい名では ありません。', 'ページの 数では ありません。'] },
    { q: 'ものがたりの さいごに 読む ことは、どれですか。',
      choices: ['どう なったか', 'だい名', '出て くる 人の 名前だけ', '本の ページの 数'],
      answer: 0, hint: 'お話の おわりを 考えます。',
      explain: 'さいごには、どう なったかを 読みます。',
      machigai: ['', 'だい名は はじめに 読みます。',
        '名前だけでは、お話が どう おわったか 分かりません。', 'ページの 数では ありません。'] }
  ];

  function yomuVisual(text) {
    return { type: 'yomu', title: text.title, paras: text.paras };
  }
  function yomuSentences(text) {
    var out = [];
    text.paras.forEach(function (p) {
      p.split('。').forEach(function (s) {
        if (s) out.push(s + '。');
      });
    });
    return out;
  }
  function yomuOrderQuestion(rng, text, set, kind, index, verb) {
    var p = set.parts;
    if (rng.int(2) === 0) {
      var seq = function (a) { return a.join(' → '); };
      var cs = choiceSet(rng, seq(p), [
        { w: seq([p[2], p[1], p[0]]),
          msg: 'ぎゃくの じゅんじょに なって います。はじめの ことから 考えます。' },
        { w: seq([p[1], p[0], p[2]]), msg: 'はじめと つぎが 入れかわって います。' },
        { w: seq([p[0], p[2], p[1]]), msg: 'つぎと さいごが 入れかわって います。' }]);
      return {
        text: '「' + text.title + '」を、じゅんじょよく ならべた ものは、どれですか。',
        visual: yomuVisual(text),
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '文を はじめから 読んで、じゅんばんを たしかめます。',
        explain: 'はじめ・つぎ・さいごの じゅんじょです。',
        check: { kind: kind, index: index, form: 'order', ans: seq(p) }
      };
    }
    var pos = rng.int(3);
    var labels = ['はじめ', 'つぎ', 'さいご'];
    var cs2 = choiceSet(rng, p[pos],
      p.filter(function (_, j) { return j !== pos; }).map(function (t) {
        return { w: t, msg: 'それは「' + labels[p.indexOf(t)] + '」の ことです。' };
      }).concat([{ w: set.extra,
        msg: 'それは、この 文には 書いて いません。' }]));
    return {
      text: '「' + text.title + '」で、「' + labels[pos] + '」に ' + verb + 'のは、どれですか。',
      visual: yomuVisual(text),
      choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
      hint: '文を はじめから 読んで、じゅんばんを たしかめます。',
      explain: '「' + labels[pos] + '」に ' + verb + 'のは「' + p[pos] + '」です。',
      check: { kind: kind, index: index, form: 'part', pos: pos, ans: p[pos] }
    };
  }
  function makeKokugo13(rng, level, mode) {
    var kinds = ['setsumei-toi', 'setsumei-kotae'];
    if (level >= 1) kinds.push('setsumei-daiji', 'setsumei-order');
    if (level >= 2) kinds.push('setsumei-detail');
    if (level >= 3) kinds.push('setsumei-rule');
    var kind = rng.pick(kinds);
    if (kind === 'setsumei-rule') return ruleQuestion(rng, SETSUMEI_RULES, kind);
    var i = rng.int(SETSUMEI_TEXTS.length), text = SETSUMEI_TEXTS[i];

    if (kind === 'setsumei-toi') {
      var sents = yomuSentences(text);
      var toi = sents.filter(function (s) { return /でしょうか。$|ですか。$/.test(s); })[0];
      var others = rng.shuffle(sents.filter(function (s) { return s !== toi; })).slice(0, 3);
      var cs = choiceSet(rng, toi, others.map(function (s) {
        return { w: s, msg: 'その 文は、たずねて いる 文では ありません。' };
      }));
      return {
        text: '「' + text.title + '」の といの 文は、どれですか。',
        visual: yomuVisual(text),
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「でしょうか。」と たずねて いる 文を さがします。',
        explain: 'といの 文は「' + toi + '」です。',
        check: { kind: kind, index: i, ans: toi }
      };
    }
    if (kind === 'setsumei-kotae') {
      var cs2 = choiceSet(rng, text.kotae.ans, text.kotae.wrongs.map(function (w) {
        return { w: w[0], msg: w[1] };
      }));
      var toiSent = yomuSentences(text).filter(function (s) {
        return /でしょうか。$|ですか。$/.test(s);
      })[0];
      return {
        text: '「' + toiSent + '」の 答えは、どれですか。',
        visual: yomuVisual(text),
        choices: cs2.choices, answer: cs2.answer, machigai: cs2.machigai,
        hint: text.kotae.hint, explain: text.kotae.explain,
        check: { kind: kind, index: i, ans: text.kotae.ans }
      };
    }
    if (kind === 'setsumei-daiji') {
      var cs3 = choiceSet(rng, text.daiji.word, text.daiji.wrongs.map(function (w) {
        return { w: w, msg: 'その ことばは、何回も 出て きません。' };
      }));
      return {
        text: '「' + text.title + '」で、何回も 出て くる たいせつな ことばは、どれですか。',
        visual: yomuVisual(text),
        choices: cs3.choices, answer: cs3.answer, machigai: cs3.machigai,
        hint: 'くりかえし 出て くる ことばを 数えて みます。',
        explain: '「' + text.daiji.word + '」が 何回も 出て きます。',
        check: { kind: kind, index: i, ans: text.daiji.word }
      };
    }
    if (kind === 'setsumei-order') {
      return yomuOrderQuestion(rng, text, text.order, kind, i, '書いて ある');
    }
    var cs4 = choiceSet(rng, text.detail.ans, text.detail.wrongs.map(function (w) {
      return { w: w[0], msg: w[1] };
    }));
    return {
      text: text.detail.q,
      visual: yomuVisual(text),
      choices: cs4.choices, answer: cs4.answer, machigai: cs4.machigai,
      hint: text.detail.hint, explain: text.detail.explain,
      check: { kind: kind, index: i, ans: text.detail.ans }
    };
  }
  function makeKokugo14(rng, level, mode) {
    var kinds = ['mono-order', 'mono-kimochi'];
    if (level >= 1) kinds.push('mono-kotoba', 'mono-detail');
    if (level >= 2) kinds.push('mono-check');
    if (level >= 3) kinds.push('mono-rule');
    var kind = rng.pick(kinds);
    if (kind === 'mono-rule') return ruleQuestion(rng, MONOGATARI_RULES, kind);
    if (kind === 'mono-check') {
      return checkQuestion(rng, MONOGATARI_CHECKS, kind,
        function () {
          return '自分で たしかめる チェックリストです。□に 入れる ものは、どれですか。';
        });
    }
    var i = rng.int(MONOGATARI_TEXTS.length), text = MONOGATARI_TEXTS[i];
    if (kind === 'mono-order') {
      return yomuOrderQuestion(rng, text, text.scenes, kind, i, 'ある');
    }
    var x = kind === 'mono-kimochi' ? text.kimochi
      : kind === 'mono-kotoba' ? text.kotoba : text.detail;
    var cs = choiceSet(rng, x.ans, x.wrongs.map(function (w) {
      return { w: w[0], msg: w[1] };
    }));
    return {
      text: x.q,
      visual: yomuVisual(text),
      choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
      hint: x.hint, explain: x.explain,
      check: { kind: kind, index: i, ans: x.ans }
    };
  }


  /* ---- 国15 読書の きろく ----
     読書に親しむ単元（知⑶エ）。読んだ本のきろくカードは自己申告・
     記録のみという設計（設計書§2-2）のため、自分の本の題名や
     名前を入力・保存する形にはしない。あいことば32字の記録方式も
     変えない。答えが1つに決まる部分（本のえらび方・きろくカードに
     書くこと・しょうかいのじゅんじょ・図書室のつかい方・たなの
     なかま分け）だけを問題にし、自分の読書の見直しは
     チェックリストの□に入れる自己チェック形式にする。
     本の題名・場面はすべて自作（実在の本・人の名前は使わない）。
     「記録・題名・紹介・選ぶ・借りる・返す・並ぶ・置く・終わる・
     次・順序・図鑑・物語・説明・気持ち・全部・様子・言葉・場面・
     感想・好き・猫・短い・難しい・静か・破る・折る・汚す・守る・
     約束・表紙・目次・探す・忘れる・理由・種類・料理・運動・
     動物・植物・宇宙・歴史・冒険」は1・2年の漢字ではないので
     「きろく・だい名・しょうかい・えらぶ・かりる・かえす・ならぶ・
     おく・おわる・つぎ・じゅんじょ・図かん・ものがたり・せつめい・
     きもち・ぜんぶ・ようす・ことば・ばめん・かんそう・すき・ねこ・
     みじかい・むずかしい・しずか・やぶる・おる・よごす・まもる・
     やくそく・ひょうし・もくじ・さがす・わすれる・わけ・なかま・
     りょうり・うんどう・どうぶつ・しょくぶつ・うちゅう・れきし・
     ぼうけん」と書く。書いた人は「書いた人」と書く。 */
  /* 国15：本のえらび方 */
  var DOKUSHO_ERABU = [
    { scene: 'どうぶつが すきです。図書室で 本を えらびます。',
      ans: 'だい名と 絵を 見て、どうぶつの 本を えらぶ',
      wrongs: [['大きい 本を えらぶ', '大きさだけでは、読みたい 本か 分かりません。'],
        ['赤い 本を えらぶ', '色だけでは、読みたい 本か 分かりません。'],
        ['友だちと 同じ 本を えらぶ', '自分が 読みたい 本を えらびます。']],
      hint: '読みたい ことを 考えて えらびます。',
      explain: 'だい名と 絵を 見ると、読みたい 本が 分かります。' },
    { scene: '字が 多くて、むずかしそうな 本が あります。',
      ans: '絵の 多い 本や、みじかい 本から 読む',
      wrongs: [['読まずに あきらめる', '読みやすい 本から 読んで みましょう。'],
        ['さいごの ページだけ 読む', 'はじめから 読むと、お話が 分かります。'],
        ['まん中だけ 読む', 'はじめから じゅんに 読みます。']],
      hint: '読みやすい 本から はじめます。',
      explain: '絵の 多い 本や みじかい 本から 読むと、読みやすく なります。' },
    { scene: '海の 生きものを 知りたいです。',
      ans: '図かんや、海の 本を さがす',
      wrongs: [['車の 本を さがす', '海の 生きものは、図かんや 海の 本に のって います。'],
        ['りょうりの 本を さがす', '海の 生きものは、図かんや 海の 本に のって います。'],
        ['本を 読まずに 思うだけに する', '本を 読むと、くわしく 分かります。']],
      hint: '知りたい ことが のって いる 本を さがします。',
      explain: '図かんや 海の 本を 読むと、海の 生きものが 分かります。' },
    { scene: '読んだ ことの ない 本を えらびます。',
      ans: 'だい名と、はじめの ページを 見て えらぶ',
      wrongs: [['さいごの ページだけ 見て きめる', 'おわりが 分かって しまいます。'],
        ['ひょうしの 色だけ 見て きめる', '色だけでは、本の ことが 分かりません。'],
        ['いちばん 上の たなの 本を えらぶ', 'ばしょでは なく、だい名と 絵を 見て えらびます。']],
      hint: '本の ことが 分かる ところを 見ます。',
      explain: 'だい名と はじめの ページを 見ると、読みたい 本か 分かります。' },
    { scene: '友だちが「この 本、おもしろかったよ」と 言いました。',
      ans: 'しょうかいを 聞いて、読んで みる',
      wrongs: [['「ぼくは 読まない」と すぐ きめる', 'しょうかいは、本を えらぶ 手がかりに なります。'],
        ['だい名だけ 聞いて わすれる', 'どこが おもしろいかも 聞いて みましょう。'],
        ['何も 聞かない', '友だちの しょうかいを 聞いて みましょう。']],
      hint: '友だちの 話は、本を えらぶ 手がかりです。',
      explain: '友だちの しょうかいを 聞くと、読みたい 本が 見つかります。' },
    { scene: '長い 本を 読みたいです。',
      ans: '毎日、少しずつ 読む',
      wrongs: [['1日で むりに 読む', '少しずつ 読むと、つづけやすく なります。'],
        ['まん中だけ 読む', 'はじめから じゅんに 読みます。'],
        ['読まずに きろくカードに 書く', '読んでから、きろくカードに 書きます。']],
      hint: '少しずつ 読むと、つづけられます。',
      explain: '長い 本は、毎日 少しずつ 読むと 読めます。' },
    { scene: 'すきな 本を、もう 一回 読みたいです。',
      ans: '同じ 本を もう 一回 読んでも よい',
      wrongs: [['同じ 本は 読んでは いけない', 'すきな 本は、何回 読んでも よいです。'],
        ['きろくカードに 書いては いけない', '読んだ 本は、きろくカードに 書けます。'],
        ['ほかの 本を 先に ぜんぶ 読まないと いけない', 'すきな 本は、いつでも もう 一回 読めます。']],
      hint: 'すきな 本は、何回でも 読めます。',
      explain: '同じ 本を もう 一回 読むと、新しい 気づきが あります。' },
    { scene: '新しい 本を 見つけたいです。',
      ans: '本の たなを 見て、気になる だい名を さがす',
      wrongs: [['いつも 読む 本の たなだけを 見る', 'ほかの たなも 見ると、新しい 本が 見つかります。'],
        ['本の あつさだけで きめる', 'あつさでは 中みが 分かりません。だい名を 見ます。'],
        ['友だちが もって いる 本を とる', '友だちが 読んで いる 本は とりません。']],
      hint: 'たなの 本の だい名を 見て みましょう。',
      explain: 'たなを 見て 気になる だい名を さがすと、新しい 本が 見つかります。' }
  ];
  /* 国15：きろくカードに書くこと（本と場面は自作） */
  /* まちがいは「ほかの らんに 書く こと」に して、らんの ちがいを 考えさせる */
  var DOKUSHO_CARD = [
    { book: '「うみの たんけん」', ask: 'だい名',
      ans: 'うみの たんけん',
      wrongs: [['もりの ゆうびん', 'それは ちがう 本の だい名です。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。'],
        ['さかなの 絵が たくさん あった ところ', 'それは「おもしろかったところ」に 書きます。']],
      hint: '読んだ 本の 名前を 書きます。',
      explain: 'だい名には「うみの たんけん」と 書きます。' },
    { book: '「もりの ゆうびん」', ask: '書いた人',
      ans: 'ひょうしに 書いて ある、書いた人の 名前',
      wrongs: [['もりの ゆうびん', 'それは だい名です。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。'],
        ['お話に 出てくる どうぶつの 名前', 'それは「出てくる人」です。書いた人は、本を 書いた 人です。']],
      hint: '本の ひょうしを 見て みましょう。',
      explain: '書いた人は、本の ひょうしに 書いて あります。' },
    { book: '「ほしの ランプ」', ask: '読んだ日',
      ans: '読んだ 日の 月と 日',
      wrongs: [['友だちの たんじょう日', '読んだ日には、自分が 読んだ 日を 書きます。'],
        ['本を かりた 日', '読んだ日には、読んだ 日を 書きます。'],
        ['ほしの ランプ', 'それは だい名です。']],
      hint: 'いつ 読んだかを 書きます。',
      explain: '読んだ日には、読んだ 日の 月と 日を 書きます。' },
    { book: '「うみの たんけん」', ask: 'おもしろかったところ',
      ans: 'さかなの 絵が たくさん あった ところ',
      wrongs: [['うみの たんけん', 'それは だい名です。'],
        ['書いた人の 名前', 'それは「書いた人」の らんに 書きます。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。']],
      hint: '本の 中の ことを 思い出して 書きます。',
      explain: 'おもしろかったところには、本の 中の ことを 書きます。' },
    { book: '「ゆきの日の やくそく」', ask: '思ったこと',
      ans: 'ゆきで あそびたく なった',
      wrongs: [['ゆきの日の やくそく', 'それは だい名です。'],
        ['書いた人の 名前', 'それは「書いた人」の らんに 書きます。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。']],
      hint: '本を 読んで 思った ことを 書きます。',
      explain: '思ったことには、かんそうを 書きます。' },
    { book: '「かぜの 手紙」', ask: 'すきなところ',
      ans: '手紙が 風に のって とぶ ところ',
      wrongs: [['かぜの 手紙', 'それは だい名です。'],
        ['書いた人の 名前', 'それは「書いた人」の らんに 書きます。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。']],
      hint: '本の 中の すきな ところを 書きます。',
      explain: 'すきなところには、本の 中の ことを 書きます。' },
    { book: '「大きな かぼちゃ」', ask: '出てくる人',
      ans: 'かぼちゃを そだてた おじいさん',
      wrongs: [['大きな かぼちゃ', 'それは だい名です。'],
        ['書いた人の 名前', '書いた人は 本を 書いた 人で、お話に 出てくる 人とは ちがいます。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。']],
      hint: 'お話に 出て くる 人を 思い出します。',
      explain: '出てくる人には、お話の 人を 書きます。' },
    { book: '「あめの日の かさ」', ask: 'つぎに読みたい本',
      ans: '雨の 日の お話の 本',
      wrongs: [['あめの日の かさ', 'それは いま 読んだ 本です。つぎに 読みたい 本を 書きます。'],
        ['書いた人の 名前', 'それは「書いた人」の らんに 書きます。'],
        ['読んだ 日の 月と 日', 'それは「読んだ日」の らんに 書きます。']],
      hint: 'つぎに 読みたい 本を 考えて 書きます。',
      explain: 'つぎに読みたい本を 書くと、本を えらびやすく なります。' }
  ];
  /* 国15：たなのなかま分け（同じなかまの本は近くのたなに並ぶ） */
  var DOKUSHO_NAKAMA = [
    { cat: 'どうぶつ', shelf: ['犬の 本', 'ねこの 本', 'うさぎの 本'],
      ans: '馬の 本',
      wrongs: [['車の 本', '車は どうぶつでは ありません。'],
        ['星の 本', '星は どうぶつでは ありません。'],
        ['りょうりの 本', 'りょうりは どうぶつでは ありません。']],
      hint: 'たなの 本は、みんな どうぶつの 本です。',
      explain: '馬も どうぶつなので、同じ たなに ならびます。' },
    { cat: 'うみ', shelf: ['さかなの 本', '貝の 本', '船の 本'],
      ans: '海の 本',
      wrongs: [['山の 本', '山は うみの なかまでは ありません。'],
        ['車の 本', '車は うみの なかまでは ありません。'],
        ['花の 本', '花は うみの なかまでは ありません。']],
      hint: 'たなの 本は、みんな うみの なかまです。',
      explain: '海の 本も、うみの なかまの たなに ならびます。' },
    { cat: 'そら', shelf: ['星の 本', '月の 本', '雲の 本'],
      ans: '空の 本',
      wrongs: [['さかなの 本', 'さかなは そらの なかまでは ありません。'],
        ['犬の 本', '犬は そらの なかまでは ありません。'],
        ['車の 本', '車は そらの なかまでは ありません。']],
      hint: 'たなの 本は、みんな そらの なかまです。',
      explain: '空の 本も、そらの なかまの たなに ならびます。' },
    { cat: 'しょくぶつ', shelf: ['花の 本', '木の 本', '草の 本'],
      ans: '森の 本',
      wrongs: [['馬の 本', '馬は しょくぶつでは ありません。'],
        ['船の 本', '船は しょくぶつでは ありません。'],
        ['星の 本', '星は しょくぶつでは ありません。']],
      hint: 'たなの 本は、みんな しょくぶつの 本です。',
      explain: '森の 本も、しょくぶつの なかまの たなに ならびます。' },
    { cat: 'のりもの', shelf: ['車の 本', '船の 本', '電車の 本'],
      ans: 'ひこうきの 本',
      wrongs: [['ねこの 本', 'ねこは のりものでは ありません。'],
        ['花の 本', '花は のりものでは ありません。'],
        ['星の 本', '星は のりものでは ありません。']],
      hint: 'たなの 本は、みんな のりものの 本です。',
      explain: 'ひこうきも のりものなので、同じ たなに ならびます。' },
    { cat: 'てんき', shelf: ['雨の 本', '雪の 本', '風の 本'],
      ans: '雲の 本',
      wrongs: [['犬の 本', '犬は てんきの なかまでは ありません。'],
        ['車の 本', '車は てんきの なかまでは ありません。'],
        ['貝の 本', '貝は てんきの なかまでは ありません。']],
      hint: 'たなの 本は、みんな てんきの なかまです。',
      explain: '雲の 本も、てんきの なかまの たなに ならびます。' },
    { cat: 'おんがく', shelf: ['歌の 本', '音の 本', 'ピアノの 本'],
      ans: 'たいこの 本',
      wrongs: [['さかなの 本', 'さかなは おんがくの なかまでは ありません。'],
        ['山の 本', '山は おんがくの なかまでは ありません。'],
        ['車の 本', '車は おんがくの なかまでは ありません。']],
      hint: 'たなの 本は、みんな おんがくの 本です。',
      explain: 'たいこの 本も、おんがくの なかまの たなに ならびます。' },
    { cat: 'べんきょう', shelf: ['国語の 本', '算数の 本', '理科の 本'],
      ans: '図工の 本',
      wrongs: [['ねこの 本', 'ねこは べんきょうの なかまでは ありません。'],
        ['船の 本', '船は べんきょうの なかまでは ありません。'],
        ['星の 本', '星は べんきょうの なかまでは ありません。']],
      hint: 'たなの 本は、みんな べんきょうの 本です。',
      explain: '図工の 本も、べんきょうの なかまの たなに ならびます。' }
  ];
  /* 国15：しょうかいのじゅんじょ（だい名→おもしろかったところ→わけ） */
  var DOKUSHO_SHOUKAI = [
    { title: '「うみの たんけん」',
      parts: ['だい名は「うみの たんけん」', 'さかなの 絵が 多い', '海が すきな 人に 読んで ほしい'],
      extra: '本を かりた 日' },
    { title: '「もりの ゆうびん」',
      parts: ['だい名は「もりの ゆうびん」', '手紙を とどける ところ', 'やさしい きもちに なる'],
      extra: '本の ねだん' },
    { title: '「ほしの ランプ」',
      parts: ['だい名は「ほしの ランプ」', '星が 光る ところ', '夜空が すきな 人に 読んで ほしい'],
      extra: '本の ページの 数' },
    { title: '「ゆきの日の やくそく」',
      parts: ['だい名は「ゆきの日の やくそく」', 'ゆきだるまを 作る ところ', '冬に 読むと たのしい'],
      extra: 'きのうの 天気' },
    { title: '「かぜの 手紙」',
      parts: ['だい名は「かぜの 手紙」', '手紙が とぶ ところ', 'ドキドキする お話'],
      extra: '本を 読んだ ばしょ' },
    { title: '「大きな かぼちゃ」',
      parts: ['だい名は「大きな かぼちゃ」', 'かぼちゃが そだつ ところ', 'びっくりする お話'],
      extra: '本の ひょうしの 色' },
    { title: '「あめの日の かさ」',
      parts: ['だい名は「あめの日の かさ」', 'ねこに かさを かける ところ', 'やさしい きもちに なる'],
      extra: '本を かりた 日' },
    { title: '「まよいの 子犬」',
      parts: ['だい名は「まよいの 子犬」', '子犬が 家に 帰る ところ', '犬が すきな 人に 読んで ほしい'],
      extra: '本の ページの 数' }
  ];
  /* 国15：図書室のつかい方 */
  var DOKUSHO_TOSHOSHITSU = [
    { scene: '図書室で 本を かりたいです。',
      ans: 'かりる 手つづきを してから、もって 行く',
      wrongs: [['だまって もって 帰る', 'かりる 手つづきを してから もって 行きます。'],
        ['走って もって 行く', '図書室では 走りません。'],
        ['かくして もって 行く', 'かりる 手つづきを してから もって 行きます。']],
      hint: '本を かりる ときの やくそくを 考えます。',
      explain: 'かりる 手つづきを してから、本を もって 行きます。' },
    { scene: '読みおわった 本が あります。',
      ans: 'もとの たなに もどす',
      wrongs: [['ゆかに おく', '本は もとの たなに もどします。'],
        ['友だちの かばんに 入れる', '本は もとの たなに もどします。'],
        ['かくして おく', 'みんなが 読めるように、たなに もどします。']],
      hint: 'つぎの 人が 見つけられるように します。',
      explain: '読みおわった 本は、もとの たなに もどします。' },
    { scene: '図書室で 友だちと 話します。',
      ans: '小さな 声で しずかに 話す',
      wrongs: [['大きな 声で 話す', '本を 読む 人の じゃまに なります。'],
        ['わらって さわぐ', '図書室では しずかに します。'],
        ['走りながら 話す', '図書室では 走りません。']],
      hint: '図書室は 本を 読む ばしょです。',
      explain: '図書室では、小さな 声で しずかに 話します。' },
    { scene: '本の ページを めくります。',
      ans: 'そっと めくる',
      wrongs: [['ページを やぶる', '本は 大切に します。'],
        ['ページを おる', '本は 大切に します。'],
        ['ページに 線を 引く', '本に 書いては いけません。']],
      hint: '本を 大切に する めくり方を 考えます。',
      explain: 'ページは、そっと めくります。' },
    { scene: 'かりた 本を 家で 読みます。',
      ans: 'きれいな 手で 読む',
      wrongs: [['ジュースを こぼす', '本が よごれて しまいます。'],
        ['ゆかに おいて ふむ', '本は 大切に します。'],
        ['ねむりながら 読む', '目を あけて 読むと、お話が よく 分かります。']],
      hint: '本を よごさない 読み方を 考えます。',
      explain: 'きれいな 手で 読むと、本を 大切に できます。' },
    { scene: 'かりた 本の かえす日が 近づきました。',
      ans: 'かえす日までに 図書室へ もって 行く',
      wrongs: [['ずっと 家に おく', 'かえす日までに もどします。'],
        ['友だちに あげる', 'かりた 本は 図書室へ もどします。'],
        ['かくして おく', 'かえす日までに もどします。']],
      hint: 'かりた 本は、もどす 日が きまって います。',
      explain: 'かえす日までに、図書室へ もって 行きます。' },
    { scene: '本の ページが やぶれて います。',
      ans: '先生に 言う',
      wrongs: [['だまって たなに もどす', '先生に 言うと、直して もらえます。'],
        ['自分で セロハンテープを はる', '先生に 言って、直し方を 聞きます。'],
        ['そのまま 家に もって 帰る', '先生に 言って、直して もらいます。']],
      hint: 'こわれた 本は、先生に 言います。',
      explain: 'やぶれた 本は、先生に 言います。' },
    { scene: '読みたい 本が 見つかりません。',
      ans: '先生や 友だちに 聞く',
      wrongs: [['大きな 声で よぶ', '図書室では しずかに します。'],
        ['たなの 本を ぜんぶ ゆかに 出す', '本は 大切に します。たなの 本は そのままに します。'],
        ['すぐに あきらめる', '先生や 友だちに 聞いて みましょう。']],
      hint: '分からない ときは、聞いて みましょう。',
      explain: '先生や 友だちに 聞くと、本が 見つかります。' }
  ];
  /* 国15：自己チェック（自分の読書を見直すチェックリスト） */
  var DOKUSHO_CHECKS = [
    { title: '読書の チェック', items: ['読みたい 本を えらんだ', 'はじめから 読んだ'],
      ans: 'さいごまで 読んだ',
      wrongs: [['さいごの ページだけ 見た', 'さいごまで 読む ことを たしかめます。'],
        ['絵だけを 見た', '文も 読みます。'],
        ['とちゅうで やめた', 'さいごまで 読みます。']],
      hint: '自分で たしかめる ことを 考えます。',
      explain: '□には「さいごまで 読んだ」が 入ります。' },
    { title: 'きろくカードの チェック', items: ['だい名を 書いた', '書いた人を 書いた'],
      ans: 'おもしろかったところを 書いた',
      wrongs: [['本の ねだんを 書いた', 'きろくカードには 書きません。'],
        ['本の ページの 数を 書いた', 'きろくカードには、おもしろかったところを 書きます。'],
        ['友だちの 名前を 書いた', 'きろくカードには、本の ことを 書きます。']],
      hint: 'きろくカードに 書く ことを たしかめます。',
      explain: '□には「おもしろかったところを 書いた」が 入ります。' },
    { title: 'しょうかいの チェック', items: ['だい名を 言える', 'おもしろかったところを 言える'],
      ans: '読んで ほしい わけを 言える',
      wrongs: [['本の ねだんを 言える', 'しょうかいで つたえる ことでは ありません。'],
        ['さいごの おちを ぜんぶ 言える', 'おわりを 言うと、読む たのしみが なくなります。'],
        ['本を かりた 日を 言える', 'しょうかいで つたえる ことでは ありません。']],
      hint: 'しょうかいで 言う ことを たしかめます。',
      explain: '□には「読んで ほしい わけを 言える」が 入ります。' },
    { title: '図書室の チェック', items: ['しずかに 読めた', '本を 大切に できた'],
      ans: 'もとの たなに もどせた',
      wrongs: [['大きな 声で 話せた', '図書室では しずかに します。'],
        ['すきな たなに もどせた', 'もとの たなに もどします。'],
        ['本を つくえに おいた ままに できた', '本は たなに もどします。']],
      hint: '図書室の やくそくを たしかめます。',
      explain: '□には「もとの たなに もどせた」が 入ります。' },
    { title: '本の えらび方の チェック', items: ['だい名を 見た', '絵を 見た'],
      ans: 'はじめの ページを 見た',
      wrongs: [['さいごの ページを 見た', 'おわりが 分かって しまいます。'],
        ['本の あつさを はかった', 'あつさでは 中みが 分かりません。'],
        ['ひょうしの 色だけ 見た', '色だけでは、本の ことが 分かりません。']],
      hint: '本を えらぶ ときに 見る ところを たしかめます。',
      explain: '□には「はじめの ページを 見た」が 入ります。' },
    { title: 'かりた 本の チェック', items: ['かりる 手つづきを した', 'きれいな 手で 読んだ'],
      ans: 'かえす日を たしかめた',
      wrongs: [['友だちに また かしした', 'かりた 本は、自分で 読んで 図書室へ もどします。'],
        ['ページを おって しるしを つけた', '本は 大切に します。しおりを つかいます。'],
        ['かえす日を 書いた 紙を すてた', 'かえす日を たしかめて おきます。']],
      hint: 'かりた 本の やくそくを たしかめます。',
      explain: '□には「かえす日を たしかめた」が 入ります。' },
    { title: 'かんそうの チェック', items: ['心に のこった ところを 言える', 'その わけを 言える'],
      ans: 'すきな ところを 言える',
      wrongs: [['本の ねだんを 言える', 'かんそうでは ありません。'],
        ['だい名だけ 言える', 'すきな ところも 言えるか たしかめます。'],
        ['ページの 数を 言える', 'かんそうでは ありません。']],
      hint: '思った ことを 言えるか たしかめます。',
      explain: '□には「すきな ところを 言える」が 入ります。' },
    { title: 'つぎの 読書の チェック', items: ['つぎに 読みたい 本が ある', '友だちの しょうかいを 聞いた'],
      ans: '新しい 本を さがして みる',
      wrongs: [['同じ 本しか 読まない', 'ときには 新しい 本も さがして みましょう。'],
        ['しょうかいを 聞いた 本を わすれる', 'つぎに 読みたい 本は メモして おきます。'],
        ['読書を やすむ', 'つぎに 読む 本を さがして みましょう。']],
      hint: 'つぎに 読む 本の ことを たしかめます。',
      explain: '□には「新しい 本を さがして みる」が 入ります。' }
  ];
  var DOKUSHO_RULES = [
    { q: 'きろくカードに 書く ものは、どれですか。',
      choices: ['だい名・書いた人・おもしろかったところ', '本の ねだんと ページの 数',
        'ひょうしの 色だけ', '本を かりた 人の 名前'],
      answer: 0, hint: '読んだ 本の ことを 書きます。',
      explain: 'きろくカードには、だい名・書いた人・おもしろかったところを 書きます。',
      machigai: ['', 'ねだんや ページの 数は 書きません。',
        '色だけでは、どんな 本か 分かりません。', 'かりた 人の 名前は 書きません。'] },
    { q: '本を えらぶ 手がかりに なるのは、どれですか。',
      choices: ['だい名と 絵', '本の あつさ', '本の ねだん', 'たなの 高さ'],
      answer: 0, hint: '本の ひょうしを 見て みましょう。',
      explain: 'だい名と 絵を 見ると、読みたい 本が 分かります。',
      machigai: ['', 'あつさでは 中みが 分かりません。',
        'ねだんでは 中みが 分かりません。', 'たなの 高さでは 中みが 分かりません。'] },
    { q: '本の しょうかいで 大切な ことは、どれですか。',
      choices: ['おもしろかったところと、読んで ほしい わけを 言う', '何も 言わない',
        '友だちの しょうかいを わらう', '本の ねだんを 言う'],
      answer: 0, hint: 'すきな ところと わけを 言います。',
      explain: 'おもしろかったところと わけを 言うと、よく つたわります。',
      machigai: ['', '思った ことを 言います。',
        'わらっては いけません。', 'ねだんは しょうかいでは ありません。'] },
    { q: '図書室では、どうしますか。',
      choices: ['しずかに 本を 読む', '大きな 声で 話す', '走りまわる', '本を おとす'],
      answer: 0, hint: '図書室は 本を 読む ばしょです。',
      explain: '図書室では、しずかに 本を 読みます。',
      machigai: ['', '大きな 声は、読む 人の じゃまに なります。',
        '図書室では 走りません。', '本は 大切に します。'] },
    { q: 'かりた 本は、どうしますか。',
      choices: ['かえす日までに 図書室へ もどす', 'ずっと 家に おく',
        '友だちに あげる', 'かくして おく'],
      answer: 0, hint: 'かりた 本は、もどす 日が きまって います。',
      explain: 'かりた 本は、かえす日までに もどします。',
      machigai: ['', 'かえす日までに もどします。',
        'かりた 本は 図書室へ もどします。', 'かえす日までに もどします。'] },
    { q: '本を 大切に する 読み方は、どれですか。',
      choices: ['ページを そっと めくる', 'ページを やぶる',
        'ページに 線を 引く', 'ページを おる'],
      answer: 0, hint: 'みんなの 本です。大切に します。',
      explain: 'ページを そっと めくると、本を 大切に できます。',
      machigai: ['', 'やぶっては いけません。',
        '本に 書いては いけません。', 'おっては いけません。'] },
    { q: '読んだ 本を わすれないためには、どうしますか。',
      choices: ['きろくカードに 書く', '何も しない', 'ページを おって おく', 'だい名を 1回 言う'],
      answer: 0, hint: '読んだ あとに 書いて おきます。',
      explain: 'きろくカードに 書くと、読んだ 本を わすれません。',
      machigai: ['', '書いて おくと わすれません。',
        '本は 大切に します。おっては いけません。', '言うだけでは わすれて しまいます。'] },
    { q: '同じ 本を もう 一回 読んでも よいですか。',
      choices: ['よい。新しい 気づきが ある', '読んでは いけない',
        'きろくカードに 書いては いけない', '1年 たたないと 読めない'],
      answer: 0, hint: 'すきな 本は、何回でも 読めます。',
      explain: '同じ 本を もう 一回 読むと、新しい 気づきが あります。',
      machigai: ['', 'すきな 本は、何回 読んでも よいです。',
        '読んだ 本は、きろくカードに 書けます。', 'すきな 本は、いつでも 読めます。'] }
  ];
  function makeKokugo15(rng, level, mode) {
    var kinds = ['dokusho-erabu', 'dokusho-card'];
    if (level >= 1) kinds.push('dokusho-shoukai', 'dokusho-toshoshitsu');
    if (level >= 2) kinds.push('dokusho-nakama', 'dokusho-check');
    if (level >= 3) kinds.push('dokusho-rule');
    var kind = rng.pick(kinds);
    if (kind === 'dokusho-rule') return ruleQuestion(rng, DOKUSHO_RULES, kind);
    if (kind === 'dokusho-check') {
      return checkQuestion(rng, DOKUSHO_CHECKS, kind,
        function () {
          return '自分で たしかめる チェックリストです。□に 入れる ものは、どれですか。';
        });
    }
    if (kind === 'dokusho-shoukai') {
      return orderQuestion(rng, DOKUSHO_SHOUKAI, kind,
        function (s) { return s.title + 'の しょうかいメモ'; },
        function (s, form) {
          return form === 'order'
            ? s.title + 'の しょうかいを、言う じゅんじょに ならべた ものは、どれですか。'
            : s.title + 'の しょうかいで、「' + form + '」に 言うのは、どれですか。';
        });
    }
    if (kind === 'dokusho-card') {
      return sceneQuestion(rng, DOKUSHO_CARD, kind,
        function (x) {
          return '本' + x.book + 'の きろくカードに「' + x.ask +
            '」を 書きます。□に 入れる ものは、どれですか。';
        },
        function (x) {
          return { type: 'memo', title: '読書の きろくカード', cards: [
            { label: 'だい名', text: x.book },
            { label: x.ask, text: '□' } ] };
        });
    }
    if (kind === 'dokusho-nakama') {
      return sceneQuestion(rng, DOKUSHO_NAKAMA, kind,
        function (x) {
          return '図書室の たなに 本が ならんで います。□に 入れる 本は、どれですか。';
        },
        function (x) {
          return { type: 'shelf', label: '本の たな',
            books: x.shelf.concat(['□']),
            caption: '同じ なかまの 本が ならんで います' };
        });
    }
    if (kind === 'dokusho-toshoshitsu') {
      return sceneQuestion(rng, DOKUSHO_TOSHOSHITSU, kind,
        function (x) { return x.scene + 'どうしますか。'; },
        function (x) { return { type: 'blocks', text: x.scene }; });
    }
    return sceneQuestion(rng, DOKUSHO_ERABU, kind,
      function (x) { return x.scene + 'よい えらび方は、どれですか。'; },
      function (x) { return { type: 'blocks', text: x.scene }; });
  }


  /* ---- 国10 かん字（2年の160字） ----
     データは data/kanji.js（配当表順に10字ずつ16のまとまり、例文499文）。
     make(rng, level, mode, group): group 0=ぜんぶ、1〜16=まとまり。
     問題の種類：文の中の読み／□に入るかん字／おくりがな／じゅく語の読み／
     じゅく語の□／音の読み方・ことばの読み方／なぞり書き（trace）。
     なぞり書きは選択肢ではなく q.trace を持ち、画面側で判定する。
     答えが一意になるよう、まちがいの選択肢は
     「その読み方では読めない字」「その字の読み方ではない読み」だけにする。 */
  var KANJI = g.MarugotoKanji;
  function kanjiEntries(group) {
    if (!group || group < 1 || group > 16) return KANJI.entries;
    var chars = KANJI.groups[group - 1].chars;
    return KANJI.entries.filter(function (e) { return chars.indexOf(e.ch) >= 0; });
  }
  function onHira(e) { return e.on.map(kataToHira); }
  /* 字がその読み（文の中での読み）で読めるか。連濁・促音の形も同じ読みとみなす */
  function readingVariants(r) {
    var v = [r];
    var dak = { 'か': 'が', 'き': 'ぎ', 'く': 'ぐ', 'け': 'げ', 'こ': 'ご',
      'さ': 'ざ', 'し': 'じ', 'す': 'ず', 'せ': 'ぜ', 'そ': 'ぞ',
      'た': 'だ', 'ち': 'ぢ', 'つ': 'づ', 'て': 'で', 'と': 'ど',
      'は': 'ば', 'ひ': 'び', 'ふ': 'ぶ', 'へ': 'べ', 'ほ': 'ぼ' };
    var han = { 'は': 'ぱ', 'ひ': 'ぴ', 'ふ': 'ぷ', 'へ': 'ぺ', 'ほ': 'ぽ' };
    if (dak[r[0]]) v.push(dak[r[0]] + r.slice(1));
    if (han[r[0]]) v.push(han[r[0]] + r.slice(1));
    Object.keys(dak).forEach(function (k) {
      if (dak[k] === r[0]) v.push(k + r.slice(1));
    });
    Object.keys(han).forEach(function (k) {
      if (han[k] === r[0]) v.push(k + r.slice(1));
    });
    if (r.length > 1 && 'つちくき'.indexOf(r[r.length - 1]) >= 0) {
      v.push(r.slice(0, -1) + 'っ');
    }
    return v;
  }
  function hasReading(e, seg) {
    if (!seg) return false;
    var vars = readingVariants(seg);
    return onHira(e).some(function (r) { return vars.indexOf(r) >= 0; }) ||
      e.kun.some(function (r) {
        return vars.some(function (v) { return r === v || r.indexOf(v) === 0; });
      });
  }
  /* 例文のことばの中で、対象の字の読みを取り出す（取れなければ null） */
  function segReading(e, ex) {
    var plain = ex.r.replace(/・/g, '');
    var kanjis = Array.from(ex.w).filter(function (c) { return /[一-鿿]/.test(c); });
    var parts = ex.r.split('・');
    if (parts.length === kanjis.length && kanjis.length > 1) {
      return parts[kanjis.indexOf(e.ch)];
    }
    var m = ex.w.match(/^([一-鿿])([ぁ-ん]+)$/);
    if (m && m[1] === e.ch && plain.slice(-m[2].length) === m[2]) {
      return plain.slice(0, plain.length - m[2].length);
    }
    if (ex.w === e.ch) return plain;
    return null;
  }
  function isCompound(ex) {
    return Array.from(ex.w).filter(function (c) { return /[一-鿿]/.test(c); }).length >= 2 &&
      !/[ぁ-ん]/.test(ex.w);
  }
  function pickExample(rng, pool, filter) {
    for (var i = 0; i < 60; i++) {
      var e = rng.pick(pool);
      var exs = e.ex.filter(function (x) { return filter(e, x); });
      if (exs.length) return { e: e, ex: rng.pick(exs) };
    }
    /* 見つからないときは全字から（まとまり指定でも問題は必ず作る） */
    var e2 = rng.pick(KANJI.entries);
    return { e: e2, ex: rng.pick(e2.ex) };
  }
  function wrongReadings(rng, e, correct, count) {
    /* その字のほかの読み（文の中では読めないもの）と、ほかの字の読み */
    var out = [], seen = {};
    seen[correct] = true;
    function add(r, msg) {
      if (r && !seen[r] && out.length < count) { seen[r] = true; out.push({ w: r, msg: msg }); }
    }
    var own = rng.shuffle(onHira(e).concat(e.kun));
    own.forEach(function (r) {
      add(r, '「' + e.ch + '」は「' + r + '」とも 読みますが、この 文では ちがいます。');
    });
    for (var i = 0; i < 80 && out.length < count; i++) {
      var o = rng.pick(KANJI.entries);
      if (o.ch === e.ch) continue;
      add(rng.pick(onHira(o).concat(o.kun)),
        'それは ほかの かん字の 読み方です。');
    }
    return out;
  }
  function wrongKanji(rng, e, seg, count) {
    var out = [], seen = {};
    seen[e.ch] = true;
    for (var i = 0; i < 200 && out.length < count; i++) {
      var o = rng.pick(KANJI.entries);
      if (seen[o.ch] || hasReading(o, seg)) continue;
      seen[o.ch] = true;
      out.push({ w: o.ch, msg: '「' + o.ch + '」は「' + seg + '」とは 読みません。' });
    }
    return out;
  }

  function makeKokugo10(rng, level, mode, group) {
    var pool = kanjiEntries(group);
    var kinds = ['yomi-bun', 'kanji-erabu', 'trace'];
    if (level >= 1) kinds.push('okurigana', 'jukugo-yomi');
    if (level >= 2) kinds.push('jukugo-kanji', 'on-kun');
    if (level >= 3) kinds.push('jukugo-yomi', 'on-kun', 'okurigana');
    if (mode === 'yatte') kinds = ['yomi-bun', 'kanji-erabu', 'trace'];
    var kind = rng.pick(kinds);
    var got, e, ex, plain, cs;

    if (kind === 'yomi-bun') {
      got = pickExample(rng, pool, function () { return true; });
      e = got.e; ex = got.ex; plain = ex.r.replace(/・/g, '');
      cs = choiceSet(rng, plain, wrongReadings(rng, e, plain, 3));
      return {
        text: '「' + ex.a + ex.w + ex.b + '」の「' + ex.w + '」の 読み方は、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「' + e.ch + '」の 読み方を 思い出して、文に 合う ものを えらびましょう。',
        explain: '「' + ex.w + '」は「' + plain + '」と 読みます。',
        check: { kind: kind, ch: e.ch, word: ex.w, reading: plain }
      };
    }
    if (kind === 'kanji-erabu') {
      got = pickExample(rng, pool, function (en, x) { return segReading(en, x); });
      e = got.e; ex = got.ex; plain = ex.r.replace(/・/g, '');
      var seg = segReading(e, ex);
      var masked = ex.w.replace(e.ch, '□');
      cs = choiceSet(rng, e.ch, wrongKanji(rng, e, seg, 3));
      return {
        text: '「' + ex.a + masked + ex.b + '」（' + plain + '）の □に 入る かん字は、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「' + plain + '」と 読む かん字を 思い出しましょう。',
        explain: '「' + ex.w + '」（' + plain + '）と 書きます。',
        check: { kind: kind, ch: e.ch, word: ex.w, reading: plain, seg: seg }
      };
    }
    if (kind === 'okurigana') {
      got = pickExample(rng, pool, function (en, x) {
        var m = x.w.match(/^([一-鿿])([ぁ-ん]{1,3})$/);
        return m && m[1] === en.ch && en.kun.indexOf(x.r.replace(/・/g, '')) >= 0;
      });
      e = got.e; ex = got.ex; plain = ex.r.replace(/・/g, '');
      var oku = ex.w.slice(1);
      var stem = plain.slice(0, plain.length - oku.length);
      var wrongs = [], seenW = {};
      seenW[ex.w] = true;
      function addW(w, msg) {
        if (w && !seenW[w] && wrongs.length < 3) { seenW[w] = true; wrongs.push({ w: w, msg: msg }); }
      }
      addW(e.ch + oku.slice(1), 'おくりがなが 足りません。「' + plain + '」の「' + oku + '」を ぜんぶ 書きます。');
      addW(e.ch + stem + oku, 'かん字の 読みの ところまで ひらがなで 書いては いけません。');
      ['う', 'く', 'す', 'つ', 'る', 'い', 'む'].forEach(function (k) {
        if (k === oku[oku.length - 1]) return;
        var w2 = e.ch + oku.slice(0, -1) + k;
        if (e.kun.indexOf(stem + oku.slice(0, -1) + k) >= 0) return;
        addW(w2, 'さいごの おくりがなが ちがいます。');
      });
      cs = choiceSet(rng, ex.w, wrongs);
      return {
        text: '「' + plain + '」を かん字で 正しく 書いた ものは、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「' + e.ch + '」の あとに つく おくりがなを 思い出しましょう。',
        explain: '「' + ex.w + '」と 書きます。おくりがなは「' + oku + '」です。',
        check: { kind: kind, ch: e.ch, word: ex.w, reading: plain }
      };
    }
    if (kind === 'jukugo-yomi') {
      got = pickExample(rng, pool, function (en, x) { return isCompound(x); });
      e = got.e; ex = got.ex; plain = ex.r.replace(/・/g, '');
      cs = choiceSet(rng, plain, wrongReadings(rng, e, plain, 3));
      return {
        text: 'じゅく語「' + ex.w + '」の 読み方は、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「' + e.ch + '」の 読み方から 考えましょう。',
        explain: '「' + ex.w + '」は「' + plain + '」と 読みます。',
        check: { kind: kind, ch: e.ch, word: ex.w, reading: plain }
      };
    }
    if (kind === 'jukugo-kanji') {
      got = pickExample(rng, pool, function (en, x) {
        return isCompound(x) && segReading(en, x);
      });
      e = got.e; ex = got.ex; plain = ex.r.replace(/・/g, '');
      var seg2 = segReading(e, ex);
      cs = choiceSet(rng, e.ch, wrongKanji(rng, e, seg2, 3));
      return {
        text: 'じゅく語「' + ex.w.replace(e.ch, '□') + '」（' + plain + '）の □に 入る かん字は、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: '「' + seg2 + '」と 読む かん字を 思い出しましょう。',
        explain: '「' + ex.w + '」（' + plain + '）と 書きます。',
        check: { kind: kind, ch: e.ch, word: ex.w, reading: plain, seg: seg2 }
      };
    }
    if (kind === 'on-kun') {
      /* 音の読み方と ことばの読み方の両方がある字だけ */
      var both = pool.filter(function (en) { return en.on.length && en.kun.length; });
      e = rng.pick(both.length ? both : KANJI.entries.filter(function (en) {
        return en.on.length && en.kun.length;
      }));
      var askOn = rng.int(2) === 0;
      var correct = askOn ? kataToHira(rng.pick(e.on)) : rng.pick(e.kun);
      var wrongs2 = [], seen2 = {};
      seen2[correct] = true;
      function add2(r, msg) {
        if (r && !seen2[r] && wrongs2.length < 3) { seen2[r] = true; wrongs2.push({ w: r, msg: msg }); }
      }
      (askOn ? e.kun : onHira(e)).forEach(function (r) {
        add2(r, 'それは「' + e.ch + '」の ' + (askOn ? 'ことば' : '音') + 'の 読み方です。');
      });
      for (var i = 0; i < 80 && wrongs2.length < 3; i++) {
        var o = rng.pick(KANJI.entries);
        if (o.ch === e.ch) continue;
        var cand = rng.pick(onHira(o).concat(o.kun));
        if (askOn && onHira(e).indexOf(cand) >= 0) continue;
        if (!askOn && e.kun.indexOf(cand) >= 0) continue;
        add2(cand, 'それは ほかの かん字の 読み方です。');
      }
      cs = choiceSet(rng, correct, wrongs2);
      return {
        text: '「' + e.ch + '」の ' + (askOn ? '音' : 'ことば') + 'の 読み方は、どれですか。',
        choices: cs.choices, answer: cs.answer, machigai: cs.machigai,
        hint: askOn ? '音の 読み方は、かたかなで 書く 読み方です。'
                    : 'ことばの 読み方は、ひらがなで 書く 読み方です。',
        explain: '「' + e.ch + '」の 音の 読み方は「' + e.on.join('・') +
          '」、ことばの 読み方は「' + e.kun.join('・') + '」です。',
        check: { kind: kind, ch: e.ch, askOn: askOn, reading: correct }
      };
    }
    /* trace: なぞり書き。やってみる・れんしゅうは見本をうすく出し、
       たしかめ（レベル2以上）は見本なしで書く */
    got = pickExample(rng, pool, function () { return true; });
    e = got.e; ex = got.ex; plain = ex.r.replace(/・/g, '');
    var guide = mode === 'tashikame' && level >= 2 ? 'none'
      : level >= 2 && mode === 'renshu' ? 'light' : 'strong';
    var maskedWord = ex.w.replace(e.ch, '□');
    return {
      text: guide === 'none'
        ? '「' + ex.a + maskedWord + ex.b + '」（' + plain + '）の □の かん字を、ゆびで 書こう。'
        : '「' + ex.w + '」（' + plain + '）の「' + e.ch + '」を、ゆびで なぞって 書こう。',
      choices: [], answer: -1, machigai: {},
      trace: { ch: e.ch, word: ex.w, reading: plain, guide: guide },
      hint: '字の 形を よく 見て、ゆっくり 大きく 書きましょう。',
      explain: '「' + ex.w + '」（' + plain + '）の「' + e.ch + '」です。',
      check: { kind: 'trace', ch: e.ch, word: ex.w, reading: plain, guide: guide }
    };
  }


  var UNITS = [
    { id: 'kokugo-01', subject: 'kokugo', order: 1, name: 'かたかなで 書く ことば', icon: 'pencil', ready: true,
      youryou: ['国知⑴ウ'], learn: 'かたかなで書く語、かたかなの読み書き',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'かたかなで書くことば／かたかなをつかおう' },
      wakaru: [
        { title: 'かたかなで 書く ことば',
          body: '外国から 来た ことばは、かたかなで 書きます。「バナナ」「パン」「ピアノ」などが そうです。外国の 国や 人の 名前も、かたかなで 書きます。',
          scene: 'scene-katakana',
          visual: { type: 'group', label: '外国から 来た ことば', items: ['バナナ', 'パン', 'ピアノ', 'バス'] } },
        { title: '音を あらわす ことば',
          body: 'どうぶつの なき声や ものの 音も、かたかなで 書きます。犬は「ワンワン」、雨の 音は「ザーザー」です。',
          visual: { type: 'group', label: 'なき声と ものの 音', items: ['ワンワン', 'ニャーニャー', 'ザーザー', 'ピンポーン'] } },
        { title: 'のばす 音の「ー」と 小さい 字',
          body: 'かたかなで のばす 音は「ー」で 書きます。「ケーキ」「スプーン」の「ー」です。小さい「ッ・ャ・ュ・ョ」も つかいます。',
          visual: { type: 'group', label: '「ー」と 小さい 字', items: ['ケーキ', 'スプーン', 'コップ', 'シャツ'] } }
      ],
      mondai: { make: makeKokugo01 },
      machigai: [
        { id: 'choon-katakana', when: 'ーの付け忘れ・付けすぎ', hint: 'のばす 音は「ー」で 書きます。のばさない 音には つけません。' },
        { id: 'small-katakana', when: '小さい字を大きく書く', hint: '「ッ・ャ・ュ・ョ」は 小さく 書きます。' },
        { id: 'nakama-katakana', when: 'なかまをまちがえる', hint: '外国から 来た ことば、なき声、ものの 音、外国の 名前。どの なかまかな。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-02', subject: 'kokugo', order: 2, name: 'ことばの 書き方', icon: 'pencil', ready: true,
      youryou: ['国知⑴イ', '国知⑴ウ'], learn: '長音・拗音・促音・撥音、助詞「は・へ・を」、句読点、かぎ',
      kyoukasho: { name: '新しい国語 二', page: null },
      wakaru: [
        { title: 'のばす 音と 小さい 字',
          body: 'のばす 音は、ひらがなでは「う」や「い」を 書きます。「おとうさん」「せんせい」です。小さい「ゃ・ゅ・ょ・っ」と「ん」も、1つの 音です。',
          scene: 'scene-kakikata',
          visual: { type: 'blocks', text: 'おとうさん　せんせい' } },
        { title: '「は・へ・を」の 書き方',
          body: 'じょしの「は」は「わ」、「へ」は「え」、「を」は「お」と 読みます。読む 音と 書き方が ちがうので、気をつけます。',
          visual: { type: 'group', label: 'じょしの れい', items: ['わたしは', '学校へ', '本を'] } },
        { title: '「、」「。」と かぎ「」',
          body: '文の おわりには「。」、とちゅうの きれ目には「、」を つけます。人が 話した ことばは、かぎ「」で かこみます。',
          visual: { type: 'group', label: '文を 見て みよう', items: ['わたしは、学校へ 行きました。', '先生が「おはよう」と 言いました。'] } }
      ],
      mondai: { make: makeKokugo02 },
      machigai: [
        { id: 'choon-hiragana', when: 'のばす音にーを使う', hint: 'ひらがなでは「ー」を つかいません。「う」や「い」を 書きます。' },
        { id: 'joshi-yomikata', when: 'は・へ・をを読み方どおり書く', hint: '「は」は「わ」、「へ」は「え」、「を」は「お」と 読む じょしです。' },
        { id: 'kutouten-kagi', when: '句読点・かぎの位置', hint: '文の おわりは「。」、とちゅうの きれ目は「、」、話した ことばは「」で かこみます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-03', subject: 'kokugo', order: 3, name: 'なかまに なる ことば', icon: 'dog-face', ready: true,
      youryou: ['国知⑴オ'], learn: 'ものの名前、なかま分け、意味のまとまり',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'ものの名前をあらわすことば／なかまになることば' },
      wakaru: [
        { title: 'なかまって なあに？',
          body: '「犬」「ねこ」「うさぎ」は、どれも どうぶつです。いみが にて いる ことばの まとまりを「なかま」と 言います。',
          scene: 'scene-nakama', visual: { type: 'group', label: 'どうぶつの なかま', items: ['犬', 'ねこ', 'うさぎ', '馬'] } },
        { title: 'なかまはずれを さがそう',
          body: '「りんご」「バナナ」「車」「みかん」の 中で、たべものでは ないのは「車」です。1つだけ ちがう なかまを さがしましょう。',
          visual: { type: 'group', label: 'たべものの なかま', items: ['りんご', 'バナナ', 'みかん'], odd: '車' } },
        { title: 'なかまの 名前を 言おう',
          body: '「赤」「青」「黄色」は「いろ」の なかまです。なかまの 名前が 言えると、ことばが ふえて いきます。',
          visual: { type: 'group', label: 'いろの なかま', items: ['赤', '青', '黄色', 'みどり'] } }
      ],
      mondai: { make: makeKokugo03 },
      machigai: [
        { id: 'chigau-nakama', when: 'ちがうなかまを選ぶ', hint: 'えらんだ ことばは、なんの なかまかな。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'なかまに なる ことば', path: '../nakama-ni-naru/' }, { name: 'ことばの なかま', path: '../kotoba-nakama/' }]
    },
    { id: 'kokugo-04', subject: 'kokugo', order: 4, name: 'はんたい・にた いみの ことば', icon: 'speech-balloon', ready: true,
      youryou: ['国知⑴オ'], learn: '反対語、似た意味、様子のことば、人がすることをあらわすことば',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'はんたいのいみのことば／にたいみのことば' },
      wakaru: [
        { title: 'はんたいの いみの ことば',
          body: '「大きい」と「小さい」は、大きさが ぎゃくです。このような ことばを、はんたいの いみの ことばと 言います。同じ ことの ぎゃくを 考えます。',
          scene: 'scene-hantai',
          visual: { type: 'pairlink', mode: 'hantai', pairs: [['大きい', '小さい'], ['明るい', 'くらい'], ['行く', '来る']] } },
        { title: 'にた いみの ことば',
          body: '「すぐに」と「さっそく」は、いみが にて います。にた いみの ことばに 言いかえても、文の いみは ほとんど 同じです。',
          visual: { type: 'pairlink', mode: 'nita', pairs: [['すぐに', 'さっそく'], ['たくさん', 'いっぱい'], ['見る', 'ながめる']] } },
        { title: 'ようすと 人が すること',
          body: '「大きい」「明るい」は ようすを あらわす ことばです。「走る」「読む」は、人が することを あらわす ことばです。',
          visual: { type: 'sortbox', boxes: [
            { label: 'ようすの ことば', items: ['大きい', '明るい', '赤い'] },
            { label: '人が すること', items: ['走る', '読む', '歌う'] } ] } }
      ],
      mondai: { make: makeKokugo04 },
      machigai: [
        { id: 'hantai-nita-mix', when: '反対と似た意味を取り違える', hint: 'ぎゃくの いみか、にた いみかを たしかめます。' },
        { id: 'same-word', when: '同じことばを選ぶ', hint: '同じ ことばでは ありません。いみを くらべます。' },
        { id: 'youusu-action', when: '様子と動作を取り違える', hint: '「どんな ようすか」か「何を するか」かを 考えます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-05', subject: 'kokugo', order: 5, name: 'しゅごと じゅつ語', icon: 'speech-balloon', ready: true,
      youryou: ['国知⑴カ'], learn: '主語と述語の関係',
      kyoukasho: { name: '新しい国語 二', page: null, note: '主語とじゅつ語' },
      wakaru: [
        { title: 'しゅごと じゅつ語',
          body: '「犬が 公園を 走ります」では、「犬が」が しゅご、「走ります」が じゅつ語です。しゅごは「だれが・何が」、じゅつ語は「どうする」を あらわします。',
          scene: 'scene-shugo',
          visual: { type: 'bunsetsu', parts: ['犬が', '公園を', '走ります'],
                    roles: ['subj', 'obj', 'pred'], anim: true } },
        { title: 'じゅつ語から さがそう',
          body: 'じゅつ語は、文の おわりに ある ことが 多いです。まず じゅつ語を 見つけて、「だれが・何が」と 聞くと、しゅごが 分かります。',
          visual: { type: 'bunsetsu', parts: ['鳥が', '高い', '空を', 'とびます'],
                    roles: ['subj', 'mod', 'obj', 'pred'], anim: true } },
        { title: 'いろいろな じゅつ語',
          body: 'じゅつ語には「どうする」の ほかに、「どんなだ」「何だ」を あらわす ものも あります。「青いです」「2年生です」が そうです。',
          visual: { type: 'bunsetsu', parts: ['空が', '青いです', 'わたしは', '2年生です'],
                    roles: ['subj', 'pred', 'subj', 'pred'], anim: true } }
      ],
      mondai: { make: makeKokugo05 },
      machigai: [
        { id: 'obj-as-subj', when: '「〜を」を主語にする', hint: '「何を」は しゅごでは ありません。「だれが・何が」を さがします。' },
        { id: 'mod-as-pred', when: 'かざることばを述語にする', hint: 'かざる ことばは じゅつ語では ありません。文の おわりを 見ます。' },
        { id: 'place-as-subj', when: '場所・時を主語にする', hint: 'ばしょや 時は しゅごでは ありません。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'ことばにんじゃ道場', path: '../shugo-ninja/' }] },
    { id: 'kokugo-06', subject: 'kokugo', order: 6, name: 'ていねいな ことば', icon: 'speech-balloon', ready: true,
      youryou: ['国知⑴キ'], learn: '丁寧な言葉と普通の言葉、敬体',
      kyoukasho: { name: '新しい国語 二', page: null },
      wakaru: [
        { title: 'ていねいな ことばと ふつうの ことば',
          body: '友だちには「ありがとう」、先生には「ありがとう ございます」と 言います。だれに 話すかで、ことばを かえます。',
          scene: 'scene-teinei',
          visual: { type: 'teinei', rows: [
            { label: '先生に', before: 'かして', after: 'かして ください' },
            { label: '先生に', before: 'おはよう', after: 'おはよう ございます' } ] } },
        { title: '「です・ます」が しるし',
          body: '「行くよ」は ふつうの ことば、「行きます」は ていねいな ことばです。文の おわりの「です・ます」が、ていねいな ことばの しるしです。',
          visual: { type: 'teinei', rows: [
            { before: '行くよ', after: '行きます' },
            { before: '犬だよ', after: '犬です' },
            { before: 'ありがとう', after: 'ありがとう ございます' } ] } },
        { title: '文を 書く ときも そろえよう',
          body: '「です・ます」で 書く 文を「けいたい」と 言います。はじめから おわりまで、ていねいな ことばで そろえて 書きます。',
          visual: { type: 'teinei', long: true, rows: [
            { before: 'わたしは 2年生だよ。', after: 'わたしは 2年生です。' },
            { before: '毎日 学校へ 行くよ。', after: '毎日 学校へ 行きます。' } ] } }
      ],
      mondai: { make: makeKokugo06 },
      machigai: [
        { id: 'futsuu-no-kotoba', when: 'ふつうのことばを選ぶ', hint: '先生や お店の 人には、ていねいな ことばを つかいます。' },
        { id: 'imi-chigai-teinei', when: 'ていねいでも意味がちがうことばを選ぶ', hint: 'ていねいさだけでなく、いみも たしかめます。' },
        { id: 'toki-chigai-teinei', when: '時がちがう言い方を選ぶ', hint: 'これからの ことか、もう おわった ことかを たしかめます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-07', subject: 'kokugo', order: 7, name: 'じゅんじょ', icon: 'books', ready: true,
      youryou: ['国知⑵ア', '国C⑴ア'], learn: '事柄の順序、順序をあらわすことば',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'じゅんじょ（じょうほうのとびら）' },
      wakaru: [
        { title: 'じゅんばんが あるよ',
          body: 'たねを まいて、水を やると、花が さきます。することには、じゅんばんが あります。',
          scene: 'scene-junjo',
          visual: { type: 'junjo', steps: ['たねを まく', '水を やる', '花が さく'] } },
        { title: 'じゅんじょを あらわす ことば',
          body: '「はじめに」「つぎに」「さいごに」は、じゅんじょを あらわす ことばです。文の はじめに つけると、じゅんばんが 分かりやすく なります。',
          visual: { type: 'junjo', steps: ['はじめに、たねを まきます。',
            'つぎに、水を やります。', 'さいごに、花が さきます。'] } },
        { title: 'せつめい文を 読もう',
          body: 'せつめい文を 読む ときは、じゅんじょの ことばを 手がかりに します。すると、ことがらの じゅんばんが 分かります。',
          visual: { type: 'junjo', vertical: true, steps: [
            'はじめに、水で 手を ぬらします。',
            'つぎに、せっけんで あらいます。',
            'それから、水で ながします。',
            'さいごに、タオルで ふきます。'] } }
      ],
      mondai: { make: makeKokugo07 },
      machigai: [
        { id: 'junban-gyaku', when: '順番を逆にする', hint: 'いちばん はじめに することから 考えます。' },
        { id: 'junjo-kotoba-ichi', when: '順序のことばの位置をまちがえる', hint: '「はじめに ― つぎに ― さいごに」の どこか 考えます。' },
        { id: 'bun-ni-nai-koto', when: '文に書いてないことを選ぶ', hint: 'じゅんじょの ことばの 文を さがして 読みます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-08', subject: 'kokugo', order: 8, name: 'ちがう ところ・同じ ところ', icon: 'magnifier', ready: true,
      youryou: ['国知⑵ア'], learn: '共通と相違',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'ちがうところ、同じところ' },
      wakaru: [
        { title: '同じ ところを 見つけよう',
          body: '犬と ねこを くらべます。どちらにも 耳が あります。足も 4本 あります。2つともに あてはまる ことが「同じ ところ」です。',
          scene: 'scene-kurabete',
          visual: { type: 'kurabete', a: '犬', b: 'ねこ', colored: true, facts: [
            { t: '耳が ある', who: 'both' }, { t: '足が 4本 ある', who: 'both' },
            { t: 'しっぽが ある', who: 'both' } ] } },
        { title: 'ちがう ところも 見つけよう',
          body: '犬は ワンワンと なきます。ねこは ニャーと なきます。一方だけに あてはまる ことが「ちがう ところ」です。',
          visual: { type: 'kurabete', a: '犬', b: 'ねこ', colored: true, facts: [
            { t: 'ワンワンと なく', who: 'a' }, { t: 'ほえる', who: 'a' },
            { t: 'ニャーと なく', who: 'b' }, { t: 'のどを ゴロゴロ ならす', who: 'b' } ] } },
        { title: 'ひょうに 分けて みよう',
          body: 'くらべた ことを ひょうに 分けると、同じ ところと ちがう ところが 見やすく なります。',
          visual: { type: 'kurabete', a: '犬', b: 'ねこ', table: true, colored: true, facts: [
            { t: 'ワンワンと なく', who: 'a' }, { t: '耳が ある', who: 'both' },
            { t: 'ニャーと なく', who: 'b' }, { t: '足が 4本 ある', who: 'both' } ] } }
      ],
      mondai: { make: makeKokugo08 },
      machigai: [
        { id: 'same-diff-mix', when: '同じところとちがうところを取り違える', hint: '2つともに あてはまるか、一方だけかを たしかめます。' },
        { id: 'one-side-only', when: '一方だけ見て決める', hint: '2つとも よく 見て くらべます。' },
        { id: 'table-column', when: 'ひょうの分け方をまちがえる', hint: '□の 上に 書いて ある 分け方を 見ます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-09', subject: 'kokugo', order: 9, name: 'ことばあそび・むかしからの 言い方', icon: 'rainbow', ready: true,
      youryou: ['国知⑶ア', '国知⑶イ'], learn: 'ことば遊び、昔話・言い伝え',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'ことばあそびを楽しもう／むかしからつたえられる言い方' },
      wakaru: [
        { title: 'しりとりで あそぼう',
          body: 'しりとりは、前の ことばの さいごの 音から はじまる ことばを 言います。「りんご」の つぎは「ごま」です。「ん」で おわる ことばを 言ったら まけです。',
          scene: 'scene-kotobaasobi',
          visual: { type: 'kotobaasobi', mode: 'chain',
                    words: ['りんご', 'ごま', 'まり', 'りす'] } },
        { title: '回文は さかさに 読んでも 同じ',
          body: '「しんぶんし」は、さかさに 読んでも「しんぶんし」です。このような ことばを 回文と 言います。',
          visual: { type: 'kotobaasobi', mode: 'kaibun', words: ['しんぶんし'],
                    caption: 'さかさに 読んでも「しんぶんし」' } },
        { title: 'むかしからの 言い方と お話',
          body: '「いしの 上にも 三年」は ことわざです。「めが まわる」は かんようくです。「ももたろう」は むかしばなしです。',
          visual: { type: 'kotobaasobi', mode: 'cards',
                    items: ['いしの 上にも 三年', 'めが まわる', 'ももたろう'] } }
      ],
      mondai: { make: makeKokugo09 },
      machigai: [
        { id: 'shiritori-n', when: 'ん終わりのことばを選ぶ', hint: '「ん」で おわる ことばは、しりとりでは まけに なります。' },
        { id: 'shiritori-head', when: 'はじめの音でつなげる', hint: '前の ことばの さいごの 音から はじまる ことばを さがします。' },
        { id: 'literal-imi', when: 'ことわざ・かんようくを言葉のままの意味でとる', hint: 'ことばの ままの いみでは ありません。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'むかしばなし', path: '../mukashi-banashi/' }] },
    { id: 'kokugo-10', subject: 'kokugo', order: 10, name: 'かん字（2年の 160字）', icon: 'pencil', ready: true,
      youryou: ['国知⑴エ', '国知⑶ウ', '国知⑴ア'], learn: '読み・書き・送りがな・熟語（10字ずつ16のまとまり）',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'かん字の書き方／かん字をつかおう' },
      wakaru: [
        { title: '音の 読み方と ことばの 読み方',
          body: 'かん字には、音の 読み方と ことばの 読み方が あります。「話」は 音の 読み方が「ワ」、ことばの 読み方が「はなす・はなし」です。音の 読み方は かたかなで 書きます。',
          scene: 'scene-kanji',
          visual: { type: 'kanji', ch: '話', on: 'ワ', kun: 'はなす・はなし',
                    words: [{ w: '電話', r: 'でんわ' }, { w: '話す', r: 'はなす' }] } },
        { title: 'おくりがなと じゅく語',
          body: '「楽しい」の「しい」は おくりがなです。かん字と かん字を 合わせた ことばを じゅく語と 言います。「音楽」は じゅく語です。',
          visual: { type: 'kanji', ch: '楽', on: 'ガク', kun: 'たのしい',
                    words: [{ w: '楽しい', r: 'たのしい' }, { w: '音楽', r: 'おんがく' }] } },
        { title: 'なぞって 形を おぼえよう',
          body: 'すじを のばして、えんぴつを 正しく もちます。字は 上から 下へ、左から 右へ 書くことが 多いです。なぞり書きで 字の 形を おぼえましょう。',
          visual: { type: 'kanji', ch: '書', on: 'ショ', kun: 'かく',
                    words: [{ w: '書く', r: 'かく' }, { w: '図書', r: 'としょ' }] } }
      ],
      mondai: { make: makeKokugo10 },
      machigai: [
        { id: 'kanji-yomi', when: '文に合わない読み方を選ぶ', hint: 'かん字の 読み方を 思い出して、文に 合う ものを えらびましょう。' },
        { id: 'kanji-okurigana', when: '送りがなをまちがえる', hint: 'かん字の あとに つく おくりがなを 思い出しましょう。' },
        { id: 'kanji-onkun', when: '音読みと訓読みを取りちがえる', hint: '音の 読み方は かたかな、ことばの 読み方は ひらがなで 書きます。' }
      ],
      tashikame: { count: 5, goukaku: 4 },
      links: [{ name: 'かん字プリントを つくる', path: '../kanji-purinto/' }] },
    { id: 'kokugo-11', subject: 'kokugo', order: 11, name: '話す・聞く メモ', icon: 'speech-balloon', ready: true,
      youryou: ['国A⑴ア', '国A⑴イ', '国A⑴ウ', '国A⑴エ', '国A⑴オ', '国A⑵ア', '国A⑵イ'],
      learn: '話題・順序・声の大きさ、集中して聞く、話をつなぐ',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'はたらく人に話を聞こう／みんなで話し合おう 等' },
      wakaru: [
        { title: '話す ことを きめて メモしよう',
          body: '話す 前に、何に ついて 話すかを きめます。話す ことを みじかく メモすると、わすれずに 話せます。',
          scene: 'scene-hanasukiku',
          visual: { type: 'memo', title: 'すきな あそびの しょうかいメモ', cards: [
            { label: 'はじめ', text: 'おにごっこが すき' },
            { label: 'つぎ', text: 'みんなで 走れるから' },
            { label: 'さいご', text: 'いっしょに あそぼう' } ] } },
        { title: 'じゅんじょよく、聞こえる 声で',
          body: '「はじめに ― つぎに ― さいごに」の じゅんじょで 話します。声は、聞く 人に 合わせて 大きさを かえます。',
          visual: { type: 'memo', title: '話す ときの メモ', cards: [
            { label: 'じゅんじょ', text: 'はじめに ― つぎに ― さいごに' },
            { label: '声', text: 'みんなの 前では 大きく、となりでは 小さく' },
            { label: 'はやさ', text: 'ゆっくり はっきり' } ] } },
        { title: 'よく 聞いて、話を つなげよう',
          body: '話す 人を 見て、しずかに 聞きます。大切な ことは メモします。しつもんを すると、話が つながります。',
          visual: { type: 'memo', mode: 'check', title: '聞く ときの チェック', items: [
            '話す 人を 見て 聞く', '大切な ことを メモする',
            '分からない ことは しつもんする'] } }
      ],
      mondai: { make: makeKokugo11 },
      machigai: [
        { id: 'junjo-hanasu', when: '順序をまちがえる', hint: '「はじめに ― つぎに ― さいごに」の じゅんじょで 考えます。' },
        { id: 'koe-ookisa', when: '声の大きさが場面に合わない', hint: '聞く 人は だれか、ばしょは どこかを 考えます。' },
        { id: 'kiku-memo', when: '聞きとりメモの内容をまちがえる', hint: 'いつ・どこで・何を、よく 聞いて メモします。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-12', subject: 'kokugo', order: 12, name: '書く メモと よみかえし', icon: 'pencil', ready: true,
      youryou: ['国B⑴ア', '国B⑴イ', '国B⑴ウ', '国B⑴エ', '国B⑴オ', '国B⑵ア', '国B⑵イ', '国B⑵ウ'],
      learn: '書くことを見つける、順序の構成、読み返し、原稿用紙のきまり',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'かんさつしたことを書こう／ありがとうをつたえよう 等' },
      wakaru: [
        { title: '書く ことを 見つけて メモしよう',
          body: '書く 前に、書く ことを 見つけます。見た ことや 思った ことを みじかく メモすると、書きやすく なります。',
          scene: 'scene-kakumemo',
          visual: { type: 'memo', title: 'かんさつメモ', cards: [
            { label: '見た こと', text: 'あさがおの 花が さいた' },
            { label: 'ようす', text: '青くて 大きい' },
            { label: '思った こと', text: 'きれいだな' } ] } },
        { title: 'じゅんじょを 考えて、原こう用紙に',
          body: '「はじめ ― つぎ ― さいご」の じゅんじょで 書きます。原こう用紙は 右の 行から、1マスに 1字。だい名は 1行目、名前は 2行目の 下の方です。',
          visual: { type: 'genkou', cols: GENKOU_EXAMPLE, labels: true,
                    caption: '右の 行から 書きます' } },
        { title: 'よみかえして 直そう',
          body: '書いた 文は よみかえします。まちがえた 字や「。」の わすれが ないか たしかめて、直します。',
          visual: { type: 'memo', mode: 'check', title: 'よみかえしチェック', items: [
            '文の おわりに「。」が ある', 'まちがえた 字が ない',
            'だんらくの はじめは 1マス 空いて いる'] } }
      ],
      mondai: { make: makeKokugo12 },
      machigai: [
        { id: 'junjo-kaku', when: '構成の順序をまちがえる', hint: '「はじめ ― つぎ ― さいご」の じゅんじょで 考えます。' },
        { id: 'genkou-kimari', when: '原稿用紙のきまりをまちがえる', hint: '1マスに 1字、だい名は 1行目、名前は 2行目の 下の方です。' },
        { id: 'yomikaeshi', when: '読み返しの直しをまちがえる', hint: '文を よく 読んで、まちがいを さがします。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-13', subject: 'kokugo', order: 13, name: '読む（せつめい文）', icon: 'open-book', ready: true,
      youryou: ['国C⑴ア', '国C⑴ウ', '国C⑴オ', '国C⑴カ', '国C⑵ア', '国C⑵ウ'],
      learn: '順序、たいせつな語や文、といと答え（オリジナル文章）',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'たんぽぽ／ビーバーの大工事／あなのやくわり 等' },
      wakaru: [
        { title: 'といと 答えを 見つけよう',
          body: 'せつめい文には、といと 答えが あります。「どうしてでしょうか。」の 文が とい、その あとの 文に 答えが あります。',
          scene: 'scene-setsumei',
          visual: { type: 'yomu', title: 'かたつむりの から',
            paras: ['かたつむりは、からを しょって います。からが あるのは、どうしてでしょうか。',
                    'からは、体を まもります。あつい 日には、中に 入って、体が かわくのを ふせぎます。'],
            marks: [{ text: 'からが あるのは、どうしてでしょうか。', kind: 'toi' },
                    { text: 'からは、体を まもります。', kind: 'kotae' }],
            legend: [{ kind: 'toi', label: 'とい' }, { kind: 'kotae', label: '答え' }] } },
        { title: 'たいせつな ことばを 見つけよう',
          body: '何回も 出て くる ことばは、たいせつな ことばです。その ことばに 目を つけて 読むと、文の ことが よく 分かります。',
          visual: { type: 'yomu', title: 'たんぽぽの わた毛',
            paras: ['花が おわると、白い わた毛が できます。',
                    'わた毛の 下には、たねが ついて います。風が ふくと、わた毛は たねと とんで 行きます。'],
            marks: [{ text: 'わた毛', kind: 'daiji', all: true }],
            legend: [{ kind: 'daiji', label: 'たいせつな ことば' }] } },
        { title: 'じゅんじょよく 読もう',
          body: '文は、はじめ・つぎ・さいごの じゅんじょで 書いて あります。じゅんばんを たしかめて 読むと、ことが よく 分かります。',
          visual: { type: 'junjo', steps: ['はじめ：花が さく', 'つぎ：わた毛が できる',
            'さいご：たねが とぶ'] } }
      ],
      mondai: { make: makeKokugo13 },
      machigai: [
        { id: 'toi-kotae', when: 'といと答えを取り違える', hint: '「どうしてでしょうか。」の 文が とい、その あとに 答えが あります。' },
        { id: 'daiji-kotoba', when: 'たいせつなことばをまちがえる', hint: '何回も 出て くる ことばを 数えて みます。' },
        { id: 'junjo-yomu', when: '順序をまちがえる', hint: 'はじめ・つぎ・さいごの じゅんじょで 考えます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-14', subject: 'kokugo', order: 14, name: '読む（ものがたり）', icon: 'open-book', ready: true,
      youryou: ['国C⑴イ', '国C⑴エ', '国C⑴オ', '国C⑴カ', '国C⑵イ', '国知⑴ク'],
      learn: '場面の様子、登場人物の行動と気持ち、感想、音読',
      kyoukasho: { name: '新しい国語 二', page: null, note: '風のゆうびんやさん／ニャーゴ／お手紙 等' },
      wakaru: [
        { title: 'きもちが 分かる ことばを 見つけよう',
          body: '出て くる 人の きもちは、言った ことばや ようすから 分かります。「にこにこして」と あれば、うれしい きもちです。',
          scene: 'scene-monogatari',
          visual: { type: 'yomu', title: 'あめの日の かさ',
            paras: ['ゆうは、かさを ねこに かけて あげました。',
                    'つぎの 日、ゆうは、にこにこして ねこの あたまを なでました。'],
            marks: [{ text: 'にこにこして', kind: 'kimochi' }],
            legend: [{ kind: 'kimochi', label: 'きもちが 分かる ことば' }] } },
        { title: 'ばめんの じゅんじょを 読もう',
          body: 'お話は、ばめんが かわりながら すすみます。はじめ・つぎ・さいごの じゅんじょを たしかめて 読みます。',
          visual: { type: 'junjo', steps: ['ねこを 見つける', 'かさを かけて あげる',
            'ねこが 近づいて 来る'] } },
        { title: '声に 出して 読んで、かんそうを 言おう',
          body: 'お話は、声に 出して 読んで みましょう。読みおわったら、心に のこった ところと、その わけを 言って みましょう。',
          visual: { type: 'memo', mode: 'check', title: '読んだ あとの チェック', items: [
            '声に 出して 読んだ', '心に のこった ところを 見つけた',
            'かんそうを ことばに した'] } }
      ],
      mondai: { make: makeKokugo14 },
      machigai: [
        { id: 'bamen-junjo', when: '場面の順番をまちがえる', hint: 'はじめ・つぎ・さいごの じゅんじょで 考えます。' },
        { id: 'kimochi-kotoba', when: '気持ちを取り違える', hint: '言った ことばや ようすを あらわす ことばを さがします。' },
        { id: 'kansou-ondoku', when: '感想・音読のチェックをまちがえる', hint: '声に 出して 読んで、心に のこった ところを 考えます。' }
      ],
      tashikame: { count: 5, goukaku: 4 } },
    { id: 'kokugo-15', subject: 'kokugo', order: 15, name: '読書の きろく', icon: 'books', ready: true,
      youryou: ['国知⑶エ'],
      learn: '読書に親しむ、読んだ本の記録カード（自己申告、記録のみ）',
      kyoukasho: { name: '新しい国語 二', page: null, note: 'むかし話をしょうかいしよう 等' },
      wakaru: [
        { title: '本を えらんで 読もう',
          body: '図書室には、いろいろな 本が あります。だい名や 絵を 見て、読みたい 本を えらびましょう。同じ なかまの 本は、近くの たなに ならんで います。',
          scene: 'scene-dokusho',
          visual: { type: 'shelf', label: '本の たな',
            books: ['どうぶつ', 'うみ', 'ほし', 'はな', '車', 'りょうり'],
            caption: 'いろいろな 本が ならんで います' } },
        { title: '読んだ 本を きろくしよう',
          body: '読みおわったら、きろくカードに 書きます。だい名と 書いた人、おもしろかったところを 書くと、読んだ 本を わすれません。',
          visual: { type: 'memo', title: '読書の きろくカード', cards: [
            { label: 'だい名', text: '「うみの たんけん」' },
            { label: '書いた人', text: 'フクロウ先生' },
            { label: 'おもしろかったところ', text: 'さかなの 絵が 多かった' },
            { label: '思ったこと', text: '海に 行きたく なった' } ] } },
        { title: '友だちに しょうかいしよう',
          body: 'すきな 本は、友だちに しょうかいしましょう。だい名、おもしろかったところ、読んで ほしい わけの じゅんじょで 言うと、よく つたわります。',
          visual: { type: 'junjo', steps: ['だい名', 'おもしろかったところ',
            '読んで ほしい わけ'] } }
      ],
      mondai: { make: makeKokugo15 },
      machigai: [
        { id: 'hon-erabu', when: '本の選び方をまちがえる', hint: 'だい名と 絵を 見て、読みたい 本を えらびます。' },
        { id: 'kiroku-card', when: '記録カードに書くことをまちがえる', hint: 'だい名・書いた人・おもしろかったところを 書きます。' },
        { id: 'toshoshitsu-kimari', when: '図書室のきまりをまちがえる', hint: '図書室では しずかに 読み、本は もとの たなに もどします。' }
      ],
      tashikame: { count: 5, goukaku: 4 } }
  ];
  UNITS.forEach(function (u) {
    if (!u.tashikame) u.tashikame = { count: 5, goukaku: 4 };
    if (!u.machigai) u.machigai = [];
    if (!u.links) u.links = [];
  });
  g.MarugotoKokugo = UNITS;
  g.MarugotoNakamaCats = CATS;
  /* tests.js の答え検算に使う語彙表 */
  g.MarugotoKatakana = {
    cats: KATA_CATS, words: KATA_WORDS, sentences: KATA_SENTENCES, rules: KATA_RULES
  };
  g.MarugotoHantai = {
    antonyms: HANTAI_PAIRS, similars: NITA_PAIRS,
    youusu: YOUUSU_WORDS, actions: ACTION_WORDS,
    hantaiSentences: HANTAI_SENTENCES, nitaSentences: NITA_SENTENCES,
    rules: HANTAI_RULES
  };
  g.MarugotoShugo = {
    sentences: SHUGO_SENTENCES, complete: SHUGO_COMPLETE,
    make: SHUGO_MAKE, rules: SHUGO_RULES
  };
  g.MarugotoTeinei = {
    pairs: TEINEI_PAIRS, scenes: TEINEI_SCENES, fill: TEINEI_FILL, rules: TEINEI_RULES
  };
  g.MarugotoJunjo = {
    words: JUNJO_WORDS, pos: JUNJO_POS, passages: JUNJO_PASSAGES, rules: JUNJO_RULES
  };
  g.MarugotoKurabete = { pairs: KURABETE_PAIRS, rules: KURABETE_RULES };
  g.MarugotoKotobaasobi = {
    shiritori: SHIRITORI_WORDS, kaibun: KAIBUN, kaibunWrongs: KAIBUN_WRONGS,
    kotowaza: KOTOWAZA, kanyouku: KANYOUKU, mukashi: MUKASHI,
    dajare: DAJARE, dajarePlain: DAJARE_PLAIN, rules: KOTOBA_RULES
  };
  g.MarugotoHanasukiku = {
    talks: HANASU_TALKS, topics: HANASU_TOPICS, kiku: KIKU_MEMOS,
    voice: HANASU_VOICE, tsunagu: HANASU_TSUNAGU,
    checks: HANASU_CHECKS, rules: HANASU_RULES
  };
  g.MarugotoKakumemo = {
    finds: KAKU_FINDS, orders: KAKU_ORDERS, memos: KAKU_MEMOS,
    fixes: KAKU_FIXES, checks: KAKU_CHECKS, rules: KAKU_RULES,
    genkouExample: GENKOU_EXAMPLE, genkouSentences: GENKOU_SENTENCES,
    genkouRules: GENKOU_RULES_Q
  };
  g.MarugotoSetsumei = { texts: SETSUMEI_TEXTS, rules: SETSUMEI_RULES };
  g.MarugotoMonogatari = {
    texts: MONOGATARI_TEXTS, checks: MONOGATARI_CHECKS, rules: MONOGATARI_RULES
  };
  g.MarugotoDokusho = {
    erabu: DOKUSHO_ERABU, card: DOKUSHO_CARD, nakama: DOKUSHO_NAKAMA,
    shoukai: DOKUSHO_SHOUKAI, toshoshitsu: DOKUSHO_TOSHOSHITSU,
    checks: DOKUSHO_CHECKS, rules: DOKUSHO_RULES
  };
  g.MarugotoKakikata = {
    words: KAKI_WORDS, joshi: KAKI_JOSHI, joshiSets: KAKI_JOSHI_SETS,
    kutouten: KAKI_KUTOUTEN, kagi: KAKI_KAGI, fix: KAKI_FIX,
    rules: KAKI_RULES, onWords: KAKI_ON_WORDS
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
