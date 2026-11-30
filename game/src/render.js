// Everything drawn: the Ember Falls arena, the two fighters, the HUD and
// every screen (title, how to play, fight, pause, round end, match end).
// All art is canvas shapes — no image files, no fonts loaded from anywhere.

import { FIELD, MAX_HEALTH, MOVES, PHYSICS, ROUND_TIME } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH_END, PHASE_ROUND_END } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

/** Create a renderer for a canvas; draw() paints one frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  /** Fit the 1280x720 stage into the window, letterboxed. */
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
    return { scale, offsetX, offsetY };
  }

  function button(x, y, w, h, label, accent) {
    ctx.fillStyle = accent ? '#e8542f' : '#2e2145';
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = accent ? '#ffd23e' : '#6b4f92';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5efe6';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStage(time) {
    // Dusk sky over Ember Falls: a low sun, two ridges, lantern posts.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, '#2b1a4d');
    sky.addColorStop(0.55, '#7a2e5d');
    sky.addColorStop(1, '#e8542f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);

    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(640, 300, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 62, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 300, 110, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4a2a63';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.lineTo(180, 330); ctx.lineTo(360, 470); ctx.lineTo(560, 360);
    ctx.lineTo(760, 470); ctx.lineTo(980, 320); ctx.lineTo(1180, 470);
    ctx.lineTo(1280, 420); ctx.lineTo(1280, FIELD.groundY); ctx.lineTo(0, FIELD.groundY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#33204a';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(240, 420); ctx.lineTo(480, 520); ctx.lineTo(720, 430);
    ctx.lineTo(960, 520); ctx.lineTo(1280, 440); ctx.lineTo(1280, FIELD.groundY);
    ctx.lineTo(0, FIELD.groundY);
    ctx.closePath();
    ctx.fill();

    // Stone floor with a centre emblem.
    ctx.fillStyle = '#3a2b52';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = '#241a33';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, FIELD.groundY + 58, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(640, FIELD.groundY + 22);
    ctx.lineTo(640, FIELD.groundY + 94);
    ctx.moveTo(604, FIELD.groundY + 58);
    ctx.lineTo(676, FIELD.groundY + 58);
    ctx.stroke();

    // Paper lanterns swaying gently at the arena edges.
    for (const lx of [110, 1170]) {
      const sway = Math.sin(time * 1.2 + lx) * 4;
      ctx.strokeStyle = '#1c1428';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(lx, FIELD.groundY - 150);
      ctx.lineTo(lx, FIELD.groundY);
      ctx.stroke();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(lx + sway, FIELD.groundY - 118, 20, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8542f';
      ctx.fillRect(lx + sway - 20, FIELD.groundY - 126, 40, 6);
      ctx.fillRect(lx + sway - 20, FIELD.groundY - 98, 40, 6);
    }
  }

  /** One fighter, drawn from its state: idle sway, walk cycle, jump, block, attack poses, hit flash, KO. */
  function drawFighter(f, time) {
    const def = f.def;
    const crouch = f.state === 'crouch' || f.state === 'block';
    const h = crouch ? PHYSICS.fighterHeight * 0.72 : PHYSICS.fighterHeight;
    const bob = f.state === 'idle' ? Math.sin(time * 3 + f.x) * 3 : 0;
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 10 : 0;
    ctx.save();
    ctx.translate(f.x, f.y - bob);
    ctx.scale(f.facing, 1);

    if (f.state === 'ko') {
      // Lying flat on the floor.
      ctx.translate(0, -14);
      ctx.rotate(0.12);
      drawBody(f, def, 132, 46, time, walkSwing);
      ctx.restore();
      return;
    }

    if (f.state === 'hit' && f.flash > 0) {
      ctx.globalAlpha = 0.65;
    }
    drawBody(f, def, 64, h, time, walkSwing);
    ctx.restore();
  }

  /** The body itself, drawn facing right in local space. */
  function drawBody(f, def, w, h, time, walkSwing) {
    const legH = h * 0.42;
    const torsoH = h * 0.34;
    const headR = h * 0.16;
    const top = -h;

    // Legs: a wide fighting stance, stepping when walking.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-14 + walkSwing * 0.4, -legH, 16, legH);
    ctx.fillRect(2 - walkSwing * 0.4, -legH, 16, legH);
    ctx.fillStyle = def.body;
    ctx.fillRect(-16 + walkSwing * 0.4, -legH, 20, legH - 6);
    ctx.fillRect(0 - walkSwing * 0.4, -legH, 20, legH - 6);

    // Torso with a belt sash.
    ctx.fillStyle = def.body;
    roundRect(-22, top + headR * 2, 44, torsoH, 8);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-22, top + headR * 2 + torsoH - 8, 44, 8);

    // Arms: guard up when blocking, extended when attacking.
    ctx.fillStyle = def.dark;
    if (f.state === 'block') {
      ctx.fillRect(14, top + headR * 2 + 4, 26, 12);
      ctx.fillRect(14, top + headR * 2 + 18, 26, 12);
    } else if (f.state === 'attack' && f.move) {
      const m = MOVES[f.move];
      const extend = f.moveTime >= m.startup ? 1 : 0.35;
      const reach = (f.move === 'jab' ? 46 : f.move === 'heavy' ? 66 : 58) * extend;
      ctx.fillStyle = f.move === 'special' ? def.bright : def.body;
      ctx.fillRect(12, top + headR * 2 + 8, reach, 14);
      ctx.beginPath();
      ctx.arc(12 + reach, top + headR * 2 + 15, 10, 0, Math.PI * 2);
      ctx.fill();
      // The other arm stays tucked.
      ctx.fillStyle = def.dark;
      ctx.fillRect(-6, top + headR * 2 + 22, 22, 12);
    } else {
      ctx.fillRect(12, top + headR * 2 + 6, 24, 12);
      ctx.fillRect(-4, top + headR * 2 + 20, 22, 12);
    }

    // Head with each fighter's own crest: Ember's flame spikes, Tide's wave fin.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.arc(4, top + headR, headR + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.hair;
    if (def.id === 'ember') {
      ctx.beginPath();
      ctx.moveTo(-12, top + headR - 4);
      ctx.lineTo(-4, top - headR - 16);
      ctx.lineTo(2, top + headR - 8);
      ctx.lineTo(10, top - headR - 20);
      ctx.lineTo(18, top + headR - 6);
      ctx.lineTo(20, top + headR + 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-14, top + headR + 2);
      ctx.quadraticCurveTo(4, top - headR - 18, 24, top + headR - 2);
      ctx.quadraticCurveTo(6, top + headR - 10, -14, top + headR + 2);
      ctx.fill();
    }
    // Eye, determined.
    ctx.fillStyle = '#171224';
    ctx.fillRect(10, top + headR - 4, 6, 4);

    // Hit flash: a white overlay for the freeze frames after a hit.
    if (f.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      roundRect(-22, top, 48, h, 8);
      ctx.fill();
    }
  }

  function drawHealthBar(x, y, w, health, colour, flip) {
    ctx.fillStyle = '#241a33';
    roundRect(x, y, w, 26, 6);
    ctx.fill();
    const frac = Math.max(0, health / MAX_HEALTH);
    const barW = (w - 6) * frac;
    ctx.fillStyle = health <= 25 ? '#ff2e4d' : colour;
    ctx.beginPath();
    if (flip) {
      roundRect(x + 3 + (w - 6 - barW), y + 3, barW, 20, 4);
    } else {
      roundRect(x + 3, y + 3, barW, 20, 4);
    }
    ctx.fill();
    ctx.strokeStyle = '#6b4f92';
    ctx.lineWidth = 2;
    roundRect(x, y, w, 26, 6);
    ctx.stroke();
  }

  function drawHud(match) {
    const [a, b] = match.fighters;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ff7a1a';
    ctx.fillText('P1  EMBER', 48, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#2ec4d8';
    ctx.fillText('TIDE  P2', FIELD.width - 48, 44);
    drawHealthBar(48, 56, 480, a.health, '#ff7a1a', false);
    drawHealthBar(FIELD.width - 48 - 480, 56, 480, b.health, '#2ec4d8', true);

    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.wins ? '#ffd23e' : '#3a2b52';
      ctx.beginPath(); ctx.arc(64 + i * 26, 102, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < b.wins ? '#ffd23e' : '#3a2b52';
      ctx.beginPath(); ctx.arc(FIELD.width - 64 - i * 26, 102, 8, 0, Math.PI * 2); ctx.fill();
    }

    // Timer in the middle.
    ctx.fillStyle = '#171224';
    roundRect(588, 44, 104, 52, 8);
    ctx.fill();
    ctx.strokeStyle = '#6b4f92';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = match.timer <= 10 ? '#ff2e4d' : '#f5efe6';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), 640, 82);

    // Special cooldown dots under each bar.
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9a8cc';
    ctx.fillText(a.specialCooldown > 0 ? `${a.def.specialName}: ${a.specialCooldown.toFixed(1)}s` : `${a.def.specialName}: READY`, 48, 128);
    ctx.textAlign = 'right';
    ctx.fillText(b.specialCooldown > 0 ? `${b.def.specialName}: ${b.specialCooldown.toFixed(1)}s` : `${b.def.specialName}: READY`, FIELD.width - 48, 128);
  }

  function drawParticles(match) {
    for (const p of match.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      ctx.fillStyle = '#5fd4e8';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 30, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a5f3ff';
      ctx.beginPath();
      ctx.ellipse(p.x - 8, p.y - 6, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBanner(text, sub, colour) {
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(text, FIELD.width / 2, 330);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.fillStyle = '#f5efe6';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText(sub, FIELD.width / 2, 380);
    }
  }

  function drawTitle(match, time) {
    drawStage(time);
    // Both fighters idle on the stage behind the title.
    const [a, b] = match.fighters;
    drawFighter({ ...a, state: 'idle', x: 420, y: FIELD.groundY, facing: 1 }, time);
    drawFighter({ ...b, state: 'idle', x: 860, y: FIELD.groundY, facing: -1 }, time);
    ctx.fillStyle = 'rgba(23, 18, 36, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText('EMBER FALLS', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f5efe6';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('EMBER  vs  TIDE — a two-player fighting game', FIELD.width / 2, 310);
    ctx.fillStyle = '#b9a8cc';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Best of 3 rounds · 60 seconds a round · First to 2 rounds wins', FIELD.width / 2, 352);
    button(440, 420, 400, 64, 'START FIGHT', true);
    button(440, 500, 400, 64, 'HOW TO PLAY', false);
    ctx.fillStyle = '#b9a8cc';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P1 keyboard left · P2 keyboard right · Click a button or press Space', FIELD.width / 2, 610);
    return [
      { x: 440, y: 420, w: 400, h: 64, onClick: () => {} },
      { x: 440, y: 500, w: 400, h: 64, onClick: () => {} },
    ];
  }

  function drawHowTo() {
    ctx.fillStyle = '#171224';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('HOW TO PLAY', FIELD.width / 2, 110);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff7a1a';
    ctx.fillText('PLAYER 1 — EMBER, the Flame Brawler', 120, 180);
    ctx.fillStyle = '#2ec4d8';
    ctx.fillText('PLAYER 2 — TIDE, the Wave Duelist', 700, 180);
    ctx.fillStyle = '#f5efe6';
    ctx.font = '22px system-ui, sans-serif';
    const p1 = ['A / D — move', 'W — jump', 'S — block / crouch (hold)', 'E — dash', 'F — Jab (fast, short)', 'G — Heavy (slow, long)', 'H — Special: Flame Lunge'];
    const p2 = ['Arrow keys — move / jump / block', 'Numpad 0 — dash', ', — Jab (fast, short)', '. — Heavy (slow, long)', '/ — Special: Wave Burst', 'Numpad 1 / 2 / 3 — attacks too', 'Block (hold) takes chip damage only'];
    p1.forEach((line, i) => ctx.fillText(line, 120, 224 + i * 36));
    p2.forEach((line, i) => ctx.fillText(line, 700, 224 + i * 36));
    ctx.fillStyle = '#b9a8cc';
    ctx.font = '21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Jab is fast but short; Heavy reaches further and hits harder but recovers slowly.', FIELD.width / 2, 500);
    ctx.fillText('Specials have a 3 second cooldown. Blocking reads the attack — but watch the chip damage.', FIELD.width / 2, 532);
    ctx.fillText('P or Esc pauses. First to win 2 rounds takes the match.', FIELD.width / 2, 564);
    button(440, 600, 400, 60, 'BACK TO TITLE', true);
    return [{ x: 440, y: 600, w: 400, h: 60, onClick: () => {} }];
  }

  /** Paint one frame. Returns the clickable buttons for this screen. */
  function draw(match, screen, time) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#171224';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
    const shakeY = match.shake > 0 ? (Math.random() - 0.5) * match.shake : 0;
    ctx.setTransform(scale, 0, 0, scale, offsetX + shakeX * scale, offsetY + shakeY * scale);

    if (screen === SCREEN_TITLE) return drawTitle(match, time);
    if (screen === SCREEN_HOWTO) return drawHowTo();

    drawStage(time);
    drawProjectiles(match);
    const [a, b] = match.fighters;
    // The fighter further back draws first.
    if (a.y < b.y) { drawFighter(a, time); drawFighter(b, time); }
    else { drawFighter(b, time); drawFighter(a, time); }
    drawParticles(match);
    drawHud(match);

    if (screen === SCREEN_PLAY) {
      if (match.phase === PHASE_INTRO) {
        drawBanner(match.banner, match.phaseTime > 0.9 ? 'FIGHT!' : '', '#ffd23e');
      }
      if (match.phase === PHASE_KO) {
        drawBanner('K.O.', match.subBanner, '#ff2e4d');
      }
      // Pause button, top-right corner under the bar.
      button(1180, 140, 52, 36, 'II', false);
      return [{ x: 1180, y: 140, w: 52, h: 36, onClick: () => {} }];
    }

    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(23, 18, 36, 0.7)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawBanner('PAUSED', 'P or Esc to resume', '#f5efe6');
      button(440, 420, 400, 64, 'RESUME', true);
      button(440, 500, 400, 64, 'QUIT TO TITLE', false);
      return [
        { x: 440, y: 420, w: 400, h: 64, onClick: () => {} },
        { x: 440, y: 500, w: 400, h: 64, onClick: () => {} },
      ];
    }

    if (screen === SCREEN_ROUND_END) {
      const winner = match.winner !== null ? match.fighters[match.winner] : null;
      drawBanner(
        match.winner === null ? 'DRAW' : `${winner.def.name} TAKES ROUND ${match.round}`,
        'Next round starts in a moment…',
        winner ? winner.def.body : '#f5efe6',
      );
      return [];
    }

    if (screen === SCREEN_MATCH_END) {
      const winner = match.fighters[match.matchWinner];
      ctx.fillStyle = 'rgba(23, 18, 36, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawBanner(`${winner.def.name} WINS`, `the match, ${winner.wins} rounds to ${match.fighters[1 - match.matchWinner].wins}`, winner.def.body);
      button(440, 420, 400, 64, 'REMATCH', true);
      button(440, 500, 400, 64, 'BACK TO TITLE', false);
      return [
        { x: 440, y: 420, w: 400, h: 64, onClick: () => {} },
        { x: 440, y: 500, w: 400, h: 64, onClick: () => {} },
      ];
    }

    return [];
  }

  return { draw, resize, getTransform: () => ({ scale, offsetX, offsetY }) };
}
