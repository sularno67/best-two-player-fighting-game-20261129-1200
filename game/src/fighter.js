// One fighter: its body, its state machine and its movement physics.
// Combat resolution (hits, blocks, damage) lives in combat.js; this file
// only knows how a fighter stands, walks, jumps, dashes and swings.

import { FIELD, MOVES, PHYSICS } from './config.js';

/** Fighter states: idle, walk, jump, crouch, block, attack, hit, ko. */
export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_BLOCK = 'block';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';

/** A fresh fighter standing on the ground, facing the other fighter. */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    state: STATE_IDLE,
    stateTime: 0,
    health: 100,
    wins: 0,
    move: null, // the MOVES key of the attack in progress, or null
    moveTime: 0, // frames since the attack started
    moveHit: false, // whether this swing has already landed
    specialCooldown: 0,
    dashCooldown: 0,
    dashTime: 0,
    onGround: true,
    walkCycle: 0,
    flash: 0, // frames of white hit-flash left
  };
}

/** Put a fighter back at its start spot for a new round, keeping its wins. */
export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.state = STATE_IDLE;
  f.stateTime = 0;
  f.health = 100;
  f.move = null;
  f.moveTime = 0;
  f.moveHit = false;
  f.specialCooldown = 0;
  f.dashCooldown = 0;
  f.dashTime = 0;
  f.onGround = true;
  f.flash = 0;
}

/** True while an attack is in its active (hitting) frames. */
export function moveIsActive(f) {
  if (f.state !== STATE_ATTACK || !f.move) return false;
  const m = MOVES[f.move];
  return f.moveTime >= m.startup && f.moveTime < m.startup + m.active;
}

/** True while the fighter cannot be interrupted by a new input. */
export function isBusy(f) {
  return f.state === STATE_ATTACK || f.state === STATE_HIT || f.state === STATE_KO;
}

/** Begin an attack if the fighter is free and the special is off cooldown. */
export function startMove(f, key) {
  if (isBusy(f) || !f.onGround) return false;
  if (key === 'special' && f.specialCooldown > 0) return false;
  f.state = STATE_ATTACK;
  f.stateTime = 0;
  f.move = key;
  f.moveTime = 0;
  f.moveHit = false;
  f.vx = 0;
  if (key === 'special') f.specialCooldown = MOVES.special.cooldown;
  return true;
}

/** Begin a dash in the fighter's facing direction (or away, if held back). */
export function startDash(f, backward) {
  if (isBusy(f) || f.dashCooldown > 0) return false;
  f.dashTime = PHYSICS.dashTime;
  f.dashCooldown = PHYSICS.dashCooldown;
  f.vx = (backward ? -f.facing : f.facing) * PHYSICS.dashSpeed;
  return true;
}

/**
 * Advance one fighter one fixed step from its input for this frame.
 * `input` is { left, right, jump, block } plus edge-triggered attack keys.
 * Returns a small event object the match loop turns into sound and sparks.
 */
export function updateFighter(f, input, dt) {
  const events = { jumped: false, dashed: false, attacked: null };
  f.stateTime += dt;
  if (f.flash > 0) f.flash -= 1;
  if (f.specialCooldown > 0) f.specialCooldown -= dt;
  if (f.dashCooldown > 0) f.dashCooldown -= dt;

  if (f.state === STATE_KO) {
    f.vx *= 0.8;
    f.x += f.vx * dt;
    return events;
  }

  if (f.state === STATE_HIT) {
    // Stagger: the fighter slides back and cannot act until it ends.
    f.x += f.vx * dt;
    if (f.stateTime > 0.28) {
      f.state = STATE_IDLE;
      f.stateTime = 0;
      f.vx = 0;
    }
    return events;
  }

  if (f.state === STATE_ATTACK) {
    f.moveTime += 1;
    const m = MOVES[f.move];
    // The special lunges the fighter forward through its active frames.
    if (f.move === 'special' && f.def.id === 'ember' && moveIsActive(f)) {
      f.x += f.facing * 420 * dt;
      f.x = clampX(f.x);
    }
    if (f.moveTime >= m.startup + m.active + m.recovery) {
      f.state = STATE_IDLE;
      f.stateTime = 0;
      f.move = null;
    }
    return events;
  }

  // A dash overrides steering for its short burst.
  if (f.dashTime > 0) {
    f.dashTime -= dt;
    f.x += f.vx * dt;
    if (f.dashTime <= 0) f.vx = 0;
    f.x = clampX(f.x);
    return events;
  }

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (input.dash) {
    if (startDash(f, dir < 0)) events.dashed = true;
  }

  if (input.jump && f.onGround) {
    f.vy = PHYSICS.jumpVelocity;
    f.onGround = false;
    f.state = STATE_JUMP;
    f.stateTime = 0;
    events.jumped = true;
  }

  if (!f.onGround) {
    f.vy += PHYSICS.gravity * dt;
    f.y += f.vy * dt;
    f.x += dir * PHYSICS.walkSpeed * 0.7 * dt;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
      f.state = STATE_IDLE;
      f.stateTime = 0;
    }
  } else if (input.block) {
    f.state = STATE_BLOCK;
    f.stateTime = 0;
    f.vx = 0;
  } else if (input.crouch) {
    f.state = STATE_CROUCH;
    f.stateTime = 0;
    f.vx = 0;
  } else if (dir !== 0) {
    f.state = STATE_WALK;
    f.walkCycle += dt * 10;
    f.x += dir * PHYSICS.walkSpeed * dt;
    // A fighter never walks through the other one: the match loop pushes
    // them apart after both have moved.
  } else {
    f.state = STATE_IDLE;
    f.stateTime = 0;
  }

  // Edge-triggered attacks, only from the ground and only when free.
  if (f.onGround && !isBusy(f)) {
    if (input.jab) { if (startMove(f, 'jab')) events.attacked = 'jab'; }
    else if (input.heavy) { if (startMove(f, 'heavy')) events.attacked = 'heavy'; }
    else if (input.special) { if (startMove(f, 'special')) events.attacked = 'special'; }
  }

  f.x = clampX(f.x);
  return events;
}

/** Keep a fighter inside the arena walls. */
export function clampX(x) {
  const half = PHYSICS.fighterWidth / 2;
  return Math.max(60 + half, Math.min(FIELD.width - 60 - half, x));
}

/** The attack hitbox of a fighter mid-swing, in stage coordinates. */
export function attackBox(f) {
  const m = MOVES[f.move];
  const reach = m.range;
  const front = f.x + f.facing * (PHYSICS.fighterWidth / 2);
  return {
    x: f.facing === 1 ? front : front - reach,
    y: f.y - PHYSICS.fighterHeight + 18,
    w: reach,
    h: 74,
  };
}

/** The body box a hitbox is tested against. */
export function bodyBox(f) {
  const crouch = f.state === STATE_CROUCH || f.state === STATE_BLOCK;
  const height = crouch ? PHYSICS.fighterHeight * 0.72 : PHYSICS.fighterHeight;
  return {
    x: f.x - PHYSICS.fighterWidth / 2,
    y: f.y - height,
    w: PHYSICS.fighterWidth,
    h: height,
  };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
