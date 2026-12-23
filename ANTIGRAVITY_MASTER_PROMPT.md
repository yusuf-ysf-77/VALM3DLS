# Master Prompt untuk Antigravity (VS Code)

Panduan ringkas ruang lingkup arsitektur **VALMEDLS** (2 server: `frontend/` port `3000` & `backend/` port `4000` terhubung langsung ke **PostgreSQL 16 *native* di Windows**).

---

```text
Halo Antigravity. Kita mengerjakan aplikasi web skripsi VALMEDLS yang berjudul:
"Rancang Bangun Sistem Validasi Aset 3D Lintas-Software Menggunakan Metode Forward Chaining Berbasis Web".

BERKAS SPESIFIKASI UTAMA DI WORKSPACE:
1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/FORWARD_CHAINING.md`
4. `prisma/schema.prisma`
5. `prisma/rules.seed.json` (berisi 4 profil rute bolak-balik dan tepat 65 aturan produksi Forward Chaining)

ATURAN KETAT YANG WAJIB DIPATUHI:
1. Tech Stack & Arsitektur 2 Server + PostgreSQL 16 Native:
   - Monorepo dalam satu workspace: `frontend/` (port `3000`) dan `backend/` (port `4000`).
   - `frontend/`: Next.js (App Router) + Tailwind CSS + Three.js + Web Worker menggunakan **JavaScript murni (.js / .jsx)** — JANGAN membuat file TypeScript (.ts/.tsx) di `frontend/`.
   - `backend/`: NestJS + Prisma ORM v6 + Jest menggunakan **TypeScript (.ts)** terhubung langsung ke **PostgreSQL 16 native di Windows** (port `5432`, basis data `asset_validator_3d`).
   - Endpoint profil (`GET /api/profiles`) dan aturan (`GET /api/rules`) bersifat baca-saja; basis pengetahuan dikelola melalui `prisma/rules.seed.json` dan `npx prisma db seed`.
2. Ruang Lingkup Terkunci:
   - 4 rute bolak-balik: Blender <-> Unreal Engine 5 dan Blender <-> Unity.
   - 3 format berkas: `.glb`/`.gltf`, `.fbx`, dan `.obj` (tolak `.blend`, `.uasset`, `.unitypackage`).
   - 5 domain parameter validasi + tepat 65 aturan produksi dari `prisma/rules.seed.json` dengan siklus Match-Resolve-Act, Refraction, Salience, Specificity, dan Explanation Facility (Inference Trace Log).
   - Batas unggahan 50-100 MB; jika `triangle_count > 500.000`, aktifkan Mode Cepat otomatis & nonaktifkan pratinjau 3D Three.js.
   - 5 halaman Web User publik (`/`, `/validate`, `/history`, `/sessions/[id]`, `/rules`), dwibahasa penuh `ID | EN`, Mode Tamu penuh, serta Login (Email/Password + Google OAuth opsional) dengan riwayat privat rolling limit 10 sesi.
   - Jangan menambahkan fitur di luar ruang lingkup (tidak ada auto-repair mesh, tidak ada kuesioner SUS).
```
