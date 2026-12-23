"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { animate, splitText, stagger } from "animejs";
import ParticleMorphCanvas from "./ParticleMorphCanvas";
import DossierBarcode from "@/components/common/DossierBarcode";
import ValmedlsWordmark from "@/components/common/ValmedlsWordmark";
import { ButtonArrow, RouteArrowText } from "@/components/common/DossierMarks";
import { SOFTWARE_PROFILES } from "@/mock/mockData";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { getAdaptiveCharRevealConfig } from "@/lib/useWorkspaceAnimations";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MARQUEE_TOKENS = [
  "VALMEDLS",
  "BLENDER ↔ UNREAL ENGINE 5",
  "BLENDER ↔ UNITY",
  "65 FORWARD CHAINING RULES",
  ".GLB · .GLTF · .FBX · .OBJ",
  "MATCH · RESOLVE · ACT",
  "BLENDER-STYLE 3D VIEWPORT",
  "AUTO FAST MODE > 500K TRIS",
];

function StageTransitionGap({ fromStage, toStage, label }) {
  return (
    <div
      data-stage-gap
      aria-hidden="true"
      className="pointer-events-none relative flex h-[48vh] select-none flex-col items-center justify-center overflow-hidden sm:h-[56vh]"
    >
      {/* Perfectly symmetrical vertical transition conduit */}
      <div data-stage-gap-core className="relative flex flex-col items-center justify-center">
        {/* Upper vertical guide rail with continuous falling acid-lime energy beam */}
        <div className="relative h-20 w-px overflow-hidden bg-[#c9d0d6]/18">
          <span className="animate-stage-beam absolute inset-x-0 top-0 h-8 bg-linear-to-b from-transparent via-[#c7ff2e] to-transparent" />
        </div>

        {/* Center Optical Calibration Ring — Reticles & Telemetry Pill share the exact (50%, 50%) center */}
        <div className="relative flex h-28 w-full items-center justify-center">
          {/* Outer rotating circular reticle centered precisely on the pill */}
          <svg
            width="112"
            height="112"
            viewBox="0 0 112 112"
            fill="none"
            className="animate-valmedls-spin pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-35"
            style={{ animationDuration: "14s" }}
          >
            <circle
              cx="56"
              cy="56"
              r="50"
              stroke="#c7ff2e"
              strokeWidth="1"
              strokeDasharray="10 14 4 14"
            />
            <circle cx="56" cy="6" r="2" fill="#c7ff2e" />
            <circle cx="56" cy="106" r="2" fill="#c7ff2e" />
          </svg>

          {/* Inner counter-rotating diamond reticle centered precisely on the pill */}
          <svg
            width="82"
            height="82"
            viewBox="0 0 82 82"
            fill="none"
            className="animate-valmedls-counter pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-30"
            style={{ animationDuration: "18s" }}
          >
            <polygon
              points="41,4 78,41 41,78 4,41"
              stroke="#f7f7f1"
              strokeWidth="1"
              strokeDasharray="6 6"
            />
          </svg>

          {/* Sweeping Telemetry Pill centered cleanly */}
          <div className="relative z-10 overflow-hidden border border-[#c9d0d6]/24 bg-[#0a0a0a]/88 px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9d0d6] backdrop-blur-xs">
            <span className="animate-valmedls-scan pointer-events-none absolute inset-x-0 top-0 h-px w-1/2 bg-[#c7ff2e]" />
            <div className="relative flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 animate-pulse bg-[#c7ff2e]" />
              <span className="text-[#c7ff2e]">{fromStage}</span>
              <span className="text-[#6f7780]">→</span>
              <span className="text-[#c7ff2e]">{toStage}</span>
              <span className="hidden text-[#f7f7f1]/80 sm:inline">{"//"} {label}</span>
            </div>
          </div>
        </div>

        {/* Lower vertical guide rail (exact same height as upper rail for strict symmetry) */}
        <div className="relative h-20 w-px overflow-hidden bg-[#c9d0d6]/18">
          <span
            className="animate-stage-beam absolute inset-x-0 top-0 h-8 bg-linear-to-b from-transparent via-[#c7ff2e] to-transparent"
            style={{ animationDelay: "0.75s" }}
          />
        </div>

        {/* Cascading downward chevron cue cleanly below the lower rail (never overlaps reticles) */}
        <div className="mt-2 flex flex-col items-center -space-y-1 text-[#c7ff2e]">
          {[0, 180, 360].map((delayMs) => (
            <svg
              key={delayMs}
              width="12"
              height="8"
              viewBox="0 0 12 8"
              fill="none"
              className="animate-stage-chevron"
              style={{ animationDelay: `${delayMs}ms` }}
            >
              <path
                d="M1.5 1.5L6 6L10.5 1.5"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="square"
              />
            </svg>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LandingExperience() {
  const { lang, t } = useLanguage();
  const containerRef = useRef(null);
  const heroTopBarRef = useRef(null);
  const heroTopLineRef = useRef(null);
  const heroTitleRef = useRef(null);
  const heroScanRef = useRef(null);
  const heroParaRef = useRef(null);
  const heroSubRef = useRef(null);
  const heroBottomStripRef = useRef(null);
  const heroScrollCueRef = useRef(null);
  const scrollProgressRef = useRef(0);

  // Synchronized Cinematic Opening Choreography (WebGL Supernova Assembly + GSAP Timeline + Anime.js)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

    if (heroTopLineRef.current) {
      tl.fromTo(
        heroTopLineRef.current,
        { scaleX: 0, opacity: 1 },
        { scaleX: 1, opacity: 0.9, duration: 0.9, transformOrigin: "center center" },
        0.04
      ).to(heroTopLineRef.current, { opacity: 0, duration: 0.55, ease: "power2.out" }, 0.78);
    }

    if (heroTopBarRef.current) {
      const topCols = heroTopBarRef.current.querySelectorAll("[data-hero-top]");
      if (topCols.length) {
        animate(topCols, {
          opacity: [0, 1],
          translateY: [-18, 0],
          duration: 920,
          delay: stagger(110, { start: 100 }),
          ease: "outExpo",
        });
      }
    }

    let splitter = null;
    const titleEl = heroTitleRef.current;
    if (titleEl) {
      try {
        splitter = splitText(titleEl, { chars: true });
        if (splitter?.chars?.length) {
          animate(splitter.chars, {
            opacity: [0, 1],
            translateY: [48, 0],
            rotateX: [28, 0],
            duration: 980,
            delay: stagger(30, { start: 180 }),
            ease: "outExpo",
          });
        }
      } catch {
        // Fallback cleanly
      }
    }

    if (heroScanRef.current) {
      tl.fromTo(
        heroScanRef.current,
        { xPercent: -120, opacity: 0 },
        { xPercent: 0, opacity: 0.9, duration: 0.42, ease: "power2.in" },
        0.64
      ).to(
        heroScanRef.current,
        { xPercent: 120, opacity: 0, duration: 0.52, ease: "power2.out" },
        1.04
      );
    }

    // Smooth optical focus-in on lead paragraph (keeps React bilingual nodes untouched)
    const paraEl = heroParaRef.current;
    if (paraEl) {
      tl.fromTo(
        paraEl,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.85, ease: "power3.out" },
        0.44
      );
    }

    const subEl = heroSubRef.current;
    if (subEl) {
      const reticles = subEl.querySelectorAll("[data-hero-reticle]");
      if (reticles.length) {
        tl.fromTo(
          reticles,
          { opacity: 0, scale: 1.45 },
          { opacity: 0.65, scale: 1, duration: 0.72, stagger: 0.05, ease: "power3.out" },
          0.32
        );
      }
      const items = subEl.querySelectorAll("[data-hero-stagger]");
      if (items.length) {
        animate(items, {
          opacity: [0, 1],
          translateY: [26, 0],
          scale: [0.965, 1],
          duration: 920,
          delay: stagger(130, { start: 680 }),
          ease: "outExpo",
        });
      }
    }

    if (heroBottomStripRef.current) {
      tl.fromTo(
        heroBottomStripRef.current,
        { opacity: 0, y: 26 },
        { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", clearProps: "transform" },
        0.78
      );
    }

    if (heroScrollCueRef.current) {
      tl.fromTo(
        heroScrollCueRef.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.75, ease: "power3.out" },
        1.15
      );
    }

    return () => {
      tl.kill();
      try {
        splitter?.revert?.();
      } catch {
        // Ignore cleanup mismatch
      }
    };
  }, []);

  // Dedicated 1-by-1 character reveal for Stage 02-05 headings (never reverts onComplete — zero kerning snap!)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const triggers = [];
    const scrollSplitters = [];

    const els = Array.from(container.querySelectorAll("[data-landing-chars]"));
    els.forEach((el) => {
      const textLen = (el.textContent || "").trim().length;
      const preCfg = getAdaptiveCharRevealConfig(textLen);
      if (!preCfg.split) {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
          gsap.fromTo(
            el,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", clearProps: "transform" }
          );
        } else {
          gsap.set(el, { opacity: 0, y: 22 });
          const tw = gsap.to(el, {
            opacity: 1,
            y: 0,
            duration: 0.72,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          });
          if (tw.scrollTrigger) triggers.push(tw.scrollTrigger);
        }
        return;
      }

      try {
        const sp = splitText(el, { chars: true });
        if (!sp?.chars?.length) return;
        scrollSplitters.push(sp);
        const cfg = getAdaptiveCharRevealConfig(sp.chars.length);
        gsap.set(sp.chars, { opacity: 0, y: 24 });

        const play = () => {
          animate(sp.chars, {
            opacity: [0, 1],
            translateY: [24, 0],
            duration: cfg.split ? cfg.duration : 520,
            delay: stagger(cfg.split ? cfg.stepMs : 10),
            ease: "outExpo",
          });
        };

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
          play();
        } else {
          const st = ScrollTrigger.create({
            trigger: el,
            start: "top 88%",
            once: true,
            onEnter: play,
          });
          triggers.push(st);
        }
      } catch {
        // Safe fallback
      }
    });

    return () => {
      triggers.forEach((st) => st.kill());
      scrollSplitters.forEach((sp) => {
        try {
          sp?.revert?.();
        } catch {
          // Ignore cleanup mismatch
        }
      });
    };
  }, [lang]);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return undefined;

      scrollProgressRef.current = 0;

      // Master ScrollTrigger driving 5 volumetric 3D stardust sculpture stages (0 -> 4)
      ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress * 4;
        },
        onRefresh: (self) => {
          scrollProgressRef.current = self.progress * 4;
        },
      });

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return undefined;

      // Smooth reveal for lead descriptions (preserves React bilingual updates cleanly)
      gsap.utils.toArray("[data-landing-words]").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: el,
              start: "top 88%",
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray(".arch-line-draw").forEach((line) => {
        gsap.fromTo(
          line,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1.45,
            ease: "power3.out",
            transformOrigin: "center center",
            scrollTrigger: {
              trigger: line,
              start: "top 88%",
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray(".arch-reveal-single").forEach((block) => {
        gsap.fromTo(
          block,
          { y: 42, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1.3,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: block,
              start: "top 88%",
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray(".arch-reveal-footer").forEach((footerEl) => {
        gsap.fromTo(
          footerEl,
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1.15,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: footerEl,
              start: "top 97%",
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray(".arch-stagger-group").forEach((group) => {
        const cards = group.querySelectorAll(".arch-stagger-item");
        if (!cards.length) return;
        gsap.fromTo(
          cards,
          { y: 44, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1.25,
            stagger: 0.16,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: group,
              start: "top 88%",
              once: true,
            },
          }
        );
      });

      // Nested inner boxes INSIDE Landing cards appear 1-by-1 right after their parent card enters
      gsap.utils.toArray("[data-inner-stagger]").forEach((group) => {
        const items = Array.from(group.querySelectorAll("[data-inner-item]")).filter(
          (el) => el.closest("[data-inner-stagger]") === group
        );
        if (!items.length) return;
        gsap.fromTo(
          items,
          { y: 14, opacity: 0, scale: 0.98 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.65,
            delay: 0.14,
            stagger: 0.06,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: group,
              start: "top 92%",
              once: true,
            },
          }
        );
      });

      gsap.utils.toArray(".count-up-num").forEach((el) => {
        const targetVal = Number(el.getAttribute("data-target") || 0);
        const padZero = el.getAttribute("data-pad") === "true";
        const counter = { val: 0 };
        gsap.to(counter, {
          val: targetVal,
          duration: 1.75,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 88%",
            once: true,
          },
          onUpdate: () => {
            const rounded = Math.round(counter.val);
            el.textContent = padZero ? String(rounded).padStart(2, "0") : String(rounded);
          },
        });
      });

      gsap.utils.toArray(".seg-bar-anim").forEach((bar) => {
        gsap.fromTo(
          bar,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1.45,
            ease: "power3.out",
            transformOrigin: "left center",
            scrollTrigger: {
              trigger: bar,
              start: "top 94%",
              once: true,
            },
          }
        );
      });

      // Scroll-reactive focus pulse on inter-stage kinetic transition corridors
      gsap.utils.toArray("[data-stage-gap]").forEach((gap) => {
        const core = gap.querySelector("[data-stage-gap-core]");
        if (!core) return;
        gsap.fromTo(
          core,
          { opacity: 0.25, scale: 0.86, y: 20 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            ease: "none",
            scrollTrigger: {
              trigger: gap,
              start: "top 88%",
              end: "center center",
              scrub: true,
            },
          }
        );
      });

      return () => {
        scrollProgressRef.current = 0;
      };
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="relative text-foreground">
      {/* 24K MeshSurfaceSampler Volumetric Stardust + Nebula Shatter Transitions + 360° 3D Starfield */}
      <ParticleMorphCanvas
        scrollProgressRef={scrollProgressRef}
        scrollContainerRef={containerRef}
      />

      <main className="relative z-10">
        {/* ================================================================
            STAGE 01 — SYMMETRICAL ARCHITECTURAL HERO
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between px-4 pb-8 pt-24 sm:px-8">
          <div
            ref={heroTopBarRef}
            className="relative mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3"
          >
            <span data-hero-top className="sm:text-left">
              {t.landing.stage1Left}
            </span>
            <span data-hero-top className="font-bold text-(--accent-lime)">
              VALMEDLS {"//"} FC-65 ENGINE
            </span>
            <span data-hero-top className="sm:text-right">
              {t.landing.stage1Right}
            </span>
            <span
              ref={heroTopLineRef}
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px left-0 right-0 h-px bg-[#c7ff2e] opacity-0"
            />
          </div>

          <div
            ref={heroSubRef}
            className="landing-title-scrim relative mx-auto my-auto flex w-full max-w-4xl flex-col items-center overflow-hidden px-6 py-12 text-center"
          >
            <span
              data-hero-reticle
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3 h-2.5 w-2.5 border-l-2 border-t-2 border-[#c7ff2e]/65 opacity-55 sm:left-5 sm:top-5"
            />
            <span
              data-hero-reticle
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-3 h-2.5 w-2.5 border-r-2 border-t-2 border-[#c7ff2e]/65 opacity-55 sm:right-5 sm:top-5"
            />
            <span
              data-hero-reticle
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 left-3 h-2.5 w-2.5 border-b-2 border-l-2 border-[#c7ff2e]/65 opacity-55 sm:bottom-5 sm:left-5"
            />
            <span
              data-hero-reticle
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 right-3 h-2.5 w-2.5 border-b-2 border-r-2 border-[#c7ff2e]/65 opacity-55 sm:bottom-5 sm:right-5"
            />

            <div
              ref={heroScanRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-1/2 h-px -translate-y-1/2 bg-linear-to-r from-transparent via-[#c7ff2e] to-transparent opacity-0"
            />

            <h1
              ref={heroTitleRef}
              style={{ perspective: "900px" }}
              className="font-display text-[clamp(3.4rem,9vw,7.6rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.01em]"
            >
              <span className="block tracking-[-0.01em] text-foreground">
                VALM
                <span className="ml-[0.01em] mr-[-0.03em] inline-block text-[#c7ff2e] scale-[-1_1]">
                  E
                </span>
                DLS
              </span>
              <span className="text-stroke-editorial block">3D ASSET</span>
              <span className="block text-foreground">
                VALIDATOR<span className="text-(--accent-lime)">.</span>
              </span>
            </h1>

            <p
              ref={heroParaRef}
              className="mt-7 max-w-2xl text-sm leading-relaxed text-[#c9d0d6] sm:text-base"
            >
              {t.landing.heroLeadPre}{" "}
              <strong className="font-semibold text-[#c7ff2e]">Forward Chaining</strong>{" "}
              {t.landing.heroLeadMid}{" "}
              <span className="font-mono font-semibold text-[#f7f7f1]">.glb</span>,{" "}
              <span className="font-mono font-semibold text-[#f7f7f1]">.fbx</span>,{" "}
              {t.landing.heroLeadAnd}{" "}
              <span className="font-mono font-semibold text-[#f7f7f1]">.obj</span>{" "}
              {t.landing.heroLeadBetween}{" "}
              <strong className="font-semibold text-[#f7f7f1]">Blender</strong>,{" "}
              <strong className="font-semibold text-[#f7f7f1]">Unreal Engine 5</strong>,{" "}
              {t.landing.heroLeadAnd}{" "}
              <strong className="font-semibold text-[#f7f7f1]">Unity</strong>{" "}
              {t.landing.heroLeadRules}
            </p>

            <div
              data-hero-stagger
              className="mt-9 grid w-full max-w-lg grid-cols-1 gap-3 text-shadow-none sm:grid-cols-2"
            >
              <Link
                href="/validate"
                className="btn-tactile btn-lime w-full px-6 py-4 font-display text-base font-extrabold uppercase tracking-[0.14em] text-shadow-none"
              >
                <span>{t.landing.ctaWorkspace}</span>
                <ButtonArrow size={19} />
              </Link>
              <Link
                href="/rules"
                className="btn-tactile btn-outline w-full bg-[#0a0a0a]/65 px-6 py-4 font-display text-base font-bold uppercase tracking-[0.14em] backdrop-blur-md text-shadow-none hover:bg-[#c7ff2e]/14"
              >
                <span>{t.landing.ctaRules}</span>
              </Link>
            </div>
          </div>

          <div
            ref={heroScrollCueRef}
            aria-hidden="true"
            className="mx-auto mb-4 flex flex-col items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.24em] text-[#6f7780]"
          >
            <span>{t.landing.scrollCue}</span>
            <span className="relative h-5 w-px overflow-hidden bg-[#c9d0d6]/25">
              <span className="animate-scroll-cue-drop absolute inset-x-0 top-0 h-2.5 bg-[#c7ff2e]" />
            </span>
          </div>

          <div
            ref={heroBottomStripRef}
            className="mx-auto grid w-full max-w-7xl grid-cols-2 border-l border-t border-(--border-soft) bg-[#0a0a0a]/55 font-mono text-[11px] backdrop-blur-md sm:grid-cols-4"
          >
            {t.landing.strip.map(([k, v]) => (
              <div
                key={k}
                data-hero-strip
                className="arch-cell border-b border-r border-(--border-soft) px-4 py-3 text-center"
              >
                <span className="block font-bold text-foreground">{k}</span>
                <span className="mt-0.5 block text-[10px] text-(--ink-muted)">{v}</span>
              </div>
            ))}
          </div>
        </section>

        <StageTransitionGap fromStage="01" toStage="02" label={t.landing.stage2Left} />

        {/* ================================================================
            STAGE 02 — SYMMETRICAL 2×2 ARCHITECTURAL MATRIX (4 RUTE BOLAK-BALIK)
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between px-4 pb-20 pt-24 sm:px-8">
          <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
            <span className="sm:text-left">{t.landing.stage2Left}</span>
            <span className="font-bold text-[#c7ff2e]">BLENDER ↔ UE5 · BLENDER ↔ UNITY</span>
            <span className="sm:text-right">STAGE 02 / 05</span>
          </div>

          <div className="mx-auto my-auto w-full max-w-7xl pt-10">
            <div className="arch-stagger-group landing-title-scrim mx-auto mb-12 max-w-5xl px-6 py-6 text-center">
              <p className="arch-stagger-item font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
                STAGE 02 / 05 {"//"} {t.landing.stage2Left}
              </p>
              <h2
                key={`s2-${lang}`}
                data-landing-chars
                className="font-display mt-3 text-[clamp(2.4rem,6vw,4.8rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]"
              >
                <span className="text-foreground">{t.landing.stage2Title1}</span>
                <span className="text-stroke-editorial whitespace-nowrap">
                  {t.landing.stage2Title2}
                </span>
              </h2>
              <p
                data-landing-words
                className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-(--ink-secondary)"
              >
                {t.landing.stage2Desc}
              </p>
              <div className="arch-line-draw mx-auto mt-6 h-px w-40 bg-(--accent-lime)" />
            </div>

            <div className="dossier-frame arch-reveal-single grid grid-cols-1 divide-y divide-[#c9d0d6]/16 bg-[#0a0a0a]/58 backdrop-blur-md md:grid-cols-2 md:divide-y-0">
              {SOFTWARE_PROFILES.map((profile, idx) => (
                <Link
                  key={profile.code}
                  href="/validate"
                  className="arch-cell group flex h-full flex-col justify-between border-b border-r border-[#c9d0d6]/14 p-6 sm:p-8"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 font-mono text-[11px]">
                      <span className="font-bold uppercase tracking-[0.16em] text-[#c7ff2e]">
                        GATE 0{idx + 1} · {profile.code}
                      </span>
                      <span className="bg-[#f7f7f1] px-2.5 py-0.5 text-[10px] font-bold text-[#0a0a0a]">
                        {profile.normalConvention}
                      </span>
                    </div>

                    <h3 className="font-display mt-4 flex items-center justify-between gap-3 text-3xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1] group-hover:text-[#c7ff2e]">
                      <RouteArrowText
                        source={profile.sourceSoftware}
                        target={profile.targetSoftware}
                        name={profile.name}
                        arrowSize={22}
                      />
                      <ButtonArrow
                        size={20}
                        className="transition-transform duration-200 group-hover:translate-x-1.5"
                      />
                    </h3>
                  </div>

                  <dl className="mt-7 grid grid-cols-2 gap-px border border-[#c9d0d6]/18 bg-[#c9d0d6]/16 font-mono text-xs sm:grid-cols-4">
                    <div className="bg-[#111214] p-3 text-center">
                      <dt className="text-[10px] uppercase text-[#6f7780]">Scale</dt>
                      <dd className="mt-1 font-bold text-[#f7f7f1]">{profile.unitScale}x</dd>
                    </div>
                    <div className="bg-[#111214] p-3 text-center">
                      <dt className="text-[10px] uppercase text-[#6f7780]">Up Axis</dt>
                      <dd className="mt-1 font-bold text-[#f7f7f1]">{profile.upAxis}</dd>
                    </div>
                    <div className="bg-[#111214] p-3 text-center">
                      <dt className="text-[10px] uppercase text-[#6f7780]">Hand</dt>
                      <dd className="mt-1 font-bold text-[#f7f7f1]">
                        {profile.handedness === "LEFT_HANDED" ? "Left" : "Right"}
                      </dd>
                    </div>
                    <div className="bg-[#111214] p-3 text-center">
                      <dt className="text-[10px] uppercase text-[#6f7780]">Normal Y</dt>
                      <dd className="mt-1 font-bold text-[#c7ff2e]">
                        {profile.normalConvention === "DIRECTX" ? "DX (-Y)" : "GL (+Y)"}
                      </dd>
                    </div>
                  </dl>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <StageTransitionGap fromStage="02" toStage="03" label={t.landing.stage3Left} />

        {/* ================================================================
            STAGE 03 — MARQUEE + PERFECTLY SYMMETRICAL 4-COL SCOPE
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between pb-20 pt-24">
          <div className="px-4 sm:px-8">
            <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
              <span className="sm:text-left">{t.landing.stage3Left}</span>
              <span className="font-bold text-[#c7ff2e]">{t.landing.stage3Center}</span>
              <span className="sm:text-right">STAGE 03 / 05</span>
            </div>
          </div>

          <div
            aria-label="VALMEDLS Scope Highlights"
            className="arch-reveal-single my-10 overflow-hidden border-y border-(--border-soft) bg-[#0a0a0a]/55 py-3.5 backdrop-blur-md"
          >
            <div className="animate-valmedls-marquee font-mono text-xs uppercase tracking-[0.26em] text-(--ink-secondary)">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex shrink-0 items-center">
                  {MARQUEE_TOKENS.map((token, tIdx) => (
                    <span key={`${dup}-${tIdx}`} className="flex items-center">
                      <span
                        className={
                          tIdx % 2 === 0
                            ? "px-6 font-bold text-foreground"
                            : "px-6"
                        }
                      >
                        {token}
                      </span>
                      <span aria-hidden="true" className="text-(--accent-lime)">
                        /
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
            <div className="arch-stagger-group landing-title-scrim mx-auto mb-12 max-w-5xl px-6 py-5 text-center">
              <p className="arch-stagger-item font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
                STAGE 03 / 05 {"//"} {t.landing.stage3Left}
              </p>
              <h2
                key={`s3-${lang}`}
                data-landing-chars
                className="font-display mt-3 text-[clamp(2.4rem,6vw,4.8rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]"
              >
                <span className="text-foreground">{t.landing.stage3Title1}</span>
                <span className="text-stroke-editorial">{t.landing.stage3Title2}</span>
              </h2>
              <div className="arch-line-draw mx-auto mt-5 h-px w-40 bg-(--accent-lime)" />
            </div>

            <div className="dossier-frame arch-reveal-single grid grid-cols-1 bg-[#0a0a0a]/56 backdrop-blur-md sm:grid-cols-2 lg:grid-cols-4">
              {t.landing.scopeColumns.map((col) => (
                <article
                  key={col.idx}
                  className="arch-cell flex h-full flex-col justify-between border-b border-r border-(--border-soft) p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-(--ink-muted)">COL // {col.idx}</span>
                      <span className="font-semibold text-(--accent-lime)">
                        {col.unit}
                      </span>
                    </div>

                    <div className="mt-6">
                      <span
                        className="count-up-num font-mono text-5xl font-bold tracking-tight text-foreground sm:text-6xl"
                        data-target={col.target}
                        data-pad={col.pad ? "true" : "false"}
                      >
                        {col.pad ? String(col.target).padStart(2, "0") : col.target}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-foreground">
                      {col.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-(--ink-secondary)">
                      {col.desc}
                    </p>
                  </div>

                  <div
                    data-inner-stagger
                    className="mt-7 flex flex-col gap-1.5 border-t border-(--border-soft) pt-4 font-mono text-[10px] uppercase tracking-wider"
                  >
                    {col.tags.map((tag) => (
                      <span
                        key={tag}
                        data-inner-item
                        className="border border-(--border-soft) bg-(--surface-1) px-2.5 py-1 text-center text-(--ink-secondary)"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>

            <div className="arch-reveal-single border-x border-b border-(--border-soft) bg-[#0a0a0a]/58 p-5 backdrop-blur-md">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-(--ink-secondary)">
                <span>{t.landing.distTitle}</span>
                <span>55 TIER 1 (84.6%) · 5 TIER 2 (7.7%) · 5 TIER 3 (7.7%)</span>
              </div>
              <div className="flex h-3 w-full overflow-hidden bg-[#17191d]">
                <div className="seg-bar-anim h-full bg-[#c7ff2e]" style={{ width: "84.6%" }} />
                <div className="seg-bar-anim h-full bg-[#f7f7f1]" style={{ width: "7.7%" }} />
                <div className="seg-bar-anim h-full bg-[#6f7780]" style={{ width: "7.7%" }} />
              </div>
            </div>
          </div>
        </section>

        <StageTransitionGap fromStage="03" toStage="04" label={t.landing.stage4Left} />

        {/* ================================================================
            STAGE 04 — SYMMETRICAL ENGINE MATRIX
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between px-4 pb-20 pt-24 sm:px-8">
          <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
            <span className="sm:text-left">{t.landing.stage4Left}</span>
            <span className="font-bold text-[#c7ff2e]">MATCH · RESOLVE · ACT</span>
            <span className="sm:text-right">STAGE 04 / 05</span>
          </div>

          <div className="mx-auto my-auto w-full max-w-7xl pt-10">
            <div className="arch-stagger-group landing-title-scrim mx-auto mb-12 max-w-5xl px-6 py-5 text-center">
              <p className="arch-stagger-item font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
                STAGE 04 / 05 {"//"} {t.landing.stage4Left}
              </p>
              <h2
                key={`s4-${lang}`}
                data-landing-chars
                className="font-display mt-3 text-[clamp(2.4rem,6vw,4.8rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]"
              >
                <span className="text-foreground">{t.landing.stage4Title1}</span>
                <span className="text-stroke-editorial">{t.landing.stage4Title2}</span>
              </h2>
              <div className="arch-line-draw mx-auto mt-5 h-px w-40 bg-[#c7ff2e]" />
            </div>

            <div className="dossier-frame arch-reveal-single">
              <div className="grid grid-cols-1 items-center gap-6 border-b border-[#0a0a0a] bg-[#c7ff2e] p-6 text-[#0a0a0a] sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="flex items-center gap-3 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a0a0a]/80">
                    <span>{t.landing.stage4BannerEyebrow}</span>
                  </div>
                  <h3
                    data-landing-words
                    className="font-display mt-2 text-3xl font-extrabold uppercase leading-[0.95] tracking-[0.01em] sm:text-4xl"
                  >
                    {t.landing.stage4BannerTitle}
                  </h3>
                </div>
                <div className="hidden lg:col-span-2 lg:block">
                  <DossierBarcode className="h-11 w-full" color="#0a0a0a" />
                  <span className="mt-1.5 block text-center font-mono text-[9px] font-bold tracking-[0.2em]">
                    FC-65 // DOSSIER
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 lg:col-span-3 lg:justify-end">
                  <Link
                    href="/validate"
                    className="btn-tactile btn-obsidian px-6 py-3.5 font-display text-sm font-extrabold uppercase tracking-[0.14em]"
                  >
                    <span>{t.landing.stage4Cta}</span>
                    <ButtonArrow size={17} />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-[#c9d0d6]/16 bg-[#0a0a0a]/62 backdrop-blur-md sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                {t.landing.engineCards.map((card) => (
                  <article
                    key={card.idx}
                    className="arch-cell flex h-full flex-col justify-between p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                        <span className="font-bold text-[#c7ff2e]">{card.idx}</span>
                        <span className="text-[#6f7780]">{card.tag}</span>
                      </div>
                      <h3 className="font-display mt-4 text-2xl font-extrabold uppercase tracking-[0.02em] text-[#f7f7f1]">
                        {card.title}
                      </h3>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#c9d0d6]">
                        {card.desc}
                      </p>
                    </div>
                    <div className="mt-6 h-px w-10 bg-[#c7ff2e]/60" />
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <StageTransitionGap fromStage="04" toStage="05" label={t.landing.stage5Left} />

        {/* ================================================================
            STAGE 05 — SYMMETRICAL FINALE & ALIGNED 3-COLUMN FOOTER (ZERO ADMIN LINKS)
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between px-4 pb-10 pt-24 sm:px-8">
          <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
            <span className="sm:text-left">{t.landing.stage5Left}</span>
            <span className="font-bold text-[#c7ff2e]">VALMEDLS {"//"} 3D PRE-VALIDATION</span>
            <span className="sm:text-right">STAGE 05 / 05</span>
          </div>

          <div className="arch-stagger-group landing-title-scrim mx-auto my-auto flex w-full max-w-4xl flex-col items-center px-6 py-10 text-center">
            <p className="arch-stagger-item mb-4 font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
              STAGE 05 / 05 {"//"} {t.landing.stage5Left}
            </p>
            <h2
              key={`s5-${lang}`}
              data-landing-chars
              className="font-display text-[clamp(2.8rem,7.4vw,6.2rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.01em]"
            >
              <span className="block text-[#f7f7f1]">{t.landing.stage5Title1}</span>
              <span className="text-stroke-editorial block">{t.landing.stage5Title2}</span>
              <span className="block text-[#f7f7f1]">
                {t.landing.stage5Title3}
                <span className="text-[#c7ff2e]">.</span>
              </span>
            </h2>
            <p
              data-landing-words
              className="mt-6 max-w-2xl text-sm leading-relaxed text-[#c9d0d6] sm:text-base"
            >
              {t.landing.stage5Desc}
            </p>

            <div
              data-inner-stagger
              className="arch-stagger-item mt-10 grid w-full max-w-3xl grid-cols-1 gap-3 text-shadow-none sm:grid-cols-3"
            >
              <Link
                href="/validate"
                data-inner-item
                className="btn-tactile btn-lime w-full px-5 py-4 font-display text-base font-extrabold uppercase tracking-[0.14em] text-shadow-none"
              >
                <span>{t.landing.ctaEnterWorkspace}</span>
                <ButtonArrow size={19} />
              </Link>
              <Link
                href="/history"
                data-inner-item
                className="btn-tactile btn-outline w-full bg-[#0a0a0a]/65 px-5 py-4 font-display text-base font-bold uppercase tracking-[0.14em] backdrop-blur-md text-shadow-none hover:bg-[#c7ff2e]/14"
              >
                <span>{t.landing.ctaHistory}</span>
              </Link>
              <Link
                href="/rules"
                data-inner-item
                className="btn-tactile btn-outline w-full bg-[#0a0a0a]/65 px-5 py-4 font-display text-base font-bold uppercase tracking-[0.14em] backdrop-blur-md text-shadow-none hover:bg-[#c7ff2e]/14"
              >
                <span>{t.landing.ctaRules}</span>
              </Link>
            </div>
          </div>

          <footer className="arch-reveal-footer mx-auto mt-14 grid w-full max-w-7xl grid-cols-1 items-center gap-4 border-t border-(--border-soft) bg-[#0a0a0a]/55 px-4 py-5 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-muted) backdrop-blur-md sm:grid-cols-3">
            <span className="inline-flex items-center justify-center gap-2.5 font-bold text-foreground sm:justify-start">
              <Image
                src="/logo.png"
                alt="VALMEDLS Logo"
                width={24}
                height={24}
                className="h-6 w-6 shrink-0 object-cover"
              />
              <span>
                <ValmedlsWordmark mirrorMarginClass="mr-[0.14em]" /> · 3D ASSET VALIDATOR
              </span>
            </span>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <Link href="/validate" className="hover:text-(--accent-lime)">
                {t.nav.validate}
              </Link>
              <Link href="/history" className="hover:text-(--accent-lime)">
                {t.nav.history}
              </Link>
              <Link href="/rules" className="hover:text-(--accent-lime)">
                {t.nav.rules}
              </Link>
            </div>
            <div className="flex items-center justify-center gap-4 sm:justify-end">
              <span>{t.landing.footerTag}</span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
