import React from "react";
import { useLanguage } from "../i18n";
import { SiteFooter } from "./Sections";
import SiteHeader from "./SiteHeader";
import "./header.css";

export function PageFrame({ children, currentTool, currentPage, pageGuide, pageClass, theme = "suitability" }) {
  const { t } = useLanguage();
  return (
    <div className={["workspace-page", `theme-${theme}`, pageClass].filter(Boolean).join(" ")}>
      <a className="skip" href="#main">{t("Skip to content")}</a>
      <SiteHeader currentTool={currentTool} currentPage={currentPage} pageGuide={pageGuide} />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
