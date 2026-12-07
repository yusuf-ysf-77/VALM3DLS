"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, splitText, stagger } from "animejs";

gsap.registerPlugin(ScrollTrigger);
import { DOMAIN_LABELS } from "@/mock/mockData";
import { exportSessionToJson } from "@/lib/exportJson";
import {
  generateOverallSummaryParagraph,
  getDetailedRepairGuide,
} from "@/lib/diagnosticSummary";
import ExportPreviewModal from "./ExportPreviewModal";
import InferenceTracePanel from "./InferenceTracePanel";
import { ButtonArrow, CornerArrowMark, CrosshairMark } from "@/components/common/DossierMarks";

const VISUAL_MARKER_LABELS = {
  NON_MANIFOLD_EDGES: "Sorot Tepi Non-Manifold di 3D",
  INVERTED_NORMALS: "Sorot Normal Terbalik di 3D",
  BOUNDING_BOX_SCALE: "Sorot BBox Skala di 3D",
};

const VERDICT_META = {
  PASS: {
    short: "PASS",
    label: "LAYAK PRODUKSI",
    block: "bg-[#10b981] text-[#0a0a0a]",
    border: "border-[#10b981]",
  },
  WARNING: {
    short: "WARNING",
    label: "LAYAK BERSYARAT",
    block: "bg-[#f59e0b] text-[#0a0a0a]",
    border: "border-[#f59e0b]",
  },
  FAIL: {
    short: "FAIL",
    label: "TIDAK LAYAK IMPOR",
    block: "bg-[#ef4444] text-white",
    border: "border-[#ef4444]",
  },
};

export function ValidationVerdictTower({ session }) {
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const verdictRef = useRef(null);

  const defects = useMemo(() => session?.defects || [], [session]);
  const traceLogs = useMemo(() => session?.traceLogs || [], [session]);
  const overallSummaryParagraph = useMemo(
    () => generateOverallSummaryParagraph(session),
    [session]
  );

  const counts = useMemo(() => {
    let critical = 0;
    let warning = 0;
    let info = 0;
    for (const d of defects) {
      if (d.severity === "CRITICAL") critical += 1;
      else if (d.severity === "WARNING") warning += 1;
      else info += 1;
    }
    const total = Math.max(1, critical + warning + info);
    return {
      critical,
      warning,
      info,
      critPct: (critical / total) * 100,
      warnPct: (warning / total) * 100,
      infoPct: (info / total) * 100,
    };
  }, [defects]);

  const sessionId = session?.id;
  const overallStatus = session?.overallStatus;

  useEffect(() => {
    const el = verdictRef.current;
    if (!el || !sessionId || !overallStatus || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    let splitter = null;
    let trigger = null;
    try {
      splitter = splitText(el, { chars: true });
      if (splitter?.chars?.length) {
        gsap.set(splitter.chars, { opacity: 0, y: 24 });
        const playChars = () => {
          animate(splitter.chars, {
            opacity: [0, 1],
            translateY: [24, 0],
            duration: 920,
            delay: stagger(72, { start: 160 }),
            ease: "outExpo",
          });
        };
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.99 && rect.bottom > 0) {
          playChars();
        } else {
          trigger = ScrollTrigger.create({
            trigger: el,
            start: "top 97%",
            once: true,
            onEnter: playChars,
          });
        }
      }
    } catch {
      // Safe fallback
    }

    return () => {
      trigger?.kill?.();
      try {
        splitter?.revert?.();
      } catch {
        // Ignore cleanup mismatch
      }
    };
  }, [sessionId, overallStatus]);

  if (!session) return null;
  const verdictStyle = VERDICT_META[session.overallStatus] || VERDICT_META.FAIL;

  return (
    <>
      <aside data-scroll-reveal className="dossier-frame flex h-full flex-col justify-between">
        <div>
          {/* High-Contrast Dossier Verdict Header */}
          <div className={`border-b border-[#0a0a0a] p-5 ${verdictStyle.block}`}>
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em] opacity-90">
              <span>04 // VERDICT</span>
              <span className="inline-flex items-center gap-2">
                <span>{session.fastMode ? "FAST MODE" : "FC-65"}</span>
                <CornerArrowMark size={18} />
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <p
                ref={verdictRef}
                key={`${session.id}-${session.overallStatus}`}
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[0.02em]"
              >
                {verdictStyle.short}
              </p>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
                {verdictStyle.label}
              </span>
            </div>

            <p className="mt-3 truncate border-t border-current/25 pt-2.5 font-mono text-[11px] font-semibold">
              {session.fileName} · {session.fileFormat} ({session.fileSizeMb} MB)
            </p>
          </div>

          {/* Crisp Alabaster Contrast Executive Summary Card (Image 2 Strip 3 & 4 vibe!) */}
          <div className="border-b border-[#c9d0d6]/16 bg-[#f7f7f1] p-5 text-[#0a0a0a]">
            <div className={`border-l-4 pl-3.5 ${verdictStyle.border}`}>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
                Ringkasan Validasi (1 Paragraf)
              </p>
              <p className="mt-2 text-xs leading-[1.68] text-[#0a0a0a]">
                {overallSummaryParagraph}
              </p>
            </div>
          </div>

          {/* 2×2 Dark Industrial Telemetry Grid */}
          <div className="grid grid-cols-2 gap-px bg-[#c9d0d6]/16 font-mono">
            <div className="bg-[#111214]/75 p-3.5 backdrop-blur-sm">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6f7780]">
                Segitiga
              </span>
              <span className="font-display mt-0.5 block text-2xl font-extrabold text-[#f7f7f1]">
                {session.triangleCount?.toLocaleString("id-ID")}
              </span>
            </div>
            <div className="bg-[#111214]/75 p-3.5 backdrop-blur-sm">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6f7780]">
                Kritis / Warn
              </span>
              <span className="font-display mt-0.5 block text-2xl font-extrabold">
                <span className="text-[#ef4444]">{counts.critical}C</span>
                <span className="mx-1 text-[#6f7780]">/</span>
                <span className="text-[#fcd34d]">{counts.warning}W</span>
              </span>
            </div>
            <div className="bg-[#111214]/75 p-3.5 backdrop-blur-sm">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6f7780]">
                Siklus FC
              </span>
              <span className="font-display mt-0.5 block text-2xl font-extrabold text-[#c7ff2e]">
                {traceLogs.length} STEP
              </span>
            </div>
            <div className="bg-[#111214]/75 p-3.5 backdrop-blur-sm">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6f7780]">
                Durasi
              </span>
              <span className="font-display mt-0.5 block text-2xl font-extrabold text-[#f7f7f1]">
                {session.processingMs} MS
              </span>
            </div>
          </div>

          {defects.length > 0 && (
            <div className="border-t border-[#c9d0d6]/14 px-5 py-3">
              <div className="flex h-2.5 w-full overflow-hidden bg-[#17191d]">
                {counts.critical > 0 && (
                  <div
                    className="h-full bg-[#ef4444] transition-all duration-500"
                    style={{ width: `${counts.critPct}%` }}
                  />
                )}
                {counts.warning > 0 && (
                  <div
                    className="h-full bg-[#f59e0b] transition-all duration-500"
                    style={{ width: `${counts.warnPct}%` }}
                  />
                )}
                {counts.info > 0 && (
                  <div
                    className="h-full bg-[#c7ff2e] transition-all duration-500"
                    style={{ width: `${counts.infoPct}%` }}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Flush Export Controls */}
        <div className="grid grid-cols-2 gap-2 border-t border-[#c9d0d6]/16 bg-[#17191d]/75 p-4 backdrop-blur-md">
          <button
            type="button"
            onClick={() => exportSessionToJson(session)}
            className="btn-tactile btn-outline px-3 py-2.5 font-display text-sm font-bold uppercase tracking-widest"
          >
            Ekspor JSON
          </button>
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="btn-tactile btn-lime px-3 py-2.5 font-display text-sm font-extrabold uppercase tracking-widest"
          >
            <span>Ekspor PDF</span>
            <ButtonArrow size={17} />
          </button>
        </div>
      </aside>

      <ExportPreviewModal
        session={session}
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
      />
    </>
  );
}

export default function ValidationReport({
  session,
  onHighlightMarker = null,
  activeMarker = null,
  includeTabs = true,
  hideTopSummary = false,
}) {
  const [activeTab, setActiveTab] = useState("defects");
  const [domainFilter, setDomainFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const verdictRef = useRef(null);
  const defectListRef = useRef(null);

  const defects = useMemo(() => session?.defects || [], [session]);
  const traceLogs = useMemo(() => session?.traceLogs || [], [session]);
  const metrics = session?.metricsJson || {};

  const overallSummaryParagraph = useMemo(
    () => generateOverallSummaryParagraph(session),
    [session]
  );

  const counts = useMemo(() => {
    const byDomain = {
      SYSTEM: 0,
      GEOMETRY: 0,
      SCALE: 0,
      UV: 0,
      MATERIAL: 0,
      RIGGING: 0,
    };
    let critical = 0;
    let warning = 0;
    let info = 0;
    for (const d of defects) {
      if (byDomain[d.domain] !== undefined) byDomain[d.domain] += 1;
      if (d.severity === "CRITICAL") critical += 1;
      else if (d.severity === "WARNING") warning += 1;
      else info += 1;
    }
    const total = Math.max(1, critical + warning + info);
    return {
      byDomain,
      critical,
      warning,
      info,
      critPct: (critical / total) * 100,
      warnPct: (warning / total) * 100,
      infoPct: (info / total) * 100,
    };
  }, [defects]);

  const filteredDefects = useMemo(() => {
    return defects.filter((d) => {
      if (domainFilter !== "ALL" && d.domain !== domainFilter) return false;
      if (severityFilter !== "ALL" && d.severity !== severityFilter) return false;
      return true;
    });
  }, [defects, domainFilter, severityFilter]);

  const sessionId = session?.id;
  const overallStatus = session?.overallStatus;

  useEffect(() => {
    if (hideTopSummary) return undefined;
    const el = verdictRef.current;
    if (!el || !sessionId || !overallStatus || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    let splitter = null;
    let trigger = null;
    try {
      splitter = splitText(el, { chars: true });
      if (splitter?.chars?.length) {
        gsap.set(splitter.chars, { opacity: 0, y: 24 });
        const playChars = () => {
          animate(splitter.chars, {
            opacity: [0, 1],
            translateY: [24, 0],
            duration: 920,
            delay: stagger(72, { start: 160 }),
            ease: "outExpo",
          });
        };
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.99 && rect.bottom > 0) {
          playChars();
        } else {
          trigger = ScrollTrigger.create({
            trigger: el,
            start: "top 97%",
            once: true,
            onEnter: playChars,
          });
        }
      }
    } catch {
      // Safe fallback
    }

    return () => {
      trigger?.kill?.();
      try {
        splitter?.revert?.();
      } catch {
        // Ignore cleanup mismatch
      }
    };
  }, [sessionId, overallStatus, hideTopSummary]);

  useEffect(() => {
    const list = defectListRef.current;
    if (!list || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const cards = list.querySelectorAll("[data-defect-card]");
    if (!cards.length) return;

    animate(cards, {
      opacity: [0, 1],
      translateY: [26, 0],
      duration: 780,
      delay: stagger(95),
      ease: "outExpo",
    });
  }, [sessionId, domainFilter, severityFilter, activeTab]);

  if (!session) return null;

  const verdictStyle = VERDICT_META[session.overallStatus] || VERDICT_META.FAIL;
  const showDefects = !includeTabs || activeTab === "defects" || activeTab === "all";
  const showTrace = !includeTabs || activeTab === "trace" || activeTab === "all";
  const showMetrics = includeTabs && (activeTab === "metrics" || activeTab === "all");

  return (
    <div className="space-y-5">
      {!hideTopSummary && (
        <section data-scroll-reveal className="dossier-frame grid grid-cols-1 lg:grid-cols-12">
          <div
            className={`flex flex-col justify-between border-b border-[#0a0a0a] p-6 lg:col-span-4 lg:border-b-0 lg:border-r ${verdictStyle.block}`}
          >
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em] opacity-90">
                <span>04 // HASIL VALIDASI</span>
                <CornerArrowMark size={20} />
              </div>
              <p
                ref={verdictRef}
                key={`${session.id}-${session.overallStatus}`}
                className="font-display mt-3 text-6xl font-extrabold uppercase leading-[0.88] tracking-[0.02em]"
              >
                {verdictStyle.short}
              </p>
              <p className="mt-2 font-mono text-xs font-bold uppercase tracking-wider">
                {verdictStyle.label}
              </p>
            </div>

            <div className="mt-6 border-t border-current/25 pt-4 font-mono text-[11px]">
              <p className="font-bold">
                {(session.profile?.name || session.profileCode).replace("->", "→")}
              </p>
              <p className="mt-0.5 opacity-85">
                {session.fileFormat} · {session.fileSizeMb} MB · {session.processingMs} ms
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#c9d0d6]/16 pb-5">
              <div className={`min-w-0 flex-1 border-l-4 pl-4 ${verdictStyle.border}`}>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
                  Penjelasan Keseluruhan Validasi (Ringkasan 1 Paragraf)
                </p>
                <p className="mt-2 text-sm leading-[1.7] text-[#f7f7f1]">
                  {overallSummaryParagraph}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportSessionToJson(session)}
                  className="btn-tactile btn-outline px-4 py-2 font-display text-sm font-bold uppercase tracking-widest"
                >
                  Ekspor JSON
                </button>
                <button
                  type="button"
                  onClick={() => setExportModalOpen(true)}
                  className="btn-tactile btn-lime px-5 py-2 font-display text-sm font-extrabold uppercase tracking-widest"
                >
                  <span>Ekspor PDF</span>
                  <ButtonArrow size={17} />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 font-mono sm:grid-cols-4">
              <div className="border border-[#c9d0d6]/16 bg-[#17191d] p-3">
                <span className="block text-[9px] font-bold uppercase text-[#6f7780]">Segitiga</span>
                <span className="font-display mt-0.5 block text-2xl font-extrabold text-[#f7f7f1]">
                  {session.triangleCount?.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="border border-[#c9d0d6]/16 bg-[#17191d] p-3">
                <span className="block text-[9px] font-bold uppercase text-[#6f7780]">
                  Kritis / Warn
                </span>
                <span className="font-display mt-0.5 block text-2xl font-extrabold">
                  <span className="text-[#ef4444]">{counts.critical}C</span>
                  <span className="mx-1 text-[#6f7780]">/</span>
                  <span className="text-[#fcd34d]">{counts.warning}W</span>
                </span>
              </div>
              <div className="border border-[#c9d0d6]/16 bg-[#17191d] p-3">
                <span className="block text-[9px] font-bold uppercase text-[#6f7780]">
                  Siklus FC
                </span>
                <span className="font-display mt-0.5 block text-2xl font-extrabold text-[#c7ff2e]">
                  {traceLogs.length} STEP
                </span>
              </div>
              <div className="border border-[#c9d0d6]/16 bg-[#17191d] p-3">
                <span className="block text-[9px] font-bold uppercase text-[#6f7780]">Durasi</span>
                <span className="font-display mt-0.5 block text-2xl font-extrabold text-[#f7f7f1]">
                  {session.processingMs} MS
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Industrial Dossier Tab Switcher */}
      {includeTabs && (
        <div
          data-scroll-reveal
          className="dossier-frame flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "defects", num: "01", label: `Temuan & Panduan (${defects.length})` },
              { id: "trace", num: "02", label: `Inference Trace Log (${traceLogs.length})` },
              { id: "metrics", num: "03", label: "Metrik 5 Domain" },
              { id: "all", num: "04", label: "Semua" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`btn-tactile border px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-[0.08em] ${
                  activeTab === tab.id
                    ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                    : "border-[#c9d0d6]/20 bg-[#17191d] text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#f7f7f1]"
                }`}
              >
                <span className="font-mono text-[10px] opacity-75">{tab.num}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <span className="hidden items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780] lg:inline-flex">
            <span>{"//"} DIAGNOSTIK FORWARD CHAINING</span>
            <CrosshairMark size={18} className="text-[#c7ff2e]" />
          </span>
        </div>
      )}

      {/* TAB 1: DEFECTS WITH CLEAR IMPACT + HEADERLESS YELLOW-NUMBER REPAIR TABLE */}
      {showDefects && (
        <section data-scroll-reveal className="dossier-frame p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#c9d0d6]/16 pb-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
                05 // REKOMENDASI PERBAIKAN BERURUTAN
              </p>
              <h2
                data-text-chars
                className="font-display mt-1 text-2xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1] sm:text-3xl"
              >
                Daftar Temuan Cacat &amp; Panduan Perbaikan
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              {[
                { id: "ALL", label: "Semua" },
                { id: "CRITICAL", label: `Kritis (${counts.critical})` },
                { id: "WARNING", label: `Peringatan (${counts.warning})` },
                { id: "INFO", label: `Info (${counts.info})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSeverityFilter(item.id)}
                  className={`btn-tactile border px-3 py-1.5 font-bold ${
                    severityFilter === item.id
                      ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/20 bg-[#17191d] text-[#c9d0d6] hover:border-[#c7ff2e]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="my-4 flex flex-wrap gap-1.5 font-mono text-[10px]">
            {["ALL", "SYSTEM", "GEOMETRY", "SCALE", "UV", "MATERIAL", "RIGGING"].map((dom) => {
              const count = dom === "ALL" ? defects.length : counts.byDomain[dom] || 0;
              return (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setDomainFilter(dom)}
                  className={`btn-tactile border px-3 py-1.5 font-bold ${
                    domainFilter === dom
                      ? "border-[#f7f7f1] bg-[#f7f7f1] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/18 bg-[#111214] text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                  }`}
                >
                  {dom === "ALL" ? "SEMUA DOMAIN" : dom} ({count})
                </button>
              );
            })}
          </div>

          <div ref={defectListRef} className="space-y-4">
            {filteredDefects.length === 0 ? (
              <div className="border border-[#10b981] bg-[#10b981]/12 p-8 text-left">
                <p className="font-display text-2xl font-extrabold uppercase text-[#6ee7b7]">
                  {defects.length === 0
                    ? "Zero Defects — Aset Memenuhi Seluruh Aturan Rute Ini"
                    : "Tidak ada temuan pada filter domain / tingkat ini."}
                </p>
                <p className="mt-1.5 text-xs text-[#c9d0d6]">
                  {defects.length === 0
                    ? "Seluruh parameter 5 domain terverifikasi bersih dan siap diimpor ke perangkat lunak tujuan."
                    : "Pilih filter Semua untuk menampilkan seluruh hasil diagnostik sesi ini."}
                </p>
              </div>
            ) : (
              filteredDefects.map((defect) => {
                const guide = getDetailedRepairGuide(defect, session.profile);
                const sevClasses =
                  defect.severity === "CRITICAL"
                    ? "bg-[#ef4444] text-white"
                    : defect.severity === "WARNING"
                      ? "bg-[#f59e0b] text-[#0a0a0a]"
                      : "bg-[#60a5fa] text-[#0a0a0a]";

                const isHighlighted = activeMarker && activeMarker === defect.visualMarker;

                return (
                  <article
                    key={defect.id}
                    data-defect-card
                    className="overflow-hidden border border-[#c9d0d6]/20 bg-[#14161a]/75 backdrop-blur-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c9d0d6]/16 bg-[#0d0e11]/80 px-5 py-3 backdrop-blur-sm">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                        <span className="bg-[#f7f7f1] px-2.5 py-1 font-bold text-[#0a0a0a]">
                          {defect.ruleCode}
                        </span>
                        <span className={`px-2.5 py-1 font-bold ${sevClasses}`}>
                          {defect.severity}
                        </span>
                        <span className="border border-[#c9d0d6]/20 bg-[#17191d] px-2.5 py-1 font-semibold text-[#c9d0d6]">
                          {DOMAIN_LABELS[defect.domain] || defect.domain}
                        </span>
                        {defect.tier === 2 && (
                          <span className="bg-[#c7ff2e] px-2.5 py-1 font-bold text-[#0a0a0a]">
                            TIER 2 · RISIKO BERANTAI
                          </span>
                        )}
                      </div>

                      {defect.visualMarker && onHighlightMarker && (
                        <button
                          type="button"
                          disabled={session.fastMode}
                          onClick={() => onHighlightMarker(defect.visualMarker)}
                          className={`btn-tactile border px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase ${
                            session.fastMode
                              ? "border-[#6f7780]/25 bg-[#17191d] text-[#6f7780]"
                              : isHighlighted
                                ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                                : "border-[#c9d0d6]/30 bg-[#17191d] text-[#f7f7f1] hover:border-[#c7ff2e] hover:bg-[#c7ff2e] hover:text-[#0a0a0a]"
                          }`}
                        >
                          <span>
                            {session.fastMode
                              ? "Sorotan 3D Nonaktif (Mode Cepat)"
                              : VISUAL_MARKER_LABELS[defect.visualMarker] || "Sorot di 3D"}
                          </span>
                          {!session.fastMode && (
                            <ButtonArrow size={15} direction="up-right" />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12">
                      <div className="min-w-0 space-y-3 lg:col-span-5">
                        <div>
                          <h3 className="font-display text-2xl font-extrabold uppercase leading-tight tracking-[0.02em] text-[#f7f7f1]">
                            {defect.ruleName || defect.ruleCode}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#c9d0d6]">
                            {defect.message}
                          </p>
                        </div>

                        <div className="border-l-4 border-[#c7ff2e] bg-[#111214] p-3.5">
                          <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#c7ff2e]">
                            Dampak Teknis
                          </span>
                          <p className="mt-1 text-xs leading-relaxed text-[#c9d0d6]">
                            {guide.impact}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0 space-y-3 border-t border-[#c9d0d6]/14 pt-4 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                        <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#f7f7f1]">
                          {"//"} Langkah Perbaikan Terurut
                        </span>

                        {/* Crisp Headerless 2-Column Repair Table with Solid Yellow Number Column */}
                        <table className="w-full border-collapse border border-[#c9d0d6]/22">
                          <tbody>
                            {guide.steps.map((step, sIdx) => (
                              <tr key={`${defect.id}-step-${sIdx}`}>
                                <td className="w-12 border-b border-r border-[#0a0a0a]/30 bg-[#c7ff2e] px-2 py-3 text-center align-middle font-mono text-xs font-extrabold text-[#0a0a0a]">
                                  {sIdx + 1}
                                </td>
                                <td className="border-b border-[#c9d0d6]/16 bg-[#0c0d10]/78 px-4 py-3 align-middle text-xs leading-relaxed text-[#f7f7f1]">
                                  {step}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div className="border border-[#10b981]/40 bg-[#10b981]/12 px-3.5 py-2.5 text-xs leading-relaxed text-[#6ee7b7] backdrop-blur-sm">
                          <strong className="font-mono text-[10px] uppercase tracking-wider">
                            Cara Verifikasi:{" "}
                          </strong>
                          <span>{guide.verify}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: Explanation Facility */}
      {showTrace && includeTabs && (
        <InferenceTracePanel traceLogs={traceLogs} sessionKey={session.id} />
      )}

      {/* TAB 3: 5-Domain Metric Snapshot */}
      {showMetrics && (
        <section className="dossier-frame p-5 sm:p-6">
          <div className="border-b border-[#c9d0d6]/16 pb-3.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
              WORKING MEMORY // 5 DOMAIN
            </p>
            <h2 className="font-display mt-1 text-2xl font-extrabold uppercase text-[#f7f7f1]">
              Telemetri Metrik Ekstraksi Awal
            </h2>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-px border border-[#c9d0d6]/18 bg-[#c9d0d6]/16 font-mono text-xs sm:grid-cols-3 lg:grid-cols-5">
            {[
              ["Mesh Count", metrics.mesh_count ?? 0],
              ["Vertex Count", (metrics.vertex_count ?? 0).toLocaleString("id-ID")],
              ["Triangle Count", (session.triangleCount ?? 0).toLocaleString("id-ID")],
              ["Non-Manifold", `${metrics.non_manifold_edges ?? 0} tepi`],
              ["Inverted Normals", `${((metrics.inverted_normals_ratio ?? 0) * 100).toFixed(0)}%`],
              ["Skala Negatif", metrics.has_negative_scale ? "YA" : "Tidak"],
              ["Max BBox Extent", `${metrics.max_bbox_extent ?? 0} unit`],
              ["Kanal UV", `${metrics.uv_channel_count ?? 0} kanal`],
              [
                "Material / Res",
                `${metrics.material_count ?? 0} · ${metrics.max_texture_resolution ?? 0}px`,
              ],
              [
                "Normal / Rig",
                `${metrics.detected_normal_convention || "-"} · ${metrics.is_rigged ? "Rigged" : "Static"}`,
              ],
            ].map(([label, val]) => (
              <div key={label} className="bg-[#111214] p-4 hover:bg-[#17191d]">
                <dt className="text-[9px] font-bold uppercase tracking-wider text-[#6f7780]">
                  {label}
                </dt>
                <dd className="font-display mt-1 wrap-break-word text-xl font-extrabold text-[#f7f7f1]">
                  {val}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!hideTopSummary && (
        <ExportPreviewModal
          session={session}
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
        />
      )}
    </div>
  );
}
