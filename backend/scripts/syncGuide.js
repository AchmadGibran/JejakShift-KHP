// Menyalin docs/PANDUAN.md ke backend/src/content agar chatbot punya basis pengetahuan saat deploy terpisah.
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', '..', 'docs', 'PANDUAN.md');
const dst = path.join(__dirname, '..', 'src', 'content', 'PANDUAN.md');
if (fs.existsSync(src)) {
  fs.copyFileSync(src, dst);
  console.log('[sync:guide] PANDUAN.md disalin.');
} else console.log('[sync:guide] docs/PANDUAN.md tidak ditemukan; memakai salinan yang ada.');
