"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { animate, splitText, stagger } from "animejs";
import { useLenisControl } from "@/components/common/SmoothScrollProvider";
import DossierSelect from "@/components/common/DossierSelect";
import { ButtonArrow } from "@/components/common/DossierMarks";
import { RULE_DOMAINS, SOFTWARE_PROFILES } from "@/mock/mockData";

const DEFAULT_CONDITIONS = {
  logic: "AND",
  clauses: [{ fact: "non_manifold_edges", operator: ">", value: 0 }],
};

const DEFAULT_ACTIONS = {
  setFact: { key: "fact:custom_rule_flag", value: true },
  emitDefect: true,
  message: "Deskripsi temuan cacat baru.",
};

export default function RuleEditorModal({ rule, onClose, onSave }) {
  const { stopLenis, startLenis } = useLenisControl();
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const titleRef = useRef(null);
  const closingRef = useRef(false);

  const handleAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;

    if (
      !backdrop ||
      !panel ||
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onClose();
      return;
    }

    closingRef.current = true;
    animate(backdrop, { opacity: [1, 0], duration: 220, ease: "outQuad" });
    animate(panel, {
      opacity: [1, 0],
      translateY: [0, 20],
      scale: [1, 0.965],
      duration: 220,
      ease: "inQuad",
      onComplete: () => {
        closingRef.current = false;
        onClose();
      },
    });
  }, [onClose]);

  const [ruleCode, setRuleCode] = useState(rule?.ruleCode || "R-CST-01");
  const [name, setName] = useState(rule?.name || "");
  const [profileCode, setProfileCode] = useState(rule?.profileCode || "ALL");
  const [domain, setDomain] = useState(rule?.domain || "GEOMETRY");
  const [tier, setTier] = useState(rule?.tier || 1);
  const [severity, setSeverity] = useState(rule?.severity || "WARNING");
  const [salience, setSalience] = useState(rule?.salience ?? 80);
  const [visualMarker, setVisualMarker] = useState(rule?.visualMarker || "");
  const [recommendation, setRecommendation] = useState(rule?.recommendation || "");
  const [isActive, setIsActive] = useState(rule ? Boolean(rule.isActive) : true);
  const [conditionsText, setConditionsText] = useState(() =>
    JSON.stringify(rule?.conditionsJson || DEFAULT_CONDITIONS, null, 2)
  );
  const [actionsText, setActionsText] = useState(() =>
    JSON.stringify(rule?.actionsJson || DEFAULT_ACTIONS, null, 2)
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    closingRef.current = false;
    stopLenis();

    const preventBgWheel = (e) => {
      if (!e.target?.closest?.("[data-modal-scroll]")) {
        e.preventDefault();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleAnimatedClose();
    };
    window.addEventListener("wheel", preventBgWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    let titleSplitter = null;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (backdropRef.current) {
        animate(backdropRef.current, { opacity: [0, 1], duration: 300, ease: "outQuad" });
      }
      if (panelRef.current) {
        animate(panelRef.current, {
          opacity: [0, 1],
          translateY: [28, 0],
          scale: [0.96, 1],
          duration: 440,
          ease: "outExpo",
        });
      }
      if (titleRef.current) {
        try {
          titleSplitter = splitText(titleRef.current, { chars: true });
          if (titleSplitter?.chars?.length) {
            animate(titleSplitter.chars, {
              opacity: [0, 1],
              translateY: [18, 0],
              duration: 840,
              delay: stagger(40, { start: 160 }),
              ease: "outExpo",
            });
          }
        } catch {
          // Safe fallback
        }
      }
    }

    return () => {
      try {
        titleSplitter?.revert?.();
      } catch {
        // Ignore cleanup mismatch
      }
      window.removeEventListener("wheel", preventBgWheel);
      window.removeEventListener("keydown", onKeyDown);
      startLenis();
    };
  }, [stopLenis, startLenis, handleAnimatedClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");

    if (!ruleCode.trim() || !name.trim() || !recommendation.trim()) {
      setError("Kode aturan, nama aturan, dan rekomendasi perbaikan wajib diisi.");
      return;
    }

    let parsedConditions;
    let parsedActions;
    try {
      parsedConditions = JSON.parse(conditionsText);
      if (!parsedConditions || !Array.isArray(parsedConditions.clauses)) {
        throw new Error("conditionsJson harus memuat array 'clauses'.");
      }
    } catch (err) {
      setError(`JSON conditionsJson tidak valid: ${err.message}`);
      return;
    }

    try {
      parsedActions = JSON.parse(actionsText);
      if (!parsedActions || typeof parsedActions !== "object") {
        throw new Error("actionsJson harus berupa objek JSON valid.");
      }
    } catch (err) {
      setError(`JSON actionsJson tidak valid: ${err.message}`);
      return;
    }

    const normalizedProfileCode = profileCode === "ALL" ? null : profileCode;
    const matchedProfile = SOFTWARE_PROFILES.find((p) => p.code === normalizedProfileCode);

    onSave({
      id: rule?.id || `rule-custom-${Date.now().toString(36)}`,
      profileId: matchedProfile ? matchedProfile.id : null,
      profileCode: normalizedProfileCode,
      ruleCode: ruleCode.trim().toUpperCase(),
      name: name.trim(),
      domain,
      tier: Number(tier),
      severity,
      salience: Number(salience),
      visualMarker: visualMarker || null,
      conditionsJson: parsedConditions,
      actionsJson: parsedActions,
      recommendation: recommendation.trim(),
      isActive,
    });
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={backdropRef}
      role="presentation"
      className="fixed inset-0 z-90 flex items-center justify-center bg-black/76 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAnimatedClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rule-editor-title"
        data-lenis-prevent
        className="dossier-frame flex max-h-[90vh] w-full max-w-3xl flex-col bg-[#111214]/94 text-[#f7f7f1] shadow-2xl backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#0a0a0a] bg-[#c7ff2e] px-6 py-4 text-[#0a0a0a]">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest opacity-80">
              VALMEDLS ADMIN // EDITOR ATURAN JSONB
            </p>
            <h2
              ref={titleRef}
              id="rule-editor-title"
              className="font-display truncate text-2xl font-extrabold uppercase tracking-[0.03em]"
            >
              {rule ? `Ubah Aturan ${rule.ruleCode}` : "Tambah Aturan Produksi Forward Chaining"}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleAnimatedClose}
            aria-label="Tutup editor aturan"
            className="btn-tactile btn-obsidian shrink-0 px-3 py-1.5 font-mono text-xs font-bold"
          >
            ESC
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div data-modal-scroll data-lenis-prevent className="space-y-4 overflow-y-auto overscroll-contain bg-[#111214]/90 p-6 text-xs">
            {error && (
              <div className="border border-[#ef4444]/65 bg-[#ef4444]/15 px-4 py-2.5 text-xs font-semibold text-[#fca5a5]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label htmlFor="rule-editor-code" className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Kode Aturan
                </span>
                <input
                  id="rule-editor-code"
                  type="text"
                  value={ruleCode}
                  onChange={(e) => setRuleCode(e.target.value)}
                  className="mt-1.5 h-9 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3 font-mono text-xs text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                  required
                />
              </label>

              <label htmlFor="rule-editor-name" className="block sm:col-span-2">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Nama Aturan
                </span>
                <input
                  id="rule-editor-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 h-9 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3 text-xs text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.4fr_1fr_0.82fr_0.96fr_0.82fr]">
              <div className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Rute
                </span>
                <DossierSelect
                  value={profileCode}
                  onChange={setProfileCode}
                  ariaLabel="Pilih rute aturan"
                  className="mt-1.5 w-full"
                  triggerClassName="font-mono text-[11px]"
                  options={[
                    { value: "ALL", label: "ALL" },
                    ...SOFTWARE_PROFILES.map((p) => ({ value: p.code, label: p.code })),
                  ]}
                />
              </div>

              <div className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Domain
                </span>
                <DossierSelect
                  value={domain}
                  onChange={setDomain}
                  ariaLabel="Pilih domain aturan"
                  className="mt-1.5 w-full"
                  triggerClassName="font-mono text-[11px]"
                  options={RULE_DOMAINS.map((d) => ({ value: d, label: d }))}
                />
              </div>

              <div className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Tier
                </span>
                <DossierSelect
                  value={tier}
                  onChange={(val) => setTier(Number(val))}
                  ariaLabel="Pilih tier aturan"
                  className="mt-1.5 w-full"
                  triggerClassName="font-mono text-[11px]"
                  options={[
                    { value: 1, label: "Tier 1" },
                    { value: 2, label: "Tier 2" },
                    { value: 3, label: "Tier 3" },
                  ]}
                />
              </div>

              <div className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Severity
                </span>
                <DossierSelect
                  value={severity}
                  onChange={setSeverity}
                  ariaLabel="Pilih tingkat keparahan aturan"
                  className="mt-1.5 w-full"
                  triggerClassName="font-mono text-[11px]"
                  options={[
                    { value: "CRITICAL", label: "CRITICAL" },
                    { value: "WARNING", label: "WARNING" },
                    { value: "INFO", label: "INFO" },
                  ]}
                />
              </div>

              <label htmlFor="rule-editor-salience" className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Salience
                </span>
                <input
                  id="rule-editor-salience"
                  type="number"
                  min={1}
                  max={100}
                  value={salience}
                  onChange={(e) => setSalience(e.target.value)}
                  className="mt-1.5 h-9 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3 font-mono text-xs text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                  Penanda Visual 3D
                </span>
                <DossierSelect
                  value={visualMarker}
                  onChange={setVisualMarker}
                  ariaLabel="Pilih penanda visual 3D"
                  className="mt-1.5 w-full"
                  triggerClassName="font-mono text-xs"
                  options={[
                    { value: "", label: "Tidak ada" },
                    { value: "NON_MANIFOLD_EDGES", label: "NON_MANIFOLD_EDGES" },
                    { value: "INVERTED_NORMALS", label: "INVERTED_NORMALS" },
                    { value: "BOUNDING_BOX_SCALE", label: "BOUNDING_BOX_SCALE" },
                  ]}
                />
              </div>

              <label htmlFor="rule-editor-active" className="flex items-end gap-2.5 pb-2">
                <input
                  id="rule-editor-active"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#c7ff2e]"
                />
                <span className="text-xs font-semibold text-[#f7f7f1]">
                  Aturan Aktif (dievaluasi pada mesin Forward Chaining)
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label htmlFor="rule-editor-conditions" className="block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6f7780]">
                  conditionsJson
                </span>
                <textarea
                  id="rule-editor-conditions"
                  rows={8}
                  value={conditionsText}
                  onChange={(e) => setConditionsText(e.target.value)}
                  spellCheck={false}
                  className="mt-1.5 w-full border border-[#c9d0d6]/25 bg-[#0a0a0a] p-3 font-mono text-[11px] leading-relaxed text-[#93c5fd] focus:border-[#c7ff2e] focus:outline-none"
                />
              </label>

              <label htmlFor="rule-editor-actions" className="block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6f7780]">
                  actionsJson
                </span>
                <textarea
                  id="rule-editor-actions"
                  rows={8}
                  value={actionsText}
                  onChange={(e) => setActionsText(e.target.value)}
                  spellCheck={false}
                  className="mt-1.5 w-full border border-[#c9d0d6]/25 bg-[#0a0a0a] p-3 font-mono text-[11px] leading-relaxed text-[#6ee7b7] focus:border-[#c7ff2e] focus:outline-none"
                />
              </label>
            </div>

            <label htmlFor="rule-editor-recommendation" className="block">
              <span className="font-mono text-[10px] font-bold uppercase text-[#6f7780]">
                Rekomendasi Perbaikan Teknis
              </span>
              <textarea
                id="rule-editor-recommendation"
                rows={2}
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                className="mt-1.5 w-full border border-[#c9d0d6]/25 bg-[#17191d] p-3 text-xs text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                required
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#c9d0d6]/16 bg-[#0a0a0a] px-6 py-4">
            <button
              type="button"
              onClick={handleAnimatedClose}
              className="btn-tactile btn-outline px-5 py-2 font-display text-sm font-bold uppercase tracking-widest"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-tactile btn-lime px-6 py-2 font-display text-sm font-extrabold uppercase tracking-widest"
            >
              <span>Simpan Aturan</span>
              <ButtonArrow size={17} />
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
