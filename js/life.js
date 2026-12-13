/* ============================================================
   Marsa — «حياتي»
   صفحة أقسام بتتكبّر معاك: إطلالاتك، مكياجك وشعرك، تجهيز الجواز،
   مصاريفك، ذكرياتك، نواياك، وقراءاتك. كل قسم فيها ليه بياناته
   المحفوظة على الجهاز بس، وكل الأقسام بتتظبط بنفس نظام التخصيص:
   تظهر أو تختفي، تترتب، وتتسمى زي ما تحبي.
   مفيش أي صورة بتطلع من الجهاز، ومفيش أي محتوى شخصي في الكود.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  if (!UI) return;

  const KEY = "marsa_life_v1";
  const DB = window.MarsaContentDB || null;

  const esc = (value) => UI.escapeHTML(String(value == null ? "" : value));
  const attr = (value) => UI.escapeAttr(String(value == null ? "" : value));
  const ar = (value) => UI.toArabicDigits(String(value));
  const money = (value) => `${UI.formatNumber(Math.round(Number(value) || 0))} ج.م`;

  function uid(prefix) {
    return `${prefix || "lf"}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function todayISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function monthKey(value) {
    const text = String(value || "");
    const match = /^(\d{4})-(\d{2})/.exec(text);
    return match ? `${match[1]}-${match[2]}` : todayISO().slice(0, 7);
  }

  function fmtDate(value) {
    if (!value) return "";
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    const date = match
      ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      : new Date(value);
    if (isNaN(date.getTime())) return "";
    return UI.formatDate(date, { day: "numeric", month: "long", year: "numeric" });
  }

  function monthLabel(key) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(key || ""));
    if (!match) return "";
    const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    return UI.formatDate(date, { month: "long", year: "numeric" });
  }

  function shiftMonth(key, delta) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(key || ""));
    const base = match ? new Date(Number(match[1]), Number(match[2]) - 1, 1) : new Date();
    base.setMonth(base.getMonth() + delta);
    return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}`;
  }

  function byNewest(a, b) {
    const left = Date.parse(b.updatedAt || b.createdAt || b.date || 0) || 0;
    const right = Date.parse(a.updatedAt || a.createdAt || a.date || 0) || 0;
    return left - right;
  }

  /* ---------------- الأقسام ---------------- */

  const BLOCKS = [
    { id: "outfits", label: "إطلالاتي", icon: "shirt" },
    { id: "dresses", label: "موديلات فساتين", icon: "sparkles" },
    { id: "makeup", label: "مكياجي وشعري", icon: "palette" },
    { id: "marriage", label: "تجهيز الجواز", icon: "jewel" },
    { id: "money", label: "مصاريفي", icon: "wallet" },
    { id: "memories", label: "ذكرياتي", icon: "camera" },
    { id: "niyyah", label: "نواياي", icon: "target" },
    { id: "reading", label: "قراءاتي", icon: "book" },
    { id: "videos", label: "فيديوهاتي", icon: "film" },
    { id: "alarm", label: "منبهي", icon: "bell" },
    { id: "bg", label: "خلفية التطبيق", icon: "image" }
  ];

  const MONEY_CATS = [
    { id: "food", label: "أكل وشرب", icon: "coffee" },
    { id: "transport", label: "مواصلات", icon: "compass" },
    { id: "study", label: "دراسة وكتب", icon: "book" },
    { id: "care", label: "عناية شخصية", icon: "heart" },
    { id: "home", label: "بيت", icon: "home" },
    { id: "fun", label: "خروج وترفيه", icon: "sparkles" },
    { id: "other", label: "حاجات تانية", icon: "bag" }
  ];

  const READING_STATUS = [
    { id: "reading", label: "بقرأ دلوقتي", icon: "book" },
    { id: "want", label: "عايزة أقرا", icon: "bookmark" },
    { id: "done", label: "خلصتها", icon: "check" }
  ];

  /* ---------------- الحفظ ---------------- */

  const MARRIAGE_DATA = window.MARSA_MARRIAGE || {};

  function makeItems(list, prefix) {
    return (list || []).map((text) => ({ id: uid(prefix || "mi"), text: String(text), done: false }));
  }

  function defaultMarriage() {
    const homeItems = [];
    (MARRIAGE_DATA.home || []).forEach((group) => {
      (group.items || []).forEach((text) => homeItems.push(text));
    });
    return {
      marriedUnlocked: false,
      parts: {
        steps: { items: makeItems(MARRIAGE_DATA.steps), notes: "" },
        questions: { items: [], notes: "" },
        rights: { notes: "" },
        budget: {
          items: (MARRIAGE_DATA.budget || []).map((row) => ({ id: uid("mb"), label: row.label, estimate: "", actual: "" })),
          notes: ""
        },
        bride: { items: makeItems(MARRIAGE_DATA.bride), notes: "" },
        home: { items: makeItems(homeItems), notes: "" },
        papers: { items: makeItems(MARRIAGE_DATA.papers), notes: "" },
        married: { notes: "", read: {} }
      }
    };
  }

  function blank() {
    return {
      hidden: [],
      prefs: {
        order: BLOCKS.map((block) => block.id),
        labels: {}
      },
      outfits: [],
      makeup: [],
      marriage: { parts: {}, marriedUnlocked: false },
      money: [],
      memories: [],
      niyyah: [],
      reading: [],
      advice: []
    };
  }

  function normalize(raw) {
    const base = blank();
    const data = raw && typeof raw === "object" ? raw : {};
    const out = Object.assign(base, data);

    ["outfits", "makeup", "money", "memories", "niyyah", "reading", "advice"].forEach((name) => {
      if (!Array.isArray(out[name])) out[name] = [];
    });

    const fallbackMarriage = defaultMarriage();
    if (!out.marriage || typeof out.marriage !== "object") out.marriage = fallbackMarriage;
    if (!out.marriage.parts || typeof out.marriage.parts !== "object") out.marriage.parts = {};
    if (typeof out.marriage.marriedUnlocked !== "boolean") out.marriage.marriedUnlocked = false;
    Object.keys(fallbackMarriage.parts).forEach((id) => {
      const base = fallbackMarriage.parts[id];
      const current = out.marriage.parts[id];
      if (!current || typeof current !== "object") {
        out.marriage.parts[id] = base;
        return;
      }
      if (typeof current.notes !== "string") current.notes = "";
      if (Array.isArray(base.items) && !Array.isArray(current.items)) current.items = base.items;
      if (Array.isArray(current.items)) {
        current.items.forEach((item) => {
          if (!item.id) item.id = uid("mi");
        });
      }
    });

    if (!Array.isArray(out.hidden)) out.hidden = [];
    if (!out.prefs || typeof out.prefs !== "object") out.prefs = base.prefs;
    if (!Array.isArray(out.prefs.order)) out.prefs.order = base.prefs.order.slice();
    out.prefs.order = out.prefs.order.filter((id) => BLOCKS.some((block) => block.id === id));
    BLOCKS.forEach((block) => {
      if (out.prefs.order.indexOf(block.id) === -1) out.prefs.order.push(block.id);
    });
    if (!out.prefs.labels || typeof out.prefs.labels !== "object") out.prefs.labels = {};
    return out;
  }

  let state = blank();

  function load() {
    let raw = null;
    try {
      raw = JSON.parse(window.localStorage.getItem(KEY) || "null");
    } catch (error) {
      raw = null;
    }
    state = normalize(raw);
    return state;
  }

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      UI.toast("تعذّر الحفظ على هذا المتصفح. جرّبي تقفلي نسخة تانية من التطبيق.", "warning");
      return false;
    }
  }

  function visible(id) {
    return !Array.isArray(state.hidden) || state.hidden.indexOf(id) === -1;
  }

  function label(id, fallback) {
    const custom = state.prefs && state.prefs.labels ? String(state.prefs.labels[id] || "").trim() : "";
    return custom || fallback;
  }

  function blockMeta(id) {
    return BLOCKS.find((block) => block.id === id) || { id: id, label: id, icon: "layers" };
  }

  /* ---------------- الصور (على الجهاز بس) ---------------- */

  const photoUrls = new Map();

  function compressImage(file, maxSide, quality) {
    return new Promise((resolve) => {
      const limit = maxSide || 1280;
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, limit / Math.max(image.width || 1, image.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((image.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((image.height || 1) * scale));
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        if (canvas.toBlob) {
          canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", quality || 0.82);
        } else {
          resolve(file);
        }
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      image.src = url;
    });
  }

  async function storePhoto(kind, file, title) {
    if (!DB || !file) return "";
    const blob = await compressImage(file);
    const record = await DB.add(
      {
        section: `life-${kind}`,
        title: String(title || "").slice(0, 80),
        hasFile: true,
        mime: blob.type || "image/jpeg",
        size: blob.size || 0
      },
      blob
    );
    return record && record.id ? record.id : "";
  }

  async function dropPhoto(photoId) {
    if (!photoId || !DB) return;
    const url = photoUrls.get(photoId);
    if (url) {
      URL.revokeObjectURL(url);
      photoUrls.delete(photoId);
    }
    try {
      await DB.remove(photoId);
    } catch (error) {
      /* الصورة ممكن تكون اتشالت قبل كده */
    }
  }

  function releasePhotos() {
    photoUrls.forEach((url) => URL.revokeObjectURL(url));
    photoUrls.clear();
  }

  async function hydratePhotos(root) {
    if (!DB || !root) return;
    const nodes = Array.prototype.slice.call(root.querySelectorAll("[data-lf-photo]"));
    for (const node of nodes) {
      const id = node.dataset.lfPhoto;
      if (!id) continue;
      try {
        let url = photoUrls.get(id);
        if (!url) {
          const blob = await DB.blobOf(id);
          if (!blob) {
            node.innerHTML = `<span class="lf-photo-empty">${UI.icon("image")}</span>`;
            continue;
          }
          url = URL.createObjectURL(blob);
          photoUrls.set(id, url);
        }
        node.innerHTML = `<img src="${attr(url)}" alt="" loading="lazy">`;
      } catch (error) {
        node.innerHTML = `<span class="lf-photo-empty">${UI.icon("image")}</span>`;
      }
    }
  }

  function photoHTML(photoId, icon) {
    if (!photoId) {
      return `<div class="lf-photo is-empty"><span class="lf-photo-empty">${UI.icon(icon || "image")}</span></div>`;
    }
    return `<div class="lf-photo" data-lf-photo="${attr(photoId)}"><span class="lf-photo-empty">${UI.icon(icon || "image")}</span></div>`;
  }

  /* ---------------- إطلالاتي / مكياجي / ذكرياتي ---------------- */

  const PHOTO_KINDS = {
    outfits: {
      title: "إطلالاتي",
      sub: "كل لوك بحاله: الصورة، المناسبة، وسطر عن إحساسك فيه.",
      addLabel: "أضيفي إطلالة",
      emptyTitle: "لسه مفيش إطلالة محفوظة",
      emptyText: "صوّري اللوك أو اكتبي القطع، وحددي المناسبة، واحفظيها هنا.",
      icon: "shirt",
      advice: true,
      fields: [
        { name: "title", label: "اسم اللوك", type: "text", required: true, placeholder: "مثلاً: لوك الجامعة" },
        { name: "occasion", label: "المناسبة", type: "text", placeholder: "خروج، فرح، يوم عادي…" },
        { name: "date", label: "التاريخ", type: "date" },
        { name: "note", label: "ملاحظاتك", type: "textarea", placeholder: "القطع، الألوان، وإيه اللي عجبك فيه" },
        { name: "photo", label: "صورة اللوك (اختياري)", type: "photo" }
      ]
    },
    makeup: {
      title: "مكياجي وشعري",
      sub: "اللوكات اللي بتنجحي فيها، المنتجات اللي استخدمتيها، وملاحظاتك.",
      addLabel: "أضيفي لوك",
      emptyTitle: "لسه مفيش لوك محفوظ",
      emptyText: "احفظي لوك مكياج أو تسريحة شعر، والمنتجات اللي عملتيها بيها.",
      icon: "palette",
      advice: true,
      fields: [
        { name: "title", label: "اسم اللوك", type: "text", required: true, placeholder: "مثلاً: مكياج ناعم للنهار" },
        { name: "products", label: "المنتجات (كل واحد في سطر)", type: "textarea", placeholder: "كريم أساس…\nماسكارا…\nأحمر شفايف…" },
        { name: "date", label: "التاريخ", type: "date" },
        { name: "note", label: "ملاحظاتك", type: "textarea", placeholder: "إيه اللي عجبك، وإيه اللي تغيّري المرة الجاية" },
        { name: "photo", label: "صورة اللوك (اختياري)", type: "photo" }
      ]
    },
    dresses: {
      title: "موديلات فساتين",
      sub: "كل موديل عجبك: صورة، والمناسبة، وتفاصيله.",
      addLabel: "أضيفي موديل",
      emptyTitle: "لسه مفيش موديل محفوظ",
      emptyText: "صوّري أو احفظي صورة فستان عجبك، واكتبي المناسبة والتفاصيل.",
      icon: "sparkles",
      advice: false,
      fields: [
        { name: "title", label: "اسم الموديل أو وصفه", type: "text", required: true, placeholder: "مثلاً: فستان سواريه مطرز" },
        { name: "occasion", label: "المناسبة", type: "text", placeholder: "فرح، خطوبة، خروج…" },
        { name: "note", label: "تفاصيلك", type: "textarea", placeholder: "اللون، القماش، السعر، وفين شفتيه" },
        { name: "photo", label: "صورة الموديل (اختياري)", type: "photo" }
      ]
    },
    memories: {
      title: "ذكرياتي",
      sub: "لحظات بتواريخها وصورها، تفضل محفوظة عندك.",
      addLabel: "أضيفي ذكرى",
      emptyTitle: "لسه مفيش ذكرى محفوظة",
      emptyText: "اكتبي يوم حلو حصل، وحطي تاريخه، ولو عندك صورة ضيفيها.",
      icon: "camera",
      advice: false,
      fields: [
        { name: "title", label: "عنوان الذكرى", type: "text", required: true, placeholder: "مثلاً: أول يوم في التدريب" },
        { name: "date", label: "التاريخ", type: "date", required: true },
        { name: "note", label: "الحكاية", type: "textarea", placeholder: "اكتبي اللي حصل وإحساسك ساعتها" },
        { name: "photo", label: "صورة (اختياري)", type: "photo" }
      ]
    }
  };

  function itemCard(kind, item) {
    const cfg = PHOTO_KINDS[kind];
    const meta = [item.occasion, item.date ? fmtDate(item.date) : ""].filter(Boolean).join(" • ");
    const products = String(item.products || "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    return `
      <article class="lf-item">
        ${photoHTML(item.photoId, cfg.icon)}
        <div class="lf-item-body">
          <h3>${esc(item.title || "من غير عنوان")}</h3>
          ${meta ? `<p class="lf-item-meta">${esc(meta)}</p>` : ""}
          ${products.length ? `<ul class="lf-products">${products.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>` : ""}
          ${item.note ? `<p class="lf-item-note">${esc(item.note)}</p>` : ""}
          ${item.advice && item.advice.text ? `<div class="lf-advice"><span class="lf-advice-label">${UI.icon("sparkles")} رأي المساعد • ${esc(UI.relativeDay(item.advice.at))}</span><p>${esc(item.advice.text)}</p></div>` : ""}
          <div class="lf-item-actions">
            <button class="btn btn-ghost btn-sm" type="button" data-lf-edit="${kind}:${attr(item.id)}">${UI.icon("edit")} تعديل</button>
            ${item.photoId ? `<button class="btn btn-ghost btn-sm" type="button" data-lf-unphoto="${kind}:${attr(item.id)}">${UI.icon("image")} شيل الصورة</button>` : ""}
            <button class="icon-btn icon-btn-sm danger" type="button" data-lf-del="${kind}:${attr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
          </div>
        </div>
      </article>
    `;
  }

  function collectionHTML(kind) {
    const cfg = PHOTO_KINDS[kind];
    const items = (state[kind] || []).slice().sort(byNewest);
    const body = items.length
      ? `<div class="lf-grid">${items.map((item) => itemCard(kind, item)).join("")}</div>`
      : UI.emptyState({ icon: cfg.icon, title: cfg.emptyTitle, text: cfg.emptyText });
    const withPhoto = items.filter((item) => item.photoId).length;
    return sectionShell(kind, {
      sub: cfg.sub,
      tools: `<button class="btn btn-soft btn-sm" type="button" data-lf-add="${kind}">${UI.icon("plus")} ${esc(cfg.addLabel)}</button>`,
      body: `${body}
        <p class="lf-foot">
          ${items.length ? `${ar(items.length)} محفوظ${withPhoto ? ` • ${ar(withPhoto)} بصورة` : ""}` : "مفيش حاجة محفوظة لسه"}
          • الصور بتتحفظ على جهازك بس ومش بتترفع لأي مكان.
        </p>`
    });
  }

  /* ---------------- مصاريفي ---------------- */

  let moneyMonth = todayISO().slice(0, 7);

  function moneyRows() {
    return (state.money || []).filter((row) => monthKey(row.date) === moneyMonth);
  }

  function moneyTotals() {
    const rows = moneyRows();
    const total = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    const perCat = MONEY_CATS.map((cat) => {
      const amount = rows
        .filter((row) => row.cat === cat.id)
        .reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
      return { cat: cat, amount: amount, share: total ? Math.round((amount / total) * 100) : 0 };
    }).filter((row) => row.amount > 0);
    return { rows: rows, total: total, perCat: perCat };
  }

  function moneyHTML() {
    const data = moneyTotals();
    const bars = data.perCat.length
      ? `<div class="lf-bars">${data.perCat
          .sort((a, b) => b.amount - a.amount)
          .map(
            (row) => `
          <div class="lf-bar-row">
            <span class="lf-bar-label">${UI.icon(row.cat.icon)} ${esc(row.cat.label)}</span>
            <span class="lf-bar-track"><span style="width:${Math.max(3, row.share)}%"></span></span>
            <span class="lf-bar-value">${esc(money(row.amount))}</span>
          </div>`
          )
          .join("")}</div>`
      : `<p class="lf-foot">لسه مفيش مصاريف مسجّلة في ${esc(monthLabel(moneyMonth))}.</p>`;

    const rows = data.rows
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map(
        (row) => `
        <li class="lf-money-row">
          <span class="lf-money-cat">${esc((MONEY_CATS.find((cat) => cat.id === row.cat) || MONEY_CATS[MONEY_CATS.length - 1]).label)}</span>
          <span class="lf-money-note">${esc(row.note || "")}<small>${esc(fmtDate(row.date))}</small></span>
          <strong class="lf-money-amount">${esc(money(row.amount))}</strong>
          <button class="icon-btn icon-btn-sm danger" type="button" data-lf-money-del="${attr(row.id)}" aria-label="حذف">${UI.icon("trash")}</button>
        </li>`
      )
      .join("");

    return sectionShell("money", {
      sub: "سجّلي اللي بتصرفيه، وشوفي المجموع والفئات في الشهر.",
      tools: `<button class="btn btn-soft btn-sm" type="button" data-lf-money-add>${UI.icon("plus")} أضيفي مصروف</button>`,
      body: `
        <div class="lf-money-head">
          <div class="lf-money-total">
            <span class="lf-money-total-label">مجموع ${esc(monthLabel(moneyMonth))}</span>
            <strong>${esc(money(data.total))}</strong>
            <small>${data.rows.length ? `${ar(data.rows.length)} مصروف مسجّل` : "مفيش مصاريف الشهر ده"}</small>
          </div>
          <div class="lf-month-nav">
            <button class="icon-btn icon-btn-sm" type="button" data-lf-month="-1" aria-label="الشهر اللي فات">${UI.icon("chevron-right")}</button>
            <span>${esc(monthLabel(moneyMonth))}</span>
            <button class="icon-btn icon-btn-sm" type="button" data-lf-month="1" aria-label="الشهر اللي جاي">${UI.icon("chevron-left")}</button>
          </div>
        </div>
        ${bars}
        ${data.rows.length ? `<ul class="lf-money-list">${rows}</ul>` : ""}
        <p class="lf-foot">الحساب ده على الجهاز بس. لو عندك ميزانية شهرية كاملة، هي في صفحة اليوم والتقويم.</p>
      `
    });
  }

  /* ---------------- تجهيز الجواز ---------------- */

  function marriagePart(id) {
    return (state.marriage.parts && state.marriage.parts[id]) || { items: [], notes: "" };
  }

  function progressOf(items) {
    const total = (items || []).length;
    const done = (items || []).filter((item) => item.done).length;
    return { total: total, done: done, percent: total ? Math.round((done / total) * 100) : 0 };
  }

  function checklistBody(partId, items, emptyText) {
    const rows = (items || [])
      .map(
        (item) => `
        <li class="lf-check ${item.done ? "is-done" : ""}">
          <button class="lf-check-box" type="button" role="checkbox" aria-checked="${item.done ? "true" : "false"}"
            data-lf-m-toggle="${attr(partId)}:${attr(item.id)}" aria-label="${item.done ? "إلغاء الإنجاز" : "تم"}">
            ${item.done ? UI.icon("check") : ""}
          </button>
          <span>${esc(item.text)}</span>
          <button class="icon-btn icon-btn-sm danger" type="button" data-lf-m-del="${attr(partId)}:${attr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
        </li>`
      )
      .join("");
    return `
      ${rows ? `<ul class="lf-checks">${rows}</ul>` : `<p class="lf-foot">${esc(emptyText || "لسه مفيش بنود.")}</p>`}
      <form class="lf-inline" data-lf-m-add="${attr(partId)}">
        <input class="input" name="text" type="text" maxlength="110" placeholder="أضيفي بند للقايمة" aria-label="بند جديد">
        <button class="btn btn-soft btn-sm" type="submit">${UI.icon("plus")} ضيفي</button>
      </form>
    `;
  }

  function partShell(id, opts) {
    return `
      <article class="lf-part" data-lf-part="${attr(id)}" id="lf-part-${attr(id)}">
        <header class="lf-part-head">
          <h3>${UI.icon(opts.icon || "list-check")} ${esc(opts.title)}</h3>
          ${opts.count ? `<span class="lf-part-count">${opts.count}</span>` : ""}
        </header>
        ${opts.intro ? `<p class="lf-part-intro">${esc(opts.intro)}</p>` : ""}
        ${opts.progress !== undefined ? `<div class="lf-bar"><span style="width:${opts.progress}%"></span></div>` : ""}
        ${opts.body || ""}
        ${opts.locked
          ? ""
          : `<label class="lf-area-note">
              <span>ملاحظاتك</span>
              <textarea class="input" rows="2" maxlength="1200" data-lf-m-notes="${attr(id)}"
                placeholder="اكتبي اللي تحبي تفتكريه هنا">${esc((state.marriage.parts[id] || {}).notes || "")}</textarea>
            </label>`}
      </article>
    `;
  }

  function stepsPartHTML() {
    const part = marriagePart("steps");
    const progress = progressOf(part.items);
    return partShell("steps", {
      icon: "list-check",
      title: "خطوات التحضير",
      intro: "قايمة بتكبري معاك: علّمي على اللي خلص، وزيدي اللي يخصك.",
      count: `${ar(progress.done)}/${ar(progress.total)}`,
      progress: progress.percent,
      body: checklistBody("steps", part.items, "لسه مفيش خطوات.")
    });
  }

  function questionsPartHTML() {
    const part = marriagePart("questions");
    const groups = (MARRIAGE_DATA.questions || [])
      .map(
        (group) => `
        <div class="lf-qgroup">
          <h4>${esc(group.title)}</h4>
          <ul class="lf-qlist">
            ${(group.items || []).map((text) => `<li>${esc(text)}</li>`).join("")}
          </ul>
        </div>`
      )
      .join("");
    const own = (part.items || []).length
      ? `<div class="lf-qgroup">
          <h4>أسئلتي أنا</h4>
          <ul class="lf-checks">
            ${(part.items || [])
              .map(
                (item) => `
              <li class="lf-check">
                <span>${esc(item.text)}</span>
                <button class="icon-btn icon-btn-sm danger" type="button" data-lf-m-del="questions:${attr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
              </li>`
              )
              .join("")}
          </ul>
        </div>`
      : "";
    return partShell("questions", {
      icon: "quote",
      title: "أسئلة قبل الارتباط",
      intro: "أسئلة تتكلموا فيها قبل أي التزام. مش لازم إجابات مثالية، المهم الصدق.",
      body: `${groups}${own}
        <form class="lf-inline" data-lf-m-add="questions">
          <input class="input" name="text" type="text" maxlength="140" placeholder="أضيفي سؤال يخصك" aria-label="سؤال جديد">
          <button class="btn btn-soft btn-sm" type="submit">${UI.icon("plus")} ضيفي</button>
        </form>`
    });
  }

  function rightsPartHTML() {
    return partShell("rights", {
      icon: "shield",
      title: "حقوق وواجبات",
      intro: "أساسيات الاتفاق بين اتنين بالغين: احترام، وضوح، وحدود.",
      body: `<div class="lf-entries">
        ${(MARRIAGE_DATA.rights || [])
          .map(
            (entry) => `<div class="lf-entry"><h4>${esc(entry.title)}</h4><p>${esc(entry.text)}</p></div>`
          )
          .join("")}
      </div>`
    });
  }

  function budgetPartHTML() {
    const part = marriagePart("budget");
    const items = part.items || [];
    let estimateTotal = 0;
    let actualTotal = 0;
    const rows = items
      .map((row) => {
        const estimate = Number(row.estimate) || 0;
        const actual = Number(row.actual) || 0;
        estimateTotal += estimate;
        actualTotal += actual;
        const diff = actual && estimate ? actual - estimate : 0;
        return `
        <tr>
          <th scope="row">${esc(row.label)}</th>
          <td><input class="input lf-budget-input" type="number" inputmode="decimal" min="0" step="50"
            value="${attr(row.estimate === 0 || row.estimate ? row.estimate : "")}"
            data-lf-budget="${attr(row.id)}:estimate" aria-label="المتوقع ${attr(row.label)}"></td>
          <td><input class="input lf-budget-input" type="number" inputmode="decimal" min="0" step="50"
            value="${attr(row.actual === 0 || row.actual ? row.actual : "")}"
            data-lf-budget="${attr(row.id)}:actual" aria-label="الفعلية ${attr(row.label)}"></td>
          <td class="lf-budget-diff ${diff > 0 ? "is-over" : ""}">${diff ? `<bdi dir="ltr">${esc((diff > 0 ? "+" : "−") + UI.formatNumber(Math.abs(Math.round(diff))))}</bdi>` : "—"}</td>
        </tr>`;
      })
      .join("");
    return partShell("budget", {
      icon: "wallet",
      title: "ميزانية الفرح والبيت",
      intro: "اكتبي المتوقع والفعلية لكل بند، والمجموع بيتحسب لوحده.",
      body: `
        <div class="lf-budget-wrap">
          <table class="lf-budget">
            <thead>
              <tr><th>البند</th><th>متوقع</th><th>فعلي</th><th>الفرق</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <div class="lf-budget-total">
          <span>المجموع المتوقع: <strong>${esc(money(estimateTotal))}</strong></span>
          <span>المجموع الفعلي: <strong>${esc(money(actualTotal))}</strong></span>
          <span>الباقي: <strong>${esc(money(estimateTotal - actualTotal))}</strong></span>
        </div>
        <p class="lf-foot">الأرقام على جهازك بس. سيبي بند «احتياطي للطوارئ» لو ينفع.</p>
      `
    });
  }

  function marriedPartHTML() {
    const unlocked = Boolean(state.marriage.marriedUnlocked);
    const entries = MARRIAGE_DATA.married || [];
    if (!unlocked) {
      return partShell("married", {
        icon: "heart",
        title: "الحياة الزوجية",
        intro: "قسم مقفول. معلومة صحية وزوجية مكتوبة بهدوء، تفتحيها لما تحبي، لوحدك.",
        locked: true,
        body: `
          <div class="lf-locked">
            <p>جواه كلام صريح عن ليلة الفرح، والجسم، والوجع، والنظافة، والموافقة، وإمتى تشوفي دكتورة. مفيش أي وصف جنسي ولا صور — معلومة بس.</p>
            <button class="btn btn-soft btn-sm" type="button" data-lf-m-unlock>${UI.icon("lock")} افتحي القسم</button>
          </div>`
      });
    }
    const groups = [];
    entries.forEach((entry) => {
      const name = entry.group || "معلومات";
      let bucket = groups.find((item) => item.name === name);
      if (!bucket) {
        bucket = { name: name, items: [] };
        groups.push(bucket);
      }
      bucket.items.push(entry);
    });
    return partShell("married", {
      icon: "heart",
      title: "الحياة الزوجية",
      intro: "معلومة صريحة وهادية. اقرأيها براحتك، وسيبي أي جزء مش دلوقتي.",
      locked: true,
      body: `
        <div class="lf-entries">
          ${groups
            .map(
              (group) => `
            <h5 class="lf-entry-group">${esc(group.name)}</h5>
            ${group.items
              .map(
                (entry) => `<div class="lf-entry"><h4>${esc(entry.title)}</h4><p>${esc(entry.text)}</p></div>`
              )
              .join("")}`
            )
            .join("")}
        </div>
        ${MARRIAGE_DATA.anatomy
          ? `<div class="lf-anatomy">
              <span class="lf-anatomy-label">${UI.icon("book")} ${esc(MARRIAGE_DATA.anatomy.label)}</span>
              <p>${esc(MARRIAGE_DATA.anatomy.note)}</p>
              <a class="btn btn-soft btn-sm" href="${attr(MARRIAGE_DATA.anatomy.url)}" target="_blank" rel="noopener">${UI.icon("external")} افتحي الشرح</a>
            </div>`
          : ""}
        <div class="lf-source-block">
          <span class="lf-source-title">${UI.icon("file-text")} المصادر (كلها صفحات طبية حقيقية)</span>
          <ul class="lf-source-list">
            ${(MARRIAGE_DATA.sources || [])
              .map(
                (source) =>
                  `<li><a href="${attr(source.url)}" target="_blank" rel="noopener">${esc(source.label)}</a></li>`
              )
              .join("")}
          </ul>
        </div>
        <button class="btn btn-ghost btn-sm" type="button" data-lf-m-lock>${UI.icon("lock")} اقفلي القسم تاني</button>
      `
    });
  }

  function marriageHTML() {
    const steps = marriagePart("steps");
    const progress = progressOf(steps.items);
    return sectionShell("marriage", {
      sub: "كل حاجة عن الجواز في مكان واحد: خطوات، أسئلة، حقوق، ميزانية، أساسيات، ورقيات.",
      tools: "",
      body: `
        <p class="lf-foot">${progress.total ? `${ar(progress.done)} من ${ar(progress.total)} خطوة خلصت` : "لسه مفيش خطوات"} • كل حاجة محفوظة على جهازك.</p>
        <div class="lf-parts">
          ${stepsPartHTML()}
          ${questionsPartHTML()}
          ${rightsPartHTML()}
          ${budgetPartHTML()}
          ${partShell("bride", {
            icon: "jewel",
            title: "أساسيات العروسة",
            intro: "قايمة صغيرة تتأكد إنك مش ناسية حاجة.",
            count: `${ar(progressOf(marriagePart("bride").items).done)}/${ar(progressOf(marriagePart("bride").items).total)}`,
            progress: progressOf(marriagePart("bride").items).percent,
            body: checklistBody("bride", marriagePart("bride").items, "لسه مفيش بنود.")
          })}
          ${partShell("home", {
            icon: "home",
            title: "تجهيز البيت",
            intro: "أساسيات البيت من أول يوم، بالغرف.",
            count: `${ar(progressOf(marriagePart("home").items).done)}/${ar(progressOf(marriagePart("home").items).total)}`,
            progress: progressOf(marriagePart("home").items).percent,
            body: checklistBody("home", marriagePart("home").items, "لسه مفيش بنود.")
          })}
          ${partShell("papers", {
            icon: "file-text",
            title: "الورقيات والإجراءات",
            intro: "الأوراق المطلوبة في بلدك ممكن تختلف — دي قايمة تبدأي بيها.",
            count: `${ar(progressOf(marriagePart("papers").items).done)}/${ar(progressOf(marriagePart("papers").items).total)}`,
            progress: progressOf(marriagePart("papers").items).percent,
            body: checklistBody("papers", marriagePart("papers").items, "لسه مفيش بنود.")
          })}
          ${marriedPartHTML()}
        </div>
      `
    });
  }

  /* ---------------- نواياي ---------------- */

  function niyyahHTML() {
    const items = (state.niyyah || []).slice().sort(byNewest);
    const open = items.filter((item) => !item.done).length;
    const body = items.length
      ? `<div class="lf-grid lf-grid-wide">${items
          .map((item) => {
            const revisits = Array.isArray(item.revisits) ? item.revisits : [];
            return `
          <article class="lf-item lf-niyyah ${item.done ? "is-done" : ""}">
            <div class="lf-item-body">
              <h3>${esc(item.text)}</h3>
              ${item.why ? `<p class="lf-item-note">${esc(item.why)}</p>` : ""}
              <p class="lf-item-meta">
                ${item.createdAt ? `اتكتبت ${esc(UI.relativeDay(item.createdAt))}` : ""}
                ${revisits.length ? ` • رجعتِ لها ${ar(revisits.length)} مرة، آخرها ${esc(UI.relativeDay(revisits[revisits.length - 1]))}` : " • لسه ما رجعتيش لها"}
              </p>
              <div class="lf-item-actions">
                <button class="btn btn-soft btn-sm" type="button" data-lf-niyyah-revisit="${attr(item.id)}">${UI.icon("rotate")} رجعت لها النهاردة</button>
                <button class="btn btn-ghost btn-sm" type="button" data-lf-niyyah-done="${attr(item.id)}">${UI.icon("check")} ${item.done ? "أرجعها مفتوحة" : "خلصتها"}</button>
                <button class="btn btn-ghost btn-sm" type="button" data-lf-edit="niyyah:${attr(item.id)}">${UI.icon("edit")} تعديل</button>
                <button class="icon-btn icon-btn-sm danger" type="button" data-lf-del="niyyah:${attr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
              </div>
            </div>
          </article>`;
          })
          .join("")}</div>`
      : UI.emptyState({
          icon: "target",
          title: "لسه مفيش نية مكتوبة",
          text: "اكتبي نية واحدة صغيرة، وارجعي لها كل فترة تشوفي هي فين."
        });

    return sectionShell("niyyah", {
      sub: "نية بتكتبيها، وبترجعي لها، وبتشوفي هي كبرت إزاي.",
      tools: `<button class="btn btn-soft btn-sm" type="button" data-lf-add="niyyah">${UI.icon("plus")} نية جديدة</button>`,
      body: `${body}<p class="lf-foot">${items.length ? `${ar(open)} نية مفتوحة من ${ar(items.length)}` : ""}</p>`
    });
  }

  /* ---------------- قراءاتي ---------------- */

  function readingHTML() {
    const items = state.reading || [];
    const groups = READING_STATUS.map((status) => ({
      status: status,
      rows: items.filter((item) => (item.status || "want") === status.id).slice().sort(byNewest)
    }));
    const body = items.length
      ? groups
          .filter((group) => group.rows.length)
          .map(
            (group) => `
          <div class="lf-read-group">
            <h3 class="lf-read-title">${UI.icon(group.status.icon)} ${esc(group.status.label)}
              <span class="lf-read-count">${ar(group.rows.length)}</span>
            </h3>
            <ul class="lf-read-list">
              ${group.rows
                .map(
                  (item) => `
                <li class="lf-read-row">
                  <span class="lf-read-copy">
                    <strong>${esc(item.title)}</strong>
                    <small>${esc(item.author || "")}${item.note ? ` — ${esc(item.note)}` : ""}</small>
                  </span>
                  <span class="lf-read-move">
                    ${READING_STATUS.filter((status) => status.id !== group.status.id)
                      .map(
                        (status) =>
                          `<button class="btn btn-ghost btn-sm" type="button" data-lf-read="${attr(item.id)}:${status.id}">${esc(status.label)}</button>`
                      )
                      .join("")}
                    <button class="icon-btn icon-btn-sm danger" type="button" data-lf-read-del="${attr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
                  </span>
                </li>`
                )
                .join("")}
            </ul>
          </div>`
          )
          .join("")
      : UI.emptyState({
          icon: "book",
          title: "لسه مفيش كتب في قايمتك",
          text: "ضيفي اللي بتقرأيه دلوقتي، واللي نفسك تقرأيه بعدين."
        });

    return sectionShell("reading", {
      sub: "اللي بتقرأيه، واللي نفسك فيه، واللي خلصتيه.",
      tools: `<span class="lf-tools">
        <button class="btn btn-ghost btn-sm" type="button" data-lf-read-import>${UI.icon("download")} من قايمة الروايات</button>
        <button class="btn btn-soft btn-sm" type="button" data-lf-add="reading">${UI.icon("plus")} كتاب</button>
      </span>`,
      body: `${body}
        <p class="lf-foot">قايمة الروايات الكاملة في <a href="#/novels">صفحة روايات</a>.</p>`
    });
  }

  /* ---------------- تركيب الصفحة ---------------- */

  function sectionShell(id, opts) {
    const meta = blockMeta(id);
    return `
      <section class="lf-sec reveal" id="lf-${attr(id)}" aria-labelledby="lf-${attr(id)}-title">
        <header class="lf-sec-head">
          <span class="lf-sec-icon">${UI.icon(meta.icon)}</span>
          <div class="lf-sec-copy">
            <h2 id="lf-${attr(id)}-title">${esc(label(id, meta.label))}</h2>
            ${opts.sub ? `<p>${esc(opts.sub)}</p>` : ""}
          </div>
          <div class="lf-sec-tools">${opts.tools || ""}</div>
        </header>
        <div class="lf-sec-body">${opts.body || ""}</div>
      </section>
    `;
  }

  function renderSection(id) {
    if (id === "outfits" || id === "makeup" || id === "memories" || id === "dresses") return collectionHTML(id);
    if (id === "videos") return videosHTML();
    if (id === "bg") return bgHTML();
    if (id === "alarm") return alarmHTML();
    if (id === "money") return moneyHTML();
    if (id === "marriage") return marriageHTML();
    if (id === "niyyah") return niyyahHTML();
    if (id === "reading") return readingHTML();
    return "";
  }

  function render() {
    load();
    const shown = (state.prefs.order || []).filter((id) => visible(id));
    return `
      <div class="page page-width lf-page">
        <section class="lf-hero reveal">
          <span class="lf-hero-glow" aria-hidden="true"></span>
          <span class="eyebrow eyebrow-teal">مساحتك اللي بتكبر معاك</span>
          <h1>حياتي<span>.</span></h1>
          <p>إطلالاتك، مكياجك، تجهيزك، مصاريفك، ذكرياتك، نواياك، وقراءاتك — كلها في مكان واحد، ومحفوظة على جهازك بس.</p>
          <button class="lf-customize" type="button" data-lf-customize>${UI.icon("sliders")} تخصيص الأقسام</button>
        </section>

        ${shown.length > 1 ? `<nav class="lf-jump" aria-label="تنقل سريع بين الأقسام">
          ${shown
            .map((id) => {
              const meta = blockMeta(id);
              return `<button class="lf-jump-chip" type="button" data-lf-jump="${attr(id)}">${UI.icon(meta.icon)} ${esc(label(id, meta.label))}</button>`;
            })
            .join("")}
        </nav>` : ""}

        ${shown.length ? shown.map(renderSection).join("") : `<p class="lf-foot">كل الأقسام مخفية. دوسي «تخصيص الأقسام» واختاري اللي يظهر.</p>`}

        <p class="lf-foot lf-page-foot">
          الصور والنصوص هنا بتتحفظ على جهازك، ومش بتترفع لأي مكان، ومش بتظهر في أي بناء منشور.
        </p>
      </div>
    `;
  }

  /* ---------------- نماذج الإضافة والتعديل ---------------- */

  function fieldHTML(field, value) {
    const common = `name="${attr(field.name)}" id="lf-field-${attr(field.name)}"`;
    if (field.type === "textarea") {
      return `<label class="field">
        <span>${esc(field.label)}</span>
        <textarea class="input" ${common} rows="3" maxlength="900" placeholder="${attr(field.placeholder || "")}">${esc(value || "")}</textarea>
      </label>`;
    }
    if (field.type === "date") {
      return `<label class="field">
        <span>${esc(field.label)}</span>
        <input class="input" ${common} type="date" value="${attr(value || "")}">
      </label>`;
    }
    if (field.type === "number") {
      return `<label class="field">
        <span>${esc(field.label)}</span>
        <input class="input" ${common} type="number" inputmode="decimal" min="0" step="0.5" value="${attr(value || "")}" placeholder="${attr(field.placeholder || "")}">
      </label>`;
    }
    if (field.type === "select") {
      return `<label class="field">
        <span>${esc(field.label)}</span>
        <select class="input" ${common}>
          ${(field.options || [])
            .map(
              (option) =>
                `<option value="${attr(option.id)}" ${String(value) === String(option.id) ? "selected" : ""}>${esc(option.label)}</option>`
            )
            .join("")}
        </select>
      </label>`;
    }
    if (field.type === "photo") {
      return `<label class="field lf-file-field">
        <span>${esc(field.label)}</span>
        <input class="input lf-file" ${common} type="file" accept="image/*">
        <small>الصورة بتتحفظ على جهازك بس، ومش بتترفع لأي مكان.</small>
      </label>`;
    }
    return `<label class="field">
      <span>${esc(field.label)}</span>
      <input class="input" ${common} type="text" maxlength="${field.maxlength || 120}" value="${attr(value || "")}" placeholder="${attr(field.placeholder || "")}" ${field.required ? "required" : ""}>
    </label>`;
  }

  function repaint() {
    const root = document.getElementById("view-root");
    if (!root) return;
    const page = root.querySelector(".lf-page");
    if (!page) return;
    const holder = document.createElement("div");
    holder.innerHTML = render();
    const fresh = holder.firstElementChild;
    releasePhotos();
    page.replaceWith(fresh);
    UI.setupReveal(fresh);
    hydratePhotos(fresh);
  }

  function openItemForm(kind, itemId) {
    const cfg = PHOTO_KINDS[kind];
    if (!cfg) return;
    const list = state[kind] || [];
    const item = itemId ? list.find((row) => row.id === itemId) : null;
    const fields = cfg.fields
      .map((field) => fieldHTML(field, item ? item[field.name] : field.type === "date" ? "" : ""))
      .join("");
    UI.openModal({
      eyebrow: cfg.title,
      title: item ? "تعديل" : cfg.addLabel,
      size: "narrow",
      body: `
        <form class="lf-form" data-lf-form="${attr(kind)}" data-lf-form-id="${attr(itemId || "")}">
          ${fields}
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-lf-form]");
        if (!form) return;
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const values = {};
          cfg.fields.forEach((field) => {
            if (field.type === "photo") return;
            const el = form.elements[field.name];
            values[field.name] = el ? String(el.value || "").trim() : "";
          });
          const missing = cfg.fields.filter((field) => field.required && field.type !== "photo" && !values[field.name]);
          if (missing.length) {
            UI.toast(`اكتبي ${missing[0].label} الأول.`, "warning");
            return;
          }
          const fileInput = form.querySelector('input[type="file"]');
          const file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

          const submit = form.querySelector('button[type="submit"]');
          if (submit) submit.disabled = true;

          let photoId = item && item.photoId ? item.photoId : "";
          if (file) {
            try {
              photoId = (await storePhoto(kind, file, values.title)) || photoId;
            } catch (error) {
              UI.toast("تعذّر حفظ الصورة على الجهاز.", "warning");
            }
          }

          const record = Object.assign({}, item || {}, values, {
            id: item ? item.id : uid(kind.slice(0, 2)),
            photoId: photoId,
            updatedAt: new Date().toISOString()
          });
          if (!record.createdAt) record.createdAt = record.updatedAt;

          if (item) {
            const index = list.findIndex((row) => row.id === item.id);
            if (index >= 0) list[index] = record;
          } else {
            list.push(record);
          }
          state[kind] = list;
          save();
          dialog.close();
          repaint();
          UI.toast(item ? "اتحفظ التعديل." : "اتحفظت على جهازك.", "success");
        });
      }
    });
  }

  function openMoneyForm() {
    UI.openModal({
      eyebrow: "مصاريفي",
      title: "مصروف جديد",
      size: "narrow",
      body: `
        <form class="lf-form" data-lf-money-form>
          <label class="field">
            <span>المبلغ</span>
            <input class="input" name="amount" type="number" inputmode="decimal" min="0" step="0.5" required placeholder="مثلاً: 120">
          </label>
          <label class="field">
            <span>الفئة</span>
            <select class="input" name="cat">
              ${MONEY_CATS.map((cat) => `<option value="${attr(cat.id)}">${esc(cat.label)}</option>`).join("")}
            </select>
          </label>
          <label class="field">
            <span>التاريخ</span>
            <input class="input" name="date" type="date" value="${attr(todayISO())}">
          </label>
          <label class="field">
            <span>ملاحظة (اختياري)</span>
            <input class="input" name="note" type="text" maxlength="80" placeholder="مثلاً: مواصلات الأسبوع">
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-lf-money-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const amount = Number(String(form.elements.amount.value || "").replace(",", "."));
          if (!amount || amount <= 0) {
            UI.toast("اكتبي مبلغ أكبر من صفر.", "warning");
            return;
          }
          const date = form.elements.date.value || todayISO();
          state.money.push({
            id: uid("mo"),
            amount: amount,
            cat: form.elements.cat.value || "other",
            date: date,
            note: String(form.elements.note.value || "").trim(),
            createdAt: new Date().toISOString()
          });
          moneyMonth = monthKey(date);
          save();
          dialog.close();
          repaint();
          UI.toast("اتسجل المصروف.", "success");
        });
      }
    });
  }

  function openNiyyahForm(itemId) {
    const item = itemId ? (state.niyyah || []).find((row) => row.id === itemId) : null;
    UI.openModal({
      eyebrow: "نواياي",
      title: item ? "تعديل النية" : "نية جديدة",
      size: "narrow",
      body: `
        <form class="lf-form" data-lf-niyyah-form data-id="${attr(itemId || "")}">
          <label class="field">
            <span>النية</span>
            <input class="input" name="text" type="text" maxlength="140" required
              value="${attr(item ? item.text : "")}" placeholder="مثلاً: أذاكر نص ساعة كل يوم">
          </label>
          <label class="field">
            <span>ليه النية دي مهمة؟ (اختياري)</span>
            <textarea class="input" name="why" rows="3" maxlength="500" placeholder="سطرين يفتكروك السبب">${esc(item ? item.why || "" : "")}</textarea>
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-lf-niyyah-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const text = String(form.elements.text.value || "").trim();
          if (!text) {
            UI.toast("اكتبي النية الأول.", "warning");
            return;
          }
          const why = String(form.elements.why.value || "").trim();
          if (item) {
            item.text = text;
            item.why = why;
            item.updatedAt = new Date().toISOString();
          } else {
            state.niyyah.push({
              id: uid("ny"),
              text: text,
              why: why,
              done: false,
              revisits: [],
              createdAt: new Date().toISOString()
            });
          }
          save();
          dialog.close();
          repaint();
          UI.toast(item ? "اتحفظ التعديل." : "اتحفظت النية.", "success");
        });
      }
    });
  }

  function openReadingForm() {
    UI.openModal({
      eyebrow: "قراءاتي",
      title: "كتاب جديد",
      size: "narrow",
      body: `
        <form class="lf-form" data-lf-read-form>
          <label class="field">
            <span>الاسم</span>
            <input class="input" name="title" type="text" maxlength="120" required placeholder="اسم الكتاب">
          </label>
          <label class="field">
            <span>المؤلف (اختياري)</span>
            <input class="input" name="author" type="text" maxlength="80" placeholder="اسم المؤلف">
          </label>
          <label class="field">
            <span>الحالة</span>
            <select class="input" name="status">
              ${READING_STATUS.map((status) => `<option value="${attr(status.id)}">${esc(status.label)}</option>`).join("")}
            </select>
          </label>
          <label class="field">
            <span>ملاحظة (اختياري)</span>
            <input class="input" name="note" type="text" maxlength="120" placeholder="مثلاً: بدأت فيها الأسبوع ده">
          </label>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-lf-read-form]");
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const title = String(form.elements.title.value || "").trim();
          if (!title) {
            UI.toast("اكتبي اسم الكتاب.", "warning");
            return;
          }
          state.reading.push({
            id: uid("rd"),
            title: title,
            author: String(form.elements.author.value || "").trim(),
            status: form.elements.status.value || "want",
            note: String(form.elements.note.value || "").trim(),
            createdAt: new Date().toISOString()
          });
          save();
          dialog.close();
          repaint();
          UI.toast("اتضاف للقايمة.", "success");
        });
      }
    });
  }

  async function importFromNovels() {
    try {
      if (!window.MarsaPages || !window.MarsaPages.novels) {
        await UI.loadScript("js/novels.js?v=3.0.0");
      }
    } catch (error) {
      UI.toast("مش قادر أفتح قايمة الروايات دلوقتي.", "warning");
      return;
    }
    const books = (window.MarsaPages && window.MarsaPages.novels && window.MarsaPages.novels.books) || [];
    let saved = [];
    try {
      const raw = JSON.parse(window.localStorage.getItem("marsa_reading_list_v1") || "[]");
      saved = Array.isArray(raw) ? raw.filter((row) => typeof row === "string") : [];
    } catch (error) {
      saved = [];
    }
    if (!saved.length) {
      UI.toast("قايمة الروايات لسه فاضية.", "warning");
      return;
    }
    const known = new Set((state.reading || []).map((row) => String(row.title || "").trim()));
    let added = 0;
    saved.forEach((id) => {
      const book = books.find((row) => row.id === id);
      if (!book) return;
      if (known.has(book.title)) return;
      known.add(book.title);
      state.reading.push({
        id: uid("rd"),
        title: book.title,
        author: book.author || "",
        status: "want",
        note: "",
        createdAt: new Date().toISOString()
      });
      added += 1;
    });
    if (!added) {
      UI.toast("كل الكتب اللي في قايمة الروايات موجودة عندك خلاص.");
      return;
    }
    save();
    repaint();
    UI.toast(`اتضاف ${ar(added)} كتاب من قايمة الروايات.`, "success");
  }

  /* ---------------- مساعدة الصور (Gemini) ---------------- */

  /* الصورة بتتبعت لمزوّد الخدمة (Gemini) في الطلب ده بس، وبترجع على الجهاز.
     مفيش نسخة منها بتتحفظ عند أي حد، ومفيش رفع لأي مكان تاني. */

  const VISION = {
    ready: false,
    note: "مساعدة الصور شغالة لما يكون في مفتاح Gemini محفوظ في إعدادات المساعد"
  };

  function defaultQuestion(kind) {
    if (kind === "makeup") {
      return "شوفي لوك المكياج ده وقوليلي رأيِك: مناسب لإيه، وإيه اللي ممكن يبقى أحسن؟ اتكلمي بصراحة وبلطف.";
    }
    return "شوفي اللوك ده وقوليلي رأيِك: يناسب المناسبة؟ وإيه اللي ممكن يخليه أحسن؟ اتكلمي بصراحة وبلطف.";
  }

  async function ensureChat() {
    if (window.MarsaChat) return window.MarsaChat;
    try {
      await UI.loadScript("js/ai-chat.js?v=3.0.0");
    } catch (error) {
      return null;
    }
    return window.MarsaChat || null;
  }

  async function photoPayload(item) {
    if (!DB || !item || !item.photoId) return null;
    try {
      const blob = await DB.blobOf(item.photoId);
      if (!blob) return null;
      const data = await DB.blobToBase64(blob);
      if (!data) return null;
      return { mime: blob.type || "image/jpeg", data: data };
    } catch (error) {
      return null;
    }
  }

  async function requestImageAdvice(options) {
    /* مقفول: مفيش أي مسار يبعت صورة من جهازها لأي مكان. */
    return { ok: false, reason: "disabled", text: "الميزة دي مقفولة في النسخة المنشورة." };
    // eslint-disable-next-line no-unreachable
    const opts = options || {};
    const kind = opts.kind === "makeup" ? "makeup" : "outfits";
    const item = (state[kind] || []).find((row) => row.id === opts.itemId);
    if (!item) return { ok: false, reason: "item-not-found", text: "" };
    const chat = await ensureChat();
    if (!chat) return { ok: false, reason: "chat-unavailable", text: "تعذّر تحميل المساعد. جرّبي تاني." };
    chat.reloadConfig();
    if (!chat.configured()) {
      return { ok: false, reason: "no-key", text: "محتاجة مفتاح Gemini في إعدادات المساعد الأول." };
    }
    const image = await photoPayload(item);
    if (!image) return { ok: false, reason: "no-image", text: "مفيش صورة محفوظة للعنصر ده." };
    const question = String(opts.question || "").trim() || defaultQuestion(kind);
    const result = await chat.askAboutImage({ question: question, image: image });
    if (result.ok) {
      item.advice = { text: result.text, question: question, at: new Date().toISOString() };
      item.updatedAt = new Date().toISOString();
      save();
    }
    return result;
  }

  function openAdvice(kind, itemId) {
    const item = (state[kind] || []).find((row) => row.id === itemId);
    if (!item) return;
    const hasPhoto = Boolean(item.photoId);
    UI.openModal({
      eyebrow: "رأي المساعد في الصورة",
      title: esc(item.title || "رأي في الصورة"),
      size: "narrow",
      body: hasPhoto
        ? `
        <p class="soft-note">الصورة هتتبعت لجوجل (Gemini) مع سؤالك، في الطلب ده بس. مش بتتخزن عندهم ومش بتترفع لأي مكان تاني، والمفتاح والرد محفوظين على جهازك.</p>
        <p class="soft-note lf-advice-caveat">جوجل بتقول إن المحتوى على الخطة المجانية ممكن تستخدمه لتحسين خدماتها.</p>
        <label class="field">
          <span>سؤالك</span>
          <textarea class="input" rows="3" maxlength="400" data-lf-advice-question>${esc(defaultQuestion(kind))}</textarea>
        </label>
        <div class="lf-advice-result" data-lf-advice-result hidden></div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-lf-advice-ask>${UI.icon("sparkles")} اسألي المساعد</button>
          <button class="btn btn-ghost" type="button" data-close-modal>إغلاق</button>
        </div>
      `
        : `
        <p class="soft-note">${esc(item.title || "العنصر ده")} لسه من غير صورة. ضيفي صورة الأول، وبعدها المساعد يقدر يبص عليها.</p>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-close-modal>تمام</button>
        </div>
      `,
      onMount(body, dialog) {
        const ask = body.querySelector("[data-lf-advice-ask]");
        if (!ask) return;
        const out = body.querySelector("[data-lf-advice-result]");
        const field = body.querySelector("[data-lf-advice-question]");
        ask.addEventListener("click", async () => {
          ask.disabled = true;
          const original = ask.innerHTML;
          ask.innerHTML = "بنسأل…";
          if (out) {
            out.hidden = false;
            out.textContent = "بنبعت الصورة والسؤال…";
          }
          const result = await requestImageAdvice({
            kind: kind,
            itemId: item.id,
            question: field ? field.value : ""
          });
          ask.disabled = false;
          ask.innerHTML = original;
          if (out) {
            out.hidden = false;
            out.textContent = result.text || "حصلت مشكلة.";
            out.classList.toggle("is-error", !result.ok);
          }
          if (result.ok) {
            UI.toast("اتحفظ الرد على جهازك.", "success");
            repaint();
          }
        });
      }
    });
  }

  /* ---------------- فيديوهاتي ---------------- */

  const VIDEO_SECTION = "life-videos";

  function videosHTML() {
    const items = (state.videos || []).slice().sort(byNewest);
    const body = items.length
      ? `<div class="lf-grid">${items
          .map(
            (item) => `
          <article class="lf-item">
            <div class="lf-video-thumb" data-lf-video-open="${attr(item.id)}">
              <span class="lf-video-play">${UI.icon("play")}</span>
            </div>
            <div class="lf-item-body">
              <h3>${esc(item.title || "فيديو")}</h3>
              ${item.note ? `<p class="lf-item-note">${esc(item.note)}</p>` : ""}
              <div class="lf-item-actions">
                <button class="btn btn-soft btn-sm" type="button" data-lf-video-open="${attr(item.id)}">${UI.icon("play")} شغّليه</button>
                <button class="icon-btn icon-btn-sm danger" type="button" data-lf-video-del="${attr(item.id)}" aria-label="حذف">${UI.icon("trash")}</button>
              </div>
            </div>
          </article>`
          )
          .join("")}</div>`
      : UI.emptyState({
          icon: "film",
          title: "لسه مفيش فيديو",
          text: "ضيفي فيديو من جهازك، وهيتحفظ على تليفونك بس ويتشاف جوه التطبيق."
        });

    return sectionShell("videos", {
      sub: "فيديوهاتك محفوظة على جهازك بس — مش بتترفع لأي مكان.",
      tools: `<label class="btn btn-soft btn-sm lf-upload-btn">
        ${UI.icon("plus")} ضيفي فيديو
        <input type="file" accept="video/*" data-lf-video-input hidden>
      </label>`,
      body: `${body}<p class="lf-foot">${items.length ? `${ar(items.length)} فيديو محفوظ` : ""} • الفيديوهات بتتحفظ على الجهاز بس.</p>`
    });
  }

  async function addVideoFile(file) {
    if (!DB || !file) return null;
    const maxMb = 220;
    if (file.size > maxMb * 1024 * 1024) {
      UI.toast(`الفيديو أكبر من ${maxMb} ميجا. جرّبي فيديو أصغر.`, "warning");
      return null;
    }
    const record = await DB.add(
      { section: VIDEO_SECTION, title: file.name || "فيديو", hasFile: true, mime: file.type || "video/mp4", size: file.size || 0 },
      file
    );
    if (!state.videos) state.videos = [];
    state.videos.push({
      id: uid("vd"),
      title: String(file.name || "فيديو").replace(/\.[a-z0-9]+$/i, "").slice(0, 80),
      note: "",
      videoId: record.id,
      createdAt: new Date().toISOString()
    });
    save();
    repaint();
    return record.id;
  }

  async function openVideo(itemId) {
    const item = (state.videos || []).find((row) => row.id === itemId);
    if (!item || !DB) return;
    let url = null;
    try {
      const blob = await DB.blobOf(item.videoId);
      if (blob) url = URL.createObjectURL(blob);
    } catch (error) {
      url = null;
    }
    UI.openModal({
      eyebrow: "فيديوهاتي",
      title: item.title || "فيديو",
      body: url
        ? `<video class="lf-video" src="${attr(url)}" controls playsinline preload="metadata"></video>
           <p class="lf-foot">الفيديو ده على جهازك بس.</p>`
        : `<p class="soft-note">مش لاقي الفيديو على الجهاز. ممكن يكون اتمسح من مساحة المتصفح.</p>`,
      onClose() {
        if (url) URL.revokeObjectURL(url);
      }
    });
  }

  /* ---------------- خلفية التطبيق ---------------- */

  function bgHTML() {
    const api = window.MarsaBackground;
    const has = api && api.has();
    const state2 = api ? api.read() : {};
    return sectionShell("bg", {
      sub: "اختاري صورة من جهازك تبقى خلفية التطبيق. بتتحفظ على جهازك بس.",
      tools: `<span class="lf-tools">
        <label class="btn btn-soft btn-sm lf-upload-btn">
          ${UI.icon("image")} ${has ? "غيّري الصورة" : "اختاري صورة"}
          <input type="file" accept="image/*" data-lf-bg-input hidden>
        </label>
        ${has ? `<button class="btn btn-ghost btn-sm" type="button" data-lf-bg-clear>${UI.icon("trash")} شيلها</button>` : ""}
      </span>`,
      body: `
        <div class="lf-bg-preview ${has ? "has-image" : ""}">
          ${has ? "" : `<span class="lf-bg-empty">${UI.icon("image")} لسه مفيش صورة مختارة</span>`}
        </div>
        ${
          has
            ? `<label class="field lf-bg-opacity">
                <span>قوة ظهور الصورة: <strong data-lf-bg-value>${ar(Math.round((Number(state2.opacity) || 0.28) * 100))}%</strong></span>
                <input class="input lf-range" type="range" min="8" max="75" step="1" value="${attr(Math.round((Number(state2.opacity) || 0.28) * 100))}" data-lf-bg-opacity>
              </label>`
            : ""
        }
        <p class="lf-foot">الصورة بتتحفظ في مساحة التطبيق على جهازك، ومش بتترفع لأي مكان، ومش بتظهر في أي بناء أو نسخة احتياطية على النت.</p>
      `
    });
  }

  /* ---------------- منبهي ---------------- */

  function alarmHTML() {
    const api = window.MarsaAlarm;
    const list = api ? api.load() : [];
    const permission = api ? api.permission() : "unsupported";
    const permissionCopy =
      permission === "granted"
        ? "الإشعارات مسموحة."
        : permission === "denied"
        ? "الإشعارات مرفوضة من إعدادات المتصفح — المنبه هيرن جوه التطبيق بس."
        : permission === "unsupported"
        ? "المتصفح ده مش بيدعم الإشعارات."
        : "محتاجة إذن الإشعارات عشان المنبه ينبّهك وانتِ بره التطبيق.";

    const rows = list.length
      ? `<ul class="lf-alarm-list">${list
          .map(
            (alarm) => `
          <li class="lf-alarm-row ${alarm.enabled ? "" : "is-off"}">
            <span class="lf-alarm-time">${esc(alarm.time || "--:--")}</span>
            <span class="lf-alarm-copy">
              <strong>${esc(alarm.label || "منبه")}</strong>
              <small>${alarm.days && alarm.days.length ? alarm.days.map((day) => esc((api.DAYS.find((row) => row.id === day) || {}).label || "")).join(" • ") : "كل يوم"}</small>
            </span>
            <span class="lf-alarm-actions">
              <button class="btn btn-ghost btn-sm" type="button" data-lf-alarm-toggle="${attr(alarm.id)}">${alarm.enabled ? "إيقاف" : "تشغيل"}</button>
              <button class="btn btn-ghost btn-sm" type="button" data-lf-alarm-test="${attr(alarm.id)}">${UI.icon("bell")} جرّبيه</button>
              <button class="icon-btn icon-btn-sm danger" type="button" data-lf-alarm-del="${attr(alarm.id)}" aria-label="حذف">${UI.icon("trash")}</button>
            </span>
          </li>`
          )
          .join("")}</ul>`
      : UI.emptyState({ icon: "bell", title: "لسه مفيش منبه", text: "ضيفي منبه بوقت ويوم، وهو هينبّهك." });

    return sectionShell("alarm", {
      sub: "منبه وتذكيرات بترن جوه التطبيق، وبتنبّهك بإشعار لو التطبيق في الخلفية.",
      tools: `<button class="btn btn-soft btn-sm" type="button" data-lf-alarm-add>${UI.icon("plus")} منبه جديد</button>`,
      body: `${rows}
        <div class="lf-alarm-permission">
          <p>${esc(permissionCopy)}</p>
          ${permission === "default" ? `<button class="btn btn-soft btn-sm" type="button" data-lf-alarm-permission>${UI.icon("bell")} اسمحي بالإشعارات</button>` : ""}
        </div>
        <p class="lf-foot">بصراحة: المنبه بيرن والتطبيق مفتوح أو في الخلفية. لو التليفون مقفول أو التطبيق مقفول تمامًا، الويب مش مضمون — المنبه اللي بيصحّي من النوم محتاج نسخة APK.</p>
      `
    });
  }

  /* ---------------- التخصيص ---------------- */

  function openCustomize() {
    const rows = (state.prefs.order || [])
      .map((id) => {
        const meta = blockMeta(id);
        return `
        <li class="dy-custom-row" data-lf-row="${attr(id)}">
          <label class="dy-custom-toggle">
            <input type="checkbox" data-lf-row-show ${visible(id) ? "checked" : ""}>
            <span>${UI.icon(meta.icon)}</span>
          </label>
          <input class="input dy-custom-input" type="text" maxlength="24" data-lf-row-label
            value="${attr(state.prefs.labels[id] || "")}" placeholder="${attr(meta.label)}" aria-label="اسم القسم">
          <span class="dy-custom-move">
            <button type="button" data-lf-move="up" aria-label="اطلعي">▲</button>
            <button type="button" data-lf-move="down" aria-label="انزلي">▼</button>
          </span>
        </li>`;
      })
      .join("");
    UI.openModal({
      eyebrow: "حياتي",
      title: "الأقسام على مزاجك",
      size: "narrow",
      body: `
        <p class="dy-custom-note">رتبي الأقسام، سمّيها زي ما تحبي، واختاري اللي يظهر. اللي تشيليه بيتخفي بس — بياناته بتفضل محفوظة على جهازك.</p>
        <ul class="dy-custom-list" data-lf-custom-list>${rows}</ul>
        <div class="modal-actions">
          <button class="btn btn-primary" type="button" data-lf-custom-save>احفظي</button>
          <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
        </div>
      `,
      onMount(body, dialog) {
        const list = body.querySelector("[data-lf-custom-list]");
        list.addEventListener("click", (event) => {
          const move = event.target.closest("[data-lf-move]");
          if (!move) return;
          const row = move.closest("[data-lf-row]");
          if (!row) return;
          if (move.dataset.lfMove === "up" && row.previousElementSibling) {
            list.insertBefore(row, row.previousElementSibling);
          } else if (move.dataset.lfMove === "down" && row.nextElementSibling) {
            list.insertBefore(row.nextElementSibling, row);
          }
        });
        body.querySelector("[data-lf-custom-save]").addEventListener("click", () => {
          const order = [];
          const labels = {};
          const hidden = [];
          body.querySelectorAll("[data-lf-row]").forEach((row) => {
            const id = row.dataset.lfRow;
            order.push(id);
            if (!row.querySelector("[data-lf-row-show]").checked) hidden.push(id);
            const custom = row.querySelector("[data-lf-row-label]").value.trim();
            if (custom) labels[id] = custom;
          });
          state.prefs = { order: order, labels: labels };
          state.hidden = hidden;
          save();
          dialog.close();
          repaint();
          UI.toast("اتحفظ ترتيبك.", "success");
        });
      }
    });
  }

  function openAlarmForm() {
    const api = window.MarsaAlarm;
    if (!api) return;
    UI.openModal({
      eyebrow: "منبهي",
      title: "منبه جديد",
      size: "narrow",
      body: `
        <form class="lf-form" data-lf-alarm-form>
          <label class="field">
            <span>الوقت</span>
            <input class="input" name="time" type="time" value="07:00" required>
          </label>
          <label class="field">
            <span>اسم المنبه</span>
            <input class="input" name="label" type="text" maxlength="40" placeholder="مثلاً: الدوا، أو المحاضرة">
          </label>
          <fieldset class="lf-days">
            <legend>أيام التكرار (سيبيها فاضية = كل يوم)</legend>
            <div class="lf-days-row">
              ${api.DAYS.map(
                (day) => `<label class="lf-day"><input type="checkbox" name="day" value="${day.id}"><span>${esc(day.label)}</span></label>`
              ).join("")}
            </div>
          </fieldset>
          <div class="modal-actions">
            <button class="btn btn-primary" type="submit">احفظي</button>
            <button class="btn btn-ghost" type="button" data-close-modal>إلغاء</button>
          </div>
        </form>
      `,
      onMount(body, dialog) {
        const form = body.querySelector("[data-lf-alarm-form]");
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const time = String(form.elements.time.value || "").trim();
          if (!time) {
            UI.toast("اختاري وقت المنبه.", "warning");
            return;
          }
          const days = Array.prototype.slice
            .call(form.querySelectorAll('input[name="day"]:checked'))
            .map((box) => Number(box.value));
          api.add({ time: time, label: String(form.elements.label.value || "").trim() || "منبه", days: days, enabled: true });
          if (api.permission() === "default") {
            const result = await api.requestPermission();
            if (result === "granted") UI.toast("الإشعارات مسموحة.", "success");
          }
          dialog.close();
          repaint();
          UI.toast("المنبه اتضاف.", "success");
        });
      }
    });
  }

  /* ---------------- السلوك ---------------- */

  function findItem(kind, id) {
    return (state[kind] || []).find((row) => row.id === id) || null;
  }

  function handleAction(target) {
    const add = target.closest("[data-lf-add]");
    if (add) {
      const kind = add.dataset.lfAdd;
      if (kind === "niyyah") openNiyyahForm("");
      else if (kind === "reading") openReadingForm();
      else openItemForm(kind, "");
      return true;
    }

    const edit = target.closest("[data-lf-edit]");
    if (edit) {
      const parts = String(edit.dataset.lfEdit).split(":");
      if (parts[0] === "niyyah") openNiyyahForm(parts[1]);
      else openItemForm(parts[0], parts[1]);
      return true;
    }

    const del = target.closest("[data-lf-del]");
    if (del) {
      const parts = String(del.dataset.lfDel).split(":");
      const kind = parts[0];
      const id = parts[1];
      UI.confirm({ message: "تحبي تشيلي ده؟ مش هيرجع تاني.", confirmLabel: "شيله" }).then((ok) => {
        if (!ok) return;
        const item = findItem(kind, id);
        if (!item) return;
        if (item.photoId) dropPhoto(item.photoId);
        state[kind] = (state[kind] || []).filter((row) => row.id !== id);
        state.advice = (state.advice || []).filter((row) => !(row.kind === kind && row.itemId === id));
        save();
        repaint();
        UI.toast("اتشال.");
      });
      return true;
    }

    const unphoto = target.closest("[data-lf-unphoto]");
    if (unphoto) {
      const parts = String(unphoto.dataset.lfUnphoto).split(":");
      const item = findItem(parts[0], parts[1]);
      if (!item || !item.photoId) return true;
      dropPhoto(item.photoId);
      item.photoId = "";
      item.updatedAt = new Date().toISOString();
      save();
      repaint();
      UI.toast("اتشالت الصورة من على جهازك.");
      return true;
    }

    const videoOpen = target.closest("[data-lf-video-open]");
    if (videoOpen) {
      openVideo(videoOpen.dataset.lfVideoOpen);
      return true;
    }

    const videoDel = target.closest("[data-lf-video-del]");
    if (videoDel) {
      const id = videoDel.dataset.lfVideoDel;
      const item = (state.videos || []).find((row) => row.id === id);
      UI.confirm({ message: "تحبي تشيلي الفيديو؟ مش هيرجع تاني.", confirmLabel: "شيله" }).then((ok) => {
        if (!ok) return;
        if (item && item.videoId && DB) {
          DB.remove(item.videoId).catch(() => null);
        }
        state.videos = (state.videos || []).filter((row) => row.id !== id);
        save();
        repaint();
        UI.toast("اتشال الفيديو.");
      });
      return true;
    }

    if (target.closest("[data-lf-bg-clear]")) {
      const api = window.MarsaBackground;
      if (api) api.clear().then(() => {
        repaint();
        UI.toast("اتشالت الخلفية.");
      });
      return true;
    }

    if (target.closest("[data-lf-alarm-add]")) {
      openAlarmForm();
      return true;
    }

    const alarmToggle = target.closest("[data-lf-alarm-toggle]");
    if (alarmToggle) {
      const api = window.MarsaAlarm;
      const row = api && api.load().find((item) => item.id === alarmToggle.dataset.lfAlarmToggle);
      if (row) {
        api.update(row.id, { enabled: !row.enabled });
        repaint();
      }
      return true;
    }

    const alarmTest = target.closest("[data-lf-alarm-test]");
    if (alarmTest) {
      const api = window.MarsaAlarm;
      if (api) api.test(alarmTest.dataset.lfAlarmTest);
      return true;
    }

    const alarmDel = target.closest("[data-lf-alarm-del]");
    if (alarmDel) {
      const api = window.MarsaAlarm;
      if (api) {
        api.remove(alarmDel.dataset.lfAlarmDel);
        repaint();
        UI.toast("اتشال المنبه.");
      }
      return true;
    }

    if (target.closest("[data-lf-alarm-permission]")) {
      const api = window.MarsaAlarm;
      if (api) {
        api.requestPermission().then((result) => {
          repaint();
          if (result === "granted") UI.toast("الإشعارات مسموحة.", "success");
          else UI.toast("مفيش إذن إشعارات. المنبه هيرن جوه التطبيق بس.", "warning");
        });
      }
      return true;
    }

    const jump = target.closest("[data-lf-jump]");
    if (jump) {
      const section = document.getElementById("lf-" + jump.dataset.lfJump);
      if (section && section.scrollIntoView) section.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    }

    if (target.closest("[data-lf-customize]")) {
      openCustomize();
      return true;
    }

    const month = target.closest("[data-lf-month]");
    if (month) {
      moneyMonth = shiftMonth(moneyMonth, Number(month.dataset.lfMonth) || 0);
      repaint();
      return true;
    }

    if (target.closest("[data-lf-money-add]")) {
      openMoneyForm();
      return true;
    }

    const moneyDel = target.closest("[data-lf-money-del]");
    if (moneyDel) {
      state.money = (state.money || []).filter((row) => row.id !== moneyDel.dataset.lfMoneyDel);
      save();
      repaint();
      UI.toast("اتشال المصروف.");
      return true;
    }

    const mToggle = target.closest("[data-lf-m-toggle]");
    if (mToggle) {
      const bits = String(mToggle.dataset.lfMToggle).split(":");
      const part = state.marriage.parts[bits[0]];
      const item = part && (part.items || []).find((row) => row.id === bits[1]);
      if (item) {
        item.done = !item.done;
        save();
        repaint();
      }
      return true;
    }

    const mDel = target.closest("[data-lf-m-del]");
    if (mDel) {
      const bits = String(mDel.dataset.lfMDel).split(":");
      const part = state.marriage.parts[bits[0]];
      if (part) {
        part.items = (part.items || []).filter((row) => row.id !== bits[1]);
        save();
        repaint();
      }
      return true;
    }

    if (target.closest("[data-lf-m-unlock]")) {
      UI.openModal({
        eyebrow: "الحياة الزوجية",
        title: "قسم مقفول",
        size: "narrow",
        body: `
          <p class="soft-note">جواه كلام صريح عن ليلة الفرح، والجسم، والوجع، والنظافة، والموافقة، وإمتى تشوفي دكتورة. مكتوب بهدوء وباحترام، ومفيش أي وصف جنسي ولا صور.</p>
          <p class="soft-note">افتحيه لما تحبي، لوحدك. وتقدري تقفليه تاني في أي وقت.</p>
          <div class="modal-actions">
            <button class="btn btn-primary" type="button" data-lf-m-unlock-yes>افتحيه</button>
            <button class="btn btn-ghost" type="button" data-close-modal>مش دلوقتي</button>
          </div>
        `,
        onMount(body, dialog) {
          const yes = body.querySelector("[data-lf-m-unlock-yes]");
          if (!yes) return;
          yes.addEventListener("click", () => {
            state.marriage.marriedUnlocked = true;
            save();
            dialog.close();
            repaint();
            const target = document.getElementById("lf-part-married");
            if (target && target.scrollIntoView) target.scrollIntoView({ block: "start", behavior: "smooth" });
          });
        }
      });
      return true;
    }

    if (target.closest("[data-lf-m-lock]")) {
      state.marriage.marriedUnlocked = false;
      save();
      repaint();
      UI.toast("اتقفل تاني. هيفضل مقفول لحد ما تفتحيه.");
      return true;
    }

    const niyyahRevisit = target.closest("[data-lf-niyyah-revisit]");
    if (niyyahRevisit) {
      const item = findItem("niyyah", niyyahRevisit.dataset.lfNiyyahRevisit);
      if (item) {
        if (!Array.isArray(item.revisits)) item.revisits = [];
        item.revisits.push(new Date().toISOString());
        item.updatedAt = new Date().toISOString();
        save();
        repaint();
        UI.toast("اتسجل إنك رجعتي لها النهاردة.", "success");
      }
      return true;
    }

    const niyyahDone = target.closest("[data-lf-niyyah-done]");
    if (niyyahDone) {
      const item = findItem("niyyah", niyyahDone.dataset.lfNiyyahDone);
      if (item) {
        item.done = !item.done;
        item.updatedAt = new Date().toISOString();
        save();
        repaint();
      }
      return true;
    }

    const read = target.closest("[data-lf-read]");
    if (read) {
      const parts = String(read.dataset.lfRead).split(":");
      const item = findItem("reading", parts[0]);
      if (item) {
        item.status = parts[1];
        item.updatedAt = new Date().toISOString();
        save();
        repaint();
      }
      return true;
    }

    const readDel = target.closest("[data-lf-read-del]");
    if (readDel) {
      state.reading = (state.reading || []).filter((row) => row.id !== readDel.dataset.lfReadDel);
      save();
      repaint();
      return true;
    }

    if (target.closest("[data-lf-read-import]")) {
      importFromNovels();
      return true;
    }

    return false;
  }

  function mount(root) {
    if (!root) return;
    root.addEventListener("click", (event) => {
      if (!event.target || !event.target.closest) return;
      handleAction(event.target);
    });

    root.addEventListener("submit", (event) => {
      const addForm = event.target.closest("[data-lf-m-add]");
      if (!addForm) return;
      event.preventDefault();
      const partId = addForm.dataset.lfMAdd;
      const part = state.marriage.parts[partId];
      const input = addForm.querySelector('input[name="text"]');
      const text = String((input && input.value) || "").trim();
      if (!part || !text) {
        if (input) input.focus();
        return;
      }
      if (!Array.isArray(part.items)) part.items = [];
      part.items.push({ id: uid("mi"), text: text, done: false });
      save();
      repaint();
      const fresh = document.querySelector(`[data-lf-m-add="${partId}"] input`);
      if (fresh) fresh.focus();
    });

    root.addEventListener("change", (event) => {
      if (!event.target || !event.target.closest) return;

      const note = event.target.closest("[data-lf-m-notes]");
      if (note) {
        const part = state.marriage.parts[note.dataset.lfMNotes];
        if (!part) return;
        part.notes = String(note.value || "").slice(0, 1200);
        save();
        UI.toast("اتحفظت الملاحظة.", "success");
        return;
      }

      const bgInput = event.target.closest("[data-lf-bg-input]");
      if (bgInput && bgInput.files && bgInput.files[0]) {
        const api = window.MarsaBackground;
        if (api) {
          api
            .setFromFile(bgInput.files[0])
            .then(() => {
              repaint();
              UI.toast("الخلفية اتغيّرت. محفوظة على جهازك.", "success");
            })
            .catch(() => UI.toast("تعذّر حفظ الصورة.", "warning"));
        }
        return;
      }

      const videoInput = event.target.closest("[data-lf-video-input]");
      if (videoInput && videoInput.files && videoInput.files[0]) {
        addVideoFile(videoInput.files[0])
          .then((id) => {
            if (id) UI.toast("الفيديو اتضاف على جهازك.", "success");
          })
          .catch(() => UI.toast("تعذّر حفظ الفيديو. جرّبي واحد أصغر.", "warning"));
        return;
      }

      const bgOpacity = event.target.closest("[data-lf-bg-opacity]");
      if (bgOpacity) {
        const api = window.MarsaBackground;
        if (api) {
          const value = api.setOpacity(Number(bgOpacity.value) / 100);
          const label = document.querySelector("[data-lf-bg-value]");
          if (label) label.textContent = ar(Math.round(value * 100)) + "%";
        }
        return;
      }

      const budget = event.target.closest("[data-lf-budget]");
      if (budget) {
        const bits = String(budget.dataset.lfBudget).split(":");
        const part = state.marriage.parts.budget;
        const row = part && (part.items || []).find((item) => item.id === bits[0]);
        if (!row) return;
        const raw = String(budget.value || "").trim();
        row[bits[1]] = raw === "" ? "" : Math.max(0, Number(raw) || 0);
        save();
        repaint();
      }
    });

    hydratePhotos(root);
  }

  load();

  window.MarsaLife = {
    KEY: KEY,
    get state() {
      return state;
    },
    load: load,
    save: save,
    BLOCKS: BLOCKS,
    vision: VISION,
    requestImageAdvice: requestImageAdvice
  };

  window.MarsaPages = window.MarsaPages || {};
  window.MarsaPages.life = { render: render, mount: mount };
})();
