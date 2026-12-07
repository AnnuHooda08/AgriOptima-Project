import React, { useRef, useState } from "react";
import { ChevronDown, Download, FileText, FileUp } from "lucide-react";
import { useLanguage } from "../i18n";
import { readField, writeField } from "../farmStorage";
import { publicAsset } from "../kit/paths";
import { DISTRICTS } from "./FarmProfileSection";
import { extractSoilCard } from "./extractSoilCard";
import { readSoilCard } from "./soilCardReadings.mjs";

const labels = {
  N: "Nitrogen (N)", P: "Phosphorus (P)", K: "Potassium (K)", ph: "Soil pH",
  temperature: "Demo temperature", humidity: "Demo humidity", rainfall: "Demo rainfall",
  location: "Field location", season: "Growing season", area_ha: "Cultivated area",
};
const samples = ["Ambala", "Karnal", "Ludhiana", "Bathinda"];
const demoSamples = ["Hisar", "Sirsa", "Bhiwani"];
const units = { N: "kg/ha", P: "kg/ha", K: "kg/ha", area_ha: "ha", temperature: "°C", humidity: "%", rainfall: "mm" };
const maxSize = 10 * 1024 * 1024;

export default function SoilCardImport({ onSaved }) {
  const { t, name, language } = useLanguage();
  const requestId = useRef(0);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState(null);
  const [included, setIncluded] = useState([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const format = new Intl.NumberFormat(`${language}-IN`, { maximumFractionDigits: 6 });

  async function importCard(file) {
    const id = ++requestId.current;
    setFileName(file.name);
    setPreview(null);
    setIncluded([]);
    setError("");
    setStatus("");
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(file.name) || !file.size || file.size > maxSize) {
      setError("Choose a PDF, JPG, PNG or WebP file up to 10 MB.");
      return;
    }
    setStatus("Reading soil card…");
    try {
      const card = readSoilCard(await extractSoilCard(file));
      if (id !== requestId.current) return;
      const state = Object.keys(DISTRICTS).find(item => item.toLowerCase() === card.state.toLowerCase());
      const district = DISTRICTS[state]?.find(item => item === card.district.toUpperCase());
      const values = {
        ...card.values,
        ...(state && district ? { location: { state, district } } : {}),
        ...(card.season ? { season: card.season } : {}),
        ...(card.area !== null ? { area_ha: card.area } : {}),
      };
      if (!Object.keys(values).length) setError("No compatible readings found. Try a clearer card or enter the readings manually.");
      setPreview({ values, skipped: card.skipped });
      setIncluded(Object.keys(values));
      setStatus("");
    } catch {
      if (id !== requestId.current) return;
      setStatus("");
      setError("Could not read this soil card. Try an unlocked PDF of up to four pages or a clearer photo.");
    }
  }

  function applyCard() {
    const updates = Object.fromEntries(included.filter(key => key !== "location").map(key => [key, preview.values[key]]));
    if (included.includes("location")) Object.assign(updates, preview.values.location);
    if (!writeField({ ...readField(), ...updates })) {
      setError("Could not save this profile on this browser.");
      return;
    }
    setPreview(null);
    setError("");
    setStatus("Soil card details saved. They will appear in your next crop estimate.");
    onSaved();
  }

  function display(key, value) {
    if (key === "location") return `${name(value.district, value.district.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()))}, ${name(value.state)}`;
    if (key === "season") return name(value);
    return [format.format(value), units[key]].filter(Boolean).join(" ");
  }

  return (
    <section className="soil-card-import" aria-labelledby="soil-card-title">
      <div className="soil-card-import-heading">
        <span className="soil-card-icon"><FileText size={25} aria-hidden="true" /></span>
        <div>
          <h2 id="soil-card-title">{t("Upload a Soil Health Card")}</h2>
          <p>{t("Prefill soil and field readings for Crop Suitability and Crop Yield.")}</p>
        </div>
      </div>
      <label className="soil-card-picker">
        <span className="soil-card-picker-symbol"><FileUp size={26} aria-hidden="true" /></span>
        <span className="soil-card-picker-copy">
          <strong>{t("Choose soil card")}</strong>
          <small>{t("PDF or photo · up to 10 MB · read on this device")}</small>
        </span>
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          aria-label={t("Choose soil card")} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void importCard(file);
          }} />
      </label>
      {fileName && <p className="soil-card-file">{fileName}</p>}
      {status && <p role="status">{t(status)}</p>}
      {error && <p className="profile-error" role="alert">{t(error)}</p>}
      {preview && (
        <div className="soil-card-preview">
          {Object.keys(preview.values).length > 0 && (
            <>
              <h3>{t("Review extracted readings")}</h3>
              <p>{t("Check these against the card and uncheck any reading you want to leave out.")}</p>
              {"rainfall" in preview.values && <p>{t("Demo weather values are fictional assumptions for reproducing this example.")}</p>}
              <div className="soil-card-readings">
                {Object.entries(preview.values).map(([key, value]) => (
                  <label key={key}>
                    <input type="checkbox" checked={included.includes(key)}
                      onChange={event => {
                        const checked = event.target.checked;
                        setIncluded(previous => checked ? [...previous, key] : previous.filter(item => item !== key));
                      }} />
                    <span>{t(labels[key])}<strong>{display(key, value)}</strong></span>
                  </label>
                ))}
              </div>
              <p>{t("Verify that N, P and K use the same measurement basis as your model inputs before applying.")}</p>
              <button className="btn btn-primary" type="button" disabled={!included.length} onClick={applyCard}>{t("Apply selected readings")}</button>
            </>
          )}
          {preview.skipped.length > 0 && <p>{t("Skipped because the units, range or reading could not be verified: {{fields}}", {
            fields: preview.skipped.map(key => t(labels[key])).join(", "),
          })}</p>}
        </div>
      )}
      <details className="soil-card-samples">
        <summary>
          <Download size={19} aria-hidden="true" />
          <span>{t("Download sample soil cards")}</span>
          <ChevronDown size={17} className="soil-card-chevron" aria-hidden="true" />
        </summary>
        <p>{t("Fictional examples for testing the upload.")}</p>
        <ul className="soil-card-sample-list">
          {[...samples.map(city => [city, false]), ...demoSamples.map(city => [city, true])].map(([city, demo]) => (
            <li key={city}>
              <a href={publicAsset(`soil-cards/${demo ? "demo-" : ""}${city.toLowerCase()}.pdf`)} download>
                <FileText size={17} aria-hidden="true" />
                <span><strong>{name(city)}</strong><small>{demo ? `${t("Demo")} PDF` : "PDF"}</small></span>
                <Download size={15} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
