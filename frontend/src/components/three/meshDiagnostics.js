import * as THREE from "three";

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
 * Authentic Blender 4.x Viewport Background Gradient (neutral matte charcoal grey — zero glare).
 */
export function createBlenderBackdropTexture() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(256, 230, 30, 256, 256, 360);
  grad.addColorStop(0, "#383b40");
  grad.addColorStop(0.65, "#2d3035");
  grad.addColorStop(1, "#222428");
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
          // Iconic Blender Face Orientation RED (#ef4444)
          vec3 redCol = vec3(0.94, 0.24, 0.24) * shade;
          gl_FragColor = vec4(clamp(redCol, 0.0, 1.0), uOpacity);
        } else {
          // Iconic Blender Face Orientation BLUE (#2563eb)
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
    wireGroup.add(lines);
  });

  wireMat.dispose();
  if (wireGroup.children.length === 0) return null;
  return wireGroup;
}

/**
 * Blender Edit-Mode style Non-Manifold Edge Overlay (#ff2e63 neon edges + crisp vertex dots).
 * Computes TRUE edges shared by > 2 faces via spatial hash and stores cluster centroid & radius
 * in overlayGroup.userData for interactive 3D defect camera focus.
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
 * Blender Bounds Display:
 * Dashed Orange Bounding Box + Corner Ticks + X/Y/Z Caliper Bars + Acid-Lime Pivot-to-Origin Vector.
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

  // Pivot-to-World-Origin dashed vector line when base center deviates from (0,0,0)
  const basePivot = new THREE.Vector3(center.x, box.min.y, center.z);
  if (basePivot.length() > maxDim * 0.03) {
    const pivotGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      basePivot,
    ]);
    const pivotLine = new THREE.Line(
      pivotGeo,
      new THREE.LineDashedMaterial({
        color: 0xc7ff2e,
        dashSize: maxDim * 0.035,
        gapSize: maxDim * 0.02,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      })
    );
    pivotLine.computeLineDistances();
    pivotLine.renderOrder = 28;
    helperGroup.add(pivotLine);
  }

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

/**
 * Extract real spatial camera focus targets (centroid + bounding radius) per defect category
 * so clicking any defect in the Interactive Defect Inspector or ValidationReport smoothly
 * frames the exact affected region on the loaded 3D mesh.
 */
export function extractDefectInspectionTargets(objectRoot, nonManifoldOverlay = null) {
  objectRoot.updateMatrixWorld(true);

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

  // 1. Non-Manifold spatial cluster from actual detected non-manifold edges
  const nonManifoldTarget = nonManifoldOverlay?.userData?.centroid
    ? {
        center: nonManifoldOverlay.userData.centroid.clone(),
        radius: Math.max(nonManifoldOverlay.userData.radius || modelRadius * 0.45, modelRadius * 0.25),
        found: Boolean(nonManifoldOverlay.userData.isTrueNonManifold),
      }
    : { center: modelCenter.clone(), radius: modelRadius * 0.65, found: false };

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
    BOUNDING_BOX_SCALE: scaleTarget,
    RIGGING: rigTarget,
    UV: uvTarget,
    MATERIAL: materialTarget,
    DEFAULT: { center: modelCenter.clone(), radius: modelRadius, found: true },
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
