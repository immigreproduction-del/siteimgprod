const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const app = read("social-app.js");
assert.match(app, /async function openFeedPost\(postId\)/, "The app must have a post-opening flow");
assert.match(
  app,
  /if \(notification\.dataset\.appNotificationPost\) \{\s*await openFeedPost\(notification\.dataset\.appNotificationPost\);\s*\}/,
  "Clicking a notification must open and reveal its publication"
);
assert.doesNotMatch(
  app,
  /if \(notification\.dataset\.appNotificationPost\) setView\("feed"\);\s*setTimeout\(\(\) => \{ const target = \$\(\`\[data-app-post=/,
  "Notifications must not only refresh the current feed DOM"
);

console.log("Social notification navigation verified.");
