"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive Fixed Isometric Triangular Mesh Backdrop (2D Canvas — Zero WebGL Overhead)
 * - Stays fixed in viewport (does not scroll with page).
 * - Preserves crisp isometric triangle geometry matching VALMEDLS 3D topology aesthetic.
 * - Reacts smoothly to pointer proximity: Acid-Lime (#C7FF2E) facet illumination, glowing edges,
 *   gentle elastic vertex displacement, plus click ripple waves.
 * - Automatically pauses its RAF loop when idle so CPU/GPU stay completely free for Three.js.
 */
export default function InteractiveTriangleBackdrop() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return undefined;

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const CELL_W = 96;
    const CELL_H = 83.14; // Equilateral height = 96 * sqrt(3)/2
    const INFLUENCE_RADIUS = 230;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let vertices = [];
    let triangles = [];

    const pointer = { x: -9999, y: -9999, active: false };
    const smoothPointer = { x: -9999, y: -9999, strength: 0 };
    const pulses = [];

    let rafId = null;
    let isRunning = false;

    const buildMesh = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / CELL_W) + 3;
      rows = Math.ceil(height / CELL_H) + 3;

      vertices = [];
      for (let r = 0; r <= rows; r += 1) {
        const offsetX = r % 2 === 1 ? -CELL_W * 0.5 : 0;
        for (let c = 0; c <= cols; c += 1) {
          const bx = (c - 1) * CELL_W + offsetX;
          const by = (r - 1) * CELL_H;
          vertices.push({ bx, by, x: bx, y: by });
        }
      }

      const stride = cols + 1;
      triangles = [];
      for (let r = 0; r < rows; r += 1) {
        const odd = r % 2 === 1;
        for (let c = 0; c < cols; c += 1) {
          const i00 = r * stride + c;
          const i10 = r * stride + (c + 1);
          const i01 = (r + 1) * stride + c;
          const i11 = (r + 1) * stride + (c + 1);

          if (odd) {
            triangles.push([i00, i10, i01]);
            triangles.push([i10, i11, i01]);
          } else {
            triangles.push([i00, i10, i11]);
            triangles.push([i00, i11, i01]);
          }
        }
      }
    };

    const drawFrame = (now) => {
      ctx.clearRect(0, 0, width, height);

      // Smooth pointer tracking
      const targetStr = pointer.active ? 1 : 0;
      smoothPointer.strength += (targetStr - smoothPointer.strength) * 0.1;
      if (pointer.active) {
        if (smoothPointer.x < -5000) {
          smoothPointer.x = pointer.x;
          smoothPointer.y = pointer.y;
        } else {
          smoothPointer.x += (pointer.x - smoothPointer.x) * 0.16;
          smoothPointer.y += (pointer.y - smoothPointer.y) * 0.16;
        }
      }

      // Advance click pulse ripples
      for (let i = pulses.length - 1; i >= 0; i -= 1) {
        pulses[i].radius += 9.5;
        pulses[i].alpha *= 0.945;
        if (pulses[i].alpha < 0.015 || pulses[i].radius > 680) {
          pulses.splice(i, 1);
        }
      }

      const activeInteraction = !prefersReduced && (smoothPointer.strength > 0.008 || pulses.length > 0);
      let maxDisplacementDelta = 0;

      // Update vertex positions with subtle elastic outward breathe near cursor
      for (let i = 0; i < vertices.length; i += 1) {
        const v = vertices[i];
        let tx = v.bx;
        let ty = v.by;

        if (!prefersReduced && smoothPointer.strength > 0.008) {
          const dx = v.bx - smoothPointer.x;
          const dy = v.by - smoothPointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const t = 1 - dist / INFLUENCE_RADIUS;
            const push = t * t * 9.5 * smoothPointer.strength;
            tx += (dx / dist) * push;
            ty += (dy / dist) * push;
          }
        }

        if (!prefersReduced && pulses.length > 0) {
          for (let pIdx = 0; pIdx < pulses.length; pIdx += 1) {
            const p = pulses[pIdx];
            const dx = v.bx - p.x;
            const dy = v.by - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const band = Math.abs(dist - p.radius);
            if (band < 70 && dist > 1) {
              const wave = Math.cos((band / 70) * Math.PI * 0.5) * 6.5 * p.alpha;
              tx += (dx / dist) * wave;
              ty += (dy / dist) * wave;
            }
          }
        }

        const nx = v.x + (tx - v.x) * 0.16;
        const ny = v.y + (ty - v.y) * 0.16;
        maxDisplacementDelta = Math.max(
          maxDisplacementDelta,
          Math.abs(nx - v.x) + Math.abs(ny - v.y)
        );
        v.x = nx;
        v.y = ny;
      }

      // 1) Base crisp wireframe triangles (single batched stroke for ultra-high FPS)
      ctx.beginPath();
      for (let i = 0; i < triangles.length; i += 1) {
        const [a, b, c] = triangles[i];
        const va = vertices[a];
        const vb = vertices[b];
        const vc = vertices[c];
        ctx.moveTo(va.x, va.y);
        ctx.lineTo(vb.x, vb.y);
        ctx.lineTo(vc.x, vc.y);
        ctx.closePath();
      }
      ctx.strokeStyle = "rgba(201, 208, 214, 0.085)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 2) Interactive illuminated Acid-Lime triangle facets & edges near pointer or pulse wave
      if (activeInteraction) {
        for (let i = 0; i < triangles.length; i += 1) {
          const [a, b, c] = triangles[i];
          const va = vertices[a];
          const vb = vertices[b];
          const vc = vertices[c];
          const cx = (va.x + vb.x + vc.x) / 3;
          const cy = (va.y + vb.y + vc.y) / 3;

          let intensity = 0;

          if (smoothPointer.strength > 0.008) {
            const dx = cx - smoothPointer.x;
            const dy = cy - smoothPointer.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS) {
              const dist = Math.sqrt(distSq);
              const t = 1 - dist / INFLUENCE_RADIUS;
              intensity = Math.max(intensity, t * t * smoothPointer.strength);
            }
          }

          for (let pIdx = 0; pIdx < pulses.length; pIdx += 1) {
            const p = pulses[pIdx];
            const dx = cx - p.x;
            const dy = cy - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const band = Math.abs(dist - p.radius);
            if (band < 68) {
              const ring = Math.cos((band / 68) * Math.PI * 0.5) * p.alpha;
              intensity = Math.max(intensity, ring * 0.95);
            }
          }

          if (intensity > 0.03) {
            ctx.beginPath();
            ctx.moveTo(va.x, va.y);
            ctx.lineTo(vb.x, vb.y);
            ctx.lineTo(vc.x, vc.y);
            ctx.closePath();

            ctx.fillStyle = `rgba(199, 255, 46, ${(intensity * 0.11).toFixed(3)})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(199, 255, 46, ${(intensity * 0.52).toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.stroke();
          }
        }
      }

      // 3) Crisp Acid-Lime vertex nodes (brighter & slightly larger inside cursor halo)
      for (let i = 0; i < vertices.length; i += 1) {
        const v = vertices[i];
        let boost = 0;
        if (activeInteraction && smoothPointer.strength > 0.008) {
          const dx = v.x - smoothPointer.x;
          const dy = v.y - smoothPointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS) {
            const t = 1 - Math.sqrt(distSq) / INFLUENCE_RADIUS;
            boost = t * t * smoothPointer.strength;
          }
        }

        const r = 1.2 + boost * 2.1;
        const alpha = 0.24 + boost * 0.72;
        ctx.fillStyle = `rgba(199, 255, 46, ${alpha.toFixed(3)})`;
        ctx.fillRect(v.x - r * 0.5, v.y - r * 0.5, r, r);
      }

      // Soft ambient pointer radial glow over the grid
      if (activeInteraction && smoothPointer.strength > 0.02) {
        const grad = ctx.createRadialGradient(
          smoothPointer.x,
          smoothPointer.y,
          0,
          smoothPointer.x,
          smoothPointer.y,
          INFLUENCE_RADIUS * 1.15
        );
        grad.addColorStop(0, `rgba(199, 255, 46, ${(0.075 * smoothPointer.strength).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(199, 255, 46, ${(0.025 * smoothPointer.strength).toFixed(3)})`);
        grad.addColorStop(1, "rgba(199, 255, 46, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Keep RAF alive only while interacting or settling; sleep cleanly at 0% CPU when idle
      const stillMoving =
        pointer.active ||
        smoothPointer.strength > 0.005 ||
        pulses.length > 0 ||
        maxDisplacementDelta > 0.05;

      if (stillMoving && !prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        isRunning = false;
        rafId = null;
      }

      void now;
    };

    const wakeLoop = () => {
      if (isRunning) return;
      isRunning = true;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const handlePointerMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      wakeLoop();
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      wakeLoop();
    };

    const handlePointerDown = (e) => {
      if (prefersReduced) return;
      pulses.push({ x: e.clientX, y: e.clientY, radius: 14, alpha: 0.9 });
      wakeLoop();
    };

    const handleResize = () => {
      buildMesh();
      drawFrame(0);
    };

    buildMesh();
    drawFrame(0);

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("resize", handleResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none fixed inset-0 z-0 bg-[#0a0a0a]"
    />
  );
}
