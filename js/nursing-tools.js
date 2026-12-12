/* ============================================================
   Marsa — nursing study tools
   Skills, flashcards, calculators, quick references and local
   PDF summarization. Educational support only.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Data = window.MARSA_LIFE_DATA;
  const Store = window.MarsaStore;
  const AI = window.MarsaAI;

  const MAX_PDF_CHARS = 84000;
  const PDF_WORKER = "vendor/pdfjs/pdf.worker.min.js";

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    try {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(PDF_WORKER, location.href).href;
    } catch (error) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
    }
  }

  const state = {
    view: "skills",
    skillQuery: "",
    skillCategory: "all",
    deckId: (Data.flashcardDecks[0] && Data.flashcardDecks[0].id) || "",
    cardIndex: 0,
    flipped: false,
    refMode: "diseases",
    refQuery: "",
    pdf: {
      name: "",
      pages: 0,
      extractedPages: 0,
      text: "",
      chars: 0,
      busy: false,
      summary: "",
      message: ""
    }
  };

  const CALCULATORS = [
    {
      id: "bmi",
      eyebrow: "BMI",
      title: "كتلة الجسم",
      icon: "activity",
      note: "مؤشر تقريبي للوزن والطول، ولا يصلح وحده للتشخيص أو للحمل والرياضيين.",
      fields: [
        { name: "weight", label: "الوزن", unit: "كجم", step: "0.1", placeholder: "60" },
        { name: "height", label: "الطول", unit: "سم", step: "0.1", placeholder: "165" }
      ]
    },
    {
      id: "bsa",
      eyebrow: "BSA",
      title: "مساحة سطح الجسم",
      icon: "layers",
      note: "معادلة Mosteller التعليمية. تُستخدم أحيانًا لمراجعة الجرعات حسب سياسة المكان.",
      fields: [
        { name: "weight", label: "الوزن", unit: "كجم", step: "0.1", placeholder: "60" },
        { name: "height", label: "الطول", unit: "سم", step: "0.1", placeholder: "165" }
      ]
    },
    {
      id: "map",
      eyebrow: "MAP",
      title: "متوسط الضغط الشرياني",
      icon: "heart-pulse",
      note: "قيمة مساعدة للملاحظة، وليست بديلًا عن تقييم المريض وسياسة الوحدة.",
      fields: [
        { name: "systolic", label: "الضغط الانقباضي", unit: "mmHg", step: "1", placeholder: "120" },
        { name: "diastolic", label: "الضغط الانبساطي", unit: "mmHg", step: "1", placeholder: "80" }
      ]
    },
    {
      id: "crcl",
      eyebrow: "CrCl",
      title: "تصفية الكرياتينين",
      icon: "droplet",
      note: "تقدير Cockcroft-Gault للبالغين. لا تستخدميها لضبط جرعة نهائية دون مراجعة الصيدلي والفريق.",
      fields: [
        { name: "age", label: "العمر", unit: "سنة", step: "1", placeholder: "30" },
        { name: "weight", label: "الوزن", unit: "كجم", step: "0.1", placeholder: "60" },
        { name: "creatinine", label: "الكرياتينين", unit: "mg/dL", step: "0.01", placeholder: "0.9" },
        {
          name: "sex",
          label: "الجنس",
          type: "select",
          options: [
            { value: "female", label: "أنثى" },
            { value: "male", label: "ذكر" }
          ]
        }
      ]
    },
    {
      id: "drip",
      eyebrow: "Drip",
      title: "سرعة التنقيط الوريدي",
      icon: "timer",
      note: "تحققي من عامل التنقيط المكتوب على مجموعة الإعطاء، ومن أمر الطبيب والبروتوكول.",
      fields: [
        { name: "volume", label: "الحجم", unit: "mL", step: "1", placeholder: "500" },
        { name: "minutes", label: "المدة", unit: "دقيقة", step: "1", placeholder: "240" },
        { name: "factor", label: "عامل التنقيط", unit: "drop/mL", step: "1", placeholder: "20" }
      ]
    },
    {
      id: "pediatric",
      eyebrow: "Pediatric",
      title: "جرعة حسب الوزن",
      icon: "baby",
      note: "حساب تعليمي مبسط. الجرعة القصوى، العمر، والوظائف الكلوية والكبدية تُراجع دائمًا مع المسؤول.",
      fields: [
        { name: "dose", label: "الجرعة الموصوفة", unit: "mg/kg", step: "0.01", placeholder: "10" },
        { name: "weight", label: "وزن الطفل", unit: "كجم", step: "0.1", placeholder: "18" }
      ]
    }
  ];

  function escapeHTML(value) {
    return UI.escapeHTML(value);
  }

  function escapeAttr(value) {
    return UI.escapeAttr(value);
  }

  function normalize(value) {
    return UI.normalizeArabic(String(value || ""));
  }

  function icon(name) {
    return UI.icon(name);
  }

  function formatNumber(value, digits) {
    if (!Number.isFinite(Number(value))) return "—";
    const fixed = Number(value).toFixed(digits == null ? 1 : digits);
    return UI.toArabicDigits(fixed.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1"));
  }

  function viewTabButton(id, label, iconName) {
    return `<button class="${state.view === id ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.view === id}" data-ntool-view="${id}">${icon(iconName)} ${label}</button>`;
  }

  function tabsHTML() {
    return `
      <div class="ntool-tabs" role="tablist" aria-label="أدوات التمريض">
        ${viewTabButton("skills", "المهارات", "stethoscope")}
        ${viewTabButton("cards", "بطاقات المراجعة", "layers")}
        ${viewTabButton("calculators", "الحاسبات", "calculator")}
        ${viewTabButton("reference", "مرجع سريع", "pill")}
        ${viewTabButton("reader", "قارئ مريح", "book")}
        ${viewTabButton("glossary", "المصطلحات", "quote")}
        ${viewTabButton("pdf", "ملخّص PDF", "file-text")}
      </div>
    `;
  }

  /* ---------- skills ---------- */

  function skillCategories() {
    return ["all"].concat(Array.from(new Set(Data.skills.map((skill) => skill.category))));
  }

  function filteredSkills() {
    const query = normalize(state.skillQuery);
    return Data.skills.filter((skill) => {
      const categoryMatch = state.skillCategory === "all" || skill.category === state.skillCategory;
      if (!categoryMatch) return false;
      if (!query) return true;
      return normalize([skill.title, skill.category, skill.intro, skill.safety, skill.steps.join(" ")].join(" ")).includes(query);
    });
  }

  function skillCardHTML(skill) {
    return `
      <button class="ntool-skill-card" type="button" data-ntool-skill="${escapeAttr(skill.id)}">
        <span class="ntool-skill-icon">${icon(skill.icon || "stethoscope")}</span>
        <span class="ntool-skill-copy">
          <span class="ntool-skill-category">${escapeHTML(skill.category)}</span>
          <strong>${escapeHTML(skill.title)}</strong>
          <span>${escapeHTML(skill.intro)}</span>
        </span>
        <span class="ntool-skill-arrow">${icon("arrow-left")}</span>
      </button>
    `;
  }

  function skillGridHTML() {
    const list = filteredSkills();
    if (!list.length) {
      return UI.emptyState({
        icon: "search",
        title: "لا توجد مهارة بهذا الوصف",
        text: "جرّبي كلمة أخرى أو اعرضي كل المهارات."
      });
    }
    return list.map(skillCardHTML).join("");
  }

  function skillsHTML() {
    return `
      <div class="ntool-toolbar">
        <label class="ntool-search">
          ${icon("search")}
          <input class="input" type="search" data-ntool-skill-search value="${escapeAttr(state.skillQuery)}" placeholder="ابحثي عن مهارة أو خطوة…" aria-label="البحث في المهارات">
        </label>
        <div class="filter-row">
          ${skillCategories().map((category) => `
            <button class="filter-btn ${state.skillCategory === category ? "is-active" : ""}" type="button" data-ntool-skill-category="${escapeAttr(category)}">${category === "all" ? "الكل" : escapeHTML(category)}</button>
          `).join("")}
        </div>
      </div>
      <div class="ntool-skill-grid" data-ntool-skill-grid>
        ${skillGridHTML()}
      </div>
      <p class="ntool-note">${icon("shield")} المهارات هنا للمراجعة التعليمية. التطبيق العملي يتبع سياسة الكلية أو المستشفى وإشراف المسؤول.</p>
    `;
  }

  function openSkill(skill) {
    UI.openModal({
      eyebrow: `${skill.category} • مراجعة تعليمية`,
      title: skill.title,
      size: "wide",
      body: `
        <div class="ntool-modal">
          <p class="ntool-modal-intro">${escapeHTML(skill.intro)}</p>
          <ol class="ntool-step-list">
            ${skill.steps.map((step) => `<li>${icon("check")}<span>${escapeHTML(step)}</span></li>`).join("")}
          </ol>
          <div class="ntool-safety">
            ${icon("shield")}
            <div><strong>تنبيه سلامة</strong><p>${escapeHTML(skill.safety)}</p></div>
          </div>
          <p class="ntool-disclaimer">هذه بطاقة مراجعة، وليست بديلًا عن الشرح الرسمي أو قرار الفريق الطبي.</p>
        </div>
      `
    });
  }

  /* ---------- flashcards ---------- */

  function activeDeck() {
    return Data.flashcardDecks.find((deck) => deck.id === state.deckId) || Data.flashcardDecks[0];
  }

  function clampCardIndex(deck) {
    if (!deck || !deck.cards.length) {
      state.cardIndex = 0;
      return;
    }
    state.cardIndex = Math.max(0, Math.min(deck.cards.length - 1, state.cardIndex));
  }

  function flashcardHTML() {
    const deck = activeDeck();
    if (!deck || !deck.cards.length) {
      return UI.emptyState({ icon: "layers", title: "لا توجد بطاقات بعد", text: "جرّبي مجموعة أخرى." });
    }
    clampCardIndex(deck);
    const card = deck.cards[state.cardIndex];
    return `
      <div class="ntool-flash-card ${state.flipped ? "is-flipped" : ""}" data-ntool-flip-card tabindex="0" role="button" aria-label="اقلب البطاقة لعرض الإجابة">
        <span class="ntool-flash-count">${formatNumber(state.cardIndex + 1, 0)} / ${formatNumber(deck.cards.length, 0)}</span>
        <span class="ntool-flash-label">${state.flipped ? "الإجابة" : "السؤال"}</span>
        <strong class="ntool-flash-text" dir="auto">${escapeHTML(state.flipped ? card.a : card.q)}</strong>
        <span class="ntool-flash-hint">${state.flipped ? "اضغطي للعودة إلى السؤال" : "اضغطي لقلب البطاقة"}</span>
      </div>
      <div class="ntool-flash-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-ntool-card-prev>${icon("arrow-right")} السابقة</button>
        <button class="btn btn-primary btn-sm" type="button" data-ntool-card-next>${state.cardIndex + 1 >= deck.cards.length ? "بداية جديدة" : "التالية"} ${icon("arrow-left")}</button>
      </div>
      <div class="ntool-flash-tools">
        <button class="link-arrow" type="button" data-ntool-shuffle>${icon("rotate")} خلط البطاقات</button>
        <span>${escapeHTML(deck.title)} • ${formatNumber(deck.cards.length, 0)} بطاقات</span>
      </div>
    `;
  }

  function cardsHTML() {
    const deck = activeDeck();
    return `
      <div class="ntool-deck-row">
        ${Data.flashcardDecks.map((item) => `
          <button class="filter-btn ${item.id === (deck && deck.id) ? "is-active" : ""}" type="button" data-ntool-deck="${escapeAttr(item.id)}">${icon(item.icon || "layers")} ${escapeHTML(item.title)}</button>
        `).join("")}
      </div>
      <div class="ntool-flash-wrap" data-ntool-flash-wrap>
        ${flashcardHTML()}
      </div>
      <p class="ntool-note">${icon("brain")} المراجعة النشطة أفضل من إعادة القراءة: اقرئي السؤال، أجيبي بصوتك، ثم اقلبي البطاقة.</p>
    `;
  }

  function updateFlashcard(panel) {
    const wrap = panel.querySelector("[data-ntool-flash-wrap]");
    if (wrap) wrap.innerHTML = flashcardHTML();
  }

  /* ---------- calculators ---------- */

  function fieldHTML(field) {
    if (field.type === "select") {
      return `
        <label class="ntool-field">
          <span>${escapeHTML(field.label)}</span>
          <select class="input" name="${escapeAttr(field.name)}">
            ${(field.options || []).map((option) => `<option value="${escapeAttr(option.value)}">${escapeHTML(option.label)}</option>`).join("")}
          </select>
        </label>
      `;
    }
    return `
      <label class="ntool-field">
        <span>${escapeHTML(field.label)}${field.unit ? ` <small>${escapeHTML(field.unit)}</small>` : ""}</span>
        <input class="input" name="${escapeAttr(field.name)}" type="number" inputmode="decimal" min="0" step="${escapeAttr(field.step || "1")}" placeholder="${escapeAttr(field.placeholder || "")}" required>
      </label>
    `;
  }

  function calculatorHTML(calc) {
    return `
      <form class="ntool-calc-card" data-ntool-calc="${escapeAttr(calc.id)}">
        <div class="ntool-calc-head">
          <span class="ntool-calc-icon">${icon(calc.icon)}</span>
          <div><span class="eyebrow">${escapeHTML(calc.eyebrow)}</span><h3>${escapeHTML(calc.title)}</h3></div>
        </div>
        <div class="ntool-calc-fields">${calc.fields.map(fieldHTML).join("")}</div>
        <button class="btn btn-primary btn-sm" type="submit">${icon("calculator")} احسبي</button>
        <div class="ntool-calc-result" data-ntool-calc-result aria-live="polite">املئي القيم ثم اضغطي احسبي.</div>
        <p class="ntool-calc-note">${escapeHTML(calc.note)}</p>
      </form>
    `;
  }

  function calculatorsHTML() {
    return `
      <div class="ntool-calc-grid">${CALCULATORS.map(calculatorHTML).join("")}</div>
      <div class="ntool-safety">
        ${icon("shield")}
        <div><strong>قبل أي حساب سريري</strong><p>راجعي الوحدات، دقة القياس، الجرعة القصوى، وسياسة المكان. الحاسبة وسيلة تعليمية ولا تصدر قرارًا علاجيًا.</p></div>
      </div>
    `;
  }

  function numberFrom(form, name) {
    const value = Number(new FormData(form).get(name));
    return Number.isFinite(value) ? value : NaN;
  }

  function calcResult(form, html, warning) {
    const box = form.querySelector("[data-ntool-calc-result]");
    if (!box) return;
    box.classList.toggle("is-warning", Boolean(warning));
    box.innerHTML = html;
  }

  function runCalculator(form) {
    const id = form.dataset.ntoolCalc;
    if (id === "bmi") {
      const weight = numberFrom(form, "weight");
      const heightCm = numberFrom(form, "height");
      if (!(weight > 0) || !(heightCm > 0)) return calcResult(form, "راجعي الوزن والطول.", true);
      const height = heightCm / 100;
      const bmi = weight / (height * height);
      let label = "وزن طبيعي";
      if (bmi < 18.5) label = "أقل من النطاق الشائع";
      else if (bmi >= 30) label = "في نطاق السمنة";
      else if (bmi >= 25) label = "في نطاق الزيادة";
      if (bmi < 16 || bmi >= 35) {
        return calcResult(form, `<strong>${formatNumber(bmi, 1)} kg/m²</strong><span>${label} — القيمة تستدعي مراجعة مختص.</span>`, true);
      }
      return calcResult(form, `<strong>${formatNumber(bmi, 1)} kg/m²</strong><span>${label}</span>`);
    }

    if (id === "bsa") {
      const weight = numberFrom(form, "weight");
      const height = numberFrom(form, "height");
      if (!(weight > 0) || !(height > 0)) return calcResult(form, "راجعي الوزن والطول.", true);
      const bsa = Math.sqrt((height * weight) / 3600);
      return calcResult(form, `<strong>${formatNumber(bsa, 2)} m²</strong><span>تقدير Mosteller</span>`);
    }

    if (id === "map") {
      const systolic = numberFrom(form, "systolic");
      const diastolic = numberFrom(form, "diastolic");
      if (!(systolic > 0) || !(diastolic > 0)) return calcResult(form, "راجعي قيم الضغط.", true);
      const map = (systolic + 2 * diastolic) / 3;
      return calcResult(form, `<strong>${formatNumber(map, 0)} mmHg</strong><span>${map < 65 ? "قيمة منخفضة تحتاج تقييمًا حسب الحالة." : "متوسط الضغط الشرياني المحسوب."}</span>`, map < 65);
    }

    if (id === "crcl") {
      const age = numberFrom(form, "age");
      const weight = numberFrom(form, "weight");
      const creatinine = numberFrom(form, "creatinine");
      const sex = new FormData(form).get("sex");
      if (!(age > 0) || !(weight > 0) || !(creatinine > 0)) return calcResult(form, "راجعي العمر والوزن والكرياتينين.", true);
      let crcl = ((140 - age) * weight) / (72 * creatinine);
      if (sex === "female") crcl *= 0.85;
      if (age >= 65 && crcl < 60) {
        return calcResult(form, `<strong>${formatNumber(crcl, 0)} mL/min</strong><span>تقدير منخفض؛ راجعي الصيدلي والفريق قبل أي قرار.</span>`, true);
      }
      return calcResult(form, `<strong>${formatNumber(crcl, 0)} mL/min</strong><span>تقدير Cockcroft-Gault</span>`);
    }

    if (id === "drip") {
      const volume = numberFrom(form, "volume");
      const minutes = numberFrom(form, "minutes");
      const factor = numberFrom(form, "factor");
      if (!(volume > 0) || !(minutes > 0) || !(factor > 0)) return calcResult(form, "راجعي الحجم والمدة وعامل التنقيط.", true);
      const rate = (volume * factor) / minutes;
      return calcResult(form, `<strong>${formatNumber(rate, 0)} drop/min</strong><span>${formatNumber(rate, 1)} نقطة في الدقيقة تقريبًا</span>`);
    }

    if (id === "pediatric") {
      const dose = numberFrom(form, "dose");
      const weight = numberFrom(form, "weight");
      if (!(dose > 0) || !(weight > 0)) return calcResult(form, "راجعي الجرعة والوزن.", true);
      const total = dose * weight;
      return calcResult(form, `<strong>${formatNumber(total, 1)} mg</strong><span>هذه ليست جرعة نهائية؛ راجعي الحد الأقصى والتركيز والبروتوكول.</span>`);
    }
  }

  /* ---------- reference ---------- */

  function referenceList() {
    const query = normalize(state.refQuery);
    const source = state.refMode === "drugs" ? Data.drugs : Data.diseases;
    return source.filter((item) => {
      if (!query) return true;
      return normalize([item.name, item.arabic, item.category, item.use, item.signs, item.care, item.nursing, item.alert].join(" ")).includes(query);
    });
  }

  function diseaseCardHTML(item) {
    return `
      <details class="ntool-ref-card">
        <summary>
          <span class="ntool-ref-icon">${icon("activity")}</span>
          <span><strong>${escapeHTML(item.arabic)}</strong><small>${escapeHTML(item.name)} • ${escapeHTML(item.category)}</small></span>
          ${icon("chevron-down", "ntool-ref-chevron")}
        </summary>
        <div class="ntool-ref-body">
          <div><span class="ntool-ref-label">علامات تستحق الانتباه</span><p>${escapeHTML(item.signs)}</p></div>
          <div><span class="ntool-ref-label">العناية العامة</span><p>${escapeHTML(item.care)}</p></div>
          <div class="ntool-ref-alert">${icon("shield")} ${escapeHTML(item.alert)}</div>
        </div>
      </details>
    `;
  }

  function drugCardHTML(item) {
    return `
      <details class="ntool-ref-card">
        <summary>
          <span class="ntool-ref-icon">${icon("pill")}</span>
          <span><strong>${escapeHTML(item.arabic)}</strong><small>${escapeHTML(item.name)} • ${escapeHTML(item.category)}</small></span>
          ${icon("chevron-down", "ntool-ref-chevron")}
        </summary>
        <div class="ntool-ref-body">
          <div><span class="ntool-ref-label">الاستخدام</span><p>${escapeHTML(item.use)}</p></div>
          <div><span class="ntool-ref-label">ملاحظات تمريضية</span><p>${escapeHTML(item.nursing)}</p></div>
          <div class="ntool-ref-alert">${icon("shield")} ${escapeHTML(item.alert)}</div>
        </div>
      </details>
    `;
  }

  function referenceItemsHTML() {
    const items = referenceList();
    if (!items.length) {
      return UI.emptyState({ icon: "search", title: "لا توجد نتيجة", text: "جرّبي اسمًا عربيًا أو إنجليزيًا، أو غيّري نوع المرجع." });
    }
    return items.map(state.refMode === "drugs" ? drugCardHTML : diseaseCardHTML).join("");
  }

  function referenceHTML() {
    return `
      <div class="ntool-toolbar">
        <div class="ntool-ref-switch">
          <button class="${state.refMode === "diseases" ? "is-active" : ""}" type="button" data-ntool-ref-mode="diseases">${icon("activity")} حالات</button>
          <button class="${state.refMode === "drugs" ? "is-active" : ""}" type="button" data-ntool-ref-mode="drugs">${icon("pill")} أدوية</button>
        </div>
        <label class="ntool-search">
          ${icon("search")}
          <input class="input" type="search" data-ntool-ref-search value="${escapeAttr(state.refQuery)}" placeholder="ابحثي بالاسم أو الفئة…" aria-label="البحث في المرجع السريع">
        </label>
      </div>
      <div class="ntool-ref-list" data-ntool-ref-list>${referenceItemsHTML()}</div>
      <p class="ntool-note">${icon("file-text")} مرجع تعليمي مختصر. المعلومات الدوائية النهائية تأتي من النشرة الرسمية وسياسة المستشفى والصيدلي.</p>
    `;
  }

  /* ---------- PDF summarizer ---------- */

  function pdfTextPreview() {
    if (!state.pdf.text) return "";
    return state.pdf.text.length > 1400 ? `${state.pdf.text.slice(0, 1400)}…` : state.pdf.text;
  }

  function pdfHTML() {
    const pdf = state.pdf;
    const ready = Boolean(pdf.text) && !pdf.busy;
    const hasPdfJs = Boolean(window.pdfjsLib);
    return `
      <div class="ntool-pdf-grid">
        <section class="ntool-pdf-card">
          <div class="ntool-pdf-head">
            <span class="ntool-pdf-icon">${icon("file-text")}</span>
            <div><span class="eyebrow">من الملف إلى الفهم</span><h3>ملخّص محاضرة PDF</h3></div>
          </div>
          <p class="ntool-pdf-lead">اختاري ملف المحاضرة، نستخرج النص على جهازك، ثم يرسل النص فقط إلى مزوّد الذكاء الاصطناعي الذي أعددتِه.</p>
          <div class="ntool-pdf-pick">
            <label class="btn btn-primary btn-sm file-btn">${icon("upload")} اختاري ملف PDF<input type="file" accept="application/pdf,.pdf" data-ntool-pdf-file hidden></label>
            <span class="ntool-pdf-name">${pdf.name ? escapeHTML(pdf.name) : "لم يُختَر ملف بعد"}</span>
          </div>
          <div class="ntool-pdf-status" data-ntool-pdf-status>
            ${pdf.message ? escapeHTML(pdf.message) : (hasPdfJs ? "قارئ PDF جاهز للعمل محليًا." : "تعذر تحميل قارئ PDF. أعيدي تحميل الصفحة.")}
          </div>
          ${pdf.text ? `
            <details class="ntool-pdf-preview">
              <summary>معاينة النص المستخرج (${formatNumber(pdf.chars, 0)} حرف)</summary>
              <pre>${escapeHTML(pdfTextPreview())}</pre>
            </details>
          ` : ""}
          <div class="ntool-pdf-actions">
            <button class="btn btn-soft btn-sm" type="button" data-ntool-pdf-read ${ready ? "" : "disabled"}>${icon("book")} اقرئي على أجزاء</button>
            <button class="btn btn-soft btn-sm" type="button" data-ntool-pdf-quick ${ready ? "" : "disabled"}>${icon("layers")} ملخص سريع بدون إنترنت</button>
            <button class="btn btn-primary btn-sm" type="button" data-ntool-pdf-summarize ${ready && hasPdfJs ? "" : "disabled"}>${icon("sparkles")} لخّصي بالذكاء الاصطناعي</button>
            <a class="btn btn-ghost btn-sm" href="#/spaces?tab=rhythm">${icon("bell")} تذكير للمراجعة</a>
          </div>
          <p class="ntool-disclaimer">الملف نفسه لا يُرفع. النص المستخرج فقط يُرسل إلى مزوّد AI عند الضغط على التلخيص. لا ترفعي ملفات تحتوي بيانات مرضى أو معلومات شخصية.</p>
        </section>

        <section class="ntool-pdf-output ${pdf.summary ? "has-content" : ""}" data-ntool-pdf-output>
          <div class="ntool-pdf-output-head">
            <span class="eyebrow">الملخص${pdf.quick ? " • سريع على جهازك" : ""}</span>
            <button class="icon-btn icon-btn-sm" type="button" data-ntool-ai-settings aria-label="إعدادات الذكاء الاصطناعي">${icon("settings")}</button>
          </div>
          ${pdf.summary ? `
            <div class="ntool-ai-answer">${AI.formatAnswer(pdf.summary)}</div>
            <div class="ntool-pdf-save-row">
              <button class="btn btn-soft btn-sm" type="button" data-ntool-pdf-save>${icon("note")} احفظيه في ملاحظاتي</button>
              <button class="btn btn-ghost btn-sm" type="button" data-copy-text="${escapeAttr(pdf.summary)}">${icon("copy")} نسخ</button>
            </div>
          ` : `
            <div class="ntool-pdf-empty">
              ${icon("sparkles")}
              <strong>ملخصك سيظهر هنا</strong>
              <p>${AI.isConfigured() ? "النص جاهز حين تختارين ملفًا." : "أضيفي مفتاح مزوّد AI من الإعدادات أولًا، ثم عودي إلى هنا."}</p>
              <button class="btn btn-ghost btn-sm" type="button" data-ntool-ai-settings>${icon("key")} ${AI.isConfigured() ? "إعدادات الذكاء" : "إعداد الذكاء الاصطناعي"}</button>
            </div>
          `}
        </section>
      </div>
    `;
  }

  function viewHTML() {
    if (state.view === "cards") return cardsHTML();
    if (state.view === "calculators") return calculatorsHTML();
    if (state.view === "reference") return referenceHTML();
    if (state.view === "reader") return readerHTML();
    if (state.view === "glossary") return window.MarsaGlossary ? window.MarsaGlossary.renderDictionary() : "";
    if (state.view === "pdf") return pdfHTML();
    return skillsHTML();
  }

  /* ---------- قارئ مريح ---------- */

  function readerHTML() {
    return `
      <div class="ntool-reader">
        <div class="section-heading compact">
          <span class="eyebrow">جزء واحد في المرة</span>
          <h3>قارئ مريح</h3>
          <p>الصقي نص المحاضرة أو اختاري ملف نصي، ونقسّمه لأجزاء صغيرة: جزء واحد في الشاشة، مع ملخص وأسئلة على كل جزء.</p>
        </div>
        <div class="ntool-reader-box">
          <textarea class="input" data-ntool-reader-text placeholder="الصقي هنا نص المحاضرة أو الملاحظة الطويلة…"></textarea>
          <div class="ntool-reader-row">
            <button class="btn btn-primary btn-sm" type="button" data-ntool-reader-start>${icon("play")} ابدئي القراءة على أجزاء</button>
            <label class="btn btn-ghost btn-sm file-btn">${icon("upload")} ملف نصي<input type="file" accept=".txt,text/plain" data-ntool-reader-file hidden></label>
          </div>
          <p class="ntool-reader-hint">كل حاجة بتشتغل على جهازك. لو المحاضرة PDF، ارفعيها من تبويب «ملخّص PDF» وبعد الاستخراج اضغطي «اقرئي على أجزاء».</p>
        </div>
      </div>
    `;
  }

  function startReader(text, title) {
    const value = String(text || "").trim();
    if (value.length < 200) {
      UI.toast("النص قصير جدًا. الصقي محاضرة أو جزء أكبر عشان نقسّمه.", "warning");
      return;
    }
    if (!window.MarsaReader) {
      UI.toast("القارئ مش محمّل. أعيدي تحميل الصفحة.", "warning");
      return;
    }
    window.MarsaReader.open({ title: title || "قراءة على أجزاء", text: value, source: "قارئ مريح" });
  }

  function render() {
    if (window.__marsaPendingNtoolView) {
      state.view = window.__marsaPendingNtoolView;
      window.__marsaPendingNtoolView = "";
    }
    return `
      <div class="tab-panel ntool-panel">
        <div class="section-heading ntool-heading">
          <div>
            <span class="eyebrow">صيدلية صغيرة للدراسة</span>
            <h2>أدوات التمريض</h2>
            <p>مهارات للمراجعة، بطاقات للحفظ، حاسبات تعليمية، ومرجع سريع — كل شيء قريب منك.</p>
          </div>
          <a class="btn btn-soft btn-sm" href="#/spaces?tab=rhythm">${icon("bell")} تذكيراتي</a>
        </div>
        ${tabsHTML()}
        <div id="ntool-view">${viewHTML()}</div>
      </div>
    `;
  }

  /* ---------- PDF extraction ---------- */

  function setPdfMessage(panel, message) {
    const box = panel.querySelector("[data-ntool-pdf-status]");
    if (box) box.textContent = message;
  }

  async function extractPdf(file, panel) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      UI.toast("اختاري ملف PDF صالحًا.", "warning");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      UI.toast("الملف كبير جدًا. جرّبي ملفًا أقل من ٢٥ ميجابايت.", "warning");
      return;
    }
    if (!window.pdfjsLib) {
      state.pdf = { name: file.name, pages: 0, extractedPages: 0, text: "", chars: 0, busy: false, summary: "", message: "قارئ PDF لم يُحمّل. أعيدي تحميل الصفحة." };
      if (state.view === "pdf") renderView(panel);
      return;
    }

    state.pdf = {
      name: file.name,
      pages: 0,
      extractedPages: 0,
      text: "",
      chars: 0,
      busy: true,
      summary: "",
      message: "نقرأ الملف على جهازك بهدوء…"
    };
    if (state.view === "pdf") {
      const send = panel.querySelector("[data-ntool-pdf-summarize]");
      if (send) send.disabled = true;
    }
    setPdfMessage(panel, state.pdf.message);

    try {
      const buffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
      state.pdf.pages = pdf.numPages;
      const maxPages = Math.min(pdf.numPages, 60);
      let text = "";
      let extracted = 0;
      for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        let pageText = "";
        content.items.forEach((item) => {
          if (!item || typeof item.str !== "string") return;
          pageText += item.str;
          pageText += item.hasEOL ? "\n" : " ";
        });
        text += `${pageText.trim()}\n\n`;
        extracted = pageNumber;
        if (text.length >= MAX_PDF_CHARS) break;
      }
      text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_PDF_CHARS);
      state.pdf.text = text;
      state.pdf.chars = text.length;
      state.pdf.extractedPages = extracted;
      state.pdf.busy = false;
      if (!text) {
        state.pdf.message = "لم نجد نصًا قابلًا للاستخراج. قد يكون الملف صورًا ممسوحة؛ يحتاج OCR أو نسخة نصية.";
        UI.toast("الملف يبدو مصوّرًا بلا نص قابل للاستخراج.", "warning");
      } else {
        const pageNote = pdf.numPages > extracted ? ` من ${formatNumber(pdf.numPages, 0)} صفحة` : "";
        state.pdf.message = `تم استخراج ${formatNumber(extracted, 0)}${pageNote} • ${formatNumber(text.length, 0)} حرف. النص محفوظ في هذه الصفحة فقط.`;
      }
    } catch (error) {
      console.error("Marsa could not extract this PDF.", error);
      state.pdf.busy = false;
      state.pdf.text = "";
      state.pdf.chars = 0;
      state.pdf.message = "تعذر قراءة هذا الملف. جرّبي PDF نصيًا آخر أو أعيدي تحميل الصفحة.";
      UI.toast("تعذر استخراج نص الملف.", "danger");
    }

    if (state.view === "pdf") renderView(panel);
  }

  async function summarizePdf(panel) {
    if (!state.pdf.text || state.pdf.busy) return;
    if (!AI.isConfigured()) {
      AI.openSettings();
      UI.toast("أضيفي مفتاح مزوّد AI أولًا من الإعدادات.", "info");
      return;
    }
    const button = panel.querySelector("[data-ntool-pdf-summarize]");
    const output = panel.querySelector("[data-ntool-pdf-output]");
    if (button) {
      button.disabled = true;
      button.innerHTML = `${icon("sparkles")} نلخّص بهدوء…`;
    }
    if (output) output.classList.add("is-loading");
    setPdfMessage(panel, "نرسل النص إلى مزوّد الذكاء الاصطناعي، ثم نرتّب الملخص. قد يستغرق قليلًا…");

    try {
      const summary = await AI.summarize(state.pdf.text, {
        onProgress(current, total) {
          setPdfMessage(panel, `نلخّص الجزء ${formatNumber(current, 0)} من ${formatNumber(total, 0)}…`);
        }
      });
      state.pdf.summary = String(summary || "").trim();
      state.pdf.message = "الملخص جاهز. راجعيه دائمًا مقابل المحاضرة الأصلية.";
      UI.toast("الملخص جاهز بهدوء.", "success");
    } catch (error) {
      state.pdf.message = AI.friendlyError(error);
      UI.toast("تعذر إنشاء الملخص. راجعي إعدادات AI.", "danger");
    }

    if (state.view === "pdf") renderView(panel);
  }

  function quickSummary(panel) {
    if (!state.pdf.text || state.pdf.busy) return;
    if (!window.MarsaReader) {
      UI.toast("القارئ مش محمّل. أعيدي تحميل الصفحة.", "warning");
      return;
    }
    const summary = window.MarsaReader.summarize(state.pdf.text, 7);
    if (!summary) {
      UI.toast("مفيش جمل كفاية في الملف ده عشان نلخصه.", "warning");
      return;
    }
    state.pdf.summary = summary;
    state.pdf.quick = true;
    state.pdf.message = "ملخص سريع اتجمّع على جهازك من نص الملف نفسه، من غير إنترنت.";
    UI.toast("جهّزنا ملخص سريع بدون إنترنت.", "success");
    if (state.view === "pdf") renderView(panel);
  }

  function saveSummaryNote(panel) {
    if (!state.pdf.summary) return;
    const title = state.pdf.name ? `ملخص: ${state.pdf.name.replace(/\.pdf$/i, "")}` : "ملخص محاضرة";
    Store.addNote({
      title,
      body: state.pdf.summary,
      category: "ملخص PDF",
      color: "sage"
    });
    UI.toast("حفظنا الملخص في ملاحظات التمريض.", "success");
    const save = panel.querySelector("[data-ntool-pdf-save]");
    if (save) {
      save.disabled = true;
      save.textContent = "محفوظ في ملاحظاتي";
    }
  }

  /* ---------- binding ---------- */

  function renderView(panel) {
    const view = panel.querySelector("#ntool-view");
    if (view) {
      view.innerHTML = viewHTML();
      if (state.view === "glossary" && window.MarsaGlossary) window.MarsaGlossary.bindDictionary(view);
      if (window.MarsaGlossary && state.view !== "glossary" && state.view !== "pdf") window.MarsaGlossary.decorate(view);
    }
    panel.querySelectorAll("[data-ntool-view]").forEach((button) => {
      const active = button.dataset.ntoolView === state.view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
  }

  function bind(panel) {
    if (!panel || panel.dataset.ntoolsBound === "1") return;
    panel.dataset.ntoolsBound = "1";

    panel.addEventListener("click", (event) => {
      const viewButton = event.target.closest("[data-ntool-view]");
      if (viewButton) {
        state.view = viewButton.dataset.ntoolView || "skills";
        state.flipped = false;
        renderView(panel);
        return;
      }

      const category = event.target.closest("[data-ntool-skill-category]");
      if (category) {
        state.skillCategory = category.dataset.ntoolSkillCategory || "all";
        panel.querySelectorAll("[data-ntool-skill-category]").forEach((button) => {
          button.classList.toggle("is-active", button.dataset.ntoolSkillCategory === state.skillCategory);
        });
        const grid = panel.querySelector("[data-ntool-skill-grid]");
        if (grid) grid.innerHTML = skillGridHTML();
        return;
      }

      const skillButton = event.target.closest("[data-ntool-skill]");
      if (skillButton) {
        const skill = Data.skills.find((item) => item.id === skillButton.dataset.ntoolSkill);
        if (skill) openSkill(skill);
        return;
      }

      const deckButton = event.target.closest("[data-ntool-deck]");
      if (deckButton) {
        state.deckId = deckButton.dataset.ntoolDeck;
        state.cardIndex = 0;
        state.flipped = false;
        renderView(panel);
        return;
      }

      const card = event.target.closest("[data-ntool-flip-card]");
      if (card) {
        state.flipped = !state.flipped;
        updateFlashcard(panel);
        return;
      }

      if (event.target.closest("[data-ntool-card-next]")) {
        const deck = activeDeck();
        state.cardIndex = deck && deck.cards.length ? (state.cardIndex + 1) % deck.cards.length : 0;
        state.flipped = false;
        updateFlashcard(panel);
        return;
      }

      if (event.target.closest("[data-ntool-card-prev]")) {
        const deck = activeDeck();
        state.cardIndex = deck && deck.cards.length ? (state.cardIndex - 1 + deck.cards.length) % deck.cards.length : 0;
        state.flipped = false;
        updateFlashcard(panel);
        return;
      }

      if (event.target.closest("[data-ntool-shuffle]")) {
        const deck = activeDeck();
        if (deck && deck.cards.length > 1) {
          state.cardIndex = (state.cardIndex + 1 + Math.floor(Math.random() * (deck.cards.length - 1))) % deck.cards.length;
          state.flipped = false;
          updateFlashcard(panel);
          UI.toast("بطاقة عشوائية من نفس المجموعة.", "info");
        }
        return;
      }

      const refMode = event.target.closest("[data-ntool-ref-mode]");
      if (refMode) {
        state.refMode = refMode.dataset.ntoolRefMode || "diseases";
        state.refQuery = "";
        renderView(panel);
        return;
      }

      if (event.target.closest("[data-ntool-ai-settings]")) {
        AI.openSettings();
        return;
      }

      if (event.target.closest("[data-ntool-pdf-save]")) {
        saveSummaryNote(panel);
        return;
      }

      if (event.target.closest("[data-ntool-pdf-summarize]")) {
        summarizePdf(panel);
        return;
      }

      if (event.target.closest("[data-ntool-pdf-read]")) {
        startReader(state.pdf.text, state.pdf.name || "محاضرة PDF");
        return;
      }

      if (event.target.closest("[data-ntool-pdf-quick]")) {
        quickSummary(panel);
        return;
      }

      if (event.target.closest("[data-ntool-reader-start]")) {
        const box = panel.querySelector("[data-ntool-reader-text]");
        startReader(box ? box.value : "", "قراءة على أجزاء");
      }
    });

    panel.addEventListener("input", (event) => {
      if (event.target.matches("[data-ntool-skill-search]")) {
        state.skillQuery = event.target.value;
        const grid = panel.querySelector("[data-ntool-skill-grid]");
        if (grid) grid.innerHTML = skillGridHTML();
        return;
      }
      if (event.target.matches("[data-ntool-ref-search]")) {
        state.refQuery = event.target.value;
        const list = panel.querySelector("[data-ntool-ref-list]");
        if (list) list.innerHTML = referenceItemsHTML();
      }
    });

    panel.addEventListener("change", (event) => {
      if (event.target.matches("[data-ntool-pdf-file]")) {
        const file = event.target.files && event.target.files[0];
        if (file) extractPdf(file, panel);
        return;
      }
      if (event.target.matches("[data-ntool-reader-file]")) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const box = panel.querySelector("[data-ntool-reader-text]");
          const text = String(reader.result || "");
          if (box) box.value = text;
          startReader(text, file.name.replace(/\.txt$/i, ""));
        };
        reader.readAsText(file);
      }
    });

    panel.addEventListener("submit", (event) => {
      const form = event.target.closest("[data-ntool-calc]");
      if (!form) return;
      event.preventDefault();
      runCalculator(form);
    });

    panel.addEventListener("keydown", (event) => {
      const card = event.target.closest("[data-ntool-flip-card]");
      if (card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        state.flipped = !state.flipped;
        updateFlashcard(panel);
      }
    });

    if (state.view === "pdf" && state.pdf.name && state.pdf.text && !state.pdf.summary) {
      setPdfMessage(panel, state.pdf.message || "النص المستخرج جاهز.");
    }
  }

  window.MarsaNursingTools = {
    state,
    render,
    bind
  };
})();
