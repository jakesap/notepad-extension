// Applies the saved theme class before the stylesheet paints, so the popup
// never flashes the wrong theme. Loaded as an external script because the
// extension CSP blocks inline scripts. Keep the key and default in sync with
// <ThemeProvider> in src/main.tsx.
(function () {
  try {
    var theme = localStorage.getItem("vite-ui-theme");
    if (theme !== "light" && theme !== "dark" && theme !== "system") theme = "dark";
    if (theme === "system") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    var root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  } catch (e) {
    /* keep the default class from index.html */
  }
})();
