/* ============================================================
   Marsa — life companion store
   Local-first state for the new spaces: memories, wellbeing,
   budget, safety, habits and reminders.
   ============================================================ */
(function () {
  "use strict";

  const STORAGE_KEY = "marsa_life_v1";
  const isBrowser = typeof window !== "undefined" && typeof document !== "undefined";

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function dateKey(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function uid(prefix) {
    return `${prefix || "id"}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function mergeDefaults(defaultValue, savedValue) {
    if (Array.isArray(defaultValue)) {
      return Array.isArray(savedValue) ? savedValue : clone(defaultValue);
    }
    if (isPlainObject(defaultValue)) {
      const output = {};
      const saved = isPlainObject(savedValue) ? savedValue : {};
      Object.keys(defaultValue).forEach((key) => {
        output[key] = mergeDefaults(defaultValue[key], saved[key]);
      });
      Object.keys(saved).forEach((key) => {
        if (!(key in output)) output[key] = saved[key];
      });
      return output;
    }
    return savedValue === undefined ? defaultValue : savedValue;
  }

  function buildDefaults() {
    return {
      version: 1,
      journal: [],
      capsules: [],
      media: [],
      savedIdeas: [],
      seen: {
        poetry: [],
        quotes: [],
        ideas: [],
        photo: []
      },
      cycle: {
        lastStart: "",
        cycleLength: 28,
        periodLength: 5,
        logs: [],
        notes: ""
      },
      hydration: {},
      routines: {},
      workouts: {},
      lens: {
        logs: {},
        solutionChanged: "",
        examDate: "",
        note: ""
      },
      budget: {
        limit: 2500,
        expenses: [],
        goals: [
          { id: "goal_starter", title: "صندوق صغير للبحر", target: 1200, saved: 0, createdAt: new Date().toISOString() }
        ]
      },
      cat: {
        name: "نُمّور",
        lastFed: "",
        lastPlayed: "",
        lastPetted: "",
        points: 0
      },
      habits: [
        { id: "habit_water", title: "ماء يكفي", createdAt: new Date().toISOString(), history: {} },
        { id: "habit_sleep", title: "نوم أهدأ", createdAt: new Date().toISOString(), history: {} }
      ],
      todos: [],
      wishlist: [],
      reminders: [],
      safety: {
        pinHash: "",
        pinSalt: "",
        biometricId: "",
        lockOnOpen: false,
        trustedName: "",
        trustedPhone: "",
        fakeCaller: "أمي",
        fakeNumber: "",
        lastUnlockedAt: "",
        medical: {
          bloodType: "",
          allergies: "",
          conditions: "",
          medications: "",
          notes: "",
          showOnLock: true,
          updatedAt: ""
        }
      },
      safeTrip: {
        active: false,
        destination: "",
        startedAt: "",
        expectedAt: "",
        contactName: "",
        contactPhone: "",
        note: "",
        status: "idle",
        checkedInAt: ""
      },
      prayer: {
        city: "القاهرة",
        lat: 30.0444,
        lng: 31.2357,
        method: "egypt",
        asr: "standard",
        source: "manual",
        notify: false,
        notifyPrayers: {
          fajr: true,
          dhuhr: true,
          asr: true,
          maghrib: true,
          isha: true
        },
        lastSync: ""
      },
      studio: {
        presets: [],
        lastPrompt: ""
      },
      backup: {
        lastExport: ""
      }
    };
  }

  function readStored() {
    if (!isBrowser) return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      console.warn("Marsa life store could not be read.", error);
      return null;
    }
  }

  const state = mergeDefaults(buildDefaults(), readStored() || {});

  function persist() {
    if (!isBrowser) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Marsa life store could not be saved.", error);
      if (window.MarsaUI && window.MarsaUI.toast) {
        window.MarsaUI.toast("المساحة ممتلئة. جرّبي تصدير نسخة احتياطية.", "warning");
      }
    }
  }

  function removeById(list, id) {
    const index = list.findIndex((item) => item.id === id);
    if (index < 0) return false;
    list.splice(index, 1);
    persist();
    return true;
  }

  /* ---------- journal & capsules ---------- */

  function addJournal(input) {
    const title = String(input.title || "").trim();
    const body = String(input.body || "").trim();
    if (!title && !body && !input.audioId) return null;
    const entry = {
      id: uid("journal"),
      title: title || "صفحة بلا عنوان",
      body,
      mood: String(input.mood || "هادئ"),
      audioId: input.audioId || "",
      audioDuration: Number(input.audioDuration) || 0,
      createdAt: new Date().toISOString()
    };
    state.journal.unshift(entry);
    persist();
    return entry;
  }

  function updateJournal(id, patch) {
    const entry = state.journal.find((item) => item.id === id);
    if (!entry) return null;
    Object.assign(entry, patch, { updatedAt: new Date().toISOString() });
    persist();
    return entry;
  }

  function deleteJournal(id) {
    const entry = state.journal.find((item) => item.id === id);
    const removed = removeById(state.journal, id);
    if (removed && entry && entry.audioId && window.MarsaAudioDB) {
      window.MarsaAudioDB.remove(entry.audioId).catch(() => {});
    }
    return removed;
  }

  function addCapsule(input) {
    const title = String(input.title || "").trim();
    const body = String(input.body || "").trim();
    const openAt = String(input.openAt || "").trim();
    if (!body || !openAt) return null;
    const capsule = {
      id: uid("capsule"),
      title: title || "إلى نفسي",
      body,
      openAt,
      createdAt: new Date().toISOString()
    };
    state.capsules.unshift(capsule);
    persist();
    return capsule;
  }

  function deleteCapsule(id) {
    return removeById(state.capsules, id);
  }

  function capsuleIsOpen(capsule) {
    if (!capsule || !capsule.openAt) return false;
    const today = new Date();
    const todayKey = dateKey(today);
    return todayKey >= capsule.openAt;
  }

  /* ---------- media tracker ---------- */

  function addMedia(input) {
    const title = String(input.title || "").trim();
    if (!title) return null;
    const item = {
      id: uid("media"),
      title,
      type: input.type === "movie" ? "movie" : "book",
      status: ["want", "current", "done"].includes(input.status) ? input.status : "want",
      rating: Number(input.rating) || 0,
      note: String(input.note || "").trim(),
      createdAt: new Date().toISOString()
    };
    state.media.unshift(item);
    persist();
    return item;
  }

  function updateMedia(id, patch) {
    const item = state.media.find((entry) => entry.id === id);
    if (!item) return null;
    Object.assign(item, patch);
    persist();
    return item;
  }

  function deleteMedia(id) {
    return removeById(state.media, id);
  }

  /* ---------- ideas & freshness ---------- */

  function toggleSavedIdea(idea) {
    if (!idea || !idea.id) return false;
    const index = state.savedIdeas.findIndex((item) => item.id === idea.id);
    if (index >= 0) {
      state.savedIdeas.splice(index, 1);
    } else {
      state.savedIdeas.unshift({
        id: idea.id,
        title: idea.title || "",
        text: idea.text || idea.lines || "",
        category: idea.category || "",
        savedAt: new Date().toISOString()
      });
    }
    persist();
    return index < 0;
  }

  function isIdeaSaved(id) {
    return state.savedIdeas.some((item) => item.id === id);
  }

  function deleteSavedIdea(id) {
    return removeById(state.savedIdeas, id);
  }

  function seen(kind) {
    return state.seen[kind] || [];
  }

  function recordSeen(kind, ids, limit) {
    if (!state.seen[kind]) state.seen[kind] = [];
    const merged = [...new Set([...ids, ...state.seen[kind]])];
    state.seen[kind] = merged.slice(0, limit || 90);
    persist();
  }

  function recordStudioPrompt(prompt) {
    state.studio.lastPrompt = String(prompt || "");
    persist();
  }

  /* ---------- cycle ---------- */

  function saveCycle(patch) {
    Object.assign(state.cycle, patch);
    state.cycle.cycleLength = Math.min(60, Math.max(20, Number(state.cycle.cycleLength) || 28));
    state.cycle.periodLength = Math.min(14, Math.max(1, Number(state.cycle.periodLength) || 5));
    persist();
    return state.cycle;
  }

  function logPeriod(date) {
    const key = date || dateKey();
    state.cycle.lastStart = key;
    state.cycle.logs = [...new Set([key, ...state.cycle.logs])].sort().reverse().slice(0, 24);
    persist();
    return state.cycle;
  }

  /* ---------- hydration & routines ---------- */

  function getHydration(date) {
    return Number(state.hydration[date || dateKey()]) || 0;
  }

  function setHydration(value, date) {
    const key = date || dateKey();
    state.hydration[key] = Math.max(0, Math.min(24, Number(value) || 0));
    persist();
    return state.hydration[key];
  }

  function addHydration(delta, date) {
    return setHydration(getHydration(date) + delta, date);
  }

  function routineFor(date) {
    const key = date || dateKey();
    return state.routines[key] || { morning: [], evening: [], weekly: [] };
  }

  function toggleRoutine(part, id, date) {
    const key = date || dateKey();
    if (!state.routines[key]) state.routines[key] = { morning: [], evening: [], weekly: [] };
    const list = state.routines[key][part] || [];
    const index = list.indexOf(id);
    if (index >= 0) list.splice(index, 1);
    else list.push(id);
    state.routines[key][part] = list;
    persist();
    return list;
  }

  /* ---------- workouts ---------- */

  function workoutsFor(date) {
    return state.workouts[date || dateKey()] || [];
  }

  function toggleWorkout(id, date) {
    const key = date || dateKey();
    const list = state.workouts[key] || [];
    const index = list.indexOf(id);
    if (index >= 0) list.splice(index, 1);
    else list.push(id);
    state.workouts[key] = list;
    persist();
    return list;
  }

  /* ---------- lenses ---------- */

  function lensFor(date) {
    return Number(state.lens.logs[date || dateKey()]) || 0;
  }

  function setLensHours(hours, date) {
    const key = date || dateKey();
    state.lens.logs[key] = Math.max(0, Math.min(24, Number(hours) || 0));
    persist();
    return state.lens.logs[key];
  }

  function saveLens(patch) {
    Object.assign(state.lens, patch);
    persist();
    return state.lens;
  }

  /* ---------- budget ---------- */

  function setBudgetLimit(value) {
    state.budget.limit = Math.max(0, Number(value) || 0);
    persist();
    return state.budget.limit;
  }

  function addExpense(input) {
    const amount = Math.max(0, Number(input.amount) || 0);
    if (!amount) return null;
    const expense = {
      id: uid("expense"),
      title: String(input.title || "مصروف").trim() || "مصروف",
      amount,
      category: String(input.category || "عام"),
      date: input.date || dateKey(),
      createdAt: new Date().toISOString()
    };
    state.budget.expenses.unshift(expense);
    persist();
    return expense;
  }

  function deleteExpense(id) {
    return removeById(state.budget.expenses, id);
  }

  function addGoal(input) {
    const title = String(input.title || "").trim();
    const target = Math.max(0, Number(input.target) || 0);
    if (!title || !target) return null;
    const goal = {
      id: uid("goal"),
      title,
      target,
      saved: 0,
      createdAt: new Date().toISOString()
    };
    state.budget.goals.unshift(goal);
    persist();
    return goal;
  }

  function contributeGoal(id, amount) {
    const goal = state.budget.goals.find((item) => item.id === id);
    if (!goal) return null;
    goal.saved = Math.min(goal.target, Math.max(0, Number(goal.saved) + Number(amount || 0)));
    persist();
    return goal;
  }

  function deleteGoal(id) {
    return removeById(state.budget.goals, id);
  }

  /* ---------- cat ---------- */

  function catMood() {
    const cat = state.cat;
    let mood = 66;
    if (cat.lastFed) {
      const hours = (Date.now() - new Date(cat.lastFed).getTime()) / 3600000;
      if (hours < 8) mood += 12;
      else if (hours > 24) mood -= 18;
    }
    if (cat.lastPlayed) {
      const hours = (Date.now() - new Date(cat.lastPlayed).getTime()) / 3600000;
      if (hours < 12) mood += 10;
      else if (hours > 30) mood -= 10;
    }
    return Math.max(15, Math.min(100, mood));
  }

  function petCat(action) {
    const now = new Date().toISOString();
    if (action === "feed") state.cat.lastFed = now;
    if (action === "play") state.cat.lastPlayed = now;
    if (action === "pet") state.cat.lastPetted = now;
    state.cat.points = (Number(state.cat.points) || 0) + 1;
    persist();
    return state.cat;
  }

  function renameCat(name) {
    const value = String(name || "").trim();
    if (value) state.cat.name = value.slice(0, 26);
    persist();
    return state.cat.name;
  }

  /* ---------- habits, todos, wishlist ---------- */

  function addHabit(title) {
    const value = String(title || "").trim();
    if (!value) return null;
    const habit = {
      id: uid("habit"),
      title: value.slice(0, 80),
      createdAt: new Date().toISOString(),
      history: {}
    };
    state.habits.push(habit);
    persist();
    return habit;
  }

  function toggleHabit(id, date) {
    const habit = state.habits.find((item) => item.id === id);
    if (!habit) return null;
    const key = date || dateKey();
    if (habit.history[key]) delete habit.history[key];
    else habit.history[key] = true;
    persist();
    return habit;
  }

  function deleteHabit(id) {
    return removeById(state.habits, id);
  }

  function habitStreak(habit) {
    if (!habit || !habit.history) return 0;
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i += 1) {
      const key = dateKey(cursor);
      if (habit.history[key]) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function addTodo(input) {
    const text = typeof input === "string" ? input : input && input.text;
    const value = String(text || "").trim();
    if (!value) return null;
    const todo = {
      id: uid("todo"),
      text: value.slice(0, 180),
      done: false,
      priority: (input && input.priority) || "normal",
      createdAt: new Date().toISOString()
    };
    state.todos.unshift(todo);
    persist();
    return todo;
  }

  function toggleTodo(id) {
    const todo = state.todos.find((item) => item.id === id);
    if (!todo) return null;
    todo.done = !todo.done;
    todo.doneAt = todo.done ? new Date().toISOString() : "";
    persist();
    return todo;
  }

  function deleteTodo(id) {
    return removeById(state.todos, id);
  }

  function addWish(input) {
    const title = typeof input === "string" ? input : input && input.title;
    const value = String(title || "").trim();
    if (!value) return null;
    const wish = {
      id: uid("wish"),
      title: value.slice(0, 140),
      note: (input && input.note) || "",
      done: false,
      createdAt: new Date().toISOString()
    };
    state.wishlist.unshift(wish);
    persist();
    return wish;
  }

  function toggleWish(id) {
    const wish = state.wishlist.find((item) => item.id === id);
    if (!wish) return null;
    wish.done = !wish.done;
    persist();
    return wish;
  }

  function deleteWish(id) {
    return removeById(state.wishlist, id);
  }

  /* ---------- reminders ---------- */

  function addReminder(input) {
    const title = String(input.title || "").trim();
    if (!title || !input.at) return null;
    const repeat = ["none", "daily", "weekly", "monthly"].includes(input.repeat) ? input.repeat : "none";
    const reminder = {
      id: uid("reminder"),
      title: title.slice(0, 120),
      at: input.at,
      repeat,
      kind: input.kind || "study",
      sessionId: input.sessionId || "",
      linkedTaskId: input.linkedTaskId || "",
      fired: false,
      createdAt: new Date().toISOString()
    };
    state.reminders.push(reminder);
    state.reminders.sort((a, b) => new Date(a.at) - new Date(b.at));
    persist();
    return reminder;
  }

  function deleteReminder(id) {
    return removeById(state.reminders, id);
  }

  function markReminderFired(id) {
    const reminder = state.reminders.find((item) => item.id === id);
    if (!reminder) return;
    const repeat = reminder.repeat || "none";
    reminder.lastFiredAt = new Date().toISOString();
    reminder.firedAt = reminder.lastFiredAt;
    reminder.fired = repeat === "none";
    persist();
  }

  /* ---------- safety ---------- */

  function saveSafety(patch) {
    Object.assign(state.safety, patch);
    persist();
    return state.safety;
  }

  function saveMedical(patch) {
    state.safety.medical = Object.assign({}, state.safety.medical || {}, patch, {
      updatedAt: new Date().toISOString()
    });
    persist();
    return state.safety.medical;
  }

  function saveSafeTrip(patch) {
    state.safeTrip = Object.assign({}, state.safeTrip || {}, patch);
    persist();
    return state.safeTrip;
  }

  function savePrayer(patch) {
    state.prayer = Object.assign({}, state.prayer || {}, patch);
    persist();
    return state.prayer;
  }

  function hasPin() {
    return Boolean(state.safety.pinHash && state.safety.pinSalt);
  }

  /* ---------- backup ---------- */

  function exportData() {
    return {
      app: "marsa",
      version: 1,
      exportedAt: new Date().toISOString(),
      life: clone(state),
      main: (function () {
        try {
          return JSON.parse(window.localStorage.getItem("marsa_main_v1") || "null");
        } catch (error) {
          return null;
        }
      })()
    };
  }

  function importData(payload) {
    if (!payload || typeof payload !== "object") return false;
    const life = payload.life || (payload.journal ? payload : null);
    if (!life) return false;
    const merged = mergeDefaults(buildDefaults(), life);
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, merged);
    persist();
    if (payload.main) {
      try {
        window.localStorage.setItem("marsa_main_v1", JSON.stringify(payload.main));
      } catch (error) {
        console.warn("Main Marsa store could not be restored.", error);
      }
    }
    return true;
  }

  function markExport() {
    state.backup.lastExport = new Date().toISOString();
    persist();
  }

  function resetLife() {
    const fresh = buildDefaults();
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, fresh);
    persist();
  }

  /* ---------- audio blobs (IndexedDB) ---------- */

  const AudioDB = (function () {
    const DB_NAME = "marsa_audio";
    const STORE = "clips";
    let dbPromise = null;

    function open() {
      if (!isBrowser || !window.indexedDB) return Promise.reject(new Error("IndexedDB is not available."));
      if (dbPromise) return dbPromise;
      dbPromise = new Promise((resolve, reject) => {
        const request = window.indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return dbPromise;
    }

    function withStore(mode, callback) {
      return open().then((db) => new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        let request;
        try {
          request = callback(store);
        } catch (error) {
          reject(error);
          return;
        }
        tx.oncomplete = () => resolve(request ? request.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }));
    }

    function blobToBase64(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    }

    function base64ToBlob(data, mime) {
      const binary = atob(String(data || ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type: mime || "audio/webm" });
    }

    return {
      put(id, blob) {
        return withStore("readwrite", (store) => store.put(blob, id));
      },
      get(id) {
        return withStore("readonly", (store) => store.get(id));
      },
      remove(id) {
        return withStore("readwrite", (store) => store.delete(id));
      },
      keys() {
        return withStore("readonly", (store) => store.getAllKeys()).then((list) => list || []);
      },
      /* التسجيلات الصوتية بتطلع في النسخة الاحتياطية زي أي حاجة تانية */
      async exportAll() {
        const ids = await this.keys();
        const out = [];
        for (const id of ids) {
          const blob = await this.get(id);
          if (!blob) continue;
          out.push({ id: id, mime: blob.type || "audio/webm", data: await blobToBase64(blob) });
        }
        return out;
      },
      async importAll(items) {
        const rows = Array.isArray(items) ? items : [];
        let added = 0;
        for (const row of rows) {
          if (!row || !row.id || !row.data) continue;
          try {
            await this.put(row.id, base64ToBlob(row.data, row.mime));
            added += 1;
          } catch (error) {
            /* مقطع واحد بايظ ما يوقفش الباقي */
          }
        }
        return added;
      }
    };
  })();

  window.MarsaAudioDB = AudioDB;

  window.MarsaLifeStore = {
    STORAGE_KEY,
    state,
    persist,
    dateKey,
    uid,
    clone,
    addJournal,
    updateJournal,
    deleteJournal,
    addCapsule,
    deleteCapsule,
    capsuleIsOpen,
    addMedia,
    updateMedia,
    deleteMedia,
    toggleSavedIdea,
    isIdeaSaved,
    deleteSavedIdea,
    seen,
    recordSeen,
    recordStudioPrompt,
    saveCycle,
    logPeriod,
    getHydration,
    setHydration,
    addHydration,
    routineFor,
    toggleRoutine,
    workoutsFor,
    toggleWorkout,
    lensFor,
    setLensHours,
    saveLens,
    setBudgetLimit,
    addExpense,
    deleteExpense,
    addGoal,
    contributeGoal,
    deleteGoal,
    catMood,
    petCat,
    renameCat,
    addHabit,
    toggleHabit,
    deleteHabit,
    habitStreak,
    addTodo,
    toggleTodo,
    deleteTodo,
    addWish,
    toggleWish,
    deleteWish,
    addReminder,
    deleteReminder,
    markReminderFired,
    saveSafety,
    saveMedical,
    saveSafeTrip,
    savePrayer,
    hasPin,
    exportData,
    importData,
    markExport,
    resetLife,
    AudioDB
  };
})();
