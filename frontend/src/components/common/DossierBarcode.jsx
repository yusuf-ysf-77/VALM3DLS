"use client";

/**
 * High-Density Flat Rectangular Industrial Barcode (Code-128 rhythm)
 * All bars share identical full height for a crisp, level rectangular silhouette.
 */
const BAR_MODULES = [
  [2, 1], [1, 1], [3, 1], [1, 2],
  [1, 1], [2, 1], [1, 1], [4, 1], [1, 1], [2, 2], [1, 1], [3, 1],
  [1, 1], [1, 1], [2, 1], [3, 2], [1, 1], [2, 1], [1, 1], [1, 1],
  [4, 1], [1, 2], [2, 1], [1, 1], [3, 1], [1, 1], [2, 1], [1, 2],
  [1, 1], [1, 1], [2, 1], [1, 1],
  [3, 1], [1, 1], [2, 1], [1, 2], [4, 1], [1, 1], [1, 1], [2, 1],
  [1, 1], [3, 2], [2, 1], [1, 1], [1, 1], [3, 1], [1, 1], [2, 2],
  [1, 1], [4, 1], [1, 1], [2, 1], [1, 1], [1, 1], [3, 1], [1, 2],
  [2, 1], [1, 1], [2, 1], [1, 1],
  [3, 1], [1, 1], [1, 1], [2, 0],
];

export default function DossierBarcode({ className = "h-9 w-full", color = "currentColor" }) {
  let cursor = 0;
  const rects = [];

  BAR_MODULES.forEach(([barW, gapW], idx) => {
    rects.push(
      <rect
        key={idx}
        x={cursor}
        y="0"
        width={barW}
        height="36"
        fill={color}
      />
    );
    cursor += barW + gapW;
  });

  return (
    <svg
      viewBox={`0 0 ${cursor} 36`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {rects}
    </svg>
  );
}
