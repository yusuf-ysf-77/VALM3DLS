---
name: thesis-scope-guardrail
description: Aturan pengawal arsitektur 2-server VALMEDLS (frontend port 3000, backend port 4000) + PostgreSQL 16 native Windows, batasan ruang lingkup skripsi, konsistensi 4 rute bolak-balik, 3 format pertukaran, 65 aturan Forward Chaining baca-saja pada prisma/rules.seed.json, kebijakan Mode Tamu vs Login (rolling limit 10 sesi), dan dwibahasa ID | EN. Aktifkan saat merancang fitur baru, mengubah endpoint API, mengedit skema atau aturan, maupun memperbarui integrasi antarserver.
---

# Guardrail Ruang Lingkup Skripsi Validasi Aset 3D (VALMEDLS)

## Batasan Teknis yang Tidak Boleh Dilanggar

1. **Struktur Monorepo 2-Server + PostgreSQL 16 Native & Bahasa Kode Terkunci:**
   - `frontend/` (Web User Publik, port `3000`): Next.js App Router + Tailwind CSS + Three.js + Web Worker menggunakan **100% JavaScript murni (`.js`/`.jsx`)**. Dilarang membuat berkas `.ts`/`.tsx` di dalam `frontend/`.
   - `backend/` (RESTful API, port `4000`): NestJS + Prisma ORM v6 + `bcryptjs` + Passport-JWT + Jest menggunakan **TypeScript (`.ts`)** terhubung langsung ke **PostgreSQL 16 *native* di Windows** (port `5432`, database `asset_validator_3d`).
   - Endpoint basis pengetahuan (`GET /api/profiles`, `GET /api/rules`) bersifat **baca-saja**; seluruh 4 profil rute dan 65 aturan dikelola secara deterministik lewat `prisma/rules.seed.json` dan `npx prisma db seed`.
2. **4 Rute Bolak-Balik Terkunci:** `BLENDER_TO_UE5`, `UE5_TO_BLENDER`, `BLENDER_TO_UNITY`, dan `UNITY_TO_BLENDER`. Dilarang menambah rute perangkat lunak lain (seperti Maya atau Godot) tanpa perintah eksplisit pengguna.
3. **3 Format Berkas & Batas Operasional Terkunci:**
   - Hanya mendukung `.glb`/`.gltf`, `.fbx`, dan `.obj` dengan batas ukuran unggahan 50–100 MB (peringatan di atas 50 MB, penolakan otomatis di atas 100 MB).
   - Format proyek tertutup (`.blend`, `.uasset`, `.unitypackage`) wajib ditolak dengan pesan informatif (`R-SYS-01`).
   - Aset dengan `triangle_count > 500000` wajib mengaktifkan **Mode Cepat** (`R-SYS-05`) dan menonaktifkan pratinjau 3D WebGL secara otomatis.
4. **65 Aturan Produksi & Mesin Forward Chaining:**
   - Seluruh aturan bersumber dari `prisma/rules.seed.json` (55 Tingkat 1 fakta awal, 5 Tingkat 2 fakta antara, 5 Tingkat 3 agregasi keputusan).
   - Mesin inferensi wajib menjalankan siklus *Match–Resolve–Act* dengan *Refraction*, *Salience*, *Specificity*, dan *Explanation Facility* (*Inference Trace Log*) — bukan `if-else` prosedural yang *hardcoded* per cacat.
   - Dilarang mengubah struktur tabel `validation_rules` pada PostgreSQL hanya demi kebutuhan terjemahan; terjemahan Bahasa Inggris 65 aturan dikelola lewat kamus i18n di `frontend/src/lib/i18n/ruleTranslationsEn.js`.
5. **Keamanan, Mode Tamu, & Rolling Limit 10 Sesi:**
   - CORS backend hanya mengizinkan origin Web User (`http://localhost:3000` dan `http://127.0.0.1:3000`).
   - **Mode Tamu (Belum Login):** Tetap dapat menggunakan 100% fitur validasi 3D, *Inference Trace Log*, dan ekspor JSON/PDF di `/validate`, tetapi tidak menyimpan sesi ke PostgreSQL maupun `localStorage` palsu. Halaman `/history` dan `/sessions/[id]` tampil terkunci dengan informasi ajakan login.
   - **Mode Login (Email/Password & Google OAuth 2.0):** Google OAuth wajib menerapkan *fallback* aman (HTTP `503 GOOGLE_AUTH_NOT_CONFIGURED`) jika `GOOGLE_CLIENT_ID` di `backend/.env` kosong. Penyimpanan riwayat privat per akun (`POST /api/sessions`) wajib menerapkan pemangkasan otomatis maksimal **10 sesi terbaru per akun** (*rolling limit*) di dalam satu transaksi Prisma (`$transaction`), serta anti-enumerasi `404` pada `GET /api/sessions/:id`.
6. **Fitur Terlarang (Di Luar Cakupan Skripsi):**
   - Dilarang menambahkan fitur perbaikan *mesh* otomatis (*auto-repair*).
   - Dilarang menambahkan kuesioner *System Usability Scale* (SUS) atau penilaian estetika artistik.
   - Dilarang mengembalikan data *mock* riwayat palsu pada `/history` maupun mengembalikan menu Skenario Uji Instan (`DEMO_PRESETS`) pada `/validate` (pertahankan Panduan 4 Langkah Validasi).
