"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import RouteSelector from "./RouteSelector";
import AssetDropzone from "./AssetDropzone";
import ValidationReport, { ValidationVerdictTower } from "./ValidationReport";
import DossierBarcode from "@/components/common/DossierBarcode";
import { ButtonArrow, CornerArrowMark, CrosshairMark, RouteArrowText } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import AssetViewport3D from "@/components/three/AssetViewport3D";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";
import { INITIAL_RULES, SOFTWARE_PROFILES } from "@/mock/mockData";
import { createSessionApi, fetchProfilesApi, fetchRulesApi } from "@/lib/apiClient";
import { useAuth } from "@/lib/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const VALID_API_FORMATS = new Set(["GLB", "GLTF", "FBX", "OBJ"]);

function formatExtensionToEnum(fileName) {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".glb")) return "GLB";
  if (lower.endsWith(".gltf")) return "GLTF";
  if (lower.endsWith(".fbx")) return "FBX";
  if (lower.endsWith(".obj")) return "OBJ";
  return "UNKNOWN";
}

function buildCreateSessionPayload(sessionObj) {
  return {
    profileCode: sessionObj.profileCode,
    fileName: sessionObj.fileName,
    fileFormat: sessionObj.fileFormat,
    fileSizeMb: Number(Number(sessionObj.fileSizeMb || 0).toFixed(2)),
    triangleCount: Math.max(0, Math.round(sessionObj.triangleCount || 0)),
    fastMode: Boolean(sessionObj.fastMode),
    overallStatus: sessionObj.overallStatus,
    processingMs: Math.max(1, Math.round(sessionObj.processingMs || 1)),
    metricsJson: sessionObj.metricsJson || {},
    defects: (sessionObj.defects || []).map((d) => ({
      ruleId: d.ruleId,
      ruleCode: d.ruleCode,
      domain: d.domain,
      severity: d.severity,
      message: d.message,
      fixSteps: d.fixSteps || "",
      visualMarkerJson: d.visualMarkerJson || null,
    })),
    traceLogs: (sessionObj.traceLogs || []).map((tr) => ({
      ruleId: tr.ruleId,
      ruleCode: tr.ruleCode,
      cycleStep: tr.cycleStep,
      conflictSetJson: Array.isArray(tr.conflictSetJson) ? tr.conflictSetJson : [],
      salienceUsed: tr.salienceUsed,
      specificityUsed: tr.specificityUsed,
      derivedFact: tr.derivedFact || "-",
      executedAt: tr.executedAt,
    })),
  };
}

export default function ValidateWorkspace() {
  const { lang, t } = useLanguage();
  const { isAuthenticated, openAuthModal, setHistoryStats, logout } = useAuth();

  const [profiles, setProfiles] = useState(SOFTWARE_PROFILES);
  const [rules, setRules] = useState(INITIAL_RULES);
  const [backendStatus, setBackendStatus] = useState("checking"); // "checking" | "online" | "offline"
  const [syncNotice, setSyncNotice] = useState("");
  const [verdictToast, setVerdictToast] = useState(null); // { seq, status, fileName, routeName, crit, warn, info }
  const [toastVisible, setToastVisible] = useState(false);
  const [showAnalyzingToast, setShowAnalyzingToast] = useState(false);
  const analyzingTimerRef = useRef(null);

  const pageRef = useRef(null);
  const viewportSectionRef = useRef(null);
  const workerRef = useRef(null);
  const requestIdRef = useRef(0);
  const pendingMetaRef = useRef(null);
  const profilesRef = useRef(profiles);
  const rulesRef = useRef(rules);
  const isAuthRef = useRef(isAuthenticated);
  const langRef = useRef(lang);
  const tRef = useRef(t);

  const [selectedProfileCode, setSelectedProfileCode] = useState(SOFTWARE_PROFILES[0].code);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [session, setSession] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [workerError, setWorkerError] = useState("");

  const [inspectedDefect, setInspectedDefect] = useState(null);
  const [inspectTick, setInspectTick] = useState(0);

  useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);

  useEffect(() => {
    rulesRef.current = rules;
  }, [rules]);

  useEffect(() => {
    isAuthRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    langRef.current = lang;
    tRef.current = t;
  }, [lang, t]);

  useEffect(() => {
    if (!verdictToast || !toastVisible) return undefined;
    const timer = window.setTimeout(() => setToastVisible(false), 5000);
    return () => window.clearTimeout(timer);
  }, [verdictToast, toastVisible]);

  useEffect(() => {
    return () => {
      if (analyzingTimerRef.current) {
        window.clearTimeout(analyzingTimerRef.current);
      }
    };
  }, []);

  useWorkspaceAnimations(pageRef, "validate", lang);

  // Load 4 software profiles & active rules from NestJS RESTful API
  useEffect(() => {
    let cancelled = false;

    async function loadKnowledgeBase() {
      try {
        const [apiProfiles, apiRules] = await Promise.all([
          fetchProfilesApi(),
          fetchRulesApi({ activeOnly: "true" }),
        ]);
        if (cancelled) return;
        if (Array.isArray(apiProfiles) && apiProfiles.length > 0) {
          setProfiles(apiProfiles);
        }
        if (Array.isArray(apiRules) && apiRules.length > 0) {
          setRules(apiRules);
        }
        setBackendStatus("online");
        setSyncNotice("");
      } catch {
        if (cancelled) return;
        setBackendStatus("offline");
        setSyncNotice("offline");
      }
    }

    loadKnowledgeBase();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistSessionToBackend = useCallback(
    async (localSession, expectedReqId = null) => {
      // Guest Mode: never call POST /api/sessions and never store sessions in localStorage
      if (!isAuthRef.current) {
        return;
      }
      if (!VALID_API_FORMATS.has(localSession.fileFormat)) {
        return;
      }

      try {
        const saved = await createSessionApi(buildCreateSessionPayload(localSession));
        if (expectedReqId !== null && expectedReqId !== requestIdRef.current) {
          return;
        }
        setBackendStatus("online");
        setSyncNotice("");
        setSession(saved);

        const nextCount = typeof saved.historyCount === "number" ? saved.historyCount : undefined;
        const nextLimit = typeof saved.historyLimit === "number" ? saved.historyLimit : 10;
        if (typeof nextCount === "number") {
          setHistoryStats({ count: nextCount, limit: nextLimit });
        }
      } catch (err) {
        if (expectedReqId !== null && expectedReqId !== requestIdRef.current) {
          return;
        }
        if (err?.isAuthExpired || err?.status === 401) {
          logout();
          return;
        }
        if (err?.isNetworkError) {
          setBackendStatus("offline");
          setSyncNotice("offline");
        } else {
          setSyncNotice(
            err?.message ||
              (langRef.current === "en"
                ? "Validation succeeded locally, but failed to save to PostgreSQL."
                : "Validasi berhasil dihitung, namun gagal menyimpan ke PostgreSQL.")
          );
        }
      }
    },
    [setHistoryStats, logout]
  );

  // Client-only Web Worker lifecycle (DOM-free real 5-domain 3D extractor + Forward Chaining)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const worker = new Worker(
      new URL("../../workers/validation.worker.js", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    worker.onmessage = (event) => {
      const msg = event?.data || {};
      if (msg.requestId !== requestIdRef.current) {
        return;
      }

      const meta = pendingMetaRef.current;
      if (!meta || meta.requestId !== msg.requestId) {
        setIsAnalyzing(false);
        return;
      }

      const currentProfiles = profilesRef.current;
      const matchedProfile =
        currentProfiles.find((p) => p.code === meta.profileCode) ||
        SOFTWARE_PROFILES.find((p) => p.code === meta.profileCode) ||
        SOFTWARE_PROFILES[0];

      const facts = msg.facts || {
        file_format: meta.fileFormat,
        file_size_mb: meta.fileSizeMb,
        mesh_count: 0,
        vertex_count: 0,
        triangle_count: 0,
      };
      const result = msg.result || {
        overallStatus: "FAIL",
        fastMode: false,
        defects: [],
        traceLogs: [],
        processingMs: 1,
      };

      const nextSession = {
        id: `session-${msg.requestId}-${meta.fileName}`,
        userId: null,
        profileId: matchedProfile.id,
        profileCode: matchedProfile.code,
        profile: matchedProfile,
        fileName: meta.fileName,
        fileFormat: meta.fileFormat,
        fileSizeMb: meta.fileSizeMb,
        triangleCount: facts.triangle_count || 0,
        fastMode: Boolean(result.fastMode),
        overallStatus: result.overallStatus,
        processingMs: result.processingMs || 1,
        metricsJson: facts,
        defects: result.defects || [],
        traceLogs: result.traceLogs || [],
        createdAt: msg.timestamp || new Date().toISOString(),
      };

      if (analyzingTimerRef.current) {
        window.clearTimeout(analyzingTimerRef.current);
        analyzingTimerRef.current = null;
      }
      setShowAnalyzingToast(false);
      setWorkerError(msg.parseError || "");
      setSession(nextSession);
      setInspectedDefect(null);
      setIsAnalyzing(false);

      const defectList = nextSession.defects || [];
      setVerdictToast({
        seq: msg.requestId,
        status: nextSession.overallStatus || "FAIL",
        fileName: nextSession.fileName,
        routeName: matchedProfile.name || matchedProfile.code,
        crit: defectList.filter((d) => d.severity === "CRITICAL").length,
        warn: defectList.filter((d) => d.severity === "WARNING").length,
        info: defectList.filter((d) => d.severity === "INFO").length,
      });
      setToastVisible(true);

      // Persist EXACTLY ONCE only when authenticated
      persistSessionToBackend(nextSession, msg.requestId);
    };

    worker.onerror = (err) => {
      if (analyzingTimerRef.current) {
        window.clearTimeout(analyzingTimerRef.current);
        analyzingTimerRef.current = null;
      }
      setShowAnalyzingToast(false);
      setIsAnalyzing(false);
      setWorkerError(
        langRef.current === "en"
          ? `Validation Web Worker error: ${err?.message || "Failed to process 3D file."}`
          : `Terjadi galat pada Web Worker validasi: ${err?.message || "Gagal memproses berkas 3D."}`
      );
    };

    worker.onmessageerror = () => {
      if (analyzingTimerRef.current) {
        window.clearTimeout(analyzingTimerRef.current);
        analyzingTimerRef.current = null;
      }
      setShowAnalyzingToast(false);
      setIsAnalyzing(false);
      setWorkerError(
        langRef.current === "en"
          ? "Unable to decode response payload from Validation Web Worker."
          : "Gagal membaca respons pesan dari Web Worker validasi."
      );
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [persistSessionToBackend]);

  const dispatchFileToWorker = useCallback(async (file, profileCode) => {
    const worker = workerRef.current;
    const reqId = requestIdRef.current + 1;
    requestIdRef.current = reqId;

    const fileFormat = formatExtensionToEnum(file.name);
    const fileSizeMb = Number((file.size / (1024 * 1024)).toFixed(2));

    pendingMetaRef.current = {
      requestId: reqId,
      fileName: file.name,
      fileFormat,
      fileSizeMb,
      profileCode,
    };

    setIsAnalyzing(true);
    setWorkerError("");
    if (analyzingTimerRef.current) {
      window.clearTimeout(analyzingTimerRef.current);
    }
    // Only show analyzing banner if parsing takes > 260ms so fast route switches never flicker
    analyzingTimerRef.current = window.setTimeout(() => {
      setShowAnalyzingToast(true);
    }, 260);

    try {
      const buffer = await file.arrayBuffer();
      if (reqId !== requestIdRef.current) return;

      if (!worker) {
        setIsAnalyzing(false);
        setWorkerError(
          langRef.current === "en"
            ? "Web Worker is unavailable in this browser."
            : "Web Worker tidak tersedia di peramban ini."
        );
        return;
      }

      worker.postMessage(
        {
          requestId: reqId,
          fileName: file.name,
          fileFormat,
          fileSizeMb,
          buffer,
          profileCode,
          rules: rulesRef.current,
        },
        [buffer]
      );
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setIsAnalyzing(false);
      setWorkerError(
        langRef.current === "en"
          ? `Failed to read buffer for ${file.name}: ${err?.message || "File could not be accessed."}`
          : `Gagal membaca buffer berkas ${file.name}: ${err?.message || "Berkas tidak dapat diakses."}`
      );
    }
  }, []);

  const handleSelectProfile = (code) => {
    setSelectedProfileCode(code);
    if (uploadedFile) {
      setInspectedDefect(null);
      dispatchFileToWorker(uploadedFile, code);
    }
  };

  const handleFileAccepted = (file) => {
    setUploadedFile(file);
    setInspectedDefect(null);
    dispatchFileToWorker(file, selectedProfileCode);
  };

  const handleInspectDefect = useCallback((defect, { scroll = true } = {}) => {
    if (!defect) {
      setInspectedDefect(null);
      return;
    }
    setInspectedDefect(defect);
    setInspectTick((tick) => tick + 1);
    if (scroll) {
      viewportSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  const activeRulesCount = rules.filter((r) => r.isActive).length;
  const viewportKey = uploadedFile
    ? `file-${uploadedFile.name}-${uploadedFile.lastModified}-${session?.fastMode ? "fast" : "3d"}`
    : "idle-viewport";

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — Synthetic Logistics 3-Tone Dossier Masthead */}
        <header data-scroll-reveal className="dossier-frame grid grid-cols-1 lg:grid-cols-12">
          {/* Left 2-Col Solid Acid-Lime Serial Strip */}
          <div className="flex flex-row items-center justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a] lg:col-span-2 lg:flex-col lg:items-start lg:border-b-0 lg:border-r">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                {t.validate.sector}
              </span>
              <span className="font-display mt-1 block text-5xl font-extrabold leading-none">
                FC65
              </span>
            </div>
            <div className="text-right font-mono text-[10px] font-bold uppercase leading-snug lg:text-left">
              <span className="block">
                {t.validate.rulesLabel}: {activeRulesCount}/{rules.length}
              </span>
              <span className="block opacity-75">{t.validate.domainAudit}</span>
            </div>
          </div>

          {/* Center 6-Col Obsidian Display Headline */}
          <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-6">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f7780]">
              <span>{t.validate.eyebrow}</span>
              <CrosshairMark size={22} className="text-[#c7ff2e]" />
            </div>

            <div className="my-4">
              <h1
                key={lang}
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] text-[#f7f7f1] sm:text-6xl"
              >
                <span className="block">{t.validate.headline1}</span>
                <span className="mt-1 block text-[#c7ff2e]">{t.validate.headline2}</span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#c9d0d6]/16 pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#c9d0d6]">
              <span>{t.validate.subInfo}</span>
              <span className={backendStatus === "online" ? "text-[#c7ff2e]" : "text-[#6f7780]"}>
                {backendStatus === "online"
                  ? t.validate.apiOnline
                  : backendStatus === "offline"
                    ? t.validate.apiOffline
                    : "EXPLANATION FACILITY"}
              </span>
            </div>
          </div>

          {/* Right 4-Col Crisp Warm Alabaster Manifest Gate */}
          <div className="flex flex-col justify-between border-t border-[#c9d0d6]/20 bg-[#f7f7f1] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>{t.validate.routingActive}</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-4">
              <DossierBarcode className="h-11 w-full" color="#0a0a0a" />
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] font-bold text-[#0a0a0a]/75">
                <span>VALMEDLS-FC65-2026</span>
                <span>04 PIPELINE</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#0a0a0a]/15 pt-3">
              <span className="font-mono text-[10px] font-bold uppercase">
                {isAnalyzing ? t.validate.statusBusy : t.validate.statusReady}
              </span>
              <Link
                href="/history"
                className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
              >
                <span>{t.validate.historyBtn}</span>
                <ButtonArrow size={17} />
              </Link>
            </div>
          </div>
        </header>

        {/* Non-Intrusive Guest Notice Banner */}
        {!isAuthenticated && (
          <div
            role="status"
            className="flex flex-col justify-between gap-3 border border-[#c9d0d6]/25 border-l-4 border-l-[#c7ff2e] bg-[#111214]/90 px-4 py-3 text-xs sm:flex-row sm:items-center"
          >
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c7ff2e]">
                [{t.validate.guestNoticeTitle}]
              </span>
              <p className="mt-0.5 leading-relaxed text-[#c9d0d6]">{t.validate.guestNoticeText}</p>
            </div>
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="btn-tactile btn-lime shrink-0 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-[0.12em]"
            >
              <span>{t.validate.guestLoginCta}</span>
              <ButtonArrow size={14} />
            </button>
          </div>
        )}

        {syncNotice && (
          <div
            role="status"
            className="border border-[#f59e0b]/60 bg-[#f59e0b]/12 px-4 py-3 font-mono text-xs text-[#fcd34d]"
          >
            <strong className="uppercase">[API NOTICE]</strong>{" "}
            {syncNotice === "offline"
              ? lang === "en"
                ? "Backend API (localhost:4000) is offline. Local seed rules remain active for live validation."
                : "Backend API (localhost:4000) tidak terhubung. Aturan seed lokal tetap aktif untuk validasi langsung."
              : syncNotice}
          </div>
        )}

        {workerError && (
          <div
            role="alert"
            className="border border-[#ef4444]/65 bg-[#ef4444]/14 px-4 py-3 font-mono text-xs text-[#fca5a5]"
          >
            <strong className="uppercase">[PARSER GUARD]</strong> {workerError}
          </div>
        )}

        {/* ROW 2 — Focused 5/7 Control Deck (Route Selector + Upload & Step-by-Step Guide) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <RouteSelector
              profiles={profiles}
              selectedCode={selectedProfileCode}
              onSelect={handleSelectProfile}
            />
          </div>
          <div className="lg:col-span-7">
            <AssetDropzone
              uploadedFile={uploadedFile}
              onFileAccepted={handleFileAccepted}
            />
          </div>
        </div>

        {/* ROW 3 — Focused 8/4 Blender-Style Three.js Viewport + Verdict Tower */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div ref={viewportSectionRef} className="lg:col-span-8">
            <AssetViewport3D
              key={viewportKey}
              file={uploadedFile}
              fileName={session?.fileName || uploadedFile?.name || ""}
              triangleCount={session?.triangleCount || 0}
              defects={session?.defects || []}
              metrics={session?.metricsJson || null}
              inspectedDefect={inspectedDefect}
              inspectTick={inspectTick}
              onInspectDefect={(defect) => handleInspectDefect(defect, { scroll: false })}
              onClearInspect={() => setInspectedDefect(null)}
            />
          </div>
          <div className="lg:col-span-4">
            <ValidationVerdictTower session={session} />
          </div>
        </div>

        {/* ROW 4 — Full Detailed Findings, Repair Steps & Inference Trace */}
        {session && (
          <ValidationReport
            session={session}
            onInspectDefect={(defect) => handleInspectDefect(defect, { scroll: true })}
            activeDefectId={inspectedDefect?.id || inspectedDefect?.ruleCode || null}
            includeTabs={true}
            hideTopSummary={true}
          />
        )}
      </div>

      {/* Single Unified Top-Center Floating Verdict Popup directly below Topbar (zero flicker on route switches) */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed left-1/2 top-20 z-60 w-[min(92vw,35rem)] -translate-x-1/2"
      >
        {(() => {
          const isShowingAnalyzing = showAnalyzingToast;
          const isOpen = isShowingAnalyzing || (toastVisible && Boolean(verdictToast));
          const st = verdictToast?.status;

          const cfg =
            st === "PASS"
              ? {
                  frame: "border-[#10b981]/80 border-l-4 border-l-[#10b981]",
                  badge: "bg-[#10b981] text-[#0a0a0a]",
                  title: t.report.verdictPass,
                  detail:
                    lang === "en"
                      ? `${verdictToast?.fileName} passed all 5-domain rules and is ready to import.`
                      : `${verdictToast?.fileName} lolos seluruh aturan 5 domain dan siap diimpor.`,
                }
              : st === "WARNING"
                ? {
                    frame: "border-[#f59e0b]/80 border-l-4 border-l-[#f59e0b]",
                    badge: "bg-[#f59e0b] text-[#0a0a0a]",
                    title: t.report.verdictWarn,
                    detail:
                      lang === "en"
                        ? `${verdictToast?.fileName} passed with ${verdictToast?.warn} warning(s) — review repair guide.`
                        : `${verdictToast?.fileName} layak bersyarat dengan ${verdictToast?.warn} peringatan — tinjau panduan perbaikan.`,
                  }
                : {
                    frame: "border-[#ef4444]/85 border-l-4 border-l-[#ef4444]",
                    badge: "bg-[#ef4444] text-white",
                    title: t.report.verdictFail,
                    detail:
                      lang === "en"
                        ? `${verdictToast?.fileName} blocked: ${verdictToast?.crit} critical & ${verdictToast?.warn} warning finding(s).`
                        : `${verdictToast?.fileName} tidak layak impor: ${verdictToast?.crit} temuan kritis & ${verdictToast?.warn} peringatan.`,
                  };

          return (
            <div
              role="status"
              className={`will-change-transform transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isOpen
                  ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                  : "pointer-events-none -translate-y-2.5 scale-[0.98] opacity-0"
              }`}
            >
              {isShowingAnalyzing ? (
                <div className="flex items-center justify-between gap-3 border border-[#c7ff2e]/80 border-l-4 border-l-[#c7ff2e] bg-[#111214]/96 px-4 py-3 font-mono text-xs font-bold text-[#c7ff2e] shadow-[0_18px_45px_rgba(0,0,0,0.82)] backdrop-blur-md">
                  <span className="truncate">{t.validate.analyzingBanner}</span>
                  <span className="shrink-0 animate-pulse">●</span>
                </div>
              ) : verdictToast ? (
                <div
                  className={`flex items-center justify-between gap-3 border bg-[#111214]/96 px-4 py-3 font-mono text-xs shadow-[0_18px_45px_rgba(0,0,0,0.82)] backdrop-blur-md transition-colors duration-300 ${cfg.frame}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`shrink-0 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] transition-colors duration-300 ${cfg.badge}`}
                    >
                      {st}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="font-display text-sm font-extrabold uppercase tracking-[0.06em] text-[#f7f7f1]">
                          {cfg.title}
                        </p>
                        {verdictToast.routeName && (
                          <span className="text-[10px] font-bold text-[#c7ff2e]">
                            <RouteArrowText name={verdictToast.routeName} arrowSize={11} />
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-[#c9d0d6]">{cfg.detail}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setToastVisible(false)}
                    aria-label={lang === "en" ? "Close notification" : "Tutup notifikasi"}
                    className="shrink-0 px-1.5 py-0.5 font-bold text-[#c9d0d6] hover:text-[#f7f7f1]"
                  >
                    ✕
                  </button>
                </div>
              ) : null}
            </div>
          );
        })()}
      </div>
    </main>
  );
}
