(function initImmigreKlipLibrary(globalScope) {
  "use strict";

  const klips = Object.freeze([
    Object.freeze({ id: "ouga-revive-v2", title: "OUGA x REVIVE V2", tag: "KLIP 01", youtubeId: "W5Q9toPL_-4" }),
    Object.freeze({ id: "no-al-marj-no-party", title: "No Al Marj No Party", tag: "KLIP 02", youtubeId: "3TWZNspQWkE" }),
    Object.freeze({ id: "armee-en-marche", title: "L'armée est en marche", tag: "KLIP 03", youtubeId: "xgcZTZjWse0" }),
    Object.freeze({ id: "medecin-sky-james", title: "Le médecin Sky James", tag: "KLIP 04", youtubeId: "VK3reWB8i5I" }),
    Object.freeze({ id: "sky-james-en-folie", title: "Sky James en folie", tag: "KLIP 05", youtubeId: "anj2C_vqH_0" }),
    Object.freeze({ id: "biere-de-pression", title: "Une bière de pression", tag: "KLIP 06", youtubeId: "0mDLuoDOMa4" }),
  ]);

  const api = Object.freeze({
    all: () => klips.map((klip) => ({ ...klip })),
    count: klips.length,
  });

  if (globalScope) globalScope.ImmigreKlips = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null);
