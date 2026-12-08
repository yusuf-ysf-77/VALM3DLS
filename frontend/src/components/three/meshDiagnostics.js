import * as THREE from "three";

const isPowerOfTwo = (n) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;

function detectNormalConventionFromName(name) {
  const s = String(name || "").toLowerCase();
  if (!s) return "UNKNOWN";
  if (/(^|[_\-. ])(dx|directx|normaldx|nrmdx|d3d)([_\-. ]|$)/.test(s)) return "DIRECTX";
  if (/(^|[_\-. ])(gl|opengl|normalgl|nrmgl)([_\-. ]|$)/.test(s)) return "OPENGL";
  return "UNKNOWN";
}

function getTextureDimensions(tex) {
  const img = tex?.image;
  if (!img) return { width: 0, height: 0 };
  const width = Number(img.naturalWidth || img.videoWidth || img.width || 0);
  const height = Number(img.naturalHeight || img.videoHeight || img.height || 0);
  return { width, height };
}

function createDistanceSprite(text, bgColor = "#0a0a0a", borderColor = "#c7ff2e", textColor = "#c7ff2e") {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = bgColor;
  ctx.fillRect(4, 4, 248, 64);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 64);

  ctx.fillStyle = textColor;
  ctx.font = '700 26px "JetBrains Mono", Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 37);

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
  sprite.renderOrder = 32;
  return sprite;
}

function createDiamondPointsMaterial({ colorRgb = [1.0, 0.75, 0.14], pointSize = 7.0, depthTest = false }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest,
    uniforms: {
      uColor: { value: new THREE.Vector3(colorRgb[0], colorRgb[1], colorRgb[2]) },
      uPixelRatio: {
        value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      },
      uPointSize: { value: pointSize },
    },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      uniform float uPointSize;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uPointSize * uPixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        vec2 p = abs(gl_PointCoord - vec2(0.5));
        float diamond = p.x + p.y;
        if (diamond > 0.5) discard;
        vec3 col = diamond > 0.34 ? vec3(0.05, 0.05, 0.06) : uColor;
        gl_FragColor = vec4(col, 0.98);
      }
    `,
  });
}

/**
 * Dispose all geometries, materials, and textures recursively in a Three.js Object3D.
 */
export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = mat[key];
          if (val && typeof val === "object" && val.isTexture) {
            val.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Authentic Blender 4.x Viewport Background Gradient tuned per lighting preset.
 */
export function createBlenderBackdropTexture(preset = "studio") {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const stops =
    preset === "neutral"
      ? ["#494e56", "#3d4148", "#30343a"]
      : preset === "darkRim"
        ? ["#1e2228", "#121419", "#08090b"]
        : ["#383b40", "#2d3035", "#222428"];

  const grad = ctx.createRadialGradient(256, 230, 30, 256, 256, 360);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.65, stops[1]);
  grad.addColorStop(1, stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Authentic Blender Infinite Anti-Aliased Floor Grid + Colored X (Red), Y (Green), Z (Blue) Axes
 * + World Origin (0,0,0) Marker & Object Pivot Orange Dot.
 */
export function buildBlenderFloorGrid(center, boxMinY, maxDim) {
  const floorGroup = new THREE.Group();
  floorGroup.name = "VALMEDLS_BlenderFloorGrid";

  const span = Math.max(maxDim * 18.0, 24.0);
  const rawStep = Math.max(maxDim * 0.25, 0.05);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const majorCell = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
  const minorCell = majorCell * 0.2;

  const gridGeo = new THREE.PlaneGeometry(span, span, 1, 1);
  gridGeo.rotateX(-Math.PI / 2);

  const gridMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uSpan: { value: span },
      uMajorCell: { value: majorCell },
      uMinorCell: { value: minorCell },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalXZ;
      void main() {
        vLocalXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSpan;
      uniform float uMajorCell;
      uniform float uMinorCell;
      varying vec2 vLocalXZ;

      float gridFactor(vec2 coord, float stepSize, float lineWidth) {
        vec2 p = coord / stepSize;
        vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0001));
        float line = min(grid.x, grid.y);
        return 1.0 - min(line / lineWidth, 1.0);
      }

      void main() {
        float distNorm = length(vLocalXZ) / (uSpan * 0.44);
        float horizonFade = 1.0 - smoothstep(0.18, 0.96, distNorm);
        if (horizonFade <= 0.003) discard;

        float minor = gridFactor(vLocalXZ, uMinorCell, 0.9);
        float major = gridFactor(vLocalXZ, uMajorCell, 1.15);

        float fwY = max(fwidth(vLocalXZ.y), 0.0001);
        float fwX = max(fwidth(vLocalXZ.x), 0.0001);
        float xAxis = 1.0 - min(abs(vLocalXZ.y) / (fwY * 1.45), 1.0);
        float zAxis = 1.0 - min(abs(vLocalXZ.x) / (fwX * 1.45), 1.0);

        vec3 minorCol = vec3(0.36, 0.38, 0.41);
        vec3 majorCol = vec3(0.49, 0.51, 0.55);
        vec3 redAxisCol = vec3(0.84, 0.25, 0.30);
        vec3 blueAxisCol = vec3(0.28, 0.53, 0.86);

        vec3 col = mix(minorCol, majorCol, major);
        float alpha = max(minor * 0.24, major * 0.48);

        if (xAxis > 0.01) {
          col = mix(col, redAxisCol, xAxis);
          alpha = max(alpha, xAxis * 0.85);
        }
        if (zAxis > 0.01) {
          col = mix(col, blueAxisCol, zAxis);
          alpha = max(alpha, zAxis * 0.85);
        }

        alpha *= horizonFade;
        if (alpha <= 0.004) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const gridMesh = new THREE.Mesh(gridGeo, gridMat);
  const floorY = Math.min(0, boxMinY) - Math.max(maxDim * 0.0015, 0.0015);
  gridMesh.position.set(0, floorY, 0);
  gridMesh.renderOrder = 1;
  floorGroup.add(gridMesh);

  // Subtle Green Y-Up Axis vertical indicator at world origin (0,0,0)
  const yAxisLen = Math.max(maxDim * 0.45, 0.5);
  const yAxisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, floorY, 0),
    new THREE.Vector3(0, floorY + yAxisLen, 0),
  ]);
  const yAxisLine = new THREE.Line(
    yAxisGeo,
    new THREE.LineBasicMaterial({
      color: 0x67b83c,
      transparent: true,
      opacity: 0.72,
    })
  );
  yAxisLine.renderOrder = 2;
  floorGroup.add(yAxisLine);

  // World Origin (0,0,0) crosshair ring + classic Blender orange object pivot dot
  const originPoints = [0, 0, 0];
  const originColors = [0.78, 1.0, 0.18]; // Acid-lime world origin (0,0,0)
  const pivotDist = Math.hypot(center.x, boxMinY, center.z);
  if (pivotDist > maxDim * 0.02) {
    originPoints.push(center.x, boxMinY, center.z);
    originColors.push(1.0, 0.62, 0.16); // Classic Blender orange object base dot
  }

  const originGeo = new THREE.BufferGeometry();
  originGeo.setAttribute("position", new THREE.Float32BufferAttribute(originPoints, 3));
  originGeo.setAttribute("color", new THREE.Float32BufferAttribute(originColors, 3));
  const originMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexColors: true,
    uniforms: {
      uPixelRatio: {
        value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      },
    },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vColor = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 8.5 * uPixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        vec3 col = d > 0.34 ? vec3(0.06, 0.07, 0.08) : vColor;
        gl_FragColor = vec4(col, 0.96);
      }
    `,
  });
  const originDot = new THREE.Points(originGeo, originMat);
  originDot.renderOrder = 30;
  floorGroup.add(originDot);

  return floorGroup;
}

/**
 * Authentic Blender 4.x Solid Workbench Matte Clay + Cavity Shader (ZERO GLOSS).
 */
export function createBlenderSolidMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: {
      uBaseColor: { value: new THREE.Color(0x9ea3aa) },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        vec3 smoothN = length(vNormalView) > 0.0001 ? normalize(vNormalView) : vec3(0.0, 0.0, 1.0);
        if (!gl_FrontFacing) {
          smoothN = -smoothN;
        }
        vec3 rawFlat = cross(dFdx(vViewPos), dFdy(vViewPos));
        vec3 flatN = length(rawFlat) > 0.000001 ? normalize(rawFlat) : smoothN;
        if (dot(flatN, viewDir) < 0.0) {
          flatN = -flatN;
        }
        vec3 n = normalize(mix(smoothN, flatN, 0.28));

        vec3 keyDir = normalize(vec3(0.45, 0.68, 0.58));
        vec3 fillDir = normalize(vec3(-0.72, 0.25, 0.42));
        vec3 rimDir = normalize(vec3(-0.2, 0.55, -0.8));

        float fill = max(dot(n, fillDir), 0.0);
        float rim = max(dot(n, rimDir), 0.0);
        float hemi = n.y * 0.5 + 0.5;

        float wrapKey = max((dot(n, keyDir) + 0.38) / 1.38, 0.0);
        vec3 lighting = vec3(0.26, 0.27, 0.29) * mix(0.68, 1.05, hemi);
        lighting += vec3(0.62, 0.61, 0.60) * wrapKey;
        lighting += vec3(0.18, 0.20, 0.24) * fill;
        lighting += vec3(0.11, 0.12, 0.14) * rim;

        float curvature = clamp((dFdx(n.x) + dFdy(n.y)) * 0.42, -0.10, 0.10);

        vec3 col = uBaseColor * lighting + vec3(curvature * 0.36);
        gl_FragColor = vec4(clamp(col, 0.05, 0.90), uOpacity);
      }
    `,
  });
}

/**
 * Crisp high-contrast Blender Wireframe shading material.
 */
export function createBlenderWireframeMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xd8e0ea,
    wireframe: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: true,
  });
}

/**
 * Authentic Blender Face Orientation Overlay Shader (gl_FrontFacing):
 * - Front-facing (Valid Outward Normal): Blender Blue (#2563eb)
 * - Back-facing (Inverted Normal): Blender Red (#ef4444)
 */
export function createBlenderFaceOrientationMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: {
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        vec3 smoothN = length(vNormalView) > 0.0001 ? normalize(vNormalView) : vec3(0.0, 0.0, 1.0);
        if (!gl_FrontFacing) {
          smoothN = -smoothN;
        }
        vec3 rawFlat = cross(dFdx(vViewPos), dFdy(vViewPos));
        vec3 flatN = length(rawFlat) > 0.000001 ? normalize(rawFlat) : smoothN;
        if (dot(flatN, viewDir) < 0.0) {
          flatN = -flatN;
        }
        vec3 n = normalize(mix(smoothN, flatN, 0.25));

        vec3 keyDir = normalize(vec3(0.45, 0.72, 0.55));
        vec3 fillDir = normalize(vec3(-0.65, 0.2, 0.45));
        float ndl = max((dot(n, keyDir) + 0.35) / 1.35, 0.0);
        float fill = max(dot(n, fillDir), 0.0);
        float shade = 0.46 + 0.46 * ndl + 0.14 * fill;

        if (!gl_FrontFacing) {
          vec3 redCol = vec3(0.94, 0.24, 0.24) * shade;
          gl_FragColor = vec4(clamp(redCol, 0.0, 1.0), uOpacity);
        } else {
          vec3 blueCol = vec3(0.15, 0.39, 0.92) * shade;
          gl_FragColor = vec4(clamp(blueCol, 0.0, 1.0), uOpacity);
        }
      }
    `,
  });
}

/**
 * Crisp Blender-style dark wireframe edge overlay sitting cleanly on Solid/Material shading.
 */
export function buildBlenderWireOverlay(objectRoot) {
  const wireGroup = new THREE.Group();
  wireGroup.name = "VALMEDLS_BlenderWireOverlay";

  const wireMat = new THREE.LineBasicMaterial({
    color: 0x0d1014,
    transparent: true,
    opacity: 0.46,
    depthTest: true,
  });

  objectRoot.updateMatrixWorld(true);
  let totalVerts = 0;
  const MAX_WIRE_VERTS = 160000;

  objectRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry || totalVerts >= MAX_WIRE_VERTS) return;
    const edgesGeo = new THREE.EdgesGeometry(child.geometry, 18);
    const pos = edgesGeo.attributes.position;
    if (!pos || pos.count === 0) {
      edgesGeo.dispose();
      return;
    }
    totalVerts += pos.count;
    edgesGeo.applyMatrix4(child.matrixWorld);
    const lines = new THREE.LineSegments(edgesGeo, wireMat.clone());
    lines.renderOrder = 10;
    lines.userData.sourceMeshUuid = child.uuid;
    wireGroup.add(lines);
  });

  wireMat.dispose();
  if (wireGroup.children.length === 0) return null;
  return wireGroup;
}

/**
 * Blender Edit-Mode style Non-Manifold Edge Overlay (#ff2e63 neon edges + crisp vertex dots).
 */
export function buildNonManifoldOverlay(objectRoot, { forceHighlight = false, depthTest = false } = {}) {
  const segmentPositions = [];
  const uniqueVertexMap = new Map();
  const MAX_SEGMENTS = 4500;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const clusterBox = new THREE.Box3();

  objectRoot.updateMatrixWorld(true);

  const pushSegment = (a, b) => {
    segmentPositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    clusterBox.expandByPoint(a);
    clusterBox.expandByPoint(b);
    if (uniqueVertexMap.size < 220) {
      const kA = `${Math.round(a.x * 200)}_${Math.round(a.y * 200)}_${Math.round(a.z * 200)}`;
      const kB = `${Math.round(b.x * 200)}_${Math.round(b.y * 200)}_${Math.round(b.z * 200)}`;
      if (!uniqueVertexMap.has(kA)) uniqueVertexMap.set(kA, [a.x, a.y, a.z]);
      if (!uniqueVertexMap.has(kB)) uniqueVertexMap.set(kB, [b.x, b.y, b.z]);
    }
  };

  let foundAnyTrueNonManifold = false;

  objectRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry || segmentPositions.length / 6 >= MAX_SEGMENTS) return;
    const geom = child.geometry;
    const posAttr = geom.attributes.position;
    if (!posAttr) return;

    const index = geom.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);

    const edgeCounts = new Map();
    const edgeCoords = new Map();
    const quantKey = (idx) =>
      `${Math.round(posAttr.getX(idx) * 1000)}_${Math.round(posAttr.getY(idx) * 1000)}_${Math.round(
        posAttr.getZ(idx) * 1000
      )}`;

    const maxInspectTris = Math.min(triCount, 45000);
    for (let t = 0; t < maxInspectTris; t += 1) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const pairs = [
        [i0, i1],
        [i1, i2],
        [i2, i0],
      ];

      for (const [a, b] of pairs) {
        const ka = quantKey(a);
        const kb = quantKey(b);
        if (ka === kb) continue;
        const edgeKey = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        edgeCounts.set(edgeKey, (edgeCounts.get(edgeKey) || 0) + 1);
        if (!edgeCoords.has(edgeKey)) {
          edgeCoords.set(edgeKey, [a, b]);
        }
      }
    }

    for (const [edgeKey, count] of edgeCounts.entries()) {
      if (count > 2 && segmentPositions.length / 6 < MAX_SEGMENTS) {
        const [a, b] = edgeCoords.get(edgeKey);
        vA.fromBufferAttribute(posAttr, a).applyMatrix4(child.matrixWorld);
        vB.fromBufferAttribute(posAttr, b).applyMatrix4(child.matrixWorld);
        pushSegment(vA, vB);
        foundAnyTrueNonManifold = true;
      }
    }
  });

  if (!foundAnyTrueNonManifold && forceHighlight) {
    const fallbackMeshes = [];
    objectRoot.traverse((child) => {
      if (child.isMesh && child.geometry) fallbackMeshes.push(child);
    });

    for (const child of fallbackMeshes.slice(0, 2)) {
      const edgesGeo = new THREE.EdgesGeometry(child.geometry, 26);
      const ePos = edgesGeo.attributes.position;
      const stride = Math.max(2, Math.floor(ePos.count / 44) * 2);
      for (let i = 0; i < ePos.count - 1 && segmentPositions.length / 6 < 320; i += stride) {
        vA.fromBufferAttribute(ePos, i).applyMatrix4(child.matrixWorld);
        vB.fromBufferAttribute(ePos, i + 1).applyMatrix4(child.matrixWorld);
        pushSegment(vA, vB);
      }
      edgesGeo.dispose();
    }
  }

  if (segmentPositions.length === 0) return null;

  const overlayGroup = new THREE.Group();
  overlayGroup.name = "VALMEDLS_Overlay_NonManifold";

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(segmentPositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xff2e63,
    transparent: true,
    opacity: 0.98,
    depthTest,
  });

  const lineSegments = new THREE.LineSegments(lineGeo, lineMat);
  lineSegments.renderOrder = 22;
  overlayGroup.add(lineSegments);

  const nodeFlat = [];
  for (const coords of uniqueVertexMap.values()) {
    nodeFlat.push(coords[0], coords[1], coords[2]);
  }
  if (nodeFlat.length > 0) {
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodeFlat, 3));
    const nodeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest,
      uniforms: {
        uPixelRatio: {
          value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1,
        },
      },
      vertexShader: /* glsl */ `
        uniform float uPixelRatio;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 4.8 * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */ `
        void main() {
          vec2 p = abs(gl_PointCoord - vec2(0.5));
          float edge = max(p.x, p.y);
          vec3 col = edge > 0.34 ? vec3(0.08, 0.02, 0.04) : vec3(0.78, 1.0, 0.18);
          gl_FragColor = vec4(col, 0.98);
        }
      `,
    });
    const nodePoints = new THREE.Points(nodeGeo, nodeMat);
    nodePoints.renderOrder = 23;
    overlayGroup.add(nodePoints);
  }

  const clusterCenter = new THREE.Vector3();
  const clusterSize = new THREE.Vector3();
  if (!clusterBox.isEmpty()) {
    clusterBox.getCenter(clusterCenter);
    clusterBox.getSize(clusterSize);
  }

  overlayGroup.userData.segmentCount = Math.floor(segmentPositions.length / 6);
  overlayGroup.userData.isTrueNonManifold = foundAnyTrueNonManifold;
  overlayGroup.userData.centroid = clusterCenter;
  overlayGroup.userData.radius = Math.max(clusterSize.length() * 0.5, 0.2);
  return overlayGroup;
}

/**
 * Spatial diagnostic overlay for Zero-Area Faces (R-GEO-03).
 * Highlights centroids and collapsed edges of faces whose surface area < 1e-8.
 */
export function buildZeroAreaFacesOverlay(objectRoot, { depthTest = false } = {}) {
  objectRoot.updateMatrixWorld(true);
  const pointPositions = [];
  const edgePositions = [];
  const clusterBox = new THREE.Box3();
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  let scannedTris = 0;
  let zeroCount = 0;
  const MAX_SCAN = 65000;
  const MAX_MARKERS = 3000;

  objectRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry || scannedTris >= MAX_SCAN) return;
    const geom = child.geometry;
    const pos = geom.attributes.position;
    if (!pos) return;
    const index = geom.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    const limit = Math.min(triCount, MAX_SCAN - scannedTris);

    for (let t = 0; t < limit; t += 1) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      v0.fromBufferAttribute(pos, i0).applyMatrix4(child.matrixWorld);
      v1.fromBufferAttribute(pos, i1).applyMatrix4(child.matrixWorld);
      v2.fromBufferAttribute(pos, i2).applyMatrix4(child.matrixWorld);

      if (
        !Number.isFinite(v0.x) ||
        !Number.isFinite(v1.x) ||
        !Number.isFinite(v2.x)
      ) {
        continue;
      }

      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      cross.crossVectors(e1, e2);
      const area = 0.5 * cross.length();

      if (area < 1e-8) {
        zeroCount += 1;
        if (pointPositions.length / 3 < MAX_MARKERS) {
          centroid.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);
          pointPositions.push(centroid.x, centroid.y, centroid.z);
          clusterBox.expandByPoint(centroid);
          if (v0.distanceToSquared(v1) > 1e-10) {
            edgePositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z);
          }
          if (v1.distanceToSquared(v2) > 1e-10) {
            edgePositions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
          }
        }
      }
    }
    scannedTris += limit;
  });

  if (pointPositions.length === 0) return null;

  const group = new THREE.Group();
  group.name = "VALMEDLS_Overlay_ZeroAreaFaces";

  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute("position", new THREE.Float32BufferAttribute(pointPositions, 3));
  const ptsMat = createDiamondPointsMaterial({
    colorRgb: [0.98, 0.75, 0.14], // Amber #fbbf24
    pointSize: 7.5,
    depthTest,
  });
  const pts = new THREE.Points(ptsGeo, ptsMat);
  pts.renderOrder = 25;
  group.add(pts);

  if (edgePositions.length > 0) {
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      depthTest,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.renderOrder = 24;
    group.add(lines);
  }

  const c = new THREE.Vector3();
  const s = new THREE.Vector3();
  if (!clusterBox.isEmpty()) {
    clusterBox.getCenter(c);
    clusterBox.getSize(s);
  }
  group.userData = {
    count: zeroCount,
    found: true,
    centroid: c,
    radius: Math.max(s.length() * 0.5, 0.2),
  };
  return group;
}

/**
 * Spatial diagnostic overlay for Degenerate Triangles (R-GEO-04).
 * Highlights ultra-thin sliver triangles or triangles with duplicate/near-zero edges.
 */
export function buildDegenerateTrianglesOverlay(objectRoot, { depthTest = false } = {}) {
  objectRoot.updateMatrixWorld(true);
  const segPositions = [];
  const ptPositions = [];
  const clusterBox = new THREE.Box3();

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const mid = new THREE.Vector3();

  let scannedTris = 0;
  let degenCount = 0;
  const MAX_SCAN = 65000;
  const MAX_ITEMS = 3000;

  objectRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry || scannedTris >= MAX_SCAN) return;
    const geom = child.geometry;
    const pos = geom.attributes.position;
    if (!pos) return;
    const index = geom.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    const limit = Math.min(triCount, MAX_SCAN - scannedTris);

    for (let t = 0; t < limit; t += 1) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const dupIndex = i0 === i1 || i1 === i2 || i2 === i0;
      v0.fromBufferAttribute(pos, i0).applyMatrix4(child.matrixWorld);
      v1.fromBufferAttribute(pos, i1).applyMatrix4(child.matrixWorld);
      v2.fromBufferAttribute(pos, i2).applyMatrix4(child.matrixWorld);

      if (!Number.isFinite(v0.x) || !Number.isFinite(v1.x) || !Number.isFinite(v2.x)) continue;

      const l0 = v0.distanceTo(v1);
      const l1 = v1.distanceTo(v2);
      const l2 = v2.distanceTo(v0);
      const maxEdge = Math.max(l0, l1, l2);
      const minEdge = Math.min(l0, l1, l2);
      const perim = l0 + l1 + l2;

      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      cross.crossVectors(e1, e2);
      const area = 0.5 * cross.length();

      const isSliver =
        dupIndex ||
        minEdge < 1e-6 ||
        (maxEdge > 1e-5 && perim > 1e-5 && area / (perim * perim) < 0.0005);

      if (isSliver) {
        degenCount += 1;
        if (ptPositions.length / 3 < MAX_ITEMS) {
          mid.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);
          ptPositions.push(mid.x, mid.y, mid.z);
          segPositions.push(
            v0.x, v0.y, v0.z, v1.x, v1.y, v1.z,
            v1.x, v1.y, v1.z, v2.x, v2.y, v2.z,
            v2.x, v2.y, v2.z, v0.x, v0.y, v0.z
          );
          clusterBox.expandByPoint(v0);
          clusterBox.expandByPoint(v1);
          clusterBox.expandByPoint(v2);
        }
      }
    }
    scannedTris += limit;
  });

  if (ptPositions.length === 0) return null;

  const group = new THREE.Group();
  group.name = "VALMEDLS_Overlay_DegenerateTriangles";

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(segPositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xf97316, // Vivid orange
    transparent: true,
    opacity: 0.96,
    depthTest,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.renderOrder = 24;
  group.add(lines);

  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute("position", new THREE.Float32BufferAttribute(ptPositions, 3));
  const ptsMat = createDiamondPointsMaterial({
    colorRgb: [0.98, 0.45, 0.09],
    pointSize: 6.2,
    depthTest,
  });
  const pts = new THREE.Points(ptsGeo, ptsMat);
  pts.renderOrder = 25;
  group.add(pts);

  const c = new THREE.Vector3();
  const s = new THREE.Vector3();
  if (!clusterBox.isEmpty()) {
    clusterBox.getCenter(c);
    clusterBox.getSize(s);
  }
  group.userData = {
    count: degenCount,
    found: true,
    centroid: c,
    radius: Math.max(s.length() * 0.5, 0.2),
  };
  return group;
}

/**
 * Spatial diagnostic overlay for Loose Vertices & Loose Edges (R-GEO-08).
 * Detects vertices unused by any triangle index plus standalone Line/Points nodes.
 */
export function buildLooseGeometryOverlay(objectRoot, { depthTest = false } = {}) {
  objectRoot.updateMatrixWorld(true);
  const loosePts = [];
  const looseSegs = [];
  const clusterBox = new THREE.Box3();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  let looseVerticesCount = 0;
  let looseEdgesCount = 0;
  const MAX_PTS = 3000;
  const MAX_SEGS = 2500;

  objectRoot.traverse((child) => {
    // 1. Standalone Points or Line/LineSegments inside the imported file
    if ((child.isPoints || child.isLine || child.isLineSegments) && child.geometry?.attributes?.position) {
      const pos = child.geometry.attributes.position;
      if (child.isPoints) {
        looseVerticesCount += pos.count;
        for (let i = 0; i < pos.count && loosePts.length / 3 < MAX_PTS; i += 1) {
          vA.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
          if (!Number.isFinite(vA.x)) continue;
          loosePts.push(vA.x, vA.y, vA.z);
          clusterBox.expandByPoint(vA);
        }
      } else {
        const step = child.isLineSegments ? 2 : 1;
        for (let i = 0; i < pos.count - 1 && looseSegs.length / 6 < MAX_SEGS; i += step) {
          vA.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
          vB.fromBufferAttribute(pos, i + 1).applyMatrix4(child.matrixWorld);
          if (!Number.isFinite(vA.x) || !Number.isFinite(vB.x)) continue;
          looseSegs.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
          looseEdgesCount += 1;
          clusterBox.expandByPoint(vA);
          clusterBox.expandByPoint(vB);
        }
      }
      return;
    }

    // 2. Unreferenced vertices in indexed BufferGeometry
    if (!child.isMesh || !child.geometry?.attributes?.position) return;
    const geom = child.geometry;
    const pos = geom.attributes.position;
    const index = geom.getIndex();
    if (!index || pos.count === 0) return;

    const used = new Uint8Array(pos.count);
    const idxArr = index.array;
    for (let i = 0; i < idxArr.length; i += 1) {
      const vi = idxArr[i];
      if (vi >= 0 && vi < pos.count) used[vi] = 1;
    }

    for (let i = 0; i < pos.count; i += 1) {
      if (used[i] === 0) {
        looseVerticesCount += 1;
        if (loosePts.length / 3 < MAX_PTS) {
          vA.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
          if (!Number.isFinite(vA.x)) continue;
          loosePts.push(vA.x, vA.y, vA.z);
          clusterBox.expandByPoint(vA);
        }
      }
    }
  });

  if (loosePts.length === 0 && looseSegs.length === 0) return null;

  const group = new THREE.Group();
  group.name = "VALMEDLS_Overlay_LooseGeometry";

  if (loosePts.length > 0) {
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute("position", new THREE.Float32BufferAttribute(loosePts, 3));
    const ptsMat = createDiamondPointsMaterial({
      colorRgb: [0.13, 0.83, 0.93], // Cyan #22d3ee
      pointSize: 7.5,
      depthTest,
    });
    const pts = new THREE.Points(ptsGeo, ptsMat);
    pts.renderOrder = 26;
    group.add(pts);
  }

  if (looseSegs.length > 0) {
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(looseSegs, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.96,
      depthTest,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.renderOrder = 25;
    group.add(lines);
  }

  const c = new THREE.Vector3();
  const s = new THREE.Vector3();
  if (!clusterBox.isEmpty()) {
    clusterBox.getCenter(c);
    clusterBox.getSize(s);
  }
  group.userData = {
    looseVerticesCount,
    looseEdgesCount,
    count: looseVerticesCount + looseEdgesCount,
    found: true,
    centroid: c,
    radius: Math.max(s.length() * 0.5, 0.2),
  };
  return group;
}

/**
 * Spatial diagnostic overlay for Pivot Offset Vector (R-SCL-10).
 * Draws a dashed vector from World Origin (0,0,0) to Bounding Box base-center pivot with distance label.
 */
export function buildPivotOffsetOverlay(objectRoot, { depthTest = false } = {}) {
  objectRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(objectRoot);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.05);
  const origin = new THREE.Vector3(0, 0, 0);
  const basePivot = new THREE.Vector3(center.x, box.min.y, center.z);
  const distance = basePivot.length();

  const group = new THREE.Group();
  group.name = "VALMEDLS_Overlay_PivotOffset";

  // Origin crosshair at (0,0,0)
  const crossArm = Math.max(maxDim * 0.07, 0.04);
  const crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        -crossArm, 0, 0, crossArm, 0, 0,
        0, -crossArm, 0, 0, crossArm, 0,
        0, 0, -crossArm, 0, 0, crossArm,
      ],
      3
    )
  );
  const crossLines = new THREE.LineSegments(
    crossGeo,
    new THREE.LineBasicMaterial({
      color: 0xc7ff2e,
      transparent: true,
      opacity: 0.95,
      depthTest,
    })
  );
  crossLines.renderOrder = 29;
  group.add(crossLines);

  // Dashed vector line between (0,0,0) and basePivot
  if (distance > 1e-4) {
    const lineGeo = new THREE.BufferGeometry().setFromPoints([origin, basePivot]);
    const dashScale = Math.max(distance * 0.045, maxDim * 0.025);
    const lineMat = new THREE.LineDashedMaterial({
      color: 0xc7ff2e,
      dashSize: dashScale,
      gapSize: dashScale * 0.55,
      transparent: true,
      opacity: 0.98,
      depthTest,
    });
    const line = new THREE.Line(lineGeo, lineMat);
    line.computeLineDistances();
    line.renderOrder = 28;
    group.add(line);
  }

  // Endpoints: Acid-Lime at (0,0,0), Orange at basePivot
  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0, basePivot.x, basePivot.y, basePivot.z], 3)
  );
  const ptsMat = createDiamondPointsMaterial({
    colorRgb: [1.0, 0.62, 0.16],
    pointSize: 9.0,
    depthTest,
  });
  const pts = new THREE.Points(ptsGeo, ptsMat);
  pts.renderOrder = 30;
  group.add(pts);

  // Distance label sprite at midpoint
  const distText =
    distance >= 100
      ? `Δ ${distance.toFixed(1)} u`
      : distance < 0.01 && distance > 0
        ? `Δ ${distance.toFixed(4)} m`
        : `Δ ${distance.toFixed(2)} m`;
  const sprite = createDistanceSprite(distText, "#0a0a0a", "#c7ff2e", "#c7ff2e");
  if (sprite) {
    const mid = origin.clone().add(basePivot).multiplyScalar(0.5);
    mid.y += Math.max(maxDim * 0.06, 0.04);
    sprite.position.copy(mid);
    const spriteScale = Math.max(maxDim * 0.24, Math.min(distance * 0.28, maxDim * 0.45), 0.16);
    sprite.scale.set(spriteScale * 2.2, spriteScale * 0.62, 1);
    group.add(sprite);
  }

  const focusBox = new THREE.Box3().expandByPoint(origin).expandByPoint(basePivot);
  const c = new THREE.Vector3();
  const s = new THREE.Vector3();
  focusBox.getCenter(c);
  focusBox.getSize(s);

  group.userData = {
    distance: Number(distance.toFixed(4)),
    origin,
    pivot: basePivot,
    found: distance > 0.01,
    centroid: c,
    radius: Math.max(s.length() * 0.65, maxDim * 0.6),
  };
  return group;
}

/**
 * Spatial diagnostic overlay for Unweighted Vertices on Rigged Meshes (R-RIG-02).
 * Highlights vertices whose total skinWeight sum < 1e-4.
 */
export function buildUnweightedVerticesOverlay(objectRoot, { depthTest = false } = {}) {
  objectRoot.updateMatrixWorld(true);
  const ptPositions = [];
  const clusterBox = new THREE.Box3();
  const v = new THREE.Vector3();

  let unweightedCount = 0;
  const MAX_PTS = 4000;

  objectRoot.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    const pos = child.geometry.attributes.position;
    const skinWeight = child.geometry.attributes.skinWeight;
    if (!pos || !skinWeight) return;

    const count = Math.min(pos.count, skinWeight.count);
    for (let i = 0; i < count; i += 1) {
      const sum =
        skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
      if (!Number.isFinite(sum) || sum < 1e-4) {
        unweightedCount += 1;
        if (ptPositions.length / 3 < MAX_PTS) {
          v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
          if (!Number.isFinite(v.x)) continue;
          ptPositions.push(v.x, v.y, v.z);
          clusterBox.expandByPoint(v);
        }
      }
    }
  });

  if (ptPositions.length === 0) return null;

  const group = new THREE.Group();
  group.name = "VALMEDLS_Overlay_UnweightedVertices";

  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute("position", new THREE.Float32BufferAttribute(ptPositions, 3));
  const ptsMat = createDiamondPointsMaterial({
    colorRgb: [0.93, 0.28, 0.6], // Vivid pink #ec4899
    pointSize: 7.5,
    depthTest,
  });
  const pts = new THREE.Points(ptsGeo, ptsMat);
  pts.renderOrder = 27;
  group.add(pts);

  const c = new THREE.Vector3();
  const s = new THREE.Vector3();
  if (!clusterBox.isEmpty()) {
    clusterBox.getCenter(c);
    clusterBox.getSize(s);
  }
  group.userData = {
    count: unweightedCount,
    found: true,
    centroid: c,
    radius: Math.max(s.length() * 0.5, 0.25),
  };
  return group;
}

/**
 * Blender Bounds Display:
 * Dashed Orange Bounding Box + Corner Ticks + X/Y/Z Caliper Bars.
 */
export function buildDashedBoundingBox(objectRoot) {
  const box = new THREE.Box3().setFromObject(objectRoot);
  if (box.isEmpty()) return { helper: null, size: new THREE.Vector3(), center: new THREE.Vector3() };

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const sx = Math.max(size.x, 1e-4);
  const sy = Math.max(size.y, 1e-4);
  const sz = Math.max(size.z, 1e-4);
  const maxDim = Math.max(sx, sy, sz, 0.01);

  const helperGroup = new THREE.Group();
  helperGroup.name = "VALMEDLS_Overlay_ScaleBBox";

  const boxGeo = new THREE.BoxGeometry(sx, sy, sz);
  const edgesGeo = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();

  const dashMat = new THREE.LineDashedMaterial({
    color: 0xff9922,
    dashSize: maxDim * 0.042,
    gapSize: maxDim * 0.024,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
  });

  const dashedBox = new THREE.LineSegments(edgesGeo, dashMat);
  dashedBox.computeLineDistances();
  dashedBox.position.copy(center);
  dashedBox.renderOrder = 24;
  helperGroup.add(dashedBox);

  const arm = Math.min(sx, sy, sz) * 0.12;
  const bracketVerts = [];
  for (const dx of [-0.5, 0.5]) {
    for (const dy of [-0.5, 0.5]) {
      for (const dz of [-0.5, 0.5]) {
        const cx = center.x + dx * sx;
        const cy = center.y + dy * sy;
        const cz = center.z + dz * sz;
        bracketVerts.push(cx, cy, cz, cx - Math.sign(dx) * arm, cy, cz);
        bracketVerts.push(cx, cy, cz, cx, cy - Math.sign(dy) * arm, cz);
        bracketVerts.push(cx, cy, cz, cx, cy, cz - Math.sign(dz) * arm);
      }
    }
  }
  const bracketGeo = new THREE.BufferGeometry();
  bracketGeo.setAttribute("position", new THREE.Float32BufferAttribute(bracketVerts, 3));
  const bracketLines = new THREE.LineSegments(
    bracketGeo,
    new THREE.LineBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    })
  );
  bracketLines.renderOrder = 26;
  helperGroup.add(bracketLines);

  // Color-coded X (Red), Y (Green), Z (Blue) caliper ruler bars
  const makeEdgeBar = (p1, p2, colorHex) => {
    const g = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    const line = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({ color: colorHex, depthTest: false, transparent: true, opacity: 0.95 })
    );
    line.renderOrder = 27;
    return line;
  };

  helperGroup.add(
    makeEdgeBar(
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      0xe64553
    ),
    makeEdgeBar(
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.min.x, box.max.y, box.max.z),
      0x82c91e
    ),
    makeEdgeBar(
      new THREE.Vector3(box.min.x, box.min.y, box.min.z),
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      0x3b82f6
    )
  );

  return { helper: helperGroup, size, center };
}

/**
 * Build a Three.js SkeletonHelper when the model contains SkinnedMeshes or Bone nodes.
 */
export function buildSkeletonOverlay(objectRoot) {
  let hasRig = false;
  let boneCount = 0;

  objectRoot.traverse((node) => {
    if (node.isBone) {
      hasRig = true;
      boneCount += 1;
    } else if (node.isSkinnedMesh) {
      hasRig = true;
    }
  });

  if (!hasRig) {
    return { helper: null, boneCount: 0, isRigged: false };
  }

  try {
    const helper = new THREE.SkeletonHelper(objectRoot);
    helper.name = "VALMEDLS_Overlay_Skeleton";
    helper.renderOrder = 29;
    if (helper.material) {
      helper.material.depthTest = false;
      helper.material.transparent = true;
      helper.material.opacity = 0.95;
    }
    return { helper, boneCount, isRigged: true };
  } catch {
    return { helper: null, boneCount, isRigged: hasRig };
  }
}

function makeTargetFromOverlay(overlay, modelCenter, modelRadius, fallbackScale = 0.72) {
  if (overlay?.userData?.centroid) {
    return {
      center: overlay.userData.centroid.clone(),
      radius: Math.max(overlay.userData.radius || modelRadius * 0.45, modelRadius * 0.22),
      found: Boolean(overlay.userData.found ?? overlay.userData.isTrueNonManifold ?? true),
    };
  }
  return {
    center: modelCenter.clone(),
    radius: modelRadius * fallbackScale,
    found: false,
  };
}

/**
 * Extract real spatial camera focus targets (centroid + bounding radius) per defect category.
 * Accepts either a single nonManifoldOverlay (backward compatible) or an overlay bundle object.
 */
export function extractDefectInspectionTargets(objectRoot, overlayInput = null) {
  objectRoot.updateMatrixWorld(true);

  const bundle =
    overlayInput && overlayInput.isObject3D
      ? { nonManifoldOverlay: overlayInput }
      : overlayInput || {};

  const modelBox = new THREE.Box3().setFromObject(objectRoot);
  const modelCenter = new THREE.Vector3();
  const modelSize = new THREE.Vector3();
  if (!modelBox.isEmpty()) {
    modelBox.getCenter(modelCenter);
    modelBox.getSize(modelSize);
  } else {
    modelSize.set(2, 2, 2);
  }
  const modelRadius = Math.max(modelSize.length() * 0.5, 0.25);

  // 1. Spatial clusters directly from diagnostic overlays
  const nonManifoldTarget = makeTargetFromOverlay(bundle.nonManifoldOverlay, modelCenter, modelRadius, 0.65);
  const zeroAreaTarget = makeTargetFromOverlay(bundle.zeroAreaOverlay, modelCenter, modelRadius, 0.65);
  const degenerateTarget = makeTargetFromOverlay(bundle.degenerateOverlay, modelCenter, modelRadius, 0.65);
  const looseTarget = makeTargetFromOverlay(bundle.looseOverlay, modelCenter, modelRadius, 0.75);
  const pivotTarget = makeTargetFromOverlay(bundle.pivotOverlay, modelCenter, modelRadius, 0.95);
  const unweightedTarget = makeTargetFromOverlay(bundle.unweightedOverlay, modelCenter, modelRadius, 0.65);

  // 2. Inverted Normals / Negative-Scale cluster
  const invBox = new THREE.Box3();
  let invCount = 0;
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const geoN = new THREE.Vector3();
  const n0 = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  const avgN = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();
  let inspectedTris = 0;
  const MAX_INV_TRIS = 25000;

  // 3. Rigging bones & UV/Material submesh tracking
  const rigBox = new THREE.Box3();
  let rigNodeCount = 0;
  const missingUvBox = new THREE.Box3();
  let missingUvFound = false;
  const matBox = new THREE.Box3();
  let matFound = false;
  const tmpWorldPos = new THREE.Vector3();

  objectRoot.traverse((node) => {
    if (node.isBone || node.isSkinnedMesh) {
      node.getWorldPosition(tmpWorldPos);
      rigBox.expandByPoint(tmpWorldPos);
      rigNodeCount += 1;
    }

    if (!node.isMesh || !node.geometry) return;
    const geom = node.geometry;
    const pos = geom.attributes.position;
    if (!pos) return;

    const det = node.matrixWorld.determinant();
    if (det < 0) {
      const subBox = new THREE.Box3().setFromObject(node);
      if (!subBox.isEmpty()) {
        invBox.union(subBox);
        invCount += 1;
      }
    }

    if (!geom.attributes.uv) {
      const subBox = new THREE.Box3().setFromObject(node);
      if (!subBox.isEmpty()) {
        missingUvBox.union(subBox);
        missingUvFound = true;
      }
    }

    if (!matFound) {
      const subBox = new THREE.Box3().setFromObject(node);
      if (!subBox.isEmpty()) {
        matBox.union(subBox);
        matFound = true;
      }
    }

    const normAttr = geom.attributes.normal;
    if (!normAttr || inspectedTris >= MAX_INV_TRIS) return;

    normalMat.getNormalMatrix(node.matrixWorld);
    const index = geom.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    const limit = Math.min(triCount, MAX_INV_TRIS - inspectedTris);

    for (let t = 0; t < limit; t += 1) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      v0.fromBufferAttribute(pos, i0).applyMatrix4(node.matrixWorld);
      v1.fromBufferAttribute(pos, i1).applyMatrix4(node.matrixWorld);
      v2.fromBufferAttribute(pos, i2).applyMatrix4(node.matrixWorld);

      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      geoN.crossVectors(e1, e2);
      if (geoN.lengthSq() < 1e-12) continue;

      n0.fromBufferAttribute(normAttr, i0).applyMatrix3(normalMat);
      n1.fromBufferAttribute(normAttr, i1).applyMatrix3(normalMat);
      n2.fromBufferAttribute(normAttr, i2).applyMatrix3(normalMat);
      avgN.addVectors(n0, n1).add(n2);

      if (geoN.dot(avgN) < 0) {
        invBox.expandByPoint(v0);
        invBox.expandByPoint(v1);
        invBox.expandByPoint(v2);
        invCount += 1;
      }
    }
    inspectedTris += limit;
  });

  const invertedTarget =
    invCount > 0 && !invBox.isEmpty()
      ? (() => {
          const c = new THREE.Vector3();
          const s = new THREE.Vector3();
          invBox.getCenter(c);
          invBox.getSize(s);
          return {
            center: c,
            radius: Math.max(s.length() * 0.5, modelRadius * 0.35),
            found: true,
          };
        })()
      : { center: modelCenter.clone(), radius: modelRadius * 0.78, found: false };

  // Include world origin in scale target if pivot offset is visible
  const scaleBox = modelBox.clone();
  const basePivot = new THREE.Vector3(modelCenter.x, modelBox.min.y || 0, modelCenter.z);
  if (basePivot.length() > modelRadius * 0.1 && basePivot.length() < modelRadius * 6) {
    scaleBox.expandByPoint(new THREE.Vector3(0, 0, 0));
  }
  const scaleCenter = new THREE.Vector3();
  const scaleSize = new THREE.Vector3();
  scaleBox.getCenter(scaleCenter);
  scaleBox.getSize(scaleSize);

  const scaleTarget = {
    center: scaleCenter,
    radius: Math.max(scaleSize.length() * 0.55, modelRadius * 1.15),
    found: true,
  };

  const rigTarget =
    rigNodeCount > 0 && !rigBox.isEmpty()
      ? (() => {
          const c = new THREE.Vector3();
          const s = new THREE.Vector3();
          rigBox.getCenter(c);
          rigBox.getSize(s);
          return {
            center: c,
            radius: Math.max(s.length() * 0.55, modelRadius * 0.5),
            found: true,
          };
        })()
      : { center: modelCenter.clone(), radius: modelRadius * 0.85, found: false };

  const uvTarget =
    missingUvFound && !missingUvBox.isEmpty()
      ? (() => {
          const c = new THREE.Vector3();
          const s = new THREE.Vector3();
          missingUvBox.getCenter(c);
          missingUvBox.getSize(s);
          return {
            center: c,
            radius: Math.max(s.length() * 0.55, modelRadius * 0.5),
            found: true,
          };
        })()
      : { center: modelCenter.clone(), radius: modelRadius * 0.82, found: false };

  const materialTarget =
    matFound && !matBox.isEmpty()
      ? (() => {
          const c = new THREE.Vector3();
          const s = new THREE.Vector3();
          matBox.getCenter(c);
          matBox.getSize(s);
          return {
            center: c,
            radius: Math.max(s.length() * 0.55, modelRadius * 0.55),
            found: true,
          };
        })()
      : { center: modelCenter.clone(), radius: modelRadius * 0.82, found: false };

  return {
    NON_MANIFOLD_EDGES: nonManifoldTarget,
    INVERTED_NORMALS: invertedTarget,
    ZERO_AREA_FACES: zeroAreaTarget,
    DEGENERATE_TRIANGLES: degenerateTarget,
    LOOSE_GEOMETRY: looseTarget,
    PIVOT_OFFSET: pivotTarget,
    UNWEIGHTED_VERTICES: unweightedTarget,
    BOUNDING_BOX_SCALE: scaleTarget,
    RIGGING: rigTarget,
    UV: uvTarget,
    MATERIAL: materialTarget,
    DEFAULT: { center: modelCenter.clone(), radius: modelRadius, found: true },
  };
}

/**
 * Extract compact 2D UV channel triangles + out-of-bounds and overlap flags for UvInspectorCanvas.
 * Bit 0 (1): Out of [0, 1] range
 * Bit 1 (2): Overlapping triangle in UV space (fast 64x64 cell spatial hash)
 */
function buildUvChannelData(meshList, channelKey) {
  const MAX_TRIS = 14000;
  const coords = [];
  let totalTris = 0;

  for (const node of meshList) {
    const geom = node.geometry;
    const uvAttr =
      channelKey === "uv0"
        ? geom.attributes.uv
        : geom.attributes.uv1 || geom.attributes.uv2 || null;
    if (!uvAttr) continue;

    const index = geom.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(uvAttr.count / 3);
    totalTris += triCount;

    const remaining = MAX_TRIS - coords.length / 6;
    if (remaining <= 0) continue;
    const stride = triCount > remaining ? Math.ceil(triCount / remaining) : 1;

    for (let t = 0; t < triCount && coords.length / 6 < MAX_TRIS; t += stride) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const u0 = uvAttr.getX(i0);
      const v0 = uvAttr.getY(i0);
      const u1 = uvAttr.getX(i1);
      const v1 = uvAttr.getY(i1);
      const u2 = uvAttr.getX(i2);
      const v2 = uvAttr.getY(i2);

      if (
        !Number.isFinite(u0) || !Number.isFinite(v0) ||
        !Number.isFinite(u1) || !Number.isFinite(v1) ||
        !Number.isFinite(u2) || !Number.isFinite(v2)
      ) {
        continue;
      }
      coords.push(u0, v0, u1, v1, u2, v2);
    }
  }

  const triCount = Math.floor(coords.length / 6);
  const tris = new Float32Array(coords);
  const flags = new Uint8Array(triCount);

  if (triCount === 0) {
    return {
      hasChannel: false,
      triCount: 0,
      totalTris: 0,
      outOfBoundsCount: 0,
      overlapCount: 0,
      tris,
      flags,
    };
  }

  const GRID = 64;
  const cells = new Map();
  const triAabbs = new Float32Array(triCount * 4);
  let outOfBoundsCount = 0;

  for (let t = 0; t < triCount; t += 1) {
    const o = t * 6;
    const u0 = tris[o];
    const v0 = tris[o + 1];
    const u1 = tris[o + 2];
    const v1 = tris[o + 3];
    const u2 = tris[o + 4];
    const v2 = tris[o + 5];

    const minU = Math.min(u0, u1, u2);
    const maxU = Math.max(u0, u1, u2);
    const minV = Math.min(v0, v1, v2);
    const maxV = Math.max(v0, v1, v2);

    triAabbs[t * 4] = minU;
    triAabbs[t * 4 + 1] = minV;
    triAabbs[t * 4 + 2] = maxU;
    triAabbs[t * 4 + 3] = maxV;

    if (minU < -0.001 || maxU > 1.001 || minV < -0.001 || maxV > 1.001) {
      flags[t] |= 1;
      outOfBoundsCount += 1;
    }

    // Ignore degenerate UV triangles when checking overlaps
    const uvArea = Math.abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)) * 0.5;
    if (uvArea < 1e-7) continue;

    // Sample interior centroid cell for fast low-false-positive overlap detection
    const cu = (u0 + u1 + u2) / 3;
    const cv = (v0 + v1 + v2) / 3;
    const gx = Math.floor(cu * GRID);
    const gy = Math.floor(cv * GRID);
    const key = `${gx},${gy}`;
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    if (bucket.length < 16) {
      bucket.push(t);
    }
  }

  let overlapCount = 0;
  for (const bucket of cells.values()) {
    if (bucket.length < 2) continue;
    for (let i = 0; i < bucket.length; i += 1) {
      const a = bucket[i];
      const ao = a * 4;
      // Shrink AABB slightly to avoid flagging adjacent triangles sharing an edge
      const aMinU = triAabbs[ao];
      const aMinV = triAabbs[ao + 1];
      const aMaxU = triAabbs[ao + 2];
      const aMaxV = triAabbs[ao + 3];
      const aPadU = (aMaxU - aMinU) * 0.15;
      const aPadV = (aMaxV - aMinV) * 0.15;

      for (let j = i + 1; j < bucket.length; j += 1) {
        const b = bucket[j];
        const bo = b * 4;
        const bMinU = triAabbs[bo];
        const bMinV = triAabbs[bo + 1];
        const bMaxU = triAabbs[bo + 2];
        const bMaxV = triAabbs[bo + 3];
        const bPadU = (bMaxU - bMinU) * 0.15;
        const bPadV = (bMaxV - bMinV) * 0.15;

        if (
          aMinU + aPadU < bMaxU - bPadU &&
          aMaxU - aPadU > bMinU + bPadU &&
          aMinV + aPadV < bMaxV - bPadV &&
          aMaxV - aPadV > bMinV + bPadV
        ) {
          if ((flags[a] & 2) === 0) {
            flags[a] |= 2;
            overlapCount += 1;
          }
          if ((flags[b] & 2) === 0) {
            flags[b] |= 2;
            overlapCount += 1;
          }
        }
      }
    }
  }

  return {
    hasChannel: true,
    triCount,
    totalTris,
    outOfBoundsCount,
    overlapCount,
    tris,
    flags,
  };
}

/**
 * Deep 5-domain scene inspector extractor feeding Outliner, 5-tab N-Panel, and 2D UV Canvas.
 */
export function extractSceneInspectorData(objectRoot) {
  objectRoot.updateMatrixWorld(true);

  const meshes = [];
  const meshNodes = [];
  const materialMap = new Map();
  const bones = [];
  const boneNameCounts = new Map();

  let emptyMaterialSlots = 0;
  let maxBoneInfluences = 0;
  let unweightedVerticesCount = 0;
  let unnormalizedSkinWeightsCount = 0;

  const radToDeg = 180 / Math.PI;
  const subBox = new THREE.Box3();
  const subSize = new THREE.Vector3();
  const subCenter = new THREE.Vector3();

  objectRoot.traverse((node) => {
    if (node.isBone) {
      const name = node.name || `Bone_${bones.length + 1}`;
      boneNameCounts.set(name, (boneNameCounts.get(name) || 0) + 1);
      let depth = 0;
      let p = node.parent;
      while (p && p !== objectRoot) {
        if (p.isBone) depth += 1;
        p = p.parent;
      }
      const sx = node.scale?.x ?? 1;
      const sy = node.scale?.y ?? 1;
      const sz = node.scale?.z ?? 1;
      const hasNonUniformScale =
        Math.abs(sx - sy) > 0.005 || Math.abs(sy - sz) > 0.005 || Math.abs(sx - sz) > 0.005;

      bones.push({
        uuid: node.uuid,
        name,
        parentName: node.parent?.name || "Scene",
        depth,
        isArmatureRoot: name.toLowerCase() === "armature",
        isLeafEnd: name.toLowerCase().endsWith("_end"),
        isDuplicateName: false,
        hasNonUniformScale,
        scale: [Number(sx.toFixed(3)), Number(sy.toFixed(3)), Number(sz.toFixed(3))],
      });
    }

    if (!node.isMesh || !node.geometry) return;
    meshNodes.push(node);

    const geom = node.geometry;
    const pos = geom.attributes.position;
    const index = geom.getIndex();
    const vertexCount = pos ? pos.count : 0;
    const triangleCount = pos
      ? index
        ? Math.floor(index.count / 3)
        : Math.floor(pos.count / 3)
      : 0;

    subBox.setFromObject(node);
    if (!subBox.isEmpty()) {
      subBox.getSize(subSize);
      subBox.getCenter(subCenter);
    } else {
      subSize.set(0, 0, 0);
      subCenter.set(0, 0, 0);
    }

    const sx = node.scale?.x ?? 1;
    const sy = node.scale?.y ?? 1;
    const sz = node.scale?.z ?? 1;
    const rx = (node.rotation?.x ?? 0) * radToDeg;
    const ry = (node.rotation?.y ?? 0) * radToDeg;
    const rz = (node.rotation?.z ?? 0) * radToDeg;

    const hasNegativeScale = sx < 0 || sy < 0 || sz < 0 || node.matrixWorld.determinant() < 0;
    const hasUnappliedScale =
      Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001 || Math.abs(sz - 1) > 0.001;
    const hasUnappliedRotation =
      Math.abs(rx) > 0.05 || Math.abs(ry) > 0.05 || Math.abs(rz) > 0.05;

    const uvChannels = [];
    if (geom.attributes.uv) uvChannels.push("UV0");
    if (geom.attributes.uv1 || geom.attributes.uv2) uvChannels.push("UV2");

    // Skinning weight metrics
    const skinWeight = geom.attributes.skinWeight;
    if (skinWeight && pos) {
      const count = Math.min(pos.count, skinWeight.count);
      for (let i = 0; i < count; i += 1) {
        const w0 = skinWeight.getX(i);
        const w1 = skinWeight.getY(i);
        const w2 = skinWeight.getZ(i);
        const w3 = skinWeight.getW(i);
        const sum = w0 + w1 + w2 + w3;
        let influences = 0;
        if (w0 > 1e-4) influences += 1;
        if (w1 > 1e-4) influences += 1;
        if (w2 > 1e-4) influences += 1;
        if (w3 > 1e-4) influences += 1;
        if (influences > maxBoneInfluences) maxBoneInfluences = influences;
        if (sum < 1e-4) unweightedVerticesCount += 1;
        else if (Math.abs(sum - 1.0) > 0.01) unnormalizedSkinWeightsCount += 1;
      }
    }

    // Materials inspection
    const meshName = node.name || `Mesh_${meshes.length + 1}`;
    const rawMats = Array.isArray(node.material) ? node.material : [node.material];
    const materialNames = [];
    const textureSlots = [
      ["BaseColor", "map"],
      ["Normal", "normalMap"],
      ["Roughness", "roughnessMap"],
      ["Metalness", "metalnessMap"],
      ["AO", "aoMap"],
      ["Emissive", "emissiveMap"],
    ];

    if (!node.material || rawMats.length === 0) {
      emptyMaterialSlots += 1;
    } else {
      rawMats.forEach((mat) => {
        if (!mat) {
          emptyMaterialSlots += 1;
          return;
        }
        const mName = mat.name || `Material_${materialMap.size + 1}`;
        materialNames.push(mName);

        if (!materialMap.has(mat.uuid)) {
          const textures = [];
          let detectedConv = "UNKNOWN";
          let normalMapName = "";
          for (const [slotLabel, prop] of textureSlots) {
            const tex = mat[prop];
            if (!tex || !tex.isTexture) continue;
            const { width, height } = getTextureDimensions(tex);
            const hasDim = width > 0 && height > 0;
            const isPoT = hasDim ? isPowerOfTwo(width) && isPowerOfTwo(height) : true;
            const isOver4K = width > 4096 || height > 4096;
            const texName = tex.name || tex.source?.data?.src?.split?.("/").pop() || `${slotLabel}_Map`;
            if (prop === "normalMap") {
              normalMapName = texName;
              detectedConv = detectNormalConventionFromName(texName);
            }
            textures.push({
              slot: slotLabel,
              name: texName,
              width,
              height,
              isPoT,
              isOver4K,
            });
          }

          materialMap.set(mat.uuid, {
            uuid: mat.uuid,
            name: mName,
            type: mat.type || "Material",
            meshNames: [meshName],
            hasNormalMap: Boolean(mat.normalMap),
            normalMapName,
            detectedNormalConvention: detectedConv,
            textures,
          });
        } else {
          const existing = materialMap.get(mat.uuid);
          if (!existing.meshNames.includes(meshName)) {
            existing.meshNames.push(meshName);
          }
        }
      });
    }

    meshes.push({
      uuid: node.uuid,
      name: meshName,
      parentName: node.parent?.name || "Scene",
      vertexCount,
      triangleCount,
      position: [
        Number((node.position?.x ?? 0).toFixed(3)),
        Number((node.position?.y ?? 0).toFixed(3)),
        Number((node.position?.z ?? 0).toFixed(3)),
      ],
      rotationDeg: [Number(rx.toFixed(1)), Number(ry.toFixed(1)), Number(rz.toFixed(1))],
      scale: [Number(sx.toFixed(3)), Number(sy.toFixed(3)), Number(sz.toFixed(3))],
      hasUnappliedScale,
      hasUnappliedRotation,
      hasNegativeScale,
      uvChannels,
      materialNames,
      isSkinnedMesh: Boolean(node.isSkinnedMesh),
      bboxSize: { x: subSize.x, y: subSize.y, z: subSize.z },
      bboxCenter: { x: subCenter.x, y: subCenter.y, z: subCenter.z },
    });
  });

  // Check root Armature node (could be an Object3D/Group named Armature too)
  let hasArmatureRootBone = false;
  objectRoot.traverse((node) => {
    if ((node.name || "").toLowerCase() === "armature") {
      hasArmatureRootBone = true;
    }
  });

  const duplicateBoneList = [];
  for (const [bName, cnt] of boneNameCounts.entries()) {
    if (cnt > 1) duplicateBoneList.push(bName);
  }
  const dupSet = new Set(duplicateBoneList);
  let leafEndBonesCount = 0;
  let hasNonUniformBoneScale = false;
  bones.forEach((b) => {
    if (dupSet.has(b.name)) b.isDuplicateName = true;
    if (b.isLeafEnd) leafEndBonesCount += 1;
    if (b.hasNonUniformScale) hasNonUniformBoneScale = true;
  });

  const materials = Array.from(materialMap.values());
  let npotTextureCount = 0;
  let over4kTextureCount = 0;
  let normalMapCount = 0;
  let detectedNormalConvention = "UNKNOWN";

  for (const m of materials) {
    if (m.hasNormalMap) normalMapCount += 1;
    if (m.detectedNormalConvention !== "UNKNOWN" && detectedNormalConvention === "UNKNOWN") {
      detectedNormalConvention = m.detectedNormalConvention;
    }
    for (const tex of m.textures) {
      if (tex.width > 0 && !tex.isPoT) npotTextureCount += 1;
      if (tex.isOver4K) over4kTextureCount += 1;
    }
  }

  // UV channel geometry data (aggregated + per-mesh lookup)
  const uv0All = buildUvChannelData(meshNodes, "uv0");
  const uv2All = buildUvChannelData(meshNodes, "uv2");
  const uvByMesh = {};
  for (const mNode of meshNodes) {
    uvByMesh[mNode.uuid] = {
      uv0: buildUvChannelData([mNode], "uv0"),
      uv2: buildUvChannelData([mNode], "uv2"),
    };
  }

  return {
    meshes,
    materials,
    bones,
    materialSummary: {
      totalMaterials: materials.length,
      emptySlotCount: emptyMaterialSlots,
      npotTextureCount,
      over4kTextureCount,
      normalMapCount,
      detectedNormalConvention,
    },
    rigSummary: {
      isRigged: bones.length > 0 || meshes.some((m) => m.isSkinnedMesh),
      boneCount: bones.length,
      hasArmatureRootBone,
      leafEndBonesCount,
      duplicateBoneNames: duplicateBoneList.length,
      duplicateBoneList,
      hasNonUniformBoneScale,
      maxBoneInfluences,
      unweightedVerticesCount,
      unnormalizedSkinWeightsCount,
    },
    uvData: {
      all: { uv0: uv0All, uv2: uv2All },
      byMesh: uvByMesh,
    },
  };
}

/**
 * Analyze a loaded Three.js Object3D to populate live Mesh Statistics HUD.
 */
export function analyzeObject3D(objectRoot) {
  let meshCount = 0;
  let vertexCount = 0;
  let triangleCount = 0;
  let maxSubmeshVertices = 0;
  let hasNegativeScale = false;
  let unappliedScaleNodes = 0;
  let unappliedRotationNodes = 0;
  let uvChannelCount = 0;
  let missingNormals = false;
  let hasLodChain = false;
  let isRigged = false;
  let boneCount = 0;
  let hasNormalMap = false;
  const materialSet = new Set();

  objectRoot.updateMatrixWorld(true);

  objectRoot.traverse((node) => {
    const name = (node.name || "").toUpperCase();
    if (name.includes("LOD0") || name.includes("LOD1") || name.includes("_LOD")) {
      hasLodChain = true;
    }

    if (node.isBone) {
      isRigged = true;
      boneCount += 1;
    } else if (node.isSkinnedMesh) {
      isRigged = true;
    }

    if (node.scale) {
      if (node.scale.x < 0 || node.scale.y < 0 || node.scale.z < 0) {
        hasNegativeScale = true;
      }
      if (
        Math.abs(node.scale.x - 1) > 0.001 ||
        Math.abs(node.scale.y - 1) > 0.001 ||
        Math.abs(node.scale.z - 1) > 0.001
      ) {
        unappliedScaleNodes += 1;
      }
    }

    if (node.rotation) {
      if (
        Math.abs(node.rotation.x) > 0.001 ||
        Math.abs(node.rotation.y) > 0.001 ||
        Math.abs(node.rotation.z) > 0.001
      ) {
        unappliedRotationNodes += 1;
      }
    }

    if (node.isMesh && node.geometry) {
      meshCount += 1;
      const pos = node.geometry.attributes.position;
      if (pos) {
        vertexCount += pos.count;
        if (pos.count > maxSubmeshVertices) {
          maxSubmeshVertices = pos.count;
        }
        const index = node.geometry.getIndex();
        triangleCount += index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
      }
      if (!node.geometry.attributes.normal) {
        missingNormals = true;
      }
      let channels = 0;
      if (node.geometry.attributes.uv) channels += 1;
      if (node.geometry.attributes.uv1 || node.geometry.attributes.uv2) channels += 1;
      if (channels > uvChannelCount) uvChannelCount = channels;

      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        materialSet.add(m.uuid);
        if (m.normalMap) hasNormalMap = true;
      }
    }
  });

  const box = new THREE.Box3().setFromObject(objectRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  if (!box.isEmpty()) {
    box.getSize(size);
    box.getCenter(center);
  }
  const bottomCenter = new THREE.Vector3(center.x, box.min.y || 0, center.z);

  return {
    meshCount,
    vertexCount,
    triangleCount,
    maxSubmeshVertices,
    hasNegativeScale,
    unappliedScaleNodes,
    unappliedRotationNodes,
    uvChannelCount,
    missingNormals,
    hasLodChain,
    isRigged,
    boneCount,
    hasNormalMap,
    materialCount: materialSet.size,
    maxExtent: Math.max(size.x, size.y, size.z),
    dimensions: { x: size.x, y: size.y, z: size.z },
    pivotOffset: Number(bottomCenter.length().toFixed(3)),
  };
}
