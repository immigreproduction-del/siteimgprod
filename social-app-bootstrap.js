(() => {
  const userAgent = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(userAgent);
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const isStandalone = Boolean(isNativeApp || window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches);
  if (isIos) document.documentElement.classList.add("app-ios");
  if (isAndroid) document.documentElement.classList.add("app-android");
  document.documentElement.classList.add(isStandalone ? "app-standalone" : "app-browser");
})();
