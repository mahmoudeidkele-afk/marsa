/* ============================================================
   Marsa — welcome (first run)
   يسأل صاحبة الجهاز عن اسمها ومزاج الشكل مرة واحدة بس،
   وكل حاجة بتتخزن على الجهاز (localStorage) ومش بتتبعت لأي مكان.
   ============================================================ */
(function () {
  "use strict";

  const SEEN_KEY = "marsa_welcome_v1";
  const MOOD_KEY = "marsa_mood_v1";
  const MOODS = ["hadi", "dafi", "layli"];

  function read(key) {
    try {
      return window.localStorage.getItem(key) || "";
    } catch (error) {
      return "";
    }
  }

  function write(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function done() {
    return Boolean(read(SEEN_KEY));
  }

  function mood() {
    const value = read(MOOD_KEY);
    return MOODS.indexOf(value) === -1 ? "hadi" : value;
  }

  function applyMood(value, persist) {
    const chosen = MOODS.indexOf(value) === -1 ? "hadi" : value;
    const root = document.documentElement;
    root.dataset.mood = chosen;
    /* If she picked a theme with the moon button, that choice wins on boot;
       the mood only paints the theme while no explicit choice exists. */
    const explicit = read("marsa_theme_v1");
    const mayPaint = persist !== false || (explicit !== "night" && explicit !== "warm");
    if (mayPaint && window.MarsaTheme && window.MarsaTheme.apply) {
      window.MarsaTheme.apply(chosen === "layli" ? "night" : "warm", persist !== false);
    }
    if (persist !== false) write(MOOD_KEY, chosen);
    document.querySelectorAll("[data-mood-pick]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.moodPick === chosen));
    });
    return chosen;
  }

  const LABELS = {
    hadi: { title: "هادي", note: "أخضر بحري وورق فاتح" },
    dafi: { title: "دافي", note: "نغمات رملية ودفء خفيف" },
    layli: { title: "ليلي", note: "خلفية غامقة لآخر اليوم" }
  };

  function buildOverlay() {
    const el = document.createElement("div");
    el.className = "welcome-screen";
    el.id = "welcome-screen";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "welcome-title");
    el.innerHTML = `
      <div class="welcome-card">
        <p class="welcome-mark">مَرْسَى</p>
        <h1 id="welcome-title">مساحة معمولة ليكي</h1>
        <p class="welcome-lede">قبل ما نبدأ: اكتبي اسمك، والتطبيق هيناديك بيه. واختاري مزاج الشكل اللي يريحك.</p>
        <form class="welcome-form" data-welcome-form>
          <label class="field">
            <span>اسمك</span>
            <input class="input" name="name" type="text" maxlength="40" autocomplete="given-name" placeholder="اكتبي اسمك الأول" enterkeyhint="done">
          </label>
          <fieldset class="welcome-moods">
            <legend>مزاج الشكل</legend>
            <div class="welcome-mood-row">
              ${MOODS.map(
                (key) => `
                <button class="welcome-mood" type="button" data-mood-pick="${key}" aria-pressed="false">
                  <span class="welcome-mood-swatch" data-swatch="${key}" aria-hidden="true"></span>
                  <strong>${LABELS[key].title}</strong>
                  <span>${LABELS[key].note}</span>
                </button>`
              ).join("")}
            </div>
          </fieldset>
          <p class="welcome-note">الاسم والمزاج بيتخزّنوا على جهازك بس، ومش بيتبعتوا لأي مكان ولا بيظهروا في أي نسخة تتنشر.</p>
          <div class="welcome-actions">
            <button class="btn btn-primary" type="submit">يلا نبدأ</button>
            <button class="btn btn-ghost" type="button" data-welcome-skip>بعدين</button>
          </div>
        </form>
      </div>
    `;
    return el;
  }

  function close(el, skipped) {
    write(SEEN_KEY, skipped ? "skipped" : "done");
    el.classList.add("is-out");
    window.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
      document.body.classList.remove("welcome-open");
    }, 320);
    document.dispatchEvent(new CustomEvent("marsa:welcome-done", { detail: { skipped: Boolean(skipped) } }));
  }

  function open(force) {
    if (!force && done()) return false;
    if (document.getElementById("welcome-screen")) return false;
    const dialog = document.getElementById("app-modal");
    if (dialog && dialog.open && !force) return false;

    const el = buildOverlay();
    document.body.appendChild(el);
    document.body.classList.add("welcome-open");

    const form = el.querySelector("[data-welcome-form]");
    const nameField = form.elements.name;
    if (window.MarsaProfile && window.MarsaProfile.state) nameField.value = window.MarsaProfile.state.owner || "";

    applyMood(mood(), false);
    el.querySelectorAll("[data-mood-pick]").forEach((button) => {
      button.addEventListener("click", () => applyMood(button.dataset.moodPick, true));
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const name = nameField.value.trim().slice(0, 40);
      if (window.MarsaProfile) {
        window.MarsaProfile.save({ owner: name });
        window.MarsaProfile.personalize(document);
        /* الصفحة اللي ورا الشاشة تعيد رسم نفسها بالاسم الجديد من غير reload */
        if (window.MarsaApp && window.MarsaApp.refresh) {
          window.setTimeout(() => {
            try { window.MarsaApp.refresh(); } catch (error) { /* ignore */ }
          }, 320);
        }
      }
      applyMood(mood(), true);
      close(el, false);
      if (window.MarsaUI && window.MarsaUI.toast) {
        window.MarsaUI.toast(name ? `أهلًا يا ${name}، كله محفوظ على جهازك.` : "كله محفوظ على جهازك.", "success");
      }
    });

    el.querySelector("[data-welcome-skip]").addEventListener("click", () => {
      close(el, true);
    });

    const first = el.querySelector(".welcome-mood[aria-pressed='true']") || el.querySelector(".welcome-mood");
    if (first) first.focus({ preventScroll: true });
    return true;
  }

  function boot() {
    applyMood(mood(), false);
    /* اللي عندها اسم محفوظ من نسخة قديمة مش نسألها تاني */
    if (!done() && window.MarsaProfile && window.MarsaProfile.state && String(window.MarsaProfile.state.owner || "").trim()) {
      write(SEEN_KEY, "done");
    }
    window.setTimeout(() => {
      if (done()) return;
      const dialog = document.getElementById("app-modal");
      if (dialog && dialog.open) return;
      open(false);
    }, 900);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.MarsaWelcome = { done, open, mood, applyMood, MOODS };
})();
