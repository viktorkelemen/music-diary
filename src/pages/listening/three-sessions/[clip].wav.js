import { groups, sessions } from "../../../lib/practice-comparison.js";
import { makeClip } from "../../../lib/comparison-audio.js";

export const prerender = false;

// Only these six clip IDs resolve. Share in-flight work and keep at most six
// rendered WAVs per process so scrubbing never re-downloads the source.
const clips = new Map(groups.flatMap(group =>
  group.clips.map((clip, index) => [clip.id, { clip, day: sessions[index].day }])
));
const cache = new Map();

export async function GET({ params, request }) {
  const id = params.clip;
  const source = clips.get(id);
  if (!source) return new Response(null, { status: 404 });
  if (!cache.has(id)) {
    cache.set(id, makeClip(source.day, source.clip).catch(error => {
      cache.delete(id);
      console.error("Practice excerpt", id, error.message);
      return null;
    }));
  }
  const wav = await cache.get(id);
  if (!wav) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });

  const length = wav.byteLength;
  const headers = new Headers({
    "Content-Type": "audio/wav",
    "Content-Length": String(length),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
  });
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  if (!range || (!range[1] && !range[2])) return new Response(wav, { headers });
  const start = range[1] ? Number(range[1]) : Math.max(0, length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(length - 1, Number(range[2])) : length - 1;
  if (start > end) return new Response(null, {
    status: 416, headers: { "Content-Range": "bytes */" + length },
  });
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Content-Range", "bytes " + start + "-" + end + "/" + length);
  return new Response(wav.subarray(start, end + 1), { status: 206, headers });
}
