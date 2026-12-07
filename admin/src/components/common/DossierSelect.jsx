"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const selectedOption =
    options.find((opt) => String(opt.value) === String(value)) || options[0];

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

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    return undefined;
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;
    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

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
        onClick={() => {
          if (!open) updatePosition();
          setOpen((prev) => !prev);
        }}
        className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2.5 border px-3 text-left text-xs font-medium transition-colors duration-150 focus:outline-none ${
          open
            ? "border-[#c7ff2e] bg-[#0a0a0a] text-[#f7f7f1]"
            : "border-[#c9d0d6]/25 bg-[#17191d] text-[#f7f7f1] hover:border-[#c7ff2e]/70"
        } ${triggerClassName}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : ""}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 text-[#c7ff2e] transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M3.5 6L8 10.5L12.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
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
            style={{
              position: "fixed",
              top: coords.dropUp ? undefined : `${coords.top}px`,
              bottom: coords.dropUp ? `${window.innerHeight - coords.top}px` : undefined,
              left: `${Math.max(8, Math.min(coords.left, window.innerWidth - coords.width - 8))}px`,
              width: `${coords.width}px`,
            }}
            className="z-120 max-h-64 divide-y divide-[#c9d0d6]/10 overflow-y-auto border border-[#c7ff2e]/85 bg-[#0d0e11]/95 shadow-2xl backdrop-blur-xl"
          >
            {options.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? "bg-[#c7ff2e] font-bold text-[#0a0a0a]"
                      : "text-[#c9d0d6] hover:bg-[#1a1f16] hover:text-[#c7ff2e]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <span className="h-1.5 w-1.5 shrink-0 bg-[#0a0a0a]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
