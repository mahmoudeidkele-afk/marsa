/* ============================================================
   Marsa — content manager
   Lets the owner add, edit and delete her own material (text, images,
   PDF documents) inside every section. Stored on the device.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const DB = window.MarsaContentDB;
  if (!UI || !DB) return;

  const IMAGE_MAX_BYTES = 20 * 1024 * 1024;
  const IMAGE_TARGET_BYTES = 1.4 * 1024 * 1024;
  const DOC_MAX_BYTES = 25 * 1024 * 1024;
  const MAX_EDGE = 1600;

  const SECTIONS = {
    notes: {
      title: "محتواك في ملاحظاتي",
      hint: "اكتبي ملاحظة، أو حطي صورة من المحاضرة، أو مستند PDF كامل. كله محفوظ على جهازك."
    },
    videos: {
      title: "مكتبتك من الملفات",
      hint: "مستندات وصور الشرح اللي عايزة ترجعي لها، جنب الفيديوهات."
    },
    schedule: {
      title: "أوراق الجدول",
      hint: "جداول ومستندات المواعيد اللي بتوصلك من الكلية."
    },
    tasks: {
      title: "أوراق المهام",
      hint: "أي ورقة أو صورة فيها واجباتك، محفوظة هنا."
    },
    novels: {
      title: "كتبك وملفاتك",
      hint: "رواية PDF أو ملاحظات عن كتاب، وتقرايها في القارئ المريح."
    },
    personal: {
      title: "حاجاتك الخاصة",
      hint: "صور وذكريات وكلام تحبي تحفظيه لنفسك."
    }
  };

  const KIND_LABEL = { note: "ملاحظة", image: "صورة", doc: "مستند PDF" };

  function esc(value) {
    return UI.escapeHTML(String(value == null ? "" : value));
  }

  function fmtSize(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} بايت`;
    if (value < 1024 * 1024) return `${Math.round(value / 1024)} ك.ب`;
    return `${(value / (1024 * 1024)).toFixed(1)} ميجا`;
  }

  function fmtDate(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    try {
      return date.toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
    } catch (error) {
      return date.toLocaleDateString();
    }
  }

  /* ---------------- files ---------------- */

  function loadBitmap(file) {
    if (window.createImageBitmap) {
      return window.createImageBitmap(file).catch(() => loadViaImage(file));
    }
    return loadViaImage(file);
  }

  function loadViaImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("مش قادر أقرأ الصورة"));
      };
      image.src = url;
    });
  }

  function canvasBlob(canvas, quality) {
    return new Promise((resolve) => {
      if (canvas.toBlob) canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
      else resolve(null);
    });
  }

  function drawTo(source, width, height, quality) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    return canvasBlob(canvas, quality).then((blob) => ({ blob: blob, canvas: canvas }));
  }

  async function compressImage(file) {
    const bitmap = await loadBitmap(file);
    const naturalWidth = bitmap.width || bitmap.naturalWidth;
    const naturalHeight = bitmap.height || bitmap.naturalHeight;
    if (!naturalWidth || !naturalHeight) throw new Error("مش قادر أقرأ الصورة");
    const scale = Math.min(1, MAX_EDGE / Math.max(naturalWidth, naturalHeight));
    let width = Math.max(1, Math.round(naturalWidth * scale));
    let height = Math.max(1, Math.round(naturalHeight * scale));
    let quality = 0.82;
    let result = await drawTo(bitmap, width, height, quality);
    let tries = 0;
    while (result.blob && result.blob.size > IMAGE_TARGET_BYTES && tries < 4) {
      quality = Math.max(0.45, quality - 0.12);
      width = Math.max(1, Math.round(width * 0.85));
      height = Math.max(1, Math.round(height * 0.85));
      result = await drawTo(bitmap, width, height, quality);
      tries += 1;
    }
    const thumbScale = Math.min(1, 360 / Math.max(width, height));
    const thumbWidth = Math.max(1, Math.round(width * thumbScale));
    const thumbHeight = Math.max(1, Math.round(height * thumbScale));
    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = thumbWidth;
    thumbCanvas.height = thumbHeight;
    thumbCanvas.getContext("2d").drawImage(bitmap, 0, 0, thumbWidth, thumbHeight);
    const thumb = thumbCanvas.toDataURL("image/jpeg", 0.7);
    if (bitmap.close) bitmap.close();
    return { blob: result.blob, width: width, height: height, thumb: thumb };
  }

  let pdfPromise = null;

  function loadPdfJs() {
    if (window.pdfjsLib) {
      try {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdfjs/pdf.worker.min.js";
      } catch (error) {
        /* older builds set the worker differently */
      }
      return Promise.resolve(window.pdfjsLib);
    }
    if (pdfPromise) return pdfPromise;
    pdfPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "vendor/pdfjs/pdf.min.js";
      script.onload = () => {
        if (!window.pdfjsLib) {
          reject(new Error("مكتبة PDF مش متاحة"));
          return;
        }
        try {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdfjs/pdf.worker.min.js";
        } catch (error) {
          /* ignore */
        }
        resolve(window.pdfjsLib);
      };
      script.onerror = () => reject(new Error("مكتبة PDF مش متاحة"));
      document.head.appendChild(script);
    }).catch((error) => {
      pdfPromise = null;
      throw error;
    });
    return pdfPromise;
  }

  async function openPdf(blob) {
    const lib = await loadPdfJs();
    const buffer = await blob.arrayBuffer();
    return lib.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
  }

  async function countPdfPages(blob) {
    try {
      const pdf = await openPdf(blob);
      return pdf.numPages || 0;
    } catch (error) {
      return 0;
    }
  }

  async function pdfText(pdf) {
    const parts = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      try {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const line = content.items.map((item) => item.str).join(" ");
        parts.push(line);
      } catch (error) {
        parts.push("");
      }
    }
    return parts.join("\n\n");
  }

  /* ---------------- cards ---------------- */

  function fileGlyph(kind) {
    if (kind === "image") {
      return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="10" r="1.8" fill="currentColor"/><path d="M5 17l4.5-4.5 3 3L16 12l3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h6.5L19 9v11.5H7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.5 3.5V9H19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 13h7M9.5 16.5h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  }

  function cardHTML(item) {
    const kind = item.kind || "note";
    const meta = [];
    meta.push(KIND_LABEL[kind] || "عنصر");
    if (item.size) meta.push(fmtSize(item.size));
    if (kind === "doc" && item.pages) meta.push(`${UI.toArabicDigits(item.pages)} صفحة`);
    if (item.createdAt) meta.push(fmtDate(item.createdAt));
    const media = kind === "image" && item.thumb
      ? `<img class="cm-thumb" src="${item.thumb}" alt="" loading="lazy">`
      : `<span class="cm-glyph">${fileGlyph(kind)}</span>`;
    const snippet = item.text ? `<p class="cm-snippet">${esc(item.text.slice(0, 120))}${item.text.length > 120 ? "…" : ""}</p>` : "";
    return `
      <article class="cm-card cm-card-${kind}">
        <button class="cm-card-media" type="button" data-cm-open="${esc(item.id)}" aria-label="فتح ${esc(item.title)}">${media}</button>
        <div class="cm-card-body">
          <strong class="cm-card-title">${esc(item.title)}</strong>
          <span class="cm-card-meta">${esc(meta.join(" • "))}</span>
          ${snippet}
        </div>
        <div class="cm-card-actions">
          <button class="cm-mini" type="button" data-cm-open="${esc(item.id)}">فتح</button>
          <button class="cm-mini cm-mini-icon" type="button" data-cm-edit="${esc(item.id)}" aria-label="تعديل">${UI.icon("edit")}</button>
          <button class="cm-mini cm-mini-icon cm-mini-danger" type="button" data-cm-del="${esc(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
        </div>
      </article>
    `;
  }

  function sectionHTML(section) {
    const config = SECTIONS[section] || { title: "محتواك", hint: "" };
    return `
      <div class="cm">
        <div class="cm-head">
          <div class="cm-head-copy">
            <span class="eyebrow">مساحتك</span>
            <h3>${esc(config.title)}</h3>
            <p>${esc(config.hint)}</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-cm-add>${UI.icon("plus")} إضافة</button>
        </div>
        <div class="cm-grid" data-cm-grid>
          <p class="cm-loading">بنجهّز محتواك…</p>
        </div>
        <div class="cm-foot">
          <button class="btn btn-ghost btn-sm" type="button" data-cm-export>نسخة احتياطية</button>
          <label class="btn btn-ghost btn-sm cm-import">
            استيراد نسخة
            <input type="file" accept="application/json,.json" data-cm-import hidden>
          </label>
          <span class="cm-usage" data-cm-usage></span>
        </div>
      </div>
    `;
  }

  async function paint(host) {
    const section = host.dataset.contentHost;
    const grid = host.querySelector("[data-cm-grid]");
    const usage = host.querySelector("[data-cm-usage]");
    if (!grid) return;
    let items = [];
    try {
      items = await DB.list(section);
    } catch (error) {
      grid.innerHTML = `<p class="cm-empty">مش قادرين نقرأ المحتوى المحفوظ دلوقتي.</p>`;
      return;
    }
    if (!items.length) {
      grid.innerHTML = `
        <div class="cm-empty-box">
          <span class="cm-empty-icon">${fileGlyph("doc")}</span>
          <strong>لسه مفيش حاجة هنا</strong>
          <p>دوسي «إضافة» وحطي ملاحظة أو صورة أو مستند PDF. كله هيتحفظ على جهازك.</p>
        </div>
      `;
    } else {
      grid.innerHTML = items.map(cardHTML).join("");
    }
    if (usage) {
      const totals = await DB.usage();
      const sectionBytes = items.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
      const crowded = totals.bytes > 150 * 1024 * 1024 ? " • المساحة بدأت تمتلئ، ممكن تحذفي القديم" : "";
      usage.textContent = `${UI.toArabicDigits(items.length)} عنصر هنا • ${fmtSize(sectionBytes)} • إجمالي محتواك ${fmtSize(totals.bytes)}${crowded}`;
    }
  }

  async function hydrate(root) {
    const scope = root || document;
    const hosts = Array.from(scope.querySelectorAll("[data-content-host]"));
    for (const host of hosts) {
      if (host.dataset.cmBound === "1") continue;
      host.dataset.cmBound = "1";
      host.innerHTML = sectionHTML(host.dataset.contentHost);
      bind(host);
      await paint(host);
    }
  }

  function refresh(host) {
    if (host) paint(host);
  }

  function bind(host) {
    const section = host.dataset.contentHost;
    host.addEventListener("click", async (event) => {
      const add = event.target.closest("[data-cm-add]");
      if (add) {
        openEditor(section, null, host);
        return;
      }
      const open = event.target.closest("[data-cm-open]");
      if (open) {
        openItem(open.dataset.cmOpen);
        return;
      }
      const edit = event.target.closest("[data-cm-edit]");
      if (edit) {
        const row = await DB.get(edit.dataset.cmEdit);
        if (row) openEditor(section, row.meta, host);
        return;
      }
      const del = event.target.closest("[data-cm-del]");
      if (del) {
        const id = del.dataset.cmDel;
        const row = await DB.get(id);
        const ok = await UI.confirm({
          title: "تحذفي العنصر؟",
          message: row ? `هيتحذف «${row.meta.title}» من جهازك، ومش هينفع نرجّعه.` : "هيتحذف العنصر من جهازك.",
          confirmLabel: "نعم، احذفيه"
        });
        if (!ok) return;
        try {
          await DB.remove(id);
          UI.toast("اتحذف.", "success");
          refresh(host);
        } catch (error) {
          UI.toast("مقدرناش نحذف العنصر.", "warning");
        }
        return;
      }
      const exportButton = event.target.closest("[data-cm-export]");
      if (exportButton) {
        if (window.MarsaBackup) window.MarsaBackup.exportBackup();
        else UI.toast("النسخة الاحتياطية مش متاحة دلوقتي.", "warning");
        return;
      }
    });

    const input = host.querySelector("[data-cm-import]");
    if (input) {
      input.addEventListener("change", (event) => {
        const file = event.target.files && event.target.files[0];
        if (file && window.MarsaBackup) window.MarsaBackup.restoreFromFile(file);
        input.value = "";
      });
    }
  }

  /* ---------------- editor ---------------- */

  function openEditor(section, item, host) {
    const isEdit = Boolean(item);
    let pendingFile = null;
    let removeFile = false;

    const currentFileLabel = item && item.hasFile
      ? `${KIND_LABEL[item.kind] || "ملف"} • ${fmtSize(item.size)}`
      : "";

    UI.openModal({
      eyebrow: SECTIONS[section] ? SECTIONS[section].title : "محتواك",
      title: isEdit ? "تعديل العنصر" : "إضافة جديدة",
      size: "normal",
      body: `
        <form class="cm-form" data-cm-form novalidate>
          <div class="field">
            <label for="cm-title">العنوان</label>
            <input class="input" id="cm-title" name="title" type="text" maxlength="120" required
              value="${esc(item ? item.title : "")}" placeholder="مثلاً: محاضرة الضغط — الجزء الأول">
          </div>
          <div class="field">
            <label for="cm-text">نص (اختياري)</label>
            <textarea class="textarea" id="cm-text" name="text" rows="5"
              placeholder="اكتبي هنا أي تفاصيل تحبي ترجعي لها.">${esc(item ? item.text : "")}</textarea>
          </div>
          <div class="field">
            <label>ملف (صورة أو PDF)</label>
            <div class="cm-picker">
              <button class="btn btn-soft btn-sm" type="button" data-cm-pick>اختاري ملف</button>
              <span class="cm-pick-name" data-cm-pick-name>${currentFileLabel || "مفيش ملف مختار"}</span>
              ${isEdit && item.hasFile ? `<button class="btn btn-ghost btn-sm" type="button" data-cm-drop>شيل الملف</button>` : ""}
            </div>
            <input type="file" accept="image/*,application/pdf,.pdf" data-cm-file hidden>
            <small class="cm-hint" data-cm-file-hint>صورة لحد ${fmtSize(IMAGE_MAX_BYTES)} (بتتضغط تلقائي) أو مستند PDF لحد ${fmtSize(DOC_MAX_BYTES)}.</small>
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">${isEdit ? "حفظ التغييرات" : "أضيفي"}</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-cm-form]");
        const fileInput = body.querySelector("[data-cm-file]");
        const pickName = body.querySelector("[data-cm-pick-name]");
        const hint = body.querySelector("[data-cm-file-hint]");
        const drop = body.querySelector("[data-cm-drop]");
        const submit = form.querySelector("button[type=submit]");

        body.querySelector("[data-cm-pick]").addEventListener("click", () => fileInput.click());

        if (drop) {
          drop.addEventListener("click", () => {
            removeFile = true;
            pendingFile = null;
            pickName.textContent = "الملف هيتشال عند الحفظ";
            drop.remove();
          });
        }

        fileInput.addEventListener("change", async () => {
          const file = fileInput.files && fileInput.files[0];
          if (!file) return;
          const isImage = /^image\//.test(file.type);
          const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
          if (!isImage && !isPdf) {
            UI.toast("الملفات المسموحة: صور أو PDF بس.", "warning");
            fileInput.value = "";
            return;
          }
          if (isImage && file.size > IMAGE_MAX_BYTES) {
            UI.toast(`الصورة كبيرة (${fmtSize(file.size)}). أقصى حجم للصورة ${fmtSize(IMAGE_MAX_BYTES)}.`, "warning");
            fileInput.value = "";
            return;
          }
          if (isPdf && file.size > DOC_MAX_BYTES) {
            UI.toast(`المستند كبير (${fmtSize(file.size)}). أقصى حجم للمستند ${fmtSize(DOC_MAX_BYTES)}. جرّبي ملف أصغر أو اقسميه.`, "warning");
            fileInput.value = "";
            return;
          }
          removeFile = false;
          submit.disabled = true;
          pickName.textContent = "بنجهّز الملف…";
          try {
            if (isImage) {
              const packed = await compressImage(file);
              pendingFile = {
                blob: packed.blob,
                kind: "image",
                mime: "image/jpeg",
                size: packed.blob ? packed.blob.size : 0,
                thumb: packed.thumb,
                width: packed.width,
                height: packed.height,
                name: file.name,
                pages: 0
              };
              pickName.textContent = `${file.name} • ${packed.width}×${packed.height} • ${fmtSize(pendingFile.size)} بعد الضغط`;
              hint.textContent = "الصورة اتضغطت تلقائيًا عشان المساحة تفضل خفيفة.";
            } else {
              pendingFile = {
                blob: file,
                kind: "doc",
                mime: "application/pdf",
                size: file.size,
                thumb: "",
                name: file.name,
                pages: 0
              };
              pickName.textContent = `${file.name} • ${fmtSize(file.size)}`;
              hint.textContent = "بنتأكد إن المستند يفتح…";
              const pages = await countPdfPages(file);
              if (pendingFile) {
                pendingFile.pages = pages;
                pickName.textContent = `${file.name} • ${fmtSize(file.size)}${pages ? ` • ${UI.toArabicDigits(pages)} صفحة` : ""}`;
                hint.textContent = pages
                  ? "المستند جاهز. لو فيه نص هيتقرا في القارئ المريح، ولو صفحات مصورة هيتعرض صفحة صفحة."
                  : "المستند محفوظ، ولو مقدرناش نقرا نصه هنعرضه صفحة صفحة.";
              }
            }
          } catch (error) {
            pendingFile = null;
            pickName.textContent = "مفيش ملف مختار";
            hint.textContent = `مش قادرين نجهّز الملف: ${error.message || "جرّبي ملف تاني"}`;
          } finally {
            submit.disabled = false;
          }
        });

        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const title = String(form.querySelector("#cm-title").value || "").trim();
          const text = String(form.querySelector("#cm-text").value || "").trim();
          if (!title) {
            UI.toast("اكتبي عنوان صغير الأول.", "warning");
            return;
          }
          const hasOldFile = Boolean(item && item.hasFile) && !removeFile;
          if (!text && !pendingFile && !hasOldFile) {
            UI.toast("حطي نص أو ملف عشان يبقى فيه حاجة تتحفظ.", "warning");
            return;
          }
          const keepOld = hasOldFile;
          const kind = pendingFile
            ? pendingFile.kind
            : keepOld
              ? item.kind
              : "note";
          const record = {
            section: section,
            kind: kind,
            title: title,
            text: text,
            mime: pendingFile ? pendingFile.mime : keepOld ? item.mime : "",
            size: pendingFile ? pendingFile.size : keepOld ? item.size : 0,
            hasFile: Boolean(pendingFile) || keepOld,
            thumb: pendingFile ? pendingFile.thumb || "" : keepOld ? item.thumb || "" : "",
            pages: pendingFile ? pendingFile.pages || 0 : keepOld ? item.pages || 0 : 0,
            width: pendingFile ? pendingFile.width || 0 : keepOld ? item.width || 0 : 0,
            height: pendingFile ? pendingFile.height || 0 : keepOld ? item.height || 0 : 0
          };
          submit.disabled = true;
          try {
            if (isEdit) await DB.update(item.id, record, pendingFile ? pendingFile.blob : null);
            else await DB.add(record, pendingFile ? pendingFile.blob : null);
            dialog.close();
            UI.toast(isEdit ? "اتحفظت التعديلات." : "اتضاف للقسم.", "success");
            if (host) refresh(host);
          } catch (error) {
            submit.disabled = false;
            UI.toast("مقدرناش نحفظ. جرّبي تاني.", "warning");
          }
        });
      }
    });
  }

  /* ---------------- viewing ---------------- */

  async function openItem(id) {
    const row = await DB.get(id);
    if (!row) {
      UI.toast("العنصر مش موجود.", "warning");
      return;
    }
    if (row.meta.kind === "image" && row.blob) {
      openImage(row);
      return;
    }
    if (row.meta.kind === "doc" && row.blob) {
      openDoc(row);
      return;
    }
    openNote(row);
  }

  function openImage(row) {
    const url = URL.createObjectURL(row.blob);
    UI.openModal({
      eyebrow: "صورة",
      title: row.meta.title,
      size: "reader",
      body: `
        <div class="cm-viewer">
          <img class="cm-viewer-img" src="${url}" alt="${esc(row.meta.title)}">
          ${row.meta.text ? `<p class="cm-viewer-note">${esc(row.meta.text)}</p>` : ""}
          <span class="cm-viewer-meta">${fmtSize(row.meta.size)}${row.meta.width ? ` • ${row.meta.width}×${row.meta.height}` : ""}</span>
        </div>
      `,
      onClose: () => setTimeout(() => URL.revokeObjectURL(url), 500)
    });
  }

  function openNote(row) {
    const text = String(row.meta.text || "").trim();
    UI.openModal({
      eyebrow: "ملاحظة",
      title: row.meta.title,
      size: "normal",
      body: `
        <div class="cm-note-body">
          ${text ? `<p>${esc(text)}</p>` : `<p class="cm-empty">مفيش نص محفوظ.</p>`}
          <div class="cm-note-actions">
            ${text ? `<button class="btn btn-primary btn-sm" type="button" data-cm-read>اقرئيها في القارئ المريح</button>` : ""}
          </div>
        </div>
      `,
      onMount(body) {
        const read = body.querySelector("[data-cm-read]");
        if (read && window.MarsaReader) {
          read.addEventListener("click", () => {
            window.MarsaReader.open({
              title: row.meta.title,
              text: text,
              source: "من محتواك",
              chunkSize: 900
            });
          });
        }
      }
    });
  }

  async function openDoc(row) {
    let pdf = null;
    try {
      pdf = await openPdf(row.blob);
    } catch (error) {
      UI.toast("مقدرناش نفتح المستند. جرّبي ملف تاني.", "warning");
      return;
    }
    const text = await pdfText(pdf);
    const clean = text.replace(/\s+/g, " ").trim();
    const perPage = pdf.numPages ? clean.length / pdf.numPages : clean.length;
    if (clean.length > 200 && perPage > 40 && window.MarsaReader) {
      window.MarsaReader.open({
        title: row.meta.title,
        text: text,
        source: `مستند PDF • ${UI.toArabicDigits(pdf.numPages)} صفحة`,
        chunkSize: 900
      });
      return;
    }
    openPages(pdf, row.meta.title);
  }

  function openPages(pdf, title) {
    let pageNumber = 1;
    let rendering = false;
    UI.openModal({
      eyebrow: "مستند مصور",
      title: title,
      size: "reader",
      body: `
        <div class="cm-doc">
          <div class="cm-doc-stage" data-cm-stage><p class="cm-loading">بنفتح الصفحة…</p></div>
          <div class="cm-doc-bar">
            <button class="btn btn-ghost btn-sm" type="button" data-cm-page-prev>السابقة</button>
            <span class="cm-doc-count" data-cm-page-count>١ / ${UI.toArabicDigits(pdf.numPages)}</span>
            <button class="btn btn-ghost btn-sm" type="button" data-cm-page-next>التالية</button>
          </div>
        </div>
      `,
      onMount(body) {
        const stage = body.querySelector("[data-cm-stage]");
        const counter = body.querySelector("[data-cm-page-count]");

        const render = async () => {
          if (rendering) return;
          rendering = true;
          try {
            const page = await pdf.getPage(pageNumber);
            const width = Math.min(stage.clientWidth || 340, 820);
            const base = page.getViewport({ scale: 1 });
            const viewport = page.getViewport({ scale: width / base.width });
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(viewport.width);
            canvas.height = Math.round(viewport.height);
            canvas.className = "cm-doc-page";
            await page.render({ canvasContext: canvas.getContext("2d"), viewport: viewport }).promise;
            stage.innerHTML = "";
            stage.appendChild(canvas);
            counter.textContent = `${UI.toArabicDigits(pageNumber)} / ${UI.toArabicDigits(pdf.numPages)}`;
          } catch (error) {
            stage.innerHTML = `<p class="cm-empty">الصفحة مش ظاهرة، جرّبي التالية.</p>`;
          } finally {
            rendering = false;
          }
        };

        body.querySelector("[data-cm-page-prev]").addEventListener("click", () => {
          if (pageNumber <= 1) return;
          pageNumber -= 1;
          render();
        });
        body.querySelector("[data-cm-page-next]").addEventListener("click", () => {
          if (pageNumber >= pdf.numPages) return;
          pageNumber += 1;
          render();
        });
        render();
      }
    });
  }

  window.MarsaContent = {
    hydrate: hydrate,
    refresh: refresh,
    openEditor: openEditor,
    openItem: openItem
  };
})();
