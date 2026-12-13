/* ============================================================
   Marsa — Backup & restore
   كل حاجة ليها في التطبيق بتطلع في ملف واحد تقدر تحتفظ بيه،
   وترجّعه في أي وقت. شغال من غير نت وجوه الـWebView كمان.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const FILE_VERSION = 2;
  const KEY_PREFIX = "marsa_";
  const LAST_KEY = "marsa_last_backup_v1";

  function keys() {
    const found = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.indexOf(KEY_PREFIX) === 0) found.push(key);
      }
    } catch (error) {
      console.warn("Marsa Backup: could not list storage", error);
    }
    return found.sort();
  }

  /* ممنوع أي مفتاح أو توكن يطلع في النسخة الاحتياطية. */
  const SECRET_FIELD = /^(key|api[_-]?key|token|access[_-]?token|refresh[_-]?token|secret|password|passcode|credential|credentials)$/i;
  const SECRET_STORE = /(ai|chat)[-_]?(config|settings|key)|api[-_]?key|openai|gemini|deepseek|anthropic/i;

  function scrub(value, counter) {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((item) => scrub(item, counter));
    const out = {};
    Object.keys(value).forEach((field) => {
      if (SECRET_FIELD.test(field)) {
        counter.count += 1;
        return;
      }
      out[field] = scrub(value[field], counter);
    });
    return out;
  }

  function collect() {
    const data = {};
    const counter = { count: 0 };
    keys().forEach((key) => {
      if (SECRET_STORE.test(key)) {
        counter.count += 1;
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(localStorage.getItem(key));
      } catch (error) {
        parsed = localStorage.getItem(key);
      }
      data[key] = scrub(parsed, counter);
    });
    return {
      app: "marsa",
      version: FILE_VERSION,
      exportedAt: new Date().toISOString(),
      keys: Object.keys(data),
      scrubbed: counter.count,
      data: data
    };
  }

  /* ---------- جرد اللي على الجهاز ---------- */

  async function inventory() {
    let media = [];
    let audio = [];
    try {
      if (window.MarsaContentDB) media = (await window.MarsaContentDB.list()) || [];
    } catch (error) {
      media = [];
    }
    try {
      if (window.MarsaAudioDB && typeof window.MarsaAudioDB.keys === "function") {
        audio = (await window.MarsaAudioDB.keys()) || [];
      }
    } catch (error) {
      audio = [];
    }
    const sections = {};
    media.forEach((item) => {
      const section = item && item.section ? item.section : "other";
      sections[section] = (sections[section] || 0) + 1;
    });
    return { keys: keys().length, media: media.length, audio: audio.length, sections: sections };
  }

  function sizeLabel(bytes) {
    const size = Number(bytes) || 0;
    if (size >= 1048576) return `${Math.round((size / 1048576) * 10) / 10} ميجا`;
    if (size >= 1024) return `${Math.round(size / 1024)} كيلو`;
    return `${size} بايت`;
  }

  /* ---------- التصدير ---------- */

  function filename(prefix) {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    return `${prefix || "marsa-backup"}-${stamp}.json`;
  }

  function download(payload, name) {
    const json = JSON.stringify(payload);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return blob.size;
  }

  function lastBackup() {
    try {
      const raw = localStorage.getItem(LAST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function markBackup(kind, bytes, counts) {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ at: new Date().toISOString(), kind, bytes, counts: counts || null }));
    } catch (error) { /* private mode */ }
  }

  async function exportAll(options) {
    const opts = options || {};
    const base = collect();
    let media = [];
    let audio = [];
    try {
      if (window.MarsaContentDB) media = ((await window.MarsaContentDB.exportAll()) || {}).items || [];
    } catch (error) {
      console.warn("Marsa Backup: media export failed", error);
    }
    try {
      if (window.MarsaAudioDB && typeof window.MarsaAudioDB.exportAll === "function") {
        audio = (await window.MarsaAudioDB.exportAll()) || [];
      }
    } catch (error) {
      console.warn("Marsa Backup: audio export failed", error);
    }
    const payload = {
      app: "marsa",
      version: FILE_VERSION,
      exportedAt: new Date().toISOString(),
      counts: {
        keys: base.keys.length,
        media: media.length,
        audio: audio.length
      },
      scrubbed: base.scrubbed,
      data: base.data,
      media: { items: media },
      audio: { items: audio }
    };
    const bytes = download(payload, filename(opts.prefix));
    if (!opts.silent) {
      markBackup("full", bytes, payload.counts);
      if (UI) {
        UI.toast(`النسخة جاهزة: ${sizeLabel(bytes)} على جهازك.`, "success");
      }
    }
    return { bytes: bytes, counts: payload.counts };
  }

  /* التوافق مع الأسماء القديمة */
  function exportBackup() {
    return exportAll();
  }

  function exportData() {
    const payload = collect();
    const bytes = download(payload, filename("marsa-data"));
    markBackup("data", bytes, { keys: payload.keys.length });
    if (UI) UI.toast("نسخة البيانات جاهزة على جهازك.", "success");
    return { bytes: bytes };
  }

  async function exportMedia() {
    if (!window.MarsaContentDB) {
      if (UI) UI.toast("مفيش صور أو فيديوهات محفوظة لسه.", "info");
      return { bytes: 0, items: 0 };
    }
    const media = await window.MarsaContentDB.exportAll();
    const items = (media && media.items) || [];
    if (!items.length) {
      if (UI) UI.toast("مفيش صور أو فيديوهات محفوظة لسه.", "info");
      return { bytes: 0, items: 0 };
    }
    const bytes = download(media, filename("marsa-media"));
    markBackup("media", bytes, { media: items.length });
    if (UI) UI.toast(`جاهز: ${items.length} عنصر (${sizeLabel(bytes)}).`, "success");
    return { bytes: bytes, items: items.length };
  }

  /* ---------- الاستعادة ---------- */

  function isBackup(parsed) {
    return Boolean(parsed && parsed.app === "marsa" && (parsed.data || parsed.media || parsed.items || parsed.audio));
  }

  function describe(parsed) {
    const dataKeys = parsed.data ? Object.keys(parsed.data).length : 0;
    const media = parsed.media && Array.isArray(parsed.media.items)
      ? parsed.media.items.length
      : Array.isArray(parsed.items)
        ? parsed.items.length
        : 0;
    const audio = parsed.audio && Array.isArray(parsed.audio.items) ? parsed.audio.items.length : 0;
    return {
      keys: dataKeys,
      media: media,
      audio: audio,
      at: parsed.exportedAt || "",
      version: parsed.version || 1
    };
  }

  function applyBackup(parsed) {
    if (!isBackup(parsed)) {
      throw new Error("الملف مش نسخة احتياطية صحيحة لمَرْسَى.");
    }
    Object.keys(parsed.data || {}).forEach((key) => {
      if (key.indexOf(KEY_PREFIX) !== 0) return;
      const value = parsed.data[key];
      localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
    });
  }

  async function restoreMedia(parsed) {
    const rows = parsed && parsed.media && Array.isArray(parsed.media.items)
      ? parsed.media.items
      : parsed && Array.isArray(parsed.items)
        ? parsed.items
        : [];
    if (!rows.length || !window.MarsaContentDB) return 0;
    try {
      const result = await window.MarsaContentDB.importAll({ items: rows });
      return result && result.added ? result.added : 0;
    } catch (error) {
      console.warn("Marsa Backup: media import failed", error);
      return 0;
    }
  }

  async function restoreAudio(parsed) {
    const rows = parsed && parsed.audio && Array.isArray(parsed.audio.items) ? parsed.audio.items : [];
    if (!rows.length || !window.MarsaAudioDB || typeof window.MarsaAudioDB.importAll !== "function") return 0;
    try {
      return (await window.MarsaAudioDB.importAll(rows)) || 0;
    } catch (error) {
      console.warn("Marsa Backup: audio import failed", error);
      return 0;
    }
  }

  async function performRestore(parsed, host) {
    const expected = describe(parsed);
    if (host) host.setAttribute("data-busy", "1");
    /* نسخة أمان من الوضع الحالي قبل أي لمسة */
    let safety = null;
    try {
      safety = await exportAll({ silent: true, prefix: "marsa-before-restore" });
    } catch (error) {
      safety = null;
    }
    applyBackup(parsed);
    const media = await restoreMedia(parsed);
    const audio = await restoreAudio(parsed);
    const after = await inventory();
    const ok = after.keys >= expected.keys && after.media >= expected.media && after.audio >= expected.audio;
    markBackup("restore", safety ? safety.bytes : 0, after);
    if (UI) {
      UI.openModal({
        title: ok ? "رجعت بياناتك" : "رجعت، وفي حاجة محتاجة نظرة",
        eyebrow: "استعادة",
        body: `
          <p class="soft-note">دخل من الملف: <strong>${expected.keys}</strong> بيانات، <strong>${expected.media}</strong> صورة ومستند، <strong>${expected.audio}</strong> مقطع صوت.</p>
          <div class="backup-stats">
            <span><strong>${after.keys}</strong> بيانات على الجهاز</span>
            <span><strong>${after.media}</strong> صور ومستندات</span>
            <span><strong>${after.audio}</strong> مقاطع صوت</span>
          </div>
          <p class="soft-note">${ok
            ? "كل اللي في الملف بقى على الجهاز، وأي حاجة كانت موجودة قبل كده فضلت مكانها. هنعيد تحميل التطبيق عشان كل حاجة تظهر."
            : `في حاجة من الملف مادخلتش: كان فيه ${expected.keys} بيانات و${expected.media} صورة و${expected.audio} مقطع صوت. جرّبي الملف تاني، ولو فضل ناقص قوليلي.`}</p>
          ${safety ? `<p class="backup-split">قبل الاستعادة نزّلنا نسخة من الوضع القديم: ${sizeLabel(safety.bytes)}. لو حصل حاجة تقدر ترجعيها.</p>` : ""}
          <div class="backup-actions">
            <button class="btn btn-primary" type="button" data-backup-reload>افتحي التطبيق من جديد</button>
          </div>
        `,
        onMount: (body) => {
          const button = body.querySelector("[data-backup-reload]");
          if (button) button.addEventListener("click", () => window.location.reload());
        }
      });
    }
    return { expected: expected, after: after, ok: ok, safety: safety, media: media, audio: audio };
  }

  function restoreFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result || ""));
      } catch (error) {
        if (UI) UI.toast("الملف مش مقروء — تأكدي إنه ملف النسخة الاحتياطية.", "warning");
        return;
      }
      if (!isBackup(parsed)) {
        if (UI) UI.toast("الملف مش نسخة احتياطية صحيحة لمَرْسَى.", "warning");
        return;
      }
      const info = describe(parsed);
      const when = info.at ? new Date(info.at).toLocaleString("ar-EG") : "تاريخ مش مكتوب";
      UI.openModal({
        title: "قبل ما نستعيد",
        eyebrow: "مراجعة الملف",
        body: `
          <p class="soft-note">الملف اللي اخترتيه اتعمل في ${when}.</p>
          <div class="backup-stats">
            <span><strong>${info.keys}</strong> ملف بيانات</span>
            <span><strong>${info.media}</strong> صورة ومستند</span>
            <span><strong>${info.audio}</strong> مقطع صوت</span>
          </div>
          <p class="backup-split">الاستعادة بتحط اللي في الملف فوق اللي موجود. بنعمل نسخة من وضعك الحالي الأول تلقائيًا، فمفيش حاجة بتضيع.</p>
          <div class="backup-actions">
            <button class="btn btn-primary" type="button" data-backup-confirm>استعيدي</button>
          </div>
          <p class="life-card-note" data-backup-status></p>
        `,
        onMount: (body) => {
          const button = body.querySelector("[data-backup-confirm]");
          const status = body.querySelector("[data-backup-status]");
          if (!button) return;
          button.addEventListener("click", async () => {
            button.disabled = true;
            if (status) status.textContent = "بنجهّز نسخة أمان من وضعك الحالي…";
            const result = await performRestore(parsed, body);
            if (!result.ok && status) status.textContent = "الاستعادة خلصت، بس فيه فرق في الأرقام.";
          });
        }
      });
    };
    reader.onerror = () => {
      if (UI) UI.toast("ما قدرناش نقرأ الملف.", "warning");
    };
    reader.readAsText(file);
  }

  /* ---------- الواجهة ---------- */

  function panel() {
    const last = lastBackup();
    UI.openModal({
      title: "حفظ بياناتك واستعادتها",
      eyebrow: "أمان ونسخة احتياطية",
      body: `
        <p class="soft-note">كل حاجة في مَرْسَى محفوظة على جهازك بس: ملاحظاتك، مهامك، ختمتك، صورك، وتسجيلاتك الصوتية. زر واحد بيطلعلك ملف فيه كل ده تحتفظي بيه، وزرار تاني بيرجّعه.</p>
        <div class="backup-stats">
          <span><strong data-backup-keys>—</strong> بيانات</span>
          <span><strong data-backup-media>—</strong> صور ومستندات</span>
          <span><strong data-backup-audio>—</strong> مقاطع صوت</span>
        </div>
        <div class="backup-actions">
          <button class="btn btn-primary" type="button" data-backup-save>احفظي نسخة كاملة</button>
        </div>
        <p class="backup-split" data-backup-note>آخر نسخة: ${last ? new Date(last.at).toLocaleString("ar-EG") : "لسه مفيش"}${last && last.bytes ? ` — ${sizeLabel(last.bytes)}` : ""}</p>
        <div class="backup-actions backup-restore">
          <label class="btn btn-ghost backup-import">
            <input type="file" accept="application/json,.json" data-backup-input hidden>
            استعادة من ملف
          </label>
        </div>
        <p class="life-card-note">الملف بينزل على جهازك، ومفيش نسخة منه على أي سيرفر. لو الملف كبير (صور أو تسجيلات)، خزّنيه في مكان مضمون.</p>
      `,
      onMount: (body) => {
        const keysEl = body.querySelector("[data-backup-keys]");
        const mediaEl = body.querySelector("[data-backup-media]");
        const audioEl = body.querySelector("[data-backup-audio]");
        const note = body.querySelector("[data-backup-note]");
        const save = body.querySelector("[data-backup-save]");

        inventory()
          .then((info) => {
            if (keysEl) keysEl.textContent = String(info.keys);
            if (mediaEl) mediaEl.textContent = String(info.media);
            if (audioEl) audioEl.textContent = String(info.audio);
          })
          .catch(() => null);

        if (save) {
          save.addEventListener("click", async () => {
            save.disabled = true;
            const label = save.textContent;
            save.textContent = "بنجهّز الملف…";
            try {
              const result = await exportAll();
              if (note) {
                note.textContent = `آخر نسخة: ${new Date().toLocaleString("ar-EG")} — ${sizeLabel(result.bytes)}`;
              }
            } catch (error) {
              if (UI) UI.toast("تعذّر تجهيز الملف. جرّبي تاني.", "warning");
            }
            save.disabled = false;
            save.textContent = label;
          });
        }

        const input = body.querySelector("[data-backup-input]");
        if (input) {
          input.addEventListener("change", (event) => {
            const file = event.target.files && event.target.files[0];
            input.value = "";
            restoreFromFile(file);
          });
        }
      }
    });
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("[data-backup]") : null;
    if (button) {
      event.preventDefault();
      panel();
    }
  });

  window.MarsaBackup = {
    panel,
    exportAll,
    exportBackup,
    exportData,
    exportMedia,
    collect,
    inventory,
    describe,
    applyBackup,
    restoreMedia,
    restoreAudio,
    performRestore,
    restoreFromFile,
    lastBackup
  };
})();
