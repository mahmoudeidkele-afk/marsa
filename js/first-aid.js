/* ============================================================
   Marsa — offline first-aid guide
   General education only, not a replacement for emergency care.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;

  function topics() {
    return (window.MARSA_LIFE_DATA && window.MARSA_LIFE_DATA.firstAid) || [];
  }

  function disclaimer() {
    return `<p class="first-aid-disclaimer">${UI.icon("alert")} هذا دليل تثقيفي عام، وليس بديلًا عن التدريب أو الطبيب. في الطوارئ اتصلي برقم الإسعاف المحلي فورًا.</p>`;
  }

  function openTopic(id) {
    const topic = topics().find((item) => item.id === id);
    if (!topic) return;
    UI.openModal({
      eyebrow: "إسعافات أولية",
      title: topic.title,
      size: "small",
      body: `
        <div class="first-aid-topic">
          <span class="first-aid-topic-icon">${UI.icon(topic.icon)}</span>
          <p class="first-aid-summary">${UI.escapeHTML(topic.summary)}</p>
          <ol class="first-aid-steps">
            ${topic.steps.map((step) => `<li>${UI.escapeHTML(step)}</li>`).join("")}
          </ol>
          ${disclaimer()}
          <div class="modal-actions">
            <a class="btn btn-primary" href="tel:123">${UI.icon("phone")} اتصلي بالإسعاف</a>
            <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
          </div>
        </div>
      `
    });
  }

  function openGuide() {
    UI.openModal({
      eyebrow: "إسعافات أولية",
      title: "خطوات صغيرة، وقت ثمين.",
      size: "normal",
      body: `
        <div class="first-aid-guide">
          <p class="first-aid-intro">محتوى مختصر يعمل دون إنترنت. اقرئيه بهدوء، واتصلي بالطوارئ عند أي شك.</p>
          <div class="first-aid-grid">
            ${topics().map((topic) => `
              <button class="first-aid-tile" type="button" data-first-aid-topic="${topic.id}">
                <span class="first-aid-tile-icon">${UI.icon(topic.icon)}</span>
                <span><strong>${UI.escapeHTML(topic.title)}</strong><small>${UI.escapeHTML(topic.summary)}</small></span>
                ${UI.icon("chevron-left")}
              </button>
            `).join("")}
          </div>
          ${disclaimer()}
        </div>
      `,
      onMount: (panel) => {
        panel.querySelectorAll("[data-first-aid-topic]").forEach((button) => {
          button.addEventListener("click", () => openTopic(button.dataset.firstAidTopic));
        });
      }
    });
  }

  function renderCard() {
    return `
      <article class="safety-card first-aid-card">
        <div class="safety-card-head">
          <span class="safety-card-icon">${UI.icon("first-aid")}</span>
          <div><h3>إسعافات أولية</h3><p>خطوات سريعة تعمل دون إنترنت.</p></div>
        </div>
        <div class="first-aid-quick">
          ${topics().slice(0, 4).map((topic) => `<button type="button" data-first-aid-topic="${topic.id}">${UI.icon(topic.icon)} ${UI.escapeHTML(topic.title)}</button>`).join("")}
        </div>
        <button class="btn btn-soft btn-sm btn-block" type="button" data-first-aid-open>${UI.icon("book")} افتحي الدليل كاملًا</button>
      </article>
    `;
  }

  function bind(root) {
    const panel = root || document;
    panel.querySelectorAll("[data-first-aid-topic]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", () => openTopic(button.dataset.firstAidTopic));
    });
    panel.querySelectorAll("[data-first-aid-open]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", openGuide);
    });
  }

  window.MarsaFirstAid = {
    topics,
    openGuide,
    openTopic,
    renderCard,
    bind
  };
})();
