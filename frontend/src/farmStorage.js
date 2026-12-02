import { DISTRICTS } from "./components/FarmProfileSection";

export const exampleField = {
  cultivation_cost_per_ha: 45000,
  transport_cost_per_quintal: 35,
  storage_cost_per_quintal_month: 45,
  packaging_cost_per_quintal: 20,
  loss_override_pct: null,
  loss_estimation_method: "model",
  state: "Haryana",
  district: "AMBALA",
  area_ha: 2,
  season: "Kharif",
  N: 90,
  P: 42,
  K: 43,
  temperature: 24.5,
  humidity: 78,
  ph: 6.5,
  rainfall: 250,
  storage_months: 0,
  user_price_override: null,
};

const fieldKey = "agrioptima-field";
const resultsKey = "agrioptima-recent-results";
const resultLimit = 30;
const plansKey = "agrioptima-plans";

let accountScope = "";

export const setStorageAccount = id => { accountScope = id ? "account:" + id + ":" : ""; };
export const storageScope = () => accountScope;

function read(key) {
  try { return JSON.parse(localStorage.getItem(accountScope + key)); }
  catch { return null; }
}

function write(key, value) {
  try {
    localStorage.setItem(accountScope + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readField() {
  const saved = read(fieldKey);
  if (!Object.hasOwn(DISTRICTS, saved?.state) || !DISTRICTS[saved.state].includes(saved.district)) {
    return { ...exampleField };
  }
  // Only farm inputs belong in requests to the prediction service.
  return Object.fromEntries(Object.entries(exampleField).map(([key, fallback]) =>
    [key, Object.hasOwn(saved, key) ? saved[key] : fallback],
  ));
}

export function readFarmProfile() {
  const saved = read(fieldKey)?.farmProfile;
  return {
    displayName: typeof saved?.displayName === "string" ? saved.displayName : "",
    farmName: typeof saved?.farmName === "string" ? saved.farmName : "",
  };
}

export const writeFarmProfile = (field, profile) => write(fieldKey, { ...field, farmProfile: profile });
export const writeField = field => writeFarmProfile(field, readFarmProfile());

export function readRecentResults() {
  const rows = read(resultsKey);
  return Array.isArray(rows) ? rows.filter(row =>
    typeof row?.id === "string" && typeof row.date === "string" && row.tool && row.data,
  ).slice(0, resultLimit) : [];
}

export function recordResult(tool, data) {
  const entry = {
    id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    date: new Date().toISOString(),
    tool,
    data,
  };
  return write(resultsKey, [entry, ...readRecentResults()].slice(0, resultLimit));
}

export const deleteRecentResult = id => write(resultsKey, readRecentResults().filter(entry => entry.id !== id));

export function readPlans() {
  const rows = read(plansKey);
  return Array.isArray(rows) ? rows.filter(row => row?.id && row?.plan && row?.profile).slice(0, 10) : [];
}

export function savePlan(result, tool) {
  const entry = {
    ...result,
    tool,
    id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    date: new Date().toISOString(),
  };
  return write(plansKey, [entry, ...readPlans()].slice(0, 10));
}

export const deletePlan = id => write(plansKey, readPlans().filter(entry => entry.id !== id));
