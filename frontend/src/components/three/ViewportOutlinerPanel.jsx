"use client";

import { useState } from "react";

function formatCompactCount(n) {
  if (!n) return "0";
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export default function ViewportOutlinerPanel({
  sceneData = null,
  selectedMeshUuid = null,
  selectedMaterialUuid = null,
  selectedBoneUuid = null,
  hiddenMeshUuids = {},
  soloMeshUuid = null,
  onSelectMesh,
  onToggleMeshVisibility,
  onToggleSoloMesh,
  onShowAllMeshes,
  onSelectMaterial,
  onSelectBone,
  onCollapse,
  isFullscreen = false,
  t,
}) {
  const [openSections, setOpenSections] = useState({
    meshes: true,
    materials: true,
    bones: false,
  });

  const meshes = sceneData?.meshes || [];
  const materials = sceneData?.materials || [];
  const bones = sceneData?.bones || [];

  const hasHiddenOrSolo =
    Boolean(soloMeshUuid) || Object.values(hiddenMeshUuids).some(Boolean);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside
      aria-label={t.viewport.outlinerTitle}
      className={`flex min-h-0 shrink-0 flex-col overflow-hidden border-b border-[#c9d0d6]/16 bg-[#0e1013] font-mono text-[10px] text-[#f7f7f1] lg:border-b-0 lg:border-r ${
        isFullscreen ? "w-full lg:w-64" : "w-full lg:w-52 xl:w-56"
      }`}
    >
      {/* Outliner Header — exact h-9 (36px) aligned with N-Panel header */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-1.5 border-b border-[#c9d0d6]/16 bg-[#14161a] px-3">
        <span className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-[#c7ff2e]">
          {t.viewport.outlinerTitle}
        </span>
        <div className="flex items-center gap-1">
          {hasHiddenOrSolo && (
            <button
              type="button"
              onClick={onShowAllMeshes}
              className="border border-[#c7ff2e]/50 bg-[#c7ff2e]/14 px-1.5 py-0.5 text-[8px] font-bold uppercase text-[#c7ff2e] transition-colors hover:bg-[#c7ff2e] hover:text-[#0a0a0a]"
            >
              {t.viewport.outlinerShowAll}
            </button>
          )}
          <button
            type="button"
            onClick={onCollapse}
            title={t.viewport.outlinerToggleTip}
            aria-label={t.viewport.outlinerToggleTip}
            className="flex h-6 w-6 items-center justify-center text-[#8b949e] transition-colors hover:bg-white/10 hover:text-[#f7f7f1]"
          >
            «
          </button>
        </div>
      </div>

      {/* Scrollable Hierarchy Tree */}
      <div
        data-lenis-prevent
        className={`dossier-scroll min-h-0 flex-1 overflow-y-auto ${
          isFullscreen ? "max-h-full" : "max-h-52 lg:max-h-none"
        }`}
      >
        {/* Root Scene selector — exact h-9 matching N-Panel 5-tab bar height */}
        <button
          type="button"
          onClick={() => onSelectMesh?.(null)}
          className={`flex h-9 w-full items-center justify-between border-b border-[#c9d0d6]/16 px-3 text-left transition-colors ${
            !selectedMeshUuid
              ? "bg-[#c7ff2e]/12 font-bold text-[#c7ff2e]"
              : "bg-[#111214] text-[#c9d0d6] hover:bg-white/5 hover:text-[#f7f7f1]"
          }`}
        >
          <span className="truncate">{t.viewport.outlinerAllScene}</span>
          <span className="shrink-0 bg-[#0a0a0a] px-1.5 py-0.5 text-[9px] text-[#8b949e] tabular-nums">
            {meshes.length}
          </span>
        </button>

        {/* SECTION 1: SUB-MESHES */}
        <div className="border-b border-[#c9d0d6]/12">
          <button
            type="button"
            onClick={() => toggleSection("meshes")}
            className="flex h-8 w-full items-center justify-between bg-[#14161a]/75 px-3 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c9d0d6] hover:text-[#f7f7f1]"
          >
            <span>
              {openSections.meshes ? "▾ " : "▸ "}
              {t.viewport.outlinerMeshes}
            </span>
            <span className="text-[#8b949e] tabular-nums">{meshes.length}</span>
          </button>

          {openSections.meshes && (
            <div className="divide-y divide-[#c9d0d6]/8">
              {meshes.length === 0 ? (
                <p className="px-3 py-2 text-[9px] text-[#6f7780]">{t.viewport.outlinerEmpty}</p>
              ) : (
                meshes.map((mesh) => {
                  const isSelected = selectedMeshUuid === mesh.uuid;
                  const isSolo = soloMeshUuid === mesh.uuid;
                  const isHidden =
                    Boolean(hiddenMeshUuids[mesh.uuid]) ||
                    (Boolean(soloMeshUuid) && !isSolo);
                  const hasWarn =
                    mesh.hasNegativeScale || mesh.hasUnappliedScale || mesh.hasUnappliedRotation;

                  return (
                    <div
                      key={mesh.uuid}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 transition-colors ${
                        isSelected
                          ? "border-l-2 border-l-[#c7ff2e] bg-[#c7ff2e]/12"
                          : "border-l-2 border-l-transparent hover:bg-white/5"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectMesh?.(mesh.uuid)}
                        className={`flex min-w-0 flex-1 items-center gap-1.5 text-left ${
                          isHidden ? "opacity-45" : ""
                        }`}
                        title={mesh.name}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 ${
                            mesh.hasNegativeScale
                              ? "bg-[#ef4444]"
                              : hasWarn
                                ? "bg-[#f59e0b]"
                                : isSelected
                                  ? "bg-[#c7ff2e]"
                                  : "bg-[#6f7780]"
                          }`}
                        />
                        <span
                          className={`truncate ${
                            isSelected ? "font-bold text-[#c7ff2e]" : "text-[#f7f7f1]"
                          }`}
                        >
                          {mesh.name}
                        </span>
                      </button>

                      <span className="shrink-0 text-[8px] text-[#6f7780] tabular-nums">
                        {formatCompactCount(mesh.triangleCount)}
                      </span>

                      {/* Solo / Isolate button */}
                      <button
                        type="button"
                        onClick={() => onToggleSoloMesh?.(mesh.uuid)}
                        title={t.viewport.outlinerSoloTip}
                        aria-label={`${t.viewport.outlinerSolo} ${mesh.name}`}
                        aria-pressed={isSolo}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center border text-[8px] font-extrabold transition-colors ${
                          isSolo
                            ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                            : "border-transparent text-[#6f7780] hover:border-[#c9d0d6]/30 hover:text-[#f7f7f1]"
                        }`}
                      >
                        S
                      </button>

                      {/* Hide / Show Eye button */}
                      <button
                        type="button"
                        onClick={() => onToggleMeshVisibility?.(mesh.uuid)}
                        title={isHidden ? t.viewport.outlinerShowTip : t.viewport.outlinerHideTip}
                        aria-label={isHidden ? t.viewport.outlinerShowTip : t.viewport.outlinerHideTip}
                        aria-pressed={isHidden}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center transition-colors ${
                          isHidden
                            ? "text-[#ef4444] hover:text-[#fca5a5]"
                            : "text-[#c9d0d6] hover:text-[#c7ff2e]"
                        }`}
                      >
                        {isHidden ? (
                          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                            <path
                              d="M2 2L14 14M6.5 6.5A2.2 2.2 0 0 0 9.5 9.5M4.2 4.9C2.8 5.8 1.9 7.1 1.5 8C2.6 10.4 5.1 12 8 12C9.2 12 10.4 11.7 11.4 11.1M7.2 4.1C7.5 4 7.7 4 8 4C10.9 4 13.4 5.6 14.5 8C14.1 8.8 13.5 9.5 12.8 10.1"
                              stroke="currentColor"
                              strokeWidth="1.3"
                              strokeLinecap="round"
                            />
                          </svg>
                        ) : (
                          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                            <path
                              d="M1.5 8C2.6 5.6 5.1 4 8 4C10.9 4 13.4 5.6 14.5 8C13.4 10.4 10.9 12 8 12C5.1 12 2.6 10.4 1.5 8Z"
                              stroke="currentColor"
                              strokeWidth="1.3"
                            />
                            <circle cx="8" cy="8" r="2" fill="currentColor" />
                          </svg>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* SECTION 2: MATERIALS */}
        <div className="border-b border-[#c9d0d6]/12">
          <button
            type="button"
            onClick={() => toggleSection("materials")}
            className="flex h-8 w-full items-center justify-between bg-[#14161a]/75 px-3 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c9d0d6] hover:text-[#f7f7f1]"
          >
            <span>
              {openSections.materials ? "▾ " : "▸ "}
              {t.viewport.outlinerMaterials}
            </span>
            <span className="text-[#8b949e] tabular-nums">{materials.length}</span>
          </button>

          {openSections.materials && (
            <div className="divide-y divide-[#c9d0d6]/8">
              {materials.length === 0 ? (
                <p className="px-3 py-2 text-[9px] text-[#6f7780]">{t.viewport.outlinerEmpty}</p>
              ) : (
                materials.map((mat) => {
                  const isSelected = selectedMaterialUuid === mat.uuid;
                  const hasTexIssue = mat.textures.some((tx) => (tx.width > 0 && !tx.isPoT) || tx.isOver4K);
                  return (
                    <button
                      key={mat.uuid}
                      type="button"
                      onClick={() => onSelectMaterial?.(mat.uuid)}
                      className={`flex w-full items-center justify-between gap-1.5 border-l-2 px-2.5 py-1.5 text-left transition-colors ${
                        isSelected
                          ? "border-l-[#c7ff2e] bg-[#c7ff2e]/12"
                          : "border-l-transparent hover:bg-white/5"
                      }`}
                      title={mat.name}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full border ${
                            hasTexIssue
                              ? "border-[#f59e0b] bg-[#f59e0b]/40"
                              : isSelected
                                ? "border-[#c7ff2e] bg-[#c7ff2e]/40"
                                : "border-[#60a5fa] bg-[#60a5fa]/30"
                          }`}
                        />
                        <span
                          className={`truncate ${
                            isSelected ? "font-bold text-[#c7ff2e]" : "text-[#c9d0d6]"
                          }`}
                        >
                          {mat.name}
                        </span>
                      </span>
                      {mat.hasNormalMap && (
                        <span className="shrink-0 bg-[#60a5fa]/15 px-1 text-[8px] font-bold text-[#93c5fd]">
                          NRM
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* SECTION 3: RIG BONES */}
        <div>
          <button
            type="button"
            onClick={() => toggleSection("bones")}
            className="flex h-8 w-full items-center justify-between bg-[#14161a]/75 px-3 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c9d0d6] hover:text-[#f7f7f1]"
          >
            <span>
              {openSections.bones ? "▾ " : "▸ "}
              {t.viewport.outlinerBones}
            </span>
            <span className="text-[#8b949e] tabular-nums">{bones.length}</span>
          </button>

          {openSections.bones && (
            <div className="divide-y divide-[#c9d0d6]/8">
              {bones.length === 0 ? (
                <p className="px-3 py-2 text-[9px] text-[#6f7780]">{t.viewport.outlinerEmpty}</p>
              ) : (
                bones.map((bone) => {
                  const isSelected = selectedBoneUuid === bone.uuid;
                  const hasFlag =
                    bone.isArmatureRoot ||
                    bone.isLeafEnd ||
                    bone.isDuplicateName ||
                    bone.hasNonUniformScale;
                  return (
                    <button
                      key={bone.uuid}
                      type="button"
                      onClick={() => onSelectBone?.(bone.uuid)}
                      style={{ paddingLeft: `${Math.min(bone.depth, 5) * 8 + 10}px` }}
                      className={`flex w-full items-center justify-between gap-1 border-l-2 py-1.5 pr-2.5 text-left transition-colors ${
                        isSelected
                          ? "border-l-[#c7ff2e] bg-[#c7ff2e]/12"
                          : "border-l-transparent hover:bg-white/5"
                      }`}
                      title={bone.name}
                    >
                      <span
                        className={`truncate ${
                          isSelected
                            ? "font-bold text-[#c7ff2e]"
                            : hasFlag
                              ? "font-bold text-[#fcd34d]"
                              : "text-[#c9d0d6]"
                        }`}
                      >
                        {bone.name}
                      </span>
                      {hasFlag && <span className="shrink-0 text-[8px] font-bold text-[#f59e0b]">!</span>}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
