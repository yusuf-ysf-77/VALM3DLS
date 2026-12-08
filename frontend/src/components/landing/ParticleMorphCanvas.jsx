"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import gsap from "gsap";
import {
  PARTICLE_VERTEX_SHADER,
  PARTICLE_FRAGMENT_SHADER,
  STAR_VERTEX_SHADER,
  STAR_FRAGMENT_SHADER,
} from "./particleShaders";

// Airy, larger luminous stardust (16K) + larger outer-shell white starfield (7.2K) strictly outside central sphere
const PARTICLE_COUNT = 16000;
const STAR_COUNT = 7200;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Luminous Monochrome Yellow / Electric Acid-Lime 3D Palette (NO rainbow / NO blue)
const PAL = {
  deepGold: [0.48, 0.44, 0.03],
  richYellow: [0.84, 0.82, 0.07],
  acidYellow: [0.78, 1.0, 0.18],
  solarYellow: [1.0, 0.92, 0.16],
  brightLemon: [1.0, 0.98, 0.48],
  warmHighlight: [1.0, 1.0, 0.78],
};

function lerpRGB(a, b, t) {
  const k = Math.min(1, Math.max(0, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function writeRGB(arr, i3, rgb, rand, jitter = 0.04) {
  arr[i3] = Math.min(1, Math.max(0, rgb[0] + (rand() - 0.5) * jitter));
  arr[i3 + 1] = Math.min(1, Math.max(0, rgb[1] + (rand() - 0.5) * jitter));
  arr[i3 + 2] = Math.min(1, Math.max(0, rgb[2] + (rand() - 0.5) * jitter));
}

/**
 * Sample N fine stardust points off an array of Three.js meshes with real 3D normal lighting.
 */
function sampleSculpture(parts, targetPos, targetCol, rand) {
  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  const samplers = parts.map((p) => {
    const geom = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone();
    if (p.matrix) geom.applyMatrix4(p.matrix);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom);
    const sampler = new MeshSurfaceSampler(mesh).build();
    return { sampler, geom, style: p.style, weight: p.weight / totalWeight };
  });

  // Key directional light from upper-front-left (creates unmistakable 3D volume like contoh_web.mp4)
  const lightDir = new THREE.Vector3(-0.45, 0.65, 0.72).normalize();
  const tempPos = new THREE.Vector3();
  const tempNorm = new THREE.Vector3();

  let offset = 0;
  for (let pIdx = 0; pIdx < samplers.length; pIdx += 1) {
    const item = samplers[pIdx];
    const count =
      pIdx === samplers.length - 1
        ? PARTICLE_COUNT - offset
        : Math.round(PARTICLE_COUNT * item.weight);

    for (let k = 0; k < count && offset < PARTICLE_COUNT; k += 1) {
      const i3 = offset * 3;
      item.sampler.sample(tempPos, tempNorm);

      // 11% floating outer stardust aura around the sculpted mesh silhouette
      const isAura = rand() < 0.11;
      const scatter = isAura ? 0.08 + rand() * 0.24 : (rand() - 0.5) * 0.026;
      targetPos[i3] = tempPos.x + tempNorm.x * scatter + (rand() - 0.5) * (isAura ? 0.14 : 0.011);
      targetPos[i3 + 1] =
        tempPos.y + tempNorm.y * scatter + (rand() - 0.5) * (isAura ? 0.14 : 0.011);
      targetPos[i3 + 2] =
        tempPos.z + tempNorm.z * scatter + (rand() - 0.5) * (isAura ? 0.14 : 0.011);

      const ndl = Math.max(0, Math.min(1, tempNorm.dot(lightDir) * 0.5 + 0.5));
      const rim = Math.pow(1.0 - Math.abs(tempNorm.z), 1.6);

      let rgb;
      if (item.style === "gold") {
        rgb =
          ndl > 0.68
            ? lerpRGB(PAL.solarYellow, PAL.brightLemon, (ndl - 0.68) / 0.32)
            : lerpRGB(PAL.deepGold, PAL.solarYellow, ndl / 0.68);
        if (rim > 0.65 && rand() < 0.38) rgb = lerpRGB(rgb, PAL.warmHighlight, 0.45);
      } else if (item.style === "blue") {
        rgb =
          ndl > 0.66
            ? lerpRGB(PAL.acidYellow, PAL.brightLemon, (ndl - 0.66) / 0.34)
            : lerpRGB(PAL.deepGold, PAL.acidYellow, ndl / 0.66);
      } else if (item.style === "white") {
        rgb =
          ndl > 0.55
            ? lerpRGB(PAL.brightLemon, PAL.warmHighlight, (ndl - 0.55) / 0.45)
            : lerpRGB(PAL.acidYellow, PAL.brightLemon, ndl / 0.55);
      } else {
        if (ndl > 0.64) {
          rgb = lerpRGB(PAL.solarYellow, PAL.brightLemon, (ndl - 0.64) / 0.36);
        } else if (ndl > 0.34) {
          rgb = lerpRGB(PAL.richYellow, PAL.acidYellow, (ndl - 0.34) / 0.3);
        } else {
          rgb = lerpRGB(PAL.deepGold, PAL.richYellow, ndl / 0.34);
        }
      }

      if (isAura && rand() < 0.32) {
        rgb = lerpRGB(rgb, PAL.brightLemon, 0.45);
      }

      writeRGB(targetCol, i3, rgb, rand, 0.05);
      offset += 1;
    }

    item.geom.dispose();
  }

  parts.forEach((p) => p.geometry.dispose());
}

function makeMat(rx, ry, rz, tx = 0, ty = 0, tz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(tx, ty, tz), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

/**
 * Build 5 Volumetric, Normal-Lit VALMEDLS 3D Stardust Sculptures:
 * 0) Hero: Sculpted 3D Torus-Knot + Golden Core + Orbital Calibration Ring
 * 1) 4 Rute: Interlocking Blue × Gold 3D Cross-Software Bridge
 * 2) 5 Domain: Massive Volumetric Cosmic Nebula Sphere + Twin Orbital Rings
 * 3) 65 Rules: Dramatic Swirling 3-Arm Galaxy Vortex Ring
 * 4) Penutup: Sculpted 3D Precision Polyhedral Emblem + Golden Core & Halo
 */
function buildFiveStardustSculptures() {
  const rand = mulberry32(2413080);

  const pos0 = new Float32Array(PARTICLE_COUNT * 3);
  const pos1 = new Float32Array(PARTICLE_COUNT * 3);
  const pos2 = new Float32Array(PARTICLE_COUNT * 3);
  const pos3 = new Float32Array(PARTICLE_COUNT * 3);
  const pos4 = new Float32Array(PARTICLE_COUNT * 3);
  const nebulaPos = new Float32Array(PARTICLE_COUNT * 3);

  const col0 = new Float32Array(PARTICLE_COUNT * 3);
  const col1 = new Float32Array(PARTICLE_COUNT * 3);
  const col2 = new Float32Array(PARTICLE_COUNT * 3);
  const col3 = new Float32Array(PARTICLE_COUNT * 3);
  const col4 = new Float32Array(PARTICLE_COUNT * 3);

  const seeds = new Float32Array(PARTICLE_COUNT);
  const sizes = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    const i3 = i * 3;
    const s = rand();
    seeds[i] = s;
    sizes[i] = 0.68 + rand() * 1.02;

    // Wide full-screen swirling cosmic nebula shatter target for transitions
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 12.2;
    nebulaPos[i3] = Math.cos(ang) * rad * 1.25;
    nebulaPos[i3 + 1] = Math.sin(ang) * rad * 0.85;
    nebulaPos[i3 + 2] = (rand() - 0.55) * 9.5;
  }

  // STAGE 0 (Hero): Upright Symmetrical 3D Torus-Knot + Golden Core + Level Calibration Ring
  sampleSculpture(
    [
      {
        geometry: new THREE.TorusKnotGeometry(1.38, 0.36, 128, 28, 2, 3),
        matrix: makeMat(0, 0, 0, 0, 0, 0),
        weight: 0.56,
        style: "dual",
      },
      {
        geometry: new THREE.IcosahedronGeometry(0.76, 3),
        matrix: makeMat(0, 0, 0, 0, 0, 0),
        weight: 0.2,
        style: "gold",
      },
      {
        geometry: new THREE.TorusGeometry(2.38, 0.13, 18, 96),
        matrix: makeMat(Math.PI * 0.44, 0, 0, 0, 0, 0),
        weight: 0.24,
        style: "blue",
      },
    ],
    pos0,
    col0,
    rand
  );

  // STAGE 1 (4 Rute): Sculpted 3D Harmonic Wave / Gelombang 3D (Contour Ribbons + Crest Spray)
  {
    const waveLightDir = new THREE.Vector3(-0.35, 0.78, 0.52).normalize();
    const waveNorm = new THREE.Vector3();
    const ribbonCount = 38;
    const ribbonParticles = Math.floor(PARTICLE_COUNT * 0.82);
    const tiltCos = Math.cos(0.56);
    const tiltSin = Math.sin(0.56);

    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const i3 = i * 3;
      let wx;
      let wz;
      let isSpray = false;

      if (i < ribbonParticles) {
        // 38 sweeping horizontal 3D wave contour strands spanning X & Z
        const rIdx = i % ribbonCount;
        const along = (Math.floor(i / ribbonCount) + rand() * 0.85) / (ribbonParticles / ribbonCount);
        wx = (along - 0.5) * 6.5;
        wz = (rIdx / (ribbonCount - 1) - 0.5) * 4.3 + (rand() - 0.5) * 0.025;
      } else {
        // Continuous volumetric wave mesh fill + luminous crest aura spray
        wx = (rand() - 0.5) * 6.6;
        wz = (rand() - 0.5) * 4.4;
        isSpray = rand() < 0.35;
      }

      // Smooth multi-frequency 3D ocean/signal wave elevation + analytical surface normal
      const phaseA = wx * 1.45 + wz * 0.55;
      const phaseB = wz * 1.85 - wx * 0.42;
      const phaseC = (wx - wz) * 2.45;
      let wy =
        Math.sin(phaseA) * 0.62 +
        Math.cos(phaseB) * 0.34 +
        Math.sin(phaseC) * 0.14;

      // Taper gently near outer edges so the 3D wave floats organically in space
      const edgeFade = Math.max(0.28, 1.0 - Math.pow(wx / 3.85, 2) * 0.42 - Math.pow(wz / 2.75, 2) * 0.35);
      wy *= edgeFade;

      if (isSpray) {
        wy += 0.08 + rand() * 0.24;
      } else {
        wy += (rand() - 0.5) * 0.02;
      }

      const dhdx =
        (Math.cos(phaseA) * 0.62 * 1.45 +
          Math.sin(phaseB) * 0.34 * 0.42 +
          Math.cos(phaseC) * 0.14 * 2.45) *
        edgeFade;
      const dhdz =
        (Math.cos(phaseA) * 0.62 * 0.55 -
          Math.sin(phaseB) * 0.34 * 1.85 -
          Math.cos(phaseC) * 0.14 * 2.45) *
        edgeFade;
      waveNorm.set(-dhdx, 1.0, -dhdz).normalize();

      // Tilt wave forward (~32°) so 3D crests, troughs, and wave ribbons read dramatically from front camera
      const rx = wx;
      const ry = wy * tiltCos - wz * tiltSin;
      const rz = wy * tiltSin + wz * tiltCos - 0.15;

      pos1[i3] = rx;
      pos1[i3 + 1] = ry;
      pos1[i3 + 2] = rz;

      const ndl = Math.max(0, Math.min(1, waveNorm.dot(waveLightDir) * 0.5 + 0.5));
      const hNorm = Math.max(0, Math.min(1, (wy + 0.9) / 1.8));
      const shade = hNorm * 0.62 + ndl * 0.38;

      let rgb;
      if (shade > 0.72) {
        rgb = lerpRGB(PAL.acidYellow, PAL.brightLemon, (shade - 0.72) / 0.28);
      } else if (shade > 0.42) {
        rgb = lerpRGB(PAL.solarYellow, PAL.acidYellow, (shade - 0.42) / 0.3);
      } else {
        rgb = lerpRGB(PAL.deepGold, PAL.richYellow, shade / 0.42);
      }

      if (isSpray && rand() < 0.5) {
        rgb = lerpRGB(rgb, PAL.warmHighlight, 0.45);
      }

      writeRGB(col1, i3, rgb, rand, 0.05);
    }
  }

  // STAGE 2 (5 Domain): Symmetrical Volumetric Cosmic Nebula Sphere + Orthogonal Orbital Rings
  sampleSculpture(
    [
      {
        geometry: new THREE.SphereGeometry(2.25, 48, 36),
        matrix: makeMat(0, 0, 0, 0, 0, -0.3),
        weight: 0.64,
        style: "dual",
      },
      {
        geometry: new THREE.TorusGeometry(2.75, 0.22, 18, 96),
        matrix: makeMat(Math.PI * 0.45, 0, 0, 0, 0, -0.3),
        weight: 0.2,
        style: "gold",
      },
      {
        geometry: new THREE.TorusGeometry(2.55, 0.16, 18, 96),
        matrix: makeMat(0, Math.PI / 2, 0, 0, 0, -0.3),
        weight: 0.16,
        style: "blue",
      },
    ],
    pos2,
    col2,
    rand
  );

  // STAGE 3 (65 Rules): Centered Symmetrical 3-Arm Galaxy Vortex Ring
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    const i3 = i * 3;
    const armCount = 3;
    const arm = i % armCount;
    const t = Math.pow(rand(), 0.72);
    const r = 0.85 + t * 2.55 + (rand() - 0.5) * 0.42;
    const ang = (arm * Math.PI * 2) / armCount + t * 4.4 + (rand() - 0.5) * (0.35 + t * 0.32);
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    const z = (rand() - 0.5) * (0.55 + t * 0.35) - 0.3;

    pos3[i3] = x;
    pos3[i3 + 1] = y;
    pos3[i3 + 2] = z;

    const rgb =
      arm === 0
        ? lerpRGB(PAL.brightLemon, PAL.solarYellow, t)
        : arm === 1
          ? lerpRGB(PAL.acidYellow, PAL.richYellow, t)
          : lerpRGB(PAL.solarYellow, PAL.deepGold, t);
    writeRGB(col3, i3, rgb, rand, 0.06);
  }

  // STAGE 4 (Penutup): Upright Symmetrical 3D Polyhedral Emblem + Golden Core & Orthogonal Halos
  sampleSculpture(
    [
      {
        geometry: new THREE.DodecahedronGeometry(1.55, 1),
        matrix: makeMat(0, 0, 0, 0, 0, 0),
        weight: 0.52,
        style: "dual",
      },
      {
        geometry: new THREE.OctahedronGeometry(0.92, 1),
        matrix: makeMat(0, 0, 0, 0, 0, 0),
        weight: 0.22,
        style: "gold",
      },
      {
        geometry: new THREE.TorusGeometry(2.35, 0.11, 16, 84),
        matrix: makeMat(0, 0, 0, 0, 0, 0),
        weight: 0.14,
        style: "blue",
      },
      {
        geometry: new THREE.TorusGeometry(2.35, 0.11, 16, 84),
        matrix: makeMat(0, Math.PI / 2, 0, 0, 0, 0),
        weight: 0.12,
        style: "white",
      },
    ],
    pos4,
    col4,
    rand
  );

  return {
    pos0,
    pos1,
    pos2,
    pos3,
    pos4,
    nebulaPos,
    col0,
    col1,
    col2,
    col3,
    col4,
    seeds,
    sizes,
  };
}

export default function ParticleMorphCanvas({ scrollProgressRef, scrollContainerRef }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === "undefined") return undefined;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x030408, 1);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      100
    );
    camera.position.set(0, 0, 6.2);

    // 1. Primary 38,000 Fine Normal-Lit Volumetric Stardust Sculpture
    const buffers = buildFiveStardustSculptures();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(buffers.pos0, 3));
    geometry.setAttribute("aPos1", new THREE.BufferAttribute(buffers.pos1, 3));
    geometry.setAttribute("aPos2", new THREE.BufferAttribute(buffers.pos2, 3));
    geometry.setAttribute("aPos3", new THREE.BufferAttribute(buffers.pos3, 3));
    geometry.setAttribute("aPos4", new THREE.BufferAttribute(buffers.pos4, 3));
    geometry.setAttribute("aNebulaPos", new THREE.BufferAttribute(buffers.nebulaPos, 3));
    geometry.setAttribute("aCol0", new THREE.BufferAttribute(buffers.col0, 3));
    geometry.setAttribute("aCol1", new THREE.BufferAttribute(buffers.col1, 3));
    geometry.setAttribute("aCol2", new THREE.BufferAttribute(buffers.col2, 3));
    geometry.setAttribute("aCol3", new THREE.BufferAttribute(buffers.col3, 3));
    geometry.setAttribute("aCol4", new THREE.BufferAttribute(buffers.col4, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(buffers.seeds, 1));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(buffers.sizes, 1));

    const sharedAspect = window.innerWidth / Math.max(1, window.innerHeight);

    const clickUniformVecs = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0.58));

    const uniforms = {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntro: { value: prefersReduced ? 1.0 : 0.0 },
      uIntroPulse: { value: 0.0 },
      uPixelRatio: { value: pixelRatio },
      uAspect: { value: sharedAspect },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uMouseVel: { value: new THREE.Vector2(0, 0) },
      uMouseActive: { value: 0 },
      uJellyEnergy: { value: 0 },
      uClicks: { value: clickUniformVecs },
      uReducedMotion: { value: prefersReduced ? 1.0 : 0.0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // 2. Vast Outer-Shell White Starfield (7,200 stars strictly OUTSIDE central 3D sphere: r = 5.6..34.0)
    const starRand = mulberry32(77319);
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starSeeds = new Float32Array(STAR_COUNT);
    const starSizes = new Float32Array(STAR_COUNT);
    const starDrifts = new Float32Array(STAR_COUNT * 3);

    for (let i = 0; i < STAR_COUNT; i += 1) {
      const theta = starRand() * Math.PI * 2;
      const phi = Math.acos(2 * starRand() - 1);
      // Inner exclusion radius 5.6 guarantees ZERO background stars sit inside the central 3D sphere/sculpture!
      const radius = 5.6 + Math.pow(starRand(), 0.72) * 28.4;
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = radius * Math.cos(phi);

      starSeeds[i] = starRand();
      starSizes[i] = 0.65 + starRand() * 1.1;
      starDrifts[i * 3] = starRand();
      starDrifts[i * 3 + 1] = starRand();
      starDrifts[i * 3 + 2] = starRand();
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute("aSeed", new THREE.BufferAttribute(starSeeds, 1));
    starGeo.setAttribute("aStarSize", new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute("aDrift", new THREE.BufferAttribute(starDrifts, 3));

    const starUniforms = {
      uTime: { value: 0 },
      uIntro: { value: prefersReduced ? 1.0 : 0.0 },
      uPixelRatio: { value: pixelRatio },
      uAspect: { value: sharedAspect },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uMouseVel: { value: new THREE.Vector2(0, 0) },
      uMouseActive: { value: 0 },
      uJellyEnergy: { value: 0 },
      uClicks: { value: clickUniformVecs },
      uReducedMotion: { value: prefersReduced ? 1.0 : 0.0 },
    };

    const starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      uniforms: starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const stars = new THREE.Points(starGeo, starMat);
    // Centered at world origin (0, 0, 0) so the entire starfield orbits OUTSIDE the central 3D sphere!
    stars.position.set(0, 0, 0);
    scene.add(stars);

    const targetMouse = new THREE.Vector2(0, 0);
    // Real underdamped 2D harmonic spring for elastic JELLY cursor overshoot & wobble!
    const springMouse = new THREE.Vector2(0, 0);
    const springVel = new THREE.Vector2(0, 0);
    let targetMouseActive = 0;
    let jellyEnergy = 0;
    // 6-slot concurrent click ring buffer so rapid multi-clicks overlap smoothly even during the slow return phase
    const clickSlots = Array.from({ length: 6 }, () => ({
      x: 0,
      y: 0,
      progress: 1.0,
      strength: 0.0,
      radius: 0.58,
    }));
    let nextClickSlot = 0;

    const handlePointerMove = (event) => {
      targetMouse.x = (event.clientX / window.innerWidth) * 2 - 1;
      targetMouse.y = -((event.clientY / window.innerHeight) * 2 - 1);
      targetMouseActive = 1;
    };

    const handlePointerDown = (event) => {
      if (prefersReduced) return;
      const slot = clickSlots[nextClickSlot];
      nextClickSlot = (nextClickSlot + 1) % clickSlots.length;
      slot.x = (event.clientX / window.innerWidth) * 2 - 1;
      slot.y = -((event.clientY / window.innerHeight) * 2 - 1);
      slot.progress = 0.0;
      slot.strength = 0.0;
      slot.radius = 0.58;
    };

    const handlePointerLeave = () => {
      targetMouseActive = 0;
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      const asp = w / h;
      camera.aspect = asp;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      uniforms.uPixelRatio.value = pr;
      uniforms.uAspect.value = asp;
      starUniforms.uPixelRatio.value = pr;
      starUniforms.uAspect.value = asp;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    document.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("resize", handleResize);

    const readLiveScrollStage = () => {
      const el = scrollContainerRef?.current;
      if (el) {
        const maxScroll = Math.max(1, el.scrollHeight - window.innerHeight);
        const currentScroll = Math.max(0, -el.getBoundingClientRect().top);
        const norm = Math.min(1, Math.max(0, currentScroll / maxScroll));
        return norm * 4;
      }
      const maxDoc = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const norm = Math.min(1, Math.max(0, (window.scrollY || 0) / maxDoc));
      return norm * 4;
    };

    // Always sync initial particle stage to actual current scroll (Stage 01 = 0 when returning to top)
    let smoothProgress = readLiveScrollStage();
    if (scrollProgressRef) {
      scrollProgressRef.current = smoothProgress;
    }
    uniforms.uProgress.value = smoothProgress;
    let settleFrames = 8;
    let introElapsed = prefersReduced ? 3.0 : 0.0;
    let lastTickTime = null;
    let camX = 0;
    let camY = 0;

    const renderTick = (time) => {
      const dt = lastTickTime === null ? 0.016 : Math.min(0.05, Math.max(0.0, time - lastTickTime));
      lastTickTime = time;
      if (!prefersReduced && introElapsed < 2.2) {
        introElapsed += dt;
      }

      // Smooth 1.85s supernova convergence (uIntro) + 0.78s..1.78s radial calibration shock-ring (uIntroPulse)
      const introNorm = prefersReduced ? 1.0 : Math.min(1.0, introElapsed / 1.85);
      const introPulseNorm = prefersReduced
        ? 0.0
        : introElapsed > 0.78 && introElapsed < 1.82
          ? (introElapsed - 0.78) / 1.04
          : 0.0;

      const desired = readLiveScrollStage();
      if (scrollProgressRef) {
        scrollProgressRef.current = desired;
      }
      if (settleFrames > 0) {
        settleFrames -= 1;
        smoothProgress = desired;
      } else {
        smoothProgress += (desired - smoothProgress) * (prefersReduced ? 1 : 0.085);
      }

      // Underdamped elastic JELLY harmonic spring physics (gentle overshoot + silky wobble settle!)
      const stiffness = 0.052;
      const damping = 0.78;
      springVel.x = (springVel.x + (targetMouse.x - springMouse.x) * stiffness) * damping;
      springVel.y = (springVel.y + (targetMouse.y - springMouse.y) * stiffness) * damping;
      springMouse.x += springVel.x;
      springMouse.y += springVel.y;

      const speed = Math.min(1.0, springVel.length() * 6.5);
      jellyEnergy = Math.max(jellyEnergy * 0.93, speed);

      // Snappy 0.26s spherical 3D burst out + slow, silky ~1.95s float-back (total ~2.2s per click, 6 concurrent slots)
      const clickDurationSec = 2.2;
      const burstSplit = 0.12; // ~0.26s crisp burst out, ~1.94s slow graceful return
      for (let i = 0; i < clickSlots.length; i += 1) {
        const slot = clickSlots[i];
        let targetStr = 0;
        if (slot.progress < 1.0) {
          slot.progress = Math.min(1.0, slot.progress + dt / clickDurationSec);
          if (slot.progress < burstSplit) {
            const tOut = slot.progress / burstSplit;
            targetStr = 1.0 - Math.pow(1.0 - tOut, 2.6);
          } else {
            const tBack = (slot.progress - burstSplit) / (1.0 - burstSplit);
            const cosineReturn = 0.5 * (1.0 + Math.cos(tBack * Math.PI));
            targetStr = Math.pow(cosineReturn, 1.25);
          }
        }
        const rate = targetStr > slot.strength ? 24.0 : 5.2;
        slot.strength += (targetStr - slot.strength) * Math.min(1.0, dt * rate);
        const s = slot.strength < 0.001 ? 0.0 : slot.strength;
        clickUniformVecs[i].set(slot.x, slot.y, s, slot.radius);
      }

      uniforms.uMouse.value.copy(springMouse);
      uniforms.uMouseVel.value
        .set(springVel.x * 3.8, springVel.y * 3.8)
        .clampLength(0, 0.55);
      uniforms.uMouseActive.value += (targetMouseActive - uniforms.uMouseActive.value) * 0.08;
      uniforms.uJellyEnergy.value = jellyEnergy;
      uniforms.uTime.value = time;
      uniforms.uProgress.value = smoothProgress;
      uniforms.uIntro.value = introNorm;
      uniforms.uIntroPulse.value = introPulseNorm;

      starUniforms.uTime.value = time;
      starUniforms.uIntro.value = introNorm;
      starUniforms.uMouse.value.copy(uniforms.uMouse.value);
      starUniforms.uMouseVel.value.copy(uniforms.uMouseVel.value);
      starUniforms.uMouseActive.value = uniforms.uMouseActive.value;
      starUniforms.uJellyEnergy.value = jellyEnergy;

      if (!prefersReduced) {
        const activeFollow = uniforms.uMouseActive.value;
        const introDolly = Math.pow(1.0 - introNorm, 3.2);
        const introSpinOffset = introDolly * 0.78;

        // Stronger elastic cursor-follow sway + tilt + upright 360° scroll spin (lands level!)
        points.rotation.y =
          smoothProgress * Math.PI * 2.0 +
          Math.sin(time * 0.45) * 0.2 +
          springMouse.x * 0.34 * activeFollow -
          introSpinOffset;
        points.rotation.x =
          Math.sin(smoothProgress * Math.PI * 2.0) * 0.14 -
          springMouse.y * 0.24 * activeFollow +
          introDolly * 0.16;
        points.rotation.z = 0;
        points.position.x = springMouse.x * 0.32 * activeFollow;
        points.position.y = springMouse.y * 0.22 * activeFollow;

        // Brisk level 3D orbital sweep + strengthened elastic cursor-follow parallax on outer starfield
        stars.rotation.y =
          smoothProgress * 2.65 + time * 0.032 + springMouse.x * 0.22 * activeFollow - introDolly * 0.24;
        stars.rotation.x = smoothProgress * 1.1 - springMouse.y * 0.16 * activeFollow;
        stars.rotation.z = 0;

        // Smooth cinematic camera dolly-in (10.6 -> 6.2) + elastic cursor-follow parallax!
        const desiredCamX = springMouse.x * 0.72 * activeFollow;
        const desiredCamY = springMouse.y * 0.52 * activeFollow;
        const desiredCamZ = 6.2 + introDolly * 4.4;
        camX += (desiredCamX - camX) * 0.08;
        camY += (desiredCamY - camY) * 0.08;
        camera.position.set(camX, camY, desiredCamZ);
        camera.lookAt(0, 0, 0);
      } else {
        points.rotation.set(0, 0, 0);
        points.position.set(0, 0, 0);
        stars.rotation.set(smoothProgress * 0.25, smoothProgress * 0.6, 0);
        camera.position.set(0, 0, 6.2);
        camera.lookAt(0, 0, 0);
      }

      renderer.render(scene, camera);
    };

    gsap.ticker.add(renderTick);

    return () => {
      gsap.ticker.remove(renderTick);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("resize", handleResize);

      scene.remove(points);
      scene.remove(stars);
      geometry.dispose();
      material.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef, scrollContainerRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
