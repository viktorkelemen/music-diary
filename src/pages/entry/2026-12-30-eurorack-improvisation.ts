import type { APIRoute } from "astro";

export const prerender = false;

// Preserve the published link, including query parameters on shared URLs.
export const GET: APIRoute = ({ redirect, url }) =>
  redirect("/practice/2026-12-30-eurorack-improvisation" + url.search, 301);
