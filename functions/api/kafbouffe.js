import { authenticatedCommunityUser } from "./_security.js";
import { KAFBOUFFE_PLAN } from "./_kafbouffe-plan.js";

// Kafbouffe is private to these two accounts. Usernames are unique
// (community_users.username_key) and cannot be changed, so the check is by
// username, like the admin owner check in _security.js.
export const KAFBOUFFE_MEMBERS = new Set(["luigi", "misty"]);

export function isKafbouffeMember(user) {
  return Boolean(user && KAFBOUFFE_MEMBERS.has(String(user.username || "").trim().toLowerCase()));
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

export async function onRequestGet({ request, env }) {
  const user = await authenticatedCommunityUser(request, env);
  // Everyone else gets the same answer as a missing page: nothing says the category exists.
  if (!isKafbouffeMember(user)) return json({ error: "Introuvable." }, 404);
  return json({ plan: KAFBOUFFE_PLAN });
}
