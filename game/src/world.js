// The simulation: Tilly runs right, the chef chases from behind, the dinner
// clock counts down. No drawing here — render.js draws this state. All
// distances are in world pixels; metres are pixels / PX_PER_M.
import {
  CHEF, DINNER_SECONDS, FEATHERS_MAX, FIELD, PLAYER, PLAYER_X, PX_PER_M,
  RUN_LENGTH_M, SCORE, SET_PIECES, STEP,
} from './config.js';
import { chance, makeRng, pick, range } from './random.js';

export const STATUS_TITLE = 'title';
export const STATUS_PLAY = 'play';
export const STATUS_CAUGHT = 'caught';
export const STATUS_ESCAPED = 'escaped';

export const KIND_KNIFE = 'knife';
export const KIND_OVEN = 'oven';
export const KIND_PUDDLE = 'puddle';
export const KIND_PUMPKINS = 'pumpkins';
export const KIND_FENCE = 'fence';
export const KIND_TABLE = 'table';
export const KIND_BARREL = 'barrel';
export const KIND_POT = 'pot';

export const SMASHABLE = new Set([KIND_PUMPKINS, KIND_TABLE, KIND_BARREL, KIND_POT]);

const OBSTACLE_DEFS = {
  [KIND_KNIFE]: { w: 30, h: 0 },
  [KIND_OVEN]: { w: 96, h: 106 },
  [KIND_PUDDLE]: { w: 116, h: 16 },
  [KIND_PUMPKINS]: { w: 88, h: 72 },
  [KIND_FENCE]: { w: 26, h: 86 },
  [KIND_TABLE]: { w: 142, h: 76 },
  [KIND_BARREL]: { w: 72, h: 86 },
  [KIND_POT]: { w: 66, h: 56 },
};

// What each zone throws at Tilly, in rough order of appearance.
const ZONE_TABLES = {
  kitchen: [KIND_OVEN, KIND_TABLE, KIND_POT, KIND_PUDDLE, KIND_FENCE, KIND_OVEN, KIND_POT],
  farmyard: [KIND_FENCE, KIND_PUMPKINS, KIND_BARREL, KIND_PUDDLE, KIND_FENCE, KIND_PUMPKINS],
  forest: [KIND_FENCE, KIND_PUMPKINS, KIND_POT, KIND_FENCE, KIND_PUMPKINS, KIND_BARREL],
};

function zoneNameAt(distanceM) {
  if (distanceM < 350) return 'kitchen';
  if (distanceM < 700) return 'farmyard';
  return 'forest';
}

export class World {
  constructor() {
    this.reset(1);
  }

  reset(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.status = STATUS_TITLE;
    this.time = 0;
    this.elapsed = 0;
    this.distPx = 0;
    this.speed = PLAYER.baseSpeed;
    this.player = {
      y: 0, vy: 0, state: 'run',
      dashT: 0, dashCd: 0, slideT: 0, stumbleT: 0, invulnT: 0,
      feathers: FEATHERS_MAX, runPhase: 0, wingPhase: 0,
    };
    this.chef = { gapPx: CHEF.startGapPx, state: 'chase', slipT: 0, slipGain: 0, phase: 0 };
    this.dog = { active: false, timer: 6, showT: 0 };
    this.obstacles = [];
    this.items = [];
    this.particles = [];
    this.floaters = [];
    this.events = [];
    this.score = 0;
    this.sabotageScore = 0;
    this.corn = 0;
    this.pies = 0;
    this.feathersGot = 0;
    this.sabotages = 0;
    this.combo = 0;
    this.comboT = 0;
    this.maxCombo = 0;
    this.hits = 0;
    this.slips = 0;
    this.nextChunkM = 55;
    this.setPieceIndex = 0;
    this.caughtReason = null;
    this.leafTimer = 0;
    this.best = 0;
    this.spawnInitial();
  }

  get distanceM() {
    return this.distPx / PX_PER_M;
  }

  get timeLeft() {
    return Math.max(0, DINNER_SECONDS - this.elapsed);
  }

  get gapM() {
    return Math.max(0, this.chef.gapPx / PX_PER_M);
  }

  spawnInitial() {
    // A gentle opening: a corn line to learn the run, then the kitchen chaos.
    this.addCornLine(60, 5, 0);
    this.addCornLine(95, 4, 0);
  }

  addObstacle(kind, atM, opts = {}) {
    const def = OBSTACLE_DEFS[kind];
    this.obstacles.push({
      kind, x: atM * PX_PER_M, w: def.w, h: def.h,
      passed: false, smashed: false, hit: false,
      swingPhase: opts.swingPhase ?? this.rng() * Math.PI * 2,
      ...opts,
    });
  }

  addItem(kind, atM, heightPx) {
    this.items.push({ kind, x: atM * PX_PER_M, y: heightPx, taken: false });
  }

  addCornLine(fromM, count, heightPx) {
    for (let i = 0; i < count; i += 1) {
      this.addItem('corn', fromM + i * 1.6, heightPx);
    }
  }

  addCornArc(centreM) {
    // An arc of corn over an obstacle: jump to collect them all.
    const heights = [0, 55, 95, 95, 55, 0];
    heights.forEach((h, i) => this.addItem('corn', centreM - 4 + i * 1.6, h));
  }

  spawnChunk(atM) {
    const zone = zoneNameAt(atM);
    const table = ZONE_TABLES[zone];
    const kind = pick(this.rng, table);
    // Keep a fair gap between hazards: never spawn a new obstacle closer
    // than 340px behind the previous one's far edge, so one jump always
    // has room to land before the next hazard.
    const atPx = atM * PX_PER_M;
    const lastEnd = this.obstacles.length === 0 ? -Infinity
      : Math.max(...this.obstacles.map((o) => o.x + o.w));
    if (atPx >= lastEnd + 340) this.addObstacle(kind, atM);
    if (chance(this.rng, 0.55)) this.addCornArc(atM);
    else if (chance(this.rng, 0.6)) this.addCornLine(atM + 6, 3, 0);
    if (chance(this.rng, 0.16)) this.addItem('pie', atM + 2.5, 70);
  }

  spawnSetPiece(piece) {
    if (piece.kind === 'feather') {
      this.addItem('feather', piece.at, 70);
      this.addCornLine(piece.at - 6, 3, 0);
      return;
    }
    if (piece.kind === 'knife') {
      this.addObstacle(KIND_KNIFE, piece.at);
      this.addCornArc(piece.at);
      return;
    }
    if (piece.kind === 'gauntlet') {
      // The climax: a swinging knife over a pumpkin stack and a serving
      // table, right before the gate comes into view.
      this.addObstacle(KIND_KNIFE, piece.at, { swingPhase: 0.4 });
      this.addObstacle(KIND_PUMPKINS, piece.at + 2.2);
      this.addObstacle(KIND_TABLE, piece.at + 5.4);
      this.addItem('pie', piece.at + 3.6, 70);
      return;
    }
    this.addObstacle(piece.kind, piece.at);
    this.addCornLine(piece.at + 6, 3, 0);
  }

  spawnAhead() {
    const aheadM = this.distanceM + 70;
    while (this.setPieceIndex < SET_PIECES.length && SET_PIECES[this.setPieceIndex].at <= aheadM) {
      this.spawnSetPiece(SET_PIECES[this.setPieceIndex]);
      this.setPieceIndex += 1;
    }
    while (this.nextChunkM <= aheadM && this.nextChunkM < RUN_LENGTH_M - 30) {
      this.spawnChunk(this.nextChunkM);
      this.nextChunkM += range(this.rng, 18, 26);
    }
  }

  start() {
    this.status = STATUS_PLAY;
    this.events.push('start');
  }

  burst(x, y, kind, count, colors) {
    for (let i = 0; i < count; i += 1) {
      const a = range(this.rng, 0, Math.PI * 2);
      const sp = range(this.rng, 60, 320);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 120,
        life: range(this.rng, 0.5, 1.1), maxLife: 1.1,
        kind, color: pick(this.rng, colors), size: range(this.rng, 3, 8),
        gravity: 700, spin: range(this.rng, -6, 6), rot: range(this.rng, 0, 6),
      });
    }
  }

  floater(x, y, text, color) {
    this.floaters.push({ x, y, text, life: 1.1, color });
  }

  knifeTip(ob) {
    // The giant carving knife swings from a beam 300px above the ground.
    const angle = Math.sin(this.time * 1.5 + ob.swingPhase) * 0.85;
    const px = ob.x - this.distPx + PLAYER_X;
    const pivotY = FIELD.groundY - 300;
    const len = 285;
    return {
      angle,
      pivotX: px, pivotY,
      tipX: px + Math.sin(angle) * len,
      tipY: pivotY + Math.cos(angle) * len,
    };
  }

  step(dt, input) {
    this.events.length = 0;
    if (this.status === STATUS_TITLE) {
      this.time += dt;
      this.idleAmbient(dt);
      return;
    }
    if (this.status !== STATUS_PLAY) {
      // Caught / escaped: the scene keeps breathing behind the end panel.
      this.time += dt;
      this.updateParticles(dt);
      this.updateFloaters(dt);
      if (this.status === STATUS_ESCAPED) this.celebrationAmbient(dt);
      return;
    }

    this.time += dt;
    this.elapsed += dt;
    const p = this.player;

    // Timers.
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.invulnT > 0) p.invulnT -= dt;
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }

    // --- Input: jump / dash / slide (edge-triggered by main.js). ---
    const stumbling = p.stumbleT > 0;
    if (input.jump && p.y === 0 && !stumbling && p.slideT <= 0) {
      p.vy = PLAYER.jumpVelocity;
      p.state = 'jump';
      this.events.push('jump');
    }
    if (input.dash && p.feathers > 0 && p.dashCd <= 0 && !stumbling) {
      p.feathers -= 1;
      p.dashT = PLAYER.dashTime;
      p.dashCd = PLAYER.dashTime + PLAYER.dashCooldown;
      p.state = 'dash';
      this.events.push('dash');
      this.burst(this.distPx + 40, 40, 'feather', 8, ['#ffd94a', '#fff3c4', '#e8a33c']);
    }
    if (input.slide && p.y === 0 && !stumbling && p.slideT <= 0) {
      p.slideT = PLAYER.slideTime;
      p.state = 'slide';
      this.events.push('slide');
    }

    // --- Vertical physics. ---
    if (p.y > 0 || p.vy > 0) {
      p.vy -= PLAYER.gravity * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        if (p.state === 'jump') p.state = 'run';
        this.events.push('land');
      }
    }

    // --- Speed and distance. ---
    let speed = PLAYER.baseSpeed;
    if (p.dashT > 0) {
      p.dashT -= dt;
      speed = PLAYER.dashSpeed;
      if (p.dashT <= 0 && p.y === 0) p.state = 'run';
    }
    if (p.slideT > 0) {
      p.slideT -= dt;
      speed *= 0.92;
      if (p.slideT <= 0 && p.y === 0) p.state = 'run';
    }
    if (p.stumbleT > 0) {
      p.stumbleT -= dt;
      speed *= 0.55;
      if (p.stumbleT <= 0 && p.y === 0) p.state = 'run';
    }
    this.speed = speed;
    this.distPx += speed * dt;
    p.runPhase += dt * (speed / 40);
    p.wingPhase += dt * (p.dashT > 0 ? 34 : 16);

    // --- The chef. ---
    const chef = this.chef;
    chef.phase += dt * 11;
    if (chef.state === 'slip') {
      chef.slipT -= dt;
      // The sabotage pays off over the fall, not in one jump: the chef
      // stays visible, skidding on the mess, while Tilly pulls away.
      chef.gapPx += (chef.slipGain / 1.3) * dt;
      if (chef.slipT <= 0) chef.state = 'chase';
    } else {
      // The chef never falls too far behind: the further back he is, the
      // harder he runs, so the chase stays tense to the gate.
      chef.gapPx -= (CHEF.creepPerSecond + Math.max(0, chef.gapPx - 230) * 0.12) * dt;
      if (p.dashT > 0) chef.gapPx += (CHEF.dashGainPx / PLAYER.dashTime) * dt;
    }

    // --- The little hunting dog joins in the farmyard. ---
    const zone = zoneNameAt(this.distanceM);
    this.dog.timer -= dt;
    if (!this.dog.active && zone === 'farmyard' && this.dog.timer <= 0) {
      this.dog.active = true;
      this.dog.showT = range(this.rng, 3, 5);
    }
    if (this.dog.active) {
      this.dog.showT -= dt;
      if (this.dog.showT <= 0 || zone !== 'farmyard') {
        this.dog.active = false;
        this.dog.timer = range(this.rng, 7, 11);
      }
    }

    this.spawnAhead();
    this.collide();
    this.collect();
    this.updateParticles(dt);
    this.updateFloaters(dt);
    this.ambient(dt, zone);

    // --- Score from distance, plus everything collected. ---
    this.score = Math.floor(this.distanceM) * SCORE.metre
      + this.corn * SCORE.corn + this.pies * SCORE.pie
      + this.feathersGot * SCORE.feather + this.sabotageScore;

    // --- End conditions. ---
    if (this.distanceM >= RUN_LENGTH_M) {
      this.status = STATUS_ESCAPED;
      this.events.push('escaped');
      this.burst(this.distPx + 60, 160, 'leaf', 60, ['#e8702a', '#d94f1e', '#f2a33c', '#b83a1e', '#ffd94a']);
      return;
    }
    if (chef.gapPx <= 0) {
      this.status = STATUS_CAUGHT;
      this.caughtReason = 'caught';
      this.events.push('caught');
      return;
    }
    if (this.timeLeft <= 0) {
      this.status = STATUS_CAUGHT;
      this.caughtReason = 'dinner';
      this.events.push('caught');
      return;
    }
  }

  playerBox() {
    const p = this.player;
    const sliding = p.slideT > 0;
    const height = sliding ? 36 : (p.dashT > 0 ? 58 : PLAYER.height);
    const bottom = FIELD.groundY - p.y;
    return {
      left: PLAYER_X - 6, right: PLAYER_X + 58,
      top: bottom - height, bottom,
    };
  }

  collide() {
    const p = this.player;
    const box = this.playerBox();
    const dashing = p.dashT > 0;
    const invulnerable = p.invulnT > 0 || dashing;
    for (const ob of this.obstacles) {
      if (ob.passed || ob.smashed) continue;
      const screenX = ob.x - this.distPx + PLAYER_X;
      if (screenX > FIELD.width + 200 || screenX + ob.w < -200) {
        if (screenX + ob.w < -200) ob.passed = true;
        continue;
      }
      const overlapX = screenX < box.right && screenX + ob.w > box.left;
      if (ob.kind === KIND_KNIFE) {
        if (!overlapX && Math.abs(screenX - PLAYER_X) > 240) continue;
        const tip = this.knifeTip(ob);
        if (this.bladeHits(tip, box) && !invulnerable) {
          this.hitObstacle(ob, 'knife');
        }
        if (tip.tipX < PLAYER_X - 40) ob.passed = true;
        continue;
      }
      if (!overlapX) continue;
      if (ob.kind === KIND_PUDDLE) {
        if (p.y === 0 && !dashing) {
          ob.passed = true;
          this.slip(ob);
        } else if (p.y > 4 || dashing) {
          if (screenX + ob.w < box.left) ob.passed = true;
        }
        continue;
      }
      // A dash slams through a feast prop at (or just above) its height,
      // spilling it behind Tilly — checked before the jump clearance, so a
      // low dash always connects instead of sailing over the top.
      if (dashing && SMASHABLE.has(ob.kind) && p.y < ob.h + 40) {
        this.smash(ob);
        continue;
      }
      // Ground obstacles: cleared when Tilly's feet are above their top.
      if (p.y > ob.h + 4) {
        if (screenX + ob.w < box.left) ob.passed = true;
        continue;
      }
      if (!invulnerable) this.hitObstacle(ob, ob.kind);
    }
  }

  bladeHits(tip, box) {
    // Only the business end of the blade can hit Tilly: the last stretch
    // near the tip, where the steel actually sweeps through her height.
    // A full jump clears a low tip; a slide ducks a mid-swing one.
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    const dx = tip.tipX - tip.pivotX;
    const dy = tip.tipY - tip.pivotY;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    // Segment from the tip back 110px along the blade.
    const ax = tip.tipX - ux * 110;
    const ay = tip.tipY - uy * 110;
    const sx = tip.tipX - ax;
    const sy = tip.tipY - ay;
    const len2 = sx * sx + sy * sy;
    let t = ((cx - ax) * sx + (cy - ay) * sy) / len2;
    t = Math.max(0, Math.min(1, t));
    const nearX = ax + sx * t;
    const nearY = ay + sy * t;
    const dist = Math.hypot(cx - nearX, cy - nearY);
    return dist < 55;
  }

  hitObstacle(ob, kind) {
    const p = this.player;
    ob.hit = true;
    ob.passed = true;
    p.stumbleT = PLAYER.stumbleTime;
    p.invulnT = PLAYER.invulnerable;
    p.state = 'stumble';
    p.dashT = 0;
    p.slideT = 0;
    this.chef.gapPx -= CHEF.hitLossPx;
    this.combo = 0;
    this.hits += 1;
    this.events.push('hit');
    this.burst(this.distPx + 60, 50, 'star', 10, ['#ffd94a', '#fff3c4']);
    this.floater(this.distPx + 60, 130, 'OUCH!', '#ff5a3c');
  }

  slip(ob) {
    const p = this.player;
    p.stumbleT = PLAYER.stumbleTime + 0.2;
    p.invulnT = PLAYER.invulnerable;
    p.state = 'stumble';
    this.chef.gapPx -= CHEF.slipLossPx;
    this.combo = 0;
    this.slips += 1;
    this.events.push('slip');
    this.burst(this.distPx + 40, 12, 'gravy', 14, ['#a83232', '#d95f5f', '#7a2020']);
    this.floater(this.distPx + 40, 120, 'SLIP!', '#ff8a5c');
  }

  smash(ob) {
    ob.smashed = true;
    ob.passed = true;
    const chef = this.chef;
    chef.state = 'slip';
    chef.slipT = 1.3;
    chef.slipGain = CHEF.sabotageGainPx;
    this.combo += 1;
    this.comboT = 3;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const points = SCORE.sabotageBase * this.combo;
    this.sabotageScore += points;
    this.sabotages += 1;
    this.events.push('smash');
    const colors = ob.kind === KIND_POT
      ? ['#a83232', '#d95f5f', '#e8a33c']
      : ob.kind === KIND_PUMPKINS
        ? ['#e8702a', '#b84e14', '#f2a33c']
        : ob.kind === KIND_BARREL
          ? ['#e5534b', '#c94a2a', '#8a5a33']
          : ['#f5f0e6', '#c98a4a', '#e8702a'];
    this.burst(ob.x, 60, 'crumb', 26, colors);
    this.burst(ob.x, 30, 'gravy', 12, ['#a83232', '#d95f5f']);
    this.floater(ob.x, 170, this.combo > 1 ? `SABOTAGE x${this.combo}! +${points}` : `SABOTAGE! +${points}`, '#ffd94a');
  }

  collect() {
    const box = this.playerBox();
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    for (const item of this.items) {
      if (item.taken) continue;
      const screenX = item.x - this.distPx + PLAYER_X;
      if (screenX > FIELD.width + 60 || screenX < -60) continue;
      const iy = FIELD.groundY - item.y;
      if (Math.abs(screenX + 12 - cx) < 46 && Math.abs(iy - cy) < 60) {
        item.taken = true;
        if (item.kind === 'corn') {
          this.corn += 1;
          this.events.push('corn');
          this.burst(item.x, item.y, 'star', 6, ['#f2c94c', '#fff3c4']);
        } else if (item.kind === 'pie') {
          this.pies += 1;
          this.events.push('pie');
          this.floater(item.x, item.y + 60, '+25', '#ffd94a');
        } else if (item.kind === 'feather') {
          this.feathersGot += 1;
          this.player.feathers = Math.min(FEATHERS_MAX, this.player.feathers + 1);
          this.events.push('feather');
          this.floater(item.x, item.y + 60, '+1 FEATHER', '#ffd94a');
        }
      }
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy -= (pt.gravity ?? 0) * dt * 0.4;
      pt.rot = (pt.rot ?? 0) + (pt.spin ?? 0) * dt;
      if (pt.y < 0) { pt.y = 0; pt.vy *= -0.3; }
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  updateFloaters(dt) {
    for (const f of this.floaters) {
      f.life -= dt;
      f.y += 34 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  ambient(dt, zone) {
    // Drifting autumn leaves in the farmyard and forest; oven steam puffs.
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = zone === 'kitchen' ? 0.9 : 0.28;
      const colors = ['#e8702a', '#d94f1e', '#f2a33c', '#b83a1e'];
      this.particles.push({
        x: this.distPx + FIELD.width + range(this.rng, 0, 200),
        y: range(this.rng, 120, 560),
        vx: range(this.rng, -90, -40), vy: range(this.rng, -25, 15),
        life: range(this.rng, 3, 5), maxLife: 5,
        kind: 'leaf', color: pick(this.rng, colors), size: range(this.rng, 5, 9),
        gravity: 0, spin: range(this.rng, -3, 3), rot: range(this.rng, 0, 6),
      });
    }
    for (const ob of this.obstacles) {
      if (ob.kind !== KIND_OVEN || ob.passed) continue;
      const screenX = ob.x - this.distPx + PLAYER_X;
      if (screenX < -100 || screenX > FIELD.width + 100) continue;
      if (chance(this.rng, dt * 6)) {
        this.particles.push({
          x: ob.x + ob.w / 2, y: ob.h + 20,
          vx: range(this.rng, -12, 12), vy: range(this.rng, 60, 110),
          life: range(this.rng, 0.7, 1.2), maxLife: 1.2,
          kind: 'steam', color: '#ffffff', size: range(this.rng, 6, 12),
          gravity: -60, spin: 0, rot: 0,
        });
      }
    }
  }

  idleAmbient(dt) {
    // The title scene breathes: leaves drift past the dining room window.
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = 0.5;
      this.particles.push({
        x: this.distPx + FIELD.width + range(this.rng, 0, 200),
        y: range(this.rng, 120, 560),
        vx: range(this.rng, -70, -30), vy: range(this.rng, -15, 15),
        life: range(this.rng, 3, 5), maxLife: 5,
        kind: 'leaf', color: pick(this.rng, ['#e8702a', '#f2a33c', '#b83a1e']),
        size: range(this.rng, 5, 9), gravity: 0,
        spin: range(this.rng, -3, 3), rot: range(this.rng, 0, 6),
      });
    }
    this.updateParticles(dt);
  }

  celebrationAmbient(dt) {
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = 0.12;
      this.burst(this.distPx + range(this.rng, 0, 500), range(this.rng, 200, 500), 'leaf', 3,
        ['#e8702a', '#d94f1e', '#f2a33c', '#ffd94a']);
    }
  }
}
