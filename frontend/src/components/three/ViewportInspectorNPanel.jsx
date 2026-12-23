"use client";

import { useEffect, useRef } from "react";
import UvInspectorCanvas from "./UvInspectorCanvas";
import { ButtonArrow } from "@/components/common/DossierMarks";

function fmtNum(v, digits = 2) {
  if (!Number.isFinite(v)) return "0.00";
  if (Math.abs(v) < 0.01 && v !== 0) return v.toFixed(4);
  if (Math.abs(v) >= 100) return v.toFixed(1);
  return v.toFixed(digits);
}

export default function ViewportInspectorNPanel({
  activeTab = "object",
  onTabChange,
  onCollapse,
  sceneData = null,
  displayStats,
  metrics = null,
  activeProfile = null,
  selectedMeshUuid = null,
  selectedMaterialUuid = null,
  selectedBoneUuid = null,
  onClearSelectMesh,
  uvCheckerActive = false,
  onToggleUvChecker,
  pivotOverlayActive = false,
  onTogglePivotOverlay,
  unweightedOverlayActive = false,
  onToggleUnweightedOverlay,
  sortedDefects = [],
  activeDefectKey = null,
  onInspectDefect,
  localizeDefect,
  hasScaleConflict100x = false,
  isFullscreen = false,
  t,
  locale = "id-ID",
}) {
  const meshes = sceneData?.meshes || [];
  const selectedMesh = selectedMeshUuid
    ? meshes.find((m) => m.uuid === selectedMeshUuid) || null
    : null;

  const materials = sceneData?.materials || [];
  const bones = sceneData?.bones || [];
  const selectedBone = selectedBoneUuid
    ? bones.find((b) => b.uuid === selectedBoneUuid) || null
    : null;
  const matCardRefs = useRef(new Map());

  useEffect(() => {
    if (activeTab !== "material" || !selectedMaterialUuid) return;
    const el = matCardRefs.current.get(selectedMaterialUuid);
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [activeTab, selectedMaterialUuid]);
  const matSum = sceneData?.materialSummary || {
    totalMaterials: displayStats?.materialCount || 0,
    emptySlotCount: 0,
    npotTextureCount: 0,
    over4kTextureCount: 0,
    normalMapCount: 0,
    detectedNormalConvention: "UNKNOWN",
  };
  const rigSum = sceneData?.rigSummary || {
    isRigged: Boolean(displayStats?.isRigged),
    boneCount: displayStats?.boneCount || 0,
    hasArmatureRootBone: false,
    leafEndBonesCount: 0,
    duplicateBoneNames: 0,
    duplicateBoneList: [],
    hasNonUniformBoneScale: false,
    maxBoneInfluences: 0,
    unweightedVerticesCount: 0,
    unnormalizedSkinWeightsCount: 0,
  };

  // Merge Three.js real-time extraction with Web Worker 5-domain metrics for complete fidelity
  const emptySlots = Math.max(matSum.emptySlotCount, metrics?.unused_material_slots || 0);
  const npotCount = Math.max(matSum.npotTextureCount, metrics?.non_power_of_two_textures || 0);
  const over4kCount = Math.max(
    matSum.over4kTextureCount,
    (metrics?.max_texture_resolution || 0) > 4096 ? 1 : 0
  );
  const hasNormalMap = matSum.normalMapCount > 0 || Boolean(metrics?.has_normal_map);
  const detectedNormConv =
    matSum.detectedNormalConvention !== "UNKNOWN"
      ? matSum.detectedNormalConvention
      : metrics?.detected_normal_convention || "UNKNOWN";
  const expectedNormConv = activeProfile?.normalConvention || "DIRECTX";
  const normStatus = !hasNormalMap
    ? "NONE"
    : detectedNormConv === "UNKNOWN"
      ? "UNKNOWN"
      : detectedNormConv === expectedNormConv
        ? "MATCH"
        : "CONFLICT";

  const isRigged = rigSum.isRigged || Boolean(metrics?.is_rigged);
  const hasArmatureRoot = rigSum.hasArmatureRootBone || Boolean(metrics?.has_armature_root_bone);
  const leafBonesCount = Math.max(rigSum.leafEndBonesCount, metrics?.leaf_end_bones_count || 0);
  const dupBoneCount = Math.max(rigSum.duplicateBoneNames, metrics?.duplicate_bone_names || 0);
  const hasNonUniformBoneScale =
    rigSum.hasNonUniformBoneScale || Boolean(metrics?.has_non_uniform_bone_scale);
  const maxInfluences = Math.max(
    rigSum.maxBoneInfluences,
    metrics?.max_bone_influences_per_vertex || 0
  );
  const unweightedCount = Math.max(
    rigSum.unweightedVerticesCount,
    metrics?.unweighted_vertices || 0
  );
  const unnormalizedCount = Math.max(
    rigSum.unnormalizedSkinWeightsCount,
    metrics?.unnormalized_skin_weights || 0
  );

  const critCount = sortedDefects.filter((d) => d.severity === "CRITICAL").length;
  const warnCount = sortedDefects.filter((d) => d.severity === "WARNING").length;

  const pivotOffsetVal =
    typeof displayStats?.pivotOffset === "number"
      ? displayStats.pivotOffset
      : metrics?.pivot_offset_from_origin || 0;

  const tabs = [
    { id: "object", label: t.viewport.tabObject },
    { id: "uv", label: t.viewport.tabUv },
    { id: "material", label: t.viewport.tabMaterial },
    { id: "rig", label: t.viewport.tabRig },
    { id: "defects", label: t.viewport.tabDefects, badge: sortedDefects.length },
  ];

  return (
    <aside
      aria-label={t.viewport.nPanelTitle}
      className={`flex min-h-0 shrink-0 flex-col overflow-hidden border-t border-[#c9d0d6]/16 bg-[#0e1013] font-mono text-[10px] text-[#f7f7f1] lg:border-l lg:border-t-0 ${
        isFullscreen ? "w-full lg:w-84" : "w-full lg:w-68 xl:w-76"
      }`}
    >
      {/* N-Panel Header — exact h-9 (36px) aligned with Outliner header */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#c9d0d6]/16 bg-[#14161a] px-3">
        <span className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-[#c7ff2e]">
          {t.viewport.nPanelTitle}
        </span>
        <button
          type="button"
          onClick={onCollapse}
          title={t.viewport.nPanelToggleTip}
          aria-label={t.viewport.nPanelToggleTip}
          className="flex h-6 w-6 items-center justify-center text-[#8b949e] transition-colors hover:bg-white/10 hover:text-[#f7f7f1]"
        >
          »
        </button>
      </div>

      {/* 5 Domain Tabs — uniform h-9 single-baseline symmetry matching Outliner root row */}
      <div
        role="tablist"
        aria-label={t.viewport.nPanelTitle}
        className="grid h-9 shrink-0 grid-cols-[1fr_0.95fr_1.15fr_0.75fr_1.25fr] divide-x divide-[#c9d0d6]/10 border-b border-[#c9d0d6]/16 bg-[#111214]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              title={tab.label}
              aria-selected={isActive}
              onClick={() => onTabChange?.(tab.id)}
              className={`relative flex h-full items-center justify-center gap-1 border-b-2 px-1 text-[9px] font-bold uppercase tracking-tight transition-colors ${
                isActive
                  ? "border-b-[#c7ff2e] bg-[#17191d] text-[#c7ff2e]"
                  : "border-b-transparent text-[#8b949e] hover:bg-white/5 hover:text-[#f7f7f1]"
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {typeof tab.badge === "number" && (
                <span
                  className={`shrink-0 px-1 py-px text-[8px] font-extrabold leading-none tabular-nums ${
                    critCount > 0
                      ? "bg-[#ef4444]/25 text-[#fca5a5]"
                      : warnCount > 0
                        ? "bg-[#f59e0b]/25 text-[#fcd34d]"
                        : "bg-[#10b981]/20 text-[#6ee7b7]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div
        data-lenis-prevent
        className={`dossier-scroll min-h-0 flex-1 overflow-y-auto p-3 ${
          isFullscreen ? "max-h-full" : "max-h-80 lg:max-h-none"
        }`}
      >
        {/* TAB 1: OBJECT / TRANSFORM */}
        {activeTab === "object" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#c9d0d6]/12 pb-2">
              <span
                className={`px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider ${
                  selectedMesh
                    ? "bg-[#c7ff2e] text-[#0a0a0a]"
                    : "border border-[#c9d0d6]/25 bg-[#17191d] text-[#c9d0d6]"
                }`}
              >
                {selectedMesh ? t.viewport.objSelectedBadge : t.viewport.objWholeBadge}
              </span>
              {selectedMesh && (
                <button
                  type="button"
                  onClick={onClearSelectMesh}
                  className="text-[9px] font-bold uppercase text-[#c9d0d6] underline hover:text-[#c7ff2e]"
                >
                  {t.viewport.objClearSelect}
                </button>
              )}
            </div>

            {selectedMesh ? (
              <>
                <div>
                  <p className="truncate text-xs font-bold text-[#f7f7f1]" title={selectedMesh.name}>
                    {selectedMesh.name}
                  </p>
                  <p className="text-[9px] text-[#6f7780]">
                    Parent: {selectedMesh.parentName} · UV:{" "}
                    {selectedMesh.uvChannels.length > 0 ? selectedMesh.uvChannels.join(", ") : "—"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-px border border-[#c9d0d6]/16 bg-[#c9d0d6]/16">
                  <div className="bg-[#111214] p-2.5">
                    <span className="block text-[8px] uppercase text-[#6f7780]">
                      {t.viewport.hudTris}
                    </span>
                    <span className="mt-0.5 block font-bold text-[#c7ff2e] tabular-nums">
                      {selectedMesh.triangleCount.toLocaleString(locale)}
                    </span>
                  </div>
                  <div className="bg-[#111214] p-2.5">
                    <span className="block text-[8px] uppercase text-[#6f7780]">
                      {t.viewport.hudVerts}
                    </span>
                    <span className="mt-0.5 block font-bold text-[#f7f7f1] tabular-nums">
                      {selectedMesh.vertexCount.toLocaleString(locale)}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[#c9d0d6]/10 border border-[#c9d0d6]/16 bg-[#111214] text-[9px]">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                    <span className="text-[#8b949e]">{t.viewport.objLocalPos}</span>
                    <span className="font-semibold text-[#f7f7f1] tabular-nums">
                      {selectedMesh.position.map((n) => fmtNum(n)).join(", ")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                    <span className="text-[#8b949e]">{t.viewport.objLocalRot}</span>
                    <span className="font-semibold text-[#f7f7f1] tabular-nums">
                      {selectedMesh.rotationDeg.map((n) => `${n}°`).join(", ")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                    <span className="text-[#8b949e]">{t.viewport.objLocalScale}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        selectedMesh.hasNegativeScale
                          ? "text-[#fca5a5]"
                          : selectedMesh.hasUnappliedScale
                            ? "text-[#fcd34d]"
                            : "text-[#6ee7b7]"
                      }`}
                    >
                      {selectedMesh.scale.map((n) => fmtNum(n)).join(", ")}
                    </span>
                  </div>
                </div>

                {/* Transform Status Badge */}
                <div className="space-y-1">
                  <span className="block text-[8px] uppercase tracking-wider text-[#6f7780]">
                    {t.viewport.objTransformStatus}
                  </span>
                  {selectedMesh.hasNegativeScale ? (
                    <div className="border border-[#ef4444]/60 bg-[#ef4444]/14 px-2 py-1 text-[9px] font-bold text-[#fca5a5]">
                      ! {t.viewport.objNegScaleWarn}
                    </div>
                  ) : selectedMesh.hasUnappliedScale || selectedMesh.hasUnappliedRotation ? (
                    <div className="border border-[#f59e0b]/60 bg-[#f59e0b]/14 px-2 py-1 text-[9px] font-bold text-[#fcd34d]">
                      ! {t.viewport.objUnappliedWarn}
                    </div>
                  ) : (
                    <div className="border border-[#10b981]/50 bg-[#10b981]/12 px-2 py-1 text-[9px] font-bold text-[#6ee7b7]">
                      ✓ {t.viewport.objTransformClean}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="border border-[#c9d0d6]/14 bg-[#111214] p-2 text-[9px] leading-relaxed text-[#9aa3ad]">
                {t.viewport.objClickHint}
              </p>
            )}

            {/* Total Dimensions & Pivot Offset (Always visible) */}
            <div className="space-y-2 border-t border-[#c9d0d6]/14 pt-2.5">
              <div className="border border-[#c9d0d6]/16 bg-[#111214] p-2.5">
                <span className="block text-[8px] uppercase tracking-wider text-[#6f7780]">
                  {t.viewport.objTotalDims}
                </span>
                <p className="mt-1 text-xs font-bold text-[#f7f7f1]">
                  {fmtNum(displayStats?.dimensions?.x || 0)} ×{" "}
                  {fmtNum(displayStats?.dimensions?.y || 0)} ×{" "}
                  {fmtNum(displayStats?.dimensions?.z || 0)}
                </p>
                {hasScaleConflict100x && (
                  <p className="mt-1.5 border border-[#ef4444]/55 bg-[#ef4444]/12 px-1.5 py-1 text-[9px] font-bold text-[#fca5a5]">
                    ! {t.viewport.objScaleConflict100x}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border border-[#c9d0d6]/16 bg-[#111214] p-2.5">
                <div>
                  <span className="block text-[8px] uppercase tracking-wider text-[#6f7780]">
                    {t.viewport.objPivotOffset}
                  </span>
                  <span
                    className={`mt-0.5 block text-xs font-bold ${
                      pivotOffsetVal > 0.5 ? "text-[#fcd34d]" : "text-[#6ee7b7]"
                    }`}
                  >
                    {fmtNum(pivotOffsetVal, 3)} m
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onTogglePivotOverlay}
                  aria-pressed={pivotOverlayActive}
                  className={`border px-2 py-1 text-[8px] font-bold uppercase ${
                    pivotOverlayActive
                      ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/25 bg-[#17191d] text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                  }`}
                >
                  Vector
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: UV 2D */}
        {activeTab === "uv" && (
          <UvInspectorCanvas
            uvData={sceneData?.uvData || null}
            selectedMeshUuid={selectedMeshUuid}
            uvCheckerActive={uvCheckerActive}
            onToggleUvChecker={onToggleUvChecker}
            t={t}
            locale={locale}
          />
        )}

        {/* TAB 3: MATERIAL & NORMAL MAP */}
        {activeTab === "material" && (
          <div className="space-y-2.5">
            {/* Summary 2x2 Grid */}
            <div className="grid grid-cols-2 gap-px border border-[#c9d0d6]/16 bg-[#c9d0d6]/16">
              <div className="bg-[#111214] p-2.5">
                <span className="block text-[8px] uppercase text-[#6f7780]">
                  {t.viewport.hudMats}
                </span>
                <span className="mt-0.5 block font-bold text-[#f7f7f1] tabular-nums">
                  {matSum.totalMaterials}
                </span>
              </div>
              <div className="bg-[#111214] p-2.5">
                <span className="block text-[8px] uppercase text-[#6f7780]">
                  {t.viewport.matEmptySlots}
                </span>
                <span
                  className={`mt-0.5 block font-bold tabular-nums ${
                    emptySlots > 0 ? "text-[#fcd34d]" : "text-[#6ee7b7]"
                  }`}
                >
                  {emptySlots}
                </span>
              </div>
              <div className="bg-[#111214] p-2.5">
                <span className="block text-[8px] uppercase text-[#6f7780]">
                  {t.viewport.matNpotCount}
                </span>
                <span
                  className={`mt-0.5 block font-bold tabular-nums ${
                    npotCount > 0 ? "text-[#fcd34d]" : "text-[#6ee7b7]"
                  }`}
                >
                  {npotCount}
                </span>
              </div>
              <div className="bg-[#111214] p-2.5">
                <span className="block text-[8px] uppercase text-[#6f7780]">
                  {t.viewport.matOver4kCount}
                </span>
                <span
                  className={`mt-0.5 block font-bold tabular-nums ${
                    over4kCount > 0 ? "text-[#fca5a5]" : "text-[#6ee7b7]"
                  }`}
                >
                  {over4kCount}
                </span>
              </div>
            </div>

            {/* Normal Map Convention vs Active Route Card */}
            <div className="border border-[#c9d0d6]/18 bg-[#111214] p-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[8px] uppercase tracking-wider text-[#6f7780]">
                  {t.viewport.matNormalConv}
                </span>
                <span
                  className={`px-1.5 py-0.5 text-[8px] font-bold uppercase ${
                    normStatus === "MATCH"
                      ? "bg-[#10b981]/20 text-[#6ee7b7]"
                      : normStatus === "CONFLICT"
                        ? "bg-[#ef4444]/25 text-[#fca5a5]"
                        : "bg-[#17191d] text-[#c9d0d6]"
                  }`}
                >
                  {normStatus === "MATCH"
                    ? t.viewport.matConvMatch
                    : normStatus === "CONFLICT"
                      ? t.viewport.matConvConflict
                      : normStatus === "NONE"
                        ? t.viewport.matNoNormalMap
                        : t.viewport.matConvUnknown}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-[9px]">
                <div className="flex justify-between">
                  <span className="text-[#6f7780]">Asset:</span>
                  <span className="font-bold text-[#f7f7f1]">
                    {detectedNormConv === "OPENGL"
                      ? "OpenGL (+Y)"
                      : detectedNormConv === "DIRECTX"
                        ? "DirectX (-Y)"
                        : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6f7780]">{t.viewport.matRouteTarget}:</span>
                  <span className="font-bold text-[#c7ff2e]">
                    {expectedNormConv === "DIRECTX" ? "DirectX (-Y)" : "OpenGL (+Y)"}
                  </span>
                </div>
              </div>
            </div>

            {/* Material Items & Embedded Textures */}
            {materials.length === 0 ? (
              <p className="border border-[#c9d0d6]/14 bg-[#111214] p-2.5 text-[9px] text-[#6f7780]">
                {t.viewport.matNoMaterials}
              </p>
            ) : (
              <div className="space-y-2">
                {materials.map((mat) => {
                  const isMatSelected = selectedMaterialUuid === mat.uuid;
                  return (
                    <div
                      key={mat.uuid}
                      ref={(el) => {
                        if (el) matCardRefs.current.set(mat.uuid, el);
                        else matCardRefs.current.delete(mat.uuid);
                      }}
                      className={`border p-2.5 transition-colors ${
                        isMatSelected
                          ? "border-[#c7ff2e] bg-[#c7ff2e]/10"
                          : "border-[#c9d0d6]/16 bg-[#111214]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`truncate font-bold ${
                            isMatSelected ? "text-[#c7ff2e]" : "text-[#f7f7f1]"
                          }`}
                          title={mat.name}
                        >
                          {mat.name}
                        </span>
                        <span className="shrink-0 text-[8px] uppercase text-[#8b949e]">
                          {mat.type.replace("Mesh", "").replace("Material", "")}
                        </span>
                      </div>
                      {mat.textures.length === 0 ? (
                        <p className="mt-1 text-[8px] text-[#6f7780]">{t.viewport.matNoTextures}</p>
                      ) : (
                        <div className="mt-1.5 space-y-1 border-t border-[#c9d0d6]/10 pt-1.5">
                          {mat.textures.map((tex, idx) => (
                            <div
                              key={`${mat.uuid}-${tex.slot}-${idx}`}
                              className="flex items-center justify-between gap-1 text-[8px]"
                            >
                              <span className="truncate text-[#c9d0d6]">
                                {tex.slot}
                                {tex.width > 0 ? ` (${tex.width}×${tex.height})` : ""}
                              </span>
                              <span className="flex shrink-0 items-center gap-1">
                                {tex.width > 0 && (
                                  <span
                                    className={`px-1 font-bold ${
                                      tex.isPoT
                                        ? "bg-[#10b981]/18 text-[#6ee7b7]"
                                        : "bg-[#f59e0b]/20 text-[#fcd34d]"
                                    }`}
                                  >
                                    {tex.isPoT ? "PoT" : "NPOT"}
                                  </span>
                                )}
                                {tex.isOver4K && (
                                  <span className="bg-[#ef4444]/25 px-1 font-bold text-[#fca5a5]">
                                    &gt;4K
                                  </span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: RIG & SKINNING */}
        {activeTab === "rig" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between border border-[#c9d0d6]/18 bg-[#111214] px-2.5 py-2">
              <span className="text-[8px] uppercase tracking-wider text-[#6f7780]">
                {t.viewport.rigStatusLabel}
              </span>
              <span
                className={`px-1.5 py-0.5 text-[8px] font-extrabold uppercase ${
                  isRigged
                    ? "bg-[#c7ff2e] text-[#0a0a0a]"
                    : "border border-[#c9d0d6]/25 bg-[#17191d] text-[#c9d0d6]"
                }`}
              >
                {isRigged ? t.viewport.rigStatusRigged : t.viewport.rigStatusStatic}
              </span>
            </div>

            {selectedBone && (
              <div className="border border-[#c7ff2e]/60 bg-[#c7ff2e]/10 p-2.5 text-[9px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-[#c7ff2e]" title={selectedBone.name}>
                    {selectedBone.name}
                  </span>
                  <span className="shrink-0 text-[8px] uppercase text-[#8b949e]">
                    {selectedBone.parentName}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[#c9d0d6] tabular-nums">
                  <span>{t.viewport.objLocalScale}</span>
                  <span
                    className={
                      selectedBone.hasNonUniformScale ? "font-bold text-[#fca5a5]" : "text-[#6ee7b7]"
                    }
                  >
                    {selectedBone.scale.map((n) => fmtNum(n)).join(", ")}
                  </span>
                </div>
              </div>
            )}

            {!isRigged ? (
              <p className="border border-[#c9d0d6]/14 bg-[#111214] p-2.5 text-[9px] leading-relaxed text-[#9aa3ad]">
                {t.viewport.rigStaticNote}
              </p>
            ) : (
              <div className="divide-y divide-[#c9d0d6]/10 border border-[#c9d0d6]/18 bg-[#111214] text-[9px]">
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigBoneCount}</span>
                  <span className="font-bold text-[#f7f7f1]">{rigSum.boneCount}</span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigArmatureRoot}</span>
                  <span className={hasArmatureRoot ? "font-bold text-[#fcd34d]" : "text-[#6ee7b7]"}>
                    {hasArmatureRoot ? t.viewport.rigDetected : t.viewport.rigClean}
                  </span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigLeafBones}</span>
                  <span className={leafBonesCount > 0 ? "font-bold text-[#fcd34d]" : "text-[#6ee7b7]"}>
                    {leafBonesCount}
                  </span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigDupBones}</span>
                  <span className={dupBoneCount > 0 ? "font-bold text-[#fca5a5]" : "text-[#6ee7b7]"}>
                    {dupBoneCount}
                  </span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigNonUniformScale}</span>
                  <span
                    className={
                      hasNonUniformBoneScale ? "font-bold text-[#fca5a5]" : "text-[#6ee7b7]"
                    }
                  >
                    {hasNonUniformBoneScale ? t.viewport.rigDetected : t.viewport.rigClean}
                  </span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigMaxInfluences}</span>
                  <span
                    className={
                      maxInfluences > 4 ? "font-bold text-[#fcd34d]" : "font-bold text-[#f7f7f1]"
                    }
                  >
                    {maxInfluences}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigUnweighted}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={
                        unweightedCount > 0 ? "font-bold text-[#fca5a5]" : "text-[#6ee7b7]"
                      }
                    >
                      {unweightedCount.toLocaleString(locale)}
                    </span>
                    {unweightedCount > 0 && (
                      <button
                        type="button"
                        onClick={onToggleUnweightedOverlay}
                        aria-pressed={unweightedOverlayActive}
                        className={`border px-1 py-0.5 text-[8px] font-bold uppercase ${
                          unweightedOverlayActive
                            ? "border-[#ec4899] bg-[#ec4899] text-[#0a0a0a]"
                            : "border-[#c9d0d6]/25 text-[#c9d0d6] hover:border-[#ec4899]"
                        }`}
                      >
                        3D
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[#8b949e]">{t.viewport.rigUnnormalized}</span>
                  <span
                    className={
                      unnormalizedCount > 0 ? "font-bold text-[#fcd34d]" : "text-[#6ee7b7]"
                    }
                  >
                    {unnormalizedCount.toLocaleString(locale)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: INTERACTIVE SPATIAL DEFECTS */}
        {activeTab === "defects" && (
          <div className="space-y-2">
            {sortedDefects.length === 0 ? (
              <div className="border border-[#10b981]/40 bg-[#10b981]/10 p-2.5 text-[10px] text-[#6ee7b7]">
                ✓ {t.viewport.inspectorEmpty}
              </div>
            ) : (
              sortedDefects.map((defect) => {
                const key = defect.id || defect.ruleCode;
                const isActive = activeDefectKey === key;
                const loc = localizeDefect(defect);
                const sevDot =
                  defect.severity === "CRITICAL"
                    ? "bg-[#ef4444]"
                    : defect.severity === "WARNING"
                      ? "bg-[#f59e0b]"
                      : "bg-[#60a5fa]";

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onInspectDefect?.(defect)}
                    className={`group flex w-full flex-col border p-2 text-left transition-colors ${
                      isActive
                        ? "border-[#c7ff2e] bg-[#c7ff2e]/14"
                        : "border-[#c9d0d6]/16 bg-[#14161a] hover:border-[#c7ff2e]/70"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2 text-[9px]">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#f7f7f1]">
                        <span className={`h-2 w-2 rounded-full ${sevDot}`} />
                        {defect.ruleCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[8px] font-bold uppercase ${
                          isActive ? "text-[#c7ff2e]" : "text-[#6f7780] group-hover:text-[#c7ff2e]"
                        }`}
                      >
                        <span>{t.viewport.inspectorFocusBtn}</span>
                        <ButtonArrow size={10} className="inline-block shrink-0" />
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 font-sans text-[11px] font-semibold leading-snug text-[#f7f7f1]">
                      {loc.ruleName || loc.message || defect.ruleCode}
                    </p>
                    <span className="mt-1 text-[8px] uppercase text-[#6f7780]">
                      {defect.domain}
                      {defect.visualMarker ? ` · ${defect.visualMarker}` : ""}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
