---
name: thesis-scope-guardrail
description: Aturan pengawal arsitektur, batasan ruang lingkup skripsi, konsistensi 4 rute bolak-balik, 65 aturan Forward Chaining pada prisma/rules.seed.json, dan urutan kerja Frontend-First. Aktifkan saat merancang fitur baru, menulis mock data, membuat endpoint API, atau mengintegrasikan Frontend dan Backend.
---

# Guardrail Ruang Lingkup Skripsi Validasi Aset 3D

## Batasan Teknis yang Tidak Boleh Dilanggar
1. **Struktur Monorepo & Bahasa:**
   - `frontend/`: Next.js App Router + Tailwind CSS + Three.js + Web Worker menggunakan **JavaScript murni (`.js`/`.jsx`)**.
   - `backend/`: NestJS + Prisma ORM + Jest menggunakan **TypeScript (`.ts`)** terhubung ke PostgreSQL 16 & pgAdmin 4 melalui `docker-compose.yml`.
2. **4 Rute Bolak-Balik Terkunci:** `BLENDER_TO_UE5`, `UE5_TO_BLENDER`, `BLENDER_TO_UNITY`, dan `UNITY_TO_BLENDER`. Jangan menambah rute perangkat lunak lain (seperti Maya atau Godot) tanpa perintah eksplisit pengguna.
3. **3 Format Berkas Terkunci:** Hanya `.glb`/`.gltf`, `.fbx`, dan `.obj`. Format proyek tertutup (`.blend`, `.uasset`, `.unitypackage`) wajib ditolak dengan pesan informatif.
4. **65 Aturan Produksi & Mesin Forward Chaining:**
   - Seluruh aturan harus bersumber dari `prisma/rules.seed.json` (55 Tingkat 1, 5 Tingkat 2 fakta antara, 5 Tingkat 3 agregasi keputusan).
   - Mesin inferensi wajib menjalankan siklus *Match-Resolve-Act* dengan *Refraction*, *Salience*, *Specificity*, dan *Explanation Facility* (*Inference Trace Log*) — bukan `if-else` prosedural yang *hardcoded* per cacat.
5. **Fitur Terlarang (Di Luar Cakupan Skripsi):**
   - Dilarang menambahkan fitur perbaikan *mesh* otomatis (*auto-repair*).
   - Dilarang menambahkan kuesioner *System Usability Scale* (SUS) atau penilaian estetika artistik.

## Konsistensi Tahap 1 (*Mock Data*) terhadap Skema Prisma
- Saat membangun Tahap 1 (*Frontend-First* memakai *mock data* di `frontend/src/mock/mockData.js`), pastikan struktur objek *mock* untuk `softwareProfiles`, `rules`, `session`, `defects`, dan `traceLogs` mengikuti persis nama kolom dan tipe enum pada `prisma/schema.prisma` serta kode aturan pada `prisma/rules.seed.json`.
- Tujuannya agar perpindahan dari Tahap 1 (*mock*) ke Tahap 3 (integrasi nyata *Web Worker* + NestJS + PostgreSQL) berlangsung mulus tanpa merombak ulang komponen UI yang sudah disetujui pengguna.