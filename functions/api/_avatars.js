// Avatars are stored inline as data: URLs. API responses link them instead of embedding them,
// so each avatar downloads once and then stays in the HTTP cache (served by community.js?view=avatar).
// The version only needs the length, the start and the end of the data URL, so SQL can compute
// the same fingerprint without sending the whole image.

export function avatarFingerprintVersion(fingerprint) {
  const text = String(fingerprint || "");
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(36);
}

export function inlineAvatarVersion(value) {
  const text = String(value || "");
  return avatarFingerprintVersion(`${text.length}:${text.slice(0, 40)}:${text.slice(-96)}`);
}

export function linkedAvatarUrl(value, userId) {
  const avatar = String(value || "");
  if (!userId || !/^data:image\//i.test(avatar)) return avatar;
  return `/api/community?view=avatar&user=${encodeURIComponent(userId)}&v=${inlineAvatarVersion(avatar)}`;
}
