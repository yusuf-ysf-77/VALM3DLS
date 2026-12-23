---
name: ui-ux-iteratif-nextjs-tailwind
description: Panduan merancang antarmuka Next.js App Router (100% JavaScript .js/.jsx) dan Tailwind CSS bergaya Synthetic Logistics Industrial Dossier untuk Web User VALMEDLS (frontend port 3000) yang bebas AI slop, mendukung dwibahasa penuh ID | EN, halaman Landing sinematik berbasis Three.js GLSL + GSAP ScrollTrigger + Lenis, serta mikro-interaksi halus dengan Anime.js. Aktifkan saat membuat atau merevisi halaman, tata letak, shader landing, animasi scroll, atau komponen UI.
---

# UI/UX Engineering Anti-AI Slop & Konsistensi Visual VALMEDLS (Next.js JS)

## 1. Aturan Keras Anti-AI Slop, Tema, & Bahasa Kode (WAJIB DIPATUHI)

- **Dilarang keras** menggunakan estetika template AI generik: gradien ungu-biru neon di seluruh kartu, *glassmorphism* berlebihan pada semua kotak, kartu mengambang dengan bayangan tebal seragam, ilustrasi/ikon emoji dekoratif, *badge* bercahaya tidak fungsional, atau tata letak SaaS klise.
- **Palet & Identitas Visual Terkunci (*Synthetic Logistics Industrial Dossier*):** Pertahankan konsistensi tema VALMEDLS pada `frontend/` menggunakan latar gelap `#0A0A0A`, aksen kuning-lime `#C7FF2E`, kontras terang `#F7F7F1`, serta netral teknis `#C9D0D6` dan `#6F7780` bersama logo monogram 3D VALMEDLS. Dilarang mengganti palet warna inti tanpa perintah eksplisit pengguna.
- **Bahasa Kode Terkunci:** Seluruh berkas di dalam `frontend/` wajib memakai **100% JavaScript murni (`.js` / `.jsx`)**. Dilarang membuat berkas `.ts` atau `.tsx`.
- **Dwibahasa Penuh (`ID | EN`):** Setiap elemen teks baru pada Web User (`frontend/`) wajib terdaftar di kamus `frontend/src/lib/i18n/translations.js` (dan terjemahan aturan di `ruleTranslationsEn.js`) dengan penanganan state yang aman dari *SSR/hydration mismatch*.

## 2. Arsitektur Visual Dua Zona (`frontend/`, port `3000`)

### A. Halaman Landing Web User (`/`, port `3000`) — Sinematik & Interaktif

- **Atmosfer & Struktur:** Latar `#0A0A0A` dengan tipografi display kontras tinggi (`#F7F7F1` dan aksen `#C7FF2E`), garis kisi datar `1px`, navigasi atas bersih berisi sakelar bahasa `ID | EN` serta tombol Login/Profil.
- **3D Particle Morphing (Three.js + Custom GLSL Shaders):**
  - Gunakan `THREE.Points` + `BufferGeometry` + *custom vertex/fragment shader* selaras palet VALMEDLS (`#C7FF2E`, `#F7F7F1`, `#C9D0D6`).
  - Sinkronkan progres *scroll* dengan **GSAP `ScrollTrigger` + Lenis** dalam satu loop `gsap.ticker` untuk memvisualisasikan narasi alur validasi aset 3D (4 rute bolak-balik, 3 format pertukaran, 5 domain, 65 aturan *Forward Chaining*) menuju tombol aksi ke `/validate`.

### B. Workspace Web User (`/validate`, `/rules`, `/history`, `/sessions/[id]`, port `3000`) — Teknis & Responsif

- **Tanpa Latar Partikel 3D Berat:** Jangan memasang kanvas partikel 3D latar belakang di belakang *viewport* inspeksi Three.js agar memori GPU/VRAM sepenuhnya tersedia untuk memuat berkas uji `.glb`/`.gltf`, `.fbx`, dan `.obj` hingga 100 MB.
- **Fokus Web User Publik:** Seluruh rute difokuskan pada 5 halaman Web User (`/`, `/validate`, `/history`, `/sessions/[id]`, `/rules`) dengan katalog aturan baca-saja.
- **Keterbacaan & Struktur:** Pertahankan Panduan 4 Langkah Validasi pada `/validate`, garis tepi `1px`, angka metrik & kode aturan (`R-SCL-01`) berhuruf monospasi, serta rasio kontras WCAG AA (lulus `axe Accessibility Linter`).

## 3. Standar Implementasi Animasi, React 19, & Pembersihan Memori

- **Lenis + GSAP:** Selalu jalankan hanya satu *instance* Lenis (`autoRaf: false`) yang digerakkan `gsap.ticker`, berikan `data-lenis-prevent` pada seluruh area gulir bersarang/modal, panggil `lenis.stop()` saat modal terbuka, dan bersihkan seluruh *ScrollTrigger* melalui `useGSAP()`.
- **Anime.js (ESM):** Gunakan impor bernama ESM sesuai versi paket `animejs` yang terpasang di `package.json` proyek (`^5.0.0`), dan hormati `prefers-reduced-motion` di seluruh animasi (baik Anime.js maupun Lenis).
- **Kepatuhan ESLint React 19:** Hindari `setState` sinkron langsung di dalam `useEffect` dan pastikan tidak ada galat *hydration* (`npm run lint` wajib `0 error, 0 warning`).
- **WebGL Cleanup:** Wajib memanggil `.dispose()` pada seluruh geometri, material *shader*, dan *renderer* Three.js saat berpindah rute dari `/` ke `/validate` agar tidak terjadi kebocoran konteks WebGL.

## 4. Protokol Verifikasi UI

1. Pastikan setiap perubahan pada `frontend/` (`http://localhost:3000`) lulus `npm run lint` serta `npm run build` tanpa galat konsol atau peringatan *hydration*.
2. Setelah perubahan utama selesai, sajikan ringkasan elemen yang diperbarui agar pengguna dapat meninjau tampilan secara langsung dan meminta iterasi lanjutan bila diperlukan.
