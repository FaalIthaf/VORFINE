# VORFÍNE

Aplikasi pencatat keuangan pribadi, monitoring anggaran otomatis (harian, bulanan, dan tahunan), serta pengelola jadwal harian berbasis mobile (React Native Expo) yang terhubung dengan Supabase. Dibangun untuk membantu mahasiswa dan pengguna umum mengontrol arus kas, menyimpan bukti transaksi (foto/dokumen), dan menerima pengingat jadwal maupun peringatan batas anggaran secara real-time.

## Tech Stack

- **Framework:** React Native `0.88.2` + Expo SDK `58` + Expo Router + TypeScript
- **Backend & Database:** Supabase Auth & PostgreSQL (HTTPS publik 24/7)
- **Local Persistence:** `expo-secure-store` (native) & `localStorage` fallback (web)
- **Device Access & Notifikasi:**
  - `expo-camera` — memotret foto bukti pemasukan & pengeluaran
  - `expo-document-picker` — melampirkan file bukti transaksi (gambar/PDF, opsional)
  - `expo-notifications` — notifikasi lokal, terjadwal, remote push, dan navigasi cold-start
  - `expo-device` — verifikasi perangkat fisik untuk pendaftaran Expo Push Token

## Akun Demo (Wajib Aktif)

> Pastikan akun demo di bawah ini sudah dibuat dan aktif di Supabase Auth serta sudah terisi data transaksi, jadwal, dan anggaran sebelum pengumpulan akhir.

| Role          | Email                   | Password         |
| :------------ | :---------------------- | :--------------- |
| Pengguna Demo | `demovorfine@gmail.com` | `demovorfine123` |

## Fitur Utama

- **Jurnal harian**, dimana pengguna bisa melihat surplus atau defisit keuangan per harinya dalam tampilan kalender bulanan.
- **Pencatatan pemasukan & pengeluaran**, bisa tambah, edit, atau hapus transaksi dengan kategori, tanggal, dan nominal yang langsung otomatis terformat ke Rupiah.
- **Bukti transaksi (kamera & pilih dokumen)**, pengguna bisa foto struk/nota langsung pakai kamera atau melampirkan file gambar/PDF secara opsional supaya ingat uangnya didapat dari mana dan dipakai untuk apa.
- **Penganggaran (budgeting)**, untuk menentukan batas budget harian, bulanan, dan tahunan agar pengeluaran lebih terkontrol dan tidak bocor, lengkap dengan status terkendali / mendekati batas / over limit yang otomatis reset tiap hari.
- **Jadwal harian**, untuk mencatat dan menata kegiatan sehari-hari lengkap dengan jam dan tanda selesai.
- **Pengingat & notifikasi**, untuk mengingatkan jadwal yang akan datang serta memberi peringatan otomatis kalau pengeluaran mulai mendekati atau melewati budget.
- **Akun & sinkronisasi cloud**, data transaksi, anggaran, dan jadwal tersimpan aman di akun masing-masing lewat Supabase jadi bisa tetap sinkron saat login di perangkat berbeda.

## Cara Menjalankan Lokal

1. Salin template konfigurasi environment:

   ```bash
   cp .env.example .env
   ```

   Lalu isi nilai `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dengan kredensial proyek Supabase Anda.

2. Instal dependency:

   ```bash
   npm install
   ```

3. Jalankan server development Expo:

   ```bash
   npx expo start
   ```

## Video Marketing & Pameran

- **Instagram (Publik):** `https://www.instagram.com/reel/DhR8Y7dAXs_/?utm_source=ig_web_copy_link&bqrl=NTc4MTIwNjQ2YQ==` _(wajib mode Publik & mention/tag `gitkarya.rajatransform.com`)_

## Rilis APK & Web Preview (Khusus Mobile)

- Unduh **`app.apk`** (hasil `eas build -p android --profile preview`) dan **`web-dist.zip`** (isi folder `dist/` hasil `npm run export:web`) versi terbaru pada halaman **GitHub Releases** repository ini.
