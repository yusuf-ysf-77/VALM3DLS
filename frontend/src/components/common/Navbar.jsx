"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ValmedlsWordmark from "./ValmedlsWordmark";
import { ButtonArrow } from "./DossierMarks";

const PUBLIC_NAV_ITEMS = [
  { href: "/", label: "Beranda", num: "01" },
  { href: "/validate", label: "Validasi", num: "02" },
  { href: "/history", label: "Riwayat", num: "03" },
  { href: "/rules", label: "Inspeksi Aturan", num: "04" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isLanding = pathname === "/";
  const isAdminRoute = pathname === "/admin/rules" || pathname.startsWith("/admin/");

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const showGlassBar = !isLanding || scrolled;

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 transition-all duration-300 ${
        showGlassBar
          ? "border-b border-[#c9d0d6]/16 bg-[#0a0a0a]/78 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8 md:grid md:grid-cols-[1fr_auto_1fr]">
        {/* VALMEDLS Acid-Lime Industrial Brand */}
        <Link
          href="/"
          className="btn-tactile group flex shrink-0 items-center gap-2.5 justify-self-start py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c7ff2e]"
          aria-label="VALMEDLS Beranda"
        >
          <span className="flex h-10 w-10 items-center justify-center bg-[#c7ff2e] text-[#0a0a0a]">
            <svg
              width="17"
              height="17"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M8 1.5L14 5V11L8 14.5L2 11V5L8 1.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M2 5L8 8.5L14 5M8 8.5V14.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </span>
          <div className="flex items-baseline gap-2">
            <ValmedlsWordmark
              className="font-display text-xl font-extrabold uppercase tracking-[0.18em] text-[#f7f7f1]"
              mirrorMarginClass="mr-[0.18em]"
            />
            <span className="hidden font-mono text-[10px] tracking-widest text-[#6f7780] xl:inline">
              {"// FC-65"}
            </span>
          </div>
        </Link>

        {/* Centered Public User Navigation Bar — Exact 40px (h-10) Box Matching All Navbar Boxes */}
        <nav
          aria-label="Navigasi Utama VALMEDLS"
          className="hidden h-10 items-center gap-px justify-self-center border border-[#c9d0d6]/18 bg-[#111214]/75 p-1 backdrop-blur-md md:flex"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`btn-tactile h-full px-3.5 font-display text-sm font-bold uppercase tracking-widest ${
                  active
                    ? "bg-[#c7ff2e] text-[#0a0a0a]"
                    : "text-[#c9d0d6] hover:bg-[#17191d] hover:text-[#f7f7f1]"
                }`}
              >
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-[#0a0a0a]/70" : "text-[#6f7780]"
                  }`}
                >
                  {item.num}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Exact 40px (h-10) Height Matching Center Nav Box & Left Brand Cube */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 justify-self-end">
          {isLanding ? (
            <Link
              href="/validate"
              className="btn-tactile btn-lime hidden h-10 px-4 font-display text-sm font-extrabold uppercase tracking-[0.14em] sm:inline-flex"
            >
              <span>Mulai Validasi</span>
              <ButtonArrow size={17} />
            </Link>
          ) : (
            <span className="hidden h-10 items-center gap-2 border border-[#c9d0d6]/22 bg-[#111214]/75 px-3.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#c9d0d6] backdrop-blur-md xl:inline-flex">
              <span className="h-2 w-2 bg-[#c7ff2e]" aria-hidden="true" />
              <span>FC-65 · FORWARD CHAINING</span>
            </span>
          )}

          {/* Hairline divider visually separating Owner Admin Panel from public controls */}
          <span
            aria-hidden="true"
            className="hidden h-6 w-px bg-[#c9d0d6]/25 sm:inline-block"
          />

          {/* Separate Dedicated Owner-Only Admin Access Button (Exact 40px Height) */}
          <Link
            href="/admin/rules"
            title="Panel Khusus Admin — Kelola 65 Aturan & 4 Profil Rute"
            aria-label="Akses Khusus Admin Aturan"
            className={`btn-tactile hidden h-10 items-center gap-2 px-3.5 font-display text-sm font-bold uppercase tracking-[0.12em] backdrop-blur-md sm:inline-flex ${
              isAdminRoute ? "btn-lime" : "btn-outline"
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2.5" y="7" width="11" height="7" stroke="currentColor" strokeWidth="1.7" />
              <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" stroke="currentColor" strokeWidth="1.7" />
            </svg>
            <span>Admin</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle menu navigasi"
            className="btn-tactile flex h-9 w-9 items-center justify-center border border-[#c9d0d6]/25 bg-[#111214]/80 text-[#f7f7f1] backdrop-blur-md md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              {mobileOpen ? (
                <path d="M3 3L13 13M13 3L3 13" stroke="currentColor" strokeWidth="1.6" />
              ) : (
                <path d="M2 4.5H14M2 8H14M2 11.5H14" stroke="currentColor" strokeWidth="1.6" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Sharp Translucent Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Navigasi Mobile VALMEDLS"
          className="mx-4 mt-1 space-y-1 overflow-hidden border border-[#c9d0d6]/25 bg-[#111214]/90 p-2 shadow-2xl backdrop-blur-md md:hidden"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-4 py-3 font-display text-base font-bold uppercase tracking-widest transition-colors ${
                  active
                    ? "bg-[#c7ff2e] text-[#0a0a0a]"
                    : "text-[#c9d0d6] hover:bg-[#17191d] hover:text-[#f7f7f1]"
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-xs opacity-75">{item.num}</span>
              </Link>
            );
          })}

          {/* Separated Owner-Only Admin Link in Mobile Drawer */}
          <div className="mt-2 border-t border-[#c9d0d6]/18 pt-2">
            <Link
              href="/admin/rules"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.12em] ${
                isAdminRoute
                  ? "bg-[#c7ff2e] text-[#0a0a0a]"
                  : "border border-[#c9d0d6]/20 bg-[#0a0a0a]/70 text-[#c9d0d6]"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect x="3" y="7" width="10" height="7" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.6" />
                </svg>
                <span>Akses Khusus Admin</span>
              </span>
              <span className="text-[10px] opacity-75">LOCK</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
