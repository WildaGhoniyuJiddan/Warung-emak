# Product Requirements Document (PRD)
## Warung Ibu App (PWA) - Edisi Revisi

| Atribut Proyek | Detail |
| --- | --- |
| **Nama Proyek** | Warung Ibu App (PWA) |
| **Versi Dokumen** | 1.1.0 |
| **Tanggal Pembuatan** | 7 Juni 2026 |
| **Status Proyek** | Dokumen Spesifikasi MVP (Minimum Viable Product) - Revised |
| **Target User** | Pemilik warung retail kecil/kelontong (Kategori: *Tech-Naive* / Lansia / Usia 50+ tahun) |
| **Prinsip Utama UI/UX** | "Sedikit ngetik, banyak nge-klik/scan", Ukuran font besar (Large Typography), Tombol makro kontras tinggi, Keyboard-Free Interaction |

---

## 1. PENDAHULUAN & LATAR BELAKANG

Warung kelontong tradisional merupakan pilar ekonomi mikro yang sangat penting di Indonesia. Namun, pengelolaan operasionalnya masih didominasi oleh metode konvensional (catatan kertas, kalkulator manual, ingatan pemilik). Hal ini menimbulkan beberapa masalah kritis bagi pemilik warung, terutama yang sudah lanjut usia (lansia):

*   **Masalah 1: Kebocoran Stok & Kerugian Barang Kedaluwarsa**
    Pemilik warung sering kali tidak menyadari bahwa produk tertentu sudah melewati tanggal kedaluwarsa atau stoknya habis hingga pelanggan menanyakannya. Kehilangan potensi penjualan dan kerugian akibat barang rusak menjadi hal yang lumrah.
*   **Masalah 2: Stok Sangat Dinamis Tanpa Database Terpusat**
    Warung kelontong sering kali membeli barang secara grosir dengan merek atau variasi yang terus berubah. Membuat database statis di awal sangat tidak praktis. Diperlukan sistem yang fleksibel di mana barang baru dapat ditambahkan secara instan saat dibeli tanpa konfigurasi rumit.
*   **Masalah 3: Hambatan Teknologi bagi Pengguna Lansia**
    Aplikasi Point of Sales (POS) modern yang ada di pasar umumnya terlalu kompleks, memiliki teks yang kecil, dan membutuhkan banyak pengetikan manual. Pengguna lansia sering kali merasa terintimidasi oleh antarmuka tersebut dan kembali menggunakan kalkulator serta ingatan manual yang rawan salah hitung.

---

## 2. ARSITEKTUR STRUKTUR & ALUR DATA

Berikut adalah diagram alur transaksi dan pengelolaan stok yang dirancang sederhana untuk meminimalkan interaksi pengguna:

```mermaid
graph TD
    A[Mulai Aplikasi di HP] --> B{Pilih Menu Utama}
    B -->|Kasir Cepat| C[Scan Barcode / Klik Produk Favorit]
    B -->|Kelola Stok| D[Scan Barcode / Cari Produk]
    
    C --> C1[Produk Masuk Keranjang]
    C1 --> C2[Pilih Shortcut Uang Pas / Input Bayar]
    C2 --> C3[Tampil Kembalian Ukuran Besar]
    C3 --> C4[Simpan Transaksi & Kurangi Stok Batch Terdekat]
    
    D --> D1{Produk Sudah Ada?}
    D1 -->|Ya| D2[Update Stok Batch via Tombol +/- atau Tambah Batch Baru]
    D1 -->|Tidak| D3[Tambah Produk & Batch Pertama Instan]
    D2 --> D4[Simpan Perubahan ke Supabase]
    D3 --> D4
```

---

## 3. TECH STACK (100% FREE TIER)

Untuk menjamin keberlangsungan operasional warung kecil tanpa biaya bulanan tambahan, arsitektur teknologi dirancang menggunakan layanan gratis (*Free Tier*) namun tetap andal:

| Teknologi | Komponen | Alasan Pemilihan & Kegunaan |
| --- | --- | --- |
| **Frontend Framework** | React.js (Vite.js) | Ringan, waktu muat (load time) instan, dan ekosistem SPA yang cepat untuk mobile web. |
| **Styling & UI** | Tailwind CSS + DaisyUI | Memudahkan pembuatan komponen dengan area sentuh besar, kontras tinggi, dan responsif. |
| **Backend & Database** | Supabase | PostgreSQL cloud dengan sinkronisasi real-time gratis dan setup database instan. |
| **PWA Engine** | `vite-plugin-pwa` | Konfigurasi manifest dan service worker otomatis untuk akses layar penuh (*standalone*) tanpa bar browser Chrome. |
| **Barcode Scanner** | `html5-qrcode` | Akses kamera ponsel langsung melalui browser secara gratis untuk membaca barcode produk secara instan. |
| **Hosting** | Vercel / Netlify | Hosting gratis dengan setup sertifikat SSL otomatis dan performa CDN yang cepat. |

---

## 4. ARSITEKTUR DATABASE (SKEMA TABEL SUPABASE)

Untuk mencegah tertimpanya tanggal kedaluwarsa barang lama oleh stok barang yang baru masuk (misalnya, susu kotak batch minggu lalu yang belum habis vs batch baru yang baru dibeli), database dipisah ke dalam tabel relasional `products` dan `product_batches`.

Berikut adalah kode SQL `CREATE TABLE` yang siap dieksekusi di editor SQL Supabase:

```sql
-- Mengaktifkan ekstensi UUID generator jika belum aktif
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TABEL PRODUCTS
-- Menyimpan data katalog dasar produk tanpa mencampur stok dan tanggal kedaluwarsa.
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    barcode VARCHAR(255) UNIQUE,                  -- Boleh NULL untuk produk curah/tanpa barcode
    product_name VARCHAR(255) NOT NULL,
    min_stock_alert INTEGER NOT NULL DEFAULT 5 CHECK (min_stock_alert >= 0),
    selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (selling_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,       -- TRUE = Aktif, FALSE = Diarsipkan (tidak muncul di kasir)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indeks untuk produk
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_products_active ON products(is_active);

-- 2. TABEL PRODUCT_BATCHES
-- Menyimpan detail stok masuk per batch berdasarkan tanggal kedaluwarsanya.
CREATE TABLE product_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    batch_stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (batch_stock_quantity >= 0),
    expired_date DATE,                             -- Boleh NULL untuk barang non-expired (seperti sabun cuci piring)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indeks untuk mempercepat perhitungan total stok dan filter barang kedaluwarsa
CREATE INDEX idx_batches_product_id ON product_batches(product_id);
CREATE INDEX idx_batches_expired_date ON product_batches(expired_date);

-- 3. TABEL TRANSACTIONS
-- Menyimpan riwayat transaksi penjualan secara ringkas dengan JSONB untuk performa baca instan.
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),
    cash_received NUMERIC(12, 2) NOT NULL CHECK (cash_received >= 0),
    cash_return NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (cash_return >= 0),
    items JSONB NOT NULL                           -- Menyimpan detail barang belanjaan (array of objects)
);

-- Indeks untuk laporan penjualan
CREATE INDEX idx_transactions_created_at ON transactions(created_at);
```

### Logika Penghitungan Total Stok Produk
Untuk menampilkan jumlah stok yang ada di warung, aplikasi akan melakukan kalkulasi agregasi `SUM(batch_stock_quantity)` dari tabel `product_batches` berdasarkan `product_id`.
Saat transaksi kasir diselesaikan, pengurangan stok akan memotong stok batch tertua terlebih dahulu (*First In First Out* / FIFO) yang `expired_date`-nya paling dekat.

---

## 5. FITUR UTAMA (USER STORIES & FUNCTIONAL REQUIREMENTS)

Pengembangan dibagi menjadi 3 Fase MVP untuk memastikan fokus pada kemudahan penggunaan bagi lansia.

### FASE 1: Fondasi & UI PWA (Mobile-First & Layar Penuh)
*   **PWA Standalone (Add to Home Screen)**
    *   *Deskripsi*: Aplikasi dapat diinstal langsung ke layar utama Android/iOS tanpa melalui browser UI.
    *   *Kebutuhan*: Konfigurasi `manifest.json` dengan opsi `"display": "standalone"`, `"orientation": "portrait"`, dan ikon kontras.
*   **Tata Letak "Mata Lansia" (Large Typography & High Contrast)**
    *   *Deskripsi*: Semua teks penting menggunakan ukuran besar (minimal 18px untuk teks biasa, 28px+ untuk angka).
*   **Menu Navigasi Raksasa**
    *   *Deskripsi*: Halaman utama hanya memiliki 2 tombol utama: **"KASIR (JUAL)"** dan **"KELOLA BARANG (STOK)"**.

### FASE 2: Manajemen Stok & Alert Visual
*   **Pemindai Barcode Kamera Instan & Penanganan Error Kamera (Graceful Fail)**
    *   *Deskripsi*: Memindai barcode produk memakai kamera ponsel dengan library `html5-qrcode`.
    *   *Penanganan Error Kamera*: Jika kamera gagal dimuat karena masalah perizinan (permission denied), kamera rusak, autofocus gagal, atau hardware kelas bawah:
        1.  Aplikasi harus mendeteksi kegagalan tersebut dalam waktu < 3 detik.
        2.  Menampilkan status peringatan yang jelas: **"Kamera Tidak Aktif"** dengan ikon peringatan berwarna oranye/merah.
        3.  Menampilkan tombol **"Cari Manual"** dengan ukuran raksasa (minimal 64px) yang mengarah ke pencarian manual secara langsung.
        4.  Mencegah layar hang atau aplikasi tertutup secara paksa (*crash*).
*   **Input Barang Non-Barcode / Curah**
    *   *Deskripsi*: Menambahkan barang curah (telur kiloan, minyak goreng curah).
    *   *Kebutuhan*: Form input sederhana yang akan menambahkan baris baru di tabel `products` sekaligus baris batch pertama di `product_batches`.
*   **Sistem Indikator Status Warna**
    *   *Deskripsi*: Mengganti angka detail dengan indikasi warna sederhana:
        *   🔴 **Merah**: Total Stok Habis (jumlah agregat batch = 0) ATAU ada batch dengan `expired_date` ≤ Hari Ini (sudah kedaluwarsa).
        *   🟡 **Kuning**: Total Stok Menipis (di bawah `min_stock_alert`) ATAU ada batch dengan `expired_date` mendekati kedaluwarsa (≤ 30 hari).
        *   🟢 **Hijau**: Stok aman dan tanggal kedaluwarsa masih lama.
*   **Fitur Arsip Produk Nonaktif**
    *   *Deskripsi*: Barang yang sudah tidak dijual lagi diarsipkan (`is_active = false`) agar tidak membebani halaman kasir.

### FASE 3: Kasir Simpel & Kembalian Cepat
*   **Keranjang Belanja Makro**
    *   *Deskripsi*: Menambahkan barang ke keranjang belanja lewat klik produk favorit atau hasil scan/pencarian manual.
*   **Kancing Uang Pas (Nominal Shortcut)**
    *   *Deskripsi*: Tombol pintas nominal rupiah kertas yang umum beredar (Rp 10.000, Rp 20.000, Rp 50.000, Rp 100.000, serta tombol khusus "Uang Pas").
*   **Tampilan Kembalian Ukuran Ekstra Besar**
    *   *Deskripsi*: Tampilan nilai kembalian dengan ukuran font raksasa (min. 48px, tebal/bold, warna hijau terang) untuk menghilangkan keraguan lansia saat bertransaksi.

---

## 6. ATURAN UI/UX & KONTROL KUALITAS (UI/UX GUIDELINES FOR ELDERLY)

### A. Aturan Tipografi & Skala Visual
*   **Ukuran Minimum Teks**: 18px (1.125rem).
*   **Ukuran Angka & Nominal**: Minimal 28px (1.75rem). Untuk nominal kembalian wajib minimal 48px (3rem).
*   **Ketebalan Font**: Menggunakan font sans-serif tebal (Inter/Outfit) dengan ketebalan minimal `Medium (500)` dan `Bold (700)`.

### B. Aturan Kontrol Input (Keyboard-Free Design)
*   **Penyesuaian Stok**: Dilarang memaksa pengguna mengetik angka jumlah stok. Wajib menggunakan stepper makro berikut untuk mengedit jumlah barang pada batch tertentu:
    ```
    [ - 10 ]   [ - 1 ]   [ 15 ]   [ + 1 ]   [ + 10 ]
    ```
    Setiap tombol memiliki area sentuh minimal `54px` x `54px` dengan jarak antar tombol `12px`.
*   **Input Harga / Nominal**: Jika input manual diperlukan, gunakan keypad numerik kustom terintegrasi pada layar (seperti keypad kalkulator) berukuran raksasa, bukan memunculkan keyboard bawaan ponsel.

### C. UI/UX Fallback Ketika Kamera Gagal
*   Jika library `html5-qrcode` melemparkan error atau akses kamera ditolak, antarmuka pemindai secara otomatis digantikan oleh modul **"Pencarian Cepat Manual"**.
*   Menampilkan kolom pencarian teks berukuran besar dengan tombol makro alfabet / keypad di layar (jika diperlukan) dan daftar produk terpopuler yang dapat diklik langsung.
*   Tinggi tombol hasil pencarian produk minimal `64px` dengan jarak vertikal yang cukup untuk meminimalkan salah tekan oleh jari lansia.

---

## 7. KRITERIA PENERIMAAN (ACCEPTANCE CRITERIA) & PENGUJIAN

Karena koneksi internet di warung dijamin stabil dan selalu tersedia, kriteria pengujian difokuskan pada keandalan operasional, performa pemindaian, dan kelancaran transaksi:

1.  **Pengujian Standalone PWA**: Aplikasi harus dapat diinstal di homescreen dan berjalan tanpa navigasi bawaan browser Chrome. Transaksi antar halaman harus berjalan mulus tanpa lag visual yang mengganggu mata.
2.  **Kecepatan Pemindaian & Deteksi Kamera**: Kamera harus mampu mendeteksi barcode valid dalam waktu kurang dari 2 detik dalam kondisi cahaya warung standar.
3.  **Keandalan Fallback Kamera**: Ketika izin kamera dicabut melalui pengaturan browser, aplikasi harus langsung menampilkan layar fallback "Cari Manual" dalam kurun waktu < 3 detik tanpa adanya gejala aplikasi membeku (*freeze*).
4.  **Kalkulasi Transaksi & Kembalian Instan**: Memilih shortcut kancing nominal uang harus memperbarui nominal kembalian secara *real-time* dan seketika (rendering instan) tanpa adanya jeda loading.
