"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const LoadingPopupContext = createContext({
  showLoading: () => {},
  hideLoading: () => {},
  isTaskActive: () => false,
  isAnyLoading: false,
});

const subscribeNoop = () => () => {};
const getClientTrue = () => true;
const getServerFalse = () => false;

const MIN_VISIBLE_MS = 320;

export function useLoadingPopup() {
  return useContext(LoadingPopupContext);
}

/**
 * Declarative hook: automatically activates the global VALMEDLS Loading Popup
 * whenever `isActive` is true, and cleans up safely on finish or unmount.
 */
export function useTrackLoading(id, isActive, title = "", subtitle = "") {
  const { showLoading, hideLoading } = useLoadingPopup();

  useEffect(() => {
    if (!id) return undefined;
    if (isActive) {
      showLoading(id, { title, subtitle });
    } else {
      hideLoading(id);
    }
    return () => {
      hideLoading(id);
    };
  }, [id, isActive, title, subtitle, showLoading, hideLoading]);
}

export default function LoadingPopupProvider({ children }) {
  const { t } = useLanguage();
  const isClient = useSyncExternalStore(subscribeNoop, getClientTrue, getServerFalse);
  const [tasks, setTasks] = useState([]);
  const [lastDisplay, setLastDisplay] = useState({
    title: "",
    subtitle: "",
  });

  const shownAtRef = useRef(new Map());
  const hideTimersRef = useRef(new Map());

  const showLoading = useCallback((id, meta = {}) => {
    if (!id) return;
    const pendingTimer = hideTimersRef.current.get(id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      hideTimersRef.current.delete(id);
    }

    if (!shownAtRef.current.has(id)) {
      shownAtRef.current.set(id, typeof performance !== "undefined" ? performance.now() : Date.now());
    }

    const nextEntry = {
      id,
      title: meta.title || "",
      subtitle: meta.subtitle || "",
    };

    setLastDisplay({
      title: nextEntry.title,
      subtitle: nextEntry.subtitle,
    });

    setTasks((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextEntry;
        return copy;
      }
      return [...prev, nextEntry];
    });
  }, []);

  const hideLoading = useCallback((id) => {
    if (!id) return;
    const existingTimer = hideTimersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      hideTimersRef.current.delete(id);
    }

    const startedAt = shownAtRef.current.get(id);
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const elapsed = startedAt ? now - startedAt : MIN_VISIBLE_MS;
    const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);

    const removeNow = () => {
      shownAtRef.current.delete(id);
      hideTimersRef.current.delete(id);
      setTasks((prev) => prev.filter((item) => item.id !== id));
    };

    if (remaining > 16) {
      const timer = setTimeout(removeNow, remaining);
      hideTimersRef.current.set(id, timer);
    } else {
      removeNow();
    }
  }, []);

  useEffect(() => {
    const timersMap = hideTimersRef.current;
    return () => {
      for (const timer of timersMap.values()) {
        clearTimeout(timer);
      }
      timersMap.clear();
    };
  }, []);

  const isAnyLoading = tasks.length > 0;
  const activeTask = tasks[tasks.length - 1] || null;
  const titleText = activeTask?.title || lastDisplay.title || t.loading.defaultTitle;
  const subText = activeTask?.subtitle || lastDisplay.subtitle || t.loading.defaultSub;

  const isTaskActive = useCallback(
    (id) => tasks.some((item) => item.id === id),
    [tasks]
  );

  const ctxValue = useMemo(
    () => ({ showLoading, hideLoading, isTaskActive, isAnyLoading }),
    [showLoading, hideLoading, isTaskActive, isAnyLoading]
  );

  return (
    <LoadingPopupContext.Provider value={ctxValue}>
      {children}
      {isClient &&
        createPortal(
          <div
            aria-live="polite"
            aria-busy={isAnyLoading}
            className={`print:hidden fixed inset-0 z-110 flex items-center justify-center p-4 transition-all duration-240 ease-out ${
              isAnyLoading
                ? "pointer-events-auto bg-[#0a0a0a]/72 opacity-100 backdrop-blur-sm"
                : "pointer-events-none bg-[#0a0a0a]/0 opacity-0 backdrop-blur-none"
            }`}
          >
            <div
              role="status"
              className={`dossier-frame w-full max-w-sm bg-[#111214]/96 text-[#f7f7f1] shadow-[0_24px_60px_rgba(0,0,0,0.86)] transition-all duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isAnyLoading ? "translate-y-0 scale-100 opacity-100" : "translate-y-2.5 scale-95 opacity-0"
              }`}
            >
              {/* Top Industrial Status Strip */}
              <div className="flex items-center justify-between border-b border-[#0a0a0a] bg-[#c7ff2e] px-4 py-2 font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#0a0a0a]">
                <span>{t.loading.eyebrow}</span>
                <span className="inline-flex items-center gap-1.5">
                  {tasks.length > 1 && (
                    <span className="bg-[#0a0a0a] px-1.5 py-0.5 text-[9px] text-[#c7ff2e]">
                      {tasks.length} {t.loading.activeTasks}
                    </span>
                  )}
                  <span className="h-2 w-2 animate-pulse bg-[#0a0a0a]" aria-hidden="true" />
                </span>
              </div>

              {/* Center Kinetic CAD Reticle + Telemetry Message */}
              <div className="flex flex-col items-center p-6 text-center">
                <div className="relative flex h-16 w-16 items-center justify-center" aria-hidden="true">
                  {/* Outer rotating segmented calibration ring */}
                  <svg
                    width="64"
                    height="64"
                    viewBox="0 0 64 64"
                    fill="none"
                    className="animate-valmedls-spin absolute inset-0"
                  >
                    <circle
                      cx="32"
                      cy="32"
                      r="27"
                      stroke="#c7ff2e"
                      strokeWidth="1.8"
                      strokeDasharray="18 10 6 10"
                    />
                    <circle cx="32" cy="5" r="2.2" fill="#c7ff2e" />
                    <circle cx="32" cy="59" r="2.2" fill="#c7ff2e" />
                  </svg>

                  {/* Inner counter-rotating industrial diamond frame */}
                  <svg
                    width="42"
                    height="42"
                    viewBox="0 0 42 42"
                    fill="none"
                    className="animate-valmedls-counter absolute"
                  >
                    <polygon
                      points="21,3 39,21 21,39 3,21"
                      stroke="#f7f7f1"
                      strokeWidth="1.4"
                      strokeOpacity="0.82"
                    />
                  </svg>

                  {/* Pulsing core node */}
                  <span className="h-2.5 w-2.5 animate-pulse bg-[#c7ff2e]" />
                </div>

                <p className="font-display mt-5 text-2xl font-extrabold uppercase tracking-[0.04em] text-[#f7f7f1]">
                  {titleText}
                </p>
                <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#c9d0d6]">
                  {subText}
                </p>

                {/* Precision Sweeping Telemetry Progress Track */}
                <div className="relative mt-5 h-2 w-full overflow-hidden border border-[#c9d0d6]/25 bg-[#0a0a0a]">
                  <div className="animate-valmedls-scan absolute inset-y-0 left-0 w-2/5 bg-[#c7ff2e]" />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </LoadingPopupContext.Provider>
  );
}
