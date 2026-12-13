/* ============================================================
   Marsa — the memorial corner for the owner's grandmother
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const data = window.MARSA_DATA;
  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  const state = {
    duaIndex: 0
  };

  const FATIHA = [
    "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    "الرَّحْمَٰنِ الرَّحِيمِ",
    "مَالِكِ يَوْمِ الدِّينِ",
    "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ",
    "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ"
  ];

  function candleArt() {
    return `
      <div class="candle-scene memorial-candle" aria-hidden="true">
        <span class="candle-halo"></span>
        <span class="candle-spark candle-spark-one"></span>
        <span class="candle-spark candle-spark-two"></span>
        <div class="candle">
          <span class="candle-flame"></span>
          <span class="candle-wick"></span>
          <span class="candle-wax"><span></span></span>
          <span class="candle-base"></span>
        </div>
      </div>
    `;
  }

  function floralArch() {
    return `
      <svg class="memorial-flowers flowers-left" viewBox="0 0 150 300" fill="none" aria-hidden="true">
        <path d="M112 294c-18-54-44-88-82-113" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".4"/>
        <path d="M55 197c-16-3-30 4-40 19 18 4 32-1 40-19Z" fill="currentColor" opacity=".2"/>
        <path d="M75 220c8-17 21-24 38-21-9 17-21 24-38 21Z" fill="currentColor" opacity=".28"/>
        <path d="M84 153c-13-11-27-12-42-2 12 11 26 12 42 2Z" fill="currentColor" opacity=".22"/>
        <path d="M103 112c9-14 22-18 38-12-10 14-23 18-38 12Z" fill="currentColor" opacity=".18"/>
        <path d="M37 171c-8-11-8-24 1-36 7 12 7 24-1 36Z" fill="currentColor" opacity=".2"/>
        <circle cx="34" cy="211" r="7" fill="currentColor" opacity=".22"/>
        <circle cx="121" cy="89" r="5" fill="currentColor" opacity=".2"/>
      </svg>
      <svg class="memorial-flowers flowers-right" viewBox="0 0 150 300" fill="none" aria-hidden="true">
        <path d="M34 296c24-53 49-91 84-126" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".35"/>
        <path d="M90 194c17 0 29 8 37 24-19 1-31-8-37-24Z" fill="currentColor" opacity=".22"/>
        <path d="M72 219c-10-14-23-19-39-14 11 16 24 20 39 14Z" fill="currentColor" opacity=".2"/>
        <path d="M63 150c12-14 26-17 42-9-11 14-25 17-42 9Z" fill="currentColor" opacity=".2"/>
        <path d="M42 119c-12-7-18-19-15-35 13 8 18 20 15 35Z" fill="currentColor" opacity=".18"/>
        <circle cx="112" cy="161" r="6" fill="currentColor" opacity=".2"/>
        <circle cx="64" cy="78" r="4" fill="currentColor" opacity=".24"/>
      </svg>
    `;
  }

  function heroHTML() {
    const today = Store.candlesToday();
    const total = Store.totalCandles();
    const duas = Store.totalDuas();
    const letters = Store.state.memorial.letters.length;
    return `
      <section class="memorial-hero">
        <span class="memorial-hero-glow"></span>
        <div class="memorial-hero-copy">
          <span class="eyebrow eyebrow-warm">ركن الذكرى • مساحة من القلب</span>
          <h1>${belovedName() ? `${UI.escapeHTML(belovedName())}<br>` : ""}<span class="display">يبقى الحب، ويبقى الدعاء.</span></h1>
          <p class="memorial-lede serif">بعض الناس يرحلون، ويتركون في البيت ضوءًا لا ينطفئ.</p>
          <p class="memorial-intro">هنا نحفظ لها الدعاء، ونرسل لها السلام، ونترك لقلوبنا مساحة تحكي بحرية. لا شيء هنا يحتاج أن يكون مثاليًا، فقط صادقًا.</p>
          <div class="memorial-hero-actions">
            <button class="btn btn-warm btn-lg" type="button" data-fatiha>${UI.icon("book")} اقرئي لها الفاتحة</button>
            <button class="btn btn-ghost btn-lg" type="button" data-light-candle>${UI.icon("flame")} أضيئي شمعة</button>
          </div>
          <div class="memorial-stats" aria-label="ذكريات وعهود">
            <span><strong class="js-candle-today">${UI.toArabicDigits(today)}</strong><small>شمعة اليوم</small></span>
            <span><strong class="js-candle-total">${UI.toArabicDigits(total)}</strong><small>شمعة للذكرى</small></span>
            <span><strong class="js-dua-total">${UI.toArabicDigits(duas)}</strong><small>دعوة أُهديت لها</small></span>
            <span><strong class="js-letter-count">${UI.toArabicDigits(letters)}</strong><small>رسالة في القلب</small></span>
          </div>
        </div>

        <div class="memorial-altar">
          <span class="altar-orbit" aria-hidden="true"></span>
          <div class="memorial-arch">
            <span class="arch-halo"></span>
            ${floralArch()}
            <span class="arch-star star-one">✦</span>
            <span class="arch-star star-two">✧</span>
            <div class="arch-candle">
              ${candleArt()}
            </div>
            <span class="arch-name">مَن تُحبين</span>
          </div>
          <button class="memorial-light-btn" type="button" data-light-candle>
            ${UI.icon("flame")}
            <span>أضيئي لها شمعة</span>
            <small class="js-candle-today">${UI.toArabicDigits(today)} اليوم</small>
          </button>
          <span class="altar-caption">كل شمعة دعوة صغيرة، وكل دعوة أثر يبقى.</span>
        </div>
      </section>
    `;
  }

  function duaFeatureHTML() {
    const dua = data.memorial.duas[state.duaIndex];
    const count = Store.state.memorial.duaCounts[String(state.duaIndex + 1)] || 0;
    return `
      <div class="dua-feature-inner">
        <span class="dua-feature-ornament" aria-hidden="true">۞</span>
        <span class="eyebrow">${UI.escapeHTML(dua.title)}</span>
        <p class="dua-feature-text quran-font">${UI.escapeHTML(dua.text)}</p>
        <span class="dua-feature-source">${UI.escapeHTML(dua.source)}</span>
        <div class="dua-feature-actions">
          <button class="btn btn-warm" type="button" data-dua-say>${UI.icon("heart")} أقولها لها</button>
          <button class="btn btn-ghost" type="button" data-copy-text="${UI.escapeAttr(dua.text)}">${UI.icon("copy")} انسخي الدعاء</button>
        </div>
        <p class="dua-feature-count"><span class="js-dua-feature-count">${UI.toArabicDigits(count)}</span> مرة قيلت بإذن الله</p>
      </div>
    `;
  }

  function duasHTML() {
    return `
      <section class="memorial-section duas-section">
        <div class="memorial-section-head">
          <div>
            <span class="eyebrow eyebrow-warm">صدقة الدعاء</span>
            <h2>دعوات لا تنقطع</h2>
            <p>الدعاء شيء نقدمه لمن نحب، حتى لو لم تصل أيدينا إليه.</p>
          </div>
          <span class="dua-total-chip">${UI.icon("heart")} <span class="js-dua-total">${UI.toArabicDigits(Store.totalDuas())}</span> دعوة</span>
        </div>
        <div class="dua-layout">
          <div class="dua-stage">
            <button class="dua-nav dua-nav-prev" type="button" data-dua-prev aria-label="الدعاء السابق">${UI.icon("chevron-right")}</button>
            <article class="dua-feature" id="dua-feature">${duaFeatureHTML()}</article>
            <button class="dua-nav dua-nav-next" type="button" data-dua-next aria-label="الدعاء التالي">${UI.icon("chevron-left")}</button>
          </div>
          <aside class="remembrance-card">
            <span class="remembrance-mark" aria-hidden="true">✦</span>
            <span class="eyebrow eyebrow-light">أثر لا ينقطع</span>
            <p class="remembrance-hadith quran-font">${UI.escapeHTML(data.memorial.remembranceHadith)}</p>
            <span class="remembrance-source">${UI.escapeHTML(data.memorial.remembranceSource)}</span>
            <div class="remembrance-line"></div>
            <div class="remembrance-actions">
              <button class="btn btn-white btn-sm" type="button" data-fatiha>${UI.icon("book")} الفاتحة لها</button>
              <a class="remembrance-link" href="#/quran" data-open-adhkar="grandma">أذكار لروحها ${UI.icon("arrow-left")}</a>
            </div>
          </aside>
        </div>
        <div class="dua-dots" role="tablist" aria-label="اختيار الدعاء">
          ${data.memorial.duas.map((dua, index) => `<button class="dua-dot ${index === state.duaIndex ? "is-active" : ""}" type="button" role="tab" aria-selected="${index === state.duaIndex}" aria-label="${UI.escapeAttr(dua.title)}" data-dua-to="${index}"></button>`).join("")}
        </div>
      </section>
    `;
  }

  function charityHTML() {
    return `
      <section class="memorial-section charity-section">
        <div class="memorial-section-head">
          <div>
            <span class="eyebrow eyebrow-warm">جميل أن يستمر</span>
            <h2>صدقة عنها، وحبّ يمتد</h2>
            <p>أحيانًا تكون أجمل هدية: عمل صغير نفعله باسمها، ونتركه يمشي في الدنيا.</p>
          </div>
          <span class="charity-note">${UI.icon("leaf")} خطوة صغيرة تكفي</span>
        </div>
        <div class="charity-grid">
          ${data.memorial.charityIdeas.map((idea, index) => `
            <article class="charity-card">
              <span class="charity-number">٠${UI.toArabicDigits(index + 1)}</span>
              <span class="charity-icon">${UI.icon(idea.icon)}</span>
              <h3>${UI.escapeHTML(idea.title)}</h3>
              <p>${UI.escapeHTML(idea.text)}</p>
            </article>
          `).join("")}
        </div>
        <div class="charity-footer">
          <span>${UI.icon("sparkles")}</span>
          <p>ولا تنسي أن تقولي: <strong>اللهم اجعل كل عمل صالح أهديه لها في ميزان حسناتها.</strong></p>
        </div>
      </section>
    `;
  }

  function lettersHTML() {
    const letters = Store.state.memorial.letters;
    if (!letters.length) {
      return UI.emptyState({
        icon: "feather",
        title: "أول رسالة تبدأ من هنا",
        text: "اكتبي ما تريدين قوله لها، حتى لو كانت كلمات صغيرة. هذه المساحة لكِ وحدك."
      });
    }
    return letters.map((letter) => `
      <article class="letter-card" data-letter-card="${UI.escapeAttr(letter.id)}">
        <span class="letter-quote" aria-hidden="true">”</span>
        <p class="letter-excerpt">${UI.escapeHTML(letter.text)}</p>
        <footer class="letter-footer">
          <span>${UI.formatDate(letter.at, { day: "numeric", month: "long", year: "numeric" })} • ${UI.relativeDay(letter.at)}</span>
          <div class="letter-actions">
            <button class="link-arrow" type="button" data-view-letter="${UI.escapeAttr(letter.id)}">اقرئيها كاملة ${UI.icon("arrow-left")}</button>
            <button class="icon-btn icon-btn-sm danger" type="button" data-delete-letter="${UI.escapeAttr(letter.id)}" aria-label="حذف الرسالة">${UI.icon("trash")}</button>
          </div>
        </footer>
      </article>
    `).join("");
  }

  function lettersSectionHTML() {
    const count = Store.state.memorial.letters.length;
    return `
      <section class="memorial-section letters-section">
        <div class="letters-layout">
          <div class="letters-copy">
            <span class="eyebrow eyebrow-warm">صفحة منكِ لها</span>
            <h2>رسائل إلى مَن تُحبين</h2>
            <p>الكلام الذي لم يجد وقته، والحكايات الصغيرة، والسلام الذي تحبين أن يصل. اكتبيه هنا، واحفظيه في مكان لا يضيع.</p>
            <div class="letters-count">${UI.icon("feather")} <span class="js-letter-count">${UI.toArabicDigits(count)}</span> رسالة محفوظة</div>
            <div class="letters-prompt serif">“لا يزال بإمكانك أن تحدّثيها. الله يسمع، والقلب يصل.”</div>
          </div>
          <div class="letters-main">
            <form class="letter-composer" data-letter-form>
              <div class="letter-composer-head">
                <span class="letter-avatar">آ</span>
                <div><strong>إلى مَن تُحبين</strong><small>رسالة خاصة، على جهازك فقط</small></div>
              </div>
              <textarea class="textarea letter-textarea" name="letter" maxlength="1800" required placeholder="اكتبي لها ما تحبين... حكاية، دعاء، أو مجرد: وحشتيني."></textarea>
              <div class="letter-composer-foot">
                <span>${UI.icon("lock")} لا يقرأها أحد غيرك</span>
                <button class="btn btn-warm btn-sm" type="submit">${UI.icon("feather")} احفظي الرسالة</button>
              </div>
            </form>
            <div class="letters-list" id="letters-list">${lettersHTML()}</div>
          </div>
        </div>
      </section>
    `;
  }

  function belovedName() {
    if (!window.MarsaProfile || !window.MarsaProfile.state) return "";
    return String(window.MarsaProfile.state.beloved || "").trim();
  }

  function render() {
    return `
      <div class="page memorial-page page-width">
        ${heroHTML()}
        ${duasHTML()}
        ${charityHTML()}
        ${lettersSectionHTML()}
        <footer class="memorial-footer">
          <span class="memorial-footer-mark display">مَرْسَى</span>
          <p class="quran-font">رَبَّنَا اغْفِرْ لَنَا وَلِوَالِدَيْنَا وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ</p>
          <span>اللهم اجمعنا بها في جنات النعيم.</span>
        </footer>
      </div>
    `;
  }

  function bloomParticles(button) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = button.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    for (let index = 0; index < 7; index += 1) {
      const petal = document.createElement("span");
      petal.className = "memorial-petal";
      petal.style.setProperty("--left", `${originX + (index - 3) * 13}px`);
      petal.style.setProperty("--top", `${originY}px`);
      petal.style.setProperty("--dx", `${(index - 3) * 18}px`);
      petal.style.setProperty("--delay", `${index * 0.07}s`);
      document.body.appendChild(petal);
      setTimeout(() => petal.remove(), 2300);
    }
  }

  function updateCandleCounts(root) {
    const today = Store.candlesToday();
    const total = Store.totalCandles();
    root.querySelectorAll(".js-candle-today").forEach((node) => {
      if (node.tagName === "SMALL") node.textContent = `${UI.toArabicDigits(today)} اليوم`;
      else node.textContent = UI.toArabicDigits(today);
    });
    root.querySelectorAll(".js-candle-total").forEach((node) => {
      node.textContent = UI.toArabicDigits(total);
    });
  }

  function updateDuaTotal(root) {
    const total = Store.totalDuas();
    root.querySelectorAll(".js-dua-total").forEach((node) => {
      node.textContent = UI.toArabicDigits(total);
    });
  }

  function refreshDuaFeature(root) {
    const feature = root.querySelector("#dua-feature");
    const count = Store.state.memorial.duaCounts[String(state.duaIndex + 1)] || 0;
    if (feature) {
      feature.classList.add("is-changing");
      feature.innerHTML = duaFeatureHTML();
      setTimeout(() => feature.classList.remove("is-changing"), 300);
    }
    root.querySelectorAll("[data-dua-to]").forEach((dot) => {
      const active = Number(dot.dataset.duaTo) === state.duaIndex;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", String(active));
    });
    const counter = root.querySelector(".js-dua-feature-count");
    if (counter) counter.textContent = UI.toArabicDigits(count);
    updateDuaTotal(root);
  }

  function refreshLetters(root) {
    const list = root.querySelector("#letters-list");
    if (list) list.innerHTML = lettersHTML();
    const count = Store.state.memorial.letters.length;
    root.querySelectorAll(".js-letter-count").forEach((node) => { node.textContent = UI.toArabicDigits(count); });
  }

  function openLetterView(letter, root) {
    UI.openModal({
      eyebrow: "رسالة إلى مَن تُحبين",
      title: "إلى مَن تُحبين",
      size: "normal",
      body: `
        <div class="letter-view-meta">${UI.formatDate(letter.at, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
        <div class="letter-view-body serif">${UI.escapeHTML(letter.text).replace(/\n/g, "<br>")}</div>
        <div class="modal-actions">
          <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
          <button class="btn btn-danger" type="button" data-letter-view-delete>${UI.icon("trash")} حذف الرسالة</button>
        </div>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-letter-view-delete]").addEventListener("click", async () => {
          const confirmed = await UI.confirm({
            title: "حذف الرسالة؟",
            message: "ستُحذف هذه الرسالة من مساحتك، ولا يمكن استرجاعها.",
            confirmLabel: "احذفيها"
          });
          if (confirmed) {
            Store.deleteLetter(letter.id);
            UI.closeModal();
            refreshLetters(root);
            UI.toast("حُذفت الرسالة.");
          }
        });
      }
    });
  }

  function openFatiha() {
    UI.openModal({
      eyebrow: "هدية من القلب",
      title: "الفاتحة لروح مَن تُحبين",
      size: "normal",
      body: `
        <div class="fatiha-modal">
          <div class="fatiha-ornament" aria-hidden="true">۞</div>
          <p class="fatiha-copy quran-font">
            ${FATIHA.map((line, index) => `<span>${UI.escapeHTML(line)}${index === 0 ? "" : ` <small>${UI.toArabicDigits(index + 1)}</small>`}</span>`).join("")}
          </p>
          <p class="fatiha-note">اقرئيها بترتيل هادئ، واسألي الله أن يجعلها نورًا ورحمة لها.</p>
          <div class="modal-actions">
            <button class="btn btn-warm" type="button" data-listen-fatiha>${UI.icon("volume")} استمعي معي</button>
            <a class="btn btn-ghost" href="#/quran" data-open-surah="1">${UI.icon("book")} اقرئي في المصحف</a>
          </div>
        </div>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-listen-fatiha]").addEventListener("click", () => {
          if (window.MarsaAudio) {
            window.MarsaAudio.playSurah({ number: 1, name: "الفاتحة" }, Store.state.quran.reciter || "alafasy");
            UI.toast("الفاتحة تتلى بهدوء. استمعي وأهدي ثوابها لها.", "info");
          }
        });
      }
    });
  }

  function mount(root) {
    root.addEventListener("click", async (event) => {
      const lightButton = event.target.closest("[data-light-candle]");
      if (lightButton) {
        Store.addCandle();
        updateCandleCounts(root);
        bloomParticles(lightButton);
        const altar = root.querySelector(".memorial-altar");
        if (altar) {
          altar.classList.add("is-glowing");
          setTimeout(() => altar.classList.remove("is-glowing"), 1300);
        }
        UI.toast("أُضيئت شمعة لروح مَن تُحبين. اللهم تقبّل وارحم.", "info");
        return;
      }

      if (event.target.closest("[data-fatiha]")) {
        openFatiha();
        return;
      }

      if (event.target.closest("[data-dua-say]")) {
        Store.incrementDua(state.duaIndex + 1);
        const counter = root.querySelector(".js-dua-feature-count");
        if (counter) counter.textContent = UI.toArabicDigits(Store.state.memorial.duaCounts[String(state.duaIndex + 1)] || 0);
        updateDuaTotal(root);
        const button = root.querySelector("[data-dua-say]");
        if (button) {
          button.classList.add("is-pulsing");
          setTimeout(() => button.classList.remove("is-pulsing"), 550);
        }
        UI.toast("اللهم تقبّل. أُهديت الدعوة لها.", "info");
        return;
      }

      if (event.target.closest("[data-dua-next]")) {
        state.duaIndex = (state.duaIndex + 1) % data.memorial.duas.length;
        refreshDuaFeature(root);
        return;
      }

      if (event.target.closest("[data-dua-prev]")) {
        state.duaIndex = (state.duaIndex - 1 + data.memorial.duas.length) % data.memorial.duas.length;
        refreshDuaFeature(root);
        return;
      }

      const duaDot = event.target.closest("[data-dua-to]");
      if (duaDot) {
        state.duaIndex = Number(duaDot.dataset.duaTo);
        refreshDuaFeature(root);
        return;
      }

      const viewLetter = event.target.closest("[data-view-letter]");
      if (viewLetter) {
        const letter = Store.state.memorial.letters.find((item) => item.id === viewLetter.dataset.viewLetter);
        if (letter) openLetterView(letter, root);
        return;
      }

      const deleteLetter = event.target.closest("[data-delete-letter]");
      if (deleteLetter) {
        const letter = Store.state.memorial.letters.find((item) => item.id === deleteLetter.dataset.deleteLetter);
        if (!letter) return;
        const confirmed = await UI.confirm({
          title: "حذف الرسالة؟",
          message: "ستُحذف هذه الرسالة من مساحتك، ولا يمكن استرجاعها.",
          confirmLabel: "احذفيها"
        });
        if (confirmed) {
          Store.deleteLetter(letter.id);
          refreshLetters(root);
          UI.toast("حُذفت الرسالة.");
        }
        return;
      }

      const letterCard = event.target.closest("[data-letter-card]");
      if (letterCard && !event.target.closest("button")) {
        const letter = Store.state.memorial.letters.find((item) => item.id === letterCard.dataset.letterCard);
        if (letter) openLetterView(letter, root);
      }
    });

    root.addEventListener("submit", (event) => {
      if (!event.target.matches("[data-letter-form]")) return;
      event.preventDefault();
      const form = event.target;
      const text = form.elements.letter.value.trim();
      if (!text) return;
      Store.addLetter(text);
      form.elements.letter.value = "";
      refreshLetters(root);
      UI.toast("حُفظت رسالتك في مساحة القلب.");
    });
  }

  window.MarsaPages.memorial = { render, mount, state };
})();
