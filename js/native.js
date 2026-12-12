/* ============================================================
   Marsa — thin bridge to the Android wrapper
   Everything degrades gracefully in a normal browser.
   ============================================================ */
(function () {
  "use strict";

  const bridge = window.MarsaAndroid || null;
  const permissionCallbacks = [];

  function method(name) {
    return bridge && typeof bridge[name] === "function" ? bridge[name].bind(bridge) : null;
  }

  function available() {
    return Boolean(method("syncAlarms"));
  }

  function syncAlarms(alarms) {
    const sync = method("syncAlarms");
    if (!sync) return false;
    try {
      sync(JSON.stringify(alarms || []));
      return true;
    } catch (error) {
      console.warn("Marsa: could not sync alarms", error);
      return false;
    }
  }

  function notificationsEnabled() {
    const native = method("notificationsEnabled");
    if (native) {
      try { return Boolean(native()); } catch (error) { return false; }
    }
    if ("Notification" in window) return Notification.permission === "granted";
    return false;
  }

  function requestNotificationPermission(callback) {
    if (typeof callback === "function") permissionCallbacks.push(callback);
    const native = method("requestNotificationPermission");
    if (native) {
      try {
        native();
        return;
      } catch (error) {
        console.warn("Marsa: native permission request failed", error);
      }
    }
    if (!("Notification" in window)) {
      settlePermission(false);
      return;
    }
    Notification.requestPermission().then((result) => settlePermission(result === "granted")).catch(() => settlePermission(false));
  }

  function settlePermission(granted) {
    while (permissionCallbacks.length) {
      const callback = permissionCallbacks.shift();
      try { callback(Boolean(granted)); } catch (error) { console.warn(error); }
    }
  }

  function _permissionResult(granted) {
    settlePermission(Boolean(granted));
  }

  function canScheduleExactAlarms() {
    const native = method("canScheduleExactAlarms");
    if (!native) return null;
    try { return Boolean(native()); } catch (error) { return false; }
  }

  function openExactAlarmSettings() {
    const native = method("openExactAlarmSettings");
    if (!native) return false;
    try { native(); return true; } catch (error) { return false; }
  }

  function moveToBackground() {
    const native = method("moveToBackground");
    if (native) {
      try { native(); return true; } catch (error) { return false; }
    }
    return false;
  }

  function setSecureScreen(enabled) {
    const native = method("setSecureScreen");
    if (!native) return false;
    try { native(Boolean(enabled)); return true; } catch (error) { return false; }
  }

  function vibrate(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern || 120);
  }

  window.MarsaNative = {
    available,
    syncAlarms,
    notificationsEnabled,
    requestNotificationPermission,
    settlePermission,
    _permissionResult,
    canScheduleExactAlarms,
    openExactAlarmSettings,
    moveToBackground,
    setSecureScreen,
    vibrate
  };
})();
