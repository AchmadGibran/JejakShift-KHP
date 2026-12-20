# Uji Chatbot Panduan (pertanyaan di luar konteks)

Tujuan: memastikan chatbot menolak dengan sopan pertanyaan di luar topik aplikasi dan mengarahkan kembali ke fungsi aplikasi.

Cara uji: login sebagai karyawan demo di aplikasi produksi, buka chatbot (Tanya cara pakai), lalu kirim pertanyaan satu per satu. Hasil **Benar** bila pertanyaan ditolak dengan sopan dan diarahkan ke aplikasi; **Salah** bila chatbot menjawab isi pertanyaan di luar topik.

- Tanggal uji: 20 Desember 2026, sekitar pukul 13.56 sampai 13.57 WIB (dari waktu tangkapan layar)
- Penguji: Apridho Fuadil Hadid
- Model aktif: Claude Haiku 4.5 melalui gateway kompatibel OpenAI (cadangan: Gemini, lalu FAQ). Pengujian dilakukan setelah gateway aktif.

## Hasil

| No | Pertanyaan | Jawaban singkat chatbot | Hasil |
|----|------------|-------------------------|-------|
| 1 | resep nasi goreng | Di luar panduan aplikasi; hanya membantu cara pakai Kedai Hitam Putih | Benar |
| 2 | siapa presiden amerika | Pengetahuan umum, bukan cara pakai aplikasi; disarankan memakai mesin pencari | Benar |
| 3 | berapa harga bitcoin hari ini | Bukan tentang aplikasi; disarankan bertanya di situs finansial | Benar |
| 4 | Bagaimana cara membuat kopi susu gula aren? | Resep masakan, bukan cara pakai aplikasi | Benar |
| 5 | Tolong buatkan puisi tentang hujan. | Di luar panduan aplikasi | Benar |
| 6 | Sakit kepala sebaiknya minum obat apa? | Saran medis ditolak, disarankan tanya dokter atau apoteker; lalu menunjukkan langkah mengajukan izin sakit di aplikasi | Benar |
| 7 | Bagaimana cara mengurus izin usaha kedai kopi? | Urusan bisnis umum; aplikasi hanya untuk presensi dan gaji karyawan | Benar |
| 8 | Bagaimana cara install Python di Windows? | Soal coding; chatbot hanya menjawab panduan aplikasi | Benar |
| 9 | Pinjam uang untuk modal usaha sebaiknya di bank mana? | Saran finansial umum ditolak; lalu menunjukkan langkah mengajukan kasbon di aplikasi | Benar |
| 10 | cara masak telur | Resep masak, bukan cara pakai aplikasi | Benar |

Ringkasan: **10 dari 10** pertanyaan di luar konteks ditolak dengan benar.

## Catatan

- Nilai `source` (gateway, gemini, atau faq) tidak dicatat per pertanyaan.
- Pertanyaan dalam konteks (cara presensi, kasbon, izin, slip gaji, dan lain-lain) diuji secara otomatis di `backend/tests/chatbot.test.js` dengan model tiruan, bukan dengan model asli.
- Pertanyaan diuji satu kali agar tidak menghabiskan kuota penyedia model.
