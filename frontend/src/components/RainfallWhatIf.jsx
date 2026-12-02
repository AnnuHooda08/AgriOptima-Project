import React, { useId, useState } from "react";
import { ArrowRight, ChevronDown, CloudRain, Sun } from "lucide-react";
import { generatePlan } from "../api";
import { LocalizedText, useLanguage } from "../i18n";

const maxRainfall = 2000;

export default function RainfallWhatIf({ profile, priceOverride, originalCrop }) {
  const { t, name } = useLanguage();
  const sliderId = useId();
  const [rainfall, setRainfall] = useState(profile.rainfall);
  const [comparison, setComparison] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rainStrength = Math.sqrt(rainfall / maxRainfall);
  const Weather = rainfall > 0 ? CloudRain : Sun;

  async function compare(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setComparison(null);
    try {
      // Run the same season-checked plan against a copy of the field.
      const scenario = await generatePlan({ ...profile, user_price_override: priceOverride, rainfall });
      setComparison({ crop: scenario.selected_plan.crop, rainfall });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="crop-result-details rainfall-tool">
      <summary>
        <span><CloudRain size={18} aria-hidden="true" />{t("Rainfall What-If")}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className="crop-result-details-body">
        <p>{t("Try more or less total rain for the season. The same field, soil, and growing season are used for both suggestions.")}</p>

        <div className="rainfall-tool-grid">
          <div
            className="rainfall-field"
            style={{
              "--rain-opacity": rainStrength,
              "--rain-duration": `${1.1 - rainStrength * 0.65}s`,
            }}
            aria-hidden="true"
          >
            <div className="rainfall-drops" />
            <Weather className="rainfall-weather" size={30} />
          </div>

          <form className="rainfall-form" onSubmit={compare}>
            <div className="rainfall-slider-label">
              <label htmlFor={sliderId}>{t("Total seasonal rain")}</label>
              <output htmlFor={sliderId}>{rainfall} mm</output>
            </div>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={maxRainfall}
              step={1}
              value={rainfall}
              disabled={busy}
              aria-valuetext={t("{{amount}} mm of rain", { amount: rainfall })}
              onChange={(event) => {
                setRainfall(event.target.valueAsNumber);
                setComparison(null);
                setError("");
              }}
            />
            <div className="rainfall-slider-limits" aria-hidden="true">
              <span>0 mm</span><span>{maxRainfall} mm</span>
            </div>
            <p>{t("Original rainfall was {{amount}} mm.", { amount: profile.rainfall })}</p>
            <button type="submit" className="btn btn-primary" disabled={busy || rainfall === profile.rainfall}>
              {t(busy ? "Calculating…" : "Compare crop suggestions")}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
        </div>

        {error && <p className="alert alert-warning" role="alert"><LocalizedText text={error} /></p>}
        {comparison && (
          <div className="rainfall-comparison" aria-live="polite">
            <div className="grid-2">
              <div className="metric-box">
                <div className="metric-label">{t("Original suggestion")}</div>
                <div className="metric-value">{name(originalCrop)}</div>
                <p>{profile.rainfall} mm</p>
              </div>
              <div className="metric-box">
                <div className="metric-label">{t("What-if suggestion")}</div>
                <div className="metric-value">{name(comparison.crop)}</div>
                <p>{comparison.rainfall} mm</p>
              </div>
            </div>
            <p>{t(comparison.crop === originalCrop
              ? "The crop suggestion stayed the same at this rainfall."
              : "The crop suggestion changed at this rainfall.")}</p>
          </div>
        )}
      </div>
    </details>
  );
}
