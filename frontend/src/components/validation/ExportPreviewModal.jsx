"use client";

import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { animate, splitText, stagger } from "animejs";
import { useLenisControl } from "@/components/common/SmoothScrollProvider";
import { exportSessionToJson } from "@/lib/exportJson";
import { exportSessionToPdf } from "@/lib/exportPdf";
import { generateOverallSummaryParagraph } from "@/lib/diagnosticSummary";
import ValmedlsWordmark from "@/components/common/ValmedlsWordmark";
import { ButtonArrow } from "@/components/common/DossierMarks";

export default function ExportPreviewModal({ session, open, onClose }) {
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
    animate(backdrop, {
      opacity: [1, 0],
      duration: 240,
      ease: "outQuad",
    });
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

    // Pause Lenis smooth scrolling WITHOUT causing root overflow:clip layout/scroll jump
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

    // Smooth Anime.js dossier entrance animation + slow 1-by-1 modal title reveal
    let titleSplitter = null;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!prefersReduced) {
      if (backdropRef.current) {
        animate(backdropRef.current, {
          opacity: [0, 1],
          duration: 340,
          ease: "outQuad",
        });
      }
      if (panelRef.current) {
        animate(panelRef.current, {
          opacity: [0, 1],
          translateY: [32, 0],
          scale: [0.955, 1],
          duration: 480,
          ease: "outExpo",
        });
        const innerItems = panelRef.current.querySelectorAll("[data-modal-stagger]");
        if (innerItems.length) {
          animate(innerItems, {
            opacity: [0, 1],
            translateY: [14, 0],
            duration: 420,
            delay: stagger(65, { start: 110 }),
            ease: "outExpo",
          });
        }
      }
      if (titleRef.current) {
        try {
          titleSplitter = splitText(titleRef.current, { chars: true });
          if (titleSplitter?.chars?.length) {
            animate(titleSplitter.chars, {
              opacity: [0, 1],
              translateY: [18, 0],
              duration: 840,
              delay: stagger(36, { start: 160 }),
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
        // Ignore cleanup mismatch
      }
      window.removeEventListener("wheel", preventBgWheel);
      window.removeEventListener("keydown", onKeyDown);
      startLenis();
    };
  }, [open, stopLenis, startLenis, handleAnimatedClose]);

  if (!open || !session || typeof document === "undefined") return null;

  const defects = session.defects || [];
  const traceLogs = session.traceLogs || [];
  const overallParagraph = generateOverallSummaryParagraph(session);
  const criticalCount = defects.filter((d) => d.severity === "CRITICAL").length;
  const warningCount = defects.filter((d) => d.severity === "WARNING").length;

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
        <div
          data-modal-stagger
          className="flex items-center justify-between gap-3 border-b border-[#0a0a0a] bg-[#c7ff2e] px-6 py-4 text-[#0a0a0a]"
        >
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#0a0a0a]/75">
              VALMEDLS // EKSPOR LAPORAN FORWARD CHAINING
            </p>
            <h2
              ref={titleRef}
              id="export-modal-title"
              className="font-display truncate text-2xl font-extrabold uppercase tracking-[0.03em]"
            >
              Pratinjau Laporan ({session.fileName})
            </h2>
          </div>
          <button
            type="button"
            onClick={handleAnimatedClose}
            aria-label="Tutup modal ekspor"
            className="btn-tactile btn-obsidian shrink-0 px-3 py-1.5 font-mono text-xs font-bold"
          >
            ESC
          </button>
        </div>

        <div data-modal-scroll data-lenis-prevent className="overflow-y-auto overscroll-contain p-6">
          <div
            data-modal-stagger
            className="border border-[#c9d0d6]/30 bg-[#f7f7f1] p-6 text-[#0a0a0a]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#0a0a0a] pb-3.5">
              <div>
                <div className="inline-flex items-center gap-2 bg-[#0a0a0a] px-3 py-1.5 text-[#f7f7f1]">
                  <span className="flex h-5 w-5 items-center justify-center bg-[#c7ff2e] text-[#0a0a0a]">
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M8 1.5L14 5V11L8 14.5L2 11V5L8 1.5Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <path
                        d="M2 5L8 8.5L14 5M8 8.5V14.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </span>
                  <ValmedlsWordmark
                    className="font-display text-xl font-extrabold uppercase leading-none tracking-[0.18em] text-[#f7f7f1]"
                    mirrorClassName="text-[#c7ff2e]"
                    mirrorMarginClass="mr-[0.2em]"
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#3b3e45]">
                  Laporan Validasi Aset 3D Lintas-Software — Forward Chaining (65 Aturan)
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
                Ringkasan Eksekutif Validasi
              </strong>
              {overallParagraph}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 bg-white p-3.5 font-mono text-[11px] sm:grid-cols-4">
              <div className="min-w-0">
                <span className="block text-[9px] uppercase text-[#6f7780]">Berkas</span>
                <strong className="break-all">{session.fileName}</strong>
              </div>
              <div className="min-w-0">
                <span className="block text-[9px] uppercase text-[#6f7780]">Rute</span>
                <strong className="break-all">
                  {session.profile?.code || session.profileCode}
                </strong>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6f7780]">Segitiga</span>
                <strong>{session.triangleCount?.toLocaleString("id-ID")}</strong>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6f7780]">Temuan</span>
                <strong>
                  {criticalCount}C · {warningCount}W · {traceLogs.length} Step
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div
          data-modal-stagger
          className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#c9d0d6]/16 bg-[#17191d]/85 px-6 py-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => exportSessionToJson(session)}
            className="btn-tactile btn-outline px-5 py-2 font-display text-sm font-bold uppercase tracking-widest"
          >
            Unduh JSON
          </button>
          <button
            type="button"
            onClick={() => exportSessionToPdf(session)}
            className="btn-tactile btn-lime px-6 py-2 font-display text-sm font-extrabold uppercase tracking-widest"
          >
            <span>Cetak / Simpan PDF</span>
            <ButtonArrow size={17} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
