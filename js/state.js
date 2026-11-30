// UI state shared between screens, plus routing helpers.
import { getProfile, saveProfile } from "./store.js";

const now = new Date();
export const S = {
  route: "shelf", id: null,          // current screen and book id (for book/edit screens)
  q: "", shelfOwn: "All",
  lib: { status: "All", sort: "recent", genre: "", format: "", own: "", trope: "", shelf: "", limit: 80, q: "" },
  cal: { mode: "Month", y: now.getFullYear(), m: now.getMonth(), day: now.getDate() },
  statsYear: now.getFullYear(),
  draft: null,                        // book being edited
  newFlow: false,                     // edit screen opened from "Add book → type it in"
  user: null,
};

let renderFn = () => { };
export const setRender = f => { renderFn = f; };
export const rerender = () => renderFn();
export const go = hash => { if (location.hash === "#" + hash) rerender(); else location.hash = hash; };

export const DEFAULT_PROFILE = {
  name: "", theme: "auto", hiddenCats: ["Representation"], yearlyGoal: 52, monthlyGoal: 5, arcGoal: 0,
  challenges: [], customShelves: [], readDays: [], celebrated: {}, toured: false
};
export const prof = () => ({ ...DEFAULT_PROFILE, ...getProfile() });
export const setProf = patch => saveProfile(patch);
export const ownerLabel = () => { const n = (prof().name || "").trim(); return n ? (/s$/i.test(n) ? n + "'" : n + "'s") : "My"; };
