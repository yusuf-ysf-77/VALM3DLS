---
name: threejs-defect-viewport
description: Panduan teknis dan pengaman memori untuk membangun serta memperkaya viewport inspeksi 3D Three.js bergaya Blender (.glb/.gltf, .fbx, .obj), overlay diagnostik cacat lintas 5 domain, panel inspeksi interaktif, serta mekanisme pengaman otomatis Mode Cepat untuk aset di atas 500.000 segitiga. Aktifkan saat mengerjakan komponen Three.js, loader 3D, shader diagnostik, atau panel inspeksi 3D.
---

# Viewport Inspeksi 3D Three.js & Pengaman Memori WebGL

## Cakupan Komponen 3D

Bangun seluruh logika pratinjau dan inspeksi 3D di `frontend/src/components/three/` menggunakan **100% JavaScript murni (`.js` / `.jsx`)** dengan komponen bertanda `'use client'` agar aman dari galat *Server-Side Rendering* Next.js. Komponen bebas dipecah menjadi beberapa sub-komponen modular (misalnya *outliner*, *UV inspector*, *HUD statistik*, atau kontrol *overlay*) agar kode tetap bersih dan mudah dirawat.

## Aturan Wajib Implementasi Three.js

1. **Dukungan 3 Format Pertukaran:** Gunakan `GLTFLoader` (`.glb`/`.gltf`), `FBXLoader` (`.fbx`), dan `OBJLoader` (`.obj`) untuk memuat berkas yang diunggah pengguna langsung di peramban menggunakan `URL.createObjectURL` atau `ArrayBuffer`.
2. **Kebebasan Ekspansi Visualisasi & Informasi Diagnostik 3D:**
   - Agen bebas memperkaya fitur inspeksi dan informasi diagnostik 3D (seperti mode *shading* ala Blender, *overlay* lintas 5 domain Geometri/Skala/UV/Material/Rigging, *outliner* objek, inspektor UV/tekstur/material, gizmo orientasi, *click-to-inspect*, *screenshot*, maupun animasi fokus kamera otomatis ke lokasi cacat) sesuai permintaan pengguna.
   - Pastikan seluruh label antarmuka baru mendukung sakelar dwibahasa `ID | EN` (`frontend/src/lib/i18n/translations.js`) serta tetap selaras dengan tema visual VALMEDLS (`#0A0A0A`, `#C7FF2E`, `#F7F7F1`).
3. **Pengaman Memori & Ambang 500.000 Segitiga (WAJIB):**
   - Pratinjau 3D bersifat **opsional** dan wajib memiliki sakelar *toggle* Aktif/Nonaktif.
   - Jika `triangle_count > 500000`, **wajib menonaktifkan pratinjau 3D dan seluruh *overlay* WebGL secara otomatis**, mengaktifkan status **Mode Cepat** (`R-SYS-05`), serta menampilkan banner penjelasan ramah (dwibahasa `ID | EN`) agar *heap* memori V8 peramban tidak penuh.
4. **Pembersihan Memori WebGL (*Zero Memory Leak*):**
   - Setiap kali pengguna mengganti berkas, mematikan *toggle* 3D, mengubah *shader*/*environment* secara dinamis, atau berpindah halaman, wajib memanggil `.dispose()` pada seluruh `BufferGeometry`, `Material`, `Texture`, `PMREMGenerator`/`WebGLRenderTarget`, dan `WebGLRenderer`, serta mencabut `URL.revokeObjectURL(...)` dan `cancelAnimationFrame(...)`.
