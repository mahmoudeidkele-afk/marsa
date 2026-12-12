/* ============================================================
   Marsa — Quick note
   One tap from the home screen to save a thought safely.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  function panel() {
    UI.openModal({
      title: "ملاحظة سريعة",
      eyebrow: "مساحتك",
      body: `
        <form class="quicknote-form" data-quicknote-form>
          <label class="field"><span>العنوان</span>
            <input class="input" name="title" maxlength="80" placeholder="فكرة، محاضرة، أو تذكير…" autofocus>
          </label>
          <label class="field"><span>اكتبي ما في بالك</span>
            <textarea class="input textarea" name="body" rows="6" placeholder="كل حاجة هتتحفظ على جهازك، بعيدًا عن أي حد." required></textarea>
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">حفظ الملاحظة</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount: (body) => {
        const form = body.querySelector("[data-quicknote-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(form);
          const bodyText = String(data.get("body") || "").trim();
          if (!bodyText) return;
          Store.addNote({
            title: String(data.get("title") || "").trim() || "ملاحظة سريعة",
            body: bodyText,
            category: "عام",
            color: "sage"
          });
          UI.closeModal();
          UI.toast("اتحفظت. ترجعيتلاقيها في ركن التمريض.", "success");
        });
      }
    });
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("[data-quicknote]") : null;
    if (button) {
      event.preventDefault();
      panel();
    }
  });

  window.MarsaQuickNote = { panel };
})();
