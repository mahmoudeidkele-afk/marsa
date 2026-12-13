/* ============================================================
   Marsa — Focus timer (Pomodoro)
   A quiet 25/5 study timer for nursing revision. Offline,
   with a session counter that survives reloads.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const KEY = "marsa_focus_v1";
  const DEFAULTS = { focus: 25, short: 5, long: 15 };

  let settings = load();
  let mode = "focus";
  let remaining = settings.focus * 60;
  let running = false;
  let timerId = null;
  let endAt = 0;

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && saved.settings) {
        return { ...DEFAULTS, ...saved.settings, sessions: saved.sessions || 0, log: Array.isArray(saved.log) ? saved.log : [] };
      }
    } catch (error) { /* start fresh */ }
    return { ...DEFAULTS, sessions: 0, log: [] };
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        settings: { focus: settings.focus, short: settings.short, long: settings.long },
        sessions: settings.sessions,
        log: settings.log
      }));
    } catch (error) { /* ignore */ }
  }

  function durationFor(m) {
    return (settings[m] || 25) * 60;
  }

  function chime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18, 0.36].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = i === 2 ? 880 : 660;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.18);
      });
    } catch (error) { /* audio optional */ }
  }

  function fmt(seconds) {
    const s = Math.max(0, Math.round(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function paint() {
    const label = document.querySelector("[data-focus-label]");
    const time = document.querySelector("[data-focus-time]");
    const toggle = document.querySelector("[data-focus-toggle]");
    const ring = document.querySelector("[data-focus-ring]");
    if (time) time.textContent = fmt(remaining);
    if (label) {
      label.textContent = mode === "focus" ? "وقت التركيز" : mode === "short" ? "استراحة قصيرة" : "استراحة طويلة";
    }
    if (toggle) {
      toggle.innerHTML = running
        ? `<svg class="icon"><use href="#icon-pause"></use></svg> إيقاف مؤقت`
        : `<svg class="icon"><use href="#icon-play"></use></svg> ابدأ`;
    }
    if (ring) {
      const total = durationFor(mode);
      const pct = total ? (1 - remaining / total) * 100 : 0;
      ring.style.background = `conic-gradient(var(--teal) ${pct}%, var(--line) ${pct}% 100%)`;
    }
    document.querySelectorAll("[data-focus-sessions]").forEach((el) => {
      el.textContent = settings.sessions;
    });
    document.querySelectorAll("[data-focus-mode]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.focusMode === mode);
    });
  }

  function stop() {
    running = false;
    if (timerId) clearInterval(timerId);
    timerId = null;
  }

  function start() {
    if (running) return;
    running = true;
    endAt = Date.now() + remaining * 1000;
    timerId = setInterval(() => {
      remaining = (endAt - Date.now()) / 1000;
      if (remaining <= 0) finish();
      paint();
    }, 250);
    paint();
  }

  function pause() {
    if (!running) return;
    remaining = Math.max(0, (endAt - Date.now()) / 1000);
    stop();
    paint();
  }

  function finish() {
    stop();
    chime();
    if (mode === "focus") {
      settings.sessions += 1;
      settings.log = (settings.log || []).concat([{ at: new Date().toISOString(), minutes: Number(settings.focus) || 25 }]).slice(-240);
      save();
      setMode(settings.sessions % 4 === 0 ? "long" : "short");
      if (UI) UI.toast("أحسنت! خذي استراحة مستحقّة.", "success");
    } else {
      setMode("focus");
      if (UI) UI.toast("خلصت الاستراحة. جاهزة تكملي؟", "success");
    }
  }

  function setMode(next) {
    mode = next;
    remaining = durationFor(mode);
    stop();
    paint();
  }

  function toggle() {
    if (running) pause();
    else start();
  }

  function totals() {
    const log = settings.log || [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today.getTime() - 6 * 86400000);
    let todayMinutes = 0;
    let weekMinutes = 0;
    let todayCount = 0;
    const days = new Set();
    log.forEach((entry) => {
      const at = new Date(entry.at);
      if (Number.isNaN(at.getTime())) return;
      const minutes = Number(entry.minutes) || 0;
      if (at >= today) {
        todayMinutes += minutes;
        todayCount += 1;
      }
      if (at >= weekAgo) {
        weekMinutes += minutes;
        days.add(at.toDateString());
      }
    });
    return { todayMinutes, weekMinutes, todayCount, activeDays: days.size };
  }

  function widget() {
    return `
      <div class="focus-widget" data-focus-widget>
        <div class="focus-dial" data-focus-ring>
          <div class="focus-dial-inner">
            <strong data-focus-time>${fmt(remaining)}</strong>
            <small data-focus-label>${mode === "focus" ? "وقت التركيز" : "استراحة"}</small>
          </div>
        </div>
        <div class="focus-controls">
          <div class="focus-modes">
            <button type="button" data-focus-mode="focus">تركيز</button>
            <button type="button" data-focus-mode="short">قصيرة</button>
            <button type="button" data-focus-mode="long">طويلة</button>
          </div>
          <div class="focus-buttons">
            <button class="btn btn-primary" type="button" data-focus-toggle>${running ? "إيقاف مؤقت" : "ابدأ"}</button>
            <button class="btn btn-ghost" type="button" data-focus-reset>إعادة</button>
          </div>
          <p class="focus-count">جلسات اليوم: <strong data-focus-sessions>${totals().todayCount}</strong></p>
          <p class="focus-log">${totals().todayMinutes ? `تركيز النهاردة: <strong>${totals().todayMinutes} دقيقة</strong> • آخر ٧ أيام: ${totals().weekMinutes} دقيقة` : "أول جلسة النهاردة تتحسب هنا."}</p>
        </div>
      </div>
    `;
  }

  function panel() {
    UI.openModal({
      title: "مؤقت التركيز",
      eyebrow: "دراسة بهدوء",
      body: `
        <p class="soft-note">خمسة وعشرون دقيقة تركيز، وبعدها استراحة. كل أربع جلسات استراحة أطول. العدّاد بيحفظ نفسه حتى لو قفلت التطبيق.</p>
        ${widget()}
      `
    });
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest) return;
    if (event.target.closest("[data-focus-toggle]")) { event.preventDefault(); toggle(); return; }
    if (event.target.closest("[data-focus-reset]")) { event.preventDefault(); setMode(mode); return; }
    const modeBtn = event.target.closest("[data-focus-mode]");
    if (modeBtn) { event.preventDefault(); setMode(modeBtn.dataset.focusMode); return; }
    if (event.target.closest("[data-open-focus]")) { event.preventDefault(); panel(); }
  });

  window.MarsaFocus = { widget, panel, start, pause, setMode, totals, get running() { return running; } };
  setTimeout(paint, 0);
})();
