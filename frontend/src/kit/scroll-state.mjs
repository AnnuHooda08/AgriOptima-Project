// A single reversible scroll transition: welcome lettering parts around a film aperture.
export function mediaRevealState(progress) {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const aperture = clamp((p - 0.1) / 0.58);
  const expand = aperture * aperture * (3 - 2 * aperture);
  const part = clamp((p - 0.08) / 0.46);
  return {
    "frame-x": 50 * (1 - expand),
    "frame-y": 50 * (1 - expand),
    "text-part": part * 58,
    "text-opacity": 1 - clamp((p - 0.37) / 0.2),
    "cue-opacity": 1 - clamp(p / 0.17),
    "film-opacity": clamp((p - 0.1) / 0.06),
  };
}
