"use client";

import { useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useStoredSessions } from "@/lib/storage";
import ValidationReport from "@/components/validation/ValidationReport";
import DossierBarcode from "@/components/common/DossierBarcode";
import { ButtonArrow, CornerArrowMark } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";

export default function SessionDetailView() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const sessions = useStoredSessions();
  const session = sessions.find((s) => s.id === id) || null;
  const pageRef = useRef(null);

  useWorkspaceAnimations(pageRef, id || "missing");

  if (!session) {
    return (
      <main ref={pageRef} className="relative min-h-screen pb-20 pt-28 text-[#f7f7f1]">
        <InteractiveTriangleBackdrop />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
          <div data-scroll-reveal className="dossier-frame mx-auto max-w-2xl">
            <div className="border-b border-[#0a0a0a] bg-[#c7ff2e] px-7 py-5 text-[#0a0a0a]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                404 // SESI TIDAK DITEMUKAN
              </p>
              <h1 className="font-display mt-1 break-all text-3xl font-extrabold uppercase">
                Sesi Audit {id} Tidak Tersedia
              </h1>
            </div>
            <div className="p-7">
              <p className="text-sm text-[#c9d0d6]">
                Jalankan validasi baru atau pilih salah satu sesi historis dari halaman Riwayat.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 text-xs">
                <Link
                  href="/history"
                  className="btn-tactile btn-outline px-5 py-2.5 font-display text-sm font-bold uppercase tracking-widest"
                >
                  <ButtonArrow size={16} direction="left" className="inline-block shrink-0" />
                  <span>Kembali ke Riwayat</span>
                </Link>
                <Link
                  href="/validate"
                  className="btn-tactile btn-lime px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-widest"
                >
                  <span>Buka Workspace</span>
                  <ButtonArrow size={17} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />
      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        <header data-scroll-reveal className="dossier-frame grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6f7780]">
              <Link
                href="/history"
                className="inline-flex items-center gap-1.5 font-bold text-[#c7ff2e] underline decoration-[#c7ff2e]/50 underline-offset-4 hover:text-[#f7f7f1]"
              >
                <ButtonArrow size={14} direction="left" className="inline-block shrink-0" />
                <span>RIWAYAT SESI</span>
              </Link>
              <span>/</span>
              <span className="break-all font-semibold text-[#c9d0d6]">{session.id}</span>
            </div>
            <h1
              data-text-slow-chars
              className="font-display mt-3 break-all text-4xl font-extrabold uppercase leading-[0.94] tracking-[0.01em] text-[#f7f7f1] sm:text-5xl"
            >
              {session.fileName}
            </h1>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#c9d0d6]/16 pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#c9d0d6]">
              <span>RUTE: {(session.profile?.name || session.profileCode).replace("->", "→")}</span>
              <span className="text-[#6f7780]">LAPORAN FORWARD CHAINING</span>
            </div>
          </div>

          <div className="flex flex-col justify-between border-t border-[#0a0a0a] bg-[#c7ff2e] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>DETAIL LAPORAN // FC-65</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-4">
              <DossierBarcode className="h-10 w-full" color="#0a0a0a" />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#0a0a0a]/20 pt-3">
              <span className="font-mono text-[10px] font-bold uppercase">
                {session.fileFormat} · {session.fileSizeMb} MB
              </span>
              <Link
                href="/validate"
                className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
              >
                <span>Validasi Lain</span>
                <ButtonArrow size={17} />
              </Link>
            </div>
          </div>
        </header>

        <ValidationReport session={session} includeTabs={true} />
      </div>
    </main>
  );
}
