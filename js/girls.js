/* ============================================================
   Marsa — ركن البنات
   محتوى عام للتوعية: متابعة الدورة، عناية بالبشرة والشعر، حركة
   خفيفة، أمان وقت الخروج، ونصايح مذاكرة. مفيش هنا أي بيانات
   شخصية ولا أي حاجة طبية خاصة بحد.
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const UI = window.MarsaUI;

  const SECTIONS = [
    {
      id: "cycle",
      icon: "venus",
      tone: "rose",
      eyebrow: "بساطة ووضوح",
      title: "متابعة الدورة الشهرية",
      points: [
        "المدة المعتادة بين بداية دورة وبداية اللي بعدها من ٢١ لـ٣٥ يوم، والشائع حوالي ٢٨ يوم.",
        "الدورة نفسها بتستمر من ٢ لـ٧ أيام، وغالبًا حوالي ٥ أيام، وأغزر يومين بيكونوا في الأول.",
        "تسجيل بداية كل دورة بسيط، وبعد كام شهر بيبانلك إيقاعك المعتاد."
      ],
      action: { label: "سجّلي في العافية", href: "#/spaces?tab=wellbeing" },
      note: "لو الإيقاع اتغيّر بشكل واضح أو الألم بقى يقلقك، الكلام مع دكتورة أضمن من أي معلومة عامة."
    },
    {
      id: "care",
      icon: "sun",
      tone: "gold",
      eyebrow: "روتين هادي",
      title: "عناية بالبشرة والشعر",
      points: [
        "واقي الشمس اليومي: معامل حماية ٣٠ أو أعلى، ويغطي UVA وUVB، ويتحط قبل الخروج بربع ساعة.",
        "الكمية بتفرق: ملعقة صغيرة للوش، وحوالي أونصة (٣٠ مل) للجسم المكشوف، وتجديد كل ساعتين أو بعد العرق والسباحة.",
        "الشعر: غسيل بالشامبو المناسب وتقليل السيشوار والمكواة، وتمشيط لطيف من الأطراف لفوق."
      ],
      action: { label: "اقرئي نصائح الجمال", href: "#/fashion" },
      note: "أي منتج جديد جرّبيه على مساحة صغيرة الأول، ولو حسّيتي حرقان أو تهيّج وقفيه."
    },
    {
      id: "move",
      icon: "activity",
      tone: "teal",
      eyebrow: "حركة خفيفة",
      title: "تمارين ورياضة بسيطة",
      points: [
        "المعروف عالميًا للبالغين: ١٥٠ دقيقة أسبوعيًا نشاط متوسط على الأقل (مشي سريع، دراجة هادية).",
        "تمرين مقاومة للعضلات مرتين في الأسبوع كفاية، وممكن بوزن الجسم في البيت.",
        "أي حركة أحسن من مفيش: ١٠ دقايق مشي بعد الأكل بتتحسب."
      ],
      action: { label: "افتحي تمارينك", href: "#/spaces?tab=wellbeing" },
      note: "ابدئي أخف من طاقتك، وزوّدي بالتدريج. لو عندك إصابة قديمة، اسألي مختص الأول."
    },
    {
      id: "safety",
      icon: "shield",
      tone: "coral",
      eyebrow: "خروج مطمّن",
      title: "أمان وقت الخروج",
      points: [
        "شاركي مكانك وموعد رجوعك المتوقع مع حد تثقي فيه، وحدّثيه لو الخطة اتغيرت.",
        "خليكي في الطرق المضيئة والمزدحمة، وخلي الموبايل مشحون ومعاك رقم طوارئ جاهز.",
        "لو حسّيتي إنك متابَعة أو مش مرتاحة، ادخلي مكان عام أو محل، واطلبي المساعدة من موظف."
      ],
      action: { label: "رحلة آمنة", href: "#/spaces?tab=safety" },
      note: "الثقة في إحساسك مش مبالغة. الانسحاب من موقف مش مريح قرار صح."
    },
    {
      id: "study",
      icon: "brain",
      tone: "sage",
      eyebrow: "مذاكرة أهدى",
      title: "نصائح مذاكرة وتركيز",
      points: [
        "٢٥ دقيقة تركيز + ٥ استراحة، وجلسة واحدة لكل موضوع، أحسن من ساعات مبعثرة.",
        "قسّمي المحاضرة أجزاء صغيرة، وملخص صغير بعد كل جزء يثبّت أكتر من قراءة تانية.",
        "اسألي نفسك بدل ما تعيدي القراءة: أسئلة قصيرة على الجزء اللي خلصتيه.",
        "النوم المنتظم جزء من المذاكرة، مش رفاهية."
      ],
      action: { label: "مؤقت التركيز", href: "#/nursing" },
      note: ""
    }
  ];

  const SOURCES = [
    {
      label: "NHS — Periods (مدة الدورة والنزيف)",
      href: "https://www.nhs.uk/conditions/periods/"
    },
    {
      label: "American Academy of Dermatology — How to apply sunscreen",
      href: "https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/how-to-apply-sunscreen"
    },
    {
      label: "WHO — Physical activity (١٥٠ دقيقة أسبوعيًا)",
      href: "https://www.who.int/news-room/fact-sheets/detail/physical-activity"
    }
  ];

  function sectionCard(section) {
    return `
      <article class="gn-card" id="gn-${UI.escapeAttr(section.id)}">
        <div class="gn-card-head">
          <span class="you-goal-icon you-tone-${section.tone}">${UI.icon(section.icon)}</span>
          <div>
            <span class="eyebrow">${UI.escapeHTML(section.eyebrow)}</span>
            <h2>${UI.escapeHTML(section.title)}</h2>
          </div>
        </div>
        <ul class="gn-points">
          ${section.points.map((point) => `<li>${UI.escapeHTML(point)}</li>`).join("")}
        </ul>
        ${section.note ? `<p class="gn-note">${UI.escapeHTML(section.note)}</p>` : ""}
        <a class="btn btn-soft btn-sm gn-action" href="${UI.escapeAttr(section.action.href)}">${UI.escapeHTML(section.action.label)}</a>
      </article>
    `;
  }

  function render() {
    return `
      <div class="page page-width gn-page">
        <section class="gn-hero reveal">
          <span class="eyebrow eyebrow-teal">محتوى عام للتوعية</span>
          <h1>ركن البنات<span>.</span></h1>
          <p>حاجات بسيطة تنفع كل بنت: متابعة الدورة، عناية هادية بالبشرة والشعر، حركة خفيفة، أمان وقت الخروج، ومذاكرة بتركيز. كلها معلومات عامة من مصادر معروفة، ومفيش هنا أي حاجة شخصية.</p>
        </section>

        ${window.MarsaCycle ? window.MarsaCycle.cardHTML() : ""}

        <nav class="gn-jump reveal" aria-label="أقسام ركن البنات">
          ${SECTIONS.map((section) => `<a href="#gn-${UI.escapeAttr(section.id)}" class="gn-jump-link">${UI.icon(section.icon)} ${UI.escapeHTML(section.title)}</a>`).join("")}
        </nav>

        <div class="gn-grid">
          ${SECTIONS.map(sectionCard).join("")}
        </div>

        <section class="gn-sources reveal">
          <span class="eyebrow">المصادر</span>
          <ul>
            ${SOURCES.map((source) => `<li><a href="${UI.escapeAttr(source.href)}" target="_blank" rel="noopener noreferrer">${UI.escapeHTML(source.label)}</a></li>`).join("")}
          </ul>
          <p class="you-foot">المحتوى ده للتوعية العامة، ومش بديل عن استشارة دكتورة أو مختصة. أي حاجة تخص جسمك، القرار عندك ومع اللي بتثقيه.</p>
        </section>
      </div>
    `;
  }

  function mount() {
    /* القفز بين الأقسام روابط داخلية، مفيش سلوك إضافي مطلوب */
  }

  window.MarsaPages.girls = { render, mount };
})();
