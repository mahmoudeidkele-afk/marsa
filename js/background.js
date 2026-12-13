/* ============================================================
   Marsa — خلفية التطبيق من صورها
   الصورة بتتحفظ على الجهاز بس (IndexedDB)، ومش بتترفع لأي مكان،
   ومش بتتحط في أي بناء أو نسخة احتياطية على النت.
   ============================================================ */
(function () {
  "use strict";

  const DB = window.MarsaContentDB || null;
  const KEY = "marsa_background_v1";
  const SECTION = "bg";

  let url = null;

  function read() {
    try {
      return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {};
    } catch (error) {
      return {};
    }
  }

  function write(patch) {
    const next = Object.assign(read(), patch || {});
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch (error) {
      /* مش مشكلة */
    }
    return next;
  }

  function apply(photoId, options) {
    const opts = options || {};
    const root = document.documentElement;
    if (url) {
      URL.revokeObjectURL(url);
      url = null;
    }
    if (!photoId) {
      root.style.removeProperty("--marsa-bg");
      root.style.removeProperty("--marsa-bg-opacity");
      document.body.classList.remove("has-custom-bg");
      return;
    }
    document.body.classList.add("has-custom-bg");
    root.style.setProperty("--marsa-bg-opacity", String(typeof opts.opacity === "number" ? opts.opacity : 0.28));
    if (!DB) return;
    DB.blobOf(photoId)
      .then((blob) => {
        if (!blob) return;
        url = URL.createObjectURL(blob);
        root.style.setProperty("--marsa-bg", `url("${url}")`);
      })
      .catch(() => null);
  }

  async function setFromFile(file) {
    if (!DB || !file) return null;
    const blob = await new Promise((resolve) => {
      const image = new Image();
      const objectUrl = URL.createObjectURL(file);
      image.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(image.width || 1, image.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((image.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((image.height || 1) * scale));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        canvas.toBlob((out) => resolve(out || file), "image/jpeg", 0.82);
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      image.src = objectUrl;
    });

    const previous = read().photoId;
    if (previous) {
      try {
        await DB.remove(previous);
      } catch (error) {
        /* اتشالت قبل كده */
      }
    }
    const record = await DB.add(
      { section: SECTION, title: "خلفية التطبيق", hasFile: true, mime: blob.type || "image/jpeg", size: blob.size || 0 },
      blob
    );
    write({ photoId: record.id, opacity: read().opacity || 0.28, updatedAt: new Date().toISOString() });
    apply(record.id, { opacity: read().opacity });
    return record.id;
  }

  async function clear() {
    const state = read();
    if (state.photoId && DB) {
      try {
        await DB.remove(state.photoId);
      } catch (error) {
        /* مش مشكلة */
      }
    }
    write({ photoId: "" });
    apply("");
    return true;
  }

  function setOpacity(value) {
    const opacity = Math.min(0.75, Math.max(0.08, Number(value) || 0.28));
    write({ opacity: opacity });
    apply(read().photoId, { opacity: opacity });
    return opacity;
  }

  function restore() {
    const state = read();
    if (state.photoId) apply(state.photoId, { opacity: state.opacity });
  }

  window.MarsaBackground = {
    read: read,
    apply: apply,
    setFromFile: setFromFile,
    clear: clear,
    setOpacity: setOpacity,
    restore: restore,
    has: function () {
      return Boolean(read().photoId);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restore);
  else restore();
})();
