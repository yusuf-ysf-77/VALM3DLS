"use client";

import { useRef, useState } from "react";
import { ButtonArrow, CrosshairMark } from "@/components/common/DossierMarks";
import {
  DEMO_PRESETS,
  MAX_FILE_SIZE_MB,
  REJECTED_PROJECT_EXTENSIONS,
  SUPPORTED_EXTENSIONS,
  WARN_FILE_SIZE_MB,
} from "@/mock/mockData";

function getExtension(name) {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

export default function AssetDropzone({
  activePresetId,
  uploadedFile,
  onFileAccepted,
  onSelectPreset,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const validateAndAcceptFile = (file) => {
    if (!file) return;
    const ext = getExtension(file.name);
    const sizeMb = file.size / (1024 * 1024);

    if (REJECTED_PROJECT_EXTENSIONS.includes(ext)) {
      setFeedback({
        type: "error",
        code: "R-SYS-01",
        title: `Format proyek tertutup (${ext}) tidak didukung VALMEDLS`,
        detail:
          "Ekspor ulang aset ke format pertukaran .glb/.gltf (ISO/IEC 12113), .fbx, atau .obj sebelum diunggah.",
      });
      return;
    }

    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      setFeedback({
        type: "error",
        code: "R-SYS-01",
        title: `Ekstensi berkas (${ext || "tidak dikenal"}) tidak valid`,
        detail: "VALMEDLS hanya menerima format .glb, .gltf, .fbx, atau .obj.",
      });
      return;
    }

    if (sizeMb > MAX_FILE_SIZE_MB) {
      setFeedback({
        type: "error",
        code: "R-SYS-02",
        title: `Ukuran berkas (${sizeMb.toFixed(2)} MB) melebihi batas 100 MB`,
        detail:
          "Kompresi tekstur atau optimasi geometri diperlukan agar ukuran berkas <= 100 MB.",
      });
      return;
    }

    if (sizeMb > WARN_FILE_SIZE_MB) {
      setFeedback({
        type: "warning",
        code: "R-SYS-03",
        title: `Peringatan ukuran besar (${sizeMb.toFixed(2)} MB)`,
        detail:
          "Berkas berada di rentang 50–100 MB. Jika > 500.000 segitiga, Mode Cepat aktif otomatis.",
      });
    } else {
      setFeedback({
        type: "info",
        code: "SIAP",
        title: `${file.name} (${sizeMb.toFixed(2)} MB)`,
        detail: "Model 3D dimuat di Three.js browser dan dievaluasi dengan 65 aturan aktif.",
      });
    }

    onFileAccepted(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    validateAndAcceptFile(e.dataTransfer?.files?.[0]);
  };

  const handleChange = (e) => {
    validateAndAcceptFile(e.target.files?.[0]);
    e.target.value = "";
  };

  return (
    <section
      aria-labelledby="dropzone-heading"
      data-scroll-reveal
      className="dossier-frame flex h-full flex-col"
    >
      {/* Dossier Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#17191d]/72 px-5 py-3.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center bg-[#f7f7f1] font-mono text-[11px] font-bold text-[#0a0a0a]">
            02
          </span>
          <h2
            id="dropzone-heading"
            className="font-display text-lg font-extrabold uppercase tracking-[0.06em] text-[#f7f7f1]"
          >
            Unggah Aset 3D &amp; Skenario Uji
          </h2>
        </div>
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6f7780]">
          .GLB · .GLTF · .FBX · .OBJ · MAKS 100 MB
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        {/* Industrial Drafting Dropzone */}
        <input
          ref={inputRef}
          type="file"
          accept=".glb,.gltf,.fbx,.obj,.blend,.uasset,.unitypackage"
          onChange={handleChange}
          className="hidden"
          aria-label="Pilih berkas aset 3D"
        />
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`group relative flex cursor-pointer flex-col justify-between gap-4 border border-dashed p-5 text-left backdrop-blur-sm transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c7ff2e] sm:flex-row sm:items-center ${
            dragging
              ? "border-[#c7ff2e] bg-[#c7ff2e]/14 shadow-[inset_0_0_0_1px_rgba(199,255,46,0.32),0_0_24px_rgba(199,255,46,0.12)]"
              : "border-[#c9d0d6]/35 bg-[#0a0a0a]/62 hover:border-[#c7ff2e] hover:bg-[#171c12]/80 hover:shadow-[inset_0_0_0_1px_rgba(199,255,46,0.22),0_0_22px_rgba(199,255,46,0.08)]"
          }`}
        >
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#c7ff2e] text-[#0a0a0a]">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </span>

            <div className="min-w-0">
              <p className="font-display break-all text-xl font-extrabold uppercase leading-tight tracking-[0.02em] text-[#f7f7f1] transition-colors duration-200 group-hover:text-[#c7ff2e]">
                {uploadedFile
                  ? `Berkas Aktif: ${uploadedFile.name}`
                  : "Tarik & Lepas Berkas 3D di Sini"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#c9d0d6]">
                Mendukung <span className="font-mono font-bold text-[#c7ff2e]">.glb .gltf .fbx .obj</span>.{" "}
                Berkas proyek (<span className="font-mono text-[#f7f7f1]">.blend .uasset .unitypackage</span>) ditolak{" "}
                <span className="font-mono font-bold text-[#f7f7f1]">R-SYS-01</span>.
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#c7ff2e] bg-[#c7ff2e] px-4 py-2.5 text-center font-display text-sm font-extrabold uppercase tracking-[0.12em] text-[#0a0a0a] transition-all duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-[#dbff6e] group-hover:bg-[#dbff6e] group-hover:shadow-[0_6px_18px_rgba(199,255,46,0.24)] group-active:translate-y-0 group-active:scale-[0.98]">
            <span>Pilih Berkas</span>
            <ButtonArrow
              size={17}
              className="inline-block shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-1"
            />
          </span>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-3.5 border px-4 py-2.5 text-xs leading-relaxed ${
              feedback.type === "error"
                ? "border-[#ef4444] bg-[#ef4444]/15 text-[#fca5a5]"
                : feedback.type === "warning"
                  ? "border-[#f59e0b] bg-[#f59e0b]/15 text-[#fcd34d]"
                  : "border-[#c7ff2e] bg-[#c7ff2e]/14 text-[#c7ff2e]"
            }`}
          >
            <span className="font-mono font-bold">[{feedback.code}]</span>{" "}
            <strong>{feedback.title}</strong> — {feedback.detail}
          </div>
        )}

        {/* 2×2 Interactive Demo Scenario Cards */}
        <div className="mt-4 border-t border-[#c9d0d6]/14 pt-4">
          <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
            <span>{"//"} SKENARIO UJI INSTAN (MOCK TAHAP 1)</span>
            <CrosshairMark size={18} className="text-[#c7ff2e]" />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DEMO_PRESETS.map((preset) => {
              const isSelected = !uploadedFile && activePresetId === preset.id;
              const badgeColor =
                preset.badge === "PASS"
                  ? "bg-[#10b981] text-[#0a0a0a]"
                  : preset.badge === "WARNING"
                    ? "bg-[#f59e0b] text-[#0a0a0a]"
                    : "bg-[#ef4444] text-white";

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    onSelectPreset(preset);
                  }}
                  className={`btn-tactile flex flex-col items-start justify-between border p-3 text-left ${
                    isSelected
                      ? "border-[#f7f7f1] bg-[#f7f7f1] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/18 bg-[#17191d]/72 text-[#f7f7f1] backdrop-blur-sm hover:border-[#c7ff2e]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 font-mono text-[9px] font-bold ${badgeColor}`}>
                      {preset.badge}
                    </span>
                    <span
                      className={`font-mono text-[9px] font-semibold ${
                        isSelected ? "text-[#0a0a0a]/70" : "text-[#6f7780]"
                      }`}
                    >
                      {preset.profileCode}
                    </span>
                  </div>
                  <span className="font-display mt-2 text-base font-extrabold uppercase leading-tight tracking-[0.03em]">
                    {preset.shortLabel.replace(/^(FAIL|WARNING|PASS)\s*·\s*/, "")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
