/**
 * VALMEDLS — Bilingual JSON Report Export (ID | EN)
 */

import { generateOverallSummaryParagraph } from "./diagnosticSummary";
import { localizeDefect, localizeTraceLog } from "./i18n/ruleTranslationsEn";

export function exportSessionToJson(session, lang = "id") {
  if (!session || typeof window === "undefined") return;

  const overallExplanation = generateOverallSummaryParagraph(session, lang);
  const localizedDefects = (session.defects || []).map((d) => localizeDefect(d, lang));
  const localizedTraces = (session.traceLogs || []).map((t) => localizeTraceLog(t, lang));

  const payload = {
    application: "VALMEDLS",
    language: lang,
    fullName:
      lang === "en"
        ? "VALMEDLS — Cross-Software 3D Asset Validation System (Forward Chaining)"
        : "VALMEDLS — Sistem Validasi Aset 3D Lintas-Software (Forward Chaining)",
    exportedAt: new Date().toISOString(),
    schemaVersion: "1.1.0",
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
      totalDefects: localizedDefects.length,
      criticalCount: localizedDefects.filter((d) => d.severity === "CRITICAL").length,
      warningCount: localizedDefects.filter((d) => d.severity === "WARNING").length,
      infoCount: localizedDefects.filter((d) => d.severity === "INFO").length,
      totalInferenceCycles: localizedTraces.length,
    },
    defects: localizedDefects,
    inferenceTraceLogs: localizedTraces,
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
  link.download = `VALMEDLS_Report_${safeName}_${session.overallStatus}_${lang.toUpperCase()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
