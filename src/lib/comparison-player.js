// Reuse a single media element across both comparisons. It also takes part in
// Patchlog's playback events so the full session reels never play over a clip.
const root = document.querySelector("#comparison");
const sets = Array.from(root.querySelectorAll(".set"));
const questions = Array.from(root.querySelectorAll(".question"));
const sequence = root.querySelector(".sequence");
const error = root.querySelector(".error");
const status = root.querySelector('[role="status"]');
const player = new Audio();
player.preload = "none";

const cuts = sets.map(set => Array.from(set.querySelectorAll(".cut"), row => ({
  name: row.dataset.name,
  file: row.querySelector(".file").href,
  button: row.querySelector(".toggle"),
  slider: row.querySelector("input"),
  time: row.querySelector(".time"),
  transport: row.querySelector(".transport"),
  wave: row.querySelector(".wave"),
})));

let group = 0;
let current = null;
let together = false;
let position = 0;
let pending = null;
let version = 0;

function paint(time) {
  position = Math.min(18, Math.max(0, time));
  const elapsed = "0:" + String(Math.floor(position)).padStart(2, "0");
  for (const cut of cuts[group]) {
    cut.slider.value = position;
    cut.slider.setAttribute("aria-valuetext", elapsed + " of 0:18");
    cut.wave.style.setProperty("--progress", (position / 18 * 100) + "%");
    cut.time.textContent = elapsed;
  }
}

function labels() {
  for (const cut of cuts[group]) {
    const active = cut === current && !player.paused;
    cut.button.setAttribute("aria-label", (active ? "Pause " : "Play ") + cut.name);
    cut.button.classList.toggle("active", active);
  }
  sequence.textContent = together ? "Stop playback" : "Play all three · 0:54";
}

function stop() {
  version++;
  together = false;
  player.pause();
  labels();
}

function fail() {
  stop();
  error.textContent = "This excerpt couldn’t play. Open the linked timestamp to hear it in the session guide.";
  error.hidden = false;
  current = null;
  pending = null;
}

function play(cut, time, chain = false) {
  const request = ++version;
  error.hidden = true;
  together = chain;
  if (current !== cut || player.error) {
    current = cut;
    player.src = cut.file;
  }
  pending = time >= 17.99 ? 0 : time;
  paint(pending);
  seekWhenReady();
  status.textContent = "Loading " + cut.name;
  player.play().catch(() => { if (request === version) fail(); });
  labels();
}

function seekWhenReady() {
  if (pending !== null && player.readyState >= 1) {
    player.currentTime = pending;
    pending = null;
  }
}

function select(i) {
  stop();
  current = null;
  pending = null;
  error.hidden = true;
  group = i;
  questions.forEach((button, j) => {
    button.setAttribute("aria-pressed", String(i === j));
    sets[j].hidden = i !== j;
  });
  paint(0);
  labels();
  status.textContent = sets[i].getAttribute("aria-label");
}

questions.forEach((button, i) => button.addEventListener("click", () => {
  if (group !== i) select(i);
}));
for (const cut of cuts.flat()) {
  cut.transport.hidden = false;
  cut.button.addEventListener("click", () => {
    if (cut === current && !player.paused) return stop();
    // While playing, preserve the elapsed time when switching between dates.
    const start = player.paused && current && cut !== current ? 0 : position;
    play(cut, start);
  });
  cut.slider.addEventListener("input", () => {
    paint(Number(cut.slider.value));
    if (current) {
      pending = position;
      seekWhenReady();
    }
  });
}
sequence.addEventListener("click", () => {
  if (!together) return play(cuts[group][0], 0, true);
  stop();
  pending = null;
  current = null;
  paint(0);
});

player.addEventListener("play", () => {
  document.querySelectorAll(".preview audio").forEach(reel => reel.pause());
  labels();
});
player.addEventListener("playing", () => {
  if (current) status.textContent = "Playing " + current.name;
  labels();
});
player.addEventListener("loadedmetadata", seekWhenReady);
player.addEventListener("timeupdate", () => {
  if (current && pending === null && !player.seeking) paint(player.currentTime);
});
player.addEventListener("pause", labels);
player.addEventListener("error", () => { if (current && player.error) fail(); });
player.addEventListener("ended", () => {
  if (!current) return;
  const next = cuts[group][cuts[group].indexOf(current) + 1];
  if (together && next) return play(next, 0, true);
  stop();
  paint(0);
  status.textContent = "Playback finished";
});
window.addEventListener("patchlog:play", stop);
window.addEventListener("pagehide", stop);
root.classList.add("enhanced");
root.querySelector(".tools").hidden = false;
select(0);
