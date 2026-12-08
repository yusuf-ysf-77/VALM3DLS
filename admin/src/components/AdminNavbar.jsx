"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { animate, stagger } from "animejs";
import ValmedlsWordmark from "./common/ValmedlsWordmark";
import { ButtonArrow } from "./common/DossierMarks";
import { USER_APP_URL } from "@/lib/apiClient";

export default function AdminNavbar({
  activeTab,
  onSelectTab,
  onOpenManagement,
  onBrandReset,
  backendStatus,
  rulesCount,
}) {
  const navRowRef = useRef(null);

  useEffect(() => {
    const row = navRowRef.current;
    if (!row || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const cols = row.querySelectorAll("[data-nav-stagger]");
    if (!cols.length) return undefined;
    animate(cols, {
      opacity: [0, 1],
      translateY: [-12, 0],
      duration: 720,
      delay: stagger(90, { start: 40 }),
      ease: "outExpo",
      onComplete: () => {
        cols.forEach((el) => {
          el.style.transform = "";
        });
      },
    });
    return undefined;
  }, []);

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-[#c9d0d6]/16 bg-[#0a0a0a]/86 backdrop-blur-md">
      <div
        ref={navRowRef}
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8"
      >
        {/* Left Brand */}
        <button
          type="button"
          data-nav-stagger
          onClick={() => (onBrandReset ? onBrandReset() : onSelectTab(activeTab))}
          className="btn-tactile flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c7ff2e]"
          aria-label="Reset halaman Admin VALMEDLS ke atas"
        >
          <Image
            src="/logo.png"
            alt="VALMEDLS Logo"
            width={40}
            height={40}
            priority
            className="h-10 w-10 shrink-0 object-cover"
          />
          <div className="flex h-10 flex-col justify-center gap-1.5">
            <div className="flex items-center gap-2 leading-none">
              <ValmedlsWordmark
                className="font-display text-xl font-extrabold uppercase leading-none tracking-[0.18em] text-[#f7f7f1]"
                mirrorMarginClass="mr-[0.18em]"
              />
              <span className="inline-flex h-4.5 items-center bg-[#c7ff2e] px-1.5 font-mono text-[9px] font-extrabold leading-none tracking-[0.06em] text-[#0a0a0a]">
                ADMIN :3001
              </span>
            </div>
            <span className="hidden font-mono text-[9px] uppercase leading-none tracking-[0.15em] text-[#6f7780] sm:block">
              ORIGIN GUARD PROTECTED · NO LOGIN REQUIRED
            </span>
          </div>
        </button>

        {/* Center Direct Navigation Tabs */}
        <nav
          data-nav-stagger
          aria-label="Navigasi Manajemen Admin VALMEDLS"
          className="hidden h-10 items-center gap-px border border-[#c9d0d6]/18 bg-[#111214]/80 p-1 md:flex"
        >
          <button
            type="button"
            onClick={() => onSelectTab("rules")}
            className={`btn-tactile h-full px-3.5 font-display text-sm font-bold uppercase tracking-widest ${
              activeTab === "rules"
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-[#17191d] hover:text-[#f7f7f1]"
            }`}
          >
            <span className="font-mono text-[10px] opacity-70">01</span>
            <span>Basis Aturan ({rulesCount})</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("profiles")}
            className={`btn-tactile h-full px-3.5 font-display text-sm font-bold uppercase tracking-widest ${
              activeTab === "profiles"
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "text-[#c9d0d6] hover:bg-[#17191d] hover:text-[#f7f7f1]"
            }`}
          >
            <span className="font-mono text-[10px] opacity-70">02</span>
            <span>4 Profil Rute</span>
          </button>
        </nav>

        {/* Right Controls: Connection Indicator + User App Link + Primary "Admin / Manajemen" Button */}
        <div data-nav-stagger className="flex items-center gap-2">
          <span
            className={`hidden h-10 items-center gap-2 border px-3 font-mono text-[10px] font-bold uppercase lg:inline-flex ${
              backendStatus === "online"
                ? "border-[#10b981]/50 bg-[#10b981]/12 text-[#6ee7b7]"
                : backendStatus === "offline"
                  ? "border-[#ef4444]/50 bg-[#ef4444]/12 text-[#fca5a5]"
                  : "border-[#c9d0d6]/20 bg-[#111214] text-[#c9d0d6]"
            }`}
          >
            <span
              className={`h-2 w-2 ${
                backendStatus === "online"
                  ? "bg-[#10b981]"
                  : backendStatus === "offline"
                    ? "bg-[#ef4444]"
                    : "bg-[#f59e0b]"
              }`}
              aria-hidden="true"
            />
            <span>{backendStatus === "online" ? "API :4000 ONLINE" : backendStatus === "offline" ? "API OFFLINE" : "CHECKING"}</span>
          </span>

          <a
            href={USER_APP_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-tactile btn-outline hidden h-10 px-3 font-mono text-[10px] font-bold uppercase tracking-wider sm:inline-flex"
          >
            <span>Web User :3000</span>
            <ButtonArrow size={15} direction="up-right" />
          </a>

          <button
            type="button"
            onClick={onOpenManagement}
            className="btn-tactile btn-lime h-10 px-4 font-display text-sm font-extrabold uppercase tracking-[0.12em]"
          >
            <span>Admin / Manajemen</span>
            <ButtonArrow size={17} />
          </button>
        </div>
      </div>

      {/* Mobile-only Tab Strip (hidden on md+ so zero duplicate tabs appear on desktop) */}
      <div className="flex border-t border-[#c9d0d6]/14 bg-[#0a0a0a]/92 px-4 py-1.5 md:hidden">
        <div className="grid w-full grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTab("rules")}
            className={`btn-tactile py-2 font-display text-xs font-bold uppercase tracking-widest ${
              activeTab === "rules"
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "border border-[#c9d0d6]/20 bg-[#111214] text-[#c9d0d6]"
            }`}
          >
            01 Basis Aturan ({rulesCount})
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("profiles")}
            className={`btn-tactile py-2 font-display text-xs font-bold uppercase tracking-widest ${
              activeTab === "profiles"
                ? "bg-[#c7ff2e] text-[#0a0a0a]"
                : "border border-[#c9d0d6]/20 bg-[#111214] text-[#c9d0d6]"
            }`}
          >
            02 4 Profil Rute
          </button>
        </div>
      </div>
    </header>
  );
}
