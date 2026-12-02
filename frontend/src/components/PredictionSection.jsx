import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Square, Volume2 } from "lucide-react";
import { LocalizedText, useLanguage, useLocalizedValidation } from "../i18n";
import { request } from "../api";
import CropPhoto from "./CropPhoto";
import DownloadResultReport from "./DownloadResultReport";
import HarvestLossVisual from "./HarvestLossVisual";

export default function PredictionSection({ kind, initialResult, onResult }) {
  const { t, name } = useLanguage();
  const validation = useLocalizedValidation();
  const [options, setOptions] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [crop, setCrop] = useState(initialResult?.crop ?? "");
  const [state, setState] = useState(initialResult?.state ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  const market = kind === "market";

  useEffect(() => {
    let active = true;
    mounted.current = true;
    request(market ? "/market-options" : "/loss-options")
      .then(data => { if (active) setOptions(data); })
      .catch(() => { if (active) setError("Unable to load crop choices."); });
    return () => { active = false; mounted.current = false; };
  }, [market, attempt]);

  const crops = market ? Object.keys(options ?? {}) : options?.crops ?? [];
  const states = market ? options?.[crop] ?? [] : options?.states?.filter(item => ["Haryana", "Punjab"].includes(item)) ?? [];
  const regionLabel = value => value === "All" ? t("All recorded states") : name(value);

  async function predict(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const prediction = await request(market ? "/market-forecast" : "/loss-analysis", { crop, state });
      if (mounted.current) onResult({ crop, state, prediction });
    } catch (failure) {
      if (mounted.current) setError(failure.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <section className="card">
      {!options && !error && <p role="status">{t("Loading crop choices…")}</p>}
      <form {...validation} onSubmit={predict}>
        <fieldset disabled={busy || !options} className="estimate-fieldset">
          <div className="grid-2">
            <label className="form-group">
              <span className="form-label">{t("Crop")}</span>
              <select className="form-control" aria-label={t("Crop")} required value={crop} onChange={event => {
                setCrop(event.target.value);
                setState("");
                setError("");
              }}>
                <option value="">{t("Choose crop")}</option>
                {crops.map(item => <option key={item} value={item}>{name(item)}</option>)}
              </select>
            </label>
            <label className="form-group">
              <span className="form-label">{t(market ? "Region" : "State")}</span>
              <select className="form-control" aria-label={t(market ? "Region" : "State")} required disabled={!crop} value={state} onChange={event => {
                setState(event.target.value);
                setError("");
              }}>
                <option value="">{t(market ? "Choose region" : "Choose state")}</option>
                {states.map(item => <option key={item} value={item}>{regionLabel(item)}</option>)}
              </select>
            </label>
          </div>
          <div className="prediction-form-actions">
            <button className="btn btn-primary estimate-submit" type="submit">
              {t(busy ? "Calculating…" : market ? "Estimate mandi price" : "Estimate post-harvest loss")}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </fieldset>
      </form>
      {error && <div className="prediction-form-error">
        <p role="alert" className="alert alert-warning"><LocalizedText text={error} /></p>
        {!options && <button type="button" className="btn btn-secondary" onClick={() => {
          setError("");
          setAttempt(previous => previous + 1);
        }}>{t("Try again")}</button>}
      </div>}
    </section>
  );
}


export function PredictionResult({ kind, result, state }) {
  const { t, name, language } = useLanguage();
  const [voices, setVoices] = useState([]);
  const [playing, setPlaying] = useState(false);
  const utterance = useRef(null);
  const market = kind === "market";
  const regionLabel = value => value === "All" ? t("All recorded states") : name(value);

  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const updateVoices = () => setVoices(speech.getVoices());
    updateVoices();
    speech.addEventListener("voiceschanged", updateVoices);
    return () => speech.removeEventListener("voiceschanged", updateVoices);
  }, []);

  useEffect(() => {
    setPlaying(false);
    return () => {
      if (!utterance.current) return;
      utterance.current = null;
      window.speechSynthesis.cancel();
    };
  }, [result, language]);

  const value = market ? "₹" + result.predicted_price.toLocaleString("en-IN") : result.loss_percentage + "%";
  const unit = t(market ? "per quintal" : "estimated loss");
  const recordedPrices = (result?.history ?? []).map(entry => entry.price).filter(Number.isFinite);

  const voice = voices.find(item => item.lang.toLowerCase().split(/[-_]/)[0] === language);

  function readResult() {
    const speech = window.speechSynthesis;
    if (utterance.current) {
      utterance.current = null;
      speech.cancel();
      setPlaying(false);
      return;
    }
    const message = new SpeechSynthesisUtterance(`${name(result.crop)}. ${value} ${unit}`);
    message.lang = language === "en" ? "en-IN" : `${language}-IN`;
    message.voice = voice;
    message.onend = message.onerror = () => {
      if (utterance.current !== message) return;
      utterance.current = null;
      setPlaying(false);
    };
    speech.cancel();
    utterance.current = message;
    setPlaying(true);
    speech.speak(message);
  }

  return (
    <div className="prediction-result">
      <div className="prediction-result-overview">
        <div>
          <h2>{name(result.crop)} · {regionLabel(state)}</h2>
          <p className="metric-value">{value} <small>{unit}</small></p>
          <p><LocalizedText text={result.source} /></p>
          {voice && (
            <button type="button" className="btn btn-secondary result-listen" onClick={readResult}>
              {playing ? <Square size={17} aria-hidden="true" /> : <Volume2 size={19} aria-hidden="true" />}
              {t(playing ? "Stop audio" : "Listen to result")}
            </button>
          )}
        </div>
        <CropPhoto key={result.crop} crop={result.crop} />
      </div>
      {!market && <HarvestLossVisual loss={result.loss_percentage} />}
      <DownloadResultReport
        kind={kind}
        title={t(market ? "Market prices" : "Post-harvest loss")}
        details={`${name(result.crop)} · ${regionLabel(result.state ?? state)}`}
        value={market ? `${value} ${unit}` : value}
        sections={[
          {
            heading: t("Data and coverage"),
            rows: market ? [
              [t("Data source"), "AGMARKNET"],
              [t("Region"), regionLabel(result.state ?? state)],
              [t("Price basis"), t("Historical monthly price estimate")],
              ...(recordedPrices.length ? [[
                t("Recent monthly prices (low to high)"),
                `₹${Math.min(...recordedPrices).toLocaleString("en-IN")} – ₹${Math.max(...recordedPrices).toLocaleString("en-IN")} ${unit}`,
              ]] : []),
            ] : [
              [t("Data source"), t("Published NABCONS post-harvest loss study")],
              [t("State"), regionLabel(result.state ?? state)],
              [t("What the estimate covers"), t("Overall loss after harvest")],
            ],
          },
          {
            heading: t("How this was calculated"),
            text: t(market
              ? result.source
              : "The model uses published study values for different crops and states to estimate total post-harvest loss."),
          },
          {
            heading: t("How to read this estimate:"),
            text: t(market
              ? "Estimated from past AGMARKNET mandi records. Check the current price with your mandi before selling."
              : "Expected share of the harvest lost, based on the published NABCONS study. Actual loss can vary by farm."),
          },
        ]}
      />
    </div>
  );
}
