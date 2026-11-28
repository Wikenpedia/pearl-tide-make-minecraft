// Boot: build the game, start the render loop, and let the screenshot harness
// know when a staged scene has drawn enough frames to be captured.

import { Game } from './game.js';
import { setupShots } from './shots.js';

const canvas = document.getElementById('scene');
const game = new Game(canvas);
const shot = setupShots(game);

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  frames++;
  game.update(dt, now / 1000);
  if (shot && frames === 12) window.__shotReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('beforeunload', () => {
  game.view.renderer.dispose();
});
