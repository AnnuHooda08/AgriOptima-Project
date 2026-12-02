import React, { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { accountRequest, announceSessionChange, useAccount } from "../auth";
import { useLanguage, useLocalizedValidation } from "../i18n";
import { PageFrame } from "./PageFrame";
import { accountDestination, accountEntryUrl, asset, homeUrl, loginUrl, signupUrl } from "./paths";
import "./account.css";

export default function AccountPage({ signup }) {
  const { t } = useLanguage();
  const account = useAccount();
  const validation = useLocalizedValidation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const destination = accountDestination();
  const next = destination === homeUrl ? "" : destination.slice(window.location.origin.length);

  useEffect(() => {
    if (account) window.location.replace(destination);
  }, [account, destination]);

  async function submit(event) {
    event.preventDefault();
    if (signup && (Array.from(password).length < 8 || new TextEncoder().encode(password).length > 72)) {
      setError("Use at least 8 characters and at most 72 bytes for your password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const details = new FormData(event.currentTarget);
      const profile = signup ? {
        full_name: details.get("full_name").trim(),
        state: details.get("state").trim(),
        district: details.get("district").trim(),
      } : {};
      if (signup && Object.values(profile).some(value => !value)) {
        setError("Enter your full name, state and district.");
        setBusy(false);
        return;
      }
      await accountRequest(signup ? "signup" : "login", { email: email.trim(), password, ...profile });
      announceSessionChange();
      window.location.replace(destination);
    } catch (failure) {
      setError(failure instanceof TypeError || failure.name === "TimeoutError" || failure instanceof SyntaxError
        ? "Could not connect to the service. Please try again."
        : failure.message);
      setBusy(false);
    }
  }

  if (account) return null;
  const title = signup ? "Create an account" : "Sign in";
  return (
    <PageFrame currentPage={signup ? "signup" : "login"} pageClass="account-page">
      <div className="account-layout">
        <figure className="account-art" aria-hidden="true">
          <img src={asset("fields.webp")} width="1536" height="1024" alt="" />
        </figure>
        <section className="tool-application account-panel" aria-labelledby="account-title">
          <nav className="account-modes" aria-label={t("Account")}>
            <a href={accountEntryUrl(loginUrl, next)} aria-current={!signup ? "page" : undefined}>{t("Sign in")}</a>
            <a href={accountEntryUrl(signupUrl, next)} aria-current={signup ? "page" : undefined}>{t("Create an account")}</a>
          </nav>
          <header className="account-heading">
            <h1 id="account-title">{t(title)}</h1>
            <p>{t(signup ? "Create your AgriOptima account to keep your field and results separate." : "Sign in to open your AgriOptima profile.")}</p>
          </header>
          <form {...validation} onSubmit={submit} aria-busy={busy}>
            {signup && [
              ["full_name", "Full name", "name"],
              ["state", "State", "address-level1"],
              ["district", "District", "address-level2"],
            ].map(([name, label, autoComplete]) => (
              <div className="form-group" key={name}>
                <label className="form-label" htmlFor={`account-${name}`}>{t(label)}</label>
                <input id={`account-${name}`} name={name} className="form-control" type="text"
                  autoComplete={autoComplete} required maxLength={100} onChange={() => setError("")} />
              </div>
            ))}
            <div className="form-group">
              <label className="form-label" htmlFor="account-email">{t("Email address")}</label>
              <input id="account-email" name="email" className="form-control" type="email" autoComplete="username"
                autoCapitalize="none" spellCheck={false} required maxLength={254}
                value={email} onChange={event => { setEmail(event.target.value); setError(""); }} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="account-password">{t("Password")}</label>
              <div className="account-password">
                <input id="account-password" name="password" className="form-control" type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"} required
                  value={password} onChange={event => { setPassword(event.target.value); setError(""); }}
                  aria-describedby={signup ? "password-hint" : undefined} />
                <button type="button" aria-label={t(visible ? "Hide password" : "Show password")} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
              {signup && <p id="password-hint" className="account-password-hint">{t("Use at least 8 characters.")}</p>}
            </div>
            {error && <p className="alert alert-error" id="account-error" role="alert">{t(error)}</p>}
            <button type="submit" className="btn btn-primary account-submit" disabled={busy}>
              {t(busy ? "Please wait…" : title)}
              {busy ? <LoaderCircle className="account-spinner" size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
        </section>
      </div>
    </PageFrame>
  );
}
