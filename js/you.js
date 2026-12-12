/* ============================================================
   Marsa — حاجات تخصك
   صفحة شخصية هادية: الناس اللي بتحبيهم، أهدافك، الحاجات اللي
   بتفرّحك، وأسلوب مذاكرتك. مفيش هنا أي حاجة عن الصحة ولا الفلوس
   ولا أي حكاية قديمة — ودي حاجة مقصودة.
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const UI = window.MarsaUI;

  const PEOPLE = [
    {
      id: "teta",
      name: "مَن تُحبين",
      note: "مكانها في ركن الذكرى، بالشمعة والدعاء.",
      icon: "flame",
      tone: "rose",
      link: "#/memorial",
      linkLabel: "ركن الذكرى"
    },
    { id: "family", name: "حد من العيلة", note: "", icon: "heart", tone: "coral" },
    { id: "friend", name: "صديقة قريبة", note: "", icon: "heart", tone: "teal" },
    { id: "someone", name: "حد بتحبيه", note: "", icon: "heart", tone: "sage" }
  ];

  const GOALS = [
    {
      id: "quality",
      title: "دبلومة الجودة ومكافحة العدوى",
      note: "خطوة كبيرة، وماشية واحدة واحدة.",
      icon: "graduation-cap",
      tone: "teal"
    },
    {
      id: "sea",
      title: "البحر والسفر",
      note: "تشوفي بحر جديد، وتاخدي نفس عميق.",
      icon: "waves",
      tone: "blue"
    },
    {
      id: "settle",
      title: "الاستقرار في حاجة بتحبيها",
      note: "مكان تحسي فيه إنك في بيتك.",
      icon: "compass",
      tone: "gold"
    }
  ];

  const LOVES = [
    { id: "cats", label: "القطط", icon: "cat" },
    { id: "poetry", label: "الشعر", icon: "feather" },
    { id: "sea", label: "البحر", icon: "waves" }
  ];

  const STUDY = [
    {
      id: "terms",
      title: "المصطلح الإنجليزي بنطقه ومعناه جنبه",
      note: "١٥٣ مصطلح، ودوسة على أي مصطلح في ركن التمريض بتفتح نطقه ومعناه.",
      action: "افتحي قاموس المصطلحات",
      tab: "tools",
      view: "glossary"
    },
    {
      id: "chunks",
      title: "محتوى مقسّم أجزاء صغيرة",
      note: "جزء واحد في الشاشة، بملخص وأسئلة، ومكانك محفوظ.",
      action: "افتحي القارئ المريح",
      tab: "tools",
      view: "reader"
    },
    {
      id: "recall",
      title: "مراجعة بالأسئلة المتكررة",
      note: "الأسئلة اللي بتتغلطي فيها بترجع لك تاني لحد ما تثبت.",
      action: "افتحي اختبري نفسك",
      tab: "quiz"
    }
  ];

  function personCard(person) {
    const inner = `
      <span class="you-person-icon you-tone-${person.tone}">${UI.icon(person.icon)}</span>
      <span class="you-person-copy">
        <strong>${UI.escapeHTML(person.name)}</strong>
        ${person.note ? `<small>${UI.escapeHTML(person.note)}</small>` : ""}
      </span>
      ${person.link ? `<span class="you-person-arrow">${UI.icon("chevron-left")}</span>` : ""}
    `;
    if (person.link) {
      return `<a class="you-person" href="${UI.escapeAttr(person.link)}">${inner}</a>`;
    }
    return `<div class="you-person">${inner}</div>`;
  }

  function goalCard(goal) {
    return `
      <article class="you-goal">
        <span class="you-goal-icon you-tone-${goal.tone}">${UI.icon(goal.icon)}</span>
        <h3>${UI.escapeHTML(goal.title)}</h3>
        <p>${UI.escapeHTML(goal.note)}</p>
      </article>
    `;
  }

  function studyRow(item) {
    const pending = item.view ? ` data-ntool-pending="${UI.escapeAttr(item.view)}"` : "";
    return `
      <div class="you-study-row">
        <div class="you-study-copy">
          <strong>${UI.escapeHTML(item.title)}</strong>
          <p>${UI.escapeHTML(item.note)}</p>
        </div>
        <a class="btn btn-soft btn-sm" href="#/nursing" data-nursing-tab="${UI.escapeAttr(item.tab)}"${pending}>${UI.escapeHTML(item.action)}</a>
      </div>
    `;
  }

  function render() {
    return `
      <div class="page page-width you-page">
        <section class="you-hero reveal">
          <span class="you-hero-pattern" aria-hidden="true"></span>
          <div class="you-hero-copy">
            <span class="eyebrow eyebrow-teal">مساحة ليكي وحدك</span>
            <h1>حاجات تخصك<span>.</span></h1>
            <p>الناس اللي بتحبيهم، وأحلامك، والحاجات الصغيرة اللي بتفرّحك. كلها هنا في مكان واحد هادي.</p>
          </div>
          <div class="you-hero-mark" aria-hidden="true">
            <span class="you-hero-circle">${UI.icon("heart")}</span>
            <span class="you-hero-note" data-profile="owner">لكِ</span>
          </div>
        </section>

        <section class="you-block reveal" aria-labelledby="you-people-title">
          <div class="you-block-head">
            <span class="eyebrow eyebrow-warm">دايرتك القريبة</span>
            <h2 id="you-people-title">الناس اللي بتحبيهم</h2>
          </div>
          <div class="you-people">
            ${PEOPLE.map(personCard).join("")}
          </div>
        </section>

        <section class="you-block reveal" aria-labelledby="you-goals-title">
          <div class="you-block-head">
            <span class="eyebrow eyebrow-teal">على مهلك</span>
            <h2 id="you-goals-title">أهدافك</h2>
          </div>
          <div class="you-goals">
            ${GOALS.map(goalCard).join("")}
          </div>
        </section>

        <section class="you-block reveal" aria-labelledby="you-loves-title">
          <div class="you-block-head">
            <span class="eyebrow eyebrow-coral">بتفرّحك</span>
            <h2 id="you-loves-title">حاجات بتحبيها</h2>
          </div>
          <div class="you-loves">
            ${LOVES.map((item) => `
              <span class="you-love">
                <span class="you-love-icon">${UI.icon(item.icon)}</span>
                ${UI.escapeHTML(item.label)}
              </span>
            `).join("")}
          </div>
        </section>

        <section class="you-block reveal" aria-labelledby="you-study-title">
          <div class="you-block-head">
            <span class="eyebrow eyebrow-teal">الطريقة اللي بتريحك</span>
            <h2 id="you-study-title">أسلوب مذاكرتك</h2>
            <p>مش لازم تقرأي كل حاجة مرة واحدة. الطريقة اللي بتشتغل معاكِ بقت جوه التطبيق.</p>
          </div>
          <div class="you-study">
            ${STUDY.map(studyRow).join("")}
          </div>
          <div class="you-study-demo">
            <span class="you-demo-label">مثال حي</span>
            <p>دوسي على المصطلح ده وشوفي النطق والمعنى جنبه:
              <button class="gl-term" type="button" data-gl="hypertension">Hypertension</button>
            </p>
          </div>
        </section>

        <div data-content-host="personal"></div>

        <p class="you-foot">المساحة دي محفوظة على جهازك، ومحدش بيشوفها غيرك.${" "}وكلها حاجات بتخصك إنتِ بس.</p>
      </div>
    `;
  }

  function mount(root) {
    if (!root) return;
    root.addEventListener("click", (event) => {
      const link = event.target.closest("[data-ntool-pending]");
      if (!link) return;
      window.__marsaPendingNtoolView = link.dataset.ntoolPending || "";
    });
  }

  window.MarsaPages.you = { render, mount };
})();
