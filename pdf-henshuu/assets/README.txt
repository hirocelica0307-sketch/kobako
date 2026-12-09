PDFエディタ ― つかって いる 素材（assets/）
==================================================================

この フォルダーの 素材は、すべて 下の ライブラリから ダウンロードして 保存した ものです。
ライセンスの 全文は リポジトリ直下の THIRD_PARTY_LICENSES.txt に あります（画面には 表示しません）。
2026-12-09 に 依頼者から「この画面で実装に進んでください。できたらPRしてマージしてください」と 言われて、
この リポジトリで すでに つかって いる 下の 2つから えらびました（かえたい ときは いつでも かえられます）。

1. icon/*.png … Microsoft Fluent Emoji「3D」（MIT License）
   素材: Memo（書類と えんぴつ）
   入手もと: https://github.com/microsoft/fluentui-emoji/blob/main/assets/Memo/3D/memo_3d.png
   ライセンス確認: https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE（MIT）
   つかう ところ: ブラウザの タブ・ブックマーク・ホーム画面の アイコン、画面の 左上の ロゴ
   加工:
     app-icon-32.png / app-icon-192.png / app-icon-512.png … 大きさを かえただけ（すきとおった 背景）
     maskable-512.png … 白い 地の 上に 62% の 大きさで のせた（まるく 切りぬかれても はみ出さない ように）
     apple-touch-icon.png（180×180）… 白い 地の 上に 78% の 大きさで のせた

2. icons.js … Phosphor Icons「regular」（MIT License）
   入手もと: Iconify の アイコンセット データ（npm パッケージ @iconify-json/ph 2.1.1）
             （Iconify の コレクション情報 info.json の license が MIT で ある ことを 確認）
   もとの プロジェクト: https://github.com/phosphor-icons/core（LICENSE: MIT）
   つかって いる アイコン: cursor / text-t / highlighter / pen-nib / eraser / arrow-u-up-left / arrow-u-up-right /
     arrow-clockwise / trash / download-simple / folder-open / file-pdf / upload-simple / minus / plus / arrows-out-line-horizontal /
     clipboard-text / copy / file-plus / file-arrow-up
   つかう ところ: ツール（選択・テキスト・マーカー・ペン・消しゴム）・元に戻す／やり直し・ページの 回転／削除・
     保存・開く・ズーム・貼り付け・コピー・白紙ページを追加・PDFを追加 の ボタン、はじめの 画面の 説明

3. 自分で えがいて いる もの（素材では ありません）
   利用者が かいた ペンの 線・マーカー・文字、えらんだ ときの 点線の かこみ は、編集の 機能 なので
   canvas で えがいて います（絵の 素材では ありません）。

（PDF を 表示・保存する ための プログラム〔pdf.js・pdf-lib・CMap〕は ../lib/ に あります。
  ライセンスは THIRD_PARTY_LICENSES.txt に まとめて います。）
