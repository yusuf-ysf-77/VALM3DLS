"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export default function UvInspectorCanvas({
  uvData = null,
  selectedMeshUuid = null,
  uvCheckerActive = false,
  onToggleUvChecker = null,
  t,
  locale = "id-ID",
}) {
  const [channel, setChannel] = useState("uv0"); // "uv0" | "uv2"
  const [scope, setScope] = useState("all"); // "all" | "selected"
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [canvasSize, setCanvasSize] = useState({ width: 220, height: 220 });

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const effectiveScope = selectedMeshUuid ? scope : "all";

  const activeChannelData = useMemo(() => {
    if (!uvData) return null;
    if (effectiveScope === "selected" && selectedMeshUuid && uvData.byMesh?.[selectedMeshUuid]) {
      return uvData.byMesh[selectedMeshUuid][channel] || null;
    }
    return uvData.all?.[channel] || null;
  }, [uvData, effectiveScope, selectedMeshUuid, channel]);

  const resetView = useCallback(() => {
    setView({ zoom: 1, panX: 0, panY: 0 });
  }, []);

  // Track responsive square canvas size via ResizeObserver
  useEffect(() => {
    const host = containerRef.current;
    if (!host || typeof ResizeObserver === "undefined") return undefined;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(160, Math.floor(entry.contentRect.width));
        const h = Math.max(160, Math.min(280, w));
        setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    });
    ro.observe(host);
    return () => ro.disconnect();
  }, []);

  // Non-passive wheel zoom listener so page scroll never interferes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      setView((prev) => ({
        ...prev,
        zoom: Math.min(8, Math.max(0.4, Number((prev.zoom * factor).toFixed(3)))),
      }));
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  // Draw crisp 2D UV wireframe + [0, 1] boundary + red OOB/overlap highlights
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const w = canvasSize.width;
    const h = canvasSize.height;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Industrial dark slate background
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, w, h);

    const pad = 22;
    const unitPx = Math.min(w, h) - pad * 2;
    const baseLeft = (w - unitPx) * 0.5;
    const baseTop = (h - unitPx) * 0.5;

    const toX = (u) => baseLeft + (u - 0.5) * unitPx * view.zoom + unitPx * 0.5 + view.panX;
    const toY = (v) => baseTop + (0.5 - v) * unitPx * view.zoom + unitPx * 0.5 + view.panY;

    // Subtle extended UV tile grid (-1..2)
    ctx.strokeStyle = "rgba(111, 119, 128, 0.16)";
    ctx.lineWidth = 1;
    for (let g = -1; g <= 2; g += 0.25) {
      const gx = toX(g);
      const gy = toY(g);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // [0, 1] UV Unit Square surface fill & Acid-Lime border
    const x0 = toX(0);
    const y1 = toY(1);
    const x1 = toX(1);
    const y0 = toY(0);
    ctx.fillStyle = "rgba(23, 25, 29, 0.9)";
    ctx.fillRect(x0, y1, x1 - x0, y0 - y1);

    // Inner 4x4 subdivision lines inside [0, 1]
    ctx.strokeStyle = "rgba(201, 208, 214, 0.14)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      const f = i / 4;
      const sx = toX(f);
      const sy = toY(f);
      ctx.beginPath();
      ctx.moveTo(sx, y1);
      ctx.lineTo(sx, y0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, sy);
      ctx.lineTo(x1, sy);
      ctx.stroke();
    }

    // Draw UV triangles
    if (activeChannelData?.hasChannel && activeChannelData.triCount > 0) {
      const { tris, flags, triCount } = activeChannelData;

      // Pass 1: Clean triangles
      ctx.beginPath();
      for (let tIdx = 0; tIdx < triCount; tIdx += 1) {
        if (flags[tIdx] !== 0) continue;
        const o = tIdx * 6;
        const ax = toX(tris[o]);
        const ay = toY(tris[o + 1]);
        const bx = toX(tris[o + 2]);
        const by = toY(tris[o + 3]);
        const cx = toX(tris[o + 4]);
        const cy = toY(tris[o + 5]);
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
        ctx.lineTo(ax, ay);
      }
      ctx.strokeStyle = "rgba(201, 208, 214, 0.68)";
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Pass 2: Problematic triangles (Out-of-Bounds [0,1] or Overlap) in vivid red
      ctx.beginPath();
      let hasIssues = false;
      for (let tIdx = 0; tIdx < triCount; tIdx += 1) {
        if (flags[tIdx] === 0) continue;
        hasIssues = true;
        const o = tIdx * 6;
        const ax = toX(tris[o]);
        const ay = toY(tris[o + 1]);
        const bx = toX(tris[o + 2]);
        const by = toY(tris[o + 3]);
        const cx = toX(tris[o + 4]);
        const cy = toY(tris[o + 5]);
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
        ctx.closePath();
      }
      if (hasIssues) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
        ctx.fill();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }
    }

    // Crisp Acid-Lime [0, 1] bounding border on top
    ctx.strokeStyle = "#c7ff2e";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);

    // Coordinate corner labels
    ctx.fillStyle = "#c7ff2e";
    ctx.font = '700 9px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("(0,1)", x0 + 3, y1 + 3);
    ctx.textBaseline = "bottom";
    ctx.fillText("(0,0)", x0 + 3, y0 - 2);
    ctx.textAlign = "right";
    ctx.fillText("(1,0)", x1 - 3, y0 - 2);

    ctx.restore();
  }, [activeChannelData, view, canvasSize]);

  const handlePointerDown = (e) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: view.panX,
      origPanY: view.panY,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setView((prev) => ({
      ...prev,
      panX: dragRef.current.origPanX + dx,
      panY: dragRef.current.origPanY + dy,
    }));
  };

  const handlePointerUp = (e) => {
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const hasUv0 = Boolean(
    (effectiveScope === "selected" && selectedMeshUuid
      ? uvData?.byMesh?.[selectedMeshUuid]?.uv0?.hasChannel
      : uvData?.all?.uv0?.hasChannel)
  );
  const hasUv2 = Boolean(
    (effectiveScope === "selected" && selectedMeshUuid
      ? uvData?.byMesh?.[selectedMeshUuid]?.uv2?.hasChannel
      : uvData?.all?.uv2?.hasChannel)
  );

  return (
    <div className="space-y-2.5 font-mono text-[10px]">
      {/* Channel Selector + 3D UV Checker Toggle */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="inline-flex h-7 divide-x divide-[#c9d0d6]/16 border border-[#c9d0d6]/20 bg-[#0a0a0a]">
          <button
            type="button"
            onClick={() => setChannel("uv0")}
            className={`flex h-full items-center gap-1 px-2.5 text-[9px] font-bold uppercase transition-colors ${
              channel === "uv0"
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-white/5 hover:text-[#f7f7f1]"
            }`}
          >
            <span>UV0</span>
            {!hasUv0 && (
              <span className={channel === "uv0" ? "text-[#0a0a0a]" : "text-[#ef4444]"}>×</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setChannel("uv2")}
            className={`flex h-full items-center gap-1 px-2.5 text-[9px] font-bold uppercase transition-colors ${
              channel === "uv2"
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-white/5 hover:text-[#f7f7f1]"
            }`}
          >
            <span>UV2</span>
            {!hasUv2 && (
              <span className={channel === "uv2" ? "text-[#0a0a0a]" : "text-[#ef4444]"}>×</span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onToggleUvChecker?.()}
          aria-pressed={uvCheckerActive}
          className={`flex h-7 items-center border px-2.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
            uvCheckerActive
              ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
              : "border-[#c9d0d6]/20 bg-[#14161a] text-[#f7f7f1] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
          }`}
        >
          {uvCheckerActive ? t.viewport.uvCheckerActive : t.viewport.uvApplyChecker3d}
        </button>
      </div>

      {/* Optional Mesh Scope Toggle when a Sub-Mesh is selected */}
      {selectedMeshUuid && (
        <div className="flex h-7 items-center justify-between border border-[#c9d0d6]/16 bg-[#111214] px-2 text-[9px]">
          <span className="uppercase text-[#8b949e]">{t.viewport.uvChannelLabel}</span>
          <div className="inline-flex divide-x divide-[#c9d0d6]/14 border border-[#c9d0d6]/16 bg-[#0a0a0a]">
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`px-2 py-0.5 font-bold uppercase transition-colors ${
                effectiveScope === "all"
                  ? "bg-[#c7ff2e]/18 text-[#c7ff2e]"
                  : "text-[#6f7780] hover:text-[#c9d0d6]"
              }`}
            >
              {t.viewport.uvScopeAll}
            </button>
            <button
              type="button"
              onClick={() => setScope("selected")}
              className={`px-2 py-0.5 font-bold uppercase transition-colors ${
                effectiveScope === "selected"
                  ? "bg-[#c7ff2e]/18 text-[#c7ff2e]"
                  : "text-[#6f7780] hover:text-[#c9d0d6]"
              }`}
            >
              {t.viewport.uvScopeSelected}
            </button>
          </div>
        </div>
      )}

      {/* Interactive 2D UV Canvas */}
      <div
        ref={containerRef}
        data-lenis-prevent
        className="relative w-full overflow-hidden border border-[#c9d0d6]/25 bg-[#0a0a0a]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ width: `${canvasSize.width}px`, height: `${canvasSize.height}px` }}
          className="block cursor-grab active:cursor-grabbing"
          aria-label={`2D ${channel.toUpperCase()} UV Map`}
        />

        {/* Zoom / Reset Overlay Controls */}
        <div className="absolute right-1.5 top-1.5 flex items-center gap-1 border border-[#c9d0d6]/20 bg-[#0a0a0a]/90 px-1 py-0.5 text-[9px]">
          <span className="px-1 text-[#c9d0d6]">{Math.round(view.zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setView((v) => ({ ...v, zoom: Math.min(8, Number((v.zoom * 1.25).toFixed(3))) }))}
            aria-label="Zoom in UV"
            className="px-1 text-[#c9d0d6] hover:text-[#c7ff2e]"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setView((v) => ({ ...v, zoom: Math.max(0.4, Number((v.zoom * 0.8).toFixed(3))) }))}
            aria-label="Zoom out UV"
            className="px-1 text-[#c9d0d6] hover:text-[#c7ff2e]"
          >
            −
          </button>
          <button
            type="button"
            onClick={resetView}
            className="border-l border-[#c9d0d6]/20 pl-1.5 pr-1 font-bold uppercase text-[#c7ff2e] hover:text-[#f7f7f1]"
          >
            {t.viewport.uvResetCanvas}
          </button>
        </div>

        {/* Missing channel callout */}
        {(!activeChannelData || !activeChannelData.hasChannel) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0a0a0a]/78 p-4 text-center">
            <span className="border border-[#ef4444]/60 bg-[#ef4444]/14 px-2.5 py-1.5 text-[10px] font-bold text-[#fca5a5]">
              {t.viewport.uvMissingChannel}
            </span>
          </div>
        )}
      </div>

      {/* UV Channel Diagnostics Summary */}
      <div className="grid grid-cols-3 gap-px border border-[#c9d0d6]/16 bg-[#c9d0d6]/16">
        <div className="bg-[#111214] p-2.5">
          <span className="block truncate text-[8px] uppercase text-[#6f7780]">
            {t.viewport.uvTrianglesShown}
          </span>
          <span className="mt-0.5 block font-bold text-[#f7f7f1] tabular-nums">
            {(activeChannelData?.triCount || 0).toLocaleString(locale)}
          </span>
        </div>
        <div className="bg-[#111214] p-2.5">
          <span className="block truncate text-[8px] uppercase text-[#6f7780]">
            {t.viewport.uvOutOfBounds}
          </span>
          <span
            className={`mt-0.5 block font-bold tabular-nums ${
              (activeChannelData?.outOfBoundsCount || 0) > 0 ? "text-[#fca5a5]" : "text-[#6ee7b7]"
            }`}
          >
            {(activeChannelData?.outOfBoundsCount || 0).toLocaleString(locale)}
          </span>
        </div>
        <div className="bg-[#111214] p-2.5">
          <span className="block truncate text-[8px] uppercase text-[#6f7780]">
            {t.viewport.uvOverlap}
          </span>
          <span
            className={`mt-0.5 block font-bold tabular-nums ${
              (activeChannelData?.overlapCount || 0) > 0 ? "text-[#fcd34d]" : "text-[#6ee7b7]"
            }`}
          >
            {(activeChannelData?.overlapCount || 0).toLocaleString(locale)}
          </span>
        </div>
      </div>

      <p className="text-[9px] leading-relaxed text-[#6f7780]">{t.viewport.uvCanvasHint}</p>
    </div>
  );
}
