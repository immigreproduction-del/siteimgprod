/* Lever et coucher du soleil (Paris) selon la date : l'accueil suit les vraies saisons.
   En hiver, 7 h est encore la nuit ; en été, 20 h est encore l'après-midi. */
(() => {
  "use strict";

  const LATITUDE = 48.85;
  const LONGITUDE = 2.35;
  const DAWN_MINUTES = 45;    // the sky lightens before sunrise
  const GOLDEN_MINUTES = 60;  // sunset light starts an hour before sunset
  const DUSK_MINUTES = 40;    // after sunset, the evening image stays until civil dusk

  // Standard NOAA approximation, accurate to a few minutes. Returns local hours (device time zone).
  function times(date = new Date()) {
    const rad = Math.PI / 180;
    const startOfYear = Date.UTC(date.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - startOfYear) / 86_400_000) + 1;
    const gamma = (2 * Math.PI / 365) * (dayOfYear - 1);
    const equationOfTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const declination = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    const hourAngle = Math.acos(Math.cos(90.833 * rad) / (Math.cos(LATITUDE * rad) * Math.cos(declination)) - Math.tan(LATITUDE * rad) * Math.tan(declination)) / rad;
    const localOffset = -date.getTimezoneOffset();
    const sunrise = (720 - 4 * (LONGITUDE + hourAngle) - equationOfTime + localOffset) / 60;
    const sunset = (720 - 4 * (LONGITUDE - hourAngle) - equationOfTime + localOffset) / 60;
    return { sunrise, sunset };
  }

  function hoursOf(date) {
    return date.getHours() + date.getMinutes() / 60;
  }

  function period(date = new Date()) {
    const { sunrise, sunset } = times(date);
    const hours = hoursOf(date);
    if (hours < sunrise - DAWN_MINUTES / 60 || hours >= sunset + DUSK_MINUTES / 60) return "night";
    if (hours < 12) return "morning";
    if (hours < sunset - GOLDEN_MINUTES / 60) return "afternoon";
    return "evening";
  }

  // 0 → 1 across the current period, used to move the sun (afternoon) and the moon (night).
  function progress(date = new Date()) {
    const { sunrise, sunset } = times(date);
    const hours = hoursOf(date);
    const current = period(date);
    if (current === "afternoon") {
      const end = sunset - GOLDEN_MINUTES / 60;
      return Math.min(1, Math.max(0, (hours - 12) / Math.max(.5, end - 12)));
    }
    if (current === "night") {
      const start = sunset + DUSK_MINUTES / 60;
      const end = sunrise - DAWN_MINUTES / 60 + 24;
      const since = hours >= start ? hours - start : hours + 24 - start;
      return Math.min(1, Math.max(0, since / Math.max(1, end - start)));
    }
    return 0;
  }

  window.ImmigreSun = { times, period, progress };
})();
