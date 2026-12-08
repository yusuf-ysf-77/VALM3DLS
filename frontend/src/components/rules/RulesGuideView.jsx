"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { animate, stagger } from "animejs";
import {
  INITIAL_RULES,
  RULE_DOMAINS,
  SOFTWARE_PROFILES,
} from "@/mock/mockData";
import { fetchProfilesApi, fetchRulesApi } from "@/lib/apiClient";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import DossierBarcode from "@/components/common/DossierBarcode";
import DossierSelect from "@/components/common/DossierSelect";
import { ButtonArrow, CornerArrowMark, CrosshairMark, RouteArrowText } from "@/components/common/DossierMarks";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useLoadingPopup, useTrackLoading } from "@/components/common/LoadingPopupProvider";

export default function RulesGuideView() {
  const { lang, t, domainLabels, localizeRule } = useLanguage();
  const { isTaskActive } = useLoadingPopup();
  const [rules, setRules] = useState(INITIAL_RULES);
  const [profiles, setProfiles] = useState(SOFTWARE_PROFILES);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [offlineNotice, setOfflineNotice] = useState("");
  const pageRef = useRef(null);
  const rulesTbodyRef = useRef(null);

  useTrackLoading(
    "rules-catalog-fetch",
    loadingCatalog,
    t.loading.loadingKbTitle,
    t.loading.loadingKbSub
  );

  const [domainFilter, setDomainFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [routeFilter, setRouteFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const pageReady = !loadingCatalog && !isTaskActive("rules-catalog-fetch");
  useWorkspaceAnimations(pageRef, "rules-guide", lang, pageReady);

  useEffect(() => {
    if (!pageReady || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tbody = rulesTbodyRef.current;
    if (!tbody) return;
    const rows = Array.from(tbody.querySelectorAll("tr")).slice(0, 28);
    if (!rows.length) return;
    animate(rows, {
      opacity: [0, 1],
      translateY: [12, 0],
      duration: 500,
      delay: stagger(28, { start: 40 }),
      ease: "outExpo",
      onComplete: () => {
        rows.forEach((r) => {
          r.style.transform = "";
        });
      },
    });
  }, [pageReady, domainFilter, tierFilter, routeFilter, search, rules.length]);

  useEffect(() => {
    let cancelled = false;

    async function loadCatalog() {
      try {
        const [apiRules, apiProfiles] = await Promise.all([
          fetchRulesApi(),
          fetchProfilesApi(),
        ]);
        if (cancelled) return;
        if (Array.isArray(apiRules) && apiRules.length > 0) setRules(apiRules);
        if (Array.isArray(apiProfiles) && apiProfiles.length > 0) setProfiles(apiProfiles);
        setOfflineNotice("");
      } catch {
        if (cancelled) return;
        setOfflineNotice("offline");
      } finally {
        if (!cancelled) setLoadingCatalog(false);
      }
    }

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const t1 = rules.filter((r) => r.tier === 1).length;
    const t2 = rules.filter((r) => r.tier === 2).length;
    const t3 = rules.filter((r) => r.tier === 3).length;
    const active = rules.filter((r) => r.isActive).length;
    return { total: rules.length, active, t1, t2, t3 };
  }, [rules]);

  const domainCounts = useMemo(() => {
    const map = {};
    for (const d of RULE_DOMAINS) map[d] = 0;
    for (const r of rules) {
      if (map[r.domain] !== undefined) map[r.domain] += 1;
    }
    return map;
  }, [rules]);

  const localizedRules = useMemo(
    () => rules.map((r) => ({ raw: r, loc: localizeRule(r) })),
    [rules, localizeRule]
  );

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localizedRules.filter(({ raw, loc }) => {
      if (domainFilter !== "ALL" && raw.domain !== domainFilter) return false;
      if (tierFilter !== "ALL" && String(raw.tier) !== tierFilter) return false;
      if (routeFilter === "UNIVERSAL" && raw.profileCode !== null) return false;
      if (routeFilter !== "ALL" && routeFilter !== "UNIVERSAL" && raw.profileCode !== routeFilter) {
        return false;
      }
      if (
        q &&
        !(raw.ruleCode || "").toLowerCase().includes(q) &&
        !(raw.name || "").toLowerCase().includes(q) &&
        !(raw.recommendation || "").toLowerCase().includes(q) &&
        !(loc.name || "").toLowerCase().includes(q) &&
        !(loc.recommendation || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [localizedRules, domainFilter, tierFilter, routeFilter, search]);

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — 3-Tone Industrial Dossier Guide Masthead */}
        <header
          data-scroll-reveal
          data-scroll-stagger
          className="dossier-frame grid grid-cols-1 lg:grid-cols-12"
        >
          <div
            data-scroll-item
            className="flex flex-row items-center justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a] lg:col-span-2 lg:flex-col lg:items-start lg:border-b-0 lg:border-r"
          >
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                {t.rules.sector}
              </span>
              <span className="font-display mt-1 block text-5xl font-extrabold leading-none">
                FC65
              </span>
            </div>
            <div className="text-right font-mono text-[10px] font-bold uppercase leading-snug lg:text-left">
              <span className="block">
                {stats.total} {t.rules.expertRules}
              </span>
              <span className="block opacity-75">{t.rules.publicGuide}</span>
            </div>
          </div>

          <div
            data-scroll-item
            className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-6"
          >
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f7780]">
              <span>{t.rules.eyebrow}</span>
              <CrosshairMark size={22} className="text-[#c7ff2e]" />
            </div>

            <div className="my-4">
              <h1
                key={lang}
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] text-[#f7f7f1] sm:text-6xl"
              >
                <span className="block">{t.rules.title1}</span>
                <span className="mt-1 block text-[#c7ff2e]">{t.rules.title2}</span>
              </h1>
            </div>

            <p
              data-text-words
              className="border-t border-[#c9d0d6]/16 pt-3 text-xs leading-relaxed text-[#c9d0d6]"
            >
              {t.rules.lead}
            </p>
          </div>

          <div
            data-scroll-item
            className="flex flex-col justify-between border-t border-[#c9d0d6]/20 bg-[#f7f7f1] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0"
          >
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>{t.rules.readOnly}</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-4">
              <DossierBarcode className="h-10 w-full" color="#0a0a0a" />
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] font-bold text-[#0a0a0a]/75">
                <span>
                  {stats.t1} T1 · {String(stats.t2).padStart(2, "0")} T2 ·{" "}
                  {String(stats.t3).padStart(2, "0")} T3
                </span>
                <span>04 PIPELINE</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#0a0a0a]/15 pt-3">
              <span className="font-mono text-[10px] font-bold uppercase">
                {t.rules.readyPractice}
              </span>
              <Link
                href="/validate"
                className="btn-tactile btn-obsidian px-4 py-2 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
              >
                <span>{t.rules.openValidate}</span>
                <ButtonArrow size={17} />
              </Link>
            </div>
          </div>
        </header>

        {offlineNotice && (
          <div
            role="status"
            className="border border-[#f59e0b]/60 bg-[#f59e0b]/12 px-4 py-3 font-mono text-xs text-[#fcd34d]"
          >
            <strong className="uppercase">[API NOTICE]</strong>{" "}
            {lang === "en"
              ? "Backend API (localhost:4000) is unreachable. Showing local 65-rule seed catalog."
              : "Backend API (localhost:4000) tidak dapat dijangkau. Menampilkan katalog 65 aturan seed lokal."}
          </div>
        )}

        {/* ROW 2 — 4-Step Workflow */}
        <section data-scroll-reveal className="dossier-frame p-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#c9d0d6]/16 pb-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
                {t.rules.sec1Eyebrow}
              </p>
              <h2
                key={`r1-${lang}`}
                data-text-chars
                className="font-display mt-1 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1] sm:text-4xl"
              >
                {t.rules.sec1Title}
              </h2>
            </div>
            <CrosshairMark size={22} className="text-[#c7ff2e]" />
          </div>

          <div
            data-scroll-stagger
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            {t.rules.steps.map((item) => (
              <article
                key={item.step}
                data-scroll-item
                className="glass-surface flex flex-col justify-between border border-[#c9d0d6]/18 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="bg-[#c7ff2e] px-2.5 py-0.5 font-extrabold text-[#0a0a0a]">
                      {lang === "en" ? `STEP ${item.step}` : `LANGKAH ${item.step}`}
                    </span>
                    <span className="font-bold text-[#6f7780]">{item.tag}</span>
                  </div>
                  <h3 className="font-display mt-4 text-2xl font-extrabold uppercase leading-tight text-[#f7f7f1]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#c9d0d6]">{item.desc}</p>
                </div>

                <div className="mt-5 border-t border-[#c9d0d6]/14 pt-3 font-mono text-[10px] font-bold uppercase tracking-wider text-[#c7ff2e]">
                  {"//"} {item.badge}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ROW 3 — Match-Resolve-Act + 3 Rule Tiers */}
        <section data-scroll-reveal className="dossier-frame p-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#c9d0d6]/16 pb-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c7ff2e]">
                {t.rules.sec2Eyebrow}
              </p>
              <h2
                key={`r2-${lang}`}
                data-text-chars
                className="font-display mt-1 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1] sm:text-4xl"
              >
                {t.rules.sec2Title}
              </h2>
            </div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
              DATA-DRIVEN INFERENCE ENGINE
            </span>
          </div>

          <div data-scroll-stagger className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {t.rules.mechanisms.map((m, idx) => (
              <div
                key={m.code}
                data-scroll-item
                className="glass-surface border border-[#c9d0d6]/18 p-5"
              >
                <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                  <span className="bg-[#f7f7f1] px-2.5 py-0.5 text-[#0a0a0a]">
                    {lang === "en" ? `PHASE 0${idx + 1}` : `FASE 0${idx + 1}`} · {m.code}
                  </span>
                  <CornerArrowMark size={18} direction="right" className="text-[#c7ff2e]" />
                </div>
                <h3 className="font-display mt-3.5 text-2xl font-extrabold uppercase text-[#f7f7f1]">
                  {m.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#c9d0d6]">{m.desc}</p>
              </div>
            ))}
          </div>

          <div
            data-scroll-stagger
            className="mt-5 grid grid-cols-1 gap-4 border-t border-[#c9d0d6]/14 pt-5 lg:grid-cols-3"
          >
            {t.rules.tiers.map((tierCard) => (
              <div
                key={tierCard.tier}
                data-scroll-item
                className={`glass-surface border border-[#c9d0d6]/18 border-t-2 p-5 ${tierCard.border}`}
              >
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f7780]">
                    {tierCard.tier}
                  </span>
                  <span
                    className={`font-display text-4xl font-extrabold leading-none ${tierCard.color}`}
                  >
                    {tierCard.count}
                  </span>
                </div>
                <h3 className="font-display mt-2 text-xl font-extrabold uppercase text-[#f7f7f1]">
                  {tierCard.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#c9d0d6]">{tierCard.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ROW 4 — 4 Bidirectional Routes Matrix & Domain Coverage */}
        <section
          data-scroll-reveal
          data-scroll-stagger
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div data-scroll-item className="dossier-frame p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#c9d0d6]/16 pb-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                  {t.rules.sec3Eyebrow}
                </p>
                <h2
                  key={`r3-${lang}`}
                  data-text-chars
                  className="font-display mt-1 text-2xl font-extrabold uppercase text-[#f7f7f1]"
                >
                  {t.rules.sec3Title}
                </h2>
              </div>
              <CrosshairMark size={20} className="text-[#c7ff2e]" />
            </div>

            <div className="mt-4 overflow-x-auto overflow-y-hidden">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead className="border-b border-[#c9d0d6]/20 bg-[#0a0a0a]/80 text-[10px] uppercase tracking-wider text-[#c7ff2e]">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5">{t.rules.colRoute}</th>
                    <th scope="col" className="px-3.5 py-2.5">{lang === "en" ? "Scale" : "Skala"}</th>
                    <th scope="col" className="px-3.5 py-2.5">Up Axis</th>
                    <th scope="col" className="px-3.5 py-2.5">Handedness</th>
                    <th scope="col" className="px-3.5 py-2.5">Normal Map</th>
                  </tr>
                </thead>
                <tbody data-inner-stagger className="divide-y divide-[#c9d0d6]/12">
                  {profiles.map((p) => (
                    <tr key={p.code} data-inner-item className="hover:bg-[#c7ff2e]/6">
                      <td className="px-3.5 py-3">
                        <span className="font-display block text-base font-bold uppercase text-[#f7f7f1]">
                          <RouteArrowText
                            source={p.sourceSoftware}
                            target={p.targetSoftware}
                            name={p.name}
                            arrowSize={14}
                          />
                        </span>
                        <span className="text-[10px] text-[#6f7780]">{p.code}</span>
                      </td>
                      <td className="px-3.5 py-3 font-bold text-[#f7f7f1]">{p.unitScale}x</td>
                      <td className="px-3.5 py-3 font-bold text-[#f7f7f1]">{p.upAxis}</td>
                      <td className="px-3.5 py-3 text-[#c9d0d6]">
                        {p.handedness === "LEFT_HANDED" ? "Left-Handed" : "Right-Handed"}
                      </td>
                      <td className="px-3.5 py-3 font-bold text-[#c7ff2e]">
                        {p.normalConvention === "DIRECTX" ? "DirectX (-Y)" : "OpenGL (+Y)"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div data-scroll-item className="dossier-frame p-6 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#c9d0d6]/16 pb-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                  {t.rules.sec4Eyebrow}
                </p>
                <h2
                  key={`r4-${lang}`}
                  data-text-chars
                  className="font-display mt-1 text-2xl font-extrabold uppercase text-[#f7f7f1]"
                >
                  {t.rules.sec4Title}
                </h2>
              </div>
              <span className="bg-[#c7ff2e] px-2.5 py-1 font-mono text-[10px] font-extrabold text-[#0a0a0a]">
                {stats.total} {t.rules.rulesUnit}
              </span>
            </div>

            <div data-inner-stagger className="mt-4 grid grid-cols-2 gap-2.5">
              {RULE_DOMAINS.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  data-inner-item
                  onClick={() => setDomainFilter(domainFilter === dom ? "ALL" : dom)}
                  className={`btn-tactile flex flex-col items-start justify-between border p-3.5 text-left ${
                    domainFilter === dom
                      ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                      : "border-[#c9d0d6]/18 bg-[#17191d]/75 text-[#f7f7f1] hover:border-[#c7ff2e]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between font-mono text-[10px] font-bold">
                    <span>{dom}</span>
                    <span className={domainFilter === dom ? "text-[#0a0a0a]" : "text-[#c7ff2e]"}>
                      {String(domainCounts[dom] || 0).padStart(2, "0")}
                    </span>
                  </div>
                  <span
                    className={`mt-1.5 text-[11px] leading-snug ${
                      domainFilter === dom ? "font-semibold text-[#0a0a0a]" : "text-[#c9d0d6]"
                    }`}
                  >
                    {domainLabels[dom] || dom}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ROW 5 — Public Read-Only 65 Rules Catalog */}
        <section data-scroll-reveal className="space-y-4">
          <div
            data-inner-stagger
            className="dossier-frame flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-65">
              <input
                id="guide-rule-search"
                data-inner-item
                name="guideRuleSearch"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.rules.searchPlaceholder}
                aria-label={t.rules.searchPlaceholder}
                className="h-9 min-w-50 flex-1 border border-[#c9d0d6]/25 bg-[#17191d]/80 px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
              />

              <div data-inner-item>
                <DossierSelect
                  id="guide-domain-filter"
                  value={domainFilter}
                  onChange={setDomainFilter}
                  ariaLabel={t.rules.allDomain}
                  className="w-40"
                  options={[
                    { value: "ALL", label: t.rules.allDomain },
                    ...RULE_DOMAINS.map((d) => ({ value: d, label: d })),
                  ]}
                />
              </div>

              <div data-inner-item>
                <DossierSelect
                  id="guide-tier-filter"
                  value={tierFilter}
                  onChange={setTierFilter}
                  ariaLabel={t.rules.allTier}
                  className="w-53.75"
                  options={[
                    { value: "ALL", label: t.rules.allTier },
                    { value: "1", label: lang === "en" ? "Tier 1 (Initial Facts)" : "Tier 1 (Fakta Awal)" },
                    { value: "2", label: lang === "en" ? "Tier 2 (Chained Risks)" : "Tier 2 (Fakta Antara)" },
                    { value: "3", label: lang === "en" ? "Tier 3 (Final Verdict)" : "Tier 3 (Keputusan Akhir)" },
                  ]}
                />
              </div>

              <div data-inner-item>
                <DossierSelect
                  id="guide-route-filter"
                  value={routeFilter}
                  onChange={setRouteFilter}
                  ariaLabel={t.rules.allRoute}
                  className="w-46.25"
                  options={[
                    { value: "ALL", label: t.rules.allRoute },
                    { value: "UNIVERSAL", label: "Universal (ALL)" },
                    ...profiles.map((p) => ({ value: p.code, label: p.code })),
                  ]}
                />
              </div>
            </div>

            <span
              data-inner-item
              className="bg-[#c7ff2e] px-3 py-2 font-mono text-[10px] font-extrabold text-[#0a0a0a]"
            >
              {t.rules.showing} {filteredRules.length} / {rules.length} {t.rules.rulesUnit}
            </span>
          </div>

          <div className="dossier-frame border-b-4 border-b-[#c7ff2e]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#17191d]/80 px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                  {t.rules.sec5Eyebrow}
                </p>
                <h2
                  key={`r5-${lang}`}
                  data-text-chars
                  className="font-display text-2xl font-extrabold uppercase text-[#f7f7f1]"
                >
                  {t.rules.sec5Title}
                </h2>
              </div>
              <Link
                href="/validate"
                className="btn-tactile btn-lime px-4 py-2 font-display text-sm font-extrabold uppercase tracking-widest"
              >
                <span>{t.rules.testNow}</span>
                <ButtonArrow size={17} />
              </Link>
            </div>

            <div className="overflow-x-auto overflow-y-hidden">
              <table className="w-full min-w-205 border-collapse text-left text-xs">
                <thead className="border-b border-[#c9d0d6]/20 bg-[#0a0a0a]/90 font-mono text-[10px] uppercase tracking-wider text-[#c7ff2e]">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">{t.rules.colCode}</th>
                    <th scope="col" className="px-5 py-3.5">{t.rules.colCondition}</th>
                    <th scope="col" className="px-5 py-3.5">{t.rules.colRoute}</th>
                    <th scope="col" className="px-5 py-3.5">{t.rules.colDomainTier}</th>
                    <th scope="col" className="px-5 py-3.5">{t.rules.colSevSal}</th>
                    <th scope="col" className="px-5 py-3.5">{t.rules.colRec}</th>
                  </tr>
                </thead>
                <tbody ref={rulesTbodyRef} className="divide-y divide-[#c9d0d6]/12">
                  {filteredRules.map(({ raw: rule, loc }) => {
                    const clauses = rule.conditionsJson?.clauses || [];
                    const logic = rule.conditionsJson?.logic || "AND";
                    const sevBadge =
                      rule.severity === "CRITICAL"
                        ? "border border-[#ef4444]/65 bg-[#ef4444]/18 text-[#fca5a5]"
                        : rule.severity === "WARNING"
                          ? "border border-[#f59e0b]/65 bg-[#f59e0b]/18 text-[#fcd34d]"
                          : "border border-[#60a5fa]/65 bg-[#60a5fa]/18 text-[#93c5fd]";

                    return (
                      <tr key={rule.id} className="transition-colors hover:bg-[#c7ff2e]/6">
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-[#c7ff2e]">
                          {rule.ruleCode}
                          {rule.visualMarker && (
                            <span className="mt-1 block border border-[#ef4444]/40 bg-[#ef4444]/14 px-1.5 py-0.5 text-[9px] font-bold text-[#fca5a5]">
                              3D: {rule.visualMarker}
                            </span>
                          )}
                        </td>
                        <td className="max-w-sm px-5 py-3.5">
                          <span className="block font-bold text-[#f7f7f1]">{loc.name}</span>
                          <span className="mt-0.5 block wrap-break-word font-mono text-[10px] text-[#6f7780]">
                            IF ({logic}):{" "}
                            {clauses
                              .map((c) => `${c.fact} ${c.operator} ${JSON.stringify(c.value)}`)
                              .join(` ${logic} `)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[11px] font-semibold text-[#c9d0d6]">
                          {rule.profileCode || "UNIVERSAL"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono">
                          <span className="block font-bold text-[#f7f7f1]">{rule.domain}</span>
                          <span className="text-[10px] text-[#6f7780]">Tier {rule.tier}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono">
                          <span
                            className={`inline-flex h-6 w-19 items-center justify-center text-[9px] font-bold ${sevBadge}`}
                          >
                            {rule.severity}
                          </span>
                          <span className="mt-1 block text-[10px] text-[#6f7780]">
                            Sal {rule.salience} · Spec {clauses.length}
                          </span>
                        </td>
                        <td className="max-w-sm px-5 py-3.5 text-[11px] leading-relaxed text-[#c9d0d6]">
                          {loc.recommendation}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
