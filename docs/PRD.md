# Product Requirements Document (PRD)

## Sistem Validasi Aset 3D Lintas-Software Menggunakan Metode Forward Chaining Berbasis Web (VALMEDLS)

- **Penulis / Pemilik Proyek:** Muhammad Yusuf (NIM 2413080) — Program Studi Sistem Informasi-S1, Fakultas Ilmu Komputer, Universitas Mulia Balikpapan
- **Status Dokumen:** Terkunci (*Locked Specification* — Arsitektur 2 Server Web User + Backend API & PostgreSQL 16 *Native* Windows)

---

## 1. Ringkasan Produk & Ruang Lingkup

**VALMEDLS** (*Validation Mesh & Data-Exchange Lintas-Software*) adalah aplikasi web *full-stack* untuk melakukan **pra-validasi teknis deterministik** berkas aset 3D sebelum diimpor lintas perangkat lunak. Arsitektur sistem difokuskan penuh pada **Web User publik** (`frontend/`, port `3000`) dan **Backend RESTful API** (`backend/`, port `4000`) yang terhubung langsung ke **PostgreSQL 16 *native* di Windows** (port `5432`, basis data `asset_validator_3d`), dengan basis pengetahuan **65 aturan produksi baku** dan **4 profil rute** bersifat **baca-saja** dari hasil *seeding* basis data (`prisma/rules.seed.json`).

### 1.1 Cakupan Wajib (Terkunci)

1. **4 Rute Perpindahan Bolak-Balik:**
   - `BLENDER_TO_UE5`: Blender → Unreal Engine 5 (meter → cm `100x`, OpenGL `+Y` → DirectX `-Y`, `+Z up`, *left-handed*)
   - `UE5_TO_BLENDER`: Unreal Engine 5 → Blender (cm → meter `0,01x`, DirectX `-Y` → OpenGL `+Y`, `+Z up`, *right-handed*)
   - `BLENDER_TO_UNITY`: Blender → Unity (meter, `+Z up` → `+Y up`, rotasi `±90°`, OpenGL `+Y`, maks 4 bobot *skinning*)
   - `UNITY_TO_BLENDER`: Unity → Blender (meter, `+Y up` → `+Z up`, *left-handed* → *right-handed*, OpenGL `+Y`)
2. **3 Format Berkas Masukan:** `.glb`/`.gltf` (ISO/IEC 12113:2022), `.fbx` (Binary & ASCII), dan `.obj`. Format proyek tertutup (`.blend`, `.uasset`, `.unitypackage`) **di luar cakupan** dan wajib ditolak dengan pesan ramah (`R-SYS-01`).
3. **5 Kelompok Parameter Validasi:**
   - Geometri & Topologi (*non-manifold edges*, *zero-area faces*, segitiga degeneratif, normal terbalik, N-gon khusus `.fbx`/`.obj`, *vertex* duplikat/korup, *loose geometry*, kepadatan poligon/LOD)
   - Skala & Transformasi (skala negatif, skala nol, konflik skala `100x` meter/cm, rotasi sumbu `+Z`/`+Y`, transformasi belum dibekukan, *pivot*, *handedness*)
   - Koordinat UV & Kanal *Lightmap* (`UV0` wajib ada & bersih, kanal `UV1`/`UV2` *Lightmap* bebas tumpang tindih dan dalam rentang `[0, 1]`)
   - Material PBR & Peta Normal (keberadaan material, slot kosong, dimensi pangkat dua, resolusi `> 4K`, kesesuaian *green channel* OpenGL vs DirectX berdasarkan profil rute + penamaan berkas, tekstur eksternal hilang, `.mtl` pada `.obj`)
   - *Rigging* & *Skinning* (normalisasi bobot, *vertex* tanpa bobot, batas 4 bobot Unity / 8 bobot UE5, tulang akar `Armature`, tulang daun `_end`, nama tulang duplikat, skala tulang non-uniform)
4. **Basis Pengetahuan Baku (Baca-Saja via API):** Tepat **65 aturan produksi *Forward Chaining* bertingkat** (`prisma/rules.seed.json`: 55 Tier 1 fakta awal, 5 Tier 2 fakta antara, 5 Tier 3 agregasi keputusan) dengan siklus *Match–Resolve–Act*, *Refraction*, *Salience*, *Specificity*, dan *Explanation Facility* (*Inference Trace Log*). Disajikan secara baca-saja melalui `GET /api/rules` beserta *offline fallback* aturan lokal di browser dan dukungan penuh dwibahasa **`ID | EN`**.
5. **Batas Operasional:**
   - Ukuran unggahan berkas: **50–100 MB** (peringatan di atas 50 MB, ditolak di atas 100 MB).
   - Kepadatan geometri: jika **`triangle_count > 500.000`**, aktifkan **Mode Cepat** (`R-SYS-05`) otomatis dan nonaktifkan pratinjau 3D Three.js + penanda visual cacat demi kestabilan ruang *heap* V8 peramban.
6. **Batasan Solusi (Yang TIDAK Dibuat):**
   - Tidak melakukan perbaikan *mesh* otomatis (*auto-repair*), hanya validasi deterministik + rekomendasi langkah perbaikan teknis.
   - Tidak ada penilaian estetika artistik atau kuesioner *System Usability Scale* (SUS).
   - Tidak ada aplikasi Web Admin terpisah maupun endpoint mutasi aturan/profil dari antarmuka web; pengelolaan basis pengetahuan baku dilakukan secara deterministik melalui `prisma/rules.seed.json` dan `npx prisma db seed`.

---

## 2. Mode Penggunaan & Peran Pengguna (*Web User*)

1. **Pengguna Mode Tamu (*Guest Mode* — Tanpa Login):**
   - Mengakses penuh fitur validasi aset 3D di `/validate` (4 rute bolak-balik, *Web Worker* 5 domain, 65 aturan *Forward Chaining*, *Viewport* 3D ala Blender, Mode Cepat `>500.000` segitiga, *Inference Trace Log*, serta ekspor **JSON** & **PDF**).
   - Menjelajahi katalog 65 aturan dan 4 profil rute baca-saja dwibahasa `ID | EN` di `/rules`.
   - Tidak menyimpan sesi validasi ke PostgreSQL; halaman `/history` dan `/sessions/[id]` menampilkan status terkunci dengan ajakan masuk/daftar.
2. **Pengguna Terautentikasi (*Authenticated User* — Email/Password & Google OAuth Opsional):**
   - Masuk atau mendaftar melalui `AuthModal` (`/api/auth/register`, `/api/auth/login`, atau `/api/auth/google` dengan *fallback* aman HTTP `503` bila `GOOGLE_CLIENT_ID` belum dikonfigurasi).
   - Menyimpan otomatis riwayat sesi validasi privat ke PostgreSQL 16 (`POST /api/sessions`) dengan kebijakan ***rolling limit* 10 sesi terbaru per akun** secara atomik di dalam `prisma.$transaction`.
   - Meninjau buku besar riwayat di `/history`, membuka audit detail 4 tab di `/sessions/[id]` (dilindungi anti-enumerasi HTTP `404`), dan mengekspor ulang laporan ke format **JSON** maupun **PDF**.

---

## 3. Kebutuhan Fungsional & Non-Fungsional

| Kode | Kategori | Spesifikasi |
| :--- | :--- | :--- |
| `FR-01` | Fungsional | Pilih 1 dari 4 rute bolak-balik & unggah berkas `.glb`/`.gltf`, `.fbx`, `.obj` maks 100 MB (tolak format proyek tertutup) |
| `FR-02` | Fungsional | Ekstraksi metrik 5 domain di *Web Worker* (`validation.worker.js`) & eksekusi 65 aturan *Forward Chaining* (*Match–Resolve–Act*, *Refraction*, *Salience*, *Specificity*) dengan *offline fallback* aturan lokal |
| `FR-03` | Fungsional | Tampilkan status kelayakan (`PASS`/`WARNING`/`FAIL`), temuan cacat + langkah perbaikan, *Viewport* inspeksi 3D ala Blender (opsional *toggle*, Outliner, N-Panel 5 tab, overlay cacat 5 domain), dan *Inference Trace Log* |
| `FR-04` | Fungsional | Pengaktifan otomatis Mode Cepat (`R-SYS-05`) & penonaktifan pratinjau 3D + pembersihan GPU saat `triangle_count > 500.000` |
| `FR-05` | Fungsional | Autentikasi pengguna (Email/Password + Google OAuth opsional), penyimpanan riwayat privat di PostgreSQL 16 dengan *rolling limit* atomik 10 sesi per akun, audit detail `/sessions/[id]`, dan ekspor laporan JSON & PDF |
| `FR-06` | Fungsional | Katalog & panduan 65 aturan + 4 profil rute baca-saja (`GET /api/rules`, `GET /api/profiles`) pada `/rules` beserta dukungan penuh dwibahasa `ID | EN` |
| `NFR-01` | Performa | Pemrosesan berat berjalan di *Web Worker* agar *Total Blocking Time* *main thread* minimal |
| `NFR-02` | Stabilitas | Penjagaan batas 50–100 MB, ambang 500.000 segitiga untuk memori *heap* V8, dan pembersihan resource GPU WebGL (*zero memory leak*) |
| `NFR-03` | Keamanan | Arsitektur *decoupled* (`frontend/` tidak akses DB langsung), `JwtAuthGuard` untuk sesi privat, anti-enumerasi `404` pada `/api/sessions/:id`, dan mode baca-saja murni pada `/api/profiles` & `/api/rules` |
| `NFR-04` | Infrastruktur Lokal | Terhubung langsung ke instalasi **PostgreSQL 16 *native* di Windows** (port `5432`, basis data `asset_validator_3d`) melalui Prisma ORM v6 tanpa ketergantungan Docker Desktop |

---

## 4. Ringkasan 3 Proses Bisnis (BPMN 2.0)

1. **Proses 1 — Validasi Aset 3D Lintas-Software (`/validate`):** Pengguna (Tamu atau Login) pilih rute & unggah → Frontend cek ekstensi & ukuran (`<=100 MB`) → *Web Worker* parse 3D & ekstrak metrik 5 domain + ambil aturan aktif dari Backend (`GET /api/rules?activeOnly=true`, atau *offline fallback* lokal bila offline) → Cek `triangle_count > 500.000` (Mode Cepat & nonaktif 3D) → Mesin *Forward Chaining* berjalan → Bila user login, simpan sesi, cacat, & *trace log* (`POST /api/sessions`, *rolling limit* 10 sesi) → Render laporan, *Viewport* 3D ala Blender, & ekspor JSON/PDF.
2. **Proses 2 — Eksplorasi Basis Pengetahuan 65 Aturan & 4 Profil Rute (`/rules`):** Pengguna membuka halaman katalog aturan → Frontend memuat daftar profil (`GET /api/profiles`) dan 65 aturan baca-saja (`GET /api/rules`) → Pengguna memfilter berdasarkan rute, domain, atau tingkat (*tier*) dalam Bahasa Indonesia (`ID`) maupun Bahasa Inggris (`EN`).
3. **Proses 3 — Riwayat Validasi Privat & Audit Detail (`/history`, `/sessions/[id]`):** Pengguna login membuka Riwayat (`GET /api/sessions`) → Filter rute/status/pencarian dalam kuota 10 sesi terbaru → Pilih sesi untuk audit detail 4 tab (`GET /api/sessions/:id`, `404` bila bukan pemilik) → Tinjau metrik, cacat, & *trace log* → Ekspor ulang berkas **JSON** (serialisasi terstruktur) atau **PDF** (laporan diagnostik siap cetak).

---

## 5. Peta 5 Halaman Web User (`frontend/`, port `3000`)

1. **`/` (Beranda):** Halaman landing sinematik, ringkasan 4 rute & 5 domain, navigasi global dengan sakelar `ID | EN`, `AuthModal`, dan `UserProfileMenu`.
2. **`/validate` (Ruang Kerja Validasi):** Panduan 4 langkah validasi, pemilih 4 rute bolak-balik, unggah berkas `.glb`/`.gltf`/`.fbx`/`.obj`, *Viewport* 3D ala Blender, Mode Cepat `>500.000` segitiga, ringkasan temuan cacat, *Inference Trace Log*, serta ekspor JSON & PDF.
3. **`/history` (Riwayat Sesi Privat):** Tampilan terkunci pada Mode Tamu; buku besar hingga 10 sesi terbaru per akun saat login dengan filter dan pencarian.
4. **`/sessions/[id]` (Detail Audit Sesi):** Tampilan audit 4 tab untuk sesi milik pengguna aktif dengan anti-enumerasi `404` dan ekspor ulang JSON/PDF.
5. **`/rules` (Panduan & Katalog 65 Aturan):** Referensi baca-saja seluruh 65 aturan *Forward Chaining* dan 4 profil rute dwibahasa `ID | EN`.
