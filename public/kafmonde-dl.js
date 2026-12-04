/* Onglet Kafmonde : sur un ordi (Windows ou Mac), on propose d'abord l'appli (dernière release GitHub, téléchargement
   direct, la version de son système en premier, l'autre en petit), avec la possibilité de jouer quand même dans le
   navigateur. Ailleurs (téléphone, tablette, appli elle-même) : rien ne change. */
(() => {
  "use strict";

  const RELEASE = "https://github.com/immigreproduction-del/kafmonde/releases/latest/download/";
  const SKIP_KEY = "immigre-kafmonde-dl-skip";
  const ua = navigator.userAgent;
  const inApp = /Electron|Kafmonde/i.test(ua);
  const windowsPc = /Windows NT/i.test(ua);
  // Un iPad se dit « Macintosh » : il a un écran tactile, pas un Mac.
  const mac = /Macintosh|Mac OS X/i.test(ua) && !(navigator.maxTouchPoints > 1);
  if (inApp || !(windowsPc || mac)) return;
  const SYSTEMS = {
    windows: {
      file: "Kafmonde-Setup.exe", name: "Windows", kicker: "NOUVELLE APPLI WINDOWS", line: "Windows · gratuit · se met à jour toute seule",
      notes: "Notifications Windows pour les chuchotements et les amis",
      done: "Téléchargement lancé. Ouvre <b>Kafmonde-Setup.exe</b> une fois terminé, et c'est parti.",
    },
    mac: {
      file: "Kafmonde-Mac.dmg", name: "Mac", kicker: "NOUVELLE APPLI MAC", line: "Mac Intel et Apple Silicon · gratuit",
      notes: "Notifications et pastille sur l'icône du Dock",
      done: "Téléchargement lancé. Ouvre <b>Kafmonde-Mac.dmg</b> et glisse Kafmonde dans Applications. À la première ouverture, si le Mac bloque : Réglages système › Confidentialité et sécurité › <b>Ouvrir quand même</b>.",
    },
  };
  const mine = SYSTEMS[mac ? "mac" : "windows"];
  const other = SYSTEMS[mac ? "windows" : "mac"];

  const skipped = () => { try { return localStorage.getItem(SKIP_KEY) === "1"; } catch { return false; } };
  let dialog = null;
  let lastFocus = null;

  function build() {
    dialog = document.createElement("div");
    dialog.className = "kmdl";
    dialog.hidden = true;
    dialog.innerHTML = `
      <div class="kmdl-backdrop" data-kmdl-close></div>
      <section class="kmdl-card" role="dialog" aria-modal="true" aria-labelledby="kmdlTitle">
        <button class="kmdl-x" type="button" data-kmdl-close aria-label="Fermer">×</button>
        <div class="kmdl-hero" aria-hidden="true">
          <i class="kmdl-stars"></i><i class="kmdl-moon"></i>
          <img src="/assets/monde/kafville/place.webp" alt="" decoding="async" />
        </div>
        <div class="kmdl-body">
          <small class="kmdl-kicker"><span class="kmdl-orb"></span>${mine.kicker}</small>
          <h2 id="kmdlTitle">Le vrai <b>Kafmonde</b>, c'est sur ordi.</h2>
          <p>L'appli a été entièrement refaite : sa propre interface, toute la carte sur tout l'écran, et bien plus fluide que dans le navigateur. C'est là qu'on joue.</p>
          <ul class="kmdl-perks">
            <li><strong>Tout l'écran</strong><span>La carte entière, sans bandes ni barre de navigateur</span></li>
            <li><strong>Jusqu'à 144 i/s</strong><span>30, 60 ou 144 images par seconde, au choix</span></li>
            <li><strong>Tes touches</strong><span>Smileys, danses et gestes sur les touches que tu veux</span></li>
            <li><strong>Jamais rien raté</strong><span>${mine.notes}</span></li>
          </ul>
          <a class="kmdl-get" href="${RELEASE}${mine.file}" data-kmdl-get>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 20h16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span><strong>Télécharger l'appli Kafmonde</strong><small>${mine.line}</small></span>
          </a>
          <p class="kmdl-done" data-kmdl-done hidden>${mine.done}</p>
          <div class="kmdl-alt">
            <a href="/monde/" data-kmdl-browser>Continuer dans le navigateur (version simple)</a>
            <a href="${RELEASE}${other.file}" data-kmdl-other>Sur ${other.name} ? Télécharger la version ${other.name}</a>
            <button type="button" data-kmdl-skip>Déjà installé ? Ne plus me le proposer</button>
          </div>
        </div>
      </section>`;
    document.body.append(dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target.closest("[data-kmdl-close]")) close();
      else if (event.target.closest("[data-kmdl-get]")) {
        // Le lien mène à un fichier : le navigateur le télécharge sans quitter la page.
        dialog.querySelector("[data-kmdl-done]").hidden = false;
        dialog.classList.add("is-downloading");
      } else if (event.target.closest("[data-kmdl-skip]")) {
        try { localStorage.setItem(SKIP_KEY, "1"); } catch {}
        location.href = "/monde/";
      }
    });
    dialog.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }

  function open() {
    if (!dialog) build();
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.documentElement.classList.add("kmdl-open");
    requestAnimationFrame(() => dialog.classList.add("is-in"));
    dialog.querySelector("[data-kmdl-get]").focus({ preventScroll: true });
  }

  function close() {
    dialog.classList.remove("is-in");
    document.documentElement.classList.remove("kmdl-open");
    setTimeout(() => { if (!dialog.classList.contains("is-in")) dialog.hidden = true; }, 260);
    lastFocus?.focus?.({ preventScroll: true });
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href="/monde/"], a[href="/monde"]');
    if (!link || link.closest(".kmdl") || skipped()) return;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open();
  });
})();
