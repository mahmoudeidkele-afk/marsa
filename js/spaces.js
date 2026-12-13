/* ============================================================
   Marsa — new spaces hub
   Memories & literature, fresh ideas, AI, and the shell for
   wellbeing, money, safety and everyday rhythm.
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;
  const Data = window.MARSA_LIFE_DATA;
  const AI = window.MarsaAI;
  const Security = window.MarsaSecurity;

  const TABS = [
    { id: "vault", label: "خزانة", full: "الذكريات والأدب", icon: "archive" },
    { id: "ideas", label: "أفكار", full: "أفكار واستكشاف", icon: "compass" },
    { id: "wellbeing", label: "عافية", full: "الصحة والاهتمام", icon: "leaf" },
    { id: "budget", label: "ميزانية", full: "المصروفات والادخار", icon: "wallet" },
    { id: "safety", label: "أمان", full: "الأمان والخصوصية", icon: "shield" },
    { id: "rhythm", label: "ترتيب", full: "الإنتاجية والحياة", icon: "list-check" },
    { id: "ai", label: "ذكاء", full: "مساعد مَرْسَى", icon: "sparkles" }
  ];

  const state = {
    tab: "vault",
    visit: 0,
    mediaFilter: "all"
  };

  const freshCache = new Map();
  let journalAudio = null;
  let journalAudioUrl = null;
  let journalAudioId = null;

  function escapeHTML(value) {
    return UI.escapeHTML(value);
  }

  function escapeAttr(value) {
    return UI.escapeAttr(value);
  }

  function normalize(value) {
    return UI.normalizeArabic(String(value || ""));
  }

  function dateLabel(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHTML(String(value));
    return UI.formatDate(date, { day: "numeric", month: "long", year: "numeric" });
  }

  function dateTimeLabel(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHTML(String(value));
    return `${UI.formatDate(date, { day: "numeric", month: "long", year: "numeric" })} • ${UI.formatTime(date, { hour: "2-digit", minute: "2-digit" })}`;
  }

  function daysFromNow(value) {
    const target = new Date(value);
    target.setHours(23, 59, 59, 999);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.ceil((target - now) / 86400000);
  }

  function pickFresh(cacheKey, kind, pool, count, force) {
    if (!force && freshCache.has(cacheKey)) return freshCache.get(cacheKey);
    const seen = new Set(Store.seen(kind));
    const freshPool = pool.filter((item) => item && item.id && !seen.has(item.id));
    const shuffled = (freshPool.length ? freshPool : pool.slice()).slice();
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    let picks = shuffled.slice(0, count);
    if (picks.length < count) {
      const rest = pool.filter((item) => !picks.some((pick) => pick.id === item.id));
      for (let i = rest.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      picks = picks.concat(rest.slice(0, count - picks.length));
    }
    Store.recordSeen(kind, picks.map((item) => item.id), 70);
    freshCache.set(cacheKey, picks);
    return picks;
  }

  function clearFresh(prefix) {
    Array.from(freshCache.keys()).forEach((key) => {
      if (!prefix || key.indexOf(prefix) === 0) freshCache.delete(key);
    });
  }

  function tabFromHash() {
    const query = (location.hash.split("?")[1] || "").trim();
    if (!query) return "";
    try {
      const tab = new URLSearchParams(query).get("tab");
      return TABS.some((item) => item.id === tab) ? tab : "";
    } catch (error) {
      return "";
    }
  }

  function setTabInHash(tab) {
    if (location.hash.startsWith("#/spaces")) {
      try {
        history.replaceState(null, "", `#/spaces?tab=${encodeURIComponent(tab)}`);
      } catch (error) {
        /* noop */
      }
    }
  }

  function dailyQuote() {
    return Data.literatureQuotes[UI.dailyIndex(Data.literatureQuotes.length)];
  }

  function todayLabel() {
    return UI.formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" });
  }

  function tabPanel(id) {
    const map = {
      vault: { render: renderVault, bind: bindVault },
      ideas: { render: renderIdeas, bind: bindIdeas },
      wellbeing: window.MarsaWellbeing,
      budget: window.MarsaFinance,
      safety: window.MarsaSafetyPanel,
      rhythm: window.MarsaProductivity,
      ai: { render: renderAI, bind: bindAI }
    };
    return map[id] || map.vault;
  }

  function context(options) {
    return Object.assign({
      tab: state.tab,
      visit: state.visit,
      refresh: refreshPanel,
      openTab,
      openAssistant,
      openSettings,
      openAbout,
      pickFresh,
      clearFresh,
      escapeHTML,
      escapeAttr,
      dateLabel,
      dateTimeLabel,
      daysFromNow,
      AI,
      UI,
      Store,
      Data,
      Security
    }, options || {});
  }

  function cleanupTransientAudio() {
    resetJournalAudio();
    if (window.MarsaWellbeing) window.MarsaWellbeing.stopAmbient(false);
  }

  function openTab(tab) {
    if (!TABS.some((item) => item.id === tab)) return;
    if (state.tab !== tab) cleanupTransientAudio();
    state.tab = tab;
    state.visit += 1;
    freshCache.clear();
    setTabInHash(tab);
    const body = document.getElementById("spaces-panel");
    if (body) {
      const panel = tabPanel(tab);
      body.innerHTML = panel.render(context());
      body.dataset.panel = tab;
      if (typeof panel.bind === "function") panel.bind(body, context());
    }
    document.querySelectorAll("[data-spaces-tab]").forEach((button) => {
      const active = button.dataset.spacesTab === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      if (active) button.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    });
  }

  function refreshPanel() {
    const body = document.getElementById("spaces-panel");
    if (!body) return;
    const tab = body.dataset.panel || state.tab;
    const panel = tabPanel(tab);
    body.innerHTML = panel.render(context());
    if (typeof panel.bind === "function") panel.bind(body, context());
  }

  function openAssistant() {
    AI.openAssistant();
  }

  function openSettings() {
    AI.openSettings();
  }

  function openAbout() {
    UI.openModal({
      eyebrow: "همسة صغيرة",
      title: "عن مَرْسَى",
      size: "small",
      body: `
        <div class="about-marsa">
          <span class="about-mark">${UI.icon("anchor")}</span>
          <p>مَرْسَى مساحة شخصية صغيرة، صُنعت لتكون مكانًا هادئًا بين الدراسة والحياة.</p>
          <p class="about-dedication">أُهدي بحب إلى كل مَن يحتاج مساحة هادئة</p>
          <blockquote>«إذا تقطعت سبل الوصال بيني وبينك، وصرنا كما كنا غرباء... هتعملي إيه يا أستاذة؟»</blockquote>
          <p class="about-fine">كل شيء هنا يُحفظ على هذا الجهاز، إلا ما ترسلينه بنفسك إلى مساعد AI.</p>
        </div>
      `
    });
  }

  /* ============================================================
     VAULT PANEL
     ============================================================ */

  function vaultJournalCard(entry) {
    const audio = entry.audioId
      ? `<button class="journal-audio-btn ${journalAudioId === entry.audioId ? "is-playing" : ""}" type="button" data-vault-play="${escapeAttr(entry.audioId)}" data-entry="${escapeAttr(entry.id)}" aria-label="تشغيل التسجيل الصوتي">${UI.icon(journalAudioId === entry.audioId ? "pause" : "mic")}</button>`
      : "";
    const body = entry.body
      ? `<p>${escapeHTML(entry.body.length > 250 ? `${entry.body.slice(0, 250)}…` : entry.body)}</p>`
      : `<p class="journal-audio-only">تدوينة صوتية صغيرة.</p>`;
    return `
      <article class="journal-card">
        <div class="journal-card-top">
          <div>
            <span class="journal-mood">${escapeHTML(entry.mood || "هادئ")}</span>
            <h4>${escapeHTML(entry.title || "صفحة بلا عنوان")}</h4>
          </div>
          <time>${dateLabel(entry.createdAt)}</time>
        </div>
        ${body}
        <div class="journal-card-foot">
          <span class="journal-small-meta">${entry.audioDuration ? `${Math.round(entry.audioDuration)} ثانية صوت` : "دوّنت في هدوء"}</span>
          <div class="journal-actions">
            ${audio}
            <button class="icon-btn icon-btn-sm" type="button" data-vault-edit-journal="${escapeAttr(entry.id)}" aria-label="تعديل التدوينة">${UI.icon("edit")}</button>
            <button class="icon-btn icon-btn-sm danger" type="button" data-vault-delete-journal="${escapeAttr(entry.id)}" aria-label="حذف التدوينة">${UI.icon("trash")}</button>
          </div>
        </div>
      </article>
    `;
  }

  function vaultCapsuleCard(capsule) {
    const open = Store.capsuleIsOpen(capsule);
    const days = daysFromNow(capsule.openAt);
    return `
      <article class="capsule-card ${open ? "is-open" : "is-sealed"}">
        <div class="capsule-ribbon">${open ? "وصلت" : `مقفلة • ${UI.toArabicDigits(Math.max(days, 0))} يوم`}</div>
        <span class="capsule-icon">${UI.icon(open ? "unlock" : "lock")}</span>
        <h4>${escapeHTML(capsule.title || "إلى نفسي")}</h4>
        <p class="capsule-date">تُفتح في ${dateLabel(capsule.openAt)}</p>
        ${open ? `<p class="capsule-body">${escapeHTML(capsule.body)}</p>` : `<p class="capsule-hint">الرسالة مختومة حتى يحين موعدها. لا تستعجلي الحكاية.</p>`}
        <div class="capsule-foot">
          <small>كُتبت ${dateLabel(capsule.createdAt)}</small>
          <button class="icon-btn icon-btn-sm danger" type="button" data-vault-delete-capsule="${escapeAttr(capsule.id)}" aria-label="حذف الرسالة">${UI.icon("trash")}</button>
        </div>
      </article>
    `;
  }

  function mediaCard(item) {
    const typeIcon = item.type === "movie" ? "film" : "book";
    const stars = item.rating
      ? `<span class="media-stars" aria-label="التقييم ${item.rating} من ٥">${Array.from({ length: 5 }, (_, index) => `<span class="${index < item.rating ? "is-on" : ""}">★</span>`).join("")}</span>`
      : `<span class="media-stars is-empty">لم تُقيّمي</span>`;
    const statusOptions = [
      { id: "want", label: "أريد" },
      { id: "current", label: "الآن" },
      { id: "done", label: "أنهيت" }
    ];
    return `
      <article class="media-card media-${escapeAttr(item.type)}">
        <span class="media-icon">${UI.icon(typeIcon)}</span>
        <div class="media-copy">
          <h4>${escapeHTML(item.title)}</h4>
          <div class="media-meta">${stars}<span>${escapeHTML(item.note || (item.type === "movie" ? "فيلم" : "كتاب"))}</span></div>
        </div>
        <div class="media-actions">
          <select class="input select select-mini" data-media-status="${escapeAttr(item.id)}" aria-label="حالة ${escapeAttr(item.title)}">
            ${statusOptions.map((option) => `<option value="${option.id}" ${item.status === option.id ? "selected" : ""}>${option.label}</option>`).join("")}
          </select>
          <button class="icon-btn icon-btn-sm" type="button" data-vault-edit-media="${escapeAttr(item.id)}" aria-label="تعديل">${UI.icon("edit")}</button>
          <button class="icon-btn icon-btn-sm danger" type="button" data-vault-delete-media="${escapeAttr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
        </div>
      </article>
    `;
  }

  function renderVault(ctx) {
    const quote = pickFresh("vault-quote", "quotes", Data.literatureQuotes, 1)[0];
    const poems = pickFresh("vault-poetry", "poetry", Data.poetry, 3);
    const journal = Store.state.journal.slice(0, 4);
    const capsules = Store.state.capsules.slice(0, 3);
    const media = Store.state.media.filter((item) => state.mediaFilter === "all" || item.type === state.mediaFilter).slice(0, 6);
    const stats = [
      { label: "تدوينة", value: Store.state.journal.length, icon: "feather" },
      { label: "رسالة للمستقبل", value: Store.state.capsules.length, icon: "lock" },
      { label: "كتاب/فيلم", value: Store.state.media.length, icon: "book" }
    ];

    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-teal">خزانة الذكريات والأدب</span>
          <h2>هنا تبقى الحكايات.</h2>
          <p>دفتر خاص، رسائل تُفتح في وقتها، وأدب يلازمك. لا شيء هنا يُشارك تلقائيًا.</p>
        </div>
        <button class="btn btn-primary" type="button" data-vault-journal>${UI.icon("feather")} صفحة جديدة</button>
      </div>

      <div class="vault-daily-grid">
        <article class="daily-quote-card reveal">
          <span class="daily-quote-mark">${UI.icon("quote")}</span>
          <span class="eyebrow eyebrow-light">اقتباس يمرّ اليوم</span>
          <blockquote>${escapeHTML(quote.text)}</blockquote>
          <footer>${escapeHTML(quote.author)} <span>• ${escapeHTML(quote.source)}</span></footer>
          <button class="daily-reroll" type="button" data-vault-reroll="quote">${UI.icon("rotate")} اقتباس آخر</button>
        </article>
        <div class="vault-stat-column">
          ${stats.map((stat) => `
            <article class="vault-stat-card reveal">
              <span class="vault-stat-icon">${UI.icon(stat.icon)}</span>
              <strong>${UI.toArabicDigits(stat.value)}</strong>
              <small>${escapeHTML(stat.label)}</small>
            </article>
          `).join("")}
          <article class="vault-small-note reveal">
            ${UI.icon("lock")}
            <p>هذه الخزانة محلية. يمكنك قفل مَرْسَى كاملة من تبويب «أمان».</p>
          </article>
        </div>
      </div>

      <section class="life-section vault-journal-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-warm">دفترك</span>
            <h3>صفحات لا تحتاج أن تكون مثالية</h3>
          </div>
          <button class="btn btn-soft btn-sm" type="button" data-vault-journal>${UI.icon("plus")} أضيفي</button>
        </div>
        ${journal.length ? `<div class="journal-grid">${journal.map(vaultJournalCard).join("")}</div>` : UI.emptyState({
          icon: "feather",
          title: "الدفتر ما زال أبيض",
          text: "اكتبي جملة واحدة، أو سجّلي صوتك. الصفحة الأولى لا تحتاج مناسبة.",
          action: `<button class="btn btn-primary btn-sm" type="button" data-vault-journal>افتحي صفحة</button>`
        })}
      </section>

      <section class="life-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-teal">إلى وقت لاحق</span>
            <h3>كبسولات زمن</h3>
            <p>رسالة لا تُفتح قبل موعدها، مثل زجاجة صغيرة تتركها الموجة.</p>
          </div>
          <button class="btn btn-soft btn-sm" type="button" data-vault-capsule>${UI.icon("lock")} رسالة للمستقبل</button>
        </div>
        ${capsules.length ? `<div class="capsule-grid">${capsules.map(vaultCapsuleCard).join("")}</div>` : UI.emptyState({
          icon: "lock",
          title: "لا توجد رسائل مختومة",
          text: "اكتبي لنفسك بعد شهر أو سنة. الوقت سيفتحها في موعدها.",
          action: `<button class="btn btn-primary btn-sm" type="button" data-vault-capsule>اكتبي رسالة</button>`
        })}
      </section>

      <section class="life-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-warm">صفحات وروايات</span>
            <h3>ما تقرأينه وتشاهدينه</h3>
          </div>
          <div class="life-head-actions">
            <div class="filter-row filter-row-sm">
              ${[["all", "الكل"], ["book", "كتب"], ["movie", "أفلام"]].map(([id, label]) => `<button class="filter-btn ${state.mediaFilter === id ? "is-active" : ""}" type="button" data-vault-media-filter="${id}">${label}</button>`).join("")}
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-vault-media>${UI.icon("plus")} إضافة</button>
          </div>
        </div>
        ${media.length ? `<div class="media-list">${media.map(mediaCard).join("")}</div>` : UI.emptyState({
          icon: "book",
          title: "الرف فارغ الآن",
          text: "أضيفي كتابًا تقرأينه أو فيلمًا يؤجل النوم قليلًا.",
          action: `<button class="btn btn-primary btn-sm" type="button" data-vault-media>أضيفي إلى الرف</button>`
        })}
      </section>

      <section class="life-section poetry-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-rose">مختارات أدبية</span>
            <h3>بيت شعر لهذا المساء</h3>
            <p>ثلاثة أبيات مختارة بعناية، تتغير في كل زيارة.</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-vault-reroll="poetry">${UI.icon("rotate")} أبيات أخرى</button>
        </div>
        <div class="poetry-grid">
          ${poems.map((poem) => `
            <article class="poetry-card">
              <span class="poem-index">${escapeHTML(poem.poet)}</span>
              <h4>${escapeHTML(poem.title)}</h4>
              <div class="poem-lines">${poem.lines.map((line) => `<p>${escapeHTML(line)}</p>`).join("")}</div>
              <p class="poem-note">${escapeHTML(poem.note)}</p>
            </article>
          `).join("")}
        </div>
      </section>

      <div class="spaces-inline-foot">
        <span>${UI.icon("heart")} الذكريات لا تُقاس بعددها، بل بدفء ما بقي منها.</span>
        <button class="text-link" type="button" data-open-about>عن مَرْسَى</button>
      </div>
    `;
  }

  function openJournalEditor(entry) {
    let stream = null;
    let recorder = null;
    let chunks = [];
    let pendingBlob = null;
    let previewUrl = null;
    let timer = null;
    let seconds = 0;
    let recording = false;
    let saved = false;

    const existingAudio = Boolean(entry && entry.audioId);
    const body = `
      <form class="life-form journal-form" data-journal-form>
        <label class="field">
          <span>عنوان صغير</span>
          <input class="input" name="title" maxlength="100" value="${entry ? escapeAttr(entry.title) : ""}" placeholder="ماذا تسمين هذه الصفحة؟">
        </label>
        <label class="field">
          <span>اكتبي كما تشائين</span>
          <textarea class="input textarea" name="body" rows="8" placeholder="لا أحد يقرأ هذه الصفحة إلا أنتِ.">${entry ? escapeHTML(entry.body) : ""}</textarea>
        </label>
        <div class="form-row">
          <label class="field">
            <span>المزاج</span>
            <select class="input select" name="mood">
              ${["هادئ", "ممتن", "متعب", "متحمس", "حزين", "مبتهج", "متأمل"].map((mood) => `<option ${entry && entry.mood === mood ? "selected" : ""}>${mood}</option>`).join("")}
            </select>
          </label>
          <label class="field">
            <span>التاريخ</span>
            <input class="input" type="text" value="${dateLabel(entry ? entry.createdAt : new Date().toISOString())}" disabled>
          </label>
        </div>
        <div class="voice-recorder" data-voice-recorder>
          <div class="voice-recorder-head">
            <span class="voice-recorder-icon">${UI.icon("mic")}</span>
            <div>
              <strong>تدوينة صوتية <span class="optional-tag">اختياري</span></strong>
              <small>الصوت يُحفظ في قاعدة بيانات محلية داخل المتصفح، ولا يُرفع لأي خادم.</small>
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-record>${UI.icon("mic")} ابدئي التسجيل</button>
          </div>
          <div class="voice-recorder-status" data-record-state>${existingAudio ? "يوجد تسجيل محفوظ لهذه الصفحة." : "لا يوجد تسجيل بعد."}</div>
          <div class="voice-preview" data-voice-preview hidden></div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="submit">${entry ? "احفظي التعديل" : "احفظي الصفحة"}</button>
          <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
        </div>
      </form>
    `;

    function cleanup() {
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach((track) => track.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      stream = null;
      recorder = null;
    }

    UI.openModal({
      eyebrow: "دفتر خاص",
      title: entry ? "تعديل صفحة" : "صفحة جديدة",
      size: "large",
      body,
      onClose: cleanup,
      onMount: (panel) => {
        const form = panel.querySelector("[data-journal-form]");
        const recordButton = panel.querySelector("[data-record]");
        const recordState = panel.querySelector("[data-record-state]");
        const preview = panel.querySelector("[data-voice-preview]");

        function showPreview(blob) {
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          previewUrl = URL.createObjectURL(blob);
          preview.hidden = false;
          preview.innerHTML = `<audio controls preload="metadata" src="${previewUrl}"></audio><span>${UI.icon("check")} جاهز للحفظ</span>`;
        }

        recordButton.addEventListener("click", async () => {
          if (recording && recorder) {
            recorder.stop();
            return;
          }
          if (!navigator.mediaDevices || !window.MediaRecorder) {
            UI.toast("تسجيل الصوت غير مدعوم في هذا المتصفح", "warning");
            return;
          }
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            chunks = [];
            seconds = 0;
            recorder = new MediaRecorder(stream);
            recorder.addEventListener("dataavailable", (event) => {
              if (event.data && event.data.size) chunks.push(event.data);
            });
            recorder.addEventListener("stop", () => {
              recording = false;
              recordButton.innerHTML = `${UI.icon("mic")} سجّلي مرة أخرى`;
              recordButton.classList.remove("is-recording");
              if (timer) clearInterval(timer);
              timer = null;
              if (stream) stream.getTracks().forEach((track) => track.stop());
              stream = null;
              if (!chunks.length) {
                recordState.textContent = "لم يُسجَّل شيء. جرّبي مرة أخرى.";
                return;
              }
              pendingBlob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
              recordState.textContent = `تسجيل جاهز • ${UI.toArabicDigits(seconds)} ثانية`;
              showPreview(pendingBlob);
            });
            recorder.start();
            recording = true;
            recordButton.innerHTML = `${UI.icon("pause")} أوقفي التسجيل`;
            recordButton.classList.add("is-recording");
            recordState.textContent = "جارٍ التسجيل… ٠";
            timer = setInterval(() => {
              seconds += 1;
              recordState.textContent = `جارٍ التسجيل… ${UI.toArabicDigits(seconds)}`;
            }, 1000);
          } catch (error) {
            recordState.textContent = "لم نستطع الوصول إلى الميكروفون. تحققي من إذن المتصفح.";
          }
        });

        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const data = new FormData(form);
          const title = String(data.get("title") || "").trim();
          const text = String(data.get("body") || "").trim();
          const mood = String(data.get("mood") || "هادئ");
          if (!title && !text && !pendingBlob && !existingAudio) {
            UI.toast("اكتبي سطرًا أو سجّلي صوتًا أولًا", "warning");
            return;
          }

          const audioId = pendingBlob ? Store.uid("audio") : entry ? entry.audioId || "" : "";
          if (pendingBlob) {
            try {
              await Store.AudioDB.put(audioId, pendingBlob);
            } catch (error) {
              UI.toast("تعذّر حفظ التسجيل الصوتي على هذا المتصفح", "warning");
              return;
            }
          }

          if (entry) {
            Store.updateJournal(entry.id, {
              title: title || "صفحة بلا عنوان",
              body: text,
              mood,
              audioId,
              audioDuration: pendingBlob ? seconds : entry.audioDuration
            });
            if (pendingBlob && entry.audioId && entry.audioId !== audioId) {
              Store.AudioDB.remove(entry.audioId).catch(() => {});
            }
            UI.toast("تم حفظ التعديل", "success");
          } else {
            const created = Store.addJournal({
              title,
              body: text,
              mood,
              audioId,
              audioDuration: pendingBlob ? seconds : 0
            });
            if (!created && audioId) Store.AudioDB.remove(audioId).catch(() => {});
            UI.toast("الصفحة أصبحت في دفترك", "success");
          }
          saved = true;
          UI.closeModal();
          refreshPanel();
        });
      }
    });
  }

  function openCapsuleEditor() {
    const minDate = new Date();
    minDate.setDate(minDate.getDate() + 1);
    const min = `${minDate.getFullYear()}-${String(minDate.getMonth() + 1).padStart(2, "0")}-${String(minDate.getDate()).padStart(2, "0")}`;
    UI.openModal({
      eyebrow: "رسالة إلى وقت لاحق",
      title: "كبسولة زمن",
      size: "normal",
      body: `
        <form class="life-form" data-capsule-form>
          <label class="field">
            <span>عنوان الرسالة</span>
            <input class="input" name="title" maxlength="100" placeholder="إلى نفسي في الشتاء القادم">
          </label>
          <label class="field">
            <span>اكتبي رسالتك</span>
            <textarea class="input textarea" name="body" rows="7" placeholder="ماذا تريدين أن تتذكريه لاحقًا؟" required></textarea>
          </label>
          <label class="field">
            <span>تُفتح في</span>
            <input class="input" name="openAt" type="date" min="${min}" required>
            <small>لن يظهر النص قبل هذا التاريخ.</small>
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${UI.icon("lock")} اختمي الرسالة</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-capsule-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const capsule = Store.addCapsule({
            title: data.get("title"),
            body: data.get("body"),
            openAt: data.get("openAt")
          });
          if (!capsule) {
            UI.toast("أكملي الرسالة والتاريخ", "warning");
            return;
          }
          UI.closeModal();
          UI.toast("تم ختم الرسالة حتى موعدها", "success");
          refreshPanel();
        });
      }
    });
  }

  function openMediaEditor(item) {
    UI.openModal({
      eyebrow: item ? "تعديل عنصر" : "إضافة إلى الرف",
      title: item ? "تعديل الكتاب/الفيلم" : "كتاب أو فيلم جديد",
      size: "normal",
      body: `
        <form class="life-form" data-media-form>
          <label class="field">
            <span>الاسم</span>
            <input class="input" name="title" value="${item ? escapeAttr(item.title) : ""}" placeholder="اسم الكتاب أو الفيلم" required>
          </label>
          <div class="form-row">
            <label class="field">
              <span>النوع</span>
              <select class="input select" name="type">
                <option value="book" ${item && item.type === "book" ? "selected" : ""}>كتاب</option>
                <option value="movie" ${item && item.type === "movie" ? "selected" : ""}>فيلم</option>
              </select>
            </label>
            <label class="field">
              <span>الحالة</span>
              <select class="input select" name="status">
                <option value="want" ${item && item.status === "want" ? "selected" : ""}>أريد أن أبدأ</option>
                <option value="current" ${item && item.status === "current" ? "selected" : ""}>أقرأ/أشاهد الآن</option>
                <option value="done" ${item && item.status === "done" ? "selected" : ""}>أنهيت</option>
              </select>
            </label>
          </div>
          <div class="form-row">
            <label class="field">
              <span>التقييم</span>
              <select class="input select" name="rating">
                <option value="0" ${!item || !Number(item.rating) ? "selected" : ""}>بدون تقييم</option>
                ${[1, 2, 3, 4, 5].map((rating) => `<option value="${rating}" ${item && Number(item.rating) === rating ? "selected" : ""}>${"★".repeat(rating)}</option>`).join("")}
              </select>
            </label>
            <label class="field">
              <span>ملاحظة صغيرة</span>
              <input class="input" name="note" value="${item ? escapeAttr(item.note) : ""}" placeholder="لماذا اخترتِه؟">
            </label>
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${item ? "احفظي" : "أضيفي"}</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-media-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const payload = {
            title: data.get("title"),
            type: data.get("type"),
            status: data.get("status"),
            rating: Number(data.get("rating")),
            note: data.get("note")
          };
          if (item) Store.updateMedia(item.id, payload);
          else Store.addMedia(payload);
          UI.closeModal();
          UI.toast(item ? "تم التعديل" : "أصبح على الرف", "success");
          refreshPanel();
        });
      }
    });
  }

  function resetJournalAudio() {
    if (journalAudio) {
      journalAudio.pause();
      journalAudio = null;
    }
    if (journalAudioUrl) {
      URL.revokeObjectURL(journalAudioUrl);
      journalAudioUrl = null;
    }
    journalAudioId = null;
  }

  async function playJournalAudio(id) {
    if (journalAudioId === id && journalAudio) {
      if (journalAudio.paused) {
        await journalAudio.play();
      } else {
        journalAudio.pause();
      }
      refreshPanel();
      return;
    }
    resetJournalAudio();
    try {
      const blob = await Store.AudioDB.get(id);
      if (!blob) {
        UI.toast("التسجيل غير موجود على هذا الجهاز", "warning");
        return;
      }
      journalAudioUrl = URL.createObjectURL(blob);
      journalAudio = new Audio(journalAudioUrl);
      journalAudioId = id;
      journalAudio.addEventListener("ended", () => {
        resetJournalAudio();
        refreshPanel();
      });
      await journalAudio.play();
      refreshPanel();
    } catch (error) {
      UI.toast("تعذّر تشغيل التسجيل", "warning");
    }
  }

  function bindVault(panel, ctx) {
    panel.querySelectorAll("[data-vault-journal]").forEach((button) => {
      button.addEventListener("click", () => openJournalEditor(null));
    });
    panel.querySelectorAll("[data-vault-edit-journal]").forEach((button) => {
      button.addEventListener("click", () => {
        const entry = Store.state.journal.find((item) => item.id === button.dataset.vaultEditJournal);
        if (entry) openJournalEditor(entry);
      });
    });
    panel.querySelectorAll("[data-vault-delete-journal]").forEach((button) => {
      button.addEventListener("click", async () => {
        const entry = Store.state.journal.find((item) => item.id === button.dataset.vaultDeleteJournal);
        if (!entry) return;
        const ok = await UI.confirm({
          title: "حذف الصفحة؟",
          message: "سيُحذف النص والتسجيل الصوتي المرتبط بها من هذا الجهاز.",
          confirmLabel: "احذفي الصفحة"
        });
        if (ok) {
          resetJournalAudio();
          Store.deleteJournal(entry.id);
          refreshPanel();
          UI.toast("تم حذف الصفحة", "info");
        }
      });
    });
    panel.querySelectorAll("[data-vault-play]").forEach((button) => {
      button.addEventListener("click", () => playJournalAudio(button.dataset.vaultPlay));
    });
    panel.querySelectorAll("[data-vault-capsule]").forEach((button) => {
      button.addEventListener("click", openCapsuleEditor);
    });
    panel.querySelectorAll("[data-vault-delete-capsule]").forEach((button) => {
      button.addEventListener("click", async () => {
        const ok = await UI.confirm({
          title: "حذف الرسالة؟",
          message: "لن تستطيعي استعادتها بعد الحذف.",
          confirmLabel: "احذفي الرسالة"
        });
        if (ok) {
          Store.deleteCapsule(button.dataset.vaultDeleteCapsule);
          refreshPanel();
        }
      });
    });
    panel.querySelectorAll("[data-vault-media]").forEach((button) => {
      button.addEventListener("click", () => openMediaEditor(null));
    });
    panel.querySelectorAll("[data-vault-edit-media]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = Store.state.media.find((entry) => entry.id === button.dataset.vaultEditMedia);
        if (item) openMediaEditor(item);
      });
    });
    panel.querySelectorAll("[data-vault-delete-media]").forEach((button) => {
      button.addEventListener("click", async () => {
        const ok = await UI.confirm({
          title: "حذف من الرف؟",
          message: "سيُحذف العنصر وملاحظته من هذا الجهاز.",
          confirmLabel: "احذفي"
        });
        if (ok) {
          Store.deleteMedia(button.dataset.vaultDeleteMedia);
          refreshPanel();
        }
      });
    });
    panel.querySelectorAll("[data-media-status]").forEach((select) => {
      select.addEventListener("change", () => {
        Store.updateMedia(select.dataset.mediaStatus, { status: select.value });
        UI.toast("تم تحديث الحالة", "success");
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-vault-media-filter]").forEach((button) => {
      button.addEventListener("click", () => {
        state.mediaFilter = button.dataset.vaultMediaFilter;
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-vault-reroll]").forEach((button) => {
      button.addEventListener("click", () => {
        const kind = button.dataset.vaultReroll;
        clearFresh(kind === "quote" ? "vault-quote" : "vault-poetry");
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-open-about]").forEach((button) => {
      button.addEventListener("click", openAbout);
    });
  }

  /* ============================================================
     IDEAS PANEL
     ============================================================ */

  const ideaState = {
    query: "",
    category: "all"
  };

  function ideaCategories() {
    return ["all", ...Array.from(new Set(Data.ideaSeeds.map((idea) => idea.category)))];
  }

  function searchEntries() {
    const entries = [];
    Data.ideaSeeds.forEach((item) => entries.push({ id: item.id, type: "فكرة", title: item.title, text: item.text, tags: item.category, icon: "sparkles" }));
    Data.studyTips.forEach((item) => entries.push({ id: item.id, type: "دراسة", title: item.title, text: item.text, tags: "دراسة", icon: "graduation-cap" }));
    Data.selfCareTips.forEach((item) => entries.push({ id: item.id, type: "عناية", title: item.title, text: item.text, tags: "راحة", icon: "heart" }));
    Data.skills.forEach((item) => entries.push({ id: item.id, type: "تمريض", title: item.title, text: item.intro, tags: `${item.category} مهارات`, icon: "stethoscope" }));
    Data.diseases.forEach((item) => entries.push({ id: item.id, type: "مرجع", title: item.arabic, text: `${item.name} — ${item.signs}`, tags: item.category, icon: "activity" }));
    Data.drugs.forEach((item) => entries.push({ id: item.id, type: "دواء", title: item.arabic, text: `${item.name} — ${item.use}`, tags: item.category, icon: "pill" }));
    Data.writingPrompts.forEach((prompt, index) => entries.push({ id: `writing-${index}`, type: "كتابة", title: "موجّه كتابة", text: prompt, tags: "إبداع", icon: "feather" }));
    Data.photoPrompts.forEach((prompt, index) => entries.push({ id: `photo-${index}`, type: "تصوير", title: "فكرة لقطة", text: prompt, tags: "تصوير", icon: "camera" }));
    Data.poetry.forEach((poem) => entries.push({ id: poem.id, type: "شعر", title: `${poem.title} — ${poem.poet}`, text: poem.lines.join(" "), tags: "أدب", icon: "feather" }));
    return entries;
  }

  function searchResults(query) {
    const needle = normalize(query);
    if (!needle) return [];
    return searchEntries()
      .map((entry) => {
        const haystack = normalize(`${entry.title} ${entry.text} ${entry.tags}`);
        let score = 0;
        if (normalize(entry.title).includes(needle)) score += 5;
        if (haystack.includes(needle)) score += 2;
        needle.split(/\s+/).filter(Boolean).forEach((word) => {
          if (haystack.includes(word)) score += 1;
        });
        return { entry, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 14)
      .map((item) => item.entry);
  }

  function ideaCard(idea, options) {
    const saved = Store.isIdeaSaved(idea.id);
    return `
      <article class="idea-card">
        <span class="idea-tag">${escapeHTML(idea.category || idea.type || "فكرة")}</span>
        <h4>${escapeHTML(idea.title)}</h4>
        <p>${escapeHTML(idea.text)}</p>
        ${options && options.allowSave ? `<button class="idea-save ${saved ? "is-saved" : ""}" type="button" data-idea-save="${escapeAttr(idea.id)}">${UI.icon(saved ? "check" : "bookmark")} ${saved ? "محفوظة" : "احفظيها"}</button>` : ""}
      </article>
    `;
  }

  function renderIdeas(ctx) {
    const seeds = pickFresh("ideas-seeds", "ideas", Data.ideaSeeds, 3);
    const feed = pickFresh("ideas-feed", "study", [...Data.studyTips, ...Data.selfCareTips], 2);
    const photo = pickFresh("ideas-photo", "photo", Data.photoPrompts.map((text, index) => ({ id: `p-${index}`, text })), 1)[0];
    const results = searchResults(ideaState.query);
    const saved = Store.state.savedIdeas;

    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-rose">محرك الأفكار والاستكشاف</span>
          <h2>فكرة صغيرة قد تكفي اليوم.</h2>
          <p>ابحثي في مكتبة مَرْسَى، أو دعي المساحة تقترح شيئًا لم تفعليه من قبل.</p>
        </div>
        <button class="btn btn-soft" type="button" data-ideas-ai>${UI.icon("sparkles")} أفكار بالذكاء</button>
      </div>

      <form class="idea-search" data-idea-search>
        <span class="idea-search-icon">${UI.icon("search")}</span>
        <input class="input" name="query" value="${escapeAttr(ideaState.query)}" placeholder="ابحثي عن دراسة، مهارة، دواء، وصفة، أو فكرة تصوير…">
        <button class="btn btn-primary" type="submit">ابحثي</button>
        ${ideaState.query ? `<button class="icon-btn" type="button" data-ideas-clear aria-label="مسح البحث">${UI.icon("close")}</button>` : ""}
      </form>

      ${ideaState.query ? `
        <section class="life-section idea-results-section">
          <div class="life-section-head">
            <div>
              <span class="eyebrow eyebrow-teal">نتائج البحث</span>
              <h3>${results.length ? `${UI.toArabicDigits(results.length)} نتيجة عن «${escapeHTML(ideaState.query)}»` : `لا نتائج محلية عن «${escapeHTML(ideaState.query)}»`}</h3>
            </div>
            <button class="btn btn-soft btn-sm" type="button" data-ideas-ai-search>${UI.icon("sparkles")} اسألي AI</button>
          </div>
          ${results.length ? `<div class="search-results">${results.map((entry) => `
            <article class="search-result">
              <span class="search-result-icon">${UI.icon(entry.icon)}</span>
              <div>
                <span class="search-result-type">${escapeHTML(entry.type)} • ${escapeHTML(entry.tags)}</span>
                <h4>${escapeHTML(entry.title)}</h4>
                <p>${escapeHTML(entry.text)}</p>
              </div>
            </article>
          `).join("")}</div>` : UI.emptyState({
            icon: "search",
            title: "المكتبة لا تحتوي هذه الكلمة بعد",
            text: "جرّبي كلمة أعم، أو اطلبي من AI إجابة وتوسيعًا للفكرة.",
            action: `<button class="btn btn-primary btn-sm" type="button" data-ideas-ai-search>اسألي المساعد</button>`
          })}
        </section>
      ` : ""}

      <div class="ideas-board-grid">
        <section class="life-section idea-board-section">
          <div class="life-section-head">
            <div>
              <span class="eyebrow eyebrow-warm">لوحة أفكار</span>
              <h3>جرّبي واحدة من هذه</h3>
            </div>
            <button class="btn btn-ghost btn-sm" type="button" data-ideas-reroll>${UI.icon("rotate")} أفكار أخرى</button>
          </div>
          <div class="idea-grid">
            ${seeds.map((idea) => ideaCard(idea, { allowSave: true })).join("")}
          </div>
        </section>

        <aside class="ideas-side">
          <article class="photo-prompt-card reveal">
            <span class="eyebrow eyebrow-light">لمسة تصوير</span>
            <span class="photo-prompt-icon">${UI.icon("camera")}</span>
            <p>${escapeHTML(photo.text)}</p>
            <div class="photo-prompt-actions">
              <button class="btn btn-white btn-sm" type="button" data-ideas-photo-reroll>${UI.icon("rotate")} لقطة أخرى</button>
              <button class="btn btn-glass btn-sm" type="button" data-ideas-photo-ai>${UI.icon("sparkles")} وسّعيها</button>
            </div>
          </article>
          <div class="feed-stack">
            ${feed.map((tip) => `<article class="feed-card reveal"><span>${UI.icon("leaf")}</span><div><span class="eyebrow">${escapeHTML(tip.title)}</span><p>${escapeHTML(tip.text)}</p></div></article>`).join("")}
            <button class="feed-reroll" type="button" data-ideas-feed-reroll>${UI.icon("rotate")} جرعة أخرى</button>
          </div>
        </aside>
      </div>

      ${saved.length ? `
        <section class="life-section saved-ideas-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-teal">محفوظاتك</span><h3>أفكار أخذتِها معك</h3></div>
          </div>
          <div class="saved-idea-list">
            ${saved.map((item) => `
              <article class="saved-idea">
                <div><span>${escapeHTML(item.category || "فكرة")}</span><h4>${escapeHTML(item.title)}</h4><p>${escapeHTML(item.text)}</p></div>
                <button class="icon-btn icon-btn-sm danger" type="button" data-idea-remove="${escapeAttr(item.id)}" aria-label="حذف من المحفوظات">${UI.icon("trash")}</button>
              </article>
            `).join("")}
          </div>
        </section>
      ` : ""}

      <div class="spaces-inline-foot">
        <span>${UI.icon("sparkles")} كل بحث يفتح بابًا صغيرًا، لا كل الأبواب.</span>
        <button class="text-link" type="button" data-open-about>عن مَرْسَى</button>
      </div>
    `;
  }

  function openIdeasAI() {
    const configured = AI.isConfigured();
    UI.openModal({
      eyebrow: "ذكاء اختياري",
      title: "لوحة أفكار جديدة",
      size: "normal",
      body: `
        <div class="ai-generator">
          <p>هذه الميزة ترسل وصفًا قصيرًا إلى مزوّد AI الذي أعددتِه، وتعيد أفكارًا جديدة.</p>
          <label class="field">
            <span>ما الذي تريدين أفكارًا له؟</span>
            <textarea class="input textarea" rows="3" data-gen-context placeholder="مثال: أفكار تصوير هادئة داخل البيت، أو طريقة مراجعة للأدوية…"></textarea>
          </label>
          <div class="ai-generator-actions">
            <button class="btn btn-primary" type="button" data-gen-run ${configured ? "" : "disabled"}>${UI.icon("sparkles")} اقترحي أفكارًا</button>
            ${configured ? "" : `<button class="btn btn-soft" type="button" data-open-ai-settings>إعداد AI</button>`}
          </div>
          <div class="ai-generator-output" data-gen-output></div>
        </div>
      `,
      onMount: (panel) => {
        const output = panel.querySelector("[data-gen-output]");
        const contextInput = panel.querySelector("[data-gen-context]");
        panel.querySelectorAll("[data-open-ai-settings]").forEach((button) => button.addEventListener("click", () => {
          UI.closeModal();
          setTimeout(AI.openSettings, 100);
        }));
        const run = panel.querySelector("[data-gen-run]");
        if (run) run.addEventListener("click", async () => {
          if (!AI.isConfigured()) {
            AI.openSettings();
            return;
          }
          run.disabled = true;
          output.className = "ai-generator-output is-pending";
          output.textContent = "أفكر معك…";
          try {
            const answer = await AI.generateIdeas(contextInput.value);
            output.className = "ai-generator-output";
            output.innerHTML = AI.formatAnswer(answer);
          } catch (error) {
            output.className = "ai-generator-output is-error";
            output.textContent = error.message;
          } finally {
            run.disabled = false;
          }
        });
      }
    });
  }

  function openAISearch() {
    if (!ideaState.query) return;
    if (!AI.isConfigured()) {
      AI.openSettings();
      UI.toast("أضيفي مفتاح AI أولًا، ثم عودي للبحث", "info");
      return;
    }
    UI.openModal({
      eyebrow: "بحث موسّع",
      title: `اسألي عن «${ideaState.query}»`,
      size: "normal",
      body: `
        <div class="ai-generator">
          <p>سيبحث المساعد عن إجابة مفيدة، مع تنبيه أن المعلومات الطبية تحتاج مراجعة من المصادر الرسمية.</p>
          <div class="ai-generator-output is-pending" data-ai-search-output>أجمع الفكرة…</div>
        </div>
      `,
      onMount: async (panel) => {
        const output = panel.querySelector("[data-ai-search-output]");
        try {
          const answer = await AI.chat(`أجيبي عن هذا البحث لطالبة تمريض: ${ideaState.query}\n\nقدّمي إجابة منظمة، واذكري إن كانت معلومات طبية.`, {
            system: "أنتِ مساعدة معرفية لطالبة تمريض. نظّمي الإجابة بالعربية بنقاط قصيرة، وكوني صريحة عندما لا تتوفر معلومات موثوقة.",
            maxTokens: 1200
          });
          output.className = "ai-generator-output";
          output.innerHTML = AI.formatAnswer(answer);
        } catch (error) {
          output.className = "ai-generator-output is-error";
          output.textContent = error.message;
        }
      }
    });
  }

  function bindIdeas(panel, ctx) {
    panel.querySelector("[data-idea-search]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      ideaState.query = String(data.get("query") || "").trim();
      refreshPanel();
    });
    const clear = panel.querySelector("[data-ideas-clear]");
    if (clear) clear.addEventListener("click", () => {
      ideaState.query = "";
      refreshPanel();
    });
    panel.querySelectorAll("[data-idea-save]").forEach((button) => {
      button.addEventListener("click", () => {
        const idea = Data.ideaSeeds.find((item) => item.id === button.dataset.ideaSave);
        if (!idea) return;
        const saved = Store.toggleSavedIdea(idea);
        UI.toast(saved ? "أضيفت إلى المحفوظات" : "أُزيلت من المحفوظات", "success");
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-idea-remove]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.deleteSavedIdea(button.dataset.ideaRemove);
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-ideas-reroll]").forEach((button) => {
      button.addEventListener("click", () => {
        clearFresh("ideas-seeds");
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-ideas-feed-reroll]").forEach((button) => {
      button.addEventListener("click", () => {
        clearFresh("ideas-feed");
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-ideas-photo-reroll]").forEach((button) => {
      button.addEventListener("click", () => {
        clearFresh("ideas-photo");
        refreshPanel();
      });
    });
    panel.querySelectorAll("[data-ideas-ai]").forEach((button) => button.addEventListener("click", openIdeasAI));
    panel.querySelectorAll("[data-ideas-ai-search]").forEach((button) => button.addEventListener("click", openAISearch));
    panel.querySelectorAll("[data-ideas-photo-ai]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!AI.isConfigured()) {
          AI.openSettings();
          return;
        }
        const prompt = pickFresh("ideas-photo", "photo", Data.photoPrompts.map((text, index) => ({ id: `p-${index}`, text })), 1)[0];
        UI.openModal({
          eyebrow: "تصوير طبيعي",
          title: "توسيع فكرة اللقطة",
          size: "normal",
          body: `<div class="ai-generator"><div class="ai-generator-output is-pending" data-photo-output>أرتب الإضاءة والزاوية…</div></div>`,
          onMount: async (panel) => {
            const output = panel.querySelector("[data-photo-output]");
            try {
              const answer = await AI.photoPrompts(prompt.text);
              output.className = "ai-generator-output";
              output.innerHTML = AI.formatAnswer(answer);
            } catch (error) {
              output.className = "ai-generator-output is-error";
              output.textContent = error.message;
            }
          }
        });
      });
    });
    panel.querySelectorAll("[data-open-about]").forEach((button) => button.addEventListener("click", openAbout));
  }

  /* ============================================================
     AI SETTINGS TAB
     ============================================================ */

  function renderAI() {
    const configured = AI.isConfigured();
    const config = AI.getConfig();
    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-teal">مساحة الذكاء الاصطناعي</span>
          <h2>مساعدة ذكية… جاهزة بدون مفتاح.</h2>
          <p>المساعد المجاني يعمل مباشرة. ويمكنكِ اختيار مزوّد خاص ومفتاحك إن أردتِ. لا يوجد مفتاح مخفي داخل التطبيق.</p>
        </div>
        <button class="btn btn-primary" type="button" data-open-ai>${UI.icon("sparkles")} افتحي المساعد</button>
      </div>

      <div class="ai-settings-grid">
        <article class="ai-config-card ${configured ? "is-ready" : ""}">
          <div class="ai-config-top">
            <span class="ai-config-icon">${UI.icon(configured ? "check" : "brain")}</span>
            <div>
              <span class="eyebrow">حالة الاتصال</span>
              <h3>${configured ? "الذكاء جاهز" : "لم يُضف مفتاح بعد"}</h3>
            </div>
          </div>
          ${configured ? `
            <dl class="ai-config-list">
              <div><dt>المزوّد</dt><dd>${escapeHTML(AI.PRESETS[config.provider] ? AI.PRESETS[config.provider].label : "متوافق")}</dd></div>
              <div><dt>الموديل</dt><dd dir="ltr">${escapeHTML(config.model)}</dd></div>
              <div><dt>المفتاح</dt><dd dir="ltr">${AI.PRESETS[config.provider] && AI.PRESETS[config.provider].keyless ? "بدون مفتاح" : escapeHTML(AI.maskedKey())}</dd></div>
            </dl>
          ` : `<p>مساعد مَرْسَى المجاني جاهز بدون مفتاح. ويمكنكِ إضافة مفتاح من OpenAI أو OpenRouter أو Groq أو Gemini إن أردتِ مزوّدًا خاصًا.</p>`}
          <div class="ai-config-actions">
            <button class="btn ${configured ? "btn-soft" : "btn-primary"}" type="button" data-open-ai-settings>${UI.icon("settings")} إعدادات AI</button>
            <button class="btn btn-ghost" type="button" data-open-ai>${UI.icon("sparkles")} اسألي</button>
          </div>
        </article>

        <article class="ai-uses-card">
          <span class="eyebrow eyebrow-warm">أين تستخدمينه؟</span>
          <h3>أدوات صغيرة، بلا ضوضاء</h3>
          <div class="ai-use-list">
            <button type="button" class="ai-use" data-ai-go="nursing"><span>${UI.icon("file-text")}</span><div><strong>ملخص محاضرة PDF</strong><small>افتحي أدوات التمريض ثم «ملخص PDF»</small></div>${UI.icon("arrow-left")}</button>
            <button type="button" class="ai-use" data-ai-tab="ideas"><span>${UI.icon("compass")}</span><div><strong>أفكار جديدة</strong><small>من لوحة الأفكار أو البحث الموسّع</small></div>${UI.icon("arrow-left")}</button>
            <button type="button" class="ai-use" data-ai-go="fashion"><span>${UI.icon("camera")}</span><div><strong>وصف لقطة طبيعية</strong><small>من استوديو الموضة</small></div>${UI.icon("arrow-left")}</button>
          </div>
        </article>
      </div>

      <div class="life-section ai-privacy-section">
        <div class="life-section-head">
          <div><span class="eyebrow eyebrow-rose">قبل أن تفتحي الباب</span><h3>ثلاثة أشياء تعرفينها</h3></div>
        </div>
        <div class="ai-principles">
          <article><span>${UI.icon("key")}</span><h4>المفتاح اختياري</h4><p>المساعد المجاني يعمل دون مفتاح. إن أضفتِ مفتاحًا خاصًا فيُخزّن على جهازك فقط.</p></article>
          <article><span>${UI.icon("send")}</span><h4>أنتِ ترسلين</h4><p>ما تكتبينه يُرسل إلى خدمة المساعد التي تختارينها. لا يُرسل شيء من نفسه.</p></article>
          <article><span>${UI.icon("heart-pulse")}</span><h4>ليس تشخيصًا</h4><p>إجابات AI تعليمية وقد تخطئ. القرار الطبي يبقى للمشرف والمصدر الرسمي.</p></article>
        </div>
      </div>

      <div class="spaces-inline-foot">
        <span>${UI.icon("cloud")} بدون خادم: لا مزامنة سحابية تلقائية. استخدمي نسخة احتياطية من تبويب «ترتيب».</span>
        <button class="text-link" type="button" data-open-about>همسة عن مَرْسَى</button>
      </div>
    `;
  }

  function bindAI(panel) {
    panel.querySelectorAll("[data-open-ai-settings]").forEach((button) => button.addEventListener("click", AI.openSettings));
    panel.querySelectorAll("[data-ai-go]").forEach((button) => {
      button.addEventListener("click", () => {
        const route = button.dataset.aiGo;
        if (route === "nursing") {
          location.hash = "#/nursing";
        } else if (route === "fashion") {
          location.hash = "#/fashion";
        }
      });
    });
    panel.querySelectorAll("[data-ai-tab]").forEach((button) => {
      button.addEventListener("click", () => openTab(button.dataset.aiTab));
    });
    panel.querySelectorAll("[data-open-about]").forEach((button) => button.addEventListener("click", openAbout));
  }

  /* ============================================================
     PAGE SHELL
     ============================================================ */

  function render() {
    const active = TABS.find((tab) => tab.id === state.tab) || TABS[0];
    const quote = dailyQuote();
    const panel = tabPanel(active.id);
    return `
      <div class="page spaces-page page-width">
        <section class="spaces-hero">
          <span class="spaces-hero-texture" aria-hidden="true"></span>
          <div class="spaces-hero-copy">
            <span class="eyebrow eyebrow-light">حياة كاملة، بهدوء</span>
            <h1>مساحات <span>مَرْسَى</span></h1>
            <p>ذاكرة، فكرة، عافية، وميزانية… كل ما يشغل قلبك في مكان واحد، دون ضوضاء.</p>
            <div class="spaces-hero-actions">
              <button class="btn btn-white btn-sm" type="button" data-open-ai>${UI.icon("sparkles")} مساعد مَرْسَى</button>
              ${Security.hasPin() ? `<button class="btn btn-glass btn-sm" type="button" data-spaces-lock>${UI.icon("lock")} اقفلي المساحة</button>` : `<button class="btn btn-glass btn-sm" type="button" data-spaces-go-safety>${UI.icon("shield")} إعداد الخصوصية</button>`}
              <span class="spaces-date">${todayLabel()}</span>
            </div>
          </div>
          <aside class="spaces-hero-quote">
            <span class="spaces-quote-icon">${UI.icon("quote")}</span>
            <p>${escapeHTML(quote.text)}</p>
            <span>${escapeHTML(quote.author)}</span>
          </aside>
        </section>

        <nav class="spaces-doors" aria-label="صفحات تانية في مَرْسَى">
          <span class="spaces-doors-label">${UI.icon("compass")} كمان في مَرْسَى</span>
          <div class="spaces-doors-grid">
            <a class="spaces-door" href="#/life"><span>${UI.icon("shirt")}</span><strong>حياتي</strong><small>إطلالاتك، خلفيتك، فساتينك، منبهك</small></a>
            <a class="spaces-door" href="#/daily"><span>${UI.icon("feather")}</span><strong>يومي</strong><small>مشترياتك، أدويتك، امتحاناتك</small></a>
            <a class="spaces-door" href="#/you"><span>${UI.icon("heart")}</span><strong>حاجات تخصك</strong><small>ملاحظات ومساحات شخصية</small></a>
            <a class="spaces-door" href="#/girls"><span>${UI.icon("venus")}</span><strong>ركن البنات</strong><small>الدورة، العناية، أمان</small></a>
            <a class="spaces-door" href="#/nightone"><span>${UI.icon("moon")}</span><strong>ليلة الدخلة</strong><small>دليل واضح لأول مرة</small></a>
            <a class="spaces-door" href="#/chat"><span>${UI.icon("sparkles")}</span><strong>مساعد مَرْسَى</strong><small>أسئلة الدراسة والمراجعة</small></a>
          </div>
        </nav>

        <nav class="spaces-tabs" role="tablist" aria-label="مساحات مَرْسَى">
          ${TABS.map((tab) => `
            <button class="spaces-tab ${state.tab === tab.id ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.tab === tab.id}" data-spaces-tab="${tab.id}" title="${escapeAttr(tab.full)}">
              <span>${UI.icon(tab.icon)}</span>
              <strong>${tab.label}</strong>
              <small>${tab.full}</small>
            </button>
          `).join("")}
        </nav>

        <section class="spaces-panel" id="spaces-panel" data-panel="${active.id}" aria-label="${escapeAttr(active.full)}">
          ${panel.render(context())}
        </section>

        <footer class="spaces-footer">
          <span>${UI.icon("lock")} بيانات المساحات على جهازك فقط. المساعد المجاني يحتاج إنترنت عند السؤال، ويمكنكِ استخدام مفتاحك الخاص بدلًا منه.</span>
          <button class="text-link" type="button" data-open-about>عن مَرْسَى وهمسة صغيرة</button>
        </footer>
      </div>
    `;
  }

  function mount(root) {
    state.tab = tabFromHash() || state.tab;
    const panel = tabPanel(state.tab);
    const body = root.querySelector("#spaces-panel");
    if (body) {
      body.innerHTML = panel.render(context());
      body.dataset.panel = state.tab;
      if (typeof panel.bind === "function") panel.bind(body, context());
    }
    root.querySelectorAll("[data-spaces-tab]").forEach((button) => {
      const active = button.dataset.spacesTab === state.tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    if (Security.hasPin() && !Security.isUnlocked()) {
      Security.showGate();
    }
    root.querySelectorAll("[data-spaces-tab]").forEach((button) => {
      button.addEventListener("click", () => openTab(button.dataset.spacesTab));
    });
    root.querySelectorAll("[data-spaces-lock]").forEach((button) => {
      button.addEventListener("click", () => Security.lock());
    });
    root.querySelectorAll("[data-spaces-go-safety]").forEach((button) => {
      button.addEventListener("click", () => openTab("safety"));
    });
    root.querySelectorAll("[data-open-about]").forEach((button) => {
      if (!button.closest("#spaces-panel")) button.addEventListener("click", openAbout);
    });
    document.addEventListener("marsa:privacy-unlocked", refreshPanel, { once: true });
  }

  window.MarsaPages.spaces = { render, mount, openTab, cleanup: cleanupTransientAudio };
})();
