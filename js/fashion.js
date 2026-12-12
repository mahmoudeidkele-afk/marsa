/* ============================================================
   Marsa — fashion looks, moods, palettes and gentle styling
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const data = window.MARSA_DATA;
  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  const state = {
    filter: "all",
    favoritesOnly: false,
    moodId: data.styleMoods[0] ? data.styleMoods[0].id : "calm"
  };

  function lookFilters() {
    const seen = new Map();
    data.fashionLooks.forEach((look) => {
      if (!seen.has(look.categoryId)) seen.set(look.categoryId, look.category);
    });
    return [{ id: "all", label: "الكل" }, ...Array.from(seen, ([id, label]) => ({ id, label }))];
  }

  function filteredLooks() {
    return data.fashionLooks.filter((look) => {
      if (state.filter !== "all" && look.categoryId !== state.filter) return false;
      if (state.favoritesOnly && !Store.state.fashionFavorites.includes(look.id)) return false;
      return true;
    });
  }

  function favoriteCount() {
    return Store.state.fashionFavorites.length;
  }

  function currentMood() {
    return data.styleMoods.find((mood) => mood.id === state.moodId) || data.styleMoods[0];
  }

  function paletteCopy(palette) {
    return palette.join(" • ");
  }

  function paletteStripHTML(palette, labelPrefix) {
    return `
      <div class="palette-strip" aria-label="${UI.escapeAttr(labelPrefix || "لوحة الألوان")}">
        ${palette.map((hex) => `<button class="palette-dot" type="button" data-copy-text="${UI.escapeAttr(hex)}" style="--swatch:${UI.escapeAttr(hex)}" aria-label="نسخ اللون ${UI.escapeAttr(hex)}" title="${UI.escapeAttr(hex)}"><span>${UI.escapeHTML(hex)}</span></button>`).join("")}
      </div>
    `;
  }

  function heroHTML() {
    const quote = data.fashionQuotes[UI.dailyIndex(data.fashionQuotes.length)] || data.fashionQuotes[0];
    return `
      <section class="fashion-hero">
        <div class="fashion-hero-copy">
          <span class="eyebrow eyebrow-rose">خزانتك • إطلالتك • أنتِ</span>
          <h1>أناقة <span class="display">تشبهك،<br>لا تشبه الجميع.</span></h1>
          <p class="fashion-hero-lede">هنا نرتّب الأفكار، ونلعب بالألوان، ونجد الإطلالة التي تريحك قبل أن تُعجب غيرك. لا قواعد صارمة، فقط ذوق يشبهك.</p>
          <div class="fashion-hero-actions">
            <button class="btn btn-warm btn-lg" type="button" data-jump-favorites>${UI.icon("heart")} إطلالاتي المفضلة</button>
            <button class="btn btn-ghost btn-lg" type="button" data-scroll-target="#mood-section">${UI.icon("sparkles")} اختاري مزاجك</button>
          </div>
          <blockquote class="fashion-hero-quote serif">
            <span>”</span>
            ${UI.escapeHTML(quote)}
          </blockquote>
          <div class="fashion-hero-stats">
            <span><strong>${UI.toArabicDigits(data.fashionLooks.length)}</strong><small>إطلالات منسقة</small></span>
            <span><strong>${UI.toArabicDigits(data.styleMoods.length)}</strong><small>أمزجة مختلفة</small></span>
            <span><strong class="js-fashion-favs">${UI.toArabicDigits(favoriteCount())}</strong><small>مفضلة عندك</small></span>
          </div>
        </div>
        <div class="fashion-hero-art">
          <span class="fashion-art-orbit orbit-one" aria-hidden="true"></span>
          <span class="fashion-art-orbit orbit-two" aria-hidden="true"></span>
          <figure class="fashion-photo fashion-photo-main">
            <img src="assets/images/fashion-neutral.jpg" alt="إطلالة ناعمة بدرجات محايدة" loading="eager" decoding="async">
            <figcaption>هدوء يشبهك</figcaption>
          </figure>
          <figure class="fashion-photo fashion-photo-small">
            <img src="assets/images/fashion-jewelry.jpg" alt="تفاصيل لؤلؤ صغيرة" loading="lazy" decoding="async">
          </figure>
          <span class="fashion-tag tag-one">${UI.icon("leaf")} كتان طبيعي</span>
          <span class="fashion-tag tag-two">${UI.icon("jewel")} لؤلؤ صغير</span>
          <span class="fashion-art-star" aria-hidden="true">✦</span>
          <span class="fashion-art-caption display">بلمستك</span>
        </div>
      </section>
    `;
  }

  function moodSectionHTML() {
    return `
      <section class="fashion-section mood-section" id="mood-section">
        <div class="fashion-section-head">
          <div>
            <span class="eyebrow eyebrow-rose">ابدئي من إحساسك</span>
            <h2>إطلالة على مزاجك</h2>
            <p>اختاري كيف تحبين أن يكون يومك، وسنقترح عليك ألوانًا وقطعًا تشبه هذا الإحساس.</p>
          </div>
          <span class="mood-note">${UI.icon("sparkles")} لا يوجد مزاج خاطئ</span>
        </div>
        <div class="mood-tabs" role="tablist" aria-label="اختيار مزاج الإطلالة">
          ${data.styleMoods.map((mood) => `
            <button class="mood-tab ${currentMood().id === mood.id ? "is-active" : ""}" type="button" role="tab" aria-selected="${currentMood().id === mood.id}" data-mood="${UI.escapeAttr(mood.id)}">
              <span class="mood-icon">${UI.icon(mood.icon)}</span>
              <span>${UI.escapeHTML(mood.label)}</span>
            </button>
          `).join("")}
        </div>
        <div id="mood-detail" class="mood-detail">${moodDetailHTML(currentMood())}</div>
      </section>
    `;
  }

  function moodDetailHTML(mood) {
    return `
      <div class="mood-detail-inner" data-mood-detail="${UI.escapeAttr(mood.id)}">
        <div class="mood-visual">
          <img src="${UI.escapeAttr(mood.image)}" alt="إلهام بصري لمزاج ${UI.escapeAttr(mood.label)}" loading="lazy" decoding="async">
          <span class="mood-visual-overlay"></span>
          <span class="mood-visual-label">${UI.icon(mood.icon)} مزاج ${UI.escapeHTML(mood.label)}</span>
        </div>
        <div class="mood-copy">
          <span class="eyebrow eyebrow-rose">اقتراح اليوم</span>
          <h3>${UI.escapeHTML(mood.title)}</h3>
          <p>${UI.escapeHTML(mood.text)}</p>
          <div class="mood-pieces">
            <span class="label-caps">القطع المقترحة</span>
            <ul>
              ${mood.pieces.map((piece) => `<li>${UI.icon("check")} ${UI.escapeHTML(piece)}</li>`).join("")}
            </ul>
          </div>
          <div class="mood-palette-row">
            ${paletteStripHTML(mood.palette, "ألوان المزاج")}
            <button class="btn btn-soft btn-sm" type="button" data-copy-text="${UI.escapeAttr(paletteCopy(mood.palette))}">${UI.icon("copy")} انسخي اللوحة</button>
          </div>
          <div class="mood-buttons">
            <button class="btn btn-warm btn-sm" type="button" data-copy-text="${UI.escapeAttr(mood.pieces.join("\n"))}">${UI.icon("copy")} انسخي القطع</button>
            <button class="btn btn-ghost btn-sm" type="button" data-copy-text="${UI.escapeAttr(`${mood.title}\n${mood.text}\n${mood.pieces.join("، ")}`)}">${UI.icon("feather")} انسخي الإطلالة</button>
          </div>
        </div>
      </div>
    `;
  }

  function lookCardHTML(look) {
    const favorite = Store.state.fashionFavorites.includes(look.id);
    return `
      <article class="look-card reveal ${look.tall ? "is-tall" : ""}" data-look-card="${UI.escapeAttr(look.id)}">
        <div class="look-media">
          <img src="${UI.escapeAttr(look.image)}" alt="${UI.escapeAttr(look.alt)}" loading="lazy" decoding="async">
          <span class="look-shade"></span>
          <span class="look-category">${UI.escapeHTML(look.category)}</span>
          <button class="look-fav ${favorite ? "is-active" : ""}" type="button" data-fav-look="${UI.escapeAttr(look.id)}" aria-pressed="${favorite}" aria-label="${favorite ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}">
            ${UI.icon("heart")}
          </button>
          <span class="look-image-title">${UI.escapeHTML(look.title)}</span>
        </div>
        <div class="look-body">
          <div class="look-head">
            <h3>${UI.escapeHTML(look.title)}</h3>
            <span class="look-category-small">${UI.escapeHTML(look.category)}</span>
          </div>
          <p>${UI.escapeHTML(look.description)}</p>
          <div class="look-tags">${look.tags.map((tag) => `<span>${UI.escapeHTML(tag)}</span>`).join("")}</div>
          <div class="look-footer">
            ${paletteStripHTML(look.palette, `ألوان ${look.title}`)}
            <div class="look-actions">
              <button class="link-arrow" type="button" data-open-look="${UI.escapeAttr(look.id)}">تفاصيل الإطلالة ${UI.icon("arrow-left")}</button>
              <button class="icon-btn icon-btn-sm" type="button" data-copy-text="${UI.escapeAttr(paletteCopy(look.palette))}" aria-label="نسخ ألوان ${UI.escapeAttr(look.title)}" title="نسخ الألوان">${UI.icon("copy")}</button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function looksGridHTML() {
    const looks = filteredLooks();
    if (!looks.length) {
      return UI.emptyState({
        icon: state.favoritesOnly ? "heart" : "sparkles",
        title: state.favoritesOnly ? "مفضلتك تبدأ بقلب" : "لا إطلالات في هذا القسم",
        text: state.favoritesOnly ? "اضغطي على القلب الصغير في أي إطلالة لتبقى هنا من أجلك." : "جرّبي اختيار قسم آخر، أو عودي إلى كل الإطلالات.",
        action: `<button class="btn btn-soft btn-sm" type="button" data-reset-looks>عرض كل الإطلالات</button>`
      });
    }
    return looks.map(lookCardHTML).join("");
  }

  function looksSectionHTML() {
    return `
      <section class="fashion-section looks-section" id="looks-section">
        <div class="fashion-section-head">
          <div>
            <span class="eyebrow eyebrow-rose">الإطلالات</span>
            <h2>أفكار تشبه أيامك</h2>
            <p>من يوم المحاضرات إلى غروب على البحر. إطلالات هادئة يمكنك تنسيقها من خزانتك.</p>
          </div>
          <span class="library-count" id="looks-count">${UI.toArabicDigits(filteredLooks().length)} إطلالة</span>
        </div>
        <div class="looks-toolbar">
          <div class="filter-row" id="look-filters">
            ${lookFilters().map((filter) => `<button class="filter-btn ${state.filter === filter.id && !state.favoritesOnly ? "is-active" : ""}" type="button" data-look-filter="${UI.escapeAttr(filter.id)}">${UI.escapeHTML(filter.label)}</button>`).join("")}
          </div>
          <button class="favorites-filter ${state.favoritesOnly ? "is-active" : ""}" type="button" data-fav-filter aria-pressed="${state.favoritesOnly}">
            ${UI.icon("heart")} المفضلة <span class="js-fashion-favs">${UI.toArabicDigits(favoriteCount())}</span>
          </button>
        </div>
        <div class="looks-grid" id="looks-grid">${looksGridHTML()}</div>
      </section>
    `;
  }

  function paletteSectionHTML() {
    return `
      <section class="fashion-section palette-section">
        <div class="palette-card card">
          <div class="palette-card-head">
            <div>
              <span class="eyebrow eyebrow-rose">ألوانك المفضلة</span>
              <h2>لوحتك</h2>
              <p>خمسة ألوان هادئة تعمل معًا في أي إطلالة. اضغطي على أي لون لنسخه.</p>
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-copy-text="${UI.escapeAttr(data.palette.map((color) => `${color.name} ${color.hex}`).join("\n"))}">${UI.icon("copy")} انسخي اللوحة</button>
          </div>
          <div class="palette-large">
            ${data.palette.map((color) => `
              <button class="palette-block" type="button" data-copy-text="${UI.escapeAttr(color.name + " " + color.hex)}" style="--swatch:${UI.escapeAttr(color.hex)}; color:${UI.escapeAttr(color.text)}" aria-label="نسخ ${UI.escapeAttr(color.name)} ${UI.escapeAttr(color.hex)}">
                <span class="palette-block-copy">
                  <strong>${UI.escapeHTML(color.name)}</strong>
                  <small>${UI.escapeHTML(color.hex)}</small>
                </span>
                <span class="palette-block-copy-icon">${UI.icon("copy")}</span>
              </button>
            `).join("")}
          </div>
          <div class="palette-card-foot">${UI.icon("sparkles")} القاعدة الصغيرة: لون بطل واحد، والباقي يخدمه بهدوء.</div>
        </div>
        <div class="trend-card card">
          <div class="trend-card-head">
            <span class="eyebrow eyebrow-rose">ترندات بلطف</span>
            <h2>ما يستحق التجربة</h2>
          </div>
          <div class="trend-list">
            ${data.trendNotes.map((trend) => `
              <div class="trend-item">
                <span class="trend-icon">${UI.icon(trend.icon)}</span>
                <div><strong>${UI.escapeHTML(trend.title)}</strong><p>${UI.escapeHTML(trend.text)}</p></div>
              </div>
            `).join("")}
          </div>
        </div>
      </section>
    `;
  }

  function tipsSectionHTML() {
    return `
      <section class="fashion-section tips-section">
        <div class="tips-copy">
          <span class="eyebrow eyebrow-rose">قبل أن تخرجي</span>
          <h2>أناقة بلا مجهود</h2>
          <p>القواعد التي أعود إليها دائمًا: الراحة أولًا، قطعة واحدة تكون البطل، وابتسامة تشبه صاحبتها.</p>
          <div class="tips-quote serif">”${UI.escapeHTML(data.fashionQuotes[UI.dailyIndex(data.fashionQuotes.length)] || data.fashionQuotes[0])}”</div>
        </div>
        <div class="tips-list">
          ${data.styleTips.map((tip, index) => `
            <article class="style-tip reveal" data-delay="${index + 1}">
              <span class="style-tip-icon">${UI.icon(tip.icon)}</span>
              <span class="style-tip-number">٠${UI.toArabicDigits(index + 1)}</span>
              <h3>${UI.escapeHTML(tip.title)}</h3>
              <p>${UI.escapeHTML(tip.text)}</p>
            </article>
          `).join("")}
        </div>
      </section>
    `;
  }

  function render() {
    return `
      <div class="page fashion-page page-width">
        ${heroHTML()}
        ${moodSectionHTML()}
        ${looksSectionHTML()}
        ${paletteSectionHTML()}
        ${tipsSectionHTML()}
        ${window.MarsaFashionStudio ? window.MarsaFashionStudio.render() : ""}
        <footer class="fashion-footer">
          <span class="display">خزانتك ليست مسابقة</span>
          <p>اختاري ما يريحك، وكرّري ما تحبين. الأناقة أن تبقى أنتِ.</p>
        </footer>
      </div>
    `;
  }

  function updateFavoriteStats(root) {
    root.querySelectorAll(".js-fashion-favs").forEach((node) => { node.textContent = UI.toArabicDigits(favoriteCount()); });
  }

  function refreshLooks(root, scroll) {
    const grid = root.querySelector("#looks-grid");
    if (grid) {
      grid.innerHTML = looksGridHTML();
      UI.setupReveal(grid);
    }
    const count = root.querySelector("#looks-count");
    if (count) count.textContent = `${UI.toArabicDigits(filteredLooks().length)} إطلالة`;
    root.querySelectorAll("[data-look-filter]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.lookFilter === state.filter && !state.favoritesOnly);
    });
    const fav = root.querySelector("[data-fav-filter]");
    if (fav) {
      fav.classList.toggle("is-active", state.favoritesOnly);
      fav.setAttribute("aria-pressed", String(state.favoritesOnly));
    }
    updateFavoriteStats(root);
    if (scroll) {
      const section = root.querySelector("#looks-section");
      if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function refreshMood(root) {
    const mood = currentMood();
    const detail = root.querySelector("#mood-detail");
    if (detail) {
      detail.classList.add("is-changing");
      setTimeout(() => {
        detail.innerHTML = moodDetailHTML(mood);
        detail.classList.remove("is-changing");
      }, 120);
    }
    root.querySelectorAll("[data-mood]").forEach((button) => {
      const active = button.dataset.mood === mood.id;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
  }

  function openLook(root, id) {
    const look = data.fashionLooks.find((item) => item.id === id);
    if (!look) return;
    UI.openModal({
      eyebrow: `${look.category} • من مساحتك`,
      title: look.title,
      size: "wide",
      body: `
        <div class="look-modal">
          <div class="look-modal-media">
            <img src="${UI.escapeAttr(look.image)}" alt="${UI.escapeAttr(look.alt)}">
          </div>
          <div class="look-modal-copy">
            <div class="look-tags">${look.tags.map((tag) => `<span>${UI.escapeHTML(tag)}</span>`).join("")}</div>
            <p>${UI.escapeHTML(look.description)}</p>
            <div class="look-modal-palette">
              <span class="label-caps">لوحة الإطلالة</span>
              ${paletteStripHTML(look.palette, `ألوان ${look.title}`)}
            </div>
            <div class="look-modal-tip">
              ${UI.icon("sparkles")}
              <p>جرّبيها بقطعة واحدة قريبة من خزانتك، وأضيفي لمسة صغيرة تشبهك: عقد، وشاح، أو حذاء بلون دافئ.</p>
            </div>
            <div class="modal-actions">
              <button class="btn btn-warm" type="button" data-copy-text="${UI.escapeAttr(look.description + "\n" + look.palette.join(" • "))}">${UI.icon("copy")} انسخي الإطلالة</button>
              <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
            </div>
          </div>
        </div>
      `
    });
  }

  function heartBurst(button) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = button.closest(".look-card");
    const target = card || button.parentElement;
    if (!target) return;
    for (let index = 0; index < 5; index += 1) {
      const heart = document.createElement("span");
      heart.className = "look-heart-pop";
      heart.innerHTML = UI.icon("heart");
      heart.style.setProperty("--heart-x", `${(index - 2) * 17}px`);
      heart.style.setProperty("--heart-delay", `${index * 0.04}s`);
      target.appendChild(heart);
      setTimeout(() => heart.remove(), 900);
    }
  }

  function mount(root) {
    root.addEventListener("click", (event) => {
      const scrollTarget = event.target.closest("[data-scroll-target]");
      if (scrollTarget) {
        const node = document.querySelector(scrollTarget.dataset.scrollTarget);
        if (node) node.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (event.target.closest("[data-jump-favorites]")) {
        state.favoritesOnly = true;
        state.filter = "all";
        refreshLooks(root, true);
        if (!favoriteCount()) UI.toast("لسه مفيش إطلالة في المفضلة. اضغطي القلب على أي إطلالة تحبيها.", "info");
        return;
      }

      const moodButton = event.target.closest("[data-mood]");
      if (moodButton) {
        state.moodId = moodButton.dataset.mood;
        refreshMood(root);
        return;
      }

      const filter = event.target.closest("[data-look-filter]");
      if (filter) {
        state.filter = filter.dataset.lookFilter;
        state.favoritesOnly = false;
        refreshLooks(root);
        return;
      }

      if (event.target.closest("[data-fav-filter]")) {
        state.favoritesOnly = !state.favoritesOnly;
        if (state.favoritesOnly) state.filter = "all";
        refreshLooks(root);
        return;
      }

      if (event.target.closest("[data-reset-looks]")) {
        state.filter = "all";
        state.favoritesOnly = false;
        refreshLooks(root);
        return;
      }

      const favorite = event.target.closest("[data-fav-look]");
      if (favorite) {
        const id = favorite.dataset.favLook;
        const active = Store.toggleFashionFavorite(id);
        favorite.classList.toggle("is-active", active);
        favorite.setAttribute("aria-pressed", String(active));
        const look = data.fashionLooks.find((item) => item.id === id);
        updateFavoriteStats(root);
        if (active) heartBurst(favorite);
        if (state.favoritesOnly) {
          refreshLooks(root);
          if (!active) UI.toast(`أزلنا «${look ? look.title : "الإطلالة"}» من المفضلة.`, "info");
          else UI.toast(`أضفنا «${look ? look.title : "الإطلالة"}» إلى مفضلتك.`, "success");
          return;
        }
        UI.toast(active ? `احتفظنا بـ«${look ? look.title : "الإطلالة"}» في المفضلة.` : "أزلنا الإطلالة من المفضلة.", active ? "success" : "info");
        return;
      }

      const openLookButton = event.target.closest("[data-open-look]");
      if (openLookButton) {
        openLook(root, openLookButton.dataset.openLook);
      }
    });

    if (window.MarsaFashionStudio) window.MarsaFashionStudio.bind(root);
  }

  window.MarsaPages.fashion = { render, mount, state };
})();
