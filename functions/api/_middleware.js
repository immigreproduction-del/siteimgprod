import { secureApiResponse } from "./_security.js";

export async function onRequest({ next }) {
  return secureApiResponse(await next());
}
