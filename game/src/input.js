// Emberfall — input.js
// One job: keyboard and mouse state, normalised for the rest of the game.

export function bindInput(state, canvas) {
  const down = (e) => {
    const key = e.key.toLowerCase();
    state.keys[key] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }
    state.onKey(key);
  };
  const up = (e) => {
    state.keys[e.key.toLowerCase()] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', (e) => {
    state.mouse.down = true;
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
    state.onPointer(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', () => {
    state.mouse.down = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
  });
  // Keep the canvas focused so keys always reach the game.
  canvas.setAttribute('tabindex', '0');
  canvas.focus();
}
