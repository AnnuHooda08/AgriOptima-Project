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
      <div className="harvest-bag-stage" key={loss}>
        <div className="harvest-bag harvest-bag-full" aria-hidden="true">100 kg</div>
        <div className="harvest-portion">
          <div className="harvest-bag harvest-bag-kept" style={{ "--portion": kept / 100 }} aria-hidden="true" />
          <p><strong>{kept} kg</strong> {t("estimated to remain")}</p>
        </div>
        <div className="harvest-portion">
          <div className="harvest-bag harvest-bag-lost" style={{ "--portion": loss / 100 }} aria-hidden="true" />
          <p><strong>{loss} kg</strong> {t("estimated loss")}</p>
        </div>
      </div>
      <div className="harvest-loss-bar" aria-hidden="true">
        <div className="harvest-kept" style={{ width: `${kept}%` }} />
        <div className="harvest-lost" style={{ width: `${loss}%` }} />
      </div>
    </figure>
  );
}
