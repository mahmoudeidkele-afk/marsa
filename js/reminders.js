/* ============================================================
   Marsa — reminders and native alarms
   Browser: works while the app is open.
   Android: schedules exact local notifications that survive
   closing the app and rebooting the phone.
   ============================================================ */
(function () {
  "use strict";

  const CHECK_MS = 30000;
  const REPEATS = {
    none: "مرة واحدة",
    daily: "كل يوم",
    weekly: "كل أسبوع",
    monthly: "كل شهر"
  };

  let timer = null;
  let syncTimer = null;

  function store() {
    return window.MarsaLifeStore;
  }

  function parseTime(value) {
    if (!value) return null;
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? time : null;
  }

  function repeatOf(reminder) {
    return REPEATS[reminder && reminder.repeat] ? reminder.repeat : "none";
  }

  function addMonthsClamped(date, baseDay, months) {
    const next = new Date(date.getFullYear(), date.getMonth() + months, 1, date.getHours(), date.getMinutes(), 0, 0);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(baseDay, lastDay));
    return next;
  }

  function advance(date, repeat, baseDay) {
    const next = new Date(date);
    if (repeat === "daily") {
      next.setDate(next.getDate() + 1);
      return next;
    }
    if (repeat === "weekly") {
      next.setDate(next.getDate() + 7);
      return next;
    }
    if (repeat === "monthly") return addMonthsClamped(date, baseDay, 1);
    return null;
  }

  /**
   * First occurrence strictly after `afterMs`.
   * `reminder.at` is the start of the series, not a moving pointer.
   */
  function nextOccurrence(reminder, afterMs) {
    const base = parseTime(reminder && reminder.at);
    if (base === null) return null;
    const repeat = repeatOf(reminder);
    if (repeat === "none") return base > afterMs ? base : null;
    const baseDate = new Date(base);
    let cursor = new Date(base);
    let guard = 0;
    while (cursor.getTime() <= afterMs && guard < 5000) {
      cursor = advance(cursor, repeat, baseDate.getDate());
      guard += 1;
      if (!cursor) return null;
    }
    return cursor.getTime() > afterMs ? cursor.getTime() : null;
  }

  function nextAt(reminder, now) {
    return nextOccurrence(reminder, (now || Date.now()) - 1);
  }

  function nextReminderAt(reminder) {
    if (!reminder) return null;
    if (repeatOf(reminder) === "none" && reminder.fired) return null;
    return nextAt(reminder, Date.now());
  }

  function occurrencesInRange(reminder, startMs, endMs) {
    const base = parseTime(reminder && reminder.at);
    if (base === null) return [];
    const repeat = repeatOf(reminder);
    if (repeat === "none") return base >= startMs && base <= endMs ? [base] : [];
    const baseDate = new Date(base);
    let cursor = new Date(base);
    let guard = 0;
    while (cursor.getTime() < startMs && guard < 5000) {
      cursor = advance(cursor, repeat, baseDate.getDate());
      guard += 1;
      if (!cursor) return [];
    }
    const result = [];
    while (cursor && cursor.getTime() <= endMs && result.length < 500) {
      result.push(cursor.getTime());
      cursor = advance(cursor, repeat, baseDate.getDate());
    }
    return result;
  }

  function repeatLabel(reminder) {
    return REPEATS[repeatOf(reminder)];
  }

  function dueReminders() {
    const life = store();
    if (!life) return [];
    const now = Date.now();
    return life.state.reminders.filter((reminder) => {
      if (!reminder || !reminder.at) return false;
      const repeat = repeatOf(reminder);
      if (repeat === "none") {
        if (reminder.fired) return false;
        const time = parseTime(reminder.at);
        return time !== null && time <= now;
      }
      const lastFired = parseTime(reminder.lastFiredAt) || 0;
      const next = nextOccurrence(reminder, lastFired);
      return next !== null && next <= now;
    });
  }

  function clockLabel(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime())) return "";
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, "0");
    const suffix = h < 12 ? "ص" : "م";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${m} ${suffix}`;
  }

  async function notify(reminder) {
    const life = store();
    const UI = window.MarsaUI;
    const title = "مَرْسَى — تذكير";
    const body = reminder.title || "لديك تذكير صغير";

    /* لو التطبيق مفتوح قدامها: ترن زي المنبه بدل إشعار بيمر */
    if (document.visibilityState === "visible" && window.MarsaAlarm && window.MarsaAlarm.ring) {
      try {
        window.MarsaAlarm.ring({ label: reminder.title || "تذكير", time: clockLabel(reminder.at) });
      } catch (error) {
        if (UI) UI.toast(body, "info");
      }
      if (life) life.markReminderFired(reminder.id);
      return;
    }

    try {
      if ("Notification" in window && Notification.permission === "granted") {
        const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.ready.catch(() => null) : null;
        if (registration && typeof registration.showNotification === "function") {
          registration.showNotification(title, {
            body,
            icon: "assets/icon-192.png",
            badge: "assets/icon-192.png",
            tag: `marsa-reminder-${reminder.id}`,
            dir: "rtl",
            lang: "ar"
          });
        } else {
          new Notification(title, { body, icon: "assets/icon-192.png", dir: "rtl", lang: "ar" });
        }
      }
      if (UI) UI.toast(body, "info");
    } catch (error) {
      if (UI) UI.toast(body, "info");
    }
    if (life) life.markReminderFired(reminder.id);
  }

  function check() {
    if (window.MarsaNative && window.MarsaNative.available() && window.MarsaNative.notificationsEnabled()) {
      return;
    }
    dueReminders().forEach((reminder) => notify(reminder));
  }

  function buildAlarms() {
    const life = store();
    if (!life) return [];
    const alarms = [];
    const now = Date.now();

    life.state.reminders.forEach((reminder) => {
      if (!reminder || !reminder.at) return;
      if (repeatOf(reminder) === "none" && reminder.fired) return;
      const triggerAt = nextAt(reminder, now);
      if (!triggerAt || triggerAt <= now) return;
      alarms.push({
        id: reminder.id,
        title: reminder.title || "تذكير من مَرْسَى",
        body: repeatOf(reminder) === "none" ? "حان الآن" : `تذكير ${repeatLabel(reminder)}`,
        triggerAt,
        baseAt: parseTime(reminder.at),
        repeat: repeatOf(reminder),
        route: "#/today"
      });
    });

    if (window.MarsaPrayer && window.MarsaPrayer.upcomingAlarms) {
      alarms.push.apply(alarms, window.MarsaPrayer.upcomingAlarms(14));
    }

    const trip = life.state.safeTrip;
    if (trip && trip.active) {
      const arrival = parseTime(trip.expectedAt);
      if (arrival && arrival > now) {
        alarms.push({
          id: "safe_trip_arrival",
          title: "رحلة آمنة — وقت الوصول",
          body: `هل وصلتِ إلى ${trip.destination || "وجهتك"}؟ افتحي مَرْسَى لتأكيد الوصول أو التأجيل.`,
          triggerAt: arrival,
          repeat: "none",
          route: "#/spaces?tab=safety&trip=1"
        });
      }
    }

    (life.state.capsules || []).forEach((capsule) => {
      if (!capsule || !capsule.openAt) return;
      const parts = String(capsule.openAt).split("-").map(Number);
      if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) return;
      const openAt = new Date(parts[0], parts[1] - 1, parts[2], 9, 0, 0, 0).getTime();
      if (openAt <= now) return;
      alarms.push({
        id: `capsule_${capsule.id}`,
        title: "رسالة من الماضي",
        body: `رسالتك «${capsule.title || "إلى نفسي"}» أصبحت جاهزة للفتح.`,
        triggerAt: openAt,
        repeat: "none",
        route: "#/spaces?tab=vault"
      });
    });

    return alarms.sort((a, b) => a.triggerAt - b.triggerAt);
  }

  function reconcileOneShots() {
    const life = store();
    if (!life) return;
    const now = Date.now();
    life.state.reminders.forEach((reminder) => {
      if (!reminder || repeatOf(reminder) !== "none" || reminder.fired) return;
      const time = parseTime(reminder.at);
      if (time !== null && time <= now) life.markReminderFired(reminder.id);
    });
  }

  function syncAll() {
    if (!window.MarsaNative || !window.MarsaNative.available()) return false;
    reconcileOneShots();
    return window.MarsaNative.syncAlarms(buildAlarms());
  }

  function scheduleSync() {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      syncAll();
    }, 250);
  }

  function init() {
    if (timer) clearInterval(timer);
    const native = window.MarsaNative && window.MarsaNative.available();
    if (native) {
      syncAll();
      timer = setInterval(syncAll, 10 * 60 * 1000);
    } else {
      check();
      timer = setInterval(check, CHECK_MS);
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      if (native) scheduleSync();
      else check();
    });
    window.addEventListener("focus", () => {
      if (native) scheduleSync();
      else check();
    });
    window.addEventListener("marsa:alarms-changed", scheduleSync);
  }

  function requestPermission(callback) {
    if (!window.MarsaNative) {
      if (callback) callback(false);
      return;
    }
    window.MarsaNative.requestNotificationPermission(callback);
  }

  window.MarsaReminders = {
    REPEATS,
    init,
    check,
    dueReminders,
    buildAlarms,
    syncAll,
    scheduleSync,
    requestPermission,
    nextOccurrence,
    nextAt,
    nextReminderAt,
    occurrencesInRange,
    repeatLabel
  };
})();
