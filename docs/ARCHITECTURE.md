# Arsitektur Teknis & Struktur Monorepo

## Sistem Validasi Aset 3D Lintas-Software Berbasis Web (VALMEDLS)

---

## 1. Tech Stack Terkunci (2 Server + PostgreSQL 16 Native)

| Lapisan | Teknologi | Bahasa Pemrograman | Catatan Wajib |
| :--- | :--- | :--- | :--- |
| **Web User (`frontend/`, `:3000`)** | Next.js (App Router) + Tailwind CSS + GSAP/Lenis + Anime.js | **JavaScript murni (`.js` / `.jsx`)** | Dilarang menggunakan `.ts`/`.tsx` di folder `frontend/`; dwibahasa penuh `ID \| EN` |
| **3D Preview & Diagnostics** | Three.js (`GLTFLoader`, `FBXLoader`, `OBJLoader`, `OrbitControls`, `RoomEnvironment`) | **JavaScript (`.js` / `.jsx`)** | Viewport inspeksi ala Blender + overlay cacat 5 domain + kanvas UV 2D; nonaktif otomatis `>500.000` segitiga (Mode Cepat) |
| **Client Async Engine** | Web Worker API (`validation.worker.js`) | **JavaScript (`.js`)** | Menjalankan parser 3D, ekstraktor metrik 5 domain, & mesin *Forward Chaining* 65 aturan + *offline fallback* aturan lokal |
| **Backend API (`backend/`, `:4000`)** | NestJS (RESTful API) + Passport-JWT + `bcryptjs` | **TypeScript (`.ts`)** | Modular (`auth`, `profiles`, `rules`, `sessions`, `inference`); endpoint `/api/profiles` & `/api/rules` bersifat baca-saja |
| **ORM & Database** | Prisma ORM v6 + **PostgreSQL 16 *Native* Windows** | `schema.prisma` + SQL/JSONB | Terhubung langsung ke PostgreSQL 16 lokal di port `5432` (basis data `asset_validator_3d`), tanpa Docker Desktop |
| **White-Box Testing** | Jest (bawaan NestJS) | **TypeScript (`.ts`)** | 4 *suite* (20 tes): `forward-chaining.service.spec.ts` (10), `asset-metrics-extractor.spec.ts` (6), `auth.service.spec.ts` (3), `sessions.service.spec.ts` (1) |

---

## 2. Struktur Folder Monorepo (`asset-validator-3d/`)

```text
asset-validator-3d/
├── README.md                       # Panduan instalasi & operasional 2 server + PostgreSQL 16 native
├── docs/
│   ├── PRD.md                      # Spesifikasi produk Web User, 4 rute, 5 domain, & 3 proses BPMN
│   ├── ARCHITECTURE.md             # Dokumen arsitektur 2 server & kontrak RESTful API ini
│   └── FORWARD_CHAINING.md         # Spesifikasi mesin inferensi, ekstraktor metrik, & target Jest
├── prisma/
│   ├── schema.prisma               # Skema baku 6 tabel & 6 enum PostgreSQL 16 (sinkron ke backend/prisma/)
│   └── rules.seed.json             # Data seed resmi 4 profil rute + 65 aturan produksi Forward Chaining
├── frontend/                       # Web User — Next.js App Router (100% JavaScript .js/.jsx, port 3000)
│   ├── .env.example                # NEXT_PUBLIC_API_URL=http://localhost:4000/api
│   ├── public/
│   └── src/
│       ├── app/                    # 5 halaman: /, /validate, /history, /sessions/[id], /rules
│       ├── components/             # Komponen UI modular gaya Synthetic Logistics Industrial Dossier
│       │   ├── auth/               # AuthModal, UserProfileMenu
│       │   ├── common/             # Navbar (ID | EN), Badges, BrandMark
│       │   ├── landing/            # LandingExperience (Three.js GLSL + GSAP ScrollTrigger + Lenis)
│       │   ├── three/              # Viewport 3D ala Blender (AssetViewport3D, Toolbar, Outliner, N-Panel, UV 2D)
│       │   └── validation/         # Dropzone, pemilih 4 rute, kartu cacat, trace log, ekspor JSON/PDF
│       ├── workers/                # validation.worker.js (Parser 3D + Ekstraktor 5 domain + Forward Chaining)
│       ├── engine/                 # forwardChaining.js & assetMetricsExtractor.js (DOM-free)
│       └── lib/                    # apiClient.js, authContext.jsx, i18n (ID | EN), exportJson.js, exportPdf.js
└── backend/                        # NestJS RESTful API (TypeScript .ts + Prisma v6 + Jest, port 4000)
    ├── .env.example                # Template koneksi PostgreSQL 16 native Windows & konfigurasi backend
    ├── .env                        # Konfigurasi lokal (DATABASE_URL, JWT_SECRET, PORT, FRONTEND_ORIGIN)
    ├── prisma/
    │   ├── schema.prisma           # Skema 6 tabel & 6 enum (sinkron dengan prisma/schema.prisma)
    │   ├── migrations/             # Riwayat migrasi SQL Prisma
    │   └── seed.ts                 # Seeding idempoten 4 profil rute, 65 aturan, & akun demo
    └── src/
        ├── main.ts                 # Bootstrap NestJS, global prefix /api, CORS khusus :3000
        ├── app.module.ts           # Root module (Config, Prisma, Auth, Profiles, Rules, Sessions, Inference)
        ├── common/                 # PrismaExceptionFilter & api-serializers
        ├── prisma/                 # PrismaModule & PrismaService
        ├── auth/                   # Email/Password + Google OAuth (fallback 503), JwtAuthGuard, JwtStrategy
        ├── profiles/               # GET /api/profiles (baca-saja)
        ├── rules/                  # GET /api/rules (baca-saja, mendukung ?activeOnly=true & filter)
        ├── sessions/               # Private JWT POST/GET /api/sessions + rolling limit atomik 10 sesi
        └── inference/              # ForwardChainingService + White-Box Jest Test Suite
```

---

## 3. Variabel Lingkungan Backend (`backend/.env`)

Salin dari `backend/.env.example` dan sesuaikan `<POSTGRES_USER>` serta `<POSTGRES_PASSWORD>` dengan kredensial instalasi **PostgreSQL 16 *native* di Windows**:

```env
# Sesuaikan <POSTGRES_USER> dan <POSTGRES_PASSWORD> dengan kredensial PostgreSQL 16 native lokal di Windows Anda
DATABASE_URL="postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@localhost:5432/asset_validator_3d?schema=public"
JWT_SECRET="valmedls_dev_jwt_secret_change_in_prod"
PORT=4000
FRONTEND_ORIGIN="http://localhost:3000"
GOOGLE_CLIENT_ID=""
MAX_HISTORY_PER_USER=10
```

- **CORS (`backend/src/main.ts`):** Hanya mengizinkan origin Web User (`FRONTEND_ORIGIN`, `http://localhost:3000`, dan `http://127.0.0.1:3000`).
- **Google OAuth (`GOOGLE_CLIENT_ID`):** Opsional; jika kosong, `GET /api/auth/config` mengembalikan `googleEnabled: false` dan `POST /api/auth/google` mengembalikan HTTP `503 GOOGLE_AUTH_NOT_CONFIGURED` secara aman.

---

## 4. Kontrak RESTful API (`http://localhost:4000/api`)

Backend beroperasi dalam mode **baca-saja** untuk basis pengetahuan (`profiles` & `rules`) dan menyediakan endpoint autentikasi serta manajemen riwayat sesi privat berbasis JWT untuk Web User:

| Method | Endpoint | Akses / Pengaman | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/config` | Publik | Mengembalikan konfigurasi autentikasi publik (`googleEnabled`, `googleClientId`, `maxHistoryPerUser`) |
| `POST` | `/api/auth/register` | Publik | Registrasi akun pengguna baru (`USER`) dan mengembalikan `{ accessToken, user }` |
| `POST` | `/api/auth/login` | Publik | Login Email & Password; mengembalikan `{ accessToken, user }` |
| `POST` | `/api/auth/google` | Publik | Verifikasi Google ID token (`503 GOOGLE_AUTH_NOT_CONFIGURED` bila `GOOGLE_CLIENT_ID` kosong) |
| `GET` | `/api/auth/me` | `JwtAuthGuard` | Mengambil profil akun aktif beserta `historyCount` dan `historyLimit` (`10`) |
| `GET` | `/api/profiles` | Publik (Baca-Saja) | Mengambil daftar 4 profil rute bolak-balik aktif (`software_profiles`) |
| `GET` | `/api/rules` | Publik (Baca-Saja) | Mengambil aturan produksi (`?profileCode=BLENDER_TO_UE5&domain=...&tier=...&activeOnly=true`, otomatis menyertakan aturan universal `profileId IS NULL`) |
| `POST` | `/api/sessions` | `JwtAuthGuard` | Menyimpan hasil sesi validasi lengkap (`session`, `defects`, `traceLogs`) dan memangkas sesi terlama di luar batas 10 sesi privat dalam satu `prisma.$transaction` |
| `GET` | `/api/sessions` | `JwtAuthGuard` | Daftar riwayat sesi privat milik pengguna aktif (maksimal 10 terbaru, mendukung `?profileCode=&status=&search=`) |
| `GET` | `/api/sessions/:id` | `JwtAuthGuard` | Detail 1 sesi privat milik pengguna aktif (`profile`, `defects`, `traceLogs` terurut `cycleStep ASC`); mengembalikan `404` anti-enumerasi bila bukan milik pengguna aktif |

---

## 5. Prasyarat & Alur Setup PostgreSQL 16 Native (Windows)

1. **Instalasi & Aktivasi PostgreSQL 16 *Native*:**
   - Pasang PostgreSQL 16 untuk Windows dan pastikan layanan berjalan pada port `5432`.
   - Buat database `asset_validator_3d`:
     ```powershell
     psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE asset_validator_3d;"
     ```
2. **Konfigurasi, Migrasi, *Seeding*, & Uji Backend (`backend/`, port `4000`):**
   - Salin `backend/.env.example` menjadi `backend/.env` dan sesuaikan kredensial PostgreSQL 16 lokal.
   - Jalankan migrasi skema 6 tabel & 6 enum serta *seeding* 4 profil rute & 65 aturan baku dari `prisma/rules.seed.json`:
     ```powershell
     cd backend
     npm install
     npx prisma validate
     npx prisma generate
     npx prisma migrate dev --name init
     npx prisma db seed
     npm test
     npm run start:dev
     ```
3. **Jalankan Web User (`frontend/`, port `3000`):**
   - Salin `frontend/.env.example` menjadi `frontend/.env.local` (`NEXT_PUBLIC_API_URL=http://localhost:4000/api`).
   - Jalankan server Next.js:
     ```powershell
     cd frontend
     npm install
     npm run dev
     ```
