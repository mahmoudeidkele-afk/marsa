/* ============================================================
   Marsa — home dashboard
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const data = window.MARSA_DATA;
  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  function ordinalDay(date) {
    return Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  }

  function branchArt() {
    return `
      <svg class="memory-branch" viewBox="0 0 160 260" fill="none" aria-hidden="true">
        <path d="M31 247c24-44 40-91 57-139 11-31 29-54 51-72" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".48"/>
        <path d="M67 155c-17-6-31-1-43 11 18 3 32 0 43-11Z" fill="currentColor" opacity=".18"/>
        <path d="M82 112c-7-17-18-25-34-25 8 17 18 25 34 25Z" fill="currentColor" opacity=".14"/>
        <path d="M108 70c10-14 23-18 37-13-10 14-22 18-37 13Z" fill="currentColor" opacity=".19"/>
        <path d="M53 198c15-5 27 1 36 16-17 1-29-4-36-16Z" fill="currentColor" opacity=".13"/>
        <path d="M92 107c13-7 25-5 34 6-14 5-25 4-34-6Z" fill="currentColor" opacity=".2"/>
        <path d="M123 42c6-12 16-17 28-15-6 12-15 18-28 15Z" fill="currentColor" opacity=".15"/>
      </svg>
    `;
  }

  function candleArt(size) {
    return `
      <div class="candle-scene ${size || ""}" aria-hidden="true">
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

  function homeTaskHTML(task) {
    return `
      <div class="home-task ${task.done ? "is-done" : ""}" data-task-wrap="${UI.escapeAttr(task.id)}">
        <button class="task-check" type="button" role="checkbox" aria-checked="${task.done}" data-home-task="${UI.escapeAttr(task.id)}" aria-label="${task.done ? "إلغاء إنجاز" : "إنجاز"} ${UI.escapeAttr(task.text)}">
          <svg class="icon"><use href="#icon-check"></use></svg>
        </button>
        <div class="home-task-copy">
          <p>${UI.escapeHTML(task.text)}</p>
          <span>${UI.escapeHTML(task.category || "مهمة")}</span>
        </div>
      </div>
    `;
  }

  function taskSummary() {
    const tasks = Store.todayTasks();
    const done = tasks.filter((task) => task.done).length;
    const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    return { tasks, done, total: tasks.length, percent };
  }

  function render() {
    const now = new Date();
    const greeting = UI.getGreeting(now);
    const { tasks, done, total, percent } = taskSummary();
    const next = UI.nextSession(Store.state.sessions);
    const nextLabel = UI.nextSessionLabel(next);
    const nextName = next ? next.session.title : "أضيفي موعدك الأول";
    const nextPlace = next ? `${next.session.place || "بدون مكان"} • ${UI.formatClock(next.session.start)}` : "من جدول ركن التمريض";
    const readCount = Store.state.readSurahs.length;
    const khatma = Store.khatmaPercent();
    const candles = Store.candlesToday();
    const ayah = data.dailyAyahs[ordinalDay(now) % data.dailyAyahs.length];
    const dream = Store.state.trips.find((trip) => !trip.visited) || Store.state.trips[0];
    const quote = data.seaQuotes[ordinalDay(now) % data.seaQuotes.length];
    const featuredVideo = data.videos[0];
    const look = data.fashionLooks[0];
    const hijri = UI.formatHijri(now);
    const dateLabel = UI.formatDate(now, { weekday: "long", day: "numeric", month: "long" });
    const memoryDua = "اللَّهُمَّ اغْفِرْ لَهَا وَارْحَمْهَا، وَاجْعَلْ قَبْرَهَا رَوْضَةً مِنْ رِيَاضِ الْجَنَّةِ";
    const heroImage = Store.state.heroImage || "assets/images/sea-beach.jpg";
    const greetingHTML = `${UI.escapeHTML(greeting.line)} <span class="hero-name" data-profile="owner"></span>`;
    const taskPreview = tasks.slice(0, 4);

    return `
      <div class="page home-page page-width">
        <section class="home-hero">
          <div class="hero-copy">
            <div class="hero-topline">
              <span class="hero-date"><svg class="icon"><use href="#icon-calendar"></use></svg> ${dateLabel}${hijri ? ` • ${hijri}` : ""}</span>
              <span class="hero-location"><svg class="icon"><use href="#icon-waves"></use></svg> مساحة هادئة</span>
            </div>
            <p class="hero-kicker">${UI.escapeHTML(greeting.sub)}</p>
            <h1>${greetingHTML}<br><span>خذي نفسًا من البحر.</span></h1>
            <p class="hero-intro">مساحة صغيرة تشبهك: دراسة بحب، قلب كبير، ولهفة دائمة للبحر. كل تفاصيلك هنا، في مكانك الخاص.</p>
            <div class="hero-actions">
              <a class="btn btn-primary btn-lg" href="#/nursing" data-nursing-tab="tasks">
                <svg class="icon"><use href="#icon-list-check"></use></svg>
                مهام اليوم
              </a>
              <a class="btn btn-ghost btn-lg" href="#/quran" data-open-surah="1">
                <svg class="icon"><use href="#icon-book"></use></svg>
                وردي من القرآن
              </a>
            </div>
            <div class="hero-chips">
              <span class="hero-chip"><svg class="icon"><use href="#icon-heart-pulse"></use></svg> تمريض مكثف</span>
              <span class="hero-chip"><svg class="icon"><use href="#icon-waves"></use></svg> عاشقة البحر</span>
              <span class="hero-chip"><svg class="icon"><use href="#icon-sparkles"></use></svg> قلبها كبير</span>
            </div>
          </div>
          <div class="hero-scene">
            <span class="hero-orbit hero-orbit-one"></span>
            <span class="hero-orbit hero-orbit-two"></span>
            <div class="hero-photo-wrap">
              <div class="hero-photo-frame">
                <img src="${UI.escapeAttr(heroImage)}" alt="مشهد بحر هادئ بألوان دافئة" fetchpriority="high">
                <span class="hero-photo-shade"></span>
                <span class="hero-photo-caption"><span>مَرْسَى</span>مكان يشبه قلبك</span>
              </div>
            </div>
            <div class="hero-float hero-float-nursing">
              <span class="hero-float-icon"><svg class="icon"><use href="#icon-stethoscope"></use></svg></span>
              <span><strong>طالبة تمريض</strong><small>مكثف • سنة دراسية مليانة</small></span>
            </div>
            <div class="hero-float hero-float-sea">
              <svg class="icon"><use href="#icon-waves"></use></svg>
              <span>أحب البحر</span>
            </div>
            <span class="hero-stamp">آ</span>
          </div>
        </section>

        <section class="practical-strip" aria-label="أدوات عملية سريعة">
          <button class="practical-btn" type="button" data-open-focus>
            <svg class="icon"><use href="#icon-clock"></use></svg>
            <span>مؤقت التركيز<small>٢٥ دقيقة دراسة بهدوء</small></span>
          </button>
          <button class="practical-btn" type="button" data-quicknote>
            <svg class="icon"><use href="#icon-note"></use></svg>
            <span>ملاحظة سريعة<small>اكتبي فكرة قبل ما تنساها</small></span>
          </button>
          <a class="practical-btn practical-btn-life" href="#/life">
            <svg class="icon"><use href="#icon-shirt"></use></svg>
            <span>حياتي ويومي<small>إطلالاتك، منبهك، مشترياتك</small></span>
          </a>
          <button class="practical-btn practical-btn-alert" type="button" data-emergency-open>
            <svg class="icon"><use href="#icon-first-aid"></use></svg>
            <span>طوارئ<small>أرقام وخطوات بسرعة</small></span>
          </button>
          <button class="practical-btn" type="button" data-backup>
            <svg class="icon"><use href="#icon-bookmark"></use></svg>
            <span>احفظي بياناتك<small>نسخة احتياطية على جهازك</small></span>
          </button>
          <a class="practical-btn" href="#/today">
            <svg class="icon"><use href="#icon-calendar"></use></svg>
            <span>اليوم والتقويم<small>مواعيدك وتذكيراتك</small></span>
          </a>
        </section>

        <section class="home-stats" aria-label="ملخص يومك">
          <a class="home-stat reveal" href="#/nursing" data-nursing-tab="tasks">
            <span class="home-stat-icon stat-icon-teal"><svg class="icon"><use href="#icon-list-check"></use></svg></span>
            <span class="home-stat-copy">
              <small>مهام اليوم</small>
              <strong class="js-task-stat">${done} من ${total}</strong>
              <span>${total ? (done === total ? "خلصتِ كل المهام، خذي راحتك" : "خطوة صغيرة وتبقى أقل") : "أضيفي أول مهمة بهدوء"}</span>
            </span>
            <span class="mini-progress"><span style="width:${percent}%"></span></span>
          </a>
          <a class="home-stat reveal" data-delay="1" href="#/nursing" data-nursing-tab="schedule">
            <span class="home-stat-icon stat-icon-sand"><svg class="icon"><use href="#icon-calendar"></use></svg></span>
            <span class="home-stat-copy">
              <small>المحاضرة القادمة</small>
              <strong>${UI.escapeHTML(nextName)}</strong>
              <span>${UI.escapeHTML(nextLabel)} • ${UI.escapeHTML(nextPlace)}</span>
            </span>
            <svg class="icon home-stat-arrow"><use href="#icon-chevron-left"></use></svg>
          </a>
          <a class="home-stat reveal" data-delay="2" href="#/quran">
            <span class="home-stat-icon stat-icon-coral"><svg class="icon"><use href="#icon-book"></use></svg></span>
            <span class="home-stat-copy">
              <small>ختمتي</small>
              <strong>${khatma}% من المصحف</strong>
              <span>${readCount ? `قرأتِ ${readCount} من ١١٤ سورة` : "ابدئي بأي سورة تشائين"}</span>
            </span>
            <span class="home-stat-ring ring" style="--value:${khatma}; --size:43px; --ring-width:4px"><span>${khatma}</span></span>
          </a>
          <a class="home-stat reveal" data-delay="3" href="#/memorial">
            <span class="home-stat-icon stat-icon-rose"><svg class="icon"><use href="#icon-flame"></use></svg></span>
            <span class="home-stat-copy">
              <small>لمَن تُحبين</small>
              <strong><span class="js-candle-count">${candles}</span> شموع اليوم</strong>
              <span>دعوة صغيرة، وأثر كبير في القلب</span>
            </span>
            <svg class="icon home-stat-arrow"><use href="#icon-chevron-left"></use></svg>
          </a>
        </section>

        ${window.MarsaPages && window.MarsaPages.today ? window.MarsaPages.today.renderHomePulse() : ""}

        <div class="home-bento">
          <article class="card card-pad home-plan reveal">
            <div class="card-heading">
              <div>
                <span class="eyebrow">بداية مرتبة</span>
                <h2>خطة اليوم</h2>
                <p>اختاري القليل، وأنجزيه بهدوء.</p>
              </div>
              <a class="section-link" href="#/nursing" data-nursing-tab="tasks">كل المهام <svg class="icon"><use href="#icon-arrow-left"></use></svg></a>
            </div>
            <div class="plan-main">
              <div class="plan-ring-wrap">
                <div class="plan-ring ring js-home-ring" style="--value:${percent}; --size:86px; --ring-width:7px">
                  <span class="js-home-task-percent">${percent}%</span>
                </div>
                <p class="js-home-task-summary">${total ? `أنجزتِ ${done} من ${total}` : "ابدئي صفحة اليوم"}</p>
              </div>
              <div class="plan-tasks">
                ${taskPreview.length
                  ? taskPreview.map(homeTaskHTML).join("")
                  : `<p class="inline-empty"><svg class="icon"><use href="#icon-sparkles"></use></svg> لا مهام بعد. اكتبي أول شيء يشغل بالك.</p>`}
              </div>
            </div>
            <form class="home-quick-add" data-home-task-form>
              <input class="input" name="task" type="text" maxlength="120" placeholder="إيه أول حاجة تحبي تخلصيها؟" aria-label="إضافة مهمة لليوم" required>
              <button class="btn btn-soft btn-sm" type="submit" aria-label="إضافة المهمة">
                <svg class="icon"><use href="#icon-plus"></use></svg>
                أضيفي
              </button>
            </form>
          </article>

          <article class="faith-card reveal" data-delay="1">
            <span class="faith-glow"></span>
            <span class="faith-star faith-star-one">✦</span>
            <span class="faith-star faith-star-two">✧</span>
            <div class="faith-top">
              <span class="eyebrow eyebrow-light">آية اليوم</span>
              <span class="faith-book"><svg class="icon"><use href="#icon-book"></use></svg></span>
            </div>
            <p class="faith-ayah quran-font">${UI.escapeHTML(ayah.text)}</p>
            <div class="faith-source">${UI.escapeHTML(ayah.reference)}</div>
            <div class="faith-divider"></div>
            <p class="faith-gentle">اقرئيها بقلب هادئ، واتركي المعنى يسكن فيكِ.</p>
            <div class="faith-actions">
              <a class="btn btn-white btn-sm" href="#/quran" data-open-surah="${ayah.surah}" data-open-ayah="${ayah.ayah}">افتحي وردك <svg class="icon"><use href="#icon-arrow-left"></use></svg></a>
              <a class="faith-adhkar" href="#/quran" data-open-adhkar="morning"><svg class="icon"><use href="#icon-sunrise"></use></svg> أذكار الصباح</a>
            </div>
          </article>

          <article class="memory-card reveal">
            ${branchArt()}
            <div class="memory-copy">
              <span class="eyebrow eyebrow-warm">ركن الذكرى</span>
              <h2>لمَن تُحبين</h2>
              <p class="memory-dua serif">${memoryDua}</p>
              <div class="memory-meta">
                <span><svg class="icon"><use href="#icon-flame"></use></svg> <strong class="js-candle-count">${candles}</strong> شموع اليوم</span>
                <span><svg class="icon"><use href="#icon-heart"></use></svg> دعوة لا تنقطع</span>
              </div>
              <div class="memory-actions">
                <a class="btn btn-warm btn-sm" href="#/memorial">ادخلي ركنها <svg class="icon"><use href="#icon-arrow-left"></use></svg></a>
                <button class="memory-light" type="button" data-home-candle><svg class="icon"><use href="#icon-flame"></use></svg> أضيئي شمعة</button>
              </div>
            </div>
            <div class="memory-art">
              ${candleArt()}
              <span class="memory-art-caption">في قلبي دائمًا</span>
            </div>
          </article>

          <a class="sea-mini reveal" data-delay="1" href="#/sea">
            <img src="${UI.escapeAttr(dream && dream.image ? dream.image : "assets/images/sea-palms.jpg")}" alt="${UI.escapeAttr(dream ? `${dream.name} — ${dream.country}` : "شاطئ هادئ")}" loading="lazy">
            <span class="sea-mini-overlay"></span>
            <span class="sea-mini-content">
              <span class="eyebrow eyebrow-light">نافذة على البحر</span>
              <span class="sea-mini-quote serif">${UI.escapeHTML(quote)}</span>
              <span class="sea-mini-dream"><svg class="icon"><use href="#icon-map-pin"></use></svg> الحلم القادم: ${UI.escapeHTML(dream ? `${dream.name}، ${dream.country}` : "وجهة لم تُكتشف بعد")}</span>
              <span class="sea-mini-link">إلى البحر والسفر <svg class="icon"><use href="#icon-arrow-left"></use></svg></span>
            </span>
          </a>

          <article class="study-mini card reveal">
            <span class="ecg-line" aria-hidden="true">
              <svg viewBox="0 0 320 70" fill="none" preserveAspectRatio="none"><path d="M0 38h54l10-20 14 42 17-55 16 43 10-10h55l8-14 10 27 12-35 14 35 9-13h71" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
            <div class="card-heading">
              <div>
                <span class="eyebrow">ركن التمريض</span>
                <h2>دراستك.. بخطوات هادئة</h2>
              </div>
              <span class="study-heart"><svg class="icon"><use href="#icon-heart-pulse"></use></svg></span>
            </div>
            <div class="study-next">
              <span class="study-next-icon"><svg class="icon"><use href="#icon-calendar"></use></svg></span>
              <div><small>القادم في جدولك</small><strong>${UI.escapeHTML(nextName)}</strong><span>${UI.escapeHTML(nextLabel)}${next && next.session.place ? ` • ${UI.escapeHTML(next.session.place)}` : ""}</span></div>
            </div>
            <a class="study-video" href="#/nursing" data-nursing-tab="library">
              <span class="study-play"><svg class="icon"><use href="#icon-play"></use></svg></span>
              <span><small>فيديو مقترح</small><strong>${UI.escapeHTML(featuredVideo.title)}</strong><span>${featuredVideo.duration} • ${UI.escapeHTML(featuredVideo.channel)}</span></span>
              <svg class="icon study-arrow"><use href="#icon-chevron-left"></use></svg>
            </a>
            <div class="study-actions">
              <a class="btn btn-primary btn-sm" href="#/nursing">مكتبة التمريض</a>
              <a class="link-arrow" href="#/nursing" data-nursing-tab="notes">ملاحظاتي <svg class="icon"><use href="#icon-arrow-left"></use></svg></a>
            </div>
          </article>

          <a class="fashion-mini reveal" data-delay="1" href="#/fashion">
            <img src="${UI.escapeAttr(look.image)}" alt="${UI.escapeAttr(look.alt)}" loading="lazy">
            <span class="fashion-mini-shade"></span>
            <span class="fashion-mini-spark">✦</span>
            <span class="fashion-mini-copy">
              <span class="eyebrow eyebrow-light">لمسة اليوم</span>
              <strong class="serif">${UI.escapeHTML(data.fashionQuotes[ordinalDay(now) % data.fashionQuotes.length])}</strong>
              <span>إطلالات هادئة تشبهك</span>
              <span class="fashion-mini-link">اكتشفي عالم الموضة <svg class="icon"><use href="#icon-arrow-left"></use></svg></span>
            </span>
          </a>
        </div>

        <section class="home-discovery reveal" aria-labelledby="home-discovery-title">
          <div class="home-discovery-head">
            <div>
              <span class="eyebrow">جديد في مَرْسَى</span>
              <h2 id="home-discovery-title">مساحات صغيرة لحياتك</h2>
            </div>
            <p>من العافية والميزانية إلى الأمان والترتيب… كل ما يشغل قلبك صار أقرب.</p>
          </div>
          <div class="home-discovery-grid">
            <a class="home-discovery-card" href="#/spaces?tab=wellbeing">
              <span class="home-discovery-icon"><svg class="icon"><use href="#icon-leaf"></use></svg></span>
              <strong>عافية</strong>
              <span>دورة، ماء، عناية، وتنفّس</span>
            </a>
            <a class="home-discovery-card" href="#/spaces?tab=budget">
              <span class="home-discovery-icon"><svg class="icon"><use href="#icon-wallet"></use></svg></span>
              <strong>ميزانية</strong>
              <span>مصروف بهدوء وجرة ادخار</span>
            </a>
            <a class="home-discovery-card" href="#/spaces?tab=safety">
              <span class="home-discovery-icon"><svg class="icon"><use href="#icon-shield"></use></svg></span>
              <strong>أمان</strong>
              <span>SOS، مكالمة وهمية، وخصوصية</span>
            </a>
            <a class="home-discovery-card" href="#/spaces?tab=rhythm">
              <span class="home-discovery-icon"><svg class="icon"><use href="#icon-list-check"></use></svg></span>
              <strong>ترتيب</strong>
              <span>عادات، مهام، وتذكيرات</span>
            </a>
            <a class="home-discovery-card" href="#/spaces?tab=vault">
              <span class="home-discovery-icon"><svg class="icon"><use href="#icon-archive"></use></svg></span>
              <strong>خزانة</strong>
              <span>دفتر، كبسولات وقت، وكتب</span>
            </a>
          </div>
          <a class="home-discovery-more" href="#/spaces">كل المساحات <svg class="icon"><use href="#icon-arrow-left"></use></svg></a>
        </section>

        <footer class="home-footer">
          <span class="home-footer-brand display">مَرْسَى</span>
          <p>مساحة صغيرة صنعت بحب — كل تفاصيلك الصغيرة تستحق مكانًا جميلًا.</p>
          <span>${hijri ? UI.escapeHTML(hijri) : ""}</span>
        </footer>
      </div>
    `;
  }

  function refreshTaskSummary(root) {
    const tasks = Store.todayTasks();
    const done = tasks.filter((task) => task.done).length;
    const total = tasks.length;
    const percent = total ? Math.round((done / total) * 100) : 0;

    root.querySelectorAll(".js-task-stat").forEach((node) => {
      node.textContent = `${done} من ${total}`;
    });
    root.querySelectorAll(".js-home-task-percent").forEach((node) => {
      node.textContent = `${percent}%`;
    });
    const ring = root.querySelector(".js-home-ring");
    if (ring) ring.style.setProperty("--value", percent);
    const summary = root.querySelector(".js-home-task-summary");
    if (summary) summary.textContent = total ? `أنجزتِ ${done} من ${total}` : "ابدئي صفحة اليوم";
  }

  function updateCandleUI(root) {
    const candles = Store.candlesToday();
    root.querySelectorAll(".js-candle-count").forEach((node) => {
      node.textContent = candles;
    });
  }

  function mount(root) {
    root.addEventListener("click", (event) => {
      const taskButton = event.target.closest("[data-home-task]");
      if (taskButton) {
        const id = taskButton.dataset.homeTask;
        Store.toggleTask(id);
        const task = Store.todayTasks().find((item) => item.id === id);
        if (task) {
          const wrap = taskButton.closest("[data-task-wrap]");
          if (wrap) wrap.classList.toggle("is-done", task.done);
          taskButton.setAttribute("aria-checked", String(task.done));
        }
        refreshTaskSummary(root);
        const taskStat = root.querySelector(".home-stat .home-stat-copy span:last-child");
        if (taskStat) {
          const { done, total } = taskSummary();
          taskStat.textContent = total ? (done === total ? "خلصتِ كل المهام، خذي راحتك" : "خطوة صغيرة وتبقى أقل") : "أضيفي أول مهمة بهدوء";
        }
        document.dispatchEvent(new CustomEvent("marsa:taskschange"));
        return;
      }

      const candleButton = event.target.closest("[data-home-candle]");
      if (candleButton) {
        Store.addCandle();
        updateCandleUI(root);
        candleButton.classList.add("is-pulsing");
        setTimeout(() => candleButton.classList.remove("is-pulsing"), 500);
        window.MarsaUI.toast("أُضيئت شمعة حب، ودعوة صغيرة من القلب.", "info");
      }
    });

    const form = root.querySelector("[data-home-task-form]");
    if (form) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const input = form.elements.task;
        const text = input.value.trim();
        if (!text) return;
        Store.addTask(text, "دراسة");
        window.MarsaUI.toast("أضيفت المهمة إلى يومك.");
        window.MarsaApp.refresh();
      });
    }
  }

  window.MarsaPages.home = { render, mount };
})();
