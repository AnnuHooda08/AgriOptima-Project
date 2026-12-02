import React from "react";
import { useLanguage } from "../i18n";

export default function HarvestLossVisual({ loss }) {
  const { t } = useLanguage();
  if (!Number.isFinite(loss) || loss < 0 || loss > 100) return null;

  // A loss of x percent is x kilograms out of a 100 kg example harvest.
  const kept = Number((100 - loss).toFixed(3));

  return (
    <figure className="harvest-loss-visual">
      <figcaption>{t("Out of 100 kg harvested")}</figcaption>
      <div className="harvest-loss-bar" aria-hidden="true">
        <div className="harvest-kept" style={{ width: `${kept}%` }} />
        <div className="harvest-lost" style={{ width: `${loss}%` }} />
      </div>
      <div className="harvest-loss-legend">
        <div>
          <span className="harvest-kept" aria-hidden="true" />
          <p><strong>{kept} kg</strong> {t("estimated to remain")}</p>
        </div>
        <div>
          <span className="harvest-lost" aria-hidden="true" />
          <p><strong>{loss} kg</strong> {t("estimated loss")}</p>
        </div>
      </div>
    </figure>
  );
}
