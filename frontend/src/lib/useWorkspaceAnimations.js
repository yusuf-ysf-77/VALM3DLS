"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, splitText, stagger } from "animejs";

gsap.registerPlugin(ScrollTrigger);

/**
 * Shared Slow Scroll-Reveal + Selective Slow 1-by-1 Masthead Title Reveal Hook
 * - [data-scroll-reveal]: deliberate smooth block reveal on scroll (1.15s–1.25s).
 * - [data-text-slow-chars]: deliberate slow 1-by-1 character reveal ONLY on hero/masthead H1 titles.
 *   Never reverts onComplete (prevents font kerning snap after animation finishes); pass langKey +
 *   key={lang} on the H1 element so switching ID | EN swaps the heading node cleanly.
 * - [data-text-chars] & [data-text-words]: unified whole-heading reveal.
 * - [data-scroll-stagger]: deliberate staggered card/step group reveals on scroll.
 */
export function useWorkspaceAnimations(containerRef, depsKey = "default", langKey = "") {
  // Effect 1: Page blocks, sub-headings & staggered groups (never re-runs on language toggle)
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const triggers = [];

    const blocks = Array.from(root.querySelectorAll("[data-scroll-reveal]"));
    blocks.forEach((block, idx) => {
      const rect = block.getBoundingClientRect();
      const inInitialViewport = rect.top < window.innerHeight * 0.92;

      if (inInitialViewport) {
        gsap.fromTo(
          block,
          { opacity: 0, y: 32 },
          {
            opacity: 1,
            y: 0,
            duration: 1.15,
            delay: Math.min(idx * 0.14, 0.56),
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(block, { opacity: 0, y: 40 });
        const tween = gsap.to(block, {
          opacity: 1,
          y: 0,
          duration: 1.22,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: block,
            start: "top 90%",
            once: true,
          },
        });
        if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
      }
    });

    const headingEls = Array.from(root.querySelectorAll("[data-text-chars], [data-text-words]"));
    headingEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        gsap.fromTo(
          el,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.95,
            delay: 0.12,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(el, { opacity: 0, y: 24 });
        const tween = gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 1.0,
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
    groups.forEach((group) => {
      const items = Array.from(group.querySelectorAll("[data-scroll-item]"));
      if (!items.length) return;

      const rect = group.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 1.1,
            stagger: 0.14,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      } else {
        gsap.set(items, { opacity: 0, y: 36 });
        const tween = gsap.to(items, {
          opacity: 1,
          y: 0,
          duration: 1.15,
          stagger: 0.14,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: group,
            start: "top 88%",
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
  }, [containerRef, depsKey]);

  // Effect 2: 1-by-1 character reveal (never reverts onComplete — zero kerning jump!)
  useEffect(() => {
    const root = containerRef?.current;
    if (!root || typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const triggers = [];
    const splitters = [];

    const slowCharEls = Array.from(root.querySelectorAll("[data-text-slow-chars]"));
    slowCharEls.forEach((el) => {
      try {
        const sp = splitText(el, { chars: true });
        if (!sp?.chars?.length) return;
        splitters.push(sp);
        gsap.set(sp.chars, { opacity: 0, y: 24 });

        const runSlowChars = () => {
          animate(sp.chars, {
            opacity: [0, 1],
            translateY: [24, 0],
            duration: 920,
            delay: stagger(44, { start: 140 }),
            ease: "outExpo",
          });
        };

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) {
          runSlowChars();
        } else {
          const st = ScrollTrigger.create({
            trigger: el,
            start: "top 90%",
            once: true,
            onEnter: runSlowChars,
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
  }, [containerRef, depsKey, langKey]);
}
