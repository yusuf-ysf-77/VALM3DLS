"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { animate, splitText, stagger } from "animejs";
import ParticleMorphCanvas from "./ParticleMorphCanvas";
import DossierBarcode from "@/components/common/DossierBarcode";
import ValmedlsWordmark from "@/components/common/ValmedlsWordmark";
import { ButtonArrow } from "@/components/common/DossierMarks";
import { SOFTWARE_PROFILES } from "@/mock/mockData";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const SCOPE_COLUMNS = [
  {
    idx: "01",
    target: 4,
    pad: true,
    unit: "RUTE BOLAK-BALIK",
    title: "Pipeline Terkunci",
    desc: "Validasi dua arah penuh untuk Blender ↔ Unreal Engine 5 dan Blender ↔ Unity.",
    tags: ["BLENDER ↔ UE5", "BLENDER ↔ UNITY", "KONVENSI OTOMATIS"],
  },
  {
    idx: "02",
    target: 3,
    pad: true,
    unit: "FORMAT PERTUKARAN",
    title: "Standar Industri",
    desc: "Mendukung .glb/.gltf (ISO 12113), .fbx, dan .obj hingga 100 MB dengan 65 aturan pakar.",
    tags: [".GLB / .GLTF", ".FBX / .OBJ", "TOLAK .BLEND"],
  },
  {
    idx: "03",
    target: 5,
    pad: true,
    unit: "DOMAIN PARAMETER",
    title: "Audit Menyeluruh",
    desc: "Mencakup Geometri, Skala, Koordinat UV Lightmap, Material PBR, dan Rigging.",
    tags: ["GEOMETRY · SCALE", "UV · MATERIAL", "RIGGING"],
  },
  {
    idx: "04",
    target: 65,
    pad: false,
    unit: "ATURAN PRODUKSI",
    title: "Forward Chaining",
    desc: "55 aturan fakta awal, 5 fakta antara berantai, dan 5 agregasi keputusan akhir.",
    tags: ["55 TIER 1", "5 TIER 2", "5 TIER 3"],
  },
];

const ENGINE_CARDS = [
  {
    idx: "01",
    tag: "INFERENSI",
    title: "Match-Resolve-Act",
    desc: "Siklus sistem pakar murni membaca aturan JSONB dengan Refraction, Salience, dan Specificity.",
  },
  {
    idx: "02",
    tag: "3D VIEWPORT",
    title: "Penanda Cacat Visual",
    desc: "Pratinjau Three.js dengan sorotan tepi Non-Manifold, Normal Terbalik, dan Bounding Box Skala.",
  },
  {
    idx: "03",
    tag: "STABILITAS V8",
    title: "Mode Cepat >500K Tris",
    desc: "Nonaktifkan pratinjau 3D otomatis pada aset > 500.000 segitiga demi menjaga memori peramban.",
  },
  {
    idx: "04",
    tag: "AUDIT & EKSPOR",
    title: "Trace Log + PDF/JSON",
    desc: "Rekaman jejak inferensi transparan lengkap dengan ringkasan 1 paragraf dan panduan perbaikan.",
  },
];

const MARQUEE_TOKENS = [
  "VALMEDLS",
  "BLENDER ↔ UNREAL ENGINE 5",
  "BLENDER ↔ UNITY",
  "65 FORWARD CHAINING RULES",
  ".GLB · .GLTF · .FBX · .OBJ",
  "MATCH · RESOLVE · ACT",
  "EXPLANATION FACILITY",
  "AUTO FAST MODE > 500K TRIS",
];

export default function LandingExperience() {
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

  // Synchronized Cinematic Opening Choreography (WebGL Supernova Assembly + GSAP Timeline + Anime.js v5)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

    // 1. Center-out architectural hairline sweep + top telemetry lock-in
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

    // 2. Masked 3D Display Typography Reveal (VALM∃DLS / 3D ASSET / VALIDATOR.)
    let splitter = null;
    let paraSplitter = null;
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

    // 3. Single razor-sharp Acid-Lime calibration scanline sweeping once as 3D orb locks into focus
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

    // 4. Word-by-word lead paragraph with gentle optical focus-in
    const paraEl = heroParaRef.current;
    if (paraEl) {
      try {
        paraSplitter = splitText(paraEl, { words: true });
        if (paraSplitter?.words?.length) {
          animate(paraSplitter.words, {
            opacity: [0, 1],
            translateY: [20, 0],
            duration: 780,
            delay: stagger(28, { start: 460 }),
            ease: "outExpo",
          });
        }
      } catch {
        // Fallback cleanly
      }
    }

    // 5. Crisp staggered CTA elevation + corner reticle lock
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

    // 6. Bottom 4-column telemetry strip + subtle scroll-cue reveal
    if (heroBottomStripRef.current) {
      const stripCells = heroBottomStripRef.current.querySelectorAll("[data-hero-strip]");
      if (stripCells.length) {
        animate(stripCells, {
          opacity: [0, 1],
          translateY: [30, 0],
          duration: 980,
          delay: stagger(115, { start: 820 }),
          ease: "outExpo",
        });
      }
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
      try {
        paraSplitter?.revert?.();
      } catch {
        // Ignore cleanup mismatch
      }
    };
  }, []);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return undefined;

      // Always reset scroll progress to Stage 01 on mount/re-entry before creating ScrollTrigger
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

      const scrollSplitters = [];

      // 1-by-1 character reveal for Stage 02–05 section headings on scroll
      gsap.utils.toArray("[data-landing-chars]").forEach((el) => {
        try {
          const sp = splitText(el, { chars: true });
          if (!sp?.chars?.length) return;
          scrollSplitters.push(sp);
          gsap.set(sp.chars, { opacity: 0, y: 28 });
          ScrollTrigger.create({
            trigger: el,
            start: "top 88%",
            once: true,
            onEnter: () => {
              animate(sp.chars, {
                opacity: [0, 1],
                translateY: [28, 0],
                duration: 880,
                delay: stagger(32),
                ease: "outExpo",
              });
            },
          });
        } catch {
          // Safe fallback
        }
      });

      // 1-by-1 word reveal for Stage 02–05 lead descriptions on scroll
      gsap.utils.toArray("[data-landing-words]").forEach((el) => {
        try {
          const sp = splitText(el, { words: true });
          if (!sp?.words?.length) return;
          scrollSplitters.push(sp);
          gsap.set(sp.words, { opacity: 0, y: 18 });
          ScrollTrigger.create({
            trigger: el,
            start: "top 88%",
            once: true,
            onEnter: () => {
              animate(sp.words, {
                opacity: [0, 1],
                translateY: [18, 0],
                duration: 760,
                delay: stagger(34, { start: 180 }),
                ease: "outExpo",
              });
            },
          });
        } catch {
          // Safe fallback
        }
      });

      // Slower, deliberate architectural line sweeps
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

      // Slower single-block entrances (marquee, Acid-Lime banner, distribution bar)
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

      // Footer deliberate entrance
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

      // Deliberately paced staggered grid reveals so every card arrival is clearly visible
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

      // Slower animated numeric counters (04, 03, 05, 65)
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

      // Slower segmented distribution bar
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

      return () => {
        scrollProgressRef.current = 0;
        scrollSplitters.forEach((sp) => {
          try {
            sp?.revert?.();
          } catch {
            // Ignore cleanup mismatch
          }
        });
      };
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="relative text-(--ink-primary)">
      {/* 24K MeshSurfaceSampler Volumetric Stardust + Nebula Shatter Transitions + 360° 3D Starfield */}
      <ParticleMorphCanvas
        scrollProgressRef={scrollProgressRef}
        scrollContainerRef={containerRef}
      />

      <main className="relative z-10">
        {/* ================================================================
            STAGE 01 — SYMMETRICAL ARCHITECTURAL HERO
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between border-b border-(--border-soft) px-4 pb-8 pt-24 sm:px-8">
          {/* Top Symmetrical Telemetry Header with Opening Calibration Line */}
          <div
            ref={heroTopBarRef}
            className="relative mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3"
          >
            <span data-hero-top className="sm:text-left">
              SISTEM PAKAR VALIDASI 3D
            </span>
            <span data-hero-top className="font-bold text-(--accent-lime)">
              VALMEDLS {"//"} FC-65 ENGINE
            </span>
            <span data-hero-top className="sm:text-right">
              STAGE 01 / 05
            </span>
            <span
              ref={heroTopLineRef}
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-px left-0 right-0 h-px bg-[#c7ff2e] opacity-0"
            />
          </div>

          {/* Centered Symmetrical Display Core with Seamless Contrast Pocket & Micro Calibration Reticles */}
          <div
            ref={heroSubRef}
            className="landing-title-scrim relative mx-auto my-auto flex w-full max-w-4xl flex-col items-center overflow-hidden px-6 py-12 text-center"
          >
            {/* Subtle 10px Industrial Corner Reticles Framing the Hero Core */}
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

            {/* Single-pass Acid-Lime calibration scan beam during opening lock-in */}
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
              <span className="block tracking-[-0.01em] text-(--ink-primary)">
                VALM
                <span className="ml-[0.01em] mr-[-0.03em] inline-block text-[#c7ff2e] scale-[-1_1]">
                  E
                </span>
                DLS
              </span>
              <span className="text-stroke-editorial block">3D ASSET</span>
              <span className="block text-(--ink-primary)">
                VALIDATOR<span className="text-(--accent-lime)">.</span>
              </span>
            </h1>

            <p
              ref={heroParaRef}
              className="mt-7 max-w-2xl text-sm leading-relaxed text-[#c9d0d6] sm:text-base"
            >
              Validasi berbasis{" "}
              <strong className="font-semibold text-[#c7ff2e]">Forward Chaining</strong> untuk
              berkas{" "}
              <span className="font-mono font-semibold text-[#f7f7f1]">.glb</span>,{" "}
              <span className="font-mono font-semibold text-[#f7f7f1]">.fbx</span>, dan{" "}
              <span className="font-mono font-semibold text-[#f7f7f1]">.obj</span> sebelum diimpor
              antar <strong className="font-semibold text-[#f7f7f1]">Blender</strong>,{" "}
              <strong className="font-semibold text-[#f7f7f1]">Unreal Engine 5</strong>, dan{" "}
              <strong className="font-semibold text-[#f7f7f1]">Unity</strong> dengan 65 aturan pakar.
            </p>

            <div
              data-hero-stagger
              className="mt-9 grid w-full max-w-lg grid-cols-1 gap-3 text-shadow-none sm:grid-cols-2"
            >
              <Link
                href="/validate"
                className="btn-tactile btn-lime w-full px-6 py-4 font-display text-base font-extrabold uppercase tracking-[0.14em] text-shadow-none"
              >
                <span>Buka Workspace</span>
                <ButtonArrow size={19} />
              </Link>
              <Link
                href="/rules"
                className="btn-tactile btn-outline w-full bg-[#0a0a0a]/65 px-6 py-4 font-display text-base font-bold uppercase tracking-[0.14em] backdrop-blur-md text-shadow-none hover:bg-[#c7ff2e]/14"
              >
                <span>Inspeksi 65 Aturan</span>
              </Link>
            </div>
          </div>

          {/* Subtle Animated Scroll Cue Above Bottom Telemetry Strip */}
          <div
            ref={heroScrollCueRef}
            aria-hidden="true"
            className="mx-auto mb-4 flex flex-col items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.24em] text-[#6f7780]"
          >
            <span>SCROLL // EKSPLORASI 5 TAHAP</span>
            <span className="relative h-5 w-px overflow-hidden bg-[#c9d0d6]/25">
              <span className="animate-scroll-cue-drop absolute inset-x-0 top-0 h-2.5 bg-[#c7ff2e]" />
            </span>
          </div>

          {/* Bottom Symmetrical 4-Column Frosted Glass Strip */}
          <div
            ref={heroBottomStripRef}
            className="mx-auto grid w-full max-w-7xl grid-cols-2 border-l border-t border-(--border-soft) bg-[#0a0a0a]/55 font-mono text-[11px] backdrop-blur-md sm:grid-cols-4"
          >
            {[
              ["04 RUTE", "Blender ↔ UE5 / Unity"],
              ["03 FORMAT", ".GLB · .FBX · .OBJ"],
              ["05 DOMAIN", "Geometri s/d Rigging"],
              ["65 ATURAN", "Forward Chaining"],
            ].map(([k, v]) => (
              <div
                key={k}
                data-hero-strip
                className="arch-cell border-b border-r border-(--border-soft) px-4 py-3 text-center"
              >
                <span className="block font-bold text-(--ink-primary)">{k}</span>
                <span className="mt-0.5 block text-[10px] text-(--ink-muted)">{v}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================
            STAGE 02 — SYMMETRICAL 2×2 ARCHITECTURAL MATRIX (4 RUTE BOLAK-BALIK)
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between border-b border-(--border-soft) px-4 pb-20 pt-24 sm:px-8">
          {/* Top Symmetrical Telemetry Header */}
          <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
            <span className="sm:text-left">PIPELINE LINTAS-SOFTWARE</span>
            <span className="font-bold text-[#c7ff2e]">BLENDER ↔ UE5 · BLENDER ↔ UNITY</span>
            <span className="sm:text-right">STAGE 02 / 05</span>
          </div>

          <div className="mx-auto my-auto w-full max-w-7xl pt-10">
            {/* Centered Symmetrical Header */}
            <div className="arch-stagger-group landing-title-scrim mx-auto mb-12 max-w-5xl px-6 py-6 text-center">
              <p className="arch-stagger-item font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
                STAGE 02 / 05 {"//"} PIPELINE LINTAS-SOFTWARE
              </p>
              <h2
                data-landing-chars
                className="font-display mt-3 text-[clamp(2.4rem,6vw,4.8rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]"
              >
                <span className="text-(--ink-primary)">EMPAT RUTE </span>
                <span className="text-stroke-editorial whitespace-nowrap">BOLAK-BALIK</span>
              </h2>
              <p
                data-landing-words
                className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-(--ink-secondary)"
              >
                Setiap rute menyimpan konvensi skala, sumbu atas, handedness, dan saluran hijau
                normal map agar deteksi anomali tepat sasaran di kedua arah.
              </p>
              <div className="arch-line-draw mx-auto mt-6 h-px w-40 bg-(--accent-lime)" />
            </div>

            {/* Perfectly Symmetrical 2×2 Frosted Glass Dossier Matrix */}
            <div className="dossier-frame arch-stagger-group grid grid-cols-1 divide-y divide-[#c9d0d6]/16 bg-[#0a0a0a]/58 backdrop-blur-md md:grid-cols-2 md:divide-y-0">
              {SOFTWARE_PROFILES.map((profile, idx) => (
                <Link
                  key={profile.code}
                  href="/validate"
                  className="arch-cell arch-stagger-item group flex h-full flex-col justify-between border-b border-r border-[#c9d0d6]/14 p-6 sm:p-8"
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
                      <span>{profile.name.replace("->", "→")}</span>
                      <ButtonArrow
                        size={20}
                        className="transition-transform duration-200 group-hover:translate-x-1.5"
                      />
                    </h3>
                  </div>

                  {/* Symmetrical 4-Column Equal Inner Spec Bar */}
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

        {/* ================================================================
            STAGE 03 — MARQUEE + PERFECTLY SYMMETRICAL 4-COL CAKUPAN SISTEM
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between border-b border-(--border-soft) pb-20 pt-24">
          {/* Top Symmetrical Telemetry Header */}
          <div className="px-4 sm:px-8">
            <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
              <span className="sm:text-left">ARSITEKTUR CAKUPAN</span>
              <span className="font-bold text-[#c7ff2e]">04 RUTE · 03 FORMAT · 65 ATURAN</span>
              <span className="sm:text-right">STAGE 03 / 05</span>
            </div>
          </div>

          {/* Thin Kinetic Horizontal Marquee */}
          <div
            aria-label="Ringkasan Cakupan VALMEDLS"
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
                            ? "px-6 font-bold text-(--ink-primary)"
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
                STAGE 03 / 05 {"//"} ARSITEKTUR CAKUPAN
              </p>
              <h2
                data-landing-chars
                className="font-display mt-3 text-[clamp(2.4rem,6vw,4.8rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]"
              >
                <span className="text-(--ink-primary)">SPESIFIKASI </span>
                <span className="text-stroke-editorial">TERKUNCI</span>
              </h2>
              <div className="arch-line-draw mx-auto mt-5 h-px w-40 bg-(--accent-lime)" />
            </div>

            {/* Perfectly Symmetrical Equal-Height 4-Column Frosted Glass Grid */}
            <div className="dossier-frame arch-stagger-group grid grid-cols-1 bg-[#0a0a0a]/56 backdrop-blur-md sm:grid-cols-2 lg:grid-cols-4">
              {SCOPE_COLUMNS.map((col) => (
                <article
                  key={col.idx}
                  className="arch-cell arch-stagger-item flex h-full flex-col justify-between border-b border-r border-(--border-soft) p-6 sm:p-7"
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
                        className="count-up-num font-mono text-5xl font-bold tracking-tight text-(--ink-primary) sm:text-6xl"
                        data-target={col.target}
                        data-pad={col.pad ? "true" : "false"}
                      >
                        {col.pad ? String(col.target).padStart(2, "0") : col.target}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-(--ink-primary)">
                      {col.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-(--ink-secondary)">
                      {col.desc}
                    </p>
                  </div>

                  {/* Identical 3-Tag Footer Strip so every column bottom aligns symmetrically */}
                  <div className="mt-7 flex flex-col gap-1.5 border-t border-(--border-soft) pt-4 font-mono text-[10px] uppercase tracking-wider">
                    {col.tags.map((tag) => (
                      <span
                        key={tag}
                        className="border border-(--border-soft) bg-(--surface-1) px-2.5 py-1 text-center text-(--ink-secondary)"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>

            {/* Symmetrical Full-Width Distribution Bar */}
            <div className="arch-reveal-single border-x border-b border-(--border-soft) bg-[#0a0a0a]/58 p-5 backdrop-blur-md">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-(--ink-secondary)">
                <span>DISTRIBUSI 65 ATURAN PRODUKSI</span>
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

        {/* ================================================================
            STAGE 04 — SYMMETRICAL ENGINE MATRIX (ACID-LIME BANNER + 4 EQUAL CARDS)
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between border-b border-(--border-soft) px-4 pb-20 pt-24 sm:px-8">
          {/* Top Symmetrical Telemetry Header */}
          <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
            <span className="sm:text-left">MESIN PAKAR TRANSPARAN</span>
            <span className="font-bold text-[#c7ff2e]">MATCH · RESOLVE · ACT</span>
            <span className="sm:text-right">STAGE 04 / 05</span>
          </div>

          <div className="mx-auto my-auto w-full max-w-7xl pt-10">
            <div className="arch-stagger-group landing-title-scrim mx-auto mb-12 max-w-5xl px-6 py-5 text-center">
              <p className="arch-stagger-item font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
                STAGE 04 / 05 {"//"} MESIN PAKAR TRANSPARAN
              </p>
              <h2
                data-landing-chars
                className="font-display mt-3 text-[clamp(2.4rem,6vw,4.8rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em]"
              >
                <span className="text-(--ink-primary)">PENALARAN </span>
                <span className="text-stroke-editorial">FORWARD CHAINING</span>
              </h2>
              <div className="arch-line-draw mx-auto mt-5 h-px w-40 bg-[#c7ff2e]" />
            </div>

            {/* Unified Synthetic Logistics Dossier Frame: Acid-Lime Feature Banner + 4 Equal Cards */}
            <div className="dossier-frame">
              <div className="arch-reveal-single grid grid-cols-1 items-center gap-6 border-b border-[#0a0a0a] bg-[#c7ff2e] p-6 text-[#0a0a0a] sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="flex items-center gap-3 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a0a0a]/80">
                    <span>VALMEDLS EXPLANATION FACILITY · ZERO BLACK BOX</span>
                  </div>
                  <h3 className="font-display mt-2 text-3xl font-extrabold uppercase leading-[0.95] tracking-[0.01em] sm:text-4xl">
                    Setiap Keputusan PASS, WARNING, &amp; FAIL Terlacak Hingga Akar Fakta.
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
                    <span>Coba Demo Validasi</span>
                    <ButtonArrow size={17} />
                  </Link>
                </div>
              </div>

              {/* Perfectly Symmetrical 4-Column Equal-Height Frosted Glass Dossier Matrix */}
              <div className="arch-stagger-group grid grid-cols-1 divide-y divide-[#c9d0d6]/16 bg-[#0a0a0a]/62 backdrop-blur-md sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                {ENGINE_CARDS.map((card) => (
                  <article
                    key={card.idx}
                    className="arch-cell arch-stagger-item flex h-full flex-col justify-between p-6"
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

        {/* ================================================================
            STAGE 05 — SYMMETRICAL FINALE & ALIGNED 3-COLUMN FOOTER
           ================================================================ */}
        <section className="flex min-h-screen flex-col justify-between px-4 pb-10 pt-24 sm:px-8">
          {/* Top Symmetrical Telemetry Header */}
          <div className="arch-reveal-single mx-auto grid w-full max-w-7xl grid-cols-1 gap-2 border-b border-(--border-soft) pb-4 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-secondary) sm:grid-cols-3">
            <span className="sm:text-left">SIAP PRODUKSI ENGINE</span>
            <span className="font-bold text-[#c7ff2e]">VALMEDLS {"//"} PRA-VALIDASI 3D</span>
            <span className="sm:text-right">STAGE 05 / 05</span>
          </div>

          <div className="arch-stagger-group landing-title-scrim mx-auto my-auto flex w-full max-w-4xl flex-col items-center px-6 py-10 text-center">
            <p className="arch-stagger-item mb-4 font-mono text-xs font-bold uppercase tracking-[0.22em] text-(--accent-lime)">
              STAGE 05 / 05 {"//"} SIAP PRODUKSI ENGINE
            </p>
            <h2
              data-landing-chars
              className="font-display text-[clamp(2.8rem,7.4vw,6.2rem)] font-extrabold uppercase leading-[0.88] tracking-[-0.01em]"
            >
              <span className="block text-[#f7f7f1]">VALIDASI</span>
              <span className="text-stroke-editorial block">FORWARD CHAINING</span>
              <span className="block text-[#f7f7f1]">
                SEBELUM IMPOR<span className="text-[#c7ff2e]">.</span>
              </span>
            </h2>
            <p
              data-landing-words
              className="mt-6 max-w-2xl text-sm leading-relaxed text-[#c9d0d6] sm:text-base"
            >
              Masuk ke workspace teknis <strong className="text-[#f7f7f1]">VALMEDLS</strong> untuk
              mengunggah berkas 3D, menyorot cacat geometri di Three.js, membaca ringkasan 1
              paragraf &amp; langkah perbaikan terurut, serta mengekspor laporan JSON atau PDF.
            </p>

            <div className="arch-stagger-item mt-10 grid w-full max-w-3xl grid-cols-1 gap-3 text-shadow-none sm:grid-cols-3">
              <Link
                href="/validate"
                className="btn-tactile btn-lime w-full px-5 py-4 font-display text-base font-extrabold uppercase tracking-[0.14em] text-shadow-none"
              >
                <span>Masuk Workspace</span>
                <ButtonArrow size={19} />
              </Link>
              <Link
                href="/history"
                className="btn-tactile btn-outline w-full bg-[#0a0a0a]/65 px-5 py-4 font-display text-base font-bold uppercase tracking-[0.14em] backdrop-blur-md text-shadow-none hover:bg-[#c7ff2e]/14"
              >
                <span>Riwayat Sesi</span>
              </Link>
              <Link
                href="/rules"
                className="btn-tactile btn-outline w-full bg-[#0a0a0a]/65 px-5 py-4 font-display text-base font-bold uppercase tracking-[0.14em] backdrop-blur-md text-shadow-none hover:bg-[#c7ff2e]/14"
              >
                <span>Inspeksi 65 Aturan</span>
              </Link>
            </div>
          </div>

          <footer className="arch-reveal-footer mx-auto mt-14 grid w-full max-w-7xl grid-cols-1 items-center gap-4 border-t border-(--border-soft) bg-[#0a0a0a]/55 px-4 py-5 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-muted) backdrop-blur-md sm:grid-cols-3">
            <span className="font-bold text-(--ink-primary) sm:text-left">
              <ValmedlsWordmark mirrorMarginClass="mr-[0.14em]" /> · 3D ASSET VALIDATOR
            </span>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <Link href="/validate" className="hover:text-(--accent-lime)">
                Validasi
              </Link>
              <Link href="/history" className="hover:text-(--accent-lime)">
                Riwayat
              </Link>
              <Link href="/rules" className="hover:text-(--accent-lime)">
                Inspeksi 65 Aturan
              </Link>
            </div>
            <div className="flex items-center justify-center gap-4 sm:justify-end">
              <span>4 RUTE · 65 ATURAN</span>
              <Link
                href="/admin/rules"
                title="Akses Khusus Admin Basis Aturan"
                className="inline-flex items-center gap-1.5 border border-[#c9d0d6]/25 bg-[#111214]/80 px-2.5 py-1 text-[10px] font-bold text-[#c9d0d6] hover:border-[#c7ff2e] hover:text-[#c7ff2e]"
              >
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect x="3" y="7" width="10" height="7" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.6" />
                </svg>
                <span>Admin</span>
              </Link>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
