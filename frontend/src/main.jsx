import React from "react";
import ReactDOM from "react-dom/client";
import "./language.css";
import { AuthProvider } from "./auth";
import { LanguageProvider } from "./i18n";
import { homeUrl, savedPlansUrl, weatherUrl } from "./kit/paths";

let currentPath = window.location.pathname.slice(homeUrl.length).replace(/^\/|\/$/g, "");
if (currentPath === "dashboard") {
  const destination = { "#weather": weatherUrl, "#saved-plans": savedPlansUrl }[window.location.hash] ?? homeUrl;
  history.replaceState(null, "", destination);
  currentPath = destination.slice(homeUrl.length).replace(/\/$/, "");
}
const tool = /^tools\/([^/]+)(?:\/results)?$/.exec(currentPath)?.[1];
const root = ReactDOM.createRoot(document.getElementById("root"));

async function mount() {
  let page;
  if (tool || ["weather", "saved-plans", "profile", "login", "signup"].includes(currentPath)) {
    await Promise.all([import("./kit/style.css"), import("./kit/workspace.css"), import("./index.css")]);
    if (tool) {
      const { default: Workspace, isTool } = await import("./kit/Workspace");
      if (isTool(tool)) page = <Workspace slug={tool} />;
    } else if (currentPath === "profile") {
      const { default: ProfilePage } = await import("./kit/ProfilePage");
      page = <ProfilePage />;
    } else if (currentPath === "login" || currentPath === "signup") {
      const { default: AccountPage } = await import("./kit/AccountPage");
      page = <AccountPage signup={currentPath === "signup"} />;
    } else {
      const { WeatherPage, SavedPlansPage } = await import("./kit/FarmPages");
      page = currentPath === "weather" ? <WeatherPage /> : <SavedPlansPage />;
    }
  }
  if (!page) {
    const [{ default: Landing }] = await Promise.all([import("./kit/Landing"), import("./kit/style.css")]);
    page = <Landing />;
  }
  root.render(<React.StrictMode><LanguageProvider><AuthProvider>{page}</AuthProvider></LanguageProvider></React.StrictMode>);
}

mount();
