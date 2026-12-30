/* Sound: calm space ambience under the whole site, and effects for the planet and its rocks.

   Tone.js (MIT) plays and mixes everything, and makes the ambience as it goes, so it never repeats. The recordings are
   CC0: rocks, lasers, force field, engines and computer by Kenney, whoosh and bell from OpenGameArt authors, all
   from the npm package game-sound-effects.

   Browsers only allow sound after a click or a key press, so it starts with the first one. The button at the
   bottom of the screen turns it off, and the choice is remembered. Visitors who ask for reduced motion start without it.

   js/ball.js calls window.siteSound. All of it does nothing while the sound is off or not yet loaded. */
(() => {
  "use strict";

  const LEVEL = 0.9; // everything
  const AMBIENCE = 0.35; // the ambience in it
  const EFFECTS = 0.85; // the planet and its rocks in it
  const LASER = 1; // the opening's laser among the effects

  const CDN = "https://cdn.jsdelivr.net/npm/";
  const TONE = [`${CDN}tone@15.1.22/build/Tone.js`, "sha384-NWoslxaf/3dYwQk+uGziDYJFdsjBpVlU1WpFRexuDFcIk/5PJpCbpVXia2Uikeix"];
  const PACK = `${CDN}game-sound-effects@0.2.6/public/sounds/`;
  const FILES = {
    rock0: ["impact-sounds/impactMining_000", "ia85vG9+d/h3yaM9z3XpYQeJgyWKg3AW4gL+D9Qnco5esG0iK6YuiPZnmbuB33XU"],
    rock1: ["impact-sounds/impactMining_001", "uaCecEkoeuHeVD83/XbZ/hqdw75kEv4woVuyYQSQeaAzU/NYGGyiaqM3/BVNwZWp"],
    rock2: ["impact-sounds/impactMining_002", "iqTkjEIcp/HDFhSlZV0m/brX5jXYu93j8aZDHUI2Ij4dGjiA3O2gujirRFmq7JHK"],
    rock3: ["impact-sounds/impactMining_003", "WElB9WW6ByNgRgMa4LVkpwX+AKEuXkKIgYs6HSAD8/XNGXGKCqlMYleXn/7q2G6c"],
    rock4: ["impact-sounds/impactMining_004", "M7KLRNefJ/rvlZOIIW+XrIFZYYrPvYVh/AW9DDOD263XZrfl5tzR32PIF8sdGGtt"],
    zap: ["sci-fi-sounds/laserSmall_002", "ZOudqSE+nzxKyQ1PLop3O4Gix7XXnHngCgIr34+/bGFw3lo5TLOM1EY+pJ+AS873"],
    energy: ["sci-fi-sounds/laserLarge_002", "xloh70REc/XuU8KK8h8yMdqcIEZy3xtGfmxCQtGpSlC5lpyjkJT3BtYS6l84pV6M"],
    field: ["sci-fi-sounds/forceField_002", "XWzkoXa3Md85nB2SNOL5G7uSkNzA18UTC0zvMrOOrqB6RUokrx5+/bbkc0s2whPF"],
    beam: ["sci-fi-sounds/engineCircular_002", "I6B9NNJSloMdVGqs/w5zBV9r4VnW4C0jcRDOC0URJn2y8VthBcZWy1NNHDR5rzsP"],
    ship: ["sci-fi-sounds/spaceEngineLow_003", "JoH3GqNAB0laOjrT75l+3OqqjiyMMQadxjE6oQdrcDq39qKovH7agl8jLys/yHd/"],
    chatter: ["sci-fi-sounds/computerNoise_000", "8k2oYjPorqdO3SvzrhUOKMUGGVFnr9e8jMyVRuZ1BJxLAzsgMxhbZUvtm3t+XWds"],
    whoosh: ["opengameart/whoosh-1", "VAurK+Qf2OfxjMONLiJ87uPCNgHT1tnC+gkkPgVeGkE6C84Ck7Jp9aRgglJzBqLp"],
    ding: ["opengameart/bell-3", "twrgVNK1GM3OO4yQPcUgO5ArjQ3pNFlgd2qNjzj/uDhi96J+o093QdBQDmhLFPQV"],
  };

  /* Everything is in D major, so the effects belong to the ambience. */
  const CHORDS = [
    ["D3", "A3", "E4", "F#4", "C#5"],
    ["B2", "F#3", "D4", "A4", "E5"],
    ["G2", "D3", "B3", "F#4", "A4"],
    ["A2", "E3", "D4", "E4", "B4"],
  ];
  const STARS = ["D5", "E5", "F#5", "A5", "B5", "D6", "E6"];

  const button = document.getElementById("sound-toggle");
  const label = button.querySelector("span");
  const icon = button.querySelector("use");
  const saved = (() => { try { return localStorage.getItem("sound"); } catch { return null; } })();
  let isWanted = saved ? saved === "on" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isOn = false;
  let mixer = null; // once everything is loaded and built

  const show = () => {
    label.textContent = isOn ? "Sound: On" : "Sound: Off";
    icon.setAttribute("href", isOn ? "#icon-sound" : "#icon-mute");
  };

  /* ---------- Loading ---------- */
  const fetchLibrary = () => new Promise((resolve, reject) => {
    window.TONE_SILENCE_LOGGING = true;
    const script = document.createElement("script");
    [script.src, script.integrity] = TONE;
    script.crossOrigin = "anonymous";
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  const sounds = {}; // each works as soon as it is here, and one that fails to load is only silent
  const fetchSounds = () => {
    const decoder = new OfflineAudioContext(1, 1, 44100);
    Object.entries(FILES).forEach(async ([name, [file, hash]]) => {
      try {
        const response = await fetch(`${PACK}${file}.mp3`, { integrity: `sha384-${hash}` });
        sounds[name] = await decoder.decodeAudioData(await response.arrayBuffer());
      } catch { /* this one stays silent */ }
    });
  };
  /* The library and the mixer are heavy to start, so they do it while the page loads, before the planet appears,
     and wait paused. The first click then only has to let them go on, and no animation loses a frame. */
  let loading = null;
  const load = () => (loading ||= fetchLibrary().then(() => {
    mixer = build();
    if (document.readyState === "complete") fetchSounds();
    else window.addEventListener("load", fetchSounds);
  }));

  /* ---------- The mixer ---------- */
  const build = () => {
    const { Tone } = window;
    const context = Tone.getContext();
    context.rawContext.suspend();
    context.lookAhead = 0.03; // effects follow the picture closely
    const { clamp, mapRange } = window.gsap?.utils || { clamp: (low, high, x) => Math.min(high, Math.max(low, x)), mapRange: (a, b, c, d, x) => c + ((x - a) / (b - a)) * (d - c) };
    const between = (low, high) => low + Math.random() * (high - low);
    const steady = [Tone.getTransport()]; // what runs all the time, from the first click on
    const pick = (list) => list[Math.floor(Math.random() * list.length)];

    const master = new Tone.Gain(0).connect(new Tone.Limiter(-3).toDestination());
    const room = new Tone.Reverb({ decay: 8, preDelay: 0.03, wet: 1 }).connect(master); // a very large, soft space
    const calm = new Tone.Gain(AMBIENCE).connect(master);
    const effects = new Tone.Gain(EFFECTS).connect(master);
    const calmRoom = new Tone.Gain(AMBIENCE).connect(room);
    const effectsRoom = new Tone.Gain(EFFECTS).connect(room);
    const echo = new Tone.PingPongDelay({ delayTime: 0.42, feedback: 0.36, wet: 1 }).connect(new Tone.Gain(0.5).connect(effectsRoom));

    /* ---------- Ambience: slow chords with a high, airy choir over them, solar wind and now and then a star ---------- */
    const soft = new Tone.Filter({ type: "lowpass", frequency: 900, Q: 0.4 });
    soft.connect(new Tone.Gain(0.45).connect(calm));
    soft.connect(calmRoom);
    steady.push(new Tone.LFO({ frequency: 0.045, min: 800, max: 2400 }).connect(soft.frequency));
    const envelope = { attack: 4, decay: 2, sustain: 0.9, release: 7, attackCurve: "sine", releaseCurve: "linear" };
    const pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fattriangle", count: 3, spread: 16 }, envelope }).connect(soft);
    const choir = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsine", count: 3, spread: 22 }, envelope: { ...envelope, attack: 5 } });
    choir.connect(calmRoom);
    pad.maxPolyphony = 24;
    choir.maxPolyphony = 16;
    pad.volume.value = -14;
    choir.volume.value = -21;
    let turn = 0;
    new Tone.Loop((time) => {
      const chord = CHORDS[turn % CHORDS.length];
      // Low notes stay in the background. Each chord holds until the next has risen.
      chord.forEach((note, i) => pad.triggerAttackRelease(note, 11, time, 0.3 + i * 0.12));
      chord.slice(2).forEach((note, i) => choir.triggerAttackRelease(Tone.Frequency(note).transpose(12).toFrequency(), 10, time + 0.8 + i * 0.7, 0.6));
      turn += 1;
    }, 10).start(0);

    const wind = new Tone.Filter({ type: "bandpass", frequency: 500, Q: 0.7 }).connect(new Tone.Gain(0.02).connect(calm));
    steady.push(new Tone.LFO({ frequency: 0.06, min: 260, max: 1100 }).connect(wind.frequency), new Tone.Noise("pink").connect(wind));

    const star = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01, modulationIndex: 3,
      envelope: { attack: 0.01, decay: 2.4, sustain: 0, release: 2 },
      modulationEnvelope: { attack: 0.01, decay: 0.5, sustain: 0, release: 0.5 },
    });
    star.volume.value = -27;
    star.connect(calmRoom);
    star.connect(new Tone.Gain(AMBIENCE).connect(echo));
    new Tone.Loop((time) => {
      if (Math.random() < 0.65) star.triggerAttackRelease(pick(STARS), 2, time + Math.random() * 2.4, between(0.3, 0.8));
    }, 3.4).start(5);

    /* ---------- Rocks: one sound for all of them ----------
       How often and how hard they knock comes from how fast they really move, so it fits every animation. */
    const rocks = new Tone.Gain(0.62).connect(effects);
    rocks.connect(new Tone.Gain(0.16).connect(effectsRoom));
    const even = new Tone.Compressor({ threshold: -26, ratio: 5, attack: 0.004, release: 0.18 }).connect(rocks); // a hundred landing at once are no louder than a few
    const sides = [-0.75, -0.4, 0, 0.4, 0.75].map((pan) => new Tone.Panner(pan).connect(even));
    let lastKnock = 0;
    const knock = (force, side) => {
      const now = Tone.immediate();
      const sound = sounds[`rock${Math.floor(Math.random() * 5)}`];
      if (!sound || now - lastKnock < 0.026) return; // more than this blurs into noise
      lastKnock = now;
      const place = sides[Math.round(clamp(0, 4, (side + 1) * 2))];
      new Tone.ToneBufferSource({ url: sound, playbackRate: between(0.7, 1.7) - force * 0.25 })
        .connect(place).start(now, 0, undefined, 0.35 + force * 1.3);
    };
    let owed = 0;
    let lastMove = 0;
    const move = (speed) => {
      const now = performance.now();
      const seconds = Math.min(0.1, (now - lastMove) / 1000);
      lastMove = now;
      const rush = clamp(0, 1, (speed - 0.5) / 6);
      owed = rush ? owed + (3 + rush * 21) * seconds : 0;
      if (owed < 1) return;
      owed %= 1;
      knock(rush * between(0.25, 0.6), between(-1, 1));
    };

    /* ---------- One-time effects ----------
       Each plays into a channel of its own, so hush can fade it when an animation is cut short. */
    const playing = new Set();
    const channel = (seconds, wet = 0.3, level = 1) => {
      const out = new Tone.Gain(level);
      const send = new Tone.Gain(wet).connect(effectsRoom);
      out.connect(effects);
      out.connect(send);
      const parts = [out, send];
      const stage = {
        out,
        keep: (part) => { parts.push(part); return part; },
        end: () => {
          if (!playing.delete(stage)) return;
          parts.reverse().forEach((part) => part.dispose());
        },
      };
      playing.add(stage);
      context.setTimeout(stage.end, seconds);
      return stage;
    };
    const hush = () => playing.forEach((stage) => {
      stage.out.gain.cancelScheduledValues(Tone.immediate());
      stage.out.gain.rampTo(0, 0.2);
      context.setTimeout(stage.end, 0.3);
    });
    /* A recording, or a line of notes that slide into each other: [seconds, value] pairs for each setting. */
    const line = (param, points, start) => {
      param.setValueAtTime(points[0][1], start + points[0][0]);
      points.slice(1).forEach(([at, value]) => (value > 0.002 ? param.exponentialRampToValueAtTime(value, start + at) : param.linearRampToValueAtTime(value, start + at)));
    };
    const recording = (stage, name, { start, gain, cutoff, rate = [[0, 1]], loops = false, seconds }) => {
      if (!sounds[name]) return;
      const level = stage.keep(new Tone.Gain(0)).connect(stage.out);
      const filter = stage.keep(new Tone.Filter({ type: "lowpass", frequency: 8000, Q: 0.5 })).connect(level);
      const source = stage.keep(new Tone.ToneBufferSource({ url: sounds[name], loop: loops, loopStart: 0.3, loopEnd: 4.6 })).connect(filter);
      line(level.gain, gain, start);
      if (cutoff) line(filter.frequency, cutoff, start);
      line(source.playbackRate, rate, start);
      source.start(start, loops ? 0.3 : 0, seconds);
    };
    const tone = (stage, type, { start, pitch, gain, cutoff, pan }) => {
      const end = start + gain.at(-1)[0] + 0.05;
      const side = stage.keep(new Tone.Panner(0)).connect(stage.out);
      const level = stage.keep(new Tone.Gain(0)).connect(side);
      const filter = stage.keep(new Tone.Filter({ type: type === "noise" ? "bandpass" : "lowpass", frequency: 6000, Q: type === "noise" ? 1.4 : 1 })).connect(level);
      const source = stage.keep(type === "noise" ? new Tone.Noise("pink") : new Tone.FatOscillator({ type, count: 3, spread: 14 })).connect(filter);
      line(level.gain, gain, start);
      if (cutoff) line(filter.frequency, cutoff, start);
      if (pitch) line(source.frequency, pitch, start);
      if (pan) pan.forEach(([at, value], i) => side.pan[i ? "linearRampToValueAtTime" : "setValueAtTime"](value, start + at));
      source.start(start).stop(end);
    };

    /* The opening: a beam that builds up inside the planet. Then the beam fires: one large laser
       shot that falls from high to very deep, with echoes that bounce from side to side. */
    const beam = (seconds) => {
      const stage = channel(seconds + 1, 0.35, 2.4);
      const start = Tone.now();
      const end = seconds + 0.1;
      recording(stage, "beam", { start, seconds: end + 0.1, gain: [[0, 0.01], [seconds * 0.9, 0.3], [end, 0]], cutoff: [[0, 220], [seconds, 5200]], rate: [[0, 0.55], [seconds, 1.7]] });
      tone(stage, "sawtooth", { start, pitch: [[0, 73.4], [seconds, 293.7]], gain: [[0, 0.004], [seconds * 0.92, 0.11], [end, 0]], cutoff: [[0, 180], [seconds, 3400]] });
      tone(stage, "sine", { start, pitch: [[0, 293.7], [seconds, 1760]], gain: [[0, 0.003], [seconds * 0.92, 0.055], [end, 0]] });
    };
    const laser = () => {
      const stage = channel(6, 0.35, LASER);
      stage.out.connect(stage.keep(new Tone.Gain(0.8)).connect(echo));
      const start = Tone.now();
      recording(stage, "zap", { start, gain: [[0, 0.3], [0.01, 1.3], [0.7, 0.9]], cutoff: [[0, 9000], [0.7, 2500]], rate: [[0, 0.5], [0.6, 0.4]] });
      recording(stage, "energy", { start, gain: [[0, 0.2], [0.03, 1], [0.8, 0.5]], cutoff: [[0, 5000], [0.9, 900]], rate: [[0, 1], [0.8, 0.7]] });
      tone(stage, "sawtooth", { start, pitch: [[0, 2349.3], [0.9, 220], [1.6, 73.4]], gain: [[0, 0.01], [0.015, 0.2], [0.9, 0.16], [1.7, 0]], cutoff: [[0, 7000], [0.9, 1800], [1.6, 300]] });
      tone(stage, "sine", { start, pitch: [[0, 146.8], [0.8, 36.7]], gain: [[0, 0.01], [0.03, 0.42], [1.3, 0]] });
      recording(stage, "chatter", { start: start + 0.35, seconds: 1.5, gain: [[0, 0.004], [0.1, 0.09], [1.4, 0]], cutoff: [[0, 4500], [1.4, 1200]] });
    };

    /* Back to start: the page is pulled in, and everything zooms past and slows down again. */
    const warp = () => {
      const stage = channel(6, 0.45, 2.2);
      const start = Tone.now();
      recording(stage, "whoosh", { start, gain: [[0, 0.32], [1.2, 0.2], [2.8, 0]], rate: [[0, 0.7], [1.2, 1.25]], cutoff: [[0, 2200], [1.2, 7000]] });
      tone(stage, "noise", { start, gain: [[0, 0.004], [1.5, 0.42], [3.1, 0]], cutoff: [[0, 160], [1.6, 3600], [3, 240]], pan: [[0, 0.6], [1.6, -0.5], [3, 0.1]] });
      tone(stage, "sawtooth", { start, pitch: [[0, 55], [1.6, 440], [3.1, 73.4]], gain: [[0, 0.004], [1.3, 0.085], [3.2, 0]], cutoff: [[0, 200], [1.6, 2600], [3.1, 220]], pan: [[0, 0.4], [1.6, -0.4], [3, 0]] });
      recording(stage, "ship", { start, loops: true, seconds: 4.6, gain: [[0, 0.004], [1, 0.3], [3.2, 0.2], [4.5, 0]], cutoff: [[0, 300], [1.6, 1800], [4.4, 260]], rate: [[0, 0.7], [1.6, 1.5], [4.4, 0.75]] });
    };

    /* The planet is whole: a zoop, and a ding. */
    const formed = () => {
      const stage = channel(4.5, 0.6, 1.5);
      const start = Tone.now();
      tone(stage, "triangle", { start, pitch: [[0, 146.8], [0.34, 1174.7]], gain: [[0, 0.01], [0.24, 0.2], [0.4, 0]], cutoff: [[0, 500], [0.34, 5000]] });
      recording(stage, "ding", { start: start + 0.36, gain: [[0, 0.42], [1.1, 0.3]], rate: [[0, 0.842]] }); // an A
      tone(stage, "sine", { start: start + 0.36, pitch: [[0, 880], [1, 880]], gain: [[0, 0.004], [0.02, 0.07], [1.6, 0]] });
      tone(stage, "sine", { start: start + 0.4, pitch: [[0, 1174.7], [1, 1174.7]], gain: [[0, 0.004], [0.03, 0.045], [1.8, 0]] });
    };

    /* Get in touch: a ship's engine and its computer while the rocks gather, then the zoop and the ding.
       apart is 1 when all are gone and 0 when the planet is whole. */
    const hum = new Tone.Gain(0).connect(effects);
    hum.connect(new Tone.Gain(0.3).connect(effectsRoom));
    const humTone = new Tone.Filter({ type: "lowpass", frequency: 400, Q: 0.6 }).connect(hum);
    let ship = null;
    let humLevel = 0;
    let isWhole = true;
    const setHum = (level, closeness) => {
      if (Math.abs(level - humLevel) < 0.02 && (level || !humLevel)) return;
      if (!ship && !sounds.ship) return;
      ship ||= new Tone.Player({ url: new Tone.ToneAudioBuffer(sounds.ship), loop: true, loopStart: 0.3, loopEnd: 4.6 }).connect(humTone);
      if (level && ship.state !== "started") ship.start();
      humLevel = level;
      hum.gain.rampTo(level, level ? 0.25 : 0.9);
      humTone.frequency.rampTo(300 + closeness * 1500, 0.3);
      ship.playbackRate = 0.8 + closeness * 0.45;
      if (!level) ship.stop("+1");
    };
    const gather = (apart, speed) => {
      setHum(apart > 0.02 && apart < 0.98 ? Math.round(clamp(0, 1, speed / 2.5) * 10) / 10 * 0.5 : 0, 1 - apart);
      if (apart > 0.4 && isWhole) isWhole = false;
      else if (apart < 0.75 && !isWhole && !playing.has(gather.chatter) && speed > 0.4) {
        gather.chatter = channel(2.6, 0.4);
        recording(gather.chatter, "chatter", { start: Tone.now(), seconds: 1.7, gain: [[0, 0.004], [0.15, 0.07], [1.3, 0.05], [1.6, 0]], cutoff: [[0, 2600], [1.6, 1500]] });
      }
      if (apart < 0.03 && !isWhole) {
        isWhole = true;
        formed();
      }
    };

    /* The cursor over the planet: a force field opens, the planet sings, and moving across it plays its surface. */
    const singing = new Tone.Gain(0).connect(effects);
    singing.connect(new Tone.Gain(0.8).connect(effectsRoom));
    const throat = new Tone.Filter({ type: "lowpass", frequency: 500, Q: 3 }).connect(singing);
    const voices = ["D3", "A3"].map((note, i) => new Tone.FMOscillator({ frequency: note, type: "sine", modulationType: "triangle", harmonicity: 0.5 + i, modulationIndex: 1.6, volume: -20 }).connect(throat));
    steady.push(new Tone.LFO({ frequency: 0.7, min: -14, max: 14 }).connect(voices[0].detune).connect(voices[1].detune));
    const blip = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2, modulationIndex: 5,
      envelope: { attack: 0.002, decay: 0.16, sustain: 0, release: 0.2 },
      modulationEnvelope: { attack: 0.002, decay: 0.08, sustain: 0, release: 0.1 },
    });
    blip.volume.value = -17;
    blip.connect(effects);
    blip.connect(echo);
    let isOver = false;
    let isSinging = false;
    const sing = (is) => { // only while the cursor moves
      if (is === isSinging) return;
      isSinging = is;
      singing.gain.rampTo(is ? 0.55 : 0, is ? 0.5 : 1.3);
    };
    let lastPatch = "";
    let lastBlip = 0;
    const hover = (spot) => {
      if (isOver !== Boolean(spot)) {
        isOver = Boolean(spot);
        sing(isOver);
        voices.forEach((voice) => (isOver ? voice.state !== "started" && voice.start() : voice.stop("+1.5")));
        if (isOver) recording(channel(2, 0.5), "field", { start: Tone.now(), gain: [[0, 0.3], [0.9, 0.2]], rate: [[0, 1.1]] });
      }
      const now = performance.now();
      if (spot) sing(now - movedAt < 700);
      if (!spot || now - movedAt > 120) return;
      const patch = `${Math.round(Math.atan2(spot.x, spot.z) / 0.4)} ${Math.round(spot.y / 0.26)}`;
      if (patch === lastPatch || now - lastBlip < 95) return;
      lastPatch = patch;
      lastBlip = now;
      blip.triggerAttackRelease(STARS[Math.round(clamp(0, 6, mapRange(-0.9, 0.9, 0, 6, spot.y)))], 0.08, Tone.now(), between(0.4, 0.8));
      throat.frequency.rampTo(mapRange(-1, 1, 350, 1500, spot.y), 0.2);
    };

    const begin = () => steady.splice(0).forEach((part) => part.start());

    return { master, context, begin, beam, laser, warp, formed, gather, hover, knock, move, hush };
  };
  let movedAt = 0;
  window.addEventListener("pointermove", () => { movedAt = performance.now(); }, { passive: true });

  /* ---------- On and off ---------- */
  const giveUp = () => { // without its library or its sounds the site is simply silent
    isOn = false;
    isWanted = false;
    button.hidden = true;
  };
  let beamEnd = 0; // the opening asks for its beam with the very first click, just before the mixer goes on
  const wake = async () => {
    window.Tone?.start(); // some browsers only listen during the click itself
    try {
      await load();
      if (!isOn || document.hidden) return;
      await window.Tone.start();
      if (!isOn || document.hidden) return;
      mixer.begin();
      const left = (beamEnd - performance.now()) / 1000;
      mixer.master.gain.rampTo(LEVEL, left > 0.4 ? 0.04 : 0.8); // the opening is heard from its first moment
      beamEnd = 0;
      if (left > 0.4) mixer.beam(left);
    } catch {
      giveUp();
    }
  };
  const turn = (on) => {
    isOn = on;
    show();
    if (on) return wake();
    if (!mixer) return undefined;
    mixer.master.gain.rampTo(0, 0.3);
    setTimeout(() => { if (!isOn) mixer.context.rawContext.suspend(); }, 400); // off costs nothing
    return undefined;
  };
  button.addEventListener("click", () => {
    isWanted = !isOn;
    try { localStorage.setItem("sound", isWanted ? "on" : "off"); } catch { /* private window: not remembered */ }
    turn(isWanted);
  });
  /* The first click or key press anywhere starts it. */
  const first = (event) => {
    if (!isWanted || !event.isTrusted || button.contains(event.target)) return;
    if (event.type === "keydown" && ["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "Escape"].includes(event.key)) return;
    if (!isOn) turn(true);
    else if (mixer && mixer.context.state !== "running" && !document.hidden) wake(); // the browser was not convinced yet
    if (mixer?.context.state === "running") ["click", "keydown"].forEach((type) => document.removeEventListener(type, first, true));
  };
  ["click", "keydown"].forEach((type) => document.addEventListener(type, first, true));
  document.addEventListener("visibilitychange", () => {
    if (!isOn || !mixer) return;
    if (document.hidden) mixer.context.rawContext.suspend(); // the animations stop too, so both go on together
    else wake();
  });

  const cue = (name) => (...values) => {
    if (!isOn) return;
    if (mixer?.context.state === "running") mixer[name](...values);
    else if (name === "beam") beamEnd = performance.now() + values[0] * 1000;
  };
  window.siteSound = Object.fromEntries(["beam", "laser", "warp", "formed", "gather", "hover", "knock", "move", "hush"].map((name) => [name, cue(name)]));

  if (!window.OfflineAudioContext) return;
  button.hidden = false;
  show();
  if (isWanted) load().catch(giveUp);
})();
