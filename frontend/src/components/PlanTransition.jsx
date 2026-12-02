import { publicAsset } from "../kit/paths";
import React, { useEffect, useRef } from "react";
import { CloudSun, Sprout, Wheat } from "lucide-react";
import { useLanguage } from "../i18n";

export const planAnimationTime = 1050;

export default function PlanTransition({ onCancel, isYield }) {
  const { t } = useLanguage();
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="plan-transition"
      aria-labelledby="plan-transition-heading"
      aria-describedby="plan-transition-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="plan-transition-landscape" aria-hidden="true">
        <img src={publicAsset("images/wheat-shoots.webp")} alt="" />
        <div className="plan-transition-stages">
          <div><CloudSun size={25} /></div>
          <div><Sprout size={29} /></div>
          <div><Wheat size={25} /></div>
        </div>
      </div>
      <div className="plan-transition-body">
        <div role="status">
          <h2 id="plan-transition-heading">{t(isYield ? "Estimating your harvest…" : "Finding crops for your field…")}</h2>
          <p id="plan-transition-description">{t("We’re checking your soil, weather, and growing season.")}</p>
        </div>
        <div className="plan-transition-track" aria-hidden="true"><span /></div>
        <button autoFocus type="button" className="btn btn-secondary" onClick={onCancel}>
          {t("Cancel")}
        </button>
      </div>
    </dialog>
  );
}
