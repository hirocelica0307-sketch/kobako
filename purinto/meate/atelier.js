'use strict';
/* =========================================================
   線画カード（手書き風イラスト＋文字の 完成形カード）
   - イラストと 文字を 1まいの 絵にしたもの（assets/cards/muse-*.svg）
   - 先生の カードと おなじ しくみで そのまま いんさつする
   ========================================================= */
const ATELIER_CARDS = {
  jiko: [
    { grade: 'low', file: 'muse-niji', name: 'にじいろ すべりだい' },
    { grade: 'low', file: 'muse-densha', name: 'じこしょうかい でんしゃ' },
    { grade: 'low', file: 'muse-kanransha', name: 'かんらんしゃ' },
    { grade: 'low', file: 'muse-treehouse', name: 'ツリーハウス' },
  ],
  g1: [
    { grade: 'low', file: 'muse-kaidan', name: 'かいだんを のぼる 子' },
    { grade: 'low', file: 'muse-kikyu', name: 'ききゅう' },
    { grade: 'high', file: 'muse-manga', name: 'マンガ風 めあてカード' },
    { grade: 'low', file: 'muse-himawari', name: 'ひまわり めあてカード' },
    { grade: 'high', file: 'muse-takara', name: 'たからの ちず' },
    { grade: 'low', file: 'muse-fune', name: 'ぼうけんの ふね' },
  ],
  g2: [
    { grade: 'low', file: 'muse-kaidan', name: 'かいだんを のぼる 子' },
    { grade: 'low', file: 'muse-kikyu', name: 'ききゅう' },
    { grade: 'high', file: 'muse-manga', name: 'マンガ風 めあてカード' },
    { grade: 'low', file: 'muse-himawari', name: 'ひまわり めあてカード' },
    { grade: 'high', file: 'muse-takara', name: 'たからの ちず' },
    { grade: 'low', file: 'muse-fune', name: 'ぼうけんの ふね' },
  ],
  undo: [
    { grade: 'low', file: 'muse-kakekko', name: 'かけっこ ゴール' },
    { grade: 'low', file: 'muse-tamaire', name: 'たまいれ' },
  ],
  ongaku: [
    { grade: 'low', file: 'muse-happyou', name: 'ステージの 主役' },
    { grade: 'high', file: 'muse-ohanashi', name: 'おはなしの せかい' },
  ],
  nawa: [
    { grade: 'low', file: 'muse-nawa', name: 'なわとび チャレンジ' },
    { grade: 'low', file: 'muse-naganawa', name: 'ながなわ チャレンジ' },
  ],
  g3: [
    { grade: 'low', file: 'muse-kaidan', name: 'かいだんを のぼる 子' },
    { grade: 'low', file: 'muse-kikyu', name: 'ききゅう' },
    { grade: 'high', file: 'muse-manga', name: 'マンガ風 めあてカード' },
    { grade: 'low', file: 'muse-himawari', name: 'ひまわり めあてカード' },
    { grade: 'high', file: 'muse-takara', name: 'たからの ちず' },
    { grade: 'low', file: 'muse-fune', name: 'ぼうけんの ふね' },
  ],
  kakari: [
    { grade: 'low', file: 'muse-kakari', name: '手で さし出す 係カード' },
    { grade: 'low', file: 'muse-yuubin', name: 'ゆうびんやさん 係カード' },
    { grade: 'high', file: 'muse-tosho', name: 'としょ係 係カード' },
  ],
};

const atelierSrc = file => `assets/cards/${file}.svg`;

for (const [cat, list] of Object.entries(ATELIER_CARDS)) {
  addDesigns(cat, list.map(t => ({
    ...t,
    teacher: true,
    name: `${t.name}（線画カード）`,
    draw: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm">
  <rect width="210" height="297" fill="#fff"/>
  <image href="${atelierSrc(t.file)}" x="6" y="6" width="198" height="285" preserveAspectRatio="xMidYMid meet"/>
</svg>`,
  })));
}

