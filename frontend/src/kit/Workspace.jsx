import MandiTicker from "../components/MandiTicker";
import useMandiFeed from "../components/useMandiFeed";
import "../components/mandi-board.css";
import LiveMandiPrices from "../components/LiveMandiPrices";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Bookmark, ChevronDown, Info, Sprout, TrendingUp, Store, Wheat } from "lucide-react";
import FieldEstimateForm from "../components/FieldEstimateForm";
import CropRecommendationsSection from "../components/CropRecommendationsSection";
import YieldProductionSection from "../components/YieldProductionSection";
import PredictionSection, { PredictionResult } from "../components/PredictionSection";
import { readPlans, readRecentResults, recordResult, savePlan, storageScope } from "../farmStorage";
import { useLanguage } from "../i18n";
import cropPhotos from "../cropPhotos.json";
import { PageFrame } from "./PageFrame";
import { asset, profileUrl, publicAsset, resultUrl, savedPlansUrl, toolUrl } from "./paths";

const tools = {
  "crop-yield": {
    label: "Crop yield prediction",
    theme: "yield",
    icon: TrendingUp,
    photo: asset("fields.webp"),
    description: "Estimate yield per hectare and total harvest for your field.",
    instructions: "Enter your field details to estimate yield and total production.",
    reading: "Yield is in tonnes per hectare. We multiply it by your field area to estimate your total harvest.",
  },
  "crop-suitability": {
    label: "Crop suitability",
    theme: "suitability",
    icon: Sprout,
    photo: publicAsset("images/wheat-shoots.webp"),
    description: "Find crops that match your soil, climate and growing season.",
    instructions: "Use your soil report and the total rainfall for your growing season.",
    reading: "Suggestions use your soil and weather inputs and records for your growing season. Check local conditions before planting.",
  },
  "mandi-prices": {
    label: "Mandi prices",
    theme: "mandi",
    icon: Store,
    photo: publicAsset(cropPhotos.onion.path),
    credit: cropPhotos.onion,
    description: "See monthly price estimates for crops in Haryana and Punjab.",
    instructions: "Choose a crop and state to see the forecast from past mandi prices.",
    reading: "Prices are in rupees per quintal. The forecast is for the month after the latest available market records for that crop and state.",
  },
  "post-harvest-loss": {
    label: "Post-harvest loss",
    theme: "loss",
    icon: Wheat,
    photo: publicAsset(cropPhotos.potato.path),
    credit: cropPhotos.potato,
    description: "Estimate the share of a crop that may be lost after harvest.",
    instructions: "Choose a crop and state. The estimate uses published NABCONS study data.",
    reading: "The 100 kg illustration shows how many kilograms could be lost from a 100 kg harvest. Actual losses depend on how the crop is handled and stored.",
  },
};

export const isTool = slug => Object.hasOwn(tools, slug);

function readView(slug) {
  const showingResult = location.pathname.replace(/\/$/, "") === resultUrl(slug).slice(0, -1);
  const params = new URLSearchParams(location.search);
  const savedId = params.get("plan");
  const recentId = params.get("result");
  const previous = history.state?.agriEstimate;
  let data = previous?.tool === slug && (previous.account ?? "") === storageScope() ? previous.data : null;
  if (showingResult && savedId) {
    data = readPlans().find(plan => plan.id === savedId && (plan.tool ?? "crop-suitability") === slug);
  } else if (showingResult && recentId) {
    data = readRecentResults().find(entry => entry.id === recentId && entry.tool === slug)?.data;
  }
  return { showingResult, data };
}

export default function Workspace({ slug }) {
  const { t } = useLanguage();
  const { label, theme, icon: Icon, photo, credit, description, instructions, reading } = tools[slug];
  const market = theme === "mandi";
  const mandiFeed = useMandiFeed(market);
  const kind = market ? "market" : theme === "loss" ? "loss" : null;
  const [view, setView] = useState(() => readView(slug));
  const [saveStatus, setSaveStatus] = useState("");
  const heading = useRef(null);
  const shouldFocus = useRef(false);
  const { showingResult, data } = view;

  useEffect(() => {
    function followHistory() {
      shouldFocus.current = true;
      setSaveStatus("");
      setView(readView(slug));
    }
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, [slug]);

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [showingResult]);

  function changeView(showResult, nextData) {
    const state = { agriEstimate: { tool: slug, account: storageScope(), data: nextData } };
    const recorded = !showResult || recordResult(slug, nextData);
    if (showResult) history.replaceState(state, "", location.href);
    history.pushState(state, "", showResult ? resultUrl(slug) : toolUrl(slug));
    shouldFocus.current = true;
    setSaveStatus("");
    setView({ showingResult: showResult, data: nextData, historyFailed: !recorded });
  }

  const guidance = (
    <details id="reading" className="workspace-reading estimate-guide" open={showingResult || undefined}>
      <summary><Info size={19} aria-hidden="true" />{t("How to read your results")}<ChevronDown size={17} aria-hidden="true" /></summary>
      <p>{t(reading)}</p>
      {market && <a href="https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi" target="_blank" rel="noopener noreferrer">
        {t("View source data")} <ArrowUpRight size={15} aria-hidden="true" />
      </a>}
    </details>
  );

  return (
    <PageFrame currentTool={slug} theme={theme} pageGuide={showingResult ? tools[slug].reading : tools[slug].instructions}>
      {market && <MandiTicker feed={mandiFeed} />}
      {showingResult ? (
        <section className="workspace-result section" aria-labelledby="workspace-title">
          <button type="button" className="workspace-back" onClick={() => changeView(false, data)}>
            <ArrowLeft size={17} aria-hidden="true" />{t("Edit inputs")}
          </button>
          <h1 id="workspace-title" ref={heading} tabIndex={-1}>{market ? t("Next-month mandi price forecast") : t("{{tool}} results", { tool: t(label) })}</h1>
          {data ? (
            <div className="tool-application result-surface">
              {kind ? (
                <PredictionResult kind={kind} result={data.prediction} state={data.state} />
              ) : theme === "yield" ? (
                <YieldProductionSection selectedPlan={data.plan} profile={data.profile} />
              ) : (
                <CropRecommendationsSection cropResult={data.cropResult} selectedPlan={data.plan} alternativePlans={data.alternatives} profile={data.profile} priceOverride={data.priceOverride} />
              )}
              {!kind && <div className="workspace-save">
                <button type="button" className="btn btn-secondary" disabled={saveStatus === "Plan saved on this browser."} onClick={() => setSaveStatus(savePlan(data, slug) ? "Plan saved on this browser." : "Could not save the plan on this browser.")}>
                  <Bookmark size={16} aria-hidden="true" />{t("Save plan")}
                </button>
                <a href={savedPlansUrl}>{t("Saved plans")} <span aria-hidden="true">→</span></a>
                {saveStatus && <span role="status">{t(saveStatus)}</span>}
              </div>}
              <div className="workspace-history-link">
                <a href={profileUrl + "#result-history"}>{t("View result history")} <span aria-hidden="true">→</span></a>
                {view.historyFailed && <p role="status">{t("This result could not be saved in your history.")}</p>}
              </div>
            </div>
          ) : <p className="missing-result">{t("Run an estimate to see your results here.")}</p>}
          {guidance}
        </section>
      ) : (
        <>
          <section className="workspace-hero section" aria-labelledby="workspace-title">
            <div className="workspace-hero-copy">
              <span className="workspace-hero-icon"><Icon size={24} aria-hidden="true" /></span>
              <h1 id="workspace-title" ref={heading} tabIndex={-1}>{t(label)}</h1>
              <p className="workspace-description">{t(market ? "See the latest reported mandi prices and monthly crop price estimates." : description)}</p>
            </div>
            <figure className="workspace-photo">
              <img src={photo} alt="" width="900" height="550" />
              {credit && <figcaption>
                <a href={credit.source} target="_blank" rel="noreferrer">{t("Photo source and license")}</a>
                <span> · {credit.artist} · </span>
                {credit.licenseUrl ? <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> : credit.license}
              </figcaption>}
            </figure>
          </section>
          <section id="workspace" className="workspace-content" aria-label={t("What to enter")}>
            {market && <LiveMandiPrices feed={mandiFeed} />}
            {kind ? (
              <div className="estimate-layout estimate-layout-short">
                <div className="tool-application estimate-form">
                  <div className="estimate-heading">
                    <span className="estimate-heading-icon"><Icon size={21} aria-hidden="true" /></span>
                    <h2>{t(market ? "Next-month mandi price forecast" : "Crop and state")}</h2>
                  </div>
                  <p className="workspace-instructions">{t(instructions)}</p>
                  <PredictionSection kind={kind} initialResult={data} onResult={result => changeView(true, result)} />
                </div>
                <div className="estimate-aside">{guidance}</div>
              </div>
            ) : (
              <FieldEstimateForm
                isYield={theme === "yield"} initialProfile={data?.profile}
                onResult={result => changeView(true, result)} guidance={guidance}
              />
            )}
          </section>
        </>
      )}
    </PageFrame>
  );
}
