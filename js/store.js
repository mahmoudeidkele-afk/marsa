/* ============================================================
   Marsa — local-first store
   Every note, task, favourite and intention lives on this device.
   ============================================================ */
(function () {
  "use strict";

  const STORAGE_KEY = "marsa_main_v1";


  /* Earlier builds kept everything under a different key. Adopt it once, so
     nobody's diary, budget or Quran bookmarks are lost by the rename. */
  (function adoptEarlierStore() {
    try {
      if (localStorage.getItem(STORAGE_KEY)) return;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || key.indexOf("marsa_") !== 0) continue;
        const raw = localStorage.getItem(key);
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (error) {
          continue;
        }
        if (!parsed || typeof parsed !== "object") continue;
        if (typeof parsed.version !== "number") continue;
        if (!Array.isArray(parsed.notes) || !parsed.tasks || !parsed.quran) continue;
        localStorage.setItem(STORAGE_KEY, raw);
        return;
      }
    } catch (error) {
      console.warn("Marsa: could not adopt the earlier local store.", error);
    }
  })();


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

  function buildDefaults() {
    const data = window.MARSA_DATA;
    const now = new Date();
    const today = dateKey(now);

    const tasks = {};
    tasks[today] = data.starterContent.tasks.map((task) => ({
      id: uid("task"),
      text: task.text,
      category: task.category,
      done: task.done,
      createdAt: now.toISOString()
    }));

    const sessions = data.starterContent.sessions.map((session) => ({
      ...session,
      id: uid("session")
    }));

    const notes = [
      {
        id: uid("note"),
        title: data.starterContent.note.title,
        body: data.starterContent.note.body,
        category: data.starterContent.note.category,
        color: data.starterContent.note.color,
        pinned: data.starterContent.note.pinned,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      }
    ];

    return {
      version: 1,
      createdAt: now.toISOString(),
      tasks,
      sessions,
      notes,
      readSurahs: [],
      lastRead: null,
      quran: {
        reciter: "alafasy",
        fontSize: 1,
        view: "list"
      },
      adhkar: {},
      trips: clone(data.destinations),
      fashionFavorites: [],
      memorial: {
        candles: {},
        duaCounts: {},
        letters: []
      },
      heroImage: "assets/images/sea-beach.jpg",
      customVideos: [],
      settings: {
        reduceMotion: false,
        hideWelcomeNote: false
      }
    };
  }

  function mergeState(defaults, saved) {
    const state = { ...defaults, ...saved };
    state.quran = { ...defaults.quran, ...(saved.quran || {}) };
    state.memorial = { ...defaults.memorial, ...(saved.memorial || {}) };
    state.settings = { ...defaults.settings, ...(saved.settings || {}) };
    state.tasks = saved.tasks || defaults.tasks;
    state.sessions = Array.isArray(saved.sessions) ? saved.sessions : defaults.sessions;
    state.notes = Array.isArray(saved.notes) ? saved.notes : defaults.notes;
    state.trips = Array.isArray(saved.trips) ? saved.trips : defaults.trips;
    state.readSurahs = Array.isArray(saved.readSurahs) ? saved.readSurahs : [];
    state.fashionFavorites = Array.isArray(saved.fashionFavorites) ? saved.fashionFavorites : [];
    state.customVideos = Array.isArray(saved.customVideos) ? saved.customVideos : [];
    state.adhkar = saved.adhkar && typeof saved.adhkar === "object" ? saved.adhkar : {};
    state.memorial.candles = state.memorial.candles || {};
    state.memorial.duaCounts = state.memorial.duaCounts || {};
    state.memorial.letters = Array.isArray(state.memorial.letters) ? state.memorial.letters : [];
    return state;
  }

  function loadState() {
    const defaults = buildDefaults();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const saved = JSON.parse(raw);
      return mergeState(defaults, saved);
    } catch (error) {
      console.warn("Marsa: could not read local data, starting fresh.", error);
      return defaults;
    }
  }

  let state = null;

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Marsa: could not save locally.", error);
      if (window.MarsaUI) {
        window.MarsaUI.toast("تعذّر حفظ البيانات على هذا الجهاز.", "warning");
      }
    }
  }

  function ensure() {
    if (!state) init();
    return state;
  }

  function init() {
    state = loadState();
    persist();
    return state;
  }

  function todayTasks() {
    ensure();
    return state.tasks[dateKey()] || [];
  }

  function ensureTodayTasks() {
    ensure();
    const key = dateKey();
    if (!Array.isArray(state.tasks[key])) state.tasks[key] = [];
    return state.tasks[key];
  }

  function addTask(text, category, options) {
    const trimmed = String(text || "").trim();
    if (!trimmed) return null;
    const tasks = ensureTodayTasks();
    const extra = options || {};
    const task = {
      id: uid("task"),
      text: trimmed,
      category: category || "دراسة",
      done: false,
      at: String(extra.at || ""),
      repeat: extra.repeat || "none",
      createdAt: new Date().toISOString()
    };
    tasks.unshift(task);
    persist();
    return task;
  }

  function toggleTask(id) {
    const task = todayTasks().find((item) => item.id === id);
    if (!task) return;
    task.done = !task.done;
    persist();
  }

  function deleteTask(id) {
    const key = dateKey();
    state.tasks[key] = (state.tasks[key] || []).filter((task) => task.id !== id);
    persist();
  }

  function clearCompletedTasks() {
    const key = dateKey();
    state.tasks[key] = (state.tasks[key] || []).filter((task) => !task.done);
    persist();
  }

  function addSession(session) {
    const newSession = {
      id: uid("session"),
      day: Number(session.day),
      start: session.start,
      end: session.end,
      title: String(session.title || "").trim(),
      place: String(session.place || "").trim(),
      type: session.type || "محاضرة"
    };
    state.sessions.push(newSession);
    persist();
    return newSession;
  }

  function updateSession(id, patch) {
    const session = state.sessions.find((item) => item.id === id);
    if (!session) return null;
    Object.assign(session, patch);
    persist();
    return session;
  }

  function deleteSession(id) {
    state.sessions = state.sessions.filter((session) => session.id !== id);
    persist();
  }

  function addNote(note) {
    const now = new Date().toISOString();
    const newNote = {
      id: uid("note"),
      title: String(note.title || "بدون عنوان").trim(),
      body: String(note.body || "").trim(),
      category: note.category || "عام",
      color: note.color || "sage",
      pinned: Boolean(note.pinned),
      createdAt: now,
      updatedAt: now
    };
    state.notes.unshift(newNote);
    persist();
    return newNote;
  }

  function updateNote(id, patch) {
    const note = state.notes.find((item) => item.id === id);
    if (!note) return null;
    Object.assign(note, patch, { updatedAt: new Date().toISOString() });
    persist();
    return note;
  }

  function deleteNote(id) {
    state.notes = state.notes.filter((note) => note.id !== id);
    persist();
  }

  function togglePin(id) {
    const note = state.notes.find((item) => item.id === id);
    if (!note) return;
    note.pinned = !note.pinned;
    note.updatedAt = new Date().toISOString();
    persist();
  }

  function setLastRead(surah, ayah) {
    state.lastRead = {
      surah: Number(surah),
      ayah: Number(ayah || 1),
      at: new Date().toISOString()
    };
    persist();
    return state.lastRead;
  }

  function hasRead(surahNumber) {
    ensure();
    return state.readSurahs.includes(Number(surahNumber));
  }

  function toggleReadSurah(surahNumber) {
    ensure();
    const number = Number(surahNumber);
    if (state.readSurahs.includes(number)) {
      state.readSurahs = state.readSurahs.filter((item) => item !== number);
    } else {
      state.readSurahs.push(number);
    }
    persist();
    return state.readSurahs.includes(number);
  }

  function getAdhkarCount(itemId) {
    const today = state.adhkar[dateKey()];
    return today && today[itemId] ? today[itemId] : 0;
  }

  function incrementAdhkar(itemId) {
    const key = dateKey();
    state.adhkar[key] = state.adhkar[key] || {};
    state.adhkar[key][itemId] = (state.adhkar[key][itemId] || 0) + 1;
    persist();
    return state.adhkar[key][itemId];
  }

  function resetAdhkarCategory(categoryId, items) {
    const key = dateKey();
    state.adhkar[key] = state.adhkar[key] || {};
    items.forEach((item) => {
      if (item.category === categoryId) delete state.adhkar[key][item.id];
    });
    persist();
  }

  function toggleTripVisited(id) {
    const trip = state.trips.find((item) => item.id === id);
    if (!trip) return;
    trip.visited = !trip.visited;
    persist();
  }

  function addTrip(trip) {
    const newTrip = {
      id: uid("trip"),
      name: String(trip.name || "").trim(),
      country: String(trip.country || "").trim(),
      note: String(trip.note || "").trim(),
      tag: String(trip.tag || "حلم جديد").trim(),
      image: "",
      visited: false,
      custom: true
    };
    state.trips.unshift(newTrip);
    persist();
    return newTrip;
  }

  function deleteTrip(id) {
    state.trips = state.trips.filter((trip) => trip.id !== id);
    persist();
  }

  function toggleFashionFavorite(id) {
    ensure();
    if (state.fashionFavorites.includes(id)) {
      state.fashionFavorites = state.fashionFavorites.filter((item) => item !== id);
    } else {
      state.fashionFavorites.push(id);
    }
    persist();
    return state.fashionFavorites.includes(id);
  }

  function addCandle() {
    const key = dateKey();
    state.memorial.candles[key] = (state.memorial.candles[key] || 0) + 1;
    persist();
    return state.memorial.candles[key];
  }

  function candlesToday() {
    return state.memorial.candles[dateKey()] || 0;
  }

  function totalCandles() {
    return Object.values(state.memorial.candles).reduce((sum, value) => sum + value, 0);
  }

  function incrementDua(number) {
    const id = String(number);
    state.memorial.duaCounts[id] = (state.memorial.duaCounts[id] || 0) + 1;
    persist();
    return state.memorial.duaCounts[id];
  }

  function totalDuas() {
    return Object.values(state.memorial.duaCounts).reduce((sum, value) => sum + value, 0);
  }

  function addLetter(text) {
    const value = String(text || "").trim();
    if (!value) return null;
    const letter = {
      id: uid("letter"),
      text: value,
      at: new Date().toISOString()
    };
    state.memorial.letters.unshift(letter);
    persist();
    return letter;
  }

  function deleteLetter(id) {
    state.memorial.letters = state.memorial.letters.filter((letter) => letter.id !== id);
    persist();
  }

  function addCustomVideo(video) {
    const entry = {
      ...video,
      id: uid("video"),
      custom: true
    };
    state.customVideos.unshift(entry);
    persist();
    return entry;
  }

  function deleteCustomVideo(id) {
    state.customVideos = state.customVideos.filter((video) => video.id !== id);
    persist();
  }

  function setHeroImage(src) {
    state.heroImage = src;
    persist();
  }

  function setQuranSetting(patch) {
    state.quran = { ...state.quran, ...patch };
    persist();
  }

  function khatmaPercent() {
    ensure();
    return Math.round((state.readSurahs.length / 114) * 100);
  }

  function resetAll() {
    state = buildDefaults();
    persist();
  }

  window.MarsaStore = {
    init,
    get state() {
      return ensure();
    },
    save: persist,
    dateKey,
    uid,
    todayTasks,
    addTask,
    toggleTask,
    deleteTask,
    clearCompletedTasks,
    addSession,
    updateSession,
    deleteSession,
    addNote,
    updateNote,
    deleteNote,
    togglePin,
    setLastRead,
    hasRead,
    toggleReadSurah,
    getAdhkarCount,
    incrementAdhkar,
    resetAdhkarCategory,
    toggleTripVisited,
    addTrip,
    deleteTrip,
    toggleFashionFavorite,
    addCandle,
    candlesToday,
    totalCandles,
    incrementDua,
    totalDuas,
    addLetter,
    deleteLetter,
    addCustomVideo,
    deleteCustomVideo,
    setHeroImage,
    setQuranSetting,
    khatmaPercent,
    resetAll
  };
})();
