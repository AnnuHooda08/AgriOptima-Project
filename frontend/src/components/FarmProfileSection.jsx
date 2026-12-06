import { useLanguage, useLocalizedValidation } from "../i18n";
import { asset } from "../kit/paths";
import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Info,
  MapPin,
  FlaskConical,
  CloudSun,
  Sun,
  CloudDrizzle,
  CloudRain,
  CloudRainWind,
  CloudLightning,
  RotateCcw,
} from "lucide-react";
const rainfallLevels = [
  ["Very low", 75, Sun],
  ["Low", 250, CloudDrizzle],
  ["Medium", 500, CloudRain],
  ["High", 800, CloudRainWind],
  ["Very high", 1200, CloudLightning],
];

export const DISTRICTS = {
  Haryana: [
    "AMBALA",
    "BHIWANI",
    "CHARKI DADRI",
    "FARIDABAD",
    "FATEHABAD",
    "GURGAON",
    "HISAR",
    "JHAJJAR",
    "JIND",
    "KAITHAL",
    "KARNAL",
    "KURUKSHETRA",
    "MAHENDRAGARH",
    "MEWAT",
    "PALWAL",
    "PANCHKULA",
    "PANIPAT",
    "REWARI",
    "ROHTAK",
    "SIRSA",
    "SONIPAT",
    "YAMUNANAGAR",
  ],
  Punjab: [
    "AMRITSAR",
    "BARNALA",
    "BATHINDA",
    "FARIDKOT",
    "FATEHGARH SAHIB",
    "FAZILKA",
    "FIROZEPUR",
    "GURDASPUR",
    "HOSHIARPUR",
    "JALANDHAR",
    "KAPURTHALA",
    "LUDHIANA",
    "MANSA",
    "MOGA",
    "MUKTSAR",
    "NAWANSHAHR",
    "PATHANKOT",
    "PATIALA",
    "RUPNAGAR",
    "SANGRUR",
    "SHAHID BHAGAT SINGH NAGAR",
    "TARN TARAN",
  ],
};
export default function FarmProfileSection({
  profile,
  setProfile,
  onGeneratePlan,
  loading,
  submitLabel = "Generate farm plan",
  supportedDistricts = [],
  onReset,
}) {
  const { t, name } = useLanguage();
  const validation = useLocalizedValidation();
  const [step, setStep] = useState(0);
  const [rainScene, setRainScene] = useState(null);
  const [stepDirection, setStepDirection] = useState("forward");
  const heading = useRef(null);

  function goToStep(next) {
    if (next === step) return;
    setStepDirection(next > step ? "forward" : "back");
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const change = (key, value) =>
    setProfile((previous) => ({ ...previous, [key]: value }));
  const districts = DISTRICTS[profile.state].filter(
    (d) => !supportedDistricts.length || supportedDistricts.includes(d),
  );
  const fields =
    step === 0
      ? [["area_ha", "Cultivated area", "hectares", 0.1, 1000]]
      : step === 1
        ? [
            ["N", "Nitrogen (N)", "dataset units", 0, 300],
            ["P", "Phosphorus (P)", "dataset units", 0, 300],
            ["K", "Potassium (K)", "dataset units", 0, 300],
            ["ph", "Soil pH", "pH", 0, 14],
          ]
        : [
            ["temperature", "Temperature", "°C", -10, 60],
            ["humidity", "Relative humidity", "%", 0, 100],
          ];
  return (
    <section className="card profile-editor">
      <div className="profile-step-heading">
        <div>
          <span className="estimate-step-count">{t("Step {{step}} of 3", { step: step + 1 })}</span>
          <h2 ref={heading} tabIndex={-1}>{t(["Location and land", "Soil measurements", "Seasonal weather"][step])}</h2>
        </div>
        <button className="btn btn-secondary" type="button" onClick={onReset}>
          <RotateCcw size={15} aria-hidden="true" />
          {t("Example values")}
        </button>
      </div>
      <div className="farm-step-scene" data-step={step} aria-hidden="true">
        <div className="farm-step-camera">
          <div className="farm-step-sky" />
          <div className="farm-step-surface">
            <img src={asset("fields.webp")} alt="" />
          </div>
          <div className="farm-step-soil" />
        </div>
      </div>
      <nav className="form-steps" aria-label={t("Estimate steps")}>
        {[
          [MapPin, "The field"],
          [FlaskConical, "The soil"],
          [CloudSun, "The climate"],
        ].map(([Icon, label], i) => (
          <button
            key={label}
            type="button"
            aria-current={step === i ? "step" : undefined}
            className={step === i ? "current" : ""}
            onClick={() => goToStep(i)}
          >
            <span aria-hidden="true"><Icon size={17} /></span>
            {t(label)}
          </button>
        ))}
      </nav>
      <div className="estimate-progress" aria-hidden="true">
        <span style={{ "--estimate-progress": (step + 1) / 3 }} />
      </div>
      <form
        {...validation}
        onSubmit={(event) => {
          event.preventDefault();
          if (step < 2) goToStep(step + 1);
          else onGeneratePlan();
        }}
      >
        <div key={step} className="grid-2 profile-step-fields" data-step-direction={stepDirection}>
          {step === 0 && (
            <>
              <label className="form-group">
                <span className="form-label">{t("State")}</span>
                <select
                  className="form-control"
                  aria-label={t("State")}
                  value={profile.state}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      state: e.target.value,
                      district:
                        DISTRICTS[e.target.value].find(
                          (d) =>
                            !supportedDistricts.length ||
                            supportedDistricts.includes(d),
                        ) || DISTRICTS[e.target.value][0],
                    }))
                  }
                >
                  {Object.keys(DISTRICTS).map((s) => (
                    <option key={s} value={s}>{name(s)}</option>
                  ))}
                </select>
              </label>
              <label className="form-group">
                <span className="form-label">{t("District")}</span>
                <select
                  className="form-control"
                  aria-label={t("District")}
                  value={profile.district}
                  onChange={(e) => change("district", e.target.value)}
                >
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {name(d, d.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()))}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-group">
                <span className="form-label">{t("Growing season")}</span>
                <select
                  className="form-control"
                  aria-label={t("Growing season")}
                  value={profile.season}
                  onChange={(e) => change("season", e.target.value)}
                >
                  <option value="Kharif">{name("Kharif")}</option>
                  <option value="Rabi">{name("Rabi")}</option>
                  <option value="Whole Year" disabled>
                    {t("Whole Year — reporting category only")}
                  </option>
                </select>
              </label>
            </>
          )}
          {fields.map(([key, label, unit, min, max]) => (
            <label className="form-group" key={key}>
              <span className="form-label">
                {t(label)}
                <small>{t(unit)}</small>
              </span>
              <input
                required
                className="form-control"
                type="number"
                aria-label={t(label)}
                value={profile[key]}
                min={min}
                max={max}
                step="any"
                onChange={(e) =>
                  change(
                    key,
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
              />
            </label>
          ))}
          {step === 2 && (
            <fieldset className="rainfall-levels">
              <legend>{t("Seasonal rainfall")}</legend>
              <p>{t("Choose a rough estimate for the whole growing season.")}</p>
              <div className="rainfall-level-options">
                {rainfallLevels.map(([label, amount, Icon], index) => (
                  <button key={label} type="button" aria-pressed={profile.rainfall === amount}
                    onClick={() => {
                      change("rainfall", amount);
                      setRainScene(previous => ({ amount, play: (previous?.play ?? 0) + 1 }));
                    }}>
                    <span className="rainfall-weather-icon" aria-hidden="true">
                      <Icon size={23} />
                      {rainScene?.amount === amount && profile.rainfall === amount && (
                        <span key={rainScene.play} className={index ? "rainfall-shower" : "rainfall-sunflash"}>
                          {Array.from({ length: index * 2 }, (_, drop) => <i key={drop} style={{ "--drop": drop, left: 3 + (drop * 11) % 30 }} />)}
                        </span>
                      )}
                    </span>
                    {t(label)}
                  </button>
                ))}
              </div>
              <details open={rainfallLevels.every(([, amount]) => profile.rainfall !== amount) || undefined}>
                <summary>{t("Use an exact rainfall amount (mm)")}</summary>
                <input className="form-control" type="number" required min="0" max="2000" step="any"
                  aria-label={t("Rainfall")} value={profile.rainfall}
                  onChange={event => change("rainfall", event.target.value === "" ? "" : Number(event.target.value))}
                  onInvalid={event => { event.currentTarget.closest("details").open = true; }} />
              </details>
            </fieldset>
          )}
          {step === 2 && (
            <label className="form-group">
              <span className="form-label">
                {t("Storage before sale")}<small>{t("months")}</small>
              </span>
              <select
                className="form-control"
                aria-label={t("Storage before sale")}
                value={profile.storage_months}
                onChange={(e) =>
                  change("storage_months", Number(e.target.value))
                }
              >
                {[0, 1, 2, 3, 6, 12].map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? t("Sell at harvest") : t(m === 1 ? "{{count}} month" : "{{count}} months", { count: m })}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {profile.season === "Whole Year" && (
          <div className="alert alert-warning">
            {t("Choose Kharif or Rabi in The field. “Whole Year” is a historical reporting label, not a third planting season. Summer planning requires separate seasonal data.")}
          </div>
        )}
        {step === 2 && (
          <details className="optional-costs">
            <summary>{t("Add your farming expenses (optional)")}</summary>
            <p>{t("Know your costs? Enter them here for a better estimate of your earnings. The amounts below are examples, not local rates.")}</p>
            <div className="grid-2">
              {[
                ["cultivation_cost_per_ha", "Growing the crop", "₹ per hectare", "Seeds, fertiliser, labour and other growing expenses.", 10000000],
                ["transport_cost_per_quintal", "Taking the crop to market", "₹ per quintal", "What you pay to transport 100 kg of produce.", 100000],
                ["storage_cost_per_quintal_month", "Keeping the crop in storage", "₹ per quintal each month", "What you pay to store 100 kg for one month.", 100000],
                ["packaging_cost_per_quintal", "Bags and packing", "₹ per quintal", "What you pay to pack 100 kg of produce.", 100000],
              ].map(([key, label, unit, help, max]) => (
                <label className="form-group" key={key}>
                  <span className="form-label">{t(label)}<small>{t(unit)}</small></span>
                  <input className="form-control" aria-label={t(label)} type="number" min="0" max={max} step="0.01" required value={profile[key]} onChange={e => change(key, e.target.value === "" ? "" : Number(e.target.value))} />
                  <small>{t(help)}</small>
                </label>
              ))}
            </div>
          </details>
        )}
        <div className="field-note">
          <Info size={17} aria-hidden="true" />
          <span>
            {t(step === 0
              ? "One hectare is about 2.47 acres."
              : step === 1
                ? "Enter the N, P and K values in the source dataset’s scale. Check the units on your soil report before using them."
                : "Enter the expected weather for the growing season. For rainfall, enter the total for the season, not just today’s rain.")}
          </span>
        </div>
        <div className="form-footer">
          <span className="estimate-local-note"><Check size={16} aria-hidden="true" />{t("Draft saved in this browser")}</span>
          <div>
            {step > 0 && (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => goToStep(step - 1)}
              >
                <ArrowLeft size={16} aria-hidden="true" />{t("Back")}
              </button>
            )}
            <button
              className="btn btn-primary"
              disabled={loading || profile.season === "Whole Year"}
              type="submit"
            >
              {t(loading
                ? "Preparing your plan…"
                : step < 2
                  ? "Continue"
                  : submitLabel)}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
