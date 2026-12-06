import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useLanguage } from "../i18n";

const states = ["Haryana", "Punjab"];
const pageSize = 12;
const unique = (rows, key) => [...new Set(rows.map(row => row[key]).filter(Boolean))].sort();

export default function LiveMandiPrices({ feed }) {
  const { t, name, language } = useLanguage();
  const { state, setState, current, refresh } = feed;
  const [district, setDistrict] = useState("");
  const [crop, setCrop] = useState("");
  const [limit, setLimit] = useState(pageSize);

  const rows = current?.rows ?? [];
  const byDistrict = district ? rows.filter(row => row.district === district) : rows;
  const matches = crop ? byDistrict.filter(row => row.commodity === crop) : byDistrict;
  const money = new Intl.NumberFormat(`${language}-IN`, { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
  const date = new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium", timeZone: "UTC" });

  return (
    <section className="live-mandi" aria-labelledby="live-mandi-title">
      <div className="live-mandi-heading">
        <div>
          <h2 id="live-mandi-title">{t("Latest reported mandi prices")}</h2>
          <p>{t("Wholesale prices in rupees per quintal (100 kg). Check the report date for each mandi.")}</p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={!current} onClick={() => {
          setDistrict("");
          setCrop("");
          setLimit(pageSize);
          refresh();
        }}>
          <RefreshCw size={16} aria-hidden="true" />{t("Refresh prices")}
        </button>
      </div>
      <div className="live-mandi-filters">
        <label><span>{t("State")}</span>
          <select aria-label={t("State")} value={state} onChange={event => {
            setState(event.target.value);
            setDistrict("");
            setCrop("");
            setLimit(pageSize);
          }}>
            {states.map(item => <option key={item} value={item}>{name(item)}</option>)}
          </select>
        </label>
        <label><span>{t("District")}</span>
          <select aria-label={t("District")} value={district} disabled={!rows.length} onChange={event => {
            setDistrict(event.target.value);
            setCrop("");
            setLimit(pageSize);
          }}>
            <option value="">{t("All districts")}</option>
            {unique(rows, "district").map(item => <option key={item} value={item}>{name(item)}</option>)}
          </select>
        </label>
        <label><span>{t("Crop")}</span>
          <select aria-label={t("Crop")} value={crop} disabled={!byDistrict.length} onChange={event => {
            setCrop(event.target.value);
            setLimit(pageSize);
          }}>
            <option value="">{t("All crops")}</option>
            {unique(byDistrict, "commodity").map(item => <option key={item} value={item}>{name(item)}</option>)}
          </select>
        </label>
      </div>
      {!current && <p role="status">{t("Loading reported prices…")}</p>}
      {current?.error && <p role="status">{t("Reported mandi prices are temporarily unavailable.")}</p>}
      {current?.rows && !matches.length && <p role="status">{t("No prices were reported for this selection in the latest update.")}</p>}
      {matches.length > 0 && (
        <div className="live-mandi-table" tabIndex={0} role="region" aria-labelledby="live-mandi-title">
          <table aria-labelledby="live-mandi-title">
            <thead><tr>
              <th scope="col">{t("Mandi")}</th>
              <th scope="col">{t("Crop")}</th>
              <th scope="col">{t("Modal price")}</th>
              <th scope="col">{t("Low–high")}</th>
              <th scope="col">{t("Report date")}</th>
            </tr></thead>
            <tbody>{matches.slice(0, limit).map((row, index) => {
              const reported = new Date(row.date);
              return (
                <tr key={index}>
                  <th scope="row">{row.market}<small>{name(row.district)}</small></th>
                  <td>{name(row.commodity)}<small>{[name(row.variety), name(row.grade)].filter(Boolean).join(" · ")}</small></td>
                  <td data-label={t("Modal price")}><strong>{money.format(row.modal_price)}</strong></td>
                  <td data-label={t("Low–high")}>{money.format(row.min_price)} – {money.format(row.max_price)}</td>
                  <td data-label={t("Report date")}>{Number.isNaN(reported.valueOf()) ? row.date : <time dateTime={row.date}>{date.format(reported)}</time>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      <div className="live-mandi-footer">
        <small>{t("Source:")} <a href="https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi">AGMARKNET</a> · <a href="https://api.dharun.dev/docs/mandi">India API</a></small>
        {limit < matches.length && <button type="button" className="btn btn-secondary" onClick={() => setLimit(value => value + pageSize)}>{t("Show more prices")}</button>}
      </div>
    </section>
  );
}
