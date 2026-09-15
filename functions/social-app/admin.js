export async function onRequestGet({ request, env }) {
  const homepage = await env.ASSETS.fetch(new Request(new URL("/", request.url)));
  if (!homepage.ok) return new Response("Panel admin indisponible.", { status: 502 });
  const headers = new Headers(homepage.headers);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Robots-Tag", "noindex");
  headers.delete("Location");
  return new Response(homepage.body, { status: 200, headers });
}
