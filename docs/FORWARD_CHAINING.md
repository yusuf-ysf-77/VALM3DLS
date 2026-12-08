# Spesifikasi Mesin Inferensi Forward Chaining & Ekstraksi Metrik 3D

Dokumen ini mengunci implementasi algoritma sistem pakar berbasis aturan *Forward Chaining* (Giarratano & Riley, 2005) beserta kontrak variabel fakta untuk 65 aturan pada `prisma/rules.seed.json`.

---

## 1. Siklus Inferensi: Match - Resolve - Act

Mesin inferensi harus bersifat **murni (*pure*), deterministik, dan deklaratif** (membaca array aturan JSON dari database, bukan `if-else` *hardcoded* per cacat).

### Langkah Algoritma

1. **Inisialisasi *Working Memory* (`WM`):**
   - Salin seluruh fakta awal hasil ekstraksi *parser* 3D + metadata rute (`profileCode`).
   - Inisialisasi `firedRules = new Set()`, `defects = []`, `traceLogs = []`, `cycleStep = 0`.
   - Inisialisasi penghitung `critical_defect_count = 0`, `warning_defect_count = 0`, `info_defect_count = 0`.
2. **Loop Iteratif (maksimal pengaman `MAX_CYCLES = 200`):**
   - **Tahap 1 — MATCH:**
     - Evaluasi seluruh aturan aktif (`rule.isActive === true`) yang cocok dengan rute (`rule.profileCode === null || rule.profileCode === profileCode`) dan **belum ada di `firedRules`** (strategi **Refraction**).
     - Evaluasi `rule.conditionsJson` (`logic: "AND" | "OR"` dengan daftar `clauses: [{ fact, operator, value }]`).
     - Operator wajib didukung: `==`, `!=`, `>`, `>=`, `<`, `<=`, `IN`, `NOT_IN`.
     - Kumpulkan seluruh aturan yang premisnya bernilai `true` ke dalam `conflictSet`.
     - Jika `conflictSet.length === 0`, hentikan loop (*halt*).
   - **Tahap 2 — RESOLVE (Resolusi Konflik Deterministik):**
     - Urutkan `conflictSet` berdasarkan prioritas berikut:
       1. **Salience tertinggi** (`b.salience - a.salience`)
       2. **Specificity tertinggi** (`b.conditionsJson.clauses.length - a.conditionsJson.clauses.length`) jika *salience* sama
       3. **Urutan leksikografis `ruleCode`** (`a.ruleCode.localeCompare(b.ruleCode)`) sebagai *tie-breaker* deterministik
     - Pilih aturan teratas `winner = conflictSet[0]`.
   - **Tahap 3 — ACT:**
     - Naikkan `cycleStep += 1` dan tambahkan `winner.ruleCode` ke `firedRules` (**Refraction**).
     - Suntikkan fakta baru ke `WM`: `WM[winner.actionsJson.setFact.key] = winner.actionsJson.setFact.value`.
     - Jika `winner.actionsJson.emitDefect === true`:
       - Tambahkan entri ke `defects` (`ruleCode`, `domain`, `severity`, `message`, `fixSteps: winner.recommendation`, `visualMarker`).
       - Perbarui penghitung `WM.critical_defect_count` / `WM.warning_defect_count` / `WM.info_defect_count` agar aturan agregasi Tingkat 3 (`R-DEC-01`..`R-DEC-05`) dapat mendeteksi jumlah cacat secara dinamis.
     - Jika `winner.actionsJson.setVerdict` ada (aturan Tingkat 3):
       - Tetapkan `overallStatus = winner.actionsJson.setVerdict` (berhenti setelah keputusan akhir pertama dengan *salience* tertinggi ditetapkan, misalnya `R-DEC-01` mendahului `R-DEC-02`..`R-DEC-05`).
     - **Explanation Facility:** Catat ke `traceLogs`:

       ```json
       {
         "cycleStep": 1,
         "ruleCode": "R-SCL-01",
         "conflictSet": ["R-SCL-01", "R-GEO-02"],
         "salienceUsed": 95,
         "specificityUsed": 1,
         "derivedFact": "fact:negative_scale_winding_flip = true"
       }
       ```

3. **Keluaran Mesin:**
   `{ overallStatus, fastMode, defects, traceLogs, finalWorkingMemory, processingMs }`

---

## 2. Kamus Variabel Fakta Awal (Keluaran Ekstraktor Metrik Web Worker)

Ekstraktor metrik pada `frontend/src/workers/validation.worker.js` harus memetakan berkas `.glb`/`.gltf`, `.fbx`, atau `.obj` ke objek fakta awal dengan nama kunci persis berikut agar cocok 100% dengan 65 aturan di `prisma/rules.seed.json`:

### 2.1 Sistem & Berkas

- `file_format`: `"GLB" | "GLTF" | "FBX" | "OBJ" | string`
- `file_size_mb`: `number`
- `mesh_count`: `number`
- `vertex_count`: `number`
- `triangle_count`: `number`

### 2.2 Domain Geometri & Topologi

- `nan_or_inf_vertices`: `number`
- `non_manifold_edges`: `number` (+ array indeks/koordinat segmen tepi untuk sorotan merah 3D)
- `zero_area_faces`: `number`
- `degenerate_triangles`: `number`
- `inverted_normals_ratio`: `number` (`0.0` - `1.0`)
- `ngon_count`: `number` (diekstrak dari raw `.obj` line `f` > 4 vertex atau raw FBX polygon vertex indices; `0` untuk `.glb`/`.gltf`)
- `duplicate_vertices_ratio`: `number` (`0.0` - `1.0`)
- `loose_vertices_count`: `number`
- `loose_edges_count`: `number`
- `missing_vertex_normals`: `boolean`
- `has_lod_chain`: `boolean` (deteksi nama node `LOD0`/`LOD1`/`_LOD`)
- `max_submesh_vertices`: `number`

### 2.3 Domain Skala & Transformasi

- `has_negative_scale`: `boolean` (salah satu komponen `scale.x/y/z < 0` atau determinan matriks < 0)
- `has_zero_scale_axis`: `boolean` (salah satu `Math.abs(scale) < 1e-6`)
- `unit_scale_factor`: `number` (metadata FBX `UnitScaleFactor` atau default `1.0`)
- `max_bbox_extent`: `number` (`Math.max(size.x, size.y, size.z)`)
- `source_unit_cm`: `boolean` (`true` jika metadata FBX menunjukkan cm atau profil `UE5_TO_BLENDER`)
- `up_axis`: `"+Z" | "+Y"` (metadata FBX `UpAxis` atau konvensi sumber)
- `root_rotation_x_applied`: `boolean`
- `root_rotation_x_deg`: `number`
- `unapplied_scale_nodes`: `number`
- `unapplied_rotation_nodes`: `number`
- `pivot_offset_from_origin`: `number` (jarak Euclidean titik pusat bawah *bounding box* ke `(0,0,0)`)
- `handedness_flipped_warning`: `boolean`

### 2.4 Domain Koordinat UV & Lightmap

- `uv_channel_count`: `number` (`0`, `1`, `2`, dst.)
- `uv0_has_nan_or_inf`: `boolean`
- `is_static_mesh`: `boolean` (`!is_rigged`)
- `uv2_out_of_bounds_ratio`: `number` (`0.0` - `1.0`)
- `uv2_overlap_ratio`: `number` (`0.0` - `1.0`, estimasi deteksi tumpang tindih AABB/grid segitiga UV2)
- `uv0_overlap_ratio`: `number` (`0.0` - `1.0`)
- `uv0_out_of_bounds_ratio`: `number` (`0.0` - `1.0`)

### 2.5 Domain Material PBR & Peta Normal

- `material_count`: `number`
- `unused_material_slots`: `number`
- `non_power_of_two_textures`: `number`
- `max_texture_resolution`: `number` (piksel)
- `has_normal_map`: `boolean`
- `detected_normal_convention`: `"OPENGL" | "DIRECTX" | "UNKNOWN"` (berdasarkan profil sumber & heuristik penamaan berkas seperti `_DX`, `_DirectX`, `_GL`, `_OpenGL`)
- `external_missing_textures`: `number`
- `has_mtl_reference`: `boolean` (khusus `.obj`, cek direktif `mtllib`)

### 2.6 Domain Rigging & Skinning

- `is_rigged`: `boolean`
- `unnormalized_skin_weights`: `number` (jumlah *vertex* dengan `Math.abs(sumWeights - 1.0) > 0.01`)
- `unweighted_vertices`: `number`
- `max_bone_influences_per_vertex`: `number`
- `has_armature_root_bone`: `boolean` (deteksi tulang/node root bernama `Armature`)
- `leaf_end_bones_count`: `number` (deteksi nama tulang berakhiran `_end`)
- `duplicate_bone_names`: `number`
- `has_non_uniform_bone_scale`: `boolean`
- `disconnected_ue5_mannequin_bones`: `boolean`

---

## 3. Target White-Box Unit Testing (Jest)

Suite pengujian Jest pada `backend/src/inference/*.spec.ts` wajib memverifikasi minimal 8 kelompok skenario berikut hingga lulus 100%:

1. Siklus dasar *Match-Resolve-Act* pada aset bersih -> memicu `R-DEC-05` (`PASS`).
2. Pengujian **Refraction**: aturan tidak pernah terpicu dua kali oleh fakta yang sama dan bebas *infinite loop*.
3. Pengujian **Salience**: aturan berprioritas tinggi (`R-SCL-01`, *salience* 95) selalu dieksekusi sebelum aturan prioritas lebih rendah (`R-GEO-02`, *salience* 91).
4. Pengujian **Specificity**: saat dua aturan memiliki *salience* sama (`R-UV-05` & `R-UV-06` atau kasus uji kustom), aturan dengan jumlah klausa kondisi lebih banyak menang terlebih dahulu.
5. Pengujian **Penalaran Bertingkat (Multi-Tier Chaining)**: fakta antara dari Tingkat 1 (`R-GEO-02` + `R-GEO-03` -> `R-GEO-13`; `R-RIG-05` + `R-SCL-03` -> `R-RIG-10`; `R-SCL-01` + `R-GEO-05` -> `R-SCL-12`) memicu aturan Tingkat 2 lalu mengagregasi `R-DEC-02` (`FAIL`) pada Tingkat 3.
6. Pengujian **Filter 4 Rute Bolak-Balik**: aturan `BLENDER_TO_UE5` tidak terpicu pada rute `UE5_TO_BLENDER` atau `BLENDER_TO_UNITY`, sedangkan aturan universal (`profileCode: null`) aktif di semua rute.
7. Pengujian **Pengaman Operasional**: ukuran > 100 MB memicu `R-SYS-02` -> `R-DEC-01` (`FAIL`); `triangle_count > 500.000` memicu `R-SYS-05` (`fact:high_poly_fast_mode = true`) -> `R-DEC-03` saat ada peringatan.
8. Pengujian **Explanation Facility**: `traceLogs` selalu merekam `cycleStep`, `conflictSet`, `salienceUsed`, `specificityUsed`, dan `derivedFact` secara lengkap dan berurutan.
