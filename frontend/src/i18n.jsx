import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import hi from "./locales/hi.json";
import pa from "./locales/pa.json";

const LanguageContext = createContext(null);
const catalogs = { hi, pa };
const cache = new Map();
const storageKey = "agrioptima-language";
const supportedLanguage = value => Object.hasOwn(catalogs, value) ? value : "en";

export function LanguageProvider({ children }) {
  const [language, updateLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return supportedLanguage(saved);
    } catch {
      return "en";
    }
  });

  useEffect(() => {
    document.documentElement.lang = language;
    const messages = catalogs[language]?.messages;
    const title = "AgriOptima — Your field, understood.";
    document.title = messages?.[title] ?? title;
  }, [language]);

  const setLanguage = useCallback(value => {
    const selected = supportedLanguage(value);
    updateLanguage(selected);
    try {
      localStorage.setItem(storageKey, selected);
    } catch {
      // The language still works for this session if storage is blocked.
    }
  }, []);

  useEffect(() => {
    function syncLanguage(event) {
      if (event.storageArea === localStorage && (event.key === storageKey || event.key === null)) {
        updateLanguage(supportedLanguage(event.newValue));
      }
    }
    window.addEventListener("storage", syncLanguage);
    return () => window.removeEventListener("storage", syncLanguage);
  }, []);

  const context = useMemo(() => {
    const messages = catalogs[language]?.messages || {};
    const names = catalogs[language]?.names || {};
    return {
      language,
      setLanguage,
      t: (english, values = {}) =>
        (Object.hasOwn(messages, english) ? messages[english] : english)
          .replace(/\{\{(\w+)\}\}/g, (match, key) =>
            Object.hasOwn(values, key) ? String(values[key]) : match,
          ),
      name: (value, fallback = value) => {
        const key = String(value ?? "").trim().toLowerCase();
        return Object.hasOwn(names, key) ? names[key] : fallback;
      },
    };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={context}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);

function requestTranslation(text, language) {
  const key = JSON.stringify([language, text]);
  if (cache.has(key)) return cache.get(key);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  const pending = fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: "en", target: language, text }),
    signal: controller.signal,
  }).then(async response => {
    if (!response.ok) throw new Error("Translation unavailable");
    const translated = await response.json();
    if (translated.fallback || !translated.text) throw new Error("Translation unavailable");
    return translated.text;
  }).catch(() => {
    if (cache.get(key) === pending) cache.delete(key);
    return null;
  }).finally(() => clearTimeout(timeout));

  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  cache.set(key, pending);
  return pending;
}

export function LocalizedText({ text, machine = true }) {
  const { language, t } = useLanguage();
  const reviewed = t(text);
  const needsTranslation = machine && language !== "en" && Boolean(text) && text === reviewed;
  const canTranslate = needsTranslation && text.length <= 600;
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!canTranslate) return;
    let active = true;
    requestTranslation(text, language).then(value => {
      if (active) setResult({ text, language, value });
    });
    return () => { active = false; };
  }, [text, language, canTranslate]);

  if (!needsTranslation) return reviewed;
  if (canTranslate && (result?.text !== text || result?.language !== language)) return t("Translating…");
  if (canTranslate && result.value) return result.value;
  return <>
    <span lang="en">{text}</span>
    <small className="translation-fallback-note">{t("Translation unavailable. Showing the original text.")}</small>
  </>;
}

// Browser validity rules are retained, with messages in the app language.
export function useLocalizedValidation() {
  const { language, t } = useLanguage();
  const ref = useRef(null);

  useEffect(() => {
    for (const field of ref.current?.elements ?? []) field.setCustomValidity?.("");
  }, [language]);

  return {
    ref,
    onInput: ({ target }) => target.setCustomValidity?.(""),
    onInvalid: ({ target }) => {
      target.setCustomValidity("");
      if (language === "en") return;
      const { valueMissing, rangeUnderflow, rangeOverflow } = target.validity;
      const message = valueMissing
        ? t("Fill in or select a value for this field.")
        : rangeUnderflow || rangeOverflow
          ? t("Enter a number between {{min}} and {{max}}.", { min: target.min, max: target.max })
          : t("Check the value and try again.");
      target.setCustomValidity(message);
    },
  };
}
