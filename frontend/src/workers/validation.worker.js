/**
 * VALMEDLS — Client Async Validation Web Worker (DOM-Free Pure JavaScript)
 *
 * Executes off the main thread:
 *   1) Real 5-domain 3D asset extraction (.glb/.gltf, .fbx, .obj)
 *   2) Deterministic Forward Chaining inference (Match-Resolve-Act, 65 rules)
 *
 * Strictly zero DOM/window/document/canvas/image access.
 * Protected with monotonic requestId echoes and layered try/catch guards.
 */

import { extractAssetMetrics } from "../engine/assetMetricsExtractor";
import { runForwardChaining } from "../engine/forwardChaining";

self.onmessage = (event) => {
  const payload = event?.data || {};
  const {
    requestId,
    fileName = "asset.glb",
    fileFormat = "GLB",
    fileSizeMb = 0,
    buffer = null,
    profileCode = "BLENDER_TO_UE5",
    rules = [],
  } = payload;

  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

  try {
    const extraction = extractAssetMetrics({
      buffer,
      fileName,
      fileFormat,
      fileSizeMb,
      profileCode,
    });

    const timestamp = new Date().toISOString();
    const inference = runForwardChaining(extraction.facts, rules, profileCode, {
      timestamp,
    });

    const elapsedMs = Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt)
    );

    self.postMessage({
      requestId,
      ok: extraction.ok,
      parseError: extraction.parseError,
      facts: extraction.facts,
      result: {
        ...inference,
        processingMs: Math.max(inference.processingMs || 1, elapsedMs),
      },
      timestamp,
    });
  } catch (err) {
    const fallbackFacts = {
      file_format: String(fileFormat || "UNKNOWN").toUpperCase(),
      file_size_mb: Number(Number(fileSizeMb || 0).toFixed(2)),
      mesh_count: 0,
      vertex_count: 0,
      triangle_count: 0,
    };

    let fallbackInference;
    const timestamp = new Date().toISOString();
    try {
      fallbackInference = runForwardChaining(fallbackFacts, rules, profileCode, { timestamp });
    } catch {
      fallbackInference = {
        overallStatus: "FAIL",
        fastMode: false,
        defects: [],
        traceLogs: [],
        finalWorkingMemory: fallbackFacts,
        processingMs: 1,
      };
    }

    self.postMessage({
      requestId,
      ok: false,
      parseError:
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menganalisis berkas 3D di Web Worker.",
      facts: fallbackFacts,
      result: fallbackInference,
      timestamp,
    });
  }
};
