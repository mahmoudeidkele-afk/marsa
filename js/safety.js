/* ============================================================
   Marsa — safety & privacy panel
   Local PIN gate, SOS shortcuts, fake call and location sharing.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;
  const Security = window.MarsaSecurity;
  const Data = window.MARSA_LIFE_DATA;

  const fakeCall = {
    scheduledAt: "",
    caller: "",
    timer: null,
    overlay: null,
    ringTimer: null,
    audio: null,
    activeTimer: null
  };

  function safety() {
    return Store.state.safety;
  }

  function phoneDigits(value) {
    return String(value || "").replace(/[^\d]/g, "");
  }

  function locationMessage(lat, lng) {
    return `أنا هنا الآن: https://www.google.com/maps?q=${lat},${lng}`;
  }

  function startRingtone() {
    stopRingtone();
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      fakeCall.audio = new AudioContextClass();
      const context = fakeCall.audio;
      context.resume();
      const playPulse = () => {
        [0, 0.45].forEach((offset, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = "sine";
          oscillator.frequency.value = index === 0 ? 740 : 880;
          gain.gain.setValueAtTime(0.0001, context.currentTime + offset);
          gain.gain.exponentialRampToValueAtTime(0.07, context.currentTime + offset + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + offset + 0.34);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(context.currentTime + offset);
          oscillator.stop(context.currentTime + offset + 0.38);
        });
      };
      playPulse();
      fakeCall.ringTimer = setInterval(playPulse, 1900);
    } catch (error) {
      /* no ringtone; the overlay still works */
    }
  }

  function stopRingtone() {
    if (fakeCall.ringTimer) clearInterval(fakeCall.ringTimer);
    fakeCall.ringTimer = null;
    if (fakeCall.audio) {
      try { fakeCall.audio.close(); } catch (error) { /* noop */ }
      fakeCall.audio = null;
    }
  }

  function closeFakeCall() {
    stopRingtone();
    if (fakeCall.activeTimer) clearInterval(fakeCall.activeTimer);
    fakeCall.activeTimer = null;
    if (fakeCall.overlay) fakeCall.overlay.remove();
    fakeCall.overlay = null;
    fakeCall.scheduledAt = "";
    fakeCall.caller = "";
    document.body.classList.remove("fake-call-open");
  }

  function fakeCallOverlay(caller) {
    if (fakeCall.overlay) fakeCall.overlay.remove();
    const overlay = document.createElement("div");
    overlay.className = "fake-call-overlay";
    overlay.innerHTML = `
      <div class="fake-call-card">
        <span class="fake-call-eyebrow">مكالمة واردة</span>
        <div class="fake-call-avatar">${UI.icon("phone")}</div>
        <h2>${UI.escapeHTML(caller || "مكالمة")}</h2>
        <p class="fake-call-sub">الهاتف يرن…</p>
        <div class="fake-call-actions" data-call-incoming>
          <button class="fake-call-btn decline" type="button" data-call-decline>${UI.icon("close")}<span>رفض</span></button>
          <button class="fake-call-btn answer" type="button" data-call-answer>${UI.icon("phone")}<span>قبول</span></button>
        </div>
        <div class="fake-call-actions" data-call-active hidden>
          <button class="fake-call-btn active" type="button" data-call-end>${UI.icon("close")}<span>إنهاء</span></button>
        </div>
        <small>مكالمة تجريبية داخل مَرْسَى — لا يوجد اتصال حقيقي.</small>
      </div>
    `;
    document.body.appendChild(overlay);
    fakeCall.overlay = overlay;
    document.body.classList.add("fake-call-open");
    startRingtone();

    const sub = overlay.querySelector(".fake-call-sub");
    overlay.querySelector("[data-call-decline]").addEventListener("click", closeFakeCall);
    overlay.querySelector("[data-call-answer]").addEventListener("click", () => {
      stopRingtone();
      overlay.querySelector("[data-call-incoming]").hidden = true;
      overlay.querySelector("[data-call-active]").hidden = false;
      overlay.classList.add("is-active");
      sub.textContent = "المكالمة جارية (تجريبية)";
      let seconds = 0;
      fakeCall.activeTimer = setInterval(() => {
        seconds += 1;
        sub.textContent = `المكالمة جارية • ${UI.toArabicDigits(seconds)} ثانية`;
      }, 1000);
    });
    overlay.querySelector("[data-call-end]").addEventListener("click", closeFakeCall);
  }

  function scheduleFakeCall(caller, seconds) {
    if (fakeCall.timer) clearTimeout(fakeCall.timer);
    const delay = Math.max(1, Math.min(120, Number(seconds) || 5));
    fakeCall.scheduledAt = new Date(Date.now() + delay * 1000).toISOString();
    fakeCall.caller = caller;
    fakeCall.timer = setTimeout(() => {
      fakeCall.timer = null;
      fakeCall.scheduledAt = "";
      fakeCallOverlay(caller);
      UI.toast("المكالمة التجريبية ترن الآن", "info");
    }, delay * 1000);
  }

  function openPinSetup(onDone, manage) {
    const has = Security.hasPin();
    UI.openModal({
      eyebrow: "خصوصية محلية",
      title: has ? "إدارة رمز القفل" : "رمز قفل مَرْسَى",
      size: "small",
      body: `
        <form class="life-form" data-pin-form>
          ${has ? `<label class="field"><span>الرمز الحالي</span><input class="input" name="current" type="password" inputmode="numeric" autocomplete="current-password" maxlength="12" required></label>` : ""}
          <label class="field"><span>${has ? "الرمز الجديد" : "اختاري رمزًا"}</span><input class="input" name="pin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12" placeholder="٤ أرقام على الأقل" required></label>
          ${has ? "" : `<label class="field"><span>أعيدي الرمز</span><input class="input" name="confirm" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12" required></label>`}
          ${has ? `<p class="life-card-note">اتركي «الرمز الجديد» فارغًا إذا أردتِ حذف القفل بالكامل.</p>` : `<p class="life-card-note">هذا رمز محلي لحماية الواجهة. لا يكفي وحده لتشفير ملفات الجهاز.</p>`}
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${has ? "أحفظي" : "فعّلي القفل"}</button>
            <button class="btn btn-ghost" type="button" data-close-modal>تراجعي</button>
          </div>
        </form>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-pin-form]").addEventListener("submit", async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const newPin = String(data.get("pin") || "");
          try {
            if (has) {
              const current = String(data.get("current") || "");
              if (!(await Security.verifyPin(current))) {
                UI.toast("الرمز الحالي غير صحيح", "warning");
                return;
              }
              if (!newPin) {
                await Security.removePin(current);
                Store.saveSafety({ lockOnOpen: false, biometricId: "" });
                UI.closeModal();
                UI.toast("تم حذف قفل مَرْسَى", "info");
                if (onDone) onDone();
                return;
              }
              if (newPin.length < 4) {
                UI.toast("الرمز الجديد قصير جدًا", "warning");
                return;
              }
              await Security.setPin(newPin);
              Store.saveSafety({ biometricId: "" });
              Store.saveSafety({ lockOnOpen: true });
              UI.closeModal();
              UI.toast("تم تغيير الرمز. ستُطلب البصمة من جديد عند الحاجة.", "success");
              if (onDone) onDone();
              return;
            }
            if (newPin.length < 4) {
              UI.toast("اختاري ٤ أرقام على الأقل", "warning");
              return;
            }
            if (newPin !== String(data.get("confirm") || "")) {
              UI.toast("الرمزان غير متطابقين", "warning");
              return;
            }
            await Security.setPin(newPin);
            Store.saveSafety({ lockOnOpen: true });
            UI.closeModal();
            UI.toast("أصبحت مَرْسَى محمية برمزك المحلي", "success");
            if (onDone) onDone();
          } catch (error) {
            UI.toast(error.message || "تعذّر إتمام العملية", "warning");
          }
        });
      }
    });
  }

  function openSOS() {
    const contact = safety();
    UI.openModal({
      eyebrow: "أمان",
      title: "أحتاج مساعدة الآن",
      size: "normal",
      body: `
        <div class="sos-modal">
          <p>اختاري الطريقة المناسبة. مَرْسَى لا تتصل تلقائيًا بأي جهة؛ أنتِ التي تطلبين المساعدة.</p>
          <div class="sos-numbers">
            ${Data.emergencyNumbers.map((item) => `<a class="sos-number" href="tel:${UI.escapeAttr(item.number)}"><span>${UI.icon(item.icon)}</span><div><strong>${UI.escapeHTML(item.label)}</strong><small dir="ltr">${UI.escapeHTML(item.number)}</small></div>${UI.icon("phone")}</a>`).join("")}
          </div>
          ${contact.trustedName && contact.trustedPhone ? `<a class="btn btn-soft btn-block" href="tel:${UI.escapeAttr(contact.trustedPhone)}">${UI.icon("phone")} اتصلي بـ${UI.escapeHTML(contact.trustedName)}</a>` : ""}
          <button class="btn btn-primary btn-block" type="button" data-sos-location>${UI.icon("map-pin")} شاركي موقعي الحالي</button>
          <p class="life-card-note">أرقام الطوارئ المعروضة افتراضية (١٢٣ / ١٢٢ / ١٨٠). تأكدي من الأرقام الرسمية في بلدك.</p>
        </div>
      `,
      onMount: (panel) => {
        panel.querySelector("[data-sos-location]").addEventListener("click", shareLocation);
      }
    });
  }

  function shareLocation() {
    if (!navigator.geolocation) {
      UI.toast("خدمة الموقع غير متاحة في هذا المتصفح", "warning");
      return;
    }
    UI.toast("أحدد موقعك الآن…", "info");
    navigator.geolocation.getCurrentPosition((position) => {
      const lat = position.coords.latitude.toFixed(6);
      const lng = position.coords.longitude.toFixed(6);
      const message = locationMessage(lat, lng);
      const contact = safety();
      const phone = phoneDigits(contact.trustedPhone);
      UI.closeModal();
      UI.openModal({
        eyebrow: "مشاركة آمنة",
        title: "موقعك جاهز للمشاركة",
        size: "normal",
        body: `
          <div class="location-share-card">
            <span class="location-pin">${UI.icon("map-pin")}</span>
            <p>لا يُرسل الموقع تلقائيًا. اختاري الطريقة التي تناسبك، ثم أرسليها بنفسك.</p>
            <div class="location-coords" dir="ltr">${lat}, ${lng}</div>
            <div class="location-actions">
              <button class="btn btn-primary" type="button" data-location-copy>${UI.icon("copy")} نسخ الرسالة</button>
              ${phone ? `<a class="btn btn-soft" href="https://wa.me/${UI.escapeAttr(phone)}?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">${UI.icon("send")} واتساب إلى ${UI.escapeHTML(contact.trustedName || "جهة موثوقة")}</a>` : `<a class="btn btn-soft" href="https://wa.me/?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">${UI.icon("send")} فتح واتساب</a>`}
              <a class="btn btn-outline" href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener">${UI.icon("external")} افتحي الخريطة</a>
            </div>
          </div>
        `,
        onMount: (panel) => {
          panel.querySelector("[data-location-copy]").addEventListener("click", () => {
            UI.copyText(message);
          });
        }
      });
    }, (error) => {
      UI.toast(error.code === 1 ? "لم يُسمح بالوصول إلى الموقع. يمكنك تغييره من إعدادات المتصفح." : "تعذّر تحديد الموقع الآن", "warning");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  }

  function render(ctx) {
    const info = safety();
    const hasPin = Security.hasPin();
    const biometric = Boolean(info.biometricId);
    const supported = Security.biometricSupported();
    const pending = fakeCall.scheduledAt ? new Date(fakeCall.scheduledAt) : null;

    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-rose">الأمان والخصوصية</span>
          <h2>مساحتك، بمفتاحك.</h2>
          <p>قفل محلي، طوارئ، ومشاركة موقع بيدك. لا نطلب صلاحية لا تحتاجينها.</p>
        </div>
        <div class="safety-intro-actions">
          <div class="safety-status-chip ${hasPin ? "is-locked" : ""}">${UI.icon(hasPin ? "lock" : "unlock")} ${hasPin ? "مقفلة برمز" : "بدون قفل"}</div>
          <button class="btn btn-ghost btn-sm safety-quick-exit" type="button" data-quick-exit>${UI.icon("log-out")} خروج سريع</button>
        </div>
      </div>

      <div class="safety-hero-grid">
        <section class="safety-privacy-card reveal">
          <div class="life-card-head">
            <div><span class="eyebrow eyebrow-teal">الخصوصية أولًا</span><h3>${hasPin ? "قفل مَرْسَى مفعّل" : "أضيفي طبقة أمان"}</h3></div>
            <span class="safety-shield">${UI.icon("fingerprint")}</span>
          </div>
          <p>${hasPin ? "سيُطلب رمزك عند فتح التطبيق إذا فعّلتِ القفل عند الفتح. يمكنك أيضًا قفله الآن يدويًا." : "رمز من ٤ أرقام على الأقل يقفل واجهة مَرْسَى على هذا الجهاز. لا يُرسل لأي جهة."}</p>
          <div class="safety-feature-list">
            <span>${UI.icon("lock")} قفل محلي</span>
            <span>${UI.icon("fingerprint")} بصمة اختيارية</span>
            <span>${UI.icon("shield")} بلا خادم</span>
          </div>
          <div class="safety-lock-actions">
            <button class="btn btn-primary btn-sm" type="button" data-pin-manage>${UI.icon(hasPin ? "settings" : "lock")} ${hasPin ? "إدارة الرمز" : "تعيين رمز"}</button>
            ${hasPin ? `<button class="btn btn-soft btn-sm" type="button" data-lock-now>${UI.icon("lock")} اقفلي الآن</button>` : ""}
          </div>
          <label class="check-row lock-open-row">
            <input type="checkbox" data-lock-on-open ${info.lockOnOpen && hasPin ? "checked" : ""} ${hasPin ? "" : "disabled"}>
            <span>اقفلي مَرْسَى عند كل فتح</span>
          </label>
          <div class="biometric-row">
            <div>
              <strong>${UI.icon("fingerprint")} البصمة / لمسة الجهاز</strong>
              <small>${supported ? (biometric ? "مسجّلة على هذا الجهاز" : "تسجيل اختياري عبر WebAuthn") : "تحتاج HTTPS أو localhost وجهازًا داعمًا"}</small>
            </div>
            ${supported && hasPin ? `<button class="btn btn-ghost btn-sm" type="button" data-biometric>${biometric ? "إزالة" : "تسجيل"}</button>` : ""}
          </div>
          <p class="safety-fine">القفل يمنع الوصول من الواجهة على هذا الجهاز، لكنه لا يشفّر ملف بيانات المتصفح. الأمان الحقيقي يبدأ من قفل شاشة الجهاز.</p>
        </section>

        <section class="sos-card reveal">
          <span class="sos-glow" aria-hidden="true"></span>
          <span class="eyebrow eyebrow-light">عند الحاجة</span>
          <h3>مساعدة بسرعة، بلا خطوات كثيرة.</h3>
          <p>أرقام طوارئ، جهة موثوقة، ومشاركة موقعك الحالي.</p>
          <button class="sos-button" type="button" data-sos>
            <span>${UI.icon("first-aid")}</span>
            <strong>أحتاج مساعدة</strong>
            <small>افتحي خيارات الطوارئ</small>
          </button>
          <div class="sos-quick-links">
            ${Data.emergencyNumbers.map((item) => `<a href="tel:${UI.escapeAttr(item.number)}">${UI.escapeHTML(item.label)} <span dir="ltr">${UI.escapeHTML(item.number)}</span></a>`).join("")}
          </div>
        </section>
      </div>

      <section class="safety-essentials" aria-label="أدوات الأمان اليومية">
        <article class="safety-card medical-teaser">
          <div class="safety-card-head">
            <span class="safety-card-icon">${UI.icon("heart-pulse")}</span>
            <div><h3>بطاقة الطوارئ</h3><p>${UI.escapeHTML(window.MarsaMedical ? window.MarsaMedical.summary() : "فصيلة الدم والحساسية والأدوية.")}</p></div>
          </div>
          <div class="medical-teaser-actions">
            <button class="btn btn-primary btn-sm" type="button" data-medical-open>${UI.icon("first-aid")} اعرضي البطاقة</button>
            <button class="btn btn-soft btn-sm" type="button" data-medical-edit>${UI.icon("edit")} تعديل</button>
          </div>
          <p class="life-card-note">يمكن إظهارها على شاشة القفل إذا سمحتِ بذلك، دون فتح باقي التطبيق.</p>
        </article>
        ${window.MarsaSafeTrip ? window.MarsaSafeTrip.renderCard() : ""}
        ${window.MarsaFirstAid ? window.MarsaFirstAid.renderCard() : ""}
      </section>

      <div class="safety-tools-grid">
        <section class="life-section fake-call-card">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-warm">مكالمة تجريبية</span><h3>طريقة لطيفة للانسحاب</h3></div>
            <span class="tool-badge">${UI.icon("phone")}</span>
          </div>
          <p class="life-card-note">مكالمة وهمية داخل التطبيق، بدون اتصال حقيقي. مفيدة عند الحاجة لإنهاء موقف لا يريحك.</p>
          <form class="fake-call-form" data-fake-call-form>
            <label class="field"><span>اسم المتصل</span><input class="input" name="caller" value="${UI.escapeAttr(info.fakeCaller || "أمي")}" maxlength="40"></label>
            <div class="form-row">
              <label class="field"><span>بعد كم؟</span><select class="input select" name="delay"><option value="5">٥ ثوانٍ</option><option value="10">١٠ ثوانٍ</option><option value="30">٣٠ ثانية</option><option value="60">دقيقة</option></select></label>
              <label class="field"><span>رقم (اختياري)</span><input class="input" name="number" dir="ltr" value="${UI.escapeAttr(info.fakeNumber || "")}" placeholder="لا يلزم"></label>
            </div>
            <button class="btn btn-primary btn-sm btn-block" type="submit">${UI.icon("phone")} جدولي المكالمة</button>
          </form>
          ${pending ? `<p class="fake-call-pending">${UI.icon("clock")} مكالمة من ${UI.escapeHTML(fakeCall.caller)} بعد قليل <button class="text-link" type="button" data-fake-call-cancel>إلغاء</button></p>` : ""}
        </section>

        <section class="life-section location-card">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-teal">مشاركة الموقع</span><h3>للطريق الآمن</h3></div>
            <span class="tool-badge">${UI.icon("map-pin")}</span>
          </div>
          <p class="life-card-note">الموقع لا يُشارك إلا عند الضغط، ويُرسل عبر التطبيق الذي تختارينه.</p>
          <div class="location-preview">
            <span>${UI.icon("map-pin")}</span>
            <div><strong>موقعك يُحدد عند الطلب</strong><small>لا يتم تتبّعك في الخلفية.</small></div>
          </div>
          <button class="btn btn-soft btn-sm btn-block" type="button" data-share-location>${UI.icon("send")} شاركي موقعي</button>
        </section>

        <section class="life-section contact-card">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-rose">شخص موثوق</span><h3>للمكالمات والمشاركة</h3></div>
          </div>
          <form class="life-form compact-form" data-trusted-form>
            <label class="field"><span>الاسم</span><input class="input" name="name" value="${UI.escapeAttr(info.trustedName || "")}" maxlength="40" placeholder="من تثقين به؟"></label>
            <label class="field"><span>الهاتف</span><input class="input" name="phone" dir="ltr" value="${UI.escapeAttr(info.trustedPhone || "")}" placeholder="+20…"></label>
            <button class="btn btn-soft btn-sm" type="submit">${UI.icon("check")} احفظي</button>
          </form>
          ${info.trustedName ? `<p class="contact-note">${UI.icon("shield")} سيظهر زر اتصال مباشر في شاشة الطوارئ.</p>` : `<p class="contact-note">بياناتك لا تُرفع. تُستخدم فقط في أزرار الاتصال والواتساب على هذا الجهاز.</p>`}
        </section>
      </div>

      <div class="safety-notice">
        ${UI.icon("shield")}
        <p>مَرْسَى تطبيق واجهة فقط. لا يمكنه ضمان الاتصال بالطوارئ، ولا استبدال قفل شاشة الجهاز أو مفاتيح الأمان في نظام التشغيل.</p>
      </div>

      <div class="spaces-inline-foot">
        <span>${UI.icon("lock")} لا شيء هنا يغادر جهازك من تلقاء نفسه.</span>
        <button class="text-link" type="button" data-open-about>عن مَرْسَى</button>
      </div>
    `;
  }

  function bind(panel, ctx) {
    panel.querySelectorAll("[data-pin-manage]").forEach((button) => {
      button.addEventListener("click", () => openPinSetup(ctx.refresh, Security.hasPin()));
    });
    panel.querySelectorAll("[data-lock-now]").forEach((button) => {
      button.addEventListener("click", () => Security.lock());
    });
    panel.querySelector("[data-lock-on-open]").addEventListener("change", (event) => {
      Store.saveSafety({ lockOnOpen: event.currentTarget.checked });
      UI.toast(event.currentTarget.checked ? "سيُطلب الرمز عند فتح التطبيق" : "أُوقف القفل عند الفتح", "info");
    });
    panel.querySelectorAll("[data-biometric]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!Security.hasPin()) {
          openPinSetup(ctx.refresh);
          return;
        }
        try {
          if (Store.state.safety.biometricId) {
            Security.removeBiometric();
            UI.toast("تم حذف البصمة", "info");
          } else {
            await Security.registerBiometric();
            UI.toast("تم تسجيل البصمة لهذا الجهاز", "success");
          }
          ctx.refresh();
        } catch (error) {
          UI.toast(error.message || "تعذّر التحقق بالبصمة", "warning");
        }
      });
    });
    panel.querySelector("[data-sos]").addEventListener("click", openSOS);
    panel.querySelectorAll("[data-share-location]").forEach((button) => button.addEventListener("click", shareLocation));
    panel.querySelector("[data-fake-call-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const caller = String(data.get("caller") || "مكالمة").trim();
      const number = String(data.get("number") || "").trim();
      Store.saveSafety({ fakeCaller: caller, fakeNumber: number });
      scheduleFakeCall(caller, data.get("delay"));
      UI.toast("ستصل المكالمة التجريبية بعد قليل", "success");
      ctx.refresh();
    });
    const cancel = panel.querySelector("[data-fake-call-cancel]");
    if (cancel) cancel.addEventListener("click", () => {
      if (fakeCall.timer) clearTimeout(fakeCall.timer);
      fakeCall.timer = null;
      fakeCall.scheduledAt = "";
      ctx.refresh();
    });
    panel.querySelector("[data-trusted-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      Store.saveSafety({
        trustedName: String(data.get("name") || "").trim(),
        trustedPhone: String(data.get("phone") || "").trim()
      });
      UI.toast("حُفظت جهة الاتصال على هذا الجهاز", "success");
      ctx.refresh();
    });
    if (window.MarsaMedical) window.MarsaMedical.bind(panel);
    if (window.MarsaSafeTrip) window.MarsaSafeTrip.bind(panel, ctx);
    if (window.MarsaFirstAid) window.MarsaFirstAid.bind(panel);
    if (window.MarsaQuickExit) window.MarsaQuickExit.bind(panel);

    try {
      const query = new URLSearchParams((location.hash.split("?")[1] || "").trim());
      if (query.get("trip") === "1" && window.MarsaSafeTrip && window.MarsaSafeTrip.active()) {
        window.MarsaSafeTrip.openCheckin(ctx);
      }
    } catch (error) {
      /* no query */
    }

    panel.querySelectorAll("[data-open-about]").forEach((button) => button.addEventListener("click", () => ctx.openAbout()));
  }

  window.MarsaSafetyPanel = { render, bind, closeFakeCall };
})();
