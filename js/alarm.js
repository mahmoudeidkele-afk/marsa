/* ============================================================
   Marsa — منبه وتذكيرات
   بيرن والتطبيق مفتوح (صوت + شاشة + إشعار)، وبيبعت إشعار من
   الـservice worker لو التطبيق في الخلفية ومثبّت.
   الحد الصريح: الويب مش بيضمن منبه والتليفون مقفول أو التطبيق
   مقفول — ده محتاج نسخة APK.
   ============================================================ */
(function () {
  "use strict";

  const KEY = "marsa_alarms_v1";
  const UI = window.MarsaUI || null;
  let timer = null;
  let audioCtx = null;
  let ringing = null;

  const DAYS = [
    { id: 6, label: "السبت" },
    { id: 0, label: "الأحد" },
    { id: 1, label: "الاتنين" },
    { id: 2, label: "التلات" },
    { id: 3, label: "الأربع" },
    { id: 4, label: "الخميس" },
    { id: 5, label: "الجمعة" }
  ];

  function load() {
    try {
      const list = JSON.parse(window.localStorage.getItem(KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function save(list) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (error) {
      return false;
    }
  }

  function uid() {
    return "al_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }

  function add(alarm) {
    const list = load();
    const record = Object.assign(
      { id: uid(), label: "منبه", time: "07:00", days: [], enabled: true, createdAt: new Date().toISOString() },
      alarm || {}
    );
    list.push(record);
    save(list);
    return record;
  }

  function update(id, patch) {
    const list = load();
    const row = list.find((item) => item.id === id);
    if (!row) return null;
    Object.assign(row, patch || {});
    save(list);
    return row;
  }

  function remove(id) {
    save(load().filter((item) => item.id !== id));
    return true;
  }

  function minutesNow() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function matches(alarm, date) {
    if (!alarm.enabled) return false;
    const [hour, minute] = String(alarm.time || "07:00").split(":").map((value) => Number(value));
    if (date.getHours() !== hour || date.getMinutes() !== minute) return false;
    if (!Array.isArray(alarm.days) || !alarm.days.length) return true;
    return alarm.days.indexOf(date.getDay()) !== -1;
  }

  function tone() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      [0, 0.45, 0.9].forEach((offset) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now + offset);
        osc.frequency.exponentialRampToValueAtTime(660, now + offset + 0.32);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.4);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.45);
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  function notify(title, body) {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    try {
      const registration = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (registration) {
        registration.postMessage({ type: "marsa-notify", title: title, body: body });
        return true;
      }
      new Notification(title, { body: body, icon: "assets/icon-192.png", badge: "assets/icon-192.png", tag: "marsa-alarm" });
      return true;
    } catch (error) {
      return false;
    }
  }

  function showRinging(alarm) {
    if (!UI || !UI.openModal) return;
    if (ringing) return;
    ringing = alarm;
    tone();
    UI.openModal({
      eyebrow: "منبه مَرْسَى",
      title: alarm.label || "وقت المنبه",
      size: "narrow",
      body: `
        <div class="marsa-ringing">
          <span class="marsa-ringing-icon" aria-hidden="true">${UI.icon("bell")}</span>
          <p>${UI.escapeHTML(String(alarm.time || ""))} — ${UI.escapeHTML(alarm.label || "منبه")}</p>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-alarm-stop>أوقفي</button>
          <button class="btn btn-ghost" type="button" data-alarm-snooze>بعد ٥ دقايق</button>
        </div>
      `,
      onClose: () => {
        ringing = null;
      },
      onMount(body, dialog) {
        const stop = body.querySelector("[data-alarm-stop]");
        if (stop) {
          stop.addEventListener("click", () => {
            ringing = null;
            dialog.close();
          });
        }
        const snooze = body.querySelector("[data-alarm-snooze]");
        if (snooze) {
          snooze.addEventListener("click", () => {
            const next = new Date(Date.now() + 5 * 60000);
            const hh = String(next.getHours()).padStart(2, "0");
            const mm = String(next.getMinutes()).padStart(2, "0");
            add({ label: (alarm.label || "منبه") + " (تأجيل)", time: hh + ":" + mm, days: [], enabled: true, oneShot: true });
            ringing = null;
            dialog.close();
            if (UI.toast) UI.toast("هيرن تاني بعد ٥ دقايق.", "success");
          });
        }
      }
    });
    notify(alarm.label || "منبه مَرْسَى", "دلوقتي وقت " + String(alarm.time || ""));
  }

  function tick() {
    const now = new Date();
    const list = load();
    let changed = false;
    list.forEach((alarm) => {
      if (!matches(alarm, now)) return;
      const stamp = now.toISOString().slice(0, 16);
      if (alarm.lastFired === stamp) return;
      alarm.lastFired = stamp;
      changed = true;
      showRinging(alarm);
      if (alarm.oneShot) alarm.enabled = false;
    });
    if (changed) save(list);
  }

  function start() {
    if (timer) return;
    tick();
    timer = window.setInterval(tick, 20000);
  }

  async function requestPermission() {
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    try {
      const result = await Notification.requestPermission();
      return result;
    } catch (error) {
      return "error";
    }
  }

  function permission() {
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission;
  }

  window.MarsaAlarm = {
    DAYS: DAYS,
    load: load,
    add: add,
    update: update,
    remove: remove,
    requestPermission: requestPermission,
    permission: permission,
    ring: showRinging,
    test: function (id) {
      const alarm = load().find((item) => item.id === id) || { label: "تجربة المنبه", time: "الآن" };
      showRinging(alarm);
    },
    start: start
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
