"use client";

/**
 * VALMEDLS Signature Wordmark
 * Mirrors the 'E' horizontally in Electric Acid-Lime (#C7FF2E) so it visually reads "VALM3DLS".
 */
export default function ValmedlsWordmark({
  className = "",
  mirrorClassName = "text-[#c7ff2e]",
  mirrorMarginClass = "",
}) {
  return (
    <span className={className}>
      VALM
      <span
        className={`ml-[0.06em] inline-block tracking-normal scale-[-1_1] ${mirrorClassName} ${mirrorMarginClass}`}
      >
        E
      </span>
      DLS
    </span>
  );
}
