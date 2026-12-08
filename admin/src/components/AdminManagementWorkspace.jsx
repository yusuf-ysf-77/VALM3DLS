"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { animate, stagger } from "animejs";
import {
  API_BASE_URL,
  createRuleApi,
  deleteRuleApi,
  fetchProfilesApi,
  fetchRulesApi,
  resetRulesSeedApi,
  updateProfileApi,
  updateRuleApi,
} from "@/lib/apiClient";
import AdminNavbar from "./AdminNavbar";
import RuleEditorModal from "./RuleEditorModal";
import DossierBarcode from "./common/DossierBarcode";
import DossierSelect from "./common/DossierSelect";
import InteractiveTriangleBackdrop from "./common/InteractiveTriangleBackdrop";
import { CornerArrowMark, CrosshairMark, RouteArrowText } from "./common/DossierMarks";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";
import { useLenisControl } from "./common/SmoothScrollProvider";
import { useLoadingPopup, useTrackLoading } from "./common/LoadingPopupProvider";

const RULE_DOMAINS = [
  "SYSTEM",
  "GEOMETRY",
  "SCALE",
  "UV",
  "MATERIAL",
  "RIGGING",
  "DECISION",
];

export default function AdminManagementWorkspace() {
  const { startLenis, scrollTo } = useLenisControl();
  const { isTaskActive } = useLoadingPopup();

  const [rules, setRules] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState("checking"); // checking | online | offline

  const [activeTab, setActiveTab] = useState("rules");
  const [resetTick, setResetTick] = useState(0);
  const [domainFilter, setDomainFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [routeFilter, setRouteFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [toast, setToast] = useState("");
  const [toastTone, setToastTone] = useState("ok");
  const [toastVisible, setToastVisible] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [busyMeta, setBusyMeta] = useState({
    title: "Memproses Perubahan Admin",
    subtitle: "Menyinkronkan perubahan ke PostgreSQL...",
  });

  const toastTimerRef = useRef(null);
  const pageRef = useRef(null);
  const workspaceRef = useRef(null);
  const tbodyRef = useRef(null);
  const profilesGridRef = useRef(null);

  const displayRuleTotal = rules.length || 65;

  useTrackLoading(
    "admin-fetch-data",
    loading,
    "Memuat Basis Pengetahuan",
    "Menyinkronkan 65 aturan Forward Chaining & 4 profil rute dari PostgreSQL..."
  );
  useTrackLoading("admin-busy-action", busyAction, busyMeta.title, busyMeta.subtitle);

  const pageReady = !loading && !isTaskActive("admin-fetch-data");

  useWorkspaceAnimations(
    pageRef,
    `admin-${resetTick}-${activeTab}`,
    `${displayRuleTotal}-${activeTab}-${resetTick}`,
    pageReady
  );

  const flashToast = useCallback((msg, tone = "ok") => {
    setToast(msg);
    setToastTone(tone);
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const scrollToTopImmediate = useCallback(() => {
    startLenis();
    scrollTo(0, { immediate: true, force: true });
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [startLenis, scrollTo]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [apiRules, apiProfiles] = await Promise.all([
        fetchRulesApi(),
        fetchProfilesApi(),
      ]);
      setRules(Array.isArray(apiRules) ? apiRules : []);
      setProfiles(Array.isArray(apiProfiles) ? apiProfiles : []);
      setBackendStatus("online");
    } catch (err) {
      setBackendStatus("offline");
      flashToast(
        err?.message || "Gagal menghubungkan ke API backend http://localhost:4000/api.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [flashToast]);

  const handleSelectNavTab = useCallback(
    (targetTab) => {
      scrollToTopImmediate();
      if (targetTab === activeTab) {
        // Active nav button clicked again: reset filters/modals, scroll to top, replay 1-by-1 animations & refresh data
        setDomainFilter("ALL");
        setTierFilter("ALL");
        setRouteFilter("ALL");
        setSearch("");
        setEditorOpen(false);
        setEditingRule(null);
        setResetTick((prev) => prev + 1);
        refreshData();
        return;
      }
      setActiveTab(targetTab);
    },
    [activeTab, scrollToTopImmediate, refreshData]
  );

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [apiRules, apiProfiles] = await Promise.all([
          fetchRulesApi(),
          fetchProfilesApi(),
        ]);
        if (cancelled) return;
        setRules(Array.isArray(apiRules) ? apiRules : []);
        setProfiles(Array.isArray(apiProfiles) ? apiProfiles : []);
        setBackendStatus("online");
      } catch (err) {
        if (cancelled) return;
        setBackendStatus("offline");
        flashToast(
          err?.message || "Backend API belum berjalan di http://localhost:4000/api.",
          "error"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [flashToast]);

  const handleToggleRule = async (rule) => {
    setBusyMeta({
      title: "Memperbarui Status Aturan",
      subtitle: `Mengubah status aktif ${rule.ruleCode} pada PostgreSQL...`,
    });
    setBusyAction(true);
    try {
      const updated = await updateRuleApi(rule.id, { isActive: !rule.isActive });
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      flashToast(
        `Status aturan ${updated.ruleCode} diubah menjadi ${updated.isActive ? "Aktif" : "Nonaktif"}.`
      );
    } catch (err) {
      flashToast(err?.message || "Gagal memperbarui status aturan.", "error");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveRule = async (payload, existingRuleId) => {
    const isEdit = Boolean(existingRuleId);
    const saved = isEdit
      ? await updateRuleApi(existingRuleId, payload)
      : await createRuleApi(payload);

    setRules((prev) =>
      isEdit ? prev.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...prev]
    );
    setEditorOpen(false);
    setEditingRule(null);
    flashToast(
      isEdit
        ? `Aturan ${saved.ruleCode} berhasil diperbarui di PostgreSQL.`
        : `Aturan baru ${saved.ruleCode} berhasil disimpan ke PostgreSQL.`
    );
  };

  const handleDeleteRule = async (rule) => {
    setBusyMeta({
      title: "Menghapus Aturan Produksi",
      subtitle: `Memproses penghapusan aturan ${rule.ruleCode} di PostgreSQL...`,
    });
    setBusyAction(true);
    try {
      const res = await deleteRuleApi(rule.id);
      if (res?.deletedMode === "soft" && res.rule) {
        setRules((prev) => prev.map((r) => (r.id === res.rule.id ? res.rule : r)));
      } else {
        setRules((prev) => prev.filter((r) => r.id !== rule.id));
      }
      flashToast(res?.message || `Aturan ${rule.ruleCode} berhasil diproses.`);
    } catch (err) {
      flashToast(err?.message || "Gagal menghapus aturan.", "error");
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetSeed = async () => {
    setBusyMeta({
      title: "Memulihkan 65 Aturan Seed",
      subtitle: "Menyinkronkan ulang prisma/rules.seed.json ke PostgreSQL...",
    });
    setBusyAction(true);
    try {
      const res = await resetRulesSeedApi();
      if (Array.isArray(res?.rules)) {
        setRules(res.rules);
      } else {
        await refreshData();
      }
      const updatedProfiles = await fetchProfilesApi();
      if (Array.isArray(updatedProfiles)) setProfiles(updatedProfiles);
      flashToast(
        res?.message || "Basis pengetahuan dipulihkan ke 65 aturan resmi prisma/rules.seed.json."
      );
    } catch (err) {
      flashToast(err?.message || "Gagal mereset basis pengetahuan ke seed.", "error");
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdateProfileField = async (profile, field, value) => {
    if (field === "unitScale" && (!Number.isFinite(value) || value <= 0)) return;
    setProfiles((prev) =>
      prev.map((p) => (p.code === profile.code ? { ...p, [field]: value } : p))
    );
    setBusyMeta({
      title: "Menyimpan Parameter Rute",
      subtitle: `Memperbarui konfigurasi ${profile.code} (${field}) di PostgreSQL...`,
    });
    setBusyAction(true);
    try {
      const updated = await updateProfileApi(profile.id || profile.code, { [field]: value });
      setProfiles((prev) => prev.map((p) => (p.code === updated.code ? updated : p)));
      flashToast(`Parameter profil ${updated.code} tersimpan di PostgreSQL.`);
    } catch (err) {
      flashToast(err?.message || `Gagal memperbarui profil ${profile.code}.`, "error");
      await refreshData();
    } finally {
      setBusyAction(false);
    }
  };

  const summary = useMemo(() => {
    const total = Math.max(1, rules.length);
    const t1 = rules.filter((r) => r.tier === 1).length;
    const t2 = rules.filter((r) => r.tier === 2).length;
    const t3 = rules.filter((r) => r.tier === 3).length;
    const byDomain = {};
    for (const d of RULE_DOMAINS) {
      byDomain[d] = { total: 0, active: 0 };
    }
    for (const r of rules) {
      if (byDomain[r.domain]) {
        byDomain[r.domain].total += 1;
        if (r.isActive) byDomain[r.domain].active += 1;
      }
    }
    return {
      total: rules.length,
      active: rules.filter((r) => r.isActive).length,
      t1,
      t2,
      t3,
      t1Pct: (t1 / total) * 100,
      t2Pct: (t2 / total) * 100,
      t3Pct: (t3 / total) * 100,
      byDomain,
    };
  }, [rules]);

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      if (domainFilter !== "ALL" && r.domain !== domainFilter) return false;
      if (tierFilter !== "ALL" && String(r.tier) !== tierFilter) return false;
      if (routeFilter === "UNIVERSAL" && r.profileCode !== null) return false;
      if (routeFilter !== "ALL" && routeFilter !== "UNIVERSAL" && r.profileCode !== routeFilter) {
        return false;
      }
      if (
        q &&
        !(r.ruleCode || "").toLowerCase().includes(q) &&
        !(r.name || "").toLowerCase().includes(q) &&
        !(r.recommendation || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rules, domainFilter, tierFilter, routeFilter, search]);

  useEffect(() => {
    if (activeTab !== "rules" || !pageReady || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tbody = tbodyRef.current;
    if (!tbody) return;
    const rows = Array.from(tbody.querySelectorAll("tr")).slice(0, 32);
    if (!rows.length) return;
    animate(rows, {
      opacity: [0, 1],
      translateY: [14, 0],
      duration: 560,
      delay: stagger(34, { start: 60 }),
      ease: "outExpo",
      onComplete: () => {
        rows.forEach((r) => {
          r.style.transform = "";
        });
      },
    });
  }, [activeTab, pageReady, domainFilter, tierFilter, routeFilter, search, rules.length, resetTick]);

  useEffect(() => {
    if (activeTab !== "profiles" || !pageReady || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const grid = profilesGridRef.current;
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll("article"));
    if (!cards.length) return;
    animate(cards, {
      opacity: [0, 1],
      translateY: [24, 0],
      scale: [0.975, 1],
      duration: 680,
      delay: stagger(95, { start: 60 }),
      ease: "outExpo",
      onComplete: () => {
        cards.forEach((c) => {
          c.style.transform = "";
        });
      },
    });
    const innerFields = Array.from(grid.querySelectorAll("[data-profile-field]"));
    if (innerFields.length) {
      animate(innerFields, {
        opacity: [0, 1],
        translateY: [12, 0],
        duration: 520,
        delay: stagger(32, { start: 180 }),
        ease: "outExpo",
        onComplete: () => {
          innerFields.forEach((f) => {
            f.style.transform = "";
          });
        },
      });
    }
  }, [activeTab, pageReady, profiles.length, resetTick]);

  return (
    <>
      <AdminNavbar
        activeTab={activeTab}
        onSelectTab={handleSelectNavTab}
        onBrandReset={() => handleSelectNavTab(activeTab)}
        onOpenManagement={() => {
          setActiveTab("rules");
          workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        backendStatus={backendStatus}
        rulesCount={rules.length}
      />

      <main
        key={resetTick}
        ref={pageRef}
        className="relative min-h-screen pb-20 pt-28 text-[#f7f7f1] md:pt-24"
      >
        <InteractiveTriangleBackdrop />

        <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
          {/* ROW 1 — 3-Tone Industrial Dossier Admin Masthead (1-by-1 column & counter stagger) */}
          <section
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
                  ADMIN // PORT 3001
                </span>
                <span className="font-display mt-1 block text-5xl font-extrabold leading-none">
                  KB65
                </span>
              </div>
              <div className="text-right font-mono text-[10px] font-bold uppercase leading-snug lg:text-left">
                <span className="block">
                  AKTIF: {summary.active}/{summary.total}
                </span>
                <span className="block opacity-75">ORIGIN GUARDED</span>
              </div>
            </div>

            <div
              data-scroll-item
              className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-6"
            >
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f7780]">
                <span>VALMEDLS KNOWLEDGE BASE {"//"} KONSOL ADMIN TERPISAH</span>
                <CrosshairMark size={22} className="text-[#c7ff2e]" />
              </div>

              <div className="my-4">
                <h1
                  key={`${displayRuleTotal}-${resetTick}`}
                  data-text-slow-chars
                  className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] text-[#f7f7f1] sm:text-6xl"
                >
                  <span className="block">MANAJEMEN {displayRuleTotal} ATURAN</span>
                  <span className="mt-1 block text-[#c7ff2e]">&amp; 4 PROFIL RUTE</span>
                </h1>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#c9d0d6]/16 pt-3.5 font-mono text-[10px]">
                <span className="border border-[#c9d0d6]/25 bg-[#17191d] px-3 py-1.5 font-semibold text-[#c9d0d6]">
                  ENDPOINT: {API_BASE_URL}
                </span>
                <button
                  type="button"
                  onClick={refreshData}
                  className="btn-tactile btn-outline px-3.5 py-1.5 font-bold uppercase"
                >
                  Muat Ulang Data
                </button>
              </div>
            </div>

            <div
              data-scroll-item
              className="flex flex-col justify-between border-t border-[#c9d0d6]/20 bg-[#f7f7f1] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0"
            >
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                <span>DISTRIBUSI TIER {"//"} JSONB</span>
                <CornerArrowMark size={22} className="text-[#0a0a0a]" />
              </div>

              <div
                data-inner-stagger
                className="my-3 grid grid-cols-4 gap-2 border-y border-[#0a0a0a]/15 py-3 font-mono"
              >
                <div data-inner-item>
                  <span className="font-display block text-3xl font-extrabold leading-none">
                    {summary.active}
                  </span>
                  <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">Aktif</span>
                </div>
                <div data-inner-item className="border-l border-[#0a0a0a]/15 pl-2">
                  <span className="font-display block text-3xl font-extrabold leading-none">
                    {summary.t1}
                  </span>
                  <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">Tier 1</span>
                </div>
                <div data-inner-item className="border-l border-[#0a0a0a]/15 pl-2">
                  <span className="font-display block text-3xl font-extrabold leading-none">
                    {String(summary.t2).padStart(2, "0")}
                  </span>
                  <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">Tier 2</span>
                </div>
                <div data-inner-item className="border-l border-[#0a0a0a]/15 pl-2">
                  <span className="font-display block text-3xl font-extrabold leading-none">
                    {String(summary.t3).padStart(2, "0")}
                  </span>
                  <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">Tier 3</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex h-2 w-full overflow-hidden border border-[#0a0a0a]/30 bg-white">
                  <div data-bar-reveal className="h-full bg-[#0a0a0a]" style={{ width: `${summary.t1Pct}%` }} />
                  <div data-bar-reveal className="h-full bg-[#ef4444]" style={{ width: `${summary.t2Pct}%` }} />
                  <div data-bar-reveal className="h-full bg-[#2563eb]" style={{ width: `${summary.t3Pct}%` }} />
                </div>

                <DossierBarcode className="h-9 w-full" color="#0a0a0a" />

                <div data-inner-stagger className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-inner-item
                    disabled={busyAction}
                    onClick={handleResetSeed}
                    className="btn-tactile border border-[#0a0a0a] bg-transparent px-3 py-2 font-display text-sm font-bold uppercase tracking-[0.06em] text-[#0a0a0a] hover:bg-[#c7ff2e] disabled:opacity-50"
                  >
                    Reset 65 Seed
                  </button>
                  <button
                    type="button"
                    data-inner-item
                    disabled={busyAction}
                    onClick={() => {
                      setActiveTab("rules");
                      setEditingRule(null);
                      setEditorOpen(true);
                    }}
                    className="btn-tactile btn-obsidian px-3 py-2 font-display text-sm font-extrabold uppercase tracking-[0.06em] disabled:opacity-50"
                  >
                    + Tambah Aturan
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* ROW 1B — Statistik Jumlah Aturan Aktif per Domain */}
          <section data-scroll-reveal className="dossier-frame p-4">
            <div data-scroll-stagger className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {RULE_DOMAINS.map((dom) => {
                const stat = summary.byDomain[dom] || { total: 0, active: 0 };
                const selected = domainFilter === dom && activeTab === "rules";
                return (
                  <button
                    key={dom}
                    type="button"
                    data-scroll-item
                    onClick={() => {
                      setActiveTab("rules");
                      setDomainFilter(selected ? "ALL" : dom);
                    }}
                    className={`btn-tactile flex flex-col items-start border p-3 text-left font-mono ${
                      selected
                        ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                        : "border-[#c9d0d6]/16 bg-[#17191d]/80 text-[#f7f7f1] hover:border-[#c7ff2e]"
                    }`}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                      {dom}
                    </span>
                    <span className="font-display mt-1 text-2xl font-extrabold leading-none">
                      {stat.active}
                      <span className="text-sm opacity-65">/{stat.total}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ROW 2 — Contextual Active Section Strip (Single Nav Source in Topbar — Zero Duplicate Tabs) */}
          <div
            ref={workspaceRef}
            data-scroll-reveal
            className="dossier-frame flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center bg-[#c7ff2e] font-mono text-[11px] font-extrabold text-[#0a0a0a]">
                {activeTab === "rules" ? "01" : "02"}
              </span>
              <div>
                <h2
                  key={`${activeTab}-${rules.length}-${profiles.length}-${resetTick}`}
                  data-text-slow-chars
                  className="font-display text-xl font-extrabold uppercase tracking-[0.04em] text-[#f7f7f1] sm:text-2xl"
                >
                  {activeTab === "rules"
                    ? `Katalog Basis Aturan Forward Chaining (${rules.length})`
                    : `Konfigurasi 4 Profil Rute Bolak-Balik (${profiles.length})`}
                </h2>
              </div>
            </div>

            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
              <span>{"//"} AKSES LANGSUNG ORIGIN :3001</span>
              <CrosshairMark size={18} className="text-[#c7ff2e]" />
            </span>
          </div>

          {activeTab === "rules" ? (
            <div className="space-y-5">
              <section
                data-scroll-reveal
                data-scroll-stagger
                className="dossier-frame flex flex-wrap items-center gap-2.5 p-4 text-xs"
              >
                <input
                  id="admin-rule-search"
                  data-scroll-item
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode (R-SCL-01), nama, atau rekomendasi..."
                  aria-label="Cari aturan produksi"
                  className="h-9 min-w-50 flex-1 border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                />

                <div data-scroll-item>
                  <DossierSelect
                    id="admin-domain-filter"
                    value={domainFilter}
                    onChange={setDomainFilter}
                    ariaLabel="Filter domain aturan"
                    className="w-40"
                    options={[
                      { value: "ALL", label: "Semua Domain" },
                      ...RULE_DOMAINS.map((d) => ({ value: d, label: d })),
                    ]}
                  />
                </div>

                <div data-scroll-item>
                  <DossierSelect
                    id="admin-tier-filter"
                    value={tierFilter}
                    onChange={setTierFilter}
                    ariaLabel="Filter tier aturan"
                    className="w-35"
                    options={[
                      { value: "ALL", label: "Semua Tier" },
                      { value: "1", label: "Tier 1" },
                      { value: "2", label: "Tier 2" },
                      { value: "3", label: "Tier 3" },
                    ]}
                  />
                </div>

                <div data-scroll-item>
                  <DossierSelect
                    id="admin-route-filter"
                    value={routeFilter}
                    onChange={setRouteFilter}
                    ariaLabel="Filter rute aturan"
                    className="w-48"
                    options={[
                      { value: "ALL", label: "Semua Rute" },
                      { value: "UNIVERSAL", label: "Universal (ALL)" },
                      ...profiles.map((p) => ({ value: p.code, label: p.code })),
                    ]}
                  />
                </div>

                <span
                  data-scroll-item
                  className="bg-[#c7ff2e] px-3 py-2 font-mono text-[10px] font-bold text-[#0a0a0a]"
                >
                  {filteredRules.length} ATURAN
                </span>
              </section>

              <section data-scroll-reveal className="dossier-frame border-b-4 border-b-[#c7ff2e]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-205 border-collapse text-left text-xs">
                    <thead className="border-b border-[#c9d0d6]/20 bg-[#0a0a0a] font-mono text-[10px] uppercase tracking-wider text-[#c7ff2e]">
                      <tr>
                        <th scope="col" className="px-5 py-3.5">Kode</th>
                        <th scope="col" className="px-5 py-3.5">Nama Aturan &amp; Premis</th>
                        <th scope="col" className="px-5 py-3.5">Rute</th>
                        <th scope="col" className="px-5 py-3.5">Domain / Tier</th>
                        <th scope="col" className="px-5 py-3.5">Sev / Sal</th>
                        <th scope="col" className="px-5 py-3.5 text-center">Status</th>
                        <th scope="col" className="px-5 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody ref={tbodyRef} className="divide-y divide-[#c9d0d6]/12">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-10 text-center font-mono text-[#c7ff2e]">
                            MEMUAT BASIS PENGETAHUAN POSTGRESQL...
                          </td>
                        </tr>
                      ) : filteredRules.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-10 text-center text-[#6f7780]">
                            Tidak ditemukan aturan produksi sesuai filter.
                          </td>
                        </tr>
                      ) : (
                        filteredRules.map((rule) => {
                          const clauses = rule.conditionsJson?.clauses || [];
                          const logic = rule.conditionsJson?.logic || "AND";
                          const sevBadge =
                            rule.severity === "CRITICAL"
                              ? "border border-[#ef4444]/65 bg-[#ef4444]/18 text-[#fca5a5]"
                              : rule.severity === "WARNING"
                                ? "border border-[#f59e0b]/65 bg-[#f59e0b]/18 text-[#fcd34d]"
                                : "border border-[#60a5fa]/65 bg-[#60a5fa]/18 text-[#93c5fd]";

                          return (
                            <tr
                              key={rule.id}
                              className={`transition-colors hover:bg-[#c7ff2e]/6 ${
                                rule.isActive ? "" : "opacity-45"
                              }`}
                            >
                              <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-[#c7ff2e]">
                                {rule.ruleCode}
                                {rule.visualMarker && (
                                  <span className="mt-1 block border border-[#ef4444]/40 bg-[#ef4444]/14 px-1.5 py-0.5 text-[9px] font-bold text-[#fca5a5]">
                                    3D: {rule.visualMarker}
                                  </span>
                                )}
                              </td>
                              <td className="max-w-md px-5 py-3.5">
                                <span className="block font-bold text-[#f7f7f1]">{rule.name}</span>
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
                              <td className="whitespace-nowrap px-5 py-3.5 text-center">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleToggleRule(rule)}
                                  className={`btn-tactile h-7 w-20.5 border font-mono text-[10px] font-bold uppercase disabled:opacity-50 ${
                                    rule.isActive
                                      ? "border-[#10b981]/65 bg-[#10b981]/20 text-[#6ee7b7]"
                                      : "border-[#c9d0d6]/20 bg-[#17191d] text-[#6f7780]"
                                  }`}
                                >
                                  {rule.isActive ? "Aktif" : "Nonaktif"}
                                </button>
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => {
                                      setEditingRule(rule);
                                      setEditorOpen(true);
                                    }}
                                    className="btn-tactile btn-outline px-3 py-1 font-mono text-[10px] font-bold disabled:opacity-50"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => handleDeleteRule(rule)}
                                    className="btn-tactile border border-[#c9d0d6]/20 bg-[#17191d] px-3 py-1 font-mono text-[10px] font-bold text-[#6f7780] hover:border-[#ef4444] hover:bg-[#ef4444] hover:text-white disabled:opacity-50"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : (
            <section ref={profilesGridRef} className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {profiles.map((profile, idx) => (
                <article key={profile.code} className="dossier-frame">
                  <div className="flex items-start justify-between gap-4 border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a]">
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                        RUTE 0{idx + 1} {"//"} {profile.code}
                      </span>
                      <h2 className="font-display mt-1 text-2xl font-extrabold uppercase tracking-[0.02em]">
                        <RouteArrowText
                          source={profile.sourceSoftware}
                          target={profile.targetSoftware}
                          name={profile.name}
                          arrowSize={20}
                        />
                      </h2>
                    </div>
                    <span className="shrink-0 bg-[#0a0a0a] px-3 py-1 font-mono text-[10px] font-bold text-[#c7ff2e]">
                      AKTIF
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 p-5 font-mono text-xs">
                    <label
                      htmlFor={`profile-scale-${profile.code}`}
                      data-profile-field
                      className="block"
                    >
                      <span className="text-[10px] font-bold uppercase text-[#6f7780]">
                        Unit Scale
                      </span>
                      <input
                        id={`profile-scale-${profile.code}`}
                        type="number"
                        step="0.01"
                        value={profile.unitScale}
                        onChange={(e) =>
                          handleUpdateProfileField(profile, "unitScale", Number(e.target.value))
                        }
                        className="mt-1.5 h-9 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3 text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                      />
                    </label>

                    <div data-profile-field>
                      <span className="text-[10px] font-bold uppercase text-[#6f7780]">Up Axis</span>
                      <DossierSelect
                        value={profile.upAxis}
                        onChange={(val) => handleUpdateProfileField(profile, "upAxis", val)}
                        ariaLabel={`Up Axis ${profile.code}`}
                        className="mt-1.5 w-full"
                        triggerClassName="font-mono"
                        options={[
                          { value: "+Z", label: "+Z" },
                          { value: "+Y", label: "+Y" },
                        ]}
                      />
                    </div>

                    <div data-profile-field>
                      <span className="text-[10px] font-bold uppercase text-[#6f7780]">
                        Handedness
                      </span>
                      <DossierSelect
                        value={profile.handedness}
                        onChange={(val) => handleUpdateProfileField(profile, "handedness", val)}
                        ariaLabel={`Handedness ${profile.code}`}
                        className="mt-1.5 w-full"
                        triggerClassName="font-mono"
                        options={[
                          { value: "LEFT_HANDED", label: "LEFT_HANDED" },
                          { value: "RIGHT_HANDED", label: "RIGHT_HANDED" },
                        ]}
                      />
                    </div>

                    <div data-profile-field>
                      <span className="text-[10px] font-bold uppercase text-[#6f7780]">
                        Normal Convention
                      </span>
                      <DossierSelect
                        value={profile.normalConvention}
                        onChange={(val) =>
                          handleUpdateProfileField(profile, "normalConvention", val)
                        }
                        ariaLabel={`Normal Convention ${profile.code}`}
                        className="mt-1.5 w-full"
                        triggerClassName="font-mono"
                        options={[
                          { value: "DIRECTX", label: "DIRECTX (-Y)" },
                          { value: "OPENGL", label: "OPENGL (+Y)" },
                        ]}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}
        </div>

        {/* Smooth Top-Center Floating Admin Toast (zero layout shift) */}
        <div
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-20 z-60 w-[min(92vw,34rem)] -translate-x-1/2"
        >
          <div
            role="status"
            className={`will-change-transform transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              toastVisible && toast
                ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                : "pointer-events-none -translate-y-2.5 scale-[0.98] opacity-0"
            }`}
          >
            {toast && (
              <div
                className={`flex items-center justify-between gap-3 border bg-[#111214]/96 px-4 py-3 font-mono text-xs shadow-[0_18px_45px_rgba(0,0,0,0.82)] backdrop-blur-md transition-colors duration-300 ${
                  toastTone === "error"
                    ? "border-[#ef4444]/85 border-l-4 border-l-[#ef4444] text-[#fca5a5]"
                    : "border-[#10b981]/80 border-l-4 border-l-[#10b981] text-[#6ee7b7]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`shrink-0 px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                      toastTone === "error"
                        ? "bg-[#ef4444] text-white"
                        : "bg-[#10b981] text-[#0a0a0a]"
                    }`}
                  >
                    {toastTone === "error" ? "ERR" : "OK"}
                  </span>
                  <span className="truncate text-[#f7f7f1]">{toast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setToastVisible(false)}
                  aria-label="Tutup notifikasi"
                  className="shrink-0 px-1.5 font-bold text-[#c9d0d6] hover:text-[#f7f7f1]"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {editorOpen && (
        <RuleEditorModal
          key={editingRule?.id || "new-rule"}
          rule={editingRule}
          profiles={profiles}
          onClose={() => {
            setEditorOpen(false);
            setEditingRule(null);
          }}
          onSave={handleSaveRule}
        />
      )}
    </>
  );
}
