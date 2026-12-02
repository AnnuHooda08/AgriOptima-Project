import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, ChevronDown, CloudSun, LayoutGrid, LogIn, Menu, Sprout, Store, TrendingUp, UserRound, Wheat, X } from "lucide-react";
import { useAccount } from "../auth";
import LanguageSelect from "../components/LanguageSelect";
import { useLanguage } from "../i18n";
import { homeUrl, loginUrl, profileUrl, savedPlansUrl, signupUrl, toolUrl, weatherUrl } from "./paths";

const tools = [
  ["crop-suitability", "Crop suitability", Sprout],
  ["crop-yield", "Crop yield prediction", TrendingUp],
  ["mandi-prices", "Mandi prices", Store],
  ["post-harvest-loss", "Post-harvest loss", Wheat],
];

export default function SiteHeader({ currentTool, currentPage }) {
  const { t } = useLanguage();
  const account = useAccount();
  const accountPage = currentPage === "login" || currentPage === "signup";
  const header = useRef(null);
  const nav = useRef(null);
  const menuButton = useRef(null);
  const toolsButton = useRef(null);
  const accountButton = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState(null);
  const toolsOpen = openPanel === "tools";
  const accountOpen = openPanel === "account";

  function closeNavigation() {
    setMenuOpen(false);
    setOpenPanel(null);
  }

  function togglePanel(panel) {
    if (panel === "account") setMenuOpen(false);
    setOpenPanel(previous => previous === panel ? null : panel);
  }

  useEffect(() => {
    if (!menuOpen && !openPanel) return;
    function closeOutside(event) {
      if (!header.current?.contains(event.target)) closeNavigation();
    }
    function closeOnEscape(event) {
      if (event.key !== "Escape") return;
      if (openPanel) {
        setOpenPanel(null);
        (openPanel === "tools" ? toolsButton : accountButton).current?.focus();
      } else {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen, openPanel]);

  return (
    <header className={`farm-header${accountPage ? " farm-header-compact" : ""}`} ref={header}>
      <div className="farm-header-inner">
        <a className="farm-brand" href={homeUrl} aria-label={t("AgriOptima home")}>
          <span className="farm-brand-mark"><Sprout size={20} aria-hidden="true" /></span>
          <span className="farm-brand-name">AgriOptima</span>
        </a>
        {!accountPage && (
          <nav id="farm-nav" ref={nav} className="farm-nav" data-open={menuOpen} aria-label={t("Main navigation")} onBlur={event => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
              setOpenPanel(previous => previous === "tools" ? null : previous);
            }
          }}>
            <div className="farm-tools">
              <button
                type="button" ref={toolsButton} className="farm-nav-link farm-tools-toggle" data-current={Boolean(currentTool)}
                aria-expanded={toolsOpen} aria-controls="farm-tool-links" onClick={() => togglePanel("tools")}
              >
                {t("Farm tools")} <ChevronDown size={15} aria-hidden="true" />
              </button>
              <div id="farm-tool-links" className="farm-dropdown farm-tool-links" hidden={!toolsOpen}>
                <a className="farm-directory-link" href={homeUrl + "#tools"} onClick={closeNavigation}>
                  <LayoutGrid size={18} aria-hidden="true" />{t("Explore the tools")}<ArrowRight size={15} aria-hidden="true" />
                </a>
                {tools.map(([id, label, Icon]) => (
                  <a key={id} href={toolUrl(id)} aria-current={id === currentTool ? "page" : undefined} onClick={closeNavigation}>
                    <Icon size={18} aria-hidden="true" />{t(label)}
                  </a>
                ))}
              </div>
            </div>
            <a className="farm-nav-link farm-weather-link" href={weatherUrl} aria-current={currentPage === "weather" ? "page" : undefined} onClick={closeNavigation}>
              <CloudSun size={17} aria-hidden="true" />{t("Weather")}
            </a>
            <a className="farm-nav-link" href={homeUrl + "#approach"} onClick={closeNavigation}>{t("About Us")}</a>
            <a className="farm-nav-link" href={homeUrl + "#questions"} onClick={closeNavigation}>{t("Questions")}</a>
          </nav>
        )}
        <div className="farm-nav-actions">
          <LanguageSelect onOpen={closeNavigation} />
          {accountPage ? (
            <a className="farm-home-link" href={homeUrl} aria-label={t("Back to home")}>
              <ArrowLeft size={17} aria-hidden="true" /><span>{t("Back to home")}</span>
            </a>
          ) : (
            <>
              <div className="farm-account" onBlur={event => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                  setOpenPanel(previous => previous === "account" ? null : previous);
                }
              }}>
                <button
                  ref={accountButton} className="farm-account-toggle" type="button"
                  aria-label={t("Account")} aria-expanded={accountOpen} aria-controls="farm-account-links"
                  data-current={currentPage === "profile" || currentPage === "saved-plans"}
                  onClick={() => togglePanel("account")}
                >
                  <UserRound size={18} aria-hidden="true" />
                  <span>{t("Account")}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
                <div id="farm-account-links" className="farm-dropdown farm-account-links" hidden={!accountOpen}>
                  <a href={profileUrl} aria-current={currentPage === "profile" ? "page" : undefined} onClick={closeNavigation}>
                    <UserRound size={17} aria-hidden="true" />{t("My profile")}
                  </a>
                  <a href={savedPlansUrl} aria-current={currentPage === "saved-plans" ? "page" : undefined} onClick={closeNavigation}>
                    <Bookmark size={17} aria-hidden="true" />{t("Saved plans")}
                  </a>
                  {!account && <>
                    <a className="farm-account-signin" href={loginUrl} onClick={closeNavigation}><LogIn size={17} aria-hidden="true" />{t("Sign in")}</a>
                    <a href={signupUrl} onClick={closeNavigation}>{t("Create an account")}</a>
                  </>}
                </div>
              </div>
              <button
                type="button" className="farm-menu-toggle" ref={menuButton}
                aria-label={t(menuOpen ? "Close menu" : "Open navigation")}
                aria-expanded={menuOpen} aria-controls="farm-nav"
                onClick={event => {
                  if (menuOpen) closeNavigation();
                  else {
                    setOpenPanel(null);
                    setMenuOpen(true);
                    if (event.detail === 0) requestAnimationFrame(() => nav.current?.querySelector("button")?.focus());
                  }
                }}
              >
                {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
