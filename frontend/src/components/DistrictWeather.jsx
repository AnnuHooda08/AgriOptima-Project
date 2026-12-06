import React, { useEffect, useState } from "react";
import { ArrowRight, Cloud, CloudFog, CloudLightning, CloudRain, Droplets, MapPin, RefreshCw, Snowflake, Sun } from "lucide-react";
import { weatherUrl } from "../kit/paths";
import { request } from "../api";
import { useLanguage } from "../i18n";

const days = ["Today", "Tomorrow", "Day after tomorrow"];
const refreshInterval = 10 * 60 * 1000;
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const show = (value, unit) => Number.isFinite(value) ? `${number.format(value)}${unit}` : "—";

function weatherCondition(code) {
  if (code === 0) return [Sun, "Clear"];
  if (code >= 95) return [CloudLightning, "Thunderstorms"];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return [Snowflake, "Snow"];
  if ([45, 48].includes(code)) return [CloudFog, "Fog"];
  if (code >= 51) return [CloudRain, "Rain"];
  return [Cloud, code === null ? "Current conditions" : "Cloudy"];
}

export default function DistrictWeather({ state, district, compact = false }) {
  const { t, name } = useLanguage();
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    const path = "/weather?" + new URLSearchParams({ state, district });
    async function load() {
      setLoading(true);
      try {
        const data = await request(path);
        if (active) setWeather(data);
      } catch {
        if (active) setWeather(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, refreshInterval);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [state, district, refresh]);

  const [Icon, condition] = weatherCondition(weather?.condition ?? null);
  const place = name(district, district.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()));
  const forecastUrl = weatherUrl + "?" + new URLSearchParams({ state, district });
  const today = weather?.forecast[0];

  if (compact) {
    return (
      <aside id="weather" className="field-weather" aria-label={t("District weather")}>
        <h2>{t("District weather")}</h2>
        <p className="field-weather-location"><MapPin size={15} aria-hidden="true" />{place} · {name(state)}</p>
        {weather ? (
          <div className="field-weather-current">
            <span key={`${state}/${district}/${condition}`} className="weather-scene" data-weather={condition} aria-hidden="true">
              <Icon className="weather-icon-motion" data-weather={condition} size={35} />
            </span>
            <div><strong>{show(weather.temperature, "°C")}</strong><span>{t(condition)}</span></div>
          </div>
        ) : <p role="status">{t(loading ? "Loading district weather…" : "Weather is temporarily unavailable.")}</p>}
        {today && (
          <dl className="field-weather-today">
            <div><dt>{t("Today’s high / low")}</dt><dd>{show(today.high, "°")} / {show(today.low, "°C")}</dd></div>
            <div><dt>{t("Rain chance")}</dt><dd>{show(today.rain_chance, "%")}</dd></div>
          </dl>
        )}
        <a href={forecastUrl}>{t("View full forecast")} <ArrowRight size={16} aria-hidden="true" /></a>
        <p className="field-weather-note">{t("Use seasonal weather in the estimate. This forecast is for the next few days.")}</p>
      </aside>
    );
  }

  return (
    <section id="weather" className="card district-weather" aria-label={t("District weather")}>
      <div className="district-weather-heading">
        <div>
          <h2>{place} · {name(state)}</h2>
        </div>
        <button
          className="btn btn-secondary"
          type="button"
          disabled={loading}
          onClick={() => setRefresh(previous => previous + 1)}
        >
          <RefreshCw size={15} aria-hidden="true" />{t("Refresh weather")}
        </button>
      </div>
      {weather ? (
        <div className="district-weather-grid" aria-live="polite">
          <article className="district-weather-now">
            <span key={`${state}/${district}/${condition}`} className="weather-scene" data-weather={condition} aria-hidden="true">
              <Icon className="weather-icon-motion" data-weather={condition} size={28} />
            </span>
            <div>
              <h3>{t("Now")} · {t(condition)}</h3>
              <strong>{show(weather.temperature, "°C")}</strong>
            </div>
            <p>{t("Relative humidity")} {show(weather.humidity, "%")}</p>
          </article>
          {weather.forecast.slice(0, days.length).map((day, index) => (
            <article className="district-weather-day" key={days[index]}>
              <h3>{t(days[index])}</h3>
              <strong>{show(day.high, "°")} / {show(day.low, "°C")}</strong>
              <p><Droplets size={14} aria-hidden="true" /> {t("Rain chance")} {show(day.rain_chance, "%")}</p>
              <p>{t("Expected rain")} {show(day.rain_mm, " mm")}</p>
            </article>
          ))}
        </div>
      ) : (
        <p role="status">{t(loading ? "Loading district weather…" : "Weather is temporarily unavailable.")}</p>
      )}
      <p className="district-weather-source">
        {t("Forecast for the district town.")}{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      </p>
    </section>
  );
}
