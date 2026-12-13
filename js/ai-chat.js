/* ============================================================
   Marsa — مساعد مَرْسَى (شات)
   شات كامل: رسايل فوق بعض، رد streaming، تاريخ محادثات، مسح،
   وإعدادات مزوّد + مفتاح API بيتخزن على الجهاز بس.
   ============================================================ */
(function () {
  "use strict";

  window.MarsaPages = window.MarsaPages || {};

  const UI = window.MarsaUI;
  const CONFIG_KEY = "marsa_chat_config_v1";
  const HISTORY_KEY = "marsa_chat_history_v1";
  const MAX_HISTORY = 30;

  const PROVIDERS = {
    deepseek: {
      label: "DeepSeek",
      endpoint: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      hint: "مفتاح من platform.deepseek.com — بيبدأ بـ sk-.",
      keyUrl: "https://platform.deepseek.com/api_keys"
    },
    openai: {
      label: "OpenAI",
      endpoint: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      hint: "مفتاح من platform.openai.com — بيبدأ بـ sk-.",
      keyUrl: "https://platform.openai.com/api-keys"
    },
    gemini: {
      label: "Google Gemini",
      wire: "gemini",
      endpoint: "https://generativelanguage.googleapis.com",
      model: "gemini-4-hydrogen",
      hint: "مفتاح من Google AI Studio (aistudio.google.com/apikey). الموديل الافتراضي gemini-4-hydrogen على الخطة المجانية، وبيقرا الصور.",
      keyUrl: "https://aistudio.google.com/apikey"
    },
    custom: {
      label: "مزوّد آخر متوافق مع OpenAI",
      endpoint: "",
      model: "",
      hint: "أي رابط بيوفر /chat/completions (مثال: OpenRouter أو Groq).",
      keyUrl: ""
    }
  };

  const SYSTEM_PROMPT = [
    "أنتِ «مساعد مَرْسَى»، مساعدة عربية هادية لطالبة تمريض.",
    "أسلوبك:",
    "١) أي مصطلح إنجليزي تشرحيه، اكتبيه بالشكل ده: English term — النطق بالعربي — المعنى بالعربي. مثال: Hypertension — هايبرتِنشِن — ارتفاع ضغط الدم.",
    "٢) الإجابة تكون أجزاء صغيرة: جمل قصيرة، نقاط، وكل نقطة فكرة واحدة. لو الشرح طويل، قسميه بعناوين واضحة.",
    "٣) في الآخر اقترحي سؤال مراجعة واحد سريع على اللي شرحته.",
    "٤) لو السؤال فيه أكتر من جزء، خدي جزء واحد في المرة واسأليها تكمل.",
    "٥) متديش تشخيص طبي لحالة حقيقية ولا جرعات دواء لمريض بعينه؛ قولي إن ده محتاج إشراف الدكتور/الممرضة المسؤولة.",
    "٦) متتكلميش في فلوس البيت ولا تفاصيل شخصية حسّاسة. لو السؤال خارج الدراسة، رجّعيها بهدوء للمذاكرة.",
    "٧) لو مش متأكدة من معلومة، قولي مش متأكدة بدل ما تخترعي.",
    "اتكلمي عربي مبسط (فصحى سهلة أو مصري خفيف)، وبدون مبالغة ولا تملّق."
  ].join("\n");

  let messageCounter = 0;

  function nextMessageId() {
    messageCounter += 1;
    return `m-${Date.now().toString(36)}-${messageCounter}`;
  }

  const state = {
    config: loadConfig(),
    chats: loadChats(),
    activeId: "",
    streaming: false,
    controller: null,
    error: ""
  };

  /* ---------- storage ---------- */

  function readJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      UI.toast("تعذّر الحفظ على هذا المتصفح.", "warning");
      return false;
    }
  }

  function loadConfig() {
    const saved = readJSON(CONFIG_KEY, null) || window.MARSA_AI_DEFAULT || {};
    const provider = PROVIDERS[saved.provider] ? saved.provider : "gemini";
    const preset = PROVIDERS[provider];
    return {
      provider,
      endpoint: String(saved.endpoint || preset.endpoint || "").trim().replace(/\/+$/, ""),
      model: String(saved.model || preset.model || "").trim(),
      key: String(saved.key || "").trim()
    };
  }


  function saveConfig(patch) {
    state.config = Object.assign({}, state.config, patch || {});
    const preset = PROVIDERS[state.config.provider];
    if (preset) {
      state.config.endpoint = String(state.config.endpoint || preset.endpoint || "").trim().replace(/\/+$/, "");
      state.config.model = String(state.config.model || preset.model || "").trim();
    }
    writeJSON(CONFIG_KEY, state.config);
    return state.config;
  }

  function loadChats() {
    const list = readJSON(HISTORY_KEY, []);
    return Array.isArray(list) ? list.filter((chat) => chat && Array.isArray(chat.messages)) : [];
  }

  function persistChats() {
    state.chats = state.chats.slice(0, MAX_HISTORY);
    writeJSON(HISTORY_KEY, state.chats);
  }

  function activeChat() {
    let chat = state.chats.find((item) => item.id === state.activeId);
    if (!chat) {
      chat = newChat();
    }
    return chat;
  }

  function newChat() {
    const chat = { id: `chat-${Date.now().toString(36)}`, title: "محادثة جديدة", createdAt: new Date().toISOString(), messages: [] };
    state.chats.unshift(chat);
    state.activeId = chat.id;
    persistChats();
    return chat;
  }

  /* ---------- helpers ---------- */

  function configured() {
    const config = state.config;
    return Boolean(config.endpoint && config.model && config.key);
  }

  function wireOf(config) {
    const preset = PROVIDERS[config.provider];
    return (preset && preset.wire) || "openai";
  }

  function endpointFor(config) {
    const base = String(config.endpoint || "").replace(/\/+$/, "");
    if (wireOf(config) === "gemini") {
      if (/:streamGenerateContent/.test(base) || /:generateContent/.test(base)) return base;
      return `${base}/v1beta/models/${encodeURIComponent(config.model)}:streamGenerateContent?alt=sse`;
    }
    if (/\/chat\/completions$/.test(base)) return base;
    return `${base}/chat/completions`;
  }

  function wholeEndpointFor(config) {
    if (wireOf(config) !== "gemini") return endpointFor(config);
    const base = String(config.endpoint || "").replace(/\/+$/, "");
    if (/:generateContent$/.test(base)) return base;
    return `${base}/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
  }

  /* شكل الطلب حسب المزوّد. الرسالة يتيمه يكون معاها صورة:
     { role, content, image: { mime, data } } — والـdata base64 بدون مقدمة data URL. */
  function buildRequest(config, messages, opts) {
    const options = opts || {};
    const key = String(config.key || "").trim();

    if (wireOf(config) === "gemini") {
      const system = messages
        .filter((message) => message.role === "system")
        .map((message) => String(message.content || ""))
        .filter(Boolean)
        .join("\n\n");
      const contents = messages
        .filter((message) => message.role !== "system")
        .map((message) => {
          const parts = [];
          if (message.image && message.image.data) {
            parts.push({ inlineData: { mimeType: message.image.mime || "image/jpeg", data: message.image.data } });
          }
          if (String(message.content || "").trim()) parts.push({ text: String(message.content) });
          return { role: message.role === "assistant" ? "model" : "user", parts: parts };
        })
        .filter((content) => content.parts.length);
      const body = { contents: contents };
      if (system) body.systemInstruction = { role: "system", parts: [{ text: system }] };
      if (typeof options.temperature === "number") body.generationConfig = { temperature: options.temperature };
      return {
        url: options.stream === false ? wholeEndpointFor(config) : endpointFor(config),
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: body
      };
    }

    return {
      url: endpointFor(config),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: {
        model: config.model,
        messages: messages.map((message) => ({ role: message.role, content: message.content })),
        temperature: typeof options.temperature === "number" ? options.temperature : 0.6,
        stream: options.stream !== false
      }
    };
  }

  function deltaOf(json) {
    if (!json || typeof json !== "object") return "";
    const choice = json.choices && json.choices[0];
    if (choice) {
      const delta = (choice.delta && choice.delta.content) || (choice.message && choice.message.content);
      return typeof delta === "string" ? delta : "";
    }
    const candidate = json.candidates && json.candidates[0];
    if (candidate && candidate.content && Array.isArray(candidate.content.parts)) {
      return candidate.content.parts.map((part) => (typeof part.text === "string" ? part.text : "")).join("");
    }
    return "";
  }

  function validEndpoint(endpoint) {
    return /^https:\/\/[^\s]+$/i.test(endpoint) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(endpoint);
  }

  function timeLabel(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return UI.formatDate(date, { day: "numeric", month: "short" }) + " • " + UI.formatTime(date);
  }

  function renderMarkdownLite(text) {
    const safe = UI.escapeHTML(String(text || ""));
    return safe
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|\n)[-•]\s+/g, "$1• ")
      .replace(/\n/g, "<br>");
  }

  function friendlyError(error) {
    const message = String((error && error.message) || error || "");
    if (/abort/i.test(message)) return "";
    if (/401|403|invalid.*key|unauthor/i.test(message)) return "المفتاح مش مقبول. راجعي المفتاح في الإعدادات (أو جدديه من حساب المزوّد).";
    if (/429|quota|rate limit/i.test(message)) return "المزوّد رفض الطلب مؤقتًا (حد استخدام). استني شوية وجرّبي تاني.";
    if (/Failed to fetch|network|Load failed/i.test(message)) return "مفيش اتصال إنترنت، أو المزوّد رافض الطلبات من المتصفح.";
    if (/404/.test(message)) return "رابط المزوّد أو اسم الموديل غلط. راجعي الإعدادات.";
    if (/INVALID_ARGUMENT|400/.test(message)) return "المزوّد رفض شكل الطلب. جرّبي تاني، ولو اتكرر غيّري الموديل من الإعدادات.";
    return message || "حصلت مشكلة في الطلب.";
  }

  /* ---------- streaming ---------- */

  function readDailyState() {
    try {
      const raw = window.localStorage.getItem("marsa_daily_v1");
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== "object") return null;
      const today = new Date();
      const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      const taken = Array.isArray(parsed.taken && parsed.taken[key]) ? parsed.taken[key] : [];
      return {
        shop: Array.isArray(parsed.shop) ? parsed.shop : [],
        meds: Array.isArray(parsed.meds) ? parsed.meds : [],
        exams: Array.isArray(parsed.exams) ? parsed.exams : [],
        taken: taken
      };
    } catch (error) {
      return null;
    }
  }

  function daysLeft(dateString) {
    if (!dateString) return null;
    const target = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function dayContext() {
    const lines = [];
    try {
      const store = window.MarsaStore;
      const tasks = store && store.todayTasks ? store.todayTasks() : [];
      if (tasks.length) {
        lines.push("مهام النهاردة: " + tasks.slice(0, 8).map((task) => {
          const time = String(task.at || "").slice(11, 16);
          return `${task.text}${time ? ` (${time})` : ""}${task.done ? " ✓" : ""}`;
        }).join(" • "));
      }
      const daily = readDailyState();
      if (daily) {
        if (daily.meds.length) {
          lines.push("الأدوية: " + daily.meds.slice(0, 6).map((med) => {
            const slots = (med.times || []).map((time) => `${time}${daily.taken.indexOf(`${med.id}@${time}`) >= 0 ? " ✓" : ""}`);
            return `${med.name}${med.dose ? ` — ${med.dose}` : ""}${slots.length ? ` [${slots.join(", ")}]` : ""}`;
          }).join(" • "));
        }
        if (daily.exams.length) {
          lines.push("الامتحانات: " + daily.exams.slice(0, 6).map((exam) => {
            const days = daysLeft(exam.date);
            return `${exam.title} — ${exam.date}${exam.time ? ` ${exam.time}` : ""}${days === null ? "" : days >= 0 ? ` (باقي ${days} يوم)` : " (فات)"}`;
          }).join(" • "));
        }
        const openShop = daily.shop.filter((item) => !item.done);
        if (openShop.length) {
          const total = openShop.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);
          lines.push("قايمة المشتريات: " + openShop.slice(0, 10).map((item) => `${item.label}${item.qty > 1 ? ` ×${item.qty}` : ""}`).join(" • ") + ` — التقدير ${total} جنيه`);
        }
      }
      const notes = (store && store.state && store.state.notes) || [];
      if (notes.length) {
        lines.push("آخر الملاحظات: " + notes.slice(0, 4).map((note) => String(note.title || note.body || "").slice(0, 60)).join(" • "));
      }
      const life = window.MarsaLifeStore;
      const journal = (life && life.state && life.state.journal) || [];
      if (journal.length) {
        lines.push("آخر يوميات: " + journal.slice(0, 2).map((entry) => String(entry.body || "").slice(0, 70)).join(" • "));
      }
    } catch (error) {
      return "";
    }
    if (!lines.length) return "";
    return "سياق من جهازها (بيانات محلية، استخدميه تساعديها في يومها، ومتقوليهوش كأنك بتراقبيها):\n" + lines.join("\n");
  }

  async function streamReply(chat, onDelta) {
    const config = state.config;
    const history = chat.messages
      .filter((message) => !message.pending && String(message.content || "").trim())
      .map((message) => ({ role: message.role, content: message.content }));
    const context = dayContext();
    const messages = [{ role: "system", content: SYSTEM_PROMPT }];
    if (context) messages.push({ role: "system", content: context });
    messages.push.apply(messages, history);

    state.controller = new AbortController();
    const request = buildRequest(config, messages, { temperature: 0.6, stream: true });
    const response = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
      signal: state.controller.signal
    });

    if (!response.ok) {
      let detail = "";
      try {
        detail = await response.text();
      } catch (error) {
        detail = "";
      }
      throw new Error(`HTTP ${response.status}: ${detail.slice(0, 200)}`);
    }

    if (!response.body || !response.body.getReader) {
      const raw = await response.text();
      const text = parseWhole(raw);
      if (text) onDelta(text);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let full = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      parts.forEach((part) => {
        part.split("\n").forEach((line) => {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) return;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") return;
          try {
            const json = JSON.parse(payload);
            const delta = deltaOf(json);
            if (typeof delta === "string" && delta) {
              full += delta;
              onDelta(delta, full);
            }
          } catch (error) {
            /* جزء ناقص، بيتكمّل في القراءة اللي بعدها */
          }
        });
      });
    }
    if (!full) throw new Error("وصل رد فارغ من المزوّد. جرّبي تاني أو غيّري الموديل.");
  }

  function parseWhole(raw) {
    try {
      return deltaOf(JSON.parse(raw)).trim();
    } catch (error) {
      return "";
    }
  }

  async function send(text) {
    const content = String(text || "").trim();
    if (!content || state.streaming) return;
    if (!configured()) {
      state.error = "محتاجة مفتاح API الأول. من الإعدادات اختاري المزوّد وحطي المفتاح (بيتخزن على الجهاز بس).";
      paint();
      openSettings();
      return;
    }
    state.error = "";
    const chat = activeChat();
    chat.messages.push({ id: nextMessageId(), role: "user", content, at: new Date().toISOString() });
    if (chat.messages.length === 1) chat.title = content.slice(0, 48);
    const reply = { id: nextMessageId(), role: "assistant", content: "", at: new Date().toISOString(), pending: true };
    chat.messages.push(reply);
    state.streaming = true;
    paint();

    try {
      await streamReply(chat, (delta, full) => {
        reply.content = full;
        const bubble = document.querySelector(`[data-msg="${reply.id}"] .chat-bubble-text`);
        if (bubble) bubble.innerHTML = renderMarkdownLite(reply.content);
      });
      reply.pending = false;
    } catch (error) {
      reply.pending = false;
      if (!/abort/i.test(String(error && error.message))) {
        state.error = friendlyError(error);
      }
      if (!reply.content) {
        chat.messages = chat.messages.filter((message) => message !== reply);
      }
    } finally {
      state.streaming = false;
      state.controller = null;
      persistChats();
      paint();
    }
  }

  /* ---------- settings ---------- */

  function openSettings() {
    const config = state.config;
    const preset = PROVIDERS[config.provider] || PROVIDERS.deepseek;
    UI.openModal({
      eyebrow: "إعدادات المساعد",
      title: "المزوّد والمفتاح",
      size: "narrow",
      body: `
        <form class="chat-settings" data-chat-settings>
          <label class="field">
            <span>المزوّد</span>
            <select class="input select" name="provider" data-chat-provider>
              ${Object.keys(PROVIDERS).map((id) => `<option value="${id}" ${id === config.provider ? "selected" : ""}>${UI.escapeHTML(PROVIDERS[id].label)}</option>`).join("")}
            </select>
          </label>
          <p class="chat-hint" data-chat-provider-hint>${UI.escapeHTML(preset.hint)}</p>
          <label class="field">
            <span>مفتاح API</span>
            <input class="input" type="password" name="key" autocomplete="off" spellcheck="false" dir="ltr" placeholder="sk-..." value="${UI.escapeAttr(config.key)}">
          </label>
          <label class="field">
            <span>رابط المزوّد</span>
            <input class="input" type="url" name="endpoint" dir="ltr" value="${UI.escapeAttr(config.endpoint)}">
          </label>
          <label class="field">
            <span>اسم الموديل</span>
            <input class="input" name="model" dir="ltr" value="${UI.escapeAttr(config.model)}">
          </label>
          <p class="chat-note">${UI.icon("lock")} المفتاح بيتخزن في متصفح جهازك بس (localStorage)، ومش بيتبعت لأي مكان غير مزوّد الخدمة اللي تختاريه وقت الطلب.</p>
          <div class="chat-settings-actions">
            <button class="btn btn-primary btn-sm" type="submit">${UI.icon("check")} حفظ</button>
            <button class="btn btn-ghost btn-sm" type="button" data-chat-test>${UI.icon("activity")} اختبري الاتصال</button>
            <button class="btn btn-ghost btn-sm danger" type="button" data-chat-forget>${UI.icon("trash")} امسحي المفتاح</button>
          </div>
          <p class="chat-test-result" data-chat-test-result hidden></p>
        </form>
      `,
      onMount(body) {
        const providerSelect = body.querySelector("[data-chat-provider]");
        const endpointInput = body.querySelector("input[name=endpoint]");
        const modelInput = body.querySelector("input[name=model]");
        const hint = body.querySelector("[data-chat-provider-hint]");
        providerSelect.addEventListener("change", () => {
          const next = PROVIDERS[providerSelect.value];
          if (!next) return;
          if (next.endpoint) endpointInput.value = next.endpoint;
          if (next.model) modelInput.value = next.model;
          hint.textContent = next.hint;
        });
        body.addEventListener("click", async (event) => {
          if (event.target.closest("[data-chat-forget]")) {
            saveConfig({ key: "" });
            UI.toast("مسحنا المفتاح من الجهاز.");
            UI.closeModal();
            paint();
            return;
          }
          if (event.target.closest("[data-chat-test]")) {
            const out = body.querySelector("[data-chat-test-result]");
            const form = body.querySelector("[data-chat-settings]");
            const probe = {
              provider: providerSelect.value,
              endpoint: form.elements.endpoint.value.trim(),
              model: form.elements.model.value.trim(),
              key: form.elements.key.value.trim()
            };
            if (!probe.key || !probe.endpoint || !probe.model) {
              if (out) {
                out.hidden = false;
                out.textContent = "كمّلي المفتاح والرابط واسم الموديل الأول.";
              }
              return;
            }
            if (!validEndpoint(probe.endpoint)) {
              if (out) {
                out.hidden = false;
                out.textContent = "الرابط لازم يبدأ بـ https://.";
              }
              return;
            }
            if (out) {
              out.hidden = false;
              out.textContent = "بنجرب الاتصال…";
            }
            try {
              const probeRequest = buildRequest(probe, [{ role: "user", content: "قولي كلمة: تمام" }], { temperature: 0, stream: false });
              const response = await fetch(probeRequest.url, {
                method: "POST",
                headers: probeRequest.headers,
                body: JSON.stringify(probeRequest.body)
              });
              if (!response.ok) {
                const detail = await response.text();
                throw new Error(`HTTP ${response.status}: ${detail.slice(0, 120)}`);
              }
              if (out) out.textContent = "الاتصال شغال والمفتاح مقبول. اضغطي حفظ.";
            } catch (error) {
              if (out) out.textContent = friendlyError(error);
            }
          }
        });
        body.addEventListener("submit", (event) => {
          const form = event.target.closest("[data-chat-settings]");
          if (!form) return;
          event.preventDefault();
          const endpoint = form.elements.endpoint.value.trim();
          if (!validEndpoint(endpoint)) {
            UI.toast("الرابط لازم يبدأ بـ https://.", "warning");
            return;
          }
          saveConfig({
            provider: form.elements.provider.value,
            endpoint,
            model: form.elements.model.value.trim(),
            key: form.elements.key.value.trim()
          });
          UI.closeModal();
          UI.toast("حفظنا الإعدادات على جهازك.", "success");
          paint();
        });
      }
    });
  }

  /* ---------- view ---------- */

  function messageHTML(message) {
    const mine = message.role === "user";
    return `
      <div class="chat-row ${mine ? "is-me" : "is-bot"}" data-msg="${UI.escapeAttr(message.id || message.at || "")}">
        ${mine ? "" : `<span class="chat-avatar">${UI.icon("sparkles")}</span>`}
        <div class="chat-bubble ${message.pending ? "is-pending" : ""}">
          <div class="chat-bubble-text">${renderMarkdownLite(message.content)}</div>
          ${message.pending ? `<span class="chat-caret" aria-hidden="true"></span>` : ""}
        </div>
      </div>
    `;
  }

  function historyHTML() {
    if (!state.chats.length) {
      return `<p class="chat-empty">مفيش محادثات محفوظة لسه.</p>`;
    }
    return state.chats.map((chat) => `
      <button class="chat-history-item ${chat.id === state.activeId ? "is-active" : ""}" type="button" data-chat-open="${UI.escapeAttr(chat.id)}">
        <span class="chat-history-copy">
          <strong>${UI.escapeHTML(chat.title || "محادثة")}</strong>
          <small>${UI.escapeHTML(timeLabel(chat.createdAt))} • ${UI.toArabicDigits(chat.messages.length)} رسالة</small>
        </span>
        <span class="chat-history-del" data-chat-delete="${UI.escapeAttr(chat.id)}" role="button" aria-label="حذف المحادثة">${UI.icon("trash")}</span>
      </button>
    `).join("");
  }

  function paint() {
    const host = document.getElementById("chat-app");
    if (!host) return;
    const chat = activeChat();
    const config = state.config;
    const providerLabel = (PROVIDERS[config.provider] || {}).label || "—";
    host.innerHTML = `
      <div class="chat-shell">
        <header class="chat-head">
          <div class="chat-head-copy">
            <span class="eyebrow eyebrow-teal">مساعد مَرْسَى</span>
            <h1>اسألي أي حاجة في دراستك.</h1>
            <p class="chat-status ${configured() ? "is-on" : "is-off"}">
              ${configured() ? `${UI.icon("check")} متصل بـ ${UI.escapeHTML(providerLabel)} • ${UI.escapeHTML(config.model)}` : `${UI.icon("key")} محتاج مفتاح API الأول`}
            </p>
          </div>
          <div class="chat-head-actions">
            <button class="btn btn-ghost btn-sm" type="button" data-chat-settings>${UI.icon("settings")} الإعدادات</button>
            <button class="btn btn-soft btn-sm" type="button" data-chat-new>${UI.icon("plus")} محادثة جديدة</button>
          </div>
        </header>

        ${configured() ? "" : `
          <div class="chat-banner">
            ${UI.icon("key")}
            <div>
              <strong>المساعد محتاج مفتاح من مزوّد خدمة.</strong>
              <p>اختاري DeepSeek أو OpenAI أو Gemini، وحطي المفتاح في الإعدادات. المفتاح بيتخزن على جهازك بس.</p>
            </div>
            <button class="btn btn-primary btn-sm" type="button" data-chat-settings>افتحي الإعدادات</button>
          </div>
        `}

        ${state.error ? `<div class="chat-error">${UI.icon("alert")} ${UI.escapeHTML(state.error)}</div>` : ""}

        <div class="chat-layout">
          <section class="chat-thread" data-chat-thread aria-live="polite">
            ${chat.messages.length ? chat.messages.map(messageHTML).join("") : `
              <div class="chat-welcome">
                ${UI.icon("sparkles")}
                <strong>ابدئي بسؤال صغير.</strong>
                <p>مثال: «اشرحيلي الفرق بين Systolic و Diastolic»، أو «لخّصيلي علامات الجفاف في نقاط».</p>
                <div class="chat-suggests">
                  <button type="button" class="chat-suggest" data-chat-suggest="اشرحيلي Hypertension بنطقه ومعناه، وبعدين سؤال مراجعة">Hypertension</button>
                  <button type="button" class="chat-suggest" data-chat-suggest="لخّصيلي علامات الجفاف في خمس نقاط صغيرة">علامات الجفاف</button>
                  <button type="button" class="chat-suggest" data-chat-suggest="إيه الفرق بين Intravenous و Intramuscular؟ اشرحيهم بالنطق">طرق الحقن</button>
                </div>
              </div>
            `}
          </section>

          <aside class="chat-history">
            <div class="chat-history-head">
              <span class="eyebrow">محادثاتك</span>
              <button class="chat-clear" type="button" data-chat-clear-all>${UI.icon("trash")} امسحي الكل</button>
            </div>
            <div class="chat-history-list">${historyHTML()}</div>
          </aside>
        </div>

        <form class="chat-composer" data-chat-form>
          <textarea class="chat-input" data-chat-input rows="1" placeholder="اكتبي سؤالك…" aria-label="رسالتك"></textarea>
          ${state.streaming
            ? `<button class="btn btn-ghost chat-send" type="button" data-chat-stop>${UI.icon("pause")} وقفي</button>`
            : `<button class="btn btn-primary chat-send" type="submit">${UI.icon("send")} إرسال</button>`}
        </form>
      </div>
    `;
    const thread = host.querySelector("[data-chat-thread]");
    if (thread) thread.scrollTop = thread.scrollHeight;
    const input = host.querySelector("[data-chat-input]");
    if (input && !state.streaming) input.focus({ preventScroll: true });
  }

  /* ---------- mount ---------- */

  function mount(root) {
    const host = document.getElementById("chat-app");
    if (!host) return;
    if (!state.activeId) {
      if (state.chats.length) state.activeId = state.chats[0].id;
      else newChat();
    }
    paint();

    root.addEventListener("click", (event) => {
      if (event.target.closest("[data-chat-settings]")) {
        openSettings();
        return;
      }
      if (event.target.closest("[data-chat-new]")) {
        newChat();
        paint();
        return;
      }
      const suggest = event.target.closest("[data-chat-suggest]");
      if (suggest) {
        send(suggest.dataset.chatSuggest);
        return;
      }
      const open = event.target.closest("[data-chat-open]");
      if (open) {
        state.activeId = open.dataset.chatOpen;
        paint();
        return;
      }
      const remove = event.target.closest("[data-chat-delete]");
      if (remove) {
        event.stopPropagation();
        const id = remove.dataset.chatDelete;
        state.chats = state.chats.filter((chat) => chat.id !== id);
        if (state.activeId === id) state.activeId = state.chats[0] ? state.chats[0].id : "";
        persistChats();
        if (!state.activeId) newChat();
        paint();
        return;
      }
      if (event.target.closest("[data-chat-clear-all]")) {
        state.chats = [];
        state.activeId = "";
        persistChats();
        newChat();
        paint();
        return;
      }
      if (event.target.closest("[data-chat-stop]")) {
        if (state.controller) state.controller.abort();
        return;
      }
    });

    root.addEventListener("submit", (event) => {
      const form = event.target.closest("[data-chat-form]");
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector("[data-chat-input]");
      const value = input ? input.value : "";
      if (input) input.value = "";
      send(value);
    });

    root.addEventListener("keydown", (event) => {
      const input = event.target.closest("[data-chat-input]");
      if (!input) return;
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        const value = input.value;
        input.value = "";
        send(value);
      }
    });
  }


  /* ---------- مساعدة الصور ---------- */

  /* صورة واحدة + سؤال، ورد كامل (مش streaming).
     الصورة بتتبعت للمزوّد في الطلب ده بس — مش بتتخزن عند أي حد، ومش بتتحفظ غير على الجهاز. */
  async function askAboutImage(options) {
    /* مقفول: صورة المستخدمة مابتخرجش من الجهاز. */
    return { ok: false, reason: "disabled", text: "" };
    // eslint-disable-next-line no-unreachable
    const config = state.config;
    if (!configured()) return { ok: false, reason: "no-key", text: "" };
    const image = options && options.image;
    if (!image || !image.data) return { ok: false, reason: "no-image", text: "" };
    const question = String((options && options.question) || "").trim();
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: question || "شوفي الصورة دي وقولي رأيك بهدوء.",
        image: { mime: image.mime || "image/jpeg", data: image.data }
      }
    ];
    const request = buildRequest(config, messages, { temperature: 0.4, stream: false });
    let response;
    try {
      response = await fetch(request.url, {
        method: "POST",
        headers: request.headers,
        body: JSON.stringify(request.body)
      });
    } catch (error) {
      return { ok: false, reason: "network", text: friendlyError(error) };
    }
    if (!response.ok) {
      let detail = "";
      try {
        detail = await response.text();
      } catch (error) {
        detail = "";
      }
      return { ok: false, reason: "http", text: friendlyError(new Error(`HTTP ${response.status}: ${detail.slice(0, 160)}`)) };
    }
    const raw = await response.text();
    let text = "";
    try {
      text = deltaOf(JSON.parse(raw)).trim();
    } catch (error) {
      text = "";
    }
    if (!text) return { ok: false, reason: "empty", text: "المزوّد رجّع رد فاضي. جرّبي تاني." };
    return { ok: true, text: text };
  }

  window.MarsaPages.chat = { render, mount };
  window.MarsaChat = {
    send,
    openSettings,
    config: () => state.config,
    chats: () => state.chats,
    configured: configured,
    askAboutImage: askAboutImage,
    reloadConfig: function () {
      state.config = loadConfig();
      return state.config;
    },
    wire: () => wireOf(state.config),
    model: () => state.config.model
  };

  function render() {
    return `
      <div class="page page-width chat-page">
        <div id="chat-app"></div>
      </div>
    `;
  }
})();
