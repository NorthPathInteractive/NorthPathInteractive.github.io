const TAU = Math.PI * 2;
export const drumPatterns = {
  'Slow collapse': [[0, 7, 10], [4, 12], [14]],
  'Falling masonry': [[0, 6, 8, 11], [4, 12, 15], [3, 10, 14]],
  'Deep impact': [[0, 9], [12], [6, 15]]
};

function noiseGenerator(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

export function drumHit(context, voice) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.floor(rate * .95), rate);
  const out = buffer.getChannelData(0);
  const noise = noiseGenerator(1559 + voice * 103);
  let phase = 0, smoothed = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const raw = noise();
    smoothed += .20 * (raw - smoothed);
    const crack = raw - smoothed;
    let sample;
    if (voice === 0) {
      phase += TAU * (48 + 96 * Math.exp(-40 * t)) / rate;
      sample = Math.sin(phase) * .89 * Math.exp(-8 * t) + crack * .15 * Math.exp(-86 * t);
    } else if (voice === 1) {
      sample = crack * .65 * Math.exp(-17 * t) + smoothed * .34 * Math.exp(-12 * t);
      sample += (Math.sin(TAU * 179 * t) + .43 * Math.sin(TAU * 312 * t)) * .31 * Math.exp(-23 * t);
    } else {
      phase += TAU * (75 + 88 * Math.exp(-24 * t)) / rate;
      sample = (Math.sin(phase) + .38 * Math.sin(phase * 1.62)) * .58 * Math.exp(-6.8 * t);
      sample += crack * .19 * Math.exp(-41 * t);
    }
    out[i] = Math.tanh(sample) * Math.min(1, t / .0015, (out.length - 1 - i) / (rate * .019));
  }
  return buffer;
}

export function vaultImpulse(context, seconds) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.floor(rate * seconds), rate);
  const reflections = [[.021, .041, .067, .103, .162, .223], [.030, .053, .082, .126, .189, .259]];
  for (const [channel, taps] of reflections.entries()) {
    const out = buffer.getChannelData(channel);
    const noise = noiseGenerator(4177 + channel * 5023);
    let damp = 0;
    const start = Math.round(rate * .028);
    for (let i = start; i < out.length; i++) {
      const t = i / rate;
      const raw = noise();
      damp += (.16 * Math.exp(-t / 1.4) + .024) * (raw - damp);
      const bloom = 1 - Math.exp(-(t - .028) * 15);
      const tail = Math.exp(-6.4 * t / seconds) * Math.min(1, (out.length - 1 - i) / (rate * .22));
      out[i] = (damp * .92 + raw * .10 * Math.exp(-2 * t)) * bloom * tail;
    }
    for (const [index, tap] of taps.entries()) {
      const position = Math.round(tap * rate);
      out[position] += (.32 - index * .036) * (index % 2 ? -1 : 1);
    }
  }
  return buffer;
}

export class Vault {
  constructor(context, destination) {
    this.context = context;
    this.destination = destination;
    this.buffers = [0, 1, 2].map(voice => drumHit(context, voice));
    this.rooms = [vaultImpulse(context, 2.1), vaultImpulse(context, 8.2)];
    this.open();
  }

  open() {
    const ctx = this.context;
    this.sources = new Set();
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.level = ctx.createGain();
    this.level.gain.value = 0;
    this.output.connect(this.level).connect(this.destination);

    this.dry = ctx.createGain();
    this.input.connect(this.dry).connect(this.output);
    this.predelay = ctx.createDelay(.25);
    const lowCut = ctx.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = 86;
    this.air = ctx.createBiquadFilter();
    this.air.type = 'lowpass';
    this.input.connect(lowCut).connect(this.predelay).connect(this.air);
    this.wet = this.rooms.map(impulse => {
      const room = ctx.createConvolver();
      room.buffer = impulse;
      const gain = ctx.createGain();
      this.air.connect(room).connect(gain).connect(this.output);
      return gain;
    });
  }

  apply(sound, master, immediate = false) {
    const now = this.context.currentTime;
    const set = (param, value) => {
      if (immediate) param.setValueAtTime(value, now);
      else param.setTargetAtTime(value, now, .045);
    };
    const mass = sound.room / 100;
    const size = sound.size / 100;
    set(this.level.gain, sound.level / 100 * master / 100 * .67);
    set(this.dry.gain, .95 - mass * .48);
    set(this.wet[0].gain, mass * (1 - size) * 2.5);
    set(this.wet[1].gain, mass * size * 3.4);
    set(this.predelay.delayTime, sound.predelay / 1000);
    set(this.air.frequency, 640 * 2 ** (sound.air / 21));
  }

  hit(voice, time, strength = 1) {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const position = ctx.createStereoPanner();
    const sources = this.sources;
    source.buffer = this.buffers[voice];
    gain.gain.value = strength;
    position.pan.value = [0, -.13, .20][voice];
    source.connect(gain).connect(position).connect(this.input);
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      gain.disconnect();
      position.disconnect();
    };
    source.start(time);
  }

  stop(sound, master) {
    const now = this.context.currentTime;
    const {level, input, output, sources} = this;
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(0, now, .016);
    for (const source of sources) source.stop(now + .05);
    setTimeout(() => {
      input.disconnect();
      output.disconnect();
      level.disconnect();
    }, 85);
    this.open();
    this.apply(sound, master, true);
  }
}
