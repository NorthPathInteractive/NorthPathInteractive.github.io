import createSpeechEngine from "https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/espeak-ng.js";

self.onmessage = async ({ data: { passage, rate } }) => {
  const output = "/reading.wav";
  try {
    const engine = await createSpeechEngine({
      arguments: ["-v", "en-us", "-s", String(Math.round(rate * 175)), "-w", output, "-f", "/reading.txt"],
      preRun: [module => module.FS.writeFile("/reading.txt", passage)],
    });
    const wav = engine.FS.readFile(output);
    if (wav.byteLength <= 44) throw new Error("Empty speech audio.");
    self.postMessage(wav.buffer, [wav.buffer]);
  } catch {
    self.postMessage(null);
  }
};
