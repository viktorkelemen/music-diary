export const seedPattern = [-0.52, 0.08, 0.37, -0.12, 0.76, -0.32, 0.28, -0.64,
  0.22, -0.45, 0.71, 0.13, -0.27, 0.49, -0.06, 0.57];

export const modes = [
  ['FMNT', 'Formant AM and feedback', 'green'],
  ['FBPM', 'Self-feedback phase modulation', 'green'],
  ['2OP', 'Two-operator phase modulation', 'gold'],
  ['XPM', 'Cross-feedback phase modulation', 'red'],
  ['ASYM', 'Asymmetric modulator AM and PM', 'gold'],
  ['XPM2', 'Cross-feedback with separate damping', 'red'],
  ['2OP2', 'Two-operator PM with self-feedback', 'gold'],
  ['FBPM2', 'Self-feedback with separate damping', 'green'],
];

export const routes = [
  ['Pitch', 'pitch'], ['Shift', 'shift'], ['Depth', 'depth'],
  ['Shape', 'shape'], ['Morph', 'morph'], ['Harmonic', 'harmonic'],
  ['UFG skew', 'skew'],
];

export const scaleNames = ['Free', 'Chromatic', 'Major', 'Minor', 'Pentatonic', 'Whole tone', 'Octaves'];
const tet = [
  [], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10],
  [0, 2, 4, 7, 9], [0, 2, 4, 6, 8, 10], [0],
];
const just = [
  [], [1, 16/15, 9/8, 6/5, 5/4, 4/3, 45/32, 3/2, 8/5, 5/3, 9/5, 15/8],
  [1, 9/8, 5/4, 4/3, 3/2, 5/3, 15/8], [1, 9/8, 6/5, 4/3, 3/2, 8/5, 9/5],
  [1, 9/8, 5/4, 3/2, 5/3], [1, 9/8, 5/4, 7/5, 8/5, 9/5], [1],
].map(scale => scale.map(ratio => 12 * Math.log2(ratio)));
export const scales = [tet, just];

const number = (min, max, value, step = 0.01) => ({min, max, value, step});
const integer = (min, max, value) => number(min, max, value, 1);
export const parameters = {
  root: integer(24, 84, 45), frequency: number(-36, 36, 0, 0.1),
  shift: number(0, 1, 0), depth: number(0, 1, 0), shape: number(0, 1, 0),
  stretch: number(0, 1, 0), pulsar: number(0, 1, 0), morph: number(0, 8, 1),
  harmonic: number(-1, 1, 0), order: number(0, 1, 0.5), detune: integer(-50, 50, 0),
  time: number(-4, 11, 1), curvature: number(0, 3, 1.6), skew: number(-1, 1, 0),
  wander: number(0, 1, 0), length: integer(2, 16, 8),
  chance: number(0, 1, 0), smooth: number(0, 1, 0), volume: number(0, 1, 0.52),
  rootSend: integer(0, 3, 0), tuning: integer(0, 1, 0), scale: integer(0, 6, 0),
  tracking: integer(0, 2, 1), loop: integer(0, 1, 1), triggerMode: integer(0, 3, 0),
  quantTrigger: integer(0, 1, 0), drone: integer(0, 1, 1), monitor: integer(0, 4, 0),
};
for (const [, key] of routes) {
  parameters[key + 'Source'] = integer(0, 2, key === 'pitch' || key === 'skew' ? 2 : 1);
  parameters[key + 'CV'] = number(-1, 1, 0);
}
export const defaults = Object.fromEntries(Object.entries(parameters).map(([key, info]) => [key, info.value]));
export const bounded = (x, min, max) => Math.max(min, Math.min(max, x));
export const playbackControls = ['volume', 'monitor', 'drone'];

export function normalizePatch(values) {
  const result = {};
  if (!values || typeof values !== 'object') return result;
  for (const [key, {min, max, step}] of Object.entries(parameters)) {
    if (!Object.hasOwn(values, key) || !Number.isFinite(values[key])) continue;
    const value = bounded(values[key], min, max);
    result[key] = step === 1 ? Math.round(value) : value;
  }
  return result;
}

export const presets = {
  'Centre': {},
  'Folded Glass': { morph: 2.35, shift: 0.24, shape: 0.64, stretch: 0.31, depth: 0.22,
    harmonic: 0.22, detune: 5, time: -0.7, shapeCV: 0.28, shiftCV: -0.22 },
  'Pulsar Swarm': { root: 43, morph: 0.45, shift: 0.26, depth: 0.52, shape: 0.12,
    pulsar: 0.89, time: 2.25, curvature: 2.5, skew: -0.47, wander: 0.22 },
  'Clockwork': { morph: 2.45, shift: 0.25, depth: 0.37, shape: 0.2, harmonic: 0.35,
    rootSend: 1, scale: 4, pitchCV: 0.48, shapeCV: 0.32, time: 2.65, pulsar: 0.38,
    smooth: 0.31, chance: 0.19, skew: -0.34 },
  'Red Orbit': { root: 38, morph: 5.25, shift: 0.34, depth: 0.62, shape: 0.46,
    harmonic: 0.29, detune: -8, time: 0.6, morphCV: 0.19, depthCV: -0.22,
    shapeSource: 2, shapeCV: 0.21, stretch: 0.45 },
};
