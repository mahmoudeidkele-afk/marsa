/* ============================================================
   Marsa — AI layer
   A keyless free assistant by default, plus optional BYOK
   OpenAI-compatible providers. A local fallback keeps the
   assistant useful when the network is unavailable.
   ============================================================ */
(function () {
  "use strict";

  const UI = window.MarsaUI;
  const SESSION_KEY = "marsa_ai_session_v1";
  const DEVICE_KEY = "marsa_ai_device_v1";
  const nativePending = Object.create(null);

  function settleNativeAi(id, raw) {
    const pending = nativePending[id];
    if (!pending) return;
    clearTimeout(pending.timer);
    delete nativePending[id];
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (error) {
      data = null;
    }
    if (data && data.status) {
      pending.resolve({
        ok: Boolean(data.ok),
        status: Number(data.status),
        text: String(data.body || "")
      });
      return;
    }
    pending.reject(new Error(data && data.error ? data.error : "تعذّر إكمال طلب المساعد من التطبيق."));
  }

  const nativeApi = window.MarsaNative || (window.MarsaNative = {});
  nativeApi._aiResult = settleNativeAi;

  const PRESETS = {
    marsa: {
      label: "مساعد مَرْسَى (مجاني)",
      endpoint: "https://text.pollinations.ai/openai",
      model: "openai-fast",
      keyless: true,
      hint: "جاهز مباشرةً بدون مفتاح. أول رد قد يستغرق بعض الثواني، وتوجد إجابة محلية عند انقطاع الإنترنت."
    },
    openai: {
      label: "OpenAI",
      endpoint: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      hint: "مفتاح OpenAI يبدأ عادةً بـ sk-."
    },
    openrouter: {
      label: "OpenRouter",
      endpoint: "https://openrouter.ai/api/v1",
      model: "openai/gpt-4o-mini",
      hint: "مناسب للتجربة، ويدعم عدة مزوّدين بمفتاح واحد."
    },
    groq: {
      label: "Groq",
      endpoint: "https://api.groq.com/openai/v1",
      model: "llama-3.3-70b-versatile",
      hint: "استجابة سريعة، ويعمل عبر واجهة متوافقة مع OpenAI."
    },
    google: {
      label: "Google Gemini",
      endpoint: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-2.5-flash",
      hint: "استخدمي مفتاح Google AI Studio مع نقطة النهاية المتوافقة."
    },
    custom: {
      label: "مزوّد آخر / متوافق",
      endpoint: "",
      model: "",
      hint: "أي نقطة نهاية تدعم /chat/completions وتسمح بطلبات المتصفح."
    }
  };

  const DEFAULT_CONFIG = {
    provider: "marsa",
    endpoint: PRESETS.marsa.endpoint,
    model: PRESETS.marsa.model,
    key: "",
    remember: false
  };

  const SYSTEM_PROMPTS = {
    assistant: "أنتِ «مساعد مَرْسَى»، مساعدة عربية هادئة وذكية لطالبة تمريض. أجيبي بالعربية الفصحى المبسطة أو المصرية الخفيفة حسب رسالتها، باختصار ودفء، دون تملّق مفرط. لا تقومي بدور طبيب أو تشخيص شخصي. عند الأسئلة الطبية، قدّمي معلومات تعليمية عامة وحثّي على اتباع سياسة الكلية والمشرف. إذا طُلب ملخص، نظّميه بنقاط. إذا لم تعرفي شيئًا فقولي ذلك.",
    study: window.MARSA_LIFE_DATA.aiPrompts.study + " النص الحالي هو محاضرة أو ملاحظة دراسية. استخدمي العناوين والنقاط، واكتبي المصطلحات الإنجليزية بين قوسين عند الحاجة.",
    ideas: window.MARSA_LIFE_DATA.aiPrompts.ideas,
    writes: window.MARSA_LIFE_DATA.aiPrompts.writes,
    photo: window.MARSA_LIFE_DATA.aiPrompts.photo,
    clinical: window.MARSA_LIFE_DATA.aiPrompts.clinical,
    budget: "أنتِ مساعدة مالية لطيفة لطالبة. حلّلي أرقام الميزانية دون إحراج أو حكم، واقترحي ثلاث خطوات صغيرة قابلة للتنفيذ بالعربية. ذكّري أن هذه ليست نصيحة مالية رسمية."
  };

  const conversation = {
    messages: []
  };

  const state = {
    config: loadConfig(),
    busy: false
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function readJSON(storage, key) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function loadConfig() {
    const session = readJSON(window.sessionStorage, SESSION_KEY);
    const device = readJSON(window.localStorage, DEVICE_KEY);
    const source = session || device || {};
    const merged = Object.assign({}, DEFAULT_CONFIG, clone(source));
    if (merged.provider === "marsa") {
      merged.endpoint = PRESETS.marsa.endpoint;
      merged.model = PRESETS.marsa.model;
      merged.key = "";
    }
    if (!merged.key && !(PRESETS[merged.provider] && PRESETS[merged.provider].keyless)) {
      return Object.assign({}, DEFAULT_CONFIG);
    }
    return merged;
  }

  function saveConfig(config) {
    const keyless = Boolean(PRESETS[config.provider] && PRESETS[config.provider].keyless);
    const clean = {
      provider: config.provider || "custom",
      endpoint: String(config.endpoint || "").trim().replace(/\/+$/, ""),
      model: String(config.model || "").trim(),
      key: keyless ? "" : String(config.key || "").trim(),
      remember: Boolean(config.remember)
    };
    if (!clean.key && !keyless) {
      clearConfig();
      return Object.assign({}, DEFAULT_CONFIG);
    }
    state.config = clean;
    try {
      if (clean.remember) {
        window.localStorage.setItem(DEVICE_KEY, JSON.stringify(clean));
        window.sessionStorage.removeItem(SESSION_KEY);
      } else {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(clean));
        window.localStorage.removeItem(DEVICE_KEY);
      }
    } catch (error) {
      console.warn("Marsa AI settings could not be stored.", error);
      UI.toast("تعذّر حفظ إعدادات AI على هذا المتصفح", "warning");
    }
    document.dispatchEvent(new CustomEvent("marsa:ai-config", { detail: { configured: isConfigured() } }));
    return state.config;
  }

  function clearConfig() {
    state.config = clone(DEFAULT_CONFIG);
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
      window.localStorage.removeItem(DEVICE_KEY);
    } catch (error) {
      /* noop */
    }
    document.dispatchEvent(new CustomEvent("marsa:ai-config", { detail: { configured: isConfigured() } }));
  }

  function isKeyless(provider) {
    const selected = provider || state.config.provider;
    return Boolean(PRESETS[selected] && PRESETS[selected].keyless);
  }

  function isConfigured() {
    const config = state.config;
    return Boolean(config.endpoint && config.model && (isKeyless(config.provider) || config.key));
  }

  function maskedKey() {
    const key = state.config.key || "";
    if (!key) return "غير مُضاف";
    if (key.length <= 8) return "مفتاح محفوظ";
    return `${key.slice(0, 4)}••••${key.slice(-4)}`;
  }

  function chatUrl(endpoint) {
    const base = String(endpoint || "").trim().replace(/\/+$/, "");
    if (!base) return "";
    if (/\/chat\/completions$/i.test(base)) return base;
    return `${base}/chat/completions`;
  }

  function nativeAvailable() {
    return Boolean(window.MarsaAndroid && typeof window.MarsaAndroid.aiRequest === "function");
  }

  function nativePost(url, headers, body, timeout) {
    return new Promise((resolve, reject) => {
      const id = `ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
      const timer = setTimeout(() => {
        if (nativePending[id]) {
          delete nativePending[id];
          reject(new Error("timeout"));
        }
      }, timeout + 4000);
      nativePending[id] = { resolve, reject, timer };
      try {
        window.MarsaAndroid.aiRequest(url, JSON.stringify(headers || {}), body, id);
      } catch (error) {
        clearTimeout(timer);
        delete nativePending[id];
        reject(error);
      }
    });
  }

  function validateEndpoint(endpoint) {
    try {
      const url = new URL(String(endpoint || ""));
      if (!["https:", "http:"].includes(url.protocol)) return false;
      if (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname)) return false;
      return true;
    } catch (error) {
      return false;
    }
  }

  function friendlyError(error) {
    const message = String(error && error.message ? error.message : error || "");
    if (/failed to fetch|networkerror|network request failed|cors/i.test(message)) {
      return "تعذّر الوصول إلى المزوّد. تأكدي من الاتصال، ومن أن نقطة النهاية تسمح بطلبات المتصفح (CORS).";
    }
    if (/401|unauthorized|invalid api key|incorrect api key/i.test(message)) {
      return "المفتاح غير صالح أو غير مصرّح له. راجعي إعدادات AI.";
    }
    if (/429|rate limit|quota/i.test(message)) {
      return "تم بلوغ حد الاستخدام أو لا توجد رصيد كافٍ لدى المزوّد. جرّبي لاحقًا أو راجعي حسابك.";
    }
    if (/timeout|aborted/i.test(message)) {
      return "استغرقت الإجابة وقتًا طويلًا. جرّبي مرة أخرى بنص أقصر.";
    }
    return message || "حدث خطأ غير متوقع في مساعد AI.";
  }

  function extractText(data) {
    if (!data) return "";
    const choice = data.choices && data.choices[0];
    if (!choice) return "";
    const content = choice.message && choice.message.content;
    if (typeof content === "string") return content.trim();
    if (Array.isArray(content)) {
      return content.map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part.text === "string") return part.text;
        return "";
      }).join("").trim();
    }
    if (typeof choice.text === "string") return choice.text.trim();
    return "";
  }

  async function request(messages, options) {
    const opts = options || {};
    const config = Object.assign({}, state.config, opts.config || {});
    if (!config.key && !isKeyless(config.provider)) throw new Error("أضيفي مفتاح API أولًا من إعدادات AI.");
    if (!validateEndpoint(config.endpoint)) throw new Error("نقطة النهاية غير صالحة. استخدمي رابطًا يبدأ بـ https.");
    if (!config.model) throw new Error("أضيفي اسم الموديل في إعدادات AI.");

    const controller = new AbortController();
    const defaultTimeout = isKeyless(config.provider) ? 35000 : 95000;
    const timeout = opts.timeout || defaultTimeout;
    const timer = setTimeout(() => controller.abort(), timeout);
    const headers = { "Content-Type": "application/json" };
    if (config.key && !isKeyless(config.provider)) headers.Authorization = `Bearer ${config.key}`;
    if (config.provider === "openrouter") {
      headers["HTTP-Referer"] = location.origin;
      headers["X-Title"] = "Marsa";
    }

    try {
      const payload = JSON.stringify({
        model: config.model,
        messages,
        temperature: opts.temperature === undefined ? 0.7 : opts.temperature,
        max_tokens: opts.maxTokens || 1200,
        stream: false
      });
      const response = nativeAvailable()
        ? await nativePost(chatUrl(config.endpoint), headers, payload, timeout)
        : await fetch(chatUrl(config.endpoint), {
            method: "POST",
            headers,
            signal: controller.signal,
            body: payload
          }).then(async (webResponse) => ({
            ok: webResponse.ok,
            status: webResponse.status,
            text: await webResponse.text()
          }));

      const raw = response.text;
      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (error) {
        data = null;
      }

      if (!response.ok) {
        const providerMessage = data && data.error && (data.error.message || data.error.code);
        throw new Error(providerMessage || `HTTP ${response.status}: ${String(raw || "").slice(0, 220)}`);
      }

      const text = extractText(data);
      if (!text) throw new Error("وصل رد فارغ من المزوّد. جرّبي موديلًا آخر أو أعدي المحاولة.");
      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  function lastUserText(messages) {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const item = messages[index];
      if (item && item.role === "user" && item.content) return String(item.content).trim();
    }
    return "";
  }

  function trimLine(value, size) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    if (text.length <= size) return text;
    return `${text.slice(0, Math.max(20, size - 1)).trim()}…`;
  }

  function localSummary(prompt) {
    const marker = prompt.search(/النص(?:\s+التالي)?\s*[:：]/);
    let source = marker >= 0 ? prompt.slice(marker).replace(/^النص(?:\s+التالي)?\s*[:：]\s*/, "") : prompt;
    const colon = source.indexOf(":");
    if (marker < 0 && colon >= 0 && colon < 90) source = source.slice(colon + 1);
    source = source.replace(/^(?:من فضلك\s*)?(?:لخّصي|لخصي|اعملي ملخص|ملخص)(?:\s+لي|\s+لى)?(?:\s+النص|\s+المحاضرة|\s+التالي|\s+التالية)*\s*[:：]?\s*/i, "").trim();
    const lines = source
      .split(/[.!?؟\n]+/)
      .map((line) => line.replace(/^[-•*\d٠-٩.\s]+/, "").trim())
      .filter((line) => line.length > 12)
      .slice(0, 9);
    if (lines.length < 2) {
      return "لم أجد نصًا كافيًا لألخّصه. الصقي محتوى المحاضرة كاملًا بعد جملة «لخّصي»، وسأرتّبه لك في نقاط.";
    }
    const points = lines.slice(1, 7).map((line) => `- ${trimLine(line, 180)}`).join("\n");
    return [
      "**الفكرة العامة**",
      trimLine(lines[0], 220),
      "",
      "**النقاط الأساسية**",
      points || `- ${trimLine(lines[1], 180)}`,
      "",
      "**أسئلة مراجعة**",
      "1. ما الفكرة الأساسية التي يربطها هذا الجزء؟",
      "2. ما المصطلحان الأهم فيها، وكيف يختلفان؟",
      "3. كيف يمكن تطبيق هذا المفهوم في موقف تمريضي واقعي؟"
    ].join("\n");
  }

  function localAnswer(messages) {
    const prompt = lastUserText(messages);
    const text = prompt.toLowerCase();
    if (!prompt) return "اكتبي سؤالك وسأساعدك بخطوات صغيرة وواضحة.";

    if (/^(مرحبا|مرحبًا|أهلا|أهلًا|السلام|هاي|hello|hi)(?=\s|$|[،.!؟])/i.test(prompt)) {
      return "أهلًا 🌿\nأنا مساعد مَرْسَى. اسأليني عن محاضرة، فكرة، صياغة، أو تنظيم يومك، وأنا هنا بهدوء.";
    }
    if (/فرق/.test(prompt) && /ألم/.test(prompt) && /(حاد|مزمن|مزمنة)/.test(prompt)) {
      return [
        "**الألم الحاد**",
        "يبدأ سريعًا بعد إصابة أو التهاب، ويكون موضعه واضحًا غالبًا، ويخف مع العلاج.",
        "",
        "**الألم المزمن**",
        "يستمر عادةً أكثر من ٣ أشهر، وقد يستمر بعد شفاء السبب الأولي، ويحتاج تقييمًا متعدد الجوانب.",
        "",
        "**للمراجعة**",
        "المدة، السبب، طبيعة الألم، وأثره على النوم والحركة هي أول ما تسألين عنه.",
        "",
        "هذه معلومات تعليمية عامة، وليست تشخيصًا."
      ].join("\n");
    }
    if (/(مراجعة|ذاكرة|مذاكرة|محاضرة)/.test(prompt) && /(٢٥|25|دقيق)/.test(prompt)) {
      return [
        "**مراجعة في ٢٥ دقيقة**",
        "1. ٥ دقائق: اقرئي العناوين والمصطلحات فقط.",
        "2. ١٠ دقائق: اشرحي الفكرة بصوتك كأنك تشرحينها لزميلة.",
        "3. ٥ دقائق: اكتبي خمسة أسئلة قصيرة من الذاكرة.",
        "4. ٥ دقائق: راجعي الإجابات وسجّلي نقطة تحتاج تثبيتًا غدًا.",
        "",
        "قاعدة لطيفة: لا تفتحي الملاحظات في العشر دقائق الأخيرة."
      ].join("\n");
    }
    if (/(مراجعة|مذاكرة|محاضرة|اختبار|امتحان)/.test(prompt) && !/(لخّص|ملخص|نص)/.test(prompt)) {
      return [
        "**خطة مراجعة قصيرة**",
        "1. ابدئي بسؤال واحد: ما الفكرة التي يجب أن أخرج بها من هذه الجلسة؟",
        "2. راجعي المصطلحات والعناوين أولًا، ثم اشرحي الفكرة بصوتك دون فتح الملاحظات.",
        "3. اختمي بثلاثة أسئلة قصيرة، وسجّلي نقطة واحدة تراجعينها غدًا.",
        "",
        "إذا أخبرتني بالمادة والوقت المتاح، سأرتّب لك الجلسة بدقة أكبر."
      ].join("\n");
    }
    if (/تصوير|صورة|كاميرا/.test(prompt)) {
      return [
        "**ثلاث لقطات هادئة**",
        "1. **تفصيل قريب:** قطرة ماء على ورقة أو نافذة، بإضاءة جانبية خفيفة وخلفية ضبابية.",
        "2. **ظل وضوء:** وقفي قرب نافذة واتركي نصف الإطار مظلمًا؛ التقطي من مستوى العين.",
        "3. **حياة يومية:** يدك تمسك كتابًا أو كوب شاي مع خلفية بحرية أو نبات، من زاوية منخفضة قليلًا.",
        "",
        "اختاري لقطة واحدة فقط وكرّريها بثلاث زوايا؛ هذا أفضل من عشرين صورة متفرقة."
      ].join("\n");
    }
    if (/ميزانية|مصاريف|فلوس|مبلغ/.test(prompt)) {
      return [
        "**ثلاث خطوات للميزانية**",
        "1. اكتبي المصاريف الثابتة أولًا: مواصلات، كتب، إنترنت.",
        "2. افصلي مبلغًا صغيرًا للطوارئ لا تلمسينه إلا للضرورة.",
        "3. حدّدي سقفًا أسبوعيًا للمصاريف المرنة، وراجعي الرقم كل خميس.",
        "",
        "هذه خطوات تنظيمية عامة وليست نصيحة مالية رسمية."
      ].join("\n");
    }
    if (/أفكار|اقترح|فكرة/.test(prompt)) {
      return [
        "**ست أفكار خفيفة**",
        "1. نزهة قصيرة بلا هاتف لمدة ٢٠ دقيقة.",
        "2. صفحة واحدة في دفتر: «ما الشيء الذي أريد تركه هذا الأسبوع؟»",
        "3. تجربة وصفة بسيطة وتصويرها من زاوية واحدة فقط.",
        "4. قائمة تشغيل هادئة لمذاكرة بلا كلمات.",
        "5. رسالة امتنان لشخص لم تشكريه منذ وقت.",
        "6. ترتيب ركن صغير في الغرفة قبل النوم."
      ].join("\n");
    }
    if (/اكتبي|صياغة|رسالة|بوست|كابشن/.test(prompt)) {
      return [
        "**مسودة قصيرة**",
        "أحيانًا نحتاج أن نتوقف قليلًا، لا لنبتعد، بل لنسمع أنفسنا بوضوح. 🌿",
        "",
        "هذه مجرد مسودة؛ أخبريني بالمناسبة والأسلوب (رسمي، دافئ، قصير) وسأعيد صياغتها."
      ].join("\n");
    }
    if (/لخّص|ملخص|محاضرة|نص/.test(prompt)) {
      return localSummary(prompt);
    }
    if (/ألم|صداع|حرارة|دواء|جرعة|مرض|طبي|تمريض/.test(text)) {
      return [
        "أفهم أن السؤال طبي. لا أستطيع تشخيص حالتك أو تحديد جرعة لك.",
        "اذكري لي إن كان السؤال تعليميًا (مثل تعريف أو خطوات إجراء) وسأساعدك بمعلومات عامة، مع ضرورة مراجعة المشرف أو الطبيب.",
        "في الأعراض الشديدة أو المفاجئة، تواصلي مع الطوارئ أو جهة صحية فورًا."
      ].join("\n");
    }

    return [
      "أنا الآن في **الوضع المحلي** لأن الاتصال بالمساعد السحابي لم يكتمل.",
      "يمكنني مساعدتك في:",
      "- تلخيص نص محاضرة لصقه بعد كلمة «لخّصي».",
      "- ترتيب مراجعة في ٢٥ دقيقة.",
      "- اقتراح أفكار أو مسودة كتابة.",
      "- خطوات تنظيم ميزانية بسيطة.",
      "",
      "اكتبي طلبك بتفصيل أكثر، أو جرّبي مرة أخرى عندما يعود الإنترنت."
    ].join("\n");
  }

  async function ask(messages, options) {
    try {
      return await request(messages, options || {});
    } catch (error) {
      const config = Object.assign({}, state.config, options && options.config ? options.config : {});
      if (!isKeyless(config.provider)) throw new Error(friendlyError(error));
      return `${localAnswer(messages)}\n\n— وصلتك هذه الإجابة من الوضع المحلي في مَرْسَى.`;
    }
  }

  async function chat(input, options) {
    const messages = Array.isArray(input)
      ? input
      : [
          { role: "system", content: options && options.system ? options.system : SYSTEM_PROMPTS.assistant },
          { role: "user", content: String(input || "") }
        ];
    return ask(messages, options || {});
  }

  function chunkText(text, size) {
    const value = String(text || "").replace(/\r/g, "").trim();
    const chunks = [];
    let cursor = 0;
    const limit = Math.max(2000, size || 16000);
    while (cursor < value.length && chunks.length < 5) {
      let end = Math.min(value.length, cursor + limit);
      if (end < value.length) {
        const breakPoint = Math.max(value.lastIndexOf("\n", end), value.lastIndexOf(".", end));
        if (breakPoint > cursor + limit * 0.55) end = breakPoint + 1;
      }
      chunks.push(value.slice(cursor, end));
      cursor = end;
    }
    return chunks;
  }

  async function summarize(text, options) {
    const source = String(text || "").trim();
    if (!source) throw new Error("لا يوجد نص لملخّصه.");
    const opts = options || {};
    const chunks = chunkText(source, 17000);
    if (chunks.length <= 1) {
      const prompt = `لخّصي النص التالي بالعربية. ابدئي بجملة واحدة تصف الفكرة العامة، ثم ٥ إلى ٨ نقاط أساسية، ثم ٣ أسئلة مراجعة. لا تضيفي معلومات غير موجودة.\n\nالنص:\n${source}`;
      return chat(prompt, { system: SYSTEM_PROMPTS.study, maxTokens: 1400, temperature: 0.35 });
    }

    const partials = [];
    for (let index = 0; index < chunks.length; index += 1) {
      if (opts.onProgress) opts.onProgress(index + 1, chunks.length);
      const partial = await chat(`لخّصي هذا الجزء (${index + 1} من ${chunks.length}) من المحاضرة في نقاط قصيرة، واحتفظي بالمصطلحات المهمة:\n\n${chunks[index]}`, {
        system: SYSTEM_PROMPTS.study,
        maxTokens: 700,
        temperature: 0.3
      });
      partials.push(partial);
    }
    if (opts.onProgress) opts.onProgress(chunks.length, chunks.length);
    return chat(`هذه ملخصات أجزاء من محاضرة. ادمجيها في ملخص عربي واحد منظم: فكرة عامة، نقاط أساسية بلا تكرار، وثلاثة أسئلة مراجعة.\n\n${partials.map((part, index) => `الجزء ${index + 1}:\n${part}`).join("\n\n")}`, {
      system: SYSTEM_PROMPTS.study,
      maxTokens: 1500,
      temperature: 0.3
    });
  }

  async function generateIdeas(context, options) {
    const value = String(context || "أفكار جديدة لهذا الأسبوع").trim();
    return chat(`اقترحي ٦ أفكار جديدة ومختلفة عن المعتاد. السياق: ${value}\n\nأعطِ لكل فكرة عنوانًا قصيرًا، ثم سطرين للتنفيذ. الأفضل أن تكون خفيفة ومناسبة لطالبة تمريض تحب البحر والهدوء.`, {
      system: SYSTEM_PROMPTS.ideas,
      maxTokens: 1000,
      temperature: 0.82
    });
  }

  async function photoPrompts(idea, options) {
    const value = String(idea || "صورة طبيعية هادئة").trim();
    return chat(`الفكرة: ${value}\nاقترحي ثلاث لقطات طبيعية قابلة للتنفيذ بكاميرا الهاتف. لكل لقطة: الإضاءة، الخلفية، الزاوية، وتفصيل صغير يجعلها شخصية.`, {
      system: SYSTEM_PROMPTS.photo,
      maxTokens: 850,
      temperature: 0.78
    });
  }

  function formatAnswer(text) {
    let safe = UI.escapeHTML(text);
    safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/^#{1,4}\s*(.+)$/gm, "<strong>$1</strong>");
    return safe.replace(/\n/g, "<br>");
  }

  function renderConversation() {
    if (!conversation.messages.length) {
      return `
        <div class="ai-welcome">
          <span class="ai-orbit">${UI.icon("sparkles")}</span>
          <h3>مساحة تفكير هادئة</h3>
          <p>اطلبي شرحًا، فكرة، أو صياغة. المساعد المجاني يعمل بدون مفتاح، ويوجد وضع محلي تلقائي عند انقطاع الإنترنت. لا تحفظ مَرْسَى محادثاتك على أي خادم.</p>
          <div class="ai-suggestions">
            <button type="button" class="ai-chip" data-ai-suggest="اشرحي لي فرقًا بسيطًا بين الألم الحاد والمزمن">فرق بين الألم الحاد والمزمن</button>
            <button type="button" class="ai-chip" data-ai-suggest="اقترحي لي فكرة تصوير طبيعية في يوم مطير">فكرة تصوير في يوم مطير</button>
            <button type="button" class="ai-chip" data-ai-suggest="ساعديني على تنظيم مراجعة لمحاضرة تمريض في ٢٥ دقيقة">مراجعة في ٢٥ دقيقة</button>
          </div>
        </div>
      `;
    }
    return conversation.messages
      .filter((message) => message.role !== "system")
      .map((message) => `
        <div class="ai-message ai-message-${message.role}">
          <span class="ai-avatar">${message.role === "assistant" ? UI.icon("sparkles") : "أ"}</span>
          <div class="ai-bubble">${formatAnswer(message.content)}</div>
        </div>
      `)
      .join("");
  }

  function openAssistant() {
    const configured = isConfigured();
    const keyless = isKeyless(state.config.provider);
    const providerLabel = PRESETS[state.config.provider] ? PRESETS[state.config.provider].label : "مزوّد متوافق";
    const body = `
      <div class="ai-assistant" data-ai-assistant>
        <div class="ai-status-row">
          <span class="ai-status ${configured ? "is-ready" : ""}">
            <span class="ai-status-dot"></span>
            ${configured ? (keyless ? "مساعد مَرْسَى • جاهز بدون مفتاح" : `${UI.escapeHTML(providerLabel)} • ${UI.escapeHTML(state.config.model)}`) : "بانتظار إضافة مفتاح API"}
          </span>
          <button class="btn btn-ghost btn-sm" type="button" data-ai-settings>${UI.icon("settings")} الإعدادات</button>
        </div>
        ${configured ? "" : `
          <div class="ai-setup-note">
            ${UI.icon("shield")}
            <div>
              <strong>المساعد جاهز افتراضيًا بدون مفتاح</strong>
              <p>اختر «مساعد مَرْسَى (مجاني)» من الإعدادات للعمل مباشرةً. ويمكنكِ أيضًا إضافة مفتاح OpenAI أو Gemini إن أردتِ مزوّدًا خاصًا.</p>
              <button class="btn btn-primary btn-sm" type="button" data-ai-settings>إعداد الاتصال</button>
            </div>
          </div>
        `}
        <div class="ai-chat-scroll" data-ai-scroll>
          ${renderConversation()}
        </div>
        <form class="ai-composer" data-ai-form>
          <textarea class="input textarea ai-textarea" name="message" rows="2" placeholder="${configured ? "اكتبي سؤالك…" : "أضيفي المفتاح أولًا، ثم اسألي ما تشائين"}" ${configured ? "" : "disabled"}></textarea>
          <button class="btn btn-primary ai-send" type="submit" ${configured ? "" : "disabled"} aria-label="إرسال">${UI.icon("send")}<span>إرسال</span></button>
        </form>
        <p class="ai-footnote">قد يخطئ الذكاء الاصطناعي. راجعي المعلومات الطبية من المصادر الرسمية والمشرف. قد يستغرق الرد المجاني من ١٠ إلى ٣٠ ثانية، وعند تعذّر الاتصال يتحول المساعد إلى وضع محلي محدود.</p>
      </div>
    `;

    UI.openModal({
      eyebrow: "ذكاء اصطناعي اختياري",
      title: "مساعد مَرْسَى",
      size: "large",
      soft: true,
      body,
      onMount: (panel) => {
        const scroll = panel.querySelector("[data-ai-scroll]");
        const form = panel.querySelector("[data-ai-form]");
        const textarea = form.querySelector("textarea");
        const send = form.querySelector("button[type=submit]");

        function scrollBottom() {
          if (scroll) scroll.scrollTop = scroll.scrollHeight;
        }
        scrollBottom();

        panel.querySelectorAll("[data-ai-settings]").forEach((button) => {
          button.addEventListener("click", () => {
            UI.closeModal();
            setTimeout(openSettings, 120);
          });
        });

        panel.querySelectorAll("[data-ai-suggest]").forEach((button) => {
          button.addEventListener("click", () => {
            textarea.value = button.dataset.aiSuggest || "";
            textarea.focus();
          });
        });

        function refresh() {
          panel.querySelector("[data-ai-scroll]").innerHTML = renderConversation();
          scrollBottom();
        }

        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          if (state.busy || !isConfigured()) return;
          const message = textarea.value.trim();
          if (!message) return;
          textarea.value = "";
          state.busy = true;
          send.disabled = true;
          send.classList.add("is-loading");

          const history = conversation.messages
            .filter((entry) => entry.role !== "system")
            .slice(-8);
          conversation.messages.push({ role: "user", content: message });
          conversation.messages.push({ role: "assistant", content: "…" });
          refresh();

          try {
            const answer = await ask([
              { role: "system", content: SYSTEM_PROMPTS.assistant },
              ...history,
              { role: "user", content: message }
            ], { maxTokens: 900, temperature: 0.72 });
            conversation.messages[conversation.messages.length - 1] = { role: "assistant", content: answer };
          } catch (error) {
            conversation.messages[conversation.messages.length - 1] = {
              role: "assistant",
              content: friendlyError(error)
            };
          } finally {
            state.busy = false;
            send.disabled = false;
            send.classList.remove("is-loading");
            if (document.body.contains(panel)) refresh();
          }
        });

        textarea.addEventListener("keydown", (event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            form.requestSubmit();
          }
        });
      }
    });
  }

  function providerOptions(selected) {
    return Object.keys(PRESETS)
      .map((key) => `<option value="${key}" ${key === selected ? "selected" : ""}>${UI.escapeHTML(PRESETS[key].label)}</option>`)
      .join("");
  }

  function openSettings() {
    const config = state.config;
    const preset = PRESETS[config.provider] || PRESETS.custom;
    const body = `
      <form class="ai-settings-form" data-ai-settings-form>
        <div class="ai-privacy-banner">
          ${UI.icon("lock")}
          <div>
            <strong>مجاني بدون مفتاح، أو مفتاحك الخاص</strong>
            <p>«مساعد مَرْسَى» يعمل مباشرةً دون تسجيل. إن اخترتِ مزوّدًا آخر، يبقى المفتاح على جهازك فقط. لا يوجد مفتاح مضمّن داخل التطبيق.</p>
          </div>
        </div>
        <label class="field">
          <span>المزوّد</span>
          <select class="input select" name="provider">${providerOptions(config.provider)}</select>
          <small data-provider-hint>${UI.escapeHTML(preset.hint)}</small>
        </label>
        <label class="field">
          <span>نقطة النهاية (Base URL)</span>
          <input class="input" name="endpoint" type="url" dir="ltr" value="${UI.escapeAttr(config.endpoint)}" placeholder="https://api.openai.com/v1">
        </label>
        <label class="field">
          <span>الموديل</span>
          <input class="input" name="model" type="text" dir="ltr" value="${UI.escapeAttr(config.model)}" placeholder="gpt-4o-mini">
        </label>
        <label class="field" data-ai-key-field ${isKeyless(config.provider) ? "hidden" : ""}>
          <span>مفتاح API</span>
          <input class="input" name="key" type="password" dir="ltr" value="${UI.escapeAttr(config.key)}" placeholder="••••••••••••" autocomplete="off">
          <small>${config.key ? `المفتاح الحالي: ${UI.escapeHTML(maskedKey())}` : "يُطلب فقط عند اختيار مزوّد خاص."}</small>
        </label>
        <label class="check-row">
          <input type="checkbox" name="remember" ${config.remember ? "checked" : ""}>
          <span>تذكّر الإعدادات والمفتاح على هذا الجهاز</span>
        </label>
        <div class="ai-settings-actions">
          <button class="btn btn-primary" type="submit">${UI.icon("check")} حفظ الإعدادات</button>
          <button class="btn btn-soft" type="button" data-ai-test>${UI.icon("sparkles")} اختبار الاتصال</button>
          ${config.key ? `<button class="btn btn-ghost" type="button" data-ai-clear>حذف المفتاح</button>` : ""}
        </div>
        <div class="ai-test-result" data-ai-test-result></div>
        <p class="ai-footnote">«مساعد مَرْسَى» المجاني يمر عبر خدمة Pollinations ولا يحتاج مفتاحًا. المزوّدات الأخرى تستخدم نقطة النهاية التي تحددينها. راجعي سياسة الخصوصية لدى المزوّد قبل إرسال أي محتوى شخصي.</p>
      </form>
    `;

    UI.openModal({
      eyebrow: "إعدادات اختيارية",
      title: "ذكاء مَرْسَى",
      size: "normal",
      body,
      onMount: (panel) => {
        const form = panel.querySelector("[data-ai-settings-form]");
        const provider = form.elements.provider;
        const endpoint = form.elements.endpoint;
        const model = form.elements.model;
        const key = form.elements.key;
        const remember = form.elements.remember;
        const hint = panel.querySelector("[data-provider-hint]");
        const result = panel.querySelector("[data-ai-test-result]");
        const keyField = panel.querySelector("[data-ai-key-field]");

        provider.addEventListener("change", () => {
          const next = PRESETS[provider.value] || PRESETS.custom;
          hint.textContent = next.hint;
          if (keyField) keyField.hidden = Boolean(next.keyless);
          if (next.keyless) key.value = "";
          if (next.endpoint && (!endpoint.value || Object.values(PRESETS).some((item) => item.endpoint === endpoint.value))) {
            endpoint.value = next.endpoint;
          }
          if (next.model && (!model.value || Object.values(PRESETS).some((item) => item.model === model.value))) {
            model.value = next.model;
          }
        });

        function currentConfig() {
          return {
            provider: provider.value,
            endpoint: endpoint.value.trim(),
            model: model.value.trim(),
            key: key.value.trim(),
            remember: remember.checked
          };
        }

        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const configValue = currentConfig();
          if (!isKeyless(configValue.provider) && !configValue.key) {
            UI.toast("أضيفي مفتاح API أولًا", "warning");
            key.focus();
            return;
          }
          if (!validateEndpoint(configValue.endpoint)) {
            UI.toast("نقطة النهاية يجب أن تكون رابطًا صالحًا بـ HTTPS", "warning");
            endpoint.focus();
            return;
          }
          if (!configValue.model) {
            UI.toast("أضيفي اسم الموديل", "warning");
            model.focus();
            return;
          }
          saveConfig(configValue);
          UI.toast("تم حفظ إعدادات AI على جهازك", "success");
          UI.closeModal();
        });

        panel.querySelector("[data-ai-test]").addEventListener("click", async (event) => {
          const button = event.currentTarget;
          const configValue = currentConfig();
          if ((!isKeyless(configValue.provider) && !configValue.key) || !configValue.model || !validateEndpoint(configValue.endpoint)) {
            result.className = "ai-test-result is-error";
            result.textContent = "أكملي نقطة النهاية والموديل، وأضيفي المفتاح إن اخترتِ مزوّدًا خاصًا.";
            return;
          }
          button.disabled = true;
          result.className = "ai-test-result is-pending";
          result.textContent = "جارٍ اختبار الاتصال…";
          try {
            const answer = await request([
              { role: "user", content: "اكتبي كلمة واحدة فقط: جاهز" }
            ], { config: configValue, maxTokens: 12, temperature: 0, timeout: 35000 });
            result.className = "ai-test-result is-success";
            result.textContent = `الاتصال يعمل: ${answer.slice(0, 80)}`;
          } catch (error) {
            result.className = "ai-test-result is-error";
            result.textContent = friendlyError(error);
          } finally {
            button.disabled = false;
          }
        });

        const clear = panel.querySelector("[data-ai-clear]");
        if (clear) {
          clear.addEventListener("click", () => {
            clearConfig();
            UI.toast("تم حذف مفتاح AI من هذا المتصفح", "info");
            UI.closeModal();
          });
        }
      }
    });
  }

  function init() {
    document.addEventListener("click", (event) => {
      const assistantTrigger = event.target.closest("[data-open-ai]");
      if (assistantTrigger) {
        event.preventDefault();
        openAssistant();
        return;
      }
      const settingsTrigger = event.target.closest("[data-open-ai-settings]");
      if (settingsTrigger) {
        event.preventDefault();
        openSettings();
      }
    });
  }

  window.MarsaAI = {
    PRESETS,
    state,
    init,
    isConfigured,
    saveConfig,
    clearConfig,
    openSettings,
    openAssistant,
    chat,
    ask,
    request,
    summarize,
    generateIdeas,
    photoPrompts,
    friendlyError,
    formatAnswer,
    maskedKey,
    getConfig() {
      return clone(state.config);
    }
  };
})();
