"use client";

import { useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { animate, splitText, stagger } from "animejs";
import { useLenisControl } from "@/components/common/SmoothScrollProvider";
import { exportSessionToJson } from "@/lib/exportJson";
import { exportSessionToPdf } from "@/lib/exportPdf";
import { generateOverallSummaryParagraph } from "@/lib/diagnosticSummary";
import ValmedlsWordmark from "@/components/common/ValmedlsWordmark";
import { ButtonArrow } from "@/components/common/DossierMarks";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function ExportPreviewModal({ session, open, onClose }) {
  const { lang, t } = useLanguage();
  const { stopLenis, startLenis } = useLenisControl();
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const titleRef = useRef(null);
  const closingRef = useRef(false);

  const handleAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;

    if (
      !backdrop ||
      !panel ||
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onClose();
      return;
    }

    closingRef.current = true;
    animate(backdrop, { opacity: [1, 0], duration: 240, ease: "outQuad" });
    animate(panel, {
      opacity: [1, 0],
      translateY: [0, 22],
      scale: [1, 0.965],
      duration: 240,
      ease: "inQuad",
      onComplete: () => {
        closingRef.current = false;
        onClose();
      },
    });
  }, [onClose]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;
    closingRef.current = false;
    stopLenis();

    const preventBgWheel = (e) => {
      if (!e.target?.closest?.("[data-modal-scroll]")) {
        e.preventDefault();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleAnimatedClose();
    };

    window.addEventListener("wheel", preventBgWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    let titleSplitter = null;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (backdropRef.current) {
        animate(backdropRef.current, { opacity: [0, 1], duration: 300, ease: "outQuad" });
      }
      if (panelRef.current) {
        animate(panelRef.current, {
          opacity: [0, 1],
          translateY: [30, 0],
          scale: [0.96, 1],
          duration: 440,
          ease: "outExpo",
        });
      }
      if (titleRef.current) {
        try {
          titleSplitter = splitText(titleRef.current, { chars: true });
          if (titleSplitter?.chars?.length) {
            animate(titleSplitter.chars, {
              opacity: [0, 1],
              translateY: [18, 0],
              duration: 760,
              delay: stagger(32, { start: 120 }),
              ease: "outExpo",
            });
          }
        } catch {
          // Safe fallback
        }
      }
    }

    return () => {
      try {
        titleSplitter?.revert?.();
      } catch {
        // Ignore
      }
      window.removeEventListener("wheel", preventBgWheel);
      window.removeEventListener("keydown", onKeyDown);
      startLenis();
    };
  }, [open, stopLenis, startLenis, handleAnimatedClose]);

  if (!open || !session || typeof document === "undefined") return null;

  const defects = session.defects || [];
  const traceLogs = session.traceLogs || [];
  const overallParagraph = generateOverallSummaryParagraph(session, lang);
  const criticalCount = defects.filter((d) => d.severity === "CRITICAL").length;
  const warningCount = defects.filter((d) => d.severity === "WARNING").length;
  const locale = lang === "en" ? "en-US" : "id-ID";

  return createPortal(
    <div
      ref={backdropRef}
      role="presentation"
      className="fixed inset-0 z-90 flex items-center justify-center bg-[#0a0a0a]/76 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAnimatedClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        data-lenis-prevent
        className="dossier-frame flex max-h-[88vh] w-full max-w-3xl flex-col bg-[#111214]/92 text-[#f7f7f1] shadow-2xl backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#0a0a0a] bg-[#c7ff2e] px-6 py-4 text-[#0a0a0a]">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#0a0a0a]/75">
              {t.report.exportModalEyebrow}
            </p>
            <h2
              ref={titleRef}
              id="export-modal-title"
              className="font-display truncate text-2xl font-extrabold uppercase tracking-[0.03em]"
            >
              {t.report.exportModalTitle} ({session.fileName})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleAnimatedClose}
            aria-label="Close export modal"
            className="btn-tactile btn-obsidian shrink-0 px-3 py-1.5 font-mono text-xs font-bold"
          >
            ESC
          </button>
        </div>

        <div data-modal-scroll data-lenis-prevent className="overflow-y-auto overscroll-contain p-6">
          <div className="border border-[#c9d0d6]/30 bg-[#f7f7f1] p-6 text-[#0a0a0a]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#0a0a0a] pb-3.5">
              <div>
                <div className="inline-flex items-center gap-2 bg-[#0a0a0a] px-3 py-1.5 text-[#f7f7f1]">
                  <Image
                    src="/logo.png"
                    alt="VALMEDLS Logo"
                    width={22}
                    height={22}
                    className="h-5.5 w-5.5 shrink-0 object-cover"
                  />
                  <ValmedlsWordmark
                    className="font-display text-xl font-extrabold uppercase leading-none tracking-[0.18em] text-[#f7f7f1]"
                    mirrorClassName="text-[#c7ff2e]"
                    mirrorMarginClass="mr-[0.2em]"
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#3b3e45]">
                  {lang === "en"
                    ? "Cross-Software 3D Asset Validation Report — Forward Chaining (65 Rules)"
                    : "Laporan Validasi Aset 3D Lintas-Software — Forward Chaining (65 Aturan)"}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-block px-3 py-0.5 font-mono text-xs font-bold tracking-widest ${
                    session.overallStatus === "PASS"
                      ? "bg-[#10b981] text-[#0a0a0a]"
                      : session.overallStatus === "WARNING"
                        ? "bg-[#f59e0b] text-[#0a0a0a]"
                        : "bg-[#ef4444] text-white"
                  }`}
                >
                  {session.overallStatus}
                </span>
                <p className="mt-1 font-mono text-[10px] text-[#6f7780]">ID: {session.id}</p>
              </div>
            </div>

            <div className="mt-4 border-l-4 border-[#0a0a0a] bg-white p-3.5 text-xs leading-relaxed text-[#0a0a0a]">
              <strong className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#6f7780]">
                {t.report.exportExecSummary}
              </strong>
              {overallParagraph}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 bg-white p-3.5 font-mono text-[11px] sm:grid-cols-4">
              <div className="min-w-0">
                <span className="block text-[9px] uppercase text-[#6f7780]">
                  {lang === "en" ? "File" : "Berkas"}
                </span>
                <strong className="break-all">{session.fileName}</strong>
              </div>
              <div className="min-w-0">
                <span className="block text-[9px] uppercase text-[#6f7780]">
                  {lang === "en" ? "Route" : "Rute"}
                </span>
                <strong className="break-all">
                  {session.profile?.code || session.profileCode}
                </strong>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6f7780]">
                  {t.report.triangles}
                </span>
                <strong>{session.triangleCount?.toLocaleString(locale)}</strong>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6f7780]">
                  {lang === "en" ? "Findings" : "Temuan"}
                </span>
                <strong>
                  {criticalCount}C · {warningCount}W · {traceLogs.length} Step
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#c9d0d6]/16 bg-[#17191d]/85 px-6 py-4 backdrop-blur-md">
          <button
            type="button"
            onClick={() => exportSessionToJson(session, lang)}
            className="btn-tactile btn-outline px-5 py-2 font-display text-sm font-bold uppercase tracking-widest"
          >
            {t.report.downloadJson}
          </button>
          <button
            type="button"
            onClick={() => exportSessionToPdf(session, lang)}
            className="btn-tactile btn-lime px-6 py-2 font-display text-sm font-extrabold uppercase tracking-widest"
          >
            <span>{t.report.printPdf}</span>
            <ButtonArrow size={17} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
