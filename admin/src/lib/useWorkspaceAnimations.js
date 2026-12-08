"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, splitText, stagger } from "animejs";

gsap.registerPlugin(ScrollTrigger);

/**
 * Adaptive timing for 1-by-1 character reveal on large display titles:
 * - Short bold titles (<= 20 chars): deliberate pace
 * - Medium titles (21–36 chars): brisk cadence
 * - Longer large titles (37–78 chars): accelerated so total reveal completes cleanly (~0.75–0.95s)
 */
function getAdaptiveCharRevealConfig(charCount) {
  if (charCount > 78) {
    return { split: false };
  }
  if (charCount <= 20) {
    return { split: true, stepMs: 36, duration: 760, startDelay: 90 };
  }
  if (charCount <= 36) {
    return { split: true, stepMs: 20, duration: 600, startDelay: 70 };
  }
  return {
    split: true,
    stepMs: Math.max(8, Math.round(440 / charCount)),
    duration: 480,
    startDelay: 50,
  };
}

/**
 * VALMEDLS Admin 1-by-1 Entrance Choreography (Aligned with Web User):
 * - Waits behind the Loading Popup when `isReady === false`; plays immediately when `isReady === true`.
 * - [data-scroll-reveal]: outer dossier sections 1-by-1
 * - [data-scroll-stagger] > [data-scroll-item]: main cards/panels 1-by-1
 * - [data-inner-stagger] > [data-inner-item]: nested sub-boxes INSIDE panels/cards 1-by-1
 * - [data-bar-reveal]: left-to-right telemetry bar sweep
 * - [data-text-slow-chars] & [data-text-chars]: adaptive-speed 1-by-1 char reveal for BIG titles ONLY
 */
export function useWorkspaceAnimations(
  containerRef,
  depsKey = "admin",
  titleKey = "",
  isReady = true
) {
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    if (!isReady) {
      const pendingEls = root.querySelectorAll(
        "[data-scroll-reveal], [data-text-words], [data-scroll-item], [data-inner-item]"
      );
      if (pendingEls.length) {
        gsap.set(pendingEls, { opacity: 0 });
      }
      const pendingBars = root.querySelectorAll("[data-bar-reveal]");
      if (pendingBars.length) {
        gsap.set(pendingBars, { scaleX: 0 });
      }
      return undefined;
    }

    const triggers = [];

    const blocks = Array.from(root.querySelectorAll("[data-scroll-reveal]"));
    blocks.forEach((block, idx) => {
      const rect = block.getBoundingClientRect();
      const inInitialViewport = rect.top < window.innerHeight * 0.92;

      if (inInitialViewport) {
        gsap.fromTo(
          block,
          { opacity: 0, y: 26 },
          {
            opacity: 1,
            y: 0,
            duration: 0.85,
            delay: Math.min(idx * 0.11, 0.44),
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(block, { opacity: 0, y: 34 });
        const tween = gsap.to(block, {
          opacity: 1,
          y: 0,
          duration: 0.92,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: block,
            start: "top 91%",
            once: true,
          },
        });
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      }
    });

    const wordEls = Array.from(root.querySelectorAll("[data-text-words]"));
    wordEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        gsap.fromTo(
          el,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.78,
            delay: 0.12,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(el, { opacity: 0, y: 20 });
        const tween = gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 0.82,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 90%",
            once: true,
          },
        });
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      }
    });

    const groups = Array.from(root.querySelectorAll("[data-scroll-stagger]"));
    groups.forEach((group, groupIdx) => {
      const items = Array.from(group.querySelectorAll("[data-scroll-item]")).filter(
        (el) => el.closest("[data-scroll-stagger]") === group
      );
      if (!items.length) return;

      const rect = group.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.94) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 22, scale: 0.985 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.78,
            delay: Math.min(groupIdx * 0.08, 0.28),
            stagger: 0.085,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(items, { opacity: 0, y: 28, scale: 0.985 });
        const tween = gsap.to(items, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.84,
          stagger: 0.095,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: group,
            start: "top 90%",
            once: true,
          },
        });
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      }
    });

    const innerGroups = Array.from(root.querySelectorAll("[data-inner-stagger]"));
    innerGroups.forEach((group) => {
      const items = Array.from(group.querySelectorAll("[data-inner-item]")).filter(
        (el) => el.closest("[data-inner-stagger]") === group
      );
      if (!items.length) return;

      const rect = group.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 14, scale: 0.98 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.62,
            delay: 0.16,
            stagger: 0.055,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(items, { opacity: 0, y: 18, scale: 0.98 });
        const tween = gsap.to(items, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.66,
          delay: 0.1,
          stagger: 0.055,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: group,
            start: "top 92%",
            once: true,
          },
        });
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      }
    });

    const bars = Array.from(root.querySelectorAll("[data-bar-reveal]"));
    if (bars.length) {
      gsap.fromTo(
        bars,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.95,
          stagger: 0.08,
          delay: 0.24,
          ease: "power3.out",
          transformOrigin: "left center",
          clearProps: "transform",
        }
      );
    }

    ScrollTrigger.refresh();

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, [containerRef, depsKey, isReady]);

  // Adaptive-speed 1-by-1 character reveal for BIG headings ONLY
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const charEls = Array.from(root.querySelectorAll("[data-text-slow-chars], [data-text-chars]"));
    if (!isReady) {
      if (charEls.length) {
        gsap.set(charEls, { opacity: 0 });
      }
      return undefined;
    }

    if (charEls.length) {
      gsap.set(charEls, { opacity: 1 });
    }

    const triggers = [];
    const splitters = [];

    charEls.forEach((el) => {
      const textLen = (el.textContent || "").trim().length;
      const cfg = getAdaptiveCharRevealConfig(textLen);

      if (!cfg.split) {
        gsap.fromTo(
          el,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.65, ease: "power3.out", clearProps: "transform" }
        );
        return;
      }

      try {
        const sp = splitText(el, { chars: true });
        if (!sp?.chars?.length) return;
        splitters.push(sp);
        const liveCfg = getAdaptiveCharRevealConfig(sp.chars.length);
        gsap.set(sp.chars, { opacity: 0, y: 22 });

        const runChars = () => {
          animate(sp.chars, {
            opacity: [0, 1],
            translateY: [22, 0],
            duration: liveCfg.duration,
            delay: stagger(liveCfg.stepMs, { start: liveCfg.startDelay }),
            ease: "outExpo",
          });
        };

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) {
          runChars();
        } else {
          const st = ScrollTrigger.create({
            trigger: el,
            start: "top 91%",
            once: true,
            onEnter: runChars,
          });
          triggers.push(st);
        }
      } catch {
        // Safe fallback
      }
    });

    return () => {
      triggers.forEach((t) => t.kill());
      splitters.forEach((s) => {
        try {
          s?.revert?.();
        } catch {
          // Ignore cleanup mismatch
        }
      });
    };
  }, [containerRef, depsKey, titleKey, isReady]);
}
