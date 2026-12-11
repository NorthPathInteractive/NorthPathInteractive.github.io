const TAU = 2 * Math.PI;

const voices = {
  sine: [[1, 1, 0]],
  glass: [[1, .72, 0], [2.01, .22, 5], [3.96, .13, 11], [5.41, .06, 19]],
  hollow: [[1, .78, 0], [3, .24, 0], [5, .14, 1], [7, .08, 2]],
  sub: [[.5, .92, 0], [1, .15, 4], [1.5, .07, 7]],
  chime: [[1, .49, 1], [1.48, .31, 3], [2.09, .25, 7], [3.26, .14, 11], [5.43, .11, 20]]
};

export function renderTone(context, tone, sample) {
  const rate = context.sampleRate;
  const base = 2 ** (tone.pitch / 12);
  const length = Math.max(1, Math.round(tone.decay * rate / 1000));
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const overdrive = tone.drive / 24;
  const color = 1 - Math.exp(-TAU * Math.min(tone.color, rate * .45) / rate);
  const partials = voices[tone.voice] ?? voices.sine;
  let phase = 0, cursor = 0, filtered = 0;
  for (let i = 0; i < length; i++) {
    const time = i / rate;
    const ratio = base * 2 ** (Math.sin(TAU * tone.rate * time) * tone.depth / 1200);
    let raw = 0;
    if (tone.voice === 'sample' && sample) {
      const index = Math.floor(cursor);
      const fraction = cursor - index;
      if (index < sample.data.length) {
        raw = sample.data[index] * (1 - fraction) + (sample.data[index + 1] ?? 0) * fraction;
      }
      cursor += ratio * sample.rate / rate;
    } else {
      const hz = 440 * ratio;
      for (const [multiple, gain, damping] of partials) {
        if (hz * multiple < rate * .45) {
          raw += Math.sin(phase * multiple) * gain * Math.exp(-damping * time);
        }
      }
      phase += TAU * hz / rate;
    }
    if (overdrive) raw = Math.tanh(raw * (1 + overdrive)) / Math.tanh(1 + overdrive);
    filtered += color * (raw - filtered);
    const attack = Math.min(1, i / (rate * .006));
    const release = Math.min(1, (length - 1 - i) / (rate * .018));
    const envelope = Math.exp(-2.9 * i / length);
    data[i] = filtered * attack * release * envelope * .78;
  }
  return buffer;
}

function roomImpulse(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.round(rate * 1.8), rate);
  let seed = 2879;
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = Math.round(rate * .026); i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 2147483648 - 1) * (1 - i / data.length) ** 4;
    }
  }
  return buffer;
}

export class PongAudio {
  constructor(context) {
    this.context = context;
    this.compressor = context.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.ratio.value = 10;
    this.compressor.connect(context.destination);
    this.roomIR = roomImpulse(context);
    this.createBus();
  }

  createBus() {
    const ctx = this.context;
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.input.connect(this.output);
    this.output.connect(this.master).connect(this.compressor);

    const room = ctx.createConvolver();
    room.buffer = this.roomIR;
    this.room = ctx.createGain();
    this.room.gain.value = 0;
    this.input.connect(room).connect(this.room).connect(this.output);

    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    this.input.connect(splitter);
    this.delay = [ctx.createDelay(2), ctx.createDelay(2)];
    this.feedback = [ctx.createGain(), ctx.createGain()];
    this.delay.forEach((delay, channel) => {
      const opposite = 1 - channel;
      const lowpass = ctx.createBiquadFilter();
      lowpass.frequency.value = 3700;
      this.feedback[channel].gain.value = 0;
      splitter.connect(delay, channel);
      delay.connect(lowpass);
      lowpass.connect(merger, 0, opposite);
      lowpass.connect(this.feedback[channel]).connect(this.delay[opposite]);
    });
    this.echo = ctx.createGain();
    this.echo.gain.value = 0;
    merger.connect(this.echo).connect(this.output);
    this.sources = new Set();
  }

  apply(settings, immediate = false) {
    const now = this.context.currentTime;
    const set = (parameter, value) => {
      if (immediate) parameter.setValueAtTime(value, now);
      else parameter.setTargetAtTime(value, now, .035);
    };
    set(this.master.gain, settings.volume / 100 * .66);
    set(this.room.gain, settings.room / 100 * .8);
    set(this.echo.gain, settings.echo / 100 * .7);
    this.delay.forEach(delay => set(delay.delayTime, settings.echoTime / 1000));
    this.feedback.forEach(feedback => set(feedback.gain, settings.feedback / 100));
  }

  pair(buffer, at, settings, level) {
    const width = settings.width / 100;
    const gap = settings.gap / 1000;
    this.hit(buffer, at, width, level);
    this.hit(buffer, at + gap, -width, level);
    return at + gap;
  }

  hit(buffer, at, pan, level) {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    const panner = ctx.createStereoPanner();
    const gain = ctx.createGain();
    source.buffer = buffer;
    panner.pan.value = pan;
    gain.gain.value = level;
    const sources = this.sources;
    sources.add(source);
    source.connect(gain).connect(panner).connect(this.input);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    source.start(at);
  }

  stop(settings) {
    const now = this.context.currentTime;
    const {input, output, master, sources, feedback} = this;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0, now, .005);
    for (const source of sources) source.stop(now + .025);
    setTimeout(() => {
      feedback.forEach(node => node.disconnect());
      input.disconnect();
      output.disconnect();
      master.disconnect();
    }, 45);
    this.createBus();
    this.apply(settings, true);
  }
}
