// input.js — keyboard and mouse, translated into the plain input frame the
// physics step reads ({left, right, thrust, boost, brake, action}) plus the
// one-shot events the screens care about (start, autopilot toggle, clicks).

const KEYMAP = {
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  Space: 'action',
};

export function attachInput(canvas, state, hooks) {
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      state.keys[KEYMAP[e.code]] = true;
      if (e.code === 'Space') e.preventDefault();
    }
    if (e.code === 'Enter') hooks.onStart();
    if (e.code === 'KeyP') hooks.onToggleAutopilot();
    if (e.code === 'Space') hooks.onActionKey(true);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) state.keys[KEYMAP[e.code]] = false;
    if (e.code === 'Space') hooks.onActionKey(false);
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.pointer.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    state.pointer.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.pointer.clicked = true;
    hooks.onClick();
  });
}

export function readInput(state) {
  return {
    left: !!state.keys.left,
    right: !!state.keys.right,
    thrust: !!state.keys.thrust,
    boost: !!state.keys.boost,
    brake: !!state.keys.brake,
    action: !!state.keys.action,
  };
}
