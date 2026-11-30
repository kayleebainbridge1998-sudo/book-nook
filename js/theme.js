// Light / dark / match phone. Remembered on this device so the first paint is right.
export function applyTheme(t) {
  const r = document.documentElement;
  if (t === "light" || t === "dark") r.dataset.theme = t; else delete r.dataset.theme;
  try { localStorage.setItem("bn-theme", t || "auto"); } catch { }
  const dark = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1b1729" : "#fbf9fe");
  const b = document.getElementById("themeBtn"); if (b) b.textContent = dark ? "☀️" : "🌙";
}
