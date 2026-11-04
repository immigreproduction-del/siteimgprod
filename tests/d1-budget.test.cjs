const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const community = read("functions/api/community.js");
for (const client of ["social-v2.js", "experience-v2.js", "site-app-features.js"]) {
  const source = read(`public/${client}`);
  assert.match(source, /ImmigreCommunityRecap\.load/, `${client} must use the shared recap request`);
  assert.doesNotMatch(source, /view=recent-activity/, `${client} must not load the full activity center for the home recap`);
}
assert.match(community, /view === "personal-recap"/);
assert.doesNotMatch(community.slice(community.indexOf('if (view === "recent-activity")'), community.indexOf('if (view === "community-dashboard")')), /dailyMissionsForUser/);
assert.match(community, /relevantPostIds/);
assert.match(community, /WHERE post_id IN \(__POST_IDS__\)/);
assert.doesNotMatch(community, /SELECT post_id, user_id FROM community_post_likes"\)\.all/);
assert.doesNotMatch(community, /SELECT post_id, user_id, reaction FROM community_post_reactions"\)\.all/);
assert.match(community, /if \(pinnedSchemaReady\) return/);
assert.match(community, /if \(commentReactionSchemaReady\) return/);
assert.match(read("db/community-d1-optimization.sql"), /community_post_comments_created_idx/);
assert.match(read("db/community-d1-optimization.sql"), /community_users_activity_seen_idx/);

console.log("D1 recap deduplication and activity indexes verified.");
