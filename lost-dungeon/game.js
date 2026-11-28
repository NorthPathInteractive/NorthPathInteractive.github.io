import dialogue from "./dialogue.js";

const rooms = {
  buffer: { title: "Signal chamber", exits: { north: "junction" }, enter: "buffer_return" },
  junction: { title: "Signal junction", exits: { south: "buffer", west: "loop", east: "relay" }, enter: "junction_enter" },
  loop: { title: "Echo loop", exits: { east: "junction" }, enter: "loop_enter" },
  relay: { title: "Relay", exits: { west: "junction", north: "archive" }, enter: "relay_enter" },
  archive: { title: "Archive", exits: { south: "relay", east: "sentinel" }, enter: "archive_enter" },
  sentinel: { title: "Gold passage", exits: { west: "archive", north: "uplink" }, enter: "sentinel_enter" },
  uplink: { title: "Uplink reached", exits: { south: "sentinel" }, enter: "uplink_enter" },
};
const keys = { ArrowUp: "north", ArrowLeft: "west", ArrowDown: "south", ArrowRight: "east", l: "look", i: "listen", t: "talk", a: "attack" };
const $ = selector => document.querySelector(selector);
const connect = $("#connect");
const audioButton = $("#sound");
const replay = $("#replay");
const controls = $("#controls");
const talk = $('[data-action="talk"]');
const attack = $('[data-action="attack"]');

let room = "buffer";
let started = false;
let exploredJunction = false;
let linked = false;
let health = 8;
let armour = 2;
let audioOn = true;
let lastLine, lastCue;
let context, activeSource, audioAssets;
let playback = 0;

function updateDisplay() {
  $("#location").textContent = rooms[room].title;
  $("#signal").textContent = room === "uplink" ? "End of demo" : "Mira · Live transmission";
  $("#hud").hidden = !linked;
  $("#health").textContent = `${health} / 8`;
  $("#inventory").textContent = armour === 0 ? "Uplink key" : "Empty";
  talk.hidden = room !== "archive";
  attack.hidden = room !== "sentinel" || armour === 0;
}

function stopAudio() {
  playback += 1;
  if (activeSource) {
    activeSource.stop();
    activeSource = null;
  }
  window.speechSynthesis?.cancel();
}

async function loadAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return null;
  context ??= new AudioEngine();
  await context.resume();
  audioAssets ??= Promise.all([
    fetch("narration.mp3").then(response => {
      if (!response.ok) throw Error("Voice audio unavailable");
      return response.arrayBuffer();
    }).then(data => context.decodeAudioData(data)),
    fetch("clips.json").then(response => {
      if (!response.ok) throw Error("Voice timings unavailable");
      return response.json();
    }),
  ]).catch(() => {
    audioAssets = null;
    return null;
  });
  return audioAssets;
}

function playChime() {
  const now = context.currentTime;
  for (const delay of [0, 0.17, 0.34]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    const time = now + delay;
    tone.frequency.value = 740;
    volume.gain.setValueAtTime(0.05, time);
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    tone.connect(volume).connect(context.destination);
    tone.start(time);
    tone.stop(time + 0.13);
    tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  }
}

async function speak(line, cue) {
  stopAudio();
  if (!audioOn) return;
  const current = playback;
  let assets;
  try { assets = await loadAudio(); } catch { assets = null; }
  if (current !== playback) return;

  if (assets?.[1][line]) {
    const [buffer, clips] = assets;
    const [start, duration] = clips[line];
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    activeSource = source;
    source.onended = () => {
      source.disconnect();
      if (activeSource === source) activeSource = null;
    };
    if (cue) playChime();
    source.start(context.currentTime + (cue ? 0.55 : 0), start, duration);
    return;
  }

  if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
    const utterance = new SpeechSynthesisUtterance(dialogue[line]);
    utterance.lang = "en-US";
    utterance.rate = 0.94;
    window.speechSynthesis.speak(utterance);
  }
}

function transmit(line, cue = false) {
  lastLine = line;
  lastCue = cue;
  $("#message").textContent = dialogue[line];
  speak(line, cue);
}

function start() {
  started = true;
  controls.hidden = false;
  connect.hidden = true;
  replay.hidden = false;
  updateDisplay();
  transmit("opening");
  $('[data-action="north"]').focus();
}

function move(action) {
  const destination = rooms[room].exits[action];
  if (!destination) return transmit("blocked");
  if (destination === "uplink" && armour > 0) return transmit("sentinel_blocked");

  const previous = room;
  room = destination;
  let line = rooms[room].enter;
  if (room === "junction" && exploredJunction) line = "junction_return";
  if (room === "junction") exploredJunction = true;
  if (room === "relay" && !linked) {
    linked = true;
    line = "relay_reveal";
  }
  if (room === "sentinel" && armour === 0) line = "sentinel_clear_enter";
  updateDisplay();
  if (previous === "archive" && document.activeElement === talk) $('[data-action="look"]').focus();
  if (previous === "sentinel" && document.activeElement === attack) $('[data-action="look"]').focus();
  transmit(line);
}

function command(action) {
  if (!started) return;
  if (action === "talk") {
    if (!talk.hidden) transmit("archive_talk");
    return;
  }
  if (action === "attack") {
    if (attack.hidden) return;
    armour -= 1;
    if (armour === 1) health -= 1;
    updateDisplay();
    if (armour === 0) $('[data-action="north"]').focus();
    transmit(armour === 0 ? "last_attack" : "first_attack");
    return;
  }
  if (action === "look" || action === "listen") {
    const location = room === "sentinel" && armour === 0 ? "sentinel_clear" : room;
    transmit(`${location}_${action}`, room === "junction" && action === "listen");
    return;
  }
  move(action);
}

connect.addEventListener("click", start);
replay.addEventListener("click", () => speak(lastLine, lastCue));
audioButton.addEventListener("click", () => {
  audioOn = !audioOn;
  audioButton.setAttribute("aria-pressed", String(audioOn));
  audioButton.textContent = audioOn ? "Audio on" : "Audio off";
  if (!audioOn) stopAudio();
  else if (started) speak(lastLine, lastCue);
});
controls.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (button) command(button.dataset.action);
});
document.addEventListener("keydown", event => {
  const action = keys[event.key] || keys[event.key.toLowerCase()];
  if (!started || !action || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (!event.repeat) command(action);
});
