// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, how-to, play, paused, round-end and match-end screens.
//
// ?shot=start|fight|ko stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.

import { FIGHTERS, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import {
  PHASE_MATCH_END, PHASE_ROUND_END, advanceAfterRound,
  createMatch, resetMatch, stepMatch,
} from './combat.js';
import {
  SCREEN_HOWTO, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_ROUND_END, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** Seconds the round-end banner shows before the next round starts. */
const ROUND_END_SECONDS = 2.6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(FIGHTERS);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function announce(message) {
  status.textContent = message;
}

/** Run one screenshot scene and signal readiness. */
function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    const buttons = renderer.draw(match, scene.screen, 1.2);
    input.setButtons(buttons);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The live game. */
function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let roundEndTime = 0;

  function startMatch() {
    resetMatch(match);
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.round();
    announce(`Round 1. Ember versus Tide.`);
  }

  function toTitle() {
    resetMatch(match);
    screen = SCREEN_TITLE;
    announce('Ember Falls. Press Space or click Start Fight.');
  }

  function playEvents() {
    // One sound per event kind per frame, even if both fighters made it.
    const kinds = new Set(match.events);
    if (kinds.has('hit')) audio.hit();
    if (kinds.has('block')) audio.block();
    if (kinds.has('jump')) audio.jump();
    if (kinds.has('dash')) audio.dash();
    if (kinds.has('swing')) audio.swing();
    if (kinds.has('special')) audio.special();
    if (kinds.has('ko')) {
      audio.ko();
      announce(`${match.fighters[match.winner].def.name} wins round ${match.round}.`);
    }
  }

  /** Wire this frame's on-screen buttons to what they do on each screen. */
  function wireButtons(buttons) {
    if (screen === SCREEN_TITLE) {
      if (buttons[0]) buttons[0].onClick = startMatch;
      if (buttons[1]) buttons[1].onClick = () => { screen = SCREEN_HOWTO; };
    } else if (screen === SCREEN_HOWTO) {
      if (buttons[0]) buttons[0].onClick = () => { screen = SCREEN_TITLE; };
    } else if (screen === SCREEN_PLAY) {
      if (buttons[0]) buttons[0].onClick = () => { screen = SCREEN_PAUSED; };
    } else if (screen === SCREEN_PAUSED) {
      if (buttons[0]) buttons[0].onClick = () => { screen = SCREEN_PLAY; };
      if (buttons[1]) buttons[1].onClick = toTitle;
    } else if (screen === SCREEN_MATCH_END) {
      if (buttons[0]) buttons[0].onClick = startMatch;
      if (buttons[1]) buttons[1].onClick = toTitle;
    }
    input.setButtons(buttons);
  }

  function handleActions() {
    audio.unlock();
    if (input.pausePressed() && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      return;
    }
    if (!input.confirmPressed()) return;
    if (screen === SCREEN_TITLE || screen === SCREEN_MATCH_END) startMatch();
    else if (screen === SCREEN_HOWTO) screen = SCREEN_TITLE;
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const { p1, p2 } = input.read();
    stepMatch(match, p1, p2, STEP);
    playEvents();
    // The KO slow-mo has landed and the match moved to round-end: show the
    // round-end banner (or the match-end screen, if the match is decided).
    if (match.phase === PHASE_ROUND_END && screen === SCREEN_PLAY) {
      roundEndTime = 0;
      screen = SCREEN_ROUND_END;
      if (match.matchWinner !== null) {
        screen = SCREEN_MATCH_END;
        audio.win();
        announce(`${match.fighters[match.matchWinner].def.name} wins the match.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_ROUND_END) {
      roundEndTime += Math.min(accumulator, MAX_FRAME);
      accumulator = 0;
      if (roundEndTime >= ROUND_END_SECONDS) {
        advanceAfterRound(match);
        roundEndTime = 0;
        if (match.phase === PHASE_MATCH_END) {
          screen = SCREEN_MATCH_END;
          audio.win();
          announce(`${match.fighters[match.matchWinner].def.name} wins the match.`);
        } else {
          screen = SCREEN_PLAY;
          audio.round();
          announce(`Round ${match.round}.`);
        }
      }
    } else {
      accumulator = 0;
    }
    const buttons = renderer.draw(match, screen, now / 1000);
    const transform = renderer.getTransform();
    input.setTransform(transform.scale, transform.offsetX, transform.offsetY);
    wireButtons(buttons);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Falls. Press Space or click Start Fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
