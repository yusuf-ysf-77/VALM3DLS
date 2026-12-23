"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import * as THREE from "three";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ButtonArrow } from "@/components/common/DossierMarks";
import {
  analyzeObject3D,
  buildBlenderFloorGrid,
  buildBlenderWireOverlay,
  buildDashedBoundingBox,
  buildDegenerateTrianglesOverlay,
  buildLooseGeometryOverlay,
  buildNonManifoldOverlay,
  buildPivotOffsetOverlay,
  buildSkeletonOverlay,
  buildUnweightedVerticesOverlay,
  buildZeroAreaFacesOverlay,
  createBlenderBackdropTexture,
  createBlenderFaceOrientationMaterial,
  createBlenderSolidMaterial,
  createBlenderWireframeMaterial,
  disposeObject3D,
  extractDefectInspectionTargets,
  extractSceneInspectorData,
} from "./meshDiagnostics";
import {
  applyLightingPreset,
  buildScaleReferenceHelper,
  buildSelectionOutlineHelper,
  createUvCheckerMaterial,
  disposeSceneResources,
  resolveDefectInspectionProfile,
} from "./viewportHelpers";
import ViewportToolbar from "./ViewportToolbar";
import ViewportOutlinerPanel from "./ViewportOutlinerPanel";
import ViewportInspectorNPanel from "./ViewportInspectorNPanel";
import { FAST_MODE_TRIANGLE_THRESHOLD } from "@/mock/mockData";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useAuth } from "@/lib/authContext";
import { useLenisControl } from "@/components/common/SmoothScrollProvider";
import { useTrackLoading } from "@/components/common/LoadingPopupProvider";

function formatDim(v) {
  if (!Number.isFinite(v)) return "0.00";
  if (v < 0.01 && v > 0) return v.toFixed(4);
  if (v >= 100) return v.toFixed(1);
  return v.toFixed(2);
}

function buildInitialOverlayState({
  hasNonManifold,
  hasInverted,
  hasScaleBBox,
  hasZeroArea,
  hasDegenerate,
  hasLooseGeo,
  hasPivotOffset,
  hasUnweighted,
}) {
  return {
    NON_MANIFOLD_EDGES: hasNonManifold,
    INVERTED_NORMALS: !hasNonManifold && hasInverted,
    ZERO_AREA_FACES: hasZeroArea,
    DEGENERATE_TRIANGLES: hasDegenerate,
    LOOSE_GEOMETRY: hasLooseGeo,
    PIVOT_OFFSET: hasPivotOffset,
    UNWEIGHTED_VERTICES: hasUnweighted,
    BOUNDING_BOX_SCALE: !hasNonManifold && !hasInverted && hasScaleBBox,
  };
}

export default function AssetViewport3D({
  file = null,
  fileName = "",
  triangleCount = 0,
  defects = [],
  metrics = null,
  activeProfile = null,
  inspectedDefect = null,
  inspectTick = 0,
  onInspectDefect = null,
  onClearInspect = null,
}) {
  const { lang, t, localizeDefect } = useLanguage();
  const { authModalOpen } = useAuth();
  const { startLenis, scrollTo } = useLenisControl();
  const locale = lang === "en" ? "en-US" : "id-ID";
  const isFastModeLocked = triangleCount > FAST_MODE_TRIANGLE_THRESHOLD;

  // Detect active defect flags from Forward Chaining rules (prisma/rules.seed.json)
  const defectFlags = useMemo(() => {
    const hasCode = (code) => defects.some((d) => d.ruleCode === code);
    const hasMarker = (m) =>
      defects.some((d) => d.visualMarker === m || d.visualMarkerJson?.type === m);
    return {
      hasNonManifold: hasMarker("NON_MANIFOLD_EDGES") || hasCode("R-GEO-02") || hasCode("R-GEO-13"),
      hasInverted: hasMarker("INVERTED_NORMALS") || hasCode("R-GEO-05") || hasCode("R-SCL-12"),
      hasZeroArea: hasCode("R-GEO-03"),
      hasDegenerate: hasCode("R-GEO-04"),
      hasLooseGeo: hasCode("R-GEO-08"),
      hasPivotOffset: hasCode("R-SCL-10"),
      hasUnweighted: hasCode("R-RIG-02"),
      hasScaleBBox:
        hasMarker("BOUNDING_BOX_SCALE") || defects.some((d) => d.domain === "SCALE"),
      hasScaleConflict100x: hasCode("R-SCL-03") || hasCode("R-SCL-04") || hasCode("R-SCL-05"),
    };
  }, [defects]);

  const [userPreviewToggle, setUserPreviewToggle] = useState(true);
  const [shadingMode, setShadingMode] = useState("solid"); // "wire" | "solid" | "material"
  const [xRayMode, setXRayMode] = useState(false);
  const [overlaysMenuOpen, setOverlaysMenuOpen] = useState(false);

  const [lightingPreset, setLightingPreset] = useState("studio"); // "studio" | "neutral" | "darkRim"
  const [uvCheckerActive, setUvCheckerActive] = useState(false);
  const [scaleRefActive, setScaleRefActive] = useState(false);
  const [cameraMode, setCameraMode] = useState("persp"); // "persp" | "ortho"
  const [autoRotate, setAutoRotate] = useState(false);

  const [outlinerOpen, setOutlinerOpen] = useState(true);
  const [nPanelOpen, setNPanelOpen] = useState(true);
  const [nPanelTab, setNPanelTab] = useState("defects"); // "object" | "uv" | "material" | "rig" | "defects"
  const [inspectOrigin, setInspectOrigin] = useState("external");

  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);

  const [showFloorGrid, setShowFloorGrid] = useState(true);
  const [wireOverlay, setWireOverlay] = useState(false);
  const [showStatsHud, setShowStatsHud] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);

  const [selectedMeshUuid, setSelectedMeshUuid] = useState(null);
  const [selectedMaterialUuid, setSelectedMaterialUuid] = useState(null);
  const [selectedBoneUuid, setSelectedBoneUuid] = useState(null);
  const [hiddenMeshUuids, setHiddenMeshUuids] = useState({});
  const [soloMeshUuid, setSoloMeshUuid] = useState(null);

  const [viewLabel, setViewLabel] = useState("User Perspective");
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState("");

  useTrackLoading(
    "viewport-3d-load",
    loadingFile && Boolean(file) && !isFastModeLocked && userPreviewToggle,
    t.loading.loadingMeshTitle,
    t.loading.loadingMeshSub
  );
  const [sceneData, setSceneData] = useState(null);
  const [overlayCounts, setOverlayCounts] = useState({
    nonManifold: 0,
    zeroArea: 0,
    degenerate: 0,
    looseGeo: 0,
    unweighted: 0,
  });
  const [meshStats, setMeshStats] = useState({
    meshCount: 0,
    vertexCount: 0,
    triangleCount: 0,
    uvChannelCount: 0,
    materialCount: 0,
    boneCount: 0,
    isRigged: false,
    pivotOffset: 0,
    maxExtent: 0,
    dimensions: { x: 0, y: 0, z: 0 },
  });

  const [manualOverlays, setManualOverlays] = useState(() => buildInitialOverlayState(defectFlags));

  // Render-time sync when detected defect signature changes (React 19 ESLint clean)
  const defectSig = [
    defectFlags.hasNonManifold,
    defectFlags.hasInverted,
    defectFlags.hasScaleBBox,
    defectFlags.hasZeroArea,
    defectFlags.hasDegenerate,
    defectFlags.hasLooseGeo,
    defectFlags.hasPivotOffset,
    defectFlags.hasUnweighted,
  ]
    .map((b) => (b ? "1" : "0"))
    .join("");
  const [lastDefectSig, setLastDefectSig] = useState(defectSig);
  if (defectSig !== lastDefectSig) {
    setLastDefectSig(defectSig);
    setManualOverlays(buildInitialOverlayState(defectFlags));
  }

  // Render-time sync when a defect is clicked for inspection (from Report or N-Panel)
  const [lastInspectTick, setLastInspectTick] = useState(0);
  if (inspectTick > 0 && inspectTick !== lastInspectTick && inspectedDefect && !isFastModeLocked) {
    setLastInspectTick(inspectTick);
    setUserPreviewToggle(true);
    const { overlayAction, inspectorTab } = resolveDefectInspectionProfile(inspectedDefect);
    const fromExternal = inspectOrigin !== "npanel";
    if (inspectOrigin !== "external") {
      setInspectOrigin("external");
    }

    if (fromExternal && inspectorTab) {
      setNPanelOpen(true);
      setNPanelTab(inspectorTab);
    }

    if (overlayAction === "FACE_ORIENTATION") {
      setUvCheckerActive(false);
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: true }));
      if (shadingMode === "wire") setShadingMode("solid");
    } else if (overlayAction === "NON_MANIFOLD_XRAY") {
      setManualOverlays((prev) => ({
        ...prev,
        NON_MANIFOLD_EDGES: true,
        INVERTED_NORMALS: false,
      }));
      setXRayMode(true);
    } else if (overlayAction === "ZERO_AREA") {
      setManualOverlays((prev) => ({
        ...prev,
        ZERO_AREA_FACES: true,
        INVERTED_NORMALS: false,
      }));
      setXRayMode(true);
    } else if (overlayAction === "DEGENERATE") {
      setManualOverlays((prev) => ({
        ...prev,
        DEGENERATE_TRIANGLES: true,
        INVERTED_NORMALS: false,
      }));
      setXRayMode(true);
    } else if (overlayAction === "LOOSE_GEO") {
      setManualOverlays((prev) => ({
        ...prev,
        LOOSE_GEOMETRY: true,
        INVERTED_NORMALS: false,
      }));
      setXRayMode(true);
    } else if (overlayAction === "PIVOT_VECTOR") {
      setManualOverlays((prev) => ({
        ...prev,
        PIVOT_OFFSET: true,
        BOUNDING_BOX_SCALE: true,
        INVERTED_NORMALS: false,
      }));
      setShowFloorGrid(true);
    } else if (overlayAction === "BBOX_SCALE_REF") {
      setManualOverlays((prev) => ({
        ...prev,
        BOUNDING_BOX_SCALE: true,
        INVERTED_NORMALS: false,
      }));
      setShowFloorGrid(true);
      setScaleRefActive(true);
    } else if (overlayAction === "BBOX_GRID") {
      setManualOverlays((prev) => ({
        ...prev,
        BOUNDING_BOX_SCALE: true,
        INVERTED_NORMALS: false,
      }));
      setShowFloorGrid(true);
    } else if (overlayAction === "UNWEIGHTED_RIG") {
      setManualOverlays((prev) => ({
        ...prev,
        UNWEIGHTED_VERTICES: true,
        INVERTED_NORMALS: false,
      }));
      setXRayMode(true);
      setShowSkeleton(true);
    } else if (overlayAction === "RIG_XRAY") {
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setXRayMode(true);
      setShowSkeleton(true);
    } else if (overlayAction === "MATERIAL_PBR") {
      setUvCheckerActive(false);
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setShadingMode("material");
      setXRayMode(false);
    } else if (overlayAction === "UV_CHECKER") {
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setUvCheckerActive(true);
      setXRayMode(false);
      setNPanelOpen(true);
      setNPanelTab("uv");
    } else if (overlayAction === "WIRE_SOLID") {
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setWireOverlay(true);
      if (shadingMode === "wire") setShadingMode("solid");
    }
  }

  const previewEnabled = Boolean(file) && !isFastModeLocked && userPreviewToggle;
  const isFullscreen = previewEnabled && (isNativeFullscreen || isCssFullscreen);
  const overlays = useMemo(
    () =>
      isFastModeLocked
        ? {
            NON_MANIFOLD_EDGES: false,
            INVERTED_NORMALS: false,
            ZERO_AREA_FACES: false,
            DEGENERATE_TRIANGLES: false,
            LOOSE_GEOMETRY: false,
            PIVOT_OFFSET: false,
            UNWEIGHTED_VERTICES: false,
            BOUNDING_BOX_SCALE: false,
          }
        : manualOverlays,
    [isFastModeLocked, manualOverlays]
  );

  const sectionRef = useRef(null);
  const mountRef = useRef(null);
  const savedScrollYRef = useRef(null);
  const wasFullscreenRef = useRef(false);
  const isFullscreenRef = useRef(false);
  const fsOpIdRef = useRef(0);
  const fsGuardTimerRef = useRef(null);
  const camHistoryRef = useRef([]);
  const gizmoSvgRef = useRef(null);
  const gizmoItemsRef = useRef({
    px: null,
    nx: null,
    py: null,
    ny: null,
    pz: null,
    nz: null,
    lastOrder: "",
  });

  const hasNonManifoldRef = useRef(defectFlags.hasNonManifold);
  const hasScale100xRef = useRef(defectFlags.hasScaleConflict100x);
  const profileCodeRef = useRef(activeProfile?.code || "");
  const cameraModeRef = useRef(cameraMode);
  const autoRotateRef = useRef(autoRotate);
  const selectedMeshUuidRef = useRef(selectedMeshUuid);

  useEffect(() => {
    hasNonManifoldRef.current = defectFlags.hasNonManifold;
    hasScale100xRef.current = defectFlags.hasScaleConflict100x;
    profileCodeRef.current = activeProfile?.code || "";
  }, [defectFlags.hasNonManifold, defectFlags.hasScaleConflict100x, activeProfile]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    selectedMeshUuidRef.current = selectedMeshUuid;
  }, [selectedMeshUuid]);

  const sceneStateRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    perspCamera: null,
    orthoCamera: null,
    controls: null,
    lights: null,
    modelGroup: null,
    meshByUuid: new Map(),
    boneByUuid: new Map(),
    originalMaterials: new Map(),
    originalMatProps: new Map(),
    envRT: null,
    envTexture: null,
    backdropTextures: null,
    blenderSolidMat: null,
    blenderWireMat: null,
    faceOrientMat: null,
    uvCheckerMat: null,
    uvCheckerTex: null,
    wireOverlayHelper: null,
    nonManifoldHelper: null,
    zeroAreaHelper: null,
    degenerateHelper: null,
    looseGeoHelper: null,
    pivotOffsetHelper: null,
    unweightedHelper: null,
    bboxHelper: null,
    skeletonHelper: null,
    floorGrid: null,
    scaleRefHelper: null,
    selectionHelper: null,
    inspectionTargets: null,
    defaultCamPos: new THREE.Vector3(3.4, 2.5, 4.0),
    defaultTarget: new THREE.Vector3(0, 0.9, 0),
    defaultOrthoHalfH: 2.0,
    modelDist: 4.8,
    modelMaxDim: 2.0,
    camAnim: null,
    syncCanvasSize: null,
    rafId: null,
  });

  useEffect(() => {
    isFullscreenRef.current = isFullscreen;
  }, [isFullscreen]);

  const scheduleHistoryGuardCleanup = useCallback(() => {
    if (typeof window === "undefined") return;
    if (fsGuardTimerRef.current) {
      window.clearTimeout(fsGuardTimerRef.current);
      fsGuardTimerRef.current = null;
    }
    if (!window.history.state?.__valmedlsViewportFs) return;
    fsGuardTimerRef.current = window.setTimeout(() => {
      fsGuardTimerRef.current = null;
      if (!isFullscreenRef.current && window.history.state?.__valmedlsViewportFs) {
        window.history.back();
      }
    }, 180);
  }, []);

  const exitFullscreenSafe = useCallback(
    async ({ fromPopstate = false } = {}) => {
      fsOpIdRef.current += 1;
      setIsCssFullscreen(false);
      setIsNativeFullscreen(false);

      if (typeof document !== "undefined") {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl) {
          try {
            await (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
          } catch {
            // Safe fallback — React state is already reset above
          }
        }
      }

      if (!fromPopstate) {
        scheduleHistoryGuardCleanup();
      } else if (fsGuardTimerRef.current) {
        window.clearTimeout(fsGuardTimerRef.current);
        fsGuardTimerRef.current = null;
      }
    },
    [scheduleHistoryGuardCleanup]
  );

  // Track native Fullscreen API changes + Browser Back/Undo (`popstate`) so the box ALWAYS exits fullscreen cleanly
  useEffect(() => {
    const onFsChange = () => {
      const el = document.fullscreenElement || document.webkitFullscreenElement;
      const active = Boolean(el && sectionRef.current && el === sectionRef.current);
      setIsNativeFullscreen(active);
      if (!active) {
        setIsCssFullscreen(false);
        scheduleHistoryGuardCleanup();
      }
    };
    const onFsError = () => {
      fsOpIdRef.current += 1;
      setIsNativeFullscreen(false);
      setIsCssFullscreen(false);
      scheduleHistoryGuardCleanup();
    };
    const onPopState = () => {
      // Browser Back / Forward ("undo"): ALWAYS exit fullscreen immediately & cancel any pending enter
      exitFullscreenSafe({ fromPopstate: true });
    };

    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    document.addEventListener("fullscreenerror", onFsError);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      document.removeEventListener("fullscreenerror", onFsError);
      window.removeEventListener("popstate", onPopState);
    };
  }, [exitFullscreenSafe, scheduleHistoryGuardCleanup]);

  // Unified Fullscreen lifecycle (both Native & CSS):
  // - Never globally stops Lenis (uses `data-lenis-prevent` on the fullscreen section instead so page scroll can NEVER freeze)
  // - Preserves pre-fullscreen scrollY and restores scroll + Three.js canvas size cleanly on exit (ESC / button / Ctrl+Z / Back)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    if (isFullscreen) {
      if (!wasFullscreenRef.current) {
        if (savedScrollYRef.current === null) {
          savedScrollYRef.current = window.scrollY;
        }
        wasFullscreenRef.current = true;
      }

      const onEsc = (e) => {
        if (e.key === "Escape" && isCssFullscreen) {
          exitFullscreenSafe();
        }
      };
      window.addEventListener("keydown", onEsc);

      const syncNow = () => sceneStateRef.current.syncCanvasSize?.();
      const raf1 = window.requestAnimationFrame(syncNow);
      const t1 = window.setTimeout(syncNow, 120);
      const t2 = window.setTimeout(syncNow, 260);

      return () => {
        window.removeEventListener("keydown", onEsc);
        window.cancelAnimationFrame(raf1);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    if (wasFullscreenRef.current) {
      wasFullscreenRef.current = false;
      const restoreY = savedScrollYRef.current;
      savedScrollYRef.current = null;

      startLenis();

      const restoreScrollAndCanvas = () => {
        startLenis();
        let targetY = typeof restoreY === "number" && restoreY > 0 ? restoreY : null;
        if (targetY === null && sectionRef.current) {
          const rect = sectionRef.current.getBoundingClientRect();
          targetY = Math.max(0, Math.round(rect.top + window.scrollY - 96));
        }
        if (typeof targetY === "number") {
          window.scrollTo(0, targetY);
          scrollTo(targetY, { immediate: true, force: true });
        }
        sceneStateRef.current.syncCanvasSize?.();
        ScrollTrigger.update();
      };

      const raf1 = window.requestAnimationFrame(() => {
        restoreScrollAndCanvas();
      });
      const t1 = window.setTimeout(restoreScrollAndCanvas, 140);
      const t2 = window.setTimeout(() => {
        startLenis();
        sceneStateRef.current.syncCanvasSize?.();
        ScrollTrigger.update();
      }, 320);

      return () => {
        window.cancelAnimationFrame(raf1);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    return undefined;
  }, [isFullscreen, isCssFullscreen, exitFullscreenSafe, startLenis, scrollTo]);

  // Safety cleanup on unmount (e.g. if user navigates away while in Fullscreen)
  useEffect(() => {
    const el = sectionRef.current;
    return () => {
      if (fsGuardTimerRef.current) {
        window.clearTimeout(fsGuardTimerRef.current);
        fsGuardTimerRef.current = null;
      }
      if (wasFullscreenRef.current) {
        wasFullscreenRef.current = false;
        startLenis();
      }
      if (
        typeof document !== "undefined" &&
        el &&
        (document.fullscreenElement === el || document.webkitFullscreenElement === el)
      ) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
      }
    };
  }, [startLenis]);

  // Exit native fullscreen if Fast Mode activates or 3D is toggled off
  useEffect(() => {
    if (!previewEnabled && typeof document !== "undefined") {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl && fsEl === sectionRef.current) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
      }
    }
  }, [previewEnabled]);

  const toggleFullscreen = useCallback(async () => {
    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;

    if (
      isFullscreenRef.current ||
      isCssFullscreen ||
      document.fullscreenElement ||
      document.webkitFullscreenElement
    ) {
      await exitFullscreenSafe();
      return;
    }

    if (fsGuardTimerRef.current) {
      window.clearTimeout(fsGuardTimerRef.current);
      fsGuardTimerRef.current = null;
    }

    savedScrollYRef.current = window.scrollY;
    const opId = ++fsOpIdRef.current;

    // Push a single reusable history sentinel so Browser Back ("undo") exits fullscreen right here
    if (!window.history.state?.__valmedlsViewportFs) {
      try {
        window.history.pushState({ ...(window.history.state || {}), __valmedlsViewportFs: true }, "");
      } catch {
        // Ignore restricted history environments
      }
    }

    const reqFs = el.requestFullscreen || el.webkitRequestFullscreen;
    if (typeof reqFs === "function") {
      try {
        await reqFs.call(el);
        // If an undo/exit happened while requestFullscreen was still in flight, immediately exit!
        if (opId !== fsOpIdRef.current) {
          const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
          if (fsEl) {
            await (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
          }
          setIsNativeFullscreen(false);
          setIsCssFullscreen(false);
        }
        return;
      } catch {
        // Never trap desktop users in a stuck giant CSS fullscreen box on rapid-toggle rejection
        setIsNativeFullscreen(false);
        setIsCssFullscreen(false);
        scheduleHistoryGuardCleanup();
        return;
      }
    }

    // CSS fullscreen fallback ONLY for browsers without native Fullscreen API (e.g. iOS Safari)
    if (opId === fsOpIdRef.current) {
      setIsCssFullscreen(true);
    }
  }, [isCssFullscreen, exitFullscreenSafe, scheduleHistoryGuardCleanup]);

  const pushCameraHistory = useCallback(() => {
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    const pos = st.camAnim ? st.camAnim.endPos.clone() : st.camera.position.clone();
    const target = st.camAnim ? st.camAnim.endTarget.clone() : st.controls.target.clone();
    const zoom = st.camera.isOrthographicCamera
      ? st.camAnim?.endZoom ?? st.camera.zoom
      : 1;
    const stack = camHistoryRef.current;
    const last = stack[stack.length - 1];
    if (
      last &&
      last.pos.distanceToSquared(pos) < 1e-6 &&
      last.target.distanceToSquared(target) < 1e-6 &&
      Math.abs(last.zoom - zoom) < 1e-4
    ) {
      return;
    }
    stack.push({ pos, target, zoom });
    if (stack.length > 24) stack.shift();
  }, []);

  const startCameraFlyTo = useCallback((nextPos, nextTarget, focusRadius = null, explicitOrthoZoom = null) => {
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    let endOrthoZoom = explicitOrthoZoom;
    if (endOrthoZoom === null && st.camera.isOrthographicCamera && focusRadius && focusRadius > 0) {
      const baseHalfH = Math.max((st.camera.top - st.camera.bottom) * 0.5, 0.001);
      endOrthoZoom = Math.min(20, Math.max(0.15, baseHalfH / (focusRadius * 1.45)));
    }
    st.camAnim = {
      startPos: st.camera.position.clone(),
      endPos: nextPos.clone(),
      startTarget: st.controls.target.clone(),
      endTarget: nextTarget.clone(),
      startZoom: st.camera.isOrthographicCamera ? st.camera.zoom : 1,
      endZoom: endOrthoZoom,
      startTime: performance.now(),
      duration: 420,
    };
  }, []);

  const undoCameraOrFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreenSafe();
      return;
    }
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    const prev = camHistoryRef.current.pop();
    if (prev) {
      startCameraFlyTo(prev.pos, prev.target, null, prev.zoom);
      return;
    }
    // Fallback cleanly to default view if history stack is empty
    startCameraFlyTo(st.defaultCamPos.clone(), st.defaultTarget.clone(), null, 1);
  }, [isFullscreen, exitFullscreenSafe, startCameraFlyTo]);

  const snapCameraView = useCallback(
    (presetId) => {
      const st = sceneStateRef.current;
      if (!st.camera || !st.controls) return;
      pushCameraHistory();
      const target = st.defaultTarget.clone();
      const d = Math.max(st.modelDist || 4.8, 0.6);
      const isOrtho = cameraModeRef.current === "ortho";
      const suffix = isOrtho ? "Ortho" : "Perspective";
      let nextPos;
      let nextLabel = isOrtho ? "User Ortho" : "User Perspective";

      if (presetId === "front") {
        nextPos = new THREE.Vector3(target.x, target.y + d * 0.02, target.z + d * 1.04);
        nextLabel = `Front (+Z) · ${suffix}`;
      } else if (presetId === "back") {
        nextPos = new THREE.Vector3(target.x, target.y + d * 0.02, target.z - d * 1.04);
        nextLabel = `Back (-Z) · ${suffix}`;
      } else if (presetId === "right") {
        nextPos = new THREE.Vector3(target.x + d * 1.04, target.y + d * 0.02, target.z);
        nextLabel = `Right (+X) · ${suffix}`;
      } else if (presetId === "left") {
        nextPos = new THREE.Vector3(target.x - d * 1.04, target.y + d * 0.02, target.z);
        nextLabel = `Left (-X) · ${suffix}`;
      } else if (presetId === "top") {
        nextPos = new THREE.Vector3(target.x, target.y + d * 1.16, target.z + d * 0.02);
        nextLabel = `Top (+Y) · ${suffix}`;
      } else if (presetId === "bottom") {
        nextPos = new THREE.Vector3(target.x, target.y - d * 1.16, target.z + d * 0.02);
        nextLabel = `Bottom (-Y) · ${suffix}`;
      } else {
        nextPos = st.defaultCamPos.clone();
        nextLabel = isOrtho ? "User Ortho" : "User Perspective";
      }

      setViewLabel(nextLabel);
      startCameraFlyTo(
        nextPos,
        target,
        presetId === "iso" ? null : Math.max(st.modelMaxDim * 0.62, 0.4),
        presetId === "iso" ? 1 : null
      );
    },
    [pushCameraHistory, startCameraFlyTo]
  );

  const resetCamera = useCallback(() => {
    snapCameraView("iso");
    if (typeof onClearInspect === "function") {
      onClearInspect();
    }
  }, [snapCameraView, onClearInspect]);

  const focusSelectedMeshOrReset = useCallback(() => {
    const st = sceneStateRef.current;
    const uuid = selectedMeshUuidRef.current;
    if (!uuid || !st.meshByUuid.has(uuid) || !st.camera || !st.controls) {
      resetCamera();
      return;
    }
    pushCameraHistory();
    const meshNode = st.meshByUuid.get(uuid);
    meshNode.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(meshNode);
    if (box.isEmpty()) {
      resetCamera();
      return;
    }
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const radius = Math.max(size.length() * 0.5, 0.15);
    const fovRad = ((st.perspCamera?.fov || 40) * Math.PI) / 180;
    const desiredDist = Math.max((radius / Math.sin(fovRad / 2)) * 1.25, st.controls.minDistance * 1.5, 0.3);

    const viewDir = st.camera.position.clone().sub(st.controls.target);
    if (viewDir.lengthSq() < 1e-6) viewDir.set(0.68, 0.44, 0.76);
    viewDir.normalize();
    const nextPos = center.clone().addScaledVector(viewDir, desiredDist);
    startCameraFlyTo(nextPos, center, radius);
  }, [pushCameraHistory, resetCamera, startCameraFlyTo]);

  const zoomCamera = useCallback(
    (factor) => {
      const st = sceneStateRef.current;
      if (!st.camera || !st.controls) return;
      pushCameraHistory();
      if (st.camera.isOrthographicCamera) {
        const curZoom = st.camAnim?.endZoom ?? st.camera.zoom;
        const nextZoom = Math.min(40, Math.max(0.08, curZoom / factor));
        const basePos = st.camAnim ? st.camAnim.endPos.clone() : st.camera.position.clone();
        const baseTarget = st.camAnim ? st.camAnim.endTarget.clone() : st.controls.target.clone();
        startCameraFlyTo(basePos, baseTarget, null, nextZoom);
        return;
      }
      const target = st.camAnim ? st.camAnim.endTarget.clone() : st.controls.target.clone();
      const basePos = st.camAnim ? st.camAnim.endPos.clone() : st.camera.position.clone();
      const offset = basePos.sub(target);
      if (offset.lengthSq() < 1e-8) {
        offset.set(0.68, 0.44, 0.76).normalize().multiplyScalar(Math.max(st.modelDist || 4.8, 1));
      }
      const minLen = Math.max(st.controls.minDistance || 0.01, 0.001);
      const maxLen = Math.max(st.controls.maxDistance || 300, (st.modelDist || 5) * 10);
      const nextLen = Math.min(maxLen, Math.max(minLen, offset.length() * factor));
      offset.setLength(nextLen);
      startCameraFlyTo(target.clone().add(offset), target);
    },
    [pushCameraHistory, startCameraFlyTo]
  );

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next = prev === "persp" ? "ortho" : "persp";
      setViewLabel(next === "ortho" ? "User Ortho" : "User Perspective");
      return next;
    });
  }, []);

  const handleScreenshot = useCallback(() => {
    const st = sceneStateRef.current;
    if (!st.renderer || !st.scene || !st.camera) return;
    try {
      // Synchronous render right before snapshot avoids keeping preserveDrawingBuffer on GPU
      st.renderer.render(st.scene, st.camera);
      const dataUrl = st.renderer.domElement.toDataURL("image/png");
      const safeName = (fileName || "asset")
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .slice(0, 48);
      const link = document.createElement("a");
      link.download = `valmedls-3d-${safeName}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Safe fallback if canvas capture is blocked
    }
  }, [fileName]);

  // Blender-Style Keyboard Shortcuts (strictly disabled in inputs, editable elements, or when modals are open)
  useEffect(() => {
    if (!previewEnabled) return undefined;

    const onKeyDown = (e) => {
      if (authModalOpen) return;

      const target = e.target;
      const tag = target?.tagName?.toUpperCase?.() || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }

      const keyLower = (e.key || "").toLowerCase();

      // Ctrl+Z / Cmd+Z: exit fullscreen cleanly if expanded, otherwise undo last camera zoom/move
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && keyLower === "z") {
        e.preventDefault();
        undoCameraOrFullscreen();
        return;
      }
      if (e.ctrlKey || e.metaKey) return;

      if (e.altKey && keyLower === "z") {
        e.preventDefault();
        setXRayMode((v) => !v);
        return;
      }
      if (e.altKey) return;

      if (keyLower === "f") {
        e.preventDefault();
        focusSelectedMeshOrReset();
      } else if (keyLower === "n") {
        e.preventDefault();
        setNPanelOpen((v) => !v);
      } else if (keyLower === "o") {
        e.preventDefault();
        setOutlinerOpen((v) => !v);
      } else if (e.key === "5" || e.code === "Numpad5") {
        e.preventDefault();
        toggleCameraMode();
      } else if (e.key === "1" || e.code === "Numpad1") {
        e.preventDefault();
        snapCameraView("front");
      } else if (e.key === "3" || e.code === "Numpad3") {
        e.preventDefault();
        snapCameraView("right");
      } else if (e.key === "7" || e.code === "Numpad7") {
        e.preventDefault();
        snapCameraView("top");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewEnabled, authModalOpen, undoCameraOrFullscreen, focusSelectedMeshOrReset, toggleCameraMode, snapCameraView]);

  // Smooth spatial camera focus when clicking a defect (from ValidationReport or N-Panel)
  useEffect(() => {
    if (!inspectedDefect || inspectTick === 0 || isFastModeLocked) return;
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    pushCameraHistory();

    const { targetKey } = resolveDefectInspectionProfile(inspectedDefect);
    const targets = st.inspectionTargets;
    const spatial =
      targets?.[targetKey] ||
      targets?.DEFAULT || {
        center: st.defaultTarget.clone(),
        radius: Math.max((st.modelDist || 4.8) * 0.35, 0.4),
      };

    const targetCenter = spatial.center.clone();
    const fovRad = ((st.perspCamera?.fov || 40) * Math.PI) / 180;
    const desiredDist = Math.max(
      (spatial.radius / Math.sin(fovRad / 2)) * 1.15,
      st.controls.minDistance * 1.8,
      0.35
    );

    const viewDir = st.camera.position.clone().sub(st.controls.target);
    if (viewDir.lengthSq() < 1e-6) {
      viewDir.set(0.68, 0.44, 0.76);
    }
    viewDir.normalize();
    if (targetKey === "BOUNDING_BOX_SCALE" || targetKey === "PIVOT_OFFSET") {
      viewDir.set(0.75, 0.52, 0.78).normalize();
    } else if (targetKey === "INVERTED_NORMALS") {
      viewDir.set(0.58, 0.48, 0.78).normalize();
    }

    const nextPos = targetCenter.clone().addScaledVector(viewDir, desiredDist);
    startCameraFlyTo(nextPos, targetCenter, spatial.radius);
  }, [inspectedDefect, inspectTick, isFastModeLocked, pushCameraHistory, startCameraFlyTo]);

  // Core Three.js Blender-Style Scene Lifecycle (Persp/Ortho + Raycaster + 5-Domain Overlays + Full Cleanup)
  useEffect(() => {
    const mount = mountRef.current;
    if (!previewEnabled || !file || !mount) {
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 480;
    const aspect = width / height;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) {
          setLoadError(
            lang === "en"
              ? "WebGL context is unavailable in this browser."
              : "Konteks WebGL tidak tersedia di peramban ini."
          );
        }
      });
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.setClearColor(0x2d3035, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const backdropTextures = {
      studio: createBlenderBackdropTexture("studio"),
      neutral: createBlenderBackdropTexture("neutral"),
      darkRim: createBlenderBackdropTexture("darkRim"),
    };
    if (backdropTextures.studio) {
      scene.background = backdropTextures.studio;
    }

    // Studio IBL environment via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmremGenerator.dispose();

    const perspCamera = new THREE.PerspectiveCamera(40, aspect, 0.001, 10000);
    perspCamera.position.set(3.4, 2.5, 4.0);

    const initHalfH = 2.0;
    const orthoCamera = new THREE.OrthographicCamera(
      -initHalfH * aspect,
      initHalfH * aspect,
      initHalfH,
      -initHalfH,
      -200,
      2000
    );
    orthoCamera.position.copy(perspCamera.position);

    const activeCamera = cameraModeRef.current === "ortho" ? orthoCamera : perspCamera;

    const controls = new OrbitControls(activeCamera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.screenSpacePanning = true;
    controls.enableZoom = true;
    controls.zoomSpeed = 1.15;
    controls.zoomToCursor = true;
    controls.minDistance = 0.2;
    controls.maxDistance = 300;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.8;

    const handleControlStart = () => {
      pushCameraHistory();
      sceneStateRef.current.camAnim = null;
      controls.enableDamping = true;
      setViewLabel(cameraModeRef.current === "ortho" ? "User Ortho" : "User Perspective");
    };
    controls.addEventListener("start", handleControlStart);

    const stopWheelBubble = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    renderer.domElement.addEventListener("wheel", stopWheelBubble, { passive: false });

    // Click-to-Inspect Raycaster (distinguishes clean click from OrbitControls drag)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const pointerDownInfo = { x: 0, y: 0, time: 0, button: -1 };

    const handlePointerDown = (e) => {
      pointerDownInfo.x = e.clientX;
      pointerDownInfo.y = e.clientY;
      pointerDownInfo.time = performance.now();
      pointerDownInfo.button = e.button;
    };

    const handlePointerUp = (e) => {
      if (pointerDownInfo.button !== 0 || e.button !== 0) return;
      const distMoved = Math.hypot(e.clientX - pointerDownInfo.x, e.clientY - pointerDownInfo.y);
      const elapsed = performance.now() - pointerDownInfo.time;
      if (distMoved > 5 || elapsed > 360) return;

      const stCurr = sceneStateRef.current;
      if (!stCurr.modelGroup || !stCurr.camera) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, stCurr.camera);
      const visibleMeshes = [];
      stCurr.modelGroup.traverse((n) => {
        if (n.isMesh && n.visible) visibleMeshes.push(n);
      });
      const hits = raycaster.intersectObjects(visibleMeshes, false);
      if (hits.length > 0 && hits[0].object?.isMesh) {
        const hitUuid = hits[0].object.uuid;
        setSelectedMeshUuid(hitUuid);
        setNPanelOpen(true);
        setNPanelTab("object");
      } else {
        setSelectedMeshUuid(null);
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    // 3-Preset Lighting Rig (Studio / Neutral / Dark Rim)
    const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0x353940, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe3ee, 0.55);
    fillLight.position.set(-6, 4, -5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.35);
    rimLight.position.set(0, 6, -7);
    scene.add(rimLight);

    const rimLight2 = new THREE.DirectionalLight(0x60a5fa, 0.0);
    rimLight2.position.set(6, 3, -6);
    scene.add(rimLight2);

    const blenderSolidMat = createBlenderSolidMaterial();
    const blenderWireMat = createBlenderWireframeMaterial();
    const faceOrientMat = createBlenderFaceOrientationMaterial();
    const { material: uvCheckerMat, texture: uvCheckerTex } = createUvCheckerMaterial();

    const st = sceneStateRef.current;
    st.renderer = renderer;
    st.scene = scene;
    st.camera = activeCamera;
    st.perspCamera = perspCamera;
    st.orthoCamera = orthoCamera;
    st.controls = controls;
    st.lights = { hemiLight, keyLight, fillLight, rimLight, rimLight2 };
    st.envRT = envRT;
    st.envTexture = envRT.texture;
    st.backdropTextures = backdropTextures;
    st.blenderSolidMat = blenderSolidMat;
    st.blenderWireMat = blenderWireMat;
    st.faceOrientMat = faceOrientMat;
    st.uvCheckerMat = uvCheckerMat;
    st.uvCheckerTex = uvCheckerTex;
    st.meshByUuid = new Map();
    st.boneByUuid = new Map();
    st.originalMaterials = new Map();
    st.originalMatProps = new Map();
    st.modelGroup = null;
    st.wireOverlayHelper = null;
    st.nonManifoldHelper = null;
    st.zeroAreaHelper = null;
    st.degenerateHelper = null;
    st.looseGeoHelper = null;
    st.pivotOffsetHelper = null;
    st.unweightedHelper = null;
    st.bboxHelper = null;
    st.skeletonHelper = null;
    st.floorGrid = null;
    st.scaleRefHelper = null;
    st.selectionHelper = null;
    st.inspectionTargets = null;
    st.camAnim = null;

    const mountLoadedModel = (rootObject) => {
      if (cancelled) {
        disposeObject3D(rootObject);
        return;
      }

      scene.add(rootObject);
      st.modelGroup = rootObject;
      rootObject.updateMatrixWorld(true);

      // Extract untouched scene diagnostics FIRST before applying viewport clay/fallback overrides
      const stats = analyzeObject3D(rootObject);
      const inspectorData = extractSceneInspectorData(rootObject);

      rootObject.traverse((node) => {
        if (node.isBone) {
          st.boneByUuid.set(node.uuid, node);
        }
        if (node.isMesh) {
          st.meshByUuid.set(node.uuid, node);
          // Ensure .obj or raw meshes lacking vertex normals still shade cleanly in PBR & Solid modes
          if (node.geometry && node.geometry.attributes?.position && !node.geometry.attributes.normal) {
            node.geometry.computeVertexNormals();
          }
          if (!node.material) {
            node.material = new THREE.MeshStandardMaterial({
              color: 0xa2a7ae,
              roughness: 0.65,
              metalness: 0.08,
              side: THREE.DoubleSide,
            });
          }
          st.originalMaterials.set(node.uuid, node.material);
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => {
            if (!m || st.originalMatProps.has(m.uuid)) return;
            st.originalMatProps.set(m.uuid, {
              transparent: Boolean(m.transparent),
              opacity: typeof m.opacity === "number" ? m.opacity : 1.0,
              depthWrite: m.depthWrite !== undefined ? m.depthWrite : true,
              wireframe: Boolean(m.wireframe),
              envMapIntensity: typeof m.envMapIntensity === "number" ? m.envMapIntensity : 1.0,
            });
          });
        }
      });

      const box = new THREE.Box3().setFromObject(rootObject);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      if (!box.isEmpty()) {
        box.getSize(size);
        box.getCenter(center);
      } else {
        size.set(2, 2, 2);
      }

      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const fovRad = (perspCamera.fov * Math.PI) / 180;
      const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.62;

      perspCamera.near = Math.max(maxDim * 0.0005, 0.0001);
      perspCamera.far = Math.max(maxDim * 90, 1000);
      perspCamera.updateProjectionMatrix();

      const camPos = new THREE.Vector3(
        center.x + dist * 0.68,
        center.y + dist * 0.44,
        center.z + dist * 0.76
      );
      perspCamera.position.copy(camPos);

      const curAspect = (mount.clientWidth || width) / Math.max(mount.clientHeight || height, 1);
      const halfH = dist * Math.tan(fovRad / 2);
      orthoCamera.left = -halfH * curAspect;
      orthoCamera.right = halfH * curAspect;
      orthoCamera.top = halfH;
      orthoCamera.bottom = -halfH;
      orthoCamera.near = -maxDim * 80;
      orthoCamera.far = Math.max(maxDim * 120, 1000);
      orthoCamera.zoom = 1;
      orthoCamera.position.copy(camPos);
      orthoCamera.updateProjectionMatrix();

      controls.target.copy(center);
      controls.maxDistance = maxDim * 14;
      controls.minDistance = maxDim * 0.12;
      controls.update();

      st.defaultCamPos.copy(camPos);
      st.defaultTarget.copy(center);
      st.defaultOrthoHalfH = halfH;
      st.modelDist = dist;
      st.modelMaxDim = maxDim;

      // Floor Grid + World Origin (0,0,0) + X/Y/Z axes
      const floorGrid = buildBlenderFloorGrid(center, box.min.y, maxDim);
      floorGrid.visible = showFloorGrid;
      scene.add(floorGrid);
      st.floorGrid = floorGrid;

      // Wireframe Overlay
      const wireOverlayHelper = buildBlenderWireOverlay(rootObject);
      if (wireOverlayHelper) {
        wireOverlayHelper.visible = wireOverlay && shadingMode !== "wire";
        scene.add(wireOverlayHelper);
        st.wireOverlayHelper = wireOverlayHelper;
      }

      // 5-Domain Spatial Diagnostic Overlays
      const nonManifold = buildNonManifoldOverlay(rootObject, {
        forceHighlight: hasNonManifoldRef.current,
        depthTest: !xRayMode,
      });
      if (nonManifold) {
        nonManifold.visible = overlays.NON_MANIFOLD_EDGES;
        scene.add(nonManifold);
        st.nonManifoldHelper = nonManifold;
      }

      const zeroArea = buildZeroAreaFacesOverlay(rootObject, { depthTest: !xRayMode });
      if (zeroArea) {
        zeroArea.visible = overlays.ZERO_AREA_FACES;
        scene.add(zeroArea);
        st.zeroAreaHelper = zeroArea;
      }

      const degenerate = buildDegenerateTrianglesOverlay(rootObject, { depthTest: !xRayMode });
      if (degenerate) {
        degenerate.visible = overlays.DEGENERATE_TRIANGLES;
        scene.add(degenerate);
        st.degenerateHelper = degenerate;
      }

      const looseGeo = buildLooseGeometryOverlay(rootObject, { depthTest: !xRayMode });
      if (looseGeo) {
        looseGeo.visible = overlays.LOOSE_GEOMETRY;
        scene.add(looseGeo);
        st.looseGeoHelper = looseGeo;
      }

      const pivotOffset = buildPivotOffsetOverlay(rootObject, { depthTest: !xRayMode });
      if (pivotOffset) {
        pivotOffset.visible = overlays.PIVOT_OFFSET;
        scene.add(pivotOffset);
        st.pivotOffsetHelper = pivotOffset;
      }

      const unweighted = buildUnweightedVerticesOverlay(rootObject, { depthTest: !xRayMode });
      if (unweighted) {
        unweighted.visible = overlays.UNWEIGHTED_VERTICES;
        scene.add(unweighted);
        st.unweightedHelper = unweighted;
      }

      // Dashed Bounding Box
      const { helper: bboxHelper } = buildDashedBoundingBox(rootObject);
      if (bboxHelper) {
        bboxHelper.visible = overlays.BOUNDING_BOX_SCALE;
        scene.add(bboxHelper);
        st.bboxHelper = bboxHelper;
      }

      // 1.75 m Human Scale Reference + 100x Scale Conflict Visualizer
      const scaleRefHelper = buildScaleReferenceHelper(rootObject, {
        hasScaleConflict100x: hasScale100xRef.current,
        profileCode: profileCodeRef.current,
      });
      if (scaleRefHelper) {
        scaleRefHelper.visible = scaleRefActive;
        scene.add(scaleRefHelper);
        st.scaleRefHelper = scaleRefHelper;
      }

      // Rig Skeleton Helper
      const { helper: skeletonHelper } = buildSkeletonOverlay(rootObject);
      if (skeletonHelper) {
        skeletonHelper.visible = showSkeleton;
        scene.add(skeletonHelper);
        st.skeletonHelper = skeletonHelper;
      }

      // Extract spatial focus targets for ALL defect categories
      st.inspectionTargets = extractDefectInspectionTargets(rootObject, {
        nonManifoldOverlay: nonManifold,
        zeroAreaOverlay: zeroArea,
        degenerateOverlay: degenerate,
        looseOverlay: looseGeo,
        pivotOverlay: pivotOffset,
        unweightedOverlay: unweighted,
      });

      // Apply initial lighting preset & shading immediately
      const isPbr = (shadingMode === "material" || uvCheckerActive) && !overlays.INVERTED_NORMALS;
      applyLightingPreset(st, lightingPreset, isPbr);

      rootObject.traverse((node) => {
        if (!node.isMesh) return;
        if (overlays.INVERTED_NORMALS) {
          node.material = faceOrientMat;
        } else if (uvCheckerActive) {
          node.material = uvCheckerMat;
        } else if (shadingMode === "wire") {
          node.material = blenderWireMat;
        } else if (shadingMode === "solid") {
          node.material = blenderSolidMat;
        } else {
          const orig = st.originalMaterials.get(node.uuid);
          if (orig) node.material = orig;
        }
      });

      queueMicrotask(() => {
        if (cancelled) return;
        setMeshStats(stats);
        setSceneData(inspectorData);
        setOverlayCounts({
          nonManifold: nonManifold?.userData?.segmentCount || 0,
          zeroArea: zeroArea?.userData?.count || 0,
          degenerate: degenerate?.userData?.count || 0,
          looseGeo: looseGeo?.userData?.count || 0,
          unweighted: unweighted?.userData?.count || 0,
        });
        setLoadingFile(false);
      });
    };

    const lower = (file.name || "").toLowerCase();
    objectUrl = URL.createObjectURL(file);
    queueMicrotask(() => {
      if (!cancelled) {
        setLoadingFile(true);
        setLoadError("");
        setSelectedMeshUuid(null);
        setSelectedMaterialUuid(null);
        setSelectedBoneUuid(null);
        setHiddenMeshUuids({});
        setSoloMeshUuid(null);
      }
    });

    const handleLoadError = (err) => {
      if (cancelled) return;
      console.error("[VALMEDLS 3D Loader Error]", err);
      setLoadingFile(false);
      setLoadError(
        lang === "en"
          ? `Failed to parse 3D preview for ${file.name}. Diagnostic metrics from the Web Worker remain available.`
          : `Gagal memuat pratinjau 3D untuk ${file.name}. Metrik diagnostik Web Worker tetap tersedia.`
      );
    };

    if (lower.endsWith(".glb") || lower.endsWith(".gltf")) {
      new GLTFLoader().load(
        objectUrl,
        (gltf) => mountLoadedModel(gltf.scene || gltf.scenes[0]),
        undefined,
        handleLoadError
      );
    } else if (lower.endsWith(".fbx")) {
      new FBXLoader().load(objectUrl, (fbx) => mountLoadedModel(fbx), undefined, handleLoadError);
    } else if (lower.endsWith(".obj")) {
      new OBJLoader().load(objectUrl, (obj) => mountLoadedModel(obj), undefined, handleLoadError);
    } else {
      queueMicrotask(() => {
        if (!cancelled) setLoadingFile(false);
      });
    }

    const syncCanvasSize = () => {
      if (cancelled || !mount) return;
      const rect = mount.getBoundingClientRect();
      const w = Math.max(100, Math.round(rect.width || mount.clientWidth || 640));
      const h = Math.max(100, Math.round(rect.height || mount.clientHeight || 480));
      const nextAspect = w / h;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      perspCamera.aspect = nextAspect;
      perspCamera.updateProjectionMatrix();

      const baseHalfH = Math.max(
        st.defaultOrthoHalfH || (orthoCamera.top - orthoCamera.bottom) * 0.5,
        0.001
      );
      orthoCamera.left = -baseHalfH * nextAspect;
      orthoCamera.right = baseHalfH * nextAspect;
      orthoCamera.top = baseHalfH;
      orthoCamera.bottom = -baseHalfH;
      orthoCamera.updateProjectionMatrix();

      renderer.setSize(w, h, false);
      controls.update();
      if (st.camera) {
        renderer.render(scene, st.camera);
      }
    };
    st.syncCanvasSize = syncCanvasSize;

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
    });
    resizeObserver.observe(mount);
    window.addEventListener("resize", syncCanvasSize);

    // Authentic Blender 6-Axis Z-Sorted Navigation Gizmo Sync (Zero React Re-Renders)
    const invCamQuat = new THREE.Quaternion();
    const poleDefs = [
      { key: "px", vec: new THREE.Vector3(1, 0, 0) },
      { key: "nx", vec: new THREE.Vector3(-1, 0, 0) },
      { key: "py", vec: new THREE.Vector3(0, 1, 0) },
      { key: "ny", vec: new THREE.Vector3(0, -1, 0) },
      { key: "pz", vec: new THREE.Vector3(0, 0, 1) },
      { key: "nz", vec: new THREE.Vector3(0, 0, -1) },
    ];
    const tmpVec = new THREE.Vector3();
    const projected = poleDefs.map((d) => ({ ...d, px: 38, py: 38, pz: 0 }));

    const updateBlenderGizmo = () => {
      const svg = gizmoSvgRef.current;
      const items = gizmoItemsRef.current;
      const cam = st.camera;
      if (!svg || !items.px || !cam) return;

      invCamQuat.copy(cam.quaternion).invert();
      const cx = 38;
      const cy = 38;
      const r = 24;

      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        tmpVec.copy(p.vec).applyQuaternion(invCamQuat);
        p.px = cx + tmpVec.x * r;
        p.py = cy - tmpVec.y * r;
        p.pz = tmpVec.z;

        const gEl = items[p.key];
        if (!gEl) continue;

        const lineEl = gEl.querySelector("line");
        const circleEl = gEl.querySelector("circle");
        const textEl = gEl.querySelector("text");
        const op = p.pz >= -0.05 ? "1" : "0.52";

        if (lineEl) {
          lineEl.setAttribute("x2", p.px.toFixed(1));
          lineEl.setAttribute("y2", p.py.toFixed(1));
          lineEl.setAttribute("opacity", op);
        }
        if (circleEl) {
          circleEl.setAttribute("cx", p.px.toFixed(1));
          circleEl.setAttribute("cy", p.py.toFixed(1));
          circleEl.setAttribute("opacity", op);
        }
        if (textEl) {
          textEl.setAttribute("x", p.px.toFixed(1));
          textEl.setAttribute("y", (p.py + 2.8).toFixed(1));
          textEl.setAttribute("opacity", op);
        }
      }

      const sorted = [...projected].sort((a, b) => a.pz - b.pz);
      const orderStr = sorted.map((s) => s.key).join(",");
      if (orderStr !== items.lastOrder) {
        items.lastOrder = orderStr;
        for (const s of sorted) {
          const gEl = items[s.key];
          if (gEl) svg.appendChild(gEl);
        }
      }
    };

    const animateLoop = (now) => {
      if (cancelled) return;
      st.rafId = window.requestAnimationFrame(animateLoop);

      const cam = st.camera;
      if (st.camAnim && cam) {
        const elapsed = now - st.camAnim.startTime;
        const progress = Math.min(1, elapsed / st.camAnim.duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        cam.position.lerpVectors(st.camAnim.startPos, st.camAnim.endPos, eased);
        controls.target.lerpVectors(st.camAnim.startTarget, st.camAnim.endTarget, eased);
        if (cam.isOrthographicCamera && st.camAnim.endZoom !== null) {
          cam.zoom = st.camAnim.startZoom + (st.camAnim.endZoom - st.camAnim.startZoom) * eased;
          cam.updateProjectionMatrix();
        }
        // Flush OrbitControls damping while flying so wheel inertia never fights zoom/undo/reset
        controls.enableDamping = false;
        controls.update();
        if (progress >= 1) {
          st.camAnim = null;
          controls.enableDamping = true;
        }
      } else {
        controls.enableDamping = true;
        controls.update();
      }
      updateBlenderGizmo();
      if (cam) {
        renderer.render(scene, cam);
      }
    };
    st.rafId = window.requestAnimationFrame(animateLoop);

    return () => {
      cancelled = true;
      st.syncCanvasSize = null;
      camHistoryRef.current = [];
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      resizeObserver.disconnect();
      window.removeEventListener("resize", syncCanvasSize);
      controls.removeEventListener("start", handleControlStart);
      renderer.domElement.removeEventListener("wheel", stopWheelBubble);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      disposeSceneResources(st);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewEnabled, file]);

  // Sync Perspective <-> Orthographic camera smoothly without model jumping
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.perspCamera || !st.orthoCamera || !st.controls || !st.renderer) return;

    const mount = mountRef.current;
    const w = mount?.clientWidth || 640;
    const h = Math.max(mount?.clientHeight || 480, 1);
    const aspect = w / h;
    const target = st.controls.target.clone();
    const fovRad = (st.perspCamera.fov * Math.PI) / 180;

    const baseHalfH = Math.max(st.defaultOrthoHalfH || 2.0, 0.001);
    if (cameraMode === "ortho" && st.camera !== st.orthoCamera) {
      const dist = Math.max(st.perspCamera.position.distanceTo(target), 0.1);
      const curHalfH = Math.max(dist * Math.tan(fovRad / 2), 1e-4);
      st.orthoCamera.left = -baseHalfH * aspect;
      st.orthoCamera.right = baseHalfH * aspect;
      st.orthoCamera.top = baseHalfH;
      st.orthoCamera.bottom = -baseHalfH;
      st.orthoCamera.zoom = Math.min(40, Math.max(0.05, baseHalfH / curHalfH));
      st.orthoCamera.position.copy(st.perspCamera.position);
      st.orthoCamera.quaternion.copy(st.perspCamera.quaternion);
      st.orthoCamera.updateProjectionMatrix();
      st.camera = st.orthoCamera;
      st.controls.object = st.orthoCamera;
      st.controls.update();
    } else if (cameraMode === "persp" && st.camera !== st.perspCamera) {
      const curHalfH =
        (st.orthoCamera.top - st.orthoCamera.bottom) / (2 * Math.max(st.orthoCamera.zoom, 0.05));
      const newDist = Math.max(curHalfH / Math.tan(fovRad / 2), st.controls.minDistance || 0.2);
      const dir = st.orthoCamera.position.clone().sub(target);
      if (dir.lengthSq() < 1e-6) dir.set(0.68, 0.44, 0.76);
      dir.normalize();
      st.perspCamera.aspect = aspect;
      st.perspCamera.position.copy(target).addScaledVector(dir, newDist);
      st.perspCamera.updateProjectionMatrix();
      st.camera = st.perspCamera;
      st.controls.object = st.perspCamera;
      st.controls.update();
    }
  }, [cameraMode, loadingFile]);

  // Sync canvas immediately when toggling side panels so there is zero 1-frame aspect stretch
  useEffect(() => {
    if (!previewEnabled) return undefined;
    const raf = window.requestAnimationFrame(() => {
      sceneStateRef.current.syncCanvasSize?.();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [outlinerOpen, nPanelOpen, previewEnabled]);

  // Sync Auto-Rotate
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.controls) {
      st.controls.autoRotate = autoRotate;
      st.controls.autoRotateSpeed = 1.8;
    }
  }, [autoRotate, loadingFile]);

  // Sync Sub-Mesh Visibility (Outliner Hide/Show & Solo)
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.modelGroup) return;
    st.modelGroup.traverse((node) => {
      if (!node.isMesh) return;
      if (soloMeshUuid) {
        node.visible = node.uuid === soloMeshUuid;
      } else {
        node.visible = !hiddenMeshUuids[node.uuid];
      }
    });
    if (st.wireOverlayHelper) {
      st.wireOverlayHelper.children.forEach((lineObj) => {
        const srcUuid = lineObj.userData?.sourceMeshUuid;
        if (!srcUuid) return;
        lineObj.visible = soloMeshUuid ? srcUuid === soloMeshUuid : !hiddenMeshUuids[srcUuid];
      });
    }
    if (st.selectionHelper) {
      const selUuid = selectedMeshUuidRef.current;
      const selNode = selUuid ? st.meshByUuid.get(selUuid) : null;
      st.selectionHelper.visible = Boolean(selNode && selNode.visible);
    }
  }, [hiddenMeshUuids, soloMeshUuid, loadingFile]);

  // Sync 3D Selection Highlight Box around Selected Sub-Mesh
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.scene) return;
    if (st.selectionHelper) {
      disposeObject3D(st.selectionHelper);
      st.scene.remove(st.selectionHelper);
      st.selectionHelper = null;
    }
    if (!selectedMeshUuid || !st.meshByUuid.has(selectedMeshUuid)) return;
    const node = st.meshByUuid.get(selectedMeshUuid);
    const helper = buildSelectionOutlineHelper(node);
    if (helper) {
      helper.visible = Boolean(node.visible);
      st.scene.add(helper);
      st.selectionHelper = helper;
    }
  }, [selectedMeshUuid, loadingFile]);

  // Sync Floor Grid, Scale 1.75m Reference, Wireframe Overlay, and Skeleton Helper
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.floorGrid) st.floorGrid.visible = showFloorGrid;
  }, [showFloorGrid, loadingFile]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.scene || !st.modelGroup) return;
    if (st.scaleRefHelper) {
      disposeObject3D(st.scaleRefHelper);
      st.scene.remove(st.scaleRefHelper);
      st.scaleRefHelper = null;
    }
    const nextRef = buildScaleReferenceHelper(st.modelGroup, {
      hasScaleConflict100x: defectFlags.hasScaleConflict100x,
      profileCode: activeProfile?.code || "",
    });
    if (nextRef) {
      st.scene.add(nextRef);
      st.scaleRefHelper = nextRef;
    }
  }, [defectFlags.hasScaleConflict100x, activeProfile?.code, loadingFile]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.scaleRefHelper) {
      st.scaleRefHelper.visible = scaleRefActive;
    }
  }, [scaleRefActive, defectFlags.hasScaleConflict100x, activeProfile?.code, loadingFile]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.wireOverlayHelper) {
      st.wireOverlayHelper.visible = wireOverlay && shadingMode !== "wire";
    }
  }, [wireOverlay, shadingMode, loadingFile]);

  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.skeletonHelper) {
      st.skeletonHelper.visible = showSkeleton;
      if (st.skeletonHelper.material) {
        st.skeletonHelper.material.depthTest = !xRayMode;
        st.skeletonHelper.material.needsUpdate = true;
      }
    }
  }, [showSkeleton, xRayMode, loadingFile]);

  // Sync Shading (Wire / Solid / Material PBR), UV Checker, Lighting Preset, Face Orientation & X-Ray
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.modelGroup || !st.scene || !st.renderer) return;

    const isWire = shadingMode === "wire" && !uvCheckerActive;
    const isMaterialPbr =
      (shadingMode === "material" || uvCheckerActive) && !overlays.INVERTED_NORMALS;
    const opacityVal = xRayMode && !isWire ? 0.42 : 1.0;

    applyLightingPreset(st, lightingPreset, isMaterialPbr);

    if (st.blenderSolidMat) {
      st.blenderSolidMat.uniforms.uOpacity.value = opacityVal;
      st.blenderSolidMat.transparent = xRayMode && !isWire;
      st.blenderSolidMat.depthWrite = !(xRayMode && !isWire);
      st.blenderSolidMat.needsUpdate = true;
    }
    if (st.blenderWireMat) {
      st.blenderWireMat.opacity = xRayMode ? 0.55 : 0.92;
      st.blenderWireMat.depthTest = !xRayMode;
      st.blenderWireMat.needsUpdate = true;
    }
    if (st.faceOrientMat) {
      st.faceOrientMat.wireframe = isWire;
      st.faceOrientMat.uniforms.uOpacity.value = opacityVal;
      st.faceOrientMat.transparent = xRayMode && !isWire;
      st.faceOrientMat.depthWrite = !(xRayMode && !isWire);
      st.faceOrientMat.needsUpdate = true;
    }
    if (st.uvCheckerMat) {
      st.uvCheckerMat.transparent = xRayMode;
      st.uvCheckerMat.opacity = xRayMode ? 0.52 : 1.0;
      st.uvCheckerMat.depthWrite = !xRayMode;
      st.uvCheckerMat.needsUpdate = true;
    }

    st.modelGroup.traverse((node) => {
      if (!node.isMesh) return;
      if (overlays.INVERTED_NORMALS && st.faceOrientMat) {
        node.material = st.faceOrientMat;
      } else if (uvCheckerActive && st.uvCheckerMat) {
        node.material = st.uvCheckerMat;
      } else if (isWire && st.blenderWireMat) {
        node.material = st.blenderWireMat;
      } else if (shadingMode === "solid" && st.blenderSolidMat) {
        node.material = st.blenderSolidMat;
      } else {
        const orig = st.originalMaterials.get(node.uuid);
        if (orig) {
          node.material = orig;
          const mats = Array.isArray(orig) ? orig : [orig];
          mats.forEach((m) => {
            if (!m) return;
            const snap = st.originalMatProps.get(m.uuid);
            if ("wireframe" in m) m.wireframe = snap ? snap.wireframe : false;
            if ("envMapIntensity" in m) m.envMapIntensity = snap ? snap.envMapIntensity : 1.0;
            if (xRayMode) {
              m.transparent = true;
              m.opacity = 0.42;
              m.depthWrite = false;
            } else if (snap) {
              m.transparent = snap.transparent;
              m.opacity = snap.opacity;
              m.depthWrite = snap.depthWrite;
            } else {
              m.transparent = false;
              m.opacity = 1.0;
              m.depthWrite = true;
            }
            m.needsUpdate = true;
          });
        }
      }
    });
  }, [shadingMode, lightingPreset, uvCheckerActive, overlays.INVERTED_NORMALS, xRayMode, loadingFile]);

  // Sync All 5-Domain Spatial Overlays
  useEffect(() => {
    const st = sceneStateRef.current;
    const syncOverlayDepth = (helper, visible) => {
      if (!helper) return;
      helper.visible = visible;
      helper.traverse((child) => {
        if (child.material && "depthTest" in child.material) {
          child.material.depthTest = !xRayMode;
          child.material.needsUpdate = true;
        }
      });
    };

    syncOverlayDepth(st.nonManifoldHelper, overlays.NON_MANIFOLD_EDGES);
    syncOverlayDepth(st.zeroAreaHelper, overlays.ZERO_AREA_FACES);
    syncOverlayDepth(st.degenerateHelper, overlays.DEGENERATE_TRIANGLES);
    syncOverlayDepth(st.looseGeoHelper, overlays.LOOSE_GEOMETRY);
    syncOverlayDepth(st.unweightedHelper, overlays.UNWEIGHTED_VERTICES);

    if (st.pivotOffsetHelper) {
      st.pivotOffsetHelper.visible = overlays.PIVOT_OFFSET;
    }
    if (st.bboxHelper) {
      st.bboxHelper.visible = overlays.BOUNDING_BOX_SCALE;
    }
  }, [
    overlays.NON_MANIFOLD_EDGES,
    overlays.ZERO_AREA_FACES,
    overlays.DEGENERATE_TRIANGLES,
    overlays.LOOSE_GEOMETRY,
    overlays.PIVOT_OFFSET,
    overlays.UNWEIGHTED_VERTICES,
    overlays.BOUNDING_BOX_SCALE,
    xRayMode,
    loadingFile,
  ]);

  const sortedDefects = useMemo(() => {
    const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 };
    return [...(defects || [])].sort(
      (a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9)
    );
  }, [defects]);

  const activeDefectLocalized = inspectedDefect ? localizeDefect(inspectedDefect) : null;
  const activeDefectKey = inspectedDefect?.id || inspectedDefect?.ruleCode || null;

  const displayStats = useMemo(
    () => ({
      meshCount: meshStats.meshCount || metrics?.mesh_count || 0,
      vertexCount: meshStats.vertexCount || metrics?.vertex_count || 0,
      triangleCount: meshStats.triangleCount || triangleCount || metrics?.triangle_count || 0,
      uvChannelCount: meshStats.uvChannelCount || metrics?.uv_channel_count || 0,
      materialCount: meshStats.materialCount || metrics?.material_count || 0,
      boneCount: meshStats.boneCount || metrics?.bone_count || 0,
      isRigged: meshStats.isRigged || Boolean(metrics?.is_rigged),
      pivotOffset: meshStats.pivotOffset || metrics?.pivot_offset_from_origin || 0,
      dimensions: meshStats.dimensions,
    }),
    [meshStats, metrics, triangleCount]
  );

  const handleToggleOverlay = useCallback((key, checked) => {
    if (key === "INVERTED_NORMALS" && checked) {
      setUvCheckerActive(false);
      setShadingMode((prev) => (prev === "wire" ? "solid" : prev));
    }
    setManualOverlays((prev) => ({ ...prev, [key]: checked }));
  }, []);

  const handleSelectShading = useCallback((mode) => {
    setShadingMode(mode);
    setUvCheckerActive(false);
    setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
  }, []);

  const handleSelectMeshFromOutliner = useCallback((uuid) => {
    setSelectedMeshUuid(uuid);
    if (uuid) {
      setNPanelOpen(true);
      setNPanelTab("object");
    }
  }, []);

  const handleToggleMeshVisibility = useCallback((uuid) => {
    setSoloMeshUuid(null);
    setHiddenMeshUuids((prev) => ({ ...prev, [uuid]: !prev[uuid] }));
  }, []);

  const handleToggleSoloMesh = useCallback((uuid) => {
    setSoloMeshUuid((prev) => (prev === uuid ? null : uuid));
    setHiddenMeshUuids({});
  }, []);

  const handleShowAllMeshes = useCallback(() => {
    setSoloMeshUuid(null);
    setHiddenMeshUuids({});
  }, []);

  const handleSelectMaterialFromOutliner = useCallback((matUuid) => {
    setSelectedMaterialUuid(matUuid || null);
    setNPanelOpen(true);
    setNPanelTab("material");
  }, []);

  const handleSelectBoneFromOutliner = useCallback(
    (boneUuid) => {
      setSelectedBoneUuid(boneUuid || null);
      setShowSkeleton(true);
      setXRayMode(true);
      setNPanelOpen(true);
      setNPanelTab("rig");

      const st = sceneStateRef.current;
      const boneNode = boneUuid ? st.boneByUuid?.get(boneUuid) : null;
      if (boneNode && st.camera && st.controls) {
        pushCameraHistory();
        boneNode.updateMatrixWorld(true);
        const bonePos = new THREE.Vector3();
        boneNode.getWorldPosition(bonePos);
        const radius = Math.max((st.modelMaxDim || 2.0) * 0.24, 0.2);
        const fovRad = ((st.perspCamera?.fov || 40) * Math.PI) / 180;
        const desiredDist = Math.max(
          (radius / Math.sin(fovRad / 2)) * 1.25,
          st.controls.minDistance * 1.5,
          0.25
        );
        const viewDir = st.camera.position.clone().sub(st.controls.target);
        if (viewDir.lengthSq() < 1e-6) viewDir.set(0.68, 0.44, 0.76);
        viewDir.normalize();
        startCameraFlyTo(bonePos.clone().addScaledVector(viewDir, desiredDist), bonePos, radius);
      }
    },
    [pushCameraHistory, startCameraFlyTo]
  );

  const handleToggleUvChecker = useCallback(() => {
    setUvCheckerActive((prev) => {
      const next = !prev;
      if (next) {
        setManualOverlays((ov) => ({ ...ov, INVERTED_NORMALS: false }));
      }
      return next;
    });
  }, []);

  return (
    <section
      ref={sectionRef}
      data-viewport-root
      data-lenis-prevent={isFullscreen ? "" : undefined}
      aria-labelledby="viewport-heading"
      data-scroll-reveal
      className={
        isCssFullscreen
          ? "fixed inset-0 z-100 flex h-screen w-screen flex-col overflow-hidden overscroll-contain border border-[#c7ff2e]/50 bg-[#0a0a0a]"
          : isNativeFullscreen
            ? "flex flex-col overflow-hidden overscroll-contain bg-[#0a0a0a]"
            : "dossier-frame flex flex-col overflow-hidden"
      }
    >
      {/* Top Dossier Header */}
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#17191d] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center bg-[#c7ff2e] font-mono text-[11px] font-bold text-[#0a0a0a]">
            03
          </span>
          <h2
            id="viewport-heading"
            className="font-display text-lg font-extrabold uppercase tracking-[0.06em] text-[#f7f7f1]"
          >
            {t.viewport.title}
          </h2>
          {fileName ? (
            <span className="hidden max-w-60 truncate border border-[#c9d0d6]/20 bg-[#0a0a0a] px-2.5 py-0.5 font-mono text-[10px] text-[#c9d0d6] sm:inline-block">
              {fileName}
            </span>
          ) : (
            <span className="border border-[#c9d0d6]/20 bg-[#0a0a0a] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#8b949e]">
              {t.viewport.emptyBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isFastModeLocked && (
            <span className="border border-[#f59e0b]/60 bg-[#f59e0b]/18 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#fcd34d]">
              {t.viewport.fastModeBadge}
            </span>
          )}
          {file && (
            <button
              type="button"
              disabled={isFastModeLocked}
              onClick={() => setUserPreviewToggle((v) => !v)}
              className={`btn-tactile inline-flex h-7 items-center gap-1.5 border px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                isFastModeLocked
                  ? "cursor-not-allowed border-[#c9d0d6]/20 bg-[#17191d] text-[#6f7780]"
                  : previewEnabled
                    ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                    : "border-[#c9d0d6]/30 bg-[#0c0e12] text-[#f7f7f1] hover:border-[#c7ff2e]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isFastModeLocked
                    ? "bg-[#6f7780]"
                    : previewEnabled
                      ? "bg-[#0a0a0a]"
                      : "bg-[#6f7780]"
                }`}
              />
              <span>
                {isFastModeLocked
                  ? t.viewport.fastModeLocked
                  : previewEnabled
                    ? t.viewport.toggleOn
                    : t.viewport.toggleOff}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* VIEWPORT BODY */}
      {!file ? (
        /* STATE A — IDLE BLENDER-STYLE READY CANVAS (Zero fake demo meshes) */
        <div
          className="relative flex min-h-112.5 flex-1 flex-col items-center justify-center overflow-hidden p-8 text-center lg:min-h-140"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, #34383e 0%, #26292e 60%, #1c1e22 100%)",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(201,208,214,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(201,208,214,0.22) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
          <div className="relative z-10 w-full max-w-md border border-[#c9d0d6]/22 bg-[#111317]/94 p-7 shadow-2xl">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-px -top-px h-3 w-3 border-l-2 border-t-2 border-[#c7ff2e]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-px -top-px h-3 w-3 border-r-2 border-t-2 border-[#c7ff2e]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px -left-px h-3 w-3 border-b-2 border-l-2 border-[#c7ff2e]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-[#c7ff2e]"
            />
            <div className="mx-auto h-12 w-12 overflow-hidden border border-[#c7ff2e]/55 bg-[#0a0a0a]">
              <Image
                src="/logo.png"
                alt="VALMEDLS Logo"
                width={48}
                height={48}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
              BLENDER WORKBENCH · OUTLINER · N-PANEL 5 DOMAIN
            </p>
            <h3
              data-text-reveal
              className="font-display mt-2 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1]"
            >
              {t.viewport.idleTitle}
            </h3>
            <p className="mt-2.5 text-xs leading-relaxed text-[#c9d0d6]">{t.viewport.idleSub}</p>
            <div
              data-inner-stagger
              className="mt-5 grid grid-cols-4 gap-2 border-t border-[#c9d0d6]/14 pt-4 font-mono text-[10px] font-bold text-[#c9d0d6]"
            >
              {[".GLB", ".GLTF", ".FBX", ".OBJ"].map((ext) => (
                <span
                  key={ext}
                  data-inner-item
                  className="border border-[#c9d0d6]/22 bg-[#0a0a0a]/85 py-1.5 text-center tracking-wider"
                >
                  {ext}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : isFastModeLocked ? (
        /* STATE B — AUTOMATIC FAST MODE (>500K TRIANGLES, R-SYS-05) */
        <div className="flex min-h-112.5 flex-1 flex-col items-center justify-center bg-[#14161a] p-8 text-center lg:min-h-140">
          <div className="w-full max-w-lg border border-[#f59e0b]/55 bg-[#f59e0b]/10 p-7">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#fcd34d]">
              {t.viewport.fastModeTag}
            </p>
            <h3 className="font-display mt-2 text-3xl font-extrabold uppercase text-[#f7f7f1]">
              {t.viewport.fastModeHeadline}
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[#c9d0d6]">
              {t.viewport.fastModeBodyPre}{" "}
              <strong className="font-mono text-[#fcd34d] tabular-nums">
                {triangleCount.toLocaleString(locale)}
              </strong>{" "}
              {t.viewport.fastModeBodyPost}
            </p>
          </div>
        </div>
      ) : !previewEnabled ? (
        /* GPU SAVER TOGGLED OFF */
        <div className="flex min-h-112.5 flex-1 flex-col items-center justify-center bg-[#14161a] p-8 text-center lg:min-h-140">
          <div className="w-full max-w-lg border border-[#c9d0d6]/20 bg-[#0e1013] p-7">
            <p className="font-display text-2xl font-extrabold uppercase text-[#f7f7f1]">
              {t.viewport.offTitle}
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-[#c9d0d6]">
              {t.viewport.offDesc}
            </p>
            <button
              type="button"
              onClick={() => setUserPreviewToggle(true)}
              className="btn-tactile btn-lime mt-5 px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-widest"
            >
              <span>{t.viewport.enable3d}</span>
              <ButtonArrow size={16} />
            </button>
          </div>
        </div>
      ) : (
        /* STATE C — FULL BLENDER-STYLE 3D WORKBENCH (Toolbar + Outliner + Canvas + 5-Tab N-Panel) */
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Header Shading Bar & Tools */}
          <ViewportToolbar
            outlinerOpen={outlinerOpen}
            onToggleOutliner={() => setOutlinerOpen((v) => !v)}
            nPanelOpen={nPanelOpen}
            onToggleNPanel={() => setNPanelOpen((v) => !v)}
            shadingMode={shadingMode}
            onSelectShading={handleSelectShading}
            xRayMode={xRayMode}
            onToggleXRay={() => setXRayMode((v) => !v)}
            overlaysMenuOpen={overlaysMenuOpen}
            onToggleOverlaysMenu={() => setOverlaysMenuOpen((v) => !v)}
            onCloseOverlaysMenu={() => setOverlaysMenuOpen(false)}
            overlays={overlays}
            onToggleOverlay={handleToggleOverlay}
            showFloorGrid={showFloorGrid}
            onToggleFloorGrid={setShowFloorGrid}
            wireOverlay={wireOverlay}
            onToggleWireOverlay={setWireOverlay}
            showStatsHud={showStatsHud}
            onToggleStatsHud={setShowStatsHud}
            showSkeleton={showSkeleton}
            onToggleSkeleton={setShowSkeleton}
            isRigged={displayStats.isRigged}
            lightingPreset={lightingPreset}
            onSelectLightingPreset={setLightingPreset}
            uvCheckerActive={uvCheckerActive}
            onToggleUvChecker={handleToggleUvChecker}
            scaleRefActive={scaleRefActive}
            onToggleScaleRef={() => setScaleRefActive((v) => !v)}
            hasScaleConflict100x={defectFlags.hasScaleConflict100x}
            cameraMode={cameraMode}
            onToggleCameraMode={toggleCameraMode}
            autoRotate={autoRotate}
            onToggleAutoRotate={() => setAutoRotate((v) => !v)}
            onFocusSelected={focusSelectedMeshOrReset}
            onScreenshot={handleScreenshot}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            overlayCounts={overlayCounts}
            t={t}
          />

          {/* 3-Column Workbench Area: Collapsible Outliner · WebGL Canvas · Collapsible N-Panel */}
          <div
            className={`flex min-h-0 flex-1 flex-col lg:flex-row ${
              isFullscreen ? "" : "lg:h-140 lg:flex-none"
            }`}
          >
            {outlinerOpen && (
              <ViewportOutlinerPanel
                sceneData={sceneData}
                selectedMeshUuid={selectedMeshUuid}
                selectedMaterialUuid={selectedMaterialUuid}
                selectedBoneUuid={selectedBoneUuid}
                hiddenMeshUuids={hiddenMeshUuids}
                soloMeshUuid={soloMeshUuid}
                onSelectMesh={handleSelectMeshFromOutliner}
                onToggleMeshVisibility={handleToggleMeshVisibility}
                onToggleSoloMesh={handleToggleSoloMesh}
                onShowAllMeshes={handleShowAllMeshes}
                onSelectMaterial={handleSelectMaterialFromOutliner}
                onSelectBone={handleSelectBoneFromOutliner}
                onCollapse={() => setOutlinerOpen(false)}
                isFullscreen={isFullscreen}
                t={t}
              />
            )}

            {/* Center 3D WebGL Canvas */}
            <div
              className={`relative min-h-0 min-w-0 flex-1 select-none overflow-hidden bg-[#2b2e33] ${
                isFullscreen ? "min-h-80" : "min-h-105 lg:h-full lg:min-h-0"
              }`}
            >
              <div
                ref={mountRef}
                onDoubleClick={resetCamera}
                className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
              />

              {/* Loading Overlay */}
              {loadingFile && (
                <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#181a1f]/75">
                  <div className="border border-[#c7ff2e]/50 bg-[#0a0a0a]/92 px-4 py-2.5 font-mono text-xs font-bold text-[#c7ff2e]">
                    {t.viewport.loadingMesh}
                  </div>
                </div>
              )}

              {/* Loader Error Overlay */}
              {loadError && (
                <div className="absolute inset-x-4 top-4 z-30 border border-[#ef4444]/65 bg-[#1b1113]/92 px-4 py-2.5 font-mono text-xs text-[#fca5a5]">
                  {loadError}
                </div>
              )}

              {/* TOP-LEFT — Compact Blender Mesh Statistics HUD */}
              {showStatsHud && (
                <div className="pointer-events-none absolute left-3 top-3 z-20 w-50 border border-[#c9d0d6]/18 bg-[#0c0d10]/88 p-2.5 font-mono text-[10px] text-[#d5dce4] backdrop-blur-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-[#c9d0d6]/14 pb-1.5">
                    <span className="truncate font-bold text-[#f7f7f1]">{viewLabel}</span>
                    <span className="shrink-0 bg-[#c7ff2e]/16 px-1.5 py-0.5 text-[8px] font-bold uppercase text-[#c7ff2e]">
                      {overlays.INVERTED_NORMALS
                        ? "NORMALS"
                        : uvCheckerActive
                          ? "UV CHECK"
                          : shadingMode === "material"
                            ? "PBR IBL"
                            : shadingMode.toUpperCase()}
                      {xRayMode ? " · X" : ""}
                    </span>
                  </div>
                  <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] tabular-nums">
                    <dt className="text-[#8b949e]">{t.viewport.hudObjects}</dt>
                    <dd className="text-right font-semibold text-[#f7f7f1]">
                      {displayStats.meshCount}
                    </dd>
                    <dt className="text-[#8b949e]">{t.viewport.hudVerts}</dt>
                    <dd className="text-right font-semibold text-[#f7f7f1]">
                      {displayStats.vertexCount.toLocaleString(locale)}
                    </dd>
                    <dt className="text-[#8b949e]">{t.viewport.hudTris}</dt>
                    <dd className="text-right font-semibold text-[#c7ff2e]">
                      {displayStats.triangleCount.toLocaleString(locale)}
                    </dd>
                    <dt className="text-[#8b949e]">{t.viewport.hudUvs}</dt>
                    <dd className="text-right font-semibold text-[#f7f7f1]">
                      {displayStats.uvChannelCount}
                    </dd>
                    <dt className="text-[#8b949e]">{t.viewport.hudMats}</dt>
                    <dd className="text-right font-semibold text-[#f7f7f1]">
                      {displayStats.materialCount}
                    </dd>
                    <dt className="text-[#8b949e]">{t.viewport.hudRig}</dt>
                    <dd className="text-right font-semibold text-[#f7f7f1]">
                      {displayStats.isRigged ? `${displayStats.boneCount} B` : "—"}
                    </dd>
                  </dl>
                  <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[#c9d0d6]/14 pt-1.5 text-[9px] text-[#9aa3ad] tabular-nums">
                    <span className="text-[#8b949e]">{t.viewport.hudBBox}</span>
                    <span className="font-semibold text-[#f7f7f1]">
                      {formatDim(displayStats.dimensions.x)}×{formatDim(displayStats.dimensions.y)}×
                      {formatDim(displayStats.dimensions.z)}
                    </span>
                  </div>
                </div>
              )}

              {/* TOP-RIGHT — Symmetrical 84px Interactive 3D Axis Gizmo + Home/Zoom Strip */}
              <div className="absolute right-3 top-3 z-20 flex w-21 flex-col items-center gap-1.5">
                <div className="flex h-21 w-21 items-center justify-center rounded-full border border-[#c9d0d6]/18 bg-[#0c0d10]/84 p-1 backdrop-blur-sm">
                  <svg
                    ref={gizmoSvgRef}
                    width="76"
                    height="76"
                    viewBox="0 0 76 76"
                    className="overflow-visible"
                    aria-label="3D Axis Navigation Gizmo"
                  >
                    <g
                      ref={(el) => {
                        gizmoItemsRef.current.nx = el;
                      }}
                      onClick={() => snapCameraView("left")}
                      className="cursor-pointer"
                    >
                      <line x1="38" y1="38" x2="18" y2="38" stroke="#e64553" strokeWidth="1.4" />
                      <circle cx="18" cy="38" r="5.5" fill="#2b2e33" stroke="#e64553" strokeWidth="1.4" />
                      <text x="18" y="40.8" textAnchor="middle" fill="#e64553" fontSize="6.5" fontWeight="700">
                        -X
                      </text>
                    </g>
                    <g
                      ref={(el) => {
                        gizmoItemsRef.current.ny = el;
                      }}
                      onClick={() => snapCameraView("bottom")}
                      className="cursor-pointer"
                    >
                      <line x1="38" y1="38" x2="38" y2="58" stroke="#82c91e" strokeWidth="1.4" />
                      <circle cx="38" cy="58" r="5.5" fill="#2b2e33" stroke="#82c91e" strokeWidth="1.4" />
                      <text x="38" y="60.8" textAnchor="middle" fill="#82c91e" fontSize="6.5" fontWeight="700">
                        -Y
                      </text>
                    </g>
                    <g
                      ref={(el) => {
                        gizmoItemsRef.current.nz = el;
                      }}
                      onClick={() => snapCameraView("back")}
                      className="cursor-pointer"
                    >
                      <line x1="38" y1="38" x2="38" y2="38" stroke="#3b82f6" strokeWidth="1.4" />
                      <circle cx="38" cy="38" r="5.5" fill="#2b2e33" stroke="#3b82f6" strokeWidth="1.4" />
                      <text x="38" y="40.8" textAnchor="middle" fill="#3b82f6" fontSize="6.5" fontWeight="700">
                        -Z
                      </text>
                    </g>
                    <g
                      ref={(el) => {
                        gizmoItemsRef.current.px = el;
                      }}
                      onClick={() => snapCameraView("right")}
                      className="cursor-pointer"
                    >
                      <line x1="38" y1="38" x2="60" y2="38" stroke="#e64553" strokeWidth="2" />
                      <circle cx="60" cy="38" r="7.2" fill="#e64553" />
                      <text x="60" y="40.8" textAnchor="middle" fill="#0a0a0a" fontSize="8" fontWeight="800">
                        X
                      </text>
                    </g>
                    <g
                      ref={(el) => {
                        gizmoItemsRef.current.py = el;
                      }}
                      onClick={() => snapCameraView("top")}
                      className="cursor-pointer"
                    >
                      <line x1="38" y1="38" x2="38" y2="16" stroke="#82c91e" strokeWidth="2" />
                      <circle cx="38" cy="16" r="7.2" fill="#82c91e" />
                      <text x="38" y="18.8" textAnchor="middle" fill="#0a0a0a" fontSize="8" fontWeight="800">
                        Y
                      </text>
                    </g>
                    <g
                      ref={(el) => {
                        gizmoItemsRef.current.pz = el;
                      }}
                      onClick={() => snapCameraView("front")}
                      className="cursor-pointer"
                    >
                      <line x1="38" y1="38" x2="38" y2="38" stroke="#3b82f6" strokeWidth="2" />
                      <circle cx="38" cy="38" r="7.2" fill="#3b82f6" />
                      <text x="38" y="40.8" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="800">
                        Z
                      </text>
                    </g>
                  </svg>
                </div>

                {/* Reset Home & Zoom Controls directly beneath Gizmo — exact matching w-21 width */}
                <div className="grid h-7 w-21 grid-cols-3 divide-x divide-[#c9d0d6]/14 border border-[#c9d0d6]/18 bg-[#0c0d10]/88 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={resetCamera}
                    title={t.viewport.resetView}
                    aria-label={t.viewport.resetView}
                    className="flex h-full items-center justify-center text-[#c9d0d6] transition-colors hover:bg-white/10 hover:text-[#c7ff2e]"
                  >
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 7.5L8 3L13.5 7.5V13H10V9.5H6V13H2.5V7.5Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => zoomCamera(0.78)}
                    title="Zoom In"
                    aria-label="Zoom In"
                    className="flex h-full items-center justify-center font-mono text-xs font-bold text-[#c9d0d6] transition-colors hover:bg-white/10 hover:text-[#c7ff2e]"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => zoomCamera(1.28)}
                    title="Zoom Out"
                    aria-label="Zoom Out"
                    className="flex h-full items-center justify-center font-mono text-xs font-bold text-[#c9d0d6] transition-colors hover:bg-white/10 hover:text-[#c7ff2e]"
                  >
                    −
                  </button>
                </div>
              </div>

              {/* BOTTOM-LEFT — Active Defect Chip + Face Orientation / Scale 100x Legend */}
              <div className="absolute bottom-3 left-3 z-20 flex max-w-[78%] flex-col items-start gap-1.5">
                {activeDefectLocalized && (
                  <div className="flex flex-wrap items-center gap-2 border border-[#c7ff2e] bg-[#0c0d10]/94 px-2.5 py-1.5 font-mono text-[10px] backdrop-blur-sm">
                    <span className="bg-[#c7ff2e] px-1.5 py-0.5 font-extrabold text-[#0a0a0a]">
                      {t.viewport.inspectingChip}
                    </span>
                    <span className="font-bold text-[#c7ff2e]">{inspectedDefect.ruleCode}</span>
                    <span className="max-w-44 truncate text-[#f7f7f1]">
                      {activeDefectLocalized.ruleName ||
                        activeDefectLocalized.message ||
                        inspectedDefect.ruleCode}
                    </span>
                    <button
                      type="button"
                      onClick={resetCamera}
                      className="border border-[#c9d0d6]/30 bg-[#17191d] px-2 py-0.5 font-bold uppercase text-[#c9d0d6] transition-colors hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                    >
                      {t.viewport.resetView}
                    </button>
                  </div>
                )}

                {overlays.INVERTED_NORMALS && (
                  <div className="pointer-events-none flex items-center gap-3 border border-[#c9d0d6]/18 bg-[#0c0d10]/90 px-2.5 py-1.5 font-mono text-[10px] backdrop-blur-sm">
                    <span className="inline-flex items-center gap-1.5 text-[#93c5fd]">
                      <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                      {t.viewport.legendFront}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#fca5a5]">
                      <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
                      {t.viewport.legendBack}
                    </span>
                  </div>
                )}

                {scaleRefActive && defectFlags.hasScaleConflict100x && (
                  <div className="pointer-events-none border border-[#ef4444]/70 bg-[#0c0d10]/92 px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#fca5a5] backdrop-blur-sm">
                    ! {t.viewport.legendScale100x}
                  </div>
                )}
              </div>

              {/* BOTTOM-RIGHT — Compact Interaction Hint Strip */}
              <div className="pointer-events-none absolute bottom-3 right-3 z-20 hidden items-center gap-2 border border-[#c9d0d6]/18 bg-[#0c0d10]/88 px-2.5 py-1.5 font-mono text-[9px] text-[#9aa3ad] backdrop-blur-sm sm:flex">
                <span>{t.viewport.hintOrbit}</span>
                <span>·</span>
                <span>{t.viewport.hintPan}</span>
                <span>·</span>
                <span>{t.viewport.hintClick}</span>
                <span>·</span>
                <span>{t.viewport.hintReset}</span>
              </div>
            </div>

            {nPanelOpen && (
              <ViewportInspectorNPanel
                activeTab={nPanelTab}
                onTabChange={setNPanelTab}
                onCollapse={() => setNPanelOpen(false)}
                sceneData={sceneData}
                displayStats={displayStats}
                metrics={metrics}
                activeProfile={activeProfile}
                selectedMeshUuid={selectedMeshUuid}
                selectedMaterialUuid={selectedMaterialUuid}
                selectedBoneUuid={selectedBoneUuid}
                onClearSelectMesh={() => setSelectedMeshUuid(null)}
                uvCheckerActive={uvCheckerActive}
                onToggleUvChecker={handleToggleUvChecker}
                pivotOverlayActive={overlays.PIVOT_OFFSET}
                onTogglePivotOverlay={() =>
                  handleToggleOverlay("PIVOT_OFFSET", !overlays.PIVOT_OFFSET)
                }
                unweightedOverlayActive={overlays.UNWEIGHTED_VERTICES}
                onToggleUnweightedOverlay={() =>
                  handleToggleOverlay("UNWEIGHTED_VERTICES", !overlays.UNWEIGHTED_VERTICES)
                }
                sortedDefects={sortedDefects}
                activeDefectKey={activeDefectKey}
                onInspectDefect={(defect) => {
                  setInspectOrigin("npanel");
                  onInspectDefect?.(defect);
                }}
                localizeDefect={localizeDefect}
                hasScaleConflict100x={defectFlags.hasScaleConflict100x}
                isFullscreen={isFullscreen}
                t={t}
                locale={locale}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
