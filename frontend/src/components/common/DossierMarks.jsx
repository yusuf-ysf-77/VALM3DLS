"use client";

/**
 * Crisp Industrial Architectural Marks (Enlarged & Vector-Sharp)
 * - CrosshairMark: Bold targeting '+' crosshair
 * - CornerArrowMark: Bold sharp diagonal '↖' / directional corner arrow
 * - ButtonArrow: Bold, larger, horizontally-centered architectural button arrow (replaces tiny Unicode →/←/↗)
 */
export function CrosshairMark({ size = 20, className = "text-[#c7ff2e]" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d="M12 3V21M3 12H21" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" />
    </svg>
  );
}

export function CornerArrowMark({ size = 20, direction = "up-left", className = "" }) {
  const rotation =
    direction === "up-right"
      ? "rotate(90 12 12)"
      : direction === "down-right"
        ? "rotate(180 12 12)"
        : direction === "right"
          ? "rotate(135 12 12)"
          : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <g transform={rotation}>
        <path
          d="M18 18L6 6M6 6H15.5M6 6V15.5"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </g>
    </svg>
  );
}

export function ButtonArrow({ size = 18, direction = "right", className = "btn-arrow" }) {
  if (direction === "up-right") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={`inline-block shrink-0 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M6.5 17.5L17.5 6.5M17.5 6.5H8.5M17.5 6.5V15.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`inline-block shrink-0 ${className}`}
      aria-hidden="true"
    >
      <g transform={direction === "left" ? "rotate(180 12 12)" : undefined}>
        <path
          d="M4 12H19M13 6L19.5 12L13 18"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </g>
    </svg>
  );
}

/**
 * Renders bidirectional route labels (e.g. "Blender -> Unreal Engine 5") using the bold geometric ButtonArrow SVG.
 */
export function RouteArrowText({ source, target, name, arrowSize = 16, className = "" }) {
  let left = source;
  let right = target;
  if (!left && !right && typeof name === "string") {
    const parts = name.split(/->|→/).map((s) => s.trim());
    if (parts.length >= 2) {
      [left, right] = parts;
    } else {
      return <span className={className}>{name}</span>;
    }
  }
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${className}`}>
      <span>{left}</span>
      <ButtonArrow size={arrowSize} className="inline-block shrink-0" />
      <span>{right}</span>
    </span>
  );
}
