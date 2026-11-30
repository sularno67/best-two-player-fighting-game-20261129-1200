// The match: two fighters, a round timer, rounds, hit resolution, the wave
// projectile, particles and hit-stop. Pure step logic — no canvas, no sound —
// so the screenshot scenes can drive it with scripted inputs.

import {
  FIELD, MAX_HEALTH, MOVES, PHYSICS, ROUNDS_TO_WIN, ROUND_TIME, STEP,
} from './config.js';
import {
  STATE_HIT, STATE_KO, attackBox, bodyBox, boxesOverlap, createFighter,
  isBusy, moveIsActive, resetFighter, updateFighter,
} from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

/** A fresh match: both fighters at their marks, round 1 about to be announced. */
export function createMatch(defs) {
  return {
    fighters: [
      createFighter(defs[0], FIELD.width / 2 - 260, 1),
      createFighter(defs[1], FIELD.width / 2 + 260, -1),
    ],
    round: 1,
    phase: PHASE_INTRO,
    phaseTime: 0,
    timer: ROUND_TIME,
    timerAcc: 0,
    winner: null, // fighter index, or null while the round is live
    matchWinner: null,
    hitStop: 0, // frozen frames after a hit lands
    shake: 0, // screen-shake strength, decays each frame
    slowmo: 0, // KO slow-motion time left
    particles: [],
    projectiles: [],
    banner: 'ROUND 1',
    subBanner: '',
    events: [], // one-frame events for sound: 'hit', 'block', 'ko', 'jump', 'dash', 'special'
  };
}

/** Reset the fighters for a new round, keeping wins and the round count. */
export function startRound(match) {
  const [a, b] = match.fighters;
  resetFighter(a, FIELD.width / 2 - 260, 1);
  resetFighter(b, FIELD.width / 2 + 260, -1);
  match.phase = PHASE_INTRO;
  match.phaseTime = 0;
  match.timer = ROUND_TIME;
  match.timerAcc = 0;
  match.winner = null;
  match.hitStop = 0;
  match.shake = 0;
  match.slowmo = 0;
  match.projectiles = [];
  match.banner = `ROUND ${match.round}`;
  match.subBanner = 'FIGHT!';
}

/** Begin a whole new match (rematch): wins and rounds reset too. */
export function resetMatch(match) {
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  match.round = 1;
  match.matchWinner = null;
  startRound(match);
}

/** A burst of sparks at (x, y) in the given colour. */
export function spawnSparks(match, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 320;
    match.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.22 + Math.random() * 0.22,
      maxLife: 0.44,
      colour,
      size: 3 + Math.random() * 5,
    });
  }
}

/** Tide's special throws a wave that travels across the stage. */
function spawnWave(match, f) {
  match.projectiles.push({
    x: f.x + f.facing * 60,
    y: f.y - 84,
    vx: f.facing * 620,
    owner: f === match.fighters[0] ? 0 : 1,
    life: 1.1,
    damage: MOVES.special.damage,
  });
  match.events.push('special');
}

/**
 * Land one hit on `defender` from `attacker`'s move. A blocking defender
 * takes only chip damage and no stagger; anyone else takes the full hit,
 * is knocked back and staggers. Returns 'hit' or 'block'.
 */
export function applyHit(match, attacker, defender, moveKey) {
  const m = MOVES[moveKey];
  const blocking = defender.state === 'block' && defender.onGround;
  const box = bodyBox(defender);
  const hitY = box.y + box.h / 2;
  if (blocking) {
    defender.health = Math.max(0, defender.health - m.chip);
    defender.x += attacker.facing * 14;
    spawnSparks(match, defender.x - attacker.facing * 30, hitY, '#9fd8ff', 6);
    match.events.push('block');
    match.hitStop = 2;
    return 'block';
  }
  defender.health = Math.max(0, defender.health - m.damage);
  defender.state = STATE_HIT;
  defender.stateTime = 0;
  defender.flash = 6;
  defender.vx = attacker.facing * m.knockback;
  defender.move = null;
  spawnSparks(match, defender.x - attacker.facing * 30, hitY, '#ffd23e', moveKey === 'jab' ? 8 : 16);
  match.events.push('hit');
  match.hitStop = m.hitstop;
  match.shake = Math.max(match.shake, m.shake);
  return 'hit';
}

/** End the round: the winner takes the round, the match may be over. */
function endRound(match, winnerIndex) {
  const loser = match.fighters[1 - winnerIndex];
  const winner = match.fighters[winnerIndex];
  match.winner = winnerIndex;
  loser.state = STATE_KO;
  loser.stateTime = 0;
  loser.vx = winner.facing * 120;
  winner.wins += 1;
  match.phase = PHASE_KO;
  match.phaseTime = 0;
  match.slowmo = 1.0;
  match.shake = 12;
  match.banner = 'K.O.';
  match.subBanner = `${winner.def.name} takes round ${match.round}`;
  match.events.push('ko');
  if (winner.wins >= ROUNDS_TO_WIN) match.matchWinner = winnerIndex;
}

/** One fixed step of the match from both players' inputs for this frame. */
export function stepMatch(match, input1, input2, dt) {
  const [a, b] = match.fighters;
  match.events.length = 0;

  if (match.phase === PHASE_INTRO) {
    match.phaseTime += dt;
    if (match.phaseTime > 1.6) {
      match.phase = PHASE_FIGHT;
      match.phaseTime = 0;
      match.banner = '';
    }
    return;
  }

  if (match.phase === PHASE_KO) {
    match.phaseTime += dt;
    if (match.slowmo > 0) {
      match.slowmo -= dt;
      // Slow motion: fighters barely move while the KO lands.
      a.x += a.vx * dt * 0.15;
      b.x += b.vx * dt * 0.15;
      if (match.slowmo <= 0) match.phase = PHASE_ROUND_END;
      return;
    }
    return;
  }

  if (match.phase === PHASE_ROUND_END || match.phase === PHASE_MATCH_END) {
    match.phaseTime += dt;
    return;
  }

  // Hit-stop freezes the whole scene for a few frames after a hit lands.
  if (match.hitStop > 0) {
    match.hitStop -= 1;
    return;
  }
  if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.6);

  // The round timer ticks down; a time-out goes to the healthier fighter.
  match.timerAcc += dt;
  if (match.timerAcc >= 1) {
    match.timerAcc -= 1;
    match.timer -= 1;
    if (match.timer <= 0) {
      match.timer = 0;
      if (a.health === b.health) {
        // A drawn round: both fighters lose nothing, the round replays.
        match.banner = 'DRAW';
        match.subBanner = 'Round replayed';
        match.phase = PHASE_ROUND_END;
        match.phaseTime = 0;
        match.winner = null;
        return;
      }
      endRound(match, a.health > b.health ? 0 : 1);
      return;
    }
  }

  // Fighters always face each other.
  a.facing = a.x < b.x ? 1 : -1;
  b.facing = b.x < a.x ? 1 : -1;

  const evA = updateFighter(a, input1, dt);
  const evB = updateFighter(b, input2, dt);
  for (const ev of [evA, evB]) {
    if (ev.jumped) match.events.push('jump');
    if (ev.dashed) match.events.push('dash');
    if (ev.attacked) match.events.push(ev.attacked === 'special' ? 'special' : 'swing');
  }

  // Tide's special is a projectile: it leaves on the first active frame.
  for (const [f, ev] of [[a, evA], [b, evB]]) {
    if (ev.attacked === 'special' && f.def.id === 'tide' && !f.moveHit) {
      spawnWave(match, f);
      f.moveHit = true;
    }
  }

  // Bodies cannot overlap: push the fighters apart.
  const minGap = PHYSICS.fighterWidth * 0.9;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
    a.x = Math.max(60 + PHYSICS.fighterWidth / 2, a.x);
    b.x = Math.min(FIELD.width - 60 - PHYSICS.fighterWidth / 2, b.x);
  }

  // Resolve melee hits: an active swing whose box meets the other's body.
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.state !== 'attack' || !attacker.move || attacker.moveHit) continue;
    if (!moveIsActive(attacker)) continue;
    // Ember's special hits with the lunge itself, Tide's with the wave.
    if (attacker.move === 'special' && attacker.def.id === 'tide') continue;
    if (boxesOverlap(attackBox(attacker), bodyBox(defender))) {
      attacker.moveHit = true;
      applyHit(match, attacker, defender, attacker.move);
      if (defender.health <= 0) {
        endRound(match, attacker === a ? 0 : 1);
        return;
      }
    }
  }

  // Resolve travelling waves.
  for (let i = match.projectiles.length - 1; i >= 0; i -= 1) {
    const p = match.projectiles[i];
    p.x += p.vx * dt;
    p.life -= dt;
    const defender = match.fighters[1 - p.owner];
    if (p.life <= 0 || p.x < 40 || p.x > FIELD.width - 40) {
      match.projectiles.splice(i, 1);
      continue;
    }
    const waveBox = { x: p.x - 26, y: p.y - 30, w: 52, h: 60 };
    if (boxesOverlap(waveBox, bodyBox(defender)) && defender.state !== STATE_KO) {
      match.projectiles.splice(i, 1);
      // A wave is Tide's special: reuse its damage through applyHit.
      const before = defender.health;
      applyHit(match, match.fighters[p.owner], defender, 'special');
      if (defender.health <= 0 && before > 0) endRound(match, p.owner);
    }
  }

  // Particles fade and fall.
  for (let i = match.particles.length - 1; i >= 0; i -= 1) {
    const p = match.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    if (p.life <= 0) match.particles.splice(i, 1);
  }
}

/** Move on from a finished round: next round, or the match-end screen. */
export function advanceAfterRound(match) {
  if (match.matchWinner !== null) {
    match.phase = PHASE_MATCH_END;
    match.phaseTime = 0;
    match.banner = `${match.fighters[match.matchWinner].def.name} WINS`;
    match.subBanner = 'the match';
    return;
  }
  if (match.winner === null) {
    // A draw replays the same round number.
    startRound(match);
    return;
  }
  match.round += 1;
  startRound(match);
}

export { STEP };
