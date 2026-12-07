/**
 * VALMEDLS — Bilingual Printable PDF Report Export (ID | EN)
 */

import { generateOverallSummaryParagraph, getDetailedRepairGuide } from "./diagnosticSummary";
import { localizeDefect, localizeTraceLog } from "./i18n/ruleTranslationsEn";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildPrintableReportHtml(session, lang = "id") {
  const isEn = lang === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const defects = (session.defects || []).map((d) => localizeDefect(d, lang));
  const traceLogs = (session.traceLogs || []).map((t) => localizeTraceLog(t, lang));
  const overallParagraph = generateOverallSummaryParagraph(session, lang);
  const criticalCount = defects.filter((d) => d.severity === "CRITICAL").length;
  const warningCount = defects.filter((d) => d.severity === "WARNING").length;
  const infoCount = defects.filter((d) => d.severity === "INFO").length;
  const statusColor =
    session.overallStatus === "PASS"
      ? "#059669"
      : session.overallStatus === "WARNING"
        ? "#D97706"
        : "#DC2626";

  const defectRows =
    defects.length === 0
      ? `<tr><td colspan="5" style="text-align:center;color:#475569;padding:14px;">${
          isEn
            ? "Zero technical defects detected. Asset conforms to all active route rules."
            : "Tidak ditemukan cacat teknis. Aset memenuhi seluruh aturan rute terpilih."
        }</td></tr>`
      : defects
          .map((d) => {
            const guide = getDetailedRepairGuide(d, session.profile, lang);
            const stepHtml = guide.steps
              .map((step, i) => `<div><strong>${i + 1}.</strong> ${escapeHtml(step)}</div>`)
              .join("");
            return `
          <tr>
            <td class="mono">${escapeHtml(d.ruleCode)}</td>
            <td class="mono">${escapeHtml(d.domain)}</td>
            <td><span class="sev sev-${escapeHtml(d.severity)}">${escapeHtml(d.severity)}</span></td>
            <td><strong>${escapeHtml(d.ruleName || d.ruleCode)}</strong><br/>${escapeHtml(d.message)}<br/><em style="color:#475569;">${
              isEn ? "Impact" : "Dampak"
            }: ${escapeHtml(guide.impact)}</em></td>
            <td>${stepHtml}<div style="margin-top:4px;color:#059669;"><strong>${
              isEn ? "Verify" : "Verifikasi"
            }:</strong> ${escapeHtml(guide.verify)}</div></td>
          </tr>`;
          })
          .join("");

  const traceRows = traceLogs
    .map(
      (t) => `
      <tr>
        <td class="mono">#${escapeHtml(t.cycleStep)}</td>
        <td class="mono"><strong>${escapeHtml(t.ruleCode)}</strong></td>
        <td class="mono">T${escapeHtml(t.tier || "-")}</td>
        <td class="mono">${escapeHtml(t.salienceUsed)} / ${escapeHtml(t.specificityUsed)}</td>
        <td class="mono">${escapeHtml((t.conflictSetJson || []).join(", "))}</td>
        <td class="mono">${escapeHtml(t.derivedFact)}</td>
      </tr>`
    )
    .join("");

  const metrics = session.metricsJson || {};
  const metricEntries = [
    ["Mesh Count", metrics.mesh_count ?? "-"],
    ["Vertex Count", metrics.vertex_count?.toLocaleString(locale) ?? "-"],
    ["Triangle Count", session.triangleCount?.toLocaleString(locale) ?? "-"],
    ["Non-Manifold Edges", metrics.non_manifold_edges ?? 0],
    ["Zero-Area Faces", metrics.zero_area_faces ?? 0],
    [
      "Inverted Normals Ratio",
      metrics.inverted_normals_ratio != null
        ? `${(metrics.inverted_normals_ratio * 100).toFixed(1)}%`
        : "-",
    ],
    ["Max BBox Extent", metrics.max_bbox_extent ?? "-"],
    ["UV Channels", metrics.uv_channel_count ?? "-"],
    ["Material Count", metrics.material_count ?? "-"],
    [
      "Max Texture Res",
      metrics.max_texture_resolution ? `${metrics.max_texture_resolution} px` : "-",
    ],
    [
      "Rigged / Max Influences",
      metrics.is_rigged
        ? `${isEn ? "Yes" : "Ya"} (${metrics.max_bone_influences_per_vertex || 0} ${
            isEn ? "bones" : "tulang"
          })`
        : "Static Mesh",
    ],
    [
      isEn ? "Fast Mode (>500K)" : "Mode Cepat (>500K)",
      session.fastMode ? (isEn ? "ACTIVE (3D Off)" : "AKTIF (3D Nonaktif)") : "Normal",
    ],
  ];

  const logoUrl =
    typeof window !== "undefined" && window.location?.origin
      ? `${window.location.origin}/logo.png`
      : "/logo.png";

  return `<!DOCTYPE html>
<html lang="${isEn ? "en" : "id"}">
<head>
  <meta charset="UTF-8" />
  <title>VALMEDLS — ${isEn ? "Validation Report" : "Laporan Validasi"} ${escapeHtml(session.fileName)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; background: #FFFFFF; margin: 0; font-size: 11px; line-height: 1.45; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10px; }
    header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 16px; }
    .brand { display: inline-block; background: #0A0A0A; color: #F7F7F1; padding: 4px 10px; font-size: 18px; font-weight: 800; letter-spacing: 0.18em; margin: 0; }
    .brand-e { display: inline-block; color: #C7FF2E; transform: scaleX(-1); margin-left: 0.04em; margin-right: 0.2em; letter-spacing: 0; }
    .subtitle { font-size: 10px; color: #475569; margin-top: 6px; }
    .verdict { border: 2px solid ${statusColor}; color: ${statusColor}; padding: 6px 14px; font-weight: 800; font-size: 14px; letter-spacing: 0.12em; text-align: center; }
    .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #CBD5E1; margin-bottom: 16px; }
    .meta-cell { padding: 8px 10px; border-right: 1px solid #CBD5E1; border-bottom: 1px solid #CBD5E1; }
    .meta-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B; }
    .meta-val { font-size: 11px; font-weight: 700; margin-top: 2px; word-break: break-word; }
    h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; border-bottom: 1px solid #CBD5E1; padding-bottom: 4px; margin: 18px 0 8px; }
    .metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); border-top: 1px solid #E2E8F0; border-left: 1px solid #E2E8F0; margin-bottom: 14px; }
    .metric-box { padding: 6px 8px; border-right: 1px solid #E2E8F0; border-bottom: 1px solid #E2E8F0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 7px; text-align: left; vertical-align: top; }
    th { background: #F8FAFC; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #334155; }
    .sev { display: inline-block; padding: 2px 6px; font-size: 9px; font-weight: 700; letter-spacing: 0.05em; border: 1px solid currentColor; }
    .sev-CRITICAL { color: #DC2626; }
    .sev-WARNING { color: #D97706; }
    .sev-INFO { color: #2563EB; }
    footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #CBD5E1; display: flex; justify-content: space-between; font-size: 9px; color: #64748B; }
  </style>
</head>
<body>
  <header>
    <div style="display:flex;align-items:center;gap:12px;">
      <img src="${escapeHtml(logoUrl)}" alt="VALMEDLS Logo" style="width:40px;height:40px;object-fit:cover;display:block;flex-shrink:0;" />
      <div>
        <p class="brand">VALM<span class="brand-e">E</span>DLS</p>
        <div class="subtitle">${
          isEn
            ? "Cross-Software 3D Asset Diagnostic Report — Forward Chaining Inference Engine"
            : "Laporan Diagnostik Validasi Aset 3D Lintas-Software — Mesin Inferensi Forward Chaining"
        }</div>
      </div>
    </div>
    <div>
      <div class="verdict">${escapeHtml(session.overallStatus)}</div>
      <div class="mono" style="text-align:right;margin-top:4px;color:#475569;">ID: ${escapeHtml(session.id)}</div>
    </div>
  </header>

  <section class="meta-grid">
    <div class="meta-cell"><div class="meta-label">${isEn ? "3D Asset File" : "Berkas Aset 3D"}</div><div class="meta-val mono">${escapeHtml(session.fileName)}</div></div>
    <div class="meta-cell"><div class="meta-label">${isEn ? "Exchange Route" : "Rute Perpindahan"}</div><div class="meta-val">${escapeHtml(session.profile?.name || session.profileCode || "-")}</div></div>
    <div class="meta-cell"><div class="meta-label">${isEn ? "Format / Size" : "Format / Ukuran"}</div><div class="meta-val mono">${escapeHtml(session.fileFormat)} · ${Number(session.fileSizeMb || 0).toFixed(2)} MB</div></div>
    <div class="meta-cell"><div class="meta-label">${isEn ? "Findings Summary" : "Ringkasan Temuan"}</div><div class="meta-val mono">${criticalCount} CRIT · ${warningCount} WARN · ${infoCount} INFO</div></div>
  </section>

  <h2>${isEn ? "Executive Validation Summary" : "Ringkasan Eksekutif Validasi"}</h2>
  <p style="border-left:3px solid #0A0A0A;padding:8px 12px;background:#F8FAFC;margin:0 0 14px;line-height:1.55;">${escapeHtml(overallParagraph)}</p>

  <h2>1. ${isEn ? "5-Domain Metrics & Route Conventions" : "Metrik 5 Domain & Konvensi Rute"}</h2>
  <div class="metrics-grid">
    ${metricEntries
      .map(
        ([label, val]) =>
          `<div class="metric-box"><div class="meta-label">${escapeHtml(label)}</div><div class="meta-val mono">${escapeHtml(val)}</div></div>`
      )
      .join("")}
  </div>

  <h2>2. ${isEn ? "Detected Defects & Repair Steps" : "Daftar Temuan Cacat & Rekomendasi Perbaikan"} (${defects.length})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:10%">${isEn ? "Code" : "Kode"}</th>
        <th style="width:11%">Domain</th>
        <th style="width:11%">${isEn ? "Severity" : "Tingkat"}</th>
        <th style="width:34%">${isEn ? "Diagnostic Finding" : "Temuan Diagnostik"}</th>
        <th style="width:34%">${isEn ? "Repair Steps" : "Langkah Perbaikan Teknis"}</th>
      </tr>
    </thead>
    <tbody>${defectRows}</tbody>
  </table>

  <h2>3. Explanation Facility — Inference Trace Log (${traceLogs.length} ${isEn ? "Cycles" : "Siklus"})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:7%">Step</th>
        <th style="width:11%">${isEn ? "Rule" : "Aturan"}</th>
        <th style="width:6%">Tier</th>
        <th style="width:11%">Sal / Spec</th>
        <th style="width:30%">Conflict Set</th>
        <th style="width:35%">Derived Fact</th>
      </tr>
    </thead>
    <tbody>${traceRows}</tbody>
  </table>

  <footer>
    <span>VALMEDLS — ${isEn ? "Cross-Software 3D Asset Validation (65 Forward Chaining Rules)" : "Validasi Aset 3D Lintas-Software (65 Aturan Forward Chaining)"}</span>
    <span class="mono">${isEn ? "Printed" : "Dicetak"}: ${escapeHtml(new Date().toLocaleString(locale))} · ${isEn ? "Inference Time" : "Waktu Inferensi"}: ${escapeHtml(session.processingMs)} ms</span>
  </footer>
</body>
</html>`;
}

export function exportSessionToPdf(session, lang = "id") {
  if (!session || typeof window === "undefined") return;
  const html = buildPrintableReportHtml(session, lang);
  const printWindow = window.open("", "_blank", "width=960,height=780");
  if (!printWindow) {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => document.body.removeChild(iframe), 1500);
      }, 250);
    }
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 300);
}
