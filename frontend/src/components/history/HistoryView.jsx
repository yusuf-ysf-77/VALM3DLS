"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { animate, stagger } from "animejs";
import { SOFTWARE_PROFILES } from "@/mock/mockData";
import { fetchProfilesApi, fetchSessionsApi } from "@/lib/apiClient";
import { exportSessionToJson } from "@/lib/exportJson";
import DossierBarcode from "@/components/common/DossierBarcode";
import DossierSelect from "@/components/common/DossierSelect";
import { ButtonArrow, CornerArrowMark, CrosshairMark, RouteArrowText } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";
import { useAuth } from "@/lib/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useLoadingPopup, useTrackLoading } from "@/components/common/LoadingPopupProvider";

function formatTimestamp(iso, locale) {
  try {
    return new Date(iso).toLocaleString(locale, {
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
  const { lang, t } = useLanguage();
  const { isTaskActive } = useLoadingPopup();
  const {
    user,
    accessToken,
    isAuthenticated,
    historyLimit,
    openAuthModal,
    setHistoryStats,
    logout,
  } = useAuth();

  const [sessions, setSessions] = useState([]);
  const [profiles, setProfiles] = useState(SOFTWARE_PROFILES);
  const [loadedToken, setLoadedToken] = useState(null);
  const [apiError, setApiError] = useState("");

  const [routeFilter, setRouteFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const pageRef = useRef(null);
  const tbodyRef = useRef(null);

  const locale = lang === "en" ? "en-US" : "id-ID";
  const maxQuota = historyLimit || 10;
  const loading = isAuthenticated && loadedToken !== accessToken;

  useTrackLoading(
    "history-fetch",
    loading,
    t.loading.loadingHistoryTitle,
    t.loading.loadingHistorySub
  );

  const pageReady = !loading && !isTaskActive("history-fetch");
  useWorkspaceAnimations(pageRef, `history-${isAuthenticated ? "auth" : "guest"}`, lang, pageReady);

  useEffect(() => {
    let cancelled = false;
    if (!isAuthenticated || !accessToken) return undefined;

    async function loadHistory() {
      try {
        const [apiSessions, apiProfiles] = await Promise.all([
          fetchSessionsApi(),
          fetchProfilesApi().catch(() => SOFTWARE_PROFILES),
        ]);
        if (cancelled) return;
        const list = Array.isArray(apiSessions) ? apiSessions : [];
        setSessions(list);
        setHistoryStats({ count: list.length, limit: maxQuota });
        if (Array.isArray(apiProfiles) && apiProfiles.length > 0) {
          setProfiles(apiProfiles);
        }
        setApiError("");
      } catch (err) {
        if (cancelled) return;
        if (err?.isAuthExpired || err?.status === 401) {
          logout();
          return;
        }
        setSessions([]);
        setApiError(
          lang === "en"
            ? "Unable to reach the PostgreSQL Backend API (localhost:4000). Please make sure the backend server is running."
            : "Backend API PostgreSQL (localhost:4000) tidak dapat dijangkau. Pastikan server backend sedang berjalan."
        );
      } finally {
        if (!cancelled) setLoadedToken(accessToken);
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, accessToken, maxQuota, setHistoryStats, logout, lang]);

  const activeSessions = useMemo(
    () => (isAuthenticated ? sessions : []),
    [isAuthenticated, sessions]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeSessions.filter((s) => {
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
  }, [activeSessions, routeFilter, statusFilter, query]);

  useEffect(() => {
    if (!pageReady) return;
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
  }, [pageReady, routeFilter, statusFilter, query, activeSessions.length]);

  const stats = useMemo(() => {
    let pass = 0;
    let warn = 0;
    let fail = 0;
    for (const s of activeSessions) {
      if (s.overallStatus === "PASS") pass += 1;
      else if (s.overallStatus === "WARNING") warn += 1;
      else fail += 1;
    }
    const denom = Math.max(1, activeSessions.length);
    return {
      total: activeSessions.length,
      pass,
      warn,
      fail,
      passPct: (pass / denom) * 100,
      warnPct: (warn / denom) * 100,
      failPct: (fail / denom) * 100,
    };
  }, [activeSessions]);

  const quotaPct = Math.min(100, Math.round((stats.total / Math.max(1, maxQuota)) * 100));

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — 3-Tone Synthetic Logistics Audit Masthead */}
        <section
          data-scroll-reveal
          data-scroll-stagger
          className="dossier-frame grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Left 4-Col Solid Electric Acid-Lime Block */}
          <div
            data-scroll-item
            className="flex flex-col justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-6 text-[#0a0a0a] sm:p-7 lg:col-span-4 lg:border-b-0 lg:border-r"
          >
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
              <span>{t.history.sector}</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-5">
              <h1
                key={lang}
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] sm:text-6xl"
              >
                <span className="block">{t.history.title1}</span>
                <span className="mt-1.5 inline-block bg-[#0a0a0a] px-3 py-0.5 text-[#c7ff2e]">
                  {t.history.title2}
                </span>
              </h1>
            </div>

            <div className="space-y-3 border-t border-[#0a0a0a]/20 pt-4">
              <DossierBarcode className="h-9 w-full" color="#0a0a0a" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider">
                  <CrosshairMark size={16} className="text-[#0a0a0a]" />
                  <span>{t.history.archiveTag}</span>
                </span>
                <Link
                  href="/validate"
                  className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
                >
                  <span>{t.history.newValidation}</span>
                  <ButtonArrow size={17} />
                </Link>
              </div>
            </div>
          </div>

          {/* Right 8-Col Dark Obsidian Telemetry Deck */}
          <div
            data-scroll-item
            className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-8"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
              <span>{t.history.distHeader}</span>
              <div className="flex items-center gap-2.5">
                {isAuthenticated && (
                  <span className="border border-[#c7ff2e]/45 bg-[#c7ff2e]/12 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#c7ff2e]">
                    {stats.total} / {maxQuota}
                  </span>
                )}
                <CrosshairMark size={22} className="text-[#c7ff2e]" />
              </div>
            </div>

            <div data-inner-stagger className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  idx: "01",
                  label: t.history.totalSessions,
                  value: isAuthenticated ? stats.total : 0,
                  color: "text-[#f7f7f1]",
                  accent: "border-t-[#f7f7f1]",
                },
                {
                  idx: "02",
                  label: t.history.passLabel,
                  value: isAuthenticated ? stats.pass : 0,
                  color: "text-[#6ee7b7]",
                  accent: "border-t-[#10b981]",
                },
                {
                  idx: "03",
                  label: t.history.warnLabel,
                  value: isAuthenticated ? stats.warn : 0,
                  color: "text-[#fcd34d]",
                  accent: "border-t-[#f59e0b]",
                },
                {
                  idx: "04",
                  label: t.history.failLabel,
                  value: isAuthenticated ? stats.fail : 0,
                  color: "text-[#fca5a5]",
                  accent: "border-t-[#ef4444]",
                },
              ].map((k) => (
                <div
                  key={k.idx}
                  data-inner-item
                  className={`flex h-full flex-col justify-between border border-[#c9d0d6]/16 border-t-2 bg-[#17191d]/72 p-4 backdrop-blur-md transition-colors hover:border-[#c7ff2e]/45 ${k.accent}`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                    <span className="text-[#c7ff2e]">{k.idx}</span>
                    <span className="text-[#6f7780]">{lang === "en" ? "REC" : "SESI"}</span>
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
                <span>{t.history.ratioLabel}</span>
                <span className="text-[#c7ff2e]">
                  {isAuthenticated && stats.total > 0
                    ? `${Math.round(stats.passPct)}% · ${Math.round(stats.warnPct)}% · ${Math.round(stats.failPct)}%`
                    : "0% · 0% · 0%"}
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden border border-[#c9d0d6]/25 bg-[#0a0a0a]">
                {isAuthenticated && stats.pass > 0 && (
                  <div data-bar-reveal className="h-full bg-[#10b981]" style={{ width: `${stats.passPct}%` }} />
                )}
                {isAuthenticated && stats.warn > 0 && (
                  <div data-bar-reveal className="h-full bg-[#f59e0b]" style={{ width: `${stats.warnPct}%` }} />
                )}
                {isAuthenticated && stats.fail > 0 && (
                  <div data-bar-reveal className="h-full bg-[#ef4444]" style={{ width: `${stats.failPct}%` }} />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* GUEST LOCKED VIEW — No fake INITIAL_SESSIONS or localStorage leaks */}
        {!isAuthenticated ? (
          <section data-scroll-reveal className="dossier-frame border-b-4 border-b-[#c7ff2e]">
            <div data-scroll-stagger className="grid grid-cols-1 lg:grid-cols-12">
              <div
                data-scroll-item
                className="flex flex-col justify-between border-b border-[#c9d0d6]/16 bg-[#111214]/90 p-7 sm:p-9 lg:col-span-8 lg:border-b-0 lg:border-r"
              >
                <div>
                  <span className="inline-flex items-center gap-2 border border-[#c7ff2e]/45 bg-[#c7ff2e]/12 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <rect
                        x="3"
                        y="7"
                        width="10"
                        height="7"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                    <span>{t.history.lockedEyebrow}</span>
                  </span>

                  <h2
                    key={`hl-${lang}`}
                    data-text-slow-chars
                    className="font-display mt-5 text-4xl font-extrabold uppercase leading-[0.95] text-[#f7f7f1] sm:text-5xl"
                  >
                    {t.history.lockedTitle}
                  </h2>

                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#c9d0d6]">
                    {t.history.lockedDesc}
                  </p>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openAuthModal("login")}
                    className="btn-tactile btn-lime px-6 py-3 font-display text-base font-extrabold uppercase tracking-[0.14em]"
                  >
                    <span>{t.history.lockedLoginBtn}</span>
                    <ButtonArrow size={18} />
                  </button>
                  <Link
                    href="/validate"
                    className="btn-tactile btn-outline px-6 py-3 font-display text-base font-bold uppercase tracking-[0.14em]"
                  >
                    <ButtonArrow size={16} direction="left" className="inline-block shrink-0" />
                    <span>{t.history.lockedBackValidate}</span>
                  </Link>
                </div>
              </div>

              <div
                data-scroll-item
                className="flex flex-col justify-between bg-[#f7f7f1] p-7 text-[#0a0a0a] lg:col-span-4"
              >
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
                    ROLLING QUOTA // PRIVATE LEDGER
                  </p>
                  <p className="font-display mt-2 text-4xl font-extrabold uppercase leading-none">
                    10 {lang === "en" ? "RECENT" : "TERBARU"}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-[#0a0a0a]/80">
                    {t.history.quotaBanner}
                  </p>
                </div>
                <div className="mt-6 border-t border-[#0a0a0a]/15 pt-4">
                  <DossierBarcode className="h-9 w-full" color="#0a0a0a" />
                  <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a]/75">
                    GOOGLE OAUTH · EMAIL &amp; PASSWORD
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Authenticated Rolling-10 Quota Bar */}
            <section
              data-scroll-reveal
              className="dossier-frame flex flex-col gap-3 border-l-4 border-l-[#c7ff2e] bg-[#111214]/90 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#c7ff2e]">
                  {user?.name || user?.email} · {t.nav.quotaLabel}: {stats.total} / {maxQuota}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#c9d0d6]">
                  {t.history.quotaBanner}
                </p>
              </div>
              <div className="w-full shrink-0 sm:w-44">
                <div className="mb-1 flex justify-between font-mono text-[10px] font-bold text-[#c9d0d6]">
                  <span>SLOT</span>
                  <span className="text-[#c7ff2e]">
                    {stats.total}/{maxQuota}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden border border-[#c9d0d6]/25 bg-[#0a0a0a]">
                  <div
                    className={`h-full transition-all ${
                      stats.total >= maxQuota ? "bg-[#f59e0b]" : "bg-[#c7ff2e]"
                    }`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>
            </section>

            {apiError && (
              <div
                role="alert"
                className="border border-[#ef4444]/65 bg-[#ef4444]/12 px-4 py-3 font-mono text-xs text-[#fca5a5]"
              >
                <strong className="uppercase">[API ERROR]</strong> {apiError}
              </div>
            )}

            {/* ROW 2 — Filter Bar */}
            <section
              data-scroll-reveal
              data-inner-stagger
              className="dossier-frame flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  id="history-search"
                  data-inner-item
                  name="historySearch"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.history.searchPlaceholder}
                  aria-label={t.history.searchPlaceholder}
                  className="h-9 min-w-50 flex-1 border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none sm:max-w-sm"
                />

                <div data-inner-item className="w-full sm:w-58.75">
                  <DossierSelect
                    id="history-route"
                    value={routeFilter}
                    onChange={setRouteFilter}
                    ariaLabel={t.history.allRoutes}
                    className="w-full"
                    options={[
                      { value: "ALL", label: t.history.allRoutes },
                      ...profiles.map((p) => ({
                        value: p.code,
                        label: p.name.replace("->", "→"),
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px]">
                {["ALL", "PASS", "WARNING", "FAIL"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    data-inner-item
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
                      <th scope="col" className="px-5 py-3.5">{t.history.colTime}</th>
                      <th scope="col" className="px-5 py-3.5">{t.history.colFile}</th>
                      <th scope="col" className="px-5 py-3.5">{t.history.colRoute}</th>
                      <th scope="col" className="px-5 py-3.5">{t.history.colTris}</th>
                      <th scope="col" className="px-5 py-3.5">{t.history.colFindings}</th>
                      <th scope="col" className="px-5 py-3.5 text-center">{t.history.colStatus}</th>
                      <th scope="col" className="px-5 py-3.5 text-right">{t.history.colAction}</th>
                    </tr>
                  </thead>
                  <tbody ref={tbodyRef} className="divide-y divide-[#c9d0d6]/12">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center font-mono text-[#c7ff2e]">
                          {t.history.loadingText}
                        </td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-[#c9d0d6]">
                          <p className="mx-auto max-w-xl">
                            {activeSessions.length === 0
                              ? t.history.emptyAccount
                              : t.history.emptyFilter}
                          </p>
                          {activeSessions.length === 0 && (
                            <div className="mt-4">
                              <Link
                                href="/validate"
                                className="btn-tactile btn-lime inline-flex px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-widest"
                              >
                                <span>{t.history.newValidation}</span>
                                <ButtonArrow size={16} />
                              </Link>
                            </div>
                          )}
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
                                {formatTimestamp(s.createdAt, locale)}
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
                                <RouteArrowText
                                  name={s.profile?.name || s.profileCode}
                                  arrowSize={14}
                                />
                              </span>
                              <span className="font-mono text-[10px] text-[#6f7780]">
                                {s.profile?.code || s.profileCode}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 font-mono">
                              <span className="block font-bold text-[#f7f7f1]">
                                {s.triangleCount?.toLocaleString(locale)}
                              </span>
                              {s.fastMode && (
                                <span className="mt-1 inline-block bg-[#c7ff2e] px-1.5 py-0.5 text-[9px] font-bold text-[#0a0a0a]">
                                  {lang === "en" ? "FAST MODE" : "MODE CEPAT"}
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 font-mono">
                              <span className="font-bold text-[#fca5a5]">{crit}C</span>
                              <span className="mx-1 text-[#6f7780]">/</span>
                              <span className="font-bold text-[#fcd34d]">{warn}W</span>
                              <span className="block text-[10px] text-[#6f7780]">
                                {s.traceLogs?.length || 0}{" "}
                                {lang === "en" ? "FC cycles" : "siklus FC"}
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
                                  <span>{t.history.detailBtn}</span>
                                  <ButtonArrow size={15} />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => exportSessionToJson(s, lang)}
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
          </>
        )}
      </div>
    </main>
  );
}
