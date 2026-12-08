# Product Requirements Document (PRD)

## Sistem Validasi Aset 3D Lintas-Software Menggunakan Metode Forward Chaining Berbasis Web

- **Penulis / Pemilik Proyek:** Muhammad Yusuf (NIM 2413080) — Program Studi Sistem Informasi-S1, Fakultas Ilmu Komputer, Universitas Mulia Balikpapan
- **Status Dokumen:** Terkunci (*Locked Specification* untuk implementasi di Antigravity / VS Code)

---

## 1. Ringkasan Produk & Ruang Lingkup

Aplikasi web *full-stack* JavaScript untuk melakukan **pra-validasi teknis deterministik** berkas aset 3D sebelum diimpor lintas perangkat lunak.

### 1.1 Cakupan Wajib (Terkunci)

1. **4 Rute Perpindahan Bolak-Balik:**
   - `BLENDER_TO_UE5`: Blender -> Unreal Engine 5 (meter -> cm 100x, OpenGL +Y -> DirectX -Y, `+Z up`, *left-handed*)
   - `UE5_TO_BLENDER`: Unreal Engine 5 -> Blender (cm -> meter 0,01x, DirectX -Y -> OpenGL +Y, `+Z up`, *right-handed*)
   - `BLENDER_TO_UNITY`: Blender -> Unity (meter, `+Z up` -> `+Y up`, rotasi +/-90 derajat, OpenGL +Y, maks 4 bobot *skinning*)
   - `UNITY_TO_BLENDER`: Unity -> Blender (meter, `+Y up` -> `+Z up`, *left-handed* -> *right-handed*, OpenGL +Y)
2. **3 Format Berkas Masukan:** `.glb`/`.gltf` (ISO/IEC 12113:2022), `.fbx`, dan `.obj`. Format proyek tertutup (`.blend`, `.uasset`, `.unitypackage`) **di luar cakupan** dan wajib ditolak dengan pesan ramah.
3. **5 Kelompok Parameter Validasi:**
   - Geometri & Topologi (*non-manifold edges*, *zero-area faces*, segitiga degeneratif, normal terbalik, N-gon khusus `.fbx`/`.obj`, *vertex* duplikat/korup, *loose geometry*, kepadatan poligon/LOD)
   - Skala & Transformasi (skala negatif, skala nol, konflik skala 100x meter/cm, rotasi sumbu `+Z`/`+Y`, transformasi belum dibekukan, *pivot*, *handedness*)
   - Koordinat UV & Kanal *Lightmap* (`UV0` wajib ada & bersih, kanal `UV1`/`UV2` *Lightmap* bebas tumpang tindih dan dalam rentang `[0, 1]`)
   - Material PBR & Peta Normal (keberadaan material, slot kosong, dimensi pangkat dua, resolusi > 4K, kesesuaian *green channel* OpenGL vs DirectX berdasarkan profil rute + penamaan berkas, tekstur eksternal hilang, `.mtl` pada `.obj`)
   - *Rigging* & *Skinning* (normalisasi bobot, *vertex* tanpa bobot, batas 4 bobot Unity / 8 bobot UE5, tulang akar `Armature`, tulang daun `_end`, nama tulang duplikat, skala tulang non-uniform)
4. **Basis Pengetahuan:** Tepat **65 aturan produksi *Forward Chaining* bertingkat** (`prisma/rules.seed.json`) dengan siklus *Match-Resolve-Act* dan *Explanation Facility* (*Inference Trace Log*).
5. **Batas Operasional:**
   - Ukuran unggahan berkas: **50-100 MB** (peringatan di atas 50 MB, ditolak di atas 100 MB).
   - Kepadatan geometri: jika **`triangle_count > 500.000`**, aktifkan **Mode Cepat** otomatis dan nonaktifkan pratinjau 3D Three.js + penanda visual cacat demi kestabilan ruang *heap* V8 peramban.
6. **Batasan Solusi (Yang TIDAK Dibuat):**
   - Tidak melakukan perbaikan *mesh* otomatis (*auto-repair*), hanya validasi deterministik + rekomendasi langkah perbaikan teknis.
   - Tidak ada penilaian estetika artistik atau kuesioner SUS.

---

## 2. Peran Pengguna (*User Roles*)

1. **Pengguna (Kreator 3D):**
   - Memilih 1 dari 4 profil rute bolak-balik dan mengunggah berkas `.glb`/`.gltf`, `.fbx`, atau `.obj`.
   - Menjalankan validasi asinkron di *Web Worker* tanpa membekukan UI.
   - Mengaktifkan/menonaktifkan (*toggle*) pratinjau 3D Three.js opsional dan melihat penanda visual lokasi cacat (sorotan merah tepi *non-manifold*, penanda normal terbalik, *bounding box* skala kuning).
   - Meninjau daftar cacat, rekomendasi perbaikan, dan *Inference Trace Log*.
   - Melihat riwayat sesi validasi dan mengekspor laporan ke format **JSON** dan **PDF**.
2. **Admin / Pakar 3D:**
   - Autentikasi masuk ke Panel Admin (`role = ADMIN`).
   - Melakukan CRUD (tambah, ubah, aktif/nonaktifkan) pada 65 aturan produksi JSONB dan parameter 4 profil rute pada PostgreSQL melalui API NestJS.

---

## 3. Kebutuhan Fungsional & Non-Fungsional

| Kode | Kategori | Spesifikasi |
| :--- | :--- | :--- |
| `FR-01` | Fungsional | Pilih 1 dari 4 rute bolak-balik & unggah berkas `.glb`/`.gltf`, `.fbx`, `.obj` maks 100 MB |
| `FR-02` | Fungsional | Ekstraksi metrik 5 domain di *Web Worker* & eksekusi 65 aturan *Forward Chaining* (*Match-Resolve-Act*, *Refraction*, *Salience*, *Specificity*) |
| `FR-03` | Fungsional | Tampilkan status kelayakan (`PASS`/`WARNING`/`FAIL`), temuan cacat + langkah perbaikan, pratinjau 3D Three.js opsional (*toggle*) + penanda visual cacat, dan *Inference Trace Log* |
| `FR-04` | Fungsional | Pengaktifan otomatis Mode Cepat & penonaktifan pratinjau 3D saat `triangle_count > 500.000` |
| `FR-05` | Fungsional | Penyimpanan riwayat sesi di PostgreSQL, penelusuran sesi historis, dan ekspor laporan JSON & PDF |
| `FR-06` | Fungsional | Autentikasi peran Admin & manajemen aturan produksi JSONB + profil rute via Panel Admin |
| `NFR-01` | Performa | Pemrosesan berat berjalan di *Web Worker* agar *Total Blocking Time* *main thread* minimal |
| `NFR-02` | Stabilitas | Penjagaan batas 50-100 MB & ambang 500.000 segitiga untuk memori *heap* V8 |
| `NFR-03` | Keamanan | Arsitektur *decoupled* (browser tidak akses DB langsung), validasi payload JSONB & *Auth Guard* peran Admin |
| `NFR-04` | Portabilitas | PostgreSQL 16 + pgAdmin 4 berjalan dalam kontainer Docker Desktop (`docker-compose.yml`) |

---

## 4. Ringkasan 3 Proses Bisnis (BPMN 2.0)

1. **Proses 1 — Validasi Aset 3D Lintas-Software:** Pengguna pilih rute & unggah -> Frontend cek ekstensi & ukuran (<=100 MB) -> *Web Worker* parse 3D & ekstrak metrik 5 domain + ambil aturan aktif dari Backend (`GET /api/rules`) -> Cek `triangle_count > 500.000` (Mode Cepat & nonaktif 3D) -> Mesin *Forward Chaining* berjalan -> Simpan sesi, cacat, & *trace log* (`POST /api/sessions`) -> Render laporan & penanda visual Three.js.
2. **Proses 2 — Manajemen Basis Pengetahuan Aturan Pakar:** Admin login (`POST /api/auth/login`) -> Verifikasi `AuthGuard` & peran `ADMIN` -> Muat daftar aturan & profil rute -> Admin tambah/ubah/toggle aturan -> Validasi skema JSONB & *salience* di Backend -> Simpan ke PostgreSQL via Prisma ORM -> Daftar aturan langsung terbarui untuk sesi validasi berikutnya.
3. **Proses 3 — Riwayat Validasi & Ekspor Laporan:** Pengguna buka Riwayat (`GET /api/sessions`) -> Filter rute/status -> Pilih sesi untuk audit detail (`GET /api/sessions/:id`) -> Tinjau cacat & *trace log* -> Opsional ekspor berkas **JSON** (serialisasi terstruktur) atau **PDF** (laporan diagnostik siap cetak).

---

## 5. KLAUSUL PENTING DESAIN UI (WAJIB DIPATUHI AGEN)

- **Desain UI belum dikunci dan TIDAK mengacu kaku pada *mockup* PRD.**
- Agen dilarang berasumsi mengenai gaya visual final, palet warna akhir, atau tata letak tetap.
- Pada **Tahap 1 (Frontend + Three.js terlebih dahulu dengan *mock data*)**, bangun komponen antarmuka yang bersih, modular, dan mudah dimodifikasi untuk 4 area fungsional utama (Unggah & 4 Rute, Hasil Validasi & Viewport Three.js, Panel *Inference Trace Log* & Ekspor JSON/PDF, serta Riwayat & Panel Admin Aturan).
- **Selalu berhenti setelah *prototype* UI berjalan di browser**, lalu minta pengguna meninjau tampilannya secara langsung dan berikan ruang iterasi agar pengguna bisa meminta perubahan tata letak, warna, komponen, atau interaksi hingga desain UI benar-benar disetujui.
