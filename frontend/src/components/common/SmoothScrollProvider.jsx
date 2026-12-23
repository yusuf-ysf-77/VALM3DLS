"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const LenisContext = createContext({
  stopLenis: () => {},
  startLenis: () => {},
  scrollTo: () => {},
});

export function useLenisControl() {
  return useContext(LenisContext);
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function exitAnyFullscreen() {
  if (typeof document === "undefined") return;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (fsEl) {
    (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
  }
}

function recoverLenisInstance(lenis) {
  if (!lenis) return;
  lenis.unlock();
  lenis.start();
  lenis.resize();
}

function ScrollRouteReset({ lenisRef }) {
  const pathname = usePathname();

  useIsomorphicLayoutEffect(() => {
    exitAnyFullscreen();
    if (lenisRef.current) {
      recoverLenisInstance(lenisRef.current);
      lenisRef.current.scrollTo(0, { immediate: true, force: true });
    }
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    ScrollTrigger.update();

    let rafId = 0;
    if (typeof window !== "undefined") {
      rafId = window.requestAnimationFrame(() => {
        if (lenisRef.current) {
          recoverLenisInstance(lenisRef.current);
          lenisRef.current.scrollTo(0, { immediate: true, force: true });
        }
        window.scrollTo(0, 0);
        ScrollTrigger.refresh(true);
      });
    }

    const timer1 = setTimeout(() => {
      if (lenisRef.current) recoverLenisInstance(lenisRef.current);
      ScrollTrigger.refresh(true);
    }, 100);

    const timer2 = setTimeout(() => {
      if (lenisRef.current) recoverLenisInstance(lenisRef.current);
      ScrollTrigger.update();
    }, 280);

    return () => {
      if (rafId && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafId);
      }
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [pathname, lenisRef]);

  return null;
}

export default function SmoothScrollProvider({ children }) {
  const lenisRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      return undefined;
    }

    const lenis = new Lenis({
      autoRaf: false,
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      // Always read live scrollHeight - clientHeight so fullscreen transitions & SPA route changes
      // can NEVER trap Lenis with a stale dimensions.limit.y === 0 scroll freeze.
      naiveDimensions: true,
      stopInertiaOnNavigate: true,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    let destroyed = false;
    const recoveryTimers = new Set();
    const recoveryRafs = new Set();
    const scheduleRecovery = () => {
      if (destroyed) return;
      recoverLenisInstance(lenis);
      ScrollTrigger.update();

      const rafId = window.requestAnimationFrame(() => {
        recoveryRafs.delete(rafId);
        if (destroyed) return;
        recoverLenisInstance(lenis);
        ScrollTrigger.update();
      });
      recoveryRafs.add(rafId);

      const t1 = window.setTimeout(() => {
        recoveryTimers.delete(t1);
        if (destroyed) return;
        recoverLenisInstance(lenis);
        ScrollTrigger.update();
      }, 150);
      const t2 = window.setTimeout(() => {
        recoveryTimers.delete(t2);
        if (destroyed) return;
        recoverLenisInstance(lenis);
        ScrollTrigger.refresh();
      }, 360);
      recoveryTimers.add(t1);
      recoveryTimers.add(t2);
    };

    const onFullscreenChange = () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) {
        scheduleRecovery();
      }
    };

    const onPopState = () => {
      exitAnyFullscreen();
      scheduleRecovery();
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    window.addEventListener("popstate", onPopState);

    return () => {
      destroyed = true;
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
      window.removeEventListener("popstate", onPopState);
      for (const rafId of recoveryRafs) {
        window.cancelAnimationFrame(rafId);
      }
      recoveryRafs.clear();
      for (const id of recoveryTimers) {
        window.clearTimeout(id);
      }
      recoveryTimers.clear();
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const stopLenis = useCallback(() => {
    lenisRef.current?.stop();
  }, []);

  const startLenis = useCallback(() => {
    recoverLenisInstance(lenisRef.current);
  }, []);

  const scrollTo = useCallback((target, options = {}) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, options);
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: typeof target === "number" ? target : 0, behavior: "auto" });
    }
  }, []);

  return (
    <LenisContext.Provider value={{ stopLenis, startLenis, scrollTo }}>
      <Suspense fallback={null}>
        <ScrollRouteReset lenisRef={lenisRef} />
      </Suspense>
      {children}
    </LenisContext.Provider>
  );
}
