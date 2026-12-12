/* ============================================================
   Marsa — lens care and quiet photo studio
   Local lens log, natural photo adjustments and optional AI
   shot ideas. Photos never leave the device.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;
  const AI = window.MarsaAI;

  const DEFAULT_ADJUST = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0
  };

  const PRESETS = [
    { id: "natural", label: "طبيعي", values: { brightness: 100, contrast: 100, saturation: 100, warmth: 0 } },
    { id: "morning", label: "صباحي", values: { brightness: 106, contrast: 103, saturation: 105, warmth: 5 } },
    { id: "warm", label: "دافئ", values: { brightness: 104, contrast: 102, saturation: 108, warmth: 18 } },
    { id: "calm", label: "هادئ", values: { brightness: 103, contrast: 93, saturation: 89, warmth: 4 } },
    { id: "mono", label: "أبيض وأسود", values: { brightness: 102, contrast: 110, saturation: 0, warmth: 0 } }
  ];

  const state = {
    adjust: Object.assign({}, DEFAULT_ADJUST),
    preset: "natural",
    photo: {
      image: null,
      name: ""
    },
    aiOutput: "",
    aiBusy: false
  };

  function escapeHTML(value) {
    return UI.escapeHTML(value);
  }

  function escapeAttr(value) {
    return UI.escapeAttr(value);
  }

  function icon(name) {
    return UI.icon(name);
  }

  function weekDays() {
    const labels = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
    const days = [];
    for (let index = 6; index >= 0; index -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - index);
      const key = Store.dateKey(date);
      days.push({
        key,
        label: labels[date.getDay()],
        number: date.getDate(),
        hours: Store.lensFor(key),
        today: index === 0
      });
    }
    return days;
  }

  function weekBarsHTML() {
    const days = weekDays();
    return days.map((day) => {
      const height = day.hours ? Math.max(8, Math.min(100, (day.hours / 14) * 100)) : 4;
      return `
        <span class="lens-day ${day.today ? "is-today" : ""}" title="${escapeAttr(`${day.label} ${day.number}: ${day.hours} ساعة`)}">
          <span class="lens-day-value">${day.hours ? UI.toArabicDigits(day.hours) : "—"}</span>
          <span class="lens-day-track"><span style="height:${height}%"></span></span>
          <small>${escapeHTML(day.label)}</small>
        </span>
      `;
    }).join("");
  }

  function lensHoursToday() {
    return Store.lensFor();
  }

  function lensHTML() {
    const lens = Store.state.lens;
    const hours = lensHoursToday();
    return `
      <article class="studio-card lens-card" data-lens-card>
        <div class="studio-card-head">
          <span class="studio-icon studio-icon-teal">${icon("venus")}</span>
          <div>
            <span class="eyebrow">راحة العين</span>
            <h3>عدساتي هذا الأسبوع</h3>
          </div>
          <span class="studio-tag">محلي</span>
        </div>

        <div class="lens-today">
          <div>
            <span>ساعات العدسات اليوم</span>
            <strong data-lens-value>${UI.toArabicDigits(hours)}</strong>
            <small>ساعة</small>
          </div>
          <div class="lens-stepper" aria-label="تعديل ساعات العدسات">
            <button type="button" data-lens-step="-1" aria-label="أقل ساعة">${icon("minus")}</button>
            <button type="button" data-lens-step="1" aria-label="أكثر ساعة">${icon("plus")}</button>
          </div>
        </div>

        <div class="lens-week" data-lens-week aria-label="ساعات العدسات في آخر سبعة أيام">
          ${weekBarsHTML()}
        </div>

        <form class="lens-form" data-lens-form>
          <div class="lens-fields">
            <label class="ntool-field">
              <span>آخر تغيير للمحلول</span>
              <input class="input" type="date" name="solutionChanged" value="${escapeAttr(lens.solutionChanged || "")}">
            </label>
            <label class="ntool-field">
              <span>موعد فحص العين</span>
              <input class="input" type="date" name="examDate" value="${escapeAttr(lens.examDate || "")}">
            </label>
          </div>
          <label class="ntool-field">
            <span>ملاحظة قصيرة</span>
            <textarea class="input" name="note" rows="2" placeholder="جفاف، راحة، أو شيء لاحظتيه…">${escapeHTML(lens.note || "")}</textarea>
          </label>
          <button class="btn btn-soft btn-sm" type="submit">${icon("check")} احفظي التفاصيل</button>
        </form>

        <p class="studio-note">${icon("shield")} العدسات الطبية تُلبس وتُنظّف حسب تعليمات أخصائي العيون. أي ألم أو احمرار مستمر يحتاج مراجعة مختص.</p>
      </article>
    `;
  }

  function rangeHTML(name, label, min, max) {
    return `
      <label class="photo-range">
        <span><span>${escapeHTML(label)}</span><output data-photo-output="${name}">${UI.toArabicDigits(state.adjust[name])}</output></span>
        <input type="range" min="${min}" max="${max}" value="${state.adjust[name]}" step="1" data-photo-adjust="${name}">
      </label>
    `;
  }

  function photoHTML() {
    return `
      <article class="studio-card photo-card" data-photo-card>
        <div class="studio-card-head">
          <span class="studio-icon studio-icon-coral">${icon("camera")}</span>
          <div>
            <span class="eyebrow">استوديو هادئ</span>
            <h3>صورة طبيعية، بلمستك</h3>
          </div>
          <span class="studio-tag">على جهازك</span>
        </div>

        <div class="photo-editor">
          <div class="photo-stage">
            <div class="photo-empty" data-photo-empty>
              <span class="photo-empty-icon">${icon("image")}</span>
              <strong>اختاري صورة من جهازك</strong>
              <p>تعديلات بسيطة وإضاءة دافئة، بدون رفع الصورة لأي مكان.</p>
              <label class="btn btn-primary btn-sm file-btn">${icon("upload")} افتحي صورة<input type="file" accept="image/*" data-photo-file hidden></label>
            </div>
            <canvas data-photo-canvas hidden aria-label="معاينة الصورة المعدلة"></canvas>
          </div>

          <div class="photo-tools" data-photo-tools hidden>
            <div class="photo-presets" aria-label="أنماط سريعة">
              ${PRESETS.map((preset) => `<button class="filter-btn ${state.preset === preset.id ? "is-active" : ""}" type="button" data-photo-preset="${preset.id}">${escapeHTML(preset.label)}</button>`).join("")}
            </div>
            <div class="photo-ranges">
              ${rangeHTML("brightness", "السطوع", 80, 120)}
              ${rangeHTML("contrast", "التفاصيل", 80, 120)}
              ${rangeHTML("saturation", "دفء الألوان", 0, 130)}
              ${rangeHTML("warmth", "الإضاءة الدافئة", 0, 30)}
            </div>
            <div class="photo-actions">
              <button class="btn btn-primary btn-sm" type="button" data-photo-download>${icon("download")} احفظي الصورة</button>
              <label class="btn btn-ghost btn-sm file-btn">${icon("rotate")} غيّري الصورة<input type="file" accept="image/*" data-photo-file hidden></label>
              <button class="link-arrow" type="button" data-photo-reset>${icon("rotate")} إعادة الضبط</button>
            </div>
          </div>
        </div>

        <div class="photo-ai">
          <div class="photo-ai-head">
            <span>${icon("sparkles")} أفكار لقطات</span>
            <small>اختياري • AI</small>
          </div>
          <form class="photo-ai-form" data-photo-ai-form>
            <input class="input" type="text" name="idea" data-photo-idea placeholder="مثال: فنجان قهوة قرب النافذة…" maxlength="180">
            <button class="btn btn-soft btn-sm" type="submit" ${state.aiBusy ? "disabled" : ""}>${icon("sparkles")} اقترحي لي</button>
          </form>
          <div class="photo-ai-output ${state.aiOutput ? "has-content" : ""}" data-photo-ai-output aria-live="polite">
            ${state.aiOutput ? AI.formatAnswer(state.aiOutput) : `<p>اكتبي فكرة بسيطة، وسنحوّلها إلى ثلاث لقطات قابلة للتنفيذ بكاميرا الهاتف.</p>`}
          </div>
          <p class="studio-note">${icon("lock")} الصورة تُعالج داخل المتصفح فقط. عند استخدام أفكار AI تُرسل الفكرة النصية وحدها إلى مزوّدك.</p>
        </div>
      </article>
    `;
  }

  function render() {
    return `
      <section class="fashion-studio" id="fashion-studio">
        <div class="section-heading fashion-studio-heading">
          <div>
            <span class="eyebrow">لمسة أهدأ</span>
            <h2>استوديو الأناقة والعناية</h2>
            <p>عدساتك، صورتك، وفكرة صغيرة… كلها في مساحة تشبهك.</p>
          </div>
          <a class="btn btn-ghost btn-sm" href="#/spaces?tab=wellbeing">${icon("leaf")} روتين العناية</a>
        </div>
        <div class="fashion-studio-grid">
          ${lensHTML()}
          ${photoHTML()}
        </div>
      </section>
    `;
  }

  function filterString() {
    const adjust = state.adjust;
    return `brightness(${adjust.brightness}%) contrast(${adjust.contrast}%) saturate(${adjust.saturation}%) sepia(${adjust.warmth}%)`;
  }

  function drawPhoto(root) {
    const canvas = root.querySelector("[data-photo-canvas]");
    const image = state.photo.image;
    if (!canvas || !image) return;
    const maxSide = 1400;
    const ratio = Math.min(1, maxSide / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
    const width = Math.max(1, Math.round((image.naturalWidth || image.width) * ratio));
    const height = Math.max(1, Math.round((image.naturalHeight || image.height) * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.filter = filterString();
    ctx.drawImage(image, 0, 0, width, height);
    ctx.filter = "none";
  }

  function showPhoto(root) {
    const canvas = root.querySelector("[data-photo-canvas]");
    const empty = root.querySelector("[data-photo-empty]");
    const tools = root.querySelector("[data-photo-tools]");
    if (!canvas || !state.photo.image) return;
    canvas.hidden = false;
    if (empty) empty.hidden = true;
    if (tools) tools.hidden = false;
    drawPhoto(root);
  }

  function syncControls(root) {
    root.querySelectorAll("[data-photo-adjust]").forEach((input) => {
      const name = input.dataset.photoAdjust;
      if (name && state.adjust[name] != null) input.value = state.adjust[name];
    });
    root.querySelectorAll("[data-photo-output]").forEach((output) => {
      const name = output.dataset.photoOutput;
      if (name) output.textContent = UI.toArabicDigits(state.adjust[name]);
    });
    root.querySelectorAll("[data-photo-preset]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.photoPreset === state.preset);
    });
  }

  function applyPreset(root, id) {
    const preset = PRESETS.find((item) => item.id === id);
    if (!preset) return;
    state.preset = preset.id;
    state.adjust = Object.assign({}, preset.values);
    syncControls(root);
    drawPhoto(root);
  }

  function resetPhoto(root) {
    state.preset = "natural";
    state.adjust = Object.assign({}, DEFAULT_ADJUST);
    syncControls(root);
    drawPhoto(root);
    UI.toast("رجعنا إلى الإعداد الطبيعي.", "info");
  }

  function updateLensUI(root) {
    const value = root.querySelector("[data-lens-value]");
    if (value) value.textContent = UI.toArabicDigits(lensHoursToday());
    const week = root.querySelector("[data-lens-week]");
    if (week) week.innerHTML = weekBarsHTML();
  }

  function stepLens(root, delta) {
    const current = lensHoursToday();
    const next = Math.max(0, Math.min(16, current + delta));
    Store.setLensHours(next);
    updateLensUI(root);
    UI.toast(next === 0 ? "يوم بلا عدسات، وراحة للعين." : `سجّلنا ${UI.toArabicDigits(next)} ساعة للعدسات اليوم.`, "info");
  }

  function loadPhoto(file, root) {
    if (!file) return;
    if (!/^image\//i.test(file.type)) {
      UI.toast("اختاري ملف صورة صالحًا.", "warning");
      return;
    }
    if (file.size > 18 * 1024 * 1024) {
      UI.toast("الصورة كبيرة جدًا. جرّبي صورة أقل من ١٨ ميجابايت.", "warning");
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      state.photo.image = image;
      state.photo.name = file.name;
      state.preset = "natural";
      state.adjust = Object.assign({}, DEFAULT_ADJUST);
      syncControls(root);
      showPhoto(root);
      URL.revokeObjectURL(url);
      UI.toast("الصورة جاهزة للتعديل المحلي.", "success");
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      UI.toast("تعذر فتح هذه الصورة.", "danger");
    };
    image.src = url;
  }

  function downloadPhoto(root) {
    if (!state.photo.image) {
      UI.toast("اختاري صورة أولًا.", "info");
      return;
    }
    const canvas = root.querySelector("[data-photo-canvas]");
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        UI.toast("تعذر تجهيز الصورة.", "danger");
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `marsa-photo-${Store.dateKey()}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      UI.toast("حفظنا الصورة بلمستك.", "success");
    }, "image/jpeg", 0.92);
  }

  async function generateIdeas(root) {
    const input = root.querySelector("[data-photo-idea]");
    const output = root.querySelector("[data-photo-ai-output]");
    const idea = input ? input.value.trim() : "";
    if (!idea) {
      UI.toast("اكتبي فكرة صغيرة أولًا، مثل «بحر في الصباح».", "info");
      if (input) input.focus();
      return;
    }
    if (!AI.isConfigured()) {
      AI.openSettings();
      UI.toast("أضيفي مفتاح مزوّد AI أولًا من الإعدادات.", "info");
      return;
    }
    state.aiBusy = true;
    const button = root.querySelector("[data-photo-ai-form] button");
    if (button) {
      button.disabled = true;
      button.innerHTML = `${icon("sparkles")} نفكّر بهدوء…`;
    }
    if (output) output.innerHTML = `<p class="photo-thinking">${icon("sparkles")} نرتّب ثلاث لقطات مناسبة…</p>`;
    try {
      const result = await AI.photoPrompts(idea);
      state.aiOutput = result;
      Store.recordStudioPrompt(idea);
      if (output) output.innerHTML = AI.formatAnswer(result);
      UI.toast("وصلت أفكار اللقطات.", "success");
    } catch (error) {
      if (output) output.innerHTML = `<p class="photo-thinking is-error">${escapeHTML(AI.friendlyError(error))}</p>`;
      UI.toast("تعذر توليد الأفكار. راجعي إعدادات AI.", "danger");
    } finally {
      state.aiBusy = false;
      if (button) {
        button.disabled = false;
        button.innerHTML = `${icon("sparkles")} اقترحي لي`;
      }
    }
  }

  function bind(root) {
    if (!root) return;
    const section = root.querySelector("#fashion-studio");
    if (!section) return;

    section.addEventListener("click", (event) => {
      const step = event.target.closest("[data-lens-step]");
      if (step) {
        stepLens(root, Number(step.dataset.lensStep) || 0);
        return;
      }

      const preset = event.target.closest("[data-photo-preset]");
      if (preset) {
        applyPreset(root, preset.dataset.photoPreset);
        return;
      }

      if (event.target.closest("[data-photo-reset]")) {
        resetPhoto(root);
        return;
      }

      if (event.target.closest("[data-photo-download]")) {
        downloadPhoto(root);
      }
    });

    section.addEventListener("input", (event) => {
      const range = event.target.closest("[data-photo-adjust]");
      if (!range) return;
      const name = range.dataset.photoAdjust;
      state.adjust[name] = Number(range.value);
      state.preset = "custom";
      const output = section.querySelector(`[data-photo-output="${name}"]`);
      if (output) output.textContent = UI.toArabicDigits(range.value);
      section.querySelectorAll("[data-photo-preset]").forEach((button) => button.classList.remove("is-active"));
      drawPhoto(root);
    });

    section.addEventListener("change", (event) => {
      if (event.target.matches("[data-photo-file]")) {
        const file = event.target.files && event.target.files[0];
        if (file) loadPhoto(file, root);
      }
    });

    section.addEventListener("submit", (event) => {
      const lensForm = event.target.closest("[data-lens-form]");
      if (lensForm) {
        event.preventDefault();
        const data = new FormData(lensForm);
        Store.saveLens({
          solutionChanged: String(data.get("solutionChanged") || ""),
          examDate: String(data.get("examDate") || ""),
          note: String(data.get("note") || "").trim()
        });
        UI.toast("حفظنا تفاصيل العناية بالعدسات.", "success");
        updateLensUI(root);
        return;
      }

      const aiForm = event.target.closest("[data-photo-ai-form]");
      if (aiForm) {
        event.preventDefault();
        generateIdeas(root);
      }
    });

    if (state.photo.image) showPhoto(root);
    syncControls(root);
  }

  window.MarsaFashionStudio = {
    state,
    render,
    bind
  };
})();
