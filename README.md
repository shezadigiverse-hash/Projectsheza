# Proyek Sheza — Ayo Menggambar!

Game menggambar untuk anak PAUD. Aplikasi web statis: HTML, CSS, dan JavaScript murni, tanpa build.

## Fitur

- Kanvas gambar untuk mouse, jari, atau stylus.
- Panel warna: Hue, Saturasi, Value, dan campuran dua warna.
- Panel kuas di sebelah kiri berisi 12 jenis kuas: Bulat, Halus, Kasar, Krayon, Minyak, Cat Air, Tekstur, Semprot, Neon, Kaligrafi, Piksel, dan Kilau.
- Ukuran kuas bisa diatur bebas dengan slider 1–120 di bagian bawah panel kuas.
- Penghapus.
- Tombol **Batal** dan **Ulangi** untuk membatalkan atau mengulang langkah. Juga bisa dengan Ctrl+Z dan Ctrl+Y.
- **Mode Tantangan**: 12 tantangan menggambar, timer 2 menit, dan bintang 1–3 sesuai kecepatan. Bintang terkumpul tersimpan di browser.
- Tombol **Hapus** untuk membersihkan kanvas.
- Tombol **Simpan** untuk menyimpan gambar ke galeri (tersimpan di browser).
- Tombol **Galeri** untuk melihat gambar tersimpan, membukanya lagi untuk diubah (**Ubah**), mengunduhnya sebagai PNG (**Unduh**), atau menghapusnya (**🗑️**).
- Tombol **Baru** untuk mulai kanvas kosong.
- Tombol **Warna** untuk membuka panel warna (Hue, Saturasi, Value, dan proporsi warna campuran).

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
