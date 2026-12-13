const TAU = 2 * Math.PI;
const beacon = new Map([[0, 0], [5, 7], [10, 12], [14, 19]]);
const answers = [12, 19, 14, 7];

export function redshiftCue(step, mode, pongSteps, drumSteps) {
  if (mode !== 'answer' || (!pongSteps && !drumSteps)) {
    return beacon.has(step) ? {interval: beacon.get(step), offset: 0} : null;
  }
  const drum = drumSteps?.some(hits => hits.includes(step));
  const ping = pongSteps?.some(hits => hits.has(step));
  if ((!drum && !ping) || step % 2 !== 0) return null;
  return {interval: answers[Math.floor(step / 4)] - (drum && !ping ? 12 : 0), offset: .075};
}

export function renderTransmission(context, frequency) {
  const rate = context.sampleRate;
  const seconds = .94;
  const buffer = context.createBuffer(1, Math.round(rate * seconds), rate);
  const out = buffer.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const drift = (32 * Math.exp(-t * 15) + 3.7 * Math.sin(TAU * t * 4.6)) / 1200;
    phase += TAU * frequency * 2 ** drift / rate;
    const sideband = .40 * Math.exp(-t * 3.7) * Math.sin(phase * 1.503);
    const carrier = Math.sin(phase + sideband);
    const radio = Math.sin(phase * 2.003 + .40 * Math.sin(phase * .503)) * .25;
    const air = Math.sin(phase * 3.017) * .12 * Math.exp(-t * 5.5);
    const attack = Math.min(1, t / .11) ** 2;
    const release = Math.exp(-Math.max(0, t - .10) * 3.4) * Math.min(1, (out.length - 1 - i) / (rate * .055));
    const flutter = .89 + .11 * Math.sin(TAU * (11 * t + t * t));
    out[i] = (carrier * .51 + radio + air) * attack * release * flutter;
  }
  return buffer;
}

export class Redshift {
  constructor(context, destination) {
    this.context = context;
    this.buffers = new Map();
    this.sources = new Set();
    this.output = context.createGain();
    this.output.gain.value = 0;
    this.level = context.createGain();
    this.output.connect(this.level).connect(destination);
    this.filter = context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = .48;
    this.filter.connect(this.output);
    this.echo = context.createGain();
    const damp = context.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1850;
    this.echo.connect(damp).connect(this.output);
  }

  apply(sound, master) {
    const now = this.context.currentTime;
    this.level.gain.setTargetAtTime(sound.level * master / 10000 * .63, now, .05);
    this.filter.frequency.setTargetAtTime(760 * 2 ** (sound.color / 25), now, .06);
    this.echo.gain.setTargetAtTime(sound.trail / 100, now, .06);
  }

  fire(root, interval, time, step, sound, master) {
    this.apply(sound, master);
    this.output.gain.setTargetAtTime(1, this.context.currentTime, .025);
    const frequency = root * 2 ** (1 + interval / 12);
    if (!this.buffers.has(frequency)) {
      if (this.buffers.size >= 32) this.buffers.delete(this.buffers.keys().next().value);
      this.buffers.set(frequency, renderTransmission(this.context, frequency));
    }
    const side = Math.floor(step / 4) % 2 === 0 ? 1 : -1;
    const width = sound.travel / 100;
    this.voice(frequency, time, side * width * .8, -side * width * .62, 1, this.filter);
    const taps = [[.19, -.87, .43], [.37, .90, .29], [.64, -.73, .19], [1.03, .55, .13], [1.54, -.38, .08]];
    for (const [delay, pan, gain] of taps) {
      this.voice(frequency, time + delay, side * pan * width, side * pan * width * .65, gain, this.echo, 1.006);
    }
  }

  voice(frequency, time, from, to, amount, destination, speed = 1) {
    const source = this.context.createBufferSource();
    const position = this.context.createStereoPanner();
    const level = this.context.createGain();
    source.buffer = this.buffers.get(frequency);
    source.playbackRate.value = speed;
    position.pan.setValueAtTime(from, time);
    position.pan.linearRampToValueAtTime(to, time + .80);
    level.gain.value = amount;
    source.connect(position).connect(level).connect(destination);
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      source.disconnect();
      position.disconnect();
      level.disconnect();
    };
    source.start(time);
  }

  stop() {
    const now = this.context.currentTime;
    this.output.gain.setTargetAtTime(0, now, .009);
    for (const source of this.sources) source.stop(now + .04);
  }
}
