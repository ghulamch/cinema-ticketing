# TitikFokus — Coworking Space Booking Platform

Platform reservasi coworking space dan ruang kerja berbasis web yang dibangun dengan **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4**, dan **PostgreSQL**. Mendukung pemesanan meja (*Individual Desk*, *Group Desk*) maupun ruangan (*Study Room*, *Collaborate Room*) per jam secara *real-time* dengan denah lantai interaktif, sistem poin Rupiah, pembayaran terintegrasi, dan *QR check-in*.

---

## Fitur Utama

### Pengunjung & Member
- **Eksplorasi Ruang & Ketersediaan Real-Time** (`/ruang`, `/ruang/[id]`): Pilih tanggal, slot waktu/durasi per jam, serta lihat denah lantai dan posisi meja/ruangan secara visual.
- **Sistem Kunci Sementara (*Desk Lock*)**: Meja yang dipilih dikunci sementara selama proses checkout untuk mencegah *double booking*.
- **Pembayaran Terintegrasi** (`/pembayaran/[code]`): Mendukung pembayaran melalui **PayBridge** (QRIS, Virtual Account, dll.) lengkap dengan pembaruan status otomatis via webhook (`/api/payments/webhook`).
- **E-Ticket & QR Check-In** (`/pesanan`, `/pesanan/[code]`): Tiket digital dengan QR Code unik untuk proses validasi kedatangan di lokasi.
- **Promo & Poin Loyalitas** (`/promo`, `/profil`): Dukungan kode promo/diskon serta akumulasi dan penukaran poin Rupiah.
- **Autentikasi Lengkap** (`/login`, `/register`, `/verify-otp`, `/lupa-pin`): Login menggunakan email & PIN, verifikasi OTP via email, serta **Google OAuth**.

### Admin, Resepsionis & Operasional (`/admin`)
- **Dashboard & Monitoring**: Ringkasan transaksi, okupansi ruang, dan log aktivitas.
- **Editor Denah Lantai (*Floor Layout*)**: Atur grid lantai, posisi meja (`pos_x`, `pos_y`, ukuran sel, rotasi), kategori ruang, dan status aktif meja.
- **Point of Sale (POS) & Validasi QR**: Pemesanan langsung di tempat (*walk-in*) serta pemindaian QR Code tiket menggunakan kamera (`jsQR`).
- **Manajemen Harga, Ruang, Promo & Pembayaran**: Atur tarif per kategori/ruang, kelola promo, serta konfigurasi metode pembayaran & gateway PayBridge.
- **Kustomisasi Brand**: Pengaturan identitas brand dinamis (`src/config/brand.json` & database).
- **Ekspor Laporan Excel & Audit Log**: Ekspor data transaksi, jadwal, ruang, pengguna, dan log audit ke format `.xlsx`.

---

## Tech Stack

- **Framework**: [Next.js 16.4.6](https://nextjs.org/) (App Router, `cacheComponents`, `partialPrefetching`)
- **UI**: React 19, Tailwind CSS v4
- **Database**: PostgreSQL (`pg`)
- **Payment Gateway**: PayBridge (`src/lib/paybridge.js`)
- **Email / OTP / Invoice**: Nodemailer (`src/lib/invoice-mailer.js`)
- **QR Code**: `qrcode` (generator) & `jsqr` (scanner)
- **Ekspor Data**: `exceljs` & `xlsx`
- **Rich Text Editor**: TinyMCE (`@tinymce/tinymce-react`)

---

## Struktur Proyek

```text
src/
├── app/
│   ├── admin/              # Dashboard admin, POS, monitoring, & login admin
│   ├── api/                # Route handlers (auth, bookings, spaces, payments, admin, init-db)
│   ├── lokasi/             # Informasi lokasi venue, jam operasional, & fasilitas
│   ├── login/              # Halaman masuk member
│   ├── lupa-pin/           # Reset PIN member
│   ├── pembayaran/[code]/  # Halaman checkout & instruksi pembayaran
│   ├── pesanan/            # Daftar pesanan & detail e-ticket QR
│   ├── profil/             # Profil pengguna & riwayat poin
│   ├── promo/              # Daftar & detail promo
│   ├── register/           # Pendaftaran akun baru
│   ├── ruang/              # Katalog ruang & denah pemesanan interaktif
│   ├── verify-otp/         # Verifikasi kode OTP
│   └── page.js             # Beranda utama
├── components/             # Komponen UI & tab panel admin
├── config/
│   └── brand.json          # Konfigurasi default identitas brand TitikFokus
├── data/
│   └── wilayah.json        # Data referensi wilayah
└── lib/                    # Utilitas DB, init-db, PayBridge, mailer, session, i18n, dll.
```

---

## Prasyarat

- **Node.js** versi 18 atau lebih baru (disarankan v20+ LTS)
- **PostgreSQL** (lokal atau *managed* seperti Supabase / Neon)

---

## Instalasi & Menjalankan Secara Lokal

1. **Clone repository & masuk ke direktori proyek**
   ```bash
   git clone https://github.com/ghulamch/titikfokus-booking.git
   cd titikfokus-booking
   ```

2. **Install dependensi**
   ```bash
   npm install
   ```

3. **Konfigurasi Environment Variables**
   Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya:
   ```bash
   cp .env.example .env.local
   ```

   Daftar variabel di `.env.local`:
   | Variabel | Keterangan |
   | --- | --- |
   | `DATABASE_URL` | Connection string PostgreSQL |
   | `NEXT_PUBLIC_APP_URL` | URL aplikasi (default: `http://localhost:3000`) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Konfigurasi SMTP untuk pengiriman OTP & invoice email |
   | `PAYBRIDGE_BASE_URL`, `PAYBRIDGE_API_KEY`, `PAYBRIDGE_SECRET_KEY` | Kredensial payment gateway PayBridge |
   | `CDN_BASE_URL`, `CDN_API_TOKEN`, `CDN_PROJECT_CODE` | Konfigurasi CDN untuk unggah aset gambar |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Kredensial OAuth untuk login dengan Google |

4. **Jalankan Server Development**
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000) di browser.

5. **Inisialisasi Database**
   Skema database, tabel, dan data awal dapat diinisialisasi melalui endpoint:
   ```text
   GET /api/init-db
   ```
   *(Catatan: Pada mode selain `production`, proses inisialisasi juga membuat akun demo default untuk keperluan pengujian — lihat `src/lib/init-db.js`.)*

---

## Perintah Tersedia

| Perintah | Keterangan |
| --- | --- |
| `npm run dev` | Menjalankan server development Next.js |
| `npm run build` | Membuild aplikasi untuk produksi (`next build --webpack`) |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Menjalankan pemeriksaan kode dengan ESLint |
