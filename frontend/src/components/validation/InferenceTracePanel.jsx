"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { animate, stagger } from "animejs";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function InferenceTracePanel({ traceLogs = [], sessionKey = "" }) {
  const { lang, t, localizeTraceLog } = useLanguage();
  const [tierFilter, setTierFilter] = useState("ALL");
  const tbodyRef = useRef(null);

  const localizedLogs = useMemo(
    () => traceLogs.map((entry) => localizeTraceLog(entry)),
    [traceLogs, localizeTraceLog]
  );

  const filteredLogs = useMemo(() => {
    if (tierFilter === "ALL") return localizedLogs;
    return localizedLogs.filter((entry) => String(entry.tier) === tierFilter);
  }, [localizedLogs, tierFilter]);

  useEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rows = tbody.querySelectorAll("tr");
    if (!rows.length) return;

    animate(rows, {
      opacity: [0, 1],
      translateY: [16, 0],
      duration: 620,
      delay: stagger(55),
      ease: "outExpo",
    });
  }, [sessionKey, tierFilter]);

  return (
    <section aria-labelledby="trace-log-heading" data-scroll-reveal className="dossier-frame">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c9d0d6]/16 bg-[#17191d]/75 px-5 py-4 backdrop-blur-md sm:px-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center bg-[#c7ff2e] font-mono text-[10px] font-bold text-[#0a0a0a]">
              FC
            </span>
            <h2
              key={`trace-h2-${lang}`}
              id="trace-log-heading"
              data-text-slow-chars
              className="font-display text-2xl font-extrabold uppercase tracking-[0.03em] text-[#f7f7f1]"
            >
              {t.report.traceTitle}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#c9d0d6]">{t.report.traceSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          {["ALL", "1", "2", "3"].map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`btn-tactile border px-3 py-1.5 font-bold ${
                tierFilter === tier
                  ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                  : "border-[#c9d0d6]/20 bg-[#111214] text-[#c9d0d6] hover:border-[#c7ff2e]"
              }`}
            >
              {tier === "ALL" ? `${t.report.filterAll} (${traceLogs.length})` : `Tier ${tier}`}
            </button>
          ))}
        </div>
      </div>

      <div data-lenis-prevent className="dossier-scroll max-h-115 overflow-auto">
        <table className="w-full min-w-180 border-collapse text-left font-mono text-xs">
          <thead className="sticky top-0 z-10 bg-[#0a0a0a] text-[10px] uppercase tracking-wider text-[#c7ff2e]">
            <tr className="border-b border-[#c9d0d6]/18">
              <th scope="col" className="px-5 py-3">Step</th>
              <th scope="col" className="px-5 py-3">Rule Fired</th>
              <th scope="col" className="px-5 py-3">Tier</th>
              <th scope="col" className="px-5 py-3">Sal / Spec</th>
              <th scope="col" className="px-5 py-3">Conflict Set</th>
              <th scope="col" className="px-5 py-3">Derived Fact</th>
            </tr>
          </thead>
          <tbody ref={tbodyRef} className="divide-y divide-[#c9d0d6]/12">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-[#6f7780]">
                  {t.report.traceEmpty}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => {
                const tierColor =
                  log.tier === 3
                    ? "bg-[#10b981] text-[#0a0a0a]"
                    : log.tier === 2
                      ? "bg-[#c7ff2e] text-[#0a0a0a]"
                      : "bg-[#f7f7f1] text-[#0a0a0a]";
                return (
                  <tr key={log.id} className="transition-colors hover:bg-[#17191d]">
                    <td className="whitespace-nowrap px-5 py-3.5 font-bold text-[#6f7780]">
                      #{String(log.cycleStep).padStart(2, "0")}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-[#f7f7f1]">{log.ruleCode}</span>
                      <span className="mt-0.5 block font-sans text-[11px] text-[#c9d0d6]">
                        {log.ruleName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className={`px-2 py-0.5 text-[10px] font-bold ${tierColor}`}>
                        T{log.tier || 1}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 font-bold text-[#f7f7f1]">
                      {log.salienceUsed}{" "}
                      <span className="font-normal text-[#6f7780]">/ {log.specificityUsed}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(log.conflictSetJson || []).map((code) => (
                          <span
                            key={`${log.cycleStep}-${code}`}
                            className={`px-2 py-0.5 text-[10px] ${
                              code === log.ruleCode
                                ? "bg-[#c7ff2e] font-bold text-[#0a0a0a]"
                                : "bg-[#17191d] text-[#6f7780]"
                            }`}
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="break-all px-5 py-3.5 font-semibold text-[#c7ff2e]">
                      {log.derivedFact}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
