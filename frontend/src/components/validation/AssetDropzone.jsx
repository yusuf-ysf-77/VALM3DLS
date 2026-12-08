"use client";

import { useRef, useState } from "react";
import { ButtonArrow, CrosshairMark } from "@/components/common/DossierMarks";
import {
  MAX_FILE_SIZE_MB,
  REJECTED_PROJECT_EXTENSIONS,
  SUPPORTED_EXTENSIONS,
  WARN_FILE_SIZE_MB,
} from "@/mock/mockData";
import { useLanguage } from "@/lib/i18n/LanguageContext";

function getExtension(name) {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

export default function AssetDropzone({ uploadedFile, onFileAccepted }) {
  const { t } = useLanguage();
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
        title: `${t.validate.rejectedProjectTitle} (${ext})`,
        detail: t.validate.rejectedProjectDetail,
      });
      return;
    }

    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      setFeedback({
        type: "error",
        code: "R-SYS-01",
        title: `${t.validate.invalidExtTitle} (${ext || "?"})`,
        detail: t.validate.invalidExtDetail,
      });
      return;
    }

    if (sizeMb > MAX_FILE_SIZE_MB) {
      setFeedback({
        type: "error",
        code: "R-SYS-02",
        title: `${t.validate.tooLargeTitle} (${sizeMb.toFixed(2)} MB)`,
        detail: t.validate.tooLargeDetail,
      });
      return;
    }

    if (sizeMb > WARN_FILE_SIZE_MB) {
      setFeedback({
        type: "warning",
        code: "R-SYS-03",
        title: `${t.validate.warnSizeTitle} (${sizeMb.toFixed(2)} MB)`,
        detail: t.validate.warnSizeDetail,
      });
    } else {
      setFeedback({
        type: "info",
        code: "READY",
        title: `${file.name} (${sizeMb.toFixed(2)} MB)`,
        detail: t.validate.readyFileDetail,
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
            {t.validate.dropzoneHeader}
          </h2>
        </div>
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6f7780]">
          {t.validate.dropzoneLimit}
        </span>
      </div>

        <div
          data-inner-stagger
          className="flex flex-1 flex-col justify-between p-5"
        >
        {/* Industrial Drafting Dropzone */}
        <input
          ref={inputRef}
          type="file"
          accept=".glb,.gltf,.fbx,.obj,.blend,.uasset,.unitypackage"
          onChange={handleChange}
          className="hidden"
          aria-label={t.validate.chooseFile}
        />
        <div
          role="button"
          tabIndex={0}
          data-inner-item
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
                  ? `${t.validate.dropActivePrefix} ${uploadedFile.name}`
                  : t.validate.dropPrompt}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#c9d0d6]">
                {t.validate.dropHelpPre}{" "}
                <span className="font-mono font-bold text-[#c7ff2e]">.glb .gltf .fbx .obj</span>.{" "}
                {t.validate.dropHelpMid} (
                <span className="font-mono text-[#f7f7f1]">.blend .uasset .unitypackage</span>){" "}
                {t.validate.dropHelpPost}{" "}
                <span className="font-mono font-bold text-[#f7f7f1]">R-SYS-01</span>.
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#c7ff2e] bg-[#c7ff2e] px-4 py-2.5 text-center font-display text-sm font-extrabold uppercase tracking-[0.12em] text-[#0a0a0a] transition-all duration-200 ease-out group-hover:-translate-y-0.5 group-hover:border-[#dbff6e] group-hover:bg-[#dbff6e] group-hover:shadow-[0_6px_18px_rgba(199,255,46,0.24)] group-active:translate-y-0 group-active:scale-[0.98]">
            <span>{t.validate.chooseFile}</span>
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

        {/* Step-by-Step Validation Guide (Replaces Demo Presets cleanly) */}
        <div className="mt-4 border-t border-[#c9d0d6]/14 pt-4">
          <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
            <span>{t.validate.guideHeading}</span>
            <CrosshairMark size={18} className="text-[#c7ff2e]" />
          </div>
          <ol data-inner-stagger className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {t.validate.guideSteps.map((step) => (
              <li
                key={step.num}
                data-inner-item
                className="flex items-start gap-3 border border-[#c9d0d6]/16 bg-[#14161a]/82 p-3 text-left"
              >
                <span className="mt-0.5 inline-flex h-6 w-7 shrink-0 items-center justify-center bg-[#c7ff2e] font-mono text-[10px] font-extrabold text-[#0a0a0a]">
                  {step.num}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold uppercase leading-tight tracking-[0.04em] text-[#f7f7f1]">
                    {step.title}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#c9d0d6]">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
