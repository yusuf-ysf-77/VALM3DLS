# VALMEDLS — Sistem Validasi Aset 3D Lintas-Software (Forward Chaining)

**VALMEDLS** (*Validation Mesh & Data-Exchange Lintas-Software*) adalah aplikasi web *full-stack* untuk melakukan **pra-validasi teknis deterministik** berkas model 3D (`.glb`/`.gltf`, `.fbx`, `.obj`) sebelum diimpor lintas perangkat lunak (Blender ↔ Unreal Engine 5 dan Blender ↔ Unity) menggunakan sistem pakar berbasis aturan **Forward Chaining** (*Match–Resolve–Act*, *Refraction*, *Salience*, *Specificity*, *Multi-Tier Chaining*, dan *Explanation Facility*).

---

## Fitur Utama & Ruang Lingkup Terkunci

- **4 Rute Perpindahan Bolak-Balik:**
  1. `BLENDER_TO_UE5` — Blender → Unreal Engine 5 (`100x` cm, `+Z Up`, Left-Handed, DirectX `-Y`)
  2. `UE5_TO_BLENDER` — Unreal Engine 5 → Blender (`0.01x` m, `+Z Up`, Right-Handed, OpenGL `+Y`)
  3. `BLENDER_TO_UNITY` — Blender → Unity (`1x` m, `+Y Up`, Left-Handed, OpenGL `+Y`)
  4. `UNITY_TO_BLENDER` — Unity → Blender (`1x` m, `+Z Up`, Right-Handed, OpenGL `+Y`)
- **3 Format Pertukaran Didukung:** `.glb`/`.gltf` (ISO/IEC 12113:2022), `.fbx` (Binary & ASCII), dan `.obj` (maksimal 100 MB). Format proyek tertutup (`.blend`, `.uasset`, `.unitypackage`) ditolak otomatis oleh `R-SYS-01`.
- **5 Domain Validasi & 65 Aturan Produksi Baku (`prisma/rules.seed.json`):**
  - **Sistem & Pengaman Operasional** (`R-SYS-01`..`R-SYS-05`): batas 50–100 MB & **Mode Cepat** otomatis saat `triangle_count > 500.000` (menonaktifkan WebGL Three.js demi stabilitas heap V8).
  - **Geometri & Topologi** (`R-GEO-01`..`R-GEO-13`), **Skala & Transformasi** (`R-SCL-01`..`R-SCL-12`), **Koordinat UV & Lightmap** (`R-UV-01`..`R-UV-10`), **Material PBR & Normal Map** (`R-MAT-01`..`R-MAT-10`), **Rigging & Skinning** (`R-RIG-01`..`R-RIG-10`), dan **Keputusan Agregasi Tier 3** (`R-DEC-01`..`R-DEC-05`).
- **Arsitektur 2 Server + PostgreSQL 16 *Native* Windows:**
  - **Web User (`frontend/`, port `3000`, 100% JavaScript `.js`/`.jsx`):** Fokus penuh pada pengguna publik dengan 5 halaman (`/`, `/validate`, `/history`, `/sessions/[id]`, `/rules`), mendukung **Bilingual `ID | EN`** (termasuk terjemahan 65 aturan), **Mode Tamu** penuh (100% validasi + Viewport 3D + Trace Log + Ekspor JSON/PDF + *offline fallback* aturan lokal tanpa menyimpan riwayat), serta **Login Akun (Email/Password + Google OAuth opsional)** untuk **Riwayat Privat Rolling 10 Sesi Terbaru** per akun.
  - **Backend API (`backend/`, port `4000`, TypeScript `.ts` + NestJS + Prisma v6 + PostgreSQL 16 *native*):** RESTful API dengan endpoint profil & 65 aturan **baca-saja** (`GET /api/profiles`, `GET /api/rules`), autentikasi pengguna (`JwtAuthGuard` + *fallback* aman Google OAuth HTTP `503`), anti-enumerasi `404` pada detail sesi, dan pemangkasan atomik *rolling limit* 10 riwayat per akun via `prisma.$transaction`.
- **Viewport Inspeksi 3D Ala Blender & Diagnostik 5 Domain (`frontend/src/components/three/`):**
  - **Modularisasi Komponen:** Terdiri dari `AssetViewport3D.jsx` (orkestrator WebGL, kamera Perspective/Orthographic, Raycaster, animasi fokus), `ViewportToolbar.jsx` (Shading Bar & kontrol kamera), `ViewportOutlinerPanel.jsx` (Scene Outliner kiri), `ViewportInspectorNPanel.jsx` (N-Panel kanan 5 tab), `UvInspectorCanvas.jsx` (kanvas UV 2D interaktif), `meshDiagnostics.js` (ekstraktor spasial 5 domain), dan `viewportHelpers.js` (UV Checker prosedural, referensi skala 1,75 m, 3 preset cahaya, dan pembersihan GPU menyeluruh).
  - **Shading Bar, 3 Lighting Preset, & Kontrol Kamera (`ViewportToolbar.jsx`):** Toggle **X-Ray**, 3 tombol shading (**Wireframe**, **Solid** Matte Clay + Cavity, **Material Preview** PBR + IBL `RoomEnvironment`/`PMREMGenerator`), 3 Lighting Preset (**Studio**, **Neutral**, **Dark Rim**), toggle **UV Checker**, referensi tinggi manusia **1,75 m** + peringatan konflik skala `100×` (Blender ↔ UE5), toggle kamera **Perspective / Orthographic**, **Auto-Rotate**, **Focus Selected**, **Screenshot PNG** (render sinkron hemat VRAM), dan **Fullscreen** (Fullscreen API + fallback CSS).
  - **Collapsible Outliner Kiri & Click-to-Inspect (`THREE.Raycaster`):** Menampilkan hierarki sub-mesh, material, dan tulang rig lengkap dengan klik pilih sub-mesh langsung dari kanvas 3D atau Outliner, tombol **Hide/Show** per sub-mesh, dan tombol **Isolasi (Solo)**.
  - **Collapsible N-Panel Kanan 5 Tab (`Objek`, `UV 2D`, `Material`, `Rig`, `Cacat`):**
    1. **Objek / Transform:** Metrik lokal sub-mesh terpilih (segitiga, vertex, posisi/rotasi/skala, status unapplied/negative scale), dimensi total `X × Y × Z`, dan jarak Pivot Offset ke `(0,0,0)`.
    2. **UV 2D (`UvInspectorCanvas.jsx`):** Kanvas HTML5 2D dengan kotak batas `[0, 1]`, zoom/pan, peralihan kanal `UV0`/`UV2 (Lightmap)`, sorotan merah pada segitiga keluar `[0, 1]` atau tumpang tindih, serta tombol UV Checker 3D.
    3. **Material:** Daftar material, slot kosong, resolusi tekstur, status PoT / NPOT, peringatan `>4K`, dan kecocokan konvensi Normal Map (`OpenGL +Y` vs `DirectX -Y`) terhadap rute aktif.
    4. **Rig:** Status rigged/static, jumlah tulang, deteksi root `Armature`, tulang daun `_end`, nama tulang duplikat, skala non-uniform, batas pengaruh bobot maksimum per vertex, dan jumlah vertex tanpa bobot.
    5. **Cacat:** Daftar temuan spasial interaktif yang menyinkronkan fokus kamera 3D dan overlay otomatis.
  - **Overlay Diagnostik Spasial 5 Domain:** Selain *Face Orientation* (Biru/Merah), *Non-Manifold Edges*, *Bounding Box*, *Wireframe Overlay*, *Floor Grid*, dan *Rig Skeleton*, tersedia layer terpisah untuk *Zero-Area Faces*, *Degenerate Triangles*, *Loose Vertices / Edges*, *Pivot Offset Vector* (garis putus-putus + label jarak ke `(0,0,0)`), dan *Unweighted Vertices*.
  - **Interactive 3D Axis Gizmo & Pintasan Keyboard Ala Blender:** Gizmo 6 kutub (`±X`, `±Y`, `±Z`) + pintasan `F` (Focus Selected/Reset), `O` (Outliner), `N` (N-Panel), `5` (Perspective/Orthographic), `Alt+Z` (X-Ray), serta `1` / `3` / `7` (Depan / Samping / Atas) yang otomatis nonaktif saat fokus di input teks atau saat modal terbuka.
  - **Pengaman Mode Cepat (`R-SYS-05`, `>500.000` Segitiga) & Zero Memory Leak:** Menonaktifkan WebGL Three.js, kanvas UV 2D, raycaster, serta membersihkan seluruh resource GPU (`.dispose()`, `cancelAnimationFrame`, `URL.revokeObjectURL`) otomatis saat Mode Cepat aktif, toggle 3D dimatikan, berganti berkas, atau unmount.

---

## Struktur Monorepo

```text
asset-validator-3d/
├── docs/                           # PRD.md, ARCHITECTURE.md, FORWARD_CHAINING.md
├── prisma/
│   ├── schema.prisma               # Skema 6 tabel & 6 enum PostgreSQL 16 (native)
│   └── rules.seed.json             # 4 profil rute + 65 aturan Forward Chaining resmi
├── frontend/                       # Web User — Next.js App Router (100% JS .js/.jsx, port 3000)
│   └── src/
│       ├── app/                    # /, /validate, /history, /sessions/[id], /rules
│       ├── components/             # Landing, AuthModal, UserProfileMenu, Blender 3D Viewport, Report
│       ├── engine/                 # forwardChaining.js & assetMetricsExtractor.js (DOM-free)
│       ├── workers/                # validation.worker.js (ekstraksi nyata 5 domain + FC)
│       └── lib/                    # i18n (ID | EN + 65 rule EN), authContext, apiClient, exportJson/Pdf
└── backend/                        # NestJS RESTful API (TypeScript .ts + Prisma v6 + Jest, port 4000)
    ├── prisma/                     # schema.prisma, migrations/, seed.ts
    └── src/
        ├── prisma/                 # PrismaModule & PrismaService
        ├── auth/                   # Email/Password + Google OAuth (fallback 503), JwtAuthGuard
        ├── profiles/               # GET /api/profiles (baca-saja)
        ├── rules/                  # GET /api/rules (baca-saja, mendukung filter & ?activeOnly=true)
        ├── sessions/               # Private JWT /api/sessions + atomic rolling-10 limit per user
        └── inference/              # ForwardChainingService + White-Box Jest Test Suite
```

---

## Prasyarat Lokal (Windows)

- **Node.js** v20+ & **npm**
- **PostgreSQL 16 *native*** terpasang langsung di Windows dan layanan `postgresql-x64-16` aktif pada port **`5432`** (tanpa Docker Desktop).

---

## Panduan Menjalankan Proyek Lokal (2 Server + PostgreSQL 16 Native)

*(Di Windows PowerShell dengan ExecutionPolicy terbatas, gunakan `npm.cmd` dan `npx.cmd`.)*

### 1. Buat Database `asset_validator_3d` di PostgreSQL 16 Native

Pastikan layanan PostgreSQL 16 berjalan di `localhost:5432`, lalu buat basis data `asset_validator_3d` menggunakan `psql` (atau pgAdmin bawaan instalasi PostgreSQL Windows):

```powershell
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE asset_validator_3d;"
```

*(Ganti `postgres` dengan username PostgreSQL lokal Anda apabila berbeda.)*

### 2. Setup, Migrasi, Seed & Jalankan Backend NestJS (`http://localhost:4000/api`)

1. Salin berkas contoh environment dan sesuaikan kredensial PostgreSQL 16 lokal pada `DATABASE_URL` di `backend/.env`:
   ```env
   DATABASE_URL="postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@localhost:5432/asset_validator_3d?schema=public"
   ```
2. Jalankan instalasi dependensi, validasi/migrasi Prisma, *seeding* 4 profil rute + 65 aturan baku, unit test, dan server pengembangan:

```powershell
cd backend
Copy-Item .env.example .env
# Edit backend/.env dan isi <POSTGRES_USER> serta <POSTGRES_PASSWORD> PostgreSQL lokal Anda
npm install
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm test
npm run start:dev
```

#### Konfigurasi Opsional Google OAuth (`GOOGLE_CLIENT_ID`)

- Secara default, `GOOGLE_CLIENT_ID=` di `backend/.env` dibiarkan kosong sehingga server berjalan aman tanpa crash (endpoint `POST /api/auth/google` mengembalikan HTTP `503 GOOGLE_AUTH_NOT_CONFIGURED` dan Login/Daftar Email & Password berfungsi penuh).
- Untuk mengaktifkan login Google nyata:
  1. Buat **OAuth 2.0 Web Client ID** di Google Cloud Console dengan Authorized JavaScript Origin `http://localhost:3000`.
  2. Isi `GOOGLE_CLIENT_ID=<client-id-anda>.apps.googleusercontent.com` pada `backend/.env`.
  3. Restart backend — endpoint `GET /api/auth/config` otomatis mengirim `{ googleEnabled: true, googleClientId }` ke Web User tanpa perlu ubah env frontend.

### 3. Jalankan Web User (`http://localhost:3000`)

Buka terminal kedua di root proyek:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

---

## Daftar Endpoint RESTful API (`http://localhost:4000/api`)

| Method | Endpoint | Pengaman | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/config` | Publik | Konfigurasi auth publik `{ googleEnabled, googleClientId, maxHistoryPerUser: 10 }` |
| `POST` | `/api/auth/register` | Publik | Registrasi akun pengguna baru (`USER`) |
| `POST` | `/api/auth/login` | Publik | Login Email & Password → `{ accessToken, user }` |
| `POST` | `/api/auth/google` | Publik | Verifikasi Google ID token (`503 GOOGLE_AUTH_NOT_CONFIGURED` bila env kosong) |
| `GET` | `/api/auth/me` | `JwtAuthGuard` | Profil aktif + kuota riwayat `{ user, historyCount, historyLimit: 10 }` |
| `GET` | `/api/profiles` | Publik (Baca-Saja) | Daftar 4 profil rute bolak-balik |
| `GET` | `/api/rules` | Publik (Baca-Saja) | Daftar 65 aturan produksi (`?profileCode=&domain=&tier=&activeOnly=true`) |
| `POST` | `/api/sessions` | `JwtAuthGuard` | Simpan sesi privat user + pangkas otomatis agar maksimal 10 riwayat terbaru (`prunedOldestCount`) |
| `GET` | `/api/sessions` | `JwtAuthGuard` | Daftar riwayat privat milik user aktif (maksimal 10 terbaru) |
| `GET` | `/api/sessions/:id` | `JwtAuthGuard` | Detail sesi privat milik user aktif (`404` anti-enumerasi bila milik user lain) |

---

## URL Akses Lokal & Akun Uji

| Layanan | URL | Keterangan |
| :--- | :--- | :--- |
| **Web User (Publik + Bilingual + 3D Blender)** | `http://localhost:3000` | 5 halaman (`/`, `/validate`, `/history`, `/sessions/[id]`, `/rules`); Mode Tamu penuh / Login untuk Riwayat 10 Sesi |
| **Backend RESTful API** | `http://localhost:4000/api` | NestJS + Prisma ORM v6 (origin diizinkan: `http://localhost:3000` & `http://127.0.0.1:3000`) |
| **PostgreSQL 16 Native** | `localhost:5432` | Basis data `asset_validator_3d` (instalasi lokal Windows) |

### Akun Demo Pengguna (Seed PostgreSQL)

- Email: `creator@valmedls.local` · Password: `CreatorValmedls2026!`
