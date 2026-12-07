const labels = {
  N: "(?:available\\s+)?(?:nitrogen(?:\\s*\\(N\\))?|N)",
  P: "(?:available\\s+)?(?:phosphorus(?:\\s*\\(P\\))?|P)",
  K: "(?:available\\s+)?(?:potassium(?:\\s*\\(K\\))?|K)",
  ph: "(?:soil\\s+)?pH(?:\\s*\\([^)]*\\))?",
};
const number = "(\\d{1,4}(?:\\.\\d+)?)";
const unit = "kg\\s*(?:/\\s*ha|per\\s+hectare)\\b";
const separator = "\\s*[:=]?\\s*";

export function readSoilCard(text) {
  const lines = text.normalize("NFKC").split(/\r?\n/).map(line => line.trim());
  const values = {};
  const skipped = [];
  for (const [key, label] of Object.entries(labels)) {
    const reading = new RegExp(
      key === "ph"
        ? `^${label}${separator}${number}(?![\\d.])(?=$|\\s)`
        : `^${label}(?:${separator}${number}\\s*${unit}|\\s*\\(?${unit}\\)?${separator}${number}(?![\\d.])(?=$|\\s))`,
      "i",
    );
    const found = [...new Set(lines.map(line => line.match(reading))
      .filter(Boolean).map(match => Number(match[1] ?? match[2])))];
    if (found.length === 1 && found[0] <= (key === "ph" ? 14 : 300)) {
      values[key] = found[0];
    } else if (lines.some(line => new RegExp(`^${label}(?=\\s|[:=]|$)`, "i").test(line))) {
      skipped.push(key);
    }
  }

  const field = label => {
    const pattern = new RegExp(`^(?:${label})\\s*[:=]\\s*(.+)$`, "i");
    const entries = [...new Set(lines.map(line => line.match(pattern)?.[1]?.trim()).filter(Boolean))];
    return entries.length === 1 ? entries[0] : "";
  };
  if (field("Demo scenario") === "AgriOptima") {
    const demoReadings = [
      ["temperature", "Demo temperature", -10, 60],
      ["humidity", "Demo humidity", 0, 100],
      ["rainfall", "Demo rainfall", 0, 2000],
    ];
    for (const [key, label, min, max] of demoReadings) {
      const raw = field(label);
      if (!/^-?\d+(?:\.\d+)?$/.test(raw)) continue;
      const value = Number(raw);
      if (value >= min && value <= max) values[key] = value;
    }
  }
  const area = field("Cultivated area|Field area").match(/^(\d+(?:\.\d+)?)\s*(?:ha|hectares?)$/i);
  const season = field("Growing season|Season").toLowerCase();
  return {
    values, skipped,
    state: field("State"), district: field("District"),
    season: season === "kharif" ? "Kharif" : season === "rabi" ? "Rabi" : "",
    area: area && +area[1] >= 0.1 && +area[1] <= 1000 ? +area[1] : null,
  };
}
