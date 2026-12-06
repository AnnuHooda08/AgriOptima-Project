import { useLanguage } from "../i18n";
import ListenButton from "./ListenButton";
import CropPhoto from "./CropPhoto";
import DownloadResultReport from "./DownloadResultReport";
import HarvestAreaCalculator from "./HarvestAreaCalculator";
import React from "react";
import { TrendingUp } from "lucide-react";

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
          <ListenButton text={t("For {{crop}}, the estimated yield is {{yield}} tonnes per hectare. For your {{area}} hectares, that is about {{harvest}} tonnes in total.", {
            crop: name(selectedPlan.crop), yield: yieldVal, area, harvest: tonnes,
          })} />
        </div>
        <CropPhoto key={selectedPlan.crop} crop={selectedPlan.crop} />
      </div>

      <div className="grid-3 yield-result-metrics" style={{ marginBottom: "1.5rem" }}>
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

    </div>
  );
}
