import React, { useState } from "react";
import { Calculator, RotateCcw } from "lucide-react";
import { useLanguage } from "../i18n";

const units = [
  ["tonnes", 1],
  ["quintals", 10],
  ["kilograms", 1000],
];
const format = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export default function HarvestAreaCalculator({ plan }) {
  const { t, name } = useLanguage();
  const originalArea = plan.cultivated_area_ha;
  const rate = plan.predicted_yield_tonnes_per_ha;
  const [area, setArea] = useState(String(originalArea));
  const [unit, setUnit] = useState("tonnes");
  const factor = units.find(([key]) => key === unit)[1];
  const areaNumber = Number(area);
  const validArea = Number.isFinite(areaNumber) && areaNumber >= 0.1 && areaNumber <= 1000;
  const tonnes = areaNumber === originalArea ? plan.gross_production_tonnes : rate * areaNumber;

  return (
    <section className="harvest-calculator">
      <div className="harvest-calculator-heading">
        <Calculator size={20} aria-hidden="true" />
        <h3>{t("Harvest calculator")}</h3>
      </div>
      <p>{t("Try a different area for {{crop}} at the same estimated yield of {{rate}} t/ha.", {
        crop: name(plan.crop), rate,
      })}</p>
      <div className="harvest-calculator-grid">
        <label className="form-group">
          <span className="form-label">{t("Area to try")} <small>{t("hectares")}</small></span>
          <input
            className="form-control"
            type="number"
            min="0.1"
            max="1000"
            step="any"
            value={area}
            onChange={event => setArea(event.target.value)}
          />
        </label>
        <label className="form-group">
          <span className="form-label">{t("Show harvest in")}</span>
          <select className="form-control" value={unit} onChange={event => setUnit(event.target.value)}>
            {units.map(([key]) => <option value={key} key={key}>{t(key)}</option>)}
          </select>
        </label>
        <div className="harvest-calculator-result" aria-live="polite">
          <span>{t("Estimated total harvest")}</span>
          {validArea
            ? <strong>{format.format(tonnes * factor)} <small>{t(unit)}</small></strong>
            : <p>{t("Enter an area from 0.1 to 1,000 hectares.")}</p>}
        </div>
      </div>
      <button
        className="text-button"
        type="button"
        disabled={area === String(originalArea)}
        onClick={() => setArea(String(originalArea))}
      >
        <RotateCcw size={14} aria-hidden="true" />
        {t("Use my original area")}
      </button>
    </section>
  );
}
