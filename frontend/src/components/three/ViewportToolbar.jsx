"use client";

import { useEffect, useRef } from "react";

export default function ViewportToolbar({
  outlinerOpen,
  onToggleOutliner,
  nPanelOpen,
  onToggleNPanel,
  shadingMode,
  onSelectShading,
  xRayMode,
  onToggleXRay,
  overlaysMenuOpen,
  onToggleOverlaysMenu,
  onCloseOverlaysMenu,
  overlays,
  onToggleOverlay,
  showFloorGrid,
  onToggleFloorGrid,
  wireOverlay,
  onToggleWireOverlay,
  showStatsHud,
  onToggleStatsHud,
  showSkeleton,
  onToggleSkeleton,
  isRigged = false,
  lightingPreset,
  onSelectLightingPreset,
  uvCheckerActive,
  onToggleUvChecker,
  scaleRefActive,
  onToggleScaleRef,
  hasScaleConflict100x = false,
  cameraMode,
  onToggleCameraMode,
  autoRotate,
  onToggleAutoRotate,
  onFocusSelected,
  onScreenshot,
  isFullscreen,
  onToggleFullscreen,
  overlayCounts = {},
  t,
}) {
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!overlaysMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onCloseOverlaysMenu?.();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") onCloseOverlaysMenu?.();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [overlaysMenuOpen, onCloseOverlaysMenu]);

  const activeDiagnosticCount = [
    overlays.INVERTED_NORMALS,
    overlays.NON_MANIFOLD_EDGES,
    overlays.ZERO_AREA_FACES,
    overlays.DEGENERATE_TRIANGLES,
    overlays.LOOSE_GEOMETRY,
    overlays.PIVOT_OFFSET,
    overlays.UNWEIGHTED_VERTICES,
    overlays.BOUNDING_BOX_SCALE,
  ].filter(Boolean).length;
  const anyDiagnosticActive = activeDiagnosticCount > 0;

  return (
    <div className="relative z-30 flex min-h-10.5 flex-wrap items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#14161a] px-3 py-1.5 font-mono text-[10px] text-[#c9d0d6]">
      {/* LEFT GROUP: Outliner Toggle · Blender Shading Capsule · Overlays Popover */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Outliner Toggle (O) — symmetrical mirror of N-Panel toggle */}
        <button
          type="button"
          onClick={onToggleOutliner}
          title={t.viewport.outlinerToggleTip}
          aria-label={t.viewport.outlinerToggleTip}
          aria-pressed={outlinerOpen}
          className={`flex h-7 items-center justify-center gap-1.5 border px-2 font-mono text-[10px] font-bold transition-colors ${
            outlinerOpen
              ? "border-[#c7ff2e]/55 bg-[#c7ff2e]/14 text-[#c7ff2e]"
              : "border-[#c9d0d6]/16 bg-[#0c0e12] text-[#c9d0d6] hover:border-[#c9d0d6]/35 hover:text-[#f7f7f1]"
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2.5" width="12" height="11" stroke="currentColor" strokeWidth="1.3" />
            <line x1="6" y1="2.5" x2="6" y2="13.5" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          <span className="hidden xl:inline">O</span>
        </button>

        {/* Unified Shading Capsule: X-Ray + 3 Circular Blender Shading Buttons */}
        <div className="inline-flex h-7 items-center border border-[#c9d0d6]/16 bg-[#0c0e12]">
          <button
            type="button"
            onClick={onToggleXRay}
            title={t.viewport.xRayTitle}
            aria-label={t.viewport.xRayTitle}
            aria-pressed={xRayMode}
            className={`flex h-full w-7 items-center justify-center border-r border-[#c9d0d6]/14 transition-colors ${
              xRayMode
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-white/8 hover:text-white"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect
                x="2.2"
                y="2.2"
                width="7.2"
                height="7.2"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeDasharray="2 1.4"
              />
              <rect
                x="6.6"
                y="6.6"
                width="7.2"
                height="7.2"
                fill="currentColor"
                fillOpacity="0.24"
                stroke="currentColor"
                strokeWidth="1.4"
              />
            </svg>
          </button>

          <div className="flex h-full items-center gap-0.5 px-1">
            <button
              type="button"
              onClick={() => onSelectShading("wire")}
              title={t.viewport.shadingWire}
              aria-label={t.viewport.shadingWire}
              aria-pressed={shadingMode === "wire" && !overlays.INVERTED_NORMALS && !uvCheckerActive}
              className={`flex h-5.5 w-5.5 items-center justify-center rounded-full transition-colors ${
                shadingMode === "wire" && !overlays.INVERTED_NORMALS && !uvCheckerActive
                  ? "bg-[#3b82f6] text-white ring-1 ring-white/50"
                  : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="5.6" stroke="currentColor" strokeWidth="1.3" />
                <ellipse cx="8" cy="8" rx="2.6" ry="5.6" stroke="currentColor" strokeWidth="1.1" />
                <path d="M2.6 8H13.4M3.4 5.2H12.6M3.4 10.8H12.6" stroke="currentColor" strokeWidth="1" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onSelectShading("solid")}
              title={t.viewport.shadingSolid}
              aria-label={t.viewport.shadingSolid}
              aria-pressed={shadingMode === "solid" && !overlays.INVERTED_NORMALS && !uvCheckerActive}
              className={`flex h-5.5 w-5.5 items-center justify-center rounded-full transition-colors ${
                shadingMode === "solid" && !overlays.INVERTED_NORMALS && !uvCheckerActive
                  ? "bg-[#3b82f6] text-white ring-1 ring-white/50"
                  : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle
                  cx="8"
                  cy="8"
                  r="5.6"
                  fill="currentColor"
                  fillOpacity="0.88"
                  stroke="currentColor"
                  strokeWidth="1.1"
                />
                <path
                  d="M5.2 5.2C6.4 4.1 8.4 3.9 9.8 4.6"
                  stroke="#14161a"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.45"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onSelectShading("material")}
              title={t.viewport.shadingMaterial}
              aria-label={t.viewport.shadingMaterial}
              aria-pressed={shadingMode === "material" && !overlays.INVERTED_NORMALS && !uvCheckerActive}
              className={`flex h-5.5 w-5.5 items-center justify-center rounded-full transition-colors ${
                shadingMode === "material" && !overlays.INVERTED_NORMALS && !uvCheckerActive
                  ? "bg-[#3b82f6] text-white ring-1 ring-white/50"
                  : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="5.6" stroke="currentColor" strokeWidth="1.3" />
                <path d="M8 2.4A5.6 5.6 0 0 1 13.6 8H8V2.4Z" fill="currentColor" />
                <path d="M8 13.6A5.6 5.6 0 0 1 2.4 8H8V13.6Z" fill="currentColor" />
              </svg>
            </button>
          </div>
        </div>

        {/* Overlays Popover */}
        <div ref={popoverRef} className="relative">
          <button
            type="button"
            onClick={onToggleOverlaysMenu}
            title={t.viewport.overlaysTitle}
            aria-label={t.viewport.overlaysTitle}
            aria-expanded={overlaysMenuOpen}
            className={`flex h-7 items-center justify-center gap-1.5 border px-2.5 font-mono text-[10px] font-bold transition-colors ${
              overlaysMenuOpen || anyDiagnosticActive
                ? "border-[#c7ff2e]/55 bg-[#c7ff2e]/14 text-[#c7ff2e]"
                : "border-[#c9d0d6]/16 bg-[#0c0e12] text-[#c9d0d6] hover:border-[#c9d0d6]/35 hover:text-white"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="6.2" cy="8" r="4.1" fill="currentColor" fillOpacity="0.85" />
              <circle cx="10.2" cy="8" r="4.1" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            <span className="hidden sm:inline">{t.viewport.overlaysBtn}</span>
            {activeDiagnosticCount > 0 && (
              <span className="bg-[#c7ff2e] px-1 py-px text-[8px] font-extrabold leading-none text-[#0a0a0a] tabular-nums">
                {activeDiagnosticCount}
              </span>
            )}
            <span className="text-[8px] opacity-80">{overlaysMenuOpen ? "▲" : "▼"}</span>
          </button>

          {overlaysMenuOpen && (
            <div
              data-lenis-prevent
              className={`dossier-scroll absolute left-0 top-full z-40 mt-1.5 w-72 overflow-y-auto border border-[#c9d0d6]/25 bg-[#0e1013]/98 p-3 font-mono text-[10px] text-[#f7f7f1] shadow-2xl ${
                isFullscreen ? "max-h-[76vh]" : "max-h-[min(460px,62vh)]"
              }`}
            >
              <p className="border-b border-white/10 pb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c7ff2e]">
                {t.viewport.ovSectionDefects}
              </p>

              <div className="mt-1.5 space-y-1">
                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="inline-flex h-2.5 w-2.5 overflow-hidden rounded-full">
                      <span className="w-1/2 bg-[#2563eb]" />
                      <span className="w-1/2 bg-[#ef4444]" />
                    </span>
                    <span>{t.viewport.ovFaceOrientation}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={overlays.INVERTED_NORMALS}
                    onChange={(e) => onToggleOverlay("INVERTED_NORMALS", e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff2e63]" />
                    <span>{t.viewport.ovNonManifold}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {overlayCounts.nonManifold > 0 && (
                      <span className="text-[8px] text-[#fca5a5]">{overlayCounts.nonManifold}</span>
                    )}
                    <input
                      type="checkbox"
                      checked={overlays.NON_MANIFOLD_EDGES}
                      onChange={(e) => onToggleOverlay("NON_MANIFOLD_EDGES", e.target.checked)}
                      className="accent-[#c7ff2e]"
                    />
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rotate-45 bg-[#fbbf24]" />
                    <span>{t.viewport.ovZeroArea}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {overlayCounts.zeroArea > 0 && (
                      <span className="text-[8px] text-[#fcd34d]">{overlayCounts.zeroArea}</span>
                    )}
                    <input
                      type="checkbox"
                      checked={overlays.ZERO_AREA_FACES}
                      onChange={(e) => onToggleOverlay("ZERO_AREA_FACES", e.target.checked)}
                      className="accent-[#c7ff2e]"
                    />
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 bg-[#f97316]" />
                    <span>{t.viewport.ovDegenerate}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {overlayCounts.degenerate > 0 && (
                      <span className="text-[8px] text-[#fdba74]">{overlayCounts.degenerate}</span>
                    )}
                    <input
                      type="checkbox"
                      checked={overlays.DEGENERATE_TRIANGLES}
                      onChange={(e) => onToggleOverlay("DEGENERATE_TRIANGLES", e.target.checked)}
                      className="accent-[#c7ff2e]"
                    />
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#22d3ee]" />
                    <span>{t.viewport.ovLooseGeo}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {overlayCounts.looseGeo > 0 && (
                      <span className="text-[8px] text-[#67e8f9]">{overlayCounts.looseGeo}</span>
                    )}
                    <input
                      type="checkbox"
                      checked={overlays.LOOSE_GEOMETRY}
                      onChange={(e) => onToggleOverlay("LOOSE_GEOMETRY", e.target.checked)}
                      className="accent-[#c7ff2e]"
                    />
                  </span>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 border border-dashed border-[#c7ff2e]" />
                    <span>{t.viewport.ovPivotOffset}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={overlays.PIVOT_OFFSET}
                    onChange={(e) => onToggleOverlay("PIVOT_OFFSET", e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-2 px-1.5 py-1 ${
                    isRigged ? "cursor-pointer hover:bg-white/6" : "cursor-not-allowed opacity-45"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rotate-45 bg-[#ec4899]" />
                    <span>{t.viewport.ovUnweighted}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {overlayCounts.unweighted > 0 && (
                      <span className="text-[8px] text-[#f9a8d4]">{overlayCounts.unweighted}</span>
                    )}
                    <input
                      type="checkbox"
                      disabled={!isRigged}
                      checked={overlays.UNWEIGHTED_VERTICES}
                      onChange={(e) => onToggleOverlay("UNWEIGHTED_VERTICES", e.target.checked)}
                      className="accent-[#c7ff2e]"
                    />
                  </span>
                </label>
              </div>

              <p className="mt-2.5 border-b border-white/10 pb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9d0d6]">
                {t.viewport.ovSectionCore}
              </p>

              <div className="mt-1.5 space-y-1">
                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 border border-[#ff9922] bg-[#ff9922]/30" />
                    <span>{t.viewport.ovBBoxOnly}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={overlays.BOUNDING_BOX_SCALE}
                    onChange={(e) => onToggleOverlay("BOUNDING_BOX_SCALE", e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 border border-[#6f7780]" />
                    <span>{t.viewport.ovFloorGrid}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={showFloorGrid}
                    onChange={(e) => onToggleFloorGrid(e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 border border-[#c7ff2e]" />
                    <span>{t.viewport.ovScaleRef}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={scaleRefActive}
                    onChange={onToggleScaleRef}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 border border-[#c9d0d6]" />
                    <span>{t.viewport.ovWireOverlay}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={wireOverlay}
                    onChange={(e) => onToggleWireOverlay(e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 px-1.5 py-1 hover:bg-white/6">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 bg-[#c7ff2e]" />
                    <span>{t.viewport.ovStatsHud}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={showStatsHud}
                    onChange={(e) => onToggleStatsHud(e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-2 px-1.5 py-1 ${
                    isRigged ? "cursor-pointer hover:bg-white/6" : "cursor-not-allowed opacity-45"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full border border-[#38bdf8]" />
                    <span>{t.viewport.ovSkeleton}</span>
                  </span>
                  <input
                    type="checkbox"
                    disabled={!isRigged}
                    checked={showSkeleton}
                    onChange={(e) => onToggleSkeleton(e.target.checked)}
                    className="accent-[#c7ff2e]"
                  />
                </label>
              </div>

              {/* Compact Keyboard Shortcuts Legend */}
              <div className="mt-2.5 border-t border-white/10 pt-2">
                <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c7ff2e]">
                  {t.viewport.shortcutsTitle}
                </p>
                <div className="grid grid-cols-1 gap-1 text-[9px] text-[#9aa3ad]">
                  <div className="flex items-center justify-between">
                    <span>{t.viewport.scFocus}</span>
                    <kbd className="border border-[#c9d0d6]/30 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] font-bold text-[#f7f7f1]">
                      F
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t.viewport.scOutliner} / {t.viewport.scNPanel}</span>
                    <span className="flex gap-1">
                      <kbd className="border border-[#c9d0d6]/30 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] font-bold text-[#f7f7f1]">
                        O
                      </kbd>
                      <kbd className="border border-[#c9d0d6]/30 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] font-bold text-[#f7f7f1]">
                        N
                      </kbd>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t.viewport.scPerspOrtho}</span>
                    <kbd className="border border-[#c9d0d6]/30 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] font-bold text-[#f7f7f1]">
                      5
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t.viewport.scXRay}</span>
                    <kbd className="border border-[#c9d0d6]/30 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] font-bold text-[#f7f7f1]">
                      Alt+Z
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t.viewport.scViews}</span>
                    <kbd className="border border-[#c9d0d6]/30 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] font-bold text-[#f7f7f1]">
                      1 · 3 · 7
                    </kbd>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT GROUP: Lighting Capsule · Inspection Modes Capsule · Viewport Actions Capsule · N-Panel */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* 3 Lighting Presets Capsule */}
        <div
          role="group"
          aria-label={t.viewport.lightPresetLabel}
          className="inline-flex h-7 divide-x divide-[#c9d0d6]/12 border border-[#c9d0d6]/16 bg-[#0c0e12]"
        >
          {[
            { id: "studio", label: t.viewport.lightStudio, tip: t.viewport.lightStudioTip },
            { id: "neutral", label: t.viewport.lightNeutral, tip: t.viewport.lightNeutralTip },
            { id: "darkRim", label: t.viewport.lightDarkRim, tip: t.viewport.lightDarkRimTip },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectLightingPreset(preset.id)}
              title={preset.tip}
              aria-pressed={lightingPreset === preset.id}
              className={`flex h-full items-center px-2 text-[9px] font-bold uppercase transition-colors ${
                lightingPreset === preset.id
                  ? "bg-[#c7ff2e] text-[#0a0a0a]"
                  : "text-[#9aa3ad] hover:bg-white/8 hover:text-[#f7f7f1]"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Inspection Tools Capsule: UV Check · 1.75m Ref · Persp/Ortho */}
        <div className="inline-flex h-7 divide-x divide-[#c9d0d6]/12 border border-[#c9d0d6]/16 bg-[#0c0e12]">
          <button
            type="button"
            onClick={onToggleUvChecker}
            title={t.viewport.uvCheckerTip}
            aria-pressed={uvCheckerActive}
            className={`flex h-full items-center px-2 text-[9px] font-bold uppercase transition-colors ${
              uvCheckerActive
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-white/8 hover:text-white"
            }`}
          >
            {t.viewport.uvCheckerBtn}
          </button>

          <button
            type="button"
            onClick={onToggleScaleRef}
            title={t.viewport.scaleRefTip}
            aria-pressed={scaleRefActive}
            className={`flex h-full items-center px-2 text-[9px] font-bold transition-colors ${
              scaleRefActive
                ? hasScaleConflict100x
                  ? "bg-[#ef4444]/28 text-[#fca5a5]"
                  : "bg-[#c7ff2e] text-[#0a0a0a]"
                : hasScaleConflict100x
                  ? "bg-[#f59e0b]/15 text-[#fcd34d] hover:bg-[#f59e0b]/25"
                  : "text-[#c9d0d6] hover:bg-white/8 hover:text-white"
            }`}
          >
            {t.viewport.scaleRefBtn}
          </button>

          <button
            type="button"
            onClick={onToggleCameraMode}
            title={t.viewport.camToggleTip}
            aria-label={t.viewport.camToggleTip}
            aria-pressed={cameraMode === "ortho"}
            className={`flex h-full items-center px-2 text-[9px] font-bold uppercase transition-colors ${
              cameraMode === "ortho"
                ? "bg-[#c7ff2e]/18 text-[#c7ff2e]"
                : "text-[#c9d0d6] hover:bg-white/8 hover:text-white"
            }`}
          >
            {cameraMode === "ortho" ? t.viewport.camOrtho : t.viewport.camPersp}
          </button>
        </div>

        {/* Viewport Utility Capsule: Auto-Rotate · Focus · PNG · Fullscreen */}
        <div className="inline-flex h-7 divide-x divide-[#c9d0d6]/12 border border-[#c9d0d6]/16 bg-[#0c0e12]">
          <button
            type="button"
            onClick={onToggleAutoRotate}
            title={t.viewport.autoRotateTip}
            aria-label={t.viewport.autoRotateTip}
            aria-pressed={autoRotate}
            className={`flex h-full w-7 items-center justify-center transition-colors ${
              autoRotate
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-white/8 hover:text-white"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M13 8A5 5 0 1 1 11.4 4.3M11.4 2V4.6H8.8"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={onFocusSelected}
            title={t.viewport.focusSelectedTip}
            aria-label={t.viewport.focusSelectedTip}
            className="flex h-full w-7 items-center justify-center text-[#c9d0d6] transition-colors hover:bg-white/8 hover:text-[#c7ff2e]"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2.5 5.5V2.5H5.5M10.5 2.5H13.5V5.5M13.5 10.5V13.5H10.5M5.5 13.5H2.5V10.5"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="8" cy="8" r="1.6" fill="currentColor" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onScreenshot}
            title={t.viewport.screenshotTip}
            aria-label={t.viewport.screenshotTip}
            className="flex h-full w-7 items-center justify-center text-[#c9d0d6] transition-colors hover:bg-white/8 hover:text-[#c7ff2e]"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2 5H4.5L5.7 3.2H10.3L11.5 5H14V12.8H2V5Z"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="8" cy="8.8" r="2.2" stroke="currentColor" strokeWidth="1.3" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? t.viewport.exitFullscreenTip : t.viewport.fullscreenTip}
            aria-label={isFullscreen ? t.viewport.exitFullscreenTip : t.viewport.fullscreenTip}
            aria-pressed={isFullscreen}
            className={`flex h-full w-7 items-center justify-center transition-colors ${
              isFullscreen
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-white/8 hover:text-[#c7ff2e]"
            }`}
          >
            {isFullscreen ? (
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M6 2.5V6H2.5M10 2.5V6H13.5M13.5 10H10V13.5M2.5 10H6V13.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2.5 6V2.5H6M10 2.5H13.5V6M13.5 10V13.5H10M6 13.5H2.5V10"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
        </div>

        {/* N-Panel Toggle (N) — symmetrical mirror of Outliner toggle */}
        <button
          type="button"
          onClick={onToggleNPanel}
          title={t.viewport.nPanelToggleTip}
          aria-label={t.viewport.nPanelToggleTip}
          aria-pressed={nPanelOpen}
          className={`flex h-7 items-center justify-center gap-1.5 border px-2 font-mono text-[10px] font-bold transition-colors ${
            nPanelOpen
              ? "border-[#c7ff2e]/55 bg-[#c7ff2e]/14 text-[#c7ff2e]"
              : "border-[#c9d0d6]/16 bg-[#0c0e12] text-[#c9d0d6] hover:border-[#c9d0d6]/35 hover:text-[#f7f7f1]"
          }`}
        >
          <span className="hidden xl:inline">N</span>
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2.5" width="12" height="11" stroke="currentColor" strokeWidth="1.3" />
            <line x1="10" y1="2.5" x2="10" y2="13.5" stroke="currentColor" strokeWidth="1.3" />
          </svg>
        </button>
      </div>
    </div>
  );
}
