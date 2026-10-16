(() => {
  const userAgent = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(userAgent);
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const isStandalone = Boolean(isNativeApp || window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches);
  if (isIos) document.documentElement.classList.add("app-ios");
  if (isAndroid) document.documentElement.classList.add("app-android");
  document.documentElement.classList.add(isStandalone ? "app-standalone" : "app-browser");
  // Opening animation, once per cold start. It never blocks taps and is skipped when motion is reduced.
  try {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem("immigre-app-intro")) {
      sessionStorage.setItem("immigre-app-intro", "1");
      document.documentElement.classList.add("app-intro-play");
      setTimeout(() => document.documentElement.classList.remove("app-intro-play"), 1000);
    }
  } catch {}
})();
