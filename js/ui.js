/* ============================================================
   Marsa — shared UI helpers
   ============================================================ */
(function () {
  "use strict";

  const AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttr(value) {
    return escapeHTML(value).replace(/`/g, "&#096;");
  }

  function icon(name, className) {
    return `<svg class="icon ${className || ""}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  }

  function toArabicDigits(value) {
    return String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)]);
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function formatNumber(value) {
    try {
      return new Intl.NumberFormat("ar-EG-u-nu-latn").format(value);
    } catch (error) {
      return String(value);
    }
  }

  function formatDate(date, options) {
    const d = date instanceof Date ? date : new Date(date);
    const config = options || { weekday: "long", day: "numeric", month: "long", year: "numeric" };
    try {
      return new Intl.DateTimeFormat("ar-EG-u-nu-latn", config).format(d);
    } catch (error) {
      return d.toLocaleDateString("ar-EG");
    }
  }

  function formatShortDate(date) {
    return formatDate(date, { day: "numeric", month: "long" });
  }

  function formatHijri(date) {
    try {
      return new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-islamic-umalqura", {
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(date || new Date());
    } catch (error) {
      return "";
    }
  }

  function formatTime(dateISO) {
    if (!dateISO) return "";
    const d = new Date(dateISO);
    try {
      return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
        hour: "numeric",
        minute: "2-digit"
      }).format(d);
    } catch (error) {
      return `${d.getHours()}:${pad(d.getMinutes())}`;
    }
  }

  function formatClock(value) {
    if (!value || typeof value !== "string") return "";
    const parts = value.split(":");
    const hour = Number(parts[0]);
    const minutes = parts[1] || "00";
    if (Number.isNaN(hour)) return value;
    const period = hour >= 12 ? "م" : "ص";
    const display = hour % 12 === 0 ? 12 : hour % 12;
    return `${display}:${minutes} ${period}`;
  }

  function getGreeting(date) {
    const hour = (date || new Date()).getHours();
    if (hour < 5) return { line: "سهرة هادئة", sub: "خذي نفسًا، وارتاحي قليلًا." };
    if (hour < 12) return { line: "صباح الورد", sub: "يومك يبدأ بهدوء، خطوة خطوة." };
    if (hour < 17) return { line: "نهارك هادئ", sub: "خذي استراحة صغيرة بين المحاضرات." };
    if (hour < 21) return { line: "مساء السكينة", sub: "أنتِ أنجزتِ أكثر مما تظنين." };
    return { line: "مساء الخير", sub: "اهدئي، واتركي البحر يزورك في خيالك." };
  }

  function currentDayIndex() {
    return new Date().getDay();
  }

  function timeToMinutes(value) {
    if (!value) return 0;
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  }

  function nextSession(sessions) {
    if (!sessions || !sessions.length) return null;
    const now = new Date();
    const nowDay = now.getDay();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const candidates = sessions.map((session) => {
      const day = Number(session.day);
      let diff = (day - nowDay + 7) % 7;
      const start = timeToMinutes(session.start);
      if (diff === 0 && start <= nowMinutes) diff = 7;
      const date = new Date(now);
      date.setDate(now.getDate() + diff);
      return { session, date, diff, start };
    });
    candidates.sort((a, b) => a.diff - b.diff || a.start - b.start);
    return candidates[0] || null;
  }

  function nextSessionLabel(next) {
    if (!next) return "لا يوجد موعد قادم";
    const dayName = window.MARSA_DATA.days.find((day) => day.id === Number(next.session.day));
    if (next.diff === 0) return `اليوم • ${formatClock(next.session.start)}`;
    if (next.diff === 1) return `غدًا • ${formatClock(next.session.start)}`;
    return `${dayName ? dayName.name : "قريبًا"} • ${formatClock(next.session.start)}`;
  }

  function todaySessions(sessions) {
    return (sessions || [])
      .filter((session) => Number(session.day) === currentDayIndex())
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  }

  function normalizeArabic(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      .replace(/[إأآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[ؤئ]/g, "ء")
      .replace(/\s+/g, " ")
      .trim();
  }

  function relativeDay(dateISO) {
    if (!dateISO) return "";
    const date = new Date(dateISO);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.round((startOfToday - startOfDate) / 86400000);
    if (diffDays === 0) return "اليوم";
    if (diffDays === 1) return "أمس";
    if (diffDays > 1 && diffDays < 7) return `منذ ${diffDays} أيام`;
    return formatShortDate(date);
  }

  function dailyIndex(length, date) {
    if (!length) return 0;
    const d = date || new Date();
    const start = new Date(d.getFullYear(), 0, 0);
    const day = Math.floor((d - start) / 86400000);
    return day % length;
  }

  function youtubeId(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
      const url = new URL(raw);
      if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || "";
      if (url.hostname.includes("youtube.com")) {
        if (url.searchParams.get("v")) return url.searchParams.get("v");
        const parts = url.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live"].includes(parts[0])) return parts[1] || "";
      }
    } catch (error) {
      return "";
    }
    return "";
  }

  function copyText(text) {
    const value = String(text || "");
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(value).then(() => {
        toast("تم النسخ إلى الحافظة");
        return true;
      }).catch(() => fallbackCopy(value));
    }
    return Promise.resolve(fallbackCopy(value));
  }

  function fallbackCopy(value) {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    let success = false;
    try {
      success = document.execCommand("copy");
    } catch (error) {
      success = false;
    }
    textarea.remove();
    toast(success ? "تم النسخ إلى الحافظة" : "تعذّر النسخ، جرّبي مرة أخرى", success ? "success" : "warning");
    return success;
  }

  function toast(message, type) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    const element = document.createElement("div");
    element.className = `toast toast-${type || "success"}`;
    element.innerHTML = `<span class="toast-icon">${icon(type === "warning" ? "shield" : type === "info" ? "sparkles" : "check")}</span><span>${escapeHTML(message)}</span>`;
    region.appendChild(element);
    requestAnimationFrame(() => element.classList.add("is-visible"));
    setTimeout(() => {
      element.classList.remove("is-visible");
      setTimeout(() => element.remove(), 350);
    }, 3200);
  }

  let modalCloseHandler = null;
  let modalMountHandler = null;

  function initModal() {
    const dialog = document.getElementById("app-modal");
    if (!dialog) return;
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeModal();
    });
    dialog.querySelectorAll("[data-close-modal]").forEach((button) => {
      button.addEventListener("click", closeModal);
    });
    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      const handler = modalCloseHandler;
      modalCloseHandler = null;
      modalMountHandler = null;
      if (handler) handler();
    });
  }

  function openModal(options) {
    const dialog = document.getElementById("app-modal");
    const title = document.getElementById("modal-title");
    const eyebrow = document.getElementById("modal-eyebrow");
    const body = document.getElementById("modal-body");
    if (!dialog || !body) return null;

    title.textContent = options.title || "مَرْسَى";
    eyebrow.textContent = options.eyebrow || "مساحتك";
    body.innerHTML = options.body || "";
    dialog.dataset.size = options.size || "normal";
    dialog.classList.toggle("modal-soft", Boolean(options.soft));
    modalCloseHandler = options.onClose || null;
    modalMountHandler = options.onMount || null;
    document.body.classList.add("modal-open");
    if (!dialog.open) dialog.showModal();
    if (modalMountHandler) modalMountHandler(body, dialog);
    requestAnimationFrame(() => {
      const focusTarget = body.querySelector("[autofocus], input, textarea, select, button");
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    });
    return dialog;
  }

  function closeModal() {
    const dialog = document.getElementById("app-modal");
    if (dialog && dialog.open) dialog.close();
  }

  function confirmAction(options) {
    const config = typeof options === "string" ? { message: options } : options || {};
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        closeModal();
        resolve(value);
      };
      openModal({
        eyebrow: "تأكيد",
        title: config.title || "متأكدة؟",
        size: "small",
        body: `
          <p class="confirm-copy">${escapeHTML(config.message || "سيتم حذف هذا العنصر.")}</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="button" data-confirm>${escapeHTML(config.confirmLabel || "نعم، احذفي")}</button>
            <button class="btn btn-ghost" type="button" data-cancel>${escapeHTML(config.cancelLabel || "تراجعي")}</button>
          </div>
        `,
        onClose: () => finish(false),
        onMount: (body) => {
          body.querySelector("[data-confirm]").addEventListener("click", () => finish(true));
          body.querySelector("[data-cancel]").addEventListener("click", () => finish(false));
        }
      });
    });
  }

  function emptyState(options) {
    return `
      <div class="empty-state">
        <span class="empty-art">${icon(options.icon || "sparkles")}</span>
        <h3>${escapeHTML(options.title || "لا يوجد شيء هنا بعد")}</h3>
        <p>${escapeHTML(options.text || "أضيفي أول شيء لتبدأ المساحة بالحياة.")}</p>
        ${options.action || ""}
      </div>
    `;
  }

  function setupReveal(root) {
    const scope = root || document;
    const items = Array.from(scope.querySelectorAll(".reveal"));
    if (!items.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
    items.forEach((item) => observer.observe(item));
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "true") {
          resolve();
          return;
        }
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.addEventListener("load", () => {
        script.dataset.loaded = "true";
        resolve();
      }, { once: true });
      script.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
      document.head.appendChild(script);
    });
  }

  function debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function scrollToTop(behavior) {
    window.scrollTo({ top: 0, behavior: behavior || "smooth" });
  }

  function setCurrentDateLabels() {
    const now = new Date();
    const long = formatDate(now, { weekday: "long", day: "numeric", month: "long" });
    const hijri = formatHijri(now);
    const sidebar = document.getElementById("sidebar-date");
    const mobile = document.getElementById("mobile-date");
    if (sidebar) sidebar.textContent = hijri ? `${long} • ${hijri}` : long;
    if (mobile) mobile.textContent = long;
  }

  function init() {
    initModal();
    document.querySelectorAll("[data-close-modal]").forEach((button) => {
      if (button.closest("#app-modal")) return;
      button.addEventListener("click", closeModal);
    });
    document.addEventListener("click", (event) => {
      const closeButton = event.target.closest("[data-close-modal]");
      if (!closeButton) return;
      event.preventDefault();
      closeModal();
    });
  }

  window.MarsaUI = {
    init,
    escapeHTML,
    escapeAttr,
    icon,
    toArabicDigits,
    formatNumber,
    formatDate,
    formatShortDate,
    formatHijri,
    formatTime,
    formatClock,
    getGreeting,
    currentDayIndex,
    timeToMinutes,
    nextSession,
    nextSessionLabel,
    todaySessions,
    normalizeArabic,
    relativeDay,
    dailyIndex,
    youtubeId,
    copyText,
    toast,
    openModal,
    closeModal,
    confirm: confirmAction,
    emptyState,
    setupReveal,
    loadScript,
    debounce,
    scrollToTop,
    setCurrentDateLabels
  };
})();
