import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import "./language.css";
import "./kit/screen-motion.css";
import { AuthProvider, useAccount } from "./auth";
import { LanguageProvider } from "./i18n";
import { accountEntryUrl, homeUrl, loginUrl, savedPlansUrl, weatherUrl } from "./kit/paths";

let currentPath = window.location.pathname.slice(homeUrl.length).replace(/^\/|\/$/g, "");
if (currentPath === "dashboard") {
  const destination = { "#weather": weatherUrl, "#saved-plans": savedPlansUrl }[window.location.hash] ?? homeUrl;
  history.replaceState(null, "", destination);
  currentPath = destination.slice(homeUrl.length).replace(/\/$/, "");
}
const tool = /^tools\/([^/]+)(?:\/results)?$/.exec(currentPath)?.[1];
const root = ReactDOM.createRoot(document.getElementById("root"));
const accountPage = currentPath === "login" || currentPath === "signup";

function RequireAccount({ children }) {
  const account = useAccount();
  useEffect(() => {
    if (account) return;
    const { pathname, search, hash } = window.location;
    const destination = pathname === homeUrl && !search && !hash ? "" : pathname + search + hash;
    window.location.replace(accountEntryUrl(loginUrl, destination));
  }, [account]);
  return account ? children : null;
}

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
  root.render(
    <React.StrictMode>
      <LanguageProvider>
        <AuthProvider>{accountPage ? page : <RequireAccount>{page}</RequireAccount>}</AuthProvider>
      </LanguageProvider>
    </React.StrictMode>,
  );
}

mount();
