/* ============================================================
   Marsa — wellbeing panel
   Cycle, hydration, routines, gentle movement, a small cat,
   breathing and generated ambient sound.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const Store = window.MarsaLifeStore;
  const Data = window.MARSA_LIFE_DATA;

  const state = {
    breathPattern: (Data.breathing[0] && Data.breathing[0].id) || "breathe-1"
  };

  const ambient = {
    context: null,
    source: null,
    extra: [],
    type: null
  };

  function todayKey() {
    return Store.dateKey();
  }

  function parseDate(value) {
    if (!value) return null;
    const parts = String(value).split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function isoDate(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function toArabicDate(date) {
    if (!date) return "—";
    return UI.formatDate(date, { day: "numeric", month: "long", year: "numeric" });
  }

  function shortDate(date) {
    if (!date) return "—";
    return UI.formatDate(date, { day: "numeric", month: "short" });
  }

  function cycleInfo() {
    const cycle = Store.state.cycle;
    const start = parseDate(cycle.lastStart);
    if (!start) return null;
    const cycleLength = Math.max(20, Math.min(60, Number(cycle.cycleLength) || 28));
    const periodLength = Math.max(1, Math.min(14, Number(cycle.periodLength) || 5));
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const base = new Date(start.getTime());
    let next = new Date(base.getTime());
    while (next <= now) next.setDate(next.getDate() + cycleLength);
    const nextOvulation = new Date(next.getTime());
    nextOvulation.setDate(nextOvulation.getDate() - 14);
    const fertileStart = new Date(nextOvulation.getTime());
    fertileStart.setDate(fertileStart.getDate() - 5);
    const fertileEnd = new Date(nextOvulation.getTime());
    fertileEnd.setDate(fertileEnd.getDate() + 1);
    const msPerDay = 86400000;
    const daysUntil = Math.max(0, Math.ceil((next - now) / msPerDay));
    const daysSinceStart = Math.floor((now - base) / msPerDay);
    const currentDay = ((daysSinceStart % cycleLength) + cycleLength) % cycleLength + 1;

    const upcoming = [];
    for (let i = 0; i < 3; i += 1) {
      const date = new Date(next.getTime());
      date.setDate(date.getDate() + i * cycleLength);
      upcoming.push(date);
    }

    let phase = "يوم من الدورة";
    let phaseTone = "luteal";
    if (currentDay <= periodLength) {
      phase = "أيام الدورة";
      phaseTone = "period";
    } else if (now >= fertileStart && now <= fertileEnd) {
      phase = "نافذة خصوبة تقديرية";
      phaseTone = "fertile";
    } else if (now < nextOvulation) {
      phase = "بعد الدورة، قبل التبويض";
      phaseTone = "follicular";
    }

    return {
      start,
      cycleLength,
      periodLength,
      next,
      nextOvulation,
      fertileStart,
      fertileEnd,
      daysUntil,
      currentDay,
      phase,
      phaseTone,
      upcoming
    };
  }

  function hydrationInfo() {
    const value = Store.getHydration();
    const goal = 8;
    return {
      value,
      goal,
      percent: Math.min(100, Math.round((value / goal) * 100)),
      ml: value * 250
    };
  }

  function routineProgress() {
    const routine = Store.routineFor();
    const am = Data.skincare.morning;
    const pm = Data.skincare.evening;
    const weekly = Data.skincare.weekly;
    return {
      morningDone: am.filter((item) => routine.morning.includes(item.id)).length,
      morningTotal: am.length,
      eveningDone: pm.filter((item) => routine.evening.includes(item.id)).length,
      eveningTotal: pm.length,
      weeklyDone: weekly.filter((item) => routine.weekly.includes(item.id)).length,
      weeklyTotal: weekly.length
    };
  }

  function routineList(items, part) {
    const routine = Store.routineFor();
    return items.map((item) => {
      const checked = (routine[part] || []).includes(item.id);
      return `
        <label class="routine-check ${checked ? "is-done" : ""}">
          <input type="checkbox" data-routine-part="${part}" data-routine-id="${UI.escapeAttr(item.id)}" ${checked ? "checked" : ""}>
          <span class="routine-checkmark">${UI.icon("check")}</span>
          <span>${UI.escapeHTML(item.label)}</span>
        </label>
      `;
    }).join("");
  }

  function catMoodLabel(mood) {
    if (mood >= 85) return "سعيدة وتدور حولك";
    if (mood >= 70) return "مرتاحة، تنظر إليك بنصف عين";
    if (mood >= 50) return "تريد لعبة صغيرة";
    if (mood >= 30) return "تنتظر أن تجلسي بجانبها";
    return "صامتة… ربما تحتاج طعامًا أو حضنًا";
  }

  function catIllustration() {
    return `
      <svg class="cat-illustration" viewBox="0 0 240 190" role="img" aria-label="قطة صغيرة">
        <defs>
          <linearGradient id="catFur" x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0" stop-color="#36494b"/>
            <stop offset="1" stop-color="#172b2d"/>
          </linearGradient>
          <linearGradient id="catLight" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0" stop-color="#f9f1e4" stop-opacity=".95"/>
            <stop offset="1" stop-color="#e4d3bc" stop-opacity=".62"/>
          </linearGradient>
        </defs>
        <ellipse cx="122" cy="172" rx="72" ry="11" fill="#173d42" opacity=".12"/>
        <path d="M183 146c31-5 39-31 31-51-4-10-12-14-18-9-5 4-2 10 3 13 13 9 9 28-19 31" fill="url(#catFur)"/>
        <path d="M75 157c-9-14-13-31-8-48 6-22 27-32 56-32s50 10 56 32c5 17 1 34-8 48-13 15-81 15-96 0Z" fill="url(#catFur)"/>
        <path d="M78 120c19 22 62 22 83 0 1 16-9 29-26 32-12 3-29 3-41 0-17-3-17-16-16-32Z" fill="url(#catLight)"/>
        <path d="M87 79 80 34l37 27c8-2 17-2 25 0l38-27-8 45c13 13 17 30 12 47-6 22-26 34-56 34s-50-12-56-34c-5-17-1-34 15-47Z" fill="url(#catFur)"/>
        <path d="m92 48 19 14-18 3-1-17Zm57 0-19 14 18 3 1-17Z" fill="#e8d8c5" opacity=".42"/>
        <ellipse cx="107" cy="96" rx="7" ry="9" fill="#a6d9cb"/>
        <ellipse cx="151" cy="96" rx="7" ry="9" fill="#a6d9cb"/>
        <ellipse cx="107" cy="96" rx="2.5" ry="6.5" fill="#173d42"/>
        <ellipse cx="151" cy="96" rx="2.5" ry="6.5" fill="#173d42"/>
        <path d="m125 106 5 4 5-4" fill="none" stroke="#d9a79a" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M130 111v5M130 116c-3 4-8 4-11 1M130 116c3 4 8 4 11 1" fill="none" stroke="#f3dfcf" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
        <path d="M84 106 56 101M84 112 57 115M173 106l28-5M173 112l27 3" fill="none" stroke="#f3dfcf" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
        <path d="M107 137c7 4 14 4 21 0" fill="none" stroke="#2f4d4f" stroke-width="2" stroke-linecap="round" opacity=".5"/>
        <path d="M102 75c4 3 9 4 14 3" fill="none" stroke="#f3dfcf" stroke-width="2" stroke-linecap="round" opacity=".18"/>
      </svg>
    `;
  }

  function stopAmbient(update) {
    if (ambient.source) {
      try { ambient.source.stop(); } catch (error) { /* noop */ }
      ambient.source = null;
    }
    ambient.extra.forEach((node) => {
      try { node.stop(); } catch (error) { /* noop */ }
    });
    ambient.extra = [];
    if (ambient.context) {
      try { ambient.context.close(); } catch (error) { /* noop */ }
      ambient.context = null;
    }
    ambient.type = null;
    if (update) {
      const status = document.querySelector("[data-ambient-status]");
      if (status) status.textContent = "اختاري صوتًا، ثم اتركيه يعمل بهدوء.";
    }
  }

  function noiseBuffer(context, type) {
    const seconds = 4;
    const frameCount = context.sampleRate * seconds;
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < frameCount; i += 1) {
      const white = Math.random() * 2 - 1;
      if (type === "rain") {
        data[i] = white * 0.45;
      } else {
        last = (last + 0.018 * white) / 1.018;
        data[i] = last * 3.2;
      }
    }
    return buffer;
  }

  async function startAmbient(type) {
    stopAmbient(false);
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      UI.toast("توليد الصوت غير مدعوم في هذا المتصفح", "warning");
      return false;
    }
    try {
      const context = new AudioContextClass();
      ambient.context = context;
      await context.resume();
      const source = context.createBufferSource();
      source.buffer = noiseBuffer(context, type);
      source.loop = true;
      const filter = context.createBiquadFilter();
      const master = context.createGain();
      master.gain.value = type === "rain" ? 0.24 : 0.32;
      source.connect(filter);
      filter.connect(master);
      master.connect(context.destination);

      if (type === "rain") {
        filter.type = "highpass";
        filter.frequency.value = 700;
        filter.Q.value = 0.4;
      } else if (type === "waves") {
        filter.type = "lowpass";
        filter.frequency.value = 680;
        const lfo = context.createOscillator();
        const lfoGain = context.createGain();
        lfo.frequency.value = 0.09;
        lfoGain.gain.value = 0.15;
        lfo.connect(lfoGain);
        lfoGain.connect(master.gain);
        lfo.start();
        ambient.extra.push(lfo);
      } else {
        filter.type = "lowpass";
        filter.frequency.value = 480;
      }

      source.start();
      ambient.source = source;
      ambient.type = type;
      return true;
    } catch (error) {
      stopAmbient(false);
      UI.toast("تعذّر تشغيل الصوت الهادئ", "warning");
      return false;
    }
  }

  function cycleCard(info) {
    if (!info) {
      return `
        <div class="cycle-empty">
          <span>${UI.icon("calendar")}</span>
          <h4>لم تضيفي بيانات الدورة بعد</h4>
          <p>أضيفي تاريخ آخر بداية لتحصلي على تقدير هادئ للأيام القادمة. هذه ليست وسيلة منع حمل ولا تشخيصًا طبيًا.</p>
        </div>
      `;
    }
    return `
      <div class="cycle-summary">
        <div class="cycle-phase cycle-${UI.escapeAttr(info.phaseTone)}">
          <span class="eyebrow eyebrow-teal">تقدير اليوم</span>
          <h4>${UI.escapeHTML(info.phase)}</h4>
          <p>اليوم ${UI.toArabicDigits(info.currentDay)} من الدورة • ${itemCount(info.daysUntil)} قبل التقدير القادم</p>
        </div>
        <div class="cycle-mini-grid">
          <div><span>الدورة القادمة</span><strong>${shortDate(info.next)}</strong></div>
          <div><span>تبويض تقديري</span><strong>${shortDate(info.nextOvulation)}</strong></div>
          <div><span>نافذة الخصوبة</span><strong>${UI.formatDate(info.fertileStart, { day: "numeric", month: "short" })} – ${UI.formatDate(info.fertileEnd, { day: "numeric", month: "short" })}</strong></div>
        </div>
        <div class="cycle-upcoming">
          <span>الثلاث القادمة</span>
          <div>${info.upcoming.map((date) => `<span class="cycle-date-chip">${shortDate(date)}</span>`).join("")}</div>
        </div>
      </div>
    `;
  }

  function itemCount(number) {
    if (number === 0) return "اليوم";
    if (number === 1) return "يوم واحد";
    if (number === 2) return "يومان";
    return `${UI.toArabicDigits(number)} أيام`;
  }

  function render(ctx) {
    const info = cycleInfo();
    const hydration = hydrationInfo();
    const routine = routineProgress();
    const catMood = Store.catMood();
    const cat = Store.state.cat;
    const pattern = Data.breathing.find((item) => item.id === state.breathPattern) || Data.breathing[0];
    const story = ctx.pickFresh("wellbeing-story", "stories", Data.sleepStories, 1)[0];
    const careTip = ctx.pickFresh("wellbeing-care", "care", Data.selfCareTips, 1)[0];
    const recipes = ctx.pickFresh("wellbeing-recipes", "recipes", Data.recipes, 2);
    const workouts = Data.workouts;
    const completedWorkouts = Store.workoutsFor();
    const todayRoutine = Store.routineFor();

    return `
      <div class="spaces-panel-intro">
        <div>
          <span class="eyebrow eyebrow-teal">الصحة والاهتمام بالذات</span>
          <h2>جسمك يستحق الهدوء أيضًا.</h2>
          <p>ماء، نَفَس، حركة صغيرة، وروتين لا يعاقبك إذا فاتك يوم.</p>
        </div>
        <div class="wellbeing-date-chip">${UI.icon("calendar")} ${toArabicDate(new Date())}</div>
      </div>

      <div class="wellbeing-hero-grid">
        <article class="serenity-card reveal">
          <span class="serenity-glow" aria-hidden="true"></span>
          <div class="serenity-head">
            <div>
              <span class="eyebrow eyebrow-light">سكينة</span>
              <h3>نَفَس صغير قبل أي شيء.</h3>
            </div>
            <span class="serenity-icon">${UI.icon("leaf")}</span>
          </div>
          <div class="breathing-box">
            <div class="breathing-orb" data-breathing-orb></div>
            <div class="breathing-copy">
              <strong>${UI.escapeHTML(pattern.title)}</strong>
              <span>${UI.escapeHTML(pattern.sub)} • ${UI.toArabicDigits(pattern.rounds)} جولات</span>
            </div>
          </div>
          <div class="breathing-patterns">
            ${Data.breathing.map((item) => `<button class="breathing-chip ${item.id === state.breathPattern ? "is-active" : ""}" type="button" data-breath-pattern="${item.id}">${UI.escapeHTML(item.title)}</button>`).join("")}
          </div>
          <div class="breathing-actions">
            <button class="btn btn-white btn-sm" type="button" data-breathing-start>${UI.icon("play")} ابدئي التنفس</button>
            <button class="btn btn-glass btn-sm" type="button" data-breathing-stop>${UI.icon("pause")} توقفي</button>
          </div>
          <div class="ambient-box" data-ambient-box>
            <div class="ambient-head"><span>${UI.icon("volume")} صوت خلفية</span><small data-ambient-status>${ambient.type ? "يعمل الآن" : "اختاري صوتًا، ثم اتركيه يعمل بهدوء."}</small></div>
            <div class="ambient-actions">
              ${Data.ambient.map((sound) => `<button class="ambient-btn ${ambient.type === sound.id ? "is-active" : ""}" type="button" data-ambient="${sound.id}">${UI.icon(sound.icon)}<span><strong>${UI.escapeHTML(sound.title)}</strong><small>${UI.escapeHTML(sound.sub)}</small></span></button>`).join("")}
              <button class="icon-btn ambient-stop" type="button" data-ambient-stop aria-label="إيقاف الصوت">${UI.icon("close")}</button>
            </div>
          </div>
        </article>

        <article class="hydration-card reveal">
          <div class="life-card-head">
            <div><span class="eyebrow eyebrow-teal">ماء اليوم</span><h3>${UI.toArabicDigits(hydration.value)} من ${UI.toArabicDigits(hydration.goal)} أكواب</h3></div>
            <span class="life-card-icon">${UI.icon("droplet")}</span>
          </div>
          <div class="water-ring-wrap">
            <div class="water-ring" style="--water:${hydration.percent}%">
              <div><strong>${UI.toArabicDigits(hydration.percent)}٪</strong><span>${UI.toArabicDigits(hydration.ml)} مل</span></div>
            </div>
            <div class="water-cups" role="group" aria-label="أكواب الماء">
              ${Array.from({ length: hydration.goal }, (_, index) => `<button class="water-cup ${index < hydration.value ? "is-filled" : ""}" type="button" data-water-set="${index + 1}" aria-label="تسجيل ${index + 1} أكواب">${UI.icon("droplet")}</button>`).join("")}
            </div>
          </div>
          <div class="water-actions">
            <button class="btn btn-soft btn-sm" type="button" data-water-remove>${UI.icon("minus")} أقل</button>
            <button class="btn btn-primary btn-sm" type="button" data-water-add>${UI.icon("plus")} كوب ماء</button>
          </div>
          <p class="life-card-note">${hydration.value >= hydration.goal ? "كفايتك اليوم وصلت. لا تحتاجين أن تشربي أكثر من عطشك." : "رشفات صغيرة تتكرر أفضل من كوب كبير مرة واحدة."}</p>
        </article>

        <article class="cat-card reveal">
          <div class="life-card-head">
            <div><span class="eyebrow eyebrow-warm">رفيق صغير</span><h3>${UI.escapeHTML(cat.name)}</h3></div>
            <span class="cat-mood-chip">${UI.toArabicDigits(Math.round(catMood))}٪</span>
          </div>
          <div class="cat-scene">${catIllustration()}<span class="cat-heart" aria-hidden="true">♡</span></div>
          <p class="cat-mood-text">${catMoodLabel(catMood)}</p>
          <div class="cat-actions">
            <button class="btn btn-soft btn-sm" type="button" data-cat="feed">${UI.icon("fish")} طعام</button>
            <button class="btn btn-soft btn-sm" type="button" data-cat="play">${UI.icon("sparkles")} لعبة</button>
            <button class="btn btn-soft btn-sm" type="button" data-cat="pet">${UI.icon("heart")} حضن</button>
          </div>
          <form class="cat-name-form" data-cat-name-form>
            <input class="input input-mini" name="name" value="${UI.escapeAttr(cat.name)}" aria-label="اسم القطة" maxlength="26">
            <button class="btn btn-ghost btn-sm" type="submit">غيّري الاسم</button>
            <span>${UI.toArabicDigits(cat.points || 0)} لحظة صغيرة معًا</span>
          </form>
        </article>
      </div>

      <section class="life-section cycle-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-rose">دورة شهرية</span>
            <h3>تقدير يشبه الخريطة، لا الحكم.</h3>
            <p>سجّلي بداية الدورة ومدة تقريبية. الأرقام هنا للتخطيط والملاحظة فقط.</p>
          </div>
          <button class="btn btn-soft btn-sm" type="button" data-cycle-start-today>${UI.icon("calendar")} بدأت اليوم</button>
        </div>
        <div class="cycle-grid">
          <div class="cycle-main">
            ${cycleCard(info)}
            <form class="cycle-form" data-cycle-form>
              <label class="field"><span>آخر بداية</span><input class="input" type="date" name="lastStart" value="${UI.escapeAttr(Store.state.cycle.lastStart)}"></label>
              <label class="field"><span>طول الدورة (يوم)</span><input class="input" type="number" name="cycleLength" min="20" max="60" value="${UI.escapeAttr(Store.state.cycle.cycleLength)}"></label>
              <label class="field"><span>مدة الدورة (يوم)</span><input class="input" type="number" name="periodLength" min="1" max="14" value="${UI.escapeAttr(Store.state.cycle.periodLength)}"></label>
              <button class="btn btn-primary btn-sm" type="submit">${UI.icon("check")} احفظي التقدير</button>
            </form>
          </div>
          <aside class="cycle-tips-card">
            <span class="eyebrow eyebrow-warm">ملاحظات لطيفة</span>
            <div class="cycle-tip-list">
              ${Data.cycleTips.map((tip) => `<p>${UI.icon("leaf")} ${UI.escapeHTML(tip)}</p>`).join("")}
            </div>
          </aside>
        </div>
      </section>

      <section class="life-section routines-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-teal">روتين العناية</span>
            <h3>خطوات قليلة، بلا كمالية.</h3>
          </div>
          <div class="routine-progress"><span>${UI.toArabicDigits(routine.morningDone + routine.eveningDone)}/${UI.toArabicDigits(routine.morningTotal + routine.eveningTotal)}</span><small>اليوم</small></div>
        </div>
        <div class="routine-grid">
          <article class="routine-card">
            <div class="routine-head"><span class="routine-sun">${UI.icon("sun")}</span><div><span class="eyebrow">صباح</span><h4>بداية هادئة</h4></div><strong>${UI.toArabicDigits(routine.morningDone)}/${UI.toArabicDigits(routine.morningTotal)}</strong></div>
            ${routineList(Data.skincare.morning, "morning")}
          </article>
          <article class="routine-card">
            <div class="routine-head"><span class="routine-moon">${UI.icon("moon")}</span><div><span class="eyebrow">مساء</span><h4>إغلاق اليوم</h4></div><strong>${UI.toArabicDigits(routine.eveningDone)}/${UI.toArabicDigits(routine.eveningTotal)}</strong></div>
            ${routineList(Data.skincare.evening, "evening")}
          </article>
          <article class="routine-card routine-weekly">
            <div class="routine-head"><span class="routine-leaf">${UI.icon("leaf")}</span><div><span class="eyebrow">أسبوعيًا</span><h4>تفاصيل صغيرة</h4></div><strong>${UI.toArabicDigits(routine.weeklyDone)}/${UI.toArabicDigits(routine.weeklyTotal)}</strong></div>
            ${routineList(Data.skincare.weekly, "weekly")}
          </article>
        </div>
        <p class="life-card-note routine-note">${UI.icon("leaf")} الروتين مرن. إذا غسلتِ وجهك بالماء فقط اليوم، فهذا أيضًا عناية.</p>
      </section>

      <section class="life-section movement-section">
        <div class="life-section-head">
          <div>
            <span class="eyebrow eyebrow-warm">حركة خفيفة</span>
            <h3>دقائق قليلة، بلا التزام ثقيل.</h3>
            <p>${UI.toArabicDigits(completedWorkouts.length)} من ${UI.toArabicDigits(workouts.length)} جلسات أُنجزت اليوم.</p>
          </div>
        </div>
        <div class="workout-grid">
          ${workouts.map((workout) => {
            const done = completedWorkouts.includes(workout.id);
            return `
              <article class="workout-card ${done ? "is-done" : ""}">
                <div class="workout-top">
                  <span class="workout-duration">${UI.toArabicDigits(workout.duration)} د</span>
                  <span class="workout-level">${UI.escapeHTML(workout.level)}</span>
                </div>
                <h4>${UI.escapeHTML(workout.title)}</h4>
                <p>${UI.escapeHTML(workout.text)}</p>
                <details class="workout-details"><summary>الحركات</summary><ul>${workout.moves.map((move) => `<li>${UI.escapeHTML(move)}</li>`).join("")}</ul></details>
                <button class="btn ${done ? "btn-soft" : "btn-outline"} btn-sm btn-block" type="button" data-workout="${UI.escapeAttr(workout.id)}">${done ? "تمت اليوم" : "أنجزتها"} ${UI.icon(done ? "check" : "arrow-left")}</button>
              </article>
            `;
          }).join("")}
        </div>
      </section>

      <div class="wellbeing-lower-grid">
        <section class="life-section recipe-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-rose">شيء صغير في المطبخ</span><h3>مشروب أو طبق خفيف</h3></div>
            <button class="btn btn-ghost btn-sm" type="button" data-recipe-reroll>${UI.icon("rotate")} غيري</button>
          </div>
          <div class="recipe-grid">
            ${recipes.map((recipe) => `<article class="recipe-card"><span class="recipe-emoji">${recipe.emoji}</span><div><span class="recipe-tag">${UI.escapeHTML(recipe.tag)}</span><h4>${UI.escapeHTML(recipe.title)}</h4><p>${UI.escapeHTML(recipe.note)}</p></div></article>`).join("")}
          </div>
        </section>
        <section class="life-section sleep-section">
          <div class="life-section-head">
            <div><span class="eyebrow eyebrow-teal">قبل النوم</span><h3>حكاية صغيرة</h3></div>
            <button class="btn btn-ghost btn-sm" type="button" data-story-reroll>${UI.icon("rotate")}</button>
          </div>
          <article class="story-card">
            <span class="story-icon">${UI.icon("moon")}</span>
            <div><h4>${UI.escapeHTML(story.title)}</h4><p>${UI.escapeHTML(story.text.slice(0, 145))}…</p></div>
            <button class="btn btn-soft btn-sm" type="button" data-story-open>${UI.icon("book")} اقرئيها</button>
          </article>
          <div class="small-tip-card"><span>${UI.icon("heart")}</span><p>${UI.escapeHTML(careTip.title)} — ${UI.escapeHTML(careTip.text)}</p></div>
        </section>
      </div>

      <div class="spaces-inline-foot">
        <span>${UI.icon("shield")} المعلومات الصحية هنا للتوعية، وليست تشخيصًا أو بديلًا عن مختص.</span>
        <button class="text-link" type="button" data-open-about>عن مَرْسَى</button>
      </div>
    `;
  }

  function bind(panel, ctx) {
    panel.querySelectorAll("[data-water-set]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.setHydration(Number(button.dataset.waterSet));
        ctx.refresh();
      });
    });
    panel.querySelector("[data-water-add]").addEventListener("click", () => {
      Store.addHydration(1);
      ctx.refresh();
    });
    panel.querySelector("[data-water-remove]").addEventListener("click", () => {
      Store.addHydration(-1);
      ctx.refresh();
    });
    panel.querySelectorAll("[data-routine-part]").forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        Store.toggleRoutine(checkbox.dataset.routinePart, checkbox.dataset.routineId);
        ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-workout]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.toggleWorkout(button.dataset.workout);
        ctx.refresh();
      });
    });
    panel.querySelectorAll("[data-cat]").forEach((button) => {
      button.addEventListener("click", () => {
        Store.petCat(button.dataset.cat);
        const messages = { feed: "نُمّور أكلت بهدوء", play: "لعبة صغيرة أسعدتها", pet: "قبِلت الحضن" };
        UI.toast(messages[button.dataset.cat] || "لحظة صغيرة مع القطة", "success");
        ctx.refresh();
      });
    });
    panel.querySelector("[data-cat-name-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = new FormData(event.currentTarget).get("name");
      Store.renameCat(name);
      ctx.refresh();
    });
    panel.querySelector("[data-cycle-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      Store.saveCycle({
        lastStart: data.get("lastStart"),
        cycleLength: data.get("cycleLength"),
        periodLength: data.get("periodLength")
      });
      UI.toast("تم حفظ التقدير بهدوء");
      ctx.refresh();
    });
    panel.querySelector("[data-cycle-start-today]").addEventListener("click", () => {
      Store.logPeriod();
      UI.toast("سُجّلت بداية الدورة اليوم", "success");
      ctx.refresh();
    });

    panel.querySelectorAll("[data-breath-pattern]").forEach((button) => {
      button.addEventListener("click", () => {
        state.breathPattern = button.dataset.breathPattern;
        ctx.refresh();
      });
    });
    const orb = panel.querySelector("[data-breathing-orb]");
    let breathAnimation = null;
    panel.querySelector("[data-breathing-start]").addEventListener("click", () => {
      const pattern = Data.breathing.find((item) => item.id === state.breathPattern) || Data.breathing[0];
      if (!orb || !orb.animate) {
        UI.toast("متصفحك لا يدعم حركة التنفس", "warning");
        return;
      }
      if (breathAnimation) breathAnimation.cancel();
      const total = (pattern.inhale + (pattern.hold || 0) + pattern.exhale + (pattern.holdOut || 0)) * 1000;
      const inhaleEnd = (pattern.inhale * 1000) / total;
      const holdEnd = ((pattern.inhale + (pattern.hold || 0)) * 1000) / total;
      const exhaleEnd = ((pattern.inhale + (pattern.hold || 0) + pattern.exhale) * 1000) / total;
      breathAnimation = orb.animate([
        { transform: "scale(1)", opacity: 0.7 },
        { transform: "scale(1.3)", opacity: 1, offset: inhaleEnd },
        { transform: "scale(1.3)", opacity: 1, offset: holdEnd },
        { transform: "scale(1)", opacity: 0.7, offset: exhaleEnd },
        { transform: "scale(1)", opacity: 0.7 }
      ], { duration: total, iterations: pattern.rounds, easing: "ease-in-out" });
      UI.toast("تنفسي مع الدائرة، بلا استعجال", "info");
    });
    panel.querySelector("[data-breathing-stop]").addEventListener("click", () => {
      if (breathAnimation) breathAnimation.cancel();
      breathAnimation = null;
    });

    panel.querySelectorAll("[data-ambient]").forEach((button) => {
      button.addEventListener("click", async () => {
        const type = button.dataset.ambient;
        if (ambient.type === type) {
          stopAmbient(true);
          ctx.refresh();
          return;
        }
        const ok = await startAmbient(type);
        if (ok) {
          UI.toast("الصوت الهادئ يعمل الآن", "success");
          ctx.refresh();
        }
      });
    });
    panel.querySelector("[data-ambient-stop]").addEventListener("click", () => {
      stopAmbient(true);
      ctx.refresh();
    });

    panel.querySelector("[data-recipe-reroll]").addEventListener("click", () => {
      ctx.clearFresh("wellbeing-recipes");
      ctx.refresh();
    });
    panel.querySelector("[data-story-reroll]").addEventListener("click", () => {
      ctx.clearFresh("wellbeing-story");
      ctx.refresh();
    });
    panel.querySelectorAll("[data-story-open]").forEach((button) => {
      button.addEventListener("click", () => {
        const story = ctx.pickFresh("wellbeing-story", "stories", Data.sleepStories, 1)[0];
        let utterance = null;
        UI.openModal({
          eyebrow: "قبل النوم",
          title: story.title,
          size: "normal",
          body: `
            <div class="story-reading">
              <p>${UI.escapeHTML(story.text)}</p>
              <div class="modal-actions">
                <button class="btn btn-soft" type="button" data-story-voice>${UI.icon("volume")} اقرئيها بصوت هادئ</button>
                <button class="btn btn-ghost" type="button" data-close-modal>أغلقي</button>
              </div>
            </div>
          `,
          onClose: () => {
            if (window.speechSynthesis) window.speechSynthesis.cancel();
            utterance = null;
          },
          onMount: (modalBody) => {
            modalBody.querySelector("[data-story-voice]").addEventListener("click", () => {
              if (!("speechSynthesis" in window)) {
                UI.toast("القراءة الصوتية غير مدعومة في هذا المتصفح", "warning");
                return;
              }
              window.speechSynthesis.cancel();
              utterance = new SpeechSynthesisUtterance(story.text);
              utterance.lang = "ar-EG";
              utterance.rate = 0.82;
              utterance.pitch = 0.92;
              window.speechSynthesis.speak(utterance);
            });
          }
        });
      });
    });
    panel.querySelectorAll("[data-open-about]").forEach((button) => button.addEventListener("click", () => ctx.openAbout()));
  }

  window.MarsaWellbeing = { render, bind, stopAmbient, cycleInfo, hydrationInfo };
})();
