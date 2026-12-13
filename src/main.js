// import './style.css'
import * as Tone from "tone";

class VisCanvas {
  constructor(canvasId, color, player) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.color = color;
    this.player = player;
    this.intensity = 0;
  }

  trigger() {
    this.intensity = 1.0;
  }

  // detect() {
  //   const bins = this.fft.getValue();          
  //   const lo = this.fft.getIndexOfFrequency(this.band[0]);
  //   const hi = this.fft.getIndexOfFrequency(this.band[1]);
  //   let sum = 0;
  //   for (let i = lo; i <= hi; i++) sum += bins[i];
  //   const level = sum / (hi - lo + 1);

  //   // hysteresis: must drop below threshold before it can fire again
  //   if (level > this.threshold && this.ready) {
  //     this.trigger();
  //     this.ready = false;
  //   } else if (level < this.threshold - 6) {
  //     this.ready = true;
  //   }
  // }
  
  update() {}

  draw() {
    const size = this.canvas.width;
    this.ctx.fillStyle = "black";
    this.ctx.fillRect(0, 0, size, size);

    const side = this.intensity * 150;
    const offset = (size - side) / 2;
    this.ctx.globalAlpha = this.intensity + 0.5;
    this.ctx.fillStyle = this.color;
    this.ctx.fillRect(offset, offset, side, side);
    this.ctx.globalAlpha = 1.0;
  }
}

class PulseCanvas extends VisCanvas {
  constructor(canvasId, color, player, band, threshold = -30) {
    super(canvasId, color, player);
    this.band = band;
    this.threshold = threshold;
    this.fft = new Tone.FFT(1024);
    this.fft.smoothing = 0.3;
    const nyquist = Tone.getContext().sampleRate / 2;
    this.lo = Math.round((band[0] / nyquist) * this.fft.size);
    this.hi = Math.round((band[1] / nyquist) * this.fft.size);

    player.connect(this.fft)
    this.ready = true;
  }

  update() {
    const bins = this.fft.getValue();
    let peak = -Infinity;
    for (let i = this.lo; i <= this.hi; i++) peak = Math.max(peak, bins[i]);

    if (peak > this.threshold && this.ready) {
      this.trigger();
      this.ready = false;
    } else if (peak < this.threshold - 6) {
      this.ready = true;
    }
    this.intensity *= 0.92;
  }
}

class LevelCanvas extends VisCanvas {
  constructor(canvasId, color, player, minDb = -50, maxDb = 10) {
    super(canvasId, color, player);
    this.meter = new Tone.Meter({ smoothing: 0.8 });
    player.connect(this.meter);
    this.minDb = minDb;
    this.maxDb = maxDb;
  }

  update() {
    // Get loudness and smoothly update intensity
    const db = this.meter.getValue();
    this.lastDb = db;
    const target = (db - this.minDb) / (this.maxDb - this.minDb);
    const clamped = Math.min(1, Math.max(0, target));

    const rate = clamped > this.intensity ? 0.3 : 0.08;
    this.intensity += (clamped - this.intensity) * rate;
  }
}

const base = import.meta.env.BASE_URL;   // matters later for GitHub Pages
const players = new Tone.Players({
  mix:   base + "clarity_audios/clarity.mp3",
  lead:  base + "clarity_audios/clarityleadsynth.mp3",
  drums: base + "clarity_audios/claritydrums.mp3",
  vox:   base + "clarity_audios/clarityvox.mp3",
  arp:   base + "clarity_audios/clarityarp.mp3",
  bells:  base + "clarity_audios/claritybells.mp3",
  chords: base + "clarity_audios/claritychords.mp3",
  harp:   base + "clarity_audios/clarityharp.mp3",
  trumpet:   base + "clarity_audios/claritytrumpet.mp3",
});

const startButton = document.getElementById("start");
startButton.disabled = true;
startButton.textContent = "Loading...";

async function init() {
  try {
    await Tone.loaded();

    // Only the full mix goes to the speakers
    players.player("mix").toDestination();

    // Phase 3: create the visual objects, each wired to its stem
    const visuals = [
      new LevelCanvas("lead", "crimson", players.player("lead")),
      new PulseCanvas("drum", "blueviolet", players.player("drums"), [50, 200], -60),
      new LevelCanvas("vox", "blue", players.player("vox")),
      new LevelCanvas("trumpet", "maroon", players.player("trumpet")),
      new LevelCanvas("bells", "teal", players.player("bells")),
      new LevelCanvas("arp", "darkgreen", players.player("arp")),
      new LevelCanvas("harp", "midnightblue", players.player("harp")),
      new LevelCanvas("chords", "mintcream", players.player("chords")),
    ];

    // Schedule every player to start at the beginning of the Transport
    for (const name of ["mix", "lead", "drums", "vox", "trumpet", "bells", "arp", "harp", "chords"]) {
      players.player(name).sync().start(0);
    }

  let n = 0;
  function frame() {
    for (const v of visuals) {
      v.update();
      v.draw();
    }
    if (++n % 30 === 0) console.log(visuals.map(v => [v.lastDb, v.intensity]));
    requestAnimationFrame(frame);
  }

  frame();

  startButton.disabled = false;
  startButton.textContent = "Play";
  }
  catch (err) {
    console.error(err);
    startButton.textContent = "Error: " + err.message;
  }
}

startButton.addEventListener("click", async () => {
  await Tone.start();            // unlocks the browser's audio
  Tone.getTransport().start();
});

init();