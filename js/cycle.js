/* ============================================================
   Marsa — متابعة الدورة
   تسجيل بسيط لبداية كل دورة + تقدير الدورة الجاية من إيقاعك.
   كل حاجة على الجهاز بس، ومفيش أي حاجة بتتبعت لأي مكان.
   ============================================================ */
(function () {
  "use strict";

  const KEY = "marsa_cycle_v1";
  const DEFAULT_CYCLE = 28;

  function read() {
    try {
      const raw = window.localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.starts)) return parsed;
    } catch (error) { /* ignore */ }
    return { starts: [] };
  }

  function write(next) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
      return true;
    } catch (error) {
      return false;
    }
  }

  function dayKey(date) {
    const d = date || new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseDay(key) {
    const d = new Date(String(key) + "T00:00:00");
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function daysBetween(a, b) {
    return Math.round((b - a) / 86400000);
  }

  function sorted() {
    return read().starts.slice().sort();
  }

  function addStart(key) {
    const data = read();
    const day = key || dayKey();
    if (!data.starts.includes(day)) data.starts.push(day);
    data.starts.sort();
    write(data);
    return data;
  }

  function removeStart(day) {
    const data = read();
    data.starts = data.starts.filter((item) => item !== day);
    write(data);
    return data;
  }

  function stats() {
    const list = sorted();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!list.length) {
      return { count: 0, avg: DEFAULT_CYCLE, last: null, next: null, daysUntil: null, estimate: false };
    }
    const gaps = [];
    for (let i = 1; i < list.length; i += 1) {
      const a = parseDay(list[i - 1]);
      const b = parseDay(list[i]);
      if (a && b) {
        const gap = daysBetween(a, b);
        if (gap >= 15 && gap <= 60) gaps.push(gap);
      }
    }
    const avg = gaps.length ? Math.round(gaps.reduce((n, g) => n + g, 0) / gaps.length) : DEFAULT_CYCLE;
    const lastKey = list[list.length - 1];
    const last = parseDay(lastKey);
    const next = last ? new Date(last.getTime() + avg * 86400000) : null;
    const daysUntil = next ? daysBetween(today, next) : null;
    return {
      count: list.length,
      avg,
      last: lastKey,
      next: next ? dayKey(next) : null,
      daysUntil,
      estimate: gaps.length > 0,
      gaps
    };
  }

  function arDate(key) {
    const d = parseDay(key);
    if (!d) return "";
    try {
      return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
    } catch (error) {
      return key;
    }
  }

  function cardHTML() {
    const UI = window.MarsaUI;
    const s = stats();
    const todayKey = dayKey();
    const started = sorted().includes(todayKey);
    const lastDate = s.last ? parseDay(s.last) : null;
    const daysSince = lastDate ? Math.max(0, daysBetween(lastDate, new Date(new Date().setHours(0, 0, 0, 0)))) : null;
    const progress = daysSince === null ? 0 : Math.max(0, Math.min(100, Math.round((daysSince / (s.avg || DEFAULT_CYCLE)) * 100)));
    const dueLabel = s.daysUntil === null
      ? "سجّلي أول بداية، وبعدها التطبيق يحسب إيقاعك."
      : s.daysUntil > 0
        ? `فاضل ${UI.toArabicDigits(s.daysUntil)} يوم على التقدير`
        : s.daysUntil === 0
          ? "التقدير بيقول النهاردة"
          : `التقدير عدّى بـ${UI.toArabicDigits(Math.abs(s.daysUntil))} يوم — سجّلي البداية لو بدأت`;
    return `
      <section class="cycle-card reveal" id="gn-cycle" aria-label="متابعة الدورة">
        <div class="cycle-head">
          <div>
            <span class="eyebrow eyebrow-teal">متابعتي</span>
            <h2>دورتي</h2>
            <p>تسجيل بسيط، وتقدير للدورة الجاية من إيقاعك انتِ. مش تشخيص، وكل حاجة على جهازك بس.</p>
          </div>
          <div class="cycle-ring ring" style="--value:${progress}; --size:74px; --ring-width:6px">
            <span><strong>${daysSince === null ? "—" : UI.toArabicDigits(daysSince)}</strong><small>يوم</small></span>
          </div>
        </div>
        <p class="cycle-since">${daysSince === null ? "لسه مفيش تسجيل" : `اليوم ${UI.toArabicDigits(daysSince)} من بداية آخر دورة`}</p>
        <div class="cycle-facts">
          <span><small>آخر بداية</small><strong>${s.last ? arDate(s.last) : "—"}</strong></span>
          <span><small>المتوسط</small><strong>${s.estimate ? `${UI.toArabicDigits(s.avg)} يوم` : "—"}</strong></span>
          <span><small>الجاية تقديرًا</small><strong>${s.next ? arDate(s.next) : "—"}</strong></span>
        </div>
        <p class="cycle-note">${dueLabel}</p>
        <div class="cycle-actions">
          <button class="btn btn-primary btn-sm" type="button" data-cycle-start ${started ? "disabled" : ""}>
            ${UI.icon("calendar")} ${started ? "مسجّل النهاردة" : "بدأت النهاردة"}
          </button>
          <button class="btn btn-ghost btn-sm" type="button" data-cycle-open>${UI.icon("note")} سجّلي يوم تاني</button>
        </div>
        ${s.count ? `
          <ul class="cycle-list">
            ${sorted().slice(-4).reverse().map((day) => `
              <li>
                <span>${arDate(day)}</span>
                <button class="icon-btn icon-btn-sm danger" type="button" data-cycle-remove="${day}" aria-label="حذف ${day}">${UI.icon("trash")}</button>
              </li>`).join("")}
          </ul>` : ""}
      </section>
    `;
  }

  function refresh() {
    const node = document.getElementById("gn-cycle");
    if (!node) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = cardHTML();
    node.replaceWith(wrap.firstElementChild);
  }

  function openPicker() {
    const UI = window.MarsaUI;
    if (!UI) return;
    UI.openModal({
      eyebrow: "دورتي",
      title: "سجّلي يوم بداية",
      size: "narrow",
      body: `
        <form class="cycle-form" data-cycle-form>
          <label class="field"><span>تاريخ البداية</span>
            <input class="input" name="day" type="date" value="${dayKey()}" max="${dayKey()}" required>
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
        <p class="life-card-note">التواريخ دي بتتخزن على جهازك بس، وبتدخل معاكي في النسخة الاحتياطية.</p>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-cycle-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const value = String(form.elements.day.value || "").trim();
          if (!value) return;
          addStart(value);
          dialog.close();
          refresh();
          if (window.MarsaUI) window.MarsaUI.toast("اتسجلت على جهازك.", "success");
        });
      }
    });
  }

  document.addEventListener("click", (event) => {
    const start = event.target.closest ? event.target.closest("[data-cycle-start]") : null;
    if (start) {
      event.preventDefault();
      addStart(dayKey());
      refresh();
      if (window.MarsaUI) window.MarsaUI.toast("اتسجلت بداية النهاردة.", "success");
      return;
    }
    if (event.target.closest("[data-cycle-open]")) {
      event.preventDefault();
      openPicker();
      return;
    }
    const remove = event.target.closest ? event.target.closest("[data-cycle-remove]") : null;
    if (remove) {
      event.preventDefault();
      removeStart(remove.dataset.cycleRemove);
      refresh();
    }
  });

  window.MarsaCycle = { cardHTML, stats, addStart, removeStart, refresh };
})();
