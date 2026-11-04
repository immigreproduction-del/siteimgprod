const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const app = read("public/social-app.js");
const api = read("functions/api/community.js");
const html = read("public/social-app/index.html");
const css = read("public/social-app.css");

assert.match(app, /async function openFeedPost\(postId, \{ commentId = "", returnFocus = null \} = \{\}\)/, "The app must have a focused post-opening flow");
assert.match(
  app,
  /const commentId = notification\.dataset\.appNotificationComment;\s*void markNotificationsRead\([^;]+\);\s*await openFeedPost\(postId, \{ commentId, returnFocus: notification \}\);/,
  "Clicking a notification must open the exact publication and comment"
);
assert.ok(
  app.indexOf('const notification = event.target.closest("[data-app-notification-id]")') < app.indexOf('const profileId = event.target.closest("[data-app-profile-id]")'),
  "Notification clicks must win over nested profile/action handlers"
);
assert.match(app, /new URLSearchParams\(\{ view: "social-post" \}\)/, "Publications must be loaded through the targeted endpoint");
assert.match(app, /document\.body\.classList\.add\("app-post-detail-open"\)/, "Opening a notification must display the focused publication surface");
assert.match(app, /else if \(postId \|\| commentId\) \{\s*await openFeedPost\(postId, \{ commentId \}\);/, "Push URLs must use the same direct navigation flow");
assert.match(html, /id="appPostDetail"[^>]+role="dialog"/, "The focused publication dialog is missing");
assert.match(css, /\.app-post-detail-panel\s*\{/, "The focused publication surface is not styled");
assert.match(api, /c\.post_id AS comment_post_id/, "Legacy comment notifications must recover their publication id");
assert.match(api, /SELECT post_id FROM community_post_comments WHERE id = \? LIMIT 1/, "The targeted endpoint must resolve comment-only notifications");
assert.match(api, /notificationTarget\.set\("comment", commentId\)/, "Push links must preserve the targeted comment");
assert.doesNotMatch(
  app,
  /if \(notification\.dataset\.appNotificationPost\) setView\("feed"\);\s*setTimeout\(\(\) => \{ const target = \$\(\`\[data-app-post=/,
  "Notifications must not only refresh the current feed DOM"
);

console.log("Social notification navigation verified.");
