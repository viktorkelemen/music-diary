// Fixed 18-second excerpts from 48 kHz stereo PCM24 recordings. Measure the
// stereo pair together, then apply one gain to both channels, without compression.
const rate = 48000;
const frames = 18 * rate;
const size = frames * 6;

// BS.1770 K-weighting filters at 48 kHz, used only for metering.
function biquad(b0, b1, b2, a1, a2) {
  let z1 = 0, z2 = 0;
  return (v) => {
    const y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    return y;
  };
}

export function loudness(samples) {
  const energy = new Float64Array(180);
  const step = rate / 10;
  for (const channel of [0, 1]) {
    const shelf = biquad(1.53512486, -2.69169619, 1.19839281, -1.69065929, 0.73248077);
    const highpass = biquad(1, -2, 1, -1.99004745, 0.99007225);
    for (let i = 0; i < frames; i++) {
      const v = highpass(shelf(samples[2 * i + channel]));
      energy[Math.floor(i / step)] += v * v / step;
    }
  }
  // 400 ms windows with 75% overlap, absolute and relative loudness gates.
  const blocks = [];
  for (let i = 3; i < energy.length; i++) {
    blocks.push((energy[i] + energy[i-1] + energy[i-2] + energy[i-3]) / 4);
  }
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  const audible = blocks.filter(v => v > 10 ** ((-70 + 0.691) / 10));
  const gate = mean(audible) / 10;
  return -0.691 + 10 * Math.log10(mean(audible.filter(v => v > gate)));
}

export function render(pcm) {
  if (pcm.length !== size) throw new Error("Unexpected clip length");
  const samples = new Float32Array(frames * 2);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const j = 3 * i;
    const frame = i >> 1;
    const fade = Math.min(1, frame / 959, (frames - 1 - frame) / 959);
    const signed = (pcm[j] << 8 | pcm[j+1] << 16 | pcm[j+2] << 24) >> 8;
    samples[i] = fade * signed / 8388608;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const gain = 10 ** ((-26 - loudness(samples)) / 20);
  if (!Number.isFinite(gain) || gain * peak > 1) throw new Error("Invalid clip level");

  const wav = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(wav.buffer);
  const u32 = (offset, n) => v.setUint32(offset, n, true);
  const u16 = (offset, n) => v.setUint16(offset, n, true);
  for (const [offset, tag] of [[0, "RIFF"], [8, "WAVEfmt "], [36, "data"]]) {
    for (let k = 0; k < tag.length; k++) wav[offset+k] = tag.charCodeAt(k);
  }
  u32(4, wav.length - 8);
  u32(16, 16); u16(20, 1); u16(22, 2);
  u32(24, rate); u32(28, rate * 4); u16(32, 4); u16(34, 16);
  u32(40, wav.length - 44);
  for (let i = 0; i < samples.length; i++) u16(44 + i * 2, Math.round(samples[i] * gain * 32767));
  return wav;
}

export async function makeClip(day, clip) {
  const url = "https://pub-d1e4591f14c94d2f84a21fed1d9f0d79.r2.dev/" +
    day + "-eurorack-improvisation/" + clip.file;
  // The two January examples come from the original, not the mastered cuts.
  const full = day === "2027-01-01";
  const begin = 44 + clip.start * rate * 6;
  const headers = full ? { Range: "bytes=" + begin + "-" + (begin + size - 1) } : {};
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(18000) });
  if (full && (response.status !== 206 || !response.headers.get("content-range")?.startsWith("bytes " + begin + "-"))) {
    await response.body?.cancel();
    throw new Error("Original recording did not return the selected range");
  }
  if (!response.ok) throw new Error("Recording unavailable");
  const data = new Uint8Array(await response.arrayBuffer());
  return render(full ? data : data.subarray(44));
}
