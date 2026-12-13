/* ============================================================
   Marsa — «يومي»
   The everyday page: shopping list, medicines, exams countdown,
   a short diary and the little things the owner loves. Everything is
   kept on the device and works offline.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  if (!UI) return;

  const STORAGE_KEY = "marsa_daily_v1";

  const MOODS = [
    { id: "هادية", icon: "leaf" },
    { id: "مبسوطة", icon: "heart" },
    { id: "تعبانة", icon: "cloud" },
    { id: "قلقانة", icon: "rain" },
    { id: "فخورة", icon: "sparkles" }
  ];

  function life() {
    return window.MarsaLifeStore || null;
  }

  function blank() {
    return {
      shop: [],
      meds: [],
      exams: [],
      taken: {},
      hidden: [],
      prefs: {
        order: ["timeline", "shop", "meds", "exams", "diary"],
        labels: {},
        reminders: { meds: true, exams: true, tasks: true }
      }
    };
  }

  const BLOCKS = [
    { id: "timeline", label: "خط النهاردة", icon: "clock" },
    { id: "shop", label: "قايمة المشتريات", icon: "bag" },
    { id: "meds", label: "أدويتك النهاردة", icon: "pill" },
    { id: "exams", label: "امتحاناتك", icon: "graduation-cap" },
    { id: "diary", label: "يومياتي", icon: "feather" }
  ];

  function visible(id) {
    return !Array.isArray(state.hidden) || state.hidden.indexOf(id) === -1;
  }

  function label(id, fallback) {
    const custom = state.prefs && state.prefs.labels ? String(state.prefs.labels[id] || "").trim() : "";
    return custom || fallback;
  }

  function reminderOn(kind) {
    return !state.prefs || !state.prefs.reminders ? true : state.prefs.reminders[kind] !== false;
  }

  /* ---------- اليوم كخط زمني ---------- */

  function timelineItems() {
    const items = [];
    const store = window.MarsaStore;
    let tasks = [];
    try {
      tasks = store && store.todayTasks ? store.todayTasks() : [];
    } catch (error) {
      tasks = [];
    }
    tasks.forEach((task) => {
      const time = String(task.at || "").slice(11, 16);
      items.push({
        id: "task:" + task.id,
        kind: "task",
        time: /^\d{2}:\d{2}$/.test(time) ? time : "",
        title: task.text,
        note: task.category || "مهمة",
        done: Boolean(task.done),
        ref: task.id
      });
    });
    state.meds.forEach((med) => {
      (med.times || []).forEach((time) => {
        items.push({
          id: "med:" + med.id + "@" + time,
          kind: "med",
          time: time,
          title: med.name,
          note: med.dose || "جرعة",
          done: isTaken(med.id, time),
          ref: med.id,
          refTime: time
        });
      });
    });
    sortedExams().forEach((exam) => {
      const days = daysUntil(exam.date);
      if (days === null || days < 0 || days > 0) return;
      items.push({
        id: "exam:" + exam.id,
        kind: "exam",
        time: exam.time || "",
        title: exam.title,
        note: "امتحان النهاردة",
        done: false,
        ref: exam.id
      });
    });
    return items.sort((a, b) => {
      if (!a.time && !b.time) return 0;
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time.localeCompare(b.time);
    });
  }

  function timelineHTML() {
    const items = timelineItems();
    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
    const open = items.filter((item) => !item.done);
    const nextId = (open.find((item) => item.time && Number(item.time.slice(0, 2)) * 60 + Number(item.time.slice(3)) >= nowMinutes) || open[0] || {}).id;
    const icons = { task: "list-check", med: "pill", exam: "graduation-cap" };
    return `
      <section class="dy-block dy-timeline" aria-labelledby="dy-timeline-title">
        <div class="dy-block-head">
          <span class="dy-block-icon dy-icon-teal">${UI.icon("clock")}</span>
          <div>
            <h2 id="dy-timeline-title">${esc(label("timeline", "خط النهاردة"))}</h2>
            <p>${items.length ? `${UI.toArabicDigits(open.length)} حاجة مستنية من ${UI.toArabicDigits(items.length)}.` : "مفيش حاجة مسجّلة النهاردة."}</p>
          </div>
        </div>
        ${items.length ? `
          <ul class="dy-tl">
            ${items.map((item) => `
              <li class="dy-tl-row ${item.done ? "is-done" : ""} ${item.id === nextId ? "is-next" : ""}">
                <span class="dy-tl-time">${item.time ? esc(item.time) : "—"}</span>
                <button class="dy-check ${item.done ? "is-on" : ""}" type="button"
                  ${item.kind === "exam" ? "disabled" : `data-dy-tl="${item.kind}" data-dy-ref="${esc(item.ref)}" ${item.refTime ? `data-dy-time="${esc(item.refTime)}"` : ""}`}
                  aria-label="تم">${UI.icon("check")}</button>
                <span class="dy-row-main">
                  <strong>${UI.icon(icons[item.kind])} ${esc(item.title)}</strong>
                  <small>${esc(item.note)}</small>
                </span>
              </li>
            `).join("")}
          </ul>
        ` : `<p class="dy-empty">أول ما تضيفي مهمة أو دوا أو موعد، هيظهر هنا بالترتيب.</p>`}
      </section>
    `;
  }

  /* ---------- إضافة سريعة ---------- */

  function quickAddHTML() {
    return `
      <form class="dy-quick" data-dy-quick-form>
        <span class="dy-quick-title">${UI.icon("plus")} إضافة سريعة</span>
        <div class="dy-quick-row">
          <select class="input dy-quick-kind" name="kind" aria-label="نوع الإضافة">
            <option value="task">مهمة</option>
            <option value="med">دوا</option>
            <option value="shop">مشتريات</option>
          </select>
          <input class="input" name="text" type="text" maxlength="90" placeholder="اكتبي أي حاجة…" required aria-label="الإضافة">
        </div>
        <div class="dy-quick-row">
          <input class="input dy-quick-time" name="time" type="time" aria-label="الوقت (اختياري)">
          <input class="input dy-quick-price" name="price" type="number" min="0" step="1" placeholder="سعر" aria-label="السعر (للمشتريات)">
          <button class="btn btn-primary btn-sm" type="submit">ضيفي</button>
        </div>
        <small class="dy-hint">مهمة بوقت بتاخد تذكير تلقائي، والدوا بياخد تذكير يومي في وقته.</small>
      </form>
    `;
  }

  let state = blank();

  function load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      state = Object.assign(blank(), parsed || {});
      if (!Array.isArray(state.shop)) state.shop = [];
      if (!Array.isArray(state.meds)) state.meds = [];
      if (!Array.isArray(state.exams)) state.exams = [];
      if (!state.taken || typeof state.taken !== "object") state.taken = {};
      if (!Array.isArray(state.hidden)) state.hidden = [];
      if (!state.prefs || typeof state.prefs !== "object") state.prefs = blank().prefs;
      if (!Array.isArray(state.prefs.order)) state.prefs.order = blank().prefs.order;
      ["timeline", "shop", "meds", "exams", "diary"].forEach((id) => {
        if (state.prefs.order.indexOf(id) === -1) state.prefs.order.push(id);
      });
      if (!state.prefs.labels || typeof state.prefs.labels !== "object") state.prefs.labels = {};
      if (!state.prefs.reminders || typeof state.prefs.reminders !== "object") {
        state.prefs.reminders = { meds: true, exams: true, tasks: true };
      }
    } catch (error) {
      state = blank();
    }
    return state;
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Marsa daily: could not save", error);
    }
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function esc(value) {
    return UI.escapeHTML(String(value == null ? "" : value));
  }

  function todayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function arDate(date) {
    try {
      return date.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" });
    } catch (error) {
      return date.toLocaleDateString();
    }
  }

  function money(value) {
    const amount = Number(value) || 0;
    return `${UI.toArabicDigits(amount.toFixed(amount % 1 === 0 ? 0 : 1))} ج.م`;
  }

  function daysUntil(dateString) {
    if (!dateString) return null;
    const target = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function countdownLabel(days) {
    if (days === null) return "";
    if (days < 0) return "فات";
    if (days === 0) return "النهاردة";
    if (days === 1) return "بكرة";
    if (days === 2) return "بعد بكرة";
    return `باقي ${UI.toArabicDigits(days)} يوم`;
  }

  function monthSpent() {
    const store = life();
    const list = (store && store.state && store.state.expenses) || [];
    const key = todayKey().slice(0, 7);
    return list.reduce((sum, item) => {
      const stamp = String(item.date || item.at || item.createdAt || "");
      if (stamp.indexOf(key) !== 0) return sum;
      return sum + (Number(item.amount) || 0);
    }, 0);
  }

  function budgetLimit() {
    const store = life();
    const s = (store && store.state) || {};
    const limit = Number(s.budgetLimit || (s.budget && s.budget.limit) || 0);
    return limit > 0 ? limit : 0;
  }

  /* ---------------- shopping ---------------- */

  function shopTotal() {
    return state.shop.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);
  }

  function shopHTML() {
    const open = state.shop.filter((item) => !item.done);
    const done = state.shop.filter((item) => item.done);
    return `
      <section class="dy-block" aria-labelledby="dy-shop-title">
        <div class="dy-block-head">
          <span class="dy-block-icon dy-icon-sand">${UI.icon("bag")}</span>
          <div>
            <h2 id="dy-shop-title">${esc(label("shop", "قايمة المشتريات"))}</h2>
            <p>اكتبي اللي ناقص، وشطبيه وأنتِ في السوق.</p>
          </div>
          <span class="dy-block-count">${UI.toArabicDigits(open.length)}</span>
        </div>
        <form class="dy-inline-form" data-dy-shop-form>
          <input class="input" name="label" type="text" maxlength="80" placeholder="مثلاً: لبن، شامبو، أقلام" required aria-label="حاجة تشتريها">
          <input class="input dy-qty" name="qty" type="number" min="1" step="1" value="1" aria-label="الكمية">
          <input class="input dy-price" name="price" type="number" min="0" step="1" placeholder="سعر" aria-label="السعر التقريبي">
          <button class="btn btn-primary btn-sm" type="submit" aria-label="أضيفي للمشتريات">${UI.icon("plus")}</button>
        </form>
        ${state.shop.length ? `
          <ul class="dy-list">
            ${open.concat(done).map((item) => `
              <li class="dy-row ${item.done ? "is-done" : ""}">
                <button class="dy-check ${item.done ? "is-on" : ""}" type="button" data-dy-shop-toggle="${esc(item.id)}" aria-label="شطبي">${UI.icon("check")}</button>
                <span class="dy-row-main">
                  <strong>${esc(item.label)}</strong>
                  <small>${UI.toArabicDigits(item.qty || 1)} × ${item.price ? money(item.price) : "من غير سعر"}</small>
                </span>
                <button class="dy-mini" type="button" data-dy-shop-del="${esc(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
              </li>
            `).join("")}
          </ul>
          <div class="dy-foot-row">
            <span class="dy-total">التقدير: ${money(shopTotal())}</span>
            ${done.length ? `<button class="dy-link" type="button" data-dy-shop-clear>امسحي المشطوب</button>` : ""}
          </div>
        ` : `<p class="dy-empty">القايمة فاضية. أول حاجة تكتبيها هتظهر هنا.</p>`}
      </section>
    `;
  }

  /* ---------------- medicines ---------------- */

  function takenMap() {
    const key = todayKey();
    if (!state.taken[key]) state.taken[key] = [];
    return state.taken[key];
  }

  function isTaken(medId, time) {
    return takenMap().indexOf(`${medId}@${time}`) >= 0;
  }

  function medsHTML() {
    const list = state.meds;
    return `
      <section class="dy-block" aria-labelledby="dy-meds-title">
        <div class="dy-block-head">
          <span class="dy-block-icon dy-icon-coral">${UI.icon("pill")}</span>
          <div>
            <h2 id="dy-meds-title">${esc(label("meds", "أدويتك النهاردة"))}</h2>
            <p>دوسي على الجرعة لما تاخديها، والتذكير يوصلك في وقتها.</p>
          </div>
        </div>
        <form class="dy-inline-form dy-med-form" data-dy-med-form>
          <input class="input" name="name" type="text" maxlength="60" placeholder="اسم الدوا" required aria-label="اسم الدوا">
          <input class="input dy-dose" name="dose" type="text" maxlength="40" placeholder="الجرعة (قرص)" aria-label="الجرعة">
          <input class="input dy-times" name="times" type="text" placeholder="08:00, 20:00" aria-label="مواعيد الجرعات">
          <button class="btn btn-primary btn-sm" type="submit" aria-label="أضيفي دوا">${UI.icon("plus")}</button>
        </form>
        ${list.length ? `
          <ul class="dy-list">
            ${list.map((med) => `
              <li class="dy-row dy-med-row">
                <span class="dy-row-main">
                  <strong>${esc(med.name)}</strong>
                  <small>${esc(med.dose || "الجرعة المعتادة")}</small>
                  <span class="dy-chips">
                    ${(med.times || []).map((time) => `
                      <button class="dy-chip ${isTaken(med.id, time) ? "is-on" : ""}" type="button" data-dy-take="${esc(med.id)}" data-dy-time="${esc(time)}">
                        ${UI.icon("clock")} ${esc(time)}
                      </button>
                    `).join("")}
                  </span>
                </span>
                <button class="dy-mini ${med.remind ? "is-on" : ""}" type="button" data-dy-med-remind="${esc(med.id)}" aria-label="تذكير">${UI.icon("bell")}</button>
                <button class="dy-mini" type="button" data-dy-med-del="${esc(med.id)}" aria-label="حذف">${UI.icon("trash")}</button>
              </li>
            `).join("")}
          </ul>
        ` : `<p class="dy-empty">مفيش أدوية مسجّلة. لو بتاخدي حاجة بانتظام، سجّليها هنا.</p>`}
      </section>
    `;
  }

  /* ---------------- exams ---------------- */

  function sortedExams() {
    return state.exams
      .slice()
      .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  }

  function examsHTML() {
    const list = sortedExams();
    const upcoming = list.filter((exam) => (daysUntil(exam.date) ?? -1) >= 0);
    return `
      <section class="dy-block" aria-labelledby="dy-exams-title">
        <div class="dy-block-head">
          <span class="dy-block-icon dy-icon-teal">${UI.icon("graduation-cap")}</span>
          <div>
            <h2 id="dy-exams-title">${esc(label("exams", "امتحاناتك"))}</h2>
            <p>العدّاد بيحسب لك الباقي، والتذكير بيوصلك قبلها بيوم.</p>
          </div>
        </div>
        <form class="dy-inline-form dy-exam-form" data-dy-exam-form>
          <input class="input" name="title" type="text" maxlength="70" placeholder="اسم الامتحان" required aria-label="اسم الامتحان">
          <input class="input dy-date" name="date" type="date" required aria-label="تاريخ الامتحان">
          <input class="input dy-time" name="time" type="time" aria-label="وقت الامتحان">
          <button class="btn btn-primary btn-sm" type="submit" aria-label="أضيفي امتحان">${UI.icon("plus")}</button>
        </form>
        ${list.length ? `
          <ul class="dy-exam-list">
            ${list.map((exam) => {
              const days = daysUntil(exam.date);
              const soon = days !== null && days >= 0 && days <= 7;
              return `
                <li class="dy-exam ${soon ? "is-soon" : ""} ${days !== null && days < 0 ? "is-past" : ""}">
                  <span class="dy-exam-days">${esc(countdownLabel(days))}</span>
                  <span class="dy-row-main">
                    <strong>${esc(exam.title)}</strong>
                    <small>${esc(exam.date)}${exam.time ? ` • ${esc(exam.time)}` : ""}</small>
                  </span>
                  <button class="dy-mini ${exam.remind ? "is-on" : ""}" type="button" data-dy-exam-remind="${esc(exam.id)}" aria-label="تذكير">${UI.icon("bell")}</button>
                  <button class="dy-mini" type="button" data-dy-exam-del="${esc(exam.id)}" aria-label="حذف">${UI.icon("trash")}</button>
                </li>
              `;
            }).join("")}
          </ul>
          <p class="dy-foot-note">${upcoming.length ? `أقرب امتحان ${esc(countdownLabel(daysUntil(upcoming[0].date)))}.` : "كل الامتحانات المسجّلة خلصت."}</p>
        ` : `<p class="dy-empty">سجّلي أول امتحان وهتلاقي العدّاد هنا.</p>`}
      </section>
    `;
  }

  /* ---------------- diary ---------------- */

  function journalList() {
    const store = life();
    const entries = (store && store.state && store.state.journal) || [];
    return entries.slice(0, 3);
  }

  function diaryHTML() {
    const entries = journalList();
    return `
      <section class="dy-block" aria-labelledby="dy-diary-title">
        <div class="dy-block-head">
          <span class="dy-block-icon dy-icon-plum">${UI.icon("feather")}</span>
          <div>
            <h2 id="dy-diary-title">${esc(label("diary", "يومياتي"))}</h2>
            <p>سطرين عن يومك، مش لازم يكونوا مكتوبين حلو.</p>
          </div>
        </div>
        <form class="dy-diary" data-dy-diary-form>
          <div class="dy-moods" role="group" aria-label="مزاجك النهاردة">
            ${MOODS.map((mood) => `
              <button class="dy-mood" type="button" data-dy-mood="${esc(mood.id)}">${UI.icon(mood.icon)} ${esc(mood.id)}</button>
            `).join("")}
          </div>
          <textarea class="textarea" name="body" rows="3" maxlength="600" placeholder="النهاردة كان يوم…" aria-label="يومياتك"></textarea>
          <div class="dy-diary-actions">
            <button class="btn btn-primary btn-sm" type="submit">احفظي اليوم</button>
            <span class="dy-hint" data-dy-diary-hint>بيتحفظ على جهازك بس.</span>
          </div>
        </form>
        ${entries.length ? `
          <ul class="dy-list dy-journal">
            ${entries.map((entry) => `
              <li class="dy-row">
                <span class="dy-row-main">
                  <strong>${esc(entry.title || "صفحة")} • ${esc(entry.mood || "هادية")}</strong>
                  <small>${esc(new Date(entry.createdAt).toLocaleDateString("ar-EG", { day: "numeric", month: "long" }))}</small>
                  <span class="dy-snippet">${esc(String(entry.body || "").slice(0, 110))}</span>
                </span>
                <button class="dy-mini" type="button" data-dy-journal-del="${esc(entry.id)}" aria-label="حذف">${UI.icon("trash")}</button>
              </li>
            `).join("")}
          </ul>
        ` : `<p class="dy-empty">مفيش صفحات لسه. أول سطر بيفتح الباب.</p>`}
      </section>
    `;
  }

  /* ---------------- page ---------------- */

  function todaySummary() {
    const parts = [];
    try {
      const tasks = window.MarsaStore && window.MarsaStore.todayTasks ? window.MarsaStore.todayTasks() : [];
      const open = tasks.filter((task) => !task.done).length;
      if (open) parts.push(`${UI.toArabicDigits(open)} مهمة مستنية`);
      const sessions = UI.todaySessions ? UI.todaySessions() : [];
      if (sessions && sessions.length) parts.push(`${UI.toArabicDigits(sessions.length)} موعد`);
    } catch (error) {
      /* keep the line empty if the stores are not ready */
    }
    if (!parts.length) return "النهاردة مفيش مواعيد ولا مهام مستنية — يوم هادي.";
    return `النهاردة عندك ${parts.join(" و")}.`;
  }

  function quickTilesHTML() {
    const limit = budgetLimit();
    const spent = monthSpent();
    const moneyCopy = spent > 0
      ? limit
        ? `${money(Math.max(0, limit - spent))} باقية من ${money(limit)}`
        : `${money(spent)} مصروف الشهر`
      : "لسه مفيش مصاريف الشهر";
    const nearest = sortedExams().filter((exam) => (daysUntil(exam.date) ?? -1) >= 0)[0];
    const openShop = state.shop.filter((item) => !item.done).length;
    const medsCount = state.meds.length;
    return `
      <div class="dy-tiles">
        <a class="dy-tile" href="#/today">
          <span class="dy-tile-icon dy-icon-teal">${UI.icon("wallet")}</span>
          <strong>مصروفي</strong>
          <small>${esc(moneyCopy)}</small>
        </a>
        ${visible("shop") ? `<a class="dy-tile" href="#/daily" data-dy-scroll="dy-shop-title">
          <span class="dy-tile-icon dy-icon-sand">${UI.icon("bag")}</span>
          <strong>المشتريات</strong>
          <small>${openShop ? `${UI.toArabicDigits(openShop)} حاجة ناقصة` : "القايمة فاضية"}</small>
        </a>` : ""}
        ${visible("meds") ? `<a class="dy-tile" href="#/daily" data-dy-scroll="dy-meds-title">
          <span class="dy-tile-icon dy-icon-coral">${UI.icon("pill")}</span>
          <strong>الأدوية</strong>
          <small>${medsCount ? `${UI.toArabicDigits(medsCount)} دوا مسجّل` : "مفيش أدوية"}</small>
        </a>` : ""}
        ${visible("exams") ? `<a class="dy-tile" href="#/daily" data-dy-scroll="dy-exams-title">
          <span class="dy-tile-icon dy-icon-plum">${UI.icon("graduation-cap")}</span>
          <strong>أقرب امتحان</strong>
          <small>${nearest ? esc(countdownLabel(daysUntil(nearest.date))) : "مفيش امتحانات"}</small>
        </a>` : ""}
      </div>
    `;
  }

  function render() {
    load();
    const now = new Date();
    const owner = window.MarsaProfile && window.MarsaProfile.state ? String(window.MarsaProfile.state.owner || "").trim() : "";
    return `
      <div class="page page-width dy-page">
        <section class="dy-hero reveal">
          <span class="dy-hero-glow" aria-hidden="true"></span>
          <span class="eyebrow eyebrow-teal">حاجاتك اليومية</span>
          <h1>يومي<span>.</span></h1>
          <p>${esc(arDate(now))} — مساحة صغيرة تجمع اللي بتحتاجيه كل يوم: مشترياتك، أدويتك، امتحاناتك، وسطرين عن يومك.</p>
          <p class="dy-hero-line">${owner ? `حاجة صغيرة كل يوم يا ${esc(owner)}، أحسن من خطة كبيرة مش بتتعمل.` : "حاجة صغيرة كل يوم، أحسن من خطة كبيرة مش بتتعمل."}</p>
          <p class="dy-today-line">${esc(todaySummary())}</p>
          <button class="dy-customize" type="button" data-dy-customize>${UI.icon("sliders")} تخصيص الصفحة</button>
        </section>

        ${quickTilesHTML()}

        ${quickAddHTML()}

        <div class="dy-grid">
          ${(state.prefs.order || [])
            .filter((id) => visible(id))
            .map((id) => {
              if (id === "timeline") return timelineHTML();
              if (id === "shop") return shopHTML();
              if (id === "meds") return medsHTML();
              if (id === "exams") return examsHTML();
              if (id === "diary") return diaryHTML();
              return "";
            })
            .join("")}
        </div>

        <section class="dy-links reveal" aria-labelledby="dy-links-title">
          <h2 id="dy-links-title">حاجات بتحبيها</h2>
          <div class="dy-link-grid">
            <a class="dy-link-card" href="#/novels"><span>${UI.icon("book")}</span> روايات</a>
            <a class="dy-link-card" href="#/sea"><span>${UI.icon("waves")}</span> البحر</a>
            <a class="dy-link-card" href="#/life"><span>${UI.icon("shirt")}</span> حياتي</a>
            <a class="dy-link-card" href="#/you"><span>${UI.icon("heart")}</span> حاجات تخصك</a>
            <a class="dy-link-card" href="#/memorial"><span>${UI.icon("flame")}</span> ركن الذكرى</a>
          </div>
        </section>
      </div>
    `;
  }

  /* ---------------- behaviour ---------------- */

  function syncReminders() {
    if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
  }

  function toggleMedReminder(medId) {
    const store = life();
    const med = state.meds.find((item) => item.id === medId);
    if (!med || !store) return;
    const existing = (store.state.reminders || []).filter((reminder) => reminder.medId === medId);
    if (med.remind && existing.length) {
      existing.forEach((reminder) => store.deleteReminder(reminder.id));
      med.remind = false;
      save();
      syncReminders();
      UI.toast("شلنا تذكير الدوا.");
      return;
    }
    const times = (med.times || []).filter(Boolean);
    if (!times.length) {
      UI.toast("اكتبي وقت الجرعة الأول، مثلاً 08:00.", "warning");
      return;
    }
    times.forEach((time) => {
      const at = `${todayKey()}T${time.length === 4 ? `0${time}` : time}`;
      store.addReminder({
        title: `دوا: ${med.name}`,
        at: at,
        repeat: "daily",
        kind: "med",
        medId: med.id
      });
    });
    med.remind = true;
    save();
    syncReminders();
    UI.toast("هنفكّرك بمواعيد الدوا كل يوم.", "success");
  }

  function toggleExamReminder(examId) {
    const store = life();
    const exam = state.exams.find((item) => item.id === examId);
    if (!exam || !store) return;
    const existing = (store.state.reminders || []).find((reminder) => reminder.examId === examId);
    if (existing) {
      store.deleteReminder(existing.id);
      exam.remind = false;
      save();
      syncReminders();
      UI.toast("شلنا تذكير الامتحان.");
      return;
    }
    const date = new Date(`${exam.date}T09:00:00`);
    if (Number.isNaN(date.getTime())) {
      UI.toast("تاريخ الامتحان مش واضح.", "warning");
      return;
    }
    date.setDate(date.getDate() - 1);
    const pad = (n) => String(n).padStart(2, "0");
    const at = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T09:00`;
    store.addReminder({
      title: `امتحان بكرة: ${exam.title}`,
      at: at,
      repeat: "none",
      kind: "exam",
      examId: exam.id
    });
    exam.remind = true;
    save();
    syncReminders();
    UI.toast("هنفكّرك قبل الامتحان بيوم.", "success");
  }

  function mount(root) {
    load();
    let mood = MOODS[0].id;

    root.addEventListener("submit", (event) => {
      const quick = event.target.closest("[data-dy-quick-form]");
      if (quick) {
        event.preventDefault();
        const kind = quick.elements.kind.value;
        const text = String(quick.elements.text.value || "").trim();
        const time = String(quick.elements.time.value || "");
        const price = Number(quick.elements.price.value) || 0;
        if (!text) return;
        if (kind === "task") {
          const store = window.MarsaStore;
          if (!store) return;
          const at = time ? `${todayKey()}T${time}` : "";
          const task = store.addTask(text, "دراسة", { at: at });
          if (at && reminderOn("tasks") && life()) {
            life().addReminder({ title: `مهمة: ${text}`, at: at, repeat: "none", kind: "task", taskId: task ? task.id : "" });
            syncReminders();
          }
        } else if (kind === "med") {
          state.meds.unshift({
            id: uid("med"),
            name: text,
            dose: "",
            times: time ? [time] : [],
            remind: false,
            createdAt: new Date().toISOString()
          });
        } else {
          state.shop.unshift({
            id: uid("shop"),
            label: text,
            qty: 1,
            price: price,
            done: false,
            createdAt: new Date().toISOString()
          });
        }
        save();
        repaint(root);
        UI.toast("اتضافت.", "success");
        return;
      }

      const shopForm = event.target.closest("[data-dy-shop-form]");
      if (shopForm) {
        event.preventDefault();
        const label = String(shopForm.querySelector("[name=label]").value || "").trim();
        if (!label) return;
        state.shop.unshift({
          id: uid("shop"),
          label: label,
          qty: Math.max(1, Number(shopForm.querySelector("[name=qty]").value) || 1),
          price: Number(shopForm.querySelector("[name=price]").value) || 0,
          done: false,
          createdAt: new Date().toISOString()
        });
        save();
        repaint(root);
        UI.toast("اتضافت للقايمة.", "success");
        return;
      }

      const medForm = event.target.closest("[data-dy-med-form]");
      if (medForm) {
        event.preventDefault();
        const name = String(medForm.querySelector("[name=name]").value || "").trim();
        if (!name) return;
        const times = String(medForm.querySelector("[name=times]").value || "")
          .split(/[,،\s]+/)
          .map((part) => part.trim())
          .filter((part) => /^\d{1,2}:\d{2}$/.test(part))
          .map((part) => (part.length === 4 ? `0${part}` : part));
        state.meds.unshift({
          id: uid("med"),
          name: name,
          dose: String(medForm.querySelector("[name=dose]").value || "").trim(),
          times: times,
          remind: false,
          createdAt: new Date().toISOString()
        });
        save();
        repaint(root);
        UI.toast(times.length ? "اتسجّل الدوا." : "اتسجّل الدوا. اكتبي وقت الجرعة لو عايزة تذكير.", "success");
        return;
      }

      const examForm = event.target.closest("[data-dy-exam-form]");
      if (examForm) {
        event.preventDefault();
        const title = String(examForm.querySelector("[name=title]").value || "").trim();
        const date = String(examForm.querySelector("[name=date]").value || "");
        if (!title || !date) return;
        state.exams.push({
          id: uid("exam"),
          title: title,
          date: date,
          time: String(examForm.querySelector("[name=time]").value || ""),
          remind: false,
          createdAt: new Date().toISOString()
        });
        save();
        repaint(root);
        UI.toast("اتضاف الامتحان، والعدّاد بدأ.", "success");
        return;
      }

      const diaryForm = event.target.closest("[data-dy-diary-form]");
      if (diaryForm) {
        event.preventDefault();
        const body = String(diaryForm.querySelector("[name=body]").value || "").trim();
        const store = life();
        if (!body) {
          UI.toast("اكتبي سطر واحد بس عن يومك.", "warning");
          return;
        }
        if (!store) {
          UI.toast("المخزن مش جاهز، جرّبي تحديث الصفحة.", "warning");
          return;
        }
        const entry = store.addJournal({ title: "يومية", body: body, mood: mood });
        if (!entry) return;
        diaryForm.reset();
        repaint(root);
        UI.toast("اتحفظت صفحة النهاردة.", "success");
        return;
      }
    });

    root.addEventListener("click", (event) => {
      const scroll = event.target.closest("[data-dy-scroll]");
      if (scroll) {
        const target = document.getElementById(scroll.dataset.dyScroll);
        if (target) {
          event.preventDefault();
          window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
        }
        return;
      }

      const customize = event.target.closest("[data-dy-customize]");
      if (customize) {
        openCustomize(root);
        return;
      }

      const tl = event.target.closest("[data-dy-tl]");
      if (tl) {
        if (tl.dataset.dyTl === "task") {
          if (window.MarsaStore) window.MarsaStore.toggleTask(tl.dataset.dyRef);
        } else if (tl.dataset.dyTl === "med") {
          const key = `${tl.dataset.dyRef}@${tl.dataset.dyTime}`;
          const list = takenMap();
          const at = list.indexOf(key);
          if (at >= 0) list.splice(at, 1);
          else list.push(key);
        }
        save();
        repaint(root);
        return;
      }

      const moodButton = event.target.closest("[data-dy-mood]");
      if (moodButton) {
        mood = moodButton.dataset.dyMood;
        root.querySelectorAll("[data-dy-mood]").forEach((button) => {
          button.classList.toggle("is-on", button.dataset.dyMood === mood);
        });
        return;
      }

      const shopToggle = event.target.closest("[data-dy-shop-toggle]");
      if (shopToggle) {
        const item = state.shop.find((row) => row.id === shopToggle.dataset.dyShopToggle);
        if (item) {
          item.done = !item.done;
          save();
          repaint(root);
        }
        return;
      }

      const shopDel = event.target.closest("[data-dy-shop-del]");
      if (shopDel) {
        state.shop = state.shop.filter((row) => row.id !== shopDel.dataset.dyShopDel);
        save();
        repaint(root);
        return;
      }

      const shopClear = event.target.closest("[data-dy-shop-clear]");
      if (shopClear) {
        state.shop = state.shop.filter((row) => !row.done);
        save();
        repaint(root);
        return;
      }

      const take = event.target.closest("[data-dy-take]");
      if (take) {
        const key = `${take.dataset.dyTake}@${take.dataset.dyTime}`;
        const list = takenMap();
        const at = list.indexOf(key);
        if (at >= 0) list.splice(at, 1);
        else list.push(key);
        save();
        repaint(root);
        return;
      }

      const medRemind = event.target.closest("[data-dy-med-remind]");
      if (medRemind) {
        toggleMedReminder(medRemind.dataset.dyMedRemind);
        repaint(root);
        return;
      }

      const medDel = event.target.closest("[data-dy-med-del]");
      if (medDel) {
        const store = life();
        const id = medDel.dataset.dyMedDel;
        if (store) {
          (store.state.reminders || []).filter((reminder) => reminder.medId === id)
            .forEach((reminder) => store.deleteReminder(reminder.id));
          syncReminders();
        }
        state.meds = state.meds.filter((row) => row.id !== id);
        save();
        repaint(root);
        return;
      }

      const examRemind = event.target.closest("[data-dy-exam-remind]");
      if (examRemind) {
        toggleExamReminder(examRemind.dataset.dyExamRemind);
        repaint(root);
        return;
      }

      const examDel = event.target.closest("[data-dy-exam-del]");
      if (examDel) {
        const store = life();
        const id = examDel.dataset.dyExamDel;
        if (store) {
          (store.state.reminders || []).filter((reminder) => reminder.examId === id)
            .forEach((reminder) => store.deleteReminder(reminder.id));
          syncReminders();
        }
        state.exams = state.exams.filter((row) => row.id !== id);
        save();
        repaint(root);
        return;
      }

      const journalDel = event.target.closest("[data-dy-journal-del]");
      if (journalDel) {
        const store = life();
        if (store) store.deleteJournal(journalDel.dataset.dyJournalDel);
        repaint(root);
        return;
      }
    });
  }

  function openCustomize(root) {
    const rows = (state.prefs.order || []).map((id) => {
      const meta = BLOCKS.find((block) => block.id === id) || { id: id, label: id, icon: "layers" };
      return `
        <li class="dy-custom-row" data-dy-row="${id}">
          <label class="dy-custom-toggle">
            <input type="checkbox" data-dy-row-show ${visible(id) ? "checked" : ""}>
            <span>${UI.icon(meta.icon)}</span>
          </label>
          <input class="input dy-custom-input" type="text" maxlength="24" data-dy-row-label
            value="${UI.escapeAttr(state.prefs.labels[id] || "")}" placeholder="${UI.escapeAttr(meta.label)}" aria-label="اسم القسم">
          <span class="dy-custom-move">
            <button type="button" data-dy-move="up" aria-label="اطلعي">▲</button>
            <button type="button" data-dy-move="down" aria-label="انزلي">▼</button>
          </span>
        </li>
      `;
    }).join("");
    UI.openModal({
      eyebrow: "يومي",
      title: "الصفحة على مزاجك",
      size: "narrow",
      body: `
        <p class="dy-custom-note">رتبي الأقسام، سمّيها زي ما تحبي، واختاري اللي يظهر. اللي تشيليه بيتخفي بس — بياناته بتفضل محفوظة على جهازك.</p>
        <ul class="dy-custom-list" data-dy-custom-list>${rows}</ul>
        <div class="dy-custom-reminders">
          <span class="dy-custom-sub">التذكيرات</span>
          <label class="dy-custom-check"><input type="checkbox" data-dy-remind="tasks" ${reminderOn("tasks") ? "checked" : ""}> مهمة بوقت</label>
          <label class="dy-custom-check"><input type="checkbox" data-dy-remind="meds" ${reminderOn("meds") ? "checked" : ""}> مواعيد الدوا</label>
          <label class="dy-custom-check"><input type="checkbox" data-dy-remind="exams" ${reminderOn("exams") ? "checked" : ""}> الامتحانات</label>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-dy-custom-save>احفظي</button>
          <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
        </div>
      `,
      onMount(body, dialog) {
        const list = body.querySelector("[data-dy-custom-list]");
        list.addEventListener("click", (event) => {
          const move = event.target.closest("[data-dy-move]");
          if (!move) return;
          const row = move.closest("[data-dy-row]");
          if (!row) return;
          if (move.dataset.dyMove === "up" && row.previousElementSibling) {
            list.insertBefore(row, row.previousElementSibling);
          } else if (move.dataset.dyMove === "down" && row.nextElementSibling) {
            list.insertBefore(row.nextElementSibling, row);
          }
        });
        body.querySelector("[data-dy-custom-save]").addEventListener("click", () => {
          const order = [];
          const labels = {};
          const hidden = [];
          body.querySelectorAll("[data-dy-row]").forEach((row) => {
            const id = row.dataset.dyRow;
            order.push(id);
            if (!row.querySelector("[data-dy-row-show]").checked) hidden.push(id);
            const custom = row.querySelector("[data-dy-row-label]").value.trim();
            if (custom) labels[id] = custom;
          });
          const reminders = {};
          body.querySelectorAll("[data-dy-remind]").forEach((box) => {
            reminders[box.dataset.dyRemind] = box.checked;
          });
          state.prefs = { order: order, labels: labels, reminders: reminders };
          state.hidden = hidden;
          save();
          dialog.close();
          repaint(root);
          UI.toast("اتحفظ ترتيبك.", "success");
        });
      }
    });
  }

  function repaint(root) {
    const page = root.querySelector(".dy-page");
    if (!page) return;
    const holder = document.createElement("div");
    holder.innerHTML = render();
    const fresh = holder.firstElementChild;
    page.replaceWith(fresh);
    UI.setupReveal(fresh);
  }

  function snapshot() {
    load();
    const taken = takenMap();
    return {
      tasks: (function () {
        try {
          return (window.MarsaStore && window.MarsaStore.todayTasks ? window.MarsaStore.todayTasks() : []).map((task) => ({
            text: task.text,
            done: Boolean(task.done),
            at: String(task.at || "").slice(11, 16)
          }));
        } catch (error) {
          return [];
        }
      })(),
      meds: state.meds.map((med) => ({
        name: med.name,
        dose: med.dose || "",
        times: (med.times || []).map((time) => ({ time: time, taken: taken.indexOf(`${med.id}@${time}`) >= 0 }))
      })),
      exams: state.exams.map((exam) => ({ title: exam.title, date: exam.date, time: exam.time || "", days: daysUntil(exam.date) })),
      shop: state.shop.map((item) => ({ label: item.label, qty: item.qty || 1, price: Number(item.price) || 0, done: Boolean(item.done) })),
      shopTotal: shopTotal()
    };
  }

  window.MarsaDaily = { snapshot: snapshot };

  window.MarsaPages = window.MarsaPages || {};
  window.MarsaPages.daily = { render, mount };
})();
