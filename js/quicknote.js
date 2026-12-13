/* ============================================================
   Marsa — Quick add
   من الرئيسية بضغطة: ملاحظة، مهمة، تذكير، أو مصروف.
   كل حاجة بتتحفظ على الجهاز بس.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function localInput(offsetMinutes) {
    const d = new Date(Date.now() + (offsetMinutes || 0) * 60000);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  const TYPES = [
    { id: "note", label: "ملاحظة", icon: "note" },
    { id: "task", label: "مهمة", icon: "list-check" },
    { id: "reminder", label: "تذكير", icon: "bell" },
    { id: "expense", label: "مصروف", icon: "wallet" }
  ];

  function fieldsFor(type) {
    if (type === "task") {
      return `
        <label class="field"><span>المهمة</span>
          <input class="input" name="text" maxlength="120" placeholder="مثلاً: أراجع فصل الأدوية" required>
        </label>
        <label class="field"><span>النوع</span>
          <select class="select" name="category">
            <option value="دراسة">دراسة</option>
            <option value="محاضرة">محاضرة</option>
            <option value="بيت">بيت</option>
            <option value="شخصي">شخصي</option>
          </select>
        </label>
      `;
    }
    if (type === "reminder") {
      return `
        <label class="field"><span>التذكير</span>
          <input class="input" name="title" maxlength="120" placeholder="مثلاً: أتصل بماما" required>
        </label>
        <label class="field"><span>الوقت</span>
          <input class="input" name="at" type="datetime-local" value="${localInput(60)}" required>
        </label>
        <label class="field"><span>التكرار</span>
          <select class="select" name="repeat">
            <option value="none">مرة واحدة</option>
            <option value="daily">كل يوم</option>
            <option value="weekly">كل أسبوع</option>
          </select>
        </label>
      `;
    }
    if (type === "expense") {
      return `
        <label class="field"><span>على إيه</span>
          <input class="input" name="title" maxlength="80" placeholder="مثلاً: مواصلات" required>
        </label>
        <label class="field"><span>المبلغ (ج.م)</span>
          <input class="input" name="amount" type="number" min="0" step="0.5" inputmode="decimal" placeholder="٠" required>
        </label>
        <label class="field"><span>البند</span>
          <select class="select" name="category">
            <option value="مواصلات">مواصلات</option>
            <option value="أكل">أكل</option>
            <option value="دراسة">دراسة</option>
            <option value="بيت">بيت</option>
            <option value="عام">عام</option>
          </select>
        </label>
      `;
    }
    return `
      <label class="field"><span>العنوان</span>
        <input class="input" name="title" maxlength="80" placeholder="فكرة، محاضرة، أو حاجة تحبي تفتكريها">
      </label>
      <label class="field"><span>اكتبي ما في بالك</span>
        <textarea class="input textarea" name="body" rows="5" placeholder="كل حاجة هتتحفظ على جهازك، بعيدًا عن أي حد." required></textarea>
      </label>
    `;
  }

  function panel(startType) {
    if (!UI || !Store) return;
    let type = TYPES.some((item) => item.id === startType) ? startType : "note";

    const modal = UI.openModal({
      title: "إضافة سريعة",
      eyebrow: "مساحتك",
      body: `
        <div class="qa-types" role="tablist" aria-label="نوع الإضافة">
          ${TYPES.map(
            (item) => `<button class="qa-type" type="button" role="tab" data-qa-type="${item.id}" aria-selected="false">${UI.icon(item.icon)} ${item.label}</button>`
          ).join("")}
        </div>
        <form class="qa-form" data-qa-form>
          <div data-qa-fields></div>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit" data-qa-submit>احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
        <p class="life-card-note">كل ده بيتحفظ على جهازك بس.</p>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-qa-form]");
        const fields = body.querySelector("[data-qa-fields]");
        const submit = body.querySelector("[data-qa-submit]");

        const paint = () => {
          body.querySelectorAll("[data-qa-type]").forEach((button) => {
            const active = button.dataset.qaType === type;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-selected", String(active));
          });
          fields.innerHTML = fieldsFor(type);
          submit.textContent = type === "note" ? "احفظي الملاحظة" : "احفظي";
          const first = fields.querySelector("input, textarea");
          if (first) setTimeout(() => first.focus({ preventScroll: true }), 60);
        };

        body.querySelectorAll("[data-qa-type]").forEach((button) => {
          button.addEventListener("click", () => {
            type = button.dataset.qaType;
            paint();
          });
        });

        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(form);
          let saved = false;
          let message = "اتحفظ.";

          if (type === "note") {
            const text = String(data.get("body") || "").trim();
            if (!text) return;
            Store.addNote({
              title: String(data.get("title") || "").trim() || "ملاحظة سريعة",
              body: text,
              category: "عام",
              color: "sage"
            });
            saved = true;
            message = "الملاحظة اتحفظت في ركن التمريض.";
          } else if (type === "task") {
            const text = String(data.get("text") || "").trim();
            if (!text) return;
            Store.addTask(text, String(data.get("category") || "دراسة"));
            saved = true;
            message = "المهمة اتضافت لمهام النهاردة.";
          } else if (type === "reminder") {
            const title = String(data.get("title") || "").trim();
            const at = String(data.get("at") || "");
            if (!title || !at) return;
            if (window.MarsaLifeStore) {
              window.MarsaLifeStore.addReminder({
                title,
                at: new Date(at).toISOString(),
                repeat: String(data.get("repeat") || "none"),
                kind: "personal"
              });
              saved = true;
              message = "التذكير اتسجل، وهينبهك في وقته والتطبيق مفتوح.";
            }
          } else if (type === "expense") {
            const amount = Number(data.get("amount"));
            if (!amount) return;
            if (window.MarsaLifeStore) {
              window.MarsaLifeStore.addExpense({
                title: String(data.get("title") || "مصروف"),
                amount,
                category: String(data.get("category") || "عام")
              });
              saved = true;
              message = "المصروف اتسجل في الميزانية.";
            }
          }

          if (!saved) return;
          if (dialog) dialog.close();
          UI.toast(message, "success");
          if (window.MarsaApp && window.MarsaApp.refresh) {
            setTimeout(() => {
              try { window.MarsaApp.refresh(); } catch (error) { /* ignore */ }
            }, 220);
          }
        });

        paint();
      }
    });
    return modal;
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("[data-quicknote]") : null;
    if (button) {
      event.preventDefault();
      panel(button.dataset.quicknoteType || "note");
    }
  });

  window.MarsaQuickNote = { panel };
})();
