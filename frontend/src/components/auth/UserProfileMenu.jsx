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
  const pct = Math.min(100, Math.round((historyCount / Math.max(1, historyLimit)) * 100));

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className="btn-tactile btn-outline h-10 px-3 font-mono text-xs font-bold"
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
          className={`text-[#c7ff2e] transition-transform ${menuOpen ? "rotate-180" : ""}`}
        >
          <path d="M3.5 6L8 10.5L12.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </svg>
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full z-80 mt-2 w-72"
        >
          <div className="dossier-frame bg-[#111214]/98 p-4 text-xs text-[#f7f7f1] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
            <div className="border-b border-[#c9d0d6]/16 pb-3">
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                {t.nav.signedInAs}
              </p>
              <p className="font-display mt-1 truncate text-xl font-extrabold uppercase text-[#f7f7f1]">
                {user.name}
              </p>
              <p className="truncate font-mono text-[10px] text-[#c9d0d6]">{user.email}</p>
            </div>

            <div className="my-3 border border-[#c9d0d6]/16 bg-[#0a0a0a] p-3 font-mono">
              <div className="flex items-center justify-between text-[10px]">
                <span className="uppercase text-[#6f7780]">{t.nav.quotaLabel}</span>
                <span className="font-bold text-[#c7ff2e]">
                  {historyCount} / {historyLimit}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden bg-[#17191d]">
                <div className="h-full bg-[#c7ff2e] transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Link
                href="/history"
                onClick={() => setMenuOpen(false)}
                className="btn-tactile btn-lime w-full py-2 font-display text-sm font-extrabold uppercase tracking-wider"
              >
                <span>{t.nav.viewHistory}</span>
                <ButtonArrow size={15} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="btn-tactile btn-outline w-full py-2 font-mono text-[11px] font-bold uppercase hover:border-[#ef4444] hover:bg-[#ef4444]/15 hover:text-[#fca5a5]"
              >
                {t.nav.logout}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
