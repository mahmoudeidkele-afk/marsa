/* ============================================================
   Marsa — productivity panel
   Habits, small todos, wishlist, reminders and local backup.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;

  const DAY_NAMES = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];

  function recentDays() {
    const days = [];
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date(cursor.getTime());
      date.setDate(date.getDate() - i);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      days.push({ key, day: date.getDay(), date, label: DAY_NAMES[date.getDay()], number: date.getDate() });
    }
    return days;
  }

  function todayKey() {
    return Store.dateKey();
  }

  function reminderDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return UI.formatDate(date, { day: "numeric", month: "long" }) + " • " + UI.formatTime(value);
  }

  function habitRows() {
    const days = recentDays();
    return Store.state.habits.map((habit) => {
      const streak = Store.habitStreak(habit);
      return `
        <article class="habit-row">
          <div class="habit-copy">
            <h4>${UI.escapeHTML(habit.title)}</h4>
            <span>${streak ? `${UI.toArabicDigits(streak)} يوم متصل` : "ابدئي اليوم"}</span>
          </div>
          <div class="habit-days">
            ${days.map((day) => {
              const checked = Boolean(habit.history && habit.history[day.key]);
              return `<button class="habit-day ${checked ? "is-done" : ""} ${day.key === todayKey() ? "is-today" : ""}" type="button" data-habit-toggle="${UI.escapeAttr(habit.id)}" data-habit-date="${day.key}" title="${day.label} ${day.number}" aria-label="${day.label} ${day.number} — ${UI.escapeAttr(habit.title)}">${checked ? UI.icon("check") : `<small>${day.label.charAt(0)}</small>`}<span>${UI.toArabicDigits(day.number)}</span></button>`;
            }).join("")}
          </div>
          <button class="icon-btn icon-btn-sm danger" type="button" data-habit-delete="${UI.escapeAttr(habit.id)}" aria-label="حذف العادة">${UI.icon("trash")}</button>
        </article>
      `;
    }).join("");
  }

  function todoRows() {
    return Store.state.todos.map((todo) => `
      <article class="todo-row ${todo.done ? "is-done" : ""} ${todo.priority === "important" ? "is-important" : ""}">
        <button class="todo-check" type="button" data-todo-toggle="${UI.escapeAttr(todo.id)}" aria-label="${todo.done ? "إعادة" : "إنجاز"} ${UI.escapeAttr(todo.text)}">${todo.done ? UI.icon("check") : ""}</button>
        <span class="todo-text">${UI.escapeHTML(todo.text)}</span>
        ${todo.priority === "important" ? `<span class="todo-priority">مهم</span>` : ""}
        <button class="icon-btn icon-btn-sm danger" type="button" data-todo-delete="${UI.escapeAttr(todo.id)}" aria-label="حذف المهمة">${UI.icon("trash")}</button>
      </article>
    `).join("");
  }

  function wishRows() {
    return Store.state.wishlist.map((wish) => `
      <article class="wish-row ${wish.done ? "is-done" : ""}">
        <button class="wish-check" type="button" data-wish-toggle="${UI.escapeAttr(wish.id)}" aria-label="تغيير حالة ${UI.escapeAttr(wish.title)}">${UI.icon(wish.done ? "check" : "gift")}</button>
        <div class="wish-copy"><h4>${UI.escapeHTML(wish.title)}</h4>${wish.note ? `<p>${UI.escapeHTML(wish.note)}</p>` : ""}</div>
        <span class="wish-status">${wish.done ? "وصل" : "أتمنى"}</span>
        <button class="icon-btn icon-btn-sm danger" type="button" data-wish-delete="${UI.escapeAttr(wish.id)}" aria-label="حذف الأمنية">${UI.icon("trash")}</button>
      </article>
    `).join("");
  }

  function reminderRows() {
    if (!Store.state.reminders.length) {
      return UI.emptyState({
        icon: "clock",
        title: "لا تذكيرات بعد",
        text: "أضيفي موعدًا لاختبار، وردية، أو دواء. على أندرويد يعمل التنبيه حتى لو كان التطبيق مقفولًا.",
        action: ""
      });
    }
    return Store.state.reminders.map((reminder) => {
      const nextAt = window.MarsaReminders ? window.MarsaReminders.nextReminderAt(reminder) : new Date(reminder.at).getTime();
      const displayAt = nextAt || new Date(reminder.at).getTime();
      const overdue = !nextAt && !reminder.fired && new Date(reminder.at).getTime() < Date.now();
      const repeat = window.MarsaReminders ? window.MarsaReminders.repeatLabel(reminder) : "";
      const isRepeating = reminder.repeat && reminder.repeat !== "none";
      return `
        <article class="reminder-row ${reminder.fired ? "is-fired" : overdue ? "is-overdue" : ""}">
          <span class="reminder-icon">${UI.icon(reminder.kind === "clinical" ? "stethoscope" : reminder.kind === "med" ? "pill" : "clock")}</span>
          <div><h4>${UI.escapeHTML(reminder.title)}</h4><span>${UI.escapeHTML(reminderDate(displayAt))}${isRepeating ? ` • ${UI.escapeHTML(repeat)}` : ""}</span></div>
          <span class="reminder-state">${reminder.fired ? "انتهى" : overdue ? "فات" : "قادم"}</span>
          <button class="icon-btn icon-btn-sm danger" type="button" data-reminder-delete="${UI.escapeAttr(reminder.id)}" aria-label="حذف التذكير">${UI.icon("trash")}</button>
        </article>
      `;
    }).join("");
  }

  function backupLabel() {
    const value = Store.state.backup.lastExport;
    if (!value) return "لم تصدّري نسخة بعد.";
    return `آخر نسخة: ${UI.formatDate(new Date(value), { day: "numeric", month: "long", year: "numeric" })}`;
  }

  function render(ctx) {
    const days = recentDays();
    const notificationState = "Notification" in window ? Notification.permission : "unsupported";
    const nativeAlerts = Boolean(window.MarsaNative && window.MarsaNative.available());
    const notificationsOn = nativeAlerts
      ? Boolean(window.MarsaNative.notificationsEnabled())
      : notificationState === "granted";
    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-teal">الإنتاجية وتنظيم الحياة</span>
          <h2>أشياء صغيرة، مرتبة بهدوء.</h2>
          <p>عادة، مهمة، أمنية، أو تذكير. اجعلي اليوم أخف، لا أكثر ازدحامًا.</p>
        </div>
        <div class="productivity-date-chip">${UI.icon("sun")} ${UI.formatDate(new Date(), { weekday: "long", day: "numeric", month: "long" })}</div>
      </div>

      <section class="life-section habit-section">
        <div class="life-section-head">
          <div><span class="eyebrow eyebrow-warm">إيقاع أسبوعي</span><h3>عادات صغيرة</h3><p>ضعي علامة على الأيام التي حدثت فيها، حتى لو كانت البداية متعثرة.</p></div>
          <span class="section-count">${UI.toArabicDigits(Store.state.habits.length)} عادات</span>
        </div>
        <form class="inline-add-form" data-habit-form>
          <input class="input" name="title" maxlength="60" placeholder="عادة جديدة… ماء، مشي، نوم أبكر">
          <button class="btn btn-primary btn-sm" type="submit">${UI.icon("plus")} أضيفي</button>
        </form>
        <div class="habit-list">
          ${Store.state.habits.length ? habitRows() : UI.emptyState({ icon: "target", title: "لا عادات بعد", text: "اختاري عادة واحدة صغيرة، واتركيها تكبر." })}
        </div>
      </section>

      <div class="productivity-grid">
        <section class="life-section todo-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-teal">الآن</span><h3>قائمة صغيرة</h3></div>
            <span class="section-count">${UI.toArabicDigits(Store.state.todos.filter((todo) => !todo.done).length)} متبقية</span>
          </div>
          <form class="inline-add-form" data-todo-form>
            <input class="input" name="text" maxlength="160" placeholder="مهمة صغيرة…">
            <select class="input select select-mini" name="priority"><option value="normal">عادية</option><option value="important">مهمة</option></select>
            <button class="btn btn-primary btn-sm" type="submit">${UI.icon("plus")}</button>
          </form>
          <div class="todo-list">${Store.state.todos.length ? todoRows() : UI.emptyState({ icon: "list-check", title: "القائمة فارغة", text: "اكتبي أول شيء صغير تريدين إنهاءه." })}</div>
        </section>

        <section class="life-section wishlist-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-rose">قلب صغير</span><h3>أمنيات</h3></div>
            <span class="section-count">${UI.toArabicDigits(Store.state.wishlist.length)}</span>
          </div>
          <form class="inline-add-form" data-wish-form>
            <input class="input" name="title" maxlength="100" placeholder="شيء تتمنينه…">
            <button class="btn btn-primary btn-sm" type="submit">${UI.icon("plus")}</button>
          </form>
          <div class="wish-list">${Store.state.wishlist.length ? wishRows() : UI.emptyState({ icon: "gift", title: "لا أمنيات بعد", text: "ليس عيبًا أن تتمني شيئًا لنفسك." })}</div>
        </section>
      </div>

      <section class="life-section reminders-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-warm">تنبيهات لطيفة</span>
            <h3>لا تنسي الموعد المهم.</h3>
            <p>${nativeAlerts ? "على أندرويد يعمل التنبيه حتى لو كان التطبيق مقفولًا. اختاري التكرار إن أردتِ." : "في المتصفح تعمل التذكيرات أثناء فتح التطبيق. للإشعارات خارج التطبيق، فعّلي إذن المتصفح."}</p>
          </div>
          <div class="reminder-head-actions">
            <a class="btn btn-ghost btn-sm" href="#/today">${UI.icon("calendar")} التقويم</a>
            ${nativeAlerts && window.MarsaNative.canScheduleExactAlarms && window.MarsaNative.canScheduleExactAlarms() === false ? `<button class="btn btn-ghost btn-sm" type="button" data-exact-alarms>${UI.icon("clock")} المنبهات الدقيقة</button>` : ""}
            <button class="btn btn-ghost btn-sm" type="button" data-notification-permission>${UI.icon("bell")} ${notificationsOn ? "الإشعارات مفعّلة" : "فعّلي الإشعارات"}</button>
          </div>
        </div>
        <form class="reminder-form" data-reminder-form>
          <label class="field"><span>ماذا؟</span><input class="input" name="title" placeholder="مراجعة أدوية، وردية، اختبار…" maxlength="100" required></label>
          <label class="field"><span>متى؟</span><input class="input" name="at" type="datetime-local" required></label>
          <label class="field"><span>التكرار</span><select class="input select" name="repeat"><option value="none">مرة واحدة</option><option value="daily">كل يوم</option><option value="weekly">كل أسبوع</option><option value="monthly">كل شهر</option></select></label>
          <label class="field"><span>النوع</span><select class="input select" name="kind"><option value="study">دراسة</option><option value="clinical">وردية</option><option value="med">دواء</option><option value="life">حياة</option></select></label>
          <button class="btn btn-primary" type="submit">${UI.icon("bell")} أضيفي تذكيرًا</button>
        </form>
        <div class="reminder-list">${reminderRows()}</div>
      </section>

      <section class="life-section backup-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-teal">نسخة تعودين إليها</span>
            <h3>بياناتك، في ملف يخصك.</h3>
            <p>نسخة JSON تشمل المساحات الجديدة وبيانات التطبيق الأساسية. لا تحتوي مفتاح AI.</p>
          </div>
          <span class="backup-date">${backupLabel()}</span>
        </div>
        <div class="backup-actions">
          <button class="btn btn-primary" type="button" data-export>${UI.icon("download")} تصدير نسخة احتياطية</button>
          <label class="btn btn-soft file-btn">${UI.icon("upload")} استيراد نسخة<input type="file" accept="application/json,.json" data-import hidden></label>
          <button class="btn btn-ghost btn-danger-text" type="button" data-reset-life>${UI.icon("trash")} تصفير المساحات الجديدة</button>
        </div>
        <div class="backup-note">${UI.icon("cloud")} المزامنة السحابية تحتاج خادمًا أو تسجيل دخول لمزوّد سحابي؛ التطبيق الحالي محلي بالكامل. يمكنك حفظ ملف النسخة في iCloud أو Google Drive يدويًا. التسجيلات الصوتية تبقى داخل هذا المتصفح ولا تُضمّن في ملف JSON.</div>
      </section>

      <div class="spaces-inline-foot">
        <span>${UI.icon("heart")} «أنجزتِ ما استطعتِ، والباقي يمكن أن ينتظر.»</span>
        <button class="text-link" type="button" data-open-about>عن مَرْسَى</button>
      </div>
    `;
  }

  function exportBackup(ctx) {
    const payload = Store.exportData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const now = new Date();
    link.href = url;
    link.download = `marsa-backup-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    Store.markExport();
    if (ctx && typeof ctx.refresh === "function") ctx.refresh();
    UI.toast("تم تنزيل النسخة الاحتياطية", "success");
  }

  async function importBackup(file, ctx) {
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const journalCount = payload && payload.life && Array.isArray(payload.life.journal) ? payload.life.journal.length : 0;
      const ok = await UI.confirm({
        title: "استيراد النسخة؟",
        message: `ستُستبدل المساحات الحالية ببيانات الملف${journalCount ? ` (${journalCount} تدوينة)` : ""}. يمكنك تصدير نسخة من الحالية أولًا.`,
        confirmLabel: "استوردي"
      });
      if (!ok) return;
      const result = Store.importData(payload);
      if (!result) {
        UI.toast("الملف لا يحتوي بيانات مَرْسَى صالحة", "warning");
        return;
      }
      UI.toast("تم الاستيراد. سأحدّث المساحة.", "success");
      setTimeout(() => location.reload(), 800);
    } catch (error) {
      UI.toast("تعذّر قراءة ملف JSON", "warning");
    }
  }

  function bind(panel, ctx) {
    panel.querySelector("[data-habit-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const habit = Store.addHabit(data.get("title"));
      if (!habit) {
        UI.toast("اكتبي اسم عادة صغيرة", "warning");
        return;
      }
      ctx.refresh();
    });
    panel.querySelectorAll("[data-habit-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.toggleHabit(button.dataset.habitToggle, button.dataset.habitDate);
        ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-habit-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        const ok = await UI.confirm({ title: "حذف العادة؟", message: "سيُحذف سجلها من هذا الجهاز.", confirmLabel: "احذفي" });
        if (ok) {
          Store.deleteHabit(button.dataset.habitDelete);
          ctx.refresh();
        }
      });
    });
    panel.querySelector("[data-todo-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const todo = Store.addTodo({ text: data.get("text"), priority: data.get("priority") });
      if (!todo) {
        UI.toast("اكتبي مهمة صغيرة أولًا", "warning");
        return;
      }
      ctx.refresh();
    });
    panel.querySelectorAll("[data-todo-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.toggleTodo(button.dataset.todoToggle);
        ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-todo-delete]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.deleteTodo(button.dataset.todoDelete);
        ctx.refresh();
      });
    });
    panel.querySelector("[data-wish-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const wish = Store.addWish({ title: data.get("title") });
      if (!wish) {
        UI.toast("اكتبي أمنية صغيرة", "warning");
        return;
      }
      ctx.refresh();
    });
    panel.querySelectorAll("[data-wish-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.toggleWish(button.dataset.wishToggle);
        ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-wish-delete]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.deleteWish(button.dataset.wishDelete);
        ctx.refresh();
      });
    });
    panel.querySelector("[data-reminder-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const reminder = Store.addReminder({
        title: data.get("title"),
        at: data.get("at"),
        repeat: data.get("repeat"),
        kind: data.get("kind")
      });
      if (!reminder) {
        UI.toast("أكملي عنوان التذكير وموعده", "warning");
        return;
      }
      if (window.MarsaReminders) {
        window.MarsaReminders.syncAll();
        if (window.MarsaNative && window.MarsaNative.available() && !window.MarsaNative.notificationsEnabled()) {
          window.MarsaReminders.requestPermission();
        }
      }
      ctx.refresh();
      UI.toast("أُضيف التذكير", "success");
    });
    panel.querySelectorAll("[data-reminder-delete]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.deleteReminder(button.dataset.reminderDelete);
        if (window.MarsaReminders) window.MarsaReminders.syncAll();
        ctx.refresh();
      });
    });
    panel.querySelector("[data-notification-permission]").addEventListener("click", () => {
      if (window.MarsaReminders) {
        window.MarsaReminders.requestPermission((granted) => {
          UI.toast(granted ? "الإشعارات مفعّلة" : "لم يتم تفعيل الإشعارات", granted ? "success" : "warning");
          ctx.refresh();
        });
        return;
      }
      if (!("Notification" in window)) {
        UI.toast("هذا المتصفح لا يدعم إشعارات النظام", "warning");
        return;
      }
      Notification.requestPermission().then((permission) => {
        UI.toast(permission === "granted" ? "الإشعارات مفعّلة" : "لم يتم تفعيل الإشعارات", permission === "granted" ? "success" : "warning");
        ctx.refresh();
      }).catch(() => {
        UI.toast("تعذّر طلب إذن الإشعارات", "warning");
      });
    });
    const exactAlarmButton = panel.querySelector("[data-exact-alarms]");
    if (exactAlarmButton) {
      exactAlarmButton.addEventListener("click", () => {
        if (window.MarsaNative && window.MarsaNative.openExactAlarmSettings) window.MarsaNative.openExactAlarmSettings();
      });
    }
    panel.querySelector("[data-export]").addEventListener("click", () => exportBackup(ctx));
    panel.querySelector("[data-import]").addEventListener("change", (event) => {
      const file = event.currentTarget.files && event.currentTarget.files[0];
      importBackup(file, ctx);
      event.currentTarget.value = "";
    });
    panel.querySelector("[data-reset-life]").addEventListener("click", async () => {
      const ok = await UI.confirm({
        title: "تصفير المساحات الجديدة؟",
        message: "ستُحذف الذكريات، الميزانية، العادات، الأمان، وإعدادات المساحات. لا يمكن التراجع. صدّري نسخة أولًا إن أردتِ.",
        confirmLabel: "امسحي المساحات"
      });
      if (ok) {
        Store.resetLife();
        UI.toast("أصبحت المساحات جديدة", "info");
        ctx.refresh();
      }
    });
    panel.querySelectorAll("[data-open-about]").forEach((button) => button.addEventListener("click", () => ctx.openAbout()));
  }

  window.MarsaProductivity = { render, bind };
})();
