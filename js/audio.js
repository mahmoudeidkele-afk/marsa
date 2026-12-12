/* ============================================================
   Marsa — one gentle Quran audio player for the whole app
   ============================================================ */
(function () {
  "use strict";

  let audio = null;
  let els = {};
  let state = {
    mode: null,
    surah: null,
    ayah: null,
    reciterId: "alafasy",
    title: "",
    subtitle: "",
    loading: false,
    ended: false,
    fallbackTried: false
  };

  function pad(value, size) {
    return String(value).padStart(size, "0");
  }

  function formatSeconds(value) {
    if (!Number.isFinite(value) || value < 0) return "0:00";
    const minutes = Math.floor(value / 60);
    const seconds = Math.floor(value % 60);
    return `${minutes}:${pad(seconds, 2)}`;
  }

  function getReciter(id) {
    const reciters = window.MARSA_DATA.reciters;
    return reciters.find((reciter) => reciter.id === id) || reciters[0];
  }

  function fullAudioUrl(reciter, surahNumber) {
    return `https://server8.mp3quran.net/${reciter.fullServer}/${pad(surahNumber, 3)}.mp3`;
  }

  function ayahAudioUrl(reciter, globalAyahNumber, bitrate) {
    return `https://cdn.islamic.network/quran/audio/${bitrate || 128}/${reciter.ayahEdition}/${globalAyahNumber}.mp3`;
  }

  function publicState() {
    return {
      ...state,
      playing: audio ? !audio.paused : false,
      currentTime: audio ? audio.currentTime : 0,
      duration: audio && Number.isFinite(audio.duration) ? audio.duration : 0
    };
  }

  function notify() {
    document.dispatchEvent(new CustomEvent("marsa:audiochange", { detail: publicState() }));
  }

  function updateToggle() {
    if (!els.toggleIcon) return;
    const paused = audio.paused;
    els.toggleIcon.setAttribute("href", paused ? "#icon-play" : "#icon-pause");
    els.toggle.setAttribute("aria-label", paused ? "تشغيل التلاوة" : "إيقاف مؤقت");
  }

  function updateDock() {
    if (!els.dock) return;
    els.dock.hidden = !state.mode;
    if (!state.mode) {
      document.body.classList.remove("has-audio");
      return;
    }
    document.body.classList.add("has-audio");
    els.title.textContent = state.title;
    els.subtitle.textContent = state.subtitle;
    els.dock.classList.toggle("is-loading", state.loading);
    updateToggle();
    updateProgress();
  }

  function updateProgress() {
    if (!audio || !els.progress) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    els.progress.max = duration || 0;
    els.progress.value = current || 0;
    const percentage = duration ? (current / duration) * 100 : 0;
    els.progress.style.setProperty("--audio-progress", `${percentage}%`);
    if (els.current) els.current.textContent = formatSeconds(current);
    if (els.duration) els.duration.textContent = formatSeconds(duration);
  }

  function revealDock() {
    updateDock();
    requestAnimationFrame(() => els.dock && els.dock.classList.add("is-open"));
  }

  function safePlay() {
    const promise = audio.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch((error) => {
        console.warn("Marsa audio play was interrupted", error);
        state.loading = false;
        updateDock();
        if (error.name !== "AbortError") {
          window.MarsaUI.toast("تعذّر تشغيل التلاوة. تأكدي من اتصال الإنترنت.", "warning");
        }
      });
    }
  }

  function setMediaSession() {
    if (!("mediaSession" in navigator) || !state.surah) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: state.title,
        artist: getReciter(state.reciterId).name,
        album: "القرآن الكريم — مَرْسَى"
      });
    } catch (error) {
      /* Media session is a nice extra, never a blocker. */
    }
  }

  function loadAndPlay(src, options) {
    const opts = options || {};
    state.loading = true;
    state.ended = false;
    state.fallbackTried = false;
    audio.src = src;
    audio.load();
    revealDock();
    updateDock();
    if (opts.mediaSession) setMediaSession();
    // Starting audio from a direct tap is permitted; call immediately.
    safePlay();
  }

  function playSurah(surah, reciterId) {
    if (!audio || !surah) return;
    const reciter = getReciter(reciterId || state.reciterId);
    state = {
      mode: "surah",
      surah,
      ayah: null,
      reciterId: reciter.id,
      title: `سورة ${surah.name}`,
      subtitle: `تلاوة ${reciter.name}`,
      loading: true,
      ended: false,
      fallbackTried: false
    };
    const src = fullAudioUrl(reciter, surah.number);
    loadAndPlay(src, { mediaSession: true });
    window.MarsaStore.setLastRead(surah.number, 1);
    notify();
  }

  function playAyah(surah, ayah, reciterId) {
    if (!audio || !surah || !ayah) return;
    const reciter = getReciter(reciterId || state.reciterId);
    state = {
      mode: "ayah",
      surah,
      ayah,
      reciterId: reciter.id,
      title: `سورة ${surah.name}`,
      subtitle: `الآية ${window.MarsaUI.toArabicDigits(ayah.n)} • ${reciter.name}`,
      loading: true,
      ended: false,
      fallbackTried: false
    };
    const src = ayahAudioUrl(reciter, ayah.g, 128);
    loadAndPlay(src, { mediaSession: true });
    document.dispatchEvent(new CustomEvent("marsa:ayahchange", {
      detail: { surah: surah.number, ayah: ayah.n, global: ayah.g }
    }));
    notify();
  }

  function playNextAyah() {
    if (state.mode !== "ayah" || !state.ayah) return false;
    const quran = window.MarsaQuran;
    if (!quran || typeof quran.getLoadedSurah !== "function") return false;
    const data = quran.getLoadedSurah(state.surah.number);
    if (!data || !Array.isArray(data.ayahs)) return false;
    const index = data.ayahs.findIndex((ayah) => ayah.g === state.ayah.g);
    const nextAyah = data.ayahs[index + 1];
    if (!nextAyah) return false;
    playAyah(state.surah, nextAyah, state.reciterId);
    return true;
  }

  function toggle() {
    if (!audio || !state.mode) {
      window.MarsaUI.toast("اختاري سورة أو آية لتشغيل التلاوة", "info");
      return;
    }
    if (audio.paused) {
      if (audio.ended || state.ended) {
        audio.currentTime = 0;
        state.ended = false;
      }
      safePlay();
    } else {
      audio.pause();
    }
  }

  function close() {
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    state = {
      mode: null,
      surah: null,
      ayah: null,
      reciterId: state.reciterId,
      title: "",
      subtitle: "",
      loading: false,
      ended: false,
      fallbackTried: false
    };
    if (els.dock) {
      els.dock.classList.remove("is-open");
      setTimeout(() => {
        if (!state.mode && els.dock) els.dock.hidden = true;
      }, 240);
    }
    document.body.classList.remove("has-audio");
    notify();
  }

  function bindAudioEvents() {
    audio.addEventListener("loadedmetadata", () => {
      state.loading = false;
      updateDock();
      notify();
    });
    audio.addEventListener("canplay", () => {
      state.loading = false;
      updateDock();
    });
    audio.addEventListener("waiting", () => {
      state.loading = true;
      if (els.dock) els.dock.classList.add("is-loading");
    });
    audio.addEventListener("playing", () => {
      state.loading = false;
      state.ended = false;
      if (els.dock) els.dock.classList.remove("is-loading");
      updateToggle();
      notify();
    });
    audio.addEventListener("pause", () => {
      updateToggle();
      notify();
    });
    audio.addEventListener("play", () => {
      updateToggle();
      notify();
    });
    audio.addEventListener("timeupdate", updateProgress);
    audio.addEventListener("durationchange", updateProgress);
    audio.addEventListener("ended", () => {
      if (state.mode === "ayah" && playNextAyah()) return;
      state.ended = true;
      state.loading = false;
      updateToggle();
      updateProgress();
      notify();
    });
    audio.addEventListener("error", () => {
      if (!state.mode) return;
      state.loading = false;
      updateDock();
      if (!state.fallbackTried && state.mode === "ayah" && state.ayah) {
        state.fallbackTried = true;
        const reciter = getReciter(state.reciterId);
        audio.src = ayahAudioUrl(reciter, state.ayah.g, 64);
        audio.load();
        safePlay();
        return;
      }
      window.MarsaUI.toast("تعذّر تشغيل التلاوة الآن. جرّبي قارئًا آخر أو تحققي من الإنترنت.", "warning");
      notify();
    });
  }

  function bindControls() {
    els.toggle.addEventListener("click", toggle);
    els.close.addEventListener("click", close);
    els.progress.addEventListener("input", () => {
      if (!audio || !Number.isFinite(audio.duration)) return;
      const nextTime = Number(els.progress.value);
      audio.currentTime = nextTime;
      updateProgress();
    });
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.setActionHandler("play", () => {
          if (audio && state.mode) safePlay();
        });
        navigator.mediaSession.setActionHandler("pause", () => {
          if (audio) audio.pause();
        });
        navigator.mediaSession.setActionHandler("stop", close);
      } catch (error) {
        /* optional feature */
      }
    }
  }

  function init() {
    audio = new Audio();
    audio.preload = "metadata";
    audio.setAttribute("playsinline", "");
    els = {
      dock: document.getElementById("audio-dock"),
      title: document.getElementById("audio-title"),
      subtitle: document.getElementById("audio-subtitle"),
      toggle: document.getElementById("audio-toggle"),
      toggleIcon: document.getElementById("audio-toggle-icon"),
      progress: document.getElementById("audio-progress"),
      current: document.getElementById("audio-current"),
      duration: document.getElementById("audio-duration"),
      close: document.getElementById("audio-close")
    };
    if (!els.dock) return;
    bindAudioEvents();
    bindControls();
    updateDock();
  }

  window.MarsaAudio = {
    init,
    playSurah,
    playAyah,
    toggle,
    close,
    getState: publicState,
    isAyah(globalNumber) {
      return state.mode === "ayah" && state.ayah && state.ayah.g === Number(globalNumber);
    },
    isSurah(surahNumber) {
      return state.mode === "surah" && state.surah && state.surah.number === Number(surahNumber);
    }
  };
})();
