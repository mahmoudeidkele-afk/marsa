/* ============================================================
   Marsa — offline prayer times and qibla
   All calculations happen on the device. No network, no keys.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;

  const KAABA = { lat: 21.4225, lng: 39.8262 };

  const CITIES = [
    { name: "القاهرة", lat: 30.0444, lng: 31.2357 },
    { name: "الجيزة", lat: 30.0131, lng: 31.2089 },
    { name: "الإسكندرية", lat: 31.2001, lng: 29.9187 },
    { name: "المنصورة", lat: 31.0409, lng: 31.3785 },
    { name: "طنطا", lat: 30.7865, lng: 31.0004 },
    { name: "الزقازيق", lat: 30.5877, lng: 31.5020 },
    { name: "دمياط", lat: 31.4165, lng: 31.8133 },
    { name: "بورسعيد", lat: 31.2653, lng: 32.3019 },
    { name: "الإسماعيلية", lat: 30.6043, lng: 32.2723 },
    { name: "السويس", lat: 29.9668, lng: 32.5498 },
    { name: "الفيوم", lat: 29.3084, lng: 30.8428 },
    { name: "بني سويف", lat: 29.0661, lng: 31.0994 },
    { name: "المنيا", lat: 28.1099, lng: 30.7503 },
    { name: "أسيوط", lat: 27.1809, lng: 31.1837 },
    { name: "سوهاج", lat: 26.5591, lng: 31.6957 },
    { name: "قنا", lat: 26.1551, lng: 32.7160 },
    { name: "الأقصر", lat: 25.6872, lng: 32.6396 },
    { name: "أسوان", lat: 24.0889, lng: 32.8998 },
    { name: "الغردقة", lat: 27.2579, lng: 33.8116 },
    { name: "شرم الشيخ", lat: 27.9158, lng: 34.3300 },
    { name: "مرسى مطروح", lat: 31.3543, lng: 27.2373 },
    { name: "العريش", lat: 31.1316, lng: 33.7984 }
  ];

  const METHODS = {
    egypt: { label: "الهيئة المصرية العامة للمساحة", fajr: 19.5, isha: 17.5 },
    mwl: { label: "رابطة العالم الإسلامي", fajr: 18, isha: 17 },
    umm: { label: "أم القرى", fajr: 18.5, isha: 0, ishaMinutes: 90 },
    karachi: { label: "جامعة العلوم الإسلامية بكراتشي", fajr: 18, isha: 18 },
    isna: { label: "الجمعية الإسلامية لأمريكا الشمالية", fajr: 15, isha: 15 }
  };

  const PRAYERS = [
    { key: "fajr", name: "الفجر", icon: "sunrise" },
    { key: "sunrise", name: "الشروق", icon: "sun", optional: true },
    { key: "dhuhr", name: "الظهر", icon: "sun" },
    { key: "asr", name: "العصر", icon: "sun" },
    { key: "maghrib", name: "المغرب", icon: "sunset" },
    { key: "isha", name: "العشاء", icon: "moon" }
  ];

  const FIVE = PRAYERS.filter((prayer) => !prayer.optional);

  function settings() {
    return Store.state.prayer || {};
  }

  function toRad(value) {
    return (Number(value) * Math.PI) / 180;
  }

  function toDeg(value) {
    return (Number(value) * 180) / Math.PI;
  }

  function sin(value) { return Math.sin(toRad(value)); }
  function cos(value) { return Math.cos(toRad(value)); }
  function tan(value) { return Math.tan(toRad(value)); }

  function dayOfYear(date) {
    const start = new Date(date.getFullYear(), 0, 0);
    return Math.floor((date - start) / 86400000);
  }

  function sunPosition(date) {
    const gamma = (2 * Math.PI / 365) * (dayOfYear(date) - 1);
    const eqTime = 229.18 * (
      0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma)
    );
    const declination = 0.006918 -
      0.399912 * Math.cos(gamma) +
      0.070257 * Math.sin(gamma) -
      0.006758 * Math.cos(2 * gamma) +
      0.000907 * Math.sin(2 * gamma) -
      0.002697 * Math.cos(3 * gamma) +
      0.00148 * Math.sin(3 * gamma);
    return { eqTime, declination: toDeg(declination) };
  }

  function timezoneOffset(date) {
    return -date.getTimezoneOffset();
  }

  function hourAngle(altitude, lat, declination) {
    const cosH = (sin(altitude) - sin(lat) * sin(declination)) / (cos(lat) * cos(declination));
    if (!Number.isFinite(cosH) || cosH < -1 || cosH > 1) return null;
    return toDeg(Math.acos(cosH)) / 15;
  }

  function dateAtMinutes(year, month, day, minutes) {
    const date = new Date(year, month, day, 0, 0, 0, 0);
    date.setMinutes(Math.round(minutes));
    return date;
  }

  function calculate(date, options) {
    const local = date || new Date();
    const year = local.getFullYear();
    const month = local.getMonth();
    const day = local.getDate();
    const lat = Number(options && options.lat);
    const lng = Number(options && options.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const methodKey = (options && options.method) || "egypt";
    const method = METHODS[methodKey] || METHODS.egypt;
    const asrFactor = options && options.asr === "hanafi" ? 2 : 1;
    const noon = new Date(year, month, day, 12, 0, 0, 0);
    const sun = sunPosition(noon);
    const tz = timezoneOffset(noon);
    const dhuhrMinutes = 720 - 4 * lng - sun.eqTime + tz;
    const noonDate = dateAtMinutes(year, month, day, dhuhrMinutes);

    function atAltitude(altitude) {
      const angle = hourAngle(altitude, lat, sun.declination);
      if (angle === null) return null;
      return dateAtMinutes(year, month, day, dhuhrMinutes - angle * 60);
    }

    function afterNoon(altitude) {
      const angle = hourAngle(altitude, lat, sun.declination);
      if (angle === null) return null;
      return dateAtMinutes(year, month, day, dhuhrMinutes + angle * 60);
    }

    const fajr = atAltitude(-method.fajr);
    const sunrise = atAltitude(-0.833);
    const dhuhr = new Date(noonDate.getTime() + 60000);
    const asrAltitude = toDeg(Math.atan(1 / (asrFactor + tan(Math.abs(lat - sun.declination)))));
    const asr = afterNoon(asrAltitude);
    const maghrib = afterNoon(-0.833);
    let isha = null;
    if (method.ishaMinutes) {
      isha = maghrib ? new Date(maghrib.getTime() + method.ishaMinutes * 60000) : null;
    } else {
      isha = afterNoon(-method.isha);
    }

    return {
      date: new Date(year, month, day, 12, 0, 0, 0),
      lat,
      lng,
      city: options.city || "موقعك",
      method: methodKey,
      methodLabel: method.label,
      asr: asrFactor === 2 ? "hanafi" : "standard",
      times: {
        fajr,
        sunrise,
        dhuhr,
        asr,
        maghrib,
        isha
      },
      qibla: qiblaBearing(lat, lng)
    };
  }

  function today() {
    const value = settings();
    return calculate(new Date(), {
      lat: value.lat,
      lng: value.lng,
      city: value.city,
      method: value.method,
      asr: value.asr
    });
  }

  function tomorrow() {
    const value = settings();
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return calculate(date, {
      lat: value.lat,
      lng: value.lng,
      city: value.city,
      method: value.method,
      asr: value.asr
    });
  }

  function nextPrayer(now) {
    const current = now || new Date();
    const todayTimes = today();
    if (!todayTimes) return null;
    for (const prayer of FIVE) {
      const time = todayTimes.times[prayer.key];
      if (time && time.getTime() > current.getTime()) {
        return {
          key: prayer.key,
          name: prayer.name,
          icon: prayer.icon,
          time,
          remainingMs: time.getTime() - current.getTime(),
          dayLabel: "اليوم"
        };
      }
    }
    const nextDay = tomorrow();
    const fajr = nextDay && nextDay.times.fajr;
    if (!fajr) return null;
    return {
      key: "fajr",
      name: "الفجر",
      icon: "sunrise",
      time: fajr,
      remainingMs: fajr.getTime() - current.getTime(),
      dayLabel: "غدًا"
    };
  }

  function qiblaBearing(lat, lng) {
    const phi1 = toRad(lat);
    const phi2 = toRad(KAABA.lat);
    const delta = toRad(KAABA.lng - lng);
    const y = Math.sin(delta);
    const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(delta);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  function cityFor(lat, lng) {
    let best = CITIES[0];
    let bestDistance = Infinity;
    CITIES.forEach((city) => {
      const dLat = city.lat - lat;
      const dLng = city.lng - lng;
      const distance = dLat * dLat + dLng * dLng;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = city;
      }
    });
    return best;
  }

  function locationLabel() {
    const value = settings();
    return value.city || "القاهرة";
  }

  function formatTime(date) {
    return date ? UI.formatTime(date) : "—";
  }

  function countdown(ms) {
    const total = Math.max(0, Math.floor(Number(ms) / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (hours > 0) return `بعد ${UI.toArabicDigits(hours)} س ${UI.toArabicDigits(minutes)} د`;
    if (minutes > 0) return `بعد ${UI.toArabicDigits(minutes)} د`;
    return "بعد لحظات";
  }

  function formatMinutes(minutes) {
    if (minutes === null || minutes === undefined) return "—";
    return UI.formatClock(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }

  function prayerRows(times, nextKey) {
    return FIVE.map((prayer) => {
      const time = times[prayer.key];
      return `
        <div class="prayer-row ${prayer.key === nextKey ? "is-next" : ""}">
          <span class="prayer-row-icon">${UI.icon(prayer.icon)}</span>
          <span class="prayer-row-name">${prayer.name}</span>
          <strong>${formatTime(time)}</strong>
          ${prayer.key === nextKey ? `<span class="prayer-row-badge">القادمة</span>` : ""}
        </div>
      `;
    }).join("");
  }

  function renderCard() {
    const info = today();
    if (!info) {
      return `<section class="card card-pad prayer-card"><p>تعذّر حساب المواقيت. افتحي الإعدادات واختاري موقعًا.</p></section>`;
    }
    const next = nextPrayer();
    const notify = Boolean(settings().notify);
    return `
      <section class="card prayer-card reveal" id="prayer-card">
        <div class="prayer-card-head">
          <div>
            <span class="eyebrow eyebrow-teal">مواقيت الصلاة</span>
            <h2>${next ? `${next.name} <span>${formatTime(next.time)}</span>` : "مواقيت اليوم"}</h2>
            <p>${next ? `${next.dayLabel} • ${countdown(next.remainingMs)}` : "حسب موقعك الحالي"} • ${UI.escapeHTML(info.city)}</p>
          </div>
          <button class="icon-btn" type="button" data-prayer-settings aria-label="إعدادات المواقيت">${UI.icon("settings")}</button>
        </div>
        <div class="prayer-next-strip">
          <span class="prayer-next-icon">${UI.icon(next ? next.icon : "clock")}</span>
          <div>
            <small>الصلاة القادمة</small>
            <strong data-prayer-next-name>${next ? next.name : "—"}</strong>
            <span data-prayer-next-time>${next ? formatTime(next.time) : "—"}</span>
          </div>
          <span class="prayer-countdown" data-prayer-countdown>${next ? countdown(next.remainingMs) : "—"}</span>
        </div>
        <div class="prayer-times">${prayerRows(info.times, next ? next.key : "")}</div>
        <div class="prayer-card-actions">
          <button class="btn btn-soft btn-sm" type="button" data-qibla>${UI.icon("compass")} اتجاه القبلة</button>
          <button class="btn btn-ghost btn-sm" type="button" data-prayer-settings>${UI.icon("bell")} ${notify ? "التنبيهات مفعّلة" : "تنبيهات الصلاة"}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-prayer-location>${UI.icon("map-pin")} ${UI.escapeHTML(locationLabel())}</button>
        </div>
        <p class="prayer-fine">تُحسب المواقيت على الجهاز حسب ${UI.escapeHTML(info.methodLabel)}. راجعي مسجدك أو تطبيقًا محليًا عند الدقة.</p>
      </section>
    `;
  }

  function renderPulse() {
    const next = nextPrayer();
    if (!next) return "";
    return `
      <a class="home-pulse-card home-pulse-prayer" href="#/today">
        <span class="home-pulse-icon">${UI.icon(next.icon)}</span>
        <span class="home-pulse-copy">
          <small>الصلاة القادمة</small>
          <strong>${next.name} • ${formatTime(next.time)}</strong>
          <span data-prayer-countdown>${countdown(next.remainingMs)}</span>
        </span>
        <span class="home-pulse-arrow">${UI.icon("chevron-left")}</span>
      </a>
    `;
  }

  function openSettings(onDone) {
    const value = settings();
    const options = CITIES.map((city, index) => `<option value="${index}" ${Math.abs(city.lat - value.lat) < 0.001 && Math.abs(city.lng - value.lng) < 0.001 ? "selected" : ""}>${city.name}</option>`).join("");
    const methodOptions = Object.keys(METHODS).map((key) => `<option value="${key}" ${value.method === key ? "selected" : ""}>${METHODS[key].label}</option>`).join("");
    const notifyPrayers = value.notifyPrayers || {};
    UI.openModal({
      eyebrow: "مواقيت الصلاة",
      title: "أين ومتى؟",
      size: "normal",
      body: `
        <form class="life-form prayer-settings-form" data-prayer-form>
          <label class="field">
            <span>المدينة</span>
            <select class="input select" name="city" data-prayer-city>${options}</select>
          </label>
          <button class="btn btn-soft btn-sm btn-block" type="button" data-prayer-use-location>${UI.icon("map-pin")} استخدمي موقعي الحالي</button>
          <div class="form-row">
            <label class="field">
              <span>طريقة الحساب</span>
              <select class="input select" name="method">${methodOptions}</select>
            </label>
            <label class="field">
              <span>مذهب العصر</span>
              <select class="input select" name="asr">
                <option value="standard" ${value.asr !== "hanafi" ? "selected" : ""}>الجمهور (شافعي/مالكي/حنبلي)</option>
                <option value="hanafi" ${value.asr === "hanafi" ? "selected" : ""}>الحنفي</option>
              </select>
            </label>
          </div>
          <div class="prayer-notify-box">
            <label class="check-row">
              <input type="checkbox" name="notify" ${value.notify ? "checked" : ""}>
              <span>نبّهيني قبل/عند وقت الصلاة</span>
            </label>
            <div class="prayer-notify-list">
              ${FIVE.map((prayer) => `<label class="check-row"><input type="checkbox" name="notify_${prayer.key}" ${notifyPrayers[prayer.key] !== false ? "checked" : ""}><span>${prayer.name}</span></label>`).join("")}
            </div>
            <p class="life-card-note">الإشعارات تحتاج إذن النظام، وتعمل حتى لو كان التطبيق مقفولًا على أندرويد.</p>
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${UI.icon("check")} احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        const form = panel.querySelector("[data-prayer-form]");
        panel.querySelector("[data-prayer-use-location]").addEventListener("click", () => {
          if (!navigator.geolocation) {
            UI.toast("خدمة الموقع غير متاحة", "warning");
            return;
          }
          UI.toast("أحدد موقعك الآن…", "info");
          navigator.geolocation.getCurrentPosition((position) => {
            const lat = Number(position.coords.latitude.toFixed(4));
            const lng = Number(position.coords.longitude.toFixed(4));
            const city = cityFor(lat, lng);
            Store.savePrayer({ lat, lng, city: city.name, source: "auto" });
            UI.toast(`تم تحديد ${city.name}`, "success");
            UI.closeModal();
            if (onDone) onDone();
          }, (error) => {
            UI.toast(error.code === 1 ? "لم يُسمح بالوصول إلى الموقع" : "تعذّر تحديد الموقع الآن", "warning");
          }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
        });

        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const data = new FormData(form);
          const cityIndex = Number(data.get("city"));
          const city = CITIES[cityIndex] || CITIES[0];
          const notify = data.get("notify") === "on";
          const notifyPrayers = {};
          FIVE.forEach((prayer) => {
            notifyPrayers[prayer.key] = data.get(`notify_${prayer.key}`) === "on";
          });
          Store.savePrayer({
            city: city.name,
            lat: city.lat,
            lng: city.lng,
            method: String(data.get("method") || "egypt"),
            asr: String(data.get("asr") || "standard"),
            source: "manual",
            notify,
            notifyPrayers
          });
          if (notify && window.MarsaNative && window.MarsaNative.requestNotificationPermission) {
            window.MarsaNative.requestNotificationPermission((granted) => {
              if (!granted) UI.toast("لم يُسمح بالإشعارات. يمكنك تفعيلها من إعدادات الجهاز.", "warning");
            });
          }
          if (window.MarsaReminders && window.MarsaReminders.syncAll) window.MarsaReminders.syncAll();
          UI.closeModal();
          UI.toast("حُفظت إعدادات المواقيت على هذا الجهاز", "success");
          if (onDone) onDone();
        });
      }
    });
  }

  function openQibla() {
    const value = settings();
    const bearing = qiblaBearing(value.lat, value.lng);
    let listener = null;
    let heading = 0;

    UI.openModal({
      eyebrow: "اتجاه القبلة",
      title: "إلى الكعبة، من هنا.",
      size: "small",
      body: `
        <div class="qibla-card">
          <div class="qibla-dial">
            <div class="qibla-rose" data-qibla-rose>
              <span class="qibla-n">ش</span>
              <span class="qibla-e">ق</span>
              <span class="qibla-s">ج</span>
              <span class="qibla-w">غ</span>
            </div>
            <span class="qibla-needle" data-qibla-needle style="transform:rotate(${bearing.toFixed(1)}deg)">
              <span class="qibla-kaaba">${UI.icon("compass")}</span>
            </span>
            <span class="qibla-center"></span>
          </div>
          <p class="qibla-angle"><strong>${UI.toArabicDigits(bearing.toFixed(0))}°</strong> من الشمال</p>
          <p class="qibla-status" data-qibla-status>وجّهي أعلى الهاتف نحو الشمال، ثم اتبعي السهم.</p>
          <button class="btn btn-soft btn-sm btn-block" type="button" data-qibla-retry>${UI.icon("rotate")} إعادة المحاولة</button>
          <p class="life-card-note">الاتجاه محسوب من إحداثيات ${UI.escapeHTML(value.city || "موقعك")}. إذا سافرتِ، حدّثي المدينة من إعدادات المواقيت.</p>
        </div>
      `,
      onMount: (panel) => {
        const needle = panel.querySelector("[data-qibla-needle]");
        const rose = panel.querySelector("[data-qibla-rose]");
        const status = panel.querySelector("[data-qibla-status]");
        const update = () => {
          if (needle) needle.style.transform = `rotate(${(bearing - heading + 360) % 360}deg)`;
          if (rose) rose.style.transform = `rotate(${-heading}deg)`;
        };
        const onOrientation = (event) => {
          const compass = typeof event.webkitCompassHeading === "number" ? event.webkitCompassHeading : null;
          if (compass !== null) {
            heading = compass;
          } else if (typeof event.alpha === "number") {
            heading = (360 - event.alpha) % 360;
          } else {
            return;
          }
          if (status) status.textContent = "حرّكي الهاتف قليلًا حتى يستقر الاتجاه.";
          update();
        };
        if ("DeviceOrientationEvent" in window) {
          listener = onOrientation;
          window.addEventListener("deviceorientationabsolute", listener, true);
          window.addEventListener("deviceorientation", listener, true);
        }
        panel.querySelector("[data-qibla-retry]").addEventListener("click", () => {
          heading = 0;
          update();
          if (status) status.textContent = "أعيدي توجيه الهاتف نحو الشمال.";
        });
      },
      onClose: () => {
        if (listener) {
          window.removeEventListener("deviceorientationabsolute", listener, true);
          window.removeEventListener("deviceorientation", listener, true);
        }
      }
    });
  }

  function bind(panel, ctx) {
    panel.querySelectorAll("[data-prayer-settings]").forEach((button) => {
      button.addEventListener("click", () => openSettings(ctx && ctx.refresh));
    });
    panel.querySelectorAll("[data-qibla]").forEach((button) => button.addEventListener("click", openQibla));
    panel.querySelectorAll("[data-prayer-location]").forEach((button) => button.addEventListener("click", () => openSettings(ctx && ctx.refresh)));
  }

  function upcomingAlarms(days) {
    const value = settings();
    if (!value.notify) return [];
    const notifyPrayers = value.notifyPrayers || {};
    const alarms = [];
    const start = new Date();
    for (let offset = 0; offset < (days || 7); offset += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset, 12, 0, 0, 0);
      const info = calculate(date, {
        lat: value.lat,
        lng: value.lng,
        city: value.city,
        method: value.method,
        asr: value.asr
      });
      if (!info) continue;
      FIVE.forEach((prayer) => {
        if (notifyPrayers[prayer.key] === false) return;
        const time = info.times[prayer.key];
        if (!time || time.getTime() <= Date.now()) return;
        alarms.push({
          id: `prayer_${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}_${prayer.key}`,
          title: `حان وقت صلاة ${prayer.name}`,
          body: `${value.city || "موقعك"} • ${formatTime(time)}`,
          triggerAt: time.getTime(),
          repeat: "none",
          route: "#/today"
        });
      });
    }
    return alarms;
  }

  window.MarsaPrayer = {
    CITIES,
    METHODS,
    PRAYERS,
    FIVE,
    settings,
    calculate,
    today,
    tomorrow,
    nextPrayer,
    qiblaBearing,
    cityFor,
    locationLabel,
    formatTime,
    countdown,
    renderCard,
    renderPulse,
    openSettings,
    openQibla,
    bind,
    upcomingAlarms
  };
})();
