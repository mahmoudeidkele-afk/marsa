/* ============================================================
   Marsa — قارئ مريح
   بيقسّم أي نص طويل (ملخص PDF، ملاحظة، محاضرة) لأجزاء صغيرة،
   جزء واحد في الشاشة، مع ملخص سريع وأسئلة على الجزء — بدون إنترنت.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const CHUNK_CHARS = 430;
  const PROGRESS_KEY = "marsa_reader_progress_v1";

  const AR_STOP = ("في من على عن إلى الى مع هذا هذه ذلك التي الذي اللي كان كانت يكون تكون " +
    "كل بعض غير بين بعد قبل حتى ثم أو و لكن إن أن لا ما هو هي هم نحن أنا انت أنت " +
    "قد لقد كما عند عندما منذ خلال حول دون سوف لم لن ليس ليست فيه فيها منه منها له لها " +
    "the and for with that this from are was were has have had not but you your can will " +
    "shall may might must into than then them they there their what when which who whom " +
    "how why all any each also such more most other some about over under between both").split(/\s+/);

  const stopSet = new Set(AR_STOP);

  function normalize(value) {
    return String(value || "")
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/ة/g, "ه")
      .toLowerCase();
  }

  function words(value) {
    return normalize(value)
      .split(/[^a-z0-9\u0600-\u06FF]+/)
      .filter((word) => word.length > 2 && !stopSet.has(word));
  }

  /* ---------- chunking ---------- */

  function splitSentences(text) {
    const out = [];
    String(text || "")
      .replace(/\r/g, "")
      .split(/\n+/)
      .forEach((paragraph) => {
        const clean = paragraph.replace(/[ \t]+/g, " ").trim();
        if (!clean) return;
        const parts = clean.match(/[^.!?؟؛]+[.!?؟؛]*/g) || [clean];
        parts.forEach((part) => {
          const sentence = part.trim();
          if (sentence) out.push(sentence);
        });
      });
    return out;
  }

  function hardSplit(sentence, size) {
    const chunks = [];
    let rest = sentence;
    while (rest.length > size) {
      let cut = rest.lastIndexOf(" ", size);
      if (cut < size * 0.5) cut = size;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
    return chunks;
  }

  function chunk(text, size) {
    const limit = Number(size) || CHUNK_CHARS;
    const sentences = splitSentences(text);
    const chunks = [];
    let buffer = "";
    sentences.forEach((sentence) => {
      const pieces = sentence.length > limit * 1.8 ? hardSplit(sentence, limit) : [sentence];
      pieces.forEach((piece) => {
        if (!buffer) {
          buffer = piece;
          return;
        }
        if ((buffer.length + piece.length + 1) <= limit) {
          buffer = `${buffer} ${piece}`;
        } else {
          chunks.push(buffer);
          buffer = piece;
        }
      });
    });
    if (buffer) chunks.push(buffer);
    return chunks.filter((item) => item.trim().length);
  }

  /* ---------- offline summary ---------- */

  function summarize(text, maxSentences) {
    const limit = Number(maxSentences) || 5;
    const sentences = splitSentences(text);
    if (sentences.length <= limit) return sentences.join(" ");
    const freq = new Map();
    words(text).forEach((word) => {
      freq.set(word, (freq.get(word) || 0) + 1);
    });
    const scored = sentences.map((sentence, index) => {
      const tokens = words(sentence);
      const score = tokens.reduce((total, word) => total + (freq.get(word) || 0), 0) / Math.sqrt(tokens.length || 1);
      return { sentence, index, score };
    });
    return scored
      .slice()
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .sort((a, b) => a.index - b.index)
      .map((item) => item.sentence)
      .join(" ");
  }

  /* ---------- progress memory ---------- */

  function docKey(doc) {
    const seed = `${doc.title || ""}|${String(doc.text || "").length}|${String(doc.text || "").slice(0, 40)}`;
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 1000000007;
    }
    return `doc-${hash}`;
  }

  function loadProgress(key) {
    try {
      const raw = window.localStorage.getItem(PROGRESS_KEY);
      const all = raw ? JSON.parse(raw) : {};
      return Number(all[key] || 0);
    } catch (error) {
      return 0;
    }
  }

  function saveProgress(key, index) {
    try {
      const raw = window.localStorage.getItem(PROGRESS_KEY);
      const all = raw ? JSON.parse(raw) : {};
      all[key] = index;
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
    } catch (error) { /* private mode */ }
  }

  /* ---------- quiz on a chunk ---------- */

  function seededOrder(seed, length) {
    let hash = 0;
    const value = String(seed || "");
    for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 1000000007;
    const order = Array.from({ length }, (_, index) => index);
    for (let i = length - 1; i > 0; i -= 1) {
      hash = (hash * 1103515245 + 12345) % 2147483648;
      const j = hash % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function quizFor(text) {
    const glossary = window.MarsaGlossary;
    if (!glossary) return [];
    const found = glossary.detect(text).slice(0, 3);
    const pool = glossary.terms;
    return found.map((term, index) => {
      const distractors = pool
        .filter((item) => item.id !== term.id)
        .filter((item) => item.tag === term.tag)
        .concat(pool.filter((item) => item.id !== term.id))
        .filter((item, position, list) => list.findIndex((entry) => entry.id === item.id) === position)
        .slice(index, index + 3);
      const answers = [term.ar].concat(distractors.map((item) => item.ar));
      const order = seededOrder(`${term.id}-${text.length}`, answers.length);
      const options = order.map((position) => answers[position]);
      const correct = order.indexOf(0);
      return { term, options, correct };
    });
  }

  /* ---------- modal ---------- */

  let session = null;

  function paint() {
    const body = document.querySelector("#app-modal #modal-body [data-rd]");
    if (!body || !session) return;
    const total = session.chunks.length;
    const index = session.index;
    const text = session.chunks[index] || "";
    const percent = Math.round(((index + 1) / total) * 100);
    const minutes = Math.max(1, Math.round(text.split(/\s+/).length / 180));

    body.innerHTML = `
      <div class="rd-top">
        <span class="rd-eyebrow">قارئ مريح • جزء واحد في المرة</span>
        <div class="rd-meta">
          <span class="rd-step">الجزء ${UI.toArabicDigits(index + 1)} من ${UI.toArabicDigits(total)}</span>
          <span class="rd-dot">•</span>
          <span>${UI.toArabicDigits(minutes)} دقيقة قراءة</span>
          <span class="rd-dot">•</span>
          <span>${UI.toArabicDigits(text.length)} حرف</span>
        </div>
        <div class="rd-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
          <span style="width:${percent}%"></span>
        </div>
      </div>
      <article class="rd-body" data-rd-body>${UI.escapeHTML(text).replace(/\n/g, "<br>")}</article>
      <div class="rd-terms" data-rd-terms hidden></div>
      <div class="rd-quiz" data-rd-quiz hidden></div>
      <div class="rd-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-rd-prev ${index === 0 ? "disabled" : ""}>${UI.icon("chevron-right")} السابق</button>
        <button class="btn btn-soft btn-sm" type="button" data-rd-summary>${UI.icon("layers")} ملخص الجزء</button>
        <button class="btn btn-soft btn-sm" type="button" data-rd-quiz-toggle>${UI.icon("list-check")} أسئلة الجزء</button>
        <button class="btn btn-primary btn-sm" type="button" data-rd-next>${index + 1 >= total ? "خلصتِ" : "التالي"} ${UI.icon("chevron-left")}</button>
      </div>
      <div class="rd-foot">
        <button class="btn btn-ghost btn-xs" type="button" data-rd-restart>${UI.icon("rotate")} من الأول</button>
        <span class="rd-saved">${index + 1 >= total ? "آخر جزء في الملف" : "مكانك محفوظ، تقدري ترجعي في أي وقت"}</span>
      </div>
    `;

    const glossary = window.MarsaGlossary;
    if (glossary) glossary.decorate(body.querySelector("[data-rd-body]"));
    saveProgress(session.key, index);
  }

  function open(doc) {
    const text = String((doc && doc.text) || "").trim();
    if (!text) {
      UI.toast("مفيش نص للقراءة.", "warning");
      return;
    }
    const chunks = chunk(text, doc.chunkSize);
    const key = docKey({ title: doc.title, text });
    const saved = loadProgress(key);
    session = {
      title: doc.title || "قراءة",
      text,
      chunks,
      key,
      index: Math.min(Math.max(0, saved), chunks.length - 1)
    };

    UI.openModal({
      eyebrow: doc.source || "قارئ مريح",
      title: session.title,
      size: "reader",
      body: `<div class="rd" data-rd></div>`,
      onMount(body, dialog) {
        const root = body.querySelector("[data-rd]");
        if (!root) return;
        paint();

        body.addEventListener("click", (event) => {
          if (!session) return;
          if (event.target.closest("[data-rd-prev]")) {
            session.index = Math.max(0, session.index - 1);
            paint();
            return;
          }
          if (event.target.closest("[data-rd-next]")) {
            if (session.index + 1 >= session.chunks.length) {
              UI.toast("وصلتِ لآخر جزء في الملف. تمام.", "success");
              dialog.close();
              return;
            }
            session.index += 1;
            paint();
            return;
          }
          if (event.target.closest("[data-rd-restart]")) {
            session.index = 0;
            paint();
            return;
          }
          if (event.target.closest("[data-rd-summary]")) {
            const box = body.querySelector("[data-rd-terms]");
            const text = session.chunks[session.index] || "";
            const short = summarize(text, 3);
            if (box) {
              box.hidden = false;
              box.innerHTML = `
                <span class="eyebrow">ملخص الجزء (بدون إنترنت)</span>
                <p class="rd-summary">${UI.escapeHTML(short || text)}</p>
                <span class="rd-note">ملخص آلي بيختار أهم الجمل من نصك، مش بديل عن قراءة المحاضرة.</span>
              `;
              if (window.MarsaGlossary) window.MarsaGlossary.decorate(box);
            }
            return;
          }
          if (event.target.closest("[data-rd-quiz-toggle]")) {
            const box = body.querySelector("[data-rd-quiz]");
            if (!box) return;
            if (!box.hidden) {
              box.hidden = true;
              return;
            }
            const text = session.chunks[session.index] || "";
            const questions = quizFor(text);
            box.hidden = false;
            if (!questions.length) {
              box.innerHTML = `<span class="eyebrow">أسئلة الجزء</span><p class="rd-note">الجزء ده مفيش فيه مصطلحات إنجليزية مسجلة عندنا، فمفيش سؤال جاهز. جرّبي جزء تاني.</p>`;
              return;
            }
            box.innerHTML = `
              <span class="eyebrow">أسئلة الجزء</span>
              ${questions.map((question, qIndex) => `
                <div class="rd-q" data-rd-q="${qIndex}">
                  <p class="rd-q-text">إيه معنى <strong>${UI.escapeHTML(question.term.en)}</strong>؟</p>
                  <div class="rd-q-options">
                    ${question.options.map((option, optionIndex) => `<button class="rd-q-option" type="button" data-rd-q-answer="${qIndex}:${optionIndex}">${UI.escapeHTML(option)}</button>`).join("")}
                  </div>
                  <p class="rd-q-feedback" hidden></p>
                </div>
              `).join("")}
            `;
            box.dataset.questions = "1";
            return;
          }
          const answer = event.target.closest("[data-rd-q-answer]");
          if (answer) {
            const [qIndex, optionIndex] = answer.dataset.rdQAnswer.split(":").map(Number);
            const text = session.chunks[session.index] || "";
            const question = quizFor(text)[qIndex];
            if (!question) return;
            const wrap = answer.closest("[data-rd-q]");
            if (!wrap || wrap.dataset.done === "1") return;
            wrap.dataset.done = "1";
            const ok = optionIndex === question.correct;
            wrap.querySelectorAll("[data-rd-q-answer]").forEach((button, index) => {
              button.disabled = true;
              if (index === question.correct) button.classList.add("is-correct");
              else if (index === optionIndex) button.classList.add("is-wrong");
            });
            const feedback = wrap.querySelector(".rd-q-feedback");
            if (feedback) {
              feedback.hidden = false;
              feedback.innerHTML = ok
                ? `صح. <strong>${UI.escapeHTML(question.term.en)}</strong> تُنطق ${UI.escapeHTML(question.term.say)}.`
                : `الإجابة الصح: ${UI.escapeHTML(question.term.ar)}. تُنطق ${UI.escapeHTML(question.term.say)}.`;
            }
          }
        });
      },
      onClose() {
        session = null;
      }
    });
  }

  window.MarsaReader = {
    open,
    chunk,
    summarize,
    quizFor
  };
})();
