import React, { useEffect, useId, useRef, useState } from "react";
import { Download, Eye, X } from "lucide-react";
import { useLanguage } from "../i18n";

const languageNames = { en: "English", hi: "हिन्दी", pa: "ਪੰਜਾਬੀ" };

async function buildReport(report) {
  const { createResultReport } = await import("../resultReport");
  return createResultReport(report);
}

function ReportPreview({ report, onClose }) {
  const { t } = useLanguage();
  const dialog = useRef(null);
  const heading = useRef(null);
  const pending = useRef(null);
  const headingId = useId();
  const [result, setResult] = useState(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    heading.current.focus();
    return () => element.close();
  }, []);

  useEffect(() => {
    let active = true;
    // Reuse the generation promise when React replays the effect in development.
    pending.current ??= buildReport(report);
    pending.current.then(
      (output) => { if (active) setResult(output); },
      () => { if (active) setPreviewFailed(true); },
    );
    return () => { active = false; };
  }, [report]);

  function download() {
    try {
      setDownloadFailed(false);
      result.download();
    } catch {
      setDownloadFailed(true);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="report-preview"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="report-preview-header">
        <div>
          <h2 id={headingId} ref={heading} tabIndex={-1}>{t("Report preview")}</h2>
          <p>{report.title} · {report.details}</p>
          <p>
            <strong>{report.value}</strong>
            {" · "}{t("Report language")}{" "}
            <span lang={report.language}>{languageNames[report.language]}</span>
          </p>
        </div>
        <button
          className="icon-button"
          type="button"
          onClick={onClose}
          aria-label={t("Close preview")}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="report-preview-pages">
        {previewFailed && <p role="alert">{t("Could not open the preview. Please try again.")}</p>}
        {!result && !previewFailed && <p role="status">{t("Preparing preview…")}</p>}
        {result?.pages.map((page, index) => (
          <img
            key={index}
            src={page}
            width={1190}
            height={1684}
            alt={t("Report page {{page}}", { page: index + 1 })}
          />
        ))}
      </div>
      <footer className="report-preview-footer">
        {downloadFailed && <p role="alert">{t("Could not download the report. Please try again.")}</p>}
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {t("Close preview")}
        </button>
        <button type="button" className="btn btn-primary" onClick={download} disabled={!result}>
          <Download size={16} aria-hidden="true" />
          {t("Download PDF report")}
        </button>
      </footer>
    </dialog>
  );
}

export default function DownloadResultReport({ kind, title, details, value, sections }) {
  const { language, t } = useLanguage();
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const previewButton = useRef(null);
  const report = { language, kind, title, details, value, sections };

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const result = await buildReport(report);
      result.download();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function closePreview() {
    setPreview(null);
    // Wait for the native dialog to leave the top layer before returning focus.
    requestAnimationFrame(() => previewButton.current?.focus());
  }

  return (
    <div className="result-download">
      <div className="result-report-actions">
        <button type="button" className="btn btn-secondary" ref={previewButton} onClick={() => setPreview(report)}>
          <Eye size={16} aria-hidden="true" />
          {t("Preview report")}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={download}>
          <Download size={16} aria-hidden="true" />
          {t(busy ? "Preparing report…" : "Download PDF report")}
        </button>
      </div>
      {failed && <p role="alert">{t("Could not download the report. Please try again.")}</p>}
      {preview && <ReportPreview report={preview} onClose={closePreview} />}
    </div>
  );
}
