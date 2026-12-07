"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { animate, stagger } from "animejs";
import { SOFTWARE_PROFILES } from "@/mock/mockData";
import { useStoredSessions } from "@/lib/storage";
import { exportSessionToJson } from "@/lib/exportJson";
import DossierBarcode from "@/components/common/DossierBarcode";
import DossierSelect from "@/components/common/DossierSelect";
import { ButtonArrow, CornerArrowMark, CrosshairMark } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";

function formatTimestamp(iso) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso || "-";
  }
}

export default function HistoryView() {
  const sessions = useStoredSessions();
  const [routeFilter, setRouteFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const pageRef = useRef(null);
  const tbodyRef = useRef(null);

  useWorkspaceAnimations(pageRef, "history");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (routeFilter !== "ALL" && (s.profile?.code || s.profileCode) !== routeFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && s.overallStatus !== statusFilter) {
        return false;
      }
      if (
        q &&
        !(s.fileName || "").toLowerCase().includes(q) &&
        !(s.id || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sessions, routeFilter, statusFilter, query]);

  useEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rows = tbody.querySelectorAll("tr");
    if (!rows.length) return;
    animate(rows, {
      opacity: [0, 1],
      translateY: [14, 0],
      duration: 580,
      delay: stagger(45),
      ease: "outExpo",
      onComplete: () => {
        rows.forEach((r) => {
          r.style.transform = "";
        });
      },
    });
  }, [routeFilter, statusFilter, query]);

  const stats = useMemo(() => {
    let pass = 0;
    let warn = 0;
    let fail = 0;
    for (const s of sessions) {
      if (s.overallStatus === "PASS") pass += 1;
      else if (s.overallStatus === "WARNING") warn += 1;
      else fail += 1;
    }
    const denom = Math.max(1, sessions.length);
    return {
      total: sessions.length,
      pass,
      warn,
      fail,
      passPct: (pass / denom) * 100,
      warnPct: (warn / denom) * 100,
      failPct: (fail / denom) * 100,
    };
  }, [sessions]);

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      {/* Focused Centered 1280px Synthetic Logistics Industrial Dossier Rail */}
      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — 3-Tone Synthetic Logistics Audit Masthead */}
        <section
          data-scroll-reveal
          className="dossier-frame grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Left 4-Col Solid Electric Acid-Lime Block */}
          <div className="flex flex-col justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-6 text-[#0a0a0a] sm:p-7 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
              <span>SECTOR // 03 · AUDIT LEDGER</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-5">
              <h1
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] sm:text-6xl"
              >
                <span className="block">RIWAYAT SESI</span>
                <span className="mt-1.5 inline-block bg-[#0a0a0a] px-3 py-0.5 text-[#c7ff2e]">
                  VALIDASI 3D
                </span>
              </h1>
            </div>

            <div className="space-y-3 border-t border-[#0a0a0a]/20 pt-4">
              <DossierBarcode className="h-9 w-full" color="#0a0a0a" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider">
                  <CrosshairMark size={16} className="text-[#0a0a0a]" />
                  <span>{"//"} ARSIP FORWARD CHAINING</span>
                </span>
                <Link
                  href="/validate"
                  className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
                >
                  <span>+ Validasi Baru</span>
                  <ButtonArrow size={17} />
                </Link>
              </div>
            </div>
          </div>

          {/* Right 8-Col Dark Obsidian Telemetry Deck + Warm Alabaster Accent Ratio */}
          <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
              <span>DISTRIBUSI STATUS AUDIT {"//"} 04 RUTE PIPELINE</span>
              <CrosshairMark size={22} className="text-[#c7ff2e]" />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  idx: "01",
                  label: "Total Sesi",
                  value: stats.total,
                  color: "text-[#f7f7f1]",
                  accent: "border-t-[#f7f7f1]",
                },
                {
                  idx: "02",
                  label: "Layak (PASS)",
                  value: stats.pass,
                  color: "text-[#6ee7b7]",
                  accent: "border-t-[#10b981]",
                },
                {
                  idx: "03",
                  label: "Bersyarat (WARN)",
                  value: stats.warn,
                  color: "text-[#fcd34d]",
                  accent: "border-t-[#f59e0b]",
                },
                {
                  idx: "04",
                  label: "Tidak Layak (FAIL)",
                  value: stats.fail,
                  color: "text-[#fca5a5]",
                  accent: "border-t-[#ef4444]",
                },
              ].map((k) => (
                <div
                  key={k.label}
                  className={`flex h-full flex-col justify-between border border-[#c9d0d6]/16 border-t-2 bg-[#17191d]/72 p-4 backdrop-blur-md transition-colors hover:border-[#c7ff2e]/45 ${k.accent}`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                    <span className="text-[#c7ff2e]">{k.idx}</span>
                    <span className="text-[#6f7780]">SESI</span>
                  </div>
                  <span
                    className={`font-display mt-3 block text-5xl font-extrabold leading-none ${k.color}`}
                  >
                    {String(k.value).padStart(2, "0")}
                  </span>
                  <span className="mt-2 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#c9d0d6]">
                    {k.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-[#c9d0d6]/14 pt-4">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6]">
                <span>RASIO PASS / WARNING / FAIL</span>
                <span className="text-[#c7ff2e]">
                  {Math.round(stats.passPct)}% · {Math.round(stats.warnPct)}% ·{" "}
                  {Math.round(stats.failPct)}%
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden border border-[#c9d0d6]/25 bg-[#0a0a0a]">
                {stats.pass > 0 && (
                  <div className="h-full bg-[#10b981]" style={{ width: `${stats.passPct}%` }} />
                )}
                {stats.warn > 0 && (
                  <div className="h-full bg-[#f59e0b]" style={{ width: `${stats.warnPct}%` }} />
                )}
                {stats.fail > 0 && (
                  <div className="h-full bg-[#ef4444]" style={{ width: `${stats.failPct}%` }} />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ROW 2 — Filter Bar with Equal-Width 88×36px ALL / PASS / WARNING / FAIL Boxes */}
        <section
          data-scroll-reveal
          className="dossier-frame flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              id="history-search"
              name="historySearch"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama berkas atau ID sesi..."
              aria-label="Cari riwayat validasi"
              className="h-9 min-w-50 flex-1 border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none sm:max-w-sm"
            />

            <DossierSelect
              id="history-route"
              value={routeFilter}
              onChange={setRouteFilter}
              ariaLabel="Filter rute bolak-balik"
              className="w-full sm:w-58.75"
              options={[
                { value: "ALL", label: "Semua 4 Rute" },
                ...SOFTWARE_PROFILES.map((p) => ({
                  value: p.code,
                  label: p.name.replace("->", "→"),
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px]">
            {["ALL", "PASS", "WARNING", "FAIL"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`btn-tactile h-9 w-full border px-2 text-center font-bold sm:w-22 ${
                  statusFilter === st
                    ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                    : "border-[#c9d0d6]/22 bg-[#17191d] text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </section>

        {/* ROW 3 — Full 12-Col Industrial Audit Ledger Table */}
        <section
          data-scroll-reveal
          className="dossier-frame border-b-4 border-b-[#c7ff2e]"
        >
          <div className="overflow-x-auto overflow-y-hidden">
            <table className="w-full min-w-195 border-collapse text-left text-xs">
              <thead className="border-b border-[#c9d0d6]/20 bg-[#0a0a0a] font-mono text-[10px] uppercase tracking-wider text-[#c7ff2e]">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Waktu &amp; ID</th>
                  <th scope="col" className="px-5 py-3.5">Berkas Aset 3D</th>
                  <th scope="col" className="px-5 py-3.5">Rute Perpindahan</th>
                  <th scope="col" className="px-5 py-3.5">Segitiga</th>
                  <th scope="col" className="px-5 py-3.5">Temuan</th>
                  <th scope="col" className="px-5 py-3.5 text-center">Status</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody ref={tbodyRef} className="divide-y divide-[#c9d0d6]/12">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-[#6f7780]">
                      Tidak ditemukan sesi validasi sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => {
                    const crit = (s.defects || []).filter((d) => d.severity === "CRITICAL").length;
                    const warn = (s.defects || []).filter((d) => d.severity === "WARNING").length;
                    const statusBadge =
                      s.overallStatus === "PASS"
                        ? "border border-[#10b981]/65 bg-[#10b981]/18 text-[#6ee7b7]"
                        : s.overallStatus === "WARNING"
                          ? "border border-[#f59e0b]/65 bg-[#f59e0b]/18 text-[#fcd34d]"
                          : "border border-[#ef4444]/65 bg-[#ef4444]/18 text-[#fca5a5]";

                    return (
                      <tr key={s.id} className="transition-colors hover:bg-[#c7ff2e]/6">
                        <td className="whitespace-nowrap px-5 py-4 font-mono">
                          <span className="block font-semibold text-[#f7f7f1]">
                            {formatTimestamp(s.createdAt)}
                          </span>
                          <span className="text-[10px] text-[#6f7780]">{s.id}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="block break-all font-mono font-bold text-[#f7f7f1]">
                            {s.fileName}
                          </span>
                          <span className="font-mono text-[10px] text-[#6f7780]">
                            {s.fileFormat} · {s.fileSizeMb} MB · {s.processingMs} ms
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="font-display block text-base font-bold uppercase tracking-[0.03em] text-[#f7f7f1]">
                            {(s.profile?.name || s.profileCode).replace("->", "→")}
                          </span>
                          <span className="font-mono text-[10px] text-[#6f7780]">
                            {s.profile?.code || s.profileCode}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-mono">
                          <span className="block font-bold text-[#f7f7f1]">
                            {s.triangleCount?.toLocaleString("id-ID")}
                          </span>
                          {s.fastMode && (
                            <span className="mt-1 inline-block bg-[#c7ff2e] px-1.5 py-0.5 text-[9px] font-bold text-[#0a0a0a]">
                              MODE CEPAT
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-mono">
                          <span className="font-bold text-[#fca5a5]">{crit}C</span>
                          <span className="mx-1 text-[#6f7780]">/</span>
                          <span className="font-bold text-[#fcd34d]">{warn}W</span>
                          <span className="block text-[10px] text-[#6f7780]">
                            {s.traceLogs?.length || 0} siklus FC
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-center">
                          <span
                            className={`inline-flex h-7 w-22 items-center justify-center font-mono text-[10px] font-bold tracking-[0.12em] ${statusBadge}`}
                          >
                            {s.overallStatus}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/sessions/${s.id}`}
                              className="btn-tactile btn-lime px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-widest"
                            >
                              <span>Detail</span>
                              <ButtonArrow size={15} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => exportSessionToJson(s)}
                              className="btn-tactile btn-outline px-3 py-1.5 font-mono text-[10px] font-bold"
                            >
                              JSON
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
