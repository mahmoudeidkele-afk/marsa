/* ============================================================
   Marsa — Backup & restore
   Keeps every piece of the owner's data safe in one JSON file.
   Works offline and inside the Android WebView.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const FILE_VERSION = 1;
  const KEY_PREFIX = "marsa_";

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

  function filename() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `marsa-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
  }

  const LAST_KEY = "marsa_last_backup_v1";

  function lastBackup() {
    try {
      const raw = localStorage.getItem(LAST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function markBackup(kind, bytes) {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ at: new Date().toISOString(), kind, bytes }));
    } catch (error) { /* private mode */ }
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
    return json.length;
  }

  /* نسخة البيانات بس — صغيرة وسريعة، من غير صور ولا فيديوهات */
  function exportData() {
    const payload = collect();
    const bytes = download(payload, filename().replace(".json", "-data.json"));
    markBackup("data", bytes);
    if (UI) UI.toast("نسخة البيانات جاهزة على جهازك.", "success");
    return { bytes };
  }

  /* الصور والفيديوهات لوحدها — بتحتاج وقت ومساحة، وبنقولها الحجم قبل ما تبدأ */
  async function exportMedia() {
    if (!window.MarsaContentDB) {
      if (UI) UI.toast("مفيش صور أو فيديوهات محفوظة لسه.", "info");
      return { bytes: 0, items: 0 };
    }
    if (UI) UI.toast("بنجهّز صورك وفيديوهاتك…", "info");
    let media = null;
    try {
      media = await window.MarsaContentDB.exportAll();
    } catch (error) {
      console.warn("Marsa Backup: media export failed", error);
      if (UI) UI.toast("تعذّر تجهيز الملف. جرّبي تاني ومساحة التخزين فاضية شوية.", "warning");
      return { bytes: 0, items: 0 };
    }
    const items = (media && media.items) || [];
    if (!items.length) {
      if (UI) UI.toast("مفيش صور أو فيديوهات محفوظة لسه.", "info");
      return { bytes: 0, items: 0 };
    }
    const bytes = download(media, filename().replace(".json", "-media.json"));
    markBackup("media", bytes);
    if (UI) UI.toast(`جاهز: ${items.length} عنصر (${Math.round(bytes / 1048576 * 10) / 10} ميجا).`, "success");
    return { bytes, items: items.length };
  }

  async function exportBackup() {
    const data = exportData();
    const media = await exportMedia();
    return { data, media };
  }

  function applyBackup(parsed) {
    if (!parsed || parsed.app !== "marsa" || (!parsed.data && !parsed.media)) {
      throw new Error("الملف مش نسخة احتياطية صحيحة لمَرْسَى.");
    }
    Object.keys(parsed.data || {}).forEach((key) => {
      if (key.indexOf(KEY_PREFIX) !== 0) return;
      const value = parsed.data[key];
      localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
    });
  }

  async function restoreMedia(parsed) {
    if (!parsed || !parsed.media || !window.MarsaContentDB) return 0;
    try {
      const result = await window.MarsaContentDB.importAll(parsed.media);
      return result && result.added ? result.added : 0;
    } catch (error) {
      console.warn("Marsa Backup: media import failed", error);
      return 0;
    }
  }

  function restoreFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        applyBackup(parsed);
        const restored = await restoreMedia(parsed);
        if (UI) {
          UI.toast(restored
            ? `تمت استعادة بياناتك و${restored} عنصر من محتواك.`
            : "تمت استعادة بياناتك بنجاح.", "success");
        }
        setTimeout(() => window.location.reload(), 900);
      } catch (error) {
        if (UI) UI.toast(error.message || "تعذّرت قراءة الملف.", "warning");
      }
    };
    reader.onerror = () => {
      if (UI) UI.toast("ما قدرناش نقرأ الملف.", "warning");
    };
    reader.readAsText(file);
  }

  function panel() {
    const count = keys().length;
    const last = lastBackup();
    UI.openModal({
      title: "حفظ بياناتك واستعادتها",
      eyebrow: "أمان ونسخ احتياطي",
      body: `
        <p class="soft-note">كل ملاحظاتك، مهامك، ختمتك، ومساحاتك محفوظة على جهازك بس. خدي نسخة من وقت لآخر عشان ما تضيعيش لو احتجتِ تبدّلي جهاز أو تعملي إعادة ضبط.</p>
        <div class="backup-stats">
          <span><strong>${count}</strong> ملف محفوظ</span>
          <span>آخر نسخة: <b data-backup-last>${last ? new Date(last.at).toLocaleDateString("ar-EG") : "لسه مفيش"}</b></span>
        </div>
        <div class="backup-actions">
          <button class="btn btn-primary" type="button" data-backup-export>نسخة البيانات (سريعة)</button>
          <button class="btn btn-soft" type="button" data-backup-media>الصور والفيديوهات</button>
        </div>
        <p class="backup-split">نسخة البيانات صغيرة وبتحفظ كل حاجة كتبتيها. الصور والفيديوهات ملف تاني لوحدهم، لأنهم أكبر بكتير — خديهم لما يكون عندك وقت ومساحة.</p>
        <div class="backup-actions backup-restore">
          <label class="btn btn-ghost backup-import">
            <input type="file" accept="application/json,.json" data-backup-input hidden>
            استعادة من ملف
          </label>
        </div>
        <p class="life-card-note">الملفات بتنزل على جهازك ومفيش منها نسخة على أي سيرفر.</p>
      `,
      onMount: (body) => {
        const stamp = body.querySelector("[data-backup-last]");
        const paintLast = () => {
          const last = lastBackup();
          if (stamp) stamp.textContent = last ? new Date(last.at).toLocaleDateString("ar-EG") : "لسه مفيش";
        };
        body.querySelector("[data-backup-export]").addEventListener("click", () => {
          exportData();
          paintLast();
        });
        body.querySelector("[data-backup-media]").addEventListener("click", async () => {
          await exportMedia();
          paintLast();
        });
        const input = body.querySelector("[data-backup-input]");
        input.addEventListener("change", (event) => {
          restoreFromFile(event.target.files && event.target.files[0]);
        });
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

  window.MarsaBackup = { panel, exportBackup, exportData, exportMedia, collect, applyBackup, restoreMedia, restoreFromFile, lastBackup };
})();
