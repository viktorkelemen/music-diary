// A plain average would turn a violet title on white paper into gray.
// Weight saturated pixels and combine neighboring hues so noise can't win.
function dominantColor(pixels) {
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    const chroma = high - low;
    if (pixels[i + 3] < 160 || chroma < 10 || high < 35) continue;
    const hue = high === r ? (g-b)/chroma : high === g ? (b-r)/chroma + 2 : (r-g)/chroma + 4;
    const bin = bins[(Math.round(hue * 4) + 24) % 24];
    const weight = chroma * chroma;
    bin.weight += weight;
    bin.r += r * weight;
    bin.g += g * weight;
    bin.b += b * weight;
  }
  const neighbors = i => [bins[(i+23)%24], bins[i], bins[(i+1)%24]];
  const score = i => neighbors(i).reduce((sum, bin) => sum + bin.weight, 0);
  const best = bins.reduce((peak, _, i) => score(i) > score(peak) ? i : peak, 0);
  const total = score(best);
  if (!total) return null;
  const channel = key => Math.round(neighbors(best).reduce((sum, bin) => sum + bin[key], 0) / total);
  return '#' + ['r', 'g', 'b'].map(key => channel(key).toString(16).padStart(2, '0')).join('');
}

// Reuse the loaded still. Only sample a YouTube thumbnail as its card approaches.
async function sampleArtwork(card) {
  const still = card.querySelector('.preview-image img, .moodboard-image img, .video-poster img');
  const player = card.querySelector('.video-embed iframe');
  const id = player && new URL(player.src).pathname.match(/^\/embed\/([\w-]{11})$/)?.[1];
  if (!still && !id) return;
  const image = still || new Image();
  if (!still) {
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  }
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, 48, 48);
    const color = dominantColor(ctx.getImageData(0, 0, 48, 48).data);
    if (color) card.style.setProperty('--source', color);
  } catch {
    // Keep the neutral CSS tint if the artwork is unavailable.
  }
}

export function tintCards(cards) {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      sampleArtwork(target);
    }
  }, { rootMargin: '480px 0px' });
  for (const card of cards) {
    if (card.querySelector('.preview-image, .moodboard-image, .video-embed')) observer.observe(card);
  }
}
