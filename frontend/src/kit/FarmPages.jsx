import React, { useState } from "react";
import { ArrowRight, Bookmark, Download, Trash2 } from "lucide-react";
import DistrictWeather from "../components/DistrictWeather";
import { DISTRICTS } from "../components/FarmProfileSection";
import { deletePlan, readField, readPlans } from "../farmStorage";
import { useLanguage } from "../i18n";
import { PageFrame } from "./PageFrame";
import { resultUrl, toolUrl } from "./paths";

const districtLabel = value => value.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());

export function WeatherPage() {
  const { t, name } = useLanguage();
  const [location, setLocation] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    const state = query.get("state");
    const district = query.get("district");
    return Object.hasOwn(DISTRICTS, state) && DISTRICTS[state].includes(district)
      ? { state, district }
      : readField();
  });
  const { state, district } = location;
  return (
    <PageFrame currentPage="weather">
      <section className="utility-page section">
        <h1>{t("District weather")}</h1>
        <p>{t("Choose a district to see current conditions and the next three days.")}</p>
        <div className="tool-application">
          <div className="utility-filters grid-2">
            <label className="form-group">
              <span className="form-label">{t("State")}</span>
              <select className="form-control" aria-label={t("State")} value={state} onChange={event => {
                const next = event.target.value;
                setLocation({ state: next, district: DISTRICTS[next][0] });
              }}>
                {Object.keys(DISTRICTS).map(item => <option key={item} value={item}>{name(item)}</option>)}
              </select>
            </label>
            <label className="form-group">
              <span className="form-label">{t("District")}</span>
              <select className="form-control" aria-label={t("District")} value={district} onChange={event => setLocation({ state, district: event.target.value })}>
                {DISTRICTS[state].map(item => <option key={item} value={item}>{name(item, districtLabel(item))}</option>)}
              </select>
            </label>
          </div>
          <DistrictWeather key={`${state}:${district}`} state={state} district={district} />
        </div>
      </section>
    </PageFrame>
  );
}

export function SavedPlansPage() {
  const { t, name, language } = useLanguage();
  const [plans, setPlans] = useState(readPlans);
  const [error, setError] = useState(false);

  function remove(id) {
    const updated = deletePlan(id);
    setError(!updated);
    if (updated) setPlans(readPlans());
  }

  return (
    <PageFrame currentPage="saved-plans" pageClass="saved-plans-page">
      <section className="utility-page section">
        <h1>{t("Saved plans")}</h1>
        <p>{t("Up to ten snapshots. Export a copy to keep it outside this browser.")}</p>
        <div className="tool-application">
          {error && <p className="alert alert-error" role="alert">{t("Unable to update browser storage.")}</p>}
          {plans.length === 0 ? (
            <div className="utility-empty">
              <Bookmark size={28} aria-hidden="true" />
              <h2>{t("No saved plans on this browser.")}</h2>
              <a className="workspace-action" href={toolUrl("crop-suitability")}>
                {t("Crop suitability")} <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
          ) : (
            <ul className="saved-estimates">
              {plans.map(entry => {
                const { crop } = entry.plan;
                const { district, state, season } = entry.profile;
                const tool = entry.tool === "crop-yield" ? entry.tool : "crop-suitability";
                const file = "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(entry, null, 2));
                return (
                  <li key={entry.id}>
                    <div>
                      <h2>{name(crop)}</h2>
                      <p>{name(district, districtLabel(district))} · {name(state)} · {name(season)}</p>
                      {entry.date && <time dateTime={entry.date}>{new Date(entry.date).toLocaleDateString(`${language}-IN`)}</time>}
                    </div>
                    <div className="saved-estimate-actions">
                      <a className="btn btn-secondary" href={`${resultUrl(tool)}?plan=${encodeURIComponent(entry.id)}`}>{t("Open")}</a>
                      <a className="btn btn-secondary" href={file} download="AgriOptima-plan.json">
                        <Download size={16} aria-hidden="true" />{t("Export plan")}
                      </a>
                      <button type="button" className="btn btn-secondary" onClick={() => remove(entry.id)}>
                        <Trash2 size={16} aria-hidden="true" />{t("Delete")}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </PageFrame>
  );
}
