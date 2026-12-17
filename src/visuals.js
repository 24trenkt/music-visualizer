import * as Tone from "tone";

// Basic display canvas, that links to an HTML element with a player and intensity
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
  
  update() {}

  // Draw the canvas, by making a colored rectangle with size corresponding to intensity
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

  dispose() {}
}

// A FFT based VisCanvas that fires pulses for sharp attack instruments (drums)
export class PulseCanvas extends VisCanvas {
  constructor(canvasId, color, player, band, threshold = -30) {
    super(canvasId, color, player);
    this.band = band;
    this.threshold = threshold;
    this.fft = new Tone.FFT(1024);
    // Smothing to make the animation of the square look less jittery
    this.fft.smoothing = 0.3;
    const nyquist = Tone.getContext().sampleRate / 2;
    this.lo = Math.round((band[0] / nyquist) * this.fft.size);
    this.hi = Math.round((band[1] / nyquist) * this.fft.size);

    player.connect(this.fft)
    this.ready = true;
  }

  // Live analysis with the FFT to get the volume per frequency range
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

  dispose() {
    this.fft.dispose();
  }
}

// A simpler volume (dB) based VisCanvas for more drawn out parts
export class LevelCanvas extends VisCanvas {
  constructor(canvasId, color, player, minDb = -50, maxDb = -10) {
    super(canvasId, color, player);
    // simple dB meter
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

  dispose() {
    this.meter.dispose();
  }
}

// a VisCanvas designed to show the frequency spectrum of the whole song using the FFT
export class SpectrumCanvas extends VisCanvas {
  constructor(canvasId, color, player, bars = 32, minDb = -90, maxDb = -20) {
    super(canvasId, color, player);
    this.fft = new Tone.FFT(2048);
    this.fft.smoothing = 0.8;
    player.connect(this.fft);
    this.minDb = minDb;
    this.maxDb = maxDb;
    this.levels = new Array(bars).fill(0);

    const nyquist = Tone.getContext().sampleRate / 2;
    const fMin = 30, fMax = 16000;
    this.edges = [];
    for (let i = 0; i <= bars; i++) {
      const f = fMin * Math.pow(fMax / fMin, i / bars);
      this.edges.push(Math.min(this.fft.size - 1, Math.round((f / nyquist) * this.fft.size)));
    }
  }

  // For each frequency bin, find the energy level and update the intensity
  update() {
    const bins = this.fft.getValue();
    for (let i = 0; i < this.levels.length; i++) {
      const lo = this.edges[i];
      const hi = Math.max(this.edges[i + 1], lo + 1);   
      let peak = -Infinity;
      for (let j = lo; j < hi; j++) peak = Math.max(peak, bins[j]);

      const norm = Math.min(1, Math.max(0, (peak - this.minDb) / (this.maxDb - this.minDb)));
      const rate = norm > this.levels[i] ? 0.5 : 0.15;  
      this.levels[i] += (norm - this.levels[i]) * rate;
    }
  }

  // Draw a rectangle with height corresponding to intensity at each frequency bin.
  draw() {
    const w = this.canvas.width, h = this.canvas.height;
    this.ctx.fillStyle = "black";
    this.ctx.fillRect(0, 0, w, h);
    this.ctx.fillStyle = this.color;

    const barW = w / this.levels.length;
    for (let i = 0; i < this.levels.length; i++) {
      const barH = this.levels[i] * h;
      this.ctx.fillRect(i * barW + 1, h - barH, barW - 2, barH);
    }
  }

  dispose() {
    this.fft.dispose();
  }
}

// DEPRECATED: This was a class to show the waveform but I don't like how it looked
// class WaveformCanvas extends VisCanvas {
//   constructor(canvasId, color, player) {
//     super(canvasId, color, player);
//     this.waveform = new Tone.Waveform(1024);
//     player.connect(this.waveform);
//     this.samples = new Float32Array(1024);
//   }

//   update() {
//     this.samples = this.waveform.getValue();
//   }

//   draw() {
//     const w = this.canvas.width, h = this.canvas.height;
//     this.ctx.fillStyle = "black";
//     this.ctx.fillRect(0, 0, w, h);

//     this.ctx.beginPath();
//     this.ctx.strokeStyle = this.color;
//     this.ctx.lineWidth = 2;

//     const n = this.samples.length;
//     const trigger = false;
//     for (let i = 0; i < n; i++) {
//       const x = (i / (n - 1)) * w;
//       const y = h / 2 - this.samples[i] * 3 * (h / 2);
//       if (i === 0) this.ctx.moveTo(x, y);
//       else this.ctx.lineTo(x, y);
//     }
//     this.ctx.stroke();
//   }
// }