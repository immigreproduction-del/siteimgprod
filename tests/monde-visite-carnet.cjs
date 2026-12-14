// Le mode visite n'a pas de compte en ligne. On conserve uniquement les
// jalons du carnet et jamais le contenu du navigateur ou des conversations.
const fs = require("node:fs");
const path = require("node:path");

function visitBook(directory, owner, incoming) {
  if (!["test-local", "test-compagnon"].includes(owner)) throw Error("Visiteur inconnu");
  const file = path.join(directory, owner + ".json");
  const valid = bits => Array.isArray(bits) && bits.length === 12 &&
    bits.every(n => Number.isInteger(n) && n >= 0 && n < 2 ** 30);
  let bits = Array(12).fill(0);
  try {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    if (saved.v !== 1 || saved.owner !== owner || !valid(saved.bits)) throw Error("Carnet illisible");
    bits = saved.bits;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (incoming !== undefined) {
    if (!valid(incoming)) throw Error("Découvertes invalides");
    const merged = bits.map((n, i) => n | incoming[i]);
    if (merged.some((n, i) => n !== bits[i])) {
      fs.mkdirSync(directory, { recursive: true });
      const tmp = file + "." + process.pid + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify({ v: 1, owner, bits: merged }), "utf8");
      fs.renameSync(tmp, file);
      bits = merged;
    }
  }
  return { v: 1, owner, bits };
}

// Injecté uniquement à la place du module de compte dans la visite hors ligne.
function offlineAccount() {
  let owner, sent = "", failed = false;
  function report(error) {
    if (failed === error) return;
    failed = error;
    window.WorldCarnet?.refreshSave?.();
  }
  function push() {
    if (!owner) return;
    try {
      const { bits } = window.KafCarnetCompte.snapshot(owner);
      const text = JSON.stringify(bits);
      if (text === sent) return;
      if (!window.KafVisiteTransport.book(bits)) throw Error("Échec de la sauvegarde");
      sent = text;
      report(false);
    } catch { report(true); }
  }
  function sync() {
    try {
      const saved = window.KafVisiteTransport.book();
      if (!saved || !window.KafCarnetCompte.restore(saved)) throw Error("Carnet indisponible");
      owner = saved.owner;
      sent = JSON.stringify(saved.bits);
      setInterval(push, 3000);
      addEventListener("pagehide", push);
    } catch { report(true); }
  }
  window.WorldCompte = { sync, push, bookStatus: () => failed ? "visitError" : "visit" };
}

module.exports = { visitBook, offlineAccount };
