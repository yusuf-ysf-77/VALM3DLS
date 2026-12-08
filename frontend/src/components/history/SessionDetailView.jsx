"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { fetchSessionByIdApi } from "@/lib/apiClient";
import ValidationReport from "@/components/validation/ValidationReport";
import DossierBarcode from "@/components/common/DossierBarcode";
import { ButtonArrow, CornerArrowMark, RouteArrowText } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";
import { useAuth } from "@/lib/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useLoadingPopup, useTrackLoading } from "@/components/common/LoadingPopupProvider";

export default function SessionDetailView() {
  const { lang, t } = useLanguage();
  const { isTaskActive } = useLoadingPopup();
  const { isAuthenticated, accessToken, openAuthModal, logout } = useAuth();
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [session, setSession] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);
  const [apiError, setApiError] = useState("");
  const pageRef = useRef(null);

  const requestKey = isAuthenticated && accessToken && id ? `${accessToken}:${id}` : null;
  const loading = Boolean(requestKey && loadedKey !== requestKey);

  useTrackLoading(
    "session-detail-fetch",
    loading,
    t.loading.loadingDetailTitle,
    t.loading.loadingDetailSub
  );

  useEffect(() => {
    let cancelled = false;
    if (!requestKey || !id) return undefined;

    async function loadDetail() {
      try {
        const data = await fetchSessionByIdApi(id);
        if (cancelled) return;
        setSession(data);
        setApiError("");
      } catch (err) {
        if (cancelled) return;
        if (err?.isAuthExpired || err?.status === 401) {
          logout();
          return;
        }
        setSession(null);
        if (err?.isNetworkError) {
          setApiError(
            lang === "en"
              ? "Backend API (localhost:4000) is unreachable."
              : "Backend API (localhost:4000) tidak dapat dijangkau."
          );
        } else {
          setApiError("");
        }
      } finally {
        if (!cancelled) setLoadedKey(requestKey);
      }
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [requestKey, id, logout, lang]);

  const pageReady = !loading && !isTaskActive("session-detail-fetch");

  useWorkspaceAnimations(
    pageRef,
    !isAuthenticated ? "locked" : session?.id || (loading ? "loading" : "missing"),
    lang,
    pageReady
  );

  if (!isAuthenticated) {
    return (
      <main ref={pageRef} className="relative min-h-screen pb-20 pt-28 text-[#f7f7f1]">
        <InteractiveTriangleBackdrop />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
          <div data-scroll-reveal className="dossier-frame mx-auto max-w-2xl border-b-4 border-b-[#c7ff2e]">
            <div className="border-b border-[#0a0a0a] bg-[#c7ff2e] px-7 py-5 text-[#0a0a0a]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                {t.history.lockedEyebrow}
              </p>
              <h1
                key={`sd-locked-${lang}`}
                data-text-slow-chars
                className="font-display mt-1 text-3xl font-extrabold uppercase"
              >
                {t.history.lockedTitle}
              </h1>
            </div>
            <div className="p-7">
              <p className="text-sm leading-relaxed text-[#c9d0d6]">{t.history.lockedDesc}</p>
              <div className="mt-6 flex flex-wrap gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => openAuthModal("login")}
                  className="btn-tactile btn-lime px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-widest"
                >
                  <span>{t.history.lockedLoginBtn}</span>
                  <ButtonArrow size={17} />
                </button>
                <Link
                  href="/validate"
                  className="btn-tactile btn-outline px-5 py-2.5 font-display text-sm font-bold uppercase tracking-widest"
                >
                  <ButtonArrow size={16} direction="left" className="inline-block shrink-0" />
                  <span>{t.history.lockedBackValidate}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main ref={pageRef} className="relative min-h-screen pb-20 pt-28 text-[#f7f7f1]">
        <InteractiveTriangleBackdrop />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
          <div className="dossier-frame mx-auto max-w-2xl p-8 text-center font-mono text-xs text-[#c7ff2e]">
            {t.history.loadingText}
          </div>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main ref={pageRef} className="relative min-h-screen pb-20 pt-28 text-[#f7f7f1]">
        <InteractiveTriangleBackdrop />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
          <div data-scroll-reveal className="dossier-frame mx-auto max-w-2xl">
            <div className="border-b border-[#0a0a0a] bg-[#c7ff2e] px-7 py-5 text-[#0a0a0a]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                {t.history.detailNotFoundEyebrow}
              </p>
              <h1
                key={`sd-404-${lang}`}
                data-text-slow-chars
                className="font-display mt-1 break-all text-3xl font-extrabold uppercase"
              >
                {t.history.detailNotFoundTitle} ({id})
              </h1>
            </div>
            <div className="p-7">
              {apiError && (
                <p className="mb-3 border border-[#ef4444]/60 bg-[#ef4444]/12 px-3 py-2 font-mono text-xs text-[#fca5a5]">
                  {apiError}
                </p>
              )}
              <p className="text-sm text-[#c9d0d6]">{t.history.detailNotFoundDesc}</p>
              <div className="mt-6 flex flex-wrap gap-3 text-xs">
                <Link
                  href="/history"
                  className="btn-tactile btn-outline px-5 py-2.5 font-display text-sm font-bold uppercase tracking-widest"
                >
                  <ButtonArrow size={16} direction="left" className="inline-block shrink-0" />
                  <span>{t.history.detailBack}</span>
                </Link>
                <Link
                  href="/validate"
                  className="btn-tactile btn-lime px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-widest"
                >
                  <span>{t.history.detailValidateOther}</span>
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
        <header
          data-scroll-reveal
          data-scroll-stagger
          className="dossier-frame grid grid-cols-1 lg:grid-cols-12"
        >
          <div
            data-scroll-item
            className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-8"
          >
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6f7780]">
              <Link
                href="/history"
                className="inline-flex items-center gap-1.5 font-bold text-[#c7ff2e] underline decoration-[#c7ff2e]/50 underline-offset-4 hover:text-[#f7f7f1]"
              >
                <ButtonArrow size={14} direction="left" className="inline-block shrink-0" />
                <span>{t.history.detailBack}</span>
              </Link>
              <span>/</span>
              <span className="break-all font-semibold text-[#c9d0d6]">{session.id}</span>
            </div>
            <h1
              key={`${session.id}-${lang}`}
              data-text-slow-chars
              className="font-display mt-3 break-all text-4xl font-extrabold uppercase leading-[0.94] tracking-[0.01em] text-[#f7f7f1] sm:text-5xl"
            >
              {session.fileName}
            </h1>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#c9d0d6]/16 pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#c9d0d6]">
              <span className="inline-flex items-center gap-1.5">
                <span>{lang === "en" ? "ROUTE:" : "RUTE:"}</span>
                <RouteArrowText name={session.profile?.name || session.profileCode} arrowSize={12} />
              </span>
              <span className="text-[#6f7780]">
                {lang === "en" ? "FORWARD CHAINING REPORT" : "LAPORAN FORWARD CHAINING"}
              </span>
            </div>
          </div>

          <div
            data-scroll-item
            className="flex flex-col justify-between border-t border-[#0a0a0a] bg-[#c7ff2e] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0"
          >
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>{lang === "en" ? "AUDIT DETAIL // FC-65" : "DETAIL LAPORAN // FC-65"}</span>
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
                <span>{t.history.detailValidateOther}</span>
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
