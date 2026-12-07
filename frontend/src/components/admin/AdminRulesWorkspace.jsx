"use client";

import { useMemo, useRef, useState } from "react";
import { RULE_DOMAINS, SOFTWARE_PROFILES } from "@/mock/mockData";
import {
  resetRulesToSeed,
  saveAdminSession,
  saveProfiles,
  saveRules,
  useStoredAdminSession,
  useStoredProfiles,
  useStoredRules,
} from "@/lib/storage";
import RuleEditorModal from "./RuleEditorModal";
import DossierBarcode from "@/components/common/DossierBarcode";
import DossierSelect from "@/components/common/DossierSelect";
import { ButtonArrow, CornerArrowMark, CrosshairMark } from "@/components/common/DossierMarks";
import InteractiveTriangleBackdrop from "@/components/common/InteractiveTriangleBackdrop";
import { useWorkspaceAnimations } from "@/lib/useWorkspaceAnimations";

export default function AdminRulesWorkspace() {
  const adminUser = useStoredAdminSession();
  const rules = useStoredRules();
  const profiles = useStoredProfiles();

  const [emailInput, setEmailInput] = useState("admin@valmedls.local");
  const [passwordInput, setPasswordInput] = useState("admin_dev_password");
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState("rules");
  const [domainFilter, setDomainFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [routeFilter, setRouteFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [toast, setToast] = useState("");
  const pageRef = useRef(null);

  useWorkspaceAnimations(pageRef, adminUser ? `admin-${activeTab}` : "admin-login");

  const flashToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (!emailInput.includes("@") || passwordInput.length < 4) {
      setAuthError("Masukkan kredensial akun Admin VALMEDLS yang valid.");
      return;
    }
    saveAdminSession({
      id: "usr-admin-valmedls",
      name: "Pakar 3D / Admin VALMEDLS",
      email: emailInput.trim(),
      role: "ADMIN",
    });
    setAuthError("");
  };

  const handleLogout = () => {
    saveAdminSession(null);
  };

  const handleToggleRule = (ruleId) => {
    saveRules(rules.map((r) => (r.id === ruleId ? { ...r, isActive: !r.isActive } : r)));
    flashToast("Status keaktifan aturan diperbarui.");
  };

  const handleSaveRule = (savedRule) => {
    const exists = rules.some((r) => r.id === savedRule.id);
    const next = exists
      ? rules.map((r) => (r.id === savedRule.id ? savedRule : r))
      : [savedRule, ...rules];
    saveRules(next);
    setEditorOpen(false);
    setEditingRule(null);
    flashToast(
      exists
        ? `Aturan ${savedRule.ruleCode} berhasil diperbarui.`
        : `Aturan baru ${savedRule.ruleCode} berhasil ditambahkan.`
    );
  };

  const handleDeleteRule = (rule) => {
    saveRules(rules.filter((r) => r.id !== rule.id));
    flashToast(`Aturan ${rule.ruleCode} dihapus dari daftar aktif.`);
  };

  const handleResetSeed = () => {
    resetRulesToSeed();
    flashToast("Basis pengetahuan dipulihkan ke 65 aturan resmi prisma/rules.seed.json.");
  };

  const handleUpdateProfileField = (code, field, value) => {
    saveProfiles(profiles.map((p) => (p.code === code ? { ...p, [field]: value } : p)));
    flashToast(`Parameter profil ${code} diperbarui.`);
  };

  const summary = useMemo(() => {
    const total = Math.max(1, rules.length);
    const t1 = rules.filter((r) => r.tier === 1).length;
    const t2 = rules.filter((r) => r.tier === 2).length;
    const t3 = rules.filter((r) => r.tier === 3).length;
    return {
      total: rules.length,
      active: rules.filter((r) => r.isActive).length,
      t1,
      t2,
      t3,
      t1Pct: (t1 / total) * 100,
      t2Pct: (t2 / total) * 100,
      t3Pct: (t3 / total) * 100,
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

  if (!adminUser) {
    return (
      <main ref={pageRef} className="relative min-h-screen pb-20 pt-28 text-[#f7f7f1]">
        <InteractiveTriangleBackdrop />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
          <section
            data-scroll-reveal
            className="dossier-frame mx-auto grid max-w-4xl grid-cols-1 md:grid-cols-12"
          >
            <div className="flex flex-col justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-7 text-[#0a0a0a] md:col-span-5 md:border-b-0 md:border-r">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                <span>ROLE GUARD {"//"} ADMIN</span>
                <CornerArrowMark size={22} className="text-[#0a0a0a]" />
              </div>

              <div className="my-6">
                <span className="font-display block text-7xl font-extrabold leading-none">65</span>
                <h1
                  data-text-slow-chars
                  className="font-display mt-3 text-4xl font-extrabold uppercase leading-[0.9] tracking-[0.01em]"
                >
                  <span className="block">PANEL ADMIN</span>
                  <span className="mt-1 inline-block bg-[#0a0a0a] px-2.5 py-0.5 text-[#c7ff2e]">
                    ATURAN FC
                  </span>
                </h1>
              </div>

              <div className="space-y-3 border-t border-[#0a0a0a]/20 pt-3.5">
                <DossierBarcode className="h-9 w-full" color="#0a0a0a" />
                <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                  <span>55 T1 · 05 T2 · 05 T3</span>
                  <span className="inline-flex items-center gap-1.5">
                    <CrosshairMark size={16} className="text-[#0a0a0a]" />
                    <CrosshairMark size={16} className="text-[#0a0a0a]" />
                  </span>
                </div>
              </div>
            </div>

            <div className="p-7 sm:p-8 md:col-span-7">
              <div className="flex items-center justify-between border-b border-[#c9d0d6]/16 pb-3 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
                <span>OTENTIKASI PERAN ADMIN</span>
                <CrosshairMark size={22} className="text-[#c7ff2e]" />
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#c9d0d6]">
                Manajemen aturan produksi Forward Chaining JSONB dan 4 profil rute dibatasi khusus
                peran <span className="font-mono font-bold text-[#c7ff2e]">ADMIN</span>. Gunakan
                akun simulasi Tahap 1 di bawah untuk masuk.
              </p>

              <form onSubmit={handleAdminLogin} className="mt-5 space-y-4 text-xs">
                {authError && (
                  <div className="border border-[#ef4444]/60 bg-[#ef4444]/14 px-4 py-2.5 font-semibold text-[#fca5a5]">
                    {authError}
                  </div>
                )}

                <label htmlFor="admin-email" className="block">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6]">
                    Email Admin
                  </span>
                  <input
                    id="admin-email"
                    name="adminEmail"
                    type="email"
                    autoComplete="username"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 font-mono text-xs text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                    required
                  />
                </label>

                <label htmlFor="admin-password" className="block">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6]">
                    Kata Sandi
                  </span>
                  <input
                    id="admin-password"
                    name="adminPassword"
                    type="password"
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 font-mono text-xs text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                    required
                  />
                </label>

                <button
                  type="submit"
                  className="btn-tactile btn-lime w-full py-3 font-display text-base font-extrabold uppercase tracking-[0.14em]"
                >
                  <span>Masuk sebagai Admin VALMEDLS</span>
                  <ButtonArrow size={19} />
                </button>
              </form>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main ref={pageRef} className="relative min-h-screen pb-20 pt-24 text-[#f7f7f1]">
      <InteractiveTriangleBackdrop />

      {/* Focused Centered 1280px Synthetic Logistics Industrial Dossier Rail */}
      <div className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 sm:px-8">
        {/* ROW 1 — 3-Tone Synthetic Logistics Admin Masthead (Acid-Lime + Frosted Obsidian + Alabaster) */}
        <section
          data-scroll-reveal
          className="dossier-frame grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Left 2-Col Solid Acid-Lime Serial Strip */}
          <div className="flex flex-row items-center justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a] lg:col-span-2 lg:flex-col lg:items-start lg:border-b-0 lg:border-r">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                SECTOR // 04
              </span>
              <span className="font-display mt-1 block text-5xl font-extrabold leading-none">
                KB65
              </span>
            </div>
            <div className="text-right font-mono text-[10px] font-bold uppercase leading-snug lg:text-left">
              <span className="block">
                AKTIF: {summary.active}/{summary.total}
              </span>
              <span className="block opacity-75">FORWARD CHAINING</span>
            </div>
          </div>

          {/* Center 6-Col Obsidian Display Headline */}
          <div className="flex flex-col justify-between p-6 sm:p-7 lg:col-span-6">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#6f7780]">
              <span>VALMEDLS KNOWLEDGE BASE {"//"} PANEL ADMIN</span>
              <CrosshairMark size={22} className="text-[#c7ff2e]" />
            </div>

            <div className="my-4">
              <h1
                data-text-slow-chars
                className="font-display text-5xl font-extrabold uppercase leading-[0.88] tracking-[-0.01em] text-[#f7f7f1] sm:text-6xl"
              >
                <span className="block">MANAJEMEN {summary.total} ATURAN</span>
                <span className="mt-1 block text-[#c7ff2e]">&amp; 4 PROFIL RUTE</span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#c9d0d6]/16 pt-3.5">
              <span className="border border-[#c9d0d6]/25 bg-[#17191d] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#f7f7f1]">
                ADMIN: {adminUser.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-tactile btn-outline px-4 py-1.5 font-display text-sm font-bold uppercase tracking-widest"
              >
                <span>Keluar</span>
                <ButtonArrow size={16} />
              </button>
            </div>
          </div>

          {/* Right 4-Col Warm Alabaster Tier Telemetry & Seed Actions */}
          <div className="flex flex-col justify-between border-t border-[#c9d0d6]/20 bg-[#f7f7f1] p-6 text-[#0a0a0a] lg:col-span-4 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span>DISTRIBUSI TIER {"//"} JSONB</span>
              <CornerArrowMark size={22} className="text-[#0a0a0a]" />
            </div>

            <div className="my-3 grid grid-cols-4 gap-2 border-y border-[#0a0a0a]/15 py-3 font-mono">
              <div>
                <span className="font-display block text-3xl font-extrabold leading-none">
                  {summary.active}
                </span>
                <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">
                  Aktif
                </span>
              </div>
              <div className="border-l border-[#0a0a0a]/15 pl-2">
                <span className="font-display block text-3xl font-extrabold leading-none">
                  {summary.t1}
                </span>
                <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">
                  Tier 1
                </span>
              </div>
              <div className="border-l border-[#0a0a0a]/15 pl-2">
                <span className="font-display block text-3xl font-extrabold leading-none">
                  {String(summary.t2).padStart(2, "0")}
                </span>
                <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">
                  Tier 2
                </span>
              </div>
              <div className="border-l border-[#0a0a0a]/15 pl-2">
                <span className="font-display block text-3xl font-extrabold leading-none">
                  {String(summary.t3).padStart(2, "0")}
                </span>
                <span className="mt-1 block text-[9px] font-bold uppercase text-[#6f7780]">
                  Tier 3
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex h-2 w-full overflow-hidden border border-[#0a0a0a]/30 bg-white">
                <div className="h-full bg-[#0a0a0a]" style={{ width: `${summary.t1Pct}%` }} />
                <div className="h-full bg-[#ef4444]" style={{ width: `${summary.t2Pct}%` }} />
                <div className="h-full bg-[#2563eb]" style={{ width: `${summary.t3Pct}%` }} />
              </div>

              <DossierBarcode className="h-9 w-full" color="#0a0a0a" />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleResetSeed}
                  className="btn-tactile border border-[#0a0a0a] bg-transparent px-3 py-2 font-display text-sm font-bold uppercase tracking-[0.08em] text-[#0a0a0a] hover:bg-[#c7ff2e]"
                >
                  Reset 65 Seed
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("rules");
                    setEditingRule(null);
                    setEditorOpen(true);
                  }}
                  className="btn-tactile btn-obsidian px-3 py-2 font-display text-sm font-extrabold uppercase tracking-[0.08em]"
                >
                  + Tambah Aturan
                </button>
              </div>
            </div>
          </div>
        </section>

        {toast && (
          <div
            role="status"
            className="border border-[#10b981] bg-[#10b981]/15 px-4 py-3 font-mono text-xs font-bold text-[#6ee7b7]"
          >
            [OK] {toast}
          </div>
        )}

        {/* ROW 2 — Sub-Tab Bar */}
        <div
          data-scroll-reveal
          className="dossier-frame flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="inline-flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("rules")}
              className={`btn-tactile border px-4 py-2 font-display text-sm font-extrabold uppercase tracking-widest ${
                activeTab === "rules"
                  ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                  : "border-[#c9d0d6]/22 bg-[#17191d] text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
              }`}
            >
              01 Basis Aturan ({rules.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("profiles")}
              className={`btn-tactile border px-4 py-2 font-display text-sm font-extrabold uppercase tracking-widest ${
                activeTab === "profiles"
                  ? "border-[#c7ff2e] bg-[#c7ff2e] text-[#0a0a0a]"
                  : "border-[#c9d0d6]/22 bg-[#17191d] text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
              }`}
            >
              02 4 Profil Rute
            </button>
          </div>

          <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#6f7780]">
            <span>{"//"} MODE KELOLA BASIS PENGETAHUAN</span>
            <CrosshairMark size={18} className="text-[#c7ff2e]" />
          </span>
        </div>

        {activeTab === "rules" ? (
          <div className="space-y-5">
            <section
              data-scroll-reveal
              className="dossier-frame flex flex-wrap items-center gap-2.5 p-4 text-xs"
            >
              <input
                id="admin-rule-search"
                name="adminRuleSearch"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode (R-SCL-01), nama, atau rekomendasi..."
                aria-label="Cari aturan produksi"
                className="h-9 min-w-50 flex-1 border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
              />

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

              <DossierSelect
                id="admin-route-filter"
                value={routeFilter}
                onChange={setRouteFilter}
                ariaLabel="Filter rute profil aturan"
                className="w-46.25"
                options={[
                  { value: "ALL", label: "Semua Rute" },
                  { value: "UNIVERSAL", label: "Universal (ALL)" },
                  ...SOFTWARE_PROFILES.map((p) => ({ value: p.code, label: p.code })),
                ]}
              />

              <span className="bg-[#c7ff2e] px-3 py-2 font-mono text-[10px] font-bold text-[#0a0a0a]">
                {filteredRules.length} ATURAN
              </span>
            </section>

            <section
              data-scroll-reveal
              className="dossier-frame border-b-4 border-b-[#c7ff2e]"
            >
              <div className="overflow-x-auto overflow-y-hidden">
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
                  <tbody className="divide-y divide-[#c9d0d6]/12">
                    {filteredRules.map((rule) => {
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
                              onClick={() => handleToggleRule(rule.id)}
                              className={`btn-tactile h-7 w-20.5 border font-mono text-[10px] font-bold uppercase ${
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
                                onClick={() => {
                                  setEditingRule(rule);
                                  setEditorOpen(true);
                                }}
                                className="btn-tactile btn-outline px-3 py-1 font-mono text-[10px] font-bold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRule(rule)}
                                className="btn-tactile border border-[#c9d0d6]/20 bg-[#17191d] px-3 py-1 font-mono text-[10px] font-bold text-[#6f7780] hover:border-[#ef4444] hover:bg-[#ef4444] hover:text-white"
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {profiles.map((profile, idx) => (
              <article
                key={profile.code}
                className="dossier-frame"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#0a0a0a] bg-[#c7ff2e] p-5 text-[#0a0a0a]">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                      RUTE 0{idx + 1} {"//"} {profile.code}
                    </span>
                    <h2 className="font-display mt-1 text-2xl font-extrabold uppercase tracking-[0.02em]">
                      {profile.name.replace("->", "→")}
                    </h2>
                  </div>
                  <span className="shrink-0 bg-[#0a0a0a] px-3 py-1 font-mono text-[10px] font-bold text-[#c7ff2e]">
                    AKTIF
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 p-5 font-mono text-xs">
                  <label htmlFor={`profile-scale-${profile.code}`} className="block">
                    <span className="text-[10px] font-bold uppercase text-[#6f7780]">
                      Unit Scale
                    </span>
                    <input
                      id={`profile-scale-${profile.code}`}
                      type="number"
                      step="0.01"
                      value={profile.unitScale}
                      onChange={(e) =>
                        handleUpdateProfileField(
                          profile.code,
                          "unitScale",
                          Number(e.target.value)
                        )
                      }
                      className="mt-1.5 h-9 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3 text-[#f7f7f1] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                    />
                  </label>

                  <div className="block">
                    <span className="text-[10px] font-bold uppercase text-[#6f7780]">Up Axis</span>
                    <DossierSelect
                      value={profile.upAxis}
                      onChange={(val) => handleUpdateProfileField(profile.code, "upAxis", val)}
                      ariaLabel={`Up Axis ${profile.code}`}
                      className="mt-1.5 w-full"
                      triggerClassName="font-mono"
                      options={[
                        { value: "+Z", label: "+Z" },
                        { value: "+Y", label: "+Y" },
                      ]}
                    />
                  </div>

                  <div className="block">
                    <span className="text-[10px] font-bold uppercase text-[#6f7780]">
                      Handedness
                    </span>
                    <DossierSelect
                      value={profile.handedness}
                      onChange={(val) => handleUpdateProfileField(profile.code, "handedness", val)}
                      ariaLabel={`Handedness ${profile.code}`}
                      className="mt-1.5 w-full"
                      triggerClassName="font-mono"
                      options={[
                        { value: "LEFT_HANDED", label: "LEFT_HANDED" },
                        { value: "RIGHT_HANDED", label: "RIGHT_HANDED" },
                      ]}
                    />
                  </div>

                  <div className="block">
                    <span className="text-[10px] font-bold uppercase text-[#6f7780]">
                      Normal Convention
                    </span>
                    <DossierSelect
                      value={profile.normalConvention}
                      onChange={(val) =>
                        handleUpdateProfileField(profile.code, "normalConvention", val)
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

      {editorOpen && (
        <RuleEditorModal
          key={editingRule?.id || "new-rule"}
          rule={editingRule}
          onClose={() => {
            setEditorOpen(false);
            setEditingRule(null);
          }}
          onSave={handleSaveRule}
        />
      )}
    </main>
  );
}
