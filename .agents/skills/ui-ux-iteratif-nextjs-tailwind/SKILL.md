---
name: ui-ux-iteratif-nextjs-tailwind
description: Panduan merancang antarmuka Next.js App Router (JavaScript murni .js/.jsx) dan Tailwind CSS yang bebas AI slop, memadukan halaman Landing sinematik berbasis 3D Particle Morphing (Three.js GLSL + GSAP ScrollTrigger + Lenis) dengan workspace validasi aset 3D yang bersih dan bermikro-interaksi halus (Anime.js v4). Aktifkan saat membuat atau merevisi halaman, tata letak, shader landing, animasi scroll, atau komponen UI.
---

# UI/UX Engineering Anti-AI Slop & Interaksi Sinematik (Next.js JS)

## 1. Aturan Keras Anti-AI Slop (WAJIB DIPATUHI)

- **Dilarang keras** menggunakan estetika template AI generik: gradien ungu-biru neon di seluruh kartu, *glassmorphism* berlebihan pada semua kotak, kartu mengambang dengan bayangan tebal seragam, ilustrasi/ikon emoji dekoratif, *badge* bercahaya tidak fungsional, atau tata letak SaaS klise.
- **Desain PRD Bukan Acuan Baku:** Ilustrasi pada dokumen PRD hanyalah contoh fungsional. Rancang tampilan yang orisinal, berani dalam tipografi, dan fungsional, lalu lakukan iterasi terbuka berdasarkan arahan langsung pengguna.
- **Bahasa Kode Terkunci:** Seluruh berkas di dalam `frontend/` wajib memakai **JavaScript murni (`.js` / `.jsx`)**. Dilarang membuat berkas `.ts` atau `.tsx`.

## 2. Arsitektur Visual Dua Zona (Pilihan 1C)

### A. Halaman Landing / Beranda (`/`) — Sinematik & Interaktif (Ala Referensi Video)

- **Atmosfer & Palet:** Latar hitam pekat (`#050608` / `#090B10`) dengan *starfield* halus, tipografi display kontras tinggi memadukan huruf padat putih dan teks *outline* (*stroke*), navigasi atas ultra-minimalis, serta kisi informasi datar (*flat grid*) dengan garis tipis `1px` tanpa kartu mengambang generik.
- **3D Particle Morphing (Three.js + Custom GLSL Shaders):**
  - Gunakan `THREE.Points` + `BufferGeometry` + *custom vertex/fragment shader* (`.vert`/`.frag`) berwarna aksen biru elektrik, emas hangat, dan putih bersih.
  - Sinkronkan progres *scroll* dengan **GSAP `ScrollTrigger` + Lenis** dalam satu loop `gsap.ticker` agar ribuan partikel bermorfosis mulus mengikuti narasi alur validasi aset 3D:
    1. *Hero*: model 3D mentah tersusun dari partikel bercahaya yang bereaksi terhadap pergerakan kursor (*pointer repulsion* halus).
    2. *Scroll Seksi 2*: partikel berpencar melintasi ruang 3D lalu menyatu menyorot anomali topologi/skala lintas-software (Blender <-> UE5 / Unity).
    3. *Scroll Seksi 3*: *kinetic horizontal marquee* tipis melintasi awan partikel di atas *flat grid* 4 kolom cakupan sistem (4 rute, 3 format, 5 domain, 65 aturan *Forward Chaining*).
    4. *Scroll Penutup*: morfosis menjadi objek 3D bersih siap *engine* bersama tipografi penutup tegas dan tombol masuk ke *Workspace* (`/validate`).

### B. Workspace Validasi (`/validate`, `/sessions/[id]`, `/history`, `/admin/rules`) — Teknis & Responsif

- **Tanpa Latar Partikel Berat:** Jangan memasang kanvas partikel 3D latar belakang di belakang *viewport* inspeksi Three.js agar memori GPU/VRAM sepenuhnya tersedia untuk memuat berkas uji `.glb`/`.gltf`, `.fbx`, dan `.obj` hingga 100 MB.
- **Tema & Keterbacaan:** Pertahankan kesinambungan tema gelap teknis yang datar, garis tepi `1px`, angka metrik & kode aturan (`R-SCL-01`) berhuruf monospasi, serta rasio kontras WCAG AA (lulus `axe Accessibility Linter`).
- **Micro-Interactions Halus (Anime.js v4 ESM):**
  - Kursor kustom lingkaran ringan (nonaktif otomatis di perangkat sentuh dan tidak menghalangi interaksi *OrbitControls* di *viewport* 3D).
  - Transisi panel halus, *stagger* kemunculan kartu cacat & baris *Inference Trace Log*, serta *kinetic typography* (`splitText`) saat status kelayakan akhir (`PASS`, `WARNING`, `FAIL`) ditetapkan.

## 3. Standar Implementasi Animasi & Pembersihan Memori

- **Lenis + GSAP:** Selalu jalankan hanya satu *instance* Lenis (`autoRaf: false`) yang digerakkan `gsap.ticker`, berikan `data-lenis-prevent` pada seluruh area gulir bersarang/modal, panggil `lenis.stop()` saat modal ekspor terbuka, dan bersihkan seluruh *ScrollTrigger* melalui `useGSAP()`.
- **Anime.js v4:** Selalu pakai impor bernama ESM (`import { animate, stagger, splitText, createScope } from 'animejs'`), oper `targets` sebagai argumen pertama, gunakan `ease` (bukan `easing`), dan hormati `prefers-reduced-motion` di seluruh animasi (baik Anime.js maupun Lenis).
- **WebGL Cleanup:** Wajib memanggil `.dispose()` pada seluruh geometri, material *shader*, dan *renderer* Three.js saat berpindah rute dari `/` ke `/validate` agar tidak terjadi kebocoran konteks WebGL.

## 4. Protokol Iterasi Wajib

1. Pastikan seluruh komponen modular di `frontend/src/components/` berjalan mulus di `http://localhost:3000` tanpa galat konsol atau peringatan *hydration*.
2. **Berhenti setelah prototipe awal berjalan** dan minta pengguna meninjau tampilan *Landing* maupun *Workspace* secara langsung agar pengguna dapat meminta revisi desain, kecepatan animasi, atau penambahan elemen hingga benar-benar sesuai keinginan.
