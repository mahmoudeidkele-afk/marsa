/* ============================================================
   Marsa — طوارئ
   أرقام الطوارئ الرسمية + خطوات الإسعاف الأولي، بضغطة من الرئيسية.
   الأرقام متحققة من بوابات حكومية (kfs.gov.eg و minia.gov.eg)،
   والخطوات من مصادر NHS / NWAS. الدليل تثقيفي مش بديل عن الطبيب.
   ============================================================ */
(function () {
  "use strict";

  /* ui.js بيتحمّل بعدنا، فبنقراه وقت الاستخدام */
  function ui() {
    return window.MarsaUI;
  }

  /* الأرقام الأساسية — kfs.gov.eg/directory + minia.gov.eg (بوابات حكومية) */
  const PRIMARY = [
    { label: "الإسعاف", number: "123", icon: "first-aid", note: "الحالة الخطرة أو الإصابة" },
    { label: "الطوارئ الموحد", number: "112", icon: "alert", note: "رقم واحد لكل الطوارئ" },
    { label: "الشرطة", number: "122", icon: "shield", note: "نجدة وأمن" },
    { label: "المطافي", number: "180", icon: "flame", note: "حريق أو إنقاذ" }
  ];

  const MORE = [
    { label: "طوارئ الصحة", number: "105" },
    { label: "الرعاية الحرجة والعاجلة", number: "16474" },
    { label: "طوارئ الغاز", number: "129" },
    { label: "طوارئ الكهرباء", number: "121" },
    { label: "المياه", number: "125" },
    { label: "شرطة المرور", number: "128" },
    { label: "نجدة الطفل", number: "16000" }
  ];

  function topics() {
    return (window.MARSA_LIFE_DATA && window.MARSA_LIFE_DATA.firstAid) || [];
  }

  function telButton(item, big) {
    return `
      <a class="emergency-call ${big ? "is-big" : ""}" href="tel:${ui().escapeAttr(item.number)}">
        <span class="emergency-call-icon">${ui().icon(item.icon || "phone")}</span>
        <span class="emergency-call-copy">
          <strong>${ui().escapeHTML(item.label)}</strong>
          <b>${ui().escapeHTML(item.number)}</b>
          ${item.note ? `<small>${ui().escapeHTML(item.note)}</small>` : ""}
        </span>
      </a>`;
  }

  function openTopic(id) {
    const topic = topics().find((item) => item.id === id);
    if (!topic) return;
    ui().openModal({
      eyebrow: "خطوات سريعة",
      title: topic.title,
      size: "small",
      body: `
        <div class="first-aid-topic">
          <p class="first-aid-summary">${ui().escapeHTML(topic.summary)}</p>
          <ol class="first-aid-steps">
            ${topic.steps.map((step) => `<li>${ui().escapeHTML(step)}</li>`).join("")}
          </ol>
          <p class="first-aid-disclaimer">${ui().icon("alert")} خطوات عامة من مصادر NHS/NWAS للتثقيف، مش بديل عن التدريب أو الطبيب. في أي شك اتصلي بالإسعاف.</p>
          <div class="modal-actions">
            <a class="btn btn-primary" href="tel:123">${ui().icon("phone")} اتصلي بالإسعاف ١٢٣</a>
            <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
          </div>
        </div>
      `
    });
  }

  function panel() {
    if (!ui()) return;
    ui().openModal({
      eyebrow: "طوارئ",
      title: "أرقام وخطوات، بسرعة.",
      size: "normal",
      body: `
        <div class="emergency-sheet">
          <p class="emergency-warning">${ui().icon("alert")} لو فيه خطر على الحياة: اتصلي بالإسعاف فورًا، وبعدها اقرئي الخطوات.</p>
          <div class="emergency-primary">
            ${PRIMARY.map((item) => telButton(item, true)).join("")}
          </div>
          <div class="emergency-more">
            ${MORE.map((item) => `<a class="emergency-chip" href="tel:${ui().escapeAttr(item.number)}"><span>${ui().escapeHTML(item.label)}</span><b>${ui().escapeHTML(item.number)}</b></a>`).join("")}
          </div>
          <h3 class="emergency-sub">خطوات سريعة</h3>
          <div class="emergency-topics">
            ${topics().map((topic) => `
              <button class="emergency-topic" type="button" data-emergency-topic="${ui().escapeAttr(topic.id)}">
                <span class="emergency-topic-icon">${ui().icon(topic.icon)}</span>
                <span><strong>${ui().escapeHTML(topic.title)}</strong><small>${ui().escapeHTML(topic.summary)}</small></span>
              </button>`).join("")}
          </div>
          <p class="emergency-source">الأرقام من دليل الهاتف الرسمي على بوابات حكومية (kfs.gov.eg و minia.gov.eg). الخطوات من NHS / NWAS. لو انتِ بره مصر، استخدمي أرقام بلدك.</p>
        </div>
      `,
      onMount(body) {
        body.querySelectorAll("[data-emergency-topic]").forEach((button) => {
          button.addEventListener("click", () => openTopic(button.dataset.emergencyTopic));
        });
      }
    });
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest) return;
    if (event.target.closest("[data-emergency-open]")) {
      event.preventDefault();
      panel();
    }
  });

  window.MarsaEmergency = { panel, openTopic };
})();
