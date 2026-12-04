import { bounded, defaults, normalizePatch, scales, seedPattern } from './patch.mjs';

const TAU = Math.PI * 2;
const wrap = value => value - Math.floor(value);
const mix = (a, b, t) => a + (b - a) * t;
const oscillator = phase => Math.sin(TAU * phase);
const midiHz = pitch => 440 * 2 ** ((pitch - 69) / 12);

function quantize(semitones, scale) {
  if (!scale.length) return semitones;
  const octave = Math.floor(semitones / 12) * 12;
  const relative = semitones - octave;
  let closest = 12;
  for (const degree of scale) {
    if (Math.abs(degree - relative) < Math.abs(closest - relative)) closest = degree;
  }
  return octave + closest;
}

function windowAt(phase, skew, shape) {
  const peak = 0.5 + skew * 0.487;
  const ramp = phase < peak ? phase / peak : (1 - phase) / (1 - peak);
  const sine = oscillator(ramp * 0.25);
  const raisedCosine = 0.5 - 0.5 * Math.cos(Math.PI * ramp);
  if (shape < 1) return mix(ramp, sine, shape);
  const exponential = ramp * ramp * ramp;
  return shape < 2 ? mix(sine, exponential, shape - 1) : mix(exponential, raisedCosine, shape - 2);
}

function harmonicRatio(harmonic, order, scale) {
  const free = 2 ** (harmonic * 3);
  if (harmonic <= 0 || order === 0) return free;
  const target = 1 + 11 * harmonic;
  if (order >= 0.98) {
    return scale.length ? 2 ** (quantize(harmonic * 36, scale) / 12) : Math.round(target);
  }
  return mix(free, target, Math.min(1, order * 5));
}

// Each morph point sets gains on shared paths through the same bipolar oscillator core.
// Columns are harmonic shift, self PM, Mod PM, cross PM, fold, damping, self AM and Mod AM.
function topology(mode, shift, depth, shape, result) {
  result.fill(0);
  switch (mode) {
    case 0:
      result[0] = shift;
      result[1] = 0.24 * depth;
      result[5] = 0.17 + 0.78 * shape;
      result[6] = depth * 0.87;
      break;
    case 1:
      result[0] = shift;
      result[1] = 0.79 * depth;
      result[4] = shape;
      result[5] = 0.69 - 0.41 * depth;
      break;
    case 2:
      result[0] = shift;
      result[2] = 1.62 * depth;
      result[4] = shape;
      result[5] = 0.77 - 0.54 * depth;
      break;
    case 3:
      result[0] = shift;
      result[2] = 1.4 * depth;
      result[3] = 0.73 * depth;
      result[4] = shape;
      result[5] = 0.72 - 0.48 * depth;
      break;
    case 4:
      result[0] = shift * 0.31;
      result[2] = 0.9 * depth;
      result[4] = 0.45 * shape;
      result[5] = 0.36;
      result[7] = 0.94 * depth;
      break;
    case 5:
      result[2] = 2.24 * depth;
      result[3] = 1.05 * shape;
      result[5] = 0.06 + 0.82 * shift;
      break;
    case 6:
      result[1] = 0.75 * shift;
      result[2] = 1.52 * depth;
      result[4] = shape;
      result[5] = 0.78 - 0.65 * shift;
      break;
    case 7:
      result[1] = 1.08 * depth;
      result[4] = shape;
      result[5] = 0.055 + 0.87 * shift;
      break;
  }
}

export class PhaseEngine {
  constructor(outputRate) {
    this.factor = outputRate < 70000 ? 2 : 1;
    this.rate = outputRate * this.factor;
    this.nyquist = outputRate * 0.47;
    this.partialFade = 5 / this.nyquist;
    this.params = {...defaults};
    this.current = {...defaults};
    this.pattern = [...seedPattern];
    this.undo = Array(16).fill(null);
    this.random = 0x74ca219f;
    this.step = this.anchor = 0;
    this.note = 0;
    this.noteGate = false;
    this.held = false;
    this.phase = this.modPhase = this.modUpperPhase = this.stretchPhase = 0;
    this.ufgPhase = 0;
    this.ufgDirection = 1;
    this.ufgRunning = true;
    this.lastLoop = true;
    this.pendingSync = false;
    this.ufg = this.walk = this.duty = this.error = 0;
    this.deltaTarget = this.deltaSmooth = this.pattern[0];
    this.mainFeedback = this.modFeedback = 0;
    this.amplitude = 0;
    this.lastDegree = null;
    this.pitch = 0;
    this.a = new Float64Array(8);
    this.b = new Float64Array(8);
    this.leftFilter = new Float64Array(7);
    this.rightFilter = new Float64Array(7);
    this.filterIndex = 0;
    this.dcL = this.dcR = 0;
    this.peak = 0;
    this.left = this.right = 0;
  }

  setPatch(patch) {
    Object.assign(this.params, normalizePatch(patch));
  }

  nextRandom() {
    let state = this.random;
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    this.random = state;
    return (state >>> 0) / 4294967296;
  }

  setNote(note, gate) {
    this.note = note;
    this.noteGate = gate;
  }

  trigger(held) {
    if (!held) {
      this.held = false;
      return;
    }
    this.held = true;
    this.startFunction();
  }

  startFunction() {
    const mode = this.params.triggerMode;
    if (this.ufgRunning && mode % 2) this.ufgDirection *= -1;
    else if (this.ufgRunning && this.params.loop) this.pendingSync = true;
    else {
      this.ufgDirection = 1;
      this.ufgPhase = 0;
      this.ufgRunning = true;
    }
  }

  editPattern(action) {
    if (action === 'write') {
      this.undo[this.step] = this.pattern[this.step];
      this.pattern[this.step] = this.encodedStep();
    } else if (action === 'restore') {
      if (this.undo[this.step] !== null) {
        this.pattern[this.step] = this.undo[this.step];
        this.undo[this.step] = null;
      }
    } else if (action === 'regenerate') {
      this.undo = this.pattern.slice();
      this.pattern = this.pattern.map(() => this.nextRandom() * 2 - 1);
    } else if (action === 'reset') {
      this.undo = Array(16).fill(null);
      this.pattern = [...seedPattern];
      this.step = this.anchor = 0;
    }
    this.deltaTarget = this.pattern[this.step];
  }

  encodedStep() {
    return bounded(this.duty * 0.8 + 0.2 * this.error, -1, 1);
  }

  clockPattern() {
    const { length, chance } = this.params;
    this.step = (this.anchor + ((this.step - this.anchor + 16) % 16 + 1) % length) % 16;
    this.deltaTarget = this.nextRandom() < chance ? this.encodedStep() : this.pattern[this.step];
    this.walk = bounded(this.walk * 0.93 + (this.nextRandom() - 0.5) * 0.42, -1, 1);
  }

  source(name) {
    const source = this.params[name + 'Source'];
    if (source === 1) return this.ufg * 2 - 1;
    return source === 2 ? this.deltaSmooth : 0;
  }

  cv(name) {
    const attenuverter = this.current[name + 'CV'];
    return this.source(name) * attenuverter * Math.abs(attenuverter);
  }

  processSample() {
    const p = this.params;
    const c = this.current;
    const scale = scales[p.tuning][p.scale];
    const rootTracksOsc = p.rootSend & 1;
    const rootTracksUfg = p.rootSend & 2;
    const root = midiHz(c.root + this.note);
    const offset = c.frequency + (Math.abs(this.pitchCV) < 0.00001 ? 0 : this.pitchCV) * 24;
    const oscDegree = rootTracksOsc ? quantize(offset, scale) : offset;
    if (p.quantTrigger && rootTracksOsc && scale.length && this.lastDegree !== oscDegree) {
      if (this.lastDegree !== null) this.startFunction();
      this.lastDegree = oscDegree;
    } else if (!p.quantTrigger || !rootTracksOsc || !scale.length) {
      this.lastDegree = null;
    }
    const pitch = Math.min(this.nyquist * 0.65, (rootTracksOsc ? root : midiHz(45 + this.note)) * 2 ** (oscDegree / 12));
    this.pitch = pitch;

    const time = c.time + this.walk * c.wander * 3;
    const ufgHz = Math.min(this.nyquist * 0.47, rootTracksUfg
      ? (root / 64) * 2 ** (quantize(time * 12, scale) / 12)
      : 2 ** time);
    const ufgStep = ufgHz / this.rate;
    if (p.loop) this.ufgRunning = true;
    const skew = bounded(c.skew + this.cv('skew'), -1, 1);
    let sync = false;
    if (this.ufgRunning) {
      if (this.held && p.triggerMode >= 2) {
        this.ufgPhase = 0.5 + skew * 0.487;
      } else {
        this.ufgPhase += this.ufgDirection * ufgStep;
        if (this.ufgPhase >= 1 || this.ufgPhase < 0) {
          sync = true;
          this.clockPattern();
          if (this.pendingSync) {
            this.ufgPhase = 0;
            this.ufgDirection = 1;
            this.pendingSync = false;
          } else {
            this.ufgPhase = wrap(this.ufgPhase);
          }
          if (!p.loop) this.ufgRunning = false;
        }
      }
    }
    this.ufg = this.ufgRunning ? windowAt(this.ufgPhase, skew, c.curvature) : 0;
    const smoothing = 1 / (1 + this.rate * c.smooth ** 3 * Math.min(0.25, 0.7 / ufgHz));
    this.deltaSmooth += (this.deltaTarget - this.deltaSmooth) * smoothing;

    const morph = wrap((c.morph + this.cv('morph') * 2) / 8) * 8;
    const mode = Math.floor(morph);
    const shift = bounded(c.shift + this.cv('shift'), 0, 1);
    const depth = bounded(c.depth + this.cv('depth'), 0, 1);
    const shape = bounded(c.shape + this.cv('shape'), 0, 1);
    topology(mode, shift, depth, shape, this.a);
    topology((mode + 1) % 8, shift, depth, shape, this.b);
    const fraction = morph - mode;
    for (let i = 0; i < 8; i++) this.a[i] = mix(this.a[i], this.b[i], fraction);
    const [shiftAmount, selfPM, modPM, crossPM, fold, damping, selfAM, modAM] = this.a;

    const harmonic = bounded(c.harmonic + this.cv('harmonic'), -1, 1);
    const tracked = p.tracking === 2 ? ufgHz : p.tracking === 1 ? pitch : root;
    const modRatio = harmonicRatio(harmonic, c.order, scale);
    const spacing = c.order > 0.68 && c.order < 0.98 ? 2 : 1;
    const low = spacing === 2 ? Math.max(1, 1 + 2 * Math.floor((modRatio - 1) / 2)) : Math.floor(modRatio);
    const high = low + spacing;
    const blended = harmonic > 0 && c.order > 0.24 && c.order < 0.98;
    const detune = 2 ** (c.detune / 1200);
    this.modPhase = wrap(this.modPhase + Math.min(this.nyquist, tracked * (blended ? low : modRatio) * detune) / this.rate);
    this.modUpperPhase = wrap(this.modUpperPhase + Math.min(this.nyquist, tracked * high * detune) / this.rate);
    const cross = crossPM * this.mainFeedback;
    const lowerMod = oscillator(this.modPhase + cross);
    const modulator = blended
      ? mix(lowerMod, oscillator(this.modUpperPhase + cross), bounded((modRatio - low) / spacing, 0, 1))
      : lowerMod;
    this.modFeedback += (modulator - this.modFeedback) * damping;
    this.error += modulator;
    const bit = this.error >= 0 ? 1 : -1;
    this.error -= bit;
    this.duty += (bit - this.duty) * 0.18;

    const phaseStep = pitch / this.rate;
    if (sync && c.pulsar > 0.0001) {
      const divisor = Math.max(1, Math.round(ufgHz / pitch));
      const phaseError = wrap(this.phase * divisor + 0.5) - 0.5;
      this.phase = wrap(this.phase - phaseError / divisor * c.pulsar ** 2);
    }
    this.phase = wrap(this.phase + phaseStep);
    const stretch = (1 + 0.47 * c.stretch) * detune;
    this.stretchPhase = wrap(this.stretchPhase + phaseStep * stretch);
    const phase = this.phase + selfPM * this.mainFeedback + modPM * mix(this.modFeedback, modulator, 0.16);
    this.mainFeedback += (oscillator(phase) - this.mainFeedback) * damping;
    const shifted = 1 + shiftAmount * 7;
    const partial = Math.floor(shifted);
    const share = shifted - partial;
    const spacingHz = pitch * stretch;
    const lowerHz = pitch + (partial - 1) * spacingHz;
    const lowerLevel = bounded((this.nyquist - lowerHz) * this.partialFade, 0, 1);
    const upperLevel = bounded((this.nyquist - lowerHz - spacingHz) * this.partialFade, 0, 1);
    const lowerPhase = phase + (partial - 1) * this.stretchPhase;
    const upperPhase = lowerPhase + this.stretchPhase;
    let left = mix(oscillator(lowerPhase) * lowerLevel, oscillator(upperPhase) * upperLevel, share);
    let right = mix(oscillator(lowerPhase + 0.25) * lowerLevel, oscillator(upperPhase + 0.25) * upperLevel, share);
    if (fold > 0.0001) {
      const energy = fold * 2.6;
      let level = 1;
      let foldedL = 0;
      let foldedR = 0;
      for (let harmonic = 3; harmonic <= 13; harmonic += 2) {
        const partialHz = pitch + (harmonic - 1) * spacingHz;
        if (partialHz >= this.nyquist) break;
        const magnitude = Math.min(1, energy ** ((harmonic - 1) / 2) / (harmonic * 0.72));
        const weight = magnitude * bounded((this.nyquist - partialHz) * this.partialFade, 0, 1);
        const foldedPhase = phase + (harmonic - 1) * this.stretchPhase;
        foldedL += oscillator(foldedPhase) * weight;
        foldedR += oscillator(foldedPhase + harmonic * 0.25) * weight;
        level += weight * 0.58;
      }
      left = (left + foldedL) / level;
      right = (right + foldedR) / level;
    }
    const am = mix(1, 0.5 - 0.5 * oscillator(this.phase + 0.25), selfAM)
      * mix(1, 0.5 + 0.5 * modulator, modAM)
      * mix(1, this.ufg, c.pulsar);
    const gain = this.amplitude;
    switch (p.monitor) {
      case 1: this.left = this.right = left * am * gain; break;
      case 2: this.left = this.right = right * am * gain; break;
      case 3: this.left = this.right = (this.ufg * 2 - 1) * gain; break;
      case 4: this.left = this.right = this.deltaSmooth * gain; break;
      default: this.left = left * am * gain; this.right = right * am * gain;
    }
  }

  render(left, right) {
    const p = this.params;
    const c = this.current;
    if (this.lastLength !== p.length) {
      this.anchor = this.step;
      this.lastLength = p.length;
    }
    if (!p.loop && this.lastLoop && !this.held) this.ufgRunning = false;
    this.lastLoop = p.loop;
    const frames = left.length;
    const lag = 1 - Math.exp(-frames / (this.rate / this.factor * 0.016));
    for (const key in c) {
      c[key] = mix(c[key], p[key], lag);
    }
    const fade = 1 - Math.exp(-1 / (0.014 * this.rate));
    const dc = 1 - Math.exp(-TAU * 7 / (this.rate / this.factor));
    const gain = (p.drone || this.noteGate) ? c.volume ** 1.6 * 0.62 : 0;
    for (let frame = 0; frame < frames; frame++) {
      let l = 0;
      let r = 0;
      for (let pass = 0; pass < this.factor; pass++) {
        this.pitchCV = this.cv('pitch');
        this.amplitude += (gain - this.amplitude) * fade;
        this.processSample();
        if (this.factor === 1) {
          l = this.left;
          r = this.right;
        } else {
          const i = this.filterIndex;
          this.leftFilter[i] = this.left;
          this.rightFilter[i] = this.right;
          this.filterIndex = (i + 1) % 7;
          if (pass) {
            const a = (i + 6) % 7;
            const b = (i + 4) % 7;
            const d = (i + 2) % 7;
            l = 0.5 * this.leftFilter[b] + 0.29 * (this.leftFilter[a] + this.leftFilter[d])
              - 0.04 * (this.leftFilter[i] + this.leftFilter[(i + 1) % 7]);
            r = 0.5 * this.rightFilter[b] + 0.29 * (this.rightFilter[a] + this.rightFilter[d])
              - 0.04 * (this.rightFilter[i] + this.rightFilter[(i + 1) % 7]);
          }
        }
      }
      this.dcL += (l - this.dcL) * dc;
      this.dcR += (r - this.dcR) * dc;
      left[frame] = bounded(l - this.dcL, -0.98, 0.98);
      right[frame] = bounded(r - this.dcR, -0.98, 0.98);
      this.peak = Math.max(this.peak * 0.9998, Math.abs(left[frame]), Math.abs(right[frame]));
    }
  }
}
