/* ============================================================
   Marsa — nursing hub: library, notes, schedule, tasks
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const data = window.MARSA_DATA;
  const UI = window.MarsaUI;
  const Store = window.MarsaStore;

  const state = {
    tab: "library",
    videoFilter: "all",
    noteSearch: "",
    noteFilter: "all",
    noteColor: "sage",
    taskFilter: "all",
    activeDay: new Date().getDay()
  };

  const NOTE_CATEGORIES = ["عام", "محاضرات", "أدوية", "حالات", "مهارات"];
  const NOTE_COLORS = [
    { id: "sage", label: "أخضر هادئ" },
    { id: "teal", label: "أزرق بحري" },
    { id: "sand", label: "رملي" },
    { id: "rose", label: "وردي" },
    { id: "lavender", label: "بنفسجي" }
  ];
  const SESSION_TYPES = ["محاضرة", "عملي", "مراجعة", "اختبار"];

  const videoIcons = {
    fundamentals: "activity",
    skills: "first-aid",
    meds: "pill",
    medical: "stethoscope",
    pediatric: "baby",
    obgyn: "venus",
    emergency: "heart-pulse",
    osce: "list-check"
  };

  const videoShort = {
    fundamentals: "الأساسيات",
    skills: "مهارات",
    meds: "أدوية",
    medical: "باطنة",
    pediatric: "أطفال",
    obgyn: "نسا وتوليد",
    emergency: "إنعاش",
    osce: "OSCE"
  };

  function allVideos() {
    return [...data.videos, ...Store.state.customVideos];
  }

  function categoryLabel(id) {
    const category = data.videoCategories.find((item) => item.id === id);
    return category ? category.label : "فيديو";
  }

  function videoById(id) {
    return allVideos().find((video) => video.id === id);
  }

  function sessionTypeClass(type) {
    if (type === "عملي") return "practical";
    if (type === "مراجعة") return "review";
    if (type === "اختبار") return "exam";
    return "lecture";
  }

  function sortedSessionsForDay(day) {
    return Store.state.sessions
      .filter((session) => Number(session.day) === Number(day))
      .sort((a, b) => UI.timeToMinutes(a.start) - UI.timeToMinutes(b.start));
  }

  function notesFiltered() {
    const query = UI.normalizeArabic(state.noteSearch);
    return Store.state.notes
      .filter((note) => state.noteFilter === "all" || note.category === state.noteFilter)
      .filter((note) => {
        if (!query) return true;
        return UI.normalizeArabic(`${note.title} ${note.body} ${note.category}`).includes(query);
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
      });
  }

  function taskFiltered() {
    const tasks = Store.todayTasks();
    if (state.taskFilter === "open") return tasks.filter((task) => !task.done);
    if (state.taskFilter === "done") return tasks.filter((task) => task.done);
    return tasks;
  }

  function taskCounts() {
    const tasks = Store.todayTasks();
    const done = tasks.filter((task) => task.done).length;
    return { total: tasks.length, done, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
  }

  function noteCardHTML(note) {
    const body = UI.escapeHTML(note.body || "").replace(/\n/g, "<br>");
    return `
      <article class="note-card note-tone-${UI.escapeAttr(note.color || "sage")}" data-note-card="${UI.escapeAttr(note.id)}" tabindex="0">
        <div class="note-top">
          <span class="note-category">${UI.escapeHTML(note.category || "عام")}</span>
          <span class="note-date">${UI.relativeDay(note.updatedAt || note.createdAt)}</span>
        </div>
        <h3>${UI.escapeHTML(note.title || "بدون عنوان")}</h3>
        <p class="note-excerpt">${body}</p>
        <div class="note-bottom">
          <div class="note-actions">
            <button class="icon-btn icon-btn-sm" type="button" data-note-pin="${UI.escapeAttr(note.id)}" aria-label="${note.pinned ? "إلغاء التثبيت" : "تثبيت الملاحظة"}" title="${note.pinned ? "إلغاء التثبيت" : "تثبيت"}">
              <svg class="icon ${note.pinned ? "is-filled" : ""}"><use href="#icon-pin"></use></svg>
            </button>
            <button class="icon-btn icon-btn-sm" type="button" data-note-edit="${UI.escapeAttr(note.id)}" aria-label="تعديل الملاحظة">
              <svg class="icon"><use href="#icon-edit"></use></svg>
            </button>
            <button class="icon-btn icon-btn-sm danger" type="button" data-note-delete="${UI.escapeAttr(note.id)}" aria-label="حذف الملاحظة">
              <svg class="icon"><use href="#icon-trash"></use></svg>
            </button>
          </div>
          <button class="note-read" type="button" data-note-view="${UI.escapeAttr(note.id)}">اقرئيها <svg class="icon"><use href="#icon-arrow-left"></use></svg></button>
        </div>
        ${note.pinned ? `<span class="note-pin-mark" title="مثبتة">${UI.icon("pin")}</span>` : ""}
      </article>
    `;
  }

  function notesGridHTML() {
    const notes = notesFiltered();
    if (!notes.length) {
      const searching = state.noteSearch || state.noteFilter !== "all";
      return UI.emptyState({
        icon: searching ? "search" : "note",
        title: searching ? "لا ملاحظة تطابق بحثك" : "أول ملاحظة لكِ تبدأ هنا",
        text: searching ? "جرّبي كلمة أبسط، أو أظهري كل الملاحظات من جديد." : "سجّلي فكرة من محاضرة، معلومة دواء، أو حتى خاطرة صغيرة تخافي تنسيها.",
        action: searching
          ? `<button class="btn btn-soft btn-sm" type="button" data-clear-note-search>عرض كل الملاحظات</button>`
          : `<button class="btn btn-primary btn-sm" type="button" data-add-note><svg class="icon"><use href="#icon-plus"></use></svg> ملاحظة جديدة</button>`
      });
    }
    return notes.map(noteCardHTML).join("");
  }

  function videoCardHTML(video) {
    const cat = video.category || "fundamentals";
    const icon = videoIcons[cat] || "play";
    return `
      <article class="video-card card ${video.custom ? "video-card-custom" : ""}" data-video-card data-video-category="${UI.escapeAttr(cat)}">
        <button class="video-thumb video-tone-${UI.escapeAttr(cat)}" type="button" data-open-video="${UI.escapeAttr(video.id)}" aria-label="فتح فيديو ${UI.escapeAttr(video.title)}">
          <span class="video-pattern" aria-hidden="true"></span>
          <span class="video-thumb-icon" aria-hidden="true"><svg class="icon"><use href="#icon-${icon}"></use></svg></span>
          <span class="video-cat-pill">${UI.escapeHTML(videoShort[cat] || categoryLabel(cat))}</span>
          <span class="video-duration"><svg class="icon"><use href="#icon-clock"></use></svg> ${UI.escapeHTML(video.duration || "—")}</span>
          <span class="video-play"><svg class="icon"><use href="#icon-play"></use></svg></span>
        </button>
        <div class="video-body">
          <h3>${UI.escapeHTML(video.title)}</h3>
          <p>${UI.escapeHTML(video.description || "")}</p>
          <div class="video-footer">
            <span><svg class="icon"><use href="#icon-youtube"></use></svg> ${UI.escapeHTML(video.channel || "يوتيوب")}</span>
            ${video.custom
              ? `<button class="icon-btn icon-btn-sm danger" type="button" data-delete-video="${UI.escapeAttr(video.id)}" aria-label="حذف الفيديو"><svg class="icon"><use href="#icon-trash"></use></svg></button>`
              : `<button class="video-watch" type="button" data-open-video="${UI.escapeAttr(video.id)}">شاهدي الآن <svg class="icon"><use href="#icon-arrow-left"></use></svg></button>`}
          </div>
        </div>
      </article>
    `;
  }

  function libraryHTML() {
    const videos = allVideos();
    return `
      <div class="tab-panel library-panel">
        <div class="section-heading">
          <div>
            <span class="eyebrow">مكتبتك المرتبة</span>
            <h2>فيديوهات التمريض</h2>
            <p>مختارات عربية تساعدك تبدأي وتُراجعي من غير تشتيت.</p>
          </div>
          <button class="btn btn-soft btn-sm" type="button" data-add-video>
            <svg class="icon"><use href="#icon-plus"></use></svg> أضيفي فيديو
          </button>
        </div>
        <div class="library-controls">
          <div class="filter-row" id="video-filters">
            ${data.videoCategories.map((category) => `
              <button class="filter-btn ${state.videoFilter === category.id ? "is-active" : ""}" type="button" data-video-filter="${UI.escapeAttr(category.id)}">${UI.escapeHTML(category.label)}</button>
            `).join("")}
          </div>
          <span class="library-count" id="video-count">${videos.length} فيديو</span>
        </div>
        <div class="video-grid" id="video-grid">
          ${videos.map(videoCardHTML).join("")}
        </div>
        <div data-content-host="videos"></div>
        <div class="library-footnote">
          <svg class="icon"><use href="#icon-youtube"></use></svg>
          الفيديوهات تُعرض من يوتيوب داخل نافذة هادئة. أضيفي أي شرح تثقين فيه إلى مكتبتك في أي وقت.
        </div>
      </div>
    `;
  }

  function noteFormHTML(note) {
    const current = note || {};
    return `
      <form class="form-grid note-form" data-note-form>
        <div class="field">
          <label for="note-title">عنوان الملاحظة</label>
          <input class="input" id="note-title" name="title" type="text" maxlength="120" required value="${UI.escapeAttr(current.title || "")}" placeholder="مثال: علامات انخفاض السكر">
        </div>
        <div class="form-row">
          <div class="field">
            <label for="note-category">التصنيف</label>
            <select class="select" id="note-category" name="category">
              ${NOTE_CATEGORIES.map((category) => `<option value="${UI.escapeAttr(category)}" ${current.category === category ? "selected" : ""}>${UI.escapeHTML(category)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <span class="field-label">لون البطاقة</span>
            <div class="swatch-row">
              ${NOTE_COLORS.map((color) => `
                <label class="swatch-label" title="${UI.escapeAttr(color.label)}">
                  <input type="radio" name="color" value="${UI.escapeAttr(color.id)}" ${(current.color || state.noteColor) === color.id ? "checked" : ""}>
                  <span class="swatch swatch-${UI.escapeAttr(color.id)}">${(current.color || state.noteColor) === color.id ? UI.icon("check") : ""}</span>
                </label>
              `).join("")}
            </div>
          </div>
        </div>
        <div class="field">
          <label for="note-body">الملاحظة</label>
          <textarea class="textarea" id="note-body" name="body" rows="7" required placeholder="اكتبي هنا بالتفصيل أو بأسلوبك...">${UI.escapeHTML(current.body || "")}</textarea>
        </div>
        <label class="check-row">
          <input type="checkbox" name="pinned" ${current.pinned ? "checked" : ""}>
          <span class="check-box"><svg class="icon"><use href="#icon-check"></use></svg></span>
          <span>ثبّتيها في أول الملاحظات</span>
        </label>
        <div class="modal-actions">
          <button class="btn btn-primary" type="submit">${note ? "حفظ التغييرات" : "أضيفي الملاحظة"}</button>
          <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
        </div>
      </form>
    `;
  }

  function notesHTML() {
    const notes = notesFiltered();
    return `
      <div class="tab-panel notes-panel">
        <div class="section-heading">
          <div>
            <span class="eyebrow">دفترك الخاص</span>
            <h2>ملاحظاتي</h2>
            <p>معلومة صغيرة تكتبينها اليوم، ترجع لكِ بثقة وقت الامتحان.</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-add-note>
            <svg class="icon"><use href="#icon-plus"></use></svg> ملاحظة جديدة
          </button>
        </div>
        <div class="notes-toolbar">
          <div class="search-box">
            ${UI.icon("search")}
            <input class="input" id="notes-search" type="search" value="${UI.escapeAttr(state.noteSearch)}" placeholder="ابحثي في ملاحظاتك..." aria-label="البحث في الملاحظات">
          </div>
          <div class="filter-row" id="note-filters">
            <button class="filter-btn ${state.noteFilter === "all" ? "is-active" : ""}" type="button" data-note-filter="all">الكل</button>
            ${NOTE_CATEGORIES.map((category) => `<button class="filter-btn ${state.noteFilter === category ? "is-active" : ""}" type="button" data-note-filter="${UI.escapeAttr(category)}">${UI.escapeHTML(category)}</button>`).join("")}
          </div>
          <span class="library-count" id="notes-count">${notes.length} ملاحظة</span>
        </div>
        <div class="notes-grid" id="notes-grid">
          ${notesGridHTML()}
        </div>
        <div data-content-host="notes"></div>
      </div>
    `;
  }

  function sessionCardHTML(session) {
    const reminderOn = Boolean(window.MarsaLifeStore && Array.isArray(window.MarsaLifeStore.state.reminders)
      && window.MarsaLifeStore.state.reminders.some((reminder) => reminder.sessionId === session.id));
    return `
      <article class="session-card session-${sessionTypeClass(session.type)}">
        <div class="session-time">
          <strong>${UI.formatClock(session.start)}</strong>
          <span>${UI.formatClock(session.end)}</span>
        </div>
        <div class="session-info">
          <h3>${UI.escapeHTML(session.title)}</h3>
          <span class="session-type">${UI.escapeHTML(session.type)}</span>
          ${session.place ? `<p><svg class="icon"><use href="#icon-map-pin"></use></svg> ${UI.escapeHTML(session.place)}</p>` : ""}
          <button class="session-remind ${reminderOn ? "is-on" : ""}" type="button" data-session-remind="${UI.escapeAttr(session.id)}">${UI.icon("bell")} ${reminderOn ? "التذكير مفعّل" : "ذكّريني قبلها بربع ساعة"}</button>
        </div>
        <div class="session-actions">
          <button class="icon-btn icon-btn-sm" type="button" data-edit-session="${UI.escapeAttr(session.id)}" aria-label="تعديل الموعد"><svg class="icon"><use href="#icon-edit"></use></svg></button>
          <button class="icon-btn icon-btn-sm danger" type="button" data-delete-session="${UI.escapeAttr(session.id)}" aria-label="حذف الموعد"><svg class="icon"><use href="#icon-trash"></use></svg></button>
        </div>
      </article>
    `;
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function localInputValue(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function nextSessionStart(session) {
    const parts = String(session.start || "09:00").split(":");
    const hours = Number(parts[0]) || 0;
    const minutes = Number(parts[1]) || 0;
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    const delta = ((Number(session.day) || 0) - target.getDay() + 7) % 7;
    target.setDate(target.getDate() + delta);
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 7);
    return target;
  }

  /**
   * تذكير أسبوعي قبل المحاضرة بربع ساعة، بيتلغى لو ضغطت تاني.
   */
  function createSessionReminder(id, button) {
    const session = Store.state.sessions.find((item) => item.id === id);
    const life = window.MarsaLifeStore;
    if (!session || !life) return;
    const existing = (life.state.reminders || []).find((reminder) => reminder.sessionId === id);
    if (existing) {
      life.deleteReminder(existing.id);
      if (button) {
        button.classList.remove("is-on");
        button.innerHTML = `${UI.icon("bell")} ذكّريني قبلها بربع ساعة`;
      }
      if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
      UI.toast("شلنا تذكير المحاضرة.");
      return;
    }
    const start = nextSessionStart(session);
    const remindAt = new Date(start.getTime() - 15 * 60 * 1000);
    life.addReminder({
      title: `محاضرة: ${session.title}`,
      at: localInputValue(remindAt),
      repeat: "weekly",
      kind: "study",
      sessionId: id
    });
    if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
    if (button) {
      button.classList.add("is-on");
      button.innerHTML = `${UI.icon("bell")} التذكير مفعّل`;
    }
    UI.toast("هنفكّرك قبل المحاضرة بربع ساعة.", "success");
  }

  function scheduleHTML() {
    const today = UI.currentDayIndex();
    return `
      <div class="tab-panel schedule-panel">
        <div class="section-heading">
          <div>
            <span class="eyebrow">أسبوعك بهدوء</span>
            <h2>جدولي الدراسي</h2>
            <p>مواعيدك في مكان واحد، والمساحة كلها قابلة للتعديل.</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-add-session>
            <svg class="icon"><use href="#icon-plus"></use></svg> موعد جديد
          </button>
        </div>
        <div class="day-tabs" role="tablist" aria-label="أيام الأسبوع">
          ${data.days.map((day) => `
            <button class="day-tab ${state.activeDay === day.id ? "is-active" : ""} ${day.id === today ? "is-today" : ""}" type="button" data-day-tab="${day.id}" role="tab" aria-selected="${state.activeDay === day.id}">
              <span>${day.short}</span>
              <small>${sortedSessionsForDay(day.id).length}</small>
            </button>
          `).join("")}
        </div>
        <div class="week-grid">
          ${data.days.map((day) => {
            const sessions = sortedSessionsForDay(day.id);
            return `
              <div class="week-day ${day.id === today ? "is-today" : ""} ${state.activeDay === day.id ? "is-active" : ""}" data-day-col="${day.id}">
                <div class="week-day-head">
                  <span>${day.name}</span>
                  <small>${day.id === today ? "اليوم" : `${sessions.length} مواعيد`}</small>
                </div>
                <div class="week-day-body">
                  ${sessions.length
                    ? sessions.map(sessionCardHTML).join("")
                    : `<p class="day-empty">مساحة هادئة،<br>لا مواعيد هنا.</p>`}
                  <button class="day-add" type="button" data-add-session="${day.id}">
                    <svg class="icon"><use href="#icon-plus"></use></svg> إضافة موعد
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
        <p class="schedule-hint"><svg class="icon"><use href="#icon-sparkles"></use></svg> نصيحة صغيرة: اتركي فراغًا بين المواعيد، الراحة جزء من الخطة.</p>
        <div data-content-host="schedule"></div>
      </div>
    `;
  }

  function taskRowHTML(task) {
    const reminderAt = task.at ? new Date(task.at) : null;
    const reminderLabel = reminderAt && !Number.isNaN(reminderAt.getTime())
      ? `<span class="task-reminder-badge">${UI.icon("bell")} ${UI.escapeHTML(UI.formatTime(reminderAt))}</span>`
      : "";
    return `
      <div class="task-row ${task.done ? "is-done" : ""}" data-task-row="${UI.escapeAttr(task.id)}" data-task-done="${task.done}">
        <button class="task-check" type="button" role="checkbox" aria-checked="${task.done}" data-nursing-task="${UI.escapeAttr(task.id)}" aria-label="${task.done ? "إلغاء إنجاز" : "إنجاز"} ${UI.escapeAttr(task.text)}">
          <svg class="icon"><use href="#icon-check"></use></svg>
        </button>
        <div class="task-row-copy">
          <p>${UI.escapeHTML(task.text)}${reminderLabel}</p>
          <span><i class="task-cat-dot"></i>${UI.escapeHTML(task.category || "دراسة")} • ${UI.relativeDay(task.createdAt)}</span>
        </div>
        <button class="icon-btn icon-btn-sm danger task-delete" type="button" data-delete-task="${UI.escapeAttr(task.id)}" aria-label="حذف المهمة">
          <svg class="icon"><use href="#icon-trash"></use></svg>
        </button>
      </div>
    `;
  }

  function tasksHTML() {
    const tasks = taskFiltered();
    const counts = taskCounts();
    return `
      <div class="tab-panel tasks-panel">
        <div class="section-heading">
          <div>
            <span class="eyebrow">خطوة واحدة تكفي</span>
            <h2>مهام اليوم</h2>
            <p>لا تحملي اليوم كله مرة واحدة. اختاري القليل وأنجزيه.</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-clear-tasks ${counts.done ? "" : "disabled"}>
            <svg class="icon"><use href="#icon-rotate"></use></svg> مسح المكتمل
          </button>
        </div>
        <div class="tasks-layout">
          <div class="card task-board">
            <div class="task-board-head">
              <div class="ring" style="--value:${counts.percent}; --size:66px; --ring-width:6px">
                <span class="js-nursing-task-percent">${counts.percent}%</span>
              </div>
              <div>
                <strong class="js-nursing-task-title">${counts.total ? `أنجزتِ ${counts.done} من ${counts.total}` : "يومك ينتظر أول خطوة"}</strong>
                <p>المهام الصغيرة تصنع يومًا مطمئنًا.</p>
              </div>
            </div>
            <form class="task-add-form" data-task-form>
              <input class="input" name="task" type="text" maxlength="140" required placeholder="اكتبي مهمة صغيرة وواضحة..." aria-label="مهمة جديدة">
              <select class="select task-cat-select" name="category" aria-label="تصنيف المهمة">
                <option>دراسة</option>
                <option>روحانيات</option>
                <option>عناية</option>
                <option>واجب</option>
              </select>
              <button class="btn btn-primary" type="submit" aria-label="إضافة المهمة"><svg class="icon"><use href="#icon-plus"></use></svg></button>
            </form>
            <button class="task-reminder-toggle" type="button" data-task-reminder-toggle>${UI.icon("bell")} مع تذكير في وقت معين</button>
            <div class="task-reminder-field" data-task-reminder-field hidden>
              <input class="input" type="datetime-local" name="remindAt" data-task-remind-at aria-label="وقت التذكير">
              <select class="select" name="remindRepeat" data-task-remind-repeat aria-label="تكرار التذكير">
                <option value="none">مرة واحدة</option>
                <option value="daily">كل يوم</option>
                <option value="weekly">كل أسبوع</option>
              </select>
            </div>
            <div class="task-filters">
              <button class="filter-btn ${state.taskFilter === "all" ? "is-active" : ""}" type="button" data-task-filter="all">الكل <span>${Store.todayTasks().length}</span></button>
              <button class="filter-btn ${state.taskFilter === "open" ? "is-active" : ""}" type="button" data-task-filter="open">المتبقية <span>${Store.todayTasks().filter((task) => !task.done).length}</span></button>
              <button class="filter-btn ${state.taskFilter === "done" ? "is-active" : ""}" type="button" data-task-filter="done">المكتملة <span>${Store.todayTasks().filter((task) => task.done).length}</span></button>
            </div>
            <div class="task-list" id="nursing-task-list">              ${tasks.length
                ? tasks.map(taskRowHTML).join("")
                : UI.emptyState({
                    icon: "list-check",
                    title: state.taskFilter === "done" ? "لا مهام مكتملة بعد" : "لا مهام في هذه القائمة",
                    text: state.taskFilter === "done" ? "أنجزي مهمة صغيرة وستظهر هنا." : "ابدئي بشيء بسيط، وستشعرين بالفرق.",
                    action: state.taskFilter === "all" ? "" : `<button class="btn btn-soft btn-sm" type="button" data-task-filter="all">عرض كل المهام</button>`
                  })}
            </div>
          </div>
          <aside class="card task-side">
            <div class="task-side-art" aria-hidden="true">
              <span class="task-side-circle"></span>
              <svg class="icon"><use href="#icon-heart-pulse"></use></svg>
            </div>
            <span class="eyebrow eyebrow-warm">لكِ وحدك</span>
            <h3>تذكير صغير</h3>
            <p class="serif task-quote">لا تحتاجين أن تكوني سريعة، تحتاجين فقط أن تكملي.</p>
            <div class="task-side-divider"></div>
            <div class="task-side-row"><span>إنجاز اليوم</span><strong class="js-nursing-task-copy">${counts.total ? `${counts.done} من ${counts.total}` : "0 مهام"}</strong></div>
            <button class="btn btn-primary btn-sm btn-block" type="button" data-focus-timer><svg class="icon"><use href="#icon-timer"></use></svg> جلسة تركيز ٢٥ دقيقة</button>
          </aside>
        </div>
        <div data-content-host="tasks"></div>
      </div>
    `;
  }

  let toolsPromise = null;

  function ensureTools() {
    if (window.MarsaNursingTools) return Promise.resolve();
    if (toolsPromise) return toolsPromise;
    const load = window.MarsaApp && window.MarsaApp.loadModule;
    if (!load) return Promise.reject(new Error("Marsa loader is not ready."));
    toolsPromise = load("vendor/pdfjs/pdf.min.js?v=1.1.9")
      .catch(() => {})
      .then(() => load("js/nursing-tools.js?v=1.1.9"));
    return toolsPromise;
  }

  function tabHTML(tab) {
    if (tab === "notes") return notesHTML();
    if (tab === "schedule") return scheduleHTML();
    if (tab === "tasks") return tasksHTML();
    if (tab === "tools" && window.MarsaNursingTools) return window.MarsaNursingTools.render();
    if (tab === "review") return window.MarsaReview ? window.MarsaReview.render() : "";
    if (tab === "quiz") return window.MarsaQuiz ? window.MarsaQuiz.render() : "";
    if (tab === "exams") return window.MarsaExams ? window.MarsaExams.render() : "";
    return libraryHTML();
  }

  function focusTimerModal() {
    let total = 25 * 60;
    let remaining = total;
    let running = false;
    let timerId = null;
    let mode = "focus";

    const body = `
      <div class="focus-timer">
        <div class="focus-timer-modes">
          <button class="is-active" type="button" data-timer-mode="focus" data-minutes="25">تركيز ٢٥</button>
          <button type="button" data-timer-mode="break" data-minutes="5">استراحة ٥</button>
        </div>
        <div class="timer-ring ring" id="timer-ring" style="--value:0; --size:186px; --ring-width:9px">
          <span class="timer-time" id="timer-display">25:00</span>
        </div>
        <p class="focus-timer-copy" id="timer-status">ضعي الجوال بعيدًا، وابدئي شيئًا واحدًا فقط.</p>
        <div class="focus-timer-actions">
          <button class="btn btn-primary" type="button" data-timer-start><svg class="icon"><use href="#icon-play"></use></svg> ابدئي</button>
          <button class="btn btn-ghost" type="button" data-timer-reset>إعادة</button>
        </div>
        <div class="focus-timer-note">${UI.icon("feather")} صوت التلاوة الهادئة في الخلفية قد يساعدك. اختاري وردك من ركن القرآن.</div>
      </div>
    `;

    UI.openModal({
      eyebrow: "مساحة تركيز",
      title: "٢٥ دقيقة لكِ",
      size: "small",
      body,
      onClose: () => {
        running = false;
        if (timerId) clearInterval(timerId);
        timerId = null;
      },
      onMount: (panel) => {
        const display = panel.querySelector("#timer-display");
        const ring = panel.querySelector("#timer-ring");
        const status = panel.querySelector("#timer-status");
        const startButton = panel.querySelector("[data-timer-start]");
        const resetButton = panel.querySelector("[data-timer-reset]");

        const paint = () => {
          const minutes = Math.floor(remaining / 60);
          const seconds = remaining % 60;
          display.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
          const percent = total ? Math.round(((total - remaining) / total) * 100) : 0;
          ring.style.setProperty("--value", percent);
        };

        const setRunning = (value) => {
          running = value;
          startButton.innerHTML = running
            ? `<svg class="icon"><use href="#icon-pause"></use></svg> إيقاف مؤقت`
            : `<svg class="icon"><use href="#icon-play"></use></svg> ${remaining === total ? "ابدئي" : "أكملي"}`;
          if (running) status.textContent = "أنتِ الآن في مساحتك. خطوة واحدة، بدون تشتيت.";
        };

        const finish = () => {
          running = false;
          if (timerId) clearInterval(timerId);
          timerId = null;
          remaining = total;
          paint();
          setRunning(false);
          UI.closeModal();
          UI.toast(mode === "focus" ? "أحسنتِ! خلصتِ جلسة التركيز. خذي استراحة قصيرة." : "انتهت الاستراحة، ارجعي بخطوة هادئة.");
        };

        const tick = () => {
          if (!running) return;
          remaining -= 1;
          if (remaining <= 0) {
            finish();
            return;
          }
          paint();
          if (remaining === 60) status.textContent = "بقيت دقيقة واحدة. أكملي بهدوء.";
        };

        startButton.addEventListener("click", () => {
          if (running) {
            setRunning(false);
            if (timerId) clearInterval(timerId);
            timerId = null;
            status.textContent = "خذي نفسًا... وتكملي وقت ما تكوني جاهزة.";
            return;
          }
          if (remaining <= 0) remaining = total;
          setRunning(true);
          paint();
          timerId = setInterval(tick, 1000);
        });

        resetButton.addEventListener("click", () => {
          if (timerId) clearInterval(timerId);
          timerId = null;
          remaining = total;
          running = false;
          paint();
          setRunning(false);
          status.textContent = mode === "focus" ? "ضعي الجوال بعيدًا، وابدئي شيئًا واحدًا فقط." : "استراحة قصيرة، ولا شيء آخر مطلوب.";
        });

        panel.querySelectorAll("[data-timer-mode]").forEach((button) => {
          button.addEventListener("click", () => {
            if (timerId) clearInterval(timerId);
            timerId = null;
            running = false;
            mode = button.dataset.timerMode;
            total = Number(button.dataset.minutes) * 60;
            remaining = total;
            panel.querySelectorAll("[data-timer-mode]").forEach((item) => item.classList.toggle("is-active", item === button));
            paint();
            setRunning(false);
            status.textContent = mode === "focus" ? "ضعي الجوال بعيدًا، وابدئي شيئًا واحدًا فقط." : "خذي استراحة، واشربي ماء.";
          });
        });

        paint();
      }
    });
  }

  function openNoteForm(note, onSaved) {
    UI.openModal({
      eyebrow: note ? "تعديل ملاحظة" : "ملاحظة جديدة",
      title: note ? "رتّبي كلماتك" : "اكتبي ما لا تريدين نسيانه",
      size: "wide",
      body: noteFormHTML(note),
      onMount: (panel) => {
        const form = panel.querySelector("[data-note-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const formData = new FormData(form);
          const title = String(formData.get("title") || "").trim();
          const body = String(formData.get("body") || "").trim();
          if (!title || !body) {
            UI.toast("اكتبي عنوانًا ونصًا للملاحظة.", "warning");
            return;
          }
          const payload = {
            title,
            body,
            category: formData.get("category"),
            color: formData.get("color"),
            pinned: formData.get("pinned") === "on"
          };
          if (note) {
            Store.updateNote(note.id, payload);
          } else {
            Store.addNote(payload);
          }
          state.noteColor = payload.color;
          UI.closeModal();
          UI.toast(note ? "تم تحديث الملاحظة." : "حُفظت ملاحظتك في دفترك.");
          if (onSaved) onSaved();
        });
        panel.querySelectorAll(".swatch-label input").forEach((input) => {
          input.addEventListener("change", () => {
            panel.querySelectorAll(".swatch-label").forEach((label) => {
              const swatch = label.querySelector(".swatch");
              swatch.innerHTML = label.querySelector("input").checked ? UI.icon("check") : "";
            });
          });
        });
      }
    });
  }

  function openNoteView(note, callbacks) {
    const formatted = UI.escapeHTML(note.body || "").replace(/\n/g, "<br>");
    UI.openModal({
      eyebrow: note.category || "ملاحظة",
      title: note.title || "بدون عنوان",
      size: "normal",
      body: `
        <div class="note-view-meta">
          <span>${UI.icon(note.pinned ? "pin" : "calendar")} ${note.pinned ? "مثبتة" : "ملاحظة"} • ${UI.formatDate(note.updatedAt || note.createdAt, { day: "numeric", month: "long", year: "numeric" })}</span>
        </div>
        <div class="note-view-body">${formatted}</div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-view-edit>${UI.icon("edit")} تعديل</button>
          <button class="btn btn-danger" type="button" data-view-delete>${UI.icon("trash")} حذف</button>
          <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
        </div>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-view-edit]").addEventListener("click", () => {
          openNoteForm(note, callbacks.onSaved);
        });
        panel.querySelector("[data-view-delete]").addEventListener("click", async () => {
          const confirmed = await UI.confirm({
            title: "حذف الملاحظة؟",
            message: "هذا لا يمكن التراجع عنه. لكن يمكنك دائمًا كتابة غيرها.",
            confirmLabel: "احذفيها"
          });
          if (confirmed) {
            Store.deleteNote(note.id);
            UI.closeModal();
            UI.toast("حُذفت الملاحظة.");
            callbacks.onSaved();
          }
        });
      }
    });
  }

  function openVideoModal(video) {
    if (!video || !video.youtubeId) {
      UI.toast("رابط الفيديو غير صالح.", "warning");
      return;
    }
    const embed = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&rel=0&hl=ar`;
    UI.openModal({
      eyebrow: videoShort[video.category] || categoryLabel(video.category),
      title: video.title,
      size: "video",
      body: `
        <div class="video-modal">
          <div class="video-embed">
            <iframe src="${embed}" title="${UI.escapeAttr(video.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
          </div>
          <p>${UI.escapeHTML(video.description || "")}</p>
          <div class="video-modal-meta">
            <span>${UI.icon("youtube")} ${UI.escapeHTML(video.channel || "يوتيوب")} • ${UI.escapeHTML(video.duration || "—")}</span>
            <a class="link-arrow" href="https://www.youtube.com/watch?v=${encodeURIComponent(video.youtubeId)}" target="_blank" rel="noopener noreferrer">فتح على يوتيوب ${UI.icon("external")}</a>
          </div>
        </div>
      `
    });
  }

  function openVideoForm(onSaved) {
    UI.openModal({
      eyebrow: "مكتبتك الشخصية",
      title: "أضيفي شرحًا تثقين فيه",
      body: `
        <form class="form-grid" data-video-form>
          <div class="field">
            <label for="video-title">عنوان الفيديو</label>
            <input class="input" id="video-title" name="title" type="text" required maxlength="120" placeholder="مثال: مراجعة الأدوية النفسية">
          </div>
          <div class="field">
            <label for="video-url">رابط يوتيوب</label>
            <input class="input" id="video-url" name="url" type="url" required placeholder="https://www.youtube.com/watch?v=...">
            <span class="field-hint">أي صيغة من روابط يوتيوب تعمل.</span>
          </div>
          <div class="field">
            <label for="video-category">التصنيف</label>
            <select class="select" id="video-category" name="category">
              ${data.videoCategories.filter((category) => category.id !== "all").map((category) => `<option value="${category.id}">${category.label}</option>`).join("")}
            </select>
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">أضيفي للمكتبة</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-video-form]").addEventListener("submit", (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const formData = new FormData(form);
          const youtubeId = UI.youtubeId(formData.get("url"));
          if (!youtubeId) {
            UI.toast("الرابط لا يحتوي على فيديو يوتيوب صالح.", "warning");
            return;
          }
          Store.addCustomVideo({
            title: String(formData.get("title") || "").trim(),
            youtubeId,
            channel: "أضفتِها أنتِ",
            duration: "—",
            category: formData.get("category"),
            description: "فيديو من اختيارك، محفوظ داخل مكتبتك الخاصة."
          });
          UI.closeModal();
          UI.toast("أُضيف الفيديو إلى مكتبتك.");
          onSaved();
        });
      }
    });
  }

  function openSessionForm(session, onSaved) {
    const isEdit = Boolean(session);
    const current = session || {
      day: state.activeDay,
      start: "09:00",
      end: "10:00",
      title: "",
      place: "",
      type: "محاضرة"
    };
    UI.openModal({
      eyebrow: isEdit ? "تعديل موعد" : "خطوة جديدة",
      title: isEdit ? "رتّبي موعدك" : "أضيفي موعدًا للأسبوع",
      body: `
        <form class="form-grid" data-session-form>
          <div class="field">
            <label for="session-title">اسم المحاضرة أو الموعد</label>
            <input class="input" id="session-title" name="title" type="text" maxlength="100" required placeholder="مثال: التمريض الباطني">
          </div>
          <div class="form-row">
            <div class="field">
              <label for="session-day">اليوم</label>
              <select class="select" id="session-day" name="day">
                ${data.days.map((day) => `<option value="${day.id}" ${current.day === day.id ? "selected" : ""}>${day.name}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="session-type">النوع</label>
              <select class="select" id="session-type" name="type">
                ${SESSION_TYPES.map((type) => `<option ${current.type === type ? "selected" : ""}>${type}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="session-start">تبدأ</label>
              <input class="input" id="session-start" name="start" type="time" required value="${UI.escapeAttr(current.start)}">
            </div>
            <div class="field">
              <label for="session-end">تنتهي</label>
              <input class="input" id="session-end" name="end" type="time" required value="${UI.escapeAttr(current.end)}">
            </div>
          </div>
          <div class="field">
            <label for="session-place">المكان <span class="optional">(اختياري)</span></label>
            <input class="input" id="session-place" name="place" type="text" maxlength="80" value="${UI.escapeAttr(current.place || "")}" placeholder="قاعة، معمل، أو أونلاين">
          </div>
          <p class="field-hint form-error" data-session-error hidden>وقت النهاية لازم يكون بعد وقت البداية.</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${isEdit ? "احفظي التعديل" : "أضيفي الموعد"}</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        const form = panel.querySelector("[data-session-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const formData = new FormData(form);
          const start = String(formData.get("start"));
          const end = String(formData.get("end"));
          const error = panel.querySelector("[data-session-error]");
          if (UI.timeToMinutes(end) <= UI.timeToMinutes(start)) {
            error.hidden = false;
            return;
          }
          error.hidden = true;
          const payload = {
            day: Number(formData.get("day")),
            start,
            end,
            title: String(formData.get("title") || "").trim(),
            place: String(formData.get("place") || "").trim(),
            type: formData.get("type")
          };
          if (isEdit) {
            Store.updateSession(session.id, payload);
            UI.toast("تم تحديث الموعد.");
          } else {
            Store.addSession(payload);
            UI.toast("أُضيف الموعد إلى جدولك.");
          }
          UI.closeModal();
          onSaved();
        });
      }
    });
  }

  function nextExamInfo() {
    const list = Array.isArray(Store.state.exams) ? Store.state.exams.slice() : [];
    if (!list.length) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcoming = list
      .map((exam) => {
        const when = new Date(String(exam.date) + "T00:00:00");
        return { exam, days: Math.round((when - today) / 86400000) };
      })
      .filter((row) => row.days >= 0)
      .sort((a, b) => a.days - b.days);
    return upcoming[0] || null;
  }

  function reviewStats() {
    if (window.MarsaReview && window.MarsaReview.stats) {
      try { return window.MarsaReview.stats(); } catch (error) { return null; }
    }
    return null;
  }

  function dayQuestionHTML() {
    const card = window.MarsaReview && window.MarsaReview.todayCard ? window.MarsaReview.todayCard() : null;
    if (!card) return "";
    return `
      <section class="study-day-card" data-study-day>
        <div class="study-day-head">
          <span class="eyebrow eyebrow-teal">سؤال اليوم</span>
          <span class="study-day-tag">${UI.escapeHTML(card.tag || "")}</span>
        </div>
        <p class="study-day-q">${UI.escapeHTML(card.q)}</p>
        <div class="study-day-answer" data-study-day-answer hidden>
          <span>الإجابة</span>
          <p>${UI.escapeHTML(card.a)}</p>
        </div>
        <div class="study-day-actions">
          <button class="btn btn-soft btn-sm" type="button" data-study-day-reveal>اعرضي الإجابة</button>
          <button class="btn btn-ghost btn-sm" type="button" data-study-review>راجعي كروت تانية</button>
        </div>
      </section>
    `;
  }

  function examTileHTML() {
    const exam = nextExamInfo();
    const label = exam
      ? exam.days === 0 ? "النهارده" : exam.days === 1 ? "بكرة" : `باقي ${UI.toArabicDigits(exam.days)} يوم`
      : "";
    return `
      <button class="quick-tile quick-tile-exam" type="button" data-nursing-jump="exams">
        <span class="quick-icon quick-icon-coral">${UI.icon("calendar")}</span>
        <span class="quick-copy"><small>أقرب امتحان</small><strong>${exam ? UI.escapeHTML(exam.exam.title) : "سجّلي ميعاد الامتحان"}</strong><span>${exam ? `${UI.escapeHTML(label)} • ${UI.escapeHTML(exam.exam.date)}` : "عدّاد بيحسب لك الباقي"}</span></span>
        ${UI.icon("chevron-left", "quick-arrow")}
      </button>`;
  }

  function quickTasksHTML() {
    const tasks = taskCounts();
    const next = UI.nextSession(Store.state.sessions);
    const review = reviewStats();
    return `
      ${dayQuestionHTML()}
      <div class="nursing-quick-grid">
        ${examTileHTML()}
        <button class="quick-tile quick-tile-review" type="button" data-study-review>
          <span class="quick-icon quick-icon-teal">${UI.icon("brain")}</span>
          <span class="quick-copy"><small>كروت المراجعة</small><strong>${review ? `${UI.toArabicDigits(review.due)} كارت مستحق النهاردة` : "بطاقات قصيرة"}</strong><span>${review ? `${UI.toArabicDigits(review.mastered)} من ${UI.toArabicDigits(review.total)} ثابتة${review.streak ? ` • ${UI.toArabicDigits(review.streak)} يوم متتابع` : ""}` : "٥ دقايق تكفي"}</span></span>
          <span class="quick-ring ring" style="--value:${review && review.total ? Math.round((review.mastered / review.total) * 100) : 0}; --size:38px; --ring-width:3px"><span>${review && review.total ? Math.round((review.mastered / review.total) * 100) : 0}</span></span>
        </button>
        <button class="quick-tile" type="button" data-nursing-jump="tasks">
          <span class="quick-icon quick-icon-teal">${UI.icon("list-check")}</span>
          <span class="quick-copy"><small>مهام اليوم</small><strong>${tasks.total ? `${tasks.done} من ${tasks.total} مكتملة` : "ابدئي بأول مهمة"}</strong></span>
          <span class="quick-ring ring" style="--value:${tasks.percent}; --size:38px; --ring-width:3px"><span>${tasks.percent}</span></span>
        </button>
        <button class="quick-tile" type="button" data-nursing-jump="schedule">
          <span class="quick-icon quick-icon-sand">${UI.icon("calendar")}</span>
          <span class="quick-copy"><small>الموعد القادم</small><strong>${next ? UI.escapeHTML(next.session.title) : "أضيفي موعدك الأول"}</strong><span>${UI.escapeHTML(UI.nextSessionLabel(next))}</span></span>
          ${UI.icon("chevron-left", "quick-arrow")}
        </button>
        <button class="quick-tile" type="button" data-focus-timer>
          <span class="quick-icon quick-icon-coral">${UI.icon("timer")}</span>
          <span class="quick-copy"><small>مساحة تركيز</small><strong>٢٥ دقيقة لكِ</strong><span>اتركي كل شيء آخر</span></span>
          ${UI.icon("arrow-left", "quick-arrow")}
        </button>
      </div>
    `;
  }

  function render() {
    const tab = state.tab;
    return `
      <div class="page nursing-page page-width">
        <section class="nursing-hero">
          <span class="nursing-grid-pattern" aria-hidden="true"></span>
          <div class="nursing-hero-copy">
            <span class="eyebrow eyebrow-light">مساحة الدراسة والتمريض</span>
            <h1>ركن التمريض<span>.</span></h1>
            <p>كل شرح، ملاحظة، وموعد صغير… مرتب هنا حتى تفضلي مساحة أكبر لقلبك.</p>
            <div class="nursing-hero-actions">
              <button class="btn btn-white btn-sm" type="button" data-focus-timer><svg class="icon"><use href="#icon-timer"></use></svg> مؤقت تركيز</button>
              <button class="btn btn-glass btn-sm" type="button" data-nursing-jump="notes"><svg class="icon"><use href="#icon-note"></use></svg> ملاحظة سريعة</button>
            </div>
            <div class="nursing-hero-quote">
              <span>وَقُل رَّبِّ زِدْنِي عِلْمًا</span>
              <small>طه ١١٤</small>
            </div>
          </div>
          <div class="nursing-hero-art" aria-hidden="true">
            <span class="pulse-orbit orbit-a"></span>
            <span class="pulse-orbit orbit-b"></span>
            <span class="pulse-core"><svg class="icon"><use href="#icon-heart-pulse"></use></svg></span>
            <span class="pulse-sticker sticker-one">خطوة صغيرة</span>
            <span class="pulse-sticker sticker-two">تتكرر كل يوم</span>
            <span class="pulse-stamp">آ</span>
          </div>
          <div class="nursing-hero-stats">
            <span><strong>${allVideos().length}</strong><small>فيديو منظم</small></span>
            <span><strong>${Store.state.notes.length}</strong><small>ملاحظة محفوظة</small></span>
            <span><strong>${Store.state.sessions.length}</strong><small>موعد أسبوعي</small></span>
          </div>
        </section>

        ${quickTasksHTML()}

        <div class="nursing-tabs-row">
          <div class="nursing-tabs segmented" role="tablist" aria-label="أقسام ركن التمريض">
            <button class="${tab === "library" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "library"}" data-nursing-view="library">${UI.icon("play")} المكتبة</button>
            <button class="${tab === "notes" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "notes"}" data-nursing-view="notes">${UI.icon("note")} ملاحظاتي</button>
            <button class="${tab === "schedule" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "schedule"}" data-nursing-view="schedule">${UI.icon("calendar")} جدولي</button>
            <button class="${tab === "tasks" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "tasks"}" data-nursing-view="tasks">${UI.icon("list-check")} مهام اليوم</button>
            <button class="${tab === "tools" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "tools"}" data-nursing-view="tools">${UI.icon("calculator")} أدوات الدراسة</button>
            <button class="${tab === "review" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "review"}" data-nursing-view="review">${UI.icon("brain")} مراجعة</button>
            <button class="${tab === "quiz" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "quiz"}" data-nursing-view="quiz">${UI.icon("list-check")} اختبري نفسك</button>
            <button class="${tab === "exams" ? "is-active" : ""}" type="button" role="tab" aria-selected="${tab === "exams"}" data-nursing-view="exams">${UI.icon("calendar")} الاختبارات</button>
          </div>
          <span class="nursing-tabs-note">مساحتك محفوظة على جهازك</span>
        </div>

        <section id="nursing-panel" class="nursing-panel" aria-live="polite">
          ${tabHTML(tab)}
        </section>
      </div>
    `;
  }

  function updateVideoVisibility(root) {
    let visible = 0;
    root.querySelectorAll("[data-video-card]").forEach((card) => {
      const show = state.videoFilter === "all" || card.dataset.videoCategory === state.videoFilter;
      card.hidden = !show;
      if (show) visible += 1;
    });
    const count = root.querySelector("#video-count");
    if (count) count.textContent = `${visible} ${visible === 1 ? "فيديو" : "فيديو"}`;
  }

  function updateNotesGrid(root) {
    const grid = root.querySelector("#notes-grid");
    if (grid) grid.innerHTML = notesGridHTML();
    const count = root.querySelector("#notes-count");
    if (count) count.textContent = `${notesFiltered().length} ملاحظة`;
  }

  function updateTaskSummary(root) {
    const counts = taskCounts();
    const percent = root.querySelector("#nursing-panel .task-board-head .js-nursing-task-percent");
    if (percent) percent.textContent = `${counts.percent}%`;
    const ring = root.querySelector("#nursing-panel .task-board-head .ring");
    if (ring) ring.style.setProperty("--value", counts.percent);
    const title = root.querySelector(".js-nursing-task-title");
    if (title) title.textContent = counts.total ? `أنجزتِ ${counts.done} من ${counts.total}` : "يومك ينتظر أول خطوة";
    const copy = root.querySelector(".js-nursing-task-copy");
    if (copy) copy.textContent = counts.total ? `${counts.done} من ${counts.total}` : "0 مهام";
    const quick = root.querySelector(".quick-tile .quick-copy strong");
    if (quick) quick.textContent = counts.total ? `${counts.done} من ${counts.total} مكتملة` : "ابدئي بأول مهمة";
    const quickRing = root.querySelector(".quick-tile .quick-ring");
    if (quickRing) {
      quickRing.style.setProperty("--value", counts.percent);
      quickRing.querySelector("span").textContent = counts.percent;
    }
    root.querySelectorAll("[data-task-filter] span").forEach((span) => {
      const filter = span.closest("[data-task-filter]").dataset.taskFilter;
      if (filter === "all") span.textContent = counts.total;
      if (filter === "open") span.textContent = Store.todayTasks().filter((task) => !task.done).length;
      if (filter === "done") span.textContent = counts.done;
    });
  }

  function mount(root) {
    let setPanel = null;

    const paintPanel = (panel, tab) => {
      if (!panel) return;
      if (tab === "tools" && !window.MarsaNursingTools) {
        panel.innerHTML = `<div class="panel-loading">${UI.icon("sparkles")}<p>بنجهّز أدوات الدراسة…</p></div>`;
        ensureTools()
          .then(() => {
            if (state.tab !== "tools") return;
            panel.innerHTML = tabHTML(tab);
            UI.setupReveal(panel);
            if (window.MarsaNursingTools) window.MarsaNursingTools.bind(panel);
          })
          .catch(() => {
            panel.innerHTML = UI.emptyState({
              icon: "calculator",
              title: "أدوات الدراسة مش متاحة دلوقتي",
              text: "جرّبي تحديث الصفحة، ولو المشكلة لسه موجودة جرّبي تفتحي التطبيق من جديد."
            });
          });
        return;
      }
      panel.innerHTML = tabHTML(tab);
      UI.setupReveal(panel);
      if (window.MarsaContent) window.MarsaContent.hydrate(panel);
      if (window.MarsaGlossary) window.MarsaGlossary.decorate(panel);
      if (tab === "tools" && window.MarsaNursingTools) window.MarsaNursingTools.bind(panel);
      if (tab === "review" && window.MarsaReview) window.MarsaReview.resetSession();
      if (tab === "quiz" && window.MarsaQuiz) window.MarsaQuiz.reset();
    };

    const switchTab = (tab) => {
      state.tab = tab;
      root.querySelectorAll("[data-nursing-view]").forEach((button) => {
        const active = button.dataset.nursingView === tab;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
      });
      paintPanel(root.querySelector("#nursing-panel"), tab);
      if (tab === "library") updateVideoVisibility(root);
    };
    setPanel = switchTab;

    root.addEventListener("click", async (event) => {
      const tabButton = event.target.closest("[data-nursing-view]");
      if (tabButton) {
        switchTab(tabButton.dataset.nursingView);
        return;
      }

      const reveal = event.target.closest("[data-study-day-reveal]");
      if (reveal) {
        const box = reveal.closest("[data-study-day]");
        const answer = box ? box.querySelector("[data-study-day-answer]") : null;
        if (answer) {
          const showing = !answer.hidden;
          answer.hidden = showing;
          reveal.textContent = showing ? "اعرضي الإجابة" : "اخفيها";
        }
        return;
      }

      if (event.target.closest("[data-study-review]")) {
        switchTab("review");
        const start = root.querySelector("#nursing-panel [data-review-start]");
        if (start && !start.disabled) start.click();
        else UI.toast("مفيش كروت مستحقة دلوقتي — كل حاجة مراجعتها.", "info");
        return;
      }

      const jump = event.target.closest("[data-nursing-jump]");
      if (jump) {
        switchTab(jump.dataset.nursingJump);
        return;
      }

      if (event.target.closest("[data-focus-timer]")) {
        focusTimerModal();
        return;
      }

      const videoFilter = event.target.closest("[data-video-filter]");
      if (videoFilter) {
        state.videoFilter = videoFilter.dataset.videoFilter;
        root.querySelectorAll("[data-video-filter]").forEach((button) => {
          button.classList.toggle("is-active", button === videoFilter);
        });
        updateVideoVisibility(root);
        return;
      }

      const openVideo = event.target.closest("[data-open-video]");
      if (openVideo) {
        const video = videoById(openVideo.dataset.openVideo);
        if (video) openVideoModal(video);
        return;
      }

      const deleteVideo = event.target.closest("[data-delete-video]");
      if (deleteVideo) {
        const video = videoById(deleteVideo.dataset.deleteVideo);
        if (!video) return;
        const confirmed = await UI.confirm({
          title: "حذف الفيديو من مكتبتك؟",
          message: `سيُحذف «${video.title}» من قائمتك فقط، والفيديو الأصلي يبقى على يوتيوب.`,
          confirmLabel: "احذفي الفيديو"
        });
        if (confirmed) {
          Store.deleteCustomVideo(video.id);
          UI.toast("حُذف الفيديو من مكتبتك.");
          setPanel("library");
        }
        return;
      }

      if (event.target.closest("[data-add-video]")) {
        openVideoForm(() => setPanel("library"));
        return;
      }

      if (event.target.closest("[data-add-note]")) {
        openNoteForm(null, () => setPanel("notes"));
        return;
      }

      if (event.target.closest("[data-clear-note-search]")) {
        state.noteSearch = "";
        state.noteFilter = "all";
        setPanel("notes");
        return;
      }

      const noteFilter = event.target.closest("[data-note-filter]");
      if (noteFilter) {
        state.noteFilter = noteFilter.dataset.noteFilter;
        root.querySelectorAll("[data-note-filter]").forEach((button) => {
          button.classList.toggle("is-active", button === noteFilter);
        });
        updateNotesGrid(root);
        return;
      }

      const notePin = event.target.closest("[data-note-pin]");
      if (notePin) {
        Store.togglePin(notePin.dataset.notePin);
        updateNotesGrid(root);
        UI.toast("تم تحديث ترتيب الملاحظات.");
        return;
      }

      const noteEdit = event.target.closest("[data-note-edit]");
      if (noteEdit) {
        const note = Store.state.notes.find((item) => item.id === noteEdit.dataset.noteEdit);
        if (note) openNoteForm(note, () => setPanel("notes"));
        return;
      }

      const noteDelete = event.target.closest("[data-note-delete]");
      if (noteDelete) {
        const note = Store.state.notes.find((item) => item.id === noteDelete.dataset.noteDelete);
        if (!note) return;
        const confirmed = await UI.confirm({
          title: "حذف الملاحظة؟",
          message: "لا يمكن استرجاعها بعد الحذف.",
          confirmLabel: "احذفيها"
        });
        if (confirmed) {
          Store.deleteNote(note.id);
          UI.toast("حُذفت الملاحظة.");
          setPanel("notes");
        }
        return;
      }

      const noteView = event.target.closest("[data-note-view]");
      if (noteView) {
        const note = Store.state.notes.find((item) => item.id === noteView.dataset.noteView);
        if (note) openNoteView(note, { onSaved: () => setPanel("notes") });
        return;
      }

      const noteCard = event.target.closest("[data-note-card]");
      if (noteCard && !event.target.closest("button")) {
        const note = Store.state.notes.find((item) => item.id === noteCard.dataset.noteCard);
        if (note) openNoteView(note, { onSaved: () => setPanel("notes") });
        return;
      }

      if (event.target.closest("[data-add-session]")) {
        const target = event.target.closest("[data-add-session]");
        const day = target.dataset.addSession;
        state.activeDay = day && day !== "" ? Number(day) : state.activeDay;
        openSessionForm(null, () => setPanel("schedule"));
        return;
      }

      const editSession = event.target.closest("[data-edit-session]");
      if (editSession) {
        const session = Store.state.sessions.find((item) => item.id === editSession.dataset.editSession);
        if (session) openSessionForm(session, () => setPanel("schedule"));
        return;
      }

      const deleteSession = event.target.closest("[data-delete-session]");
      if (deleteSession) {
        const session = Store.state.sessions.find((item) => item.id === deleteSession.dataset.deleteSession);
        if (!session) return;
        const confirmed = await UI.confirm({
          title: "حذف الموعد؟",
          message: `سيُحذف «${session.title}» من جدول الأسبوع.`,
          confirmLabel: "احذفي الموعد"
        });
        if (confirmed) {
          Store.deleteSession(session.id);
          UI.toast("حُذف الموعد من جدولك.");
          setPanel("schedule");
        }
        return;
      }

      const dayTab = event.target.closest("[data-day-tab]");
      if (dayTab) {
        state.activeDay = Number(dayTab.dataset.dayTab);
        root.querySelectorAll("[data-day-tab]").forEach((button) => {
          const active = button === dayTab;
          button.classList.toggle("is-active", active);
          button.setAttribute("aria-selected", String(active));
        });
        root.querySelectorAll("[data-day-col]").forEach((column) => {
          column.classList.toggle("is-active", Number(column.dataset.dayCol) === state.activeDay);
        });
        return;
      }

      const taskFilter = event.target.closest("[data-task-filter]");
      if (taskFilter) {
        state.taskFilter = taskFilter.dataset.taskFilter;
        setPanel("tasks");
        return;
      }

      const reminderToggle = event.target.closest("[data-task-reminder-toggle]");
      if (reminderToggle) {
        const field = root.querySelector("[data-task-reminder-field]");
        if (field) {
          field.hidden = !field.hidden;
          reminderToggle.classList.toggle("is-on", !field.hidden);
          if (!field.hidden) {
            const input = field.querySelector("input");
            if (input && !input.value) {
              const soon = new Date(Date.now() + 60 * 60 * 1000);
              soon.setMinutes(0, 0, 0);
              const pad = (value) => String(value).padStart(2, "0");
              input.value = `${soon.getFullYear()}-${pad(soon.getMonth() + 1)}-${pad(soon.getDate())}T${pad(soon.getHours())}:00`;
            }
            if (input) input.focus();
          }
        }
        return;
      }

      const sessionRemind = event.target.closest("[data-session-remind]");
      if (sessionRemind) {
        createSessionReminder(sessionRemind.dataset.sessionRemind, sessionRemind);
        return;
      }

      const taskToggle = event.target.closest("[data-nursing-task]");
      if (taskToggle) {
        const id = taskToggle.dataset.nursingTask;
        Store.toggleTask(id);
        const task = Store.todayTasks().find((item) => item.id === id);
        if (task) {
          taskToggle.setAttribute("aria-checked", String(task.done));
          const row = taskToggle.closest("[data-task-row]");
          if (row) {
            row.classList.toggle("is-done", task.done);
            row.dataset.taskDone = String(task.done);
            if (state.taskFilter !== "all" && ((state.taskFilter === "open" && task.done) || (state.taskFilter === "done" && !task.done))) {
              row.hidden = true;
            }
          }
        }
        updateTaskSummary(root);
        document.dispatchEvent(new CustomEvent("marsa:taskschange"));
        return;
      }

      const deleteTask = event.target.closest("[data-delete-task]");
      if (deleteTask) {
        const confirmed = await UI.confirm({
          title: "حذف المهمة؟",
          message: "يمكنك دائمًا إضافة غيرها. لا تقسي على نفسك.",
          confirmLabel: "احذفيها"
        });
        if (confirmed) {
          Store.deleteTask(deleteTask.dataset.deleteTask);
          UI.toast("حُذفت المهمة.");
          setPanel("tasks");
        }
        return;
      }

      if (event.target.closest("[data-clear-tasks]")) {
        const confirmed = await UI.confirm({
          title: "مسح المهام المكتملة؟",
          message: "ستختفي المهام المكتملة من قائمة اليوم.",
          confirmLabel: "امسحيها"
        });
        if (confirmed) {
          Store.clearCompletedTasks();
          UI.toast("تم ترتيب قائمة اليوم.");
          setPanel("tasks");
        }
      }
    });

    root.addEventListener("submit", (event) => {
      if (event.target.matches("[data-task-form]")) {
        event.preventDefault();
        const form = event.target;
        const text = form.elements.task.value.trim();
        if (!text) return;
        const remindField = root.querySelector("[data-task-reminder-field]");
        const remindInput = root.querySelector("[data-task-remind-at]");
        const remindRepeatInput = root.querySelector("[data-task-remind-repeat]");
        const remindAt = remindField && !remindField.hidden && remindInput ? String(remindInput.value || "") : "";
        const remindRepeat = remindRepeatInput ? remindRepeatInput.value : "none";
        const task = Store.addTask(text, form.elements.category.value, remindAt ? { at: remindAt, repeat: remindRepeat } : null);
        if (remindAt && window.MarsaLifeStore) {
          window.MarsaLifeStore.addReminder({
            title: `مهمة: ${text}`,
            at: remindAt,
            repeat: remindRepeat,
            kind: "task",
            linkedTaskId: task ? task.id : ""
          });
          if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
          UI.toast("المهمة والتذكير محفوظين.", "success");
        } else {
          UI.toast("أضيفت المهمة إلى اليوم.");
        }
        setPanel("tasks");
      }
    });

    root.addEventListener("input", (event) => {
      if (event.target.id === "notes-search") {
        state.noteSearch = event.target.value;
        updateNotesGrid(root);
      }
    });

    updateVideoVisibility(root);

    const panelNode = root.querySelector("#nursing-panel");
    if (state.tab === "tools" && panelNode) {
      if (window.MarsaNursingTools) window.MarsaNursingTools.bind(panelNode);
      else paintPanel(panelNode, "tools");
    }
    if (window.MarsaReview) window.MarsaReview.bind(root);
    if (window.MarsaQuiz) window.MarsaQuiz.bind(root);
    if (window.MarsaExams) window.MarsaExams.bind(root);
  }

/* ============================================================
   Marsa — quick review: nursing flashcards with light spaced
   repetition. Everything stays on the device, works offline.
   ============================================================ */
(function () {
  "use strict";

  const CARDS = [
    { id: "vitals-adult", tag: "علامات حيوية", q: "العلامات الحيوية الطبيعية للبالغ؟", a: "الحرارة ٣٦.٥–٣٧.٥°م، النبض ٦٠–١٠٠/د، التنفس ١٢–٢٠/د، الضغط حوالي ١٢٠/٨٠، الأكسجين ٩٥٪ أو أكثر." },
    { id: "vitals-child", tag: "أطفال", q: "التنفس الطبيعي للطفل والرضيع؟", a: "الرضيع أسرع من البالغ: حديث الولادة ٣٠–٦٠/د، ثم يقل مع العمر. عدّي التنفس لدقيقة كاملة والطفل هادئ." },
    { id: "pulse-sites", tag: "علامات حيوية", q: "أماكن النبض في الجسم؟", a: "الكعبري، السباتي، العضدي، الفخذي، المأبضي، الظنبوبي الخلفي، الظهري في القدم." },
    { id: "bp-cuff", tag: "إجراءات", q: "إزاي تختاري حجم كف الضغط؟", a: "عرض الكف حوالي ٤٠٪ من محيط الذراع، وطوله يلف ٨٠٪ من الذراع. كف صغير يعطي قراءة أعلى من الحقيقة." },
    { id: "five-rights", tag: "أدوية", q: "الحقوق الخمسة لإعطاء الدواء؟", a: "المريض الصح، الدواء الصح، الجرعة الصح، الطريق الصح، الوقت الصح — والتوثيق بعدها فورًا." },
    { id: "drip-rate", tag: "أدوية", q: "معادلة حساب معدل التنقيط؟", a: "عدد النقط/دقيقة = (حجم المحلول بالمل × معامل التنقيط) ÷ عدد الدقائق. والمعامل مكتوب على العبوة." },
    { id: "npo", tag: "مصطلحات", q: "معنى NPO؟", a: "لا شيء عن طريق الفم (Nil Per Os) — قبل العمليات أو بعض التحاليل، وتُبلَّغ الممرضة المريض بموعد الامتناع." },
    { id: "prn", tag: "مصطلحات", q: "معنى PRN؟", a: "عند الحاجة — دواء يُعطى فقط عند وجود عرض، مع تسجيل الوقت والسبب." },
    { id: "im-site", tag: "إجراءات", q: "أشهر مكان للحقن العضلي للبالغ؟", a: "العضلة الألوية الظهرية (Ventrogluteal) أو الدالية للجرعات الصغيرة. الزاوية ٩٠ درجة مع سحب المكبس قبل الحقن." },
    { id: "sc-angle", tag: "أدوية", q: "زاوية الحقن تحت الجلد وملاحظاته؟", a: "٤٥–٩٠ درجة حسب سماكة الجلد، بدون تدليك، مع تدوير مكان الحقن — زي الأنسولين والهيبارين." },
    { id: "insulin", tag: "أدوية", q: "قبل إعطاء الأنسولين اعملي إيه؟", a: "اتأكدي من النوع والجرعة والوقت، وقياس السكر، وعدم تدليك المكان، وتسجيل الجرعة والموقع." },
    { id: "digoxin", tag: "أدوية", q: "قبل الدايجوكسين لازم تعدّي إيه؟", a: "النبض لمدة دقيقة. لو أقل من ٦٠/د في البالغ أو غير منتظم، أوقفي وأبلغي الطبيب." },
    { id: "heparin", tag: "أدوية", q: "مراقبة المريض على الهيبارين؟", a: "علامات النزيف (كدمات، لثة، بول أو براز دموي) ومتابعة تحاليل التجلط والصفائح." },
    { id: "transfusion", tag: "إجراءات", q: "أول ١٥ دقيقة من نقل الدم؟", a: "أهم فترة: سرعة بطيئة، ملاحظة حرارية عن قرب، وأي حرارة أو رجفة أو طفح أو ألم ظهر = أوقفي الدم فورًا وأبلغي." },
    { id: "iv-infiltration", tag: "إجراءات", q: "علامات تسرب المحلول خارج الوريد؟", a: "تورم، برودة، شحوب، ألم حول الكانيولا، وتوقف التنقيط. أوقفي المحلول وارفعي الطرف وأبلغي." },
    { id: "gcs", tag: "طوارئ", q: "مقياس جلاسكو للوعي؟", a: "من ٣ إلى ١٥: فتح العين (١–٤)، الاستجابة الكلامية (١–٥)، الاستجابة الحركية (١–٦). أقل من ٨ يحتاج مجرى هواء." },
    { id: "apgar", tag: "أطفال", q: "مقياس أبجار للمولود؟", a: "خمسة عناصر من ٠–٢: المظهر، النبض، الانعكاس، التوتر العضلي، التنفس. يُقيَّم عند الدقيقة الأولى والخامسة." },
    { id: "shock", tag: "طوارئ", q: "علامات الصدمة المبكرة؟", a: "نبض سريع وضعيف، جلد بارد رطب، قلق، عطش، انخفاض ضغط متأخر. ارفعي الأرجل واتركي الرأس منخفضًا وأعطي أكسجين." },
    { id: "hypoglycemia", tag: "طوارئ", q: "علامات نقص السكر؟", a: "رجفة، تعرق بارد، جوع شديد، خفقان، تشوش أو عصبية. لو المريض واعي: سكر سريع، ولو فاقد الوعي: جلوكوز وريدي." },
    { id: "dehydration", tag: "أساسيات", q: "علامات الجفاف؟", a: "عطش، فم جاف، بول قليل غامق، دوخة عند الوقوف، جلد مرتخي، وتسارع نبض في الحالات الأشد." },
    { id: "fluid-balance", tag: "أساسيات", q: "إزاي تحسبي توازن السوائل؟", a: "الداخل (شرب + وريدي + أنبوب تغذية) ناقص الخارج (بول + ترجيع + تصريف + عرق). سجّلي كل كمية بالمل." },
    { id: "pressure-injury", tag: "إجراءات", q: "الوقاية من قرح الفراش؟", a: "تغيير الوضعية كل ساعتين، فحص الجلد كل وردية، سطح ضغط موزّع، نظافة وجفاف، وتغذية كافية." },
    { id: "wound", tag: "إجراءات", q: "علامات التهاب الجرح؟", a: "حرارة موضعية، احمرار، تورم، ألم متزايد، صديد أو رائحة، وحرارة عامة." },
    { id: "hand-hygiene", tag: "أساسيات", q: "متى تغسلي يديك؟", a: "قبل وبعد كل مريض، قبل الإجراءات النظيفة، بعد سوائل الجسم، وبعد لمس أسطح ملوثة — ٤٠–٦٠ ثانية بالماء والصابون." },
    { id: "isolation", tag: "أساسيات", q: "أنواع العزل الأساسية؟", a: "عزل تلامسي، رذاذي (قطرات)، هوائي، ووقائي عكسي. كل نوع له معدات الحماية وتهوية الغرفة." },
    { id: "oxygen", tag: "إجراءات", q: "كم النسبة المستهدفة للأكسجين؟", a: "عادة ٩٤–٩٨٪، وفي مرضى الانسداد الرئوي المزمن ٨٨–٩٢٪. راقبي بالجهاز ولا ترفعيها بلا داعي." },
    { id: "suction", tag: "إجراءات", q: "قواعد الشفط من القصبة؟", a: "شفط قصير لا يزيد عن ١٠–١٥ ثانية، أكسجين قبل وبعد، وتعقيم، ومراقبة النبض والأكسجين." },
    { id: "catheter", tag: "إجراءات", q: "العناية بقسطرة البول؟", a: "كيس أسفل المثانة دائمًا، نظافة يومية، تفريغ منتظم، وتسجيل لون وكمية البول — وسحبها بأسرع وقت ممكن." },
    { id: "pain-scale", tag: "أساسيات", q: "إزاي تقيسي الألم؟", a: "مقياس رقمي ٠–١٠، أو الوجوه للأطفال، مع وصف النوع والمكان والتوقيت والعوامل المهيّجة." },
    { id: "postop", tag: "إجراءات", q: "أهم أولويات ما بعد العملية؟", a: "مجرى هواء، تنفس عميق وتحريك، ألم، مراقبة الجرح والنزيف، سوائل وبول، ثم حركة مبكرة للوقاية من الجلطات." },
    { id: "med-error", tag: "أدوية", q: "إيه أول خطوة لو أعطيتِ دواء غلط؟", a: "توقفي فورًا، قيّمي حالة المريض، أبلغي المسؤول والطبيب، سجّلي الحادثة بصدق، وراقبي المريض عن قرب." },
    { id: "sterile", tag: "إجراءات", q: "قاعدة التعقيم الذهبية؟", a: "المعقّم يبقى معقّمًا لو لمس المعقّم فقط. أي لمس لسطح غير معقّم أو تجاوز حافة الحقل = إعادة الإعداد." },
    { id: "charting", tag: "أساسيات", q: "قاعدة التوثيق في التمريض؟", a: "لم يُكتب لم يحدث. سجّلي الموضوعي والوقت والتوقيع، وتجنبي الآراء والتفسيرات الشخصية." },
    { id: "pediatric-dose", tag: "أدوية", q: "إزاي تُحسب جرعة الطفل؟", a: "الأفضل بالوزن: ملجم/كجم، مع حد أقصى للبالغ، ومراجعة الحساب مع ممرضة أخرى قبل الإعطاء." },
    { id: "cardiac-arrest", tag: "طوارئ", q: "ترتيب الإنعاش القلبي الأساسي؟", a: "تأكد من الوعي والتنفس، اطلب المساعدة والجهاز، ابدأ الضغطات ١٠٠–١٢٠/د بعمق ٥–٦ سم، و٣٠ ضغطة مع نفسين." },
    { id: "burn", tag: "طوارئ", q: "أول إسعاف للحروق؟", a: "ماء جاري بارد ٢٠ دقيقة، شيل الحُلي والملابس غير الملتصقة، تغطية نظيفة، وممنوع الثلج أو المعجون." },
    { id: "fall", tag: "أساسيات", q: "الوقاية من السقوط في المستشفى؟", a: "تقييم خطر السقوط، سرير منخفض وعجلات مقفولة، جرس في المتناول، إضاءة، وتوعية المريض والأهل." }
  ];

  const BOX_DAYS = [0, 1, 3, 7, 16];

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function dayKey(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function deckState() {
    const Store = window.MarsaStore;
    if (!Store || !Store.state) return { cards: {}, lastDay: "", streak: 0, reviewedToday: 0 };
    if (!Store.state.review || typeof Store.state.review !== "object") {
      Store.state.review = { cards: {}, lastDay: "", streak: 0, reviewedToday: 0 };
    }
    const review = Store.state.review;
    if (!review.cards || typeof review.cards !== "object") review.cards = {};
    return review;
  }

  function cardState(id) {
    const review = deckState();
    if (!review.cards[id]) review.cards[id] = { box: 0, due: todayKey(), seen: 0, known: 0 };
    return review.cards[id];
  }

  function dueCards() {
    const today = todayKey();
    return CARDS.filter((card) => {
      const state = cardState(card.id);
      return !state.due || state.due <= today;
    });
  }

  function deckStats() {
    const review = deckState();
    const today = todayKey();
    let mastered = 0;
    let started = 0;
    CARDS.forEach((card) => {
      const state = cardState(card.id);
      if (state.seen > 0) started += 1;
      if (state.box >= 4) mastered += 1;
    });
    const due = dueCards().length;
    return {
      total: CARDS.length,
      started,
      mastered,
      due,
      streak: review.lastDay === today ? review.streak : 0,
      reviewedToday: review.lastDay === today ? review.reviewedToday || 0 : 0
    };
  }

  function grade(id, known) {
    const review = deckState();
    const state = cardState(id);
    state.seen += 1;
    if (known) {
      state.known += 1;
      state.box = Math.min(4, state.box + 1);
    } else {
      state.box = Math.max(1, state.box - 1);
    }
    state.due = dayKey(BOX_DAYS[state.box] || 1);
    const today = todayKey();
    if (review.lastDay !== today) {
      const yesterday = dayKey(-1);
      review.streak = review.lastDay === yesterday ? (review.streak || 0) + 1 : 1;
      review.lastDay = today;
      review.reviewedToday = 0;
    }
    review.reviewedToday = (review.reviewedToday || 0) + 1;
    if (window.MarsaStore) window.MarsaStore.save();
  }

  function cardHTML(card, index, total) {
    const UI = window.MarsaUI;
    return `
      <article class="review-card" data-review-card="${UI.escapeAttr(card.id)}">
        <div class="review-card-top">
          <span class="review-tag">${UI.escapeHTML(card.tag)}</span>
          <span class="review-count">${UI.toArabicDigits(index + 1)} / ${UI.toArabicDigits(total)}</span>
        </div>
        <h3 class="review-question">${UI.escapeHTML(card.q)}</h3>
        <div class="review-answer" hidden>
          <span class="review-answer-label">الإجابة</span>
          <p>${UI.escapeHTML(card.a)}</p>
        </div>
        <div class="review-actions">
          <button class="btn btn-primary" type="button" data-review-show>اعرضي الإجابة</button>
          <div class="review-grades" hidden>
            <button class="btn btn-soft" type="button" data-review-again>أراجعها تاني</button>
            <button class="btn btn-primary" type="button" data-review-known>عرفتها</button>
          </div>
        </div>
      </article>
    `;
  }

  function reviewHTML() {
    const UI = window.MarsaUI;
    const stats = deckStats();
    const due = dueCards();
    return `
      <div class="tab-panel review-panel">
        <div class="section-heading">
          <div>
            <span class="eyebrow">مراجعة قصيرة</span>
            <h2>بطاقات المراجعة</h2>
            <p>سؤال ورا سؤال، خمس دقايق في اليوم. البطاقات اللي تعرفيها بترجع بعد أيام، واللي مش متأكدة منها بترجع بكرة.</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-review-start ${due.length ? "" : "disabled"}>
            ${UI.icon("play")} ابدئي المراجعة
          </button>
        </div>
        <div class="review-stats">
          <div class="review-stat">
            <small>مستحقة النهاردة</small>
            <strong>${UI.toArabicDigits(stats.due)}</strong>
          </div>
          <div class="review-stat">
            <small>ثابتة في دماغك</small>
            <strong>${UI.toArabicDigits(stats.mastered)}</strong>
          </div>
          <div class="review-stat">
            <small>راجعتِها النهاردة</small>
            <strong>${UI.toArabicDigits(stats.reviewedToday)}</strong>
          </div>
          <div class="review-stat">
            <small>أيام متتابعة</small>
            <strong>${UI.toArabicDigits(stats.streak)}</strong>
          </div>
        </div>
        <div class="review-stage" id="review-stage">
          ${due.length
            ? `<p class="review-ready">${UI.icon("sparkles")} عندك ${UI.toArabicDigits(due.length)} بطاقة مستحقة من ${UI.toArabicDigits(stats.total)} بطاقة.</p>`
            : UI.emptyState({
                icon: "check",
                title: "خلصتِ مراجعة النهاردة",
                text: "كل البطاقات المستحقة اتراجعت. ارتاحي، وارجعي بكرة.",
                action: `<button class="btn btn-ghost btn-sm" type="button" data-review-all>راجعي كل البطاقات برضه</button>`
              })}
        </div>
      </div>
    `;
  }

  let session = null;

  function startSession(list) {
    session = { queue: list.slice(), index: 0, known: 0, again: 0 };
    paintSession();
  }

  function paintSession() {
    const UI = window.MarsaUI;
    const stage = document.getElementById("review-stage");
    if (!stage || !session) return;
    if (session.index >= session.queue.length) {
      const done = session.known + session.again;
      stage.innerHTML = `
        <div class="review-summary">
          ${UI.icon("check")}
          <h3>خلصتِ ${UI.toArabicDigits(done)} بطاقة</h3>
          <p>عرفتي ${UI.toArabicDigits(session.known)}، و${UI.toArabicDigits(session.again)} محتاجة مراجعة تانية. مش مشكلة، ده الطبيعي.</p>
          <button class="btn btn-primary" type="button" data-review-start>جولة تانية</button>
        </div>
      `;
      session = null;
      return;
    }
    stage.innerHTML = cardHTML(session.queue[session.index], session.index, session.queue.length);
  }

  function bindReview(root) {
    root.addEventListener("click", (event) => {
      if (event.target.closest("[data-review-start]")) {
        startSession(dueCards().length ? dueCards() : CARDS);
        return;
      }
      if (event.target.closest("[data-review-all]")) {
        startSession(CARDS.slice());
        return;
      }
      if (event.target.closest("[data-review-show]")) {
        const card = event.target.closest("[data-review-card]");
        if (!card) return;
        card.querySelector(".review-answer").hidden = false;
        card.querySelector("[data-review-show]").hidden = true;
        card.querySelector(".review-grades").hidden = false;
        return;
      }
      const known = event.target.closest("[data-review-known]");
      const again = event.target.closest("[data-review-again]");
      if (known || again) {
        const card = event.target.closest("[data-review-card]");
        if (!card || !session) return;
        grade(card.dataset.reviewCard, Boolean(known));
        if (known) session.known += 1;
        else session.again += 1;
        session.index += 1;
        paintSession();
      }
    });
  }

  function todayCard() {
    if (!CARDS.length) return null;
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - start) / 86400000);
    return CARDS[dayOfYear % CARDS.length];
  }

  window.MarsaReview = {
    render: reviewHTML,
    bind: bindReview,
    stats: deckStats,
    todayCard,
    resetSession: () => { session = null; }
  };
})();

/* ============================================================
   Marsa — question bank (self-test) and exam countdown.
   Offline, saved on the device inside Store.state.
   ============================================================ */
(function () {
  const BANK = [
    { id: "q1", tag: "علامات حيوية", q: "المعدل الطبيعي لنبض البالغ أثناء الراحة؟", o: ["٦٠–١٠٠ نبضة/د", "٤٠–٥٠ نبضة/د", "١٢٠–١٤٠ نبضة/د", "١٠٠–١٣٠ نبضة/د"], a: 0, e: "النبض الطبيعي للبالغ في الراحة بين ٦٠ و١٠٠ نبضة في الدقيقة." },
    { id: "q2", tag: "علامات حيوية", q: "معدل التنفس الطبيعي للبالغ؟", o: ["٦–٨ نفس/د", "١٢–٢٠ نفس/د", "٢٥–٣٠ نفس/د", "٣٠–٤٠ نفس/د"], a: 1, e: "التنفس الطبيعي للبالغ ١٢ إلى ٢٠ في الدقيقة." },
    { id: "q3", tag: "علامات حيوية", q: "تشبع الأكسجين الطبيعي (SpO2) لمريض سليم؟", o: ["أقل من ٨٠٪", "٨٥–٨٩٪", "٩٥–١٠٠٪", "١١٠٪"], a: 2, e: "الطبيعي ٩٥٪ فأعلى، وأقل من ٩٠٪ يحتاج تدخل سريع." },
    { id: "q4", tag: "مكافحة العدوى", q: "أهم إجراء لمنع انتقال العدوى؟", o: ["لبس الكمامة فقط", "غسل الأيدي", "تعقيم الأسِرّة يوميًا", "عزل كل المرضى"], a: 1, e: "نظافة اليدين هي الإجراء الأول والأهم، قبل وبعد كل تلامس مع المريض." },
    { id: "q5", tag: "مكافحة العدوى", q: "مدة الغسل الصحي لليدين بالماء والصابون؟", o: ["٥ ثواني", "١٠ ثواني", "٢٠–٣٠ ثانية تقريبًا", "١٠ دقايق"], a: 2, e: "الاحتكاك ٢٠ ثانية على الأقل مع تغطية كل أجزاء اليد." },
    { id: "q6", tag: "أدوية", q: "الحقوق الخمسة للدواء تشمل:", o: ["المريض الصحيح والدواء الصحيح والجرعة والطريق والوقت", "الطبيب والصيدلي والممرضة", "السعر والمصدر والتاريخ", "اللون والشكل والحجم"], a: 0, e: "المريض، الدواء، الجرعة، الطريق، الوقت. وبعض المراجع بتضيف التوثيق." },
    { id: "q7", tag: "أدوية", q: "الطريق الأسرع لوصول الدواء للدورة الدموية؟", o: ["الفم", "تحت الجلد", "العضل", "الوريد"], a: 3, e: "الحقن الوريدي بيدخل الدم مباشرة فتأثيره أسرع." },
    { id: "q8", tag: "أدوية", q: "الجرعة الموصوفة ٢٥٠ ملجم، والمتوفر أقراص ١٢٥ ملجم. كام قرص؟", o: ["١", "٢", "٣", "٤"], a: 1, e: "٢٥٠ ÷ ١٢٥ = ٢ قرص." },
    { id: "q9", tag: "تغذية وسوائل", q: "علامة من علامات الجفاف؟", o: ["بول فاتح وغزير", "جلد مرن وندي", "جفاف الأغشية المخاطية وزيادة النبض", "ضغط مرتفع جدًا"], a: 2, e: "الجفاف يظهر كجفاف أغشية، عطش، بول داكن وقليل، ونبض أسرع وضغط أقل." },
    { id: "q10", tag: "إسعاف", q: "نسبة الضغطات إلى التنفس في الإنعاش القلبي لبالغ (شخص واحد)؟", o: ["١٥ : ٢", "٣٠ : ٢", "٥ : ١", "٦٠ : ٢"], a: 1, e: "٣٠ ضغطة ثم نفسين، بعمق ٥–٦ سم وبمعدل ١٠٠–١٢٠ في الدقيقة." },
    { id: "q11", tag: "إسعاف", q: "أول خطوة قبل الإنعاش القلبي؟", o: ["إعطاء دواء", "التأكد من أمان المكان ثم الوعي والتنفس", "نقل المريض فورًا", "قياس الضغط"], a: 1, e: "الأمان أولًا، ثم تقييم الوعي والتنفس، وطلب المساعدة." },
    { id: "q12", tag: "تمريض أساسي", q: "أنسب وضع لمريض فاقد الوعي ويتنفس بشكل طبيعي؟", o: ["على الظهر ورأسه مرتفع", "وضع الإفاقة (على الجنب)", "وضع الجلوس", "على البطن"], a: 1, e: "وضع الإفاقة بيحافظ على مجرى الهواء ويقلل خطر الاختناق بالقيء." },
    { id: "q13", tag: "تمريض أساسي", q: "أنسب وضع للمريض الذي يعاني من ضيق تنفس؟", o: ["مسطّح على الظهر", "نصف جالس (فاولر)", "على البطن", "رأسه لأسفل"], a: 1, e: "وضع فاولر بيسهّل حركة الحجاب الحاجز ويحسّن التنفس." },
    { id: "q14", tag: "تمريض أساسي", q: "الهدف من تغيير وضع المريض الراقد كل ساعتين؟", o: ["تخفيف الملل", "الوقاية من قرح الفراش", "تسهيل الغذاء", "خفض الحرارة"], a: 1, e: "الضغط المستمر على الجلد بيسبب قرح الضغط، والتحريك المنتظم بيمنعها." },
    { id: "q15", tag: "قلب", q: "من أعراض احتشاء عضلة القلب الشائعة:", o: ["ألم أسفل الظهر فقط", "ألم صدر ضاغط قد ينتشر للذراع أو الفك مع عرق", "حكة بالجلد", "صداع خفيف فقط"], a: 1, e: "ألم صدر ضاغط مع تعرق وغثيان وضيق نفس، وأحيانًا بدون ألم في السكر والنساء." },
    { id: "q16", tag: "سكر", q: "من أعراض نقص السكر في الدم:", o: ["رعشة وعرق وجوع وتشوش", "عطش شديد وبول كتير فقط", "سخونة", "حكة"], a: 0, e: "الانخفاض يسبب رعشة وتعرقًا وجوعًا وتشوشًا. العلاج الفوري سكر سريع المفعول إذا كان واعيًا." },
    { id: "q17", tag: "سكر", q: "أول تصرف مع مريض سكر واعٍ وسكره منخفض؟", o: ["إعطاؤه إنسولين", "عصير أو سكر سريع المفعول ثم إعادة القياس", "تركه ينام", "منعه من الأكل"], a: 1, e: "قاعدة ١٥: ١٥ جرام كربوهيدرات سريعة ثم قياس بعد ١٥ دقيقة." },
    { id: "q18", tag: "تمريض أساسي", q: "مكان قياس النبض الأكثر شيوعًا؟", o: ["الشريان الكعبري", "شريان القدم فقط", "الأذن", "الركبة"], a: 0, e: "الشريان الكعبري عند الرسغ هو الأسهل والأكثر استخدامًا." },
    { id: "q19", tag: "مكافحة العدوى", q: "الأدوات الحادة بعد الاستخدام ترمى في:", o: ["كيس عادي", "حاوية الأدوات الحادة المقاومة للثقب", "الحوض", "تعاد لغطائها بإيدين"], a: 1, e: "حاوية مخصصة مقاومة للثقب، ولا تُعاد الإبرة لغطائها بإيدين." },
    { id: "q20", tag: "تمريض أساسي", q: "الهدف الرئيسي من التوثيق التمريضي؟", o: ["إرضاء الإدارة فقط", "استمرارية الرعاية وحماية المريض والممرضة قانونيًا", "تقليل الأوراق", "اختصار الوقت"], a: 1, e: "التوثيق الدقيق بيضمن استمرارية الرعاية وبيثبت ما تم." },
    { id: "q21", tag: "أدوية", q: "إيه الإجراء قبل إعطاء أي دواء لأول مرة لمريض؟", o: ["التأكد من الحساسية", "إعطاؤه فورًا", "سؤال الجيران", "تخزينه"], a: 0, e: "اسألي دائمًا عن الحساسية وراجعي الملف قبل أول جرعة." },
    { id: "q22", tag: "أطفال", q: "أنسب طريقة لحساب جرعة الأطفال غالبًا؟", o: ["حسب العمر فقط", "حسب الوزن (ملجم/كجم) مع مراجعة الحد الأقصى", "نصف جرعة الكبار", "بالتخمين"], a: 1, e: "الوزن هو الأدق، مع مراجعة الحساب مع ممرضة أخرى." },
    { id: "q23", tag: "جروح", q: "أول إجراء لجرح ينزف بغزارة؟", o: ["ضغط مباشر بشاش نظيف", "غسله بالكحول فقط", "تركه ينزف", "ربط شديد بعيد عن الجرح بدون ضغط"], a: 0, e: "الضغط المباشر المستمر هو أول وأهم خطوة لإيقاف النزيف." },
    { id: "q24", tag: "عزل", q: "أنسب ترتيب لخلع معدات الوقاية الشخصية؟", o: ["القفازات ثم الرداء ثم النظارة ثم الكمامة مع غسل اليدين", "الكمامة أولًا", "الرداء أولًا بدون غسل", "لا يهم الترتيب"], a: 0, e: "الأكثر تلوثًا أولًا (القفاز والرداء)، والكمامة آخرًا، ثم تنظيف اليدين." },
    { id: "q25", tag: "تنفس", q: "علامة خطر على نقص الأكسجين الشديد:", o: ["زرقة الشفايف والأطراف وتشوش", "احمرار الخدود", "ابتسامة", "هدوء تام"], a: 0, e: "الزرقة والتشوش وتسارع التنفس علامات خطر تستدعي إبلاغ الفريق فورًا." },
    { id: "q26", tag: "ألم", q: "أفضل مصدر لتقييم شدة الألم؟", o: ["ملاحظة الممرضة فقط", "وصف المريض نفسه (مقياس من ٠ إلى ١٠)", "رأي الأهل فقط", "قياس الضغط فقط"], a: 1, e: "الألم تجربة شخصية، فتقييم المريض نفسه هو المرجع، مع ملاحظة العلامات." },
    { id: "q27", tag: "تمريض أساسي", q: "قبل إجراء أي إجراء تمريضي لازم:", o: ["تعريف المريض وشرح الإجراء وأخذ موافقته", "البدء مباشرة", "سؤال الزائر", "الانتظار للصباح"], a: 0, e: "تعريف المريض (بالاسم) وشرح ما سيحدث واحترام موافقته." },
    { id: "q28", tag: "سوائل", q: "أول علامة على تسرب المحلول الوريدي خارج الوريد؟", o: ["تورم وبرودة وألم مكان القسطرة", "دفء وحمرة منتشرة فقط", "هدوء", "حرارة مرتفعة"], a: 0, e: "التورم والبرودة وألم مكان القسطرة، ويجب إيقاف المحلول وإبلاغ المسؤول." }
  ];

  const MAX_SESSION = 10;
  let sess = null;

  function root() { return window.MarsaStore && window.MarsaStore.state ? window.MarsaStore.state : null; }
  function quizState() {
    const s = root();
    if (!s) return { answered: 0, correct: 0, best: 0, wrong: {} };
    if (!s.quiz || typeof s.quiz !== "object") s.quiz = { answered: 0, correct: 0, best: 0, wrong: {} };
    if (!s.quiz.wrong || typeof s.quiz.wrong !== "object") s.quiz.wrong = {};
    return s.quiz;
  }
  function save() { if (window.MarsaStore && window.MarsaStore.save) window.MarsaStore.save(); }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickQuestions() {
    const qs = quizState();
    const weak = shuffle(BANK.filter((item) => qs.wrong[item.id] > 0));
    const rest = shuffle(BANK.filter((item) => !(qs.wrong[item.id] > 0)));
    return weak.slice(0, 4).concat(rest).slice(0, MAX_SESSION).map((item) => {
      const order = shuffle(item.o.map((text, index) => ({ text, ok: index === item.a })));
      return { id: item.id, tag: item.tag, q: item.q, e: item.e, options: order };
    });
  }

  function quizHTML() {
    const UI = window.MarsaUI;
    const qs = quizState();
    const pct = qs.answered ? Math.round((qs.correct / qs.answered) * 100) : 0;
    const weakCount = Object.keys(qs.wrong).filter((k) => qs.wrong[k] > 0).length;
    return `
      <div class="tab-panel quiz-panel">
        <div class="section-heading compact">
          <span class="eyebrow">بنك أسئلة</span>
          <h2>اختبري نفسك</h2>
          <p>${UI.toArabicDigits(BANK.length)} سؤال اختيار من متعدد. الأسئلة اللي بتغلطي فيها بترجع لك أكتر.</p>
        </div>
        <div class="review-stats">
          <div class="review-stat"><span>إجاباتك</span><strong>${UI.toArabicDigits(qs.answered)}</strong></div>
          <div class="review-stat"><span>نسبة الصح</span><strong>${UI.toArabicDigits(pct)}٪</strong></div>
          <div class="review-stat"><span>أحسن نتيجة</span><strong>${UI.toArabicDigits(qs.best)} / ${UI.toArabicDigits(MAX_SESSION)}</strong></div>
          <div class="review-stat"><span>محتاجة مراجعة</span><strong>${UI.toArabicDigits(weakCount)}</strong></div>
        </div>
        <div class="review-stage" id="quiz-stage">
          <button class="btn btn-primary" type="button" data-quiz-start>${UI.icon("play")} ابدئي اختبار سريع (${UI.toArabicDigits(MAX_SESSION)} أسئلة)</button>
        </div>
      </div>`;
  }

  function paintQuiz() {
    const UI = window.MarsaUI;
    const stage = document.getElementById("quiz-stage");
    if (!stage || !sess) return;
    if (sess.index >= sess.list.length) {
      const qs = quizState();
      if (sess.score > qs.best) { qs.best = sess.score; save(); }
      const weakTags = Array.from(new Set(sess.missed)).slice(0, 4);
      stage.innerHTML = `
        <div class="review-summary">
          ${UI.icon("check")}
          <h3>نتيجتك ${UI.toArabicDigits(sess.score)} من ${UI.toArabicDigits(sess.list.length)}</h3>
          <p>${weakTags.length ? "راجعي: " + weakTags.map((t) => UI.escapeHTML(t)).join("، ") + "." : "ممتاز، مفيش غلط في الجولة دي."}</p>
          <button class="btn btn-primary" type="button" data-quiz-start>جولة تانية</button>
        </div>`;
      sess = null;
      return;
    }
    const item = sess.list[sess.index];
    stage.innerHTML = `
      <article class="review-card quiz-card" data-quiz-card="${UI.escapeAttr(item.id)}">
        <div class="review-card-top">
          <span class="review-tag">${UI.escapeHTML(item.tag)}</span>
          <span class="review-count">${UI.toArabicDigits(sess.index + 1)} / ${UI.toArabicDigits(sess.list.length)}</span>
        </div>
        <h3 class="review-question">${UI.escapeHTML(item.q)}</h3>
        <div class="quiz-options">
          ${item.options.map((opt, i) => `<button class="quiz-option" type="button" data-quiz-option="${i}">${UI.escapeHTML(opt.text)}</button>`).join("")}
        </div>
        <div class="quiz-feedback" hidden></div>
        <div class="review-actions"><button class="btn btn-primary" type="button" data-quiz-next hidden>${sess.index + 1 >= sess.list.length ? "شوفي النتيجة" : "السؤال اللي بعده"}</button></div>
      </article>`;
  }

  function answer(index) {
    const UI = window.MarsaUI;
    const card = document.querySelector("[data-quiz-card]");
    if (!card || !sess || card.dataset.done) return;
    card.dataset.done = "1";
    const item = sess.list[sess.index];
    const ok = Boolean(item.options[index] && item.options[index].ok);
    const qs = quizState();
    qs.answered += 1;
    if (ok) {
      qs.correct += 1;
      sess.score += 1;
      if (qs.wrong[item.id] > 0) qs.wrong[item.id] -= 1;
    } else {
      qs.wrong[item.id] = (qs.wrong[item.id] || 0) + 1;
      sess.missed.push(item.tag);
    }
    save();
    card.querySelectorAll("[data-quiz-option]").forEach((btn, i) => {
      btn.disabled = true;
      if (item.options[i].ok) btn.classList.add("is-correct");
      else if (i === index) btn.classList.add("is-wrong");
    });
    const fb = card.querySelector(".quiz-feedback");
    fb.hidden = false;
    fb.innerHTML = `<strong>${ok ? "صح" : "مش دقيق"}</strong> ${UI.escapeHTML(item.e)}`;
    card.querySelector("[data-quiz-next]").hidden = false;
  }

  function bindQuiz(rootEl) {
    rootEl.addEventListener("click", (event) => {
      if (event.target.closest("[data-quiz-start]")) {
        sess = { list: pickQuestions(), index: 0, score: 0, missed: [] };
        paintQuiz();
        return;
      }
      const opt = event.target.closest("[data-quiz-option]");
      if (opt) { answer(Number(opt.dataset.quizOption)); return; }
      if (event.target.closest("[data-quiz-next]")) {
        if (!sess) return;
        sess.index += 1;
        paintQuiz();
      }
    });
  }

  /* ---------- exam countdown ---------- */
  function examsList() {
    const s = root();
    if (!s) return [];
    if (!Array.isArray(s.exams)) s.exams = [];
    return s.exams;
  }
  function daysUntil(dateStr) {
    const target = new Date(dateStr + "T00:00:00");
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((target - now) / 86400000);
  }
  function examsHTML() {
    const UI = window.MarsaUI;
    const list = examsList().slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const rows = list.map((ex) => {
      const d = daysUntil(ex.date);
      const label = d < 0 ? "عدّى" : d === 0 ? "النهارده" : d === 1 ? "بكرة" : `باقي ${UI.toArabicDigits(d)} يوم`;
      const tone = d < 0 ? "is-past" : d <= 3 ? "is-soon" : "";
      return `<li class="exam-row ${tone}">
        <div><strong>${UI.escapeHTML(ex.title)}</strong><span>${UI.escapeHTML(ex.date)}</span></div>
        <b class="exam-days">${label}</b>
        <button class="btn btn-ghost btn-sm" type="button" data-exam-remove="${UI.escapeAttr(ex.id)}" aria-label="حذف ${UI.escapeAttr(ex.title)}">حذف</button>
      </li>`;
    }).join("");
    return `
      <div class="tab-panel exams-panel">
        <div class="section-heading compact">
          <span class="eyebrow">الاختبارات</span>
          <h2>عدّاد الاختبارات</h2>
          <p>سجّلي ميعاد الامتحان أو التقييم العملي وشوفي باقي كام يوم.</p>
        </div>
        <form class="exam-form" data-exam-form>
          <input type="text" name="title" maxlength="60" required placeholder="اسم الامتحان" aria-label="اسم الامتحان">
          <input type="date" name="date" required aria-label="التاريخ">
          <button class="btn btn-primary" type="submit">إضافة</button>
        </form>
        ${rows ? `<ul class="exam-list">${rows}</ul>` : `<p class="review-ready">مفيش اختبارات متسجلة لسه.</p>`}
      </div>`;
  }
  function repaintExams(rootEl) {
    const panel = rootEl.querySelector(".exams-panel");
    if (panel) {
      const wrap = document.createElement("div");
      wrap.innerHTML = examsHTML();
      panel.replaceWith(wrap.firstElementChild);
    }
    const tile = rootEl.querySelector(".quick-tile-exam");
    if (tile) {
      const wrap = document.createElement("div");
      wrap.innerHTML = examTileHTML();
      tile.replaceWith(wrap.firstElementChild);
    }
  }
  function bindExams(rootEl) {
    rootEl.addEventListener("submit", (event) => {
      const form = event.target.closest("[data-exam-form]");
      if (!form) return;
      event.preventDefault();
      const title = String(form.elements.title.value || "").trim();
      const date = String(form.elements.date.value || "");
      if (!title || !date) return;
      examsList().push({ id: "ex-" + Date.now().toString(36), title, date });
      save();
      repaintExams(rootEl);
    });
    rootEl.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-exam-remove]");
      if (!btn) return;
      const s = root();
      if (!s) return;
      s.exams = examsList().filter((ex) => ex.id !== btn.dataset.examRemove);
      save();
      repaintExams(rootEl);
    });
  }

  window.MarsaQuiz = { render: quizHTML, bind: bindQuiz, reset: () => { sess = null; } };
  window.MarsaExams = { render: examsHTML, bind: bindExams };
})();

  window.MarsaPages.nursing = { state, render, mount };
})();
