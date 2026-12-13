import {PongAudio, renderTone} from './audio.js';
import {Aftercurrent} from './aftercurrent.js';
import {Vault, drumPatterns} from './vault.js';
import {Redshift, redshiftCue} from './redshift.js';

const $ = id => document.getElementById(id);
const letters = ['A', 'B', 'C', 'D'];
const colors = ['#9bf0c6', '#f6ad79', '#ffd59d', '#b4cdf8'];
const tone = {voice: 'sine', pitch: 0, decay: 470, rate: 8.4, depth: 146, drive: 0, color: 7200, level: 68};
const factory = {
  first: {
    settings: {bpm: 88, swing: 8, gap: 218, width: 100, echo: 16, echoTime: 345, feedback: 38, room: 12, volume: 35},
    tones: [tone, {...tone, voice:'glass', pitch:7, decay:730, depth:85, level:54},
      {...tone, voice:'sub', pitch:-12, decay:740, rate:5.2, depth:92, level:55},
      {...tone, voice:'chime', pitch:12, decay:380, depth:54, level:38}],
    steps: [[0, 6, 10], [4, 14], [8], []]
  },
  drift: {
    settings: {bpm: 66, swing: 21, gap: 382, width: 100, echo: 31, echoTime: 525, feedback: 54, room: 35},
    tones: [{...tone, pitch:-5, decay:970, rate:4.5, depth:230}, {...tone, voice:'glass', pitch:2, decay:960, level:45},
      {...tone, voice:'sub', pitch:-17, decay:1200, depth:86, level:47}, {...tone, voice:'chime', pitch:7, level:35}],
    steps: [[0, 9], [5, 13], [0, 8], [15]]
  },
  orbit: {
    settings: {bpm: 108, swing: 13, gap: 96, width: 90, echo: 27, echoTime: 277, feedback: 45, room: 17},
    tones: [{...tone, voice:'hollow', decay:210, depth:190, drive:8}, {...tone, voice:'glass', pitch:12, decay:260, level:45},
      {...tone, voice:'sub', pitch:-12, decay:440, level:60}, {...tone, voice:'chime', pitch:7, decay:200, level:35}],
    steps: [[0, 3, 7, 10, 14], [2, 5, 11, 15], [0, 8], [6, 13]]
  }
};

// Keep existing patterns and samples available after the move to a standalone URL.
const storageKey = 'kaleidoscope.pong-machine.v1';
const settings = {...factory.first.settings};
const layerSettings = {mix: 50, orbit: 100, speed: 17, color: 52, halo: 68, root: 110};
const vaultSettings = {level: 64, room: 93, size: 95, predelay: 38, air: 72, pattern: 'Slow collapse'};
const redshiftSettings = {level: 48, travel: 96, trail: 76, color: 68, mode: 'answer'};
let tones = factory.first.tones.map(item => ({...item}));
let steps = factory.first.steps.map(row => new Set(row));
try {
  const state = JSON.parse(localStorage.getItem(storageKey));
  if (state?.tones.length === 4 && state.steps.length === 4) {
    Object.assign(settings, state.settings);
    Object.assign(layerSettings, state.layerSettings);
    Object.assign(vaultSettings, state.vaultSettings);
    Object.assign(redshiftSettings, state.redshiftSettings);
    tones = state.tones;
    steps = state.steps.map(row => new Set(row));
  }
} catch { /* A fresh kit remains available if saved settings cannot be read. */ }

const samples = Array(4).fill(null);
const cache = Array(4).fill(null);
let selected = 0, audio, context, starting, timer, next, stepIndex, running = false;
let visualEvents = [], playheadEvents = [], activeStep = -1;
let saveTimer, transportRequest = 0, layerRequest = 0;
let layer, vault, vaultRunning = false, vaultRequest = 0;
let vaultEvents = [];
let redshift, redshiftRunning = false, redshiftRequest = 0;
let redshiftEvents = [];
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({settings, layerSettings, vaultSettings, redshiftSettings, tones, steps: steps.map(row => [...row])}));
    } catch { $('status').textContent = 'Browser storage is unavailable.'; }
  }, 130);
}

const clock = [
  ['bpm','Tempo',40,200,1,' BPM'], ['swing','Swing',0,45,1,'%'], ['gap','Ping–pong gap',35,1200,1,' ms']
];
const toneFields = [
  ['pitch','Pitch',-36,24,1,' st'], ['decay','Decay',70,2400,1,' ms'],
  ['rate','Vibrato rate',.2,22,.1,' Hz'], ['depth','Vibrato depth',0,600,1,' ¢'],
  ['color','Low-pass',180,16000,10,' Hz'], ['drive','Drive',0,60,1,'%'], ['level','Slot level',0,100,1,'%']
];
const fx = [
  ['width','Stereo width',0,100,1,'%'], ['echo','Echo mix',0,100,1,'%'],
  ['echoTime','Echo time',40,1200,1,' ms'], ['feedback','Echo feedback',0,78,1,'%'],
  ['room','Space',0,100,1,'%'], ['volume','Master level',0,100,1,'%']
];

const layerFields = [
  ['mix','Layer level',0,100,1,'%'], ['orbit','Orbit width',0,100,1,'%'],
  ['speed','Orbit speed',0,100,1,'%'], ['color','Brightness',0,100,1,'%'],
  ['halo','Shimmer',0,100,1,'%'], ['root','Root frequency',55,220,1,' Hz']
];

function enableTouchDial(input) {
  let drag;

  input.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    event.preventDefault();
    input.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, value: input.valueAsNumber};
  });

  input.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const right = event.clientX - drag.x;
    const up = drag.y - event.clientY;
    if (!drag.axis) {
      if (Math.max(Math.abs(right), Math.abs(up)) < 5) return;
      drag.axis = Math.abs(up) >= Math.abs(right) ? 'vertical' : 'horizontal';
    }

    const distance = drag.axis === 'vertical' ? up : right;
    const min = Number(input.min);
    const max = Number(input.max);
    const step = Number(input.step);
    const value = drag.value + distance / 180 * (max - min);
    const previous = input.value;
    input.valueAsNumber = Math.min(max, Math.max(min, min + Math.round((value - min) / step) * step));
    if (input.value !== previous) input.dispatchEvent(new Event('input', {bubbles: true}));
  });

  function endDrag(event) {
    if (event.pointerId === drag?.id) drag = undefined;
  }
  input.addEventListener('pointerup', endDrag);
  input.addEventListener('pointercancel', endDrag);
  input.addEventListener('lostpointercapture', endDrag);
}

const vaultFields = [
  ['level','Drum level',0,100,1,'%'], ['room','Room mix',0,100,1,'%'],
  ['size','Room size',0,100,1,'%'], ['predelay','Pre-delay',0,180,1,' ms'],
  ['air','Room brightness',0,100,1,'%']
];

const redshiftFields = [
  ['level','Signal level',0,100,1,'%'], ['travel','Stereo travel',0,100,1,'%'],
  ['trail','Echo trail',0,100,1,'%'], ['color','Signal brightness',0,100,1,'%']
];

const redrawControls = [];
function mountControls(target, fields, model, onChange) {
  for (const [key, label, min, max, increment, unit] of fields) {
    const wrapper = document.createElement('label');
    const rotary = target !== 'clock';
    wrapper.className = rotary ? 'control rotary' : 'control fader';
    const caption = document.createElement('span');
    const out = document.createElement('output');
    caption.append(label, out);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = increment;
    input.setAttribute('aria-label', label);
    const surface = document.createElement('span');
    surface.className = 'control-surface';
    if (rotary) {
      const dial = document.createElement('span');
      dial.className = 'dial';
      dial.setAttribute('aria-hidden', 'true');
      surface.append(dial);
      enableTouchDial(input);
    }
    surface.append(input);
    function refresh() {
      input.value = model()[key];
      out.value = input.value + unit;
      if (rotary) {
        const turn = (Number(input.value) - min) / (max - min) * 260 - 130;
        surface.style.setProperty('--turn', turn + 'deg');
      }
      input.setAttribute('aria-valuetext', out.value);
    }
    input.addEventListener('input', () => {
      model()[key] = Number(input.value);
      refresh();
      onChange();
      save();
    });
    wrapper.append(caption, surface);
    $(target).append(wrapper);
    redrawControls.push(refresh);
  }
}

mountControls('clock', clock, () => settings, () => {});
mountControls('tone-controls', toneFields, () => tones[selected], () => { cache[selected] = null; });
mountControls('fx-controls', fx, () => settings, () => {
  audio?.apply(settings);
  layer?.apply(layerSettings, settings.volume);
  vault?.apply(vaultSettings, settings.volume);
  redshift?.apply(redshiftSettings, settings.volume);
});
mountControls('layer-controls', layerFields, () => layerSettings, () => layer?.apply(layerSettings, settings.volume));
mountControls('vault-controls', vaultFields, () => vaultSettings, () => vault?.apply(vaultSettings, settings.volume));

mountControls('redshift-controls', redshiftFields, () => redshiftSettings, () => redshift?.apply(redshiftSettings, settings.volume));
const redshiftMode = $('redshift-mode');
redshiftMode.value = redshiftSettings.mode;
redshiftMode.addEventListener('change', () => {
  redshiftSettings.mode = redshiftMode.value;
  save();
});

const vaultPattern = $('vault-pattern');
for (const name of Object.keys(drumPatterns)) vaultPattern.add(new Option(name, name));
vaultPattern.value = vaultSettings.pattern;
vaultPattern.addEventListener('change', () => {
  vaultSettings.pattern = vaultPattern.value;
  save();
});

const slotControls = [];
const stepButtons = [];
for (let i = 0; i < 16; i++) {
  const tick = document.createElement('span');
  tick.className = 'tick';
  tick.dataset.step = i;
  tick.textContent = i + 1;
  $('grid').append(tick);
}
for (const [slot, letter] of letters.entries()) {
  const row = document.createElement('div');
  row.className = 'slot-row';
  row.style.setProperty('--lane', colors[slot]);
  const edit = document.createElement('button');
  edit.className = 'slot-select';
  edit.textContent = letter;
  edit.setAttribute('aria-label', 'Edit tone ' + letter);
  edit.addEventListener('click', () => { selected = slot; refresh(); });
  const fire = document.createElement('button');
  fire.className = 'slot-fire';
  fire.textContent = '▸';
  fire.setAttribute('aria-label', 'Fire tone ' + letter);
  fire.addEventListener('click', () => audition(slot));
  row.append(edit, fire);
  $('slot-buttons').append(row);
  slotControls.push(edit);
  const cells = [];
  for (let step = 0; step < 16; step++) {
    const button = document.createElement('button');
    button.className = 'step' + (step % 4 === 0 ? ' beat' : '');
    button.dataset.step = step;
    button.style.setProperty('--lane', colors[slot]);
    button.setAttribute('aria-label', 'Tone ' + letter + ', step ' + (step + 1));
    button.addEventListener('click', () => {
      const rowSteps = steps[slot];
      if (rowSteps.has(step)) rowSteps.delete(step);
      else rowSteps.add(step);
      button.setAttribute('aria-pressed', String(rowSteps.has(step)));
      save();
    });
    $('grid').append(button);
    cells.push(button);
  }
  stepButtons.push(cells);
}

function refresh() {
  $('slot-letter').textContent = letters[selected];
  $('voice').querySelector('[value=sample]').disabled = !samples[selected];
  const displayVoice = tones[selected].voice;
  $('voice').value = displayVoice === 'sample' && !samples[selected] ? 'sine' : displayVoice;
  $('sample-status').textContent = samples[selected]?.name ?? '';
  slotControls.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
  stepButtons.forEach((row, slot) => row.forEach((button, step) => {
    button.setAttribute('aria-pressed', String(steps[slot].has(step)));
  }));
  redrawControls.forEach(redraw => redraw());
}
refresh();

$('voice').addEventListener('change', event => {
  tones[selected].voice = event.target.value;
  cache[selected] = null;
  save();
});

$('preset').addEventListener('change', event => {
  const preset = factory[event.target.value];
  if (!preset) return;
  const volume = settings.volume;
  Object.assign(settings, preset.settings, {volume});
  tones = preset.tones.map(item => ({...item}));
  steps = preset.steps.map(row => new Set(row));
  cache.fill(null);
  audio?.apply(settings);
  refresh();
  save();
  event.target.value = '';
});

$('clear').addEventListener('click', () => {
  steps.forEach(row => row.clear());
  refresh();
  save();
});
$('shuffle').addEventListener('click', () => {
  steps = steps.map((row, slot) => {
    const choices = Array.from({length:16}, (_, i) => i);
    const result = new Set();
    const count = row.size || (slot === 0 ? 4 : 2);
    for (let i = 0; i < count; i++) {
      const index = Math.floor(Math.random() * choices.length);
      result.add(choices.splice(index, 1)[0]);
    }
    return result;
  });
  refresh();
  save();
});

function ready() {
  if (!starting) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return Promise.reject(new Error('Audio is unavailable in this browser.'));
    try {
      context = new AudioContext({latencyHint:'interactive'});
      const resume = context.resume();
      audio = new PongAudio(context);
      audio.apply(settings, true);
      starting = resume.catch(error => {
        context.close().catch(() => {});
        starting = audio = context = undefined;
        throw error;
      });
    } catch (error) {
      context?.close().catch(() => {});
      starting = audio = context = undefined;
      return Promise.reject(error);
    }
    return starting;
  }
  return context.state === 'running' ? starting : context.resume();
}

function getBuffer(slot) {
  return cache[slot] ??= renderTone(context, tones[slot], samples[slot]);
}

function fire(slot, at) {
  const level = tones[slot].level / 100 * .53;
  if (!level) return;
  const leftAt = audio.pair(getBuffer(slot), at, settings, level);
  const width = settings.width / 100;
  visualEvents.push({at, pan:width, right:true}, {at:leftAt, pan:-width, right:false});
}

async function audition(slot) {
  try {
    await ready();
    fire(slot, context.currentTime + .025);
  } catch (error) {
    $('status').textContent = error.message;
  }
}

function schedule() {
  const now = context.currentTime;
  if (next < now) next = now + .02;
  while (next < now + .09) {
    const beat = 60 / settings.bpm / 4;
    const at = next + (stepIndex % 2 ? beat * settings.swing / 100 : 0);
    if (running) {
      for (let slot = 0; slot < steps.length; slot++) {
        if (steps[slot].has(stepIndex)) fire(slot, at);
      }
      playheadEvents.push({at, step:stepIndex});
    }
    const drumSteps = vaultRunning ? (drumPatterns[vaultSettings.pattern] ?? drumPatterns['Slow collapse']) : null;
    if (drumSteps) {
      for (const [voice, hits] of drumSteps.entries()) {
        if (hits.includes(stepIndex)) drumStrike(voice, at, stepIndex % 4 === 0 ? 1 : .76);
      }
    }
    if (redshiftRunning) {
      const cue = redshiftCue(stepIndex, redshiftSettings.mode, running ? steps : null, drumSteps);
      if (cue) transmit(cue.interval, at + cue.offset, stepIndex);
    }
    stepIndex = (stepIndex + 1) % 16;
    next += beat;
  }
}

function startClock() {
  if (timer !== undefined) return;
  stepIndex = 0;
  next = context.currentTime + .055;
  schedule();
  timer = setInterval(schedule, 22);
}

function stopClockIfIdle() {
  if (running || vaultRunning || redshiftRunning) return;
  clearInterval(timer);
  timer = undefined;
}

function stop() {
  transportRequest++;
  running = false;
  stopClockIfIdle();
  audio?.stop(settings);
  visualEvents = [];
  playheadEvents = [];
  markStep(-1);
  $('play').textContent = 'Play pattern';
  $('signal').textContent = 'READY';
}

const layerButton = $('layer-toggle');
function muteLayer() {
  layerRequest++;
  layer?.stop();
  layer = undefined;
  layerButton.setAttribute('aria-pressed', 'false');
  layerButton.textContent = 'Start soundscape';
}

layerButton.addEventListener('click', async () => {
  if (layer) { muteLayer(); return; }
  const request = ++layerRequest;
  layerButton.disabled = true;
  try {
    await ready();
    if (request !== layerRequest) return;
    layer = new Aftercurrent(context, audio.compressor, layerSettings, settings.volume);
    layerButton.setAttribute('aria-pressed', 'true');
    layerButton.textContent = 'Mute soundscape';
  } catch (error) {
    $('status').textContent = error.message;
  } finally {
    layerButton.disabled = false;
  }
});

$('play').addEventListener('click', async () => {
  if (running) { stop(); return; }
  const request = ++transportRequest;
  $('play').disabled = true;
  try {
    await ready();
    if (request !== transportRequest) return;
    for (let slot = 0; slot < tones.length; slot++) getBuffer(slot);
    running = true;
    startClock();
    $('play').textContent = 'Stop pattern';
  } catch (error) {
    stop();
    $('status').textContent = error.message;
  } finally {
    $('play').disabled = false;
  }
});
$('hit').addEventListener('click', () => audition(selected));
function drumStrike(voice, at, strength = 1) {
  vault.hit(voice, at, strength);
  vaultEvents.push({voice, at});
}

function prepareVault() {
  if (vault) return;
  vault = new Vault(context, audio.compressor);
  vault.apply(vaultSettings, settings.volume, true);
}

function stopVault() {
  vaultRequest++;
  vaultRunning = false;
  $('vault-play').textContent = 'Play drums';
  stopClockIfIdle();
}

$('vault-play').addEventListener('click', async () => {
  if (vaultRunning) { stopVault(); return; }
  const request = ++vaultRequest;
  $('vault-play').disabled = true;
  try {
    await ready();
    if (request !== vaultRequest) return;
    prepareVault();
    vaultRunning = true;
    startClock();
    $('vault-play').textContent = 'Stop drums';
  } catch (error) {
    stopVault();
    $('status').textContent = error.message;
  } finally {
    $('vault-play').disabled = false;
  }
});
const drumPads = [...document.querySelectorAll('[data-drum]')];
for (const pad of drumPads) {
  pad.addEventListener('click', async () => {
    const request = vaultRequest;
    try {
      await ready();
      if (request !== vaultRequest) return;
      prepareVault();
      drumStrike(Number(pad.dataset.drum), context.currentTime + .02);
    } catch (error) {
      $('status').textContent = error.message;
    }
  });
}

function transmit(interval, time, step) {
  redshift.fire(layerSettings.root, interval, time, step, redshiftSettings, settings.volume);
  redshiftEvents.push({time, side: Math.floor(step / 4) % 2 ? -1 : 1});
}

function stopRedshift() {
  redshiftRequest++;
  redshiftRunning = false;
  redshift?.stop();
  redshiftEvents = [];
  $('redshift-play').textContent = 'Start signal';
  stopClockIfIdle();
}

async function startRedshift(loop) {
  const request = redshiftRequest;
  if (loop) $('redshift-play').disabled = true;
  try {
    await ready();
    if (request !== redshiftRequest) return;
    redshift ??= new Redshift(context, audio.compressor);
    if (loop) {
      redshiftRunning = true;
      startClock();
      $('redshift-play').textContent = 'Stop signal';
    } else {
      transmit(12, context.currentTime + .025, redshiftEvents.length % 2 ? 4 : 0);
    }
  } catch (error) {
    if (loop) stopRedshift();
    $('status').textContent = error.message;
  } finally {
    if (loop) $('redshift-play').disabled = false;
  }
}

$('redshift-play').addEventListener('click', () => {
  if (redshiftRunning) stopRedshift();
  else startRedshift(true);
});
$('redshift-hit').addEventListener('click', () => startRedshift(false));

function stopAll() {
  muteLayer();
  stopVault();
  stopRedshift();
  stop();
  vault?.stop(vaultSettings, settings.volume);
  vaultEvents = [];
}
$('stop').addEventListener('click', stopAll);
$('aftercurrent-stop').addEventListener('click', stopAll);
$('vault-stop').addEventListener('click', stopAll);
$('redshift-stop').addEventListener('click', stopAll);
document.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,select,button,textarea,a')) return;
  const slot = ['1','2','3','4'].indexOf(event.key);
  if (slot >= 0) audition(slot);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (running || layer || vaultRunning || vaultEvents.length || redshiftRunning || redshiftEvents.length)) stopAll();
});

function markStep(index) {
  if (index === activeStep) return;
  document.querySelectorAll('.current').forEach(node => node.classList.remove('current'));
  if (index >= 0) $('grid').querySelectorAll('[data-step="' + index + '"]').forEach(node => node.classList.add('current'));
  activeStep = index;
}

let dbPromise;
function sampleDB() {
  return dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(storageKey, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('tones');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function restoreSamples() {
  const db = await sampleDB();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction('tones');
    const cursor = transaction.objectStore('tones').openCursor();
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      if (!samples[item.key]) {
        samples[item.key] = item.value;
        cache[item.key] = null;
      }
      item.continue();
    };
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
  refresh();
}
restoreSamples().catch(() => { $('status').textContent = 'Sample storage is unavailable.'; });

const imports = [0, 0, 0, 0];
async function importTone(file, slot) {
  if (!file) return;
  const ticket = ++imports[slot];
  $('status').textContent = 'Reading ' + file.name + '…';
  try {
    if (file.size > 32 * 1024 * 1024) throw new Error('Choose an audio file under 32 MB.');
    // Decode independently so dropping a file does not start the audio transport.
    const decoder = new OfflineAudioContext(1, 1, 44100);
    const decoded = await decoder.decodeAudioData(await file.arrayBuffer());
    const length = Math.min(decoded.length, decoded.sampleRate * 8);
    const data = new Float32Array(length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
      const input = decoded.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] += input[i] / decoded.numberOfChannels;
    }
    let peak = 0;
    for (const value of data) peak = Math.max(peak, Math.abs(value));
    if (peak < .0001) throw new Error('That file has no audible mono signal.');
    for (let i = 0; i < length; i++) data[i] *= .9 / peak;
    if (ticket !== imports[slot]) return;
    const sample = {data, rate:decoded.sampleRate, name:file.name};
    samples[slot] = sample;
    tones[slot].voice = 'sample';
    cache[slot] = null;
    refresh();
    save();
    const db = await sampleDB();
    if (ticket !== imports[slot]) return;
    await new Promise((resolve, reject) => {
      const transaction = db.transaction('tones', 'readwrite');
      transaction.objectStore('tones').put(sample, slot);
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
    });
    $('status').textContent = 'Loaded into slot ' + letters[slot] + (length < decoded.length ? ' (first 8 seconds).' : '.');
  } catch (error) {
    if (ticket !== imports[slot]) return;
    $('status').textContent = !samples[slot] || tones[slot].voice !== 'sample'
      ? (error.name === 'EncodingError' ? 'This browser could not decode that audio file.' : error.message)
      : 'Slot ' + letters[slot] + ' is playable. ' + (error.message || 'Sample could not be saved.');
  }
}

$('file').addEventListener('change', event => {
  importTone(event.target.files[0], selected);
  event.target.value = '';
});
const drop = $('drop');
drop.addEventListener('dragover', event => {
  event.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', event => {
  event.preventDefault();
  drop.classList.remove('over');
  importTone(event.dataTransfer.files[0], selected);
});

const faces = [
  {tab: $('pong-tab'), panel: $('pong-panel'), hash: ''},
  {tab: $('aftercurrent-tab'), panel: $('aftercurrent-panel'), hash: '#aftercurrent'},
  {tab: $('vault-tab'), panel: $('vault-panel'), hash: '#vault'},
  {tab: $('redshift-tab'), panel: $('redshift-panel'), hash: '#redshift'}
];
let faceIndex = 0;

function showFace(index, focusTab = false, updateURL = true) {
  faceIndex = index;
  for (const [i, {tab, panel}] of faces.entries()) {
    const active = i === index;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    panel.hidden = !active;
  }
  const face = faces[index];
  if (focusTab) face.tab.focus();
  if (updateURL && location.hash !== face.hash) {
    history.replaceState(null, '', location.pathname + location.search + face.hash);
  }
}
function showLinkedFace() {
  showFace(Math.max(0, faces.findIndex(face => face.hash === location.hash)), false, false);
}
showLinkedFace();
window.addEventListener('hashchange', showLinkedFace);

for (const [i, {tab, panel}] of faces.entries()) {
  tab.addEventListener('click', () => showFace(i));
  tab.addEventListener('keydown', event => {
    const last = faces.length - 1;
    const destination = {ArrowLeft: i === 0 ? last : i - 1, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last}[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    showFace(destination, true);
  });

  let touchStart;
  const face = panel.querySelector('.swipe-face');
  face.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || !event.isPrimary || event.target.closest('button, a, input, select')) return;
    touchStart = {id: event.pointerId, x: event.clientX, y: event.clientY};
    face.setPointerCapture(event.pointerId);
  });
  face.addEventListener('pointerup', event => {
    if (event.pointerId !== touchStart?.id) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(dx) < 44 || Math.abs(dx) < 1.25 * Math.abs(dy)) return;
    showFace(Math.max(0, Math.min(faces.length - 1, i + (dx < 0 ? 1 : -1))));
  });
  face.addEventListener('pointercancel', () => { touchStart = undefined; });
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function fitCanvas(id) {
  const canvas = $(id);
  const ctx = canvas.getContext('2d');
  const display = {ctx, width: 0, height: 0};
  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2);
    display.width = canvas.clientWidth;
    display.height = canvas.clientHeight;
    canvas.width = Math.round(display.width * scale);
    canvas.height = Math.round(display.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }).observe(canvas);
  return display;
}
const pingDisplay = fitCanvas('scope');
const orbitDisplay = fitCanvas('aftercurrent-scope');
const vaultDisplay = fitCanvas('vault-scope');
const redshiftDisplay = fitCanvas('redshift-scope');
const orbitColors = ['#e5ef72', '#f7e8a3', '#d3a6fd', '#b67ce4', '#ecc6ff'];

function drawOrbit(time) {
  const {ctx, width, height} = orbitDisplay;
  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);
  const phase = layer && !reduced.matches ? time * (.36 + layerSettings.speed / 75) : 0;
  const spread = layerSettings.orbit / 100;
  const brightness = layerSettings.halo / 100;
  for (const [i, color] of orbitColors.entries()) {
    const angle = phase * (1 + i * .135) + i * 1.22;
    const x = width * (.5 + Math.cos(angle) * (.065 + spread * .22));
    const y = height * (.5 + Math.sin(angle * .7) * .14);
    const radius = Math.min(width, height) * (.035 + i * .012);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = layer ? .27 + brightness * .27 : .24;
    ctx.beginPath();
    ctx.ellipse(width / 2, height / 2, width * (.23 + i * .036), height * (.17 + i * .034), (i - 2) * .16, 0, Math.PI * 2);
    ctx.stroke();
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.4);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.globalAlpha = layer ? .60 : .26;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = layer ? .92 : .62;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius * .30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawVault(now) {
  const {ctx, width, height} = vaultDisplay;
  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#e1aa7940';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath();
    ctx.ellipse(width / 2, height * .57, width * i * .084, height * i * .061, 0, 0, TAU);
    ctx.stroke();
  }
  for (const {voice, at} of vaultEvents) {
    const age = now - at;
    if (age < 0 || age > 3.1) continue;
    const bloom = reduced.matches ? .37 : .12 + age * .18;
    ctx.globalAlpha = .78 * Math.exp(-age * 1.30);
    ctx.strokeStyle = ['#f8a064', '#f9cf96', '#d68763'][voice];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(width * [.50, .44, .57][voice], height * .57, width * bloom, height * bloom * .85, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawRedshift(now) {
  const {ctx, width, height} = redshiftDisplay;
  if (!width || !height) return;
  const recent = redshiftEvents.some(event => event.time <= now);
  const signal = $('redshift-signal');
  const label = recent ? 'TRANSMITTING' : redshiftRunning ? 'LISTENING' : 'STANDBY';
  if (signal.textContent !== label) signal.textContent = label;
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < 95; i++) {
    const x = ((i * 79 + i * i * 13) % 601) / 601 * width;
    const y = ((i * 43 + i * i * 7) % 487) / 487 * height;
    ctx.fillStyle = i % 8 ? '#c1dcff79' : '#ffc3aaad';
    const size = i % 13 === 0 ? 2 : 1;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = .47;
  ctx.strokeStyle = '#f8a185';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(width * .54, height * .52, width * .32, height * .15, -.22, 0, 2 * Math.PI);
  ctx.stroke();
  for (const {time, side} of redshiftEvents) {
    const age = now - time;
    if (age < 0) continue;
    const travel = redshiftSettings.travel / 100;
    const drift = reduced.matches ? .14 : .75 - Math.min(age, 1.25) * 1.14;
    const x = width * (.5 + side * drift * .42 * travel);
    const y = height * (.52 + side * drift * .075);
    const radius = 8 + age * 30;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, '#ffe4ca');
    halo.addColorStop(.16, '#fb8d65');
    halo.addColorStop(1, '#f0453000');
    ctx.globalAlpha = Math.exp(-age * 1.9);
    ctx.fillStyle = halo;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.globalAlpha = 1;
}

const TAU = Math.PI * 2;
let vaultPadState = -1;
function draw() {
  requestAnimationFrame(draw);
  const now = context?.currentTime ?? 0;
  vaultEvents = vaultEvents.filter(event => now - event.at < 3.1);
  redshiftEvents = redshiftEvents.filter(event => now - event.time < 2.55);
  if (faceIndex === 2) {
    const recent = vaultEvents.findLast(event => event.at <= now);
    const padState = recent && now - recent.at < .16 ? recent.voice : -1;
    if (padState !== vaultPadState) {
      drumPads.forEach((pad, i) => pad.classList.toggle('struck', i === padState));
      vaultPadState = padState;
    }
    const room = $('vault-signal');
    const detail = vaultRunning ? 'LOOPING' : recent ? 'TAIL' : 'READY';
    if (room.textContent !== detail) room.textContent = detail;
    drawVault(now);
  }
  const readySteps = playheadEvents.filter(event => event.at <= now);
  if (readySteps.length) markStep(readySteps.at(-1).step);
  playheadEvents = playheadEvents.filter(event => event.at > now);
  visualEvents = visualEvents.filter(event => now - event.at < .72);
  const active = visualEvents.filter(event => event.at <= now);
  const latest = active.reduce((last, event) => !last || event.at > last.at ? event : last, null);
  const signal = latest ? (latest.right ? 'PING / R' : 'PONG / L') : running ? 'RUNNING' : layer ? 'AFTERCURRENT' : 'READY';
  if ($('signal').textContent !== signal) $('signal').textContent = signal;
  const orbitSignal = layer ? 'IN MOTION' : 'STILL';
  if ($('layer-signal').textContent !== orbitSignal) $('layer-signal').textContent = orbitSignal;
  if (faceIndex === 3) { drawRedshift(now); return; }
  if (faceIndex === 2) return;
  if (faceIndex === 1) {
    drawOrbit(now);
    return;
  }
  const {ctx, width, height} = pingDisplay;
  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#88a69133';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = width / 2 % 22; x < width; x += 22) {
    ctx.moveTo(x, 34);
    ctx.lineTo(x, height - 34);
  }
  for (let y = height / 2; y > 32; y -= 22) {
    for (const lineY of new Set([y, height - y])) {
      ctx.moveTo(0, lineY);
      ctx.lineTo(width, lineY);
    }
  }
  ctx.stroke();
  for (const [side, color] of [[-1,'#f6ad79'],[1,'#9bf0c6']]) {
    const peak = active.filter(event => event.right === (side === 1))
      .reduce((max, event) => Math.max(max, Math.exp(-6 * (now - event.at))), 0);
    const center = width * (.5 + side * .31);
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = .40 + peak * .60;
    for (let x = 0; x <= width; x += 2) {
      const focus = Math.exp(-(((x - center) / (width * .15)) ** 2) / 2);
      const lift = 4 + 29 * peak;
      const phase = reduced.matches ? 0 : now * (side === 1 ? 28 : -26);
      const y = height / 2 + Math.sin(x * .13 + phase) * focus * lift;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (!reduced.matches) active.forEach(event => {
    const age = (now - event.at) / .72;
    ctx.globalAlpha = (1 - age) * .56;
    ctx.strokeStyle = event.right ? '#9bf0c6' : '#f6ad79';
    ctx.beginPath();
    ctx.arc(width * (.5 + event.pan * .31), height / 2, 6 + age * height * .46, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}
requestAnimationFrame(draw);
