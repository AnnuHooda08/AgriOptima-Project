import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n";

export default function MandiTicker({ feed }) {
  const { t, name, language } = useLanguage();
  const group = useRef(null);
  const [duration, setDuration] = useState(60);
  const rows = (feed.current?.rows ?? []).slice(0, 8);
  const money = new Intl.NumberFormat(`${language}-IN`, { maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(`${language}-IN`, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  useEffect(() => {
    if (!group.current) return;
    const observer = new ResizeObserver(([entry]) => setDuration(Math.max(1, entry.contentRect.width / 40)));
    observer.observe(group.current);
    return () => observer.disconnect();
  }, [feed.current, language]);

  const entries = rows.map((row, index) => (
    <span className="mandi-ticker-entry" key={index}>
      <strong>{name(row.commodity)}</strong>
      <span>{row.market}</span>
      <b>₹{money.format(row.modal_price)} / {t("quintal")}</b>
      <time dateTime={row.date}>{date.format(new Date(row.date))}</time>
    </span>
  ));

  return (
    <section className="mandi-ticker" aria-label={t("Mandi updates")}>
      <span className="mandi-ticker-label">{t("Mandi updates")}</span>
      {rows.length ? (
        <>
          <div className="mandi-ticker-window" tabIndex={0} aria-label={t("Latest reported mandi prices")}>
            <div className="mandi-ticker-track" style={{ "--ticker-duration": `${duration}s` }}>
              <div className="mandi-ticker-group" ref={group}>{entries}</div>
              <div className="mandi-ticker-group mandi-ticker-copy" aria-hidden="true">{entries}</div>
            </div>
          </div>
        </>
      ) : <p role="status">{t(!feed.current ? "Loading reported prices…" : feed.current.error ? "Reported mandi prices are temporarily unavailable." : "No prices were reported for this selection in the latest update.")}</p>}
    </section>
  );
}
