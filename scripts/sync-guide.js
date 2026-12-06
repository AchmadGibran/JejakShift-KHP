// Menyalin docs/PANDUAN.md (sumber tunggal) ke frontend dan backend.
// Frontend: halaman Panduan. Backend: basis pengetahuan chatbot (modul JS agar ikut terbundel di Vercel).
// Jalankan setelah mengubah docs/PANDUAN.md:  npm run sync:guide
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const guide = fs.readFileSync(path.join(root, "docs", "PANDUAN.md"), "utf8");

fs.writeFileSync(
  path.join(root, "frontend", "src", "content", "PANDUAN.md"),
  guide,
);
fs.writeFileSync(
  path.join(root, "backend", "src", "content", "panduan.js"),
  `'use strict';\n\n// BERKAS HASIL GENERATE dari docs/PANDUAN.md (npm run sync:guide). Jangan diedit langsung.\nmodule.exports = ${JSON.stringify(guide)};\n`,
);
console.log("[sync:guide] PANDUAN.md disalin ke frontend dan backend.");
