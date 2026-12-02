import React from "react";
import { ArrowDown, ArrowUpRight, Sprout, Store, TrendingUp, Wheat } from "lucide-react";
import { useLanguage } from "../i18n";
import { asset, homeUrl, marketImage, profileUrl, publicAsset, savedPlansUrl, toolUrl, weatherUrl } from "./paths";

const tools = [
  ["crop-yield", "yield", "Crop yield prediction", "Estimate yield per hectare and total harvest for your field.", asset("fields.webp"), TrendingUp],
  ["crop-suitability", "suitability", "Crop suitability", "Find crops that match your soil, climate and growing season.", publicAsset("images/wheat-shoots.webp"), Sprout],
  ["mandi-prices", "mandi", "Mandi prices", "See monthly price estimates from mandi records.", marketImage, Store],
  ["post-harvest-loss", "loss", "Post-harvest loss", "Estimate the share of a crop that may be lost after harvest.", publicAsset("images/crops/potato.webp"), Wheat],
];

export function OpeningFilm() {
  const { t } = useLanguage();
  return (
    <section className="opening-film" id="home" aria-labelledby="opening-title">
      <video id="opening-video" muted loop playsInline preload="auto" poster={asset("indian-farm-poster.webp")} data-src={asset("indian-farm-hero.mp4")} aria-hidden="true" tabIndex={-1} />
      <div className="opening-wash" aria-hidden="true" />
      <div className="opening-copy">
        <h1 id="opening-title">AgriOptima</h1>
        <p className="opening-subtitle">{t("Plan your next crop.")}</p>
        <a className="opening-action" href="#tools">{t("Explore the tools")} <ArrowDown size={19} aria-hidden="true" /></a>
      </div>
      <a className="opening-scroll" href="#welcome">{t("Scroll to explore")} <span aria-hidden="true">↓</span></a>
    </section>
  );
}

export function WelcomeReveal() {
  const { t } = useLanguage();
  return (
    <section className="hero scroll-story welcome-scroll" id="welcome" aria-labelledby="hero-title">
      <div className="welcome-stage">
        <h2 id="hero-title" className="sr-only">{t("Welcome to AgriOptima")}</h2>
        <div className="welcome-heading welcome-heading-top" aria-hidden="true">
          <span>AgriOptima</span><span>{t("welcomes you")}</span>
        </div>
        <div className="welcome-heading welcome-heading-bottom" aria-hidden="true">
          <span>AgriOptima</span><span>{t("welcomes you")}</span>
        </div>
        <div className="welcome-film hero-image" aria-hidden="true">
          <video id="hero-video" muted loop playsInline preload="none" poster={asset("indian-farm-poster.webp")} data-src={asset("indian-farm-hero.mp4")} tabIndex={-1} />
          <div className="welcome-film-wash" />
        </div>
        <p className="welcome-scroll-cue">{t("Scroll to explore")} <span aria-hidden="true">↓</span></p>
      </div>
    </section>
  );
}

export function About() {
  const { t } = useLanguage();
  return (
    <section className="intro section" id="approach">
      <div className="intro-grid reveal">
        <h2>{t("Plan around your field.")}</h2>
        <div>
          <p className="lead">{t("Start with your location and what you want to know.")}</p>
          <p>{t("Use the tools to explore what to grow, how much you might harvest, and what you might get at the mandi. See your district weather and revisit your saved plans here too.")}</p>
          <a className="underlink" href={savedPlansUrl}>{t("Saved plans")} <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>
  );
}

export function ToolDirectory() {
  const { t } = useLanguage();
  return (
    <section className="tools section" id="tools" aria-labelledby="tools-title">
      <h2 id="tools-title" tabIndex={-1}>{t("Farm tools")}</h2>
      <ul className="tool-directory">
        {tools.map(([slug, id, title, description, image, Icon]) => (
          <li key={slug}>
            <a id={`tool-${id}`} className="directory-card" href={toolUrl(slug)} aria-labelledby={`tool-title-${id}`}>
              <span className="directory-photo">
                <img src={image} width="800" height="450" alt="" loading="lazy" />
                <span className="directory-icon"><Icon size={20} aria-hidden="true" /></span>
              </span>
              <span className="directory-copy">
                <span className="tool-card-title" id={`tool-title-${id}`}>{t(title)}</span>
                <span className="tool-card-description">{t(description)}</span>
                <span className="directory-action">{t("Open tool")} <ArrowUpRight size={17} aria-hidden="true" /></span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const resultNotes = [
  ["Yield and total harvest", "Yield is in tonnes per hectare. We multiply it by your field area to estimate your total harvest."],
  ["Crop suggestions", "Suggestions use your soil and weather inputs and records for your growing season. Check local conditions before planting."],
  ["Weather and market prices", "District weather comes from Open-Meteo. Mandi forecasts use past market prices."],
];

export function Reading() {
  const { t } = useLanguage();
  return (
    <section className="reading section" id="reading">
      <div className="reading-image reveal">
        <img src={asset("fields.webp")} loading="lazy" alt={t("Rows of green crops")} />
      </div>
      <div className="reading-copy reveal">
        <h2>{t("How to read your results")}</h2>
        {resultNotes.map(([title, description]) => (
          <div className="reading-item" key={title}>
            <div><h3>{t(title)}</h3><p>{t(description)}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}

const faq = [
  ["Can I use this to estimate my next harvest?", "The yield estimate uses past district records. Compare it with the conditions on your own field."],
  ["Do all tools cover the same crops?", "Crop coverage varies by tool, state and available records. Choose a crop and region to see what is available."],
  ["What measurements do I enter for crop suitability?", "Enter N, P, K, soil pH, temperature, humidity and total rainfall for the growing season. Use the scale shown for each field."],
  ["How is a forecast made?", "When you submit, AgriOptima runs a trained model using your inputs. If the service is unavailable, the tool shows an error."],
  ["Where are my field details and saved plans stored?", "Your field settings and saved plans stay in this browser. The prediction service receives the inputs needed for your estimate."],
];

export function Questions() {
  const { t } = useLanguage();
  return (
    <section className="questions section" id="questions">
      <h2 className="reveal">{t("Common questions")}</h2>
      <div className="faq-list reveal">
        {faq.map(([question, answer]) => (
          <details key={question}><summary>{t(question)}</summary><p>{t(answer)}</p></details>
        ))}
      </div>
    </section>
  );
}

export function Closing() {
  const { t } = useLanguage();
  return (
    <section className="closing section reveal">
      <h2>{t("Check your district weather")}</h2>
      <a className="button earth" href={weatherUrl}>{t("View weather")} <span aria-hidden="true">↗</span></a>
    </section>
  );
}

export function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer>
      <a className="brand" href={homeUrl}>
        <img src={asset("mark.svg")} width="30" height="30" alt="" />Agri<span>Optima</span>
      </a>
      <a href={homeUrl + "#approach"}>{t("About AgriOptima")}</a>
      <a href={homeUrl + "#questions"}>{t("Common questions")}</a>
      <a href={weatherUrl}>{t("Weather")}</a>
      <a href={savedPlansUrl}>{t("Saved plans")}</a>
      <a href={profileUrl}>{t("My profile")}</a>
    </footer>
  );
}
