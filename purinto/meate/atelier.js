'use strict';
/* =========================================================
   線画カード（手書き風イラスト＋文字の 完成形カード）
   - イラストと 文字を 1まいの 絵にしたもの（assets/cards/muse-*.svg）
   - 先生の カードと おなじ しくみで そのまま いんさつする
   ========================================================= */
const ATELIER_CARDS = {
  jiko: [
    { grade: 'low', file: 'muse-kanransha', name: 'かんらんしゃ' },
    { grade: 'low', file: 'muse-treehouse', name: 'ツリーハウス' },
    { grade: 'high', file: 'muse-kaitei', name: 'かいてい たんけん' },
  ],
  g1: [
    { grade: 'low', file: 'muse-fune', name: 'ぼうけんの ふね' },
    { grade: 'high', file: 'muse-robot', name: 'ゆめロボット' },
  ],
  g2: [
    { grade: 'low', file: 'muse-fune', name: 'ぼうけんの ふね' },
    { grade: 'high', file: 'muse-robot', name: 'ゆめロボット' },
  ],
  undo: [
  ],
  ongaku: [
  ],
  nawa: [
  ],
  g3: [
    { grade: 'low', file: 'muse-fune', name: 'ぼうけんの ふね' },
    { grade: 'high', file: 'muse-robot', name: 'ゆめロボット' },
  ],
  kakari: [
  ],
  shoujou: [
    { grade: 'low', file: 'muse-nijishoujou', name: 'にじの しょうじょう（カラー）' },
  ],
};

const atelierSrc = file => `assets/cards/${file}.svg`;

for (const [cat, list] of Object.entries(ATELIER_CARDS)) {
  addDesigns(cat, list.map(t => ({
    ...t,
    teacher: true,
    name: /（カラー）|（線画）/.test(t.name) ? t.name : `${t.name}（線画カード）`,
    draw: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm">
  <rect width="210" height="297" fill="#fff"/>
  <image href="${atelierSrc(t.file)}" x="6" y="6" width="198" height="285" preserveAspectRatio="xMidYMid meet"/>
</svg>`,
  })));
}

