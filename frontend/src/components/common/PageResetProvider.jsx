"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLenisControl } from "./SmoothScrollProvider";

const PageResetContext = createContext({
  resetCount: 0,
  triggerPageReset: () => {},
});

export function usePageReset() {
  return useContext(PageResetContext);
}

export default function PageResetProvider({ children }) {
  const { startLenis, scrollTo } = useLenisControl();
  const [resetCount, setResetCount] = useState(0);
  const timersRef = useRef([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const forceTop = useCallback(() => {
    startLenis();
    scrollTo(0, { immediate: true, force: true });
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    try {
      ScrollTrigger.update();
    } catch {
      // Ignore if ScrollTrigger not initialized yet
    }
  }, [startLenis, scrollTo]);

  const triggerPageReset = useCallback(() => {
    clearTimers();
    forceTop();
    setResetCount((prev) => prev + 1);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        forceTop();
        try {
          ScrollTrigger.refresh(true);
        } catch {
          // Safe fallback
        }
      });
      const t1 = setTimeout(() => {
        forceTop();
        try {
          ScrollTrigger.refresh(true);
        } catch {
          // Safe fallback
        }
      }, 110);
      timersRef.current.push(t1);
    }
  }, [clearTimers, forceTop]);

  const ctxValue = useMemo(
    () => ({ resetCount, triggerPageReset }),
    [resetCount, triggerPageReset]
  );

  return <PageResetContext.Provider value={ctxValue}>{children}</PageResetContext.Provider>;
}

export function PageResetContainer({ children }) {
  const { resetCount } = usePageReset();
  return (
    <div key={resetCount} className="min-h-screen">
      {children}
    </div>
  );
}
