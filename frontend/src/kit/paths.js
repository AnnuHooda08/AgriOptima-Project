export const homeUrl = import.meta.env.BASE_URL;
export const publicAsset = file => homeUrl + file.replace(/^\//, "");
export const asset = file => publicAsset(`kit-assets/${file}`);
export const marketImage = publicAsset("images/crops/onion.webp");
export const toolUrl = tool => `${homeUrl}tools/${tool}/`;
export const resultUrl = tool => `${toolUrl(tool)}results/`;
export const weatherUrl = `${homeUrl}weather/`;
export const savedPlansUrl = `${homeUrl}saved-plans/`;
export const profileUrl = `${homeUrl}profile/`;
export const loginUrl = `${homeUrl}login/`;
export const signupUrl = `${homeUrl}signup/`;

export function accountEntryUrl(page, destination) {
  return destination ? `${page}?next=${encodeURIComponent(destination)}` : page;
}

export function accountDestination() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next?.startsWith("/") || next.startsWith("//")) return homeUrl;
  const destination = new URL(next, window.location.origin);
  if (destination.origin !== window.location.origin || !destination.pathname.startsWith(homeUrl)) return homeUrl;
  const path = destination.pathname.replace(/\/+$/, "");
  if ([loginUrl, signupUrl].some(url => url.replace(/\/+$/, "") === path)) return homeUrl;
  return destination.href;
}
