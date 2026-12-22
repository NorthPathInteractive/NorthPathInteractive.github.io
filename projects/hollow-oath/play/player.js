"use strict";

const canvas = document.querySelector("#screen");
const status = document.querySelector("#status");
const context = canvas.getContext("2d", { alpha: false });
const image = context.createImageData(256, 240);
const pixels = new Uint32Array(image.data.buffer);
const keys = new Map([
  ["ArrowUp", "UP"], ["ArrowDown", "DOWN"], ["ArrowLeft", "LEFT"], ["ArrowRight", "RIGHT"],
  ["Enter", "START"], ["KeyX", "A"], ["KeyZ", "B"],
]);
const pendingButtons = [];
const soundToggle = document.querySelector("#sound-toggle");
const audioStatus = document.querySelector("#audio-status");
const audioRate = 48000;
const audioBlock = 1024;
const audioGain = 2.0;
const activeSources = new Set();
const leftSamples = new Float32Array(audioBlock);
const rightSamples = new Float32Array(audioBlock);
let audio;
let output;
let sampleOffset = 0;
let playAt = 0;
let soundEnabled = false;
let soundPreferenceSet = false;
let audioRequest = 0;
let activeButton = null;
let inputFrames = 0;
let emulator;

try {
  emulator = new jsnes.NES({
    sampleRate: audioRate,
    onAudioSample: fillAudio,
    onFrame(frame) {
      // The cartridge blanks the PPU briefly while writing a new scene.
      // Keep the last complete image visible on the web player.
      if (frame.every(pixel => pixel === frame[0])) return;
      for (let index = 0; index < pixels.length; index++) {
        pixels[index] = 0xff000000 | frame[index];
      }
      context.putImageData(image, 0, 0);
    },
  });
  emulator.loadROM(atob(window.HOLLOW_OATH_ROM));
  status.textContent = "Cartridge ready";
  requestAnimationFrame(tick);
} catch (error) {
  status.textContent = "Cartridge could not load";
  console.error(error);
}

let lastTime = null;
let elapsed = 0;
const frameTime = 1000 / 60;

function tick(now) {
  elapsed += lastTime === null ? frameTime : Math.min(now - lastTime, frameTime * 3);
  lastTime = now;
  try {
    while (elapsed >= frameTime) {
      advanceController();
      emulator.frame();
      elapsed -= frameTime;
    }
    requestAnimationFrame(tick);
  } catch (error) {
    status.textContent = "Emulator stopped. Reload to restart.";
    console.error(error);
  }
}

function fillAudio(left, right) {
  if (!soundEnabled || audio?.state !== "running") return;
  leftSamples[sampleOffset] = left;
  rightSamples[sampleOffset] = right;
  sampleOffset++;
  if (sampleOffset !== audioBlock) return;

  sampleOffset = 0;
  const buffer = audio.createBuffer(2, audioBlock, audioRate);
  buffer.copyToChannel(leftSamples, 0);
  buffer.copyToChannel(rightSamples, 1);
  const sound = audio.createBufferSource();
  sound.buffer = buffer;
  sound.connect(output);
  if (playAt < audio.currentTime) playAt = audio.currentTime + 0.085;
  activeSources.add(sound);
  sound.onended = () => { activeSources.delete(sound); sound.disconnect(); };
  sound.start(playAt);
  playAt += buffer.duration;
}

function updateMuteButton() {
  const running = soundEnabled && audio?.state === "running";
  soundToggle.textContent = running ? "Mute OFF" : "Mute ON";
  soundToggle.setAttribute("aria-pressed", String(!running));
  audioStatus.textContent = running ? "Music enabled" : soundEnabled ?
    "Audio is waiting for a click — tap Mute ON to retry" : "Music muted";
}

function clearAudioQueue() {
  sampleOffset = 0;
  playAt = 0;
  for (const source of activeSources) {
    try { source.stop(); } catch {}
    source.disconnect();
  }
  activeSources.clear();
}

async function setSound(enabled) {
  const request = ++audioRequest;
  soundEnabled = enabled;
  updateMuteButton();
  if (!enabled) {
    if (output) output.gain.value = 0;
    clearAudioQueue();
    return;
  }

  try {
    if (!audio || audio.state === "closed") {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error("Web Audio is unavailable");
      audio = new AudioContext();
      output = audio.createGain();
      output.gain.value = 0;
      const highpass = audio.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 28;
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 8;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.15;
      output.connect(highpass);
      highpass.connect(limiter);
      limiter.connect(audio.destination);
      audio.addEventListener("statechange", updateMuteButton);
    }
    await audio.resume();
    if (request !== audioRequest) return;
    clearAudioQueue();
    if (soundEnabled && audio.state === "running") output.gain.value = audioGain;
    updateMuteButton();
  } catch (error) {
    if (request !== audioRequest) return;
    soundEnabled = false;
    updateMuteButton();
    audioStatus.textContent = "Audio could not start — click Mute ON to retry";
    console.error(error);
  }
}

soundToggle.addEventListener("click", event => {
  soundPreferenceSet = true;
  void setSound(!(soundEnabled && audio?.state === "running"));
  if (event.detail > 0) canvas.focus({preventScroll: true});
});

function queue(button) {
  if (!emulator || pendingButtons.length >= 12) return;
  if (button === "START" && !soundPreferenceSet && audio?.state !== "running") void setSound(true);
  pendingButtons.push(button);
}

function advanceController() {
  if (inputFrames > 0) {
    inputFrames--;
    return;
  }
  if (activeButton !== null) {
    emulator.buttonUp(1, activeButton);
    activeButton = null;
    inputFrames = 3;
    return;
  }
  const next = pendingButtons.shift();
  if (next !== undefined) {
    activeButton = jsnes.Controller["BUTTON_" + next];
    emulator.buttonDown(1, activeButton);
    inputFrames = 5;
  }
}

document.addEventListener("keydown", event => {
  const button = keys.get(event.code);
  if (!button || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "Enter" && event.target.closest("a,button,summary")) return;
  event.preventDefault();
  if (!event.repeat) queue(button);
});
window.addEventListener("blur", () => {
  pendingButtons.length = 0;
  if (activeButton !== null) emulator.buttonUp(1, activeButton);
  activeButton = null;
  inputFrames = 0;
});

for (const element of document.querySelectorAll("[data-button]")) {
  const button = element.dataset.button;
  element.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    element.classList.add("is-down");
    queue(button);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    element.addEventListener(type, () => element.classList.remove("is-down"));
  }
  element.addEventListener("pointerup", () => {
    if (button === "START" && !soundPreferenceSet && audio?.state !== "running") void setSound(true);
  });
  element.addEventListener("click", event => {
    if (event.detail === 0) queue(button);
  });
}

