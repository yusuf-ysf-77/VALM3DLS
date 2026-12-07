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
 * Flip triangle winding order on a BufferGeometry so gl_FrontFacing detects inverted faces.
 */
function flipGeometryWinding(geometry) {
  const index = geometry.getIndex();
  if (index) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  } else {
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      const x1 = pos.getX(i + 1);
      const y1 = pos.getY(i + 1);
      const z1 = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
      pos.setXYZ(i + 2, x1, y1, z1);
    }
    pos.needsUpdate = true;
  }
  geometry.computeVertexNormals();
  return geometry;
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
 * Authentic Blender Infinite Anti-Aliased Floor Grid + Colored X (Red) & Z (Blue) Floor Axes
 * + tiny classic Blender Orange Object Origin Dot at pivot.
 * Zero neon rings, zero glossy reflections.
 */
export function buildBlenderFloorGrid(center, boxMinY, maxDim) {
  const floorGroup = new THREE.Group();
  floorGroup.name = "VALMEDLS_BlenderFloorGrid";

  const span = Math.max(maxDim * 18.0, 24.0);
  // Pick a clean metric grid step proportional to object size (e.g. 0.5, 1.0, 2.0...)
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

        // Authentic Blender floor axis lines: X = muted crimson-red, Z = muted steel-blue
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
  gridMesh.position.set(center.x, boxMinY - Math.max(maxDim * 0.0015, 0.0015), center.z);
  gridMesh.renderOrder = 1;
  floorGroup.add(gridMesh);

  // Classic tiny Blender Orange Object Origin Dot at object base pivot
  const originGeo = new THREE.BufferGeometry();
  originGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([center.x, boxMinY, center.z], 3)
  );
  const originMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uPixelRatio: {
        value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      },
    },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 8.0 * uPixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        // Thin dark ring + iconic Blender #ff9922 orange origin center
        vec3 col = d > 0.34 ? vec3(0.08, 0.08, 0.09) : vec3(1.0, 0.62, 0.16);
        gl_FragColor = vec4(col, 0.95);
      }
    `,
  });
  const originDot = new THREE.Points(originGeo, originMat);
  originDot.renderOrder = 30;
  floorGroup.add(originDot);

  return floorGroup;
}

/**
 * Authentic Blender 4.x Solid Workbench Matte Shader (ZERO GLOSS / ZERO SPECULAR!).
 * - Pure matte neutral clay grey (#94989e) like Blender default Solid Viewport
 * - Soft 3-light studio matte diffuse + subtle screen-space Cavity ridge/valley bevel clarity
 * - Double-sided with automatic normal alignment so flipped faces NEVER look broken/hollow in Solid view
 * - Supports Blender X-Ray translucency (Alt+Z) seamlessly via uOpacity uniform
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

        // Authentic Blender Workbench matte 3-light studio diffuse (ZERO specular gloss!)
        vec3 keyDir = normalize(vec3(0.45, 0.68, 0.58));
        vec3 fillDir = normalize(vec3(-0.72, 0.25, 0.42));
        vec3 rimDir = normalize(vec3(-0.2, 0.55, -0.8));

        float fill = max(dot(n, fillDir), 0.0);
        float rim = max(dot(n, rimDir), 0.0);
        float hemi = n.y * 0.5 + 0.5;

        // Pure matte wrap diffuse (soft Blender clay — zero plastic glare)
        float wrapKey = max((dot(n, keyDir) + 0.38) / 1.38, 0.0);
        vec3 lighting = vec3(0.26, 0.27, 0.29) * mix(0.68, 1.05, hemi);
        lighting += vec3(0.62, 0.61, 0.60) * wrapKey;
        lighting += vec3(0.18, 0.20, 0.24) * fill;
        lighting += vec3(0.11, 0.12, 0.14) * rim;

        // Authentic Blender Screen-Space Cavity (brightens ridges, deepens valleys subtly)
        float curvature = clamp((dFdx(n.x) + dFdy(n.y)) * 0.42, -0.10, 0.10);

        vec3 col = uBaseColor * lighting + vec3(curvature * 0.36);
        gl_FragColor = vec4(clamp(col, 0.05, 0.90), uOpacity);
      }
    `,
  });
}

/**
 * Authentic Blender Face Orientation Overlay Shader (100% Matte, Zero Gloss):
 * - Front-facing (Valid Outward Normal): Iconic Blender Blue (#2c64f0)
 * - Back-facing (Inverted Normal): Iconic Blender Red (#e02424)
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
          // Iconic Blender Face Orientation RED (Inverted / Backface)
          vec3 redCol = vec3(0.88, 0.16, 0.17) * shade;
          gl_FragColor = vec4(clamp(redCol, 0.0, 1.0), uOpacity);
        } else {
          // Iconic Blender Face Orientation BLUE (Valid / Frontface)
          vec3 blueCol = vec3(0.18, 0.41, 0.95) * shade;
          gl_FragColor = vec4(clamp(blueCol, 0.0, 1.0), uOpacity);
        }
      }
    `,
  });
}

/**
 * Build a crisp Blender-style dark wireframe edge overlay that sits cleanly on top of Solid/Material meshes
 * (matching Blender Viewport Overlays -> Geometry -> Wireframe).
 */
export function buildBlenderWireOverlay(objectRoot) {
  const wireGroup = new THREE.Group();
  wireGroup.name = "VALMEDLS_BlenderWireOverlay";

  const wireMat = new THREE.LineBasicMaterial({
    color: 0x111316,
    transparent: true,
    opacity: 0.42,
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
 * Build detailed, clean matte industrial 3D demo models for Tahap 1 mock presets.
 * All default materials are strictly MATTE (metalness: 0, roughness: 0.9, DoubleSide) — zero gloss, zero hollow glitch!
 */
export function createDemoModelGroup(shape = "turret", hasInvertedDefect = false) {
  const group = new THREE.Group();
  group.name = `VALMEDLS_Demo_${shape}`;

  // Pure matte architectural materials (ZERO glossy shine!)
  const armorMat = new THREE.MeshLambertMaterial({
    color: 0x8e96a0,
    side: THREE.DoubleSide,
  });

  const darkFrameMat = new THREE.MeshLambertMaterial({
    color: 0x525862,
    side: THREE.DoubleSide,
  });

  const lightMat = new THREE.MeshLambertMaterial({
    color: 0xb4bac2,
    side: THREE.DoubleSide,
  });

  const accentMat = new THREE.MeshLambertMaterial({
    color: 0x9bb83c,
    side: THREE.DoubleSide,
  });

  if (shape === "pillar") {
    const plinthLow = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 0.22, 8), darkFrameMat);
    plinthLow.position.y = 0.11;
    const plinthTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.9, 0.16, 8), armorMat);
    plinthTop.position.y = 0.3;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 2.36, 8), armorMat);
    shaft.position.y = 1.56;

    for (let k = 0; k < 4; k += 1) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.28, 0.2), darkFrameMat);
      rib.position.set(Math.cos(ang) * 0.52, 1.56, Math.sin(ang) * 0.52);
      rib.rotation.y = -ang;
      group.add(rib);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.32), lightMat);
      foot.position.set(Math.cos(ang) * 0.72, 0.38, Math.sin(ang) * 0.72);
      foot.rotation.y = -ang;
      group.add(foot);
    }

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.24, 16), darkFrameMat);
    collar.position.y = 1.56;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.032, 10, 32), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.56;

    const upperNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.68, 0.18, 8), armorMat);
    upperNeck.position.y = 2.83;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.92, 0.22, 8), darkFrameMat);
    crown.position.y = 3.03;

    group.add(plinthLow, plinthTop, shaft, collar, band, upperNeck, crown);
  } else if (shape === "chassis") {
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.24, 0.42), darkFrameMat);
    pelvis.position.y = 1.02;

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.24, 12), lightMat);
    waist.position.y = 1.24;

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.54), armorMat);
    chest.position.y = 1.66;

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.14), darkFrameMat);
    chestPlate.position.set(0, 1.68, 0.28);

    const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.06), accentMat);
    chestCore.position.set(0, 1.72, 0.35);

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.28), darkFrameMat);
    backpack.position.set(0, 1.68, -0.36);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 10), lightMat);
    neck.position.y = 2.04;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.38), armorMat);
    head.position.set(0, 2.24, 0.02);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.08), accentMat);
    visor.position.set(0, 2.26, 0.21);

    group.add(pelvis, waist, chest, chestPlate, chestCore, backpack, neck, head, visor);

    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.44), armorMat);
      pauldron.position.set(side * 0.64, 1.84, 0);
      pauldron.rotation.z = side * -0.18;

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.48, 10), darkFrameMat);
      upperArm.position.set(side * 0.68, 1.5, 0);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), lightMat);
      elbow.position.set(side * 0.68, 1.24, 0.03);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.22), armorMat);
      forearm.position.set(side * 0.69, 0.98, 0.1);
      forearm.rotation.x = -0.22;

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.5, 10), armorMat);
      thigh.position.set(side * 0.25, 0.72, 0.02);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), lightMat);
      knee.position.set(side * 0.25, 0.46, 0.06);

      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.24), darkFrameMat);
      shin.position.set(side * 0.25, 0.24, -0.02);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.44), armorMat);
      boot.position.set(side * 0.25, 0.06, 0.08);

      group.add(pauldron, upperArm, elbow, forearm, thigh, knee, shin, boot);
    }
  } else {
    // Detailed Matte Mechanical Turret Assembly
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.46, 0.3, 8), darkFrameMat);
    plinth.position.y = 0.15;

    const bearingRing = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.1, 0.18, 24), lightMat);
    bearingRing.position.y = 0.39;

    for (let b = 0; b < 8; b += 1) {
      const ang = (b * Math.PI) / 4 + Math.PI / 8;
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 6), lightMat);
      bolt.position.set(Math.cos(ang) * 1.18, 0.32, Math.sin(ang) * 1.18);
      group.add(bolt);
    }

    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.78, 1.38), armorMat);
    hull.position.set(0, 0.87, -0.06);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 1.12), darkFrameMat);
    topPlate.position.set(0, 1.32, -0.1);

    const rearPack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.34), darkFrameMat);
    rearPack.position.set(0, 0.88, -0.9);

    for (let v = -1; v <= 1; v += 1) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.1), lightMat);
      fin.position.set(0, 0.88 + v * 0.14, -1.09);
      group.add(fin);
    }

    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.48, 0.38), darkFrameMat);
    mantlet.position.set(0, 0.9, 0.74);
    mantlet.userData.nonManifoldDefectMesh = true;

    for (const bx of [-0.32, 0.32]) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.58, 16), darkFrameMat);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(bx, 0.9, 1.12);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.28, 16), lightMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0.9, 1.72);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.12, 16), armorMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(bx, 0.9, 1.92);

      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.24, 8), darkFrameMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(bx, 0.9, 2.38);

      group.add(sleeve, barrel, collar, muzzle);
    }

    const leftPod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 1.06), armorMat);
    leftPod.position.set(-0.92, 0.88, -0.06);
    const leftStripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.78), accentMat);
    leftStripe.position.set(-1.07, 0.96, -0.06);

    const domeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.14, 20), lightMat);
    domeCollar.position.set(0, 1.44, -0.14);
    domeCollar.userData.nonManifoldDefectMesh = true;

    // Intentionally flipped winding when hasInvertedDefect is true — renders SOLID in Solid/Material view (like Blender!),
    // and turns vivid Blender RED when Face Orientation (Normal Terbalik) overlay is toggled ON!
    const domeGeo = new THREE.SphereGeometry(0.45, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
    if (hasInvertedDefect) {
      flipGeometryWinding(domeGeo);
    }
    const dome = new THREE.Mesh(domeGeo, armorMat.clone());
    dome.position.set(0, 1.48, -0.14);
    dome.userData.isInvertedDefectMesh = hasInvertedDefect;

    const opticLens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), accentMat);
    opticLens.rotation.x = Math.PI / 2;
    opticLens.position.set(0, 1.66, 0.26);

    const wingGeo = new THREE.BoxGeometry(0.28, 0.6, 1.06);
    if (hasInvertedDefect) {
      flipGeometryWinding(wingGeo);
    }
    const wing = new THREE.Mesh(wingGeo, armorMat.clone());
    wing.position.set(0.92, 0.88, -0.06);
    wing.userData.isInvertedDefectMesh = hasInvertedDefect;

    const wingBracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.72), darkFrameMat);
    wingBracket.position.set(0.76, 0.88, -0.06);
    wingBracket.userData.nonManifoldDefectMesh = true;

    group.add(
      plinth,
      bearingRing,
      hull,
      topPlate,
      rearPack,
      mantlet,
      leftPod,
      leftStripe,
      domeCollar,
      dome,
      opticLens,
      wing,
      wingBracket
    );
  }

  group.updateMatrixWorld(true);
  return group;
}

/**
 * Blender Edit-Mode style Non-Manifold Edge Overlay:
 * - Vivid red-orange highlighted seam edges + crisp square Blender Edit-Mode vertex dots
 * - On real uploaded meshes: computes TRUE edges shared by > 2 faces via spatial hash
 * - On demo presets: pinpoints ONLY localized tagged defect seam junctions
 */
export function buildNonManifoldOverlay(objectRoot, { forceHighlight = false, depthTest = false } = {}) {
  const segmentPositions = [];
  const uniqueVertexMap = new Map();
  const MAX_SEGMENTS = 4500;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  objectRoot.updateMatrixWorld(true);

  const pushSegment = (a, b) => {
    segmentPositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    if (uniqueVertexMap.size < 200) {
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
    const taggedMeshes = [];
    const fallbackMeshes = [];
    objectRoot.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      if (child.userData?.nonManifoldDefectMesh) taggedMeshes.push(child);
      else fallbackMeshes.push(child);
    });

    const targetMeshes = taggedMeshes.length > 0 ? taggedMeshes : fallbackMeshes.slice(0, 2);
    for (const child of targetMeshes) {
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
    color: 0xff3b30,
    transparent: true,
    opacity: 0.98,
    depthTest,
  });

  const lineSegments = new THREE.LineSegments(lineGeo, lineMat);
  lineSegments.renderOrder = 22;
  overlayGroup.add(lineSegments);

  // Sharp square Blender Edit-Mode vertex dots (clean, crisp, zero glowing halo)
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
          gl_PointSize = 4.6 * uPixelRatio;
        }
      `,
      fragmentShader: /* glsl */ `
        void main() {
          vec2 p = abs(gl_PointCoord - vec2(0.5));
          float edge = max(p.x, p.y);
          vec3 col = edge > 0.34 ? vec3(0.12, 0.02, 0.02) : vec3(1.0, 0.42, 0.24);
          gl_FragColor = vec4(col, 0.96);
        }
      `,
    });
    const nodePoints = new THREE.Points(nodeGeo, nodeMat);
    nodePoints.renderOrder = 23;
    overlayGroup.add(nodePoints);
  }

  overlayGroup.userData.segmentCount = Math.floor(segmentPositions.length / 6);
  overlayGroup.userData.isTrueNonManifold = foundAnyTrueNonManifold;
  return overlayGroup;
}

/**
 * Blender Bounds Display (Dashed Orange Bounding Box + X/Y/Z Axis Caliper Edges).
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
    opacity: 0.9,
    depthTest: false,
  });

  const dashedBox = new THREE.LineSegments(edgesGeo, dashMat);
  dashedBox.computeLineDistances();
  dashedBox.position.copy(center);
  dashedBox.renderOrder = 24;
  helperGroup.add(dashedBox);

  // Subtle corner ticks in Blender Active Orange (#ffaa33)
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

  // Color-coded X (Red), Y (Green), Z (Blue) caliper ruler bars on the front-left corner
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
    makeEdgeBar(new THREE.Vector3(box.min.x, box.min.y, box.max.z), new THREE.Vector3(box.max.x, box.min.y, box.max.z), 0xe64553),
    makeEdgeBar(new THREE.Vector3(box.min.x, box.min.y, box.max.z), new THREE.Vector3(box.min.x, box.max.y, box.max.z), 0x82c91e),
    makeEdgeBar(new THREE.Vector3(box.min.x, box.min.y, box.min.z), new THREE.Vector3(box.min.x, box.min.y, box.max.z), 0x3b82f6)
  );

  return { helper: helperGroup, size, center };
}

/**
 * Analyze a loaded Three.js Object3D to extract real mesh telemetry for Tahap 1 preview & metrics.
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
  let hasNormalMap = false;
  const materialSet = new Set();

  objectRoot.updateMatrixWorld(true);

  objectRoot.traverse((node) => {
    const name = (node.name || "").toUpperCase();
    if (name.includes("LOD0") || name.includes("LOD1") || name.includes("_LOD")) {
      hasLodChain = true;
    }

    if (node.isSkinnedMesh || node.isBone) {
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
    hasNormalMap,
    materialCount: materialSet.size,
    maxExtent: Math.max(size.x, size.y, size.z),
    dimensions: { x: size.x, y: size.y, z: size.z },
    pivotOffset: Number(bottomCenter.length().toFixed(3)),
  };
}
