// Ratios keep the low wash harmonically related while letting the upper voices beat slowly.
const voices = [
  {ratio: 1, type: 'sine', pan: -.17, drift: .40, rate: .037, phase: .14, gain: .26},
  {ratio: 2.001, type: 'triangle', pan: -.34, drift: .54, rate: .083, phase: .57, gain: .15},
  {ratio: 2.997, type: 'sine', pan: .34, drift: .54, rate: .069, phase: .25, gain: .13},
  {ratio: 4.014, type: 'sine', pan: -.26, drift: .66, rate: .117, phase: .40, gain: .055},
  {ratio: 6.013, type: 'sine', pan: .28, drift: .66, rate: .097, phase: .82, gain: .034}
];

function orbitWave(context, phase) {
  const radians = phase * 2 * Math.PI;
  return context.createPeriodicWave(
    new Float32Array([0, Math.sin(radians)]),
    new Float32Array([0, Math.cos(radians)])
  );
}

export class Aftercurrent {
  constructor(context, destination, settings, masterLevel) {
    this.context = context;
    this.oscillators = [];
    this.motion = [];
    const start = context.currentTime;
    this.level = context.createGain();
    this.level.gain.value = 0;
    this.release = context.createGain();
    this.release.connect(destination);
    this.level.connect(this.release);
    this.timbre = context.createBiquadFilter();
    this.timbre.type = 'lowpass';
    this.timbre.Q.value = .45;
    this.timbre.connect(this.level);

    // Different delay times and modulation rates spread the halo without repeating the ping.
    this.halo = context.createGain();
    this.halo.connect(this.level);
    for (const [pan, seconds, rate] of [[-.86, .046, .29], [.86, .071, .38], [-.60, .151, .16], [.64, .243, .21]]) {
      const delay = context.createDelay(.3);
      delay.delayTime.value = seconds;
      const depth = context.createGain();
      depth.gain.value = .004;
      const movement = this.oscillator('sine', rate);
      movement.connect(depth).connect(delay.delayTime);
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1300;
      filter.Q.value = .35;
      const reflection = context.createGain();
      reflection.gain.value = seconds < .1 ? .64 : .35;
      delay.connect(filter).connect(panner).connect(reflection).connect(this.halo);
      this.timbre.connect(delay);
    }

    this.tones = voices.map(voice => {
      const source = this.oscillator(voice.type, settings.root * voice.ratio);
      const envelope = context.createGain();
      envelope.gain.value = voice.gain * .59;
      const pulse = this.oscillator('sine', .021 + voice.rate * .33);
      pulse.setPeriodicWave(orbitWave(context, voice.phase * 1.7));
      const breath = context.createGain();
      breath.gain.value = voice.gain * .37;
      pulse.connect(breath).connect(envelope.gain);

      const panner = context.createStereoPanner();
      const travel = context.createGain();
      const orbit = this.oscillator('sine', voice.rate);
      orbit.setPeriodicWave(orbitWave(context, voice.phase));
      orbit.connect(travel).connect(panner.pan);
      const pitchDrift = context.createGain();
      pitchDrift.gain.value = voice.ratio > 1 ? 6 : 1.7;
      pulse.connect(pitchDrift).connect(source.detune);
      this.motion.push({voice, travel, orbit, panner});
      source.connect(envelope).connect(panner).connect(this.timbre);
      return {source, ratio: voice.ratio};
    });
    this.apply(settings, masterLevel);
    for (const oscillator of this.oscillators) oscillator.start(start);
  }

  oscillator(type, frequency) {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    this.oscillators.push(oscillator);
    return oscillator;
  }

  apply(settings, masterLevel) {
    const now = this.context.currentTime;
    const set = (parameter, value, glide = .14) => parameter.setTargetAtTime(value, now, glide);
    const width = settings.orbit / 100;
    const pace = settings.speed / 100;
    set(this.level.gain, settings.mix / 100 * masterLevel / 100 * .53, .36);
    set(this.timbre.frequency, 440 * 2 ** (settings.color / 27));
    set(this.halo.gain, settings.halo / 100 * .38);
    for (const {source, ratio} of this.tones) set(source.frequency, settings.root * ratio, .28);
    for (const {voice, travel, orbit, panner} of this.motion) {
      set(travel.gain, voice.drift * width);
      set(panner.pan, voice.pan * width);
      set(orbit.frequency, voice.rate * (.4 + pace * 4.2));
    }
  }

  stop() {
    const now = this.context.currentTime;
    this.release.gain.setTargetAtTime(0, now, .09);
    for (const oscillator of this.oscillators) oscillator.stop(now + .48);
    const last = this.oscillators.at(-1);
    last.onended = () => this.release.disconnect();
  }
}
