import React, { useEffect, useRef, useState } from "react";
import { CloudSun } from "lucide-react";
import { fetchCropRecommendation, fetchHealth, generatePlan } from "../api";
import { LocalizedText, useLanguage } from "../i18n";
import { exampleField, readField, writeField } from "../farmStorage";
import DistrictWeather from "./DistrictWeather";
import FarmProfileSection from "./FarmProfileSection";
import PlanTransition, { planAnimationTime } from "./PlanTransition";

const ranges = {
  area_ha: ["Cultivated area", 0.1, 1000],
  N: ["Nitrogen (N)", 0, 300],
  P: ["Phosphorus (P)", 0, 300],
  K: ["Potassium (K)", 0, 300],
  ph: ["Soil pH", 0, 14],
  temperature: ["Temperature", -10, 60],
  humidity: ["Relative humidity", 0, 100],
  rainfall: ["Rainfall", 0, 2000],
};

export default function FieldEstimateForm({ isYield, initialProfile, onResult, guidance }) {
  const { t } = useLanguage();
  const [profile, setProfile] = useState(() => initialProfile ?? readField());
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    fetchHealth().then(data => {
      if (active) setDistricts(data.metadata?.supported_districts ?? []);
    }).catch(() => {});
    return () => { active = false; ++requestId.current; };
  }, []);
  useEffect(() => { writeField(profile); }, [profile]);

  async function submit() {
    if (loading) return;
    for (const [key, [label, min, max]] of Object.entries(ranges)) {
      const value = profile[key];
      if (value === "" || !Number.isFinite(Number(value)) || value < min || value > max) {
        setError({ label, min, max });
        return;
      }
    }

    const id = ++requestId.current;
    const started = performance.now();
    const snapshot = { ...profile, loss_estimation_method: "model", loss_override_pct: null };
    setLoading(true);
    setError(null);
    try {
      const [planResponse, recommendation] = await Promise.all([
        generatePlan({ ...snapshot, user_price_override: null }),
        isYield ? null : fetchCropRecommendation(
          Object.fromEntries(["N", "P", "K", "temperature", "humidity", "ph", "rainfall"].map(key => [key, snapshot[key]])),
        ).catch(() => null),
      ]);
      if (id !== requestId.current) return;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const remaining = planAnimationTime - (performance.now() - started);
        if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
      }
      if (id !== requestId.current) return;
      onResult({
        profile: snapshot,
        plan: planResponse.selected_plan,
        alternatives: planResponse.alternative_plans ?? [],
        cropResult: recommendation ? { ...recommendation, seasonal_candidates: planResponse.seasonal_suitability_labels } : null,
        priceOverride: null,
      });
    } catch (failure) {
      if (id === requestId.current) setError(failure.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  return <div className="estimate-layout">
    <div className="tool-application estimate-form">
      <a className="mobile-weather-shortcut" href="#weather"><CloudSun size={17} aria-hidden="true" />{t("District weather")}</a>
      {loading && <PlanTransition isYield={isYield} onCancel={() => { ++requestId.current; setLoading(false); }} />}
      {error && <p className="alert alert-error" role="alert">
        {typeof error === "string" ? <LocalizedText text={error} />
          : t("Enter a valid {{field}} value between {{min}} and {{max}}.", { ...error, field: t(error.label) })}
      </p>}
      <FarmProfileSection
        profile={profile}
        setProfile={setProfile}
        loading={loading}
        submitLabel={isYield ? "Estimate crop yield" : "Find suitable crops"}
        onGeneratePlan={submit}
        supportedDistricts={districts}
        onReset={() => { setProfile({ ...exampleField }); setError(null); }}
      />
    </div>
    <div className="estimate-aside">
      <div className="tool-application weather-surface">
        <DistrictWeather key={`${profile.state}:${profile.district}`} state={profile.state} district={profile.district} compact />
      </div>
      {guidance}
    </div>
  </div>;
}
