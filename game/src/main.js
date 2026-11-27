// Boot, fixed-step loop, buttons, and a tiny WebAudio synth for the sound
// effects (no audio files, nothing fetched). ?shot=title|climax|caught|
// escaped stages a deterministic screenshot scene instead of live play.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { Input } from './input.js';
import { AGAIN_BUTTON, PLAY_BUTTON, render } from './render.js';
import { stageShot } from './shots.js';
import { STATUS_CAUGHT, STATUS_ESCAPED, STATUS_PLAY, STATUS_TITLE, World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shotName = params.get('shot');
const shotMode = shotName !== null;

const world = new World();
const input = new Input(canvas);
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
} catch {
  best = 0;
}

function inside(point, rect) {
  return point !== null
    && point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}

// --- Tiny synth: a blip for a jump, a chirp for corn, a splat for sabotage.
let audio = null;
let muted = false;
function beep(freq, dur, type, gain, slideTo) {
  if (muted || !audio) return;
  try {
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}
function unlockAudio() {
  if (audio) return;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor) audio = new Ctor();
  } catch {
    audio = null;
  }
}
function playEventSounds(events) {
  for (const e of events) {
    if (e === 'jump') beep(300, 0.12, 'sine', 0.12, 520);
    else if (e === 'dash') beep(700, 0.18, 'sawtooth', 0.07, 180);
    else if (e === 'corn') beep(880, 0.08, 'triangle', 0.1, 1320);
    else if (e === 'pie') { beep(660, 0.1, 'triangle', 0.12, 990); beep(990, 0.12, 'triangle', 0.1, 1320); }
    else if (e === 'feather') beep(1200, 0.15, 'sine', 0.1, 1800);
    else if (e === 'smash') beep(160, 0.25, 'square', 0.14, 60);
    else if (e === 'hit' || e === 'slip') beep(220, 0.2, 'sawtooth', 0.12, 90);
    else if (e === 'escaped') { beep(523, 0.15, 'triangle', 0.14); setTimeout(() => beep(659, 0.15, 'triangle', 0.14), 140); setTimeout(() => beep(784, 0.3, 'triangle', 0.14), 280); }
    else if (e === 'caught') beep(330, 0.4, 'sawtooth', 0.1, 110);
  }
}

function announce() {
  const lines = {
    [STATUS_TITLE]: 'NOT ON THE MENU. Tilly the turkey is about to be served for Thanksgiving dinner. Press Play to run.',
    [STATUS_PLAY]: `Running. ${Math.floor(world.distanceM)} metres, score ${world.score}, ${Math.floor(world.timeLeft)} seconds to dinner.`,
    [STATUS_CAUGHT]: `Caught! ${Math.floor(world.distanceM)} metres, score ${world.score}. Press Play Again.`,
    [STATUS_ESCAPED]: `Escaped! Tilly reached Freedom Forest. Score ${world.score}. Press Play Again.`,
  };
  statusEl.textContent = lines[world.status] ?? '';
}

function startRun() {
  unlockAudio();
  world.reset(seed);
  world.start();
  announce();
}

function saveBest() {
  if (world.score > best) {
    best = world.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Best score is a nicety, not a requirement.
    }
  }
}

// --- Screenshot staging: one deterministic scene, then keep rendering it.
let shotStaged = false;
if (shotMode) {
  const staged = stageShot(shotName, world);
  void staged;
  shotStaged = true;
  announce();
  window.__shotReady = true;
  document.title = `NOT ON THE MENU — shot ${shotName}`;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const w = Math.floor(FIELD.width * scale);
  const h = Math.floor(FIELD.height * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - w) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - h) / 2)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// --- The fixed-step loop.
let last = performance.now();
let accumulator = 0;
let lastStatus = world.status;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 5) {
      const pressed = input.take();
      const click = input.takeClick();
      if (click) {
        unlockAudio();
        if (world.status === STATUS_TITLE && inside(click, PLAY_BUTTON)) startRun();
        else if ((world.status === STATUS_CAUGHT || world.status === STATUS_ESCAPED) && inside(click, AGAIN_BUTTON)) startRun();
        else if (world.status === STATUS_PLAY) pressed.jump = true;
      }
      if (pressed.jump && (world.status === STATUS_TITLE || world.status === STATUS_CAUGHT || world.status === STATUS_ESCAPED)) {
        startRun();
        pressed.jump = false;
      }
      if (input.keys.has('KeyM') && !frame.mutedToggled) {
        muted = !muted;
        frame.mutedToggled = true;
      }
      if (!input.keys.has('KeyM')) frame.mutedToggled = false;
      const before = world.status;
      world.step(STEP, pressed);
      playEventSounds(world.events);
      if (before === STATUS_PLAY && world.status !== STATUS_PLAY) saveBest();
      accumulator -= STEP;
      guard += 1;
    }
    if (accumulator > STEP * 5) accumulator = 0;
    if (world.status !== lastStatus) {
      lastStatus = world.status;
      announce();
    }
  } else if (!shotStaged) {
    shotStaged = true;
  }
  render(ctx, world, best);
  requestAnimationFrame(frame);
}
frame.mutedToggled = false;
requestAnimationFrame(frame);

if (!shotMode) {
  announce();
  // The title screen's first frame renders on the first rAF tick.
}
window.__game = { world, startRun };
