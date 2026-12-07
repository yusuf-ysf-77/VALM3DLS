"use client";

import { useEffect, useState } from "react";
import { useLenisControl } from "./SmoothScrollProvider";

/**
 * Floating Industrial Dossier Scroll-to-Top Button (Bottom-Right on All Pages)
 * - Hidden at top of page (scrollY < 260), smoothly glides in when scrolled down.
 * - Includes a crisp 2px bottom scroll-progress bar and bold upward vector arrow.
 * - Integrates natively with Lenis smooth scroll + GSAP ScrollTrigger.
 */
export default function ScrollToTopButton() {
  const { scrollTo } = useLenisControl();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const update = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setVisible(y >= 260);
      setProgress(Math.min(100, Math.max(0, (y / maxScroll) * 100)));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const handleScrollTop = () => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      scrollTo(0, { immediate: true });
    } else {
      scrollTo(0, { duration: 1.15 });
    }
  };

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label="Kembali ke paling atas"
      title="Kembali ke atas"
      tabIndex={visible ? 0 : -1}
      className={`group fixed bottom-8 right-8 z-60 flex h-12 w-12 cursor-pointer flex-col items-center justify-center border border-[#c7ff2e]/80 bg-[#0d0e11]/88 text-[#c7ff2e] shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#c7ff2e] hover:bg-[#c7ff2e] hover:text-[#0a0a0a] active:translate-y-0 sm:bottom-11 sm:right-12 ${
        visible
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5"
        aria-hidden="true"
      >
        <path
          d="M12 19V5M6 11L12 4.5L18 11"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>

      {/* Subtle 2px live scroll progress bar along bottom edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-[#c7ff2e] transition-colors duration-200 group-hover:bg-[#0a0a0a]"
        style={{ width: `${progress.toFixed(1)}%` }}
      />
    </button>
  );
}
