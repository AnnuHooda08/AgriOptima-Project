import React, { useEffect, useRef } from "react";
import {
  About, Closing, OpeningFilm, Questions, Reading,
  SiteFooter, ToolDirectory, WelcomeReveal,
} from "./Sections";
import SiteHeader from "./SiteHeader";
import "./header.css";
import "./landing.css";
import { useLanguage } from "../i18n";
import { useLandingMotion } from "./useLandingMotion";

export default function Landing() {
  const { t } = useLanguage();
  const root = useRef(null);
  useLandingMotion(root);
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <div className="landing-page" ref={root}>
      <a className="skip" href="#main">{t("Skip to content")}</a>
      <SiteHeader />
      <main id="main">
        <OpeningFilm />
        <WelcomeReveal />
        <ToolDirectory />
        <About />
        <Reading />
        <Questions />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}
