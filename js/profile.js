/* ============================================================
   Marsa — profile (public build)
   The app ships with no personal names. Whoever opens it can
   fill in their own name and the name of someone they hold dear;
   both stay on the device and are never sent anywhere.
   ============================================================ */
(function () {
  "use strict";

  const KEY = "marsa_profile_v1";
  const FALLBACK_OWNER = "صاحبة المساحة";
  const FALLBACK_BELOVED = "مَن تُحبين";

  const state = { owner: "", beloved: "", note: "" };

  function load() {
    try {
      const raw = window.localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        state.owner = String(parsed.owner || "").slice(0, 40);
        state.beloved = String(parsed.beloved || "").slice(0, 40);
        state.note = String(parsed.note || "").slice(0, 160);
      }
    } catch (error) {
      /* keep defaults */
    }
    return state;
  }

  function save(patch) {
    Object.assign(state, patch || {});
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  }

  function owner() {
    return state.owner || FALLBACK_OWNER;
  }

  function initial() {
    const name = state.owner.trim();
    return name ? name.charAt(0) : "م";
  }

  function beloved() {
    return state.beloved || FALLBACK_BELOVED;
  }

  function personalize(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-profile]").forEach((node) => {
      const field = node.dataset.profile;
      if (field === "owner") node.textContent = owner();
      else if (field === "initial") node.textContent = initial();
      else if (field === "beloved") node.textContent = beloved();
      else if (field === "note") node.textContent = state.note || "";
    });
    const title = document.querySelector("title");
    if (title && state.owner) {
      title.textContent = title.textContent.replace(/ — .*$/, "") + ` — مساحة ${state.owner}`;
    }
  }

  function open(intro) {
    const UI = window.MarsaUI;
    if (!UI) return;
    UI.openModal({
      eyebrow: "بياناتك",
      title: "اسمك وحاجة تخصك",
      size: "narrow",
      body: `
        ${intro ? `<p class="soft-note">التطبيق بيبدأ فاضي من غير أي اسم. اكتبي اللي تحبي يظهر لك بس — كله بيتحفظ على جهازك.</p>` : ""}
        <form class="profile-form" data-profile-form>
          <label class="field">
            <span>اسمك</span>
            <input class="input" name="owner" type="text" maxlength="40" value="${UI.escapeAttr(state.owner)}" placeholder="مثلاً: اسمك الأول">
          </label>
          <label class="field">
            <span>اسم حد عزيز بتحبي تفتكريه</span>
            <input class="input" name="beloved" type="text" maxlength="40" value="${UI.escapeAttr(state.beloved)}" placeholder="يظهر في ركن الذكرى">
          </label>
          <label class="field">
            <span>سطر صغير تحبي يظهر مع الذكرى (اختياري)</span>
            <input class="input" name="note" type="text" maxlength="160" value="${UI.escapeAttr(state.note)}" placeholder="دعاء أو جملة قصيرة">
          </label>
          <fieldset class="welcome-moods profile-moods">
            <legend>مزاج الشكل</legend>
            <div class="welcome-mood-row">
              <button class="welcome-mood" type="button" data-mood-pick="hadi" aria-pressed="false">
                <span class="welcome-mood-swatch" data-swatch="hadi" aria-hidden="true"></span>
                <strong>هادي</strong>
                <span>أخضر بحري وورق فاتح</span>
              </button>
              <button class="welcome-mood" type="button" data-mood-pick="dafi" aria-pressed="false">
                <span class="welcome-mood-swatch" data-swatch="dafi" aria-hidden="true"></span>
                <strong>دافي</strong>
                <span>نغمات رملية ودفء خفيف</span>
              </button>
              <button class="welcome-mood" type="button" data-mood-pick="layli" aria-pressed="false">
                <span class="welcome-mood-swatch" data-swatch="layli" aria-hidden="true"></span>
                <strong>ليلي</strong>
                <span>خلفية غامقة لآخر اليوم</span>
              </button>
            </div>
          </fieldset>
          <p class="life-card-note">مفيش أي حاجة من دي بتتبعت لأي مكان، ومش بتتحفظ في أي نسخة احتياطية غير على جهازك.</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>بعدين</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-profile-form]");
        if (window.MarsaWelcome && window.MarsaWelcome.applyMood) window.MarsaWelcome.applyMood(window.MarsaWelcome.mood(), false);
        body.querySelectorAll("[data-mood-pick]").forEach((button) => {
          button.addEventListener("click", () => {
            if (window.MarsaWelcome && window.MarsaWelcome.applyMood) window.MarsaWelcome.applyMood(button.dataset.moodPick, true);
          });
        });
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          save({
            owner: form.elements.owner.value.trim(),
            beloved: form.elements.beloved.value.trim(),
            note: form.elements.note.value.trim()
          });
          personalize(document);
          dialog.close();
          UI.toast("اتحفظت بياناتك على جهازك.", "success");
        });
      }
    });
  }

  function maybeFirstRun() {
    if (window.MarsaWelcome && !window.MarsaWelcome.done()) return;
    const dialog = document.getElementById("app-modal");
    if (dialog && dialog.open) {
      window.setTimeout(maybeFirstRun, 4000);
      return;
    }
    let seen = false;
    try {
      seen = Boolean(window.localStorage.getItem(KEY));
    } catch (error) {
      seen = true;
    }
    if (seen) return;
    window.setTimeout(() => open(true), 1400);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("[data-open-profile]") : null;
    if (button) {
      event.preventDefault();
      open(false);
    }
  });

  load();

  function boot() {
    window.setTimeout(maybeFirstRun, 1700);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.MarsaProfile = {
    KEY,
    state,
    load,
    save,
    owner,
    initial,
    beloved,
    personalize,
    open,
    maybeFirstRun
  };
})();
