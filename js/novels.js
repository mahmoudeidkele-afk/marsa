/* ============================================================
   Marsa — روايات
   قايمة مختارة: الاسم، المؤلف، سطرين عن الموضوع، التصنيف، وزر
   إضافة لقايمة القراءة. مفيش نصوص كاملة محفوظة هنا — بيانات بس.
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const UI = window.MarsaUI;
  const LIST_KEY = "marsa_reading_list_v1";

  const BOOKS = [
    /* ---------- عربية ---------- */
    { id: "tariq", title: "الطريق", author: "نجيب محفوظ", cat: "عربية", note: "شاب بيدوّر على مكانه بعد ما حياته اتقلبت. رواية قصيرة عن البحث والاختيار." },
    { id: "bayn", title: "بين القصرين", author: "نجيب محفوظ", cat: "عربية", note: "أول أجزاء ثلاثية القاهرة: بيت مصري وأسرة كبيرة في زمن بيتغيّر. بتفتح باب على مصر القديمة." },
    { id: "dhakira", title: "ذاكرة الجسد", author: "أحلام مستغانمي", cat: "عربية", note: "حكاية حب وذاكرة في الجزائر بعد سنوات طويلة. اللغة فيها شعر كتير." },
    { id: "mawsim", title: "موسم الهجرة إلى الشمال", author: "الطيب صالح", cat: "عربية", note: "شاب سوداني بيرجع لبلده بعد سنين في أوروبا. رواية عن الهوية والغربة." },
    { id: "rijal", title: "رجال في الشمس", author: "غسان كنفاني", cat: "عربية", note: "ثلاثة رجال في صحراء العراق بيدوّروا على طريق للعمل. قصيرة وقوية." },
    { id: "saaq", title: "ساق البامبو", author: "سعود السنعوسي", cat: "عربية", note: "شاب بين الكويت والفلبين بيدوّر على هويته. رواية عن الانتماء." },
    { id: "azazel", title: "عزازيل", author: "يوسف زيدان", cat: "عربية", note: "مخطوطة عن راهب في مصر القديمة وصراعاته. فيها تاريخ وخيال مع بعض." },
    { id: "aswad", title: "الأسود يليق بك", author: "أحلام مستغانمي", cat: "عربية", note: "حكاية حب بين كاتبة ورجل غامض. لغة شاعرية وأجواء حزن جميل." },
    { id: "awlad", title: "أولاد حارتنا", author: "نجيب محفوظ", cat: "عربية", note: "حكاية حارة كبيرة وأجيالها. رمزية عن البحث عن العدل." },
    { id: "frankenstein", title: "فرانكشتاين في بغداد", author: "أحمد سعداوي", cat: "عربية", note: "بغداد في وقت صعب، وجثث بتتحرك. رواية عن العنف بطريقة غريبة ومؤثرة." },

    /* ---------- عالمية مترجمة ---------- */
    { id: "miayat", title: "مئة عام من العزلة", author: "غابرييل غارثيا ماركيز", cat: "عالمية مترجمة", note: "عيلة واحدة وقرية صغيرة على مدى أجيال. واقعية سحرية بأسلوب ساحر." },
    { id: "jarima", title: "الجريمة والعقاب", author: "دوستويفسكي", cat: "عالمية مترجمة", note: "طالب فقير بيعمل جريمة وبعدها بيعيش في عذاب فكري. رواية نفسية عميقة." },
    { id: "amir", title: "الأمير الصغير", author: "أنطوان دو سانت إكزوبيري", cat: "عالمية مترجمة", note: "طفل من كوكب صغير بيروي رحلته. خفيفة في الحجم، كبيرة في المعنى." },
    { id: "ajuz", title: "العجوز والبحر", author: "إرنست همنغواي", cat: "عالمية مترجمة", note: "صياد عجوز وسمكة كبيرة في عرض البحر. قصيرة عن الصبر والكرامة." },
    { id: "kibriya", title: "كبرياء وهوى", author: "جين أوستن", cat: "عالمية مترجمة", note: "إليزابيث ودارسي وسوء الفهم بينهم. رومانسية كلاسيكية بروح ساخرة." },
    { id: "taer", title: "أن تقتل طائرًا محاكيًا", author: "هاربر لي", cat: "عالمية مترجمة", note: "طفولة في بلدة أمريكية ومحاكمة ظالمة. عن العدل والطيبة." },
    { id: "gharib", title: "الغريب", author: "ألبير كامو", cat: "عالمية مترجمة", note: "رجل بارد المشاعر في مواجهة المجتمع. قصيرة وبسيطة اللغة." },
    { id: "mazraa", title: "مزرعة الحيوان", author: "جورج أورويل", cat: "عالمية مترجمة", note: "حيوانات بتقرر تدير مزرعتها بنفسها. حكاية قصيرة فيها سخرية كبيرة." },
    { id: "haris", title: "الحارس في حقل الشوفان", author: "ج. د. سالينجر", cat: "عالمية مترجمة", note: "مراهق بيحكي أيامه في المدينة بصوت ساخر وحزين." },
    { id: "karamazov", title: "الأخوة كارامازوف", author: "دوستويفسكي", cat: "عالمية مترجمة", note: "أب وثلاثة أبناء وجريمة. رواية كبيرة عن الأخلاق والإيمان." },

    /* ---------- أدب خفيف وقصص قصيرة ---------- */
    { id: "nabi", title: "النبي", author: "جبران خليل جبران", cat: "أدب خفيف وقصص قصيرة", note: "نصوص قصيرة عن الحب والعمل والفرح. تتقرأ صفحة صفحة." },
    { id: "arkhas", title: "أرخص ليالي", author: "يوسف إدريس", cat: "أدب خفيف وقصص قصيرة", note: "مجموعة قصص مصرية عن ناس بسيطة. كل قصة في جلسة واحدة." },
    { id: "kana", title: "كان ما كان", author: "ميخائيل نعيمة", cat: "أدب خفيف وقصص قصيرة", note: "قصص قصيرة بتأمل هادي في الحياة والناس." },
    { id: "itir", title: "العطر", author: "باتريك زوسكيند", cat: "أدب خفيف وقصص قصيرة", note: "حكاية غريبة عن شاب وحاسة الشم عنده. قصيرة ومشوقة." },
    { id: "alice", title: "أليس في بلاد العجائب", author: "لويس كارول", cat: "أدب خفيف وقصص قصيرة", note: "بنت بتقع في عالم غريب مليان مفاجآت. خفيفة ومسلية." },
    { id: "kimiya", title: "الخيميائي", author: "باولو كويلو", cat: "أدب خفيف وقصص قصيرة", note: "راعي غنم بيسافر ورا حلمه. بسيطة ومليانة حكم." }
  ];

  const CATS = ["الكل", "عربية", "عالمية مترجمة", "أدب خفيف وقصص قصيرة"];

  const state = { cat: "الكل", query: "" };

  function loadList() {
    try {
      const raw = window.localStorage.getItem(LIST_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function saveList(list) {
    try {
      window.localStorage.setItem(LIST_KEY, JSON.stringify(list));
    } catch (error) {
      UI.toast("تعذّر حفظ قايمة القراءة على هذا المتصفح.", "warning");
    }
  }

  function normalize(value) {
    return UI.normalizeArabic(String(value || ""));
  }

  function filtered() {
    const query = normalize(state.query);
    return BOOKS.filter((book) => {
      if (state.cat !== "الكل" && book.cat !== state.cat) return false;
      if (!query) return true;
      return normalize(`${book.title} ${book.author} ${book.cat} ${book.note}`).includes(query);
    });
  }

  function cardHTML(book, list) {
    const saved = list.indexOf(book.id) !== -1;
    return `
      <article class="nv-card">
        <div class="nv-card-top">
          <span class="nv-cat">${UI.escapeHTML(book.cat)}</span>
          <h3>${UI.escapeHTML(book.title)}</h3>
          <span class="nv-author">${UI.escapeHTML(book.author)}</span>
        </div>
        <p class="nv-note">${UI.escapeHTML(book.note)}</p>
        <button class="btn ${saved ? "btn-ghost" : "btn-soft"} btn-sm nv-add ${saved ? "is-saved" : ""}" type="button" data-nv-toggle="${UI.escapeAttr(book.id)}">
          ${UI.icon(saved ? "check" : "plus")} ${saved ? "في قايمة القراءة" : "أضيفيها لقايمة القراءة"}
        </button>
      </article>
    `;
  }

  function gridHTML() {
    const list = loadList();
    const books = filtered();
    if (!books.length) {
      return `<div class="nv-empty">${UI.icon("search")}<p>مفيش رواية بالكلمة دي. جرّبي اسم مؤلف أو كلمة تانية.</p></div>`;
    }
    return books.map((book) => cardHTML(book, list)).join("");
  }

  function listHTML() {
    const list = loadList();
    const saved = BOOKS.filter((book) => list.indexOf(book.id) !== -1);
    if (!saved.length) {
      return `<p class="nv-list-empty">قايمة القراءة فاضية. دوسي «أضيفيها لقايمة القراءة» على أي رواية تعجبك.</p>`;
    }
    return saved.map((book) => `
      <li class="nv-list-row">
        <span>
          <strong>${UI.escapeHTML(book.title)}</strong>
          <small>${UI.escapeHTML(book.author)}</small>
        </span>
        <button class="icon-btn icon-btn-sm danger" type="button" data-nv-toggle="${UI.escapeAttr(book.id)}" aria-label="شيل من القايمة">${UI.icon("trash")}</button>
      </li>
    `).join("");
  }

  function paint(host) {
    const grid = host.querySelector("[data-nv-grid]");
    if (grid) grid.innerHTML = gridHTML();
    const list = host.querySelector("[data-nv-list]");
    if (list) list.innerHTML = listHTML();
    const count = host.querySelector("[data-nv-count]");
    if (count) count.textContent = `${UI.toArabicDigits(filtered().length)} رواية`;
    const savedCount = host.querySelector("[data-nv-saved-count]");
    if (savedCount) savedCount.textContent = UI.toArabicDigits(loadList().length);
  }

  function render() {
    return `
      <div class="page page-width nv-page">
        <section class="nv-hero reveal">
          <span class="eyebrow eyebrow-teal">قايمة مختارة</span>
          <h1>روايات<span>.</span></h1>
          <p>${UI.toArabicDigits(BOOKS.length)} رواية عربية ومترجمة وقصص قصيرة. لكل واحدة الاسم والمؤلف وسطرين عن موضوعها. مفيش نصوص كاملة هنا — القايمة للاختيار بس.</p>
        </section>

        <div class="nv-controls reveal">
          <div class="filter-row nv-cats">
            ${CATS.map((cat) => `<button class="filter-btn ${state.cat === cat ? "is-active" : ""}" type="button" data-nv-cat="${UI.escapeAttr(cat)}">${UI.escapeHTML(cat)}</button>`).join("")}
          </div>
          <div class="nv-search">
            <input class="input" type="search" placeholder="ابحثي باسم رواية أو مؤلف…" data-nv-search aria-label="بحث في الروايات">
            <span class="nv-count" data-nv-count></span>
          </div>
        </div>

        <div class="nv-layout">
          <div class="nv-grid" data-nv-grid>${gridHTML()}</div>
          <aside class="nv-list-card">
            <div class="nv-list-head">
              <span class="eyebrow">قايمة القراءة</span>
              <span class="nv-saved-count" data-nv-saved-count>٠</span>
            </div>
            <ul class="nv-list" data-nv-list>${listHTML()}</ul>
          </aside>
        </div>

        <div data-content-host="novels"></div>
      </div>
    `;
  }

  function mount(root) {
    const host = root.querySelector(".nv-page");
    if (!host) return;
    paint(host);
    root.addEventListener("click", (event) => {
      const cat = event.target.closest("[data-nv-cat]");
      if (cat) {
        state.cat = cat.dataset.nvCat;
        host.querySelectorAll("[data-nv-cat]").forEach((button) => {
          button.classList.toggle("is-active", button.dataset.nvCat === state.cat);
        });
        paint(host);
        return;
      }
      const toggle = event.target.closest("[data-nv-toggle]");
      if (toggle) {
        const id = toggle.dataset.nvToggle;
        const list = loadList();
        const at = list.indexOf(id);
        if (at === -1) {
          list.push(id);
          UI.toast("ضفناها لقايمة القراءة.", "success");
        } else {
          list.splice(at, 1);
        }
        saveList(list);
        paint(host);
      }
    });
    root.addEventListener("input", (event) => {
      const input = event.target.closest("[data-nv-search]");
      if (!input) return;
      state.query = input.value;
      paint(host);
    });
  }

  window.MarsaPages.novels = { render, mount, books: BOOKS };
})();
