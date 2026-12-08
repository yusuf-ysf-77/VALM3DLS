"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { ButtonArrow } from "@/components/common/DossierMarks";

function getInitials(name, email) {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export default function UserProfileMenu() {
  const {
    user,
    isAuthenticated,
    historyCount,
    historyLimit,
    openAuthModal,
    logout,
  } = useAuth();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!menuOpen || typeof window === "undefined") return undefined;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!isAuthenticated || !user) {
    return (
      <button
        type="button"
        onClick={() => openAuthModal("login")}
        className="btn-tactile btn-lime h-10 px-4 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
      >
        <span>{t.nav.login}</span>
        <ButtonArrow size={16} />
      </button>
    );
  }

  const initials = getInitials(user.name, user.email);
  const shortName = (user.name || user.email).split(" ")[0];
  const limit = Math.max(1, historyLimit || 10);
  const filledSlots = Math.min(limit, Math.max(0, historyCount || 0));

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className={`btn-tactile h-10 border px-3 font-mono text-xs font-bold transition-colors ${
          menuOpen
            ? "border-[#c7ff2e] bg-[#14161a] text-[#c7ff2e]"
            : "border-[#c9d0d6]/30 bg-[#111214]/85 text-[#f7f7f1] hover:border-[#c7ff2e]"
        }`}
      >
        <span className="flex h-6 w-6 items-center justify-center bg-[#c7ff2e] font-mono text-[10px] font-extrabold text-[#0a0a0a]">
          {initials}
        </span>
        <span className="hidden max-w-24 truncate sm:inline">{shortName}</span>
        <svg
          width="11"
          height="11"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={`text-[#c7ff2e] transition-transform duration-200 ${menuOpen ? "rotate-180" : ""}`}
        >
          <path d="M3.5 6L8 10.5L12.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </svg>
      </button>

      {/* Positioned cleanly BELOW the h-16 navbar bottom border (+20px from h-10 button = 8px clear gap) */}
      <div
        role="menu"
        aria-hidden={!menuOpen}
        className={`absolute right-0 top-[calc(100%+20px)] z-80 w-80 max-w-[calc(100vw-2rem)] origin-top-right transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          menuOpen
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-2 scale-[0.97] opacity-0"
        }`}
      >
        <div className="relative border border-[#c9d0d6]/24 border-t-2 border-t-[#c7ff2e] bg-[#0c0d10] text-xs text-[#f7f7f1] shadow-[0_24px_64px_rgba(0,0,0,0.94)]">
          {/* Subtle top-right connector diamond pointing cleanly toward the profile trigger */}
          <span
            aria-hidden="true"
            className="absolute -top-1.5 right-6 h-2.5 w-2.5 rotate-45 border-l border-t border-[#c7ff2e] bg-[#14161a]"
          />

          {/* Top Status Strip */}
          <div className="flex items-center justify-between border-b border-[#c9d0d6]/14 bg-[#14161a] px-4 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em]">
            <span className="inline-flex items-center gap-1.5 text-[#c7ff2e]">
              <span className="h-1.5 w-1.5 bg-[#10b981]" aria-hidden="true" />
              {t.nav.activeAccount}
            </span>
            <span className="border border-[#c9d0d6]/20 bg-[#0a0a0a] px-1.5 py-0.5 text-[8px] text-[#c9d0d6]">
              {user.role || "USER"}
            </span>
          </div>

          {/* User Identity Block */}
          <div className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#c7ff2e] font-display text-xl font-extrabold tracking-wide text-[#0a0a0a]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#6f7780]">
                {t.nav.signedInAs}
              </p>
              <p className="font-display mt-0.5 truncate text-xl font-extrabold uppercase leading-tight tracking-[0.03em] text-[#f7f7f1]">
                {user.name}
              </p>
              <p className="mt-0.5 truncate font-mono text-[10px] text-[#c9d0d6]">{user.email}</p>
            </div>
          </div>

          {/* 10-Segment Precision History Quota Meter */}
          <div className="mx-4 mb-4 border border-[#c9d0d6]/16 bg-[#0a0a0a] p-3 font-mono">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold uppercase tracking-wider text-[#8b949e]">
                {t.nav.quotaLabel}
              </span>
              <span className="font-extrabold text-[#c7ff2e]">
                {filledSlots} / {limit}
              </span>
            </div>
            <div
              className="mt-2.5 grid gap-1"
              style={{ gridTemplateColumns: `repeat(${Math.min(limit, 10)}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: Math.min(limit, 10) }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 transition-colors ${
                    i < filledSlots ? "bg-[#c7ff2e]" : "bg-[#1b1e24]"
                  }`}
                />
              ))}
            </div>
            <p className="mt-2 text-[9px] text-[#6f7780]">{t.nav.quotaHint}</p>
          </div>

          {/* Clean Action Footer */}
          <div className="space-y-2 border-t border-[#c9d0d6]/14 bg-[#14161a] p-3">
            <Link
              href="/history"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="btn-tactile btn-lime w-full py-2.5 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
            >
              <span>{t.nav.viewHistory}</span>
              <ButtonArrow size={15} />
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                logout();
              }}
              className="btn-tactile flex w-full items-center justify-center gap-2 border border-[#c9d0d6]/20 bg-[#0c0d10] py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6] hover:border-[#ef4444]/80 hover:bg-[#ef4444]/16 hover:text-[#fca5a5]"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M6 2.5H3V13.5H6M10.5 5L13.5 8L10.5 11M13.2 8H6"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="square"
                />
              </svg>
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
