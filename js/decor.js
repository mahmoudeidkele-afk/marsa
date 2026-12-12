/* ============================================================
   Marsa — فن خفيف (decor)
   خلفية ناعمة متحركة + بطاقات رسومات SVG للبحر والقطط والنجوم
   والشمعة + كارت آية/اقتباس في الرئيسية. كله SVG وCSS، بدون صور.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;

  const AYAHS = [
    { text: "وَقُل رَّبِّ زِدْنِي عِلْمًا", src: "طه ١١٤" },
    { text: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", src: "الرعد ٢٨" },
    { text: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", src: "الطلاق ٣" },
    { text: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", src: "الشرح ٦" },
    { text: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", src: "طه ٢٥–٢٦" }
  ];

  const LINES = [
    "البحر بيعلّمنا إن الموج بيعلى ويهدى، وإحنا كمان.",
    "خطوة صغيرة كل يوم أحسن من قفزة مرة في السنة.",
    "خدي نفس عميق، وبعدها كمّلي بهدوء.",
    "القطط بتعرف ترتاح من غير ذنب… خدي منها الدرس."
  ];

  const ART = {
    sea: `
      <svg viewBox="0 0 240 150" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="seaSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#dcecef"/><stop offset="1" stop-color="#f6f1e8"/>
          </linearGradient>
          <linearGradient id="seaDeep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#7eacb6"/><stop offset="1" stop-color="#2f7379"/>
          </linearGradient>
        </defs>
        <rect width="240" height="150" fill="url(#seaSky)"/>
        <circle class="art-sun" cx="186" cy="46" r="17" fill="#e7cf9f"/>
        <path d="M0 96c30-8 60 8 90 0s60-8 90 0 42 4 60 0v54H0Z" fill="url(#seaDeep)" opacity="0.9"/>
        <path class="art-wave" d="M0 108c28-7 56 7 84 0s56-7 84 0 44 4 72 0v42H0Z" fill="#2f7379" opacity="0.55"/>
        <path class="art-wave" d="M0 122c26-6 52 6 78 0s52-6 78 0 46 3 84 0v28H0Z" fill="#174d53" opacity="0.5"/>
        <circle cx="186" cy="46" r="26" fill="#e7cf9f" opacity="0.18"/>
      </svg>`,
    cat: `
      <svg viewBox="0 0 240 150" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="150" fill="#f7f0e4"/>
        <circle cx="60" cy="40" r="34" fill="#efe2cd" opacity="0.7"/>
        <ellipse cx="120" cy="128" rx="46" ry="9" fill="#d9c3a6" opacity="0.35"/>
        <g class="art-tail">
          <path d="M150 120c22-4 30-24 20-40" fill="none" stroke="#8b9b80" stroke-width="9" stroke-linecap="round"/>
        </g>
        <ellipse cx="120" cy="104" rx="34" ry="28" fill="#8b9b80"/>
        <circle cx="120" cy="66" r="26" fill="#9aa98d"/>
        <path d="M98 48l-4-18 18 10Z" fill="#9aa98d"/>
        <path d="M142 48l4-18-18 10Z" fill="#9aa98d"/>
        <circle class="art-eye" cx="110" cy="64" r="3.4" fill="#20383a"/>
        <circle class="art-eye" cx="130" cy="64" r="3.4" fill="#20383a"/>
        <path d="M114 74q6 5 12 0" fill="none" stroke="#20383a" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
        <path d="M104 72l-14 3M104 77l-14 4M136 72l14 3M136 77l14 4" stroke="#20383a" stroke-width="1.4" opacity="0.35" stroke-linecap="round"/>
      </svg>`,
    stars: `
      <svg viewBox="0 0 240 150" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#22404a"/><stop offset="1" stop-color="#3c5f68"/>
          </linearGradient>
        </defs>
        <rect width="240" height="150" fill="url(#nightSky)"/>
        <g class="art-moon">
          <circle cx="178" cy="44" r="18" fill="#f2e3c4"/>
          <circle cx="170" cy="38" r="14" fill="#3c5f68" opacity="0.85"/>
        </g>
        <g fill="#f6f1e8">
          <circle class="art-spark" cx="48" cy="38" r="2.2"/>
          <circle class="art-spark" cx="96" cy="26" r="1.7"/>
          <circle class="art-spark" cx="132" cy="60" r="2"/>
          <circle class="art-spark" cx="70" cy="78" r="1.5"/>
          <circle class="art-spark" cx="206" cy="92" r="1.8"/>
        </g>
        <path d="M0 118c34-10 68 10 102 0s68-10 102 0 30 6 36 4v28H0Z" fill="#174d53" opacity="0.6"/>
        <path d="M40 128q30-22 60 0" fill="none" stroke="#f2e3c4" stroke-width="1.6" opacity="0.5"/>
      </svg>`,
    candle: `
      <svg viewBox="0 0 240 150" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="150" fill="#f7ece6"/>
        <circle class="art-halo" cx="120" cy="58" r="44" fill="#f2cdbf" opacity="0.45"/>
        <rect x="106" y="74" width="28" height="52" rx="7" fill="#fbf7ef" stroke="#e6d8c6"/>
        <path class="art-flame" d="M120 52c7 9 11 14 11 20a11 11 0 0 1-22 0c0-6 4-11 11-20Z" fill="#e2a06a"/>
        <path class="art-flame" d="M120 60c3.6 5 5.6 8 5.6 11.6a5.6 5.6 0 0 1-11.2 0c0-3.6 2-6.6 5.6-11.6Z" fill="#f6e2b8"/>
        <path d="M120 126v10" stroke="#d9c3a6" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="120" cy="138" rx="26" ry="4" fill="#e6d8c6" opacity="0.6"/>
      </svg>`
  };


  const HERO_ART = `
    <svg class="hero-art-fallback" viewBox="0 0 400 520" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e8f1f2"/><stop offset="0.55" stop-color="#f6f1e8"/><stop offset="1" stop-color="#eadfcc"/>
        </linearGradient>
        <linearGradient id="heroSea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fbfc6"/><stop offset="1" stop-color="#2f7379"/>
        </linearGradient>
      </defs>
      <rect width="400" height="520" fill="url(#heroSky)"/>
      <circle cx="292" cy="150" r="52" fill="#e7cf9f" opacity="0.85"/>
      <circle cx="292" cy="150" r="78" fill="#e7cf9f" opacity="0.18"/>
      <path d="M0 300c50-14 100 14 150 0s100-14 150 0 70 8 100 4v216H0Z" fill="url(#heroSea)" opacity="0.95"/>
      <path class="art-wave" d="M0 336c46-12 92 12 138 0s92-12 138 0 76 7 124 2v182H0Z" fill="#2f7379" opacity="0.5"/>
      <path class="art-wave" d="M0 382c44-11 88 11 132 0s88-11 132 0 80 6 136 2v136H0Z" fill="#174d53" opacity="0.45"/>
      <g opacity="0.9">
        <path d="M150 300l26 0 -6 14h-14Z" fill="#fbf7ef"/>
        <path d="M163 262v38" stroke="#fbf7ef" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M163 264l30 30h-30Z" fill="#fbf7ef" opacity="0.85"/>
      </g>
      <g fill="#f6f1e8" opacity="0.9">
        <circle class="art-spark" cx="86" cy="96" r="2.6"/>
        <circle class="art-spark" cx="126" cy="140" r="2"/>
        <circle class="art-spark" cx="60" cy="176" r="1.7"/>
      </g>
    </svg>`;

  const CARDS = [
    { id: "sea", art: ART.sea, title: "البحر", note: "أشياء تحبيها", href: "#/sea" },
    { id: "cat", art: ART.cat, title: "القطط", note: "دلع قطتك", href: "#/spaces?tab=wellbeing" },
    { id: "stars", art: ART.stars, title: "الشعر والحكايات", note: "روايات وقصص قصيرة", href: "#/novels" },
    { id: "candle", art: ART.candle, title: "ركن الذكرى", note: "شمعة ودعاء لمَن تُحبين", href: "#/memorial" }
  ];

  function dayIndex() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    return Math.floor((now - start) / 86400000);
  }

  /* ---------- الخلفية ---------- */

  function buildAmbient() {
    if (document.querySelector(".art-ambient")) return;
    const layer = document.createElement("div");
    layer.className = "art-ambient";
    layer.setAttribute("aria-hidden", "true");
    const stars = Array.from({ length: 26 }, (_, index) => {
      const left = (index * 37) % 97;
      const top = (index * 53) % 88;
      const delay = ((index * 0.7) % 4.5).toFixed(1);
      const size = index % 5 === 0 ? 4 : 3;
      return `<span class="art-star" style="left:${left}%;top:${top}%;width:${size}px;height:${size}px;animation-delay:-${delay}s"></span>`;
    }).join("");
    layer.innerHTML = `
      <span class="art-glow art-glow-a"></span>
      <span class="art-glow art-glow-b"></span>
      <span class="art-glow art-glow-c"></span>
      <div class="art-stars">${stars}</div>
    `;
    document.body.insertBefore(layer, document.body.firstChild);
  }

  /* ---------- بطاقات الفن + الاقتباس ---------- */

  function artStripHTML() {
    const cards = CARDS.map((card) => `
      <a class="art-card art-${card.id}" href="${UI.escapeAttr(card.href)}">
        ${card.art}
        <span class="art-card-copy">
          <strong>${UI.escapeHTML(card.title)}</strong>
          <small>${UI.escapeHTML(card.note)}</small>
        </span>
      </a>
    `).join("");

    const index = dayIndex();
    const ayah = AYAHS[index % AYAHS.length];
    const line = LINES[index % LINES.length];
    return `
      <section class="art-strip" aria-label="أشياء تحبيها">${cards}</section>
      <section class="art-quote reveal" aria-label="آية اليوم">
        <span class="art-quote-mark">${UI.icon("quote")}</span>
        <p class="art-quote-ayah">${UI.escapeHTML(ayah.text)}</p>
        <p class="art-quote-src">${UI.escapeHTML(ayah.src)}</p>
        <p class="art-quote-line">${UI.escapeHTML(line)}</p>
      </section>
    `;
  }

  function paintHeroArt(root) {
    const frame = root.querySelector(".hero-photo-frame");
    if (!frame || frame.querySelector(".hero-art-fallback")) return;
    const img = frame.querySelector("img");
    const swap = () => {
      if (!frame.querySelector(".hero-art-fallback")) {
        frame.insertAdjacentHTML("afterbegin", HERO_ART);
      }
      if (img) img.style.display = "none";
    };
    if (!img) {
      swap();
      return;
    }
    if (img.complete && img.naturalWidth === 0) swap();
    else img.addEventListener("error", swap, { once: true });
  }

  function decorateHome(root) {
    if (!root) return;
    if (root.querySelector(".art-strip")) return;
    const page = root.querySelector(".home-page");
    if (!page) return;
    paintHeroArt(root);
    const hero = page.querySelector(".home-hero");
    const holder = document.createElement("div");
    holder.innerHTML = artStripHTML();
    const fragment = document.createDocumentFragment();
    while (holder.firstChild) fragment.appendChild(holder.firstChild);
    if (hero && hero.nextSibling) page.insertBefore(fragment, hero.nextSibling);
    else page.appendChild(fragment);
  }

  function onRoute(route, root) {
    buildAmbient();
    if (route === "home") decorateHome(root);
  }

  window.MarsaDecor = { onRoute, buildAmbient };
})();
