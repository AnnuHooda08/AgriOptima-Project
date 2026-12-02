import { useLanguage } from "../i18n";
import CropPhoto from "./CropPhoto";
import DownloadResultReport from "./DownloadResultReport";
import HarvestAreaCalculator from "./HarvestAreaCalculator";
import React from "react";
import { TrendingUp, Calculator, Info } from "lucide-react";

export default function YieldProductionSection({ selectedPlan, profile }) {
  const { t, name } = useLanguage();
  if (!selectedPlan) {
    return (
      <div className="card">
        <h2 className="card-title">
          <TrendingUp size={22} color="#059669" />
          {t("Yield & Production Estimates")}
        </h2>
        <p style={{ color: "var(--text-muted)" }}>
          {t("Generate a plan from My field to view yield forecasts.")}
        </p>
      </div>
    );
  }

  const yieldVal = selectedPlan.predicted_yield_tonnes_per_ha;
  const area = selectedPlan.cultivated_area_ha;
  const tonnes = selectedPlan.gross_production_tonnes;
  const quintals = selectedPlan.gross_production_quintals;

  return (
    <div className="card">
      <div className="yield-result-intro">
        <div>
          <h2 className="card-title">{name(selectedPlan.crop)}</h2>
          <p>{name(profile.district, profile.district.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()))} · {name(profile.state)} · {name(profile.season)}</p>
        </div>
        <CropPhoto key={selectedPlan.crop} crop={selectedPlan.crop} />
      </div>

      <div className="grid-3" style={{ marginBottom: "1.5rem" }}>
        <div className="metric-box">
          <div className="metric-label">{t("Yield per hectare")}</div>
          <div className="metric-value">
            {yieldVal} <span style={{ fontSize: "0.875rem" }}>t/ha</span>
          </div>
          <div className="metric-sub">
            {t("tonnes per hectare")}
          </div>
        </div>

        <div className="metric-box">
          <div className="metric-label">{t("Cultivated Land")}</div>
          <div className="metric-value">
            {area} <span style={{ fontSize: "0.875rem" }}>ha</span>
          </div>
          <div className="metric-sub">{t("Cultivated field size in hectares")}</div>
        </div>

        <div
          className="metric-box"
          style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}
        >
          <div className="metric-label" style={{ color: "#166534" }}>
            {t("Gross Production")}
          </div>
          <div className="metric-value" style={{ color: "#15803d" }}>
            {tonnes} <span style={{ fontSize: "0.875rem" }}>{t("Tonnes")}</span>
          </div>
          <div
            className="metric-sub"
            style={{ color: "#166534", fontWeight: 600 }}
          >
            = {quintals}{" "}{t("Quintals (1 tonne = 10 quintals)")}
          </div>
        </div>
      </div>

      <HarvestAreaCalculator key={JSON.stringify([profile, selectedPlan.crop, yieldVal])} plan={selectedPlan} />

      <DownloadResultReport
        kind="yield"
        title={t("Predicted Yield")}
        details={`${name(selectedPlan.crop)} · ${name(profile.district)}, ${name(profile.state)}`}
        value={`${yieldVal} ${t("tonnes per hectare")}`}
        sections={[
          {
            heading: t("Production estimate"),
            rows: [
              [t("Growing season"), name(profile.season)],
              [t("Cultivated area"), `${area} ${t("hectares")}`],
              [t("Gross Production"), `${tonnes} ${t("tonnes")}`],
              [t("Gross Production"), `${quintals} ${t("quintals")}`],
            ],
          },
          {
            heading: t("How this was calculated"),
            text: t("Total production is estimated yield per hectare multiplied by cultivated area. The yield estimate uses historical crop production records."),
          },
          {
            heading: t("How to read this estimate:"),
            text: t("Estimated harvest per hectare for the selected crop and field details. Actual yield can vary by farm."),
          },
        ]}
      />

      <div className="alert alert-info">
        <Calculator size={18} />
        <div>
          <strong>{t("How we calculate total harvest")}</strong>
          <br />
          <code>
            {t("Estimated Production (tonnes) = Yield (tonnes/ha) × Area (ha) =")}{" "}
            {yieldVal} × {area} = {tonnes}{" "}{t("tonnes")}
          </code>
          <br />
          <code>
            {t("Production (quintals) =")}{" "}{tonnes}{" "}{t("tonnes × 10 =")}{" "}{quintals}{" "}{t("quintals")}
          </code>
        </div>
      </div>

      <div
        style={{
          marginTop: "1rem",
          background: "#f8fafc",
          padding: "1rem",
          borderRadius: "8px",
          border: "1px solid var(--border)",
        }}
      >
        <h4
          style={{
            fontSize: "0.875rem",
            fontWeight: 700,
            marginBottom: "0.5rem",
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
          }}
        >
          <Info size={16} />
          {t("How to read this estimate:")}
        </h4>
        <p style={{ fontSize: "0.825rem", color: "var(--text-muted)" }}>
          {t("This estimate uses the saved Random Forest with a fixed model reference year of 2024. It is a research scenario, not a current-season observation. Its historical holdout MAE was approximately 2.10 tonnes/hectare; error can be larger for individual crops and fields.")}
        </p>
      </div>
    </div>
  );
}
