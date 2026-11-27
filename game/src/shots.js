// The screenshot scenes behind ?shot=title|climax|caught|escaped. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot, so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { PLAYER_X, RUN_LENGTH_M, STEP } from './config.js';
import {
  KIND_KNIFE, SMASHABLE, STATUS_CAUGHT, STATUS_ESCAPED,
  STATUS_PLAY, STATUS_TITLE, World,
} from './world.js';

/** Nearest obstacle ahead of Tilly, with its screen distance in pixels. */
function nearestAhead(world) {
  let best = null;
  let bestDist = Infinity;
  for (const ob of world.obstacles) {
    if (ob.passed || ob.smashed) continue;
    const screenX = ob.x - world.distPx + PLAYER_X;
    const dist = screenX - PLAYER_X;
    if (dist < -40 || dist > 320) continue;
    if (dist < bestDist) {
      bestDist = dist;
      best = ob;
    }
  }
  return best === null ? null : { ob: best, dist: bestDist };
}

/**
 * The autopilot: jump ground hazards, slide under a mid-swing blade, dash
 * through smashables. `skill` 1 plays well; `skill` 0 reacts late and never
 * dashes, so it gets caught with a real (non-zero) run behind it.
 */
export function autopilot(world, skill) {
  const input = { jump: false, dash: false, slide: false };
  const p = world.player;
  if (p.stumbleT > 0) return input;
  const near = nearestAhead(world);
  if (near === null) return input;
  const { ob, dist } = near;
  // Keep one feather in reserve for the gauntlet: dash freely while more
  // than one is left, and spend the last one only past 930 m.
  const canDash = skill === 1 && p.dashCd <= 0
    && (p.feathers > 1 || world.distanceM > 930);
  // A dash works mid-air too, and it is the way through a smashable: take
  // it the moment one is in range, before the jump window opens — but only
  // when low enough for the charge to connect with the prop.
  if (canDash && SMASHABLE.has(ob.kind) && dist < 150 && p.y < 60) {
    input.dash = true;
    return input;
  }
  if (p.y > 0) return input;
  const react = skill === 1 ? 300 : 95;
  if (dist > react) return input;
  if (ob.kind === KIND_KNIFE) {
    if (skill === 0) return input;
    // A smashable right behind the blade means a gauntlet: dash the whole
    // cluster instead of jumping the knife and landing in the pumpkins.
    if (canDash && dist < 170) {
      for (const other of world.obstacles) {
        if (other !== ob && !other.passed && !other.smashed && SMASHABLE.has(other.kind)
          && other.x > ob.x && other.x < ob.x + 320) {
          input.dash = true;
          return input;
        }
      }
    }
    // Predict the swing when Tilly arrives under the blade: a full jump
    // clears a low tip, a slide ducks a mid-swing one.
    const arrival = dist / 440;
    const predicted = Math.abs(Math.sin((world.time + arrival) * 1.5 + ob.swingPhase) * 0.85);
    if (predicted < 0.5 || dist < 110) input.jump = true;
    else if (predicted < 0.75) input.slide = true;
    return input;
  }
  if (SMASHABLE.has(ob.kind)) {
    // With feathers to spare, hold off and dash it; on the last feather,
    // save it for the gauntlet and jump instead.
    if (canDash) return input;
    const jumpAt = 387 - (ob.w + 64) - 12;
    if (dist <= jumpAt) input.jump = true;
    return input;
  }
  // Jump late enough to stay airborne across the whole obstacle: a jump
  // covers ~387px of travel, so start when the obstacle's far edge is
  // just inside that arc. Jumping too early lands Tilly on top of it.
  const jumpAt = 387 - (ob.w + 64) - 12;
  if (dist <= jumpAt) input.jump = true;
  return input;
}

function runUntil(world, skill, stopAt) {
  let steps = 0;
  while (steps < 60 * 600) {
    world.step(STEP, autopilot(world, skill));
    steps += 1;
    if (stopAt(world)) break;
  }
  return steps;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * climax freezes a few frames after the gauntlet smash, so the gravy, the
 * pie and the feathers are still in the air.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    world.reset(1);
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { jump: false, dash: false, slide: false });
    return { screen: STATUS_TITLE };
  }
  if (name === 'caught') {
    world.reset(1);
    world.start();
    runUntil(world, 0, (w) => w.status === STATUS_CAUGHT);
    return { screen: STATUS_CAUGHT };
  }
  if (name === 'escaped') {
    world.reset(1);
    world.start();
    runUntil(world, 1, (w) => w.status === STATUS_ESCAPED);
    for (let i = 0; i < 0.9 / STEP; i += 1) {
      world.step(STEP, { jump: false, dash: false, slide: false });
    }
    return { screen: STATUS_ESCAPED };
  }
  // climax (and any unknown name): the gauntlet just before the gate.
  world.reset(1);
  world.start();
  let smashed = false;
  runUntil(world, 1, (w) => {
    if (!smashed && w.events.includes('smash') && w.distanceM > 940) smashed = true;
    return smashed || w.status !== STATUS_PLAY;
  });
  if (smashed) {
    for (let i = 0; i < 0.12 / STEP; i += 1) {
      world.step(STEP, { jump: false, dash: false, slide: false });
    }
  } else {
    runUntil(world, 1, (w) => w.distanceM >= 958 || w.status !== STATUS_PLAY);
  }
  return { screen: STATUS_PLAY };
}

export { World };
export { RUN_LENGTH_M };
