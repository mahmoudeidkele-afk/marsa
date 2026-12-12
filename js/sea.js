/* ============================================================
   Marsa — sea, travel gallery and the trip wishlist
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const data = window.MARSA_DATA;
  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  const state = {
    tripFilter: "all"
  };

  const packingTips = [
    { icon: "bag", title: "حقيبة خفيفة", text: "قطعتان محايدتان ولمسة بحرية واحدة تكفيان لأغلب أيام الرحلة." },
    { icon: "sun", title: "ضوءك معك", text: "واقي شمس، قبعة، وزجاجة ماء. البحر أجمل وأنتِ مرتاحة." },
    { icon: "map-pin", title: "خطة مرنة", text: "اختاري مكانين فقط لليوم، واتركي بقية الوقت للصدفة." }
  ];

  function nextDream() {
    return Store.state.trips.find((trip) => !trip.visited) || null;
  }

  function currentHero() {
    return Store.state.heroImage || "assets/images/sea-beach.jpg";
  }

  function heroURL(src) {
    return new URL(src, document.baseURI).href;
  }

  function filteredTrips() {
    const trips = Store.state.trips;
    if (state.tripFilter === "visited") return trips.filter((trip) => trip.visited);
    if (state.tripFilter === "wishlist") return trips.filter((trip) => !trip.visited);
    return trips;
  }

  function statCounts() {
    const trips = Store.state.trips;
    const visited = trips.filter((trip) => trip.visited).length;
    return {
      total: trips.length,
      visited,
      wishlist: trips.length - visited
    };
  }

  function heroHTML() {
    const counts = statCounts();
    const dream = nextDream();
    const hero = currentHero();
    return `
      <section class="sea-hero" style="--sea-hero-image:url('${UI.escapeAttr(heroURL(hero))}')">
        <div class="sea-hero-shade"></div>
        <span class="sea-hero-grain" aria-hidden="true"></span>
        <span class="sea-hero-sun" aria-hidden="true"></span>
        <span class="sea-hero-wave" aria-hidden="true">
          <svg viewBox="0 0 520 120" fill="none"><path d="M0 56c44 0 44 22 88 22s44-22 88-22 44 22 88 22 44-22 88-22 44 22 88 22 44-22 80-22" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M0 82c44 0 44 22 88 22s44-22 88-22 44 22 88 22 44-22 88-22 44 22 88 22 44-22 80-22" stroke="currentColor" stroke-width=".8" stroke-linecap="round" opacity=".5"/></svg>
        </span>
        <div class="sea-hero-copy">
          <span class="eyebrow eyebrow-light">نافذتك المفتوحة على الماء</span>
          <h1>البحر والسفر<br><span class="display">حيث تهدأ التفاصيل.</span></h1>
          <p>هنا أجمع الأماكن التي تناديني، والصورة التي أحب أن أبدأ بها يومي. بعض الرحلات تبدأ بخيال صغير على شاطئ هادئ.</p>
          <div class="sea-hero-actions">
            <button class="btn btn-white btn-lg" type="button" data-scroll-target="#trips">${UI.icon("map-pin")} وجهات في القلب</button>
            <button class="btn btn-glass btn-lg" type="button" data-scroll-target="#sea-gallery">${UI.icon("image")} ألبوم البحر</button>
          </div>
          <div class="sea-hero-stats">
            <span><strong class="js-trips-total">${UI.toArabicDigits(counts.total)}</strong><small>وجهة في الدفتر</small></span>
            <span><strong class="js-trips-visited">${UI.toArabicDigits(counts.visited)}</strong><small>زرتها فعلًا</small></span>
            <span><strong>${UI.toArabicDigits(data.gallery.length)}</strong><small>صورة من البحر</small></span>
          </div>
        </div>
        <div class="sea-hero-side">
          <span class="sea-hero-current-label">${UI.icon("image")} خلفية مساحتك الآن</span>
          <span class="sea-hero-dream-label">${UI.icon("compass")} الحلم القادم</span>
          <strong class="sea-hero-dream">${dream ? `${UI.escapeHTML(dream.name)}، ${UI.escapeHTML(dream.country)}` : "وجهة لم تُكتشف بعد"}</strong>
          <button class="sea-hero-change" type="button" data-scroll-gallery>${UI.icon("sparkles")} غيّريها من الألبوم</button>
        </div>
      </section>
    `;
  }

  function tripArt(trip) {
    if (trip.image) {
      return `<img src="${UI.escapeAttr(trip.image)}" alt="${UI.escapeAttr(trip.name)}" loading="lazy" decoding="async">`;
    }
    return `
      <span class="trip-art trip-art-custom" aria-hidden="true">
        <span class="trip-art-sun"></span>
        <svg viewBox="0 0 300 200" fill="none">
          <path d="M0 154c36 0 36-19 72-19s36 19 72 19 36-19 72-19 36 19 72 19 36-19 72-19" stroke="currentColor" stroke-width="1.2"/>
          <path d="M0 176c36 0 36-19 72-19s36 19 72 19 36-19 72-19 36 19 72 19 36-19 72-19" stroke="currentColor" stroke-width=".8" opacity=".55"/>
          <path d="M214 56c-13 0-20 8-20 17 0 12 11 16 23 16 20 0 31-6 31-18 0-8-6-15-17-15-8 0-12 4-14 9-2-6-5-9-3-9Z" fill="currentColor" opacity=".12"/>
        </svg>
        <span class="trip-art-pin">${UI.icon("map-pin")}</span>
      </span>
    `;
  }

  function tripCardHTML(trip) {
    return `
      <article class="trip-card ${trip.visited ? "is-visited" : ""} ${trip.custom ? "is-custom" : ""}" data-trip-card="${UI.escapeAttr(trip.id)}">
        <div class="trip-media">
          ${tripArt(trip)}
          <span class="trip-badge">${trip.visited ? `${UI.icon("check")} زرتها` : `${UI.icon("compass")} في القلب`}</span>
          ${trip.image ? `<button class="trip-hero-btn" type="button" data-trip-hero="${UI.escapeAttr(trip.id)}" title="اجعلي هذه الصورة خلفية مساحتك" aria-label="استخدام صورة ${UI.escapeAttr(trip.name)} كخلفية">${UI.icon("image")}</button>` : ""}
          <span class="trip-country">${UI.icon("map-pin")} ${UI.escapeHTML(trip.country)}</span>
        </div>
        <div class="trip-body">
          <div class="trip-title-row">
            <h3>${UI.escapeHTML(trip.name)}</h3>
            <span class="trip-tag">${UI.escapeHTML(trip.tag || "حلم جديد")}</span>
          </div>
          <p>${UI.escapeHTML(trip.note || "مكان يستحق أن يبقى في دفتر الأمنيات.")}</p>
          <div class="trip-actions">
            <button class="trip-visited-btn ${trip.visited ? "is-visited" : ""}" type="button" data-trip-visited="${UI.escapeAttr(trip.id)}">
              ${UI.icon("check")} ${trip.visited ? "رجعتها للقلب" : "سجّليها زرتها"}
            </button>
            ${trip.custom ? `<button class="icon-btn icon-btn-sm danger" type="button" data-delete-trip="${UI.escapeAttr(trip.id)}" aria-label="حذف ${UI.escapeAttr(trip.name)}">${UI.icon("trash")}</button>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  function tripsGridHTML() {
    const trips = filteredTrips();
    if (!trips.length) {
      return UI.emptyState({
        icon: "compass",
        title: state.tripFilter === "visited" ? "لسه في القلب، مش في الحقيبة" : "دفتر الأمنيات في انتظارك",
        text: state.tripFilter === "visited" ? "علّمي وجهة زرتها لتبدأ حكايتها هنا." : "أضيفي مكانًا تحلمين به، صغيرًا أو بعيدًا.",
        action: `<button class="btn btn-primary btn-sm" type="button" data-add-trip>${UI.icon("plus")} وجهة جديدة</button>`
      });
    }
    return trips.map(tripCardHTML).join("");
  }

  function tripsSectionHTML() {
    const counts = statCounts();
    return `
      <section class="sea-section trips-section" id="trips">
        <div class="sea-section-head">
          <div>
            <span class="eyebrow eyebrow-sea">دفتر الرحلات</span>
            <h2>وجهات في القلب</h2>
            <p>ليست قائمة مهام. مجرد أماكن أحب أن أتخيل نفسي فيها، وأتذكرها حين يضيق اليوم.</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-add-trip>${UI.icon("plus")} أضيفي وجهة</button>
        </div>
        <div class="trip-toolbar">
          <div class="filter-row" id="trip-filters">
            ${[
              ["all", "كل الوجهات"],
              ["wishlist", "في القلب"],
              ["visited", "زرتها"]
            ].map(([id, label]) => `<button class="filter-btn ${state.tripFilter === id ? "is-active" : ""}" type="button" data-trip-filter="${id}">${label}</button>`).join("")}
          </div>
          <span class="library-count"><span class="js-trips-wishlist">${UI.toArabicDigits(counts.wishlist)}</span> ما زالت حلمًا</span>
        </div>
        <div class="trips-grid" id="trips-grid">${tripsGridHTML()}</div>
        <p class="sea-footnote">${UI.icon("sparkles")} كل مكان هنا مجرد دعوة صغيرة للخيال، وليس وعدًا بموعد.</p>
      </section>
    `;
  }

  function galleryCardHTML(item, index) {
    const current = currentHero() === item.src;
    return `
      <button class="gallery-item gallery-item-${(index % 4) + 1} ${current ? "is-current" : ""}" type="button" data-gallery-index="${index}" style="--gallery-delay:${index * 45}ms" aria-label="فتح صورة ${UI.escapeAttr(item.title)}">
        <img src="${UI.escapeAttr(item.src)}" alt="${UI.escapeAttr(item.alt)}" loading="lazy" decoding="async">
        <span class="gallery-shade"></span>
        ${current ? `<span class="gallery-current-badge">${UI.icon("image")} خلفيتك الآن</span>` : ""}
        <span class="gallery-overlay">
          <span class="gallery-index">${UI.toArabicDigits(index + 1).padStart(2, "٠")}</span>
          <span class="gallery-title">${UI.escapeHTML(item.title)}</span>
          <span class="gallery-note">${UI.escapeHTML(item.note)}</span>
          <span class="gallery-open">${UI.icon("image")} شاهدي الصورة</span>
        </span>
      </button>
    `;
  }

  function gallerySectionHTML() {
    return `
      <section class="sea-section gallery-section" id="sea-gallery">
        <div class="sea-section-head">
          <div>
            <span class="eyebrow eyebrow-sea">ضوء وماء</span>
            <h2>ألبوم البحر</h2>
            <p>صور احتفظت بها لأنها تشبه شيئًا فيّ. تمنحي واحدة منها مساحة البداية في يومك.</p>
          </div>
          <span class="gallery-count">${UI.icon("image")} ${UI.toArabicDigits(data.gallery.length)} صور</span>
        </div>
        <div class="gallery-grid">
          ${data.gallery.map(galleryCardHTML).join("")}
        </div>
        <div class="gallery-hint">
          ${UI.icon("sparkles")}
          <p>اضغطي على أي صورة لتكبريها، ثم اجعليها خلفية لمساحتك: ستظهر في الرئيسية والبحر معًا.</p>
        </div>
      </section>
    `;
  }

  function seaNotesHTML() {
    const quote = data.seaQuotes[UI.dailyIndex(data.seaQuotes.length)] || data.seaQuotes[0];
    return `
      <section class="sea-section sea-notes-section">
        <div class="sea-quote-card">
          <span class="sea-quote-mark" aria-hidden="true">”</span>
          <span class="eyebrow eyebrow-light">همس من البحر</span>
          <p class="serif">${UI.escapeHTML(quote)}</p>
          <span class="sea-quote-caption">اقتباس • مساحة البحر</span>
          <button type="button" data-scroll-target="#sea-gallery" class="btn btn-white btn-sm">${UI.icon("image")} ألبوم الصور ${UI.icon("arrow-left")}</button>
        </div>
        <div class="packing-card card">
          <div class="packing-head">
            <span class="packing-icon">${UI.icon("bag")}</span>
            <div>
              <span class="eyebrow">قبل أن تحزمي حقيبتك</span>
              <h2>ثلاث لمسات صغيرة</h2>
            </div>
          </div>
          <div class="packing-list">
            ${packingTips.map((tip, index) => `
              <div class="packing-tip">
                <span class="packing-number">٠${UI.toArabicDigits(index + 1)}</span>
                <span class="packing-tip-icon">${UI.icon(tip.icon)}</span>
                <div><strong>${UI.escapeHTML(tip.title)}</strong><p>${UI.escapeHTML(tip.text)}</p></div>
              </div>
            `).join("")}
          </div>
          <div class="packing-foot">${UI.icon("heart")} خذي معكِ ما يكفي، واتركي مساحة للمفاجآت.</div>
        </div>
      </section>
    `;
  }

  function render() {
    return `
      <div class="page sea-page page-width">
        ${heroHTML()}
        ${tripsSectionHTML()}
        ${gallerySectionHTML()}
        ${seaNotesHTML()}
      </div>
    `;
  }

  function updateStats(root) {
    const counts = statCounts();
    root.querySelectorAll(".js-trips-total").forEach((node) => { node.textContent = UI.toArabicDigits(counts.total); });
    root.querySelectorAll(".js-trips-visited").forEach((node) => { node.textContent = UI.toArabicDigits(counts.visited); });
    root.querySelectorAll(".js-trips-wishlist").forEach((node) => { node.textContent = UI.toArabicDigits(counts.wishlist); });
    const dream = nextDream();
    const dreamNode = root.querySelector(".sea-hero-dream");
    if (dreamNode) dreamNode.textContent = dream ? `${dream.name}، ${dream.country}` : "وجهة لم تُكتشف بعد";
  }

  function refreshTrips(root) {
    const grid = root.querySelector("#trips-grid");
    if (grid) grid.innerHTML = tripsGridHTML();
    root.querySelectorAll("[data-trip-filter]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.tripFilter === state.tripFilter);
    });
    updateStats(root);
    UI.setupReveal(grid || root);
  }

  function updateHeroImage(root, src) {
    if (!src) return;
    Store.setHeroImage(src);
    const hero = root.querySelector(".sea-hero");
    if (hero) hero.style.setProperty("--sea-hero-image", `url('${heroURL(src)}')`);
    root.querySelectorAll("[data-gallery-index]").forEach((button) => {
      const item = data.gallery[Number(button.dataset.galleryIndex)];
      const current = item && item.src === src;
      button.classList.toggle("is-current", current);
      const badge = button.querySelector(".gallery-current-badge");
      if (current && !badge) {
        button.insertAdjacentHTML("beforeend", `<span class="gallery-current-badge">${UI.icon("image")} خلفيتك الآن</span>`);
      } else if (!current && badge) {
        badge.remove();
      }
    });
    UI.toast("أصبحت الصورة خلفية مساحتك. ستجدينها في الرئيسية أيضًا.", "success");
  }

  function openTripModal(root) {
    UI.openModal({
      eyebrow: "دفتر الرحلات",
      title: "وجهة جديدة",
      size: "normal",
      body: `
        <form class="form-grid trip-form" data-trip-form>
          <div class="form-row">
            <label class="field">
              <span class="field-label">المكان</span>
              <input class="input" name="name" type="text" maxlength="80" placeholder="مثال: دهب" required autofocus>
            </label>
            <label class="field">
              <span class="field-label">البلد</span>
              <input class="input" name="country" type="text" maxlength="80" placeholder="مصر" required>
            </label>
          </div>
          <label class="field">
            <span class="field-label">لمسة المكان</span>
            <input class="input" name="tag" type="text" maxlength="40" placeholder="بحر ونجوم، هدوء، مغامرة...">
          </label>
          <label class="field">
            <span class="field-label">لماذا تحبينها؟</span>
            <textarea class="textarea" name="note" rows="4" maxlength="280" placeholder="ما الذي يجذبك إلى هذا المكان؟"></textarea>
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${UI.icon("plus")} أضيفيها للدفتر</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-trip-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const form = event.target;
          const trip = {
            name: form.elements.name.value,
            country: form.elements.country.value,
            tag: form.elements.tag.value || "حلم جديد",
            note: form.elements.note.value
          };
          if (!trip.name.trim() || !trip.country.trim()) return;
          Store.addTrip(trip);
          state.tripFilter = "all";
          UI.closeModal();
          refreshTrips(root);
          UI.toast("أضفنا وجهة جديدة إلى دفتر القلب.", "success");
        });
      }
    });
  }

  function openGallery(root, index) {
    const item = data.gallery[index];
    if (!item) return;
    const isCurrent = currentHero() === item.src;
    UI.openModal({
      eyebrow: "من ألبوم البحر",
      title: item.title,
      size: "wide",
      body: `
        <div class="lightbox">
          <div class="lightbox-image"><img src="${UI.escapeAttr(item.src)}" alt="${UI.escapeAttr(item.alt)}"></div>
          <div class="lightbox-copy">
            <p>${UI.escapeHTML(item.note)}</p>
            <div class="lightbox-actions">
              <button class="btn btn-warm ${isCurrent ? "is-current" : ""}" type="button" data-apply-hero="${UI.escapeAttr(item.src)}">
                ${UI.icon("image")} ${isCurrent ? "هذه خلفيتك الآن" : "اجعليها خلفية مساحتك"}
              </button>
              <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
            </div>
            <span class="lightbox-note">${UI.icon("sparkles")} الصورة نفسها ستظهر في الرئيسية والبحر.</span>
          </div>
        </div>
      `,
      onMount: (panel) => {
        const apply = panel.querySelector("[data-apply-hero]");
        if (!apply) return;
        apply.addEventListener("click", () => {
          updateHeroImage(root, apply.dataset.applyHero);
          UI.closeModal();
        });
      }
    });
  }

  function scrollToSection(selector) {
    const node = document.querySelector(selector);
    if (node) node.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function mount(root) {
    root.addEventListener("click", async (event) => {
      if (event.target.closest("[data-add-trip]")) {
        openTripModal(root);
        return;
      }

      if (event.target.closest("[data-scroll-gallery]")) {
        scrollToSection("#sea-gallery");
        return;
      }

      const scrollTarget = event.target.closest("[data-scroll-target]");
      if (scrollTarget) {
        scrollToSection(scrollTarget.dataset.scrollTarget);
        return;
      }

      const filter = event.target.closest("[data-trip-filter]");
      if (filter) {
        state.tripFilter = filter.dataset.tripFilter;
        refreshTrips(root);
        return;
      }

      const gallery = event.target.closest("[data-gallery-index]");
      if (gallery) {
        openGallery(root, Number(gallery.dataset.galleryIndex));
        return;
      }

      const visited = event.target.closest("[data-trip-visited]");
      if (visited) {
        Store.toggleTripVisited(visited.dataset.tripVisited);
        refreshTrips(root);
        const trip = Store.state.trips.find((item) => item.id === visited.dataset.tripVisited);
        if (trip && trip.visited) UI.toast(`سجّلنا ${trip.name}. يا رب تبقى رحلة قريبة.`, "success");
        else if (trip) UI.toast(`رجعنا ${trip.name} إلى دفتر الأمنيات.`, "info");
        return;
      }

      const tripHero = event.target.closest("[data-trip-hero]");
      if (tripHero) {
        const trip = Store.state.trips.find((item) => item.id === tripHero.dataset.tripHero);
        if (trip && trip.image) updateHeroImage(root, trip.image);
        return;
      }

      const deleteTrip = event.target.closest("[data-delete-trip]");
      if (deleteTrip) {
        const trip = Store.state.trips.find((item) => item.id === deleteTrip.dataset.deleteTrip);
        if (!trip) return;
        const confirmed = await UI.confirm({
          title: "حذف الوجهة؟",
          message: `ستُحذف «${trip.name}» من دفتر الرحلات.`,
          confirmLabel: "احذفيها"
        });
        if (confirmed) {
          Store.deleteTrip(trip.id);
          refreshTrips(root);
          UI.toast("حُذفت الوجهة من الدفتر.");
        }
      }
    });
  }

  window.MarsaPages.sea = { render, mount, state };
})();
