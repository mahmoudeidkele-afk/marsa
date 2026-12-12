/* ============================================================
   Marsa — قاموس المصطلحات
   بيلوّن المصطلح الإنجليزي جوه النص، وبيفتح كارت فيه:
   النطق بالعربي + المعنى + زر سماع النطق + حفظ في الملاحظات.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const data = window.MarsaGlossaryData || { terms: [], tags: [] };
  const terms = data.terms || [];
  const tags = data.tags || [];

  const byKey = new Map();
  terms.forEach((term) => {
    byKey.set(String(term.en).toLowerCase(), term);
    (term.alt || []).forEach((alt) => byKey.set(String(alt).toLowerCase(), term));
  });
  const byId = new Map(terms.map((term) => [term.id, term]));

  const keys = Array.from(byKey.keys()).sort((a, b) => b.length - a.length);
  const escapeRe = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const PATTERN = new RegExp("(^|[^A-Za-z0-9])(" + keys.map(escapeRe).join("|") + ")(?![A-Za-z0-9])", "gi");

  const SKIP_SELECTOR = [
    "button",
    "a",
    "input",
    "select",
    "textarea",
    "script",
    "style",
    "code",
    ".gl-term",
    ".gl-chip",
    "[data-no-gloss]",
    "[contenteditable]"
  ].join(",");

  /* ---------- decoration ---------- */

  function decorateNode(node, seen) {
    const text = node.nodeValue;
    if (!text || text.length < 3) return 0;
    PATTERN.lastIndex = 0;
    let match;
    let last = 0;
    let fragment = null;
    let added = 0;
    while ((match = PATTERN.exec(text))) {
      const word = match[2];
      const start = match.index + match[1].length;
      const term = byKey.get(word.toLowerCase());
      if (!term || seen.has(term.id)) continue;
      seen.add(term.id);
      if (!fragment) fragment = document.createDocumentFragment();
      if (start > last) fragment.appendChild(document.createTextNode(text.slice(last, start)));
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gl-term";
      button.dataset.gl = term.id;
      button.textContent = word;
      button.setAttribute("aria-label", `${word} — ${term.ar}. اضغطي لمعرفة النطق والمعنى.`);
      fragment.appendChild(button);
      last = start + word.length;
      added += 1;
    }
    if (!fragment) return 0;
    if (last < text.length) fragment.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(fragment, node);
    return added;
  }

  /**
   * بيشرح أول ظهور لكل مصطلح جوه العنصر.
   * بيرجع عدد المصطلحات اللي اتشرحت.
   */
  function decorate(root) {
    if (!root || !terms.length) return 0;
    if (!document.createTreeWalker) return 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (!/[A-Za-z]/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || parent.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const seen = new Set();
    let count = 0;
    nodes.forEach((node) => {
      count += decorateNode(node, seen);
    });
    return count;
  }

  function detect(text) {
    const value = String(text || "");
    const found = [];
    const seen = new Set();
    PATTERN.lastIndex = 0;
    let match;
    while ((match = PATTERN.exec(value))) {
      const term = byKey.get(match[2].toLowerCase());
      if (!term || seen.has(term.id)) continue;
      seen.add(term.id);
      found.push(term);
    }
    return found;
  }

  /* ---------- speech ---------- */

  function canSpeak() {
    return typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";
  }

  function speak(term) {
    if (!term) return;
    if (!canSpeak()) {
      if (UI) UI.toast("المتصفح ده مش بيدعم النطق الصوتي. النطق مكتوب بالعربي جنب المصطلح.", "info");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(String(term.en).replace(/\s+/g, " "));
      utterance.lang = "en-US";
      utterance.rate = 0.82;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      if (UI) UI.toast("تعذر تشغيل النطق على الجهاز ده.", "info");
    }
  }

  /* ---------- term card ---------- */

  function saveToNotes(term) {
    const store = window.MarsaStore;
    if (!store || typeof store.addNote !== "function") {
      if (UI) UI.toast("تعذر الوصول للملاحظات دلوقتي.", "warning");
      return;
    }
    store.addNote({
      title: `مصطلح: ${term.en}`,
      body: `${term.en} — تُنطق: ${term.say}\nالمعنى: ${term.ar}\nالتصنيف: ${term.tag}`,
      category: "مصطلحات",
      color: "lavender"
    });
    if (UI) UI.toast("حفظنا المصطلح في ملاحظات التمريض.", "success");
  }

  function openTerm(id) {
    const term = byId.get(id) || terms.find((item) => item.en.toLowerCase() === String(id).toLowerCase());
    if (!term) return;
    const related = terms
      .filter((item) => item.tag === term.tag && item.id !== term.id)
      .slice(0, 4);
    UI.openModal({
      eyebrow: "قاموس المصطلحات",
      title: term.en,
      size: "narrow",
      body: `
        <div class="gl-card">
          <div class="gl-card-top">
            <span class="gl-card-say">
              <span class="gl-card-say-label">تُنطق</span>
              <strong>${UI.escapeHTML(term.say)}</strong>
            </span>
            <span class="gl-card-tag">${UI.escapeHTML(term.tag)}</span>
          </div>
          <div class="gl-card-say-row">
            ${canSpeak() ? `<button class="btn btn-ghost btn-sm" type="button" data-gl-speak="${UI.escapeAttr(term.id)}">${UI.icon("volume")} اسمعي النطق</button>` : ""}
            <button class="btn btn-soft btn-sm" type="button" data-gl-save="${UI.escapeAttr(term.id)}">${UI.icon("note")} احفظيها في ملاحظاتي</button>
          </div>
          <p class="gl-card-ar">${UI.escapeHTML(term.ar)}</p>
          ${related.length ? `
            <div class="gl-card-related">
              <span class="eyebrow">مصطلحات قريبة</span>
              <div class="gl-chip-row">
                ${related.map((item) => `<button class="gl-chip" type="button" data-gl="${UI.escapeAttr(item.id)}">${UI.escapeHTML(item.en)}</button>`).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      `,
      onMount(body) {
        body.addEventListener("click", (event) => {
          const speakBtn = event.target.closest("[data-gl-speak]");
          if (speakBtn) {
            speak(byId.get(speakBtn.dataset.glSpeak));
            return;
          }
          const saveBtn = event.target.closest("[data-gl-save]");
          if (saveBtn) {
            saveToNotes(byId.get(saveBtn.dataset.glSave));
            return;
          }
          const chip = event.target.closest("[data-gl]");
          if (chip) {
            event.preventDefault();
            event.stopPropagation();
            openTerm(chip.dataset.gl);
          }
        });
      }
    });
  }

  /* ---------- dictionary view ---------- */

  const state = { query: "", tag: "all" };

  function normalize(value) {
    return UI.normalizeArabic(String(value || ""));
  }

  function filtered() {
    const query = normalize(state.query);
    return terms.filter((term) => {
      if (state.tag !== "all" && term.tag !== state.tag) return false;
      if (!query) return true;
      return normalize(`${term.en} ${(term.alt || []).join(" ")} ${term.say} ${term.ar} ${term.tag}`).includes(query);
    });
  }

  function listHTML() {
    const list = filtered();
    if (!list.length) {
      return `<div class="gl-empty">${UI.icon("search")}<p>مفيش مصطلح بالكلمة دي. جرّبي كلمة تانية أو امسحي البحث.</p></div>`;
    }
    return `<div class="gl-list">${list.map((term) => `
      <button class="gl-row" type="button" data-gl="${UI.escapeAttr(term.id)}">
        <span class="gl-row-main">
          <strong>${UI.escapeHTML(term.en)}</strong>
          <span class="gl-row-say">${UI.escapeHTML(term.say)}</span>
        </span>
        <span class="gl-row-ar">${UI.escapeHTML(term.ar)}</span>
      </button>
    `).join("")}</div>`;
  }

  function renderDictionary() {
    return `
      <div class="ntool-glossary" data-gl-dict>
        <div class="section-heading compact">
          <span class="eyebrow">كل مصطلح بنطقه ومعناه</span>
          <h3>قاموس المصطلحات</h3>
          <p>${UI.toArabicDigits(terms.length)} مصطلح إنجليزي من التمريض والطب. اكتبي أي كلمة، أو دوسي على أي مصطلح ظاهر في الصفحات عشان يظهرلك نطقه ومعناه.</p>
        </div>
        <div class="gl-search">
          <input class="input" type="search" placeholder="ابحثي: hypertension أو ضغط…" value="${UI.escapeAttr(state.query)}" data-gl-search aria-label="بحث في المصطلحات">
          <span class="gl-count">${UI.toArabicDigits(filtered().length)} نتيجة</span>
        </div>
        <div class="filter-row gl-tags">
          <button class="filter-btn ${state.tag === "all" ? "is-active" : ""}" type="button" data-gl-tag="all">الكل</button>
          ${tags.map((tag) => `<button class="filter-btn ${state.tag === tag ? "is-active" : ""}" type="button" data-gl-tag="${UI.escapeAttr(tag)}">${UI.escapeHTML(tag)}</button>`).join("")}
        </div>
        <div data-gl-list>${listHTML()}</div>
      </div>
    `;
  }

  function bindDictionary(panel) {
    if (!panel || panel.dataset.glDictBound === "1") return;
    panel.dataset.glDictBound = "1";
    panel.addEventListener("input", (event) => {
      const input = event.target.closest("[data-gl-search]");
      if (!input) return;
      state.query = input.value;
      const list = panel.querySelector("[data-gl-list]");
      if (list) list.innerHTML = listHTML();
      const count = panel.querySelector(".gl-count");
      if (count) count.textContent = `${UI.toArabicDigits(filtered().length)} نتيجة`;
    });
    panel.addEventListener("click", (event) => {
      const tagBtn = event.target.closest("[data-gl-tag]");
      if (tagBtn) {
        state.tag = tagBtn.dataset.glTag || "all";
        panel.querySelectorAll("[data-gl-tag]").forEach((button) => {
          button.classList.toggle("is-active", button.dataset.glTag === state.tag);
        });
        const list = panel.querySelector("[data-gl-list]");
        if (list) list.innerHTML = listHTML();
        const count = panel.querySelector(".gl-count");
        if (count) count.textContent = `${UI.toArabicDigits(filtered().length)} نتيجة`;
      }
    });
  }

  /* ---------- global click ---------- */

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-gl]");
    if (!trigger) return;
    if (trigger.closest("#app-modal")) return;
    event.preventDefault();
    openTerm(trigger.dataset.gl);
  });

  window.MarsaGlossary = {
    terms,
    tags,
    decorate,
    detect,
    find: (id) => byId.get(id) || null,
    openTerm,
    speak,
    renderDictionary,
    bindDictionary
  };
})();
