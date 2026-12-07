"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import * as THREE from "three";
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
  buildNonManifoldOverlay,
  buildSkeletonOverlay,
  createBlenderBackdropTexture,
  createBlenderFaceOrientationMaterial,
  createBlenderSolidMaterial,
  createBlenderWireframeMaterial,
  disposeObject3D,
  extractDefectInspectionTargets,
} from "./meshDiagnostics";
import { FAST_MODE_TRIANGLE_THRESHOLD } from "@/mock/mockData";
import { useLanguage } from "@/lib/i18n/LanguageContext";

function formatDim(v) {
  if (!Number.isFinite(v)) return "0.00";
  if (v < 0.01 && v > 0) return v.toFixed(4);
  if (v >= 100) return v.toFixed(1);
  return v.toFixed(2);
}

/**
 * Determine which spatial target key & overlay preset best inspect a given defect.
 */
function resolveDefectInspectionProfile(defect) {
  if (!defect) {
    return { targetKey: "DEFAULT", overlayAction: "NONE" };
  }
  const code = String(defect.ruleCode || "").toUpperCase();
  const marker = String(defect.visualMarker || defect.visualMarkerJson?.type || "").toUpperCase();
  const domain = String(defect.domain || "").toUpperCase();

  if (
    marker === "INVERTED_NORMALS" ||
    code === "R-GEO-02" ||
    code === "R-SCL-05" ||
    code === "R-INT-02"
  ) {
    return { targetKey: "INVERTED_NORMALS", overlayAction: "FACE_ORIENTATION" };
  }
  if (marker === "NON_MANIFOLD_EDGES" || code === "R-GEO-01" || code === "R-INT-01") {
    return { targetKey: "NON_MANIFOLD_EDGES", overlayAction: "NON_MANIFOLD_XRAY" };
  }
  if (marker === "BOUNDING_BOX_SCALE" || domain === "SCALE") {
    return { targetKey: "BOUNDING_BOX_SCALE", overlayAction: "BBOX_GRID" };
  }
  if (domain === "RIGGING" || code === "R-INT-04") {
    return { targetKey: "RIGGING", overlayAction: "RIG_XRAY" };
  }
  if (domain === "MATERIAL" || code === "R-INT-05") {
    return { targetKey: "MATERIAL", overlayAction: "MATERIAL_PBR" };
  }
  if (domain === "UV" || code === "R-INT-03") {
    return { targetKey: "UV", overlayAction: "WIRE_SOLID" };
  }
  return { targetKey: "DEFAULT", overlayAction: "WIRE_SOLID" };
}

export default function AssetViewport3D({
  file = null,
  fileName = "",
  triangleCount = 0,
  defects = [],
  metrics = null,
  inspectedDefect = null,
  inspectTick = 0,
  onInspectDefect = null,
  onClearInspect = null,
}) {
  const { lang, t, localizeDefect } = useLanguage();
  const locale = lang === "en" ? "en-US" : "id-ID";
  const isFastModeLocked = triangleCount > FAST_MODE_TRIANGLE_THRESHOLD;

  const hasNonManifoldDefect = defects.some(
    (d) =>
      d.visualMarker === "NON_MANIFOLD_EDGES" ||
      d.visualMarkerJson?.type === "NON_MANIFOLD_EDGES" ||
      d.ruleCode === "R-GEO-01"
  );
  const hasInvertedDefect = defects.some(
    (d) =>
      d.visualMarker === "INVERTED_NORMALS" ||
      d.visualMarkerJson?.type === "INVERTED_NORMALS" ||
      d.ruleCode === "R-GEO-02" ||
      d.ruleCode === "R-SCL-05"
  );
  const hasScaleBBoxDefect = defects.some(
    (d) =>
      d.visualMarker === "BOUNDING_BOX_SCALE" ||
      d.visualMarkerJson?.type === "BOUNDING_BOX_SCALE" ||
      d.domain === "SCALE"
  );

  const [userPreviewToggle, setUserPreviewToggle] = useState(true);
  const [shadingMode, setShadingMode] = useState("solid"); // "wire" | "solid" | "material"
  const [xRayMode, setXRayMode] = useState(false);
  const [overlaysMenuOpen, setOverlaysMenuOpen] = useState(false);

  const [showFloorGrid, setShowFloorGrid] = useState(true);
  const [wireOverlay, setWireOverlay] = useState(false);
  const [showStatsHud, setShowStatsHud] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);

  const [viewLabel, setViewLabel] = useState("User Perspective");
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [meshStats, setMeshStats] = useState({
    meshCount: 0,
    vertexCount: 0,
    triangleCount: 0,
    uvChannelCount: 0,
    materialCount: 0,
    boneCount: 0,
    isRigged: false,
    dimensions: { x: 0, y: 0, z: 0 },
  });

  const [manualOverlays, setManualOverlays] = useState(() => ({
    NON_MANIFOLD_EDGES: hasNonManifoldDefect,
    INVERTED_NORMALS: !hasNonManifoldDefect && hasInvertedDefect,
    BOUNDING_BOX_SCALE: !hasNonManifoldDefect && !hasInvertedDefect && hasScaleBBoxDefect,
  }));

  // Render-time sync when detected defect signature changes (React 19 ESLint clean)
  const defectSig = `${hasNonManifoldDefect ? 1 : 0}-${hasInvertedDefect ? 1 : 0}-${hasScaleBBoxDefect ? 1 : 0}`;
  const [lastDefectSig, setLastDefectSig] = useState(defectSig);
  if (defectSig !== lastDefectSig) {
    setLastDefectSig(defectSig);
    setManualOverlays({
      NON_MANIFOLD_EDGES: hasNonManifoldDefect,
      INVERTED_NORMALS: !hasNonManifoldDefect && hasInvertedDefect,
      BOUNDING_BOX_SCALE: !hasNonManifoldDefect && !hasInvertedDefect && hasScaleBBoxDefect,
    });
  }

  // Render-time sync when a defect is clicked for inspection (auto-activates matching Blender overlay)
  const [lastInspectTick, setLastInspectTick] = useState(0);
  if (inspectTick > 0 && inspectTick !== lastInspectTick && inspectedDefect && !isFastModeLocked) {
    setLastInspectTick(inspectTick);
    setUserPreviewToggle(true);
    const { overlayAction } = resolveDefectInspectionProfile(inspectedDefect);
    if (overlayAction === "FACE_ORIENTATION") {
      setManualOverlays((prev) => ({
        ...prev,
        INVERTED_NORMALS: true,
      }));
      if (shadingMode === "wire") setShadingMode("solid");
    } else if (overlayAction === "NON_MANIFOLD_XRAY") {
      setManualOverlays((prev) => ({
        ...prev,
        NON_MANIFOLD_EDGES: true,
        INVERTED_NORMALS: false,
      }));
      setXRayMode(true);
    } else if (overlayAction === "BBOX_GRID") {
      setManualOverlays((prev) => ({
        ...prev,
        BOUNDING_BOX_SCALE: true,
        INVERTED_NORMALS: false,
      }));
      setShowFloorGrid(true);
    } else if (overlayAction === "RIG_XRAY") {
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setXRayMode(true);
      setShowSkeleton(true);
    } else if (overlayAction === "MATERIAL_PBR") {
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setShadingMode("material");
      setXRayMode(false);
    } else if (overlayAction === "WIRE_SOLID") {
      setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
      setWireOverlay(true);
      if (shadingMode === "wire") setShadingMode("solid");
    }
  }

  const hasNonManifoldDefectRef = useRef(hasNonManifoldDefect);
  useEffect(() => {
    hasNonManifoldDefectRef.current = hasNonManifoldDefect;
  }, [hasNonManifoldDefect]);

  const previewEnabled = Boolean(file) && !isFastModeLocked && userPreviewToggle;
  const overlays = useMemo(
    () =>
      isFastModeLocked
        ? { NON_MANIFOLD_EDGES: false, INVERTED_NORMALS: false, BOUNDING_BOX_SCALE: false }
        : manualOverlays,
    [isFastModeLocked, manualOverlays]
  );

  const mountRef = useRef(null);
  const popoverRef = useRef(null);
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

  const sceneStateRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    modelGroup: null,
    originalMaterials: new Map(),
    originalMatProps: new Map(),
    envRT: null,
    envTexture: null,
    blenderSolidMat: null,
    blenderWireMat: null,
    faceOrientMat: null,
    wireOverlayHelper: null,
    nonManifoldHelper: null,
    bboxHelper: null,
    skeletonHelper: null,
    floorGrid: null,
    inspectionTargets: null,
    defaultCamPos: new THREE.Vector3(3.4, 2.5, 4.0),
    defaultTarget: new THREE.Vector3(0, 0.9, 0),
    modelDist: 4.8,
    camAnim: null,
    rafId: null,
  });

  // Close overlays popover on outside click or Escape
  useEffect(() => {
    if (!overlaysMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setOverlaysMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOverlaysMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [overlaysMenuOpen]);

  const startCameraFlyTo = useCallback((nextPos, nextTarget) => {
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    st.camAnim = {
      startPos: st.camera.position.clone(),
      endPos: nextPos.clone(),
      startTarget: st.controls.target.clone(),
      endTarget: nextTarget.clone(),
      startTime: performance.now(),
      duration: 460,
    };
  }, []);

  const snapCameraView = useCallback(
    (presetId) => {
      const st = sceneStateRef.current;
      if (!st.camera || !st.controls) return;
      const target = st.defaultTarget.clone();
      const d = Math.max(st.modelDist || 4.8, 0.6);
      let nextPos;
      let nextLabel = "User Perspective";

      if (presetId === "front") {
        nextPos = new THREE.Vector3(target.x, target.y + d * 0.04, target.z + d * 1.04);
        nextLabel = "Front View (+Z)";
      } else if (presetId === "back") {
        nextPos = new THREE.Vector3(target.x, target.y + d * 0.04, target.z - d * 1.04);
        nextLabel = "Back View (-Z)";
      } else if (presetId === "right") {
        nextPos = new THREE.Vector3(target.x + d * 1.04, target.y + d * 0.04, target.z);
        nextLabel = "Right View (+X)";
      } else if (presetId === "left") {
        nextPos = new THREE.Vector3(target.x - d * 1.04, target.y + d * 0.04, target.z);
        nextLabel = "Left View (-X)";
      } else if (presetId === "top") {
        nextPos = new THREE.Vector3(target.x, target.y + d * 1.16, target.z + d * 0.02);
        nextLabel = "Top View (+Y)";
      } else if (presetId === "bottom") {
        nextPos = new THREE.Vector3(target.x, target.y - d * 1.16, target.z + d * 0.02);
        nextLabel = "Bottom View (-Y)";
      } else {
        nextPos = st.defaultCamPos.clone();
        nextLabel = "User Perspective";
      }

      setViewLabel(nextLabel);
      startCameraFlyTo(nextPos, target);
    },
    [startCameraFlyTo]
  );

  const resetCamera = useCallback(() => {
    snapCameraView("iso");
    if (typeof onClearInspect === "function") {
      onClearInspect();
    }
  }, [snapCameraView, onClearInspect]);

  const zoomCamera = useCallback(
    (factor) => {
      const st = sceneStateRef.current;
      if (!st.camera || !st.controls) return;
      const target = st.controls.target.clone();
      const offset = st.camera.position.clone().sub(target);
      const minLen = Math.max(st.controls.minDistance || 0.2, 0.15);
      const maxLen = Math.min(st.controls.maxDistance || 300, 300);
      const nextLen = Math.min(maxLen, Math.max(minLen, offset.length() * factor));
      offset.setLength(nextLen);
      startCameraFlyTo(target.clone().add(offset), target);
    },
    [startCameraFlyTo]
  );

  // Smooth spatial camera focus when clicking a defect (from Inspector Panel or ValidationReport)
  useEffect(() => {
    if (!inspectedDefect || inspectTick === 0 || isFastModeLocked) return;
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;

    const { targetKey } = resolveDefectInspectionProfile(inspectedDefect);
    const targets = st.inspectionTargets;
    const spatial =
      targets?.[targetKey] ||
      targets?.DEFAULT || {
        center: st.defaultTarget.clone(),
        radius: Math.max((st.modelDist || 4.8) * 0.35, 0.4),
      };

    const targetCenter = spatial.center.clone();
    const fovRad = (st.camera.fov * Math.PI) / 180;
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
    if (targetKey === "BOUNDING_BOX_SCALE") {
      viewDir.set(0.75, 0.52, 0.78).normalize();
    } else if (targetKey === "INVERTED_NORMALS") {
      viewDir.set(0.58, 0.48, 0.78).normalize();
    }

    const nextPos = targetCenter.clone().addScaledVector(viewDir, desiredDist);
    startCameraFlyTo(nextPos, targetCenter);
  }, [inspectedDefect, inspectTick, isFastModeLocked, startCameraFlyTo]);

  // Core Three.js Blender-Style Scene Lifecycle (Studio IBL + Full GPU Cleanup)
  useEffect(() => {
    const mount = mountRef.current;
    if (!previewEnabled || !file || !mount) {
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 480;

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
    renderer.setSize(width, height);
    renderer.setClearColor(0x2d3035, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const backdropTex = createBlenderBackdropTexture();
    if (backdropTex) {
      scene.background = backdropTex;
    }

    // Studio IBL environment via RoomEnvironment + PMREMGenerator (activated in Material Preview mode)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.001, 10000);
    camera.position.set(3.4, 2.5, 4.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.screenSpacePanning = true;
    controls.enableZoom = true;
    controls.zoomSpeed = 1.15;
    controls.zoomToCursor = true;
    controls.minDistance = 0.2;
    controls.maxDistance = 300;

    const handleControlStart = () => {
      sceneStateRef.current.camAnim = null;
      setViewLabel("User Perspective");
    };
    controls.addEventListener("start", handleControlStart);

    const stopWheelBubble = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    renderer.domElement.addEventListener("wheel", stopWheelBubble, { passive: false });

    // Balanced studio lights for Material Preview alongside RoomEnvironment IBL
    const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0x353940, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe3ee, 0.5);
    fillLight.position.set(-6, 4, -5);
    scene.add(fillLight);

    const blenderSolidMat = createBlenderSolidMaterial();
    const blenderWireMat = createBlenderWireframeMaterial();
    const faceOrientMat = createBlenderFaceOrientationMaterial();

    const st = sceneStateRef.current;
    st.renderer = renderer;
    st.scene = scene;
    st.camera = camera;
    st.controls = controls;
    st.envRT = envRT;
    st.envTexture = envRT.texture;
    st.blenderSolidMat = blenderSolidMat;
    st.blenderWireMat = blenderWireMat;
    st.faceOrientMat = faceOrientMat;
    st.originalMaterials = new Map();
    st.originalMatProps = new Map();
    st.modelGroup = null;
    st.wireOverlayHelper = null;
    st.nonManifoldHelper = null;
    st.bboxHelper = null;
    st.skeletonHelper = null;
    st.floorGrid = null;
    st.inspectionTargets = null;
    st.camAnim = null;

    const mountLoadedModel = (rootObject) => {
      if (cancelled) {
        disposeObject3D(rootObject);
        return;
      }

      rootObject.traverse((node) => {
        if (node.isMesh) {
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

      scene.add(rootObject);
      st.modelGroup = rootObject;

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
      const fovRad = (camera.fov * Math.PI) / 180;
      const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.62;

      camera.near = Math.max(maxDim * 0.0005, 0.0001);
      camera.far = Math.max(maxDim * 90, 1000);
      camera.updateProjectionMatrix();

      const camPos = new THREE.Vector3(
        center.x + dist * 0.68,
        center.y + dist * 0.44,
        center.z + dist * 0.76
      );
      camera.position.copy(camPos);
      controls.target.copy(center);
      controls.maxDistance = maxDim * 14;
      controls.minDistance = maxDim * 0.12;
      controls.update();

      st.defaultCamPos.copy(camPos);
      st.defaultTarget.copy(center);
      st.modelDist = dist;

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

      // True Non-Manifold Overlay
      const nonManifold = buildNonManifoldOverlay(rootObject, {
        forceHighlight: hasNonManifoldDefectRef.current,
        depthTest: !xRayMode,
      });
      if (nonManifold) {
        nonManifold.visible = overlays.NON_MANIFOLD_EDGES;
        scene.add(nonManifold);
        st.nonManifoldHelper = nonManifold;
      }

      // Dashed Bounding Box + Caliper Bars + Pivot-to-Origin Vector
      const { helper: bboxHelper } = buildDashedBoundingBox(rootObject);
      if (bboxHelper) {
        bboxHelper.visible = overlays.BOUNDING_BOX_SCALE;
        scene.add(bboxHelper);
        st.bboxHelper = bboxHelper;
      }

      // Rig Skeleton Helper
      const { helper: skeletonHelper } = buildSkeletonOverlay(rootObject);
      if (skeletonHelper) {
        skeletonHelper.visible = showSkeleton;
        scene.add(skeletonHelper);
        st.skeletonHelper = skeletonHelper;
      }

      // Extract real spatial inspection targets per defect type
      st.inspectionTargets = extractDefectInspectionTargets(rootObject, nonManifold);

      // Apply initial shading mode immediately
      if (shadingMode === "material" && !overlays.INVERTED_NORMALS) {
        scene.environment = envRT.texture;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
      } else {
        scene.environment = null;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.toneMappingExposure = 1.0;
      }

      rootObject.traverse((node) => {
        if (!node.isMesh) return;
        if (overlays.INVERTED_NORMALS) {
          node.material = faceOrientMat;
        } else if (shadingMode === "wire") {
          node.material = blenderWireMat;
        } else if (shadingMode === "solid") {
          node.material = blenderSolidMat;
        } else {
          const orig = st.originalMaterials.get(node.uuid);
          if (orig) node.material = orig;
        }
      });

      const stats = analyzeObject3D(rootObject);
      queueMicrotask(() => {
        if (cancelled) return;
        setMeshStats(stats);
        setLoadingFile(false);
      });
    };

    const lower = (file.name || "").toLowerCase();
    objectUrl = URL.createObjectURL(file);
    queueMicrotask(() => {
      if (!cancelled) {
        setLoadingFile(true);
        setLoadError("");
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

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(mount);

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
      if (!svg || !items.px) return;

      invCamQuat.copy(camera.quaternion).invert();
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

      if (st.camAnim) {
        const elapsed = now - st.camAnim.startTime;
        const progress = Math.min(1, elapsed / st.camAnim.duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        camera.position.lerpVectors(st.camAnim.startPos, st.camAnim.endPos, eased);
        controls.target.lerpVectors(st.camAnim.startTarget, st.camAnim.endTarget, eased);
        if (progress >= 1) {
          st.camAnim = null;
        }
      }

      controls.update();
      updateBlenderGizmo();
      renderer.render(scene, camera);
    };
    st.rafId = window.requestAnimationFrame(animateLoop);

    return () => {
      cancelled = true;
      if (st.rafId) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleControlStart);
      controls.dispose();

      scene.environment = null;
      if (st.envRT) {
        st.envRT.dispose();
      }
      if (st.modelGroup) {
        st.modelGroup.traverse((node) => {
          if (node.isMesh && st.originalMaterials.has(node.uuid)) {
            node.material = st.originalMaterials.get(node.uuid);
          }
        });
        disposeObject3D(st.modelGroup);
        scene.remove(st.modelGroup);
      }
      if (st.wireOverlayHelper) {
        disposeObject3D(st.wireOverlayHelper);
        scene.remove(st.wireOverlayHelper);
      }
      if (st.nonManifoldHelper) {
        disposeObject3D(st.nonManifoldHelper);
        scene.remove(st.nonManifoldHelper);
      }
      if (st.bboxHelper) {
        disposeObject3D(st.bboxHelper);
        scene.remove(st.bboxHelper);
      }
      if (st.skeletonHelper) {
        disposeObject3D(st.skeletonHelper);
        scene.remove(st.skeletonHelper);
      }
      if (st.floorGrid) {
        disposeObject3D(st.floorGrid);
        scene.remove(st.floorGrid);
      }
      blenderSolidMat.dispose();
      blenderWireMat.dispose();
      faceOrientMat.dispose();
      if (backdropTex) {
        backdropTex.dispose();
      }
      renderer.domElement.removeEventListener("wheel", stopWheelBubble);
      renderer.dispose();

      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }

      st.renderer = null;
      st.scene = null;
      st.camera = null;
      st.controls = null;
      st.envRT = null;
      st.envTexture = null;
      st.modelGroup = null;
      st.wireOverlayHelper = null;
      st.nonManifoldHelper = null;
      st.bboxHelper = null;
      st.skeletonHelper = null;
      st.floorGrid = null;
      st.inspectionTargets = null;
      st.camAnim = null;
      st.originalMaterials.clear();
      st.originalMatProps.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewEnabled, file]);

  // Sync Floor Grid visibility
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.floorGrid) st.floorGrid.visible = showFloorGrid;
  }, [showFloorGrid, loadingFile]);

  // Sync Wireframe Overlay visibility
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.wireOverlayHelper) {
      st.wireOverlayHelper.visible = wireOverlay && shadingMode !== "wire";
    }
  }, [wireOverlay, shadingMode, loadingFile]);

  // Sync Skeleton Helper visibility & X-Ray depthTest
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

  // Sync Shading (Wireframe / Solid Clay / Material PBR + Studio IBL) + Face Orientation + X-Ray
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.modelGroup || !st.scene || !st.renderer) return;

    const isWire = shadingMode === "wire";
    const isMaterialPbr = shadingMode === "material" && !overlays.INVERTED_NORMALS;
    const opacityVal = xRayMode && !isWire ? 0.42 : 1.0;

    if (isMaterialPbr && st.envTexture) {
      st.scene.environment = st.envTexture;
      st.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      st.renderer.toneMappingExposure = 1.05;
    } else {
      st.scene.environment = null;
      st.renderer.toneMapping = THREE.NoToneMapping;
      st.renderer.toneMappingExposure = 1.0;
    }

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

    st.modelGroup.traverse((node) => {
      if (!node.isMesh) return;
      if (overlays.INVERTED_NORMALS && st.faceOrientMat) {
        node.material = st.faceOrientMat;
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
  }, [shadingMode, overlays.INVERTED_NORMALS, xRayMode, loadingFile]);

  // Sync Non-Manifold & Bounding Box overlays
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.nonManifoldHelper) {
      st.nonManifoldHelper.visible = overlays.NON_MANIFOLD_EDGES;
      st.nonManifoldHelper.traverse((child) => {
        if (child.material && "depthTest" in child.material) {
          child.material.depthTest = !xRayMode;
          child.material.needsUpdate = true;
        }
      });
    }
    if (st.bboxHelper) {
      st.bboxHelper.visible = overlays.BOUNDING_BOX_SCALE;
    }
  }, [overlays.NON_MANIFOLD_EDGES, overlays.BOUNDING_BOX_SCALE, xRayMode, loadingFile]);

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
      dimensions: meshStats.dimensions,
    }),
    [meshStats, metrics, triangleCount]
  );

  return (
    <section
      aria-labelledby="viewport-heading"
      data-scroll-reveal
      className="dossier-frame flex h-full flex-col overflow-hidden"
    >
      {/* Top Dossier Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#17191d]/85 px-5 py-3.5 backdrop-blur-md">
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
            <span className="hidden max-w-52 truncate border border-[#c9d0d6]/25 bg-[#0a0a0a] px-2 py-0.5 font-mono text-[10px] text-[#c9d0d6] sm:inline-block">
              {fileName}
            </span>
          ) : (
            <span className="border border-[#c9d0d6]/25 bg-[#0a0a0a] px-2 py-0.5 font-mono text-[10px] uppercase text-[#6f7780]">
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
              className={`btn-tactile border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                isFastModeLocked
                  ? "cursor-not-allowed border-[#c9d0d6]/20 bg-[#17191d] text-[#6f7780]"
                  : previewEnabled
                    ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                    : "border-[#c9d0d6]/30 bg-[#17191d] text-[#f7f7f1] hover:border-[#c7ff2e]"
              }`}
            >
              {isFastModeLocked
                ? t.viewport.fastModeLocked
                : previewEnabled
                  ? t.viewport.toggleOn
                  : t.viewport.toggleOff}
            </button>
          )}
        </div>
      </div>

      {/* VIEWPORT BODY */}
      {!file ? (
        /* STATE A — IDLE BLENDER-STYLE READY CANVAS (Zero fake demo meshes) */
        <div
          className="relative flex min-h-112.5 flex-1 flex-col items-center justify-center overflow-hidden p-8 text-center sm:min-h-125"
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
          <div className="relative z-10 max-w-md border border-[#c9d0d6]/20 bg-[#141619]/85 p-7 backdrop-blur-md">
            <div className="mx-auto h-12 w-12 overflow-hidden border border-[#c7ff2e]/50">
              <Image
                src="/logo.png"
                alt="VALMEDLS Logo"
                width={48}
                height={48}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
              BLENDER WORKBENCH · STUDIO IBL · DEFECT FOCUS
            </p>
            <h3 className="font-display mt-2 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1]">
              {t.viewport.idleTitle}
            </h3>
            <p className="mt-2.5 text-xs leading-relaxed text-[#c9d0d6]">{t.viewport.idleSub}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] font-bold text-[#c9d0d6]">
              {[".GLB", ".GLTF", ".FBX", ".OBJ"].map((ext) => (
                <span key={ext} className="border border-[#c9d0d6]/25 bg-[#0a0a0a]/80 px-2.5 py-1">
                  {ext}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : isFastModeLocked ? (
        /* STATE B — AUTOMATIC FAST MODE (>500K TRIANGLES) */
        <div className="flex min-h-112.5 flex-1 flex-col items-center justify-center bg-[#14161a] p-8 text-center sm:min-h-125">
          <div className="max-w-lg border border-[#f59e0b]/55 bg-[#f59e0b]/10 p-6">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#fcd34d]">
              {t.viewport.fastModeTag}
            </p>
            <h3 className="font-display mt-2 text-3xl font-extrabold uppercase text-[#f7f7f1]">
              {t.viewport.fastModeHeadline}
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[#c9d0d6]">
              {t.viewport.fastModeBodyPre}{" "}
              <strong className="font-mono text-[#fcd34d]">
                {triangleCount.toLocaleString(locale)}
              </strong>{" "}
              {t.viewport.fastModeBodyPost}
            </p>
          </div>
        </div>
      ) : !previewEnabled ? (
        /* GPU SAVER TOGGLED OFF */
        <div className="flex min-h-112.5 flex-1 flex-col items-center justify-center bg-[#181a1f] p-8 text-center sm:min-h-125">
          <p className="font-display text-2xl font-extrabold uppercase text-[#f7f7f1]">
            {t.viewport.offTitle}
          </p>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#c9d0d6]">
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
      ) : (
        /* STATE C — ACTIVE BLENDER-STYLE 3D VIEWPORT + INTERACTIVE DEFECT INSPECTOR */
        <>
          <div
            className="relative min-h-112.5 w-full flex-1 select-none overflow-hidden bg-[#2b2e33] sm:min-h-125"
            onDoubleClick={resetCamera}
          >
            {/* Three.js WebGL Canvas Mount */}
            <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

            {/* Loading Overlay */}
            {loadingFile && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#181a1f]/75 backdrop-blur-xs">
                <div className="border border-[#c7ff2e]/50 bg-[#0a0a0a]/90 px-4 py-2.5 font-mono text-xs font-bold text-[#c7ff2e]">
                  {t.viewport.loadingMesh}
                </div>
              </div>
            )}

            {/* Loader Error Overlay */}
            {loadError && (
              <div className="absolute inset-x-4 top-16 z-30 border border-[#ef4444]/65 bg-[#1b1113]/92 px-4 py-2.5 font-mono text-xs text-[#fca5a5]">
                {loadError}
              </div>
            )}

            {/* TOP-LEFT — Compact Blender Mesh Statistics HUD */}
            {showStatsHud && (
              <div className="pointer-events-none absolute left-3 top-3 z-20 w-52 border border-white/12 bg-[#16181c]/82 p-2.5 font-mono text-[10px] text-[#d5dce4] backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                  <span className="truncate font-bold text-[#f7f7f1]">{viewLabel}</span>
                  <span className="shrink-0 bg-[#c7ff2e]/18 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#c7ff2e]">
                    {overlays.INVERTED_NORMALS
                      ? "NORMALS"
                      : shadingMode === "material"
                        ? "PBR IBL"
                        : shadingMode.toUpperCase()}
                    {xRayMode ? " · X-RAY" : ""}
                  </span>
                </div>
                <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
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
                <div className="mt-1.5 border-t border-white/10 pt-1 text-[9px] text-[#9aa3ad]">
                  <span className="text-[#8b949e]">{t.viewport.hudBBox}: </span>
                  <span className="font-semibold text-[#f7f7f1]">
                    {formatDim(displayStats.dimensions.x)}×{formatDim(displayStats.dimensions.y)}×
                    {formatDim(displayStats.dimensions.z)}
                  </span>
                </div>
              </div>
            )}

            {/* TOP-RIGHT — Authentic Blender Shading Bar + Overlays Popover */}
            <div ref={popoverRef} className="absolute right-3 top-3 z-30 flex flex-col items-end">
              <div className="flex items-center gap-1 rounded-sm border border-white/14 bg-[#1b1d21]/92 px-1.5 py-1 shadow-lg backdrop-blur-md">
                {/* X-Ray Toggle (Blender Alt+Z Icon) */}
                <button
                  type="button"
                  onClick={() => setXRayMode((v) => !v)}
                  title={t.viewport.xRayTitle}
                  aria-label={t.viewport.xRayTitle}
                  aria-pressed={xRayMode}
                  className={`flex h-7 w-7 items-center justify-center rounded-sm transition-colors ${
                    xRayMode
                      ? "bg-[#c7ff2e] text-[#0a0a0a]"
                      : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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

                <span className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

                {/* 3 Circular Blender Shading Buttons: Wireframe · Solid · Material Preview */}
                <button
                  type="button"
                  onClick={() => {
                    setShadingMode("wire");
                    setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
                  }}
                  title={t.viewport.shadingWire}
                  aria-label={t.viewport.shadingWire}
                  aria-pressed={shadingMode === "wire"}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    shadingMode === "wire" && !overlays.INVERTED_NORMALS
                      ? "bg-[#3b82f6] text-white ring-1 ring-white/50"
                      : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="8" r="5.8" stroke="currentColor" strokeWidth="1.3" />
                    <ellipse cx="8" cy="8" rx="2.7" ry="5.8" stroke="currentColor" strokeWidth="1.1" />
                    <path d="M2.5 8H13.5M3.3 5.2H12.7M3.3 10.8H12.7" stroke="currentColor" strokeWidth="1" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShadingMode("solid");
                    setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
                  }}
                  title={t.viewport.shadingSolid}
                  aria-label={t.viewport.shadingSolid}
                  aria-pressed={shadingMode === "solid"}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    shadingMode === "solid" && !overlays.INVERTED_NORMALS
                      ? "bg-[#3b82f6] text-white ring-1 ring-white/50"
                      : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle
                      cx="8"
                      cy="8"
                      r="5.8"
                      fill="currentColor"
                      fillOpacity="0.88"
                      stroke="currentColor"
                      strokeWidth="1.1"
                    />
                    <path
                      d="M5.2 5.2C6.4 4.1 8.4 3.9 9.8 4.6"
                      stroke="#1b1d21"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      opacity="0.45"
                    />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShadingMode("material");
                    setManualOverlays((prev) => ({ ...prev, INVERTED_NORMALS: false }));
                  }}
                  title={t.viewport.shadingMaterial}
                  aria-label={t.viewport.shadingMaterial}
                  aria-pressed={shadingMode === "material"}
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    shadingMode === "material" && !overlays.INVERTED_NORMALS
                      ? "bg-[#3b82f6] text-white ring-1 ring-white/50"
                      : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="8" r="5.8" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M8 2.2A5.8 5.8 0 0 1 13.8 8H8V2.2Z" fill="currentColor" />
                    <path d="M8 13.8A5.8 5.8 0 0 1 2.2 8H8V13.8Z" fill="currentColor" />
                  </svg>
                </button>

                <span className="mx-0.5 h-4 w-px bg-white/15" aria-hidden="true" />

                {/* Blender Overlays Popover Toggle (2 overlapping circles icon) */}
                <button
                  type="button"
                  onClick={() => setOverlaysMenuOpen((v) => !v)}
                  title={t.viewport.overlaysTitle}
                  aria-label={t.viewport.overlaysTitle}
                  aria-expanded={overlaysMenuOpen}
                  className={`flex h-7 items-center gap-1 rounded-sm px-2 font-mono text-[10px] font-bold transition-colors ${
                    overlaysMenuOpen ||
                    overlays.INVERTED_NORMALS ||
                    overlays.NON_MANIFOLD_EDGES ||
                    overlays.BOUNDING_BOX_SCALE
                      ? "bg-[#c7ff2e]/20 text-[#c7ff2e] ring-1 ring-[#c7ff2e]/50"
                      : "text-[#c9d0d6] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="6.2" cy="8" r="4.2" fill="currentColor" fillOpacity="0.85" />
                    <circle cx="10.2" cy="8" r="4.2" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                  <span className="hidden sm:inline">{t.viewport.overlaysBtn}</span>
                  <span className="text-[8px]">{overlaysMenuOpen ? "▲" : "▼"}</span>
                </button>
              </div>

              {/* Overlays Popover Panel */}
              {overlaysMenuOpen && (
                <div className="mt-1.5 w-64 border border-white/16 bg-[#181a1f]/96 p-3 font-mono text-[11px] text-[#f7f7f1] shadow-2xl backdrop-blur-md">
                  <p className="border-b border-white/10 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#c7ff2e]">
                    {t.viewport.overlaysTitle}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xs px-1.5 py-1 hover:bg-white/6">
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
                        onChange={(e) =>
                          setManualOverlays((prev) => ({
                            ...prev,
                            INVERTED_NORMALS: e.target.checked,
                          }))
                        }
                        className="accent-[#c7ff2e]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xs px-1.5 py-1 hover:bg-white/6">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#ff2e63]" />
                        <span>{t.viewport.ovNonManifold}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={overlays.NON_MANIFOLD_EDGES}
                        onChange={(e) =>
                          setManualOverlays((prev) => ({
                            ...prev,
                            NON_MANIFOLD_EDGES: e.target.checked,
                          }))
                        }
                        className="accent-[#c7ff2e]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xs px-1.5 py-1 hover:bg-white/6">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-xs border border-[#ff9922] bg-[#ff9922]/30" />
                        <span>{t.viewport.ovBBoxGrid}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={overlays.BOUNDING_BOX_SCALE && showFloorGrid}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setManualOverlays((prev) => ({
                            ...prev,
                            BOUNDING_BOX_SCALE: checked,
                          }));
                          setShowFloorGrid(checked);
                        }}
                        className="accent-[#c7ff2e]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xs px-1.5 py-1 hover:bg-white/6">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 border border-[#c9d0d6]" />
                        <span>{t.viewport.ovWireOverlay}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={wireOverlay}
                        onChange={(e) => setWireOverlay(e.target.checked)}
                        className="accent-[#c7ff2e]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xs px-1.5 py-1 hover:bg-white/6">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 bg-[#c7ff2e]" />
                        <span>{t.viewport.ovStatsHud}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={showStatsHud}
                        onChange={(e) => setShowStatsHud(e.target.checked)}
                        className="accent-[#c7ff2e]"
                      />
                    </label>

                    <label
                      className={`flex items-center justify-between gap-2 rounded-xs px-1.5 py-1 ${
                        displayStats.isRigged
                          ? "cursor-pointer hover:bg-white/6"
                          : "cursor-not-allowed opacity-45"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full border border-[#38bdf8]" />
                        <span>{t.viewport.ovSkeleton}</span>
                      </span>
                      <input
                        type="checkbox"
                        disabled={!displayStats.isRigged}
                        checked={showSkeleton}
                        onChange={(e) => setShowSkeleton(e.target.checked)}
                        className="accent-[#c7ff2e]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* TOP-RIGHT (Below Shading Bar) — Interactive 3D Axis Gizmo + Home/Zoom */}
            {!overlaysMenuOpen && (
              <div className="absolute right-3 top-14 z-20 flex flex-col items-center gap-1.5">
                <div className="rounded-full bg-[#16181c]/55 p-1 backdrop-blur-xs">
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

                {/* Compact Reset Home & Zoom Controls directly beneath Gizmo */}
                <div className="flex items-center gap-1 rounded-sm border border-white/12 bg-[#16181c]/82 p-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={resetCamera}
                    title={t.viewport.resetView}
                    aria-label={t.viewport.resetView}
                    className="flex h-6 w-6 items-center justify-center text-[#c9d0d6] hover:bg-white/10 hover:text-[#c7ff2e]"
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
                    className="flex h-6 w-6 items-center justify-center font-mono text-xs font-bold text-[#c9d0d6] hover:bg-white/10 hover:text-[#c7ff2e]"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => zoomCamera(1.28)}
                    title="Zoom Out"
                    aria-label="Zoom Out"
                    className="flex h-6 w-6 items-center justify-center font-mono text-xs font-bold text-[#c9d0d6] hover:bg-white/10 hover:text-[#c7ff2e]"
                  >
                    −
                  </button>
                </div>
              </div>
            )}

            {/* BOTTOM-LEFT — Active Defect Inspection Chip + Face Orientation Legend */}
            <div className="absolute bottom-3 left-3 z-20 flex max-w-[70%] flex-col items-start gap-1.5">
              {activeDefectLocalized && (
                <div className="flex flex-wrap items-center gap-2 border border-[#c7ff2e] bg-[#0a0a0a]/92 px-3 py-1.5 font-mono text-[10px] shadow-lg backdrop-blur-md">
                  <span className="bg-[#c7ff2e] px-1.5 py-0.5 font-extrabold text-[#0a0a0a]">
                    {t.viewport.inspectingChip}
                  </span>
                  <span className="font-bold text-[#c7ff2e]">{inspectedDefect.ruleCode}</span>
                  <span className="max-w-52 truncate text-[#f7f7f1]">
                    {activeDefectLocalized.ruleName ||
                      activeDefectLocalized.message ||
                      inspectedDefect.ruleCode}
                  </span>
                  <button
                    type="button"
                    onClick={resetCamera}
                    className="border border-[#c9d0d6]/30 bg-[#17191d] px-2 py-0.5 font-bold uppercase text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                  >
                    {t.viewport.resetView}
                  </button>
                </div>
              )}

              {overlays.INVERTED_NORMALS && (
                <div className="pointer-events-none flex items-center gap-3 border border-white/12 bg-[#16181c]/86 px-2.5 py-1 font-mono text-[10px] backdrop-blur-md">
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
            </div>

            {/* BOTTOM-RIGHT — Compact Orbit Hint Strip */}
            <div className="pointer-events-none absolute bottom-3 right-3 z-20 hidden items-center gap-2 border border-white/10 bg-[#16181c]/78 px-2.5 py-1 font-mono text-[9px] text-[#9aa3ad] backdrop-blur-md sm:flex">
              <span>{t.viewport.hintOrbit}</span>
              <span>·</span>
              <span>{t.viewport.hintPan}</span>
              <span>·</span>
              <span>{t.viewport.hintZoom}</span>
              <span>·</span>
              <span>{t.viewport.hintReset}</span>
            </div>
          </div>

          {/* 5C — INTERACTIVE DEFECT INSPECTOR PANEL (Synchronized with 3D Camera & ValidationReport) */}
          <div className="border-t border-[#c9d0d6]/16 bg-[#111214]/95 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#c7ff2e]">
                    {t.viewport.inspectorTitle}
                  </span>
                  <span className="border border-[#c9d0d6]/25 bg-[#17191d] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#c9d0d6]">
                    {sortedDefects.length}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#6f7780]">{t.viewport.inspectorSub}</p>
              </div>
              {inspectedDefect && (
                <button
                  type="button"
                  onClick={resetCamera}
                  className="btn-tactile btn-outline px-2.5 py-1 font-mono text-[10px] font-bold uppercase"
                >
                  {t.viewport.resetView}
                </button>
              )}
            </div>

            {sortedDefects.length === 0 ? (
              <div className="mt-3 border border-[#10b981]/40 bg-[#10b981]/10 px-3 py-2 font-mono text-[11px] text-[#6ee7b7]">
                ✓ {t.viewport.inspectorEmpty}
              </div>
            ) : (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {sortedDefects.map((defect) => {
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
                      onClick={() => {
                        if (typeof onInspectDefect === "function") {
                          onInspectDefect(defect);
                        }
                      }}
                      className={`group flex min-w-52 max-w-64 shrink-0 flex-col justify-between border p-2.5 text-left transition-colors ${
                        isActive
                          ? "border-[#c7ff2e] bg-[#c7ff2e]/14"
                          : "border-[#c9d0d6]/18 bg-[#17191d]/85 hover:border-[#c7ff2e]/70"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#f7f7f1]">
                          <span className={`h-2 w-2 rounded-full ${sevDot}`} />
                          {defect.ruleCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase ${
                            isActive ? "text-[#c7ff2e]" : "text-[#6f7780] group-hover:text-[#c7ff2e]"
                          }`}
                        >
                          <span>{t.viewport.inspectorFocusBtn}</span>
                          <ButtonArrow size={11} className="inline-block shrink-0" />
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold leading-snug text-[#f7f7f1]">
                        {loc.ruleName || loc.message || defect.ruleCode}
                      </p>
                      <span className="mt-1.5 font-mono text-[9px] uppercase text-[#6f7780]">
                        {defect.domain}
                        {defect.visualMarker ? ` · ${defect.visualMarker}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
