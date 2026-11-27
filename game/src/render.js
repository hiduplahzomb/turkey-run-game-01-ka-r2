// All drawing: a 2.5D storybook diorama in canvas 2D. The background is
// painted soft and a little desaturated so Tilly, the chef and the hazards
// stay sharp and bright. No text labels are ever drawn on world objects —
// every hazard reads from its shape, colour and effect alone.
import { FIELD, FONT, PALETTE, PLAYER, PLAYER_X, PX_PER_M, RUN_LENGTH_M, zoneAt } from './config.js';
import {
  KIND_BARREL, KIND_FENCE, KIND_KNIFE, KIND_OVEN, KIND_POT, KIND_PUDDLE,
  KIND_PUMPKINS, KIND_TABLE, SMASHABLE, STATUS_CAUGHT, STATUS_ESCAPED, STATUS_PLAY,
  STATUS_TITLE,
} from './world.js';

export const PLAY_BUTTON = { x: 490, y: 556, w: 300, h: 78 };
export const AGAIN_BUTTON = { x: 490, y: 596, w: 300, h: 68 };

const TAU = Math.PI * 2;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textOutline(ctx, str, x, y, size, color, outline, align = 'center') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = outline;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------------------
// Background: five parallax layers over a golden-hour sky.
// ---------------------------------------------------------------------------
function drawSky(ctx, zone) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  g.addColorStop(0, zone.sky[0]);
  g.addColorStop(0.55, zone.sky[1]);
  g.addColorStop(1, zone.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
  // Low golden sun with a soft halo.
  const sx = 1050, sy = 150;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
  halo.addColorStop(0, 'rgba(255, 243, 196, 0.9)');
  halo.addColorStop(1, 'rgba(255, 243, 196, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.fillStyle = PALETTE.sun;
  ellipse(ctx, sx, sy, 52, 52);
}

function drawHills(ctx, distPx) {
  ctx.fillStyle = PALETTE.hillFar;
  const off = distPx * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  for (let x = -40; x <= FIELD.width + 40; x += 20) {
    const wx = x + off;
    const y = FIELD.groundY - 120 - Math.sin(wx * 0.004) * 46 - Math.sin(wx * 0.011 + 2) * 22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  const off2 = distPx * 0.2;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  for (let x = -40; x <= FIELD.width + 40; x += 20) {
    const wx = x + off2;
    const y = FIELD.groundY - 62 - Math.sin(wx * 0.006 + 1) * 30 - Math.sin(wx * 0.017) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
}

function drawMidProps(ctx, distPx, zone) {
  const off = distPx * 0.3;
  const spacing = 300;
  const start = Math.floor(off / spacing) - 1;
  const count = Math.ceil(FIELD.width / spacing) + 2;
  for (let i = start; i < start + count; i += 1) {
    const x = i * spacing - off + (hash(i) * 90 - 45);
    const h = hash(i + 50);
    if (zone.name === 'kitchen') {
      if (h < 0.5) drawHouse(ctx, x, FIELD.groundY - 40);
      else drawTree(ctx, x, FIELD.groundY - 40, 0.8, PALETTE.barn);
    } else if (zone.name === 'farmyard') {
      if (h < 0.45) drawBarn(ctx, x, FIELD.groundY - 30);
      else if (h < 0.7) drawWindmill(ctx, x, FIELD.groundY - 30);
      else drawHaystack(ctx, x, FIELD.groundY - 30);
    } else {
      drawTree(ctx, x, FIELD.groundY - 30, 0.9 + h * 0.5, PALETTE.barn);
      if (h > 0.6) drawTree(ctx, x + 90, FIELD.groundY - 30, 0.7, '#5e3222');
    }
  }
}

function drawHouse(ctx, x, baseY) {
  ctx.fillStyle = PALETTE.barn;
  ctx.fillRect(x - 70, baseY - 110, 140, 110);
  ctx.fillStyle = PALETTE.barnRoof;
  ctx.beginPath();
  ctx.moveTo(x - 82, baseY - 108);
  ctx.lineTo(x, baseY - 168);
  ctx.lineTo(x + 82, baseY - 108);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - 48, baseY - 82, 26, 30);
  ctx.fillRect(x + 22, baseY - 82, 26, 30);
  ctx.fillStyle = PALETTE.barnRoof;
  ctx.fillRect(x - 14, baseY - 58, 28, 58);
}

function drawBarn(ctx, x, baseY) {
  ctx.fillStyle = PALETTE.barn;
  ctx.fillRect(x - 80, baseY - 120, 160, 120);
  ctx.fillStyle = PALETTE.barnRoof;
  ctx.beginPath();
  ctx.moveTo(x - 92, baseY - 118);
  ctx.lineTo(x, baseY - 178);
  ctx.lineTo(x + 92, baseY - 118);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - 14, baseY - 44, 28, 22);
  ctx.strokeStyle = PALETTE.barnRoof;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 80, baseY - 120);
  ctx.lineTo(x + 80, baseY);
  ctx.moveTo(x + 80, baseY - 120);
  ctx.lineTo(x - 80, baseY);
  ctx.stroke();
}

function drawWindmill(ctx, x, baseY) {
  ctx.fillStyle = PALETTE.windmill;
  ctx.beginPath();
  ctx.moveTo(x - 26, baseY);
  ctx.lineTo(x - 12, baseY - 150);
  ctx.lineTo(x + 12, baseY - 150);
  ctx.lineTo(x + 26, baseY);
  ctx.closePath();
  ctx.fill();
  const hubY = baseY - 150;
  ctx.strokeStyle = PALETTE.windmill;
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.6;
    ctx.beginPath();
    ctx.moveTo(x, hubY);
    ctx.lineTo(x + Math.cos(a) * 62, hubY + Math.sin(a) * 62);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.windmill;
  ellipse(ctx, x, hubY, 10, 10);
}

function drawHaystack(ctx, x, baseY) {
  ctx.fillStyle = '#d9a54a';
  ctx.beginPath();
  ctx.moveTo(x - 55, baseY);
  ctx.quadraticCurveTo(x - 40, baseY - 78, x, baseY - 84);
  ctx.quadraticCurveTo(x + 40, baseY - 78, x + 55, baseY);
  ctx.closePath();
  ctx.fill();
}

function drawTree(ctx, x, baseY, s, color) {
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(x - 5 * s, baseY - 60 * s, 10 * s, 60 * s);
  ctx.fillStyle = color;
  ellipse(ctx, x, baseY - 92 * s, 42 * s, 52 * s);
  ellipse(ctx, x - 30 * s, baseY - 66 * s, 26 * s, 30 * s);
  ellipse(ctx, x + 30 * s, baseY - 66 * s, 26 * s, 30 * s);
}

function drawFenceLayer(ctx, distPx) {
  const off = distPx * 0.55;
  const spacing = 92;
  ctx.fillStyle = PALETTE.fenceDark;
  const y = FIELD.groundY - 34;
  ctx.fillRect(0, y - 8, FIELD.width, 6);
  ctx.fillRect(0, y + 8, FIELD.width, 6);
  const start = Math.floor(off / spacing) - 1;
  const count = Math.ceil(FIELD.width / spacing) + 2;
  for (let i = start; i < start + count; i += 1) {
    const x = i * spacing - off;
    ctx.fillRect(x - 4, y - 22, 8, 44);
  }
}

function drawGround(ctx, distPx, zone) {
  const base = zone.name === 'kitchen' ? '#7a5230' : zone.name === 'farmyard' ? PALETTE.ground : '#6e4a26';
  const dark = zone.name === 'kitchen' ? '#5e3d22' : PALETTE.groundDark;
  ctx.fillStyle = base;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = dark;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 5);
  // Texture: speckles and tufts that scroll with the world.
  const off = distPx;
  const spacing = 46;
  const start = Math.floor(off / spacing) - 1;
  const count = Math.ceil(FIELD.width / spacing) + 2;
  for (let i = start; i < start + count; i += 1) {
    const x = i * spacing - off + hash(i) * 30;
    const y = FIELD.groundY + 14 + hash(i + 9) * 48;
    ctx.fillStyle = hash(i + 3) > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,220,160,0.10)';
    ellipse(ctx, x, y, 7 + hash(i + 5) * 8, 3);
    if (zone.name !== 'kitchen' && hash(i + 7) > 0.6) {
      ctx.strokeStyle = PALETTE.grass;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y - 9);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 7, y - 10);
      ctx.stroke();
    }
  }
  // Warm rim light along the ground line.
  const g = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.groundY + 26);
  g.addColorStop(0, 'rgba(255, 200, 120, 0.25)');
  g.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 26);
}

// ---------------------------------------------------------------------------
// The finish gate at 1000 m.
// ---------------------------------------------------------------------------
function drawGate(ctx, distPx) {
  const gateX = RUN_LENGTH_M * PX_PER_M - distPx + PLAYER_X;
  if (gateX < -260 || gateX > FIELD.width + 260) return;
  const gy = FIELD.groundY;
  ctx.fillStyle = '#5e3222';
  ctx.fillRect(gateX - 150, gy - 210, 22, 210);
  ctx.fillRect(gateX + 128, gy - 210, 22, 210);
  ctx.fillStyle = PALETTE.wood;
  ctx.beginPath();
  ctx.moveTo(gateX - 168, gy - 196);
  ctx.quadraticCurveTo(gateX, gy - 268, gateX + 168, gy - 196);
  ctx.lineTo(gateX + 150, gy - 168);
  ctx.quadraticCurveTo(gateX, gy - 228, gateX - 150, gy - 168);
  ctx.closePath();
  ctx.fill();
  // The sign on the arch.
  ctx.fillStyle = PALETTE.woodLight;
  roundRect(ctx, gateX - 118, gy - 252, 236, 44, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 3;
  roundRect(ctx, gateX - 118, gy - 252, 236, 44, 8);
  ctx.stroke();
  text(ctx, 'FREEDOM FOREST', gateX, gy - 229, 21, PALETTE.textDark);
  // Vines and leaves on the posts.
  ctx.fillStyle = '#5e7a2a';
  ellipse(ctx, gateX - 140, gy - 120, 14, 8);
  ellipse(ctx, gateX + 140, gy - 150, 14, 8);
  ellipse(ctx, gateX - 138, gy - 60, 12, 7);
}

// ---------------------------------------------------------------------------
// Obstacles and collectibles. No text labels — shape, colour and effect only.
// ---------------------------------------------------------------------------
function drawKnife(ctx, ob, world) {
  const tip = world.knifeTip(ob);
  const px = tip.pivotX;
  // Overhead beam the knife hangs from.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(px - 220, tip.pivotY - 14, 440, 16);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(px - 220, tip.pivotY - 14, 440, 5);
  // Rope from the beam to the knife handle.
  ctx.strokeStyle = '#c9b18a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px, tip.pivotY + 2);
  ctx.lineTo(px + Math.sin(tip.angle) * 60, tip.pivotY + Math.cos(tip.angle) * 60);
  ctx.stroke();
  // Handle + huge gleaming blade along the swing.
  const hx = px + Math.sin(tip.angle) * 60;
  const hy = tip.pivotY + Math.cos(tip.angle) * 60;
  const dx = tip.tipX - hx;
  const dy = tip.tipY - hy;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = PALETTE.knifeHandle;
  roundRect(ctx, -6, -11, 62, 22, 8);
  ctx.fill();
  const bladeGrad = ctx.createLinearGradient(56, 0, len + 10, 0);
  bladeGrad.addColorStop(0, '#c9d2de');
  bladeGrad.addColorStop(0.5, '#f4f8ff');
  bladeGrad.addColorStop(1, '#9aa6b5');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(56, -13);
  ctx.lineTo(len - 26, -13);
  ctx.lineTo(len + 8, 0);
  ctx.lineTo(len - 26, 13);
  ctx.lineTo(56, 13);
  ctx.closePath();
  ctx.fill();
  // Swing trail: a faint arc where the blade has been.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, len, -0.4, 0.4);
  ctx.stroke();
  ctx.restore();
  void nx;
  void ny;
}

function drawOven(ctx, ob, world) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  const flicker = 0.75 + Math.sin(world.time * 9 + ob.x) * 0.25;
  // Ember glow spilling onto the ground.
  const glow = ctx.createRadialGradient(x + 48, y - 30, 6, x + 48, y - 30, 120);
  glow.addColorStop(0, `rgba(255, 122, 42, ${0.45 * flicker})`);
  glow.addColorStop(1, 'rgba(255, 122, 42, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 80, y - 150, 260, 160);
  // Iron body.
  ctx.fillStyle = PALETTE.oven;
  roundRect(ctx, x, y - ob.h, ob.w, ob.h, 8);
  ctx.fill();
  ctx.fillStyle = '#33333c';
  roundRect(ctx, x + 8, y - ob.h + 8, ob.w - 16, 34, 6);
  ctx.fill();
  // Glowing door window with coals.
  const ember = ctx.createLinearGradient(x + 16, y - 62, x + 80, y - 62);
  ember.addColorStop(0, '#ff5a1e');
  ember.addColorStop(0.5, '#ffb03a');
  ember.addColorStop(1, '#ff5a1e');
  ctx.globalAlpha = flicker;
  ctx.fillStyle = ember;
  roundRect(ctx, x + 16, y - 62, ob.w - 32, 40, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#5e1a08';
  ellipse(ctx, x + 32, y - 38, 9, 6);
  ellipse(ctx, x + 58, y - 32, 11, 7);
  // Chimney and knobs.
  ctx.fillStyle = '#33333c';
  ctx.fillRect(x + 62, y - ob.h - 18, 22, 20);
  ctx.fillStyle = PALETTE.ovenGlow;
  ellipse(ctx, x + 20, y - ob.h + 25, 4, 4);
  ellipse(ctx, x + 34, y - ob.h + 25, 4, 4);
}

function drawPuddle(ctx, ob, world) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  const wob = Math.sin(world.time * 3 + ob.x) * 2;
  const g = ctx.createRadialGradient(x + 58, y - 6, 4, x + 58, y - 6, 62);
  g.addColorStop(0, PALETTE.gravyShine);
  g.addColorStop(0.6, PALETTE.gravy);
  g.addColorStop(1, '#7a2020');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x + 58, y - 6, 58 + wob, 10, 0, 0, TAU);
  ctx.fill();
  // Glossy highlights and a drip trail.
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(x + 38, y - 9, 20, 3, -0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 82, y - 5, 12, 2, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.gravy;
  ellipse(ctx, x + 108, y - 3, 6, 2.5);
}

function drawPumpkins(ctx, ob, world, smashed) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  if (smashed) {
    // Toppled stack: pumpkins on their sides, orange pulp spilled.
    ctx.fillStyle = PALETTE.pumpkin;
    ellipse(ctx, x + 20, y - 14, 24, 16);
    ellipse(ctx, x + 66, y - 12, 20, 13);
    ctx.fillStyle = '#f2a33c';
    ellipse(ctx, x + 44, y - 6, 22, 7);
    ctx.fillStyle = '#5e7a2a';
    ctx.fillRect(x + 14, y - 34, 6, 12);
    return;
  }
  drawPumpkin(ctx, x + 24, y, 30);
  drawPumpkin(ctx, x + 64, y, 30);
  drawPumpkin(ctx, x + 44, y - 44, 26);
}

function drawPumpkin(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.pumpkin;
  ellipse(ctx, x, y - r * 0.8, r, r * 0.8);
  ctx.fillStyle = PALETTE.pumpkinDark;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.45, y - r * 0.8, r * 0.18, r * 0.75, 0.12, 0, TAU);
  ctx.ellipse(x + r * 0.45, y - r * 0.8, r * 0.18, r * 0.75, -0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5e7a2a';
  ctx.fillRect(x - 3, y - r * 1.7, 6, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ellipse(ctx, x - r * 0.4, y - r * 1.1, r * 0.22, r * 0.12);
}

function drawFence(ctx, ob, world) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  ctx.fillStyle = PALETTE.fence;
  ctx.fillRect(x, y - ob.h, 7, ob.h);
  ctx.fillRect(x + ob.w - 7, y - ob.h, 7, ob.h);
  ctx.fillRect(x - 6, y - 78, ob.w + 12, 9);
  ctx.fillRect(x - 6, y - 46, ob.w + 12, 9);
  ctx.fillStyle = PALETTE.fenceDark;
  ctx.fillRect(x, y - 78, 7, 9);
  ctx.fillRect(x + ob.w - 7, y - 46, 7, 9);
}

function drawTable(ctx, ob, world, smashed) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  if (smashed) {
    // Toppled serving table: cloth askew, dishes scattered, gravy spilled.
    ctx.save();
    ctx.translate(x + 70, y - 10);
    ctx.rotate(0.28);
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(-66, -34, 132, 16);
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(-60, -18, 10, 26);
    ctx.fillRect(50, -18, 10, 26);
    ctx.restore();
    ctx.fillStyle = PALETTE.gravy;
    ellipse(ctx, x + 30, y - 4, 26, 5);
    ellipse(ctx, x + 108, y - 3, 16, 4);
    ctx.fillStyle = '#e8e0d0';
    ellipse(ctx, x + 92, y - 8, 12, 5);
    ellipse(ctx, x + 18, y - 10, 9, 4);
    return;
  }
  // Legs and top.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(x + 10, y - 52, 10, 52);
  ctx.fillRect(x + ob.w - 20, y - 52, 10, 52);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(x, y - 62, ob.w, 12);
  // White cloth.
  ctx.fillStyle = '#f5f0e6';
  ctx.beginPath();
  ctx.moveTo(x + 4, y - 62);
  ctx.lineTo(x + ob.w - 4, y - 62);
  ctx.lineTo(x + ob.w - 10, y - 34);
  ctx.lineTo(x + 10, y - 34);
  ctx.closePath();
  ctx.fill();
  // Dishes: a covered cloche, bowls, a gravy boat.
  ctx.fillStyle = '#c9c2b2';
  ellipse(ctx, x + 38, y - 66, 20, 7);
  ctx.beginPath();
  ctx.arc(x + 38, y - 66, 18, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e8a33c';
  ellipse(ctx, x + 82, y - 64, 12, 5);
  ctx.fillStyle = '#a83232';
  ellipse(ctx, x + 116, y - 64, 10, 5);
  ctx.fillStyle = '#7a9a3a';
  ellipse(ctx, x + 60, y - 62, 8, 4);
}

function drawBarrel(ctx, ob, world, smashed) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  if (smashed) {
    ctx.fillStyle = PALETTE.wood;
    ctx.save();
    ctx.translate(x + 36, y - 12);
    ctx.rotate(1.2);
    ellipse(ctx, 0, 0, 34, 20);
    ctx.restore();
    ctx.fillStyle = '#e5534b';
    ellipse(ctx, x + 12, y - 8, 9, 8);
    ellipse(ctx, x + 56, y - 6, 9, 8);
    ellipse(ctx, x + 34, y - 4, 8, 7);
    return;
  }
  ctx.fillStyle = PALETTE.wood;
  ctx.beginPath();
  ctx.moveTo(x + 6, y - ob.h);
  ctx.quadraticCurveTo(x - 6, y - ob.h / 2, x + 6, y);
  ctx.lineTo(x + ob.w - 6, y);
  ctx.quadraticCurveTo(x + ob.w + 6, y - ob.h / 2, x + ob.w - 6, y - ob.h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 22);
  ctx.quadraticCurveTo(x + 36, y - 16, x + 70, y - 22);
  ctx.moveTo(x + 2, y - 62);
  ctx.quadraticCurveTo(x + 36, y - 56, x + 70, y - 62);
  ctx.stroke();
  // A heap of red apples on top.
  ctx.fillStyle = '#e5534b';
  ellipse(ctx, x + 22, y - ob.h - 6, 11, 10);
  ellipse(ctx, x + 40, y - ob.h - 12, 12, 11);
  ellipse(ctx, x + 56, y - ob.h - 6, 11, 10);
  ctx.fillStyle = '#5e7a2a';
  ctx.fillRect(x + 38, y - ob.h - 24, 4, 8);
}

function drawPot(ctx, ob, world, smashed) {
  const x = ob.x - world.distPx + PLAYER_X;
  const y = FIELD.groundY;
  if (smashed) {
    ctx.fillStyle = '#3a3a44';
    ctx.save();
    ctx.translate(x + 32, y - 10);
    ctx.rotate(0.5);
    ellipse(ctx, 0, 0, 28, 14);
    ctx.restore();
    ctx.fillStyle = PALETTE.gravy;
    ellipse(ctx, x + 44, y - 4, 24, 5);
    ellipse(ctx, x + 8, y - 3, 12, 4);
    return;
  }
  ctx.fillStyle = '#3a3a44';
  ctx.beginPath();
  ctx.moveTo(x + 4, y - 44);
  ctx.lineTo(x + ob.w - 4, y - 44);
  ctx.lineTo(x + ob.w - 10, y);
  ctx.lineTo(x + 10, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.gravy;
  ellipse(ctx, x + ob.w / 2, y - 44, ob.w / 2 - 4, 7);
  ctx.fillStyle = '#8a8a96';
  ctx.fillRect(x + ob.w - 16, y - 74, 5, 34);
  ctx.beginPath();
  ctx.arc(x + ob.w - 13, y - 74, 7, 0, TAU);
  ctx.fill();
}

function drawCorn(ctx, item, world) {
  const x = item.x - world.distPx + PLAYER_X;
  const bob = Math.sin(world.time * 3 + item.x) * 3;
  const y = FIELD.groundY - item.y - 14 + bob;
  ctx.fillStyle = PALETTE.cornHusk;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 8);
  ctx.quadraticCurveTo(x - 20, y + 16, x - 12, y + 22);
  ctx.lineTo(x - 4, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.corn;
  ellipse(ctx, x + 4, y, 11, 15);
  ctx.strokeStyle = '#d9a52a';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 4 + i * 5, y - 12);
    ctx.lineTo(x + 4 + i * 5, y + 12);
    ctx.stroke();
  }
}

function drawPie(ctx, item, world) {
  const x = item.x - world.distPx + PLAYER_X;
  const bob = Math.sin(world.time * 3 + item.x) * 3;
  const y = FIELD.groundY - item.y - 10 + bob;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
  glow.addColorStop(0, 'rgba(255, 217, 74, 0.5)');
  glow.addColorStop(1, 'rgba(255, 217, 74, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 34, y - 34, 68, 68);
  ctx.fillStyle = PALETTE.pie;
  ellipse(ctx, x, y, 17, 12);
  ctx.fillStyle = '#a86a2a';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 14, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8c98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 8);
  ctx.lineTo(x + 10, y + 4);
  ctx.moveTo(x + 10, y - 8);
  ctx.lineTo(x - 10, y + 4);
  ctx.stroke();
}

function drawFeatherItem(ctx, item, world) {
  const x = item.x - world.distPx + PLAYER_X;
  const bob = Math.sin(world.time * 3 + item.x) * 4;
  const y = FIELD.groundY - item.y - 16 + bob;
  const pulse = 0.6 + Math.sin(world.time * 4) * 0.4;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 40);
  glow.addColorStop(0, `rgba(255, 217, 74, ${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255, 217, 74, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 40, y - 40, 80, 80);
  drawFeatherShape(ctx, x, y, 1.1, PALETTE.featherGold, -0.5);
}

function drawFeatherShape(ctx, x, y, s, color, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -8 * s, 7 * s, 16 * s, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 70, 0, 0.5)';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(0, 8 * s);
  ctx.lineTo(0, -24 * s);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Tilly, the chef, and the little hunting dog.
// ---------------------------------------------------------------------------
function drawShadow(ctx, x, y, w, alpha = 0.22) {
  ctx.fillStyle = `rgba(40, 16, 4, ${alpha})`;
  ellipse(ctx, x, y + 4, w, 7);
}

function drawTilly(ctx, x, groundY, y, world, opts = {}) {
  const p = world.player;
  const dashing = p.dashT > 0;
  const sliding = p.slideT > 0;
  const stumbling = p.stumbleT > 0;
  const celebrating = opts.celebrate === true;
  const feetY = groundY - y;
  const runSwing = Math.sin(p.runPhase);
  const flap = Math.sin(p.wingPhase);
  const lean = dashing ? -0.28 : stumbling ? 0.22 : 0.08;
  drawShadow(ctx, x + 24, groundY, 46, y > 0 ? 0.12 : 0.24);
  ctx.save();
  ctx.translate(x + 24, feetY);
  ctx.rotate(lean);
  if (sliding) ctx.scale(1.25, 0.62);
  // Tail fan, fanned out behind.
  for (let i = 0; i < 5; i += 1) {
    const a = -0.5 + i * 0.42 - 0.5;
    ctx.save();
    ctx.rotate(a + Math.sin(world.time * 6 + i) * 0.05);
    ctx.fillStyle = PALETTE.tillyTail[i % PALETTE.tillyTail.length];
    ctx.beginPath();
    ctx.ellipse(-34, -26, 9, 30, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // Legs, pumping.
  ctx.strokeStyle = '#c96a2e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const legSwing = celebrating ? 0 : runSwing * 16;
  ctx.beginPath();
  ctx.moveTo(-6, -14);
  ctx.lineTo(-6 + legSwing, 0);
  ctx.moveTo(8, -14);
  ctx.lineTo(8 - legSwing, 0);
  ctx.stroke();
  ctx.fillStyle = '#c96a2e';
  ellipse(ctx, -6 + legSwing, 0, 8, 3);
  ellipse(ctx, 8 - legSwing, 0, 8, 3);
  // Body.
  ctx.fillStyle = PALETTE.tillyBody;
  ellipse(ctx, 0, -38, 30, 30);
  ctx.fillStyle = PALETTE.tillyBelly;
  ellipse(ctx, 10, -30, 18, 18);
  // Wing, flapping wildly.
  ctx.save();
  ctx.translate(-4, -44);
  ctx.rotate(-0.5 - flap * 0.55 - (dashing ? 0.7 : 0));
  ctx.fillStyle = '#6e4525';
  ctx.beginPath();
  ctx.ellipse(-12, 0, 20, 9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Head with panicked eyes.
  const hx = 26;
  const hy = -66 + (dashing ? 6 : 0);
  ctx.fillStyle = PALETTE.tillyHead;
  ellipse(ctx, hx, hy, 15, 14);
  // Beak.
  ctx.fillStyle = PALETTE.tillyBeak;
  ctx.beginPath();
  ctx.moveTo(hx + 10, hy - 2);
  ctx.lineTo(hx + 26, hy + 3);
  ctx.lineTo(hx + 10, hy + 7);
  ctx.closePath();
  ctx.fill();
  // Wattle.
  ctx.fillStyle = PALETTE.tillyWattle;
  ellipse(ctx, hx + 12, hy + 11, 4, 7);
  // Panicked eye: wide white, tiny pupil, raised brow.
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, hx + 4, hy - 5, 7, 8);
  ctx.fillStyle = '#1a1a1a';
  const pupilDx = stumbling ? 0 : 2;
  ellipse(ctx, hx + 4 + pupilDx, hy - 5, 2.6, 3.4);
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 3, hy - 15);
  ctx.lineTo(hx + 10, hy - 17);
  ctx.stroke();
  if (stumbling) {
    // Dizzy spiral eye.
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(hx + 4, hy - 5, 5, 0, TAU * 0.8);
    ctx.stroke();
  }
  // Speed lines while dashing.
  if (dashing) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const ly = -70 + i * 26;
      ctx.beginPath();
      ctx.moveTo(-58 - i * 12, ly);
      ctx.lineTo(-30 - i * 8, ly);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawChef(ctx, x, groundY, world) {
  const chef = world.chef;
  const slipping = chef.state === 'slip';
  const swing = Math.sin(chef.phase);
  drawShadow(ctx, x, groundY, 40);
  ctx.save();
  ctx.translate(x, groundY);
  if (slipping) {
    // Flat on his back, legs in the air, net flying.
    ctx.rotate(-1.35);
    ctx.translate(0, -6);
  } else {
    ctx.rotate(0.14); // leaning into the sprint
  }
  // Legs.
  ctx.strokeStyle = PALETTE.chefPants;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  if (slipping) {
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.lineTo(-26, -52);
    ctx.moveTo(6, -16);
    ctx.lineTo(26, -46);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(-6 + swing * 18, 0);
    ctx.moveTo(8, -18);
    ctx.lineTo(8 - swing * 18, 0);
    ctx.stroke();
  }
  // Apron and shirt.
  ctx.fillStyle = PALETTE.chefShirt;
  ctx.beginPath();
  ctx.moveTo(-16, -66);
  ctx.lineTo(16, -66);
  ctx.lineTo(12, -16);
  ctx.lineTo(-12, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.chefApron;
  ctx.beginPath();
  ctx.moveTo(-13, -64);
  ctx.lineTo(13, -64);
  ctx.lineTo(10, -18);
  ctx.lineTo(-10, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#33506a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-13, -40);
  ctx.lineTo(13, -40);
  ctx.stroke();
  // Arms: one with the net, one with the silver platter.
  ctx.strokeStyle = PALETTE.chefShirt;
  ctx.lineWidth = 6;
  const armSwing = slipping ? -1.2 : swing * 0.3;
  ctx.beginPath();
  ctx.moveTo(10, -58);
  ctx.lineTo(30 + armSwing * 8, -78);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-10, -58);
  ctx.lineTo(-30, -44 + armSwing * 6);
  ctx.stroke();
  // The net, held high.
  ctx.save();
  ctx.translate(34 + armSwing * 8, -84);
  ctx.rotate(slipping ? 1.4 : -0.3);
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,230,200,0.9)';
  ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-15, i * 6);
    ctx.lineTo(15, i * 6);
    ctx.moveTo(i * 6, -15);
    ctx.lineTo(i * 6, 15);
    ctx.stroke();
  }
  ctx.restore();
  // The silver platter.
  ctx.save();
  ctx.translate(-34, -46 + armSwing * 6);
  ctx.fillStyle = '#dfe6ee';
  ellipse(ctx, 0, 0, 20, 6);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, -5, -2, 10, 2.5);
  ctx.restore();
  // Head: red angry face under a tall toque.
  ctx.fillStyle = PALETTE.chefSkin;
  ellipse(ctx, 2, -80, 15, 15);
  ctx.fillStyle = PALETTE.chefHat;
  ctx.beginPath();
  ctx.ellipse(2, -98, 17, 12, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-13, -100, 30, 8);
  // Angry brows, shouting mouth.
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, -88);
  ctx.lineTo(2, -84);
  ctx.moveTo(12, -88);
  ctx.lineTo(6, -84);
  ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, -1, -80, 2, 2.5);
  ellipse(ctx, 9, -80, 2, 2.5);
  ctx.fillStyle = '#7a2020';
  ellipse(ctx, 4, -70, 5, 3.5);
  ctx.restore();
}

function drawDog(ctx, x, groundY, world) {
  const wag = Math.sin(world.time * 14) * 0.4;
  const run = Math.sin(world.time * 16);
  drawShadow(ctx, x, groundY, 22, 0.18);
  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = PALETTE.dog;
  ellipse(ctx, 0, -16, 22, 12);
  ellipse(ctx, 20, -28, 10, 9);
  ctx.beginPath();
  ctx.moveTo(24, -36);
  ctx.lineTo(30, -30);
  ctx.lineTo(26, -26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5e3222';
  ellipse(ctx, 30, -28, 3, 2.5);
  // Tail wagging, legs pumping.
  ctx.strokeStyle = PALETTE.dog;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-20, -20);
  ctx.lineTo(-30, -30 + wag * 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(-10 + run * 8, 0);
  ctx.moveTo(10, -8);
  ctx.lineTo(10 - run * 8, 0);
  ctx.stroke();
  ctx.restore();
}

function drawFlockTurkey(ctx, x, groundY, world, phase) {
  const bob = Math.abs(Math.sin(world.time * 5 + phase)) * 12;
  ctx.save();
  ctx.translate(x, groundY - bob);
  ctx.fillStyle = PALETTE.tillyBody;
  ellipse(ctx, 0, -24, 20, 20);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = PALETTE.tillyTail[i];
    ctx.beginPath();
    ctx.ellipse(-16 - i * 3, -34 - i * 4, 5, 16, -0.4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.tillyHead;
  ellipse(ctx, 16, -42, 10, 9);
  ctx.fillStyle = PALETTE.tillyBeak;
  ctx.beginPath();
  ctx.moveTo(24, -44);
  ctx.lineTo(34, -41);
  ctx.lineTo(24, -38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, 18, -44, 2, 2.5);
  // Cheering wing up.
  ctx.strokeStyle = '#6e4525';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(-14, -52);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Particles and floating score text (only ever tied to an action).
// ---------------------------------------------------------------------------
function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    const x = pt.x - world.distPx + PLAYER_X;
    const y = FIELD.groundY - pt.y;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.kind === 'steam' ? alpha * 0.5 : alpha;
    ctx.translate(x, y);
    ctx.rotate(pt.rot ?? 0);
    if (pt.kind === 'leaf') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, TAU);
      ctx.fill();
    } else if (pt.kind === 'steam') {
      ctx.fillStyle = '#ffffff';
      ellipse(ctx, 0, 0, pt.size, pt.size * 0.8);
    } else if (pt.kind === 'star') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * pt.size, Math.sin(a) * pt.size);
      }
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pt.color;
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.8);
    }
    ctx.restore();
  }
}

function drawFloaters(ctx, world) {
  for (const f of world.floaters) {
    const x = f.x - world.distPx + PLAYER_X;
    const y = FIELD.groundY - f.y;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    textOutline(ctx, f.text, x, y, 26, f.color, 'rgba(58,36,24,0.9)');
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// HUD: score, feathers, dinner clock, and the chase track along the bottom.
// The whole HUD stays under 8% of the screen height.
// ---------------------------------------------------------------------------
function drawHud(ctx, world) {
  // Score + distance on a small wooden chip, top left.
  ctx.fillStyle = 'rgba(46, 33, 24, 0.72)';
  roundRect(ctx, 14, 12, 218, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, 14, 12, 218, 52, 10);
  ctx.stroke();
  text(ctx, `SCORE ${world.score}`, 26, 30, 20, PALETTE.text, 'left');
  text(ctx, `${Math.floor(world.distanceM)} m  ·  ${world.corn} corn`, 26, 52, 15, PALETTE.muted, 'left');
  // Three golden feathers: the dash meter.
  for (let i = 0; i < 3; i += 1) {
    const lit = i < world.player.feathers;
    const pulse = lit && world.player.feathers === 1 ? 0.7 + Math.sin(world.time * 6) * 0.3 : 1;
    ctx.globalAlpha = lit ? pulse : 0.28;
    drawFeatherShape(ctx, 252 + i * 30, 40, 0.9, lit ? PALETTE.featherGold : '#8a8a8a', -0.4);
    ctx.globalAlpha = 1;
  }
  // Dinner clock, top right. It shakes when dinner is nearly served.
  const urgent = world.timeLeft <= 10 && world.status === STATUS_PLAY;
  const shake = urgent ? Math.sin(world.time * 42) * 2.5 : 0;
  const cx = 1212 + shake;
  const cy = 38;
  ctx.fillStyle = urgent ? '#a83232' : 'rgba(46, 33, 24, 0.72)';
  ellipse(ctx, cx, cy, 30, 30);
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#fff6e8';
  ellipse(ctx, cx, cy - 26, 5, 5);
  ctx.strokeStyle = '#fff6e8';
  ctx.lineWidth = 2.5;
  const mins = Math.floor(world.timeLeft / 60);
  const secs = Math.floor(world.timeLeft % 60);
  const minAngle = ((mins * 60 + secs) / 3600) * TAU - Math.PI / 2;
  const secAngle = (secs / 60) * TAU - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minAngle) * 14, cy + Math.sin(minAngle) * 14);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(secAngle) * 22, cy + Math.sin(secAngle) * 22);
  ctx.stroke();
  text(ctx, `${mins}:${String(secs).padStart(2, '0')}`, cx - 44, cy, 22, urgent ? '#ff8a5c' : PALETTE.text, 'right');
  // Chase track along the bottom: turkey pin, chef pin, forest gate.
  const ty = 700;
  const x0 = 70;
  const x1 = 1210;
  const progress = Math.min(1, world.distanceM / RUN_LENGTH_M);
  ctx.strokeStyle = 'rgba(255, 246, 232, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, ty);
  ctx.lineTo(x1, ty);
  ctx.stroke();
  const gateX = x1;
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(gateX - 12, ty - 16, 5, 16);
  ctx.fillRect(gateX + 7, ty - 16, 5, 16);
  ctx.beginPath();
  ctx.moveTo(gateX - 14, ty - 14);
  ctx.quadraticCurveTo(gateX, ty - 26, gateX + 14, ty - 14);
  ctx.stroke();
  const turkeyX = x0 + progress * (x1 - x0);
  const chefProgress = Math.max(0, (world.distanceM - world.gapM) / RUN_LENGTH_M);
  const chefX = x0 + chefProgress * (x1 - x0);
  // Chef pin (behind) and turkey pin (ahead), both from the same numbers
  // as the sprites on screen.
  ctx.fillStyle = '#f5f0e6';
  ellipse(ctx, chefX, ty - 8, 8, 7);
  ctx.fillStyle = '#e5534b';
  ellipse(ctx, chefX, ty - 8, 3, 3);
  ctx.fillStyle = PALETTE.tillyBody;
  ellipse(ctx, turkeyX, ty - 8, 9, 8);
  ctx.fillStyle = PALETTE.tillyHead;
  ellipse(ctx, turkeyX + 7, ty - 12, 5, 5);
  ctx.fillStyle = PALETTE.tillyBeak;
  ctx.beginPath();
  ctx.moveTo(turkeyX + 11, ty - 13);
  ctx.lineTo(turkeyX + 17, ty - 11);
  ctx.lineTo(turkeyX + 11, ty - 9);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Screens.
// ---------------------------------------------------------------------------
function drawWoodenButton(ctx, rect, label, sub) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, rect.x + 3, rect.y + 5, rect.w, rect.h, 14);
  ctx.fill();
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  g.addColorStop(0, PALETTE.woodLight);
  g.addColorStop(1, PALETTE.wood);
  ctx.fillStyle = g;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 3;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  textOutline(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 10 : 0), 34, '#fff6e8', 'rgba(58,36,24,0.85)');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 22, 15, '#ffe9c9');
}

function drawLogo(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.rotate(-0.02);
  // Wooden sign boards.
  ctx.fillStyle = PALETTE.woodDark;
  roundRect(ctx, -300, -62, 600, 124, 16);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -58, 0, 58);
  g.addColorStop(0, '#a87a48');
  g.addColorStop(0.5, PALETTE.woodLight);
  g.addColorStop(1, '#8a5a33');
  ctx.fillStyle = g;
  roundRect(ctx, -292, -54, 584, 108, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,24,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-280, -18);
  ctx.lineTo(280, -18);
  ctx.moveTo(-280, 18);
  ctx.lineTo(280, 18);
  ctx.stroke();
  // Feather and fork accents flanking the title.
  drawFeatherShape(ctx, -258, -8, 1.5, '#e8702a', -0.7);
  drawFeatherShape(ctx, -246, 14, 1.2, '#ffd94a', -0.4);
  ctx.strokeStyle = '#dfe6ee';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(252, -30);
  ctx.lineTo(252, 22);
  ctx.moveTo(240, -30);
  ctx.lineTo(240, -6);
  ctx.moveTo(252, -30);
  ctx.lineTo(252, -6);
  ctx.moveTo(264, -30);
  ctx.lineTo(264, -6);
  ctx.stroke();
  text(ctx, 'NOT ON THE MENU', 0, -6, 52, '#fff6e8');
  text(ctx, 'a turkey escape', 0, 34, 20, '#ffe9c9');
  ctx.restore();
}

function drawTitle(ctx, world) {
  // The dining room, warm and chaotic: a set table, a wall clock at 16:59,
  // and the chef's shadow closing in from behind.
  const wall = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  wall.addColorStop(0, '#7a4a30');
  wall.addColorStop(1, '#4a2c1a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Window with the golden-hour farm outside and drifting leaves.
  ctx.fillStyle = '#2e2118';
  roundRect(ctx, 84, 84, 300, 220, 10);
  ctx.fill();
  const win = ctx.createLinearGradient(0, 84, 0, 304);
  win.addColorStop(0, '#ffd98a');
  win.addColorStop(1, '#e86a4a');
  ctx.fillStyle = win;
  roundRect(ctx, 94, 94, 280, 200, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.sun;
  ellipse(ctx, 320, 150, 30, 30);
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(94, 294);
  ctx.quadraticCurveTo(200, 220, 300, 294);
  ctx.lineTo(374, 294);
  ctx.closePath();
  ctx.fill();
  drawTree(ctx, 150, 294, 0.55, PALETTE.barn);
  // Wall clock showing 16:59 — one minute to dinner.
  ctx.fillStyle = '#f5f0e6';
  ellipse(ctx, 1060, 150, 62, 62);
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(1060, 150, 62, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1060, 150);
  ctx.lineTo(1060 + Math.cos(-0.4) * 34, 150 + Math.sin(-0.4) * 34);
  ctx.moveTo(1060, 150);
  ctx.lineTo(1060 + Math.cos(1.62) * 48, 150 + Math.sin(1.62) * 48);
  ctx.stroke();
  text(ctx, '16:59', 1060, 232, 26, '#ffe9c9');
  // The chef's shadow looming on the right wall.
  ctx.fillStyle = 'rgba(20, 8, 4, 0.55)';
  ctx.beginPath();
  ctx.ellipse(1150, 420, 90, 180, 0.12, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1150, 210, 62, 70, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1180, 130, 46, 26, 0.2, 0, TAU);
  ctx.fill();
  // The long dining table, set for Thanksgiving, in chaos.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(180, 520, 920, 26);
  ctx.fillRect(240, 546, 26, 130);
  ctx.fillRect(1014, 546, 26, 130);
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(180, 508, 920, 16);
  // Candles, a gravy boat, a pumpkin centrepiece, scattered corn.
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(300, 462, 8, 46);
  ctx.fillStyle = '#ffb03a';
  ellipse(ctx, 304, 458, 5, 8);
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(940, 462, 8, 46);
  ctx.fillStyle = '#ffb03a';
  ellipse(ctx, 944, 458, 5, 8);
  drawPumpkin(ctx, 640, 512, 34);
  ctx.fillStyle = PALETTE.corn;
  ellipse(ctx, 420, 506, 12, 6);
  ellipse(ctx, 850, 506, 12, 6);
  // The silver platter in the middle — and Tilly peeking over it, panicked.
  ctx.fillStyle = '#c9d2de';
  ellipse(ctx, 640, 506, 150, 20);
  ctx.fillStyle = '#f4f8ff';
  ellipse(ctx, 620, 500, 110, 12);
  ctx.save();
  ctx.translate(640, 470);
  ctx.fillStyle = PALETTE.tillyHead;
  ellipse(ctx, 0, 0, 34, 30);
  ctx.fillStyle = PALETTE.tillyBeak;
  ctx.beginPath();
  ctx.moveTo(26, -4);
  ctx.lineTo(56, 4);
  ctx.lineTo(26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.tillyWattle;
  ellipse(ctx, 28, 20, 8, 13);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 8, -10, 15, 17);
  ellipse(ctx, -16, -8, 12, 14);
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, 12, -10, 5, 7);
  ellipse(ctx, -14, -8, 4, 6);
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -32);
  ctx.lineTo(20, -34);
  ctx.stroke();
  ctx.restore();
  // A few tail feathers poking up behind the platter.
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.translate(560 + i * 26, 492);
    ctx.rotate(-0.5 + i * 0.4);
    ctx.fillStyle = PALETTE.tillyTail[i];
    ctx.beginPath();
    ctx.ellipse(0, -22, 8, 24, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  drawParticles(ctx, world);
  // Logo and PLAY.
  drawLogo(ctx, 640, 150, 0.92);
  drawWoodenButton(ctx, PLAY_BUTTON, 'PLAY', 'Space / click to run');
  text(ctx, 'Jump: Space / W      Dash: Shift / X      Slide: S / Down', 640, 660, 17, '#ffe9c9');
}

function drawStatsBoard(ctx, world, best, x, y, w) {
  ctx.fillStyle = 'rgba(46, 33, 24, 0.82)';
  roundRect(ctx, x, y, w, 218, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 218, 12);
  ctx.stroke();
  text(ctx, 'RUN REPORT', x + w / 2, y + 26, 20, '#ffd98a');
  const rows = [
    ['Distance', `${Math.floor(world.distanceM)} m / 1000 m`],
    ['Score', `${world.score}`],
    ['Corn', `${world.corn}`],
    ['Pies', `${world.pies}`],
    ['Sabotage', `${world.sabotages}  (best combo x${world.maxCombo})`],
    ['Best score', `${Math.max(best, world.score)}`],
  ];
  rows.forEach((row, i) => {
    const ry = y + 56 + i * 26;
    text(ctx, row[0], x + 18, ry, 16, PALETTE.muted, 'left');
    text(ctx, row[1], x + w - 18, ry, 16, PALETTE.text, 'right');
  });
}

function drawCaught(ctx, world, best) {
  // A clean farmyard behind the scene — no chasing chef, no knife, no
  // floaters left over from the run: just Tilly, the platter and the chef.
  const zone = zoneAt(world.distanceM);
  drawSky(ctx, zone);
  drawHills(ctx, world.distPx);
  drawMidProps(ctx, world.distPx, zone);
  drawFenceLayer(ctx, world.distPx);
  drawGround(ctx, world.distPx, zone);
  ctx.fillStyle = 'rgba(74, 38, 16, 0.28)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Tilly sitting dazed on the silver platter, lettuce all around, the net
  // tangled over one wing; the chef stands hands on hips, relieved.
  const px = 340;
  const py = FIELD.groundY;
  ctx.fillStyle = '#c9d2de';
  ellipse(ctx, px, py - 6, 190, 26);
  ctx.fillStyle = '#f4f8ff';
  ellipse(ctx, px - 20, py - 12, 140, 16);
  ctx.fillStyle = '#7a9a3a';
  ellipse(ctx, px - 120, py - 16, 34, 12);
  ellipse(ctx, px + 130, py - 14, 30, 11);
  ellipse(ctx, px + 60, py - 20, 26, 10);
  // Tilly, sitting up, cross-eyed and dizzy.
  ctx.save();
  ctx.translate(px, py - 20);
  ctx.fillStyle = PALETTE.tillyBody;
  ellipse(ctx, 0, -34, 34, 32);
  ctx.fillStyle = PALETTE.tillyBelly;
  ellipse(ctx, 8, -26, 20, 18);
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.rotate(-0.4 + i * 0.4);
    ctx.fillStyle = PALETTE.tillyTail[i];
    ctx.beginPath();
    ctx.ellipse(-30, -40, 8, 26, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = PALETTE.tillyHead;
  ellipse(ctx, 6, -72, 17, 16);
  ctx.fillStyle = PALETTE.tillyBeak;
  ctx.beginPath();
  ctx.moveTo(20, -74);
  ctx.lineTo(40, -69);
  ctx.lineTo(20, -64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.tillyWattle;
  ellipse(ctx, 24, -60, 4, 7);
  // Crossed, dazed eyes.
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 0, -76, 7, 8);
  ellipse(ctx, 14, -76, 7, 8);
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, 4, -74, 2.5, 3);
  ellipse(ctx, 10, -74, 2.5, 3);
  // The net draped over her wing.
  ctx.strokeStyle = 'rgba(240,230,200,0.95)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-34, -58 + i * 10);
    ctx.lineTo(10, -64 + i * 10);
    ctx.stroke();
  }
  ctx.restore();
  // The chef, hands on hips, wiping his brow in relief.
  ctx.save();
  ctx.translate(920, py);
  ctx.fillStyle = PALETTE.chefPants;
  ctx.fillRect(-16, -96, 12, 96);
  ctx.fillRect(6, -96, 12, 96);
  ctx.fillStyle = PALETTE.chefShirt;
  ctx.beginPath();
  ctx.moveTo(-24, -168);
  ctx.lineTo(24, -168);
  ctx.lineTo(18, -92);
  ctx.lineTo(-18, -92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.chefApron;
  ctx.beginPath();
  ctx.moveTo(-19, -166);
  ctx.lineTo(19, -166);
  ctx.lineTo(15, -94);
  ctx.lineTo(-15, -94);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.chefSkin;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, -160);
  ctx.lineTo(-38, -120);
  ctx.moveTo(20, -160);
  ctx.lineTo(38, -120);
  ctx.stroke();
  ctx.fillStyle = PALETTE.chefSkin;
  ellipse(ctx, 0, -186, 17, 17);
  ctx.fillStyle = PALETTE.chefHat;
  ctx.beginPath();
  ctx.ellipse(0, -206, 19, 13, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-15, -208, 30, 8);
  ctx.fillStyle = '#1a1a1a';
  ellipse(ctx, -6, -188, 2.5, 3);
  ellipse(ctx, 8, -188, 2.5, 3);
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -196);
  ctx.lineTo(0, -194);
  ctx.moveTo(12, -196);
  ctx.lineTo(4, -194);
  ctx.stroke();
  ctx.fillStyle = '#7a2020';
  ctx.beginPath();
  ctx.arc(2, -176, 7, 0, Math.PI);
  ctx.fill();
  ctx.restore();
  textOutline(ctx, world.caughtReason === 'dinner' ? 'DINNER IS SERVED!' : 'CAUGHT!', 640, 92, 54, '#ffd94a', 'rgba(58,36,24,0.9)');
  text(ctx, world.caughtReason === 'dinner'
    ? 'The clock ran out — the table was set before Tilly reached the gate.'
    : 'The chef finally got his turkey. So close to the forest gate!', 640, 140, 20, '#ffe9c9');
  drawStatsBoard(ctx, world, best, 60, 300, 330);
  drawWoodenButton(ctx, AGAIN_BUTTON, 'PLAY AGAIN', 'or press Space');
}

function drawEscaped(ctx, world, best) {
  drawPlayWorld(ctx, world);
  ctx.fillStyle = 'rgba(74, 38, 16, 0.30)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Celebration: Tilly leaping through the gate, the flock cheering on the
  // far side, the chef face-down outside the fence, leaves bursting.
  const gateX = RUN_LENGTH_M * PX_PER_M - world.distPx + PLAYER_X;
  drawGate(ctx, world.distPx);
  drawFlockTurkey(ctx, 880, FIELD.groundY, world, 0);
  drawFlockTurkey(ctx, 980, FIELD.groundY, world, 2);
  drawFlockTurkey(ctx, 1080, FIELD.groundY, world, 4);
  drawFlockTurkey(ctx, 1180, FIELD.groundY, world, 1);
  // The chef, collapsed outside the fence, hat over his face.
  ctx.save();
  ctx.translate(90, FIELD.groundY);
  ctx.rotate(0.06);
  ctx.fillStyle = PALETTE.chefShirt;
  ellipse(ctx, 0, -18, 46, 16);
  ctx.fillStyle = PALETTE.chefApron;
  ellipse(ctx, 6, -20, 34, 12);
  ctx.fillStyle = PALETTE.chefSkin;
  ellipse(ctx, 52, -14, 13, 12);
  ctx.fillStyle = PALETTE.chefHat;
  ellipse(ctx, 52, -22, 15, 7);
  ctx.strokeStyle = PALETTE.chefPants;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-40, -8);
  ctx.lineTo(-58, 0);
  ctx.moveTo(-30, -6);
  ctx.lineTo(-44, 0);
  ctx.stroke();
  ctx.restore();
  // Tilly mid-celebration jump through the gate opening, low enough to
  // stay clear of the sign on the arch.
  const jumpY = 40 + Math.abs(Math.sin(world.time * 3)) * 50;
  drawTilly(ctx, gateX + 36, FIELD.groundY, jumpY, world, { celebrate: true });
  textOutline(ctx, 'FREE AT LAST!', 640, 88, 56, '#ffd94a', 'rgba(58,36,24,0.9)');
  text(ctx, 'Tilly made it to Freedom Forest — dinner will have to wait.', 640, 138, 20, '#ffe9c9');
  drawStatsBoard(ctx, world, best, 60, 180, 340);
  drawWoodenButton(ctx, AGAIN_BUTTON, 'PLAY AGAIN', 'or press Space');
}

// ---------------------------------------------------------------------------
// The play world: background, gate, obstacles, items, characters, particles.
// ---------------------------------------------------------------------------
function drawPlayWorld(ctx, world) {
  const zone = zoneAt(world.distanceM);
  drawSky(ctx, zone);
  drawHills(ctx, world.distPx);
  drawMidProps(ctx, world.distPx, zone);
  drawFenceLayer(ctx, world.distPx);
  drawGround(ctx, world.distPx, zone);
  drawGate(ctx, world.distPx);
  for (const ob of world.obstacles) {
    const screenX = ob.x - world.distPx + PLAYER_X;
    if (screenX < -320 || screenX > FIELD.width + 320) continue;
    if (ob.kind === KIND_KNIFE) drawKnife(ctx, ob, world);
    else if (ob.kind === KIND_OVEN) drawOven(ctx, ob, world);
    else if (ob.kind === KIND_PUDDLE) drawPuddle(ctx, ob, world);
    else if (ob.kind === KIND_PUMPKINS) drawPumpkins(ctx, ob, world, ob.smashed);
    else if (ob.kind === KIND_FENCE) drawFence(ctx, ob, world);
    else if (ob.kind === KIND_TABLE) drawTable(ctx, ob, world, ob.smashed);
    else if (ob.kind === KIND_BARREL) drawBarrel(ctx, ob, world, ob.smashed);
    else if (ob.kind === KIND_POT) drawPot(ctx, ob, world, ob.smashed);
  }
  for (const item of world.items) {
    if (item.taken) continue;
    const screenX = item.x - world.distPx + PLAYER_X;
    if (screenX < -60 || screenX > FIELD.width + 60) continue;
    if (item.kind === 'corn') drawCorn(ctx, item, world);
    else if (item.kind === 'pie') drawPie(ctx, item, world);
    else drawFeatherItem(ctx, item, world);
  }
  // The chef (and the dog, in the farmyard) trail behind Tilly.
  const chefX = PLAYER_X - world.chef.gapPx;
  if (world.dog.active) drawDog(ctx, chefX - 84, FIELD.groundY, world);
  if (chefX > -160) drawChef(ctx, chefX, FIELD.groundY, world);
  // Tilly.
  if (world.status !== STATUS_ESCAPED) {
    drawTilly(ctx, PLAYER_X - 24, FIELD.groundY, world.player.y, world);
  }
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
}

export function render(ctx, world, best) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (world.status === STATUS_TITLE) {
    drawTitle(ctx, world);
    return;
  }
  if (world.status === STATUS_CAUGHT) {
    drawCaught(ctx, world, best);
    return;
  }
  if (world.status === STATUS_ESCAPED) {
    drawEscaped(ctx, world, best);
    return;
  }
  drawPlayWorld(ctx, world);
  drawHud(ctx, world);
}
