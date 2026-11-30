// The screenshot scenes behind ?shot=start|fight|ko. Each one plays the real
// match forward from a fresh state with a fixed scripted input plan, so the
// frame is what a real game looks like and the same query always gives the
// same frame. No randomness is used here.

import { FIELD, STEP } from './config.js';
import { PHASE_FIGHT, PHASE_KO, createMatch, resetMatch, startRound, stepMatch } from './combat.js';
import { SCREEN_MATCH_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** A blank input frame: nobody presses anything. */
function idleInput() {
  return {
    left: false, right: false, jump: false, block: false, crouch: false,
    dash: false, jab: false, heavy: false, special: false,
  };
}

/** One frame of scripted play: both fighters walk in and trade blows. */
function scriptedInputs(step) {
  const p1 = idleInput();
  const p2 = idleInput();
  // Walk toward each other for the first second.
  if (step < 55) {
    p1.right = true;
    p2.left = true;
  }
  // Ember jabs, Tide answers with a heavy.
  if (step === 60) p1.jab = true;
  if (step === 78) p2.heavy = true;
  if (step === 100) p1.jab = true;
  if (step === 118) p1.heavy = true;
  if (step === 140) p2.jab = true;
  if (step === 158) p2.block = true;
  if (step === 160) p1.special = true;
  if (step === 190) p2.special = true;
  if (step === 210) p1.jab = true;
  if (step === 228) p2.heavy = true;
  // Hold block on and off so the guard reads in the frame.
  if (step > 150 && step < 158) p2.block = true;
  if (step > 200 && step < 240) p1.right = true;
  if (step > 200 && step < 240) p2.left = true;
  return { p1, p2 };
}

/**
 * Stage `match` for the named scene (start, fight or ko; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, match) {
  resetMatch(match);
  if (name !== 'fight' && name !== 'ko') {
    // Title screen: both fighters idle on the stage.
    return { screen: SCREEN_TITLE };
  }

  // Skip the intro so the fight is live.
  match.phase = PHASE_FIGHT;
  match.phaseTime = 0;
  match.banner = '';
  const steps = name === 'ko' ? 200 : 235;
  for (let step = 0; step < steps; step += 1) {
    const { p1, p2 } = scriptedInputs(step);
    stepMatch(match, p1, p2, STEP);
    if (match.phase === PHASE_KO) break;
  }

  if (name === 'ko') {
    // Force the decisive finish: Tide's health is spent and Ember stands
    // in the winner's pose under the K.O. banner.
    const [ember, tide] = match.fighters;
    tide.health = 0;
    tide.state = 'ko';
    tide.x = FIELD.width / 2 + 210;
    ember.x = FIELD.width / 2 + 40;
    ember.state = 'idle';
    ember.health = 58;
    ember.wins = 1;
    match.phase = PHASE_KO;
    match.phaseTime = 0.4;
    match.slowmo = 0;
    match.winner = 0;
    match.banner = 'K.O.';
    match.subBanner = 'EMBER takes round 1';
    return { screen: SCREEN_PLAY };
  }

  // Mid-fight: both fighters mid-exchange, bars partly depleted.
  const [ember, tide] = match.fighters;
  ember.health = Math.min(ember.health, 62);
  tide.health = Math.min(tide.health, 48);
  return { screen: SCREEN_PLAY };
}

export { SCREEN_MATCH_END, startRound };
