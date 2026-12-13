/* ============================================================
   Marsa — التثبيت على الشاشة وحالة الاتصال
   - بيمسك دعوة التثبيت من المتصفح ويعرضها في كارت هادي مرة واحدة.
   - على الآيفون بيوري الخطوات (مشاركة ← إضافة إلى الشاشة الرئيسية).
   - بيقول بلطف لما النت يقطع إن التطبيق شغال من الجهاز.
   ============================================================ */
(function () {
  "use strict";

  const KEY = "marsa_install_v1";
  const UI = window.MarsaUI || null;
  let deferred = null;
  let card = null;
  let collapseTimer = 0;
  let pill = null;
  let pillTimer = null;

  function read() {
    try {
      return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {};
    } catch (error) {
      return {};
    }
  }

  function write(patch) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(Object.assign(read(), patch || {})));
    } catch (error) {
      /* مش مشكلة */
    }
  }

  function standalone() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: window-controls-overlay)").matches ||
      window.navigator.standalone === true
    );
  }

  function isIOS() {
    const ua = window.navigator.userAgent || "";
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document);
  }

  /* الكارت بيقعد في أول المحتوى، مش طاير فوقه: قبل كده كان fixed
     وبيغطّي نص الصفحة في كل مرة تفتح فيها التطبيق. */
  function slot() {
    return document.getElementById("install-slot") || document.body;
  }

  function removeCard() {
    window.clearTimeout(collapseTimer);
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
    document.body.classList.remove("has-install-card");
    document.body.classList.remove("install-compact");
  }

  /* بعد ما تظهر كاملة مرة، بتصغر لسطر واحد هادي جوه الصفحة نفسها —
     مفيش حاجة طايرة فوق المحتوى. */
  function collapseCard() {
    if (!card) return;
    card.classList.add("is-compact");
    card.innerHTML = `
      <button class="marsa-install-line" type="button" data-marsa-install-expand>
        <svg class="icon" aria-hidden="true"><use href="#icon-download"></use></svg>
        <span>ثبّتي مَرْسَى على الشاشة</span>
      </button>
      <button class="marsa-install-x" type="button" data-marsa-install-later aria-label="بعدين">×</button>
    `;
    document.body.classList.add("install-compact");
    write({ collapsed: true });
    const expand = card.querySelector("[data-marsa-install-expand]");
    if (expand) expand.addEventListener("click", expandCard);
    const later = card.querySelector("[data-marsa-install-later]");
    if (later) {
      later.addEventListener("click", () => {
        write({ dismissed: true, dismissedAt: new Date().toISOString() });
        removeCard();
      });
    }
  }

  function expandCard() {
    const mode = deferred ? "prompt" : "ios";
    removeCard();
    buildCard(mode, true);
  }

  function scheduleCollapse() {
    window.clearTimeout(collapseTimer);
    collapseTimer = window.setTimeout(collapseCard, 9000);
  }

  function buildCard(mode, forceFull) {
    if (card) return card;
    card = document.createElement("div");
    card.className = "marsa-install";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "تثبيت مَرْسَى");
    card.innerHTML = `
      <span class="marsa-install-icon" aria-hidden="true">
        <svg class="icon"><use href="#icon-download"></use></svg>
      </span>
      <div class="marsa-install-copy">
        <strong>ثبّتي مَرْسَى على الشاشة</strong>
        <p>${
          mode === "ios"
            ? "من زر المشاركة في سفاري اختاري «إضافة إلى الشاشة الرئيسية»، وهتلاقي مَرْسَى زي أي تطبيق."
            : "تفتحيه بضغطة، وتشتغل من غير نت، وبياناتك تفضل على جهازك."
        }</p>
      </div>
      <div class="marsa-install-actions">
        ${
          mode === "ios"
            ? ""
            : `<button class="btn btn-primary btn-sm" type="button" data-marsa-install>تثبيت</button>`
        }
        <button class="btn btn-ghost btn-sm" type="button" data-marsa-install-later>بعدين</button>
      </div>
    `;
    slot().appendChild(card);
    document.body.classList.add("has-install-card");

    const later = card.querySelector("[data-marsa-install-later]");
    if (later) {
      later.addEventListener("click", () => {
        write({ dismissed: true, dismissedAt: new Date().toISOString() });
        removeCard();
      });
    }

    const go = card.querySelector("[data-marsa-install]");
    if (go) {
      go.addEventListener("click", async () => {
        if (!deferred) return;
        go.disabled = true;
        try {
          deferred.prompt();
          const choice = await deferred.userChoice;
          if (choice && choice.outcome === "accepted") {
            write({ installed: true, installedAt: new Date().toISOString() });
            if (UI) UI.toast("اتثبّتت. هتلاقيها على الشاشة باسم مَرْسَى.", "success");
          } else {
            write({ dismissed: true, dismissedAt: new Date().toISOString() });
          }
        } catch (error) {
          /* المتصفح رفض الدعوة، مش مشكلة */
        }
        deferred = null;
        removeCard();
      });
    }
    if (read().collapsed && !forceFull) collapseCard();
    else scheduleCollapse();
    return card;
  }

  function offerLater() {
    if (standalone()) return;
    const state = read();
    if (state.installed || state.dismissed) return;
    window.setTimeout(() => {
      if (standalone() || card) return;
      if (deferred) buildCard("prompt");
      else if (isIOS()) buildCard("ios");
    }, 6500);
  }

  function pillShow(text) {
    if (!pill) {
      pill = document.createElement("div");
      pill.className = "marsa-net-pill";
      pill.setAttribute("role", "status");
      document.body.appendChild(pill);
    }
    pill.textContent = text;
    pill.classList.add("is-on");
  }

  function pillHide(delay) {
    window.clearTimeout(pillTimer);
    pillTimer = window.setTimeout(() => {
      if (pill) pill.classList.remove("is-on");
    }, delay || 0);
  }

  function watchNetwork() {
    const update = () => {
      if (window.navigator.onLine) {
        if (pill) pillHide(1800);
      } else {
        pillShow("مفيش نت — مَرْسَى شغال من جهازك");
      }
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if (!window.navigator.onLine) update();
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    const state = read();
    if (!state.installed && !state.dismissed && !standalone()) buildCard("prompt");
  });

  window.addEventListener("appinstalled", () => {
    write({ installed: true, installedAt: new Date().toISOString() });
    removeCard();
  });

  window.MarsaInstall = {
    offer: offerLater,
    canPrompt: () => Boolean(deferred),
    isInstalled: standalone
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", offerLater);
  else offerLater();

  watchNetwork();
})();
