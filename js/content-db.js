/* ============================================================
   Marsa — content storage (IndexedDB)
   Keeps the files the owner adds herself (text, images, PDF documents)
   on the device only, so everything keeps working offline.
   ============================================================ */
(function () {
  "use strict";

  const DB_NAME = "marsa_content_v1";
  const DB_VERSION = 1;
  const META_STORE = "meta";
  const FILE_STORE = "files";

  let dbPromise = null;
  const memory = { meta: new Map(), files: new Map() };
  let usingMemory = false;

  function uid() {
    return "cm_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("التخزين المحلي مش متاح"));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(META_STORE)) {
          const store = db.createObjectStore(META_STORE, { keyPath: "id" });
          store.createIndex("section", "section", { unique: false });
        }
        if (!db.objectStoreNames.contains(FILE_STORE)) {
          db.createObjectStore(FILE_STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("مش قادر أفتح مساحة الحفظ"));
      request.onblocked = () => reject(new Error("مساحة الحفظ مشغولة، اقفلي النسخ التانية من التطبيق"));
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
    return dbPromise;
  }

  async function withStore(name, mode, job) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode);
      const store = tx.objectStore(name);
      let result;
      try {
        result = job(store, tx);
      } catch (error) {
        reject(error);
        return;
      }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error("فشل الحفظ"));
      tx.onabort = () => reject(tx.error || new Error("اتلغى الحفظ"));
    });
  }

  function readRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function ready() {
    if (usingMemory) return "memory";
    try {
      await openDB();
      return "indexeddb";
    } catch (error) {
      usingMemory = true;
      console.warn("Marsa content: falling back to memory", error && error.message);
      return "memory";
    }
  }

  function cleanMeta(meta) {
    const copy = Object.assign({}, meta);
    delete copy.blob;
    return copy;
  }

  async function add(meta, blob) {
    const record = cleanMeta(meta);
    record.id = record.id || uid();
    record.createdAt = record.createdAt || new Date().toISOString();
    record.updatedAt = new Date().toISOString();
    if (usingMemory) {
      memory.meta.set(record.id, record);
      if (blob) memory.files.set(record.id, blob);
      return record;
    }
    try {
      await withStore(META_STORE, "readwrite", (store) => store.put(record));
      if (blob) await withStore(FILE_STORE, "readwrite", (store) => store.put({ id: record.id, blob: blob }));
      return record;
    } catch (error) {
      usingMemory = true;
      memory.meta.set(record.id, record);
      if (blob) memory.files.set(record.id, blob);
      return record;
    }
  }

  async function update(id, patch, blob) {
    const current = await getMeta(id);
    if (!current) throw new Error("العنصر مش موجود");
    const record = Object.assign({}, current, cleanMeta(patch || {}), {
      id: id,
      updatedAt: new Date().toISOString()
    });
    if (usingMemory) {
      memory.meta.set(id, record);
      if (blob) memory.files.set(id, blob);
      return record;
    }
    await withStore(META_STORE, "readwrite", (store) => store.put(record));
    if (blob) await withStore(FILE_STORE, "readwrite", (store) => store.put({ id: id, blob: blob }));
    return record;
  }

  async function remove(id) {
    if (usingMemory) {
      memory.meta.delete(id);
      memory.files.delete(id);
      return true;
    }
    await withStore(META_STORE, "readwrite", (store) => store.delete(id));
    await withStore(FILE_STORE, "readwrite", (store) => store.delete(id));
    return true;
  }

  async function getMeta(id) {
    if (usingMemory) return memory.meta.get(id) || null;
    try {
      return (await withStore(META_STORE, "readonly", (store) => readRequest(store.get(id)))) || null;
    } catch (error) {
      return memory.meta.get(id) || null;
    }
  }

  async function list(section) {
    if (usingMemory) {
      return Array.from(memory.meta.values())
        .filter((item) => !section || item.section === section)
        .sort(byNewest);
    }
    try {
      const all = await withStore(META_STORE, "readonly", (store) => readRequest(store.getAll()));
      return (all || [])
        .filter((item) => !section || item.section === section)
        .sort(byNewest);
    } catch (error) {
      return Array.from(memory.meta.values()).filter((item) => !section || item.section === section).sort(byNewest);
    }
  }

  function byNewest(a, b) {
    const left = Date.parse(b.updatedAt || b.createdAt || 0) || 0;
    const right = Date.parse(a.updatedAt || a.createdAt || 0) || 0;
    return left - right;
  }

  async function blobOf(id) {
    if (usingMemory) return memory.files.get(id) || null;
    try {
      const row = await withStore(FILE_STORE, "readonly", (store) => readRequest(store.get(id)));
      return row && row.blob ? row.blob : null;
    } catch (error) {
      return memory.files.get(id) || null;
    }
  }

  async function get(id) {
    const meta = await getMeta(id);
    if (!meta) return null;
    const blob = meta.hasFile === false ? null : await blobOf(id);
    return { meta: meta, blob: blob };
  }

  async function usage() {
    const items = await list();
    const bytes = items.reduce((total, item) => total + (Number(item.size) || 0), 0);
    return { count: items.length, bytes: bytes };
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const comma = result.indexOf(",");
        resolve(comma >= 0 ? result.slice(comma + 1) : "");
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function base64ToBlob(base64, mime) {
    const binary = atob(base64);
    const chunk = 8192;
    const parts = [];
    for (let offset = 0; offset < binary.length; offset += chunk) {
      const slice = binary.slice(offset, offset + chunk);
      const bytes = new Uint8Array(slice.length);
      for (let i = 0; i < slice.length; i += 1) bytes[i] = slice.charCodeAt(i);
      parts.push(bytes);
    }
    return new Blob(parts, { type: mime || "application/octet-stream" });
  }

  async function exportAll() {
    const items = await list();
    const out = [];
    for (const item of items) {
      const row = { meta: cleanMeta(item) };
      if (item.hasFile !== false) {
        const blob = await blobOf(item.id);
        if (blob) row.data = await blobToBase64(blob);
      }
      out.push(row);
    }
    return { version: 1, exportedAt: new Date().toISOString(), items: out };
  }

  async function importAll(payload) {
    const rows = payload && Array.isArray(payload.items) ? payload.items : [];
    let added = 0;
    let skipped = 0;
    for (const row of rows) {
      const meta = row && row.meta;
      if (!meta || !meta.section) {
        skipped += 1;
        continue;
      }
      const existing = meta.id ? await getMeta(meta.id) : null;
      const record = cleanMeta(meta);
      const blob = row.data ? base64ToBlob(row.data, record.mime) : null;
      if (existing && record.id) {
        await update(record.id, record, blob);
      } else {
        if (!record.id) record.id = uid();
        await add(record, blob);
      }
      added += 1;
    }
    return { added: added, skipped: skipped };
  }

  window.MarsaContentDB = {
    ready: ready,
    uid: uid,
    add: add,
    update: update,
    remove: remove,
    list: list,
    get: get,
    blobOf: blobOf,
    usage: usage,
    exportAll: exportAll,
    importAll: importAll,
    base64ToBlob: base64ToBlob,
    blobToBase64: blobToBase64
  };
})();
