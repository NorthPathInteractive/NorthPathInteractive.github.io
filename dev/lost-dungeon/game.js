const rooms = {
  wake: { north: "cistern", west: "chain", east: "hall" },
  cistern: { east: "gate", south: "wake" },
  chain: { south: "vault", east: "wake" },
  hall: { north: "gate", west: "wake" },
  vault: { north: "chain" },
  gate: { west: "cistern", south: "hall" },
};

const keys = {
  ArrowUp: "north", ArrowLeft: "west", ArrowDown: "south", ArrowRight: "east",
  l: "look", i: "listen",
};

const status = document.querySelector("#status");
let room = "wake";
let context, audio, clips, activeSource;
let loading = false;
let introducing = false;

async function readAsset(path, format) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Could not load " + path);
  return response[format]();
}

function play(clip, through = clip) {
  const [start] = clips[clip];
  const [lastStart, lastDuration] = clips[through];
  activeSource?.stop();
  const source = context.createBufferSource();
  source.buffer = audio;
  source.connect(context.destination);
  activeSource = source;
  source.onended = () => {
    source.disconnect();
    if (activeSource === source) {
      activeSource = null;
      introducing = false;
    }
  };
  source.start(0, start, lastStart + lastDuration - start);
}

async function command(action) {
  if (loading || introducing) {
    if (context?.state !== "running") context?.resume().catch(() => {});
    return;
  }

  if (!audio) {
    loading = true;
    status.textContent = "Loading narration.";
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      const [, track, timings] = await Promise.all([
        context.resume(),
        readAsset("narration.mp3", "arrayBuffer"),
        readAsset("clips.json", "json"),
      ]);
      clips = timings;
      audio = await context.decodeAudioData(track);
      introducing = true;
      play("opening", "controls");
      status.textContent = "";
    } catch {
      audio = null;
      introducing = false;
      status.textContent = "Narration could not start. Activate any command to retry.";
    } finally {
      loading = false;
    }
    return;
  }

  try {
    if (context.state !== "running") await context.resume();
    if (action === "look" || action === "listen") {
      play(room + "_" + action);
      return;
    }
    const destination = rooms[room][action];
    if (destination) {
      play(destination + "_enter");
      room = destination;
    } else {
      play("blocked");
    }
  } catch {
    status.textContent = "Audio was interrupted. Try your command again.";
  }
}

document.querySelectorAll("[data-command]").forEach(button => {
  button.addEventListener("click", () => command(button.dataset.command));
});

document.addEventListener("keydown", event => {
  const action = keys[event.key] || keys[event.key.toLowerCase()];
  if (!action || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (!event.repeat) command(action);
});
