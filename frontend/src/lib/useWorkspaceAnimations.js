"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, splitText, stagger } from "animejs";

gsap.registerPlugin(ScrollTrigger);

/**
 * Adaptive timing for 1-by-1 character reveal on large display titles:
 * - Short bold titles (<= 20 chars): deliberate cinematic pace
 * - Medium titles (21–36 chars): brisk readable cadence
 * - Longer large titles (37–78 chars): accelerated so total reveal finishes smoothly (~0.75–0.95s)
 * - Very long text (> 78 chars): skips char-by-char split and uses a clean block fade
 */
export function getAdaptiveCharRevealConfig(charCount) {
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
 * Collects elements matching `selector` that are OWNED by `root`.
 * Elements living inside a nested `[data-anim-scope]` sub-root (driven by its own hook instance)
 * are skipped so parent + child hooks never double-animate or double-split the same node.
 */
function queryOwned(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter((el) => {
    const owner = el.parentElement?.closest("[data-anim-scope]");
    return !owner || owner === root || !root.contains(owner);
  });
}

/**
 * Shared 1-by-1 Entrance Choreography Hook (Web User):
 * - Waits cleanly behind the Loading Popup whenever `isReady === false`; plays immediately when `isReady === true`.
 * - [data-scroll-reveal]: outer dossier frames & sections 1-by-1
 * - [data-scroll-stagger] > [data-scroll-item]: primary cards/panels 1-by-1 (scope-safe)
 * - [data-inner-stagger] > [data-inner-item]: nested boxes INSIDE cards/frames 1-by-1
 * - [data-bar-reveal]: left-to-right progress/distribution bar sweep
 * - [data-text-slow-chars] & [data-text-chars]: adaptive-speed 1-by-1 character reveal for BIG titles ONLY
 * - [data-text-words]: smooth unified reveal for secondary lead copy (never char-split)
 */
export function useWorkspaceAnimations(
  containerRef,
  depsKey = "default",
  langKey = "",
  isReady = true
) {
  // Effect 1: Outer frames, card grids, nested inner boxes, bars & word blocks
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    if (!isReady) {
      const pendingEls = queryOwned(
        root,
        "[data-scroll-reveal], [data-text-words], [data-scroll-item], [data-inner-item]"
      );
      if (pendingEls.length) {
        gsap.set(pendingEls, { opacity: 0 });
      }
      const pendingBars = queryOwned(root, "[data-bar-reveal]");
      if (pendingBars.length) {
        gsap.set(pendingBars, { scaleX: 0 });
      }
      return undefined;
    }

    const triggers = [];

    // 1. Outer dossier blocks 1-by-1
    const blocks = queryOwned(root, "[data-scroll-reveal]");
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

    // 2. Unified word/lead copy reveal (no char split on small/long text)
    const wordEls = queryOwned(root, "[data-text-words]");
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

    // 3. Primary card/panel stagger groups 1-by-1 (scope-safe so nested staggers never collide)
    const groups = queryOwned(root, "[data-scroll-stagger]");
    groups.forEach((group, groupIdx) => {
      const items = Array.from(group.querySelectorAll("[data-scroll-item]")).filter(
        (el) => el.closest("[data-scroll-stagger]") === group
      );
      if (!items.length) return;

      const rect = group.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.93) {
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

    // 4. Nested inner boxes INSIDE cards/frames 1-by-1
    const innerGroups = queryOwned(root, "[data-inner-stagger]");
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

    // 5. Telemetry / distribution bars
    const bars = queryOwned(root, "[data-bar-reveal]");
    bars.forEach((bar) => {
      const rect = bar.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        gsap.fromTo(
          bar,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.95,
            delay: 0.24,
            ease: "power3.out",
            transformOrigin: "left center",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(bar, { scaleX: 0 });
        const tween = gsap.to(bar, {
          scaleX: 1,
          duration: 1.0,
          ease: "power3.out",
          transformOrigin: "left center",
          clearProps: "transform",
          scrollTrigger: {
            trigger: bar,
            start: "top 94%",
            once: true,
          },
        });
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      }
    });

    ScrollTrigger.refresh();

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, [containerRef, depsKey, isReady]);

  // Effect 2: Adaptive-speed 1-by-1 character reveal for BIG headings ONLY ([data-text-slow-chars], [data-text-chars])
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const charEls = queryOwned(root, "[data-text-slow-chars], [data-text-chars]");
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
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) {
          gsap.fromTo(
            el,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.65, ease: "power3.out", clearProps: "transform" }
          );
        } else {
          gsap.set(el, { opacity: 0, y: 20 });
          const tw = gsap.to(el, {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: { trigger: el, start: "top 91%", once: true },
          });
          if (tw.scrollTrigger) triggers.push(tw.scrollTrigger);
        }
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
  }, [containerRef, depsKey, langKey, isReady]);
}
