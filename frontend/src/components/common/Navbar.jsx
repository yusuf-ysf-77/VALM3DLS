"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ValmedlsWordmark from "./ValmedlsWordmark";
import UserProfileMenu from "@/components/auth/UserProfileMenu";
import AuthModal from "@/components/auth/AuthModal";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { usePageReset } from "./PageResetProvider";

export default function Navbar() {
  const pathname = usePathname();
  const { lang, setLang, t } = useLanguage();
  const { triggerPageReset } = usePageReset();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isLanding = pathname === "/";

  const handleNavClick = (event, href) => {
    setMobileOpen(false);
    if (pathname === href) {
      event.preventDefault();
      triggerPageReset();
    }
  };

  const navItems = [
    { href: "/", label: t.nav.home, num: "01" },
    { href: "/validate", label: t.nav.validate, num: "02" },
    { href: "/history", label: t.nav.history, num: "03" },
    { href: "/rules", label: t.nav.rules, num: "04" },
  ];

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
    <>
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
            onClick={(e) => handleNavClick(e, "/")}
            className="btn-tactile group flex shrink-0 items-center gap-2.5 justify-self-start py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c7ff2e]"
            aria-label="VALMEDLS Home"
          >
            <Image
              src="/logo.png"
              alt="VALMEDLS Logo"
              width={40}
              height={40}
              priority
              className="h-10 w-10 shrink-0 object-cover"
            />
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

          {/* Centered User Navigation Bar */}
          <nav
            aria-label="Navigasi Utama VALMEDLS"
            className="hidden h-10 items-center gap-px justify-self-center border border-[#c9d0d6]/18 bg-[#111214]/75 p-1 backdrop-blur-md md:flex"
          >
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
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

          {/* Right Controls: Bilingual ID | EN Switcher + Login / User Profile Menu */}
          <div className="flex shrink-0 items-center justify-end gap-2 justify-self-end">
            {/* Tactile ID | EN Language Toggle */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex h-10 items-center border border-[#c9d0d6]/22 bg-[#111214]/80 p-1 font-mono text-[10px] font-bold backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => setLang("id")}
                aria-pressed={lang === "id"}
                className={`h-full px-2.5 transition-colors ${
                  lang === "id"
                    ? "bg-[#c7ff2e] text-[#0a0a0a]"
                    : "text-[#c9d0d6] hover:text-[#f7f7f1]"
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                aria-pressed={lang === "en"}
                className={`h-full px-2.5 transition-colors ${
                  lang === "en"
                    ? "bg-[#c7ff2e] text-[#0a0a0a]"
                    : "text-[#c9d0d6] hover:text-[#f7f7f1]"
                }`}
              >
                EN
              </button>
            </div>

            <UserProfileMenu />

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={t.nav.toggleMenu}
              className="btn-tactile flex h-10 w-10 items-center justify-center border border-[#c9d0d6]/25 bg-[#111214]/80 text-[#f7f7f1] backdrop-blur-md md:hidden"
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

        {/* Mobile Drawer (User routes only — zero admin links) */}
        {mobileOpen && (
          <nav
            aria-label="Navigasi Mobile VALMEDLS"
            className="mx-4 mt-1 space-y-1 overflow-hidden border border-[#c9d0d6]/25 bg-[#111214]/92 p-2 shadow-2xl backdrop-blur-md md:hidden"
          >
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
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
          </nav>
        )}
      </header>

      <AuthModal />
    </>
  );
}
