"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DOMAIN_LABELS, RULE_DOMAINS, SOFTWARE_PROFILES } from "@/mock/mockData";
import { useStoredRules } from "@/lib/storage";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import DossierBarcode from "@/components/common/DossierBarcode";
import DossierSelect from "@/components/common/DossierSelect";
import { ButtonArrow, CornerArrowMark, CrosshairMark } from "@/components/common/DossierMarks";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";

const VALIDATION_STEPS = [
  {
    step: "01",
    tag: "ROUTING GATE",
    title: "Pilih 1 dari 4 Rute Bolak-Balik",
    desc: "Tentukan arah perpindahan aset antara Blender ↔ Unreal Engine 5 atau Blender ↔ Unity. Sistem otomatis mengunci profil target: skala unit (100x / 0.01x / 1x), sumbu atas (+Z / +Y), handedness (LH / RH), dan konvensi kanal hijau normal map (DirectX -Y / OpenGL +Y).",
    badge: "4 RUTE TERKUNCI",
  },
  {
    step: "02",
    tag: "UPLOAD & EKSTRAKSI",
    title: "Unggah Berkas 3D & Ekstraksi Fakta",
    desc: "Unggah berkas format pertukaran standar (.glb, .gltf, .fbx, .obj) hingga 100 MB. Format proyek tertutup (.blend, .uasset, .unitypackage) ditolak otomatis oleh aturan R-SYS-01. Mesin membaca metrik topologi, skala, UV, material PBR, dan rigging menjadi fakta awal pada Working Memory.",
    badge: ".GLB · .FBX · .OBJ",
  },
  {
    step: "03",
    tag: "MESIN PAKAR FC-65",
    title: "Inferensi Forward Chaining 3 Tingkat",
    desc: "Mesin menjalankan siklus Match → Resolve → Act secara berulang tanpa hardcode if-else. 55 aturan Tier 1 mendeteksi anomali fakta awal, 5 aturan Tier 2 menalar risiko gabungan berantai, dan 5 aturan Tier 3 menetapkan keputusan final PASS, WARNING, atau FAIL lengkap dengan Inference Trace Log.",
    badge: "55 T1 · 5 T2 · 5 T3",
  },
  {
    step: "04",
    tag: "DIAGNOSTIK & EKSPOR",
    title: "Inspeksi 3D, Panduan Perbaikan & Laporan",
    desc: "Sorot lokasi tepi Non-Manifold, Normal Terbalik, atau Bounding Box Skala langsung di viewport Three.js. Untuk aset >500.000 segitiga, Mode Cepat (R-SYS-05) aktif otomatis demi stabilitas memori. Ikuti tabel langkah perbaikan terurut lalu ekspor laporan JSON/PDF.",
    badge: "EXPLANATION FACILITY",
  },
];

const INFERENCE_MECHANISMS = [
  {
    code: "MATCH",
    title: "Pencocokan Premis JSONB",
    desc: "Membandingkan fakta aktif pada Working Memory terhadap seluruh klausa kondisi (AND / OR, operator >, <, ==, IN, NOT_IN) dari 65 aturan yang berlaku untuk rute terpilih maupun aturan universal.",
  },
  {
    code: "RESOLVE",
    title: "Salience & Specificity",
    desc: "Saat lebih dari satu aturan cocok dalam satu siklus (Conflict Set), mesin memilih aturan dengan bobot prioritas Salience tertinggi (1–100); jika seri, aturan dengan jumlah klausa premis (Specificity) terbanyak dieksekusi lebih dahulu.",
  },
  {
    code: "ACT",
    title: "Refraction & Fakta Baru",
    desc: "Aturan terpilih menembak (fire), menyisipkan fakta turunan ke Working Memory untuk memicu aturan Tier 2/Tier 3, mencatat temuan + panduan perbaikan, dan dikunci lewat Refraction agar tidak pernah tereksekusi ulang (zero infinite loop).",
  },
];

const TIER_CARDS = [
  {
    tier: "TIER 01",
    count: "55",
    title: "Aturan Fakta Awal (6 Domain)",
    color: "text-[#c7ff2e]",
    border: "border-t-[#c7ff2e]",
    desc: "Memeriksa integritas berkas sistem (R-SYS), topologi geometri & non-manifold (R-GEO), konversi skala & sumbu (R-SCL), kanal UV & lightmap (R-UV), material PBR & normal map (R-MAT), serta rigging tulang & bobot skinning (R-RIG).",
  },
  {
    tier: "TIER 02",
    count: "05",
    title: "Aturan Fakta Antara Berantai",
    color: "text-[#fcd34d]",
    border: "border-t-[#f59e0b]",
    desc: "Menerima fakta hasil tembakan Tier 1 untuk mendeteksi risiko majemuk (compound risk) — misalnya gabungan skala negatif + normal terbalik atau topologi non-manifold + UV overlap yang memicu kegagalan physics/collision di game engine.",
  },
  {
    tier: "TIER 03",
    count: "05",
    title: "Aturan Agregasi Keputusan Akhir",
    color: "text-[#6ee7b7]",
    border: "border-t-[#10b981]",
    desc: "Mengagregasi akumulasi fakta dan tingkat keparahan (CRITICAL, WARNING, INFO) untuk menyimpulkan status kelayakan final aset: PASS (Layak Produksi), WARNING (Layak Bersyarat), atau FAIL (Tidak Layak Impor).",
  },
];

export default function RulesGuideView() {
  const rules = useStoredRules();
  const pageRef = useRef(null);

  const [domainFilter, setDomainFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [routeFilter, setRouteFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  useWorkspaceAnimations(pageRef, "rules-guide");

  const stats = useMemo(() => {
    const t1 = rules.filter((r) => r.tier === 1).length;
    const t2 = rules.filter((r) => r.tier === 2).length;
    const t3 = rules.filter((r) => r.tier === 3).length;
    const active = rules.filter((r) => r.isActive).length;
    return { total: rules.length, active, t1, t2, t3 };
  }, [rules]);

  const domainCounts = useMemo(() => {
    const map = {};
    for (const d of RULE_DOMAINS) map[d] = 0;
    for (const r of rules) {
      if (map[r.domain] !== undefined) map[r.domain] += 1;
    }
    return map;
  }, [rules]);

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      if (domainFilter !== "ALL" && r.domain !== domainFilter) return false;
      if (tierFilter !== "ALL" && String(r.tier) !== tierFilter) return false;
      if (routeFilter === "UNIVERSAL" && r.profileCode !== null) return false;
      if (routeFilter !== "ALL" && routeFilter !== "UNIVERSAL" && r.profileCode !== routeFilter) {
        return false;
      }
      if (
        q &&
        !(r.ruleCode || "").toLowerCase().includes(q) &&
        !(r.name || "").toLowerCase().includes(q) &&
        !(r.recommendation || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rules, domainFilter, tierFilter, routeFilter, search]);

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — 3-Tone Industrial Dossier Guide Masthead */}
        <header data-scroll-reveal className="dossier-frame grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-row items-center justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a] lg:col-span-2 lg:flex-col lg:items-start lg:border-b-0 lg:border-r">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                SECTOR // 04
              </span>
              <span className="font-display mt-1 block text-5xl font-extrabold leading-none">
                FC65
              </span>
            </div>
            <div className="text-right font-mono text-[10px] font-bold uppercase leading-snug lg:text-left">
              <span className="block">{stats.total} ATURAN PAKAR</span>
              <span className="block opacity-75">PANDUAN PUBLIK</span>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-6">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f7780]">
              <span>DOKUMENTASI METODOLOGI {"//"} FORWARD CHAINING</span>
              <CrosshairMark size={22} className="text-[#c7ff2e]" />
            </div>

            <div className="my-4">
              <h1
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] text-[#f7f7f1] sm:text-6xl"
              >
                <span className="block">PANDUAN INSPEKSI</span>
                <span className="mt-1 block text-[#c7ff2e]">65 ATURAN VALIDASI</span>
              </h1>
            </div>

            <p
              data-text-words
              className="border-t border-[#c9d0d6]/16 pt-3 text-xs leading-relaxed text-[#c9d0d6]"
            >
              Pelajari cara kerja sistem pakar Forward Chaining VALMEDLS dari pemilihan 4 rute
              bolak-balik hingga pelacakan akar cacat 3D secara transparan tanpa black box.
            </p>
          </div>

          <div className="flex flex-col justify-between border-t border-[#c9d0d6]/20 bg-[#f7f7f1] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>KNOWLEDGE GUIDE // READ-ONLY</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-4">
              <DossierBarcode className="h-10 w-full" color="#0a0a0a" />
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] font-bold text-[#0a0a0a]/75">
                <span>55 T1 · 05 T2 · 05 T3</span>
                <span>04 PIPELINE</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#0a0a0a]/15 pt-3">
              <span className="font-mono text-[10px] font-bold uppercase">SIAP PRAKTIK</span>
              <Link
                href="/validate"
                className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
              >
                <span>Buka Validasi</span>
                <ButtonArrow size={17} />
              </Link>
            </div>
          </div>
        </header>

        {/* ROW 2 — Cara Validasi Aset 3D (4 Langkah Terstruktur) */}
        <section data-scroll-reveal className="dossier-frame p-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#c9d0d6]/16 pb-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
                01 // CARA MENGGUNAKAN SISTEM VALIDASI
              </p>
              <h2
                data-text-chars
                className="font-display mt-1 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1] sm:text-4xl"
              >
                Alur Validasi 4 Langkah Berbasis Forward Chaining
              </h2>
            </div>
            <CrosshairMark size={22} className="text-[#c7ff2e]" />
          </div>

          <div
            data-scroll-stagger
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            {VALIDATION_STEPS.map((item) => (
              <article
                key={item.step}
                data-scroll-item
                className="glass-surface flex flex-col justify-between border border-[#c9d0d6]/18 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="bg-[#c7ff2e] px-2.5 py-0.5 font-extrabold text-[#0a0a0a]">
                      LANGKAH {item.step}
                    </span>
                    <span className="font-bold text-[#6f7780]">{item.tag}</span>
                  </div>
                  <h3 className="font-display mt-4 text-2xl font-extrabold uppercase leading-tight text-[#f7f7f1]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#c9d0d6]">{item.desc}</p>
                </div>

                <div className="mt-5 border-t border-[#c9d0d6]/14 pt-3 font-mono text-[10px] font-bold uppercase tracking-wider text-[#c7ff2e]">
                  {"//"} {item.badge}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ROW 3 — Mesin Inferensi Match-Resolve-Act + Arsitektur 3 Tingkat Aturan */}
        <section data-scroll-reveal className="dossier-frame p-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#c9d0d6]/16 pb-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
                02 // ARSITEKTUR SISTEM PAKAR TRANSPARAN
              </p>
              <h2
                data-text-chars
                className="font-display mt-1 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1] sm:text-4xl"
              >
                Siklus Match · Resolve · Act &amp; 3 Tingkat Aturan
              </h2>
            </div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
              DATA-DRIVEN INFERENCE ENGINE
            </span>
          </div>

          <div data-scroll-stagger className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {INFERENCE_MECHANISMS.map((m, idx) => (
              <div
                key={m.code}
                data-scroll-item
                className="glass-surface border border-[#c9d0d6]/18 p-5"
              >
                <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                  <span className="bg-[#f7f7f1] px-2.5 py-0.5 text-[#0a0a0a]">
                    FASE 0{idx + 1} · {m.code}
                  </span>
                  <CornerArrowMark size={18} direction="right" className="text-[#c7ff2e]" />
                </div>
                <h3 className="font-display mt-3.5 text-2xl font-extrabold uppercase text-[#f7f7f1]">
                  {m.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#c9d0d6]">{m.desc}</p>
              </div>
            ))}
          </div>

          <div
            data-scroll-stagger
            className="mt-5 grid grid-cols-1 gap-4 border-t border-[#c9d0d6]/14 pt-5 lg:grid-cols-3"
          >
            {TIER_CARDS.map((t) => (
              <div
                key={t.tier}
                data-scroll-item
                className={`glass-surface border border-[#c9d0d6]/18 border-t-2 p-5 ${t.border}`}
              >
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f7780]">
                    {t.tier}
                  </span>
                  <span className={`font-display text-4xl font-extrabold leading-none ${t.color}`}>
                    {t.count}
                  </span>
                </div>
                <h3 className="font-display mt-2 text-xl font-extrabold uppercase text-[#f7f7f1]">
                  {t.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#c9d0d6]">{t.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ROW 4 — Matriks 4 Rute Bolak-Balik & Cakupan 6 Domain */}
        <section data-scroll-reveal className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="dossier-frame p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#c9d0d6]/16 pb-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                  03 // KONVENSI 4 RUTE BOLAK-BALIK
                </p>
                <h2
                  data-text-chars
                  className="font-display mt-1 text-2xl font-extrabold uppercase text-[#f7f7f1]"
                >
                  Parameter Target Lintas-Software
                </h2>
              </div>
              <CrosshairMark size={20} className="text-[#c7ff2e]" />
            </div>

            <div className="mt-4 overflow-x-auto overflow-y-hidden">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead className="border-b border-[#c9d0d6]/20 bg-[#0a0a0a]/80 text-[10px] uppercase tracking-wider text-[#c7ff2e]">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5">Rute</th>
                    <th scope="col" className="px-3.5 py-2.5">Skala</th>
                    <th scope="col" className="px-3.5 py-2.5">Up Axis</th>
                    <th scope="col" className="px-3.5 py-2.5">Handedness</th>
                    <th scope="col" className="px-3.5 py-2.5">Normal Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c9d0d6]/12">
                  {SOFTWARE_PROFILES.map((p) => (
                    <tr key={p.code} className="hover:bg-[#c7ff2e]/6">
                      <td className="px-3.5 py-3">
                        <span className="font-display block text-base font-bold uppercase text-[#f7f7f1]">
                          {p.name.replace("->", "→")}
                        </span>
                        <span className="text-[10px] text-[#6f7780]">{p.code}</span>
                      </td>
                      <td className="px-3.5 py-3 font-bold text-[#f7f7f1]">{p.unitScale}x</td>
                      <td className="px-3.5 py-3 font-bold text-[#f7f7f1]">{p.upAxis}</td>
                      <td className="px-3.5 py-3 text-[#c9d0d6]">
                        {p.handedness === "LEFT_HANDED" ? "Left-Handed" : "Right-Handed"}
                      </td>
                      <td className="px-3.5 py-3 font-bold text-[#c7ff2e]">
                        {p.normalConvention === "DIRECTX" ? "DirectX (-Y)" : "OpenGL (+Y)"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dossier-frame p-6 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#c9d0d6]/16 pb-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                  04 // DISTRIBUSI DOMAIN
                </p>
                <h2
                  data-text-chars
                  className="font-display mt-1 text-2xl font-extrabold uppercase text-[#f7f7f1]"
                >
                  Cakupan 65 Aturan
                </h2>
              </div>
              <span className="bg-[#c7ff2e] px-2.5 py-1 font-mono text-[10px] font-extrabold text-[#0a0a0a]">
                {stats.total} RULES
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {RULE_DOMAINS.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setDomainFilter(domainFilter === dom ? "ALL" : dom)}
                  className={`btn-tactile flex flex-col items-start justify-between border p-3.5 text-left ${
                    domainFilter === dom
                      ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/18 bg-[#17191d]/75 text-[#f7f7f1] hover:border-[#c7ff2e]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between font-mono text-[10px] font-bold">
                    <span>{dom}</span>
                    <span className={domainFilter === dom ? "text-[#0a0a0a]" : "text-[#c7ff2e]"}>
                      {String(domainCounts[dom] || 0).padStart(2, "0")}
                    </span>
                  </div>
                  <span
                    className={`mt-1.5 text-[11px] leading-snug ${
                      domainFilter === dom ? "font-semibold text-[#0a0a0a]" : "text-[#c9d0d6]"
                    }`}
                  >
                    {DOMAIN_LABELS[dom] || dom}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ROW 5 — Katalog Interaktif Read-Only 65 Aturan Forward Chaining */}
        <section data-scroll-reveal className="space-y-4">
          <div className="dossier-frame flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-65">
              <input
                id="guide-rule-search"
                name="guideRuleSearch"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode (R-SCL-01), nama aturan, atau rekomendasi..."
                aria-label="Cari katalog 65 aturan"
                className="h-9 min-w-50 flex-1 border border-[#c9d0d6]/25 bg-[#17191d]/80 px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
              />

              <DossierSelect
                id="guide-domain-filter"
                value={domainFilter}
                onChange={setDomainFilter}
                ariaLabel="Filter domain aturan"
                className="w-40"
                options={[
                  { value: "ALL", label: "Semua Domain" },
                  ...RULE_DOMAINS.map((d) => ({ value: d, label: d })),
                ]}
              />

              <DossierSelect
                id="guide-tier-filter"
                value={tierFilter}
                onChange={setTierFilter}
                ariaLabel="Filter tier aturan"
                className="w-53.75"
                options={[
                  { value: "ALL", label: "Semua Tier" },
                  { value: "1", label: "Tier 1 (Fakta Awal)" },
                  { value: "2", label: "Tier 2 (Fakta Antara)" },
                  { value: "3", label: "Tier 3 (Keputusan Akhir)" },
                ]}
              />

              <DossierSelect
                id="guide-route-filter"
                value={routeFilter}
                onChange={setRouteFilter}
                ariaLabel="Filter rute aturan"
                className="w-46.25"
                options={[
                  { value: "ALL", label: "Semua Rute" },
                  { value: "UNIVERSAL", label: "Universal (ALL)" },
                  ...SOFTWARE_PROFILES.map((p) => ({ value: p.code, label: p.code })),
                ]}
              />
            </div>

            <span className="bg-[#c7ff2e] px-3 py-2 font-mono text-[10px] font-extrabold text-[#0a0a0a]">
              MENAMPILKAN {filteredRules.length} / {rules.length} ATURAN
            </span>
          </div>

          <div className="dossier-frame border-b-4 border-b-[#c7ff2e]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#17191d]/80 px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                  05 // KATALOG INSPEKSI PUBLIK (READ-ONLY)
                </p>
                <h2
                  data-text-chars
                  className="font-display text-2xl font-extrabold uppercase text-[#f7f7f1]"
                >
                  Basis Pengetahuan 65 Aturan Forward Chaining
                </h2>
              </div>
              <Link
                href="/validate"
                className="btn-tactile btn-lime px-4 py-2 font-display text-sm font-extrabold uppercase tracking-widest"
              >
                <span>Uji Aset Sekarang</span>
                <ButtonArrow size={17} />
              </Link>
            </div>

            <div className="overflow-x-auto overflow-y-hidden">
              <table className="w-full min-w-205 border-collapse text-left text-xs">
                <thead className="border-b border-[#c9d0d6]/20 bg-[#0a0a0a]/90 font-mono text-[10px] uppercase tracking-wider text-[#c7ff2e]">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">Kode</th>
                    <th scope="col" className="px-5 py-3.5">Aturan &amp; Kondisi IF (JSONB)</th>
                    <th scope="col" className="px-5 py-3.5">Rute</th>
                    <th scope="col" className="px-5 py-3.5">Domain / Tier</th>
                    <th scope="col" className="px-5 py-3.5">Tingkat &amp; Salience</th>
                    <th scope="col" className="px-5 py-3.5">Rekomendasi Perbaikan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c9d0d6]/12">
                  {filteredRules.map((rule) => {
                    const clauses = rule.conditionsJson?.clauses || [];
                    const logic = rule.conditionsJson?.logic || "AND";
                    const sevBadge =
                      rule.severity === "CRITICAL"
                        ? "border border-[#ef4444]/65 bg-[#ef4444]/18 text-[#fca5a5]"
                        : rule.severity === "WARNING"
                          ? "border border-[#f59e0b]/65 bg-[#f59e0b]/18 text-[#fcd34d]"
                          : "border border-[#60a5fa]/65 bg-[#60a5fa]/18 text-[#93c5fd]";

                    return (
                      <tr key={rule.id} className="transition-colors hover:bg-[#c7ff2e]/6">
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-[#c7ff2e]">
                          {rule.ruleCode}
                          {rule.visualMarker && (
                            <span className="mt-1 block border border-[#ef4444]/40 bg-[#ef4444]/14 px-1.5 py-0.5 text-[9px] font-bold text-[#fca5a5]">
                              3D: {rule.visualMarker}
                            </span>
                          )}
                        </td>
                        <td className="max-w-sm px-5 py-3.5">
                          <span className="block font-bold text-[#f7f7f1]">{rule.name}</span>
                          <span className="mt-0.5 block wrap-break-word font-mono text-[10px] text-[#6f7780]">
                            IF ({logic}):{" "}
                            {clauses
                              .map((c) => `${c.fact} ${c.operator} ${JSON.stringify(c.value)}`)
                              .join(` ${logic} `)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[11px] font-semibold text-[#c9d0d6]">
                          {rule.profileCode || "UNIVERSAL"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono">
                          <span className="block font-bold text-[#f7f7f1]">{rule.domain}</span>
                          <span className="text-[10px] text-[#6f7780]">Tier {rule.tier}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono">
                          <span
                            className={`inline-flex h-6 w-19 items-center justify-center text-[9px] font-bold ${sevBadge}`}
                          >
                            {rule.severity}
                          </span>
                          <span className="mt-1 block text-[10px] text-[#6f7780]">
                            Sal {rule.salience} · Spec {clauses.length}
                          </span>
                        </td>
                        <td className="max-w-sm px-5 py-3.5 text-[11px] leading-relaxed text-[#c9d0d6]">
                          {rule.recommendation}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
