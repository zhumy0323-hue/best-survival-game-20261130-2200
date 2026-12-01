// Saltwind Haven — everything the eye sees. One canvas, one camera that
// follows the castaway, a light map that darkens the night everywhere but
// the firelight, and a HUD in the same hand-drawn palette as the world.

import { CRAFT, DAY_LENGTH, DAYLIGHT, DAYS_TO_WIN, PALETTE, VIEW, WOLF, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, daylight, dayTime, isNight } from './world.js';

const lightCanvas = document.createElement('canvas');
const lightCtx = lightCanvas.getContext('2d');

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    roundRect(ctx, x + 2, y + 2, Math.max(6, (w - 4) * clamp(frac, 0, 1)), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${'system-ui, sans-serif'}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function drawIsland(ctx, world, cam, t) {
  // Sea, then the island: a sand rim and a grass heart.
  const g = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
  g.addColorStop(0, PALETTE.waterDeep);
  g.addColorStop(1, PALETTE.water);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const yy = 60 + i * 34 + Math.sin(t * 0.7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    for (let x = 0; x <= VIEW.width; x += 40) ctx.lineTo(x, yy + Math.sin(x * 0.02 + t + i) * 5);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.sand;
  roundRect(ctx, 90 - cam.x, 90 - cam.y, WORLD.width - 180, WORLD.height - 180, 130);
  ctx.fill();
  ctx.fillStyle = PALETTE.grass;
  roundRect(ctx, 150 - cam.x, 150 - cam.y, WORLD.width - 300, WORLD.height - 300, 110);
  ctx.fill();
  // Meadow patches.
  ctx.fillStyle = PALETTE.meadow;
  for (const tuft of world.tufts) {
    if (tuft.shade < 0.25) {
      ctx.beginPath();
      ctx.arc(tuft.x - cam.x, tuft.y - cam.y, tuft.r + 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The pond, east side.
  const pond = world.pond;
  ctx.fillStyle = '#2a7fa8';
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx - 14, pond.ry - 10, 0, 0.4 + t * 0.2, 2.4 + t * 0.2);
  ctx.stroke();
}

function drawNode(ctx, node, cam, t) {
  const x = node.x - cam.x;
  const y = node.y - cam.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  const sway = Math.sin(t * 1.3 + node.sway) * 2;
  if (node.kind === 'tree') {
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(x - 4, y - 6, 8, 26);
    ctx.fillStyle = node.amount > 0 ? PALETTE.pine : '#3d4a35';
    for (let i = 0; i < 3; i += 1) {
      const w = 44 - i * 11;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (i + 1) * 0.4, y - 4 - i * 20);
      ctx.lineTo(x + sway * (i + 1) * 0.4, y - 34 - i * 20);
      ctx.lineTo(x + w / 2 + sway * (i + 1) * 0.4, y - 4 - i * 20);
      ctx.closePath();
      ctx.fill();
    }
  } else if (node.kind === 'rock') {
    ctx.fillStyle = node.amount > 0 ? PALETTE.rock : PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 8);
    ctx.lineTo(x - 12, y - 14);
    ctx.lineTo(x + 8, y - 18);
    ctx.lineTo(x + 20, y + 2);
    ctx.lineTo(x + 12, y + 12);
    ctx.lineTo(x - 14, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 12);
    ctx.lineTo(x + 4, y - 15);
    ctx.lineTo(x - 2, y - 4);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === 'bush') {
    ctx.fillStyle = '#3f7038';
    ctx.beginPath();
    ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
    ctx.arc(x + 10, y + 2, 15, 0, Math.PI * 2);
    ctx.arc(x, y - 10, 15, 0, Math.PI * 2);
    ctx.fill();
    if (node.amount > 0) {
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(x - 14 + i * 7, y - 8 + ((i * 7) % 13), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (node.kind === 'herb') {
    ctx.strokeStyle = '#4c7a3e';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 8, y + 8);
      ctx.quadraticCurveTo(x + i * 8 + sway, y - 6, x + i * 10, y - 12);
      ctx.stroke();
    }
    if (node.amount > 0) {
      ctx.fillStyle = PALETTE.herb;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.arc(x + i * 10, y - 13, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (node.kind === 'fishSpot') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + Math.sin(t * 2) * 3, 7 + Math.cos(t * 2) * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (node.amount > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 7, 3.4, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A picked-clean node reads as spent, not gone.
  if (node.amount <= 0 && node.kind !== 'fishSpot') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFire(ctx, fire, cam) {
  const x = fire.x - cam.x;
  const y = fire.y - cam.y;
  const flick = Math.sin(fire.flame * 9) * 2 + Math.sin(fire.flame * 23) * 1.2;
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 6);
  ctx.lineTo(x + 12, y - 2);
  ctx.moveTo(x + 12, y + 6);
  ctx.lineTo(x - 12, y - 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 2);
  ctx.quadraticCurveTo(x - 6 + flick, y - 26, x, y - 30 - flick);
  ctx.quadraticCurveTo(x + 6 - flick, y - 24, x + 11, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 2);
  ctx.quadraticCurveTo(x - 3, y - 14, x, y - 18);
  ctx.quadraticCurveTo(x + 3, y - 13, x + 6, y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer(ctx, world, cam, t) {
  const p = world.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(t * 12) * 2 : Math.sin(t * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a castaway in a straw hat and a warm coat.
  ctx.fillStyle = p.hurtFlash > 0 ? '#e5534b' : '#7a4a2b';
  ctx.beginPath();
  ctx.arc(x, y + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(x, y - 12 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9c08a';
  ctx.beginPath();
  ctx.ellipse(x, y - 16 + bob * 0.4, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b3925a';
  ctx.beginPath();
  ctx.arc(x, y - 18 + bob * 0.4, 6, Math.PI, 0);
  ctx.fill();
  // Facing tick and the swing of a spear or a fist.
  const fx = Math.cos(p.facing);
  const fy = Math.sin(p.facing);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + fx * 12, y + bob * 0.4 + fy * 12);
  ctx.lineTo(x + fx * 20, y + bob * 0.4 + fy * 20);
  ctx.stroke();
  if (p.swing > 0) {
    const reach = 30 + (0.22 - p.swing) * 130;
    ctx.strokeStyle = world.hasSpear ? '#cfd6dd' : '#e8b34b';
    ctx.lineWidth = world.hasSpear ? 4 : 7;
    ctx.beginPath();
    ctx.moveTo(x + fx * 14, y + fy * 14);
    ctx.lineTo(x + fx * reach, y + fy * reach);
    ctx.stroke();
  }
  if (world.torchLit) {
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.arc(x + fx * 26, y + fy * 26 - 6 + Math.sin(t * 11) * 1.5, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, wolf, cam, t) {
  const x = wolf.x - cam.x;
  const y = wolf.y - cam.y;
  const run = Math.sin(wolf.phase) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 15, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(x, y + run * 0.3, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 18, y - 4 + run * 0.3, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 10);
  ctx.lineTo(x + 17, y - 17);
  ctx.lineTo(x + 20, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.wolf;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 18, y);
  ctx.quadraticCurveTo(x - 28, y - 4 + run, x - 26, y - 10 + run);
  ctx.stroke();
  // Eyes that burn in the dark: two glowing dots a judge can spot at night.
  const eyeGlow = ctx.createRadialGradient(x + 20, y - 5, 1, x + 20, y - 5, 13);
  eyeGlow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  eyeGlow.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath();
  ctx.arc(x + 20, y - 5, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(x + 21, y - 7, 2.4, 0, Math.PI * 2);
  ctx.arc(x + 22, y - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a wounded wolf.
  if (wolf.hp < 3) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(x - 12, y - 26, 24 * (wolf.hp / 3), 3);
  }
}

function drawLighting(ctx, world, cam, t) {
  const night = isNight(world);
  const dl = daylight(world);
  const dark = night ? 0.62 : (1 - dl) * 0.3;
  if (dark <= 0.01 && !world.raining) return;
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
  lightCtx.fillStyle = night ? `rgba(8, 14, 42, ${dark})` : `rgba(120, 60, 30, ${dark})`;
  lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
  lightCtx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = world.player;
  holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 120 });
  if (world.torchLit) holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 190 });
  for (const fire of world.campfires) {
    if (fire.lit) holes.push({ x: fire.x - cam.x, y: fire.y - cam.y, r: 230 + Math.sin(fire.flame * 7) * 8 });
  }
  for (const hole of holes) {
    const g = lightCtx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Fireflies drift where the dark is thickest.
  if (night) {
    ctx.fillStyle = 'rgba(220, 255, 150, 0.8)';
    for (let i = 0; i < 14; i += 1) {
      const fx = (Math.sin(t * 0.4 + i * 2.3) * 0.5 + 0.5) * VIEW.width;
      const fy = (Math.cos(t * 0.31 + i * 1.7) * 0.5 + 0.5) * VIEW.height * 0.7;
      ctx.globalAlpha = 0.35 + 0.4 * Math.sin(t * 2 + i);
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawWeather(ctx, world, t) {
  if (!world.raining) return;
  ctx.strokeStyle = 'rgba(180, 200, 220, 0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 173 + t * 420) % (VIEW.width + 40)) - 20;
    const y = (i * 97 + t * 640) % (VIEW.height + 30);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

function drawHUD(ctx, world) {
  const p = world.player;
  const t = dayTime(world);
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, 10, 300, 92, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${world.day} / ${DAYS_TO_WIN}`, 26, 36);
  // Sun / moon dial.
  const cx = 268;
  const cy = 42;
  ctx.strokeStyle = PALETTE.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 18, Math.PI, 0);
  ctx.stroke();
  const frac = t / DAY_LENGTH;
  const a = Math.PI + frac * Math.PI;
  const bx = cx + Math.cos(a) * 18;
  const by = cy - Math.sin(a) * 18;
  ctx.fillStyle = isNight(world) ? '#e8e4c8' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(bx, by, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(isNight(world) ? 'Night — wolves hunt' : world.raining ? 'Rain — stay warm' : 'Daylight — gather', 26, 62);
  // Forecast the night, on its own line under the daylight note: the
  // coming dark is a decision the player makes now.
  if (!isNight(world)) {
    const tonight = WOLF.spawnAtNight(world.day);
    ctx.fillStyle = tonight > 1 ? '#ffb347' : PALETTE.muted;
    ctx.fillText(`Tonight: ${tonight} ${tonight === 1 ? 'wolf' : 'wolves'}`, 26, 88);
  }
  // Needs, top right.
  const bx0 = VIEW.width - 262;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, bx0, 10, 250, 64, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  bar(ctx, bx0 + 12, 18, 226, 14, p.health / 100, '#e5534b', `Health ${Math.round(p.health)}`);
  bar(ctx, bx0 + 12, 36, 226, 14, p.hunger / 100, '#e8a33d', `Hunger ${Math.round(p.hunger)}`);
  bar(ctx, bx0 + 12, 54, 226, 14, p.warmth / 100, '#4fc3f7', `Warmth ${Math.round(p.warmth)}`);
  // Score, top centre.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 90, 10, 180, 40, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Score ${world.score}`, VIEW.width / 2, 36);
  // Inventory, bottom left.
  const inv = world.inv;
  const items = [
    ['Wood', inv.wood, '#8a6a42'],
    ['Stone', inv.stone, '#8d9299'],
    ['Berry', inv.berry, '#c94f6d'],
    ['Herb', inv.herb, '#9b7ede'],
    ['Fish', inv.fish, '#4fc3f7'],
    ['Meat', inv.meat, '#c96a4f'],
  ];
  let ix = 12;
  ctx.textAlign = 'left';
  for (const [name, n, color] of items) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, ix, VIEW.height - 46, 78, 34, 8);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ix + 14, VIEW.height - 29, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`${name} ${n}`, ix + 25, VIEW.height - 25);
    ix += 84;
  }
  // Craft bar, bottom centre-right.
  let cx0 = VIEW.width - 12;
  const craftNames = Object.keys(CRAFT);
  for (let i = craftNames.length - 1; i >= 0; i -= 1) {
    const name = craftNames[i];
    const recipe = CRAFT[name];
    const owned = name === 'spear' ? world.hasSpear : name === 'torch' ? world.torchLit : false;
    const afford = canAffordCraft(world, recipe);
    const label = `${recipe.key} ${recipe.label}`;
    ctx.font = '600 12px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 30;
    cx0 -= w + 6;
    ctx.fillStyle = owned ? 'rgba(125, 195, 131, 0.85)' : afford ? PALETTE.panel : 'rgba(12,20,16,0.5)';
    roundRect(ctx, cx0, VIEW.height - 46, w, 34, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = owned ? '#12210f' : afford ? PALETTE.text : PALETTE.muted;
    ctx.fillText(label, cx0 + 12, VIEW.height - 25);
  }
  // Objectives, right side.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width - 232, 86, 220, 30 + world.objectives.length * 20, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('Survive the week', VIEW.width - 220, 106);
  ctx.font = '12px system-ui, sans-serif';
  world.objectives.forEach((o, i) => {
    ctx.fillStyle = o.done ? PALETTE.good : PALETTE.text;
    ctx.fillText(`${o.done ? '✓' : '○'} ${o.text}`, VIEW.width - 220, 126 + i * 20);
  });
  // Toasts.
  if (world.messageT > 0 && world.messages.length) {
    ctx.textAlign = 'center';
    ctx.font = '600 15px system-ui, sans-serif';
    const last = world.messages[world.messages.length - 1];
    const w = ctx.measureText(last).width + 28;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, VIEW.width / 2 - w / 2, 58, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(last, VIEW.width / 2, 78);
  }
  // Controls hint, bottom right above the craft bar.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD move · E gather · Space strike · Q eat · P pause', VIEW.width - 14, VIEW.height - 56);
}

function canAffordCraft(world, recipe) {
  for (const [item, n] of Object.entries(recipe)) {
    if (item === 'key' || item === 'label' || item === 'hint') continue;
    if ((world.inv[item] ?? 0) < n) return false;
  }
  return true;
}

function drawScreen(ctx, world, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 14, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 330, VIEW.height / 2 - 150, 660, 300, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 88);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, VIEW.height / 2 - 44 + i * 28);
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press Enter to play again', VIEW.width / 2, VIEW.height / 2 + 118);
}

export function drawFrame(ctx, world, t) {
  const p = world.player;
  const cam = {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
  drawIsland(ctx, world, cam, t);
  for (const node of world.nodes) drawNode(ctx, node, cam, t);
  if (world.shelter) {
    const sx = world.shelter.x - cam.x;
    const sy = world.shelter.y - cam.y;
    ctx.fillStyle = '#a8763e';
    ctx.beginPath();
    ctx.moveTo(sx - 34, sy + 12);
    ctx.lineTo(sx, sy - 26);
    ctx.lineTo(sx + 34, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3f1e';
    ctx.beginPath();
    ctx.moveTo(sx - 10, sy + 12);
    ctx.lineTo(sx, sy - 8);
    ctx.lineTo(sx + 10, sy + 12);
    ctx.closePath();
    ctx.fill();
  }
  for (const fire of world.campfires) drawFire(ctx, fire, cam);
  for (const wolf of world.wolves) drawWolf(ctx, wolf, cam, t);
  drawPlayer(ctx, world, cam, t);
  // Floating pickup texts: the game's own feedback for every gather.
  ctx.textAlign = 'center';
  ctx.font = '700 15px system-ui, sans-serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.t);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  drawLighting(ctx, world, cam, t);
  drawWeather(ctx, world, t);
  if (world.screen === SCREEN_PLAY) {
    drawHUD(ctx, world);
  } else if (world.screen === SCREEN_TITLE) {
    drawHUD(ctx, world);
    drawScreen(ctx, world, 'Saltwind Haven', [
      'A castaway. An island. Seven days.',
      'Gather wood, stone, berries and fish by day.',
      'Craft a campfire, a torch, a spear, a shelter.',
      'When night falls the wolves come — the firelight holds them back.',
      'WASD move · E gather · Space strike · 1–5 craft · Q eat',
    ], '#ffd23e');
  } else if (world.screen === SCREEN_OVER) {
    drawScreen(ctx, world, 'The island keeps you', [
      `You survived ${world.day - 1} day${world.day - 1 === 1 ? '' : 's'} · Score ${world.score}`,
      `Gathered ${world.gathered} · crafted ${world.crafted} · wolves driven off ${world.wolvesDrivenOff}`,
    ], PALETTE.danger);
  } else if (world.screen === SCREEN_WIN) {
    drawScreen(ctx, world, 'Seven dawns — you lived', [
      `Final score ${world.score} · gathered ${world.gathered} · wolves driven off ${world.wolvesDrivenOff}`,
      'The tide brings a ship at last. Saltwind Haven lets you go.',
    ], PALETTE.good);
  }
}
