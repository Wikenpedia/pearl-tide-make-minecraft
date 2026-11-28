// Screenshot staging for the hand-in: ?shot=title|play puts the game in a
// known, readable pose and raises window.__shotReady once frames have settled.

export function setupShots(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  window.__shotReady = false;
  if (!shot) return null;

  if (shot === 'title') {
    game.stageShot('title');
  } else if (shot === 'play') {
    game.stageShot('play');
  } else if (shot === 'tide') {
    game.stageShot('tide');
  } else if (shot === 'win') {
    game.stageShot('win');
  }
  return { name: shot };
}
