# MJ Anniversary — Kenangan Bogor (2 Tahun)

Website kejutan anniversary 2 tahun untuk MJ dengan hitung mundur waktu server, peta interaktif Kota & Kabupaten Bogor (Leaflet + OpenStreetMap), jadwal perjalanan *step-by-step*, galeri foto kenangan (mendukung kompresi JPG/PNG/WebP/HEIC iPhone), serta layar selebrasi *"Happy Anniversary 2 Tahun"*.

## Menjalankan Secara Lokal (Mode Tes Offline)

```bash
npm install
npm run dev
```

Buka di browser:
- **Halaman Utama (MJ)**: `http://localhost:3000`
- **Panel Admin (Pengelola)**: `http://localhost:3000/admin`

## Kredensial Default

Anda dapat langsung mengubah kedua kode ini di halaman **Admin (`/admin`)**:
- **Kata Sandi Admin**: `admin123` (atau set `ADMIN_PASSWORD` di `.env.local`)
- **PIN Akses MJ**: `010127`

## Cara Menguji Alur Sebelum Hari-H (Mode Uji Coba)

1. Buka `http://localhost:3000/admin` lalu masuk dengan kata sandi admin.
2. Klik **"Aktifkan Mode Uji Coba"** agar hitung mundur dilewati sementara.
3. Buka `http://localhost:3000` — layar akan menampilkan transisi *"Happy Newyear MJ!"*, meminta PIN MJ (`010127`), lalu membuka Peta & Jadwal Bogor.
4. Uji unggah foto, beri catatan, tekan **"Tandai Selesai"** satu per satu hingga muncul layar **"Happy Anniversary 2 Tahun"**.
5. Setelah selesai mengetes, kembali ke `/admin`:
   - Klik **"Reset Progres"** (jika ingin mengembalikan urutan ke tempat #1; foto bisa dihapus manual atau dibiarkan).
   - Klik **"Matikan Mode Uji Coba"** agar website kembali terkunci sampai `31 Desember 2026, 00:00 WIB`.

## Lokasi Penyimpanan Data Lokal

- `data/db.json` — Menyimpan `settings`, `places`, `progress`, dan metadata `photos`.
- `data/uploads/` — Menyimpan file foto dan *thumbnail* terkompresi.
- Semua foto dan catatan bisa diunduh kapan saja sebagai arsip `.zip` melalui tombol **"Unduh Semua Foto (ZIP)"** atau **"Backup Foto"** di `/admin`.
