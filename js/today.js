/* ============================================================
   Marsa — today: prayer, daily pulse and a unified calendar
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;
  const Main = window.MarsaStore;
  const Data = window.MARSA_DATA;

  const WEEKDAYS = ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"];

  const state = {
    month: new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12, 0, 0, 0),
    selected: dateKey(new Date())
  };

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function dateKey(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseKey(key) {
    const parts = String(key || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function monthStart() {
    return new Date(state.month.getFullYear(), state.month.getMonth(), 1, 12, 0, 0, 0);
  }

  function monthLabel() {
    return UI.formatDate(monthStart(), { month: "long", year: "numeric" });
  }

  function hijriLabel(date) {
    try {
      return new Intl.DateTimeFormat("ar-EG-u-ca-islamic-umalqura", {
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(date);
    } catch (error) {
      return "";
    }
  }

  function greeting() {
    const hour = new Date().getHours();
    if (hour < 5) return "ليلة هادئة";
    if (hour < 12) return "صباح الخير";
    if (hour < 17) return "نهارك هادئ";
    if (hour < 21) return "مساء الخير";
    return "ليلة هادئة";
  }

  function nextReminder() {
    if (!window.MarsaReminders) return null;
    const now = Date.now();
    return Store.state.reminders
      .map((reminder) => {
        const at = window.MarsaReminders.nextReminderAt(reminder);
        return at && at > now ? { reminder, at } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.at - b.at)[0] || null;
  }

  function cycle() {
    return window.MarsaWellbeing && window.MarsaWellbeing.cycleInfo ? window.MarsaWellbeing.cycleInfo() : null;
  }

  function budget() {
    return window.MarsaFinance && window.MarsaFinance.totals ? window.MarsaFinance.totals() : null;
  }

  function water() {
    return window.MarsaWellbeing && window.MarsaWellbeing.hydrationInfo ? window.MarsaWellbeing.hydrationInfo() : null;
  }

  function tasks() {
    const list = Main.todayTasks();
    return {
      total: list.length,
      done: list.filter((task) => task.done).length
    };
  }

  function minutesOf(value) {
    const parts = String(value || "00:00").split(":").map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  }

  function eventsForMonth(year, month) {
    const map = new Map();
    const start = new Date(year, month, 1, 0, 0, 0, 0).getTime();
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();

    function add(key, event) {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }

    Store.state.reminders.forEach((reminder) => {
      if (!window.MarsaReminders) return;
      const occurrences = window.MarsaReminders.occurrencesInRange(reminder, start, end);
      occurrences.forEach((ms) => {
        const date = new Date(ms);
        add(dateKey(date), {
          id: `reminder-${reminder.id}-${ms}`,
          type: "reminder",
          icon: "bell",
          title: reminder.title,
          time: UI.formatTime(date),
          sort: date.getHours() * 60 + date.getMinutes(),
          meta: window.MarsaReminders.repeatLabel(reminder)
        });
      });
    });

    (Main.state.sessions || []).forEach((session) => {
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day, 12, 0, 0, 0);
        if (date.getDay() !== Number(session.day)) continue;
        add(dateKey(date), {
          id: `session-${session.id}-${day}`,
          type: "session",
          icon: "graduation-cap",
          title: session.title,
          time: UI.formatClock(session.start),
          sort: minutesOf(session.start),
          meta: [session.type, session.place].filter(Boolean).join(" • ")
        });
      }
    });

    const cycleInfo = cycle();
    if (cycleInfo) {
      cycleInfo.upcoming.forEach((periodStart) => {
        for (let offset = 0; offset < cycleInfo.periodLength; offset += 1) {
          const date = new Date(periodStart.getTime());
          date.setDate(date.getDate() + offset);
          if (date.getMonth() !== month || date.getFullYear() !== year) continue;
          add(dateKey(date), {
            id: `cycle-${dateKey(date)}`,
            type: "cycle",
            icon: "venus",
            title: "دورة متوقعة",
            time: "طوال اليوم",
            sort: -1,
            meta: offset === 0 ? "بداية تقديرية" : "أيام الدورة"
          });
        }
      });
    }

    const trip = Store.state.safeTrip;
    if (trip && trip.active && trip.expectedAt) {
      const arrival = new Date(trip.expectedAt);
      if (arrival.getTime() >= start && arrival.getTime() <= end) {
        add(dateKey(arrival), {
          id: "trip-arrival",
          type: "trip",
          icon: "map-pin",
          title: `رحلة إلى ${trip.destination || "وجهتك"}`,
          time: UI.formatTime(arrival),
          sort: arrival.getHours() * 60 + arrival.getMinutes(),
          meta: "وقت الوصول المتوقع"
        });
      }
    }

    (Store.state.capsules || []).forEach((capsule) => {
      if (!capsule.openAt) return;
      const parts = String(capsule.openAt).split("-").map(Number);
      if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) return;
      if (parts[0] !== year || parts[1] - 1 !== month) return;
      add(capsule.openAt, {
        id: `capsule-${capsule.id}`,
        type: "capsule",
        icon: "gift",
        title: capsule.title || "رسالة من الماضي",
        time: "٩:٠٠ ص",
        sort: 540,
        meta: "تُفتح اليوم"
      });
    });

    map.forEach((events) => events.sort((a, b) => a.sort - b.sort));
    return map;
  }

  function eventDots(events) {
    if (!events || !events.length) return "";
    const dots = events.slice(0, 3).map((event) => `<span class="calendar-dot is-${event.type}"></span>`).join("");
    const more = events.length > 3 ? `<span class="calendar-dot-more">+${UI.toArabicDigits(events.length - 3)}</span>` : "";
    return `<span class="calendar-dots">${dots}${more}</span>`;
  }

  function calendarCell(date, events, todayKey) {
    const key = dateKey(date);
    const classes = [
      "calendar-day",
      key === todayKey ? "is-today" : "",
      key === state.selected ? "is-selected" : "",
      events && events.length ? "has-events" : ""
    ].filter(Boolean).join(" ");
    return `
      <button class="${classes}" type="button" data-calendar-day="${key}" aria-label="${UI.escapeAttr(UI.formatDate(date, { weekday: "long", day: "numeric", month: "long" }))}">
        <span class="calendar-day-number">${UI.toArabicDigits(date.getDate())}</span>
        ${eventDots(events)}
      </button>
    `;
  }

  function agendaHTML(events, selectedDate) {
    if (!events || !events.length) {
      return `
        <div class="calendar-empty">
          ${UI.icon("leaf")}
          <p>لا شيء مسجّل في هذا اليوم. مساحة هادئة لك.</p>
          <button class="btn btn-soft btn-sm" type="button" data-add-reminder="${dateKey(selectedDate)}">${UI.icon("plus")} أضيفي تذكيرًا</button>
        </div>
      `;
    }
    return `
      <div class="calendar-agenda-list">
        ${events.map((event) => `
          <article class="calendar-event is-${event.type}">
            <span class="calendar-event-icon">${UI.icon(event.icon || "calendar")}</span>
            <div class="calendar-event-copy">
              <strong>${UI.escapeHTML(event.title)}</strong>
              <small>${UI.escapeHTML(event.time || "")}${event.meta ? ` • ${UI.escapeHTML(event.meta)}` : ""}</small>
            </div>
          </article>
        `).join("")}
      </div>
      <button class="btn btn-ghost btn-sm calendar-add" type="button" data-add-reminder="${dateKey(selectedDate)}">${UI.icon("plus")} أضيفي تذكيرًا آخر</button>
    `;
  }

  function calendarHTML() {
    const start = monthStart();
    const year = start.getFullYear();
    const month = start.getMonth();
    const events = eventsForMonth(year, month);
    const todayKey = dateKey(new Date());
    const firstDay = new Date(year, month, 1, 12, 0, 0, 0);
    const offset = (firstDay.getDay() + 1) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let index = 0; index < 42; index += 1) {
      const dayNumber = index - offset + 1;
      if (dayNumber < 1 || dayNumber > daysInMonth) {
        cells.push(`<span class="calendar-day is-empty" aria-hidden="true"></span>`);
        continue;
      }
      const date = new Date(year, month, dayNumber, 12, 0, 0, 0);
      cells.push(calendarCell(date, events.get(dateKey(date)) || [], todayKey));
    }
    const selectedDate = parseKey(state.selected);
    const selectedEvents = events.get(state.selected) || [];

    return `
      <section class="card calendar-card reveal" id="calendar-card">
        <div class="calendar-head">
          <div>
            <span class="eyebrow eyebrow-teal">التقويم</span>
            <h2>${UI.escapeHTML(monthLabel())}</h2>
            <p>تذكيراتك، محاضراتك، دورتك، ورحلاتك في مكان واحد.</p>
          </div>
          <div class="calendar-nav">
            <button class="icon-btn icon-btn-sm" type="button" data-calendar-prev aria-label="الشهر السابق">${UI.icon("chevron-right")}</button>
            <button class="calendar-today-btn" type="button" data-calendar-today>اليوم</button>
            <button class="icon-btn icon-btn-sm" type="button" data-calendar-next aria-label="الشهر التالي">${UI.icon("chevron-left")}</button>
          </div>
        </div>
        <div class="calendar-weekdays">${WEEKDAYS.map((day) => `<span>${day}</span>`).join("")}</div>
        <div class="calendar-grid">${cells.join("")}</div>
        <div class="calendar-selected">
          <div class="calendar-selected-head">
            <div>
              <span class="eyebrow eyebrow-warm">${UI.formatDate(selectedDate, { weekday: "long" })}</span>
              <h3>${UI.formatDate(selectedDate, { day: "numeric", month: "long" })}</h3>
            </div>
            <span class="calendar-selected-count">${selectedEvents.length ? `${UI.toArabicDigits(selectedEvents.length)} أحداث` : "يوم هادئ"}</span>
          </div>
          ${agendaHTML(selectedEvents, selectedDate)}
        </div>
      </section>
    `;
  }

  function reminderRow(item) {
    const date = new Date(item.at);
    const todayKey = dateKey(new Date());
    const key = dateKey(date);
    const dayLabel = key === todayKey ? "اليوم" : UI.formatDate(date, { weekday: "short", day: "numeric", month: "short" });
    return `
      <article class="today-reminder-row">
        <span class="today-reminder-icon">${UI.icon(item.reminder.kind === "prayer" ? "moon" : item.reminder.kind === "care" ? "heart" : item.reminder.kind === "task" ? "list-check" : "bell")}</span>
        <div class="today-reminder-copy">
          <strong>${UI.escapeHTML(item.reminder.title)}</strong>
          <small>${dayLabel} • ${UI.formatTime(date)} • ${UI.escapeHTML(window.MarsaReminders.repeatLabel(item.reminder))}</small>
        </div>
        <button class="icon-btn icon-btn-sm danger" type="button" data-delete-reminder="${UI.escapeAttr(item.reminder.id)}" aria-label="حذف التذكير">${UI.icon("trash")}</button>
      </article>
    `;
  }

  function remindersHTML() {
    const now = Date.now();
    const upcoming = Store.state.reminders
      .map((reminder) => {
        const at = window.MarsaReminders.nextReminderAt(reminder);
        return at && at > now ? { reminder, at } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.at - b.at)
      .slice(0, 6);
    const native = window.MarsaNative && window.MarsaNative.available();
    const enabled = window.MarsaNative && window.MarsaNative.notificationsEnabled();
    const exact = native && window.MarsaNative.canScheduleExactAlarms ? window.MarsaNative.canScheduleExactAlarms() : null;
    const note = native
      ? (enabled
        ? (exact === false ? "الإشعارات مفعّلة، لكن أندرويد يقيّد المنبهات الدقيقة. اسمحي بها من الإعدادات لتصلك في وقتها." : "الإشعارات تعمل حتى لو كان التطبيق مقفولًا.")
        : "فعّلي إذن الإشعارات ليصلك التنبيه والتطبيق مقفول.")
      : "في المتصفح تعمل التذكيرات أثناء فتح التطبيق. في تطبيق أندرويد تعمل حتى مع إغلاقه.";
    return `
      <section class="card today-reminders-card reveal" data-today-reminders>
        <div class="today-reminders-head">
          <div>
            <span class="eyebrow eyebrow-warm">تذكيراتك</span>
            <h2>لا تحمليها في رأسك.</h2>
            <p>${UI.escapeHTML(note)}</p>
          </div>
          <div class="today-reminders-actions">
            ${native && !enabled ? `<button class="btn btn-soft btn-sm" type="button" data-enable-notifications>${UI.icon("bell")} فعّلي الإشعارات</button>` : ""}
            ${native && exact === false ? `<button class="btn btn-ghost btn-sm" type="button" data-enable-exact-alarms>${UI.icon("clock")} المنبهات الدقيقة</button>` : ""}
            <button class="btn btn-primary btn-sm" type="button" data-add-reminder="${state.selected}">${UI.icon("plus")} تذكير جديد</button>
          </div>
        </div>
        <div class="today-reminder-list">
          ${upcoming.length ? upcoming.map(reminderRow).join("") : `
            <div class="today-reminder-empty">
              ${UI.icon("bell")}
              <p>لا تذكيرات قادمة. أضيفي واحدًا صغيرًا، وارتاحي.</p>
            </div>
          `}
        </div>
      </section>
    `;
  }

  function pulseCard(config) {
    const content = `
      <span class="today-pulse-icon ${config.tone || ""}">${UI.icon(config.icon)}</span>
      <span class="today-pulse-copy">
        <small>${UI.escapeHTML(config.label)}</small>
        <strong>${config.value}</strong>
        <span>${config.sub || ""}</span>
      </span>
      <span class="today-pulse-arrow">${UI.icon("chevron-left")}</span>
    `;
    if (config.scroll) {
      return `<button class="today-pulse-card ${config.className || ""}" type="button" data-scroll-to="${config.scroll}">${content}</button>`;
    }
    return `<a class="today-pulse-card ${config.className || ""}" href="${config.href || "#/today"}">${content}</a>`;
  }

  function pulseGrid() {
    const next = window.MarsaPrayer ? window.MarsaPrayer.nextPrayer() : null;
    const reminder = nextReminder();
    const cycleInfo = cycle();
    const money = budget();
    const hydration = water();
    const taskInfo = tasks();
    const trip = Store.state.safeTrip;
    return `
      <section class="today-pulse-grid reveal">
        ${pulseCard({
          scroll: "prayer-card",
          icon: next ? next.icon : "clock",
          tone: "teal",
          label: "الصلاة القادمة",
          value: next ? `${next.name} • ${window.MarsaPrayer.formatTime(next.time)}` : "لم تُحسب بعد",
          sub: next ? window.MarsaPrayer.countdown(next.remainingMs) : "افتحي الإعدادات"
        })}
        ${pulseCard({
          scroll: "calendar-card",
          icon: "bell",
          tone: "warm",
          label: "أقرب تذكير",
          value: reminder ? UI.escapeHTML(reminder.reminder.title) : "لا تذكير قريب",
          sub: reminder ? `${UI.formatDate(new Date(reminder.at), { weekday: "short" })} • ${UI.formatTime(new Date(reminder.at))}` : "أضيفي واحدًا من التقويم"
        })}
        ${pulseCard({
          href: "#/spaces?tab=wellbeing",
          icon: "venus",
          tone: "rose",
          label: "الدورة",
          value: cycleInfo ? cycleInfo.phase : "لم تُسجّل بعد",
          sub: cycleInfo ? `التبويض التقديري بعد ${UI.toArabicDigits(Math.max(0, Math.ceil((cycleInfo.nextOvulation - new Date()) / 86400000)))} يوم` : "سجّلي البداية في العافية"
        })}
        ${pulseCard({
          href: "#/spaces?tab=budget",
          icon: "wallet",
          tone: "gold",
          label: "الميزانية",
          value: money && money.limit ? `${UI.formatNumber(Math.round(money.remaining))} ج.م متبقية` : "لم يُحدد حد",
          sub: money && money.limit ? `من ${UI.formatNumber(Math.round(money.limit))} ج.م هذا الشهر` : "حددي حدًا لطيفًا للشهر"
        })}
        ${pulseCard({
          href: "#/spaces?tab=wellbeing",
          icon: "droplet",
          tone: "blue",
          label: "الماء",
          value: hydration ? `${UI.toArabicDigits(hydration.value)} من ${UI.toArabicDigits(hydration.goal)} أكواب` : "—",
          sub: hydration ? `${UI.toArabicDigits(hydration.percent)}٪ من هدف اليوم` : "كوب ماء الآن"
        })}
        ${pulseCard({
          href: "#/spaces?tab=rhythm",
          icon: "list-check",
          tone: "sage",
          label: "مهام اليوم",
          value: taskInfo.total ? `${UI.toArabicDigits(taskInfo.done)} من ${UI.toArabicDigits(taskInfo.total)}` : "لا مهام",
          sub: taskInfo.total && taskInfo.done === taskInfo.total ? "أنجزتِ كل شيء، ارتاحي" : "خطوة صغيرة تكفي"
        })}
        ${trip && trip.active ? pulseCard({
          href: "#/spaces?tab=safety&trip=1",
          icon: trip.status === "overdue" ? "alert" : "map-pin",
          tone: trip.status === "overdue" ? "coral" : "teal",
          className: trip.status === "overdue" ? "is-alert" : "",
          label: "رحلة آمنة",
          value: UI.escapeHTML(trip.destination || "رحلة جارية"),
          sub: window.MarsaSafeTrip ? window.MarsaSafeTrip.remainingText(trip.expectedAt) : ""
        }) : ""}
      </section>
    `;
  }

  function render() {
    const now = new Date();
    const next = window.MarsaPrayer ? window.MarsaPrayer.nextPrayer() : null;
    const owner = window.MarsaProfile && window.MarsaProfile.state ? String(window.MarsaProfile.state.owner || "").trim() : "";
    return `
      <div class="page page-width today-page">
        <header class="today-head reveal">
          <div class="today-head-copy">
            <span class="eyebrow eyebrow-teal">نبض اليوم</span>
            <h1>${greeting()}${owner ? " يا " + UI.escapeHTML(owner) : ""}، هنا يومك.</h1>
            <p>مواقيت، تذكيرات، وتقويم واحد. كل شيء محسوب على جهازك، بهدوء.</p>
            <div class="today-head-actions">
              <button class="btn btn-primary btn-sm" type="button" data-add-reminder="${state.selected}">${UI.icon("plus")} تذكير جديد</button>
              <a class="btn btn-soft btn-sm" href="#/spaces?tab=safety">${UI.icon("shield")} الأمان</a>
              <a class="btn btn-ghost btn-sm" href="#/spaces?tab=wellbeing">${UI.icon("leaf")} العافية</a>
            </div>
          </div>
          <div class="today-date-card">
            <span>${UI.formatDate(now, { weekday: "long" })}</span>
            <strong>${UI.toArabicDigits(now.getDate())}</strong>
            <span>${UI.formatDate(now, { month: "long", year: "numeric" })}</span>
            <small>${UI.escapeHTML(hijriLabel(now))}</small>
            ${next ? `<span class="today-date-prayer">${UI.icon(next.icon)} ${next.name} • ${window.MarsaPrayer.formatTime(next.time)}</span>` : ""}
          </div>
        </header>

        ${pulseGrid()}

        <div class="today-main-grid">
          ${window.MarsaPrayer ? window.MarsaPrayer.renderCard() : ""}
          ${calendarHTML()}
        </div>

        ${remindersHTML()}

        <section class="card today-safety-strip reveal">
          <div>
            <span class="eyebrow eyebrow-coral">أمان سريع</span>
            <h2>بطاقتك الطبية، ورحلة آمنة، وخطة إسعاف.</h2>
            <p>كلها تعمل دون إنترنت، وتبقى على هذا الجهاز.</p>
          </div>
          <div class="today-safety-actions">
            <button class="btn btn-soft btn-sm" type="button" data-emergency-open>${UI.icon("first-aid")} طوارئ</button>
            <button class="btn btn-ghost btn-sm" type="button" data-medical-open>${UI.icon("heart-pulse")} بطاقة الطوارئ</button>
            <button class="btn btn-ghost btn-sm" type="button" data-first-aid-open>${UI.icon("book")} إسعافات أولية</button>
          </div>
        </section>
      </div>
    `;
  }

  function openReminderModal(prefillKey) {
    const key = prefillKey || state.selected;
    const date = parseKey(key);
    const defaultTime = new Date(date.getTime());
    defaultTime.setHours(9, 0, 0, 0);
    const value = `${defaultTime.getFullYear()}-${pad(defaultTime.getMonth() + 1)}-${pad(defaultTime.getDate())}T09:00`;
    UI.openModal({
      eyebrow: "تذكير جديد",
      title: "ما الذي لا تريدين نسيانه؟",
      size: "normal",
      body: `
        <form class="life-form" data-today-reminder-form>
          <label class="field"><span>التذكير</span><input class="input" name="title" maxlength="120" required placeholder="مثال: مراجعة الفصل الثالث"></label>
          <div class="form-row">
            <label class="field"><span>الموعد</span><input class="input" type="datetime-local" name="at" value="${value}" required></label>
            <label class="field"><span>التكرار</span>
              <select class="input select" name="repeat">
                <option value="none">مرة واحدة</option>
                <option value="daily">كل يوم</option>
                <option value="weekly">كل أسبوع</option>
                <option value="monthly">كل شهر</option>
              </select>
            </label>
          </div>
          <label class="field"><span>النوع</span>
            <select class="input select" name="kind">
              <option value="study">دراسة</option>
              <option value="prayer">صلاة وروحانيات</option>
              <option value="care">عناية</option>
              <option value="other">أخرى</option>
            </select>
          </label>
          <p class="life-card-note">سيُحفظ التذكير على جهازك. على أندرويد سيصلك تنبيه حتى لو كان التطبيق مقفولًا.</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${UI.icon("check")} احفظي التذكير</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-today-reminder-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const at = String(form.get("at") || "");
          if (!at) return;
          const reminder = Store.addReminder({
            title: form.get("title"),
            at: new Date(at).toISOString(),
            repeat: form.get("repeat"),
            kind: form.get("kind")
          });
          if (!reminder) {
            UI.toast("اكتبي عنوانًا وموعدًا للتذكير", "warning");
            return;
          }
          if (window.MarsaReminders) {
            window.MarsaReminders.syncAll();
            if (window.MarsaNative && window.MarsaNative.available() && !window.MarsaNative.notificationsEnabled()) {
              window.MarsaReminders.requestPermission();
            }
          }
          UI.closeModal();
          UI.toast("حُفظ التذكير", "success");
          window.MarsaApp.refresh({ scroll: false });
        });
      }
    });
  }

  function bind(root) {
    const ctx = {
      refresh: () => window.MarsaApp.refresh({ scroll: false })
    };
    if (window.MarsaPrayer) window.MarsaPrayer.bind(root, ctx);
    if (window.MarsaMedical) window.MarsaMedical.bind(root);
    if (window.MarsaFirstAid) window.MarsaFirstAid.bind(root);

    root.querySelectorAll("[data-calendar-prev]").forEach((button) => {
      button.addEventListener("click", () => {
        state.month = new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1, 12, 0, 0, 0);
        window.MarsaApp.refresh({ scroll: false });
      });
    });
    root.querySelectorAll("[data-calendar-next]").forEach((button) => {
      button.addEventListener("click", () => {
        state.month = new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1, 12, 0, 0, 0);
        window.MarsaApp.refresh({ scroll: false });
      });
    });
    root.querySelectorAll("[data-calendar-today]").forEach((button) => {
      button.addEventListener("click", () => {
        const now = new Date();
        state.month = new Date(now.getFullYear(), now.getMonth(), 1, 12, 0, 0, 0);
        state.selected = dateKey(now);
        window.MarsaApp.refresh({ scroll: false });
      });
    });
    root.querySelectorAll("[data-calendar-day]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selected = button.dataset.calendarDay;
        window.MarsaApp.refresh({ scroll: false });
      });
    });
    root.querySelectorAll("[data-add-reminder]").forEach((button) => {
      button.addEventListener("click", () => openReminderModal(button.dataset.addReminder));
    });
    root.querySelectorAll("[data-delete-reminder]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.deleteReminder(button.dataset.deleteReminder);
        if (window.MarsaReminders) window.MarsaReminders.syncAll();
        UI.toast("حُذف التذكير", "info");
        window.MarsaApp.refresh({ scroll: false });
      });
    });
    root.querySelectorAll("[data-scroll-to]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = document.getElementById(button.dataset.scrollTo);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    root.querySelectorAll("[data-enable-notifications]").forEach((button) => {
      button.addEventListener("click", () => {
        if (window.MarsaReminders) {
          window.MarsaReminders.requestPermission((granted) => {
            UI.toast(granted ? "تم تفعيل الإشعارات" : "لم يُسمح بالإشعارات", granted ? "success" : "warning");
            window.MarsaApp.refresh({ scroll: false });
          });
        }
      });
    });
    root.querySelectorAll("[data-enable-exact-alarms]").forEach((button) => {
      button.addEventListener("click", () => {
        if (window.MarsaNative && window.MarsaNative.openExactAlarmSettings) {
          window.MarsaNative.openExactAlarmSettings();
        }
      });
    });
  }

  function mount(root) {
    bind(root);
  }

  function renderHomePulse() {
    const reminder = nextReminder();
    const cycleInfo = cycle();
    const money = budget();
    const trip = Store.state.safeTrip;
    const prayer = window.MarsaPrayer ? window.MarsaPrayer.renderPulse() : "";
    if (!prayer && !reminder) return "";
    return `
      <section class="home-pulse reveal" aria-label="نبض اليوم">
        <div class="home-pulse-head">
          <div>
            <span class="eyebrow eyebrow-teal">نبض اليوم</span>
            <h2>لمحة سريعة قبل أن تبدأي.</h2>
          </div>
          <a class="btn btn-ghost btn-sm" href="#/today">${UI.icon("calendar")} التقويم والمواقيت ${UI.icon("arrow-left")}</a>
        </div>
        <div class="home-pulse-grid">
          ${prayer}
          <a class="home-pulse-card" href="#/today">
            <span class="home-pulse-icon">${UI.icon("bell")}</span>
            <span class="home-pulse-copy">
              <small>أقرب تذكير</small>
              <strong>${reminder ? UI.escapeHTML(reminder.reminder.title) : "لا تذكير قريب"}</strong>
              <span>${reminder ? `${UI.formatDate(new Date(reminder.at), { weekday: "short" })} • ${UI.formatTime(new Date(reminder.at))}` : "أضيفي واحدًا من التقويم"}</span>
            </span>
            <span class="home-pulse-arrow">${UI.icon("chevron-left")}</span>
          </a>
          <a class="home-pulse-card" href="#/spaces?tab=wellbeing">
            <span class="home-pulse-icon">${UI.icon("venus")}</span>
            <span class="home-pulse-copy">
              <small>الدورة</small>
              <strong>${cycleInfo ? UI.escapeHTML(cycleInfo.phase) : "لم تُسجّل بعد"}</strong>
              <span>${cycleInfo ? `التبويض التقديري بعد ${UI.toArabicDigits(Math.max(0, Math.ceil((cycleInfo.nextOvulation - new Date()) / 86400000)))} يوم` : "سجّلي البداية في العافية"}</span>
            </span>
            <span class="home-pulse-arrow">${UI.icon("chevron-left")}</span>
          </a>
          <a class="home-pulse-card" href="#/spaces?tab=budget">
            <span class="home-pulse-icon">${UI.icon("wallet")}</span>
            <span class="home-pulse-copy">
              <small>الميزانية</small>
              <strong>${money && money.limit ? `${UI.formatNumber(Math.round(money.remaining))} ج.م متبقية` : "لم يُحدد حد"}</strong>
              <span>${money && money.limit ? `من ${UI.formatNumber(Math.round(money.limit))} ج.م هذا الشهر` : "حددي حدًا لطيفًا للشهر"}</span>
            </span>
            <span class="home-pulse-arrow">${UI.icon("chevron-left")}</span>
          </a>
          ${trip && trip.active && window.MarsaSafeTrip ? window.MarsaSafeTrip.pulse() : ""}
        </div>
      </section>
    `;
  }

  window.MarsaPages.today = {
    render,
    mount,
    bind,
    state,
    renderHomePulse,
    openReminderModal
  };
})();
