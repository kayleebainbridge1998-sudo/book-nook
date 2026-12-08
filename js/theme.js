import { ICON } from "./icons.js";
// Light / dark / match phone. Remembered on this device so the first paint is right.
export function applyTheme(t) {
  const r = document.documentElement;
  if (t === "light" || t === "dark") r.dataset.theme = t; else delete r.dataset.theme;
  try { localStorage.setItem("bn-theme", t || "auto"); } catch { }
  const dark = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#151a13" : "#ebe8d8");
  const b = document.getElementById("themeBtn"); if (b) b.innerHTML = dark ? ICON.sun : ICON.moon;
}
