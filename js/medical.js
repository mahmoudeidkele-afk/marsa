/* ============================================================
   Marsa — emergency medical card
   Stored only on this device. No upload, no account.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;

  const BLOOD_TYPES = ["A+", "A−", "B+", "B−", "AB+", "AB−", "O+", "O−", "غير معروف"];

  function safety() {
    return (Store.state && Store.state.safety) || {};
  }

  function data() {
    const current = safety().medical || {};
    return {
      bloodType: current.bloodType || "",
      allergies: current.allergies || "",
      conditions: current.conditions || "",
      medications: current.medications || "",
      notes: current.notes || "",
      showOnLock: current.showOnLock !== false,
      updatedAt: current.updatedAt || ""
    };
  }

  function save(patch) {
    return Store.saveMedical(patch || {});
  }

  function lines(value) {
    return UI.escapeHTML(value || "").replace(/\n/g, "<br>");
  }

  function phoneHref(value) {
    const digits = String(value || "").replace(/[^\d+]/g, "");
    return digits ? `tel:${digits}` : "";
  }

  function contact() {
    const state = safety();
    return {
      name: state.trustedName || "",
      phone: state.trustedPhone || ""
    };
  }

  function bloodLabel(value) {
    return value ? value.replace("−", "-") : "غير مسجّل";
  }

  function summary() {
    const info = data();
    const parts = [];
    if (info.bloodType) parts.push(`فصيلة ${bloodLabel(info.bloodType)}`);
    if (info.allergies) parts.push("حساسية");
    if (info.conditions) parts.push("حالة مزمنة");
    return parts.length ? parts.join(" • ") : "أضيفي فصيلة الدم والحساسية لتكون جاهزة في الطوارئ.";
  }

  function emergencyNumbersHTML() {
    const numbers = (window.MARSA_LIFE_DATA && window.MARSA_LIFE_DATA.emergencyNumbers) || [];
    return numbers.map((item) => `
      <a class="medical-call medical-call-emergency" href="tel:${String(item.number).replace(/[^\d+]/g, "")}">
        <span class="medical-call-icon">${UI.icon(item.icon || "phone")}</span>
        <span><small>${UI.escapeHTML(item.label)}</small><strong>${UI.escapeHTML(item.number)}</strong></span>
      </a>
    `).join("");
  }

  function cardHTML(options) {
    const config = options || {};
    const info = data();
    const person = contact();
    const phone = phoneHref(person.phone);
    return `
      <article class="medical-card ${config.compact ? "medical-card-compact" : ""}">
        <div class="medical-card-top">
          <div>
            <span class="eyebrow eyebrow-coral">بطاقة طوارئ</span>
            <h3>${UI.escapeHTML(person.name || "معلوماتي الطبية")}</h3>
          </div>
          <span class="medical-blood">${UI.escapeHTML(bloodLabel(info.bloodType))}</span>
        </div>
        <div class="medical-grid">
          <div class="medical-field">
            <span>الحساسية</span>
            <p>${lines(info.allergies) || "لا توجد معلومات مسجّلة"}</p>
          </div>
          <div class="medical-field">
            <span>أمراض مزمنة</span>
            <p>${lines(info.conditions) || "لا توجد معلومات مسجّلة"}</p>
          </div>
          <div class="medical-field">
            <span>أدوية مهمة</span>
            <p>${lines(info.medications) || "لا توجد معلومات مسجّلة"}</p>
          </div>
          <div class="medical-field">
            <span>ملاحظات</span>
            <p>${lines(info.notes) || "لا توجد ملاحظات"}</p>
          </div>
        </div>
        <div class="medical-actions">
          ${phone ? `<a class="medical-call" href="${phone}"><span class="medical-call-icon">${UI.icon("phone")}</span><span><small>الشخص الموثوق</small><strong>${UI.escapeHTML(person.name || "اتصال")} • ${UI.escapeHTML(person.phone)}</strong></span></a>` : `<div class="medical-call is-empty"><span class="medical-call-icon">${UI.icon("phone")}</span><span><small>الشخص الموثوق</small><strong>أضيفيه من إعدادات الأمان</strong></span></div>`}
          ${emergencyNumbersHTML()}
        </div>
        <p class="medical-fine">هذه البطاقة للاستخدام الطارئ داخل التطبيق. في الخطر الفوري اتصلي برقم الإسعاف المحلي. المعلومات محفوظة على هذا الجهاز فقط.</p>
      </article>
    `;
  }

  function openCard() {
    UI.openModal({
      eyebrow: "بطاقة الطوارئ",
      title: "معلومات تنقذ وقتًا.",
      size: "normal",
      body: `
        ${cardHTML()}
        <div class="modal-actions">
          <button class="btn btn-soft" type="button" data-medical-edit>${UI.icon("edit")} تعديل البطاقة</button>
          <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
        </div>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-medical-edit]").addEventListener("click", () => openEditor());
      }
    });
  }

  function openEditor(onDone) {
    const info = data();
    UI.openModal({
      eyebrow: "بطاقة الطوارئ",
      title: "ماذا يحتاج منكِ شخص في الطوارئ؟",
      size: "normal",
      body: `
        <form class="life-form medical-form" data-medical-form>
          <div class="form-row">
            <label class="field">
              <span>فصيلة الدم</span>
              <select class="input select" name="bloodType">
                <option value="">غير مسجّل</option>
                ${BLOOD_TYPES.map((type) => `<option value="${type}" ${info.bloodType === type ? "selected" : ""}>${type}</option>`).join("")}
              </select>
            </label>
            <label class="field">
              <span>إظهار البطاقة على شاشة القفل</span>
              <span class="switch-row"><input type="checkbox" name="showOnLock" ${info.showOnLock ? "checked" : ""}> <span>مسموح</span></span>
            </label>
          </div>
          <label class="field"><span>الحساسية</span><textarea class="input textarea" name="allergies" rows="2" placeholder="مثال: البنسلين، المكسرات">${UI.escapeHTML(info.allergies)}</textarea></label>
          <label class="field"><span>أمراض أو حالات مزمنة</span><textarea class="input textarea" name="conditions" rows="2" placeholder="مثال: ربورط، سكري">${UI.escapeHTML(info.conditions)}</textarea></label>
          <label class="field"><span>أدوية مهمة</span><textarea class="input textarea" name="medications" rows="2" placeholder="اسم الدواء والجرعة">${UI.escapeHTML(info.medications)}</textarea></label>
          <label class="field"><span>ملاحظات أخرى</span><textarea class="input textarea" name="notes" rows="2" placeholder="مثال: حساسية من اللاتكس، فصيلة نادرة">${UI.escapeHTML(info.notes)}</textarea></label>
          <p class="life-card-note">لا تضعي كلمات مرور أو معلومات مالية هنا. هذه البطاقة تظهر داخل التطبيق، ويمكن أن تظهر على شاشة القفل إذا سمحتِ بذلك.</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${UI.icon("check")} احفظي البطاقة</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-medical-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          save({
            bloodType: String(form.get("bloodType") || ""),
            allergies: String(form.get("allergies") || "").trim(),
            conditions: String(form.get("conditions") || "").trim(),
            medications: String(form.get("medications") || "").trim(),
            notes: String(form.get("notes") || "").trim(),
            showOnLock: form.get("showOnLock") === "on"
          });
          UI.closeModal();
          UI.toast("حُفظت بطاقة الطوارئ على هذا الجهاز", "success");
          if (onDone) onDone();
        });
      }
    });
  }

  function bind(root) {
    const panel = root || document;
    panel.querySelectorAll("[data-medical-open]").forEach((button) => {
      if (button.dataset.medicalBound) return;
      button.dataset.medicalBound = "1";
      button.addEventListener("click", openCard);
    });
    panel.querySelectorAll("[data-medical-edit]").forEach((button) => {
      if (button.dataset.medicalEditBound) return;
      button.dataset.medicalEditBound = "1";
      button.addEventListener("click", () => openEditor());
    });
  }

  window.MarsaMedical = {
    BLOOD_TYPES,
    data,
    save,
    summary,
    cardHTML,
    openCard,
    openEditor,
    bind
  };
})();
