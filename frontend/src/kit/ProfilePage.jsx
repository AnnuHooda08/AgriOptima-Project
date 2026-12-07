import React, { useEffect, useState } from "react";
import { ArrowRight, Bookmark, History, LogOut, MapPin, Pencil, Search, Sprout, Store, TrendingUp, UserRound, Wheat, X } from "lucide-react";
import { accountRequest, announceSessionChange, useAccount } from "../auth";
import SoilCardImport from "../components/SoilCardImport";
import { DISTRICTS } from "../components/FarmProfileSection";
import { deleteRecentResult, readFarmProfile, readField, readRecentResults, writeFarmProfile } from "../farmStorage";
import { useLanguage, useLocalizedValidation } from "../i18n";
import { PageFrame } from "./PageFrame";
import { loginUrl, publicAsset, resultUrl, savedPlansUrl, signupUrl, toolUrl } from "./paths";
import "./profile.css";

const resultTypes = {
  "crop-suitability": ["Crop suitability", Sprout],
  "crop-yield": ["Crop yield prediction", TrendingUp],
  "mandi-prices": ["Mandi prices", Store],
  "post-harvest-loss": ["Post-harvest loss", Wheat],
};

const districtLabel = value => value?.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());
const searchText = value => String(value ?? "").normalize("NFC").toLowerCase().trim();
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

function ProfileDetails({ onSaved }) {
  const { t, name } = useLanguage();
  const validation = useLocalizedValidation();
  const [identity, setIdentity] = useState(readFarmProfile);
  const [field, setField] = useState(readField);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const { displayName, farmName } = identity;
  const { state, district, season, area_ha } = field;

  function changeField(key, value) {
    setStatus("");
    setField(previous => ({ ...previous, [key]: value }));
  }

  function submit(event) {
    event.preventDefault();
    const profile = { displayName: displayName.trim(), farmName: farmName.trim() };
    const saved = writeFarmProfile({ ...readField(), state, district, season, area_ha: Number(area_ha) }, profile);
    if (saved) {
      setIdentity(profile);
      onSaved();
    }
    setFailed(!saved);
    setStatus(saved ? "Profile saved." : "Could not save this profile on this browser.");
  }

  return (
    <section className="tool-application farm-profile-details" aria-labelledby="profile-details-title">
      <h2 id="profile-details-title">{t("Your details")}</h2>
      <form {...validation} onSubmit={submit}>
        <div className="grid-2">
          <label className="form-group">
            <span className="form-label">{t("Display name")}</span>
            <input className="form-control" type="text" maxLength={60} autoComplete="nickname" value={displayName} onChange={event => {
              setStatus("");
              setIdentity({ ...identity, displayName: event.target.value });
            }} />
          </label>
          <label className="form-group">
            <span className="form-label">{t("Farm name (optional)")}</span>
            <input className="form-control" type="text" maxLength={80} value={farmName} onChange={event => {
              setStatus("");
              setIdentity({ ...identity, farmName: event.target.value });
            }} />
          </label>
          <label className="form-group">
            <span className="form-label">{t("State")}</span>
            <select className="form-control" aria-label={t("State")} value={state} onChange={event => {
              const next = event.target.value;
              setStatus("");
              setField(previous => ({ ...previous, state: next, district: DISTRICTS[next][0] }));
            }}>
              {Object.keys(DISTRICTS).map(item => <option key={item} value={item}>{name(item)}</option>)}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">{t("District")}</span>
            <select className="form-control" aria-label={t("District")} value={district} onChange={event => changeField("district", event.target.value)}>
              {DISTRICTS[state].map(item => <option key={item} value={item}>{name(item, districtLabel(item))}</option>)}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">{t("Growing season")}</span>
            <select className="form-control" aria-label={t("Growing season")} required value={season === "Whole Year" ? "" : season} onChange={event => changeField("season", event.target.value)}>
              <option value="" disabled>{t("Choose growing season")}</option>
              {["Kharif", "Rabi"].map(item => <option key={item} value={item}>{name(item)}</option>)}
            </select>
          </label>
          <label className="form-group">
            <span className="form-label">{t("Cultivated area")} <small>{t("hectares")}</small></span>
            <input className="form-control" type="number" min="0.1" max="1000" step="any" required aria-label={t("Cultivated area")} value={area_ha} onChange={event => changeField("area_ha", event.target.value)} />
          </label>
        </div>
        <div className="profile-actions">
          <button type="submit" className="btn btn-primary">{t("Save profile")}</button>
          <a href={toolUrl("crop-suitability")}>{t("Edit soil and weather inputs")} <ArrowRight size={15} aria-hidden="true" /></a>
        </div>
        {status && <p className={failed ? "profile-error" : "profile-success"} role={failed ? "alert" : "status"}>{t(status)}</p>}
      </form>
    </section>
  );
}

function ResultHistory() {
  const { t, name, language } = useLanguage();
  const [entries, setEntries] = useState(readRecentResults);
  const [query, setQuery] = useState("");
  const [tool, setTool] = useState("");
  const [error, setError] = useState(false);
  const dates = new Intl.DateTimeFormat(`${language}-IN`, { dateStyle: "medium" });

  useEffect(() => {
    const refresh = () => setEntries(readRecentResults());
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  function remove(id) {
    const success = deleteRecentResult(id);
    setError(!success);
    if (success) setEntries(readRecentResults());
  }

  const matching = entries.flatMap(entry => {
    if (!Object.hasOwn(resultTypes, entry.tool) || tool && entry.tool !== tool) return [];
    const [label, Icon] = resultTypes[entry.tool];
    const { prediction, plan, profile } = entry.data;
    const crop = plan?.crop ?? prediction?.crop;
    const state = profile?.state ?? prediction?.state ?? entry.data.state;
    const district = profile?.district;
    const location = [district && name(district, districtLabel(district)), state === "All" ? t("All recorded states") : state && name(state), profile?.season && name(profile.season)].filter(Boolean);
    const title = crop && name(crop);
    const keywords = [crop, title, district, state, profile?.season, ...location, label, t(label)].map(searchText).join(" ");
    if (!title || !searchText(query).split(/\s+/).every(word => keywords.includes(word))) return [];
    const metric = {
      "crop-yield": Number.isFinite(plan?.predicted_yield_tonnes_per_ha) ? `${number.format(plan.predicted_yield_tonnes_per_ha)} t/ha` : "",
      "mandi-prices": Number.isFinite(prediction?.predicted_price) ? `₹${number.format(prediction.predicted_price)} ${t("per quintal")}` : "",
      "post-harvest-loss": Number.isFinite(prediction?.loss_percentage) ? `${number.format(prediction.loss_percentage)}%` : "",
    }[entry.tool];
    return [{ entry, label, Icon, title, location, metric }];
  });

  return (
    <section id="result-history" className="tool-application profile-history" aria-labelledby="history-title">
      <div className="profile-history-heading">
        <div>
          <h2 id="history-title">{t("Result history")}</h2>
          <p>{t("Your latest 30 results are saved on this browser.")}</p>
        </div>
        <a className="btn btn-secondary" href={savedPlansUrl}><Bookmark size={17} aria-hidden="true" />{t("Saved plans")}</a>
      </div>
      {entries.length > 0 && (
        <div className="profile-search-controls">
          <label className="form-group profile-search">
            <span className="form-label">{t("Search results")}</span>
            <span className="profile-search-input">
              <Search size={18} aria-hidden="true" />
              <input className="form-control" type="search" value={query} placeholder={t("Search by crop, location or tool")} onChange={event => setQuery(event.target.value)} />
            </span>
          </label>
          <label className="form-group">
            <span className="form-label">{t("Tool")}</span>
            <select className="form-control" aria-label={t("Tool")} value={tool} onChange={event => setTool(event.target.value)}>
              <option value="">{t("All tools")}</option>
              {Object.entries(resultTypes).map(([slug, [label]]) => <option key={slug} value={slug}>{t(label)}</option>)}
            </select>
          </label>
        </div>
      )}
      {error && <p role="alert" className="profile-error">{t("Unable to update browser storage.")}</p>}
      {matching.length > 0 ? (
        <ul className="profile-results">
          {matching.map(({ entry, label, Icon, title, location, metric }) => (
            <li key={entry.id}>
              <span className="profile-result-icon"><Icon size={20} aria-hidden="true" /></span>
              <div className="profile-result-copy">
                <p>{t(label)}</p>
                <h3>{title}</h3>
                <p>{location.join(" · ")}</p>
              </div>
              <div className="profile-result-values">
                {metric && <strong>{metric}</strong>}
                {!Number.isNaN(Date.parse(entry.date)) && <time dateTime={entry.date}>{dates.format(new Date(entry.date))}</time>}
              </div>
              <div className="profile-result-actions">
                <a className="btn btn-secondary" href={`${resultUrl(entry.tool)}?result=${encodeURIComponent(entry.id)}`}>
                  {t("Open result")} <ArrowRight size={15} aria-hidden="true" />
                </a>
                <button className="btn profile-remove-result" type="button" aria-label={t("Remove {{crop}} from history", { crop: title })} onClick={() => remove(entry.id)}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="profile-empty" role="status">
          <History size={24} aria-hidden="true" />
          <p>{t(entries.length ? "No results match your search." : "Run a farm tool to see your first result here.")}</p>
          {entries.length > 0
            ? <button type="button" className="btn btn-secondary" onClick={() => { setQuery(""); setTool(""); }}>{t("Clear filters")}</button>
            : <a className="btn btn-secondary" href={toolUrl("crop-suitability")}>{t("Crop suitability")}<ArrowRight size={15} aria-hidden="true" /></a>}
        </div>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const { t, name } = useLanguage();
  const account = useAccount();
  const [identity, setIdentity] = useState(readFarmProfile);
  const [field, setField] = useState(readField);
  const [editing, setEditing] = useState(false);
  const [savedMessage, setSavedMessage] = useState(false);
  const [signOutStatus, setSignOutStatus] = useState("");
  const { state, district, season, area_ha } = field;

  useEffect(() => {
    if (location.hash === "#result-history") document.getElementById("result-history")?.scrollIntoView({ behavior: "instant" });
  }, []);

  useEffect(() => {
    if (editing) document.querySelector("#profile-editor input")?.focus();
  }, [editing]);

  function refreshProfile() {
    setIdentity(readFarmProfile());
    setField(readField());
    setEditing(false);
    setSavedMessage(true);
    requestAnimationFrame(() => document.getElementById("profile-edit")?.focus({ preventScroll: true }));
  }

  async function signOut() {
    setSignOutStatus("Please wait…");
    try {
      await accountRequest("logout", {});
      announceSessionChange();
      window.location.replace(loginUrl);
    } catch {
      setSignOutStatus("Could not sign out. Please try again.");
    }
  }

  return (
    <PageFrame currentPage="profile" pageClass="farm-profile-page">
      <header className="profile-hero">
        <img src={publicAsset("images/punjab-haryana-sunrise.webp")} alt="" width="1800" height="600" />
        <div className="profile-hero-content">
          <span className="profile-avatar"><UserRound size={27} aria-hidden="true" /></span>
          <div>
            {identity.displayName && <p className="profile-page-label">{t("My profile")}</p>}
            <h1>{identity.displayName || t("My profile")}</h1>
            {identity.farmName && <p className="profile-farm-name">{identity.farmName}</p>}
            <p className="profile-hero-location"><MapPin size={16} aria-hidden="true" />{name(district, districtLabel(district))} · {name(state)}</p>
          </div>
          <a className="profile-history-jump" href="#result-history"><History size={17} aria-hidden="true" />{t("View result history")}</a>
        </div>
      </header>

      <div className="profile-overview">
        <section className="profile-summary" aria-labelledby="profile-summary-title">
          <div className="profile-summary-heading">
            <h2 id="profile-summary-title"><Sprout size={23} aria-hidden="true" />{t("Field settings")}</h2>
            <button id="profile-edit" type="button" className="profile-edit-button" aria-expanded={editing} aria-controls="profile-editor" onClick={() => {
              setEditing(!editing);
              setSavedMessage(false);
            }}>
              {editing ? <X size={16} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}
              {t(editing ? "Close editor" : "Edit profile")}
            </button>
          </div>
          <dl className="profile-data-grid">
            <div><dt>{t("District")}</dt><dd>{name(district, districtLabel(district))}</dd></div>
            <div><dt>{t("Growing season")}</dt><dd>{name(season)}</dd></div>
            <div><dt>{t("Cultivated area")}</dt><dd>{area_ha === "" ? "—" : `${area_ha} ${t("hectares")}`}</dd></div>
          </dl>
          <p className="profile-field-note">{t("Use the same field details across Crop Suitability and Crop Yield. Changes will be used for your next estimate.")}</p>
          {savedMessage && <p className="profile-success" role="status">{t("Profile saved.")}</p>}
        </section>

        <aside className="profile-account">
          <h2><UserRound size={20} aria-hidden="true" />{t("Account")}</h2>
          {account ? (
            <>
              {account.full_name && <p className="profile-account-name">{account.full_name}</p>}
              <p className="profile-account-email">{account.email}</p>
              {account.district && account.state && <p>{account.district}, {account.state}</p>}
              <button type="button" className="profile-edit-button" disabled={signOutStatus === "Please wait…"} onClick={signOut}>
                <LogOut size={16} aria-hidden="true" />{t(signOutStatus === "Please wait…" ? signOutStatus : "Sign out")}
              </button>
              {signOutStatus && signOutStatus !== "Please wait…" && <p className="profile-error" role="alert">{t(signOutStatus)}</p>}
            </>
          ) : (
            <>
              <p>{t("Your profile stays in this browser.")}</p>
              <p>{t("Sign in to keep a separate profile and history for your account.")}</p>
              <div className="profile-account-actions">
                <a className="profile-account-primary" href={loginUrl}>{t("Sign in")}</a>
                <a href={signupUrl}>{t("Create an account")}</a>
              </div>
            </>
          )}
        </aside>
      </div>

      <div id="profile-editor" hidden={!editing}>
        {editing && <ProfileDetails onSaved={refreshProfile} />}
      </div>
      <SoilCardImport onSaved={() => { setField(readField()); setEditing(false); }} />
      <ResultHistory />
    </PageFrame>
  );
}
