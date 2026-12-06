import { publicAsset } from "../kit/paths";
import React, { useState } from "react";
import { useLanguage } from "../i18n";
import photos from "../cropPhotos.json";

// The planning service uses yield-dataset names for some recommendation labels.
const planningNames = {
  "arhar/tur": "pigeonpeas",
  "cotton(lint)": "cotton",
  gram: "chickpea",
  groundnut: "groundnuts",
  masoor: "lentil",
  "moong(green gram)": "mungbean",
  moth: "mothbeans",
  "peas & beans (pulses)": "peas",
  soyabean: "soyabeans",
  urad: "blackgram",
};

export default function CropPhoto({ crop }) {
  const { t, name } = useLanguage();
  const [failed, setFailed] = useState(false);
  const label = crop?.trim().toLowerCase();
  const photo = photos[planningNames[label] ?? label];
  if (!photo || failed) return null;

  return (
    <figure className="crop-result-photo">
      <img
        src={publicAsset(photo.path)}
        alt={t("Photo of {{crop}}", { crop: name(crop) })}
        width="720"
        height="480"
        onLoad={event => event.currentTarget.classList.add("crop-photo-loaded")}
        onError={() => setFailed(true)}
      />
      <figcaption>
        <a href={photo.source} target="_blank" rel="noreferrer">
          {t("Photo source and license")}
        </a>
        <span> · {photo.artist} · </span>
        {photo.licenseUrl ? (
          <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a>
        ) : photo.license}
      </figcaption>
    </figure>
  );
}
