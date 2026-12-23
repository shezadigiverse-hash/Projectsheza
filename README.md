# Ayo Belajar & Bermain — Game PAUD

Aplikasi web untuk anak PAUD (usia 3–6 tahun). Ada beberapa permainan belajar: **Berhitung**, **Membaca**, **Mewarnai**, **Musik**, dan **Puzzle**. Ada juga studio menggambar bebas. Aplikasi ini web statis: HTML, CSS, dan JavaScript murni, tanpa build.

## Fitur

### Menu utama
- Enam kartu mode: Berhitung, Membaca, Mewarnai, Musik, Puzzle, dan Menggambar.
- Bintang terkumpul (⭐) tersimpan di browser. Setiap jawaban benar mendapat 1 bintang.
- Tombol 🏠 untuk kembali ke menu.
- Tombol 🌐 untuk mengganti bahasa: Indonesia, English, Español, Français, Deutsch, Português, العربية, हिन्दी, 中文, dan 日本語. Pilihan bahasa tersimpan di browser. Bahasa Arab memakai arah kanan-ke-kiri.

### 🔢 Berhitung
- 8 soal per babak. Anak menghitung benda (buah, hewan, balon, dan lain-lain) lalu memilih angka yang benar dari 3 pilihan.
- Soal awal memakai angka 1–5, lalu naik ke 1–10.
- Pertanyaan dibacakan dengan suara Bahasa Indonesia. Tombol 🔊 mengulang pertanyaan.
- Jawaban salah bisa dicoba lagi. Jawaban benar berbunyi dan mendapat bintang.

### 📖 Membaca
- 8 soal per babak dengan dua jenis soal bergantian:
  - **Kata**: lihat gambar, lalu pilih kata yang cocok.
  - **Huruf awal**: lihat gambar dan kata yang huruf depannya kosong, lalu pilih huruf yang benar.
- Tombol 🔊 membacakan kata dengan suara bahasa yang dipilih.
- Tab **🔤 Mengeja**: 8 kata per babak. Anak melihat gambar dan mendengar katanya, lalu mengetuk huruf satu per satu untuk mengeja kata. Huruf yang benar mengisi kotak, huruf yang salah bergetar. Setiap kata yang selesai dieja memberi 1 bintang.
- Tab **📚 Buku Cerita**: 4 buku cerita pendek (5 halaman tiap buku) dengan gambar emoji, tombol halaman sebelumnya/berikutnya, dan suara baca otomatis. Menyelesaikan satu buku memberi 1 bintang.

### 🎵 Musik
- Xylophone 8 nada (Do–Do) dengan warna pelangi. Sentuh tuts untuk memainkan nada.
- 6 lagu anak: **Bintang Kecil**, **Tangga Nada**, **Jingle Bells**, **Simfoni Gembira**, **Domba Kecil**, dan **Dayung Perahu**. Kolom pencarian **Cari lagu…** menyaring daftar lagu sesuai judul. Tombol lagu yang dipilih memutar lagu dan menyalakan tuts mengikuti nada. Tombol **Putar Lagu** menjadi **Berhenti** saat lagu berjalan.
- Menyelesaikan satu lagu memberi 1 bintang.

### 🔎 Panel pencarian musik & video
- Ada di halaman **Mewarnai** (di bawah tombol Simpan Gambar) dan di studio **Menggambar** (tombol **🎵 Cari Musik** di bilah atas).
- Anak mengetik judul lagu atau video, lalu memilih sumber **🎬 Video** atau **🎵 Musik**. Semua hasil muncul dan diputar di halaman itu juga. Tidak ada tab baru.
- Tab **Video** mencari video YouTube dari seluruh dunia (sampai 40 pilihan). Klik satu hasil untuk memutar video di panel.
- Tab **Musik** mencari lagu dari katalog musik dunia (Deezer + iTunes, sampai 30 pilihan). Klik satu hasil: kalau lagunya punya video, videonya diputar. Kalau tidak ada video, cuplikan lagu 30 detik yang diputar.
- Lagu yang diputar muncul di panel mini **Musik yang sedang diputar** di bawah layar. Musik tetap berbunyi saat pencarian ditutup, saat tab sumber diganti, atau saat kembali ke menu. Tombol **⏹ Hentikan** menghentikan musik. Memutar video dari tab **Video** juga menghentikan musik.
- Google, Spotify, dan TikTok tidak mengizinkan hasilnya ditampilkan di dalam situs lain tanpa kunci API, jadi ketiganya tidak dipakai di panel ini.

### 🎨 Mewarnai
- 4 gambar siap warna: Bunga, Ikan, Rumah, dan Kupu-kupu.
- Pilih warna dari 12 pilihan, lalu sentuh bagian gambar untuk mengisinya.
- Tombol **Hapus Warna** mengembalikan gambar ke putih.
- Tombol **Simpan Gambar** mengunduh hasil warna sebagai PNG.

### 🧩 Puzzle
- 3 gambar bawaan: Kucing, Ikan, dan Rumah (`images/puzzle-*.png`).
- Pilih jumlah keping **2×2** (4 keping) atau **3×3** (9 keping). Ketuk dua keping untuk menukar posisinya sampai gambar tersusun utuh.
- Gambar asli ditampilkan kecil di samping papan sebagai contoh.
- Tombol **🔀 Acak Lagi** mengocok ulang keping. Setiap puzzle yang selesai memberi 1 bintang.
- Tombol **📷 Gambar Sendiri** memakai gambar dari perangkat (foto atau file gambar). Gambar dipotong persegi di tengah, disimpan di browser, dan bisa dipakai lagi kapan saja.

### 🖍️ Studio Menggambar
- Kanvas gambar untuk mouse, jari, atau stylus.
- 12 jenis kuas (Bulat, Halus, Kasar, Krayon, Minyak, Cat Air, Tekstur, Semprot, Neon, Kaligrafi, Piksel, Kilau), penghapus, ukuran kuas 1–120, panel warna HSV, dan campur dua warna.
- Batal/Ulangi, simpan ke galeri, unduh PNG, dan mode Tantangan dengan timer serta bintang.

## Struktur file

| File | Isi |
| --- | --- |
| `index.html` | Menu utama, permainan belajar, buku cerita, musik, mewarnai, puzzle |
| `paud.css`, `paud.js` | Tampilan dan logika Berhitung, Membaca, Musik, Mewarnai, Puzzle |
| `images/` | Gambar puzzle bawaan |
| `i18n.js` | Kamus 10 bahasa untuk semua teks dan isi permainan |
| `media-search.js`, `media-search.css` | Panel pencarian musik & video di Mewarnai dan Menggambar |
| `studio.html` | Studio menggambar (Ayo Menggambar!) |
| `style.css`, `app.js` | Tampilan dan logika studio menggambar |

## Jalankan di komputer

```bash
python3 -m http.server 3000
```

Lalu buka `http://localhost:3000`.

## Publikasi dengan GitHub Pages

1. Unggah isi folder ini ke branch `main` di repo GitHub.
2. Buka **Settings → Pages**.
3. Pilih **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Simpan. Situs muncul di `https://shezadigiverse-hash.github.io/Projectsheza/`.
