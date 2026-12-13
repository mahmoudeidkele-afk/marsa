/* ============================================================
   Marsa — Quran reader, khatma, recitation and daily adhkar
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const data = window.MARSA_DATA;
  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  const state = {
    view: "quran",
    selectedSurah: null,
    surahFilter: "all",
    surahSearch: "",
    adhkarCategory: "morning",
    loading: false,
    error: false,
    loadPromise: null,
    targetAyah: null,
    focusReader: false,
    mobileReader: false
  };

  let activeRoot = null;

  const QUICK_SURAHS = [18, 19, 36, 55, 67, 78];

  function quranReady() {
    return Array.isArray(window.QURAN_DATA) && window.QURAN_DATA.length === 114;
  }

  function getSurahData(number) {
    if (!quranReady()) return null;
    return window.QURAN_DATA.find((surah) => Number(surah.number) === Number(number)) || null;
  }

  function getSurahMeta(number) {
    return (window.QURAN_INDEX || []).find((surah) => Number(surah.number) === Number(number)) || null;
  }

  function currentReciterId() {
    return Store.state.quran.reciter || "alafasy";
  }

  function reciterOptions(selected) {
    return data.reciters.map((reciter) => `<option value="${UI.escapeAttr(reciter.id)}" ${reciter.id === selected ? "selected" : ""}>${UI.escapeHTML(reciter.name)}</option>`).join("");
  }

  function fontScale() {
    const value = Number(Store.state.quran.fontSize);
    return Number.isFinite(value) && value > 0 ? value : 1;
  }

  function lastRead() {
    return Store.state.lastRead;
  }

  function typeClass(type) {
    return type === "مدنية" ? "madani" : "makki";
  }

  function adhkarProgress() {
    const all = data.adhkar.items;
    const completed = all.filter((item) => Store.getAdhkarCount(item.id) >= item.target).length;
    return {
      completed,
      total: all.length,
      percent: all.length ? Math.round((completed / all.length) * 100) : 0
    };
  }

  function surahFiltered() {
    const query = UI.normalizeArabic(state.surahSearch);
    return (window.QURAN_INDEX || []).filter((surah) => {
      if (state.surahFilter === "makki" && surah.type !== "مكية") return false;
      if (state.surahFilter === "madani" && surah.type !== "مدنية") return false;
      const read = Store.hasRead(surah.number);
      if (state.surahFilter === "read" && !read) return false;
      if (state.surahFilter === "unread" && read) return false;
      if (!query) return true;
      const numberMatch = String(surah.number) === query || UI.normalizeArabic(UI.toArabicDigits(surah.number)) === query;
      return UI.normalizeArabic(surah.name).includes(query) || UI.normalizeArabic(surah.englishName || "").includes(query) || numberMatch;
    });
  }

  function surahItemsHTML() {
    const surahs = surahFiltered();
    if (!surahs.length) {
      return UI.emptyState({
        icon: "search",
        title: "لا سورة بهذا الاسم",
        text: "جرّبي اسمًا أقرب أو امسحي البحث لتعود كل السور.",
        action: `<button class="btn btn-soft btn-sm" type="button" data-clear-surah-search>عرض كل السور</button>`
      });
    }
    return surahs.map((surah) => {
      const read = Store.hasRead(surah.number);
      const active = Number(state.selectedSurah) === Number(surah.number);
      return `
        <button class="surah-item ${active ? "is-active" : ""} ${read ? "is-read" : ""}" type="button" data-select-surah="${surah.number}" aria-current="${active ? "true" : "false"}">
          <span class="surah-number">${UI.toArabicDigits(surah.number)}</span>
          <span class="surah-copy">
            <strong>${UI.escapeHTML(surah.name)}</strong>
            <small>${UI.escapeHTML(surah.type)} • ${UI.toArabicDigits(surah.ayahCount)} آية</small>
          </span>
          <span class="surah-read-mark" aria-label="${read ? "مقروءة" : "غير مقروءة"}">${read ? UI.icon("check") : ""}</span>
        </button>
      `;
    }).join("");
  }

  function listPanelHTML() {
    const count = surahFiltered().length;
    return `
      <aside class="quran-sidebar card">
        <div class="quran-sidebar-head">
          <div>
            <span class="eyebrow">المصحف كاملًا</span>
            <h2>السور</h2>
          </div>
          <span class="library-count" id="surah-count">${UI.toArabicDigits(count)} سورة</span>
        </div>
        <div class="search-box quran-search">
          ${UI.icon("search")}
          <input class="input" id="surah-search" type="search" value="${UI.escapeAttr(state.surahSearch)}" placeholder="ابحثي عن سورة..." aria-label="البحث عن سورة">
        </div>
        <div class="quran-surah-filters" id="surah-filters">
          ${[
            ["all", "الكل"],
            ["makki", "مكية"],
            ["madani", "مدنية"],
            ["read", "قرأتها"],
            ["unread", "لم أقرأها"]
          ].map(([id, label]) => `<button class="filter-btn ${state.surahFilter === id ? "is-active" : ""}" type="button" data-surah-filter="${id}">${label}</button>`).join("")}
        </div>
        <div class="surah-list" id="surah-list">${surahItemsHTML()}</div>
        <div class="quran-sidebar-foot">${UI.icon("bookmark")} تُحفظ ختمتك على جهازك فقط.</div>
      </aside>
    `;
  }

  function heroHTML() {
    const percent = Store.khatmaPercent();
    const readCount = Store.state.readSurahs.length;
    const last = lastRead();
    return `
      <section class="quran-hero">
        <span class="quran-hero-pattern" aria-hidden="true"></span>
        <span class="quran-hero-ornament ornament-a" aria-hidden="true">۞</span>
        <span class="quran-hero-ornament ornament-b" aria-hidden="true">✦</span>
        <div class="quran-hero-copy">
          <span class="eyebrow">سكينة اليوم</span>
          <h1>مصحفك <span class="display">وسكينته</span></h1>
          <p class="quran-basmala quran-font">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
          <p class="quran-hero-text">كل آية هنا مساحة صغيرة تعيد ترتيب القلب. اقرئي بلا عجلة، واستمعي بصوت يريحك.</p>
          <div class="quran-hero-listen">
            <label class="quran-hero-reciter">
              <span>${UI.icon("volume")} القارئ</span>
              <select class="select select-compact" data-reciter-select aria-label="اختيار القارئ">${reciterOptions(currentReciterId())}</select>
            </label>
            <p class="quran-hero-listen-note">تسمعي بصوتها في المصحف كله، واختيارك محفوظ على جهازك.</p>
          </div>
          <div class="quran-hero-actions">
            <button class="btn btn-primary" type="button" data-continue-reading>
              <svg class="icon"><use href="#icon-book"></use></svg>
              ${last ? "كمّلي من آخر موضع" : "ابدئي من الفاتحة"}
            </button>
            <button class="btn btn-ghost" type="button" data-goto-adhkar>
              <svg class="icon"><use href="#icon-sunrise"></use></svg>
              أذكار اليوم
            </button>
          </div>
          ${last ? `<p class="quran-hero-lastread">آخر موضع: سورة ${UI.escapeHTML((getSurahMeta(last.surah) || {}).name || "")} • الآية ${UI.toArabicDigits(last.ayah)}</p>` : ""}
        </div>
        <div class="quran-hero-khatma">
          <span class="quran-khatma-label">ختمتي</span>
          <div class="ring ring-warm quran-khatma-ring js-quran-khatma-ring" style="--value:${percent}">
            <span><strong class="js-quran-percent">${UI.toArabicDigits(percent)}</strong><small>%</small></span>
          </div>
          <p><strong class="js-quran-readcount">${UI.toArabicDigits(readCount)}</strong> من ١١٤ سورة</p>
          <span class="quran-khatma-note">${percent ? "كل سورة تقرّبك من الختمة" : "أول سورة تفتح البداية"}</span>
        </div>
        <div class="quran-hero-stats">
          <span><strong>١١٤</strong><small>سورة كاملة</small></span>
          <span><strong>٦٢٣٦</strong><small>آية محفوظة</small></span>
          <span><strong>${UI.toArabicDigits(data.reciters.length)}</strong><small>قُرّاء مختارون</small></span>
        </div>
      </section>
    `;
  }

  function viewSwitchHTML() {
    return `
      <div class="quran-view-row">
        <div class="quran-view-switch segmented" role="tablist" aria-label="أقسام السكينة">
          <button class="${state.view === "quran" ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.view === "quran"}" data-quran-view="quran">${UI.icon("book")} المصحف</button>
          <button class="${state.view === "adhkar" ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.view === "adhkar"}" data-quran-view="adhkar">${UI.icon("sunrise")} الأذكار والأدعية</button>
        </div>
        <span class="quran-view-hint">${state.view === "quran" ? "اقرئي أو استمعي، كله بين يديك" : "أذكارك محفوظة كل يوم"}</span>
      </div>
    `;
  }

  function welcomeHTML() {
    const last = lastRead();
    const daily = data.dailyAyahs[UI.dailyIndex(data.dailyAyahs.length)] || data.dailyAyahs[0];
    return `
      <section class="quran-welcome">
        <div class="welcome-ornament" aria-hidden="true">
          <span>۞</span>
          <span class="welcome-line"></span>
        </div>
        <span class="eyebrow">أهلًا في مصحفك</span>
        <h2>من أين تحبين أن نبدأ؟</h2>
        <p>اختاري سورة من القائمة، أو ابدئي من حيث توقفتِ آخر مرة. الصفحة كلها هادئة من أجلك.</p>
        ${last ? `
          <button class="last-read-card" type="button" data-continue-reading>
            <span class="last-read-icon">${UI.icon("bookmark")}</span>
            <span><small>آخر موضع</small><strong>سورة ${UI.escapeHTML((getSurahMeta(last.surah) || {}).name || "")} • الآية ${UI.toArabicDigits(last.ayah)}</strong></span>
            <span class="last-read-action">تابعي ${UI.icon("arrow-left")}</span>
          </button>
        ` : ""}
        <div class="quran-quick-surahs">
          <span class="label-caps">سور تحبينها</span>
          <div class="quick-surah-grid">
            ${QUICK_SURAHS.map((number) => {
              const meta = getSurahMeta(number);
              return meta ? `<button type="button" class="quick-surah" data-select-surah="${number}"><span>${UI.toArabicDigits(number)}</span>${UI.escapeHTML(meta.name)}</button>` : "";
            }).join("")}
          </div>
        </div>
        <div class="welcome-ayah">
          <span class="eyebrow eyebrow-warm">آية اليوم</span>
          <p class="quran-font">${UI.escapeHTML(daily.text)}</p>
          <span>${UI.escapeHTML(daily.reference)}</span>
        </div>
        <div class="welcome-actions">
          <button class="btn btn-primary" type="button" data-select-surah="1">${UI.icon("book")} افتحي الفاتحة</button>
          <button class="btn btn-ghost" type="button" data-continue-reading>${UI.icon("bookmark")} متابعة القراءة</button>
        </div>
      </section>
    `;
  }

  function loadingReaderHTML() {
    if (state.error) {
      return `<div class="quran-reader card quran-reader-state">${UI.emptyState({
        icon: "waves",
        title: "تعذّر تحميل المصحف",
        text: "تأكدي من اتصالك بالإنترنت، ثم جرّبي مرة أخرى. النص كامل ومحلي، يحتاج فقط تحميله أول مرة.",
        action: `<button class="btn btn-primary" type="button" data-retry-quran>إعادة المحاولة</button>`
      })}</div>`;
    }
    return `<div class="quran-reader card quran-reader-state">
      <div class="loading-block">
        <span class="spinner"></span>
        <strong>نفتح لك صفحات المصحف...</strong>
        <span>تحميل أول مرة فقط، وبعدها يصبح كل شيء قريبًا.</span>
      </div>
    </div>`;
  }

  function ayahHTML(ayah, surahNumber) {
    return `
      <div class="ayah-row" id="ayah-${ayah.n}" data-ayah-number="${ayah.n}" data-global-ayah="${ayah.g}">
        <div class="ayah-body">
          <span class="ayah-text">${UI.escapeHTML(ayah.text)}</span>
          <span class="ayah-end" aria-label="الآية ${UI.toArabicDigits(ayah.n)}">${UI.toArabicDigits(ayah.n)}</span>
        </div>
        <div class="ayah-actions">
          <button class="ayah-action" type="button" data-play-ayah="${ayah.n}" aria-label="تشغيل الآية ${UI.toArabicDigits(ayah.n)}" title="تشغيل الآية">
            ${UI.icon("play")}<span class="ayah-action-label">تشغيل</span>
          </button>
          <button class="ayah-action" type="button" data-bookmark-ayah="${ayah.n}" aria-label="حفظ موضع القراءة" title="حفظ الموضع">
            ${UI.icon("bookmark")}
          </button>
          <button class="ayah-action" type="button" data-copy-text="${UI.escapeAttr(ayah.text)}" aria-label="نسخ الآية" title="نسخ">
            ${UI.icon("copy")}
          </button>
        </div>
      </div>
    `;
  }

  function readerHTML() {
    if (!state.selectedSurah) return welcomeHTML();
    if (!quranReady()) return loadingReaderHTML();

    const surah = getSurahData(state.selectedSurah);
    const meta = getSurahMeta(state.selectedSurah);
    if (!surah || !meta) {
      return `<div class="quran-reader card quran-reader-state">${UI.emptyState({
        icon: "book",
        title: "لم نجد هذه السورة",
        text: "اختاري سورة أخرى من القائمة.",
        action: `<button class="btn btn-soft btn-sm" type="button" data-reader-back>عرض السور</button>`
      })}</div>`;
    }

    const isRead = Store.hasRead(surah.number);
    const reciter = currentReciterId();
    const showBasmala = surah.number !== 1 && surah.number !== 9;

    return `
      <article class="quran-reader card" style="--ayah-font:${(1.45 * fontScale()).toFixed(2)}rem">
        <header class="reader-head">
          <div class="reader-title-group">
            <button class="quran-mobile-back icon-btn" type="button" data-reader-back aria-label="العودة إلى قائمة السور">${UI.icon("chevron-right")}</button>
            <div>
              <span class="eyebrow">${UI.escapeHTML(meta.type)} • ${UI.toArabicDigits(meta.ayahCount)} آية</span>
              <h2>سورة ${UI.escapeHTML(meta.name)}</h2>
            </div>
          </div>
          <div class="reader-head-actions">
            <button class="reader-icon-btn ${isRead ? "is-read" : ""}" type="button" data-mark-read="${surah.number}" title="${isRead ? "إلغاء علامة القراءة" : "تحديد السورة كمقروءة"}" aria-pressed="${isRead}">
              ${UI.icon("check")}
              <span>${isRead ? "مقروءة" : "تمت القراءة"}</span>
            </button>
            <button class="reader-icon-btn" type="button" data-play-surah="${surah.number}" title="تشغيل السورة كاملة">
              ${UI.icon("volume")}<span>استماع</span>
            </button>
          </div>
        </header>

        <div class="reader-settings">
          <label class="reader-setting">
            <span>${UI.icon("volume")} القارئ</span>
            <select class="select select-compact" data-reciter-select aria-label="اختيار القارئ">
              ${reciterOptions(reciter)}
            </select>
          </label>
          <div class="reader-setting font-setting">
            <span>${UI.icon("book")} حجم الخط</span>
            <div class="font-controls">
              <button class="icon-btn icon-btn-sm" type="button" data-font-dec aria-label="تصغير الخط">−</button>
              <span>${UI.icon("feather")}</span>
              <button class="icon-btn icon-btn-sm" type="button" data-font-inc aria-label="تكبير الخط">+</button>
            </div>
          </div>
          <button class="reader-setting reader-last-read" type="button" data-bookmark-surah="${surah.number}">
            ${UI.icon("bookmark")} احفظي موضعك
          </button>
        </div>

        <div class="reader-scroll">
          ${showBasmala ? `<div class="reader-basmala quran-font">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>` : ""}
          <div class="ayahs">
            ${surah.ayahs.map((ayah) => ayahHTML(ayah, surah.number)).join("")}
          </div>
          <footer class="surah-end">
            <span class="surah-end-ornament">۞</span>
            <p>صَدَقَ اللَّهُ الْعَظِيم</p>
            <span>${UI.escapeHTML(meta.name)} • ${UI.toArabicDigits(meta.ayahCount)} آية</span>
            <div class="surah-end-actions">
              ${surah.number > 1 ? `<button class="btn btn-ghost btn-sm" type="button" data-select-surah="${surah.number - 1}">${UI.icon("chevron-right")} السورة السابقة</button>` : ""}
              ${surah.number < 114 ? `<button class="btn btn-primary btn-sm" type="button" data-select-surah="${surah.number + 1}">السورة التالية ${UI.icon("chevron-left")}</button>` : ""}
            </div>
          </footer>
        </div>
      </article>
    `;
  }

  function quranContentHTML() {
    return `
      <div class="quran-layout ${state.selectedSurah ? "has-surah" : ""} ${state.mobileReader ? "show-reader" : ""}">
        ${listPanelHTML()}
        <section class="quran-main" aria-label="قارئ القرآن">
          ${readerHTML()}
        </section>
      </div>
    `;
  }

  function adhkarCardHTML(item) {
    const count = Store.getAdhkarCount(item.id);
    const complete = count >= item.target;
    const percent = Math.min(100, Math.round((count / item.target) * 100));
    return `
      <article class="dhikr-card ${complete ? "is-complete" : ""}" data-adhkar-card="${UI.escapeAttr(item.id)}">
        <div class="dhikr-top">
          <div>
            <span class="dhikr-number">${UI.icon("sparkles")} ذكر ${UI.toArabicDigits(item.target)} ${item.target > 1 ? "مرات" : "مرة"}</span>
            <h3>${UI.escapeHTML(item.title)}</h3>
          </div>
          <button class="dhikr-count ${complete ? "is-complete" : ""}" type="button" data-adhkar-count="${UI.escapeAttr(item.id)}" data-target="${item.target}" ${complete ? "disabled" : ""} aria-label="عدّ ${UI.escapeAttr(item.title)}">
            <span class="count-current" data-count-current>${UI.toArabicDigits(count)}</span>
            <span class="count-slash">/</span>
            <span>${UI.toArabicDigits(item.target)}</span>
            ${complete ? UI.icon("check") : ""}
          </button>
        </div>
        <p class="dhikr-text quran-font">${UI.escapeHTML(item.text)}</p>
        <div class="dhikr-progress"><span style="width:${percent}%"></span></div>
        <footer class="dhikr-footer">
          <span class="dhikr-source">${UI.escapeHTML(item.source || "")}</span>
          <span class="dhikr-state">${complete ? "تم بحمد الله" : "اضغطي على العداد"}</span>
        </footer>
      </article>
    `;
  }

  function adhkarContentHTML() {
    const category = data.adhkar.categories.find((item) => item.id === state.adhkarCategory) || data.adhkar.categories[0];
    const items = data.adhkar.items.filter((item) => item.category === category.id);
    const progress = adhkarProgress();
    const completedInCategory = items.filter((item) => Store.getAdhkarCount(item.id) >= item.target).length;
    const dailyDua = data.memorial.duas[UI.dailyIndex(data.memorial.duas.length)];

    return `
      <div class="adhkar-panel">
        <div class="adhkar-banner">
          <div>
            <span class="eyebrow eyebrow-warm">طمأنينة اليوم</span>
            <h2>أذكار تشبه نفسًا هادئة</h2>
            <p>ذِكر واحد صادق يكفي ليغيّر شكل اليوم. لا تستعجلي، ولا تلزمي نفسك بالكمال.</p>
          </div>
          <div class="adhkar-total">
            <strong class="js-adhkar-done">${UI.toArabicDigits(progress.completed)}</strong>
            <span>من ${UI.toArabicDigits(progress.total)} ذكر اليوم</span>
            <div class="progress-track"><span class="js-adhkar-progress" style="width:${progress.percent}%"></span></div>
          </div>
        </div>

        <div class="adhkar-category-row" role="tablist" aria-label="أقسام الأذكار">
          ${data.adhkar.categories.map((item) => {
            const categoryItems = data.adhkar.items.filter((entry) => entry.category === item.id);
            const done = categoryItems.filter((entry) => Store.getAdhkarCount(entry.id) >= entry.target).length;
            return `
              <button class="adhkar-category ${state.adhkarCategory === item.id ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.adhkarCategory === item.id}" data-adhkar-category="${UI.escapeAttr(item.id)}">
                <span class="adhkar-category-icon">${UI.icon(item.icon)}</span>
                <span>${UI.escapeHTML(item.label)}</span>
                <small>${UI.toArabicDigits(done)}/${UI.toArabicDigits(categoryItems.length)}</small>
              </button>
            `;
          }).join("")}
        </div>

        <div class="adhkar-layout">
          <div class="adhkar-list">
            <div class="adhkar-list-head">
              <div>
                <span class="eyebrow">${UI.icon(category.icon)} ${UI.escapeHTML(category.label)}</span>
                <h2>${UI.escapeHTML(category.label)}</h2>
                <p>${completedInCategory === items.length ? "أتممتِ أذكار هذا القسم اليوم، تقبّل الله." : `بقيت ${UI.toArabicDigits(items.length - completedInCategory)} من ${UI.toArabicDigits(items.length)} أذكار في هذا القسم.`}</p>
              </div>
              <button class="btn btn-ghost btn-sm" type="button" data-reset-adhkar>${UI.icon("rotate")} إعادة العدّ</button>
            </div>
            <div class="adhkar-cards">
              ${items.length ? items.map(adhkarCardHTML).join("") : UI.emptyState({ icon: "sunrise", title: "لا أذكار هنا", text: "اختاري قسمًا آخر." })}
            </div>
          </div>

          <aside class="adhkar-aside">
            <div class="adhkar-dua-card">
              <span class="adhkar-dua-ornament">✦</span>
              <span class="eyebrow eyebrow-light">دعاء لروح عزيزة</span>
              <p class="quran-font">${UI.escapeHTML(dailyDua.text)}</p>
              <span class="adhkar-dua-source">${UI.escapeHTML(dailyDua.source)}</span>
              <div class="adhkar-dua-actions">
                <button class="btn btn-white btn-sm" type="button" data-copy-text="${UI.escapeAttr(dailyDua.text)}">${UI.icon("copy")} انسخي الدعاء</button>
                <a class="adhkar-memorial-link" href="#/memorial">ركن الذكرى ${UI.icon("arrow-left")}</a>
              </div>
            </div>
            <div class="adhkar-tip">
              ${UI.icon("feather")}
              <div><strong>لحظة صغيرة</strong><p>أذكارك تُحفظ اليوم فقط. غدًا تبدأين صفحة جديدة، بلا ضغط ولا مقارنة.</p></div>
            </div>
            <div class="adhkar-quote serif">“أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ”</div>
          </aside>
        </div>
      </div>
    `;
  }

  function contentHTML() {
    return state.view === "adhkar" ? adhkarContentHTML() : quranContentHTML();
  }

  function render() {
    return `
      <div class="page quran-page page-width">
        ${heroHTML()}
        ${viewSwitchHTML()}
        <div id="quran-content" class="quran-content">
          ${contentHTML()}
        </div>
      </div>
    `;
  }

  function refreshActiveContent() {
    if (!activeRoot || !activeRoot.isConnected) return;
    const content = activeRoot.querySelector("#quran-content");
    if (!content) return;
    content.innerHTML = contentHTML();
    UI.setupReveal(content);
    updateViewButtons(activeRoot);
    applyAudioHighlight(activeRoot);
    scrollToRequestedTarget();
  }

  function updateViewButtons(root) {
    root.querySelectorAll("[data-quran-view]").forEach((button) => {
      const active = button.dataset.quranView === state.view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    const hint = root.querySelector(".quran-view-hint");
    if (hint) hint.textContent = state.view === "quran" ? "اقرئي أو استمعي، كله بين يديك" : "أذكارك محفوظة كل يوم";
  }

  function loadQuranData(force) {
    if (quranReady()) return Promise.resolve(true);
    if (state.loadPromise) return state.loadPromise;
    state.loading = true;
    state.error = false;
    if (force) {
      const old = document.querySelector('script[src="js/quran-data.js"]');
      if (old) old.remove();
    }
    refreshActiveContent();
    state.loadPromise = UI.loadScript("js/quran-data.js")
      .then(() => {
        state.loading = false;
        state.error = false;
        refreshActiveContent();
        return true;
      })
      .catch((error) => {
        console.warn("Marsa: Quran text could not load.", error);
        state.loading = false;
        state.error = true;
        refreshActiveContent();
        return false;
      })
      .finally(() => {
        state.loadPromise = null;
      });
    return state.loadPromise;
  }

  function updateSurahList(root) {
    const list = root.querySelector("#surah-list");
    if (list) list.innerHTML = surahItemsHTML();
    const count = root.querySelector("#surah-count");
    if (count) count.textContent = `${UI.toArabicDigits(surahFiltered().length)} سورة`;
  }

  function chooseSurah(number, ayah) {
    state.view = "quran";
    state.selectedSurah = Number(number);
    state.mobileReader = true;
    state.targetAyah = ayah ? Number(ayah) : null;
    state.focusReader = true;
    Store.setLastRead(Number(number), ayah ? Number(ayah) : 1);
    loadQuranData();
    const content = activeRoot && activeRoot.querySelector("#quran-content");
    if (content && quranReady()) {
      content.innerHTML = contentHTML();
      UI.setupReveal(content);
      updateViewButtons(activeRoot);
      applyAudioHighlight(activeRoot);
      scrollToRequestedTarget();
    } else {
      refreshActiveContent();
    }
  }

  function scrollToRequestedTarget() {
    if (!activeRoot) return;
    if (state.targetAyah) {
      const target = state.targetAyah;
      state.targetAyah = null;
      state.focusReader = false;
      const node = activeRoot.querySelector(`#ayah-${target}`);
      if (node) {
        requestAnimationFrame(() => {
          node.scrollIntoView({ behavior: "smooth", block: "center" });
          node.classList.add("is-target");
          setTimeout(() => node.classList.remove("is-target"), 2600);
        });
      }
      return;
    }
    if (state.focusReader) {
      state.focusReader = false;
      const reader = activeRoot.querySelector(".quran-main");
      if (reader) requestAnimationFrame(() => reader.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  function updateKhatma(root) {
    const percent = Store.khatmaPercent();
    const readCount = Store.state.readSurahs.length;
    root.querySelectorAll(".js-quran-percent").forEach((node) => { node.textContent = UI.toArabicDigits(percent); });
    root.querySelectorAll(".js-quran-readcount").forEach((node) => { node.textContent = UI.toArabicDigits(readCount); });
    root.querySelectorAll(".js-quran-khatma-ring").forEach((node) => { node.style.setProperty("--value", percent); });
    if (window.MarsaApp) window.MarsaApp.updateSidebarProgress();
  }

  function applyAudioHighlight(root) {
    if (!root || !root.isConnected) return;
    const audio = window.MarsaAudio ? window.MarsaAudio.getState() : null;
    root.querySelectorAll(".ayah-row").forEach((row) => {
      row.classList.toggle("is-playing", Boolean(audio && audio.mode === "ayah" && audio.surah && Number(audio.surah.number) === Number(state.selectedSurah) && Number(row.dataset.ayahNumber) === Number(audio.ayah && audio.ayah.n)));
    });
    root.querySelectorAll("[data-play-ayah]").forEach((button) => {
      const row = button.closest(".ayah-row");
      const playing = row && row.classList.contains("is-playing") && audio && audio.playing;
      button.classList.toggle("is-active", Boolean(playing));
      const label = button.querySelector(".ayah-action-label");
      if (label) label.textContent = playing ? "إيقاف" : "تشغيل";
      const use = button.querySelector("use");
      if (use) use.setAttribute("href", playing ? "#icon-pause" : "#icon-play");
    });
    const fullButton = root.querySelector("[data-play-surah]");
    if (fullButton) {
      const active = audio && audio.mode === "surah" && audio.surah && Number(audio.surah.number) === Number(state.selectedSurah);
      fullButton.classList.toggle("is-active", Boolean(active && audio.playing));
      const label = fullButton.querySelector("span");
      if (label) label.textContent = active && audio.playing ? "إيقاف" : "استماع";
    }
  }

  document.addEventListener("marsa:ayahchange", () => {
    if (!activeRoot || !activeRoot.isConnected) return;
    applyAudioHighlight(activeRoot);
    const row = activeRoot.querySelector(".ayah-row.is-playing");
    if (row && !state.targetAyah) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  document.addEventListener("marsa:audiochange", () => {
    if (activeRoot && activeRoot.isConnected) applyAudioHighlight(activeRoot);
  });

  function mount(root) {
    activeRoot = root;
    if (!quranReady()) loadQuranData();

    if (quranReady() && (state.targetAyah || state.focusReader)) {
      scrollToRequestedTarget();
    }

    root.addEventListener("click", async (event) => {
      const viewButton = event.target.closest("[data-quran-view]");
      if (viewButton) {
        state.view = viewButton.dataset.quranView;
        state.focusReader = false;
        refreshActiveContent();
        return;
      }

      if (event.target.closest("[data-goto-adhkar]")) {
        state.view = "adhkar";
        refreshActiveContent();
        window.MarsaApp.updateSidebarProgress();
        return;
      }

      if (event.target.closest("[data-continue-reading]")) {
        const last = lastRead();
        chooseSurah(last ? last.surah : 1, last ? last.ayah : 1);
        return;
      }

      const selectSurah = event.target.closest("[data-select-surah]");
      if (selectSurah) {
        chooseSurah(selectSurah.dataset.selectSurah);
        return;
      }

      if (event.target.closest("[data-reader-back]")) {
        state.mobileReader = false;
        const content = root.querySelector("#quran-content");
        if (content) {
          content.innerHTML = contentHTML();
          UI.setupReveal(content);
        }
        return;
      }

      if (event.target.closest("[data-retry-quran]")) {
        loadQuranData(true);
        return;
      }

      const surahFilter = event.target.closest("[data-surah-filter]");
      if (surahFilter) {
        state.surahFilter = surahFilter.dataset.surahFilter;
        root.querySelectorAll("[data-surah-filter]").forEach((button) => button.classList.toggle("is-active", button === surahFilter));
        updateSurahList(root);
        return;
      }

      if (event.target.closest("[data-clear-surah-search]")) {
        state.surahSearch = "";
        state.surahFilter = "all";
        const content = root.querySelector("#quran-content");
        if (content) {
          content.innerHTML = contentHTML();
          UI.setupReveal(content);
        }
        return;
      }

      const ayahPlay = event.target.closest("[data-play-ayah]");
      if (ayahPlay) {
        const surah = getSurahData(state.selectedSurah);
        if (!surah) {
          loadQuranData();
          return;
        }
        const ayah = surah.ayahs.find((item) => Number(item.n) === Number(ayahPlay.dataset.playAyah));
        if (!ayah) return;
        const audio = window.MarsaAudio.getState();
        const same = audio.mode === "ayah" && audio.ayah && Number(audio.ayah.n) === Number(ayah.n) && audio.surah && Number(audio.surah.number) === Number(surah.number);
        if (same) {
          window.MarsaAudio.toggle();
        } else {
          window.MarsaAudio.playAyah(
            { number: surah.number, name: surah.name },
            ayah,
            currentReciterId()
          );
        }
        return;
      }

      const playSurah = event.target.closest("[data-play-surah]");
      if (playSurah) {
        const surah = getSurahData(state.selectedSurah);
        if (!surah) {
          loadQuranData();
          return;
        }
        const audio = window.MarsaAudio.getState();
        const same = audio.mode === "surah" && audio.surah && Number(audio.surah.number) === Number(surah.number);
        if (same) window.MarsaAudio.toggle();
        else window.MarsaAudio.playSurah({ number: surah.number, name: surah.name }, currentReciterId());
        return;
      }

      const bookmarkAyah = event.target.closest("[data-bookmark-ayah]");
      if (bookmarkAyah) {
        Store.setLastRead(state.selectedSurah, Number(bookmarkAyah.dataset.bookmarkAyah));
        UI.toast(`حُفظ موضعك عند الآية ${UI.toArabicDigits(bookmarkAyah.dataset.bookmarkAyah)}.`);
        return;
      }

      if (event.target.closest("[data-bookmark-surah]")) {
        Store.setLastRead(state.selectedSurah, 1);
        UI.toast("حُفظت بداية السورة في موضعك الأخير.");
        return;
      }

      const markRead = event.target.closest("[data-mark-read]");
      if (markRead) {
        const number = Number(markRead.dataset.markRead);
        const isRead = Store.toggleReadSurah(number);
        markRead.classList.toggle("is-read", isRead);
        markRead.setAttribute("aria-pressed", String(isRead));
        const label = markRead.querySelector("span");
        if (label) label.textContent = isRead ? "مقروءة" : "تمت القراءة";
        const item = root.querySelector(`[data-select-surah="${number}"]`);
        if (item) {
          item.classList.toggle("is-read", isRead);
          const mark = item.querySelector(".surah-read-mark");
          if (mark) mark.innerHTML = isRead ? UI.icon("check") : "";
        }
        updateKhatma(root);
        updateSurahList(root);
        UI.toast(isRead ? "أضفنا السورة إلى ختمتك. تقبّل الله." : "أزلنا علامة القراءة.", isRead ? "success" : "info");
        return;
      }

      if (event.target.closest("[data-font-inc]") || event.target.closest("[data-font-dec]")) {
        const inc = Boolean(event.target.closest("[data-font-inc]"));
        const next = Math.min(1.55, Math.max(0.78, Number((fontScale() + (inc ? 0.08 : -0.08)).toFixed(2))));
        Store.setQuranSetting({ fontSize: next });
        const reader = root.querySelector(".quran-reader");
        if (reader) reader.style.setProperty("--ayah-font", `${(1.45 * next).toFixed(2)}rem`);
        return;
      }

      const categoryButton = event.target.closest("[data-adhkar-category]");
      if (categoryButton) {
        state.adhkarCategory = categoryButton.dataset.adhkarCategory;
        refreshActiveContent();
        return;
      }

      const adhkarCount = event.target.closest("[data-adhkar-count]");
      if (adhkarCount) {
        const id = adhkarCount.dataset.adhkarCount;
        const item = data.adhkar.items.find((entry) => entry.id === id);
        if (!item) return;
        const current = Store.getAdhkarCount(id);
        if (current >= item.target) {
          UI.toast("أتممتِ هذا الذكر، تقبّل الله.", "info");
          return;
        }
        const count = Store.incrementAdhkar(id);
        const card = adhkarCount.closest("[data-adhkar-card]");
        const currentLabel = adhkarCount.querySelector("[data-count-current]");
        if (currentLabel) currentLabel.textContent = UI.toArabicDigits(count);
        if (card) {
          const percent = Math.min(100, Math.round((count / item.target) * 100));
          const bar = card.querySelector(".dhikr-progress span");
          if (bar) bar.style.width = `${percent}%`;
          const stateLabel = card.querySelector(".dhikr-state");
          const complete = count >= item.target;
          if (complete) {
            card.classList.add("is-complete");
            adhkarCount.classList.add("is-complete");
            adhkarCount.disabled = true;
            adhkarCount.insertAdjacentHTML("beforeend", UI.icon("check"));
            if (stateLabel) stateLabel.textContent = "تم بحمد الله";
            UI.toast("أتممتِ الذكر. جعله الله في ميزان حسناتك.");
          }
        }
        const progress = adhkarProgress();
        const done = root.querySelector(".js-adhkar-done");
        if (done) done.textContent = UI.toArabicDigits(progress.completed);
        const bar = root.querySelector(".js-adhkar-progress");
        if (bar) bar.style.width = `${progress.percent}%`;
        root.querySelectorAll("[data-adhkar-category]").forEach((button) => {
          if (button.dataset.adhkarCategory !== state.adhkarCategory) return;
          const categoryItems = data.adhkar.items.filter((entry) => entry.category === state.adhkarCategory);
          const completed = categoryItems.filter((entry) => Store.getAdhkarCount(entry.id) >= entry.target).length;
          const small = button.querySelector("small");
          if (small) small.textContent = `${UI.toArabicDigits(completed)}/${UI.toArabicDigits(categoryItems.length)}`;
        });
        return;
      }

      if (event.target.closest("[data-reset-adhkar]")) {
        const category = data.adhkar.categories.find((item) => item.id === state.adhkarCategory);
        const confirmed = await UI.confirm({
          title: "إعادة عدّ الأذكار؟",
          message: `سيبدأ عدّ «${category ? category.label : "هذا القسم"}» من جديد لليوم.`,
          confirmLabel: "أعيدي العدّ"
        });
        if (confirmed) {
          Store.resetAdhkarCategory(state.adhkarCategory, data.adhkar.items);
          refreshActiveContent();
          UI.toast("بدأ العدّ من جديد.");
        }
      }
    });

    root.addEventListener("input", (event) => {
      if (event.target.id === "surah-search") {
        state.surahSearch = event.target.value;
        updateSurahList(root);
      }
    });

    root.addEventListener("change", (event) => {
      if (event.target.matches("[data-reciter-select]")) {
        Store.setQuranSetting({ reciter: event.target.value });
        UI.toast(`اخترتِ القارئ ${UI.escapeHTML(data.reciters.find((item) => item.id === event.target.value)?.name || "")}.`, "info");
      }
    });

    applyAudioHighlight(root);
  }

  function openSurah(number, ayah) {
    state.view = "quran";
    state.selectedSurah = Number(number || 1);
    state.mobileReader = true;
    state.targetAyah = ayah ? Number(ayah) : null;
    state.focusReader = !ayah;
    Store.setLastRead(Number(number || 1), Number(ayah || 1));
    if (quranReady()) {
      if (activeRoot && activeRoot.isConnected && window.MarsaApp && window.MarsaApp.currentRoute === "quran") {
        refreshActiveContent();
      }
    } else {
      loadQuranData();
    }
  }

  function openAdhkar(category) {
    state.view = "adhkar";
    state.adhkarCategory = category || "morning";
    if (activeRoot && activeRoot.isConnected && window.MarsaApp && window.MarsaApp.currentRoute === "quran") {
      refreshActiveContent();
    }
  }

  window.MarsaQuran = {
    getLoadedSurah(number) {
      return getSurahData(number);
    },
    get state() {
      return state;
    }
  };

  window.MarsaPages.quran = { render, mount, openSurah, openAdhkar, state };
})();
