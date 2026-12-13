/* ============================================================
   Marsa — routing, shell state and shared navigation
   Page modules are loaded on demand (see BUNDLES below) so the
   first paint only pays for the shell plus the page you opened.
   ============================================================ */
(function () {
  "use strict";

  const ROUTE_META = {
    home: { title: "مَرْسَى — مساحة هادئة" },
    today: { title: "اليوم والتقويم — مَرْسَى" },
    daily: { title: "يومي — مَرْسَى" },
    life: { title: "حياتي — مَرْسَى" },
    nursing: { title: "ركن التمريض — مَرْسَى" },
    quran: { title: "القرآن والأدعية — مَرْسَى" },
    sea: { title: "البحر والسفر — مَرْسَى" },
    fashion: { title: "الموضة والإطلالات — مَرْسَى" },
    spaces: { title: "مساحات مَرْسَى — الحياة اليومية" },
    you: { title: "حاجات تخصك — مَرْسَى" },
    girls: { title: "ركن البنات — مَرْسَى" },
    chat: { title: "مساعد مَرْسَى — شات" },
    novels: { title: "روايات — مَرْسَى" },
    memorial: { title: "ركن الذكرى — مَرْسَى" },
    nightone: { title: "ليلة الدخلة — مَرْسَى" }
  };

  /* Every file keeps the exact URL it had in index.html, so the
     offline cache of sw.js still matches what we ask for. */
  const BUNDLES = {
    home: ["js/home.js?v=4.2.0", "js/today.js?v=4.2.0"],
    today: [
      "js/today.js?v=4.2.0",
      "js/wellbeing.js?v=4.2.0",
      "js/finance.js?v=4.2.0",
      "js/first-aid.js?v=4.2.0",
      "js/safe-trip.js?v=4.2.0"
    ],
    daily: ["js/daily.js?v=4.2.0"],
    life: ["js/life.js?v=4.2.0"],
    nursing: ["js/nursing.js?v=4.2.0"],
    quran: ["js/quran.js?v=4.2.0"],
    sea: ["js/sea.js?v=4.2.0"],
    fashion: ["js/fashion.js?v=4.2.0", "js/fashion-studio.js?v=4.2.0"],
    spaces: [
      "js/spaces.js?v=4.2.0",
      "js/wellbeing.js?v=4.2.0",
      "js/finance.js?v=4.2.0",
      "js/first-aid.js?v=4.2.0",
      "js/safe-trip.js?v=4.2.0",
      "js/safety.js?v=4.2.0",
      "js/productivity.js?v=4.2.0"
    ],
    you: ["js/you.js?v=4.2.0"],
    girls: ["js/girls.js?v=4.2.0"],
    chat: ["js/ai-chat.js?v=4.2.0"],
    novels: ["js/novels.js?v=4.2.0"],
    memorial: ["js/memorial.js?v=4.2.0"],
    nightone: ["js/nightone.js?v=4.2.0"]
  };

  const WARM_ORDER = ["nursing", "today", "quran"];

  let currentRoute = null;
  let isBooting = true;
  /* موضع السكرول لكل صفحة: لما ترجعي لصفحة بزرار الرجوع بتلاقي مكانك،
     ولما تفتحيها من الشريط بتبدأي من فوق. */
  const scrollMemo = {};
  let backNav = false;
  let renderToken = 0;
  const afterRender = [];
  const scriptPromises = new Map();
  let pendingNursingTab = null;

  function setNursingTab(tab) {
    if (!tab) return;
    if (window.MarsaPages && window.MarsaPages.nursing) {
      window.MarsaPages.nursing.state.tab = tab;
      pendingNursingTab = null;
    } else {
      pendingNursingTab = tab;
    }
  }

  /* ---------- module loader ---------- */
  function loadScript(src) {
    if (scriptPromises.has(src)) return scriptPromises.get(src);
    const promise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-marsa-module="${src}"]`);
      if (existing) {
        resolve();
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.dataset.marsaModule = src;
      script.addEventListener("load", () => resolve(), { once: true });
      script.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
      document.head.appendChild(script);
    });
    scriptPromises.set(src, promise);
    promise.catch(() => scriptPromises.delete(src));
    return promise;
  }

  function ensureRoute(route) {
    const list = BUNDLES[route];
    if (!list) return Promise.resolve();
    return Promise.all(list.map(loadScript)).then(() => {
      if (!window.MarsaPages || !window.MarsaPages[route]) {
        throw new Error(`The page module for "${route}" did not register.`);
      }
    });
  }

  function prefetch(route) {
    if (!route || window.MarsaPages[route]) return;
    ensureRoute(route).catch(() => {});
  }

  function warmBundles() {
    const connection = navigator.connection;
    if (connection && (connection.saveData || /2g/.test(connection.effectiveType || ""))) return;
    const run = (index) => {
      if (index >= WARM_ORDER.length) return;
      prefetch(WARM_ORDER[index]);
      setTimeout(() => run(index + 1), 900);
    };
    setTimeout(() => run(0), 1200);
  }

  /* ---------- routing ---------- */
  function routeFromHash() {
    const raw = (location.hash || "").replace(/^#\/?/, "").split("?")[0].trim();
    if (!raw) return "daily";
    return ROUTE_META[raw] ? raw : "home";
  }

  function updateNavigation(route) {
    document.querySelectorAll("[data-nav]").forEach((link) => {
      const active = link.dataset.nav === route;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    document.title = (ROUTE_META[route] || ROUTE_META.home).title;
  }

  function updateSidebarProgress() {
    const store = window.MarsaStore;
    if (!store) return;
    const percent = store.khatmaPercent();
    const count = store.state.readSurahs.length;
    const bar = document.getElementById("sidebar-khatma-bar");
    const percentLabel = document.getElementById("sidebar-khatma-percent");
    const label = document.getElementById("sidebar-khatma-label");
    if (bar) bar.style.width = `${percent}%`;
    if (percentLabel) percentLabel.textContent = `${percent}%`;
    if (label) {
      label.textContent = count
        ? `قرأتِ ${count} من ١١٤ سورة. واصلي بهدوء.`
        : "كل سورة تقرأينها خطوة أقرب لختم القرآن.";
    }
  }

  function cleanupPage() {
    document.querySelectorAll("body > .memorial-petal").forEach((node) => node.remove());
    document.body.classList.remove("memorial-mode");
    if (window.MarsaPages && window.MarsaPages.spaces && typeof window.MarsaPages.spaces.cleanup === "function") {
      window.MarsaPages.spaces.cleanup();
    }
  }

  function skeletonHTML(route) {
    const label = (ROUTE_META[route] || ROUTE_META.home).title.split("—")[0].trim();
    return `
      <div class="page page-width route-loading" aria-busy="true" aria-live="polite">
        <span class="visually-hidden">جارٍ تحميل ${label}</span>
        <div class="route-skeleton-hero skeleton-block"></div>
        <div class="route-skeleton-row">
          <span class="skeleton-block"></span>
          <span class="skeleton-block"></span>
        </div>
        <div class="route-skeleton-row">
          <span class="skeleton-block"></span>
          <span class="skeleton-block"></span>
          <span class="skeleton-block"></span>
        </div>
      </div>
    `;
  }

  function errorHTML(message) {
    return `
      <div class="page">
        <div class="card card-pad">
          ${window.MarsaUI.emptyState({
            icon: "waves",
            title: "أخذت موجة صغيرة الصفحة معها",
            text: message || "حدث خطأ غير متوقع. جرّبي إعادة تحميل المساحة بهدوء.",
            action: `<button class="btn btn-primary" type="button" onclick="location.reload()">إعادة التحميل</button>`
          })}
        </div>
      </div>
    `;
  }

  function paintRoute(route, opts) {
    if (currentRoute && currentRoute !== route) scrollMemo[currentRoute] = window.scrollY;
    const page = window.MarsaPages[route] || window.MarsaPages.home;
    const root = document.getElementById("view-root");
    if (!root || !page) return;
    try {
      cleanupPage();
      if (route === "nursing" && pendingNursingTab) {
        if (window.MarsaPages.nursing) window.MarsaPages.nursing.state.tab = pendingNursingTab;
        pendingNursingTab = null;
      }
      const html = page.render();
      root.innerHTML = html;
      if (typeof page.mount === "function") page.mount(root);
      if (window.MarsaContent) window.MarsaContent.hydrate(root);
      if (window.MarsaProfile) window.MarsaProfile.personalize(root);
      window.MarsaUI.setupReveal(root);
      if (route === "nursing" && window.MarsaGlossary) window.MarsaGlossary.decorate(root);
      if (window.MarsaDecor) window.MarsaDecor.onRoute(route, root);
      updateNavigation(route);
      updateSidebarProgress();
      if (route === "memorial") document.body.classList.add("memorial-mode");
      else document.body.classList.remove("memorial-mode");
      if (currentRoute === "spaces" && route !== "spaces" && window.MarsaWellbeing) {
        window.MarsaWellbeing.stopAmbient(false);
      }

      const shouldScroll = opts.scroll !== false && (!isBooting && route !== currentRoute);
      if (shouldScroll) {
        const restore = backNav ? scrollMemo[route] : null;
        backNav = false;
        if (typeof restore === "number" && restore > 40) {
          window.MarsaUI.scrollToTop("auto");
          requestAnimationFrame(() => {
            requestAnimationFrame(() => window.scrollTo({ top: restore, behavior: "auto" }));
          });
        } else {
          window.MarsaUI.scrollToTop("auto");
        }
      }
      currentRoute = route;
      isBooting = false;
      runAfterRender(route);
    } catch (error) {
      console.error("Marsa could not render this page.", error);
      root.innerHTML = errorHTML();
    }
  }

  function runAfterRender(route) {
    while (afterRender.length) {
      const job = afterRender.shift();
      try {
        job(route);
      } catch (error) {
        console.error("Marsa follow-up failed.", error);
      }
    }
  }

  function whenRendered(callback) {
    afterRender.push(callback);
  }

  function renderRoute(options) {
    const opts = options || {};
    const route = routeFromHash();
    const root = document.getElementById("view-root");
    if (!root) return;
    const token = ++renderToken;
    updateNavigation(route);

    if (window.MarsaPages && window.MarsaPages[route]) {
      paintRoute(route, opts);
      return;
    }

    root.innerHTML = skeletonHTML(route);
    ensureRoute(route)
      .then(() => {
        if (token !== renderToken) return;
        paintRoute(route, opts);
      })
      .catch((error) => {
        if (token !== renderToken) return;
        console.error("Marsa could not load this page.", error);
        root.innerHTML = errorHTML("الصفحة محتاجة ملف من التطبيق مش موجود دلوقتي. جرّبي تفتحيها تاني بعد إعادة التحميل.");
      });
  }

  function go(route) {
    const target = `#/${String(route || "home").replace(/^#?\/?/, "")}`;
    window.MarsaUI.closeModal();
    if (location.hash === target) {
      renderRoute({ scroll: true });
    } else {
      location.hash = target;
    }
  }

  function refresh(options) {
    renderRoute({ scroll: false, ...(options || {}) });
  }

  /* ---------- global clicks ---------- */
  function handleGlobalClick(event) {
    if (event.defaultPrevented) return;

    if (event.target.closest("[data-open-search]")) {
      event.preventDefault();
      openSearch();
      return;
    }

    const quranLink = event.target.closest("[data-open-surah]");
    if (quranLink) {
      event.preventDefault();
      const surah = Number(quranLink.dataset.openSurah || 1);
      const ayah = Number(quranLink.dataset.openAyah || 1);
      whenRendered(() => {
        if (window.MarsaPages.quran && typeof window.MarsaPages.quran.openSurah === "function") {
          window.MarsaPages.quran.openSurah(surah, ayah);
        }
      });
      go("quran");
      return;
    }

    const adhkarLink = event.target.closest("[data-open-adhkar]");
    if (adhkarLink) {
      event.preventDefault();
      const category = adhkarLink.dataset.openAdhkar || "morning";
      whenRendered(() => {
        if (window.MarsaPages.quran && typeof window.MarsaPages.quran.openAdhkar === "function") {
          window.MarsaPages.quran.openAdhkar(category);
        }
      });
      go("quran");
      return;
    }

    const nursingTab = event.target.closest("[data-nursing-tab]");
    if (nursingTab) {
      const tab = nursingTab.dataset.nursingTab || "library";
      setNursingTab(tab);
      const href = nursingTab.getAttribute("href") || "#/nursing";
      if (location.hash === href) {
        event.preventDefault();
        renderRoute({ scroll: true });
      }
      return;
    }

    const copyButton = event.target.closest("[data-copy-text]");
    if (copyButton) {
      event.preventDefault();
      window.MarsaUI.copyText(copyButton.dataset.copyText || "");
      return;
    }

    const routeLink = event.target.closest('a[href^="#/"]');
    if (routeLink && routeLink.getAttribute("href") === location.hash) {
      event.preventDefault();
      renderRoute({ scroll: true });
    }
  }

  function handleRouteChange() {
    window.MarsaUI.closeModal();
    renderRoute({ scroll: true });
  }

  function tickPrayerCountdowns() {
    if (!window.MarsaPrayer) return;
    const next = window.MarsaPrayer.nextPrayer();
    if (!next) return;
    document.querySelectorAll("[data-prayer-countdown]").forEach((element) => {
      element.textContent = window.MarsaPrayer.countdown(next.remainingMs);
    });
    document.querySelectorAll("[data-prayer-next-name]").forEach((element) => {
      element.textContent = next.name;
    });
    document.querySelectorAll("[data-prayer-next-time]").forEach((element) => {
      element.textContent = window.MarsaPrayer.formatTime(next.time);
    });
  }

  /* ============================================================
     Global search — one box over everything saved on this device
     ============================================================ */
  const SEARCH_GROUPS = {
    quran: { label: "القرآن والأدعية", icon: "book" },
    notes: { label: "ملاحظاتي", icon: "note" },
    tasks: { label: "المهام", icon: "list-check" },
    schedule: { label: "جدولي", icon: "calendar" },
    today: { label: "اليوم والتذكيرات", icon: "bell" },
    spaces: { label: "مساحاتي", icon: "layers" },
    sea: { label: "البحر والأحلام", icon: "waves" },
    memorial: { label: "ركن الذكرى", icon: "flame" }
  };

  function flashTarget(selector) {
    const node = document.querySelector(selector);
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    node.classList.add("is-search-hit");
    setTimeout(() => node.classList.remove("is-search-hit"), 2200);
  }

  function goNursing(tab) {
    setNursingTab(tab);
    go("nursing");
  }

  function goSpaces(tab) {
    go("spaces");
    whenRendered(() => {
      if (window.MarsaPages.spaces && typeof window.MarsaPages.spaces.openTab === "function") {
        window.MarsaPages.spaces.openTab(tab);
      }
    });
  }

  function buildSearchIndex() {
    const UI = window.MarsaUI;
    const Store = window.MarsaStore;
    const Life = window.MarsaLifeStore;
    const data = window.MARSA_DATA || {};
    const items = [];
    const add = (group, title, sub, text, run, icon) => {
      if (!title && !text) return;
      items.push({
        group,
        icon: icon || SEARCH_GROUPS[group].icon,
        title: String(title || "").trim(),
        sub: String(sub || "").trim(),
        haystack: UI.normalizeArabic(`${title || ""} ${sub || ""} ${text || ""}`),
        run
      });
    };

    (window.QURAN_INDEX || []).forEach((surah) => {
      add("quran", `سورة ${surah.name}`, `${surah.ayahCount} آية • ${surah.type} • جزء ${surah.juz}`, surah.englishName, () => {
        whenRendered(() => {
          if (window.MarsaPages.quran && window.MarsaPages.quran.openSurah) window.MarsaPages.quran.openSurah(surah.number, 1);
        });
        go("quran");
      });
    });

    ((data.adhkar && data.adhkar.items) || []).forEach((item) => {
      const category = ((data.adhkar.categories || []).find((entry) => entry.id === item.category) || {}).label || "أذكار";
      add("quran", item.title, `${category} • أذكار`, item.text, () => {
        whenRendered(() => {
          if (window.MarsaPages.quran && window.MarsaPages.quran.openAdhkar) window.MarsaPages.quran.openAdhkar(item.category);
        });
        go("quran");
      }, "sun");
    });

    ((data.memorial && data.memorial.duas) || []).forEach((dua) => {
      add("memorial", dua.title, "دعاء", dua.text, () => go("memorial"), "quote");
    });

    ((Store && Store.state.notes) || []).forEach((note) => {
      add("notes", note.title || "بدون عنوان", `${note.category || "عام"} • ${UI.relativeDay(note.updatedAt || note.createdAt)}`, note.body, () => {
        goNursing("notes");
        whenRendered(() => flashTarget(`[data-note-card="${note.id}"]`));
      });
    });

    if (Store && Store.state.tasks) {
      Object.keys(Store.state.tasks).forEach((day) => {
        (Store.state.tasks[day] || []).forEach((task) => {
          add("tasks", task.text, `${task.category || "مهمة"} • ${day === Store.dateKey() ? "اليوم" : day}`, task.text, () => {
            goNursing("tasks");
            whenRendered(() => flashTarget(`[data-task-wrap="${task.id}"]`));
          });
        });
      });
    }

    ((Store && Store.state.sessions) || []).forEach((session) => {
      const dayName = ((data.days || []).find((day) => Number(day.id) === Number(session.day)) || {}).name || "";
      add("schedule", session.title, `${dayName} • ${UI.formatClock(session.start)} • ${session.type || ""}`, session.place, () => {
        if (window.MarsaPages.nursing) window.MarsaPages.nursing.state.activeDay = Number(session.day);
        goNursing("schedule");
      });
    });

    ((Store && Store.state.trips) || []).forEach((trip) => {
      add("sea", trip.name, `${trip.country || ""} • ${trip.tag || "حلم"}`, trip.note, () => go("sea"));
    });

    ((Store && Store.state.memorial && Store.state.memorial.letters) || []).forEach((letter) => {
      add("memorial", "رسالة عزيزة", UI.relativeDay(letter.at), letter.text, () => go("memorial"));
    });

    if (Life && Life.state) {
      (Life.state.journal || []).forEach((entry) => {
        add("spaces", entry.title || "صفحة بلا عنوان", `دفتر الذكريات • ${UI.relativeDay(entry.createdAt || entry.at)}`, entry.body, () => goSpaces("vault"));
      });
      (Life.state.reminders || []).forEach((reminder) => {
        add("today", reminder.title, `تذكير • ${UI.formatTime(reminder.at)}`, reminder.title, () => go("today"), "bell");
      });
      (Life.state.budget && Life.state.budget.expenses ? Life.state.budget.expenses : []).forEach((expense) => {
        add("spaces", expense.title, `مصروف • ${UI.formatNumber(expense.amount)} ج.م`, expense.title, () => goSpaces("budget"), "wallet");
      });
      (Life.state.wishlist || []).forEach((wish) => {
        add("spaces", wish.title, "أمنية في القائمة", wish.title, () => goSpaces("ideas"), "gift");
      });
      (Life.state.capsules || []).forEach((capsule) => {
        add("spaces", capsule.title, "كبسولة زمنية", capsule.title, () => goSpaces("vault"), "clock");
      });
    }

    return items;
  }

  let searchIndex = null;

  function scoreItem(item, query) {
    if (!query) return 0;
    const title = item.haystack;
    const at = title.indexOf(query);
    if (at < 0) return 0;
    return (at === 0 ? 100 : 50) - Math.min(40, title.length - query.length);
  }

  function searchResults(query) {
    if (!searchIndex) searchIndex = buildSearchIndex();
    const normalized = window.MarsaUI.normalizeArabic(query);
    if (!normalized || normalized.length < 2) return [];
    return searchIndex
      .map((item) => ({ item, score: scoreItem(item, normalized) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 40)
      .map((entry) => entry.item);
  }

  function resultsHTML(results, query) {
    if (!query || window.MarsaUI.normalizeArabic(query).length < 2) {
      return `
        <div class="search-hint">
          ${window.MarsaUI.icon("search")}
          <p>اكتبي كلمة واحدة: اسم سورة، ملاحظة، موعد، أو حتى دعاء. البحث بيشتغل من غير نت.</p>
        </div>
      `;
    }
    if (!results.length) {
      return window.MarsaUI.emptyState({
        icon: "search",
        title: "مفيش نتيجة بالكلمة دي",
        text: "جرّبي كلمة أقصر، أو اكتبيها من غير ال التعريف."
      });
    }
    let currentGroup = null;
    const chunks = [];
    results.forEach((item, index) => {
      if (item.group !== currentGroup) {
        currentGroup = item.group;
        chunks.push(`<h4 class="search-group-title">${window.MarsaUI.escapeHTML(SEARCH_GROUPS[item.group].label)}</h4>`);
      }
      chunks.push(`
        <button class="search-result" type="button" data-search-index="${index}">
          <span class="search-result-icon">${window.MarsaUI.icon(item.icon)}</span>
          <span class="search-result-copy">
            <strong>${window.MarsaUI.escapeHTML(item.title)}</strong>
            <small>${window.MarsaUI.escapeHTML(item.sub)}</small>
          </span>
          ${window.MarsaUI.icon("chevron-left")}
        </button>
      `);
    });
    return `<div class="search-results" role="list">${chunks.join("")}</div>`;
  }

  function openSearch() {
    const UI = window.MarsaUI;
    if (!UI) return;
    searchIndex = null;
    let results = [];
    UI.openModal({
      eyebrow: "كل حاجة في مكانها",
      title: "بحث شامل",
      size: "large",
      body: `
        <div class="search-sheet">
          <div class="search-field">
            ${UI.icon("search")}
            <input class="search-input" id="global-search-input" type="search" placeholder="ابحثي في كل مساحتك…" aria-label="بحث شامل" autocomplete="off">
            <kbd>Esc</kbd>
          </div>
          <div class="search-body" id="global-search-body">${resultsHTML([], "")}</div>
        </div>
      `,
      onMount: (panel) => {
        const input = panel.querySelector("#global-search-input");
        const body = panel.querySelector("#global-search-body");
        let active = -1;

        const paint = () => {
          body.innerHTML = resultsHTML(results, input.value);
          active = -1;
        };

        const run = UI.debounce(() => {
          results = searchResults(input.value);
          paint();
        }, 120);

        input.addEventListener("input", run);

        input.addEventListener("keydown", (event) => {
          const buttons = Array.from(body.querySelectorAll("[data-search-index]"));
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!buttons.length) return;
            active = event.key === "ArrowDown"
              ? Math.min(buttons.length - 1, active + 1)
              : Math.max(0, active - 1);
            buttons.forEach((button, index) => button.classList.toggle("is-active", index === active));
            buttons[active].scrollIntoView({ block: "nearest" });
            return;
          }
          if (event.key === "Enter") {
            event.preventDefault();
            const pick = buttons[active >= 0 ? active : 0];
            if (pick) pick.click();
          }
        });

        body.addEventListener("click", (event) => {
          const button = event.target.closest("[data-search-index]");
          if (!button) return;
          const item = results[Number(button.dataset.searchIndex)];
          if (!item) return;
          UI.closeModal();
          setTimeout(() => item.run(), 120);
        });

        setTimeout(() => input.focus({ preventScroll: true }), 60);
      }
    });
  }

  /* ---------- boot ---------- */
  function bindPrefetch() {
    const handler = (event) => {
      const link = event.target.closest("[data-nav]");
      if (!link) return;
      prefetch(link.dataset.nav);
    };
    document.addEventListener("pointerover", handler, { passive: true });
    document.addEventListener("focusin", handler);
  }

  function bindShortcuts() {
    document.addEventListener("keydown", (event) => {
      const isSearchKey = (event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey);
      if (isSearchKey) {
        event.preventDefault();
        openSearch();
        return;
      }
      const active = document.activeElement;
      if (event.key === "/" && active && !/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && !active.isContentEditable) {
        event.preventDefault();
        openSearch();
      }
    });
  }

  function boot() {
    window.MarsaStore.init();
    window.MarsaUI.init();
    window.MarsaUI.setCurrentDateLabels();
    if (window.MarsaAI) window.MarsaAI.init();
    if (window.MarsaSecurity) window.MarsaSecurity.init();
    if (window.MarsaAudio) window.MarsaAudio.init();
    updateSidebarProgress();

    document.addEventListener("click", handleGlobalClick);
    window.addEventListener("hashchange", handleRouteChange);
    bindPrefetch();
    bindShortcuts();

    renderRoute({ scroll: false });
    if (window.MarsaReminders) window.MarsaReminders.init();
    if (window.MarsaQuickExit) window.MarsaQuickExit.bind(document);
    if (window.MarsaSafeTrip) window.MarsaSafeTrip.check();
    tickPrayerCountdowns();
    setInterval(tickPrayerCountdowns, 30000);
    warmBundles();

    window.addEventListener("popstate", () => {
      backNav = true;
    });

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("sw.js")
          .then(watchUpdate)
          .catch((error) => {
            console.info("Marsa service worker was not registered.", error);
          });
      });
    }
  }

  /* لما ينزل إصدار جديد: التطبيق بيفضل شغال زي ما هو، وبنعرض سطر
     صغير تقدر تدوس عليه تحديث. قبل كده الإصدار الجديد كان بياخد مكانه
     على طول في نص الاستخدام. */
  function updateBanner() {
    let banner = document.getElementById("marsa-update");
    if (banner) return banner;
    banner = document.createElement("button");
    banner.id = "marsa-update";
    banner.type = "button";
    banner.className = "marsa-update";
    banner.innerHTML = `<span>في تحديث جديد لمَرْسَى</span><strong>تحديث</strong>`;
    document.body.appendChild(banner);
    requestAnimationFrame(() => banner.classList.add("is-on"));
    return banner;
  }

  function watchUpdate(registration) {
    if (!registration) return;
    const offer = (worker) => {
      if (!worker || !navigator.serviceWorker.controller) return;
      const banner = updateBanner();
      banner.addEventListener(
        "click",
        () => {
          banner.remove();
          worker.postMessage({ type: "marsa-skip-waiting" });
          let reloaded = false;
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (reloaded) return;
            reloaded = true;
            location.reload();
          });
        },
        { once: true }
      );
    };
    if (registration.waiting) offer(registration.waiting);
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed") offer(worker);
      });
    });
  }

  window.MarsaApp = {
    go,
    refresh,
    updateSidebarProgress,
    openSearch,
    loadModule: loadScript,
    whenRendered,
    prefetch,
    get currentRoute() {
      return currentRoute;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();

/* 2.0.0: small UX helpers (lazy images, broken-image fallback, back to top, route enter) */
(function () {
  document.addEventListener("error", (event) => {
    const el = event.target;
    if (el && el.tagName === "IMG") el.classList.add("img-failed");
  }, true);

  function tuneImages(scope) {
    (scope || document).querySelectorAll("img:not([loading])").forEach((img) => {
      if (!img.hasAttribute("fetchpriority")) img.loading = "lazy";
      img.decoding = "async";
    });
  }

  function init() {
    const root = document.getElementById("view-root");
    if (!root) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "to-top";
    btn.setAttribute("aria-label", "للأعلى");
    btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#icon-arrow-up"></use></svg>';
    btn.addEventListener("click", () => {
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    document.body.appendChild(btn);
    let ticking = false;
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        btn.classList.toggle("is-visible", window.scrollY > 900);
        ticking = false;
      });
    }, { passive: true });

    let last = "";
    const observer = new MutationObserver(() => {
      tuneImages(root);
      const route = location.hash;
      if (route !== last) {
        last = route;
        root.classList.remove("route-in");
        void root.offsetWidth;
        root.classList.add("route-in");
      }
    });
    observer.observe(root, { childList: true });
    tuneImages(root);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
