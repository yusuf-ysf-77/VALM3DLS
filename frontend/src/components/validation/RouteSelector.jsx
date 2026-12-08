"use client";

import { ButtonArrow, CornerArrowMark, CrosshairMark } from "@/components/common/DossierMarks";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function RouteSelector({ profiles, selectedCode, onSelect }) {
  const { t } = useLanguage();

  return (
    <section
      aria-labelledby="route-selector-heading"
      data-scroll-reveal
      className="dossier-frame flex h-full flex-col"
    >
      {/* Industrial Dossier Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#c9d0d6]/16 bg-[#17191d]/72 px-5 py-3.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center bg-[#c7ff2e] font-mono text-[11px] font-bold text-[#0a0a0a]">
            01
          </span>
          <h2
            id="route-selector-heading"
            className="font-display text-lg font-extrabold uppercase tracking-[0.06em] text-[#f7f7f1]"
          >
            {t.validate.routeHeader}
          </h2>
        </div>
        <span className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6f7780]">
          <span>{t.validate.routeLocked}</span>
          <CrosshairMark size={18} className="text-[#c7ff2e]" />
        </span>
      </div>

      {/* Crisp 2×2 Dossier Grid */}
      <div
        data-inner-stagger
        className="grid flex-1 grid-cols-1 gap-px bg-[#c9d0d6]/16 sm:grid-cols-2"
      >
        {profiles.map((profile, idx) => {
          const active = profile.code === selectedCode;
          return (
            <button
              key={profile.code}
              type="button"
              data-inner-item
              onClick={() => onSelect(profile.code)}
              aria-pressed={active}
              className={`btn-tactile flex flex-col items-stretch justify-between p-4 text-left ${
                active
                  ? "bg-[#c7ff2e] text-[#0a0a0a]"
                  : "bg-[#111214]/72 text-[#f7f7f1] hover:bg-[#17191d]/85"
              }`}
            >
              <div className="w-full">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span
                    className={`font-bold tracking-wider ${
                      active ? "text-[#0a0a0a]" : "text-[#c7ff2e]"
                    }`}
                  >
                    GATE 0{idx + 1}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 text-[9px] font-bold ${
                      active ? "bg-[#0a0a0a] text-[#c7ff2e]" : "bg-[#f7f7f1] text-[#0a0a0a]"
                    }`}
                  >
                    {profile.normalConvention}
                  </span>
                </div>

                <p className="font-display mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xl font-extrabold uppercase leading-[1.08] tracking-[0.02em]">
                  <span>{profile.sourceSoftware}</span>
                  <ButtonArrow size={17} className="inline-block shrink-0" />
                  <span>{profile.targetSoftware}</span>
                </p>
                <p
                  className={`mt-1 break-all font-mono text-[10px] ${
                    active ? "text-[#0a0a0a]/75" : "text-[#6f7780]"
                  }`}
                >
                  {profile.code}
                </p>
              </div>

              <div
                className={`mt-4 flex w-full items-center justify-between border-t pt-2.5 font-mono text-[10px] font-semibold ${
                  active
                    ? "border-[#0a0a0a]/25 text-[#0a0a0a]"
                    : "border-[#c9d0d6]/14 text-[#c9d0d6]"
                }`}
              >
                <span>
                  {profile.unitScale}x · {profile.upAxis} ·{" "}
                  {profile.handedness === "LEFT_HANDED" ? "LH" : "RH"}
                </span>
                <CornerArrowMark
                  size={18}
                  direction={active ? "up-left" : "right"}
                  className={active ? "text-[#0a0a0a]" : "text-[#c7ff2e]"}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
