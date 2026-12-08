# Arsitektur Teknis & Struktur Monorepo

## Sistem Validasi Aset 3D Lintas-Software Berbasis Web

---

## 1. Tech Stack Terkunci

| Lapisan | Teknologi | Bahasa Pemrograman | Catatan Wajib |
| :--- | :--- | :--- | :--- |
| **Frontend Web** | Next.js (App Router) + Tailwind CSS | **JavaScript murni (`.js` / `.jsx`)** | Dilarang menggunakan `.ts`/`.tsx` di folder `frontend/` |
| **3D Preview & Marker** | Three.js (`GLTFLoader`, `FBXLoader`, `OBJLoader`, `OrbitControls`) | **JavaScript (`.js`)** | Pratinjau opsional (*toggle*) + sorotan cacat 3D; nonaktif otomatis >500K segitiga |
| **Client Async Engine** | Web Worker API (`new Worker(...)`) | **JavaScript (`.js`)** | Menjalankan parser 3D, ekstraktor metrik 5 domain, & mesin *Forward Chaining* |
| **Backend API** | NestJS (RESTful API) | **TypeScript (`.ts`)** | Modular (`auth`, `profiles`, `rules`, `sessions`, `inference`) |
| **ORM & Database** | Prisma ORM + PostgreSQL 16 + pgAdmin 4 | `schema.prisma` + SQL/JSONB | Dijalankan lewat `docker-compose.yml` di Docker Desktop |
| **White-Box Testing** | Jest (bawaan NestJS) | **TypeScript (`.ts`)** | Wajib menguji *Match-Resolve-Act*, *Refraction*, *Salience*, *Specificity*, *Explanation*, & ekstraktor metrik |

---

## 2. Struktur Folder Monorepo (`asset-validator-3d/`)

```text
asset-validator-3d/
├── docker-compose.yml              # PostgreSQL 16 (port 5432) & pgAdmin 4 (port 5050)
├── ANTIGRAVITY_MASTER_PROMPT.md    # Panduan instruksi agen Antigravity
├── docs/
│   ├── PRD.md                      # Spesifikasi produk, 2 peran, 3 proses BPMN, & klausul UI fleksibel
│   ├── ARCHITECTURE.md             # Dokumen arsitektur & kontrak API ini
│   └── FORWARD_CHAINING.md         # Spesifikasi mesin inferensi, ekstraktor metrik, & target Jest
├── prisma/
│   ├── schema.prisma               # Skema 6 entitas PostgreSQL (salin/sinkron ke backend/prisma/)
│   └── rules.seed.json             # Data seed resmi 4 profil rute + 65 aturan produksi
├── frontend/                       # Next.js App Router (JavaScript murni .js/.jsx + Tailwind CSS)
│   ├── public/
│   └── src/
│       ├── app/                    # Halaman: /, /validate, /sessions/[id], /history, /admin/rules
│       ├── components/             # Komponen UI modular (mudah dirombak saat iterasi desain)
│       │   ├── three/              # Viewport Three.js + overlay penanda cacat 3D
│       │   ├── validation/         # Dropzone, pemilih 4 rute, kartu cacat, trace log, ekspor
│       │   └── admin/              # Tabel & form CRUD 65 aturan
│       ├── workers/                # validation.worker.js (Parser + Ekstraktor + Forward Chaining)
│       ├── engine/                 # forwardChaining.js (logika murni dapat dipakai ulang)
│       ├── mock/                   # mockData.js (dipakai di Tahap 1 sebelum integrasi backend)
│       └── lib/                    # apiClient.js, exportJson.js, exportPdf.js
└── backend/                        # NestJS (TypeScript .ts + Prisma ORM + Jest)
    ├── .env                        # DATABASE_URL & JWT_SECRET
    ├── prisma/                     # schema.prisma & seed.ts (membaca ../../prisma/rules.seed.json)
    └── src/
        ├── prisma/                 # PrismaModule & PrismaService
        ├── auth/                   # Login Admin/User, JWT AuthGuard, RolesGuard
        ├── profiles/               # GET /api/profiles, PATCH /api/profiles/:id
        ├── rules/                  # CRUD /api/rules (validasi JSONB + filter rute/domain)
        ├── sessions/               # POST/GET /api/sessions & detail defects + traceLogs
        └── inference/              # Mirror/validasi mesin Forward Chaining + suite Unit Test Jest
```

---

## 3. Variabel Lingkungan Backend (`backend/.env`)

```env
DATABASE_URL="postgresql://postgres:postgres_dev_password@localhost:5432/asset_validator_3d?schema=public"
JWT_SECRET="ganti_dengan_kunci_rahasia_dev_lokal"
PORT=4000
FRONTEND_ORIGIN="http://localhost:3000"
```

---

## 4. Kontrak RESTful API (`http://localhost:4000/api`)

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Publik | Login Pengguna atau Admin; mengembalikan JWT + objek profil `{ id, name, email, role }` |
| `POST` | `/api/auth/register` | Publik | Registrasi akun Pengguna (`USER`) |
| `GET` | `/api/profiles` | Publik | Mengambil daftar 4 profil rute bolak-balik aktif (`software_profiles`) |
| `PATCH` | `/api/profiles/:id` | `ADMIN` | Memperbarui parameter konvensi profil rute |
| `GET` | `/api/rules` | Publik | Mengambil aturan aktif; mendukung query `?profileCode=BLENDER_TO_UE5&domain=...&activeOnly=true` (otomatis menyertakan aturan universal `profileId IS NULL`) |
| `POST` | `/api/rules` | `ADMIN` | Menambahkan aturan produksi baru (validasi struktur `conditionsJson` & `actionsJson`) |
| `PATCH` | `/api/rules/:id` | `ADMIN` | Mengubah premis, aksi, *salience*, rekomendasi, atau status `isActive` aturan |
| `DELETE` | `/api/rules/:id` | `ADMIN` | Menghapus atau menonaktifkan aturan (soft/hard delete terkontrol) |
| `POST` | `/api/sessions` | Publik/User | Menyimpan hasil sesi validasi lengkap (`session`, array `defects`, array `traceLogs`) dari Web Worker |
| `GET` | `/api/sessions` | Publik/User | Daftar riwayat sesi validasi (filter `?profileCode=...&status=...&search=...`) |
| `GET` | `/api/sessions/:id` | Publik/User | Detail 1 sesi beserta relasi `profile`, `defects`, dan `traceLogs` terurut `cycleStep ASC` |

---

## 5. Urutan Implementasi Terkunci (Frontend-First Iteratif)

1. **Tahap 1 — Frontend & Three.js dengan *Mock Data* (`frontend/`):**
   - Inisialisasi Next.js (**JavaScript**, `--js --tailwind --app --no-ts`) + Three.js.
   - Siapkan *mock data* realistis yang mencerminkan 4 rute bolak-balik dan subset dari 65 aturan `prisma/rules.seed.json`.
   - Bangun seluruh 4 halaman fungsional + *viewport* Three.js (bisa memuat berkas `.glb`/`.fbx`/`.obj` lokal di browser) + penanda visual cacat + *toggle* pratinjau 3D + panel *Trace Log* + ekspor JSON/PDF + halaman Riwayat & Admin.
   - **JEDA WAJIB:** Biarkan pengguna melihat tampilan di `http://localhost:3000` dan melakukan iterasi desain UI sampai pengguna menyatakan desain disetujui.
2. **Tahap 2 — Docker, Prisma, Backend NestJS, & White-Box Jest (`backend/`):**
   - Jalankan PostgreSQL + pgAdmin lewat `docker compose up -d`.
   - Salin `prisma/schema.prisma`, jalankan `npx prisma migrate dev`, dan buat `seed.ts` untuk mengisi 4 profil rute, akun admin bawaan, serta tepat 65 aturan dari `prisma/rules.seed.json`.
   - Implementasikan seluruh modul NestJS (`auth`, `profiles`, `rules`, `sessions`) dan mesin *Forward Chaining* + **Unit Test Jest** hingga lulus 100%.
3. **Tahap 3 — Integrasi Penuh Web Worker + Backend Nyata:**
   - Hubungkan `frontend/src/workers/validation.worker.js` agar mem-parse berkas 3D nyata (`.glb`/`.gltf`, `.fbx`, `.obj`), mengekstrak seluruh variabel fakta 5 domain, mengambil 65 aturan dari `GET /api/rules`, menjalankan mesin *Forward Chaining* di *Web Worker*, menyimpan hasil ke `POST /api/sessions`, dan memverifikasi performa di Chrome DevTools.
