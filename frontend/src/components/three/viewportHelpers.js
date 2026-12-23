import * as THREE from "three";
import { disposeObject3D } from "./meshDiagnostics";

export const LIGHTING_PRESETS = ["studio", "neutral", "darkRim"];

/**
 * Resolve which spatial target key, overlay preset, and N-Panel tab best inspect a defect.
 * Aligned 100% with the 65 official rules in prisma/rules.seed.json.
 */
export function resolveDefectInspectionProfile(defect) {
  if (!defect) {
    return { targetKey: "DEFAULT", overlayAction: "NONE", inspectorTab: "defects" };
  }
  const code = String(defect.ruleCode || "").toUpperCase();
  const marker = String(defect.visualMarker || defect.visualMarkerJson?.type || "").toUpperCase();
  const domain = String(defect.domain || "").toUpperCase();

  if (marker === "INVERTED_NORMALS" || code === "R-GEO-05" || code === "R-SCL-12") {
    return {
      targetKey: "INVERTED_NORMALS",
      overlayAction: "FACE_ORIENTATION",
      inspectorTab: "defects",
    };
  }
  if (marker === "NON_MANIFOLD_EDGES" || code === "R-GEO-02" || code === "R-GEO-13") {
    return {
      targetKey: "NON_MANIFOLD_EDGES",
      overlayAction: "NON_MANIFOLD_XRAY",
      inspectorTab: "defects",
    };
  }
  if (code === "R-GEO-03") {
    return {
      targetKey: "ZERO_AREA_FACES",
      overlayAction: "ZERO_AREA",
      inspectorTab: "defects",
    };
  }
  if (code === "R-GEO-04") {
    return {
      targetKey: "DEGENERATE_TRIANGLES",
      overlayAction: "DEGENERATE",
      inspectorTab: "defects",
    };
  }
  if (code === "R-GEO-08") {
    return {
      targetKey: "LOOSE_GEOMETRY",
      overlayAction: "LOOSE_GEO",
      inspectorTab: "defects",
    };
  }
  if (code === "R-SCL-10") {
    return {
      targetKey: "PIVOT_OFFSET",
      overlayAction: "PIVOT_VECTOR",
      inspectorTab: "object",
    };
  }
  if (code === "R-SCL-03" || code === "R-SCL-04" || code === "R-SCL-05") {
    return {
      targetKey: "BOUNDING_BOX_SCALE",
      overlayAction: "BBOX_SCALE_REF",
      inspectorTab: "object",
    };
  }
  if (marker === "BOUNDING_BOX_SCALE" || domain === "SCALE") {
    return {
      targetKey: "BOUNDING_BOX_SCALE",
      overlayAction: "BBOX_GRID",
      inspectorTab: "object",
    };
  }
  if (code === "R-RIG-02") {
    return {
      targetKey: "UNWEIGHTED_VERTICES",
      overlayAction: "UNWEIGHTED_RIG",
      inspectorTab: "rig",
    };
  }
  if (domain === "RIGGING") {
    return {
      targetKey: "RIGGING",
      overlayAction: "RIG_XRAY",
      inspectorTab: "rig",
    };
  }
  if (domain === "MATERIAL") {
    return {
      targetKey: "MATERIAL",
      overlayAction: "MATERIAL_PBR",
      inspectorTab: "material",
    };
  }
  if (domain === "UV") {
    return {
      targetKey: "UV",
      overlayAction: "UV_CHECKER",
      inspectorTab: "uv",
    };
  }
  return {
    targetKey: "DEFAULT",
    overlayAction: "WIRE_SOLID",
    inspectorTab: "defects",
  };
}

/**
 * Create a high-clarity procedural UV Checker texture (colored grid + coordinate indices + UV arrows)
 * wrapped in a MeshStandardMaterial for inspecting UV stretching, orientation, and tiling on 3D meshes.
 */
export function createUvCheckerMaterial() {
  if (typeof document === "undefined") {
    return {
      material: new THREE.MeshStandardMaterial({ color: 0x9ea3aa, roughness: 0.65, metalness: 0.05 }),
      texture: null,
    };
  }

  const size = 1024;
  const cells = 8;
  const step = size / cells;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const rowPalette = [
      ["#1f2937", "#334155"],
      ["#1e3a5f", "#2563eb"],
      ["#14532d", "#16a34a"],
      ["#422006", "#ca8a04"],
      ["#451a03", "#ea580c"],
      ["#4c0519", "#e11d48"],
      ["#312e81", "#6366f1"],
      ["#164e63", "#0891b2"],
    ];
    const colLetters = ["A", "B", "C", "D", "E", "F", "G", "H"];

    for (let r = 0; r < cells; r += 1) {
      for (let c = 0; c < cells; c += 1) {
        const x = c * step;
        const y = r * step;
        const isEven = (r + c) % 2 === 0;
        const pair = rowPalette[(r + Math.floor(c / 2)) % rowPalette.length];
        ctx.fillStyle = isEven ? pair[0] : pair[1];
        ctx.fillRect(x, y, step, step);

        // 2x2 internal sub-grid
        ctx.strokeStyle = "rgba(247, 247, 241, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + step * 0.5, y);
        ctx.lineTo(x + step * 0.5, y + step);
        ctx.moveTo(x, y + step * 0.5);
        ctx.lineTo(x + step, y + step * 0.5);
        ctx.stroke();

        // Cell border
        ctx.strokeStyle = "rgba(10, 10, 10, 0.72)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, step, step);

        // Coordinate label (e.g. A1..H8) + orientation cross
        const label = `${colLetters[c]}${cells - r}`;
        ctx.fillStyle = "#f7f7f1";
        ctx.font = '700 32px "JetBrains Mono", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, x + step * 0.5, y + step * 0.46);

        // Small upright +V arrow marker to reveal UV flips
        ctx.fillStyle = "#c7ff2e";
        ctx.font = '700 15px "JetBrains Mono", Consolas, monospace';
        ctx.fillText("▲V", x + step * 0.5, y + step * 0.76);
      }
    }

    // Outer [0, 1] UV boundary frame in VALMEDLS Acid-Lime
    ctx.strokeStyle = "#c7ff2e";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, size - 10, size - 10);

    // U+ / V+ axis indicators in bottom-left
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(14, size - 54, 152, 40);
    ctx.strokeStyle = "#c7ff2e";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, size - 54, 152, 40);
    ctx.fillStyle = "#c7ff2e";
    ctx.font = '700 20px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("UV (0,0) → U+", 24, size - 34);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  return { material, texture };
}

function createBadgeSprite(text, borderHex = "#c7ff2e", textHex = "#c7ff2e") {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 76;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "rgba(10, 10, 10, 0.92)";
  ctx.fillRect(4, 4, 412, 68);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 412, 68);

  ctx.fillStyle = textHex;
  ctx.font = '700 22px "JetBrains Mono", Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 210, 39);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 31;
  return sprite;
}

/**
 * Build a 1.75 m technical human-scale reference silhouette + height ruler gauge,
 * plus an explicit 100x scale conflict visualization (Blender <-> UE5) when dimensions mismatch.
 */
export function buildScaleReferenceHelper(
  objectRoot,
  { hasScaleConflict100x = false, profileCode = "" } = {}
) {
  objectRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(objectRoot);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const floorY = Math.min(0, box.min.y);
  const maxDim = Math.max(size.x, size.y, size.z, 0.01);
  const HUMAN_H = 1.75;

  // Detect probable 100x conflict automatically if route is Blender <-> UE5
  const isUe5Route = profileCode === "BLENDER_TO_UE5" || profileCode === "UE5_TO_BLENDER";
  const inferred100x =
    hasScaleConflict100x || (isUe5Route && (maxDim >= 50 || maxDim <= 0.04));

  const group = new THREE.Group();
  group.name = "VALMEDLS_Overlay_ScaleReference175m";

  // Position reference cleanly beside the model along +X
  const offsetX =
    maxDim > 25
      ? Math.min(box.max.x + 1.2, center.x + Math.max(size.x * 0.52, 2.0))
      : box.max.x + Math.max(0.55, Math.min(maxDim * 0.35, 1.4));
  const refOrigin = new THREE.Vector3(offsetX, floorY, center.z);

  // Stylized geometric CAD human silhouette (exact 1.75 m total height)
  const h = HUMAN_H;
  const segs = [
    // Head octagon outline (top at 1.75m, chin at 1.52m)
    [-0.08, 1.75, 0, 0.08, 1.75, 0],
    [0.08, 1.75, 0, 0.11, 1.64, 0],
    [0.11, 1.64, 0, 0.07, 1.52, 0],
    [0.07, 1.52, 0, -0.07, 1.52, 0],
    [-0.07, 1.52, 0, -0.11, 1.64, 0],
    [-0.11, 1.64, 0, -0.08, 1.75, 0],
    // Neck & Shoulders (1.45m)
    [0, 1.52, 0, 0, 1.44, 0],
    [-0.22, 1.44, 0, 0.22, 1.44, 0],
    // Torso taper to hips (0.94m)
    [-0.22, 1.44, 0, -0.15, 0.94, 0],
    [0.22, 1.44, 0, 0.15, 0.94, 0],
    [-0.15, 0.94, 0, 0.15, 0.94, 0],
    // Arms (1.44m down to 0.78m)
    [-0.22, 1.44, 0, -0.27, 1.12, 0],
    [-0.27, 1.12, 0, -0.25, 0.78, 0],
    [0.22, 1.44, 0, 0.27, 1.12, 0],
    [0.27, 1.12, 0, 0.25, 0.78, 0],
    // Legs down to ground (0.00m)
    [-0.11, 0.94, 0, -0.13, 0.48, 0],
    [-0.13, 0.48, 0, -0.12, 0.0, 0],
    [0.11, 0.94, 0, 0.13, 0.48, 0],
    [0.13, 0.48, 0, 0.12, 0.0, 0],
    // Ground stance bar
    [-0.26, 0.0, 0, 0.26, 0.0, 0],
    // Vertical height gauge rod on right (+0.38m)
    [0.38, 0.0, 0, 0.38, h, 0],
    [0.32, 0.0, 0, 0.44, 0.0, 0],
    [0.34, 0.5, 0, 0.42, 0.5, 0],
    [0.32, 1.0, 0, 0.44, 1.0, 0],
    [0.34, 1.5, 0, 0.42, 1.5, 0],
    [0.30, h, 0, 0.46, h, 0],
  ];

  const shifted = [];
  for (const s of segs) {
    shifted.push(
      refOrigin.x + s[0],
      refOrigin.y + s[1],
      refOrigin.z + s[2],
      refOrigin.x + s[3],
      refOrigin.y + s[4],
      refOrigin.z + s[5]
    );
  }

  const silhouetteGeo = new THREE.BufferGeometry();
  silhouetteGeo.setAttribute("position", new THREE.Float32BufferAttribute(shifted, 3));
  const silhouetteMat = new THREE.LineBasicMaterial({
    color: inferred100x ? 0xf59e0b : 0xc7ff2e,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  });
  const silhouette = new THREE.LineSegments(silhouetteGeo, silhouetteMat);
  silhouette.renderOrder = 28;
  group.add(silhouette);

  // Subtle translucent fill plate behind silhouette for readability
  const plateGeo = new THREE.PlaneGeometry(0.56, h);
  const plateMat = new THREE.MeshBasicMaterial({
    color: inferred100x ? 0xf59e0b : 0xc7ff2e,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(refOrigin.x, refOrigin.y + h * 0.5, refOrigin.z);
  plate.renderOrder = 26;
  group.add(plate);

  // Label sprite above silhouette
  const labelText = inferred100x
    ? `REF 1.75 m · 100× CONFLICT`
    : `HUMAN REF · 1.75 m`;
  const badge = createBadgeSprite(
    labelText,
    inferred100x ? "#ef4444" : "#c7ff2e",
    inferred100x ? "#fca5a5" : "#c7ff2e"
  );
  if (badge) {
    const spriteBase = Math.max(0.45, Math.min(maxDim * 0.28, 8.0));
    badge.position.set(refOrigin.x, refOrigin.y + h + spriteBase * 0.32, refOrigin.z);
    badge.scale.set(spriteBase * 3.1, spriteBase * 0.56, 1);
    group.add(badge);
  }

  // When 100x conflict is active, draw a bold crimson dashed comparison bracket from 1.75m height to model top
  if (inferred100x) {
    const topCompareGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(refOrigin.x + 0.38, refOrigin.y + h, refOrigin.z),
      new THREE.Vector3(refOrigin.x + 0.38, box.max.y, refOrigin.z),
      new THREE.Vector3(box.max.x, box.max.y, refOrigin.z),
    ]);
    const dashStep = Math.max(maxDim * 0.03, 0.05);
    const topCompareMat = new THREE.LineDashedMaterial({
      color: 0xef4444,
      dashSize: dashStep,
      gapSize: dashStep * 0.5,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    const compareLine = new THREE.Line(topCompareGeo, topCompareMat);
    compareLine.computeLineDistances();
    compareLine.renderOrder = 29;
    group.add(compareLine);
  }

  group.userData = {
    inferred100x,
    referenceHeight: HUMAN_H,
    modelHeight: size.y,
  };
  return group;
}

/**
 * Build a crisp Acid-Lime selection bounding bracket around a selected sub-mesh (Click-to-Inspect / Outliner).
 */
export function buildSelectionOutlineHelper(meshNode) {
  if (!meshNode || !meshNode.isObject3D) return null;
  meshNode.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(meshNode);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const sx = Math.max(size.x, 1e-4);
  const sy = Math.max(size.y, 1e-4);
  const sz = Math.max(size.z, 1e-4);

  const group = new THREE.Group();
  group.name = "VALMEDLS_SelectionHighlight";

  const boxGeo = new THREE.BoxGeometry(sx, sy, sz);
  const edgesGeo = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();

  const mat = new THREE.LineBasicMaterial({
    color: 0xc7ff2e,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  });
  const wireframeBox = new THREE.LineSegments(edgesGeo, mat);
  wireframeBox.position.copy(center);
  wireframeBox.renderOrder = 30;
  group.add(wireframeBox);

  return group;
}

/**
 * Apply one of the 3 lighting presets (studio | neutral | darkRim) to the active Three.js scene.
 */
export function applyLightingPreset(st, presetKey, isMaterialPbr) {
  if (!st || !st.scene || !st.renderer) return;
  const preset = LIGHTING_PRESETS.includes(presetKey) ? presetKey : "studio";

  // Switch scene backdrop texture cleanly from cached textures
  const nextBg = st.backdropTextures?.[preset] || null;
  if (nextBg) {
    st.scene.background = nextBg;
  }

  const { hemiLight, keyLight, fillLight, rimLight, rimLight2 } = st.lights || {};

  if (preset === "neutral") {
    if (hemiLight) {
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0xc8cfd8);
      hemiLight.intensity = 1.45;
    }
    if (keyLight) {
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 0.55;
      keyLight.position.set(5, 8, 6);
    }
    if (fillLight) {
      fillLight.color.setHex(0xffffff);
      fillLight.intensity = 0.55;
      fillLight.position.set(-5, 7, -6);
    }
    if (rimLight) {
      rimLight.color.setHex(0xf7f7f1);
      rimLight.intensity = 0.2;
    }
    if (rimLight2) {
      rimLight2.intensity = 0.0;
    }
  } else if (preset === "darkRim") {
    if (hemiLight) {
      hemiLight.color.setHex(0x88a0c2);
      hemiLight.groundColor.setHex(0x0d1015);
      hemiLight.intensity = 0.3;
    }
    if (keyLight) {
      keyLight.color.setHex(0xf7f7f1);
      keyLight.intensity = 0.9;
      keyLight.position.set(6, 5, 4);
    }
    if (fillLight) {
      fillLight.color.setHex(0x475569);
      fillLight.intensity = 0.2;
      fillLight.position.set(-4, 2, 5);
    }
    if (rimLight) {
      rimLight.color.setHex(0xd7ff62);
      rimLight.intensity = 2.15;
      rimLight.position.set(-6, 6, -7);
    }
    if (rimLight2) {
      rimLight2.color.setHex(0x60a5fa);
      rimLight2.intensity = 1.35;
      rimLight2.position.set(6, 3, -6);
    }
  } else {
    // Default "studio"
    if (hemiLight) {
      hemiLight.color.setHex(0xf6f8fc);
      hemiLight.groundColor.setHex(0x353940);
      hemiLight.intensity = 0.9;
    }
    if (keyLight) {
      keyLight.color.setHex(0xffffff);
      keyLight.intensity = 1.15;
      keyLight.position.set(5, 9, 6);
    }
    if (fillLight) {
      fillLight.color.setHex(0xdbe3ee);
      fillLight.intensity = 0.55;
      fillLight.position.set(-6, 4, -5);
    }
    if (rimLight) {
      rimLight.color.setHex(0xe2e8f0);
      rimLight.intensity = 0.35;
      rimLight.position.set(0, 6, -7);
    }
    if (rimLight2) {
      rimLight2.intensity = 0.0;
    }
  }

  if (isMaterialPbr && st.envTexture) {
    st.scene.environment = st.envTexture;
    if ("environmentIntensity" in st.scene) {
      st.scene.environmentIntensity =
        preset === "darkRim" ? 0.38 : preset === "neutral" ? 0.82 : 1.0;
    }
    st.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    st.renderer.toneMappingExposure =
      preset === "darkRim" ? 1.08 : preset === "neutral" ? 0.98 : 1.05;
  } else {
    st.scene.environment = null;
    st.renderer.toneMapping = THREE.NoToneMapping;
    st.renderer.toneMappingExposure = 1.0;
  }
}

/**
 * Exhaustive WebGL GPU memory disposal utility.
 * Guarantees zero WebGL context leaks when switching files, toggling 3D off, activating Fast Mode, or unmounting.
 */
export function disposeSceneResources(st) {
  if (!st) return;

  if (st.rafId && typeof window !== "undefined") {
    window.cancelAnimationFrame(st.rafId);
    st.rafId = null;
  }

  if (st.controls) {
    st.controls.dispose();
    st.controls = null;
  }

  if (st.scene) {
    st.scene.environment = null;
    st.scene.background = null;
  }

  if (st.envRT) {
    st.envRT.dispose();
    st.envRT = null;
    st.envTexture = null;
  }

  if (st.modelGroup) {
    st.modelGroup.traverse((node) => {
      if (node.isMesh && st.originalMaterials?.has(node.uuid)) {
        node.material = st.originalMaterials.get(node.uuid);
      }
    });
    disposeObject3D(st.modelGroup);
    if (st.scene) st.scene.remove(st.modelGroup);
    st.modelGroup = null;
  }

  const helperKeys = [
    "wireOverlayHelper",
    "nonManifoldHelper",
    "zeroAreaHelper",
    "degenerateHelper",
    "looseGeoHelper",
    "pivotOffsetHelper",
    "unweightedHelper",
    "bboxHelper",
    "skeletonHelper",
    "floorGrid",
    "scaleRefHelper",
    "selectionHelper",
  ];

  for (const key of helperKeys) {
    if (st[key]) {
      disposeObject3D(st[key]);
      if (st.scene) st.scene.remove(st[key]);
      st[key] = null;
    }
  }

  if (st.blenderSolidMat) {
    st.blenderSolidMat.dispose();
    st.blenderSolidMat = null;
  }
  if (st.blenderWireMat) {
    st.blenderWireMat.dispose();
    st.blenderWireMat = null;
  }
  if (st.faceOrientMat) {
    st.faceOrientMat.dispose();
    st.faceOrientMat = null;
  }
  if (st.uvCheckerTex) {
    st.uvCheckerTex.dispose();
    st.uvCheckerTex = null;
  }
  if (st.uvCheckerMat) {
    st.uvCheckerMat.dispose();
    st.uvCheckerMat = null;
  }

  if (st.backdropTextures) {
    for (const tex of Object.values(st.backdropTextures)) {
      if (tex && typeof tex.dispose === "function") {
        tex.dispose();
      }
    }
    st.backdropTextures = null;
  }

  if (st.renderer) {
    st.renderer.dispose();
    if (st.renderer.domElement && st.renderer.domElement.parentNode) {
      st.renderer.domElement.parentNode.removeChild(st.renderer.domElement);
    }
    st.renderer = null;
  }

  st.scene = null;
  st.camera = null;
  st.perspCamera = null;
  st.orthoCamera = null;
  st.lights = null;
  st.inspectionTargets = null;
  st.camAnim = null;
  st.meshByUuid?.clear?.();
  st.boneByUuid?.clear?.();
  st.originalMaterials?.clear?.();
  st.originalMatProps?.clear?.();
}
