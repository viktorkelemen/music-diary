import { bounded, defaults, modes, normalizePatch, parameters, playbackControls, presets, routes, scaleNames, seedPattern } from './patch.mjs';

const get = id => document.getElementById(id);
const bySelector = selector => [...document.querySelectorAll(selector)];
const audioButton = get('audio');
const audioError = get('audio-error');
const canvas = get('scope');
const paint = canvas.getContext('2d');
const registry = new Map();
const modeButtons = [];
const patternBars = [];
const pendingPattern = [];
const scopeBuffers = [new Float32Array(2048), new Float32Array(2048)];
const peaks = Array.from({length: 18}, () => get('peak').appendChild(document.createElement('i')));
const pressed = new Map();
let audioContext;
let node;
let analysers;
let activeNote = 0;
let noteGate = false;
let view = 'time';
let frame = 0;
let running = false;
const patch = {...defaults};
let selectedPreset = 'Centre';
let metric = {step: 0, anchor: 0, peak: 0, ufg: 0, pitch: 110};
let drawnWidth;
let drawnHeight;
const storageKey = 'phase-field-patch-v1';

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && saved.patch) {
    Object.assign(patch, normalizePatch(saved.patch));
    if (Object.hasOwn(presets, saved.preset) || saved.preset === 'Custom') selectedPreset = saved.preset;
  }
} catch {
  // Storage can be unavailable in a restricted browser context.
}

function updatePatch(difference, custom = Object.keys(difference).some(key => !playbackControls.includes(key))) {
  Object.assign(patch, difference);
  if (custom) selectedPreset = 'Custom';
  node?.port.postMessage({type: 'patch', patch: difference});
  if (Object.hasOwn(difference, 'drone')) sendNote();
  refreshControls();
  try { localStorage.setItem(storageKey, JSON.stringify({patch, preset: selectedPreset})); } catch {}
}

const percentage = value => Math.round(value * 100) + '%';
const signed = value => value > 0 ? '+' + Math.round(value) : String(Math.round(value));
const hzLabel = frequency => (frequency >= 100 ? frequency.toFixed(0)
  : frequency >= 1 ? frequency.toFixed(1) : frequency.toFixed(2)) + ' Hz';
const noteLabel = value => {
  const midi = Math.round(value);
  const name = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][midi % 12];
  return name + (Math.floor(midi / 12) - 1);
};

function slider(parent, key, name, {format = percentage, ariaLabel = name} = {}) {
  const label = document.createElement('label');
  label.className = 'control';
  const caption = document.createElement('span');
  caption.textContent = name;
  const readout = document.createElement('output');
  readout.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  const {min, max, step} = parameters[key];
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = step;
  input.setAttribute('aria-label', ariaLabel);
  input.addEventListener('input', () => updatePatch({[key]: Number(input.value)}));
  input.addEventListener('dblclick', () => updatePatch({[key]: defaults[key]}));
  label.append(caption, readout, input);
  parent.append(label);
  registry.set(key, value => {
    const valueLabel = format(value);
    input.value = value;
    input.setAttribute('aria-valuetext', valueLabel);
    input.style.setProperty('--position', (value - min) / (max - min) * 100 + '%');
    readout.textContent = valueLabel;
  });
}

function choice(parent, key, name, values) {
  const label = document.createElement('label');
  label.className = 'option';
  const caption = document.createElement('span');
  caption.textContent = name;
  const select = document.createElement('select');
  values.forEach((text, i) => select.add(new Option(text, i)));
  select.addEventListener('change', () => updatePatch({[key]: Number(select.value)}));
  label.append(caption, select);
  parent.append(label);
  registry.set(key, value => { select.value = value; });
}

function toggle(parent, key, name) {
  const label = document.createElement('label');
  label.className = 'option';
  const input = document.createElement('input');
  const caption = document.createElement('span');
  caption.textContent = name;
  input.type = 'checkbox';
  input.addEventListener('change', () => updatePatch({[key]: Number(input.checked)}));
  label.append(input, caption);
  parent.append(label);
  registry.set(key, value => { input.checked = Boolean(value); });
}

const preset = get('preset');
for (const name of [...Object.keys(presets), 'Custom']) preset.add(new Option(name, name));
preset.options[preset.options.length - 1].disabled = true;
preset.addEventListener('change', () => {
  selectedPreset = preset.value;
  const playback = Object.fromEntries(playbackControls.map(key => [key, patch[key]]));
  updatePatch({...defaults, ...presets[selectedPreset], ...playback}, false);
  sendPattern('reset');
});

for (const [i, [name, description, color]] of modes.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.title = description;
  button.className = color;
  button.addEventListener('click', () => updatePatch({morph: i}));
  get('modes').append(button);
  modeButtons.push(button);
}

const osc = get('osc-controls');
slider(osc, 'morph', 'Morph', {format: value => value.toFixed(2)});
slider(osc, 'frequency', 'Frequency', {format: value => (value > 0 ? '+' : '') + value.toFixed(1) + ' st'});
slider(osc, 'shift', 'Shift');
slider(osc, 'depth', 'Depth');
slider(osc, 'shape', 'Shape');
slider(osc, 'stretch', 'Stretch');
slider(osc, 'pulsar', 'Pulsar');

const pitch = get('pitch-controls');
slider(pitch, 'root', 'Root', {format: noteLabel});
slider(pitch, 'harmonic', 'Harmonic', {format: percentage});
slider(pitch, 'order', 'Order');
slider(pitch, 'detune', 'Detune', {format: value => signed(value) + ' ¢'});
const pitchOptions = get('pitch-options');
choice(pitchOptions, 'rootSend', 'Root send', ['Off', 'OSC', 'UFG', 'Both']);
choice(pitchOptions, 'tracking', 'Mod tracks', ['Root', 'OSC', 'UFG']);
choice(pitchOptions, 'tuning', 'Tuning', ['12-TET', 'Just intonation']);
choice(pitchOptions, 'scale', 'Scale', scaleNames);
toggle(pitchOptions, 'quantTrigger', 'Quantized trigger');

const ufg = get('ufg-controls');
slider(ufg, 'time', 'Time', {format: value => hzLabel(patch.rootSend & 2
  ? 440 * 2 ** ((patch.root - 69) / 12 + value) / 64 : 2 ** value)});
slider(ufg, 'curvature', 'Shape', {format: value => ['Linear', 'Sine', 'Exp', 'Cosine'][Math.round(value)], ariaLabel: 'UFG shape'});
slider(ufg, 'skew', 'Skew');
slider(ufg, 'wander', 'Time wander');
const ufgOptions = get('ufg-options');
choice(ufgOptions, 'triggerMode', 'Trigger response', ['Hard sync', 'Reversal', 'Sustain + sync', 'Sustain + reversal']);
toggle(ufgOptions, 'loop', 'Loop');

for (let i = 0; i < 16; i++) {
  const cell = document.createElement('i');
  const bar = document.createElement('span');
  cell.append(bar);
  get('pattern').append(cell);
  patternBars.push([cell, bar]);
}
const delta = get('delta-controls');
slider(delta, 'length', 'Length', {format: value => String(value)});
slider(delta, 'chance', 'Chance');
slider(delta, 'smooth', 'Smooth');
bySelector('[data-pattern]').forEach(button => {
  button.addEventListener('click', async () => {
    if (!running) await setAudio(true);
    if (running) sendPattern(button.dataset.pattern);
  });
});
function sendPattern(action) {
  if (node) node.port.postMessage({type: 'pattern', action});
  else pendingPattern.push(action);
}

for (const [name, key] of routes) {
  const row = document.createElement('div');
  row.className = 'route';
  choice(row, key + 'Source', name, ['Off', 'UFG', 'Δ–Σ']);
  slider(row, key + 'CV', 'Amount', {format: percentage, ariaLabel: name + ' modulation amount'});
  get('routing-controls').append(row);
}

const playOptions = get('play-options');
toggle(playOptions, 'drone', 'Drone');
choice(playOptions, 'monitor', 'Monitor', ['Stereo', 'Sine', 'Cosine', 'UFG', 'Δ–Σ']);
slider(playOptions, 'volume', 'Volume');

function refreshControls() {
  preset.value = selectedPreset;
  for (const [key, render] of registry) render(patch[key]);
  const index = Math.round(patch.morph) % 8;
  const [name, description, color] = modes[index];
  get('mode-badge').className = 'mode-badge ' + color;
  get('mode-badge').textContent = name;
  get('mode-info').textContent = description;
  modeButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  if (view === 'time') canvas.setAttribute('aria-label', patch.monitor ? 'Monitored signal over time' : 'Sine and cosine output traces');
  const legend = get('scope-legend');
  legend.children[1].hidden = Boolean(patch.monitor);
  legend.children[0].lastChild.textContent = ['Sine / L', 'Sine', 'Cosine', 'UFG', 'Δ–Σ'][patch.monitor];
  drawPattern();
  if (!running) drawScope();
}

function drawPattern() {
  const {pattern, step, anchor, delta: signal} = metric;
  patternBars.forEach(([cell, bar], i) => {
    const level = i === step && running ? signal ?? 0 : (pattern ?? seedPattern)[i];
    cell.classList.toggle('current', i === step);
    cell.classList.toggle('in-loop', (i - anchor + 16) % 16 < patch.length);
    bar.className = level < 0 ? 'negative' : 'positive';
    bar.style.setProperty('--height', Math.max(2, Math.abs(level) * 48) + '%');
  });
  const count = (step - anchor + 16) % 16 % patch.length + 1;
  setText(get('step-readout'), count + ' / ' + patch.length);
}

async function audioGraph() {
  audioContext ??= new AudioContext({latencyHint: 'interactive'});
  await audioContext.resume();
  if (node) return;
  if (!audioContext.audioWorklet) throw new Error('AudioWorklet requires HTTPS or localhost.');
  await audioContext.audioWorklet.addModule(new URL('./worklet.mjs', import.meta.url));
  node = new AudioWorkletNode(audioContext, 'phase-field', {numberOfInputs: 0, outputChannelCount: [2]});
  node.port.onmessage = ({data}) => {
    metric = data;
    drawPattern();
  };
  node.onprocessorerror = () => {
    node.disconnect();
    node = undefined;
    setPlaybackState(false);
    audioError.textContent = 'The audio processor stopped. Start audio to restart it.';
    audioError.hidden = false;
  };
  const split = audioContext.createChannelSplitter(2);
  analysers = scopeBuffers.map((buffer, index) => {
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = buffer.length;
    split.connect(analyser, index);
    return analyser;
  });
  node.connect(split);
  node.connect(audioContext.destination);
  node.port.postMessage({type: 'patch', patch});
  while (pendingPattern.length) sendPattern(pendingPattern.shift());
  sendNote();
}

function setPlaybackState(playing) {
  running = playing;
  audioButton.classList.toggle('playing', playing);
  audioButton.textContent = playing ? 'Stop audio' : 'Start audio';
  get('audio-state').textContent = playing ? 'Audio running' : 'Audio stopped';
  get('status-light').classList.toggle('on', playing);
  if (playing && !frame) frame = requestAnimationFrame(drawScope);
  if (!playing) {
    get('ufg-level').style.opacity = '';
    peaks.forEach(segment => segment.classList.remove('on'));
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    drawScope();
  }
}

let audioJob;
async function setAudio(play) {
  if (audioJob) return audioJob;
  if (play === running) return;
  audioButton.disabled = true;
  audioError.hidden = true;
  audioJob = (async () => {
    try {
      if (play) await audioGraph();
      else await audioContext.suspend();
      setPlaybackState(play);
    } catch (error) {
      audioError.textContent = 'Audio could not start. ' + error.message;
      audioError.hidden = false;
    } finally {
      audioButton.disabled = false;
    }
  })();
  try { await audioJob; } finally { audioJob = undefined; }
}
audioButton.addEventListener('click', () => setAudio(!running));

const trigger = get('trigger');
let triggerPressed = false;
async function pressTrigger() {
  if (triggerPressed) return;
  triggerPressed = true;
  trigger.classList.add('active');
  await setAudio(true);
  if (!running) return;
  node.port.postMessage({type: 'trigger', held: true});
  if (!triggerPressed) node.port.postMessage({type: 'trigger', held: false});
}
function releaseTrigger() {
  if (!triggerPressed) return;
  triggerPressed = false;
  trigger.classList.remove('active');
  node?.port.postMessage({type: 'trigger', held: false});
}
trigger.addEventListener('pointerdown', event => {
  trigger.setPointerCapture(event.pointerId);
  pressTrigger();
});
trigger.addEventListener('lostpointercapture', releaseTrigger);
trigger.addEventListener('pointerup', releaseTrigger);
trigger.addEventListener('keydown', event => {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  pressTrigger();
});
trigger.addEventListener('keyup', event => {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  releaseTrigger();
});
trigger.addEventListener('blur', releaseTrigger);
trigger.addEventListener('click', event => {
  if (event.detail !== 0) return;
  pressTrigger().then(releaseTrigger);
});

const keys = 'awsedftgyhujk';
const keyButtons = [];
function sendNote() {
  if (patch.drone && !noteGate) activeNote = 0;
  node?.port.postMessage({type: 'note', note: activeNote, gate: noteGate});
}
function syncNotes() {
  const heldNotes = [...pressed.values()];
  noteGate = heldNotes.length > 0;
  activeNote = heldNotes.at(-1) ?? (patch.drone ? 0 : activeNote);
  keyButtons.forEach((button, note) => {
    button.classList.toggle('down', heldNotes.includes(note));
    button.setAttribute('aria-pressed', String(heldNotes.includes(note)));
  });
  sendNote();
}
function noteOn(id, note) {
  if (pressed.has(id)) return;
  pressed.set(id, note);
  syncNotes();
  setAudio(true);
}
function noteOff(id) {
  if (!pressed.delete(id)) return;
  syncNotes();
}

for (let i = 0; i < keys.length; i++) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = keys[i].toUpperCase();
  button.setAttribute('aria-label', i === 0 ? 'Root' : i + ' semitones above root');
  if ([1, 3, 6, 8, 10].includes(i)) {
    button.classList.add('sharp');
    button.style.setProperty('--left', ({1: 1, 3: 2, 6: 4, 8: 5, 10: 6})[i] * 12.5 + '%');
  }
  button.addEventListener('pointerdown', event => {
    button.setPointerCapture(event.pointerId);
    noteOn('pointer-' + event.pointerId, i);
  });
  for (const name of ['pointerup', 'lostpointercapture']) {
    button.addEventListener(name, event => noteOff('pointer-' + event.pointerId));
  }
  button.addEventListener('click', event => {
    if (event.detail !== 0) return;
    noteOn('accessible-' + i, i);
    setAudio(true).then(() => setTimeout(() => noteOff('accessible-' + i), 230));
  });
  get('keys').append(button);
  keyButtons.push(button);
}
window.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  const note = keys.indexOf(key);
  if (note < 0 || event.metaKey || event.ctrlKey || event.altKey
    || event.target.closest?.('select, input, textarea, [contenteditable]')) return;
  event.preventDefault();
  noteOn('key-' + key, note);
});
window.addEventListener('keyup', event => noteOff('key-' + event.key.toLowerCase()));
window.addEventListener('blur', () => {
  pressed.clear();
  syncNotes();
  releaseTrigger();
});

for (const value of ['time', 'xy']) {
  get('scope-' + value).addEventListener('click', () => {
    view = value;
    get('scope-time').setAttribute('aria-pressed', String(value === 'time'));
    get('scope-xy').setAttribute('aria-pressed', String(value === 'xy'));
    canvas.setAttribute('aria-label', value === 'xy' ? 'X-Y phase plot' : 'Monitored signals over time');
    if (!running) drawScope();
  });
}

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

const scopeStyle = getComputedStyle(canvas);
const scopeColors = Object.fromEntries(['grid', 'axis', 'sine', 'cosine'].map(name => [
  name, scopeStyle.getPropertyValue('--scope-' + name).trim(),
]));

function drawScope() {
  const {width, height} = canvas.getBoundingClientRect();
  const resolution = window.devicePixelRatio || 1;
  if (width !== drawnWidth || height !== drawnHeight) {
    canvas.width = Math.max(1, Math.round(width * resolution));
    canvas.height = Math.max(1, Math.round(height * resolution));
    drawnWidth = width;
    drawnHeight = height;
  }
  paint.setTransform(resolution, 0, 0, resolution, 0, 0);
  paint.clearRect(0, 0, width, height);
  paint.lineWidth = 1;
  paint.strokeStyle = scopeColors.grid;
  paint.beginPath();
  for (let i = 0; i <= 12; i++) {
    paint.moveTo(Math.floor(width * i / 12) + 0.5, 0);
    paint.lineTo(Math.floor(width * i / 12) + 0.5, height);
  }
  for (let i = 0; i <= 6; i++) {
    paint.moveTo(0, Math.floor(height * i / 6) + 0.5);
    paint.lineTo(width, Math.floor(height * i / 6) + 0.5);
  }
  paint.stroke();
  paint.strokeStyle = scopeColors.axis;
  paint.beginPath();
  paint.moveTo(0, height / 2);
  paint.lineTo(width, height / 2);
  paint.moveTo(width / 2, 0);
  paint.lineTo(width / 2, height);
  paint.stroke();

  const [left, right] = scopeBuffers;
  if (running) {
    analysers.forEach((analyser, i) => analyser.getFloatTimeDomainData(scopeBuffers[i]));
    setText(get('frequency-readout'), metric.pitch.toFixed(2) + ' Hz');
    get('ufg-level').style.opacity = 0.22 + metric.ufg * 0.78;
    peaks.forEach((segment, i) => segment.classList.toggle('on', (i + 1) / peaks.length < Math.sqrt(metric.peak)));
  } else {
    const idlePitch = 440 * 2 ** (((patch.rootSend & 1 ? patch.root : 45) + patch.frequency - 69) / 12);
    setText(get('frequency-readout'), idlePitch.toFixed(2) + ' Hz');
    for (let i = 0; i < left.length; i++) {
      const phase = i / 1070 * Math.PI * 4;
      left[i] = 0.25 * Math.sin(phase);
      right[i] = 0.25 * Math.cos(phase);
    }
  }
  paint.lineWidth = 1.6;
  paint.lineJoin = 'round';
  paint.globalAlpha = running ? 0.98 : 0.68;
  if (view === 'xy') {
    paint.strokeStyle = scopeColors.sine;
    paint.beginPath();
    const radius = Math.min(width, height) * 1.35;
    for (let i = 0; i < left.length; i += 2) {
      const x = width / 2 + left[i] * radius;
      const y = height / 2 - right[i] * radius;
      if (!i) paint.moveTo(x, y);
      else paint.lineTo(x, y);
    }
    paint.stroke();
  } else {
    const period = running && patch.monitor < 3 ? audioContext.sampleRate / Math.max(20, metric.pitch) : 430;
    const samples = Math.round(bounded(period * 2.35, 196, 1300));
    let start = 0;
    for (let i = 1; i < left.length - samples; i++) {
      if (left[i - 1] <= 0 && left[i] > 0) {
        start = i;
        break;
      }
    }
    const traces = patch.monitor ? [[left, scopeColors.sine]] : [[right, scopeColors.cosine], [left, scopeColors.sine]];
    for (const [buffer, color] of traces) {
      paint.beginPath();
      paint.strokeStyle = color;
      for (let i = 0; i < samples; i++) {
        const x = width * i / (samples - 1);
        const y = height * (0.5 - buffer[start + i] * 1.28);
        if (!i) paint.moveTo(x, y);
        else paint.lineTo(x, y);
      }
      paint.stroke();
    }
  }
  paint.globalAlpha = 1;
  frame = running ? requestAnimationFrame(drawScope) : 0;
}

refreshControls();
syncNotes();
new ResizeObserver(() => { if (!running) drawScope(); }).observe(canvas);
