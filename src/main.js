// import './style.css'
import * as Tone from "tone";
import {PulseCanvas, LevelCanvas, SpectrumCanvas} from './visuals.js';

const base = import.meta.env.BASE_URL; // Get data starting at base url

// For each song (and the spoken intro), establish the different parts, which stem they are associated to,
// and which canvas to animate them on. Then create the canvas objects.
const songs = {
  clarity: {
    title: "Clarity",
    files: {
      mix: base + "clarity_audios/clarity.mp3",
      lead: base + "clarity_audios/clarityleadsynth.mp3",
      drums: base + "clarity_audios/claritydrums.mp3",
      vox: base + "clarity_audios/clarityvox.mp3",
      arp: base + "clarity_audios/clarityarp.mp3",
      bells: base + "clarity_audios/claritybells.mp3",
      chords: base + "clarity_audios/claritychords.mp3",
      harp: base + "clarity_audios/clarityharp.mp3",
      trumpet: base + "clarity_audios/claritytrumpet.mp3",
    },
    labels: { c1: "Lead Synth", c2: "Arpeggiator", c3: "Drums", c4: "Vocals",
      c5: "Harp", c6: "Chords (Sculpture)", c7: "Bells", c8: "Trumpet" },
    make_visuals: (p) => [
      new LevelCanvas("c1", "crimson", p.player("lead"), -50, -20),
      new PulseCanvas("c3", "blueviolet", p.player("drums"), [50, 200], -60),
      new LevelCanvas("c4", "blue", p.player("vox")),
      new LevelCanvas("c8", "maroon", p.player("trumpet")),
      new LevelCanvas("c7", "teal", p.player("bells"), -60, -25),
      new LevelCanvas("c2", "darkgreen", p.player("arp"), -50, -20),
      new LevelCanvas("c5", "midnightblue", p.player("harp"), -50, -16),
      new LevelCanvas("c6", "mintcream", p.player("chords"), -35, -12),
      new SpectrumCanvas("spectrum", "gold", p.player("mix")),
    ],
  },
  idiots: {
    title: "People Are Idiots",
    files: {
      mix: base + "idiot_audios/people_are_idiots_finalmix.mp3",
      vox: base + "idiot_audios/people_are_idiotsvox.mp3",
      chords: base + "idiot_audios/people_are_idiotschords.mp3",
      kick: base + "idiot_audios/people_are_idiotskick.mp3",
      snare: base + "idiot_audios/people_are_idiotssnare.mp3",
      bass: base + "idiot_audios/people_are_idiotsbass.mp3",
      guitar: base + "idiot_audios/people_are_idiotsguitar.mp3",
      sticks: base + "idiot_audios/people_are_idiotssticks.mp3",
      cymbal: base + "idiot_audios/people_are_idiotscymbal.mp3",
    },
    labels: { c1: "Vocals", c2: "Chords", c3: "Kick", c4: "Snare",
      c5: "Bass", c6: "Guitar", c7: "Sticks", c8: "Cymbal" },
    make_visuals: (p) => [
      new LevelCanvas("c1", "crimson", p.player("vox"), -35, -10),
      new LevelCanvas("c2", "darkgreen", p.player("chords"), -30, -5),
      new PulseCanvas("c3", "blueviolet", p.player("kick"), [100, 250], -35),
      new PulseCanvas("c4", "blue", p.player("snare"), [150, 300]),
      new LevelCanvas("c5", "midnightblue", p.player("bass"), -40, -10),
      new LevelCanvas("c6", "mintcream", p.player("guitar"), -30, -5),
      new PulseCanvas("c7", "teal", p.player("sticks"), [200, 350], -90),
      new PulseCanvas("c8", "maroon", p.player("cymbal"), [250, 400], -60),
      new SpectrumCanvas("spectrum", "gold", p.player("mix")),
    ],
  },
  intro: {
    title: "Intro",
    files: {
      i1: base + "intro.mp3",
      i2: base + "intro.mp3",
      i3: base + "intro.mp3",
      i4: base + "intro.mp3",
      i5: base + "intro.mp3",
      i6: base + "intro.mp3",
      i7: base + "intro.mp3",
      i8: base + "intro.mp3",
      mix: base + "intro.mp3",
    },
    labels: { c1: "Intro", c2: "Intro", c3: "Intro", c4: "Intro",
      c5: "Intro", c6: "Intro", c7: "Intro", c8: "Intro" },
    make_visuals: (p) => [
      new LevelCanvas("c1", "crimson", p.player("i1"), -30, -8),
      new LevelCanvas("c2", "darkgreen", p.player("i2"), -30, -8),
      new LevelCanvas("c3", "blueviolet", p.player("i3"), -30, -8),
      new LevelCanvas("c4", "blue", p.player("i4"), -30, -8),
      new LevelCanvas("c5", "midnightblue", p.player("i5"), -30, -8),
      new LevelCanvas("c6", "mintcream", p.player("i6"), -30, -8),
      new LevelCanvas("c7", "teal", p.player("i7"), -30, -8),
      new LevelCanvas("c8", "maroon", p.player("i8"), -30, -8),
      new SpectrumCanvas("spectrum", "gold", p.player("mix")),
    ],
  },
}

// Code for switching between songs:
const startButton = document.getElementById("start");
let current = null;
let loadId = 0;

// Change the label of each canvas to match the selected song
function applyLabels(song) {
  for (const [id, text] of Object.entries(song.labels)) {
    document.getElementById(id + "-label").textContent = text;
  }
}

// Load a new song when chosen
async function loadSong(song) {
  const myLoad = ++loadId;
  unloadSong(); // unload the current song
  document.getElementById("title").textContent = song.title
  startButton.disabled = true;
  startButton.textContent = "Loading...";

  try {
    const players = new Tone.Players(song.files);
    await Tone.loaded();

    // if user picks a different song midway
    if (myLoad !== loadId) {         
      players.dispose();
      return;
    }

    players.player("mix").toDestination();
    const visuals = song.make_visuals(players);
    for (const name of Object.keys(song.files)) {
      players.player(name).sync().start(0);
    }

    // current player state
    const state = {
      players,
      visuals,
      duration: players.player("mix").buffer.duration,
      rafId: null,
    };
    current = state;
    applyLabels(song);

    // draws the canvas on each frame
    function frame() {
      for (const v of visuals) {
        v.update();
        v.draw();
      }
      state.rafId = requestAnimationFrame(frame); 
    }
    frame();

    startButton.disabled = false;
    startButton.textContent = "Play";
  } catch (err) {
    console.error(err);
    startButton.textContent = "Error: " + err.message;
  }
}

// Stop the mix from being played, and halt each individual player + the associated animations
function unloadSong() {
  if (!current) return;
  const t = Tone.getTransport();
  t.stop();
  t.cancel();
  cancelAnimationFrame(current.rafId);
  current.visuals.forEach(v => v.dispose());
  current.players.dispose();
  current = null;
}

// Start the currently loaded song
startButton.addEventListener("click", async () => {
  await Tone.start();
  Tone.getTransport().start();
});

for (const btn of document.querySelectorAll(".tab")) {
  btn.addEventListener("click", () => loadSong(songs[btn.dataset.song]));
}

// Load the intro to start
loadSong(songs.intro);