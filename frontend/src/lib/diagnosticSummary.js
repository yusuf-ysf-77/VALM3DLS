/**
 * VALMEDLS — Diagnostic Summary & Step-by-Step Repair Guide Generator
 * Produces:
 * 1) A comprehensive 1-paragraph Indonesian executive summary for any validation session.
 * 2) Clear, structured multi-step technical repair guidance per defect (Impact, Numbered Steps, Verification).
 */

import { DOMAIN_LABELS } from "@/mock/mockData";

/**
 * Generates a cohesive 1-paragraph overall explanation covering asset profile,
 * Forward Chaining verdict, affected domains, operational safeguards, and prioritized next action.
 */
export function generateOverallSummaryParagraph(session) {
  if (!session) return "";

  const defects = session.defects || [];
  const traceCount = session.traceLogs?.length || 0;
  const profileName = session.profile?.name || session.profileCode || "rute terpilih";
  const fileName = session.fileName || "aset 3D";
  const format = session.fileFormat || "3D";
  const triFormatted = (session.triangleCount || 0).toLocaleString("id-ID");
  const sizeFormatted = Number(session.fileSizeMb || 0).toFixed(2);

  const criticalDefects = defects.filter((d) => d.severity === "CRITICAL");
  const warningDefects = defects.filter((d) => d.severity === "WARNING");
  const infoDefects = defects.filter((d) => d.severity === "INFO");
  const tier2Defects = defects.filter((d) => d.tier === 2);

  const affectedDomains = Array.from(
    new Set(
      defects
        .filter((d) => d.domain && d.domain !== "DECISION")
        .map((d) => DOMAIN_LABELS[d.domain] || d.domain)
    )
  );

  const domainText =
    affectedDomains.length > 0
      ? affectedDomains.join(", ")
      : "seluruh 5 domain validasi";

  const fastModeSentence = session.fastMode
    ? ` Karena kepadatan poligon melampaui 500.000 segitiga, sistem otomatis mengaktifkan Mode Cepat (R-SYS-05) dan menonaktifkan pratinjau 3D demi menjaga kestabilan memori peramban.`
    : "";

  if (session.overallStatus === "PASS") {
    return (
      `Berdasarkan evaluasi mesin Forward Chaining VALMEDLS melalui ${traceCount} siklus inferensi untuk rute ${profileName}, berkas ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} segitiga) dinyatakan LAYAK PRODUKSI (PASS) tanpa temuan cacat kritis maupun peringatan teknis.${fastModeSentence} Seluruh parameter pada 5 domain utama (Geometri & Topologi, Skala & Transformasi, Koordinat UV & Lightmap, Material PBR & Normal Map, serta Rigging & Skinning) telah memenuhi konvensi perangkat lunak tujuan (${session.profile?.unitScale ?? 1}x skala, sumbu ${session.profile?.upAxis ?? "+Z"}, normal ${session.profile?.normalConvention ?? "OPENGL"}), sehingga aset dapat langsung diimpor ke proyek produksi dengan aman.`
    );
  }

  if (session.overallStatus === "WARNING") {
    const firstWarn = warningDefects[0]?.ruleCode ? ` (prioritas awal: ${warningDefects[0].ruleCode})` : "";
    return (
      `Berdasarkan evaluasi mesin Forward Chaining VALMEDLS melalui ${traceCount} siklus inferensi untuk rute ${profileName}, berkas ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} segitiga) dinyatakan LAYAK BERSYARAT (WARNING) karena bebas dari cacat kritis namun masih memuat ${warningDefects.length} peringatan dan ${infoDefects.length} catatan informasi pada domain ${domainText}.${fastModeSentence} Aset secara teknis tetap dapat diimpor ke perangkat lunak tujuan, tetapi sangat disarankan menindaklanjuti panduan perbaikan di bawah${firstWarn} agar tidak muncul penurunan kualitas shading, ketidaksesuaian peta normal, ataupun beban performa di tahap produksi.`
    );
  }

  // FAIL verdict
  const chainNote =
    tier2Defects.length > 0
      ? ` Mesin inferensi juga mendeteksi ${tier2Defects.length} risiko gabungan Tingkat 2 (${tier2Defects
          .map((d) => d.ruleCode)
          .join(", ")}) yang dapat memicu kegagalan rendering, collision, atau physics asset saat diimpor.`
      : "";

  const topPriorities = criticalDefects
    .slice(0, 3)
    .map((d) => d.ruleCode)
    .join(", ");

  return (
    `Berdasarkan evaluasi mesin Forward Chaining VALMEDLS melalui ${traceCount} siklus inferensi untuk rute ${profileName}, berkas ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} segitiga) dinyatakan TIDAK LAYAK IMPOR (FAIL) karena ditemukan ${criticalDefects.length} cacat kritis, ${warningDefects.length} peringatan, dan ${infoDefects.length} informasi yang tersebar pada domain ${domainText}.${fastModeSentence}${chainNote} Sebelum mengimpor aset ke ${session.profile?.targetSoftware || "software tujuan"}, selesaikan seluruh temuan berstatus CRITICAL secara berurutan dimulai dari aturan berprioritas tertinggi (${topPriorities || "daftar kritis di bawah"}), lalu ekspor ulang berkas dan lakukan validasi kembali di VALMEDLS hingga mencapai status PASS.`
  );
}

/**
 * Specific structured repair details for high-impact rules, with smart fallback
 * for all 65 rules so EVERY defect has clear Impact + Numbered Steps + Verification.
 */
const RULE_GUIDES = {
  "R-SCL-01": {
    impact:
      "Skala negatif (-X/-Y/-Z) membalik determinan matriks transformasi sehingga arah urutan titik segitiga (winding order) terbalik dan permukaan mesh terlihat transparan dari luar di game engine.",
    steps: [
      "Buka berkas sumber di Blender dalam Object Mode, lalu pilih objek mesh yang terdampak.",
      "Tekan Ctrl + A lalu pilih Apply -> Scale hingga seluruh nilai Scale di panel Transform (N) berubah menjadi (1.000, 1.000, 1.000).",
      "Masuk ke Edit Mode (Tab), tekan A untuk memilih seluruh permukaan, lalu tekan Shift + N (Mesh -> Normals -> Recalculate Outside).",
      "Ekspor ulang berkas ke format .fbx atau .glb dengan opsi Apply Transform aktif.",
    ],
    verify:
      "Aktifkan Viewport Overlays -> Face Orientation di Blender; pastikan seluruh sisi luar objek berwarna biru penuh (bukan merah).",
  },
  "R-SCL-03": {
    impact:
      "Unreal Engine 5 bekerja dalam satuan sentimeter (1 unit = 1 cm), sedangkan Blender memakai meter (1 unit = 1 m). Tanpa penyesuaian skala 100x, objek tampil 100 kali lebih kecil di UE5 dan merusak simulasi physics/collision.",
    steps: [
      "Di Blender, buka tab Scene Properties -> Units -> atur Unit System ke Metric dan Unit Scale ke 0.01 (Centimeters).",
      "Skalakan ulang objek agar dimensi fisiknya akurat dalam sentimeter, lalu tekan Ctrl + A -> Apply -> All Transforms.",
      "Saat mengekspor FBX (File -> Export -> FBX), pastikan Transform Scale = 1.00 dan Apply Scalings = FBX All.",
    ],
    verify:
      "Periksa panel Dimensions (N) di Blender sebelum ekspor, pastikan dimensi X/Y/Z sesuai ukuran riil objek dalam sentimeter.",
  },
  "R-SCL-05": {
    impact:
      "Aset dari Unreal Engine 5 bersatuan sentimeter akan membesar 100 kali lipat saat masuk ke ruang meter Blender, mengganggu kamera clipping dan pengeditan proporsional.",
    steps: [
      "Saat mengimpor berkas FBX dari UE5 di Blender (File -> Import -> FBX), atur parameter Transform -> Scale menjadi 0.01.",
      "Setelah objek masuk ke adegan Blender, pilih seluruh objek/armature terkait lalu tekan Ctrl + A -> Apply -> Scale.",
      "Simpan atau ekspor ulang aset setelah dimensi meter terverifikasi wajar.",
    ],
    verify:
      "Pastikan tinggi objek (misal karakter manusia) berada di kisaran ~1.7–1.8 meter di panel Dimensions Blender.",
  },
  "R-SCL-06": {
    impact:
      "Blender memakai sumbu atas +Z sedangkan Unity memakai +Y. Tanpa Apply Transform saat ekspor, objek masuk ke Unity dengan rotasi sisa -90° pada sumbu X yang mengacaukan skrip gerak dan orientasi prefab.",
    steps: [
      "Pastikan objek di Blender menghadap ke arah depan (-Y Forward) dan memiliki rotasi bersih (0, 0, 0) via Ctrl + A -> Apply Rotation.",
      "Pada jendela File -> Export -> FBX, atur Forward = -Z Forward, Up = Y Up, dan centang opsi Apply Transform.",
      "Alternatif: ekspor ke format .glb/.gltf karena spesifikasi glTF 2.0 otomatis mengonversi ke konvensi +Y Up standar.",
    ],
    verify:
      "Setelah impor ke Unity, cek komponen Transform pada Hierarchy; pastikan nilai Rotation tepat (0, 0, 0).",
  },
  "R-GEO-02": {
    impact:
      "Tepi non-manifold (rusuk yang terhubung ke lebih dari 2 bidang, permukaan internal tersembunyi, atau lubang mikro) merusak kalkulasi smooth shading, gagal saat UV unwrapping, dan membuat convex collision rusak.",
    steps: [
      "Buka objek di Blender dan masuk ke Edit Mode (Tab), lalu pilih mode seleksi Edge (tombol 2).",
      "Pastikan tidak ada elemen terpilih (Alt + A), lalu klik menu Select -> Select All by Trait -> Non Manifold.",
      "Hapus bidang internal berlebih atau satukan titik bertumpuk lewat Mesh -> Clean Up -> Merge by Distance (M -> By Distance).",
      "Tutup celah lubang yang tidak disengaja memakai tombol F (Fill) atau Grid Fill, lalu periksa kembali dengan Select Non Manifold.",
    ],
    verify:
      "Jalankan ulang Select -> Select All by Trait -> Non Manifold di Blender; tidak boleh ada lagi rusuk yang tersorot.",
  },
  "R-GEO-03": {
    impact:
      "Bidang dengan luas nol (zero-area faces) memiliki vektor normal tak terdefinisi (NaN), memicu artefak bercak hitam pada pencahayaan PBR serta peringatan saat pembuatan LOD.",
    steps: [
      "Masuk ke Edit Mode (Tab) di Blender dan pilih seluruh geometri dengan tombol A.",
      "Jalankan Mesh -> Clean Up -> Degenerate Dissolve.",
      "Pada kotak pengaturan kiri bawah, naikkan sedikit Merge Distance (misalnya 0.0001 m) bila masih ada segitiga kolaps.",
    ],
    verify:
      "Aktifkan add-on bawaan 3D-Print Toolbox (Check All -> Zero Faces) di Blender dan pastikan nilainya 0.",
  },
  "R-GEO-05": {
    impact:
      "Lebih dari 25% bidang menghadap ke dalam (inverted normals). Game engine secara default mengaktifkan backface culling sehingga permukaan terbalik akan hilang/bolong saat dirender.",
    steps: [
      "Buka objek di Blender dan aktifkan Viewport Overlays -> centang Face Orientation untuk melihat bidang berwarna merah (terbalik).",
      "Masuk ke Edit Mode (Tab) dan tekan A untuk memilih seluruh poligon.",
      "Tekan Shift + N (Mesh -> Normals -> Recalculate Outside). Untuk bidang spesifik yang masih merah, pilih bidang tersebut lalu tekan Alt + N -> Flip.",
    ],
    verify:
      "Gunakan tombol 'Sorot Normal Terbalik di 3D' di VALMEDLS atau Face Orientation di Blender; seluruh permukaan luar harus seragam biru.",
  },
  "R-GEO-13": {
    impact:
      "Penalaran berantai Tingkat 2: gabungan tepi non-manifold dan bidang luas nol hampir pasti menggagalkan generasi otomatis Collision Hull maupun rantai LOD/Nanite di game engine.",
    steps: [
      "Selesaikan terlebih dahulu cacat sumber R-GEO-02 (hapus tepi non-manifold & bidang internal).",
      "Lanjutkan dengan menyelesaikan R-GEO-03 (Mesh -> Clean Up -> Degenerate Dissolve).",
      "Jalankan Recalculate Outside (Shift + N) dan uji ekspor ulang ke format pertukaran.",
    ],
    verify:
      "Unggah ulang berkas hasil perbaikan ke VALMEDLS; aturan R-GEO-02, R-GEO-03, dan R-GEO-13 harus hilang bersamaan.",
  },
  "R-SCL-12": {
    impact:
      "Penalaran berantai Tingkat 2: kombinasi skala negatif dan normal terbalik memastikan mesh dirender terbalik total (inside-out) di Unreal Engine 5 maupun Unity.",
    steps: [
      "Wajib perbaiki skala terlebih dahulu: di Object Mode tekan Ctrl + A -> Apply Scale agar semua sumbu skala positif (+1, +1, +1).",
      "Baru setelah skala dibekukan, masuk Edit Mode (Tab), tekan A, lalu jalankan Shift + N (Recalculate Outside).",
      "Jangan membalik urutan langkah ini, karena Apply Scale pada nilai negatif akan kembali membalik normal.",
    ],
    verify:
      "Pastikan Scale = (1, 1, 1) di Transform panel dan Face Orientation berwarna biru di seluruh sisi luar.",
  },
  "R-UV-03": {
    impact:
      "Static Mesh di Unreal Engine 5 memerlukan kanal UV kedua (UV1) bebas tumpang tindih untuk menyimpan data baked lighting/shadow (Lightmap). Tanpa UV1, pencahayaan statis akan bocor atau berbintik hitam.",
    steps: [
      "Di Blender, buka panel Object Data Properties (ikon segitiga hijau) -> bagian UV Maps.",
      "Klik tombol '+' untuk menambah kanal UV kedua (beri nama misal LightmapUV).",
      "Masuk ke Edit Mode (Tab), tekan A, buka UV -> Lightmap Pack (atau Smart UV Project) dengan Island Margin minimal 0.02.",
      "Alternatif di UE5: centang Generate Lightmap UVs pada dialog Static Mesh Import Options.",
    ],
    verify:
      "Buka UV Editor untuk kanal UV kedua dan pastikan tidak ada pulau UV yang keluar dari kotak [0, 1] atau saling bertumpuk.",
  },
  "R-MAT-05": {
    impact:
      "Blender menghasilkan normal map berstandar OpenGL (+Y hijau ke atas), sementara Unreal Engine 5 memakai DirectX (-Y hijau ke bawah). Akibatnya lekukan/relief tekstur terlihat cekung terbalik terhadap arah cahaya.",
    steps: [
      "Cara tercepat di UE5: buka aset Normal Map Texture di Content Browser -> cari bagian Texture -> centang opsi Flip Green Channel -> simpan (Ctrl + S).",
      "Atau dari sisi sumber (Substance Painter / Blender): ekspor peta normal dengan preset DirectX (-Y) sebelum mengemas aset.",
    ],
    verify:
      "Amati arah bayangan detail baut/ukiran di viewport UE5 saat cahaya diarahkan dari atas — bagian atas tonjolan harus menerima cahaya.",
  },
  "R-RIG-01": {
    impact:
      "Total bobot skinning per vertex yang tidak sama dengan 1.0 menyebabkan bagian mesh tertarik secara tidak wajar, melar, atau menyusut ketika tulang digerakkan.",
    steps: [
      "Pilih mesh karakter di Blender lalu masuk ke Weight Paint Mode.",
      "Buka menu Weights -> Normalize All.",
      "Pada panel opsi di kiri bawah, pastikan Subset = Deform Pose Bones dan hilangkan centang Lock Active bila perlu agar seluruh grup tulang ternormalisasi sempurna.",
    ],
    verify:
      "Gerakkan beberapa tulang utama di Pose Mode untuk memastikan tidak ada vertex yang tertinggal atau terdistorsi.",
  },
  "R-RIG-03": {
    impact:
      "SkinnedMeshRenderer Unity secara baku membatasi maksimal 4 tulang per vertex. Vertex dengan >4 pengaruh akan dipangkas paksa oleh Unity tanpa re-normalisasi optimal sehingga sendi karakter patah saat animasi.",
    steps: [
      "Pilih mesh karakter di Blender lalu masuk ke Weight Paint Mode.",
      "Buka menu Weights -> Limit Total -> atur parameter Limit tepat ke angka 4.",
      "Segera jalankan Weights -> Normalize All setelahnya agar total 4 bobot tersisa kembali tepat berjumlah 1.0.",
    ],
    verify:
      "Ekspor ulang FBX karakter dan validasi kembali di VALMEDLS pada rute BLENDER_TO_UNITY hingga R-RIG-03 hilang.",
  },
  "R-RIG-06": {
    impact:
      "Blender secara default menambahkan tulang ujung semu berakhiran '_end' pada setiap ujung rantai tulang saat ekspor FBX, yang memperbanyak jumlah bone tidak perlu dan mengacaukan retargeting animasi.",
    steps: [
      "Di Blender, buka File -> Export -> FBX (.fbx).",
      "Perluas panel Armature di sisi kanan jendela ekspor.",
      "Hilangkan centang pada opsi Add Leaf Bones, lalu ekspor ulang berkas.",
    ],
    verify:
      "Periksa hierarki skeleton hasil ekspor; pastikan tidak ada lagi node tulang berakhiran '_end'.",
  },
  "R-SYS-03": {
    impact:
      "Ukuran berkas antara 50–100 MB mendekati batas aman pengolahan memori peramban dan memperlambat waktu muat proyek lintas tim.",
    steps: [
      "Kompresi tekstur yang tertanam ke resolusi optimal (1024–2048 px) dengan format efisien (PNG terkompresi / WebP / JPEG untuk albedo).",
      "Hapus objek cadangan, kamera, lampu, dan material tidak terpakai sebelum ekspor (File -> Clean Up -> Unused Data-Blocks).",
    ],
    verify:
      "Periksa ukuran berkas akhir di File Explorer agar idealnya berada di bawah 50 MB.",
  },
  "R-SYS-05": {
    impact:
      "Kepadatan geometri melampaui 500.000 segitiga berisiko membebani memori heap V8 peramban dan menurunkan frame rate pada game engine real-time.",
    steps: [
      "Tambahkan modifier Decimate (mode Collapse) di Blender atau lakukan Retopology untuk menurunkan jumlah segitiga ke anggaran real-time.",
      "Pindahkan detail mikro permukaan dari high-poly mesh ke Normal Map melalui proses Texture Baking.",
      "Jika memang aset sinematik khusus UE5, pertimbangkan mengaktifkan Nanite saat impor ke Unreal Engine 5.",
    ],
    verify:
      "Aktifkan Statistics overlay di Blender untuk memastikan jumlah Triangles berada di bawah target anggaran proyek.",
  },
};

const DOMAIN_FALLBACK_IMPACT = {
  SYSTEM:
    "Pelanggaran batas sistem dapat menyebabkan berkas gagal diproses, ditolak oleh importer, atau membuat memori peramban tidak stabil.",
  GEOMETRY:
    "Anomali geometri dan topologi berisiko memicu artefak shading, kegagalan triangulasi, serta kerusakan collision mesh pada engine tujuan.",
  SCALE:
    "Ketidaksesuaian skala, pivot, atau orientasi sumbu menyebabkan objek tampil terlalu besar/kecil atau menghadap arah yang keliru setelah impor.",
  UV:
    "Masalah koordinat UV menyebabkan tekstur tertarik/pecah atau memunculkan bercak bayangan gelap saat proses lightmap baking.",
  MATERIAL:
    "Ketidaksesuaian slot material, resolusi tekstur, atau konvensi normal map menurunkan efisiensi VRAM/draw call dan mengacaukan pantulan cahaya PBR.",
  RIGGING:
    "Kesalahan bobot skinning atau struktur tulang menyebabkan deformasi karakter rusak dan mengganggu pemetaan animasi/root motion.",
};

/**
 * Returns rich structured repair instructions for any defect card.
 */
export function getDetailedRepairGuide(defect, profile) {
  const custom = RULE_GUIDES[defect.ruleCode];
  if (custom) return custom;

  const source = profile?.sourceSoftware || "aplikasi sumber (Blender)";
  const target = profile?.targetSoftware || "engine tujuan";
  const baseSteps = (defect.fixSteps || "")
    .split(/(?:\.\s+|\s+lalu\s+|\s+atau\s+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);

  const steps =
    baseSteps.length >= 2
      ? [
          `Buka aset sumber pada ${source} dan periksa elemen yang ditandai pada domain ${DOMAIN_LABELS[defect.domain] || defect.domain}.`,
          ...baseSteps.map((s) => (s.endsWith(".") ? s : `${s}.`)),
          `Ekspor ulang aset sesuai standar rute ${profile?.name || target}, lalu jalankan validasi ulang di VALMEDLS.`,
        ]
      : [
          `Buka berkas sumber di ${source} dan inspeksi komponen terkait aturan ${defect.ruleCode}.`,
          defect.fixSteps || "Terapkan koreksi teknis sesuai spesifikasi standar pertukaran 3D.",
          `Ekspor ulang aset ke format .glb/.fbx/.obj dan verifikasi ulang di VALMEDLS agar siap diimpor ke ${target}.`,
        ];

  return {
    impact:
      DOMAIN_FALLBACK_IMPACT[defect.domain] ||
      "Temuan ini berpotensi mengganggu kompatibilitas teknis saat aset dipindahkan lintas perangkat lunak.",
    steps,
    verify: `Pastikan temuan ${defect.ruleCode} tidak lagi muncul pada hasil validasi ulang VALMEDLS.`,
  };
}
