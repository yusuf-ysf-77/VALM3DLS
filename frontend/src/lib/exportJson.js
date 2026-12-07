/**
 * VALMEDLS — Export Validation Report to Structured JSON
 */

import { generateOverallSummaryParagraph } from "./diagnosticSummary";

export function exportSessionToJson(session) {
  if (!session || typeof window === "undefined") return;

  const overallExplanation = generateOverallSummaryParagraph(session);

  const payload = {
    application: "VALMEDLS",
    fullName: "VALMEDLS — Sistem Validasi Aset 3D Lintas-Software (Forward Chaining)",
    exportedAt: new Date().toISOString(),
    schemaVersion: "1.0.0",
    overallExplanation,
    session: {
      id: session.id,
      fileName: session.fileName,
      fileFormat: session.fileFormat,
      fileSizeMb: session.fileSizeMb,
      triangleCount: session.triangleCount,
      fastMode: session.fastMode,
      overallStatus: session.overallStatus,
      processingMs: session.processingMs,
      createdAt: session.createdAt,
      profile: session.profile,
      metricsJson: session.metricsJson,
    },
    summary: {
      totalDefects: session.defects?.length || 0,
      criticalCount: (session.defects || []).filter((d) => d.severity === "CRITICAL").length,
      warningCount: (session.defects || []).filter((d) => d.severity === "WARNING").length,
      infoCount: (session.defects || []).filter((d) => d.severity === "INFO").length,
      totalInferenceCycles: session.traceLogs?.length || 0,
    },
    defects: session.defects || [],
    inferenceTraceLogs: session.traceLogs || [],
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const safeName = (session.fileName || "asset")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.[^.]+$/, "");
  const link = document.createElement("a");
  link.href = url;
  link.download = `VALMEDLS_Report_${safeName}_${session.overallStatus}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
