"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import RouteSelector from "./RouteSelector";
import AssetDropzone from "./AssetDropzone";
import ValidationReport, { ValidationVerdictTower } from "./ValidationReport";
import DossierBarcode from "@/components/common/DossierBarcode";
import { ButtonArrow, CornerArrowMark, CrosshairMark } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import AssetViewport3D from "@/components/three/AssetViewport3D";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";
import {
  DEMO_PRESETS,
  INITIAL_SESSIONS,
  buildFactsForLocalUpload,
  buildValidationSession,
} from "@/mock/mockData";
import { prependSession, useStoredProfiles, useStoredRules } from "@/lib/storage";

function formatExtensionToEnum(fileName) {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".glb")) return "GLB";
  if (lower.endsWith(".gltf")) return "GLTF";
  if (lower.endsWith(".fbx")) return "FBX";
  if (lower.endsWith(".obj")) return "OBJ";
  return "UNKNOWN";
}

export default function ValidateWorkspace() {
  const profiles = useStoredProfiles();
  const rules = useStoredRules();
  const pageRef = useRef(null);
  const viewportSectionRef = useRef(null);

  const [selectedProfileCode, setSelectedProfileCode] = useState(DEMO_PRESETS[0].profileCode);
  const [activePreset, setActivePreset] = useState(DEMO_PRESETS[0]);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [localStats, setLocalStats] = useState(null);
  const [customSession, setCustomSession] = useState(null);

  const [focusedMarker, setFocusedMarker] = useState(null);
  const [focusTick, setFocusTick] = useState(0);

  // Deliberate slow scroll-reveal + 1-by-1 text animations across the workspace
  useWorkspaceAnimations(pageRef, "validate");

  const session = useMemo(() => {
    if (customSession) return customSession;
    return buildValidationSession({
      id: INITIAL_SESSIONS[0].id,
      fileName: DEMO_PRESETS[0].fileName,
      fileFormat: DEMO_PRESETS[0].fileFormat,
      fileSizeMb: DEMO_PRESETS[0].fileSizeMb,
      profileCode: DEMO_PRESETS[0].profileCode,
      facts: DEMO_PRESETS[0].facts,
      rules,
      createdAt: INITIAL_SESSIONS[0].createdAt,
      demoMeshShape: DEMO_PRESETS[0].demoMeshShape,
      fixedProcessingMs: INITIAL_SESSIONS[0].processingMs,
    });
  }, [customSession, rules]);

  const executeValidation = useCallback(
    ({ profileCode, file, preset, geometryStats, persist = true }) => {
      let nextSession;
      if (file) {
        const format = formatExtensionToEnum(file.name);
        const sizeMb = Number((file.size / (1024 * 1024)).toFixed(2));
        const facts = buildFactsForLocalUpload({
          fileName: file.name,
          fileFormat: format,
          fileSizeMb: sizeMb,
          profileCode,
          geometryStats,
        });
        nextSession = buildValidationSession({
          fileName: file.name,
          fileFormat: format,
          fileSizeMb: sizeMb,
          profileCode,
          facts,
          rules,
          demoMeshShape: "turret",
        });
      } else {
        const p = preset || DEMO_PRESETS[0];
        nextSession = buildValidationSession({
          fileName: p.fileName,
          fileFormat: p.fileFormat,
          fileSizeMb: p.fileSizeMb,
          profileCode,
          facts: p.facts,
          rules,
          demoMeshShape: p.demoMeshShape,
        });
      }

      setCustomSession(nextSession);
      if (persist) {
        prependSession(nextSession);
      }
    },
    [rules]
  );

  const handleSelectProfile = (code) => {
    setSelectedProfileCode(code);
    executeValidation({
      profileCode: code,
      file: uploadedFile,
      preset: activePreset,
      geometryStats: localStats,
      persist: true,
    });
  };

  const handleFileAccepted = (file) => {
    setUploadedFile(file);
    setLocalStats(null);
    setFocusedMarker(null);
    executeValidation({
      profileCode: selectedProfileCode,
      file,
      preset: null,
      geometryStats: null,
      persist: true,
    });
  };

  const handleSelectPreset = (preset) => {
    setUploadedFile(null);
    setLocalStats(null);
    setActivePreset(preset);
    setSelectedProfileCode(preset.profileCode);
    setFocusedMarker(null);
    executeValidation({
      profileCode: preset.profileCode,
      file: null,
      preset,
      geometryStats: null,
      persist: true,
    });
  };

  const handleGeometryAnalyzed = useCallback(
    (stats) => {
      if (!uploadedFile) return;
      setLocalStats(stats);
      executeValidation({
        profileCode: selectedProfileCode,
        file: uploadedFile,
        preset: null,
        geometryStats: stats,
        persist: true,
      });
    },
    [uploadedFile, selectedProfileCode, executeValidation]
  );

  const handleHighlightMarker = (marker) => {
    setFocusedMarker(marker);
    setFocusTick((t) => t + 1);
    viewportSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const activeRulesCount = rules.filter((r) => r.isActive).length;

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      {/* Focused Centered 1280px Synthetic Logistics Industrial Dossier Rail */}
      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — Synthetic Logistics 3-Tone Dossier Masthead (Acid-Lime + Frosted Obsidian + Alabaster) */}
        <header
          data-scroll-reveal
          className="dossier-frame grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Left 2-Col Solid Acid-Lime Serial Strip (Echoing Image 2 Strip 1!) */}
          <div className="flex flex-row items-center justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a] lg:col-span-2 lg:flex-col lg:items-start lg:border-b-0 lg:border-r">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                SECTOR // 02
              </span>
              <span className="font-display mt-1 block text-5xl font-extrabold leading-none">
                FC65
              </span>
            </div>
            <div className="text-right font-mono text-[10px] font-bold uppercase leading-snug lg:text-left">
              <span className="block">ATURAN: {activeRulesCount}/{rules.length}</span>
              <span className="block opacity-75">05 DOMAIN AUDIT</span>
            </div>
          </div>

          {/* Center 6-Col Obsidian Display Headline */}
          <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-6">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f7780]">
              <span>VALMEDLS DOSSIER {"//"} PRA-IMPOR</span>
              <CrosshairMark size={22} className="text-[#c7ff2e]" />
            </div>

            <div className="my-4">
              <h1
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] text-[#f7f7f1] sm:text-6xl"
              >
                <span className="block">VALIDASI ASET 3D</span>
                <span className="mt-1 block text-[#c7ff2e]">FORWARD CHAINING</span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#c9d0d6]/16 pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#c9d0d6]">
              <span>04 RUTE · .GLB / .FBX / .OBJ</span>
              <span className="text-[#6f7780]">EXPLANATION FACILITY</span>
            </div>
          </div>

          {/* Right 4-Col Crisp Warm Alabaster Manifest Gate (Echoing Image 2 Strip 3 & 4!) */}
          <div className="flex flex-col justify-between border-t border-[#c9d0d6]/20 bg-[#f7f7f1] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>ROUTING GATE // ACTIVE</span>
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
              <span className="font-mono text-[10px] font-bold uppercase">STATUS: SIAP</span>
              <Link
                href="/history"
                className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
              >
                <span>Riwayat Sesi</span>
                <ButtonArrow size={17} />
              </Link>
            </div>
          </div>
        </header>

        {/* ROW 2 — Focused 5/7 Control Deck */}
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
              activePresetId={activePreset?.id}
              uploadedFile={uploadedFile}
              onFileAccepted={handleFileAccepted}
              onSelectPreset={handleSelectPreset}
            />
          </div>
        </div>

        {/* ROW 3 — Focused 8/4 Three.js Viewport (With Fixed Cursor Wheel Zoom!) + Verdict Tower */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div ref={viewportSectionRef} className="lg:col-span-8">
            <AssetViewport3D
              key={`${session.fileName}-${session.demoMeshShape || "demo"}-${session.fastMode ? "fast" : "3d"}`}
              file={uploadedFile}
              fileName={session.fileName}
              demoMeshShape={session.demoMeshShape || "turret"}
              triangleCount={session.triangleCount}
              defects={session.defects}
              metrics={session.metricsJson}
              focusedMarker={focusedMarker}
              focusTick={focusTick}
              onGeometryAnalyzed={handleGeometryAnalyzed}
            />
          </div>
          <div className="lg:col-span-4">
            <ValidationVerdictTower session={session} />
          </div>
        </div>

        {/* ROW 4 — Full Detailed Findings, Repair Steps & Inference Trace */}
        <ValidationReport
          session={session}
          onHighlightMarker={handleHighlightMarker}
          activeMarker={focusedMarker}
          includeTabs={true}
          hideTopSummary={true}
        />
      </div>
    </main>
  );
}
