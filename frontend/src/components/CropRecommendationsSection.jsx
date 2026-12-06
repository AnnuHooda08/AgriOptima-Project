import { useLanguage } from "../i18n";
import ListenButton from "./ListenButton";
import DownloadResultReport from "./DownloadResultReport";
import { Sprout } from "lucide-react";
import CropPhoto from "./CropPhoto";
import RainfallWhatIf from "./RainfallWhatIf";
import SeasonalCropOptions from "./SeasonalCropOptions";
import React from "react";
import { Leaf, AlertCircle, Award, CheckCircle, ChevronDown } from "lucide-react";

export default function CropRecommendationsSection({
  cropResult,
  selectedPlan,
  alternativePlans = [],
  profile,
  priceOverride,
}) {
  const { t, name } = useLanguage();
  const { season, state, district } = profile;
  if (!cropResult && !selectedPlan) {
    return (
      <div className="card">
        <h2 className="card-title">
          <Leaf size={22} color="#059669" />
          {t("Crop Suitability Recommendations")}
        </h2>
        <div className="alert alert-info">
          <AlertCircle size={18} />
          <span>
            {t("Add your measurements in My field and choose")}{" "}
            <strong>{t("Generate farm plan")}</strong>.
          </span>
        </div>
      </div>
    );
  }

  const primaryCrop = selectedPlan?.crop || cropResult?.recommended_crop;
  const candidates = (cropResult?.candidate_ranking || []).filter(
    (candidate) =>
      !cropResult?.seasonal_candidates ||
      cropResult.seasonal_candidates.includes(candidate.crop),
  );

  const fieldMeasurements = [
    [t("Cultivated area"), `${profile.area_ha} ${t("hectares")}`],
    [t("Nitrogen (N)"), profile.N],
    [t("Phosphorus (P)"), profile.P],
    [t("Potassium (K)"), profile.K],
    [t("Soil pH"), profile.ph],
    [t("Temperature"), `${profile.temperature} °C`],
    [t("Relative humidity"), `${profile.humidity}%`],
    [t("Rainfall"), `${profile.rainfall} mm`],
  ];

  return (
    <div className="card">
      <h2 className="card-title" id="crop-result-heading" tabIndex={-1}>
        <Leaf size={22} color="#059669" />
        {t("Crop suggestions for your field")}
      </h2>

      <div className="crop-recommendation">
        <div>
          <p className="metric-label">
            {t(selectedPlan ? "Recommended crop" : "Suggested crop")}
          </p>
          <h3 className="metric-value">
            <Award size={27} aria-hidden="true" />
            {name(primaryCrop)}
          </h3>
          <p className="crop-region">{name(district)} · {name(state)} · {name(season)}</p>
          <p>
            {t(selectedPlan
              ? "This suggestion uses your soil and weather details and crop records for this growing season."
              : "This suggestion uses the soil and weather details you entered.")}
          </p>
          <ListenButton text={[
            t("For your field in {{district}}, the suggested crop is {{crop}}.", {
              district: name(district), crop: name(primaryCrop),
            }),
            t(selectedPlan
              ? "This suggestion uses your soil and weather details and crop records for this growing season."
              : "This suggestion uses the soil and weather details you entered."),
          ].join(" ")} />
        </div>
        <div className="crop-photo-with-seedlings" key={primaryCrop}>
          <CropPhoto crop={primaryCrop} />
          <div className="crop-seedling-row" aria-hidden="true">
            {Array.from({ length: 9 }, (_, index) => (
              <Sprout key={index} size={18} style={{ "--sprout-index": index }} />
            ))}
          </div>
        </div>
      </div>

      {primaryCrop && (
        <DownloadResultReport
          kind="crop"
          title={t("Crop suitability")}
          details={`${name(district)}, ${name(state)} · ${name(season)}`}
          value={name(primaryCrop)}
          sections={[
            {
              heading: t("Field measurements"),
              rows: fieldMeasurements,
            },
            ...(candidates.length ? [{
              heading: t(cropResult.seasonal_candidates ? "Season-screened crops" : "Soil and weather ranking"),
              rows: candidates.slice(0, 4).map((candidate, index) => [String(index + 1), name(candidate.crop)]),
            }] : []),
            {
              heading: t("How to read this estimate:"),
              text: t(selectedPlan
                ? "Selected using your soil and weather details and the crop records for this season. Check local growing conditions before sowing."
                : "Suggested from your soil and weather details. Check the planting season and local growing conditions before sowing."),
            },
          ]}
        />
      )}

      <SeasonalCropOptions selectedPlan={selectedPlan} alternativePlans={alternativePlans} />

      {selectedPlan && (
        <RainfallWhatIf
          key={JSON.stringify([profile, priceOverride, primaryCrop])}
          profile={profile}
          priceOverride={priceOverride}
          originalCrop={primaryCrop}
        />
      )}

      <details className="crop-result-details">
        <summary>
          {t("Details")}
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        <div className="crop-result-details-body">
          <div>
            <h3>{t("Inputs used for this result")}</h3>
            <dl className="crop-result-inputs">
              {fieldMeasurements.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          </div>
          <div className="metric-box">
            <div className="metric-label">{t("Unfiltered soil/climate model label")}</div>
            <div className="metric-value">
              {cropResult?.recommended_crop ? name(cropResult.recommended_crop) : t("Not available")}
            </div>
            {cropResult?.recommended_crop && (
              <p className="metric-sub">{t("This raw label ignores season. It is not the season-checked recommendation.")}</p>
            )}
          </div>
          {candidates.length > 0 ? (
            <div>
              <h3>{t(cropResult.seasonal_candidates
                ? "Season-screened candidates (soil/climate ranking)"
                : "Soil and weather ranking")}</h3>
              <div className="table-responsive">
                <table className="styled-table">
                  <thead>
                    <tr>
                      <th>{t("Rank")}</th>
                      <th>{t("Crop")}</th>
                      <th>{t("Decision Margin Score")}</th>
                      <th>{t("Classification Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.slice(0, 8).map((candidate, index) => (
                      <tr key={candidate.crop}>
                        <td>#{index + 1}</td>
                        <td>{name(candidate.crop)}</td>
                        <td><code>{candidate.decision_score}</code></td>
                        <td>
                          {index === 0 && cropResult.seasonal_candidates?.length ? (
                            <span className="badge badge-success">
                              <CheckCircle size={12} />
                              {t("Seasonal planning choice")}
                            </span>
                          ) : (
                            <span className="badge">{t(index === 0 ? "Top-ranked crop" : "Alternative label")}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : <p>{t("The detailed crop ranking is unavailable right now.")}</p>}
        </div>
      </details>
    </div>
  );
}
