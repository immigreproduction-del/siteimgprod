const assert = require("node:assert/strict");

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const evaluate = (window, script) => window.webContents.executeJavaScript(script);
const player = (id) => `window.KafPhoto?.people?.().find(person => person.id === ${JSON.stringify(id)})`;

async function until(window, expression, name, timeout = 10000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await evaluate(window, expression);
    if (value) return value;
    await wait(60);
  }
  throw new Error(name + " • " + await evaluate(window,
    'JSON.stringify({ url:location.href, hidden:document.hidden, players:window.KafPhoto?.people?.(), card:document.querySelector("#mondeCard")?.hidden,doing:document.querySelector("#mondeCardDoing")?.textContent,dancing:WorldPoses.dancing(),status:document.querySelector("#mondeStatus")?.textContent })'
  ));
}

async function clickButton(window, selector, name) {
  const query = `[...document.querySelectorAll(${JSON.stringify(selector)})].find(button => button.textContent.trim() === ${JSON.stringify(name)} && !button.disabled)`;
  await until(window, `Boolean(${query})`, "Bouton " + name);
  await evaluate(window, `(${query}).click()`);
}

module.exports = async function verifyVisit({ win, second, follow, load }) {
  const primaryId = "test-local", companionId = "test-compagnon";
  assert.notEqual(win.webContents.session, second.webContents.session);
  await until(win, player(companionId), "Compagnon visible sur la fenêtre principale");
  await until(second, player(primaryId), "Explorateur visible sur la deuxième fenêtre");
  assert.equal(await evaluate(win, 'localStorage.setItem("kaf-visite-isolation", "principale"); KafPhoto.account()'), primaryId);
  assert.equal(await evaluate(second, 'localStorage.getItem("kaf-visite-isolation") === null && KafPhoto.account()'), companionId);

  const first = await evaluate(second, player(primaryId));
  await evaluate(win, 'document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",code:"ArrowRight",bubbles:true}))');
  try {
    await until(second, `Math.abs((${player(primaryId)})?.x - ${first.x}) > 34`, "Déplacement visible dans l'autre fenêtre");
  } finally {
    await evaluate(win, 'document.body.dispatchEvent(new KeyboardEvent("keyup",{key:"ArrowRight",code:"ArrowRight",bubbles:true}))');
  }
  await wait(450);
  await until(win, 'WorldCarnet.titles(KafPhoto.account()).includes("Flâneur")', "Premier titre obtenu");
  assert.equal(await evaluate(win, 'WorldStatus.wearTitle("Étoile du réveillon")'), false);
  await evaluate(win, 'WorldStatus.set("en promenade"); WorldCarnet.open(); document.querySelector("[data-view=secrets]").click(); document.querySelector("[data-badge=premiers-pas]").click(); document.querySelector(".wc-close").click()');
  assert.equal(await evaluate(win, 'WorldStatus.title()'),"Flâneur");
  await until(win, 'WorldPoses.dance(2); WorldPoses.dancing()', "Départ de la danse");
  await wait(450);
  await evaluate(second, `(() => {
    const person = ${player(primaryId)}, canvas = document.querySelector("#mondeCanvas");
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      clientX: box.left + person.x / 1280 * box.width,
      clientY: box.top + (person.y - 28) / 720 * box.height,
    }));
  })()`);
  await until(second, 'document.querySelector("#mondeCardDoing").textContent.startsWith("Danse")', "Danse visible sur la fiche du pair");
  await until(second, 'document.querySelector("#mondeCardTitle").textContent === "✦ Flâneur"', "Titre visible pendant la danse");
  await evaluate(win, 'WorldStatus.wearTitle("")');
  await until(second, 'document.querySelector("#mondeCardTitle").hidden', "Titre retiré chez le partenaire");
  assert.equal(await evaluate(win, 'WorldStatus.get()'), "en promenade");
  await evaluate(second, 'document.querySelector("#mondeCardClose").click()');
  await evaluate(win, 'WorldPoses.stop(); WorldPoses.gesture(5)');
  await until(second, 'document.querySelector(".duo-offer")?.textContent.includes("Explorateur")', "Geste adressé reçu");
  await clickButton(second, ".duo-offer button", "Tape là !");
  await until(second, '!document.querySelector(".duo-offer")', "Geste accepté");

  await evaluate(win, 'WorldSouvenir.open(); document.querySelector(".souvenir-group-open").click()');
  await until(win, '!!document.querySelector(".kaf-groupe-picker fieldset input")', "Compagnon présent dans la liste d’invitation");
  await evaluate(win, 'document.querySelector(".kaf-groupe-picker fieldset input").click()');
  await clickButton(win, ".kaf-groupe-picker button", "Envoyer les invitations");
  await until(second, 'document.querySelector(".kaf-groupe-notice")?.dataset.stage === "offer"', "Invitation de groupe reçue");
  assert.equal(await evaluate(second, 'document.querySelector(".souvenir-veil") === null'), true);
  await clickButton(second, ".kaf-groupe-notice button", "Accepter");
  await clickButton(win, ".kaf-groupe-notice button", "Lancer");
  const countVisible = 'document.querySelector(".souvenir-count")?.hidden === false';
  await Promise.all([until(win, countVisible, "Décompte principal"), until(second, countVisible, "Décompte compagnon")]);
  await evaluate(second, 'document.querySelector(".souvenir-pose-row button").click()');
  const screenshot = 'document.querySelector(".souvenir-export")?.disabled === false';
  await Promise.all([until(win, screenshot, "Cliché principal"), until(second, screenshot, "Cliché compagnon")]);

  await load(win, "foret", "noel", 20);
  await until(win, 'window.KafAgenda?.here?.() === "foret" && WorldFete.season() === "noel"', "Nouvelle carte et Noël sur la fenêtre principale");
  await until(second, `!(${player(primaryId)})`, "Départ visible depuis l’ancienne carte");
  assert.equal(await evaluate(second, 'WorldFete.season()'), "normal");
  await follow();
  await Promise.all([
    until(win, player(companionId), "Compagnon visible dans la forêt de Noël"),
    until(second, player(primaryId), "Explorateur visible dans la forêt de Noël"),
  ]);
  assert.equal(await evaluate(second, 'KafAgenda.here()'), "foret");
  assert.equal(await evaluate(second, 'WorldFete.season()'), "noel");
  const looks = await Promise.all([win,second].map(w=>evaluate(w,"WorldPoses.danceStyle()")));
  await evaluate(win, 'WorldSouvenir.open(); document.querySelector(".souvenir-group-open").click()');
  await clickButton(win, ".kaf-groupe-modes button", "🎭 Chorégraphie");
  await evaluate(win, 'document.querySelector(".kaf-groupe-picker fieldset input").click()');
  await clickButton(win, ".kaf-groupe-picker button", "Envoyer les invitations");
  await clickButton(second, ".kaf-groupe-notice button", "Accepter");
  await clickButton(win, ".kaf-groupe-notice button", "Lancer");
  await Promise.all([win,second].map(w=>until(w, "WorldPoses.dancing()", "Départ de la chorégraphie")));
  await Promise.all([win,second].map(w=>until(w, "!WorldPoses.dancing()", "Fin de la chorégraphie", 12500)));
  assert.deepEqual(await Promise.all([win,second].map(w=>evaluate(w,"WorldPoses.danceStyle()"))),looks);
  // Simuler le démarrage suivant avec un stockage de navigateur vide.
  await evaluate(win, `localStorage.setItem("kaf-scenes-test-local",'{"foret":4}'); WorldCompte.push()`);
  assert.equal(await evaluate(win, "KafVisiteTransport.book().bits[0] & 1024"),1024);
  assert.equal(await evaluate(second, "KafVisiteTransport.book().bits[0] & 1024"),0);
  await evaluate(win, 'localStorage.clear()');
  await load(win,"foret","noel",20);
  await until(win, 'KafRecits.list().some(item=>item.id==="foret" && item.mask===4)', "Décoration retrouvée après redémarrage");
  assert.equal(await evaluate(win, 'WorldCarnet.progress("test-local").objects.some(item=>item.id==="noel-foret")'),true);
  await evaluate(second, `localStorage.setItem("kaf-scenes-test-compagnon",'{"kafville":4}')`);
  console.log("Carnets locaux séparés et décoration retrouvée après effacement du stockage de test.");
  console.log("Présences, marche, danse, geste consenti, photo collective, chorégraphie de Noël et profils isolés vérifiés dans les deux fenêtres.");
};
