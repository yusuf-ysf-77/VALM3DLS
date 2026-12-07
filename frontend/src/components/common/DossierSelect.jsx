"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { animate, stagger } from "animejs";

/**
 * Custom Animated Industrial Dossier Dropdown (replaces native OS <select>)
 * - Portal-rendered to document.body so it never clips inside frosted glass cards or modals.
 * - Smooth Anime.js open/close + staggered option item reveal.
 * - Full keyboard navigation (ArrowUp/Down, Enter, Space, Escape) + ARIA listbox roles.
 */
export default function DossierSelect({
  id,
  value,
  onChange,
  options = [],
  ariaLabel,
  className = "",
  triggerClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 180, dropUp: false });
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const closingRef = useRef(false);

  const selectedIndex = options.findIndex((opt) => String(opt.value) === String(value));
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(options.length * 36 + 12, 260);
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropUp = spaceBelow < estimatedMenuHeight + 16 && rect.top > estimatedMenuHeight;

    setCoords({
      top: dropUp ? rect.top - 4 : rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      dropUp,
    });
  }, [options.length]);

  const closeAnimated = useCallback(() => {
    if (closingRef.current) return;
    const menu = menuRef.current;
    if (
      !menu ||
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setOpen(false);
      return;
    }

    closingRef.current = true;
    animate(menu, {
      opacity: [1, 0],
      translateY: [0, coords.dropUp ? 6 : -6],
      scaleY: [1, 0.94],
      duration: 165,
      ease: "inQuad",
      onComplete: () => {
        closingRef.current = false;
        setOpen(false);
      },
    });
  }, [coords.dropUp]);

  const handleToggle = () => {
    if (open) {
      closeAnimated();
    } else {
      closingRef.current = false;
      updatePosition();
      setHighlightedIdx(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
    }
  };

  const handleSelect = (optValue) => {
    onChange(optValue);
    closeAnimated();
    triggerRef.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();

    const menu = menuRef.current;
    if (menu && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      animate(menu, {
        opacity: [0, 1],
        translateY: [coords.dropUp ? 8 : -8, 0],
        scaleY: [0.92, 1],
        duration: 280,
        ease: "outExpo",
      });
      const items = menu.querySelectorAll("[data-select-opt]");
      if (items.length) {
        animate(items, {
          opacity: [0, 1],
          translateX: [-6, 0],
          duration: 240,
          delay: stagger(26, { start: 35 }),
          ease: "outExpo",
        });
      }
    }
    return undefined;
  }, [open, updatePosition, coords.dropUp]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;

    const handleOutsideClick = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      closeAnimated();
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open, closeAnimated, updatePosition]);

  const handleKeyDown = (e) => {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      closeAnimated();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        updatePosition();
        setHighlightedIdx(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      } else {
        setHighlightedIdx((prev) => (prev + 1) % Math.max(1, options.length));
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        updatePosition();
        setHighlightedIdx(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      } else {
        setHighlightedIdx((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
      }
      return;
    }

    if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      const targetOpt = options[highlightedIdx];
      if (targetOpt) {
        handleSelect(targetOpt.value);
      }
    }
  };

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-activedescendant={
          open && highlightedIdx >= 0 ? `${listboxId}-opt-${highlightedIdx}` : undefined
        }
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2.5 border px-3 text-left text-xs font-medium transition-colors duration-200 focus:outline-none ${
          open
            ? "border-[#c7ff2e] bg-[#0a0a0a] text-[#f7f7f1]"
            : "border-[#c9d0d6]/25 bg-[#17191d]/85 text-[#f7f7f1] hover:border-[#c7ff2e]/70 hover:bg-[#1c2026]"
        } ${triggerClassName}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : ""}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 text-[#c7ff2e] transition-transform duration-200 ease-out ${
            open ? "rotate-180" : ""
          }`}
        >
          <path
            d="M3.5 6L8 10.5L12.5 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
          />
        </svg>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            data-lenis-prevent
            data-modal-scroll
            style={{
              position: "fixed",
              top: coords.dropUp ? undefined : `${coords.top}px`,
              bottom: coords.dropUp ? `${window.innerHeight - coords.top}px` : undefined,
              left: `${Math.max(8, Math.min(coords.left, window.innerWidth - coords.width - 8))}px`,
              width: `${coords.width}px`,
              transformOrigin: coords.dropUp ? "bottom center" : "top center",
            }}
            className="z-120 max-h-64 divide-y divide-[#c9d0d6]/10 overflow-y-auto overscroll-contain border border-[#c7ff2e]/85 bg-[#0d0e11]/95 shadow-[0_18px_46px_rgba(0,0,0,0.78)] backdrop-blur-xl"
          >
            {options.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              const isHighlighted = idx === highlightedIdx;
              return (
                <div
                  key={String(opt.value)}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  data-select-opt
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => handleSelect(opt.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelect(opt.value);
                    }
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors duration-150 ${
                    isSelected
                      ? "bg-[#c7ff2e] font-bold text-[#0a0a0a]"
                      : isHighlighted
                        ? "bg-[#1a1f16] text-[#c7ff2e]"
                        : "text-[#c9d0d6] hover:bg-[#1a1f16] hover:text-[#c7ff2e]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <span
                      className="inline-block h-1.5 w-1.5 shrink-0 bg-[#0a0a0a]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
