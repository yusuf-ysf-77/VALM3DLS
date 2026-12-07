# Master Prompt untuk Antigravity (VS Code)

Salin seluruh teks di dalam blok kutipan di bawah ini dan tempelkan pada percakapan pertama di Antigravity setelah mengekstrak seluruh isi arsip `.zip` ini ke folder proyekmu.

---

```text
Halo Antigravity. Kita akan membangun aplikasi web skripsi saya yang berjudul:
"Rancang Bangun Sistem Validasi Aset 3D Lintas-Software Menggunakan Metode Forward Chaining Berbasis Web".

LANGKAH PERTAMA (WAJIB SEBELUM MENULIS KODE APA PUN):
Bacalah seluruh berkas spesifikasi yang sudah saya siapkan di workspace ini:
1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/FORWARD_CHAINING.md`
4. `prisma/schema.prisma`
5. `prisma/rules.seed.json` (berisi 4 profil rute bolak-balik dan tepat 65 aturan produksi Forward Chaining)
6. `docker-compose.yml`

ATURAN KETAT YANG WAJIB DIPATUHI (JANGAN DILANGGAR):
1. Tech Stack & Bahasa Pemrograman:
   - Monorepo dalam satu workspace: `frontend/` dan `backend/`.
   - `frontend/`: Next.js (App Router) + Tailwind CSS + Three.js + Web Worker menggunakan **JavaScript murni (.js / .jsx)** — JANGAN membuat file TypeScript (.ts/.tsx) di `frontend/`.
   - `backend/`: NestJS + Prisma ORM + Jest menggunakan **TypeScript (.ts)** terhubung ke PostgreSQL 16 & pgAdmin 4 lewat `docker-compose.yml`.
2. Ruang Lingkup Terkunci:
   - 4 rute bolak-balik: Blender <-> Unreal Engine 5 dan Blender <-> Unity.
   - 3 format berkas: `.glb`/`.gltf`, `.fbx`, dan `.obj` (tolak `.blend`, `.uasset`, `.unitypackage`).
   - 5 domain parameter validasi + tepat 65 aturan produksi dari `prisma/rules.seed.json` dengan siklus Match-Resolve-Act, Refraction, Salience, Specificity, dan Explanation Facility (Inference Trace Log).
   - Batas unggahan 50-100 MB; jika `triangle_count > 500.000`, aktifkan Mode Cepat otomatis & nonaktifkan pratinjau 3D Three.js.
   - Jangan menambahkan fitur di luar ruang lingkup (tidak ada auto-repair mesh, tidak ada kuesioner SUS).
3. ATURAN KHUSUS DESAIN UI (SANGAT PENTING):
   - Saya BELUM mengunci tampilan desain UI akhir. Setiap ilustrasi UI pada dokumen PRD sebelumnya hanyalah contoh, BUKAN acuan desain baku.
   - Buat komponen UI di `frontend/` secara bersih dan modular agar sangat mudah dirombak.
   - Setelah aplikasi `frontend/` bisa dijalankan di browser, BERHENTI terlebih dahulu agar saya bisa melihat tampilannya secara langsung dan meminta revisi/tambahan desain sampai benar-benar sesuai dengan selera saya.

URUTAN PENGERJAAN BERTAHAP (FRONTEND-FIRST):
- TAHAP 1 (Kerjakan ini dulu sekarang):
  Bangun `frontend/` (Next.js JavaScript + Tailwind CSS + Three.js + data mock yang selaras dengan 4 rute dan `prisma/rules.seed.json`). Pastikan saya sudah bisa membuka 4 area utama di `http://localhost:3000`: (1) Unggah berkas & pilih 4 rute, (2) Hasil validasi + pratinjau 3D Three.js opsional (toggle) + penanda visual cacat, (3) Panel Inference Trace Log + ekspor JSON/PDF, dan (4) Riwayat validasi & Panel Admin 65 aturan. Setelah berjalan tanpa error, BERHENTI dan tunggu review desain UI dari saya.
- TAHAP 2 (Baru dikerjakan setelah saya menyetujui desain UI):
  Jalankan PostgreSQL & pgAdmin via `docker-compose.yml`, bangun `backend/` NestJS + Prisma (`prisma/schema.prisma`) + script seed 4 profil & 65 aturan dari `prisma/rules.seed.json`, implementasikan mesin Forward Chaining, dan tulis Unit Testing Jest hingga seluruh 8 kelompok skenario pada `docs/FORWARD_CHAINING.md` lulus 100%.
- TAHAP 3 (Integrasi Akhir):
  Hubungkan `frontend/` dari data mock ke Web Worker parser 3D nyata (`.glb`/`.gltf`, `.fbx`, `.obj`) + RESTful API NestJS + penyimpanan sesi PostgreSQL.

Konfirmasikan terlebih dahulu bahwa kamu sudah membaca ke-6 file spesifikasi di atas dan tampilkan rencana singkat Tahap 1 sebelum mulai membuat file di `frontend/`.
```
