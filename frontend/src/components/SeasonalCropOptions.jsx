import React from "react";
import { useLanguage } from "../i18n";

export default function SeasonalCropOptions({ selectedPlan, alternativePlans }) {
  const { t, name } = useLanguage();
  if (!selectedPlan || !alternativePlans.length) return null;

  const plans = [selectedPlan, ...alternativePlans];
  const maximum = Math.max(1, ...plans.map(plan => plan.predicted_yield_tonnes_per_ha));

  return (
    <section className="seasonal-options">
      <h3>{t("Compare crops for this season")}</h3>
      <p>{t("Crops are listed in suitability order for the same field. The bars show the estimated harvest per hectare.")}</p>
      <ul>
        {plans.map((plan, index) => (
          <li key={plan.crop} style={{ "--crop-order": Math.min(index, 5) }} className={index === 0 ? "seasonal-option-primary" : ""}>
            <div>
              <strong>#{index + 1} · {name(plan.crop)}</strong>
              {index === 0 && <span className="badge badge-success">{t("Recommended crop")}</span>}
            </div>
            <div className="seasonal-option-track" aria-hidden="true">
              <div style={{ width: `${100 * plan.predicted_yield_tonnes_per_ha / maximum}%` }} />
            </div>
            <span>{plan.predicted_yield_tonnes_per_ha} t/ha</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
