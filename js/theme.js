/* ============================================================
   Marsa — theme
   The warm "Marsa" identity stays the default.  "ليل البحر"
   is an optional dark palette that keeps the same content and
   layout, and is remembered on this device.
   ============================================================ */
(function () {
  "use strict";

  const KEY = "marsa_theme_v1";
  const NIGHT = "night";
  const WARM = "warm";

  function stored() {
    try {
      return localStorage.getItem(KEY);
    } catch (error) {
      return null;
    }
  }

  function current() {
    return document.documentElement.dataset.theme === NIGHT ? NIGHT : WARM;
  }

  function setMetaTheme(value) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", value === NIGHT ? "#121a1e" : "#f6f1e8");
    const scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute("content", value === NIGHT ? "dark" : "light");
  }

  function paintControls(value) {
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      const night = value === NIGHT;
      button.setAttribute("aria-pressed", String(night));
      button.setAttribute("aria-label", night ? "العودة إلى الوضع الدافئ" : "تفعيل الوضع الليلي");
      const label = button.querySelector("[data-theme-label]");
      if (label) label.textContent = night ? "الوضع الدافئ" : "الوضع الليلي";
      const use = button.querySelector("use");
      if (use) use.setAttribute("href", night ? "#icon-sun" : "#icon-moon");
    });
  }

  function apply(mode, persist) {
    const value = mode === NIGHT ? NIGHT : WARM;
    document.documentElement.dataset.theme = value;
    document.documentElement.style.colorScheme = value === NIGHT ? "dark" : "light";
    setMetaTheme(value);
    if (persist !== false) {
      try { localStorage.setItem(KEY, value); } catch (error) { /* private mode */ }
    }
    if (window.MarsaNative && window.MarsaNative.setTheme) {
      try { window.MarsaNative.setTheme(value); } catch (error) { /* browser */ }
    }
    paintControls(value);
    document.dispatchEvent(new CustomEvent("marsa:theme-changed", { detail: { theme: value } }));
    return value;
  }

  function toggle() {
    return apply(current() === NIGHT ? WARM : NIGHT, true);
  }

  function init() {
    /* An explicit choice from the moon button beats the mood default,
       which is applied again on every boot by the welcome module. */
    const saved = stored();
    apply(saved === NIGHT || saved === WARM ? saved : current(), false);
    document.addEventListener("click", (event) => {
      const button = event.target.closest ? event.target.closest("[data-theme-toggle]") : null;
      if (!button) return;
      event.preventDefault();
      toggle();
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== KEY) return;
      apply(event.newValue === NIGHT ? NIGHT : WARM, false);
    });
  }

  window.MarsaTheme = { current, apply, toggle, init };
  init();
})();
