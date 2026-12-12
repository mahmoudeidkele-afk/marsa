/* ============================================================
   Marsa — privacy gate
   Local PIN (PBKDF2) + optional platform authenticator.
   This is a client-side gate, not server-enforced security.
   ============================================================ */
(function () {
  "use strict";

  const UNLOCK_KEY = "marsa_privacy_unlocked_v1";
  const ITERATIONS = 160000;

  function bytesToBase64(bytes) {
    let binary = "";
    const array = new Uint8Array(bytes);
    for (let i = 0; i < array.length; i += 1) binary += String.fromCharCode(array[i]);
    return window.btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = window.atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function base64UrlToBytes(value) {
    const padded = String(value || "").replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(value || "").length / 4) * 4, "=");
    return base64ToBytes(padded);
  }

  function bytesToBase64Url(bytes) {
    return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function cryptoAvailable() {
    return Boolean(window.crypto && window.crypto.subtle && window.crypto.getRandomValues);
  }

  async function hashPin(pin, saltBase64) {
    if (!cryptoAvailable()) throw new Error("التشفير غير متاح في هذا المتصفح.");
    const salt = saltBase64 ? base64ToBytes(saltBase64) : window.crypto.getRandomValues(new Uint8Array(16));
    const material = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(String(pin || "")),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await window.crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
      material,
      256
    );
    return {
      hash: bytesToBase64(bits),
      salt: bytesToBase64(salt)
    };
  }

  function store() {
    return window.MarsaLifeStore;
  }

  function safetyState() {
    const life = store();
    return life ? life.state.safety : {};
  }

  function hasPin() {
    return Boolean(safetyState().pinHash && safetyState().pinSalt);
  }

  function isUnlocked() {
    if (!hasPin()) return true;
    try {
      return window.sessionStorage.getItem(UNLOCK_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function setUnlocked(value) {
    try {
      if (value) window.sessionStorage.setItem(UNLOCK_KEY, "1");
      else window.sessionStorage.removeItem(UNLOCK_KEY);
    } catch (error) {
      /* noop */
    }
  }

  async function setPin(pin) {
    const value = String(pin || "");
    if (value.length < 4) throw new Error("اختاري رمزًا من ٤ أرقام على الأقل.");
    const result = await hashPin(value);
    store().saveSafety({ pinHash: result.hash, pinSalt: result.salt });
    setUnlocked(true);
    return true;
  }

  async function verifyPin(pin) {
    if (!hasPin()) return true;
    const result = await hashPin(pin, safetyState().pinSalt);
    return result.hash === safetyState().pinHash;
  }

  async function removePin(pin) {
    if (!(await verifyPin(pin))) throw new Error("الرمز غير صحيح.");
    store().saveSafety({ pinHash: "", pinSalt: "", lockOnOpen: false, biometricId: "" });
    setUnlocked(true);
    return true;
  }

  function biometricSupported() {
    return Boolean(
      window.isSecureContext &&
      window.PublicKeyCredential &&
      navigator.credentials &&
      typeof navigator.credentials.create === "function"
    );
  }

  async function platformAuthenticatorAvailable() {
    if (!biometricSupported()) return false;
    try {
      if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function") return true;
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (error) {
      return false;
    }
  }

  async function registerBiometric() {
    if (!biometricSupported()) throw new Error("التحقق بالبصمة يحتاج تشغيل التطبيق عبر HTTPS أو localhost ومتصفحًا يدعم WebAuthn.");
    if (!(await platformAuthenticatorAvailable())) throw new Error("لا يوجد قارئ بصمة/لمسة متاح على هذا الجهاز.");
    const challenge = window.crypto.getRandomValues(new Uint8Array(32));
    const userId = window.crypto.getRandomValues(new Uint8Array(16));
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "مَرْسَى", id: location.hostname },
        user: {
          id: userId,
          name: "you@marsa.local",
          displayName: "أنتِ"
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          residentKey: "preferred",
          userVerification: "required"
        },
        timeout: 60000,
        attestation: "none"
      }
    });
    if (!credential || !credential.rawId) throw new Error("لم يكتمل تسجيل البصمة.");
    store().saveSafety({ biometricId: bytesToBase64Url(new Uint8Array(credential.rawId)) });
    return true;
  }

  async function authenticateBiometric() {
    if (!hasPin()) throw new Error("أضيفي رمزًا سريًا أولًا.");
    const id = safetyState().biometricId;
    if (!id) throw new Error("لم يتم تسجيل بصمة على هذا الجهاز بعد.");
    if (!biometricSupported()) throw new Error("التحقق بالبصمة غير متاح في هذا السياق.");
    const challenge = window.crypto.getRandomValues(new Uint8Array(32));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: base64UrlToBytes(id), transports: ["internal"] }],
        userVerification: "required",
        timeout: 60000
      }
    });
    if (!assertion) throw new Error("لم يكتمل التحقق.");
    setUnlocked(true);
    return true;
  }

  function removeBiometric() {
    store().saveSafety({ biometricId: "" });
  }

  function lock() {
    setUnlocked(false);
    showGate();
  }

  function showGate() {
    if (!hasPin() || !store()) {
      hideGate();
      return;
    }
    let gate = document.getElementById("privacy-gate");
    if (!gate) {
      gate = document.createElement("div");
      gate.id = "privacy-gate";
      gate.className = "privacy-gate";
      gate.setAttribute("role", "dialog");
      gate.setAttribute("aria-modal", "true");
      gate.setAttribute("aria-labelledby", "privacy-gate-title");
      document.body.appendChild(gate);
    }
    gate.innerHTML = `
      <div class="privacy-gate-card">
        <span class="privacy-gate-mark">${window.MarsaUI.icon("anchor")}</span>
        <span class="eyebrow eyebrow-teal">مساحة خاصة</span>
        <h2 id="privacy-gate-title">مَرْسَى مقفولة الآن</h2>
        <p>رمزك لا يُرسل إلى أي مكان. هذا قفل محلي يحمي المساحة على هذا الجهاز.</p>
        <form class="privacy-gate-form" data-gate-form>
          <label class="field">
            <span>الرمز السري</span>
            <input class="input privacy-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="12" placeholder="••••" required>
          </label>
          <p class="privacy-gate-error" data-gate-error aria-live="polite"></p>
          <div class="privacy-gate-actions">
            <button class="btn btn-primary btn-block" type="submit">${window.MarsaUI.icon("unlock")} فتح المساحة</button>
            <button class="btn btn-soft btn-block" type="button" data-gate-biometric>${window.MarsaUI.icon("fingerprint")} بالبصمة / لمسة الجهاز</button>
          </div>
        </form>
        <div class="privacy-gate-secondary">
          ${safetyState().medical && safetyState().medical.showOnLock !== false ? `<button class="btn btn-ghost btn-sm" type="button" data-gate-emergency>${window.MarsaUI.icon("first-aid")} بطاقة الطوارئ</button>` : ""}
          <button class="btn btn-ghost btn-sm" type="button" data-quick-exit>${window.MarsaUI.icon("log-out")} خروج سريع</button>
        </div>
        <p class="privacy-gate-note">البيانات تبقى في تخزين المتصفح المحلي. القفل يمنع الوصول من الواجهة، لكنه لا يشفّر كل ملفات الجهاز.</p>
      </div>
    `;
    gate.hidden = false;
    document.body.classList.add("privacy-locked");
    const form = gate.querySelector("[data-gate-form]");
    const input = form.elements.pin;
    const error = gate.querySelector("[data-gate-error]");
    const biometricButton = gate.querySelector("[data-gate-biometric]");

    async function finish() {
      setUnlocked(true);
      hideGate();
      document.dispatchEvent(new CustomEvent("marsa:privacy-unlocked"));
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      error.textContent = "";
      try {
        const ok = await verifyPin(input.value);
        if (!ok) {
          error.textContent = "الرمز غير صحيح. جرّبي مرة أخرى بهدوء.";
          input.select();
          return;
        }
        await finish();
      } catch (err) {
        error.textContent = err.message || "تعذّر فتح القفل.";
      }
    });

    if (safetyState().biometricId && biometricSupported()) {
      biometricButton.hidden = false;
      biometricButton.addEventListener("click", async () => {
        error.textContent = "";
        biometricButton.disabled = true;
        try {
          await authenticateBiometric();
          await finish();
        } catch (err) {
          error.textContent = err.message || "تعذّر التحقق بالبصمة.";
        } finally {
          biometricButton.disabled = false;
        }
      });
    } else {
      biometricButton.hidden = true;
    }

    const emergencyButton = gate.querySelector("[data-gate-emergency]");
    if (emergencyButton) emergencyButton.addEventListener("click", () => showEmergencyAccess(gate));
    if (window.MarsaQuickExit) window.MarsaQuickExit.bind(gate);

    setTimeout(() => input.focus(), 120);
  }

  function showEmergencyAccess(gate) {
    const card = gate.querySelector(".privacy-gate-card");
    if (!card) return;
    card.classList.add("gate-emergency-card");
    const emergencyNumbers = (window.MARSA_LIFE_DATA && window.MARSA_LIFE_DATA.emergencyNumbers) || [];
    card.innerHTML = `
      <div class="gate-emergency-head">
        <span class="privacy-gate-mark">${window.MarsaUI.icon("first-aid")}</span>
        <button class="btn btn-ghost btn-sm" type="button" data-gate-back>${window.MarsaUI.icon("arrow-right")} رجوع</button>
      </div>
      <span class="eyebrow eyebrow-coral">بدون فتح التطبيق</span>
      <h2 id="privacy-gate-title">بطاقة الطوارئ</h2>
      <p>هذه المعلومات الطبية وأرقام الاتصال فقط. لا يمكن من هنا الوصول إلى أي بيانات أخرى.</p>
      ${window.MarsaMedical ? window.MarsaMedical.cardHTML({ compact: true }) : `
        <div class="medical-card">
          <p>لم تُضف بطاقة طبية بعد.</p>
          <div class="medical-actions">
            ${emergencyNumbers.map((item) => `<a class="medical-call" href="tel:${String(item.number).replace(/[^\d+]/g, "")}"><span class="medical-call-icon">${window.MarsaUI.icon(item.icon || "phone")}</span><span><small>${window.MarsaUI.escapeHTML(item.label)}</small><strong>${window.MarsaUI.escapeHTML(item.number)}</strong></span></a>`).join("")}
          </div>
        </div>
      `}
      <p class="privacy-gate-note">في الخطر الفوري اتصلي برقم الإسعاف المحلي. لا تضعي كلمات مرور أو معلومات مالية في البطاقة.</p>
      <button class="btn btn-ghost btn-sm btn-block" type="button" data-quick-exit>${window.MarsaUI.icon("log-out")} خروج سريع</button>
    `;
    const back = card.querySelector("[data-gate-back]");
    if (back) back.addEventListener("click", showGate);
    if (window.MarsaQuickExit) window.MarsaQuickExit.bind(card);
  }

  function hideGate() {
    const gate = document.getElementById("privacy-gate");
    if (gate) gate.remove();
    document.body.classList.remove("privacy-locked");
  }

  function init() {
    if (hasPin() && safetyState().lockOnOpen && !isUnlocked()) {
      showGate();
    }
    document.addEventListener("marsa:privacy-lock", lock);
    document.addEventListener("marsa:privacy-unlocked", () => {
      /* The spaces page listens and refreshes itself. */
    });
  }

  window.MarsaSecurity = {
    hasPin,
    isUnlocked,
    setUnlocked,
    setPin,
    verifyPin,
    removePin,
    biometricSupported,
    platformAuthenticatorAvailable,
    registerBiometric,
    authenticateBiometric,
    removeBiometric,
    lock,
    showGate,
    hideGate,
    init
  };
})();
