"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { ButtonArrow } from "@/components/common/DossierMarks";
import {
  analyzeObject3D,
  buildBlenderFloorGrid,
  buildBlenderWireOverlay,
  buildDashedBoundingBox,
  buildNonManifoldOverlay,
  createBlenderBackdropTexture,
  createBlenderFaceOrientationMaterial,
  createBlenderSolidMaterial,
  createDemoModelGroup,
  disposeObject3D,
} from "./meshDiagnostics";
import { FAST_MODE_TRIANGLE_THRESHOLD } from "@/mock/mockData";

function formatDim(v) {
  if (!Number.isFinite(v)) return "0.00";
  if (v < 0.01 && v > 0) return v.toFixed(4);
  if (v >= 100) return v.toFixed(1);
  return v.toFixed(2);
}

const CAMERA_PRESETS = [
  { id: "iso", label: "PERSP", viewName: "User Perspective", title: "Sudut Perspektif 3D (Default)" },
  { id: "front", label: "DEPAN", viewName: "Front View (+Z)", title: "Tampak Depan (+Z)" },
  { id: "right", label: "KANAN", viewName: "Right View (+X)", title: "Tampak Samping Kanan (+X)" },
  { id: "top", label: "ATAS", viewName: "Top View (+Y)", title: "Tampak Atas (+Y)" },
];

const SHADING_MODES = [
  { id: "solid", label: "Solid", title: "Blender Workbench Matte Clay + Cavity (Tanpa Kilap)" },
  { id: "material", label: "Material", title: "Material / tekstur asli berkas (pencahayaan matte)" },
  { id: "wire", label: "Wireframe", title: "Tampilan jaring poligon (Wireframe)" },
];

export default function AssetViewport3D({
  file = null,
  fileName = "mech_turret_assembly.fbx",
  demoMeshShape = "turret",
  triangleCount = 0,
  defects = [],
  metrics = null,
  focusedMarker = null,
  focusTick = 0,
  onGeometryAnalyzed = null,
}) {
  const isFastModeLocked = triangleCount > FAST_MODE_TRIANGLE_THRESHOLD;

  const hasNonManifoldDefect = defects.some((d) => d.visualMarker === "NON_MANIFOLD_EDGES");
  const hasInvertedDefect = defects.some((d) => d.visualMarker === "INVERTED_NORMALS");
  const hasScaleBBoxDefect = defects.some((d) => d.visualMarker === "BOUNDING_BOX_SCALE");

  const nonManifoldCount = metrics?.non_manifold_edges ?? (hasNonManifoldDefect ? 34 : 0);
  const invertedRatioPct = Math.round(
    (metrics?.inverted_normals_ratio ?? (hasInvertedDefect ? 0.34 : 0)) * 100
  );

  const [userPreviewToggle, setUserPreviewToggle] = useState(true);
  const [shadingMode, setShadingMode] = useState("solid");
  const [xRayMode, setXRayMode] = useState(false);
  const [wireOverlay, setWireOverlay] = useState(false);
  const [showFloorGrid, setShowFloorGrid] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [activeCamPreset, setActiveCamPreset] = useState("iso");
  const [viewLabel, setViewLabel] = useState("User Perspective");
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [bboxDims, setBboxDims] = useState({ x: 2.92, y: 1.93, z: 3.96 });

  // Start with ONLY the primary detected defect overlay active so the viewport stays crisp like Blender
  const [manualOverlays, setManualOverlays] = useState(() => ({
    NON_MANIFOLD_EDGES: hasNonManifoldDefect,
    INVERTED_NORMALS: !hasNonManifoldDefect && hasInvertedDefect,
    BOUNDING_BOX_SCALE: !hasNonManifoldDefect && !hasInvertedDefect && hasScaleBBoxDefect,
  }));

  const [lastInteractedOverlay, setLastInteractedOverlay] = useState(() => {
    if (hasNonManifoldDefect) return "NON_MANIFOLD_EDGES";
    if (hasInvertedDefect) return "INVERTED_NORMALS";
    if (hasScaleBBoxDefect) return "BOUNDING_BOX_SCALE";
    return null;
  });

  const [lastFocusState, setLastFocusState] = useState({ tick: 0, marker: null });
  if (focusTick > 0 && focusTick !== lastFocusState.tick && focusedMarker && !isFastModeLocked) {
    setLastFocusState({ tick: focusTick, marker: focusedMarker });
    setUserPreviewToggle(true);
    setManualOverlays((prev) => ({ ...prev, [focusedMarker]: true }));
    setLastInteractedOverlay(focusedMarker);
  }

  const previewEnabled = !isFastModeLocked && userPreviewToggle;
  const overlays = useMemo(
    () =>
      isFastModeLocked
        ? { NON_MANIFOLD_EDGES: false, INVERTED_NORMALS: false, BOUNDING_BOX_SCALE: false }
        : manualOverlays,
    [isFastModeLocked, manualOverlays]
  );

  const mountRef = useRef(null);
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
    blenderSolidMat: null,
    faceOrientMat: null,
    wireOverlayHelper: null,
    nonManifoldHelper: null,
    bboxHelper: null,
    floorGrid: null,
    defaultCamPos: new THREE.Vector3(3.4, 2.5, 4.0),
    defaultTarget: new THREE.Vector3(0, 0.9, 0),
    modelDist: 4.8,
    camAnim: null,
    rafId: null,
  });

  const startCameraFlyTo = useCallback((nextPos, nextTarget) => {
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;
    st.camAnim = {
      startPos: st.camera.position.clone(),
      endPos: nextPos.clone(),
      startTarget: st.controls.target.clone(),
      endTarget: nextTarget.clone(),
      startTime: performance.now(),
      duration: 420,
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

      setActiveCamPreset(["iso", "front", "right", "top"].includes(presetId) ? presetId : "custom");
      setViewLabel(nextLabel);
      startCameraFlyTo(nextPos, target);
    },
    [startCameraFlyTo]
  );

  const resetCamera = useCallback(() => {
    snapCameraView("iso");
  }, [snapCameraView]);

  const zoomCamera = useCallback(
    (factor) => {
      const st = sceneStateRef.current;
      if (!st.camera || !st.controls) return;
      const target = st.controls.target.clone();
      const offset = st.camera.position.clone().sub(target);
      const minLen = Math.max(st.controls.minDistance || 0.25, 0.2);
      const maxLen = Math.min(st.controls.maxDistance || 300, 300);
      const nextLen = Math.min(maxLen, Math.max(minLen, offset.length() * factor));
      offset.setLength(nextLen);
      startCameraFlyTo(target.clone().add(offset), target);
    },
    [startCameraFlyTo]
  );

  // Smooth fly-to when clicking "Sorot di 3D" from any defect card below
  useEffect(() => {
    if (!focusedMarker || focusTick === 0 || isFastModeLocked) return;
    const st = sceneStateRef.current;
    if (!st.camera || !st.controls) return;

    const target = st.defaultTarget.clone();
    const baseOffset = st.defaultCamPos.clone().sub(target);
    let nextPos;
    if (focusedMarker === "NON_MANIFOLD_EDGES") {
      nextPos = target.clone().add(baseOffset.clone().multiplyScalar(0.76));
    } else if (focusedMarker === "INVERTED_NORMALS") {
      nextPos = target.clone().add(
        new THREE.Vector3(baseOffset.x * 0.88, baseOffset.y * 1.06, baseOffset.z * 0.76)
      );
    } else if (focusedMarker === "BOUNDING_BOX_SCALE") {
      nextPos = target.clone().add(baseOffset.clone().multiplyScalar(1.22));
    } else {
      nextPos = st.defaultCamPos.clone();
    }
    startCameraFlyTo(nextPos, target);
  }, [focusedMarker, focusTick, isFastModeLocked, startCameraFlyTo]);

  // Core Three.js Blender-Style Matte Scene Lifecycle (Zero Memory Leak, Zero Gloss)
  useEffect(() => {
    const mount = mountRef.current;
    if (!previewEnabled || !mount) {
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 460;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) setLoadError("Konteks WebGL tidak tersedia di peramban ini.");
      });
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x2d3035, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral Standard view transform like Blender Workbench (NO glossy Filmic highlights)
    renderer.toneMapping = THREE.NoToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const backdropTex = createBlenderBackdropTexture();
    if (backdropTex) {
      scene.background = backdropTex;
    }

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.001, 10000);
    camera.position.set(3.4, 2.5, 4.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.screenSpacePanning = true;
    controls.enableZoom = true;
    controls.zoomSpeed = 1.15;
    controls.zoomToCursor = true;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.4;
    controls.minDistance = 0.2;
    controls.maxDistance = 300;

    const handleControlStart = () => {
      sceneStateRef.current.camAnim = null;
      setViewLabel("User Perspective");
      setActiveCamPreset("iso");
    };
    controls.addEventListener("start", handleControlStart);

    // Stop wheel bubbling AFTER OrbitControls processes zoom so Lenis never hijacks 3D zoom
    const stopWheelBubble = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    renderer.domElement.addEventListener("wheel", stopWheelBubble, { passive: false });

    // Pure soft MATTE diffuse studio lighting for Material mode (NO glossy envMap, NO harsh specular)
    const hemiLight = new THREE.HemisphereLight(0xf3f4f6, 0x3a3e45, 1.12);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe3ee, 0.42);
    fillLight.position.set(-6, 4, -5);
    scene.add(fillLight);

    const blenderSolidMat = createBlenderSolidMaterial();
    const faceOrientMat = createBlenderFaceOrientationMaterial();

    const st = sceneStateRef.current;
    st.renderer = renderer;
    st.scene = scene;
    st.camera = camera;
    st.controls = controls;
    st.blenderSolidMat = blenderSolidMat;
    st.faceOrientMat = faceOrientMat;
    st.originalMaterials = new Map();
    st.modelGroup = null;
    st.wireOverlayHelper = null;
    st.nonManifoldHelper = null;
    st.bboxHelper = null;
    st.floorGrid = null;
    st.camAnim = null;

    const mountLoadedModel = (rootObject, isRealUpload) => {
      if (cancelled) {
        disposeObject3D(rootObject);
        return;
      }

      rootObject.traverse((node) => {
        if (node.isMesh) {
          if (!node.material) {
            node.material = new THREE.MeshLambertMaterial({
              color: 0x9ea3aa,
              side: THREE.DoubleSide,
            });
          } else {
            // Ensure real uploaded meshes don't look over-glossy or broken from missing envMap
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            mats.forEach((m) => {
              if (!m) return;
              if ("envMapIntensity" in m) m.envMapIntensity = 0;
              if ("metalness" in m && typeof m.metalness === "number") {
                m.metalness = Math.min(m.metalness, 0.12);
              }
              if ("roughness" in m && typeof m.roughness === "number") {
                m.roughness = Math.max(m.roughness, 0.78);
              }
            });
          }
          st.originalMaterials.set(node.uuid, node.material);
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
      controls.minDistance = maxDim * 0.14;
      controls.update();

      st.defaultCamPos.copy(camPos);
      st.defaultTarget.copy(center);
      st.modelDist = dist;

      // Authentic Blender Infinite Metric Floor Grid + X/Z Axes + Orange Origin Dot
      const floorGrid = buildBlenderFloorGrid(center, box.min.y, maxDim);
      floorGrid.visible = showFloorGrid;
      scene.add(floorGrid);
      st.floorGrid = floorGrid;

      // Optional Blender Wireframe Overlay on top of Solid/Material shading
      const wireOverlayHelper = buildBlenderWireOverlay(rootObject);
      if (wireOverlayHelper) {
        wireOverlayHelper.visible = wireOverlay;
        scene.add(wireOverlayHelper);
        st.wireOverlayHelper = wireOverlayHelper;
      }

      const nonManifold = buildNonManifoldOverlay(rootObject, {
        forceHighlight: !isRealUpload || hasNonManifoldDefect,
        depthTest: !xRayMode,
      });
      if (nonManifold) {
        nonManifold.visible = overlays.NON_MANIFOLD_EDGES;
        scene.add(nonManifold);
        st.nonManifoldHelper = nonManifold;
      }

      const { helper: bboxHelper } = buildDashedBoundingBox(rootObject);
      if (bboxHelper) {
        bboxHelper.visible = overlays.BOUNDING_BOX_SCALE;
        scene.add(bboxHelper);
        st.bboxHelper = bboxHelper;
      }

      // Apply initial Blender shading immediately on mount (before first frame paints!)
      const isWire = shadingMode === "wire";
      rootObject.traverse((node) => {
        if (!node.isMesh) return;
        if (overlays.INVERTED_NORMALS) {
          faceOrientMat.wireframe = isWire;
          node.material = faceOrientMat;
        } else if (shadingMode === "solid" || shadingMode === "wire") {
          blenderSolidMat.wireframe = isWire;
          node.material = blenderSolidMat;
        } else {
          const orig = st.originalMaterials.get(node.uuid);
          if (orig) node.material = orig;
        }
      });

      queueMicrotask(() => {
        if (cancelled) return;
        setBboxDims({ x: size.x, y: size.y, z: size.z });
        setLoadingFile(false);
        if (isRealUpload && typeof onGeometryAnalyzed === "function") {
          const stats = analyzeObject3D(rootObject);
          const nonManifoldEdgeCount = nonManifold?.userData?.isTrueNonManifold
            ? nonManifold.userData.segmentCount || 0
            : 0;
          onGeometryAnalyzed({ ...stats, nonManifoldEdges: nonManifoldEdgeCount });
        }
      });
    };

    if (file) {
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
        setLoadError(
          `Gagal memuat pratinjau 3D untuk ${file.name}. Menampilkan model diagnostik cadangan.`
        );
        mountLoadedModel(createDemoModelGroup(demoMeshShape, hasInvertedDefect), false);
      };

      if (lower.endsWith(".glb") || lower.endsWith(".gltf")) {
        new GLTFLoader().load(
          objectUrl,
          (gltf) => mountLoadedModel(gltf.scene || gltf.scenes[0], true),
          undefined,
          handleLoadError
        );
      } else if (lower.endsWith(".fbx")) {
        new FBXLoader().load(objectUrl, (fbx) => mountLoadedModel(fbx, true), undefined, handleLoadError);
      } else if (lower.endsWith(".obj")) {
        new OBJLoader().load(objectUrl, (obj) => mountLoadedModel(obj, true), undefined, handleLoadError);
      } else {
        mountLoadedModel(createDemoModelGroup(demoMeshShape, hasInvertedDefect), false);
      }
    } else {
      mountLoadedModel(createDemoModelGroup(demoMeshShape, hasInvertedDefect), false);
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

    // Authentic Blender 6-Axis Z-Sorted Navigation Gizmo Sync (Zero React Re-Renders!)
    const invCamQuat = new THREE.Quaternion();
    const poleDefs = [
      { key: "px", vec: new THREE.Vector3(1, 0, 0), pos: true },
      { key: "nx", vec: new THREE.Vector3(-1, 0, 0), pos: false },
      { key: "py", vec: new THREE.Vector3(0, 1, 0), pos: true },
      { key: "ny", vec: new THREE.Vector3(0, -1, 0), pos: false },
      { key: "pz", vec: new THREE.Vector3(0, 0, 1), pos: true },
      { key: "nz", vec: new THREE.Vector3(0, 0, -1), pos: false },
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
        const op = p.pz >= -0.05 ? "1" : "0.55";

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

      // Painter's algorithm Z-sort back-to-front so front axes cleanly overlap rear axes (just like Blender!)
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
        const t = Math.min(1, elapsed / st.camAnim.duration);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(st.camAnim.startPos, st.camAnim.endPos, eased);
        controls.target.lerpVectors(st.camAnim.startTarget, st.camAnim.endTarget, eased);
        if (t >= 1) {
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
      if (st.floorGrid) {
        disposeObject3D(st.floorGrid);
        scene.remove(st.floorGrid);
      }
      blenderSolidMat.dispose();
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
      st.modelGroup = null;
      st.wireOverlayHelper = null;
      st.nonManifoldHelper = null;
      st.bboxHelper = null;
      st.floorGrid = null;
      st.camAnim = null;
      st.originalMaterials.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewEnabled, file, demoMeshShape, hasInvertedDefect]);

  // Sync Floor Grid visibility
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.floorGrid) st.floorGrid.visible = showFloorGrid;
  }, [showFloorGrid]);

  // Sync Wireframe Overlay visibility (Blender Overlays -> Wireframe)
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.wireOverlayHelper) {
      st.wireOverlayHelper.visible = wireOverlay && shadingMode !== "wire";
    }
  }, [wireOverlay, shadingMode, loadingFile]);

  // Sync Auto-Rotate
  useEffect(() => {
    const st = sceneStateRef.current;
    if (st.controls) {
      st.controls.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Sync Shading (Solid / Material / Wireframe) + Face Orientation + Blender X-Ray (Alt+Z)
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st.modelGroup) return;

    const isWire = shadingMode === "wire";
    const opacityVal = xRayMode && !isWire ? 0.45 : 1.0;

    if (st.blenderSolidMat) {
      st.blenderSolidMat.wireframe = isWire;
      st.blenderSolidMat.uniforms.uOpacity.value = opacityVal;
      st.blenderSolidMat.transparent = xRayMode && !isWire;
      st.blenderSolidMat.depthWrite = !(xRayMode && !isWire);
      st.blenderSolidMat.needsUpdate = true;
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
      } else if (shadingMode === "solid" || shadingMode === "wire") {
        node.material = st.blenderSolidMat;
      } else {
        const orig = st.originalMaterials.get(node.uuid);
        if (orig) {
          node.material = orig;
          const mats = Array.isArray(orig) ? orig : [orig];
          mats.forEach((m) => {
            if (!m) return;
            if ("wireframe" in m) m.wireframe = false;
            m.transparent = xRayMode;
            m.opacity = xRayMode ? 0.48 : 1.0;
            m.depthWrite = !xRayMode;
            m.needsUpdate = true;
          });
        }
      }
    });
  }, [shadingMode, overlays.INVERTED_NORMALS, xRayMode, loadingFile]);

  // Sync Non-Manifold & BBox Scale overlays (Non-Manifold respects X-Ray depth bypass seamlessly)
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

  const toggleOverlay = (key) => {
    setManualOverlays((prev) => {
      const nextVal = !prev[key];
      if (nextVal) {
        setLastInteractedOverlay(key);
      }
      return { ...prev, [key]: nextVal };
    });
  };

  // Plain-Indonesian contextual explainer bar
  const activeGuide = useMemo(() => {
    const activeKeys = [
      overlays.INVERTED_NORMALS && "INVERTED_NORMALS",
      overlays.NON_MANIFOLD_EDGES && "NON_MANIFOLD_EDGES",
      overlays.BOUNDING_BOX_SCALE && "BOUNDING_BOX_SCALE",
    ].filter(Boolean);

    const priorityKey =
      lastInteractedOverlay && activeKeys.includes(lastInteractedOverlay)
        ? lastInteractedOverlay
        : activeKeys[0] || null;

    if (priorityKey === "INVERTED_NORMALS") {
      return {
        tone: "border-[#3b82f6]/40 bg-[#171c26] text-[#dbeafe]",
        badge: "bg-[#2b5ce6] text-white",
        badgeLabel: "FACE ORIENTATION",
        text: "Sama seperti Face Orientation di Blender: Biru = sisi permukaan luar benar, Merah = normal terbalik yang harus di-Recalculate Outside (Shift+N) sebelum ekspor.",
      };
    }
    if (priorityKey === "NON_MANIFOLD_EDGES") {
      return {
        tone: "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#fecaca]",
        badge: "bg-[#ef4444] text-white",
        badgeLabel: "NON-MANIFOLD",
        text: "Garis merah & titik vertex kotak menandai tepi sambungan bermasalah (>2 bidang berbagi 1 rusuk), sama seperti Select Non-Manifold di Blender Edit Mode.",
      };
    }
    if (priorityKey === "BOUNDING_BOX_SCALE") {
      return {
        tone: "border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fde68a]",
        badge: "bg-[#ff9922] text-[#0a0a0a]",
        badgeLabel: "BOUNDS / SKALA",
        text: "Kotak putus-putus oranye menampilkan batas dimensi total aset (X Merah = Lebar, Y Hijau = Tinggi, Z Biru = Panjang) untuk mengecek konflik skala 100×.",
      };
    }
    if (hasInvertedDefect) {
      return {
        tone: "border-[#c9d0d6]/18 bg-[#111214] text-[#c9d0d6]",
        badge: "bg-[#1e2229] text-[#c7ff2e] border border-[#c7ff2e]/35",
        badgeLabel: "BLENDER SOLID",
        text: "Mode Solid matte tanpa kilap. Aset ini memiliki cacat Normal Terbalik — klik 'Face Orientation' untuk melihat sisi Biru (benar) vs Merah (terbalik) ala Blender.",
      };
    }
    return {
      tone: "border-[#c9d0d6]/16 bg-[#111214] text-[#c9d0d6]",
      badge: "bg-[#1e2229] text-[#c7ff2e] border border-[#c9d0d6]/25",
      badgeLabel: "BLENDER SOLID",
      text: "Mode Solid Workbench matte bebas kilap. Aktifkan 'Wire Overlay', 'X-Ray', atau Lapisan Diagnosa Cacat di atas untuk menginspeksi topologi aset 3D.",
    };
  }, [overlays, lastInteractedOverlay, hasInvertedDefect]);

  return (
    <section data-scroll-reveal className="dossier-frame flex h-full flex-col">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c9d0d6]/16 bg-[#17191d]/85 px-5 py-3.5 backdrop-blur-md">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center bg-[#c7ff2e] font-mono text-[11px] font-bold text-[#0a0a0a]">
            03
          </span>
          <h2 className="font-display text-lg font-extrabold uppercase tracking-[0.06em] text-[#f7f7f1]">
            Viewport Inspeksi 3D
          </h2>
          <span className="max-w-full truncate border border-[#c9d0d6]/20 bg-[#0a0a0a] px-2.5 py-0.5 font-mono text-[11px] text-[#c9d0d6]">
            {file ? file.name : `Demo · ${fileName}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFastModeLocked && (
            <span className="bg-[#f59e0b] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#0a0a0a]">
              Mode Cepat (&gt;500K)
            </span>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={previewEnabled}
            disabled={isFastModeLocked}
            onClick={() => setUserPreviewToggle((prev) => !prev)}
            className={`btn-tactile border px-3.5 py-1.5 font-mono text-[11px] font-bold ${
              isFastModeLocked
                ? "border-[#6f7780]/30 bg-[#111214] text-[#6f7780]"
                : previewEnabled
                  ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                  : "border-[#c9d0d6]/30 bg-[#111214] text-[#c9d0d6]"
            }`}
          >
            <span
              className={`h-2 w-2 ${
                isFastModeLocked
                  ? "bg-[#f59e0b]"
                  : previewEnabled
                    ? "bg-[#0a0a0a]"
                    : "bg-[#6f7780]"
              }`}
            />
            <span>
              {isFastModeLocked
                ? "3D TERKUNCI"
                : previewEnabled
                  ? "3D: AKTIF"
                  : "3D: NONAKTIF"}
            </span>
          </button>
        </div>
      </div>

      {/* Stage Body */}
      {isFastModeLocked ? (
        <div className="flex flex-1 items-center p-6">
          <div className="w-full border border-[#f59e0b] bg-[#f59e0b]/12 p-6 text-left text-[#f7f7f1]">
            <span className="inline-block bg-[#f59e0b] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a]">
              R-SYS-05 · PENGAMAN MEMORI V8 OTOMATIS
            </span>
            <h3 className="font-display mt-3 text-2xl font-extrabold uppercase tracking-[0.02em]">
              Pratinjau 3D &amp; Overlay Dinonaktifkan Otomatis
            </h3>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#c9d0d6]">
              Jumlah segitiga terdeteksi{" "}
              <strong className="font-mono text-[#c7ff2e]">
                {triangleCount.toLocaleString("id-ID")}
              </strong>{" "}
              (&gt; 500.000). VALMEDLS mengaktifkan <strong>Mode Cepat</strong> agar ruang memori
              peramban tetap stabil, sementara laporan lengkap &amp;{" "}
              <strong className="font-semibold text-[#f7f7f1]">Inference Trace Log</strong> tetap
              tersedia penuh di sisi kanan dan di bawah.
            </p>
          </div>
        </div>
      ) : !previewEnabled ? (
        <div className="flex min-h-90 flex-1 flex-col items-start justify-center bg-[#111214] p-8 text-left">
          <p className="font-display text-2xl font-extrabold uppercase text-[#f7f7f1]">
            Pratinjau 3D Dinonaktifkan (Mode Hemat GPU)
          </p>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#c9d0d6]">
            Seluruh konteks WebGL telah dibersihkan (`.dispose()`). Aktifkan kembali kapan saja
            untuk menginspeksi geometri dan sorotan lokasi cacat 3D.
          </p>
          <button
            type="button"
            onClick={() => setUserPreviewToggle(true)}
            className="btn-tactile btn-lime mt-4 px-5 py-2.5 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
          >
            <span>Aktifkan Viewport 3D</span>
            <ButtonArrow size={17} />
          </button>
        </div>
      ) : (
        <>
          {/* BLENDER-STYLE 3D VIEWPORT CANVAS */}
          <div
            data-lenis-prevent
            data-lenis-prevent-wheel
            onDoubleClick={resetCamera}
            className="relative min-h-108 flex-1 w-full select-none overflow-hidden bg-[#2d3035] sm:min-h-120"
          >
            <div
              ref={mountRef}
              data-lenis-prevent
              data-lenis-prevent-wheel
              className="h-full min-h-108 w-full cursor-grab active:cursor-grabbing sm:min-h-120"
            />

            {loadingFile && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#232528]/80 font-mono text-xs font-bold text-[#c7ff2e] backdrop-blur-sm">
                Memuat geometri 3D...
              </div>
            )}

            {/* TOP-LEFT: Authentic Blender Viewport Info Text & Compact Active Legends */}
            <div className="pointer-events-none absolute left-3.5 top-3 z-10 flex max-w-[70%] flex-col items-start gap-1.5 font-mono text-[10px]">
              <div className="leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                <p className="font-bold text-[#e5e7eb]">{viewLabel}</p>
                <p className="mt-0.5 text-[10px] text-[#b4bac4]">
                  (1) {file ? file.name : fileName} ·{" "}
                  {triangleCount > 0 ? `${triangleCount.toLocaleString("id-ID")} tris` : "Mesh"}
                </p>
              </div>

              {overlays.INVERTED_NORMALS && (
                <div className="flex flex-wrap items-center gap-3 border border-white/15 bg-[#1b1d21]/88 px-2.5 py-1 text-[#f3f4f6] backdrop-blur-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 bg-[#2c64f0]" />
                    <span>Biru = Normal Benar</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#fca5a5]">
                    <span className="h-2.5 w-2.5 bg-[#e02424]" />
                    <span>Merah = Terbalik ({invertedRatioPct}%)</span>
                  </span>
                </div>
              )}

              {overlays.NON_MANIFOLD_EDGES && (
                <div className="inline-flex items-center gap-2 border border-[#ef4444]/45 bg-[#1b1d21]/88 px-2.5 py-1 text-[#fecaca] backdrop-blur-sm">
                  <span className="inline-flex items-center gap-0.5">
                    <span className="h-1.5 w-1.5 bg-[#ff6b3d]" />
                    <span className="h-0.5 w-3 bg-[#ff3b30]" />
                    <span className="h-1.5 w-1.5 bg-[#ff6b3d]" />
                  </span>
                  <span>
                    Non-Manifold{nonManifoldCount > 0 ? `: ${nonManifoldCount} tepi` : " (Sorotan)"}
                  </span>
                </div>
              )}

              {overlays.BOUNDING_BOX_SCALE && (
                <div className="inline-flex flex-wrap items-center gap-2 border border-[#ff9922]/55 bg-[#1b1d21]/88 px-2.5 py-1 text-[#f3f4f6] backdrop-blur-sm">
                  <span className="font-bold text-[#ff9922]">BOUNDS:</span>
                  <span>
                    <strong className="text-[#e64553]">X</strong> {formatDim(bboxDims.x)}
                  </span>
                  <span className="text-[#7e8591]">×</span>
                  <span>
                    <strong className="text-[#82c91e]">Y</strong> {formatDim(bboxDims.y)}
                  </span>
                  <span className="text-[#7e8591]">×</span>
                  <span>
                    <strong className="text-[#3b82f6]">Z</strong> {formatDim(bboxDims.z)}
                  </span>
                </div>
              )}
            </div>

            {/* TOP-RIGHT: Authentic Blender 6-Axis Z-Sorted Navigation Gizmo + Right Tool Stack */}
            <div className="absolute right-3 top-3 z-10 flex flex-col items-center gap-2">
              <div
                className="relative flex h-19 w-19 items-center justify-center rounded-full bg-[#1a1c20]/45 transition-colors hover:bg-[#1a1c20]/75"
                title="Gizmo Navigasi Blender — Klik X / Y / Z atau sumbu negatif untuk pindah sudut kamera"
              >
                <svg
                  ref={gizmoSvgRef}
                  viewBox="0 0 76 76"
                  aria-label="Gizmo navigasi sumbu 3D"
                  className="h-19 w-19 overflow-visible"
                >
                  {/* Negative Poles (Blender hollow colored rings) */}
                  <g
                    ref={(el) => {
                      gizmoItemsRef.current.nx = el;
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Sudut Kamera Kiri (-X)"
                    onClick={() => snapCameraView("left")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        snapCameraView("left");
                      }
                    }}
                  >
                    <circle cx="16" cy="38" r="5" fill="#23252a" stroke="#e64553" strokeWidth="1.6" />
                  </g>
                  <g
                    ref={(el) => {
                      gizmoItemsRef.current.ny = el;
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Sudut Kamera Bawah (-Y)"
                    onClick={() => snapCameraView("bottom")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        snapCameraView("bottom");
                      }
                    }}
                  >
                    <circle cx="38" cy="60" r="5" fill="#23252a" stroke="#82c91e" strokeWidth="1.6" />
                  </g>
                  <g
                    ref={(el) => {
                      gizmoItemsRef.current.nz = el;
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Sudut Kamera Belakang (-Z)"
                    onClick={() => snapCameraView("back")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        snapCameraView("back");
                      }
                    }}
                  >
                    <circle cx="50" cy="26" r="5" fill="#23252a" stroke="#3b82f6" strokeWidth="1.6" />
                  </g>

                  {/* Positive Poles (Blender solid X/Y/Z axis stems + labeled circles) */}
                  <g
                    ref={(el) => {
                      gizmoItemsRef.current.px = el;
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Sudut Kamera Kanan (+X)"
                    onClick={() => snapCameraView("right")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        snapCameraView("right");
                      }
                    }}
                  >
                    <line x1="38" y1="38" x2="60" y2="38" stroke="#e64553" strokeWidth="2.1" />
                    <circle cx="60" cy="38" r="6.8" fill="#e64553" />
                    <text
                      x="60"
                      y="40.8"
                      textAnchor="middle"
                      fill="#111214"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      X
                    </text>
                  </g>

                  <g
                    ref={(el) => {
                      gizmoItemsRef.current.py = el;
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Sudut Kamera Atas (+Y)"
                    onClick={() => snapCameraView("top")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        snapCameraView("top");
                      }
                    }}
                  >
                    <line x1="38" y1="38" x2="38" y2="16" stroke="#82c91e" strokeWidth="2.1" />
                    <circle cx="38" cy="16" r="6.8" fill="#82c91e" />
                    <text
                      x="38"
                      y="18.8"
                      textAnchor="middle"
                      fill="#111214"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      Y
                    </text>
                  </g>

                  <g
                    ref={(el) => {
                      gizmoItemsRef.current.pz = el;
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label="Sudut Kamera Depan (+Z)"
                    onClick={() => snapCameraView("front")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        snapCameraView("front");
                      }
                    }}
                  >
                    <line x1="38" y1="38" x2="26" y2="50" stroke="#3b82f6" strokeWidth="2.1" />
                    <circle cx="26" cy="50" r="6.8" fill="#3b82f6" />
                    <text
                      x="26"
                      y="52.8"
                      textAnchor="middle"
                      fill="#111214"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      Z
                    </text>
                  </g>
                </svg>
              </div>

              {/* Authentic Blender Right-Side Circular Viewport Buttons (Zoom + / - / Reset / Auto-Orbit) */}
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => zoomCamera(0.78)}
                  aria-label="Perbesar tampilan 3D"
                  title="Zoom In"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#1e2024]/82 font-mono text-sm font-bold text-[#e5e7eb] transition-colors hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => zoomCamera(1.26)}
                  aria-label="Perkecil tampilan 3D"
                  title="Zoom Out"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#1e2024]/82 font-mono text-sm font-bold text-[#e5e7eb] transition-colors hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={resetCamera}
                  aria-label="Reset sudut kamera ke posisi awal"
                  title="Frame All / Reset Kamera (2× Klik)"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#1e2024]/82 font-mono text-xs font-bold text-[#e5e7eb] transition-colors hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                >
                  ⌂
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((r) => !r)}
                  aria-label="Putar kamera otomatis 360 derajat"
                  title="Putar 360° Otomatis"
                  className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                    autoRotate
                      ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                      : "border-white/15 bg-[#1e2024]/82 text-[#e5e7eb] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
                  }`}
                >
                  ↻
                </button>
              </div>
            </div>

            {/* BOTTOM-LEFT: Minimal Blender Mouse Navigation Hint */}
            <div className="pointer-events-none absolute bottom-3 left-3.5 z-10 hidden border border-white/12 bg-[#1a1c20]/76 px-2.5 py-1 font-mono text-[10px] text-[#c9d0d6] backdrop-blur-sm sm:inline-flex sm:items-center sm:gap-2">
              <span>
                <strong className="text-[#f7f7f1]">Kiri</strong> Orbit
              </span>
              <span className="text-[#6f7780]">·</span>
              <span>
                <strong className="text-[#f7f7f1]">Kanan</strong> Pan
              </span>
              <span className="text-[#6f7780]">·</span>
              <span>
                <strong className="text-[#f7f7f1]">Scroll</strong> Zoom
              </span>
              <span className="text-[#6f7780]">·</span>
              <span>
                <strong className="text-[#f7f7f1]">2× Klik</strong> Reset
              </span>
            </div>

            {/* BOTTOM-RIGHT: Quick Camera View Presets */}
            <div className="absolute bottom-3 right-3 z-10 flex items-center border border-white/15 bg-[#1a1c20]/84 p-0.5 font-mono text-[10px] backdrop-blur-sm">
              {CAMERA_PRESETS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  title={cam.title}
                  onClick={() => snapCameraView(cam.id)}
                  className={`px-2 py-1 font-bold transition-colors ${
                    activeCamPreset === cam.id
                      ? "bg-[#c7ff2e] text-[#0a0a0a]"
                      : "text-[#c9d0d6] hover:text-[#f7f7f1]"
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {loadError && (
              <div className="absolute bottom-12 left-3.5 right-3.5 z-20 border border-[#f59e0b] bg-[#1a1c20]/94 px-3.5 py-2 text-xs text-[#fcd34d] backdrop-blur-sm">
                {loadError}
              </div>
            )}
          </div>

          {/* BLENDER-INSPIRED 2-ROW VIEWPORT TOOLBAR */}
          <div className="divide-y divide-[#c9d0d6]/12 border-t border-[#c9d0d6]/16 bg-[#17191d]">
            {/* ROW 1: Blender Shading Modes + X-Ray + Wire Overlay + Floor Grid */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6f7780]">
                  Shading:
                </span>
                <div className="inline-flex border border-[#c9d0d6]/20 bg-[#0e1014] p-0.5">
                  {SHADING_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      title={mode.title}
                      onClick={() => setShadingMode(mode.id)}
                      className={`px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                        shadingMode === mode.id
                          ? "bg-[#f7f7f1] text-[#0a0a0a]"
                          : "text-[#c9d0d6] hover:text-[#f7f7f1]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setXRayMode((x) => !x)}
                  title="Mode X-Ray (seperti Alt+Z di Blender) untuk melihat geometri & cacat di bagian dalam"
                  className={`btn-tactile border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    xRayMode
                      ? "border-[#60a5fa] bg-[#60a5fa] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/20 bg-[#111214] text-[#c9d0d6] hover:border-[#60a5fa]"
                  }`}
                >
                  X-Ray
                </button>

                <button
                  type="button"
                  onClick={() => setWireOverlay((w) => !w)}
                  disabled={shadingMode === "wire"}
                  title="Tampilkan garis jaring wireframe halus di atas permukaan Solid (Blender Wireframe Overlay)"
                  className={`btn-tactile border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    shadingMode === "wire"
                      ? "border-[#c9d0d6]/12 bg-[#111214] text-[#6f7780]/50"
                      : wireOverlay
                        ? "border-[#f7f7f1] bg-[#f7f7f1] text-[#0a0a0a]"
                        : "border-[#c9d0d6]/20 bg-[#111214] text-[#c9d0d6] hover:border-[#f7f7f1]"
                  }`}
                >
                  Wire Overlay
                </button>

                <button
                  type="button"
                  onClick={() => setShowFloorGrid((g) => !g)}
                  title="Tampilkan atau sembunyikan Floor Grid & sumbu lantai Blender"
                  className={`btn-tactile border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    showFloorGrid
                      ? "border-[#c9d0d6]/55 bg-[#232730] text-[#f7f7f1]"
                      : "border-[#c9d0d6]/20 bg-[#111214] text-[#6f7780] hover:text-[#c9d0d6]"
                  }`}
                >
                  Floor Grid
                </button>
              </div>
            </div>

            {/* ROW 2: Diagnosa Cacat 3D (Blender Overlays) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6f7780]">
                Diagnosa Cacat:
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleOverlay("NON_MANIFOLD_EDGES")}
                  title="Sorot tepi Non-Manifold bermasalah ala Blender Edit Mode"
                  className={`btn-tactile border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    overlays.NON_MANIFOLD_EDGES
                      ? "border-[#ef4444] bg-[#ef4444] text-white"
                      : "border-[#c9d0d6]/22 bg-[#111214] text-[#c9d0d6] hover:border-[#ef4444]"
                  }`}
                >
                  <span>Non-Manifold</span>
                  <span
                    className={`px-1 py-0.5 text-[9px] ${
                      overlays.NON_MANIFOLD_EDGES
                        ? "bg-[#0a0a0a]/30 text-white"
                        : hasNonManifoldDefect
                          ? "bg-[#ef4444]/25 text-[#fca5a5]"
                          : "bg-[#10b981]/20 text-[#6ee7b7]"
                    }`}
                  >
                    {nonManifoldCount > 0 ? nonManifoldCount : "0"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOverlay("INVERTED_NORMALS")}
                  title="Blender Face Orientation: Biru = sisi luar benar, Merah = normal terbalik"
                  className={`btn-tactile border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    overlays.INVERTED_NORMALS
                      ? "border-[#2b5ce6] bg-[#2b5ce6] text-white"
                      : "border-[#c9d0d6]/22 bg-[#111214] text-[#c9d0d6] hover:border-[#2b5ce6]"
                  }`}
                >
                  <span>Face Orientation</span>
                  <span
                    className={`px-1 py-0.5 text-[9px] ${
                      overlays.INVERTED_NORMALS
                        ? "bg-[#e02424] text-white"
                        : hasInvertedDefect
                          ? "bg-[#ef4444]/25 text-[#fca5a5]"
                          : "bg-[#10b981]/20 text-[#6ee7b7]"
                    }`}
                  >
                    {invertedRatioPct}%
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOverlay("BOUNDING_BOX_SCALE")}
                  title="Tampilkan Bounds / kotak batas dimensi total (X × Y × Z) ala Blender"
                  className={`btn-tactile border px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    overlays.BOUNDING_BOX_SCALE
                      ? "border-[#ff9922] bg-[#ff9922] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/22 bg-[#111214] text-[#c9d0d6] hover:border-[#ff9922]"
                  }`}
                >
                  <span>Bounds / Skala</span>
                  {hasScaleBBoxDefect && !overlays.BOUNDING_BOX_SCALE && (
                    <span className="h-1.5 w-1.5 bg-[#ff9922]" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* PLAIN-INDONESIAN CONTEXTUAL EXPLAINER STRIP */}
          <div
            className={`flex flex-wrap items-center gap-2.5 border-t px-4 py-2.5 text-[11px] leading-snug ${activeGuide.tone}`}
          >
            <span
              className={`shrink-0 px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider ${activeGuide.badge}`}
            >
              {activeGuide.badgeLabel}
            </span>
            <p className="min-w-0 flex-1">{activeGuide.text}</p>
          </div>
        </>
      )}
    </section>
  );
}
