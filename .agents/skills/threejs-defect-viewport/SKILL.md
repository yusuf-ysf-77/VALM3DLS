---
name: threejs-defect-viewport
description: Panduan membangun viewport pratinjau 3D Three.js (.glb/.gltf, .fbx, .obj), kontrol OrbitControls, lapisan penanda visual cacat (non-manifold, normal terbalik, bounding box skala), serta mekanisme pengaman otomatis Mode Cepat untuk aset di atas 500.000 segitiga. Aktifkan saat mengerjakan komponen Three.js, loader 3D, atau overlay cacat visual.
---

# Viewport Three.js & Penanda Visual Cacat 3D

## Cakupan Komponen 3D
Bangun seluruh logika pratinjau 3D di `frontend/src/components/three/` menggunakan **JavaScript murni (`.js` / `.jsx`)** dengan komponen bertanda `'use client'` agar aman dari galat *Server-Side Rendering* Next.js.

## Aturan Wajib Implementasi Three.js
1. **Dukungan 3 Format Pertukaran:** Gunakan `GLTFLoader` (`.glb`/`.gltf`), `FBXLoader` (`.fbx`), dan `OBJLoader` (`.obj`) untuk memuat berkas yang diunggah pengguna langsung di peramban menggunakan `URL.createObjectURL` atau `ArrayBuffer`.
2. **Kontrol & Pencahayaan Studio Bersih:**
   - Sediakan `OrbitControls` dengan *damping* halus, *auto-frame* kamera otomatis berdasarkan *bounding box* model agar objek langsung tampil proporsional di tengah layar (sekalipun objek berskala ekstrem 100x atau 0,01x), serta tombol **Reset Kamera**, **Wireframe**, dan **Grid / Axis Gizmo** (`+X`, `+Y`, `+Z`).
   - Gunakan kombinasi `HemisphereLight` dan `DirectionalLight` agar lekuk geometri dan artefak normal terlihat jelas.
3. **Penanda Visual Cacat (*Defect Visual Overlay*):**
   - `NON_MANIFOLD_EDGES`: Render segmen garis sorotan berwarna merah terang (`THREE.LineSegments` dengan `depthTest: false` opsional) pada koordinat tepi bermasalah.
   - `INVERTED_NORMALS`: Sediakan penanda permukaan atau *double-side diagnostic shader/material toggle* untuk memperlihatkan bidang yang menghadap ke dalam.
   - `BOUNDING_BOX_SCALE`: Tampilkan `THREE.BoxHelper` putus-putus berwarna kuning/oranye lengkap dengan informasi dimensi `X × Y × Z` untuk cacat konflik skala 100x.
   - Hubungkan tombol **"Sorot di 3D"** pada tiap kartu cacat agar kamera dapat memfokuskan atau menyalakan *layer* cacat terkait.
4. **Pengaman Memori & Ambang 500.000 Segitiga (WAJIB):**
   - Pratinjau 3D bersifat **opsional** dan harus memiliki sakelar *toggle* Aktif/Nonaktif.
   - Jika `triangle_count > 500000`, **wajib menonaktifkan pratinjau 3D dan penanda visual secara otomatis**, mengaktifkan status **Mode Cepat**, serta menampilkan banner penjelasan ramah agar *heap* memori V8 peramban tidak penuh.
5. **Pembersihan Memori WebGL (*Zero Memory Leak*):**
   - Setiap kali pengguna mengganti berkas, mematikan *toggle* 3D, atau berpindah halaman, wajib memanggil `.dispose()` pada seluruh `BufferGeometry`, `Material`, `Texture`, `WebGLRenderer`, serta mencabut `URL.revokeObjectURL(...)` dan `cancelAnimationFrame(...)`.