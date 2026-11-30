// Ember Falls — every tuning number, colour and move definition in one place.
// The arena is a fixed 1280x720 logical stage; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts this long; a time-out goes to the fighter with more health. */
export const ROUND_TIME = 60;

/** Rounds a fighter must win to take the match (best of 3). */
export const ROUNDS_TO_WIN = 2;

export const MAX_HEALTH = 100;

export const PHYSICS = {
  gravity: 2600,
  walkSpeed: 270,
  jumpVelocity: -980,
  dashSpeed: 760,
  dashTime: 0.16,
  dashCooldown: 0.55,
  fighterWidth: 64,
  fighterHeight: 132,
  pushback: 26,
};

// Move table: every attack's reach, speed and damage, in frames at 60 fps.
// startup = frames before the hit lands, active = frames the hitbox is live,
// recovery = frames before the fighter can act again, range = hitbox reach in px.
export const MOVES = {
  jab: {
    label: 'Jab',
    startup: 4, active: 3, recovery: 9,
    range: 78, damage: 5, chip: 1,
    knockback: 90, hitstop: 3, shake: 2,
  },
  heavy: {
    label: 'Heavy',
    startup: 11, active: 4, recovery: 17,
    range: 104, damage: 12, chip: 3,
    knockback: 260, hitstop: 5, shake: 6,
  },
  special: {
    label: 'Special',
    startup: 13, active: 6, recovery: 21,
    range: 118, damage: 11, chip: 2,
    knockback: 320, hitstop: 6, shake: 7,
    cooldown: 3.0,
  },
};

// The two fighters: original names, colours and silhouettes. Ember is a
// flame brawler whose special lunges forward wreathed in fire; Tide is a
// wave duelist whose special throws a travelling wave.
export const FIGHTERS = [
  {
    id: 'ember',
    name: 'EMBER',
    title: 'the Flame Brawler',
    body: '#e8542f',
    dark: '#8f2a12',
    bright: '#ffb347',
    accent: '#ffd23e',
    hair: '#ff7a1a',
    specialName: 'Flame Lunge',
    specialBlurb: 'a fiery dash-strike',
  },
  {
    id: 'tide',
    name: 'TIDE',
    title: 'the Wave Duelist',
    body: '#1f8fb0',
    dark: '#0d4d66',
    bright: '#5fd4e8',
    accent: '#a5f3ff',
    hair: '#2ec4d8',
    specialName: 'Wave Burst',
    specialBlurb: 'a travelling wave',
  },
];

export const PALETTE = {
  skyTop: '#2b1a4d',
  skyMid: '#7a2e5d',
  skyLow: '#e8542f',
  sun: '#ffd23e',
  mountainFar: '#4a2a63',
  mountainNear: '#33204a',
  ground: '#241a33',
  groundTop: '#3a2b52',
  lantern: '#ffb347',
  panel: '#171224',
  panelEdge: '#4a3566',
  text: '#f5efe6',
  muted: '#b9a8cc',
  p1: '#ff7a1a',
  p2: '#2ec4d8',
  ko: '#ff2e4d',
  barBack: '#241a33',
  barLow: '#ff2e4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
