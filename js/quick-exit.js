/* ============================================================
   Marsa — quick exit
   On Android the task goes to the background. In a browser the
   current tab is replaced with a blank page.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;

  function exit() {
    try { UI.closeModal(); } catch (error) { /* no modal open */ }
    if (window.MarsaNative && window.MarsaNative.moveToBackground && window.MarsaNative.moveToBackground()) {
      return;
    }
    try {
      window.location.replace("about:blank");
    } catch (error) {
      window.location.href = "about:blank";
    }
  }

  function bind(root) {
    const panel = root || document;
    panel.querySelectorAll("[data-quick-exit]").forEach((button) => {
      if (button.dataset.quickExitBound) return;
      button.dataset.quickExitBound = "1";
      button.addEventListener("click", exit);
    });
  }

  window.MarsaQuickExit = { exit, bind };
})();
