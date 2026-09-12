const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const app = read("social-app.js");
assert.match(app, /async function openFeedPost\(postId\)/, "The app must have a post-opening flow");
assert.match(
  app,
  /const postId = notification\.dataset\.appNotificationPost;\s*void markNotificationsRead\([^;]+\);\s*if \(postId\) \{\s*await openFeedPost\(postId\);\s*\}/,
  "Clicking a notification must open and reveal its publication"
);
assert.match(app, /view=social-post&postId=/, "Missing feed entries must be loaded directly");
assert.match(app, /else if \(postId\) \{\s*await openFeedPost\(postId\);/, "Push URLs must use the same direct navigation flow");
assert.doesNotMatch(
  app,
  /if \(notification\.dataset\.appNotificationPost\) setView\("feed"\);\s*setTimeout\(\(\) => \{ const target = \$\(\`\[data-app-post=/,
  "Notifications must not only refresh the current feed DOM"
);

console.log("Social notification navigation verified.");
