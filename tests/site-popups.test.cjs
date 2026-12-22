// Fenêtres du site public : une seule fenêtre de konnexion, aucun élément orphelin, une sollicitation à la fois.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const read = (file) => readFileSync(join(__dirname, "..", "public", file), "utf8");
const html = read("index.html");
const script = read("script.js");

for (const id of ["accountWelcomeModal", "communityAuthForm", "communityAuthTitle", "communityAuthLead", "communityUsername", "communityPassword", "communityPasswordToggle", "communityPasswordWarning", "communityAuthSubmit", "communityAuthError", "accountPageLogin", "accountPageRegister"]) {
  assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
}
assert.doesNotMatch(html + script, /accountPageAuth|closeAccountPageAuth|showAccountPageAuth|socialAppAnnouncement|showKafpointsBetaAnnouncement/);
assert.match(html, /site-popups\.css\?v=/);
assert.equal(html.split("data-daily-vote-close").length - 1, 2);
assert.match(script, /popupMemory\(ACCOUNT_WELCOME_KEY\) === "1"/);
assert.match(script, /popupMemory\(DAILY_VOTE_PROMPT_KEY\) !== today/);
assert.doesNotMatch(html, /site-v4\./);
console.log("site-popups : ok");
