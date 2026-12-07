/**
 * VALMEDLS — Bilingual Diagnostic Summary & Step-by-Step Repair Guide Generator (ID | EN)
 */

import { DOMAIN_LABELS_BY_LANG } from "@/lib/i18n/translations";
import { localizeDefect } from "@/lib/i18n/ruleTranslationsEn";

export function generateOverallSummaryParagraph(session, lang = "id") {
  if (!session) return "";

  const isEn = lang === "en";
  const domainMap = DOMAIN_LABELS_BY_LANG[lang] || DOMAIN_LABELS_BY_LANG.id;
  const defects = session.defects || [];
  const traceCount = session.traceLogs?.length || 0;
  const profileName =
    session.profile?.name || session.profileCode || (isEn ? "selected route" : "rute terpilih");
  const fileName = session.fileName || (isEn ? "3D asset" : "aset 3D");
  const format = session.fileFormat || "3D";
  const locale = isEn ? "en-US" : "id-ID";
  const triFormatted = (session.triangleCount || 0).toLocaleString(locale);
  const sizeFormatted = Number(session.fileSizeMb || 0).toFixed(2);

  const criticalDefects = defects.filter((d) => d.severity === "CRITICAL");
  const warningDefects = defects.filter((d) => d.severity === "WARNING");
  const infoDefects = defects.filter((d) => d.severity === "INFO");
  const tier2Defects = defects.filter((d) => d.tier === 2);

  const affectedDomains = Array.from(
    new Set(
      defects
        .filter((d) => d.domain && d.domain !== "DECISION")
        .map((d) => domainMap[d.domain] || d.domain)
    )
  );

  const domainText =
    affectedDomains.length > 0
      ? affectedDomains.join(", ")
      : isEn
        ? "all 5 validation domains"
        : "seluruh 5 domain validasi";

  if (isEn) {
    const fastModeSentence = session.fastMode
      ? " Because polygon density exceeds 500,000 triangles, Fast Mode (R-SYS-05) was automatically activated and 3D preview was disabled to protect browser heap memory."
      : "";

    if (session.overallStatus === "PASS") {
      return `Based on VALMEDLS Forward Chaining evaluation across ${traceCount} inference cycles for route ${profileName}, ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} triangles) is rated PRODUCTION READY (PASS) with zero critical defects or warnings.${fastModeSentence} All 5 technical validation domains (Geometry, Scale & Transforms, UV & Lightmap, PBR Materials, and Rigging) conform to the target conventions (${session.profile?.unitScale ?? 1}x scale, ${session.profile?.upAxis ?? "+Z"} up-axis, ${session.profile?.normalConvention ?? "OPENGL"} normals) and are safe to import directly.`;
    }

    if (session.overallStatus === "WARNING") {
      const firstWarn = warningDefects[0]?.ruleCode
        ? ` (top priority: ${warningDefects[0].ruleCode})`
        : "";
      return `Based on VALMEDLS Forward Chaining evaluation across ${traceCount} inference cycles for route ${profileName}, ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} triangles) is rated CONDITIONAL PASS (WARNING) — zero critical defects were found, but ${warningDefects.length} warnings and ${infoDefects.length} informational notices remain in ${domainText}.${fastModeSentence} The asset is importable, though resolving the repair steps below${firstWarn} is strongly recommended to prevent shading or performance issues.`;
    }

    const chainNote =
      tier2Defects.length > 0
        ? ` The inference engine also detected ${tier2Defects.length} Tier-2 compound risks (${tier2Defects
            .map((d) => d.ruleCode)
            .join(", ")}) that can break rendering, collisions, or physics assets upon import.`
        : "";
    const topPriorities = criticalDefects
      .slice(0, 3)
      .map((d) => d.ruleCode)
      .join(", ");

    return `Based on VALMEDLS Forward Chaining evaluation across ${traceCount} inference cycles for route ${profileName}, ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} triangles) is rated NOT READY FOR IMPORT (FAIL) due to ${criticalDefects.length} critical defects, ${warningDefects.length} warnings, and ${infoDefects.length} notices across ${domainText}.${fastModeSentence}${chainNote} Before importing into ${session.profile?.targetSoftware || "the target engine"}, resolve every CRITICAL issue in priority order starting from (${topPriorities || "critical list below"}), then re-export and re-validate until PASS.`;
  }

  const fastModeSentence = session.fastMode
    ? " Karena kepadatan poligon melampaui 500.000 segitiga, sistem otomatis mengaktifkan Mode Cepat (R-SYS-05) dan menonaktifkan pratinjau 3D demi menjaga kestabilan memori peramban."
    : "";

  if (session.overallStatus === "PASS") {
    return `Berdasarkan evaluasi mesin Forward Chaining VALMEDLS melalui ${traceCount} siklus inferensi untuk rute ${profileName}, berkas ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} segitiga) dinyatakan LAYAK PRODUKSI (PASS) tanpa temuan cacat kritis maupun peringatan teknis.${fastModeSentence} Seluruh parameter pada 5 domain utama (Geometri & Topologi, Skala & Transformasi, Koordinat UV & Lightmap, Material PBR & Normal Map, serta Rigging & Skinning) telah memenuhi konvensi perangkat lunak tujuan (${session.profile?.unitScale ?? 1}x skala, sumbu ${session.profile?.upAxis ?? "+Z"}, normal ${session.profile?.normalConvention ?? "OPENGL"}), sehingga aset dapat langsung diimpor ke proyek produksi dengan aman.`;
  }

  if (session.overallStatus === "WARNING") {
    const firstWarn = warningDefects[0]?.ruleCode
      ? ` (prioritas awal: ${warningDefects[0].ruleCode})`
      : "";
    return `Berdasarkan evaluasi mesin Forward Chaining VALMEDLS melalui ${traceCount} siklus inferensi untuk rute ${profileName}, berkas ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} segitiga) dinyatakan LAYAK BERSYARAT (WARNING) karena bebas dari cacat kritis namun masih memuat ${warningDefects.length} peringatan dan ${infoDefects.length} catatan informasi pada domain ${domainText}.${fastModeSentence} Aset secara teknis tetap dapat diimpor ke perangkat lunak tujuan, tetapi sangat disarankan menindaklanjuti panduan perbaikan di bawah${firstWarn} agar tidak muncul penurunan kualitas shading, ketidaksesuaian peta normal, ataupun beban performa di tahap produksi.`;
  }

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

  return `Berdasarkan evaluasi mesin Forward Chaining VALMEDLS melalui ${traceCount} siklus inferensi untuk rute ${profileName}, berkas ${fileName} (${format}, ${sizeFormatted} MB, ${triFormatted} segitiga) dinyatakan TIDAK LAYAK IMPOR (FAIL) karena ditemukan ${criticalDefects.length} cacat kritis, ${warningDefects.length} peringatan, dan ${infoDefects.length} informasi yang tersebar pada domain ${domainText}.${fastModeSentence}${chainNote} Sebelum mengimpor aset ke ${session.profile?.targetSoftware || "software tujuan"}, selesaikan seluruh temuan berstatus CRITICAL secara berurutan dimulai dari aturan berprioritas tertinggi (${topPriorities || "daftar kritis di bawah"}), lalu ekspor ulang berkas dan lakukan validasi kembali di VALMEDLS hingga mencapai status PASS.`;
}

const RULE_GUIDES_ID = {
  "R-SCL-01": {
    impact:
      "Skala negatif (-X/-Y/-Z) membalik determinan matriks transformasi sehingga urutan winding order segitiga terbalik dan mesh terlihat transparan dari luar.",
    steps: [
      "Buka berkas sumber di Blender dalam Object Mode, lalu pilih objek mesh terdampak.",
      "Tekan Ctrl + A lalu pilih Apply -> Scale hingga nilai Scale menjadi (1.000, 1.000, 1.000).",
      "Masuk Edit Mode (Tab), tekan A, lalu tekan Shift + N (Mesh -> Normals -> Recalculate Outside).",
      "Ekspor ulang berkas ke .fbx atau .glb dengan Apply Transform aktif.",
    ],
    verify: "Aktifkan Face Orientation di Blender; pastikan seluruh sisi luar berwarna biru penuh.",
  },
  "R-GEO-02": {
    impact:
      "Tepi non-manifold (>2 bidang berbagi 1 rusuk atau bidang internal) merusak smooth shading, UV unwrapping, dan convex collision.",
    steps: [
      "Masuk Edit Mode (Tab) di Blender dan pilih mode seleksi Edge (tombol 2).",
      "Jalankan Select -> Select All by Trait -> Non Manifold.",
      "Hapus bidang internal berlebih atau jalankan Mesh -> Clean Up -> Merge by Distance.",
      "Tutup celah lubang tak disengaja memakai F (Fill) lalu uji ulang Select Non Manifold.",
    ],
    verify: "Jalankan Select Non Manifold kembali; tidak boleh ada lagi rusuk tersorot.",
  },
  "R-GEO-05": {
    impact:
      "Lebih dari 25% permukaan memiliki normal menghadap ke dalam sehingga tampak bolong akibat backface culling di game engine.",
    steps: [
      "Aktifkan Face Orientation di Blender untuk menyorot sisi merah (terbalik).",
      "Masuk Edit Mode (Tab), tekan A untuk memilih seluruh permukaan.",
      "Tekan Shift + N (Recalculate Outside), atau pilih bidang tersisa lalu Alt + N -> Flip.",
    ],
    verify: "Periksa dengan Face Orientation di Viewport 3D VALMEDLS hingga seluruh sisi luar biru.",
  },
};

const RULE_GUIDES_EN = {
  "R-SCL-01": {
    impact:
      "Negative scale (-X/-Y/-Z) flips the transform determinant, reversing triangle winding order so surfaces render inside-out in game engines.",
    steps: [
      "Open the source file in Blender Object Mode and select the affected mesh.",
      "Press Ctrl + A -> Apply -> Scale until Scale reads (1.000, 1.000, 1.000).",
      "Enter Edit Mode (Tab), press A to select all, then press Shift + N (Recalculate Outside).",
      "Re-export to .fbx or .glb with Apply Transform enabled.",
    ],
    verify: "Enable Face Orientation in Blender or VALMEDLS Viewport; all outward surfaces must be solid blue.",
  },
  "R-GEO-02": {
    impact:
      "Non-manifold edges (>2 faces sharing one edge or internal geometry) break smooth shading, UV unwrapping, and automatic collision hulls.",
    steps: [
      "Enter Edit Mode (Tab) in Blender and switch to Edge Select mode (2).",
      "Run Select -> Select All by Trait -> Non Manifold.",
      "Remove stray internal faces or run Mesh -> Clean Up -> Merge by Distance.",
      "Fill unintended open holes with F (Fill) and re-run Select Non Manifold.",
    ],
    verify: "Re-run Select Non Manifold in Blender; zero edges should be selected.",
  },
  "R-GEO-05": {
    impact:
      "More than 25% of faces have inward-pointing normals and will vanish under engine backface culling.",
    steps: [
      "Enable Face Orientation overlay in Blender to spot red (inverted) faces.",
      "Enter Edit Mode (Tab) and press A to select all polygons.",
      "Press Shift + N (Recalculate Outside); flip any remaining red faces via Alt + N -> Flip.",
    ],
    verify: "Check Face Orientation in the VALMEDLS 3D Viewport until all outward surfaces are blue.",
  },
};

const DOMAIN_FALLBACK_IMPACT = {
  id: {
    SYSTEM:
      "Pelanggaran batas sistem dapat menyebabkan berkas gagal diproses atau membuat memori peramban tidak stabil.",
    GEOMETRY:
      "Anomali geometri dan topologi berisiko memicu artefak shading, salah triangulasi, serta kerusakan collision mesh.",
    SCALE:
      "Ketidaksesuaian skala, pivot, atau sumbu menyebabkan objek terlalu besar/kecil atau menghadap arah keliru.",
    UV: "Masalah koordinat UV menyebabkan tekstur pecah atau memunculkan bercak hitam pada lightmap baking.",
    MATERIAL:
      "Ketidaksesuaian material, resolusi tekstur, atau normal map menurunkan efisiensi VRAM dan mengacaukan cahaya PBR.",
    RIGGING:
      "Kesalahan bobot skinning atau tulang menyebabkan deformasi karakter rusak dan mengganggu animasi/root motion.",
  },
  en: {
    SYSTEM:
      "System limit violations can cause import rejection or destabilize browser heap memory.",
    GEOMETRY:
      "Geometry and topology defects risk shading artifacts, triangulation errors, and broken collision hulls.",
    SCALE:
      "Scale, pivot, or axis mismatches cause oversized/tiny imports or rotated orientations in the target engine.",
    UV: "UV mapping defects cause stretched textures or dark artifacts during lightmap baking.",
    MATERIAL:
      "Material, texture resolution, or normal convention mismatches increase VRAM pressure and invert PBR lighting relief.",
    RIGGING:
      "Skinning weight or skeleton defects distort character deformations and break animation/root motion.",
  },
};

export function getDetailedRepairGuide(defect, profile, lang = "id") {
  const isEn = lang === "en";
  const loc = localizeDefect(defect, lang);
  const customMap = isEn ? RULE_GUIDES_EN : RULE_GUIDES_ID;
  if (customMap[loc.ruleCode]) return customMap[loc.ruleCode];

  const domainLabels = DOMAIN_LABELS_BY_LANG[lang] || DOMAIN_LABELS_BY_LANG.id;
  const impacts = DOMAIN_FALLBACK_IMPACT[lang] || DOMAIN_FALLBACK_IMPACT.id;
  const source = profile?.sourceSoftware || (isEn ? "source DCC (Blender)" : "aplikasi sumber (Blender)");
  const target = profile?.targetSoftware || (isEn ? "target engine" : "engine tujuan");

  if (isEn) {
    return {
      impact:
        impacts[loc.domain] ||
        "This finding may cause technical compatibility issues during cross-software asset exchange.",
      steps: [
        `Open the source asset in ${source} and inspect elements under the ${domainLabels[loc.domain] || loc.domain} domain (${loc.ruleCode}).`,
        loc.fixSteps || "Apply technical corrections matching the target exchange conventions.",
        `Re-export to .glb/.fbx/.obj and re-validate in VALMEDLS before importing into ${target}.`,
      ],
      verify: `Confirm that rule ${loc.ruleCode} no longer triggers on re-validation in VALMEDLS.`,
    };
  }

  return {
    impact:
      impacts[loc.domain] ||
      "Temuan ini berpotensi mengganggu kompatibilitas teknis saat aset dipindahkan lintas perangkat lunak.",
    steps: [
      `Buka berkas sumber di ${source} dan inspeksi elemen terkait domain ${domainLabels[loc.domain] || loc.domain} (${loc.ruleCode}).`,
      loc.fixSteps || "Terapkan koreksi teknis sesuai spesifikasi standar pertukaran 3D.",
      `Ekspor ulang aset ke format .glb/.fbx/.obj dan verifikasi kembali di VALMEDLS sebelum impor ke ${target}.`,
    ],
    verify: `Pastikan temuan ${loc.ruleCode} tidak lagi muncul pada hasil validasi ulang VALMEDLS.`,
  };
}
