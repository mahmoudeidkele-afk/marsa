/* ============================================================
   Marsa — safe trip check-in
   A local timer, a trusted contact, and a notification that
   asks “did you arrive?” even if the app is closed.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;

  function state() {
    return Store.state.safeTrip || {};
  }

  function contactDefaults() {
    const safety = Store.state.safety || {};
    return {
      name: safety.trustedName || "",
      phone: safety.trustedPhone || ""
    };
  }

  function check() {
    const trip = state();
    if (!trip.active || !trip.expectedAt) return trip;
    const expected = new Date(trip.expectedAt).getTime();
    if (Number.isFinite(expected) && Date.now() > expected + 60000 && trip.status !== "overdue") {
      return Store.saveSafeTrip({ status: "overdue" });
    }
    return trip;
  }

  function active() {
    return Boolean(state().active);
  }

  function statusLabel(trip) {
    if (!trip || !trip.active) return "غير مفعّلة";
    if (trip.status === "overdue") return "تأخرت عن وقت الوصول";
    return "رحلة جارية";
  }

  function remainingText(expectedAt) {
    const expected = new Date(expectedAt).getTime();
    if (!Number.isFinite(expected)) return "";
    const diff = expected - Date.now();
    if (diff <= 0) return "حان وقت الوصول";
    const minutes = Math.ceil(diff / 60000);
    if (minutes < 60) return `متبقي ${UI.toArabicDigits(minutes)} دقيقة`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `متبقي ${UI.toArabicDigits(hours)} س ${UI.toArabicDigits(rest)} د`;
  }

  function start(input) {
    const destination = String(input.destination || "").trim();
    const minutes = Math.max(5, Math.min(1440, Number(input.minutes) || 60));
    if (!destination) return null;
    const now = new Date();
    const expected = new Date(now.getTime() + minutes * 60000);
    const defaults = contactDefaults();
    const trip = Store.saveSafeTrip({
      active: true,
      destination,
      startedAt: now.toISOString(),
      expectedAt: expected.toISOString(),
      contactName: String(input.contactName || defaults.name || "").trim(),
      contactPhone: String(input.contactPhone || defaults.phone || "").trim(),
      note: String(input.note || "").trim(),
      status: "active",
      checkedInAt: ""
    });
    if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
    return trip;
  }

  function arrive() {
    const trip = Store.saveSafeTrip({
      active: false,
      status: "arrived",
      checkedInAt: new Date().toISOString()
    });
    if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
    return trip;
  }

  function delay(minutes) {
    const trip = state();
    const base = Math.max(Date.now(), new Date(trip.expectedAt || Date.now()).getTime());
    const expected = new Date(base + (Number(minutes) || 15) * 60000);
    const next = Store.saveSafeTrip({
      active: true,
      expectedAt: expected.toISOString(),
      status: "active"
    });
    if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
    return next;
  }

  function cancel() {
    const trip = Store.saveSafeTrip({
      active: false,
      status: "canceled"
    });
    if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
    return trip;
  }

  function shareText() {
    const trip = state();
    const contact = trip.contactName ? `الشخص الموثوق: ${trip.contactName} ${trip.contactPhone || ""}` : "";
    return `أنا في رحلة آمنة إلى ${trip.destination || "وجهتي"}. وقت الوصول المتوقع: ${trip.expectedAt ? UI.formatTime(trip.expectedAt) : "غير محدد"}. ${contact} سأؤكد الوصول عبر مَرْسَى.`;
  }

  function share() {
    const text = shareText();
    if (navigator.share) {
      navigator.share({ title: "رحلة آمنة", text }).catch(() => {});
      return;
    }
    UI.copyText(text);
  }

  function requestNotifications() {
    if (!window.MarsaReminders) return;
    window.MarsaReminders.requestPermission((granted) => {
      UI.toast(granted ? "تم تفعيل إشعارات الرحلة" : "لم يُسمح بالإشعارات؛ سنستخدم تنبيهًا داخل التطبيق", granted ? "success" : "warning");
    });
  }

  function notifyLine() {
    const native = window.MarsaNative && window.MarsaNative.available ? window.MarsaNative.available() : false;
    if (!native) {
      return `<span class="trip-notify">${UI.icon("bell")} في المتصفح يظهر التنبيه أثناء فتح التطبيق فقط</span>`;
    }
    const enabled = window.MarsaNative.notificationsEnabled ? window.MarsaNative.notificationsEnabled() : false;
    if (enabled) return `<span class="trip-notify is-on">${UI.icon("bell")} الإشعار سيعمل حتى لو كان التطبيق مقفولًا</span>`;
    return `<button class="trip-notify is-off" type="button" data-trip-notify>${UI.icon("bell")} فعّلي إشعار وقت الوصول</button>`;
  }

  function renderCard() {
    const trip = check();
    if (!trip.active) {
      return `
        <article class="safety-card trip-card" id="safe-trip">
          <div class="safety-card-head">
            <span class="safety-card-icon">${UI.icon("map-pin")}</span>
            <div><h3>رحلة آمنة</h3><p>أخبري مَرْسَى إلى أين، ومتى تتوقعين الوصول.</p></div>
          </div>
          <form class="life-form trip-form" data-trip-form>
            <label class="field"><span>إلى أين؟</span><input class="input" name="destination" maxlength="80" placeholder="مثال: الجامعة، بيت الأهل"></label>
            <div class="form-row">
              <label class="field"><span>المدة المتوقعة</span>
                <select class="input select" name="minutes">
                  <option value="15">١٥ دقيقة</option>
                  <option value="30">٣٠ دقيقة</option>
                  <option value="45">٤٥ دقيقة</option>
                  <option value="60" selected>ساعة</option>
                  <option value="90">ساعة ونصف</option>
                  <option value="120">ساعتان</option>
                  <option value="180">٣ ساعات</option>
                </select>
              </label>
              <label class="field"><span>رقم الشخص الموثوق</span><input class="input" name="contactPhone" inputmode="tel" value="${UI.escapeAttr(contactDefaults().phone)}" placeholder="اختياري"></label>
            </div>
            <label class="field"><span>ملاحظة صغيرة</span><input class="input" name="note" maxlength="120" placeholder="مثال: مع صديقتي، رقم السيارة"></label>
            <div class="trip-actions">
              <button class="btn btn-primary" type="submit">${UI.icon("shield")} ابدئي الرحلة</button>
              <span class="trip-note">لن تُرسل رسالة تلقائيًا؛ سنسألك عند الوصول.</span>
            </div>
            ${notifyLine()}
          </form>
        </article>
      `;
    }

    const overdue = trip.status === "overdue";
    const contact = trip.contactPhone ? `<a class="btn btn-ghost btn-sm" href="tel:${String(trip.contactPhone).replace(/[^\d+]/g, "")}">${UI.icon("phone")} ${UI.escapeHTML(trip.contactName || "اتصال")}</a>` : "";
    return `
      <article class="safety-card trip-card ${overdue ? "is-overdue" : ""}" id="safe-trip">
        <div class="safety-card-head">
          <span class="safety-card-icon">${UI.icon(overdue ? "alert" : "map-pin")}</span>
          <div><h3>${overdue ? "هل وصلتِ بسلام؟" : "رحلة آمنة"}</h3><p>${UI.escapeHTML(trip.destination)} • ${UI.escapeHTML(statusLabel(trip))}</p></div>
          <span class="trip-status ${overdue ? "is-overdue" : ""}">${UI.escapeHTML(remainingText(trip.expectedAt))}</span>
        </div>
        <div class="trip-details">
          <div><small>وقت الوصول المتوقع</small><strong>${UI.formatTime(trip.expectedAt)}</strong></div>
          <div><small>الشخص الموثوق</small><strong>${UI.escapeHTML(trip.contactName || "غير مسجّل")}</strong></div>
        </div>
        ${overdue ? `<p class="trip-overdue-note">مرّ وقت الوصول ولم تؤكدي بعد. افتحي مَرْسَى أو أرسلي رسالة للشخص الموثوق.</p>` : ""}
        <div class="trip-actions">
          <button class="btn btn-primary" type="button" data-trip-arrive>${UI.icon("check")} وصلت بسلام</button>
          <button class="btn btn-soft" type="button" data-trip-delay>${UI.icon("clock")} تأجيل ١٥ دقيقة</button>
          ${contact}
          <button class="btn btn-ghost" type="button" data-trip-share>${UI.icon("send")} شاركي التفاصيل</button>
          <button class="btn btn-ghost btn-sm" type="button" data-trip-cancel>إلغاء</button>
        </div>
        ${notifyLine()}
      </article>
    `;
  }

  function openCheckin(ctx) {
    const trip = check();
    if (!trip.active) {
      if (ctx && ctx.refresh) ctx.refresh();
      return;
    }
    UI.openModal({
      eyebrow: "رحلة آمنة",
      title: "هل وصلتِ بسلام؟",
      size: "small",
      body: `
        <div class="trip-checkin">
          <span class="trip-checkin-icon">${UI.icon("map-pin")}</span>
          <p>إلى <strong>${UI.escapeHTML(trip.destination)}</strong>، كان وقت الوصول المتوقع ${UI.formatTime(trip.expectedAt)}.</p>
          <div class="modal-actions modal-actions-stack">
            <button class="btn btn-primary btn-block" type="button" data-trip-checkin-arrive>${UI.icon("check")} وصلت بسلام</button>
            <button class="btn btn-soft btn-block" type="button" data-trip-checkin-delay>${UI.icon("clock")} تأخير ١٥ دقيقة</button>
            ${trip.contactPhone ? `<a class="btn btn-ghost btn-block" href="tel:${String(trip.contactPhone).replace(/[^\d+]/g, "")}">${UI.icon("phone")} اتصلي بـ ${UI.escapeHTML(trip.contactName || "الشخص الموثوق")}</a>` : ""}
            <button class="btn btn-ghost btn-block" type="button" data-close-modal>ليس الآن</button>
          </div>
        </div>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-trip-checkin-arrive]").addEventListener("click", () => {
          arrive();
          UI.closeModal();
          UI.toast("الحمد لله على السلامة", "success");
          if (ctx && ctx.refresh) ctx.refresh();
        });
        panel.querySelector("[data-trip-checkin-delay]").addEventListener("click", () => {
          delay(15);
          UI.closeModal();
          UI.toast("تم تأجيل التنبيه ١٥ دقيقة", "success");
          if (ctx && ctx.refresh) ctx.refresh();
        });
      }
    });
  }

  function bind(root, ctx) {
    const panel = root || document;
    const form = panel.querySelector("[data-trip-form]");
    if (form && !form.dataset.bound) {
      form.dataset.bound = "1";
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const trip = start({
          destination: data.get("destination"),
          minutes: data.get("minutes"),
          contactName: contactDefaults().name,
          contactPhone: data.get("contactPhone"),
          note: data.get("note")
        });
        if (!trip) {
          UI.toast("اكتبي وجهتك أولًا", "warning");
          return;
        }
        UI.toast("بدأت الرحلة الآمنة. سنسألك عند الوصول.", "success");
        if (window.MarsaReminders && window.MarsaReminders.requestPermission) window.MarsaReminders.requestPermission();
        if (ctx && ctx.refresh) ctx.refresh();
      });
    }
    panel.querySelectorAll("[data-trip-arrive]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", () => {
        arrive();
        UI.toast("الحمد لله على السلامة", "success");
        if (ctx && ctx.refresh) ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-trip-delay]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", () => {
        delay(15);
        UI.toast("تم تأجيل التنبيه ١٥ دقيقة", "success");
        if (ctx && ctx.refresh) ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-trip-cancel]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", () => {
        cancel();
        UI.toast("أُلغيت الرحلة", "info");
        if (ctx && ctx.refresh) ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-trip-share]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", share);
    });
    panel.querySelectorAll("[data-trip-notify]").forEach((button) => {
      if (button.dataset.bound) return;
      button.dataset.bound = "1";
      button.addEventListener("click", requestNotifications);
    });
    if (ctx && ctx.params && String(ctx.params.get("trip") || "") === "1" && active()) {
      openCheckin(ctx);
    }
  }

  function pulse() {
    const trip = check();
    if (!trip.active) {
      return `
        <a class="home-pulse-card" href="#/spaces?tab=safety">
          <span class="home-pulse-icon">${UI.icon("shield")}</span>
          <span class="home-pulse-copy"><small>الأمان</small><strong>رحلة آمنة</strong><span>ابدئيها قبل الخروج</span></span>
          <span class="home-pulse-arrow">${UI.icon("chevron-left")}</span>
        </a>
      `;
    }
    return `
      <a class="home-pulse-card ${trip.status === "overdue" ? "is-alert" : ""}" href="#/spaces?tab=safety&trip=1">
        <span class="home-pulse-icon">${UI.icon(trip.status === "overdue" ? "alert" : "map-pin")}</span>
        <span class="home-pulse-copy"><small>رحلة آمنة</small><strong>${UI.escapeHTML(trip.destination)}</strong><span>${UI.escapeHTML(remainingText(trip.expectedAt))}</span></span>
        <span class="home-pulse-arrow">${UI.icon("chevron-left")}</span>
      </a>
    `;
  }

  window.MarsaSafeTrip = {
    state,
    active,
    check,
    start,
    arrive,
    delay,
    cancel,
    share,
    openCheckin,
    renderCard,
    bind,
    pulse,
    statusLabel,
    remainingText
  };
})();
